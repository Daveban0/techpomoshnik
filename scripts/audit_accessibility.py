#!/usr/bin/env python3
"""Dependency-free structural accessibility checks for the bilingual static site."""
from __future__ import annotations

import re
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
        self.references: list[str] = []
        self.landmarks: list[tuple[str, str]] = []
        self.progressbars_outside_landmarks: list[str] = []
        self.tags: list[tuple[str, dict[str, str | None]]] = []
        self.heading_stack: list[int] = []

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        values = dict(attrs)
        self.tags.append((tag, values))
        role = (values.get("role") or "").lower()
        landmark_role = role or ({"nav": "navigation", "main": "main"}.get(tag, ""))
        if landmark_role in {"banner", "complementary", "contentinfo", "main", "navigation", "region", "search"}:
            landmark_name = values.get("aria-label") or values.get("aria-labelledby") or values.get("title") or ""
            self.landmarks.append((landmark_role, landmark_name.strip()))
        if role == "progressbar" and values.get("aria-hidden") != "true":
            parent_landmark = any(
                parent_tag in {"main", "nav", "header", "footer"}
                or (parent_attrs.get("role") or "").lower() in {"banner", "complementary", "contentinfo", "main", "navigation", "region"}
                for parent_tag, parent_attrs in self.tags[:-1]
            )
            if not parent_landmark:
                self.progressbars_outside_landmarks.append(values.get("aria-label") or "unnamed progress bar")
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
                self.references.extend(item for item in (values[attr] or "").split())
        if tag == "label" and values.get("for"):
            self.labels_for.add(values["for"] or "")
        if tag == "img" and "alt" not in values:
            self.missing_alt += 1
        if tag in {"input", "select", "textarea"} and (values.get("type") or "").lower() not in {"hidden", "submit", "button", "reset", "image"}:
            wrapped = any(parent_tag == "label" for parent_tag, _ in self.tags[:-1])
            self.controls.append({"id": values.get("id"), "tag": tag, "attrs": values, "wrapped": wrapped})
        if tag == "a":
            if not values.get("href"):
                errors.append(f"{self.path}: link has no href")
            if (values.get("target") or "").lower() == "_blank" and "noopener" not in (values.get("rel") or "").lower().split():
                errors.append(f"{self.path}: new-tab link is missing rel=noopener")
        if tag == "button" and not values.get("type"):
            errors.append(f"{self.path}: button is missing an explicit type")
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
        duplicate_landmarks = sorted(
            (role, name) for (role, name), count in Counter(self.landmarks).items() if count > 1
        )
        if duplicate_landmarks:
            details = ", ".join(f"{role} {name!r}" for role, name in duplicate_landmarks[:5])
            errors.append(f"{self.path}: duplicate landmark names: {details}")
        for progress_name in self.progressbars_outside_landmarks:
            errors.append(f"{self.path}: {progress_name} is outside a landmark")
        if 1 not in self.heading_stack:
            errors.append(f"{self.path}: page is missing an <h1> heading")
        for previous, current in zip(self.heading_stack, self.heading_stack[1:]):
            if current > previous + 1:
                errors.append(f"{self.path}: heading level jumps from h{previous} to h{current}")
                break
        duplicates = sorted(item for item, count in Counter(self.ids).items() if count > 1)
        if duplicates:
            errors.append(f"{self.path}: duplicate IDs: {', '.join(duplicates[:8])}")
        missing_references = sorted(set(self.references) - set(self.ids))
        if missing_references:
            errors.append(f"{self.path}: ARIA references missing IDs: {', '.join(missing_references[:8])}")
        missing_label_targets = sorted(self.labels_for - set(self.ids))
        if missing_label_targets:
            errors.append(f"{self.path}: labels point to missing IDs: {', '.join(missing_label_targets[:8])}")
        if self.missing_alt:
            errors.append(f"{self.path}: {self.missing_alt} image(s) missing an alt attribute")
        for control in self.controls:
            attrs = control["attrs"]
            control_id = control["id"]
            named = any(attrs.get(name) for name in ("aria-label", "aria-labelledby", "title"))
            labelled = bool(control_id and control_id in self.labels_for) or bool(control["wrapped"])
            if not (named or labelled):
                errors.append(f"{self.path}: unlabeled {control['tag']} control" + (f" #{control_id}" if control_id else ""))


def _luminance(hex_color: str) -> float:
    value = hex_color.lstrip("#")
    if len(value) == 3:
        value = "".join(character * 2 for character in value)
    if len(value) != 6:
        raise ValueError(f"Unsupported CSS color: {hex_color}")
    channels = [int(value[index:index + 2], 16) / 255 for index in (0, 2, 4)]
    linear = [channel / 12.92 if channel <= 0.04045 else ((channel + 0.055) / 1.055) ** 2.4 for channel in channels]
    return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2]


def audit_connection_notice_contrast() -> None:
    css = (ROOT / "site.css").read_text(encoding="utf-8")
    rules = {
        "light offline": r"\.connection-status\s*\{([^}]*)\}",
        "light online": r"\.connection-status\[data-state=\"online\"\]\s*\{([^}]*)\}",
        "dark offline": r"html\[data-theme=\"dark\"\]\s+\.connection-status\s*\{([^}]*)\}",
        "dark online": r"html\[data-theme=\"dark\"\]\s+\.connection-status\[data-state=\"online\"\]\s*\{([^}]*)\}",
    }
    for name, pattern in rules.items():
        match = re.search(pattern, css)
        if not match:
            errors.append(f"site.css: missing {name} connection-notice style")
            continue
        declarations = match.group(1)
        foreground = re.search(r"(?:^|;)\s*color\s*:\s*(#[0-9a-fA-F]{3,6})", declarations)
        background = re.search(r"(?:^|;)\s*background(?:-color)?\s*:\s*(#[0-9a-fA-F]{3,6})", declarations)
        if not foreground or not background:
            errors.append(f"site.css: {name} connection-notice colors could not be audited")
            continue
        try:
            first, second = sorted((_luminance(foreground.group(1)), _luminance(background.group(1))), reverse=True)
            ratio = (first + 0.05) / (second + 0.05)
        except ValueError as exc:
            errors.append(f"site.css: {name} connection-notice has invalid colors ({exc})")
            continue
        if ratio < 4.5:
            errors.append(f"site.css: {name} connection-notice contrast is {ratio:.2f}:1; expected at least 4.5:1")


def main() -> int:
    audit_connection_notice_contrast()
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
    print("PASS: language, titles, unique landmarks, landmark-contained progress, heading order, IDs, ARIA references, images, controls, named links/buttons, safe new-tab links and offline-notice contrast")
    return 0


if __name__ == "__main__":
    sys.exit(main())
