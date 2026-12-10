#!/usr/bin/env python3
"""Run Node's syntax checker on inline JavaScript in all public HTML pages."""
from __future__ import annotations

import subprocess
import sys
from html.parser import HTMLParser
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
EXCLUDED = {"google2b81bcbe55b36764.html"}
JAVASCRIPT_TYPES = {"text/javascript", "application/javascript", "module"}


class InlineScriptParser(HTMLParser):
    def __init__(self) -> None:
        super().__init__(convert_charrefs=False)
        self.inline = False
        self.script_type = ""
        self.parts: list[str] = []
        self.scripts: list[str] = []

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        if tag != "script":
            return
        values = dict(attrs)
        self.script_type = (values.get("type") or "text/javascript").lower()
        self.inline = "src" not in values and self.script_type in JAVASCRIPT_TYPES
        self.parts = []

    def handle_data(self, data: str) -> None:
        if self.inline:
            self.parts.append(data)

    def handle_endtag(self, tag: str) -> None:
        if tag != "script":
            return
        if self.inline:
            source = "".join(self.parts)
            if source.strip():
                self.scripts.append(source)
        self.inline = False
        self.parts = []

    def handle_startendtag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        if tag == "script":
            self.inline = False
            self.parts = []


def main() -> int:
    pages = sorted(path for pattern in ("*.html", "en/*.html") for path in ROOT.glob(pattern)
                   if path.name not in EXCLUDED)
    checked = 0
    failures: list[str] = []
    for path in pages:
        parser = InlineScriptParser()
        parser.feed(path.read_text(encoding="utf-8"))
        parser.close()
        for number, source in enumerate(parser.scripts, start=1):
            try:
                result = subprocess.run(
                    ["node", "--check", "-"], input=source, text=True,
                    capture_output=True, check=False
                )
            except OSError as exc:
                print(f"Could not run Node.js syntax check: {exc}", file=sys.stderr)
                return 2
            checked += 1
            if result.returncode:
                relative = path.relative_to(ROOT).as_posix()
                detail = result.stderr.strip().splitlines()
                failures.append(f"{relative} inline script {number}: {detail[0] if detail else 'syntax error'}")
    if failures:
        print(f"Inline JavaScript syntax check failed in {len(failures)} block(s):")
        for failure in failures:
            print(" - " + failure)
        return 1
    print(f"Inline JavaScript syntax checked: {checked} block(s) across {len(pages)} pages.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
