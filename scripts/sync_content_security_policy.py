#!/usr/bin/env python3
"""Maintain a static CSP before any active content on every site document."""

import argparse
import base64
import hashlib
from html import escape, unescape
from html.parser import HTMLParser
from pathlib import Path
import re
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parents[1]
META = re.compile(r'<meta\s+http-equiv=["\']Content-Security-Policy["\']\s+content="[^"]*"\s*>', re.I)
FRAME_GUARD = re.compile(r'<script\s+src=["\'](?:\.\./)?frame-guard\.js["\'][^>]*>\s*</script\s*>', re.I)
CHARSET = re.compile(r'<meta\s+charset\s*=\s*["\']utf-8["\'][^>]*>', re.I)
DATA_SCRIPT_TYPES = {"application/ld+json", "application/json"}


class Scripts(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=False)
        self.inline = []
        self.pending = None
        self.errors = []

    def handle_starttag(self, tag, pairs):
        attrs = dict(pairs)
        if any(name.startswith("on") for name in attrs):
            self.errors.append("inline event handlers are not allowed")
        for key in ("href", "src", "action", "formaction", "xlink:href"):
            value = unescape(attrs.get(key) or "")
            normalized = re.sub(r"[\x00-\x20]+", "", value).lower()
            if normalized.startswith("javascript:"):
                self.errors.append("script URLs are not allowed")
        if tag != "script":
            return
        if "src" in attrs:
            url = urlsplit(attrs["src"] or "")
            if url.scheme or url.netloc or not url.path:
                self.errors.append("script sources must be local")
        elif (attrs.get("type") or "").lower() not in DATA_SCRIPT_TYPES:
            self.pending = []

    def handle_data(self, data):
        if self.pending is not None:
            self.pending.append(data)

    def handle_endtag(self, tag):
        if tag == "script" and self.pending is not None:
            source = "".join(self.pending)
            self.pending = None
            if source.strip():
                digest = hashlib.sha256(source.encode("utf-8")).digest()
                self.inline.append("'sha256-" + base64.b64encode(digest).decode("ascii") + "'")


def secure_html(html, name="HTML"):
    match = CHARSET.search(html)
    if not match:
        raise ValueError(f"{name}: missing UTF-8 declaration before CSP")
    # Replace generated CSP and frame-guard tags so repeated syncs remain idempotent.
    clean = FRAME_GUARD.sub("", META.sub("", html))
    match = CHARSET.search(clean)
    parser = Scripts()
    parser.feed(clean)
    parser.close()
    if parser.errors or parser.pending is not None:
        raise ValueError(f"{name}: {', '.join(parser.errors) or 'unclosed script'}")
    scripts = "script-src 'self'" + "".join(" " + value for value in dict.fromkeys(parser.inline))
    # Legacy article templates still rely on inline styles; this does not allow inline JavaScript.
    policy = "; ".join((
        "default-src 'self'", scripts, "script-src-attr 'none'",
        "style-src 'self' 'unsafe-inline'", "img-src 'self' data:", "font-src 'self'",
        "connect-src 'self'", "media-src 'self' blob:", "worker-src 'self'",
        "frame-src 'none'", "object-src 'none'", "base-uri 'none'", "form-action 'self'",
    ))
    tag = '<meta http-equiv="Content-Security-Policy" content="' + escape(policy, quote=False) + '">'
    prefix = "../" if Path(name).parent.name == "en" else ""
    frame_guard = f'<script src="{prefix}frame-guard.js"></script>'
    end = match.end()
    return clean[:end] + tag + frame_guard + clean[end:]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    pages = sorted([*ROOT.glob("*.html"), *(ROOT / "en").glob("*.html")])
    stale = []
    count = 0
    for page in pages:
        source = page.read_text(encoding="utf-8")
        if re.fullmatch(r"google[0-9a-f]+\.html", page.name) and not CHARSET.search(source):
            continue  # Domain-verification response, not an HTML document.
        count += 1
        updated = secure_html(source, str(page.relative_to(ROOT)))
        if source != updated:
            stale.append(str(page.relative_to(ROOT)))
            if not args.check:
                page.write_text(updated, encoding="utf-8")
    if args.check and stale:
        raise SystemExit("Regenerate Content Security Policy: " + ", ".join(stale[:10]))
    print(f"Static CSP synchronized for {count} HTML documents.")


if __name__ == "__main__":
    main()
