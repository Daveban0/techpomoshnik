#!/usr/bin/env python3
"""Dependency-free structural accessibility checks for the bilingual static site."""
from __future__ import annotations

import sys
from collections import Counter
from html.parser import HTMLParser
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
EXCLUDED = {"google2b81bcbe55b36764.html"}
errors: list[str] = []


class AccessibilityParser(HTMLParser):
    def __init__(self, path: str) -> None:
        super().__init__(convert_charrefs=True)
        self.path = path
        self.ids: list[str] = []
        self.main_count = 0
        self.html_lang = ""
        self.title_text = ""
        self.in_title = False
        self.missing_alt = 0
        self.controls: list[dict[str, object]] = []
        self.labels_for: set[str] = set()
        self.named_elements: list[dict[str, object]] = []
        self.references: list[tuple[str, str]] = []
        self.tags: list[tuple[str, dict[str, str | None]]] = []
        self.heading_stack: list[int] = []

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        values = dict(attrs)
        self.tags.append((tag, values))
        if tag == "html":
            self.html_lang = values.get("lang") or ""
        if tag == "title":
            self.in_title = True
        if tag == "main":
            self.main_count += 1
        if values.get("id"):
            self.ids.append(values["id"] or "")
        for attr in ("aria-labelledby", "aria-describedby"):
            if values.get(attr):
                self.references.extend((self.path, item) for item in (values[attr] or "").split())
        if tag == "label" and values.get("for"):
            self.labels_for.add(values["for"] or "")
        if tag == "img" and "alt" not in values:
            self.missing_alt += 1
        if tag in {"input", "select", "textarea"} and (values.get("type") or "").lower() not in {"hidden", "submit", "button", "reset", "image"}:
            wrapped = any(parent_tag == "label" for parent_tag, _ in self.tags[:-1])
            self.controls.append({"id": values.get("id"), "tag": tag, "attrs": values, "wrapped": wrapped})
        if tag in {"a", "button"}:
            self.named_elements.append({"tag": tag, "attrs": values, "parts": []})
        elif tag == "img" and values.get("alt"):
            for element in self.named_elements:
                element["parts"].append(values["alt"])
        elif tag == "svg" and values.get("aria-label") and values.get("aria-hidden") != "true":
            for element in self.named_elements:
                element["parts"].append(values["aria-label"])
        heading = tag in {"h1", "h2", "h3", "h4", "h5", "h6"}
        if heading:
            self.heading_stack.append(int(tag[1]))

    def handle_startendtag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        self.handle_starttag(tag, attrs)
        self.handle_endtag(tag)

    def handle_data(self, data: str) -> None:
        if self.in_title:
            self.title_text += data
        if data.strip():
            for element in self.named_elements:
                element["parts"].append(data.strip())

    def handle_endtag(self, tag: str) -> None:
        if tag == "title":
            self.in_title = False
        if tag in {"a", "button"}:
            for index in range(len(self.named_elements) - 1, -1, -1):
                element = self.named_elements.pop(index)
                if element["tag"] == tag:
                    attrs = element["attrs"]
                    name = " ".join(str(part) for part in element["parts"] if part).strip()
                    if not (attrs.get("aria-label") or attrs.get("aria-labelledby") or attrs.get("title") or name):
                        errors.append(f"{self.path}: {tag} has no accessible name")
                    break
        for index in range(len(self.tags) - 1, -1, -1):
            if self.tags[index][0] == tag:
                del self.tags[index:]
                break

    def finish(self) -> None:
        if not self.html_lang:
            errors.append(f"{self.path}: <html> has no language")
        if not self.title_text.strip():
            errors.append(f"{self.path}: page title is missing")
        if self.main_count != 1:
            errors.append(f"{self.path}: expected exactly one <main>, found {self.main_count}")
        duplicates = sorted(item for item, count in Counter(self.ids).items() if count > 1)
        if duplicates:
            errors.append(f"{self.path}: duplicate IDs: {', '.join(duplicates[:8])}")
        if self.missing_alt:
            errors.append(f"{self.path}: {self.missing_alt} image(s) missing an alt attribute")
        for control in self.controls:
            attrs = control["attrs"]
            control_id = control["id"]
            named = any(attrs.get(name) for name in ("aria-label", "aria-labelledby", "title"))
            labelled = bool(control_id and control_id in self.labels_for) or bool(control["wrapped"])
            if not (named or labelled):
                errors.append(f"{self.path}: unlabeled {control['tag']} control" + (f" #{control_id}" if control_id else ""))


def main() -> int:
    pages = sorted(path for pattern in ("*.html", "en/*.html") for path in ROOT.glob(pattern)
                   if path.name not in EXCLUDED)
    for path in pages:
        relative = path.relative_to(ROOT).as_posix()
        parser = AccessibilityParser(relative)
        try:
            parser.feed(path.read_text(encoding="utf-8"))
            parser.close()
            parser.finish()
        except Exception as exc:
            errors.append(f"{relative}: could not audit markup ({exc})")
    print(f"Structural accessibility audit: {len(pages)} public HTML pages")
    if errors:
        print(f"FAILED: {len(errors)} accessibility issue(s)")
        for error in errors:
            print(" - " + error)
        return 1
    print("PASS: language, titles, main landmarks, IDs, image alternatives, control labels and link/button names")
    return 0


if __name__ == "__main__":
    sys.exit(main())
