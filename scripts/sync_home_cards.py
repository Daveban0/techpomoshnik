"""Regenerate homepage cards and local guide previews after searchable catalog changes."""
import argparse
import html
import json
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[1]
GRID = re.compile(r'(<div class="grid" id="grid">).*?(</div>(?=\s*<div class="empty" id="empty"))', re.S)
QUOTED = r'"(?:[^"\\]|\\.)*"'
RU_CARD = re.compile(r'\{cat:(' + QUOTED + r'),icon:(' + QUOTED
                     + r'),title:(' + QUOTED + r'),desc:(' + QUOTED + r')(?:,steps:|\})')


def read_cards(path: Path, russian: bool) -> list[dict]:
    source = path.read_text(encoding="utf-8")
    if russian:
        catalog = source.split("const articles=[", 1)[1].split("\n];", 1)[0]
        cards = [dict(zip(("cat", "icon", "title", "desc"), map(json.loads, card), strict=True))
                 for card in RU_CARD.findall(catalog)]
        for idx, card in enumerate(cards, start=1):
            card["url"] = f"guide-{idx:02d}.html"
    else:
        catalog = source.split("const items=", 1)[1]
        cards, _ = json.JSONDecoder().raw_decode(catalog)
    links = [card["url"] for card in cards]
    if set(links) != {p.name for p in path.parent.glob("guide-*.html") if re.fullmatch(r"guide-(?:[0-9]{2}|[1-9][0-9]{2})",p.stem)} or len(set(links)) != len(links):
        raise SystemExit(f"{path.name}: catalog does not match the guide files")

    return cards


def update(path: Path, russian: bool) -> None:
    source = path.read_text(encoding="utf-8")
    cards = read_cards(path, russian)
    category_class = "category" if russian else "cat"
    link_class = ' class=open' if russian else ""
    label = "Читать" if russian else "Read"
    markup = []
    for card in cards:
        c = {key: html.escape(card[key]) for key in ("cat", "icon", "title", "desc", "url")}
        gid = f'g{card["url"][6:-5]}'
        # These constant classes, IDs and checked guide paths have only token
        # characters. Keep attributes with multiple values quoted.
        if not re.fullmatch(r"guide-(?:[0-9]{2}|[1-9][0-9]{2})[.]html",c["url"]):
            raise SystemExit("Unexpected guide filename")
        markup.append(
            f'<article class=card><div class=icon aria-hidden=true>{c["icon"]}</div>'
            f'<div class={category_class}>{c["cat"]}</div><h3 id={gid}>{c["title"]}</h3>'
            f'<p>{c["desc"]}</p><a{link_class} href={c["url"]} id=r{gid} '
            f'aria-labelledby="r{gid} {gid}">{label} →</a></article>'
        )
    updated, count = GRID.subn(lambda m: m[1] + "\n" + "\n".join(markup) + "\n " + m[2], source)
    if count != 1:
        raise SystemExit(f"{path}: expected exactly one catalog grid")
    if updated != source:
        if CHECK:
            raise SystemExit(f"{path}: run python scripts/sync_home_cards.py")
        path.write_text(updated, encoding="utf-8")


def update_related_previews() -> None:
    path = ROOT / "related-guides.js"
    source = path.read_text(encoding="utf-8")
    catalogs = {}
    for language, home in (("ru", ROOT / "index.html"), ("en", ROOT / "en" / "index.html")):
        cards = read_cards(home, russian=language == "ru")
        catalogs[language] = {
            int(card["url"][6:-5]): [card["title"], card["desc"]]
            for card in sorted(cards, key=lambda card: card["url"])
        }
    lines = ["  const relatedPreviews = {"]
    for language, cards in catalogs.items():
        lines.append(f"    {language}: {{")
        lines.extend(f"      {guide}: {json.dumps(preview, ensure_ascii=False)},"
                     for guide, preview in cards.items())
        lines.append("    },")
    lines.append("  };")
    pattern = re.compile(r"(  // BEGIN RELATED GUIDE PREVIEWS\n).*?(  // END RELATED GUIDE PREVIEWS)", re.S)
    updated, count = pattern.subn(lambda m: m[1] + "\n".join(lines) + "\n" + m[2], source)
    if count != 1:
        raise SystemExit(f"{path}: expected exactly one related-guide preview block")
    if updated != source:
        if CHECK:
            raise SystemExit(f"{path}: run python scripts/sync_home_cards.py")
        path.write_text(updated, encoding="utf-8")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true")
    CHECK = parser.parse_args().check
    update(ROOT / "index.html", russian=True)
    update(ROOT / "en" / "index.html", russian=False)
    update_related_previews()
