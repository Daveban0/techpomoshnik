"""Regenerate crawlable homepage cards after changes to the searchable catalog."""
import argparse
import html
import json
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[1]
GRID = re.compile(r'(<div class="grid" id="grid">).*?(</div>(?=\s*<div class="empty" id="empty"))', re.S)
QUOTED = r'"(?:[^"\\]|\\.)*"'
RU_CARD = re.compile(r'\{cat:(' + QUOTED + r'),icon:(' + QUOTED
                     + r'),title:(' + QUOTED + r'),desc:(' + QUOTED + r'),steps:')


def update(path: Path, russian: bool) -> None:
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
    if set(links) != {p.name for p in path.parent.glob("guide-[0-9][0-9].html")} or len(set(links)) != len(links):
        raise SystemExit(f"{path.name}: catalog does not match the guide files")

    category_class = "category" if russian else "cat"
    link_class = ' class="open"' if russian else ""
    label = "Читать инструкцию" if russian else "Read step-by-step"
    markup = []
    for card in cards:
        c = {key: html.escape(card[key]) for key in ("cat", "icon", "title", "desc", "url")}
        markup.append(
            f'  <article class="card"><div class="icon" aria-hidden="true">{c["icon"]}</div>'
            f'<div class="{category_class}">{c["cat"]}</div><h3>{c["title"]}</h3>'
            f'<p>{c["desc"]}</p><a{link_class} href="{c["url"]}" '
            f'aria-label="{label}: {c["title"]}">{label} →</a></article>'
        )
    updated, count = GRID.subn(lambda m: m[1] + "\n" + "\n".join(markup) + "\n " + m[2], source)
    if count != 1:
        raise SystemExit(f"{path}: expected exactly one catalog grid")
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
