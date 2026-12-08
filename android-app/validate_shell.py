#!/usr/bin/env python3
"""Dependency-free checks for Android's injected mobile shell and nav layout."""
from __future__ import annotations

from pathlib import Path

PROJECT = Path(__file__).resolve().parent
ASSETS = PROJECT / "app" / "src" / "main" / "assets" / "site"
CSS = PROJECT / "app-shell.css"
JS = PROJECT / "app-shell.js"


def require(condition: bool, message: str) -> None:
    if not condition:
        raise SystemExit("FAIL: " + message)


def main() -> None:
    pages = sorted([*ASSETS.glob("*.html"), *ASSETS.joinpath("en").glob("*.html")])
    require(bool(pages), "No bundled HTML pages were found; run sync_site.py first")
    for page in pages:
        prefix = "../" if page.parent.name == "en" else ""
        content = page.read_text(encoding="utf-8")
        require(content.count(f'href="{prefix}app-shell.css"') == 1, f"{page.relative_to(ASSETS)} must load the shell stylesheet once")
        require(content.count(f'src="{prefix}app-shell.js"') == 1, f"{page.relative_to(ASSETS)} must load the shell script once")
        require(content.count('name="techpomoshnik-native-app" content="true"') == 1, f"{page.relative_to(ASSETS)} must identify the native app to shared web features")
        require((page.parent / f"{prefix}app-shell.css").is_file(), f"Missing CSS for {page.relative_to(ASSETS)}")
        require((page.parent / f"{prefix}app-shell.js").is_file(), f"Missing JS for {page.relative_to(ASSETS)}")
        if page.name == "diagnostics.html":
            progress_script = f"{prefix}diagnostics-progress.js"
            require(content.count(f'src="{progress_script}"') == 1, f"{page.relative_to(ASSETS)} must load tab-scoped diagnostic progress")
            require((page.parent / progress_script).is_file(), f"Missing diagnostic progress script for {page.relative_to(ASSETS)}")

    css = CSS.read_text(encoding="utf-8")
    js = JS.read_text(encoding="utf-8")
    for marker, description in (
        (".app-topbar{position:relative", "toolbar in document flow on inner pages"),
        ("body.app-home .app-topbar{position:absolute", "home-only floating toolbar"),
        ("grid-template-columns:repeat(5,minmax(0,1fr))", "five equal bottom navigation tabs"),
        (".app-tab span{display:block;min-width:0;max-width:100%", "constrained labels that cannot spill into adjacent tabs"),
        (".site-install-box{display:none!important}", "browser-only install prompt hidden in the native app"),
        ("min-width:0;min-height:48px", "compact menu items that can wrap instead of clipping"),
        ("overflow-wrap:anywhere", "long localized menu labels that remain visible"),
        (".app-theme-choice{grid-column:1/-1", "full-width theme control in the More menu"),
        ("stroke:currentColor;fill:none", "visible outlined search icon"),
        ('data-theme="light"', "light-theme styling"),
    ):
        require(marker in css, f"Missing {description}")
    for marker, description in (
        ('themeToggle', "shared site theme controller"),
        ('localStorage.setItem("techpomoshnik-theme"', "persistent theme choice"),
        ("app-bottom-nav", "app navigation"),
        ("app-promo-strip", "homepage feature carousel"),
        ("history.pushState", "back-stack entries for open search and More overlays"),
        ("techpomoshnikOverlay", "tracked modal history state"),
        ('addEventListener("popstate"', "overlay dismissal when Android back is pressed"),
    ):
        require(marker in js, f"Missing {description}")
    print(f"Android shell validated across {len(pages)} bundled HTML pages.")


if __name__ == "__main__":
    main()
