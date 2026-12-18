#!/usr/bin/env python3
"""Dependency-free checks for Android's injected mobile shell and nav layout."""
from __future__ import annotations

from pathlib import Path
import xml.etree.ElementTree as ET

PROJECT = Path(__file__).resolve().parent
ASSETS = PROJECT / "app" / "src" / "main" / "assets" / "site"
CSS = PROJECT / "app-shell.css"
JS = PROJECT / "app-shell.js"
ACTIVITY = PROJECT / "app" / "src" / "main" / "java" / "no" / "techpomoshnik" / "app" / "MainActivity.java"
MANIFEST = PROJECT / "app" / "src" / "main" / "AndroidManifest.xml"
THEME = PROJECT / "app" / "src" / "main" / "res" / "values" / "styles.xml"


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
            navigation_script = f"{prefix}diagnostics-navigation.js"
            require(content.count(f'src="{navigation_script}"') == 1, f"{page.relative_to(ASSETS)} must load diagnostic browser-back navigation")
            require((page.parent / navigation_script).is_file(), f"Missing diagnostic navigation script for {page.relative_to(ASSETS)}")
            summary_script = f"{prefix}diagnostics-summary.js"
            require(content.count(f'src="{summary_script}"') == 1, f"{page.relative_to(ASSETS)} must load diagnostic summary support")
            require((page.parent / summary_script).is_file(), f"Missing diagnostic summary script for {page.relative_to(ASSETS)}")

    android = "{http://schemas.android.com/apk/res/android}"
    manifest = ET.parse(MANIFEST).getroot()
    permissions = {item.attrib.get(android+"name") for item in manifest.findall("uses-permission")}
    require(permissions == {"android.permission.CAMERA", "android.permission.RECORD_AUDIO", "android.permission.MODIFY_AUDIO_SETTINGS"},
            "Only explicit camera/microphone permissions plus WebView audio routing are present; no internet or storage access")
    features = {item.attrib.get(android+"name"): item.attrib.get(android+"required") for item in manifest.findall("uses-feature")}
    require(len(features) == 4 and all(value == "false" for value in features.values()),
            "Microphone and camera features must not be required for installation")

    css = CSS.read_text(encoding="utf-8")
    js = JS.read_text(encoding="utf-8")
    for marker, description in (
        (".app-topbar{position:relative", "toolbar in document flow on inner pages"),
        ("body.app-home .app-topbar{position:absolute", "home-only floating toolbar"),
        ("grid-template-columns:repeat(5,minmax(0,1fr))", "five equal bottom navigation tabs"),
        ("width:100%;max-width:100%;overflow-x:hidden!important", "horizontal overflow containment to prevent right-shifting pages"),
        (".app-bottom-nav{position:fixed;z-index:80;left:0;right:0;bottom:0;width:100%;box-sizing:border-box", "browser preview navigation pinned to the viewport width"),
        ("html.app-shell.native-bottom-nav .app-bottom-nav{display:none!important}", "DOM navigation hidden when the persistent native navigation is active"),
        (".app-tab span{display:block;min-width:0;max-width:100%", "constrained labels that cannot spill into adjacent tabs"),
        (".site-install-box{display:none!important}", "browser-only install prompt hidden in the native app"),
        ("min-width:0;min-height:48px", "compact menu items that can wrap instead of clipping"),
        ("overflow-wrap:anywhere", "long localized menu labels that remain visible"),
        (".app-theme-choice{grid-column:1/-1", "full-width theme control in the More menu"),
        (".app-reading-size{grid-column:1/-1", "full-width reading-size controls in the More menu"),
        ("stroke:currentColor;fill:none", "visible outlined search icon"),
        ('data-theme="light"', "light-theme styling"),
    ):
        require(marker in css, f"Missing {description}")
    for marker, description in (
        ('TechPomoshnikTheme', "shared site theme controller"),
        ('techpomoshnik-text-size', "persistent reading text-size preference"),
        ('app-reading-size', "in-app reading-size controls"),
        ("textSizes = [90, 100, 110, 120, 130]", "bounded reading-size settings"),
        ('localStorage.setItem("techpomoshnik-theme"', "persistent theme choice"),
        ("app-bottom-nav", "browser shell navigation"),
        ("usesNativeBottomNavigation", "native WebView navigation bridge"),
        ("native-bottom-nav", "native navigation mode"),
        ("nativeBridge.setTheme", "theme synchronization for the native navigation"),
        ("nativeBridge.setTextZoom(size)", "native Android text scaling from the More menu"),
        ("app-promo-strip", "homepage feature carousel"),
        ("history.pushState", "back-stack entries for open search and More overlays"),
        ("techpomoshnikOverlay", "tracked modal history state"),
        ('setAttribute("aria-modal", "true")', "modal semantics for search and More overlays"),
        ('setAttribute("aria-haspopup", "dialog")', "announced dialog controls"),
        ('aria-label="${labels.search}"', "named search landmark inside its dialog"),
        ('searchButton.setAttribute("aria-expanded", "true")', "search dialog expanded state"),
        ('searchCloseButton.focus()', "keyboard focus loop inside search dialog"),
        ('if (wasOpen) more.focus()', "focus return from More dialog"),
        ('addEventListener("popstate"', "overlay dismissal when Android back is pressed"),
        ('menu.querySelector(moreFocusable)?.focus()', "initial focus placement in the More dialog"),
        ('event.key !== "Tab"', "keyboard focus containment in overlays"),
    ):
        require(marker in js, f"Missing {description}")

    activity = ACTIVITY.read_text(encoding="utf-8")
    for marker, description in (
        ("new FrameLayout(this)", "stable overlay layout for the WebView and loading indicator"),
        ("ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT", "full-size WebView that cannot resize with progress"),
        ("ViewGroup.LayoutParams.MATCH_PARENT, dp(3), Gravity.TOP", "loading progress overlaid at the top"),
        ("layout.addView(progressBar, new FrameLayout.LayoutParams", "progress bar kept outside WebView layout flow"),
        ("layout.addView(bottomNavigation, new FrameLayout.LayoutParams", "native bottom navigation pinned as a stable Activity overlay"),
        ("new LinearLayout(this)", "persistent native navigation bar independent of HTML page changes"),
        ("webView.addJavascriptInterface(new NativeBridge()", "native navigation and text-size bridge registered before loading pages"),
        ("webView.getSettings().setTextZoom(percentage)", "validated Android WebView text zoom applied on the UI thread"),
        ("public void shareGuide(String title, String url)", "native Android guide share-sheet bridge"),
        ("public void shareDiagnostic(String title, String message, String url)", "native Android diagnostic share-sheet bridge"),
        ("safeShareText(message, \"\", 4000)", "bounded diagnostic summary shared through Android"),
        ("Intent.ACTION_SEND", "native share intent"),
        ('"daveban0.github.io".equalsIgnoreCase(sharedUri.getHost())', "share links restricted to the public project domain"),
        ("Intent.EXTRA_TEXT", "guide title and public URL shared as plain text"),
        ("document.querySelectorAll('.app-tab')[4]?.click()", "native More button opening the localized WebView menu"),
        ("setContentDescription(labels[index][1])", "accessible localized native navigation labels"),
        ("setSelected(active)", "selected-state feedback for the current native tab"),
        ("Gravity.BOTTOM", "native navigation pinned to the Activity bottom edge"),
        ("webView.setBackgroundColor(Color.rgb(8, 14, 28))", "dark page-transition background without white flashes"),
        ("setOverScrollMode(View.OVER_SCROLL_NEVER)", "no overscroll bounce during tab taps"),
        ("setHorizontalScrollBarEnabled(false)", "no horizontal WebView scrollbar or accidental sideways drift"),
    ):
        require(marker in activity, f"MainActivity is missing {description}")
    require("layout.addView(webView, new FrameLayout.LayoutParams(\n                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))" in activity,
            "the WebView must remain full-size underneath the fixed native navigation overlay")
    require('<item name="android:windowBackground">#080E1C</item>' in THEME.read_text(encoding="utf-8"),
            "Android window background should match the app shell during page transitions")
    print(f"Android shell validated across {len(pages)} bundled HTML pages and a stable native WebView layout.")


if __name__ == "__main__":
    main()
