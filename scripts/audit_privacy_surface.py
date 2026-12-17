"""Guard the static site's no-third-party-embeds and no-submission design."""
import re
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parents[1]
PAGES = sorted(ROOT.glob("*.html")) + sorted((ROOT / "en").glob("*.html"))
ACTIVE_LINKS = {"stylesheet", "preload", "modulepreload", "prefetch", "dns-prefetch", "preconnect",
                "icon", "apple-touch-icon", "manifest", "prerender"}
ACTIVE_TAGS = {"script", "iframe", "img", "audio", "video", "source", "track", "embed", "object", "input"}
ISSUES = []


def remote(value):
    value = value.strip()
    if not value:
        return False
    parsed = urlsplit(value)
    return bool(parsed.netloc or (parsed.scheme and parsed.scheme != "data"))


class SitePage(HTMLParser):
    def __init__(self, path):
        super().__init__(convert_charrefs=True)
        self.path = path.relative_to(ROOT)

    def issue(self, message):
        ISSUES.append(f"{self.path}:{self.getpos()[0]} {message}")

    def handle_starttag(self, tag, attributes):
        attrs = {key: value or "" for key, value in attributes}
        if tag in ACTIVE_TAGS:
            for attribute in ("src", "poster", "data"):
                if attribute in attrs and remote(attrs[attribute]):
                    self.issue(f"external {tag}[{attribute}]")
            if re.search(r"(?:[a-z][a-z0-9+.-]*:)?//", attrs.get("srcset", ""), flags=re.I):
                self.issue(f"external {tag}[srcset]")
        if tag in {"iframe", "embed", "object"}:
            self.issue(f"unexpected embedded content: {tag}")
        if tag == "link" and ACTIVE_LINKS.intersection(attrs.get("rel", "").lower().split()) and remote(attrs.get("href", "")):
            self.issue("external stylesheet, preconnect or other automatic resource")
        if tag == "form" and (attrs.get("method", "get").lower() != "get" or remote(attrs.get("action", ""))):
            self.issue("unexpected form submission destination or method")
        if any(key in attrs for key in ("formaction", "ping", "srcdoc")):
            self.issue("unexpected form override, link tracking or embedded document")
        if tag == "meta" and attrs.get("http-equiv", "").lower() == "refresh":
            self.issue("unexpected automatic redirect")

    def handle_startendtag(self, tag, attrs):
        self.handle_starttag(tag, attrs)


for page in PAGES:
    parser = SitePage(page)
    parser.feed(page.read_text(encoding="utf-8"))

runtime = sorted(ROOT.glob("*.js")) + sorted(ROOT.glob("*.css")) + PAGES
for file in runtime:
    source = file.read_text(encoding="utf-8")
    checks = [
        (r"\b(?:document\.cookie\s*=|cookieStore\.set\s*\()", "cookie write"),
        (r"\b(?:sendBeacon|XMLHttpRequest)\b", "unreviewed data transfer API"),
        (r"\bfetch\s*\(\s*['\x22`](?:https?:)?//", "direct external fetch"),
        (r"\bfetch\s*\(\s*new\s+URL\s*\(\s*['\x22`](?:https?:)?//", "direct external URL fetch"),
        (r"(?:@import\s+|url\(\s*)['\x22]?(?:https?:)?//", "external CSS resource"),
    ]
    for pattern, description in checks:
        if re.search(pattern, source, flags=re.I):
            ISSUES.append(f"{file.relative_to(ROOT)}: {description}")

if ISSUES:
    print("\n".join(ISSUES))
    raise SystemExit(1)
print(f"Privacy surface check: {len(PAGES)} public HTML pages; no automatic external embeds, tracked links, cookie writes or external form destinations found.")
