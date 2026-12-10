#!/usr/bin/env python3
"""Regression tests for the dependency-free structural accessibility parser."""
from __future__ import annotations

import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import audit_accessibility as audit  # noqa: E402


def inspect(markup: str) -> list[str]:
    audit.errors.clear()
    parser = audit.AccessibilityParser("fixture.html")
    parser.feed(markup)
    parser.close()
    parser.finish()
    return list(audit.errors)


def main() -> int:
    valid = """<!doctype html><html lang="en"><head><title>Example</title></head>
    <body><main><h1>Example</h1><label for="query">Search</label>
    <input id="query"><button type="button" aria-labelledby="button-name">Go</button>
    <span id="button-name">Submit search</span><img src="icon.svg" alt=""></main></body></html>"""
    assert inspect(valid) == [], "valid labeled controls and ARIA references should pass"

    missing_aria = inspect("""<html lang="en"><head><title>Example</title></head><main>
    <h1>Example</h1><button aria-describedby="missing-help">Save</button></main></html>""")
    assert any("ARIA references missing IDs: missing-help" in item for item in missing_aria), missing_aria

    missing_label_target = inspect("""<html lang="ru"><head><title>Пример</title></head><main>
    <h1>Пример</h1><label for="absent">Поиск</label></main></html>""")
    assert any("labels point to missing IDs: absent" in item for item in missing_label_target), missing_label_target

    unnamed_button = inspect("""<html lang="en"><head><title>Example</title></head><main>
    <h1>Example</h1><button><svg aria-hidden="true"></svg></button></main></html>""")
    assert any("button has no accessible name" in item for item in unnamed_button), unnamed_button

    heading_jump = inspect("""<html lang="en"><head><title>Example</title></head><main>
    <h1>Example</h1><h3>Skipped level</h3></main></html>""")
    assert any("heading level jumps from h1 to h3" in item for item in heading_jump), heading_jump

    unsafe_link = inspect("""<html lang="en"><head><title>Example</title></head><main>
    <h1>Example</h1><a target="_blank" href="https://example.test">External site</a></main></html>""")
    assert any("new-tab link is missing rel=noopener" in item for item in unsafe_link), unsafe_link

    missing_href = inspect("""<html lang="en"><head><title>Example</title></head><main>
    <h1>Example</h1><a>Not a working link</a></main></html>""")
    assert any("link has no href" in item for item in missing_href), missing_href

    duplicate_search = inspect("""<html lang="en"><head><title>Example</title></head><body><main>
    <h1>Example</h1><form role="search" aria-label="Site search"></form>
    <form role="search" aria-label="Site search"></form></main></body></html>""")
    assert any("duplicate landmark names: search 'Site search'" in item for item in duplicate_search), duplicate_search

    outside_progress = inspect("""<html lang="en"><head><title>Example</title></head><body>
    <div role="progressbar" aria-label="Reading progress"></div><main><h1>Example</h1></main></body></html>""")
    assert any("Reading progress is outside a landmark" in item for item in outside_progress), outside_progress

    print("Structural accessibility parser tests passed: names, unique landmarks, progress regions, ARIA references, heading order, and safe links.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
