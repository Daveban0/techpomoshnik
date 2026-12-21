#!/usr/bin/env python3
"""Dependency-free quality checks for the TechПомощник / Tech Helper static site."""
from __future__ import annotations

import json
import posixpath
import re
import sys
import xml.etree.ElementTree as ET
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import parse_qs, unquote, urlsplit

ROOT = Path(__file__).resolve().parents[1]
GUIDE_TOTAL = max(int(p.stem.removeprefix("guide-")) for p in ROOT.glob("guide-*.html") if re.fullmatch(r"guide-(?:[0-9]{2}|[1-9][0-9]{2})",p.stem))
BASE_URL = "https://daveban0.github.io/techpomoshnik/"
SITE_HOST = "daveban0.github.io"
BASE_PATH = "/techpomoshnik/"
errors: list[str] = []
checks: list[str] = []


def fail(message: str) -> None:
    errors.append(message)


def passed(message: str) -> None:
    checks.append(message)


def read_text(relative: str) -> str:
    path = ROOT / relative
    if not path.is_file():
        fail(f"Missing file: {relative}")
        return ""
    return path.read_text(encoding="utf-8")


def guide_path(number: int, language: str) -> str:
    if language == "ru":
        suffix = f"{number:02d}" if number <= 30 else str(number)
        return f"guide-{suffix}.html"
    return f"en/guide-{number:02d}.html"


def expected_url(relative: str) -> str:
    if relative == "index.html":
        return BASE_URL
    if relative == "en/index.html":
        return BASE_URL + "en/"
    return BASE_URL + relative


def extract_one(pattern: str, content: str, label: str) -> str | None:
    match = re.search(pattern, content, re.DOTALL)
    if not match:
        fail(f"Could not find {label}")
        return None
    return match.group(1)


class LinkCollector(HTMLParser):
    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.links: list[str] = []

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        for key, value in attrs:
            if key.lower() in {"href", "src"} and value:
                self.links.append(value.strip())

    def handle_startendtag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        self.handle_starttag(tag, attrs)


def resolve_local_link(source_file: str, raw_url: str) -> str | None:
    """Return a repository-relative local target; None means external or fragment-only."""
    parsed = urlsplit(raw_url)
    if parsed.scheme and parsed.scheme.lower() not in {"http", "https"}:
        return None
    if parsed.netloc:
        if parsed.hostname != SITE_HOST:
            return None
        path = unquote(parsed.path)
        if path == BASE_PATH.rstrip("/") or path == BASE_PATH:
            relative = "index.html"
        elif path.startswith(BASE_PATH):
            relative = path[len(BASE_PATH):]
        else:
            return None
    else:
        path = unquote(parsed.path)
        if not path:
            return None
        if path.startswith("/"):
            relative = path.lstrip("/")
            if relative.startswith("techpomoshnik/"):
                relative = relative[len("techpomoshnik/"):]
            elif relative == "techpomoshnik":
                relative = "index.html"
        else:
            relative = posixpath.normpath(
                posixpath.join(posixpath.dirname(source_file), path)
            )

    if relative in {"", "."}:
        relative = "index.html" if not source_file.startswith("en/") else "en/index.html"
    if relative.endswith("/"):
        relative += "index.html"
    return relative


def parse_html(path: str) -> tuple[str, LinkCollector]:
    content = read_text(path)
    parser = LinkCollector()
    try:
        parser.feed(content)
        parser.close()
    except Exception as exc:  # HTMLParser is tolerant, but report unexpected parser errors.
        fail(f"{path}: HTML parser error: {exc}")
    return content, parser


def check_page_metadata(path: str, language: str, canonical: str, x_default: str) -> None:
    content, _ = parse_html(path)
    html_lang = re.search(r"<html\b[^>]*\blang=[\"']([^\"']+)", content, re.I)
    if not html_lang or html_lang.group(1).lower() != language:
        fail(f"{path}: expected <html lang=\"{language}\">")

    canonical_match = re.search(
        r"<link\b(?=[^>]*\brel=[\"']canonical[\"'])(?=[^>]*\bhref=[\"']([^\"']+)[\"'])[^>]*>",
        content, re.I
    )
    if not canonical_match or canonical_match.group(1) != canonical:
        fail(f"{path}: canonical URL should be {canonical}")

    alternates = {
        lang: url
        for lang, url in re.findall(
            r"<link\b[^>]*\bhreflang=[\"']([^\"']+)[\"'][^>]*\bhref=[\"']([^\"']+)[\"'][^>]*>",
            content, re.I
        )
    }
    expected = {
        "ru": canonical if language == "ru" else canonical.replace("/en/", "/"),
        "en": canonical if language == "en" else canonical.replace(BASE_URL, BASE_URL + "en/"),
        "x-default": x_default,
    }
    for key, value in expected.items():
        if alternates.get(key) != value:
            fail(f"{path}: hreflang {key} should point to {value}")

    if not re.search(r"<title\b[^>]*>[^<]{3,}</title>", content, re.I):
        fail(f"{path}: missing or empty title")
    if not re.search(r"""<meta\b(?=[^>]*\bname=["']description["'])(?=[^>]*\bcontent=(?:"[^"]{10,}"|'[^']{10,}'))[^>]*>""", content, re.I):
        fail(f"{path}: missing or too-short meta description")
    if not re.search(r"<h1\b[^>]*>[\s\S]*?</h1>", content, re.I):
        fail(f"{path}: missing H1")
    if "guide-undefined.html" in content or "undefined.html" in content:
        fail(f"{path}: contains an undefined guide URL")


def check_guide_pairs() -> None:
    for number in range(1, GUIDE_TOTAL + 1):
        ru = guide_path(number, "ru")
        en = guide_path(number, "en")
        ru_url = expected_url(ru)
        en_url = expected_url(en)
        check_page_metadata(ru, "ru", ru_url, en_url)
        check_page_metadata(en, "en", en_url, en_url)

        ru_content, ru_parser = parse_html(ru)
        en_content, en_parser = parse_html(en)
        if 'href="site.css"' not in ru_content:
            fail(f"{ru}: missing shared responsive stylesheet")
        if 'href="../site.css"' not in en_content:
            fail(f"{en}: missing shared responsive stylesheet")
        ru_target = f"en/guide-{number:02d}.html"
        en_target = ru
        ru_targets = {resolve_local_link(ru, link) for link in ru_parser.links}
        en_targets = {resolve_local_link(en, link) for link in en_parser.links}
        if ru_target not in ru_targets:
            fail(f"{ru}: missing English language switch to {ru_target}")
        if en_target not in en_targets:
            fail(f"{en}: missing Russian language switch to {en_target}")

        for relative, content in ((ru, ru_content), (en, en_content)):
            if 'class="version-note"' not in content:
                fail(f"{relative}: missing device/OS-version compatibility note")
            expected_version_note = "Пункты меню могут отличаться" if relative == ru else "Settings can vary"
            if expected_version_note not in content:
                fail(f"{relative}: compatibility note is missing or in the wrong language")
            if f'data-guide-id="{number}"' not in content or "site-favorites.js" not in content:
                fail(f"{relative}: missing localized save-guide control")
            steps = len(re.findall(r"""class=["'][^"']*\bstep\b""", content, re.I))
            if not steps:
                steps = len(re.findall(r"<li\b", content, re.I))
            if steps < 3:
                fail(f"{relative}: expected at least 3 visible guide steps, found {steps}")
    passed(f"{2 * GUIDE_TOTAL} guide pages have matching canonical, hreflang, page metadata and bilingual device/OS-version notes")


def check_internal_links() -> None:
    html_files = sorted(p for p in ROOT.rglob("*.html") if not {".git", "android-app", "node_modules"}.intersection(p.parts))
    broken: list[str] = []
    for path in html_files:
        relative = path.relative_to(ROOT).as_posix()
        _, parser = parse_html(relative)
        for link in parser.links:
            target = resolve_local_link(relative, link)
            if target is None:
                continue
            if not (ROOT / target).is_file():
                broken.append(f"{relative} -> {link} (missing {target})")
    if broken:
        for item in broken:
            fail("Broken internal link: " + item)
    else:
        passed(f"No broken local href/src links in {len(html_files)} HTML files")


def check_primary_navigation() -> None:
    error_count = len(errors)
    html_files = sorted(
        path for path in ROOT.rglob("*.html")
        if not {".git", "android-app", "node_modules"}.intersection(path.parts) and path.name not in {"404.html", "offline.html", "google2b81bcbe55b36764.html"}
    )
    required = {
        "ru": ("Инструкции", "Диагностика", "Приложения", "Устройства", "О проекте"),
        "en": ("Guides", "Diagnostics", "Apps", "Devices", "About"),
    }
    for path in html_files:
        relative = path.relative_to(ROOT).as_posix()
        content = read_text(relative)
        language = "en" if relative.startswith("en/") else "ru"
        nav_match = re.search(
            r"<nav\b(?=[^>]*\bclass=[\"']site-nav[\"'])[^>]*>([\s\S]*?)</nav>",
            content, re.I
        )
        if not nav_match:
            fail(f"{relative}: shared primary navigation is missing")
            continue
        nav = nav_match.group(1)
        search_label = "Search all guides" if language == "en" else "Поиск по всем инструкциям"
        if relative in ("index.html", "en/index.html"):
            search_id = "q" if language == "en" else "search"
            if f'class="site-nav-search-jump" href="#{search_id}"' not in nav or 'class="site-nav-search"' in nav:
                fail(f"{relative}: homepage should link to its single main search")
        else:
            if 'class="site-nav-search"' not in nav or 'data-local-guide-search' not in nav or 'name="q"' in nav or 'action="index.html"' not in nav:
                fail(f"{relative}: global guide search form is missing or misconfigured")
            if search_label not in nav or 'id="globalSearch"' not in nav:
                fail(f"{relative}: global guide search needs a localized accessible label")
        saved_label = "Saved" if language == "en" else "Сохранённые"
        if f'href="index.html#saved-guides">{saved_label}</a>' not in nav:
            fail(f"{relative}: localized saved-guides shortcut is missing")
        theme_label = "Dark theme" if language == "en" else "Тёмная тема"
        theme_script = "../site-theme.js" if language == "en" else "site-theme.js"
        if 'id="themeToggle"' not in nav or theme_label not in nav:
            fail(f"{relative}: localized global theme control is missing")
        if f'<script src="{theme_script}"></script>' not in content:
            fail(f"{relative}: early theme preference script is missing")
        if not (ROOT / "site-theme.js").is_file():
            fail(f"{relative}: theme script target does not exist")
        if not (path.parent / "index.html").is_file():
            fail(f"{relative}: global search target is missing")
        for label in required[language]:
            if label not in nav:
                fail(f"{relative}: primary navigation is missing {label!r}")
        if 'aria-label="Main navigation"' not in nav_match.group(0) and language == "en":
            fail(f"{relative}: English primary navigation needs an accessible label")
        if 'aria-label="Основная навигация"' not in nav_match.group(0) and language == "ru":
            fail(f"{relative}: Russian primary navigation needs an accessible label")
    favorites_script = read_text("site-favorites.js")
    for marker, description in (
        ('localStorage.getItem(storageKey)', "local saved-guide storage"),
        ('localStorage.setItem(storageKey, JSON.stringify(items))', "saved-guide persistence"),
        ('data-guide-favorite', "guide save controls"),
        ('data-saved-list', "homepage saved-guide list"),
        ('data-saved-filter', "saved-guide search field"),
        ('data-saved-filter-clear', "saved-guide search reset"),
        ('data-saved-sort', "saved-guide sort control"),
        ('Intl.Collator', "localized alphabetic saved-guide sorting"),
        ('sortSelect?.value !== "title"', "saved-guide recent or alphabetical sort modes"),
        ('normalizeSavedSearch', "punctuation-insensitive saved-guide search"),
        ('item.ruTitle} ${item.enTitle}', "search across both localized saved-guide titles"),
        ('addEventListener("storage"', "cross-tab saved-guide synchronization"),
    ):
        if marker not in favorites_script:
            fail(f"site-favorites.js: missing {description}")
    theme_script_content = read_text("site-theme.js")
    for marker, description in (
        ('document.addEventListener("click", event =>', "delegated theme toggle handler"),
        ('localStorage.setItem(themeKey, savedTheme)', "persistent theme preference"),
        ('button.textContent = label', "visible theme action label updates"),
        ('english ? "Light theme" : "Светлая тема"', "light-theme action label"),
        ('english ? "Dark theme" : "Тёмная тема"', "dark-theme action label"),
        ('aria-pressed', "accessible theme state"),
        ('techpomoshnik-text-size', "persistent reading text-size preference"),
        ('text-size-controls', "injected reading text-size controls"),
        ('textSizes = [90, 100, 110, 120, 130]', "bounded, stepwise text scaling"),
        ('nativeBridge.setTextZoom(size)', "native Android WebView text scaling"),
    ):
        if marker not in theme_script_content:
            fail(f"site-theme.js: missing {description}")
    theme_css = read_text("site.css")
    if ('html[data-theme="dark"] body' not in theme_css
            or '.theme-toggle::before{content:"☀"' not in theme_css
            or '.theme-toggle[aria-pressed="true"]::before{content:"☾"}' not in theme_css):
        fail("site.css: dark theme or theme-toggle icon/state indicators are missing or inconsistent")
    if '.text-size-controls' not in theme_css or '.text-size-step:disabled' not in theme_css:
        fail("site.css: accessible reading-size control layout or limit state is missing")
    if len(errors) == error_count:
        passed(f"Shared bilingual navigation, guide search, theme and saved-guide controls are present on {len(html_files)} pages")


def check_filter_accessibility() -> None:
    error_count = len(errors)
    static_pages = (
        "index.html", "en/index.html", "apps.html", "en/apps.html",
        "devices.html", "en/devices.html",
    )
    for path in static_pages:
        content = read_text(path)
        group_match = re.search(
            r'<div\b[^>]*class="[^"]*filters[^"]*"[^>]*>([\s\S]*?)</div>',
            content, re.I
        )
        if not group_match:
            fail(f"{path}: category filter group is missing")
            continue
        buttons = re.findall(r'<button\b[^>]*class="[^"]*filter[^"]*"[^>]*>', group_match.group(1), re.I)
        if not buttons or any("aria-pressed=\"" not in button for button in buttons):
            fail(f"{path}: category filter buttons need initial aria-pressed states")
        if 'item.setAttribute("aria-pressed",String(item===b))' not in content:
            fail(f"{path}: category filter state is not updated for assistive technology")
    for path in ("diagnostics.html", "en/diagnostics.html"):
        content = read_text(path)
        if 'b.setAttribute("aria-pressed",String(state.filter===tag))' not in content:
            fail(f"{path}: dynamic diagnosis filters do not expose selected state")
        if 'focus({preventScroll:true})' not in content:
            fail(f"{path}: keyboard focus is not restored after diagnosis filtering")
    for relative in ("index.html", "en/index.html"):
        homepage = read_text(relative)
        if not all(f'id="{ident}"' in homepage for ident in ("grid", "guideSearchAssist", "guideAssistStatus")):
            fail(f"{relative}: guide search needs a list and accessible status")
    if len(errors) == error_count:
        passed("Category filters expose selected state and diagnostics restore keyboard focus")


def check_pwa_support() -> None:
    public_pages = sorted([*ROOT.glob("*.html"), *ROOT.glob("en/*.html")])
    public_pages = [path for path in public_pages if path.name not in {"404.html", "offline.html", "google2b81bcbe55b36764.html"}]
    for page in public_pages:
        relative = page.relative_to(ROOT).as_posix()
        prefix = "../" if page.parent.name == "en" else ""
        if f'<script src="{prefix}pwa.js" defer></script>' not in read_text(relative):
            fail(f"{relative}: offline/install support and connection notices are not loaded")
    for relative, manifest in (("index.html", "site.webmanifest"), ("en/index.html", "../site-en.webmanifest")):
        content = read_text(relative)
        if f'href="{manifest}"' not in content or ('src="pwa.js"' if relative == "index.html" else 'src="../pwa.js"') not in content:
            fail(f"{relative}: install manifest or offline-support script is missing")
        if 'id="installSite"' not in content or 'id="installStatus"' not in content:
            fail(f"{relative}: localized install control or live status is missing")
        if 'id="downloadOfflineGuides"' not in content or 'id="removeOfflineGuides"' not in content or 'id="offlineLibraryStatus"' not in content:
            fail(f"{relative}: localized offline-library controls or progress status are missing")
    for manifest_file, expected_lang in (("site.webmanifest", "ru"), ("site-en.webmanifest", "en")):
        try:
            manifest = json.loads(read_text(manifest_file))
        except (json.JSONDecodeError, TypeError):
            fail(f"{manifest_file}: invalid web app manifest JSON")
            continue
        expected_start = BASE_PATH if expected_lang == "ru" else BASE_PATH + "en/"
        if (manifest.get("lang") != expected_lang or manifest.get("display") != "standalone"
                or manifest.get("scope") != BASE_PATH or manifest.get("start_url") != expected_start):
            fail(f"{manifest_file}: expected localized standalone settings within the GitHub Pages project scope")
        icon_files = manifest.get("icons", [])
        if not icon_files or any(not (ROOT / icon.get("src", "").lstrip("/").replace("techpomoshnik/", "", 1)).is_file() for icon in icon_files):
            fail(f"{manifest_file}: app icon files are missing")
        if not any("maskable" in icon.get("purpose", "") for icon in icon_files):
            fail(f"{manifest_file}: a dedicated maskable icon is required")
        for icon in icon_files:
            path = ROOT / icon["src"].lstrip("/").replace("techpomoshnik/", "", 1)
            data = path.read_bytes() if path.is_file() else b""
            if not data.startswith(b"\x89PNG\r\n\x1a\n") or len(data) < 24:
                fail(f"{manifest_file}: {icon.get('src')} is not a valid PNG icon")
            elif f"{int.from_bytes(data[16:20], 'big')}x{int.from_bytes(data[20:24], 'big')}" != icon.get("sizes"):
                fail(f"{manifest_file}: {icon.get('src')} does not match its declared size")
    for relative in ("service-worker.js", "pwa.js", "diagnostics-progress.js", "diagnostics-navigation.js", "diagnostics-summary.js", "offline.html", "en/offline.html"):
        if not (ROOT / relative).is_file():
            fail(f"Missing PWA/offline file: {relative}")
    pwa_script = read_text("pwa.js")
    for marker in ('connectionMessages', 'showConnectionState', 'addEventListener("offline"', 'addEventListener("online"', 'aria-atomic'):
        if marker not in pwa_script:
            fail(f"pwa.js: offline status notice is missing {marker!r}")
    connection_styles = read_text("site.css")
    if '.connection-status[data-state="online"]' not in connection_styles or '.connection-status[hidden]' not in connection_styles:
        fail("site.css: localized connection status styles are incomplete")
    if '.site-install-action[hidden]{display:none!important}' not in connection_styles:
        fail("site.css: hidden install/offline actions must not override the hidden attribute")
    for marker in ("offlineMessages", "downloadOfflineGuides", "removeOfflineGuides", "MessageChannel", "offline-guides-progress", "GET_OFFLINE_GUIDES_STATUS", "CLEAR_OFFLINE_GUIDES"):
        if marker not in pwa_script:
            fail(f"pwa.js: missing offline library management behavior {marker!r}")
    worker = read_text("service-worker.js")
    if not re.search(r"(?m)^const CACHE_NAME = `\$\{CACHE_PREFIX\}v[1-9][0-9]*`;$", worker):
        fail("service-worker.js: missing versioned shell cache name")
    for marker in ("OFFLINE_CACHE_NAME", "skipWaiting", "clients.claim", "request.mode !== \"navigate\"", "cacheKey", "diagnostics-progress.js", "diagnostics-navigation.js", "diagnostics-summary.js", "OFFLINE_GUIDE_FILES", "CACHE_OFFLINE_GUIDES", "GET_OFFLINE_GUIDES_STATUS", "CLEAR_OFFLINE_GUIDES", "offline-guides-complete"):
        if marker not in worker:
            fail(f"service-worker.js: missing offline update/cache behavior {marker!r}")
    passed("Installable PWA supports bilingual offline library download, status and cache removal")


def check_sitemap() -> None:
    xml_path = ROOT / "sitemap.xml"
    if not xml_path.is_file():
        fail("Missing sitemap.xml")
        return
    try:
        root = ET.parse(xml_path).getroot()
    except ET.ParseError as exc:
        fail(f"sitemap.xml is not valid XML: {exc}")
        return

    locs = [
        item.text.strip()
        for item in root.iter()
        if item.tag.endswith("loc") and item.text and item.text.strip()
    ]
    text_sitemap = ROOT / "sitemap.txt"
    if not text_sitemap.is_file() or text_sitemap.read_text(encoding="utf-8").splitlines() != locs:
        fail("sitemap.txt must list the same URLs as sitemap.xml, one per line")

    # Verify actual canonical routes rather than only a total that can hide
    # a missing tool in one locale and an unrelated extra URL in the other.
    standalone_pages = (
        "", "apps.html", "diagnostics.html", "about.html", "contact.html",
        "privacy.html", "devices.html", "android-guides.html",
        "windows-guides.html", "smartwatch-guides.html", "file-tools.html",
        "prep.html", "windows-errors.html", "battery-tools.html", "tools.html",
        "connection-help.html", "board-help.html",
    )
    expected_standalone = {
        BASE_URL + prefix + page for prefix in ("", "en/") for page in standalone_pages
    }
    actual_standalone = {url for url in locs if not re.search(r"/guide-\d+\.html$", url)}
    for url in sorted(expected_standalone - actual_standalone):
        fail(f"sitemap.xml is missing the canonical page {url}")
    for url in sorted(actual_standalone - expected_standalone):
        fail(f"sitemap.xml contains an unlisted non-guide page {url}")
    if len(locs) != len(set(locs)):
        fail("sitemap.xml contains duplicate URLs")

    for url in locs:
        parsed = urlsplit(url)
        if parsed.hostname != SITE_HOST or not parsed.path.startswith(BASE_PATH):
            fail(f"sitemap.xml contains an unexpected URL: {url}")
            continue
        rel = parsed.path[len(BASE_PATH):]
        target = rel or "index.html"
        if target.endswith("/"):
            target += "index.html"
        if not (ROOT / target).is_file():
            fail(f"sitemap URL has no matching file: {url} -> {target}")

    for language in ("ru", "en"):
        count = sum(
            1 for url in locs
            if ("/en/guide-" in url) == (language == "en")
            and re.search(r"/guide-\d+\.html$", url)
        )
        if count != GUIDE_TOTAL:
            fail(f"sitemap.xml should list {GUIDE_TOTAL} {language} guides, found {count}")

    sitemap_ns = "http://www.sitemaps.org/schemas/sitemap/0.9"
    xhtml_ns = "http://www.w3.org/1999/xhtml"
    for item in root.findall(f"{{{sitemap_ns}}}url"):
        location = item.findtext(f"{{{sitemap_ns}}}loc", "")
        suffix = location[len(BASE_URL):] if location.startswith(BASE_URL) else ""
        if suffix == "en/" or suffix.startswith("en/"):
            relative = suffix[3:] if suffix.startswith("en/") else ""
            ru_url, en_url = BASE_URL + relative, BASE_URL + "en/" + relative
        else:
            ru_url, en_url = location, BASE_URL + "en/" + suffix
        alternatives = {
            link.get("hreflang"): link.get("href")
            for link in item.findall(f"{{{xhtml_ns}}}link")
            if link.get("rel") == "alternate"
        }
        expected_alternatives = {"ru": ru_url, "en": en_url, "x-default": en_url}
        if alternatives != expected_alternatives:
            fail(f"sitemap.xml is missing correct RU/EN hreflang alternatives for {location}")

    robots = read_text("robots.txt")
    if BASE_URL + "sitemap.xml" not in robots:
        fail("robots.txt does not reference the current sitemap URL")
    passed(f"sitemap.xml is valid, has {len(set(locs))} URLs, bilingual hreflang alternates and all targets exist")


def check_homepage_search_metadata() -> None:
    expected = {
        "index.html": ("ru", BASE_URL, "Техпомощник", "Техпомощник"),
        "en/index.html": ("en", BASE_URL + "en/", "TechПомощник", "Tech Helper"),
    }
    for path, (language, url, brand, title_term) in expected.items():
        content = read_text(path)
        if title_term not in re.search(r"<title>([\s\S]*?)</title>", content, re.I).group(1):
            fail(f"{path}: page title should include the brand searched by users")
        if brand not in content:
            fail(f"{path}: homepage metadata should include the exact brand spelling")
        match = re.search(r'<script\b[^>]*type=["\']application/ld\+json["\'][^>]*>([\s\S]*?)</script>', content, re.I)
        if not match:
            fail(f"{path}: website structured data is missing")
            continue
        try:
            schema = json.loads(match.group(1))
        except json.JSONDecodeError as exc:
            fail(f"{path}: invalid website structured data: {exc}")
            continue
        graph = schema.get("@graph", [])
        website = next((item for item in graph if item.get("@type") == "WebSite"), None)
        webpage = next((item for item in graph if item.get("@type") == "WebPage"), None)
        if not website or website.get("url") != BASE_URL or language not in website.get("inLanguage", ""):
            fail(f"{path}: WebSite schema needs the canonical URL and correct language")
        elif brand != website.get("name") and brand not in website.get("alternateName", []):
            fail(f"{path}: WebSite schema is missing the queried brand name")
        if not webpage or webpage.get("url") != url:
            fail(f"{path}: WebPage schema does not match the canonical page")
        if website and "SearchAction" not in json.dumps(website.get("potentialAction", {})):
            fail(f"{path}: WebSite schema should describe the on-site search")
    passed("Russian and English homepages expose matching brand metadata and structured website search data")


def parse_app_list(path: str) -> list[dict[str, str]]:
    content = read_text(path)
    start = content.find("const apps = [")
    if start < 0:
        fail(f"{path}: could not find apps array")
        return []
    end = content.find("\n];", start)
    if end < 0:
        fail(f"{path}: apps array is not closed")
        return []
    block = content[start:end]
    pattern = re.compile(
        r'\{name:"([^"]+)",icon:"([^"]+)",cat:"([^"]+)",platform:"([^"]+)",desc:"([^"]+)",url:"([^"]+)"\}'
    )
    return [
        {"name": m[1], "icon": m[2], "category": m[3],
         "platform": m[4], "description": m[5], "url": m[6]}
        for m in pattern.finditer(block)
    ]


def check_app_directories() -> None:
    ru = parse_app_list("apps.html")
    en = parse_app_list("en/apps.html")
    if len(ru) != 20 or len(en) != 20:
        fail(f"App directories should each contain 20 entries (RU={len(ru)}, EN={len(en)})")
    if [x["url"] for x in ru] != [x["url"] for x in en]:
        fail("Russian and English app directories do not have the same source URLs in the same order")
    if [x["icon"] for x in ru] != [x["icon"] for x in en]:
        fail("Russian and English app directories do not have matching app icons/order")
    if [
        "Cross-platform" if x["platform"] == "Для нескольких устройств" else x["platform"]
        for x in ru
    ] != [x["platform"] for x in en]:
        fail("Russian and English app directories have different platform assignments")

    for path in ("apps.html", "en/apps.html"):
        content = read_text(path)
        header = re.search(r"<header\b[\s\S]*?</header>", content, re.I)
        nav = re.search(r"<nav\b[\s\S]*?</nav>", header.group(0), re.I) if header else None
        if not nav:
            fail(f"{path}: missing language switch in header")
        elif re.search(r"Guides|Diagnostics|Инструкции|Диагностика", nav.group(0), re.I):
            fail(f"{path}: extra navigation links remain in the app directory header")
        for marker, description in (
            ('class="skip-link"', "skip link"),
            ('id="main-content"', "main content target"),
            ('id="clearSearch"', "clear-search control"),
            ('id="sort"', "sort control"),
            ('aria-live="polite"', "live result count"),
        ):
            if marker not in content:
                fail(f"{path}: missing accessible app-directory {description}")
        if 'clearSearch.addEventListener("click"' not in content or 'sort.addEventListener("change"' not in content:
            fail(f"{path}: app-directory sort or clear-search control is not wired up")
        for marker, description in (
            ('window.localGuideSearch.read(window.location)', "restored app search query"),
            ('initialParams.get("topic")', "restored app platform filter"),
            ('searchParams.set("topic",category)', "shareable app platform filter"),
            ('searchParams.set("sort",sort.value)', "shareable app sort order"),
        ):
            if marker not in content:
                fail(f"{path}: missing {description}")
        if "play.google.com/store/search?" in content:
            fail(f"{path}: an app card still points to a generic Play Store search instead of a specific source")
        if "Wear Installer 2" in content:
            fail(f"{path}: third-party app-installer recommendation remains in the public directory")
    for path, markers in (
        ("apps.html", ('appNoun=countLast===1&&countLastTwo!==11?', '"приложение"', '"приложения"', '"приложений"')),
        ("en/apps.html", ('found.length===1?" app":" apps"',)),
        ("devices.html", ('deviceNoun=countLast===1&&countLastTwo!==11?', '"категория устройств"', '"категории устройств"', '"категорий устройств"')),
        ("en/devices.html", ('found.length===1?" device category":" device categories"',)),
    ):
        content = read_text(path)
        if any(marker not in content for marker in markers):
            fail(f"{path}: result counts need correct singular and plural labels")
    required_sources = (
        "https://play.google.com/store/apps/details?id=com.thewizrd.simplewear",
        "https://play.google.com/store/apps/details?id=com.google.android.apps.fitness",
        "https://support.google.com/wearos/answer/7664632",
        "https://signal.org/download/",
        "https://play.google.com/store/apps/details?id=com.google.android.apps.authenticator2",
        "https://proton.me/drive",
        "https://rufus.ie/",
    )
    for url in required_sources:
        if url not in read_text("apps.html") or url not in read_text("en/apps.html"):
            fail(f"App directory is missing a verified direct source: {url}")
    passed("Both app directories contain 20 aligned apps, verified direct sources, accessible search, sorting and clear controls")


def parse_device_list(path: str) -> list[dict]:
    content = read_text(path)
    match = re.search(r"const devices=(\[[\s\S]*?\]);", content)
    if not match:
        fail(f"{path}: device knowledge data was not found")
        return []
    try:
        return json.loads(match.group(1))
    except json.JSONDecodeError as exc:
        fail(f"{path}: device knowledge data is invalid JSON: {exc}")
        return []


def check_device_knowledge() -> None:
    expected = {"android-phone", "iphone", "android-tablet", "windows-pc", "mac", "smartwatch", "router", "printer", "headphones", "smart-tv", "external-storage", "webcam"}
    ru = parse_device_list("devices.html")
    en = parse_device_list("en/devices.html")
    for path, items in (("devices.html", ru), ("en/devices.html", en)):
        ids = [item.get("id") for item in items]
        if set(ids) != expected or len(ids) != len(expected):
            fail(f"{path}: expected twelve unique device reference entries")
        for item in items:
            for field in ("name", "cat", "desc", "url"):
                if not isinstance(item.get(field), str) or len(item[field].strip()) < 4:
                    fail(f"{path}: incomplete device entry {item.get('id')} ({field})")
            if len(item.get("checks", [])) < 3 or not item.get("url", "").startswith("https://"):
                fail(f"{path}: device entry {item.get('id')} needs checks and a secure support link")
        content = read_text(path)
        search_label = 'aria-label="Device search"' if path == "en/devices.html" else 'aria-label="Поиск устройств"'
        if '<form class="search" id="deviceSearchForm" role="search" ' + search_label + '>' not in content:
            fail(f"{path}: device search landmark needs a unique accessible name")
        for marker in ('id="deviceSearch"', 'id="deviceGrid"', 'id="deviceCount"', 'id="deviceEmpty"', 'id="main-content"'):
            if marker not in content:
                fail(f"{path}: missing device knowledge interface element {marker}")
        if 'addEventListener("input",render)' not in content or 'data-filter' not in content:
            fail(f"{path}: device search or category filters are not interactive")
        for marker, description in (
            ('window.localGuideSearch.read(window.location)', "restored device search query"),
            ('initialParams.get("topic")', "restored device category filter"),
            ('searchParams.set("topic",category)', "shareable device category filter"),
            ('id="clearDeviceFilters"', "clear action for empty search results"),
            ('getElementById("clearDeviceFilters").addEventListener', "working empty-search reset"),
        ):
            if marker not in content:
                fail(f"{path}: missing {description}")
    if len(ru) == len(en) and [x.get("id") for x in ru] != [x.get("id") for x in en]:
        fail("Russian and English device knowledge entries are not aligned")
    for path in ("index.html", "en/index.html"):
        content = read_text(path)
        if 'devices-title' not in content or 'href="devices.html"' not in content:
            fail(f"{path}: homepage does not promote the device knowledge base")
    passed("Bilingual device knowledge base has twelve aligned device entries, searchable filters and official support links")



def extract_diagnostics(path: str) -> dict | None:
    content = read_text(path)
    match = re.search(r"const data=(\{[\s\S]*?\});\s*const devices", content)
    if not match:
        fail(f"{path}: diagnostics data object not found")
        return None
    try:
        return json.loads(match.group(1))
    except json.JSONDecodeError as exc:
        fail(f"{path}: diagnostics data is not valid JSON: {exc}")
        return None


def check_diagnostics() -> None:
    ru = extract_diagnostics("diagnostics.html")
    en = extract_diagnostics("en/diagnostics.html")
    if not ru or not en:
        return
    mapping = {"Android": "Android", "Windows": "Windows", "Умные часы": "Smartwatches"}
    expected_counts = {"Android": 13, "Windows": 15, "Умные часы": 12}
    if set(mapping) != set(ru) or set(mapping.values()) != set(en):
        fail("Diagnostics device groups differ between Russian and English")
        return

    allowed_levels = {"normal", "caution", "service"}
    for ru_group, en_group in mapping.items():
        ru_issues, en_issues = ru[ru_group], en[en_group]
        if len(ru_issues) != expected_counts[ru_group]:
            fail(f"Diagnostics should contain {expected_counts[ru_group]} scenarios for {ru_group}; found {len(ru_issues)}")
        if len(ru_issues) != len(en_issues):
            fail(f"Diagnostics issue count differs for {ru_group}/{en_group}")
            continue
        ru_ids = [item.get("id") for item in ru_issues]
        en_ids = [item.get("id") for item in en_issues]
        if ru_ids != en_ids or len(ru_ids) != len(set(ru_ids)):
            fail(f"Diagnostics scenario IDs differ or repeat for {ru_group}/{en_group}")
        for index, (ru_issue, en_issue) in enumerate(zip(ru_issues, en_issues), start=1):
            label = f"{ru_group} scenario {index}"
            for issue, language in ((ru_issue, "ru"), (en_issue, "en")):
                if issue.get("level") not in allowed_levels:
                    fail(f"{label} ({language}): invalid severity level")
                if len(issue.get("steps", [])) < 4:
                    fail(f"{label} ({language}): expected at least four first-check steps")
                if len(issue.get("next", [])) < 2:
                    fail(f"{label} ({language}): expected at least two follow-up steps")
                for field in ("name", "desc", "category", "time", "stopWhen", "safe"):
                    if not isinstance(issue.get(field), str) or len(issue[field].strip()) < 4:
                        fail(f"{label} ({language}): missing or too-short {field}")
                if not issue.get("articles"):
                    fail(f"{label} ({language}): no related guide links")
                source = issue.get("source")
                if source is not None and (
                    not isinstance(source, list) or len(source) != 2 or
                    not all(isinstance(part, str) and part.strip() for part in source) or
                    urlsplit(source[1]).scheme != "https" or not urlsplit(source[1]).hostname
                ):
                    fail(f"{label} ({language}): official support source must be a labelled HTTPS link")
            ru_articles = ru_issue.get("articles", [])
            en_articles = en_issue.get("articles", [])
            ru_guides = [item[1] for item in ru_articles if isinstance(item, list) and len(item) == 2]
            en_guides = [item[1] for item in en_articles if isinstance(item, list) and len(item) == 2]
            if len(ru_guides) != len(ru_articles) or len(en_guides) != len(en_articles):
                fail(f"Diagnostics related-guide format is invalid for {label}")
            if ru_guides != en_guides:
                fail(f"Diagnostics links differ for {label}")
            for relative_path, language, articles in (
                ("diagnostics.html", "ru", ru_articles),
                ("en/diagnostics.html", "en", en_articles),
            ):
                for article in articles:
                    if not isinstance(article, list) or len(article) != 2:
                        continue
                    link = urlsplit(article[1])
                    target = (ROOT / posixpath.join(posixpath.dirname(relative_path), link.path)).resolve()
                    if link.scheme or link.netloc or not target.is_file() or ROOT.resolve() not in target.parents:
                        fail(f"Diagnostics guide link is missing: {relative_path} -> {article[1]}")
                    if link.path == "diagnostics.html" and link.query:
                        params = parse_qs(link.query)
                        issue_set = ru if language == "ru" else en
                        target_device = params.get("device", [""])[0]
                        target_issue = params.get("issue", [""])[0]
                        if not any(item.get("id") == target_issue for item in issue_set.get(target_device, [])):
                            fail(f"Diagnostics scenario link is missing: {relative_path} -> {article[1]}")
                    if language == "en" and re.search(r"[А-Яа-яЁё]", article[0]):
                        fail(f"English diagnostics contains an untranslated guide label: {article[0]}")
            if re.search(r"мин", en_issue.get("time", ""), re.I):
                fail(f"{label}: English estimated time is not localised")
            if ru_issue.get("id") != en_issue.get("id"):
                fail(f"Diagnostics IDs differ for {label}")

    required_ui = [
        "device-grid", "issue-search", "diagnosticsSearchHelp", "filters", "issue-grid",
        "step-list", "check-progress", "more-box", "stop-text",
        "safe-text", "related-list", "not-solved", "solved", "share-diagnostic", "share-diagnostic-summary", "diagnostic-share-status",
        "copy-diagnostic-summary", "diagnostic-summary-status", "diagnostic-summary-fallback", "diagnostic-summary-text"
    ]
    for path in ("diagnostics.html", "en/diagnostics.html"):
        content = read_text(path)
        for marker in required_ui:
            if f'id="{marker}"' not in content:
                fail(f"{path}: missing interactive diagnostics component {marker}")
        prefix = "../" if path.startswith("en/") else ""
        if f'<script src="{prefix}diagnostics-progress.js"></script>' not in content:
            fail(f"{path}: tab-scoped diagnostic recovery helper is missing")
        if f'<script src="{prefix}diagnostics-navigation.js"></script>' not in content or "TechPomoshnikDiagnosticsNavigation.create" not in content:
            fail(f"{path}: browser and Android diagnostic back navigation is missing")
        for marker in ("navigation?.forward(name)", "navigation.back(\"device\")", "navigation.back(\"issues\")", "navigation?.reset()"):
            if marker not in content:
                fail(f"{path}: diagnostic navigation is missing {marker}")
        if f'<script src="{prefix}diagnostics-summary.js"></script>' not in content or "TechPomoshnikDiagnosticSummary.format" not in content:
            fail(f"{path}: copyable troubleshooting summary helper is missing")
        for marker in ("TechPomoshnikDiagnosticsProgress.restoreInitial", "TechPomoshnikDiagnosticsProgress.createShareURL", "TechPomoshnikDiagnosticsProgress.save", "TechPomoshnikDiagnosticsProgress.createLanguageSwitchURL", "updateLanguageSwitch()", "new Set(savedProgress?.checked||[])", "async function shareDiagnostic()", "async function shareDiagnosticSummary()", "buildDiagnosticSummary()", "link[rel=\"canonical\"]"):
            if marker not in content:
                fail(f"{path}: diagnostic progress does not restore and save {marker}")
        expected_search_script = f'<script src="{prefix}smart-search.js"></script>'
        if expected_search_script not in content or "window.rankGuideSearch" not in content:
            fail(f"{path}: diagnostics does not use shared relevance-ranked search")
        if 'aria-describedby="diagnosticsSearchHelp"' not in content or "diagnostics-search-help" not in content:
            fail(f"{path}: diagnostics search examples or accessible description are missing")
        if "function renderIssues()" not in content or "function renderDetail()" not in content:
            fail(f"{path}: missing diagnostics rendering logic")
        for marker in ("function localizedCount(count,ruForms,enForms)", "localizedCount(found.length", "localizedCount(data[device.id].length"):
            if marker not in content:
                fail(f"{path}: missing localized singular/plural count {marker}")
        if "issue-search" not in content or not re.search(r"""addEventListener\(["']input["']""", content):
            fail(f"{path}: issue search is not wired up")
        if "prefers-reduced-motion" not in content:
            fail(f"{path}: reduced-motion support is missing")

    if "sessionStorage" not in read_text("diagnostics-progress.js"):
        fail("diagnostics-progress.js must keep diagnostic state in per-tab session storage")
    for privacy_path, markers in (("privacy.html", ("вкладке", "не отправляются на сервер", "кэше браузера", "размер текста для чтения", "отметки шагов", "Заметка к каждой инструкции", "не отправляется на сервер")), ("en/privacy.html", ("current tab", "not sent to a server", "caches the site shell", "reading text size", "checked guide steps", "A note for each guide", "not sent to a server"))):
        privacy = read_text(privacy_path)
        if any(marker not in privacy for marker in markers):
            fail(f"{privacy_path}: local diagnostics progress storage is not transparently explained")
    if ".diagnostics-search-help" not in read_text("site.css"):
        fail("site.css is missing diagnostics search helper styling")
    passed("Diagnostics has 40 aligned scenarios, synonym-aware search, reload-safe checklists, shareable issue links and safety guidance")


def check_homepages() -> None:
    ru = read_text("index.html")
    start = ru.find("const articles=[")
    end = ru.find("\n];", start)
    if start < 0 or end < 0:
        fail("Russian homepage article catalogue was not found")
    else:
        block = ru[start:end]
        titles = re.findall(r'title:"([^"]+)"', block)
        descriptions = re.findall(r'desc:"([^"]+)"', block)
        if len(titles) != GUIDE_TOTAL:
            fail(f"Russian homepage should have {GUIDE_TOTAL} guide cards, found {len(titles)}")
        if len(descriptions) != GUIDE_TOTAL:
            fail(f"Russian homepage should have {GUIDE_TOTAL} card descriptions, found {len(descriptions)}")
        if any("Практические проверки" in text for text in descriptions):
            fail("Russian homepage still contains generic placeholder card descriptions")

    en = read_text("en/index.html")
    match = re.search(r"const items=(\[[\s\S]*?\]);\s*window\.guideResumeTitles", en)
    if not match:
        fail("English homepage items array was not found")
    else:
        try:
            items = json.loads(match.group(1))
        except json.JSONDecodeError as exc:
            fail(f"English homepage items array is invalid JSON: {exc}")
            items = []
        expected = {f"guide-{n:02d}.html" for n in range(1, GUIDE_TOTAL + 1)}
        actual = {item.get("url") for item in items}
        if len(items) != GUIDE_TOTAL or actual != expected:
            fail(f"English homepage should have exactly {GUIDE_TOTAL} unique guide cards; found {len(items)}")
        for item in items:
            if not item.get("title") or not item.get("desc"):
                fail(f"English homepage has an incomplete card: {item.get('url')}")
            if "Practical checks and safe first steps" in item.get("desc", ""):
                fail(f"English homepage contains a generic placeholder for {item.get('url')}")
    for path, input_id, search_form in (
        ("index.html", 'id="search"', '<form class="search" id="searchForm" role="search" aria-label="Поиск по инструкциям">'),
        ("en/index.html", 'id="q"', '<form class="search" id="searchForm" role="search" aria-label="Guide search">'),
    ):
        content = read_text(path)
        if input_id not in content or 'id="guideSearchAssist"' not in content or 'id="guideAssistList"' not in content:
            fail(f"{path}: search field is missing its guide suggestion list")
        if 'createGuideSearchAssist' not in content:
            fail(f"{path}: guide suggestions are not populated with titles and categories")
        if search_form not in content or 'type="submit"' not in content:
            fail(f"{path}: search control is not a semantic, working submit form")
        short_placeholder = 'placeholder="Что не работает?"' if path == "index.html" else 'placeholder="What isn\'t working?"'
        if short_placeholder not in content:
            fail(f"{path}: concise search placeholder should fit on mobile screens")
        count_marker = 'guideNoun=countLast===1&&countLastTwo!==11?' if path == "index.html" else 'found.length===1?" guide":" guides"'
        if count_marker not in content:
            fail(f"{path}: result count needs correct singular and plural labels")
        if 'getElementById("searchForm").addEventListener("submit"' not in content or 'window.scrollGuideResults();' not in content:
            fail(f"{path}: search submission does not run the search and move to the results")
        topic_key = "filter" if path == "index.html" else "cat"
        topic_value = "category" if path == "index.html" else "cat"
        for marker, description in (
            ('window.localGuideSearch.read(window.location)', "shared-search URL restoration"),
            ('initialParams.get("topic")', "shared category-filter URL restoration"),
            (f'button.dataset.{topic_key}===initialTopic', "category filter selection from URL"),
            (f'searchParams.set("topic",{topic_value})', "shareable category-filter URL updates"),
            ('id="emptyQuery"', "specific no-results explanation"),
            ('id="clearGuideSearch"', "clear-search action on no-results"),
            ('getElementById("clearGuideSearch").addEventListener', "working no-results clear action"),
        ):
            if marker not in content:
                fail(f"{path}: missing {description}")
    passed(f"Both homepages contain {GUIDE_TOTAL} guide cards, search suggestions and clear no-results actions")


def check_smart_search() -> None:
    script_path = ROOT / "smart-search.js"
    if not script_path.is_file():
        fail("Missing shared smart-search.js")
        return
    script = read_text("smart-search.js")
    for marker in ("rankGuideSearch", "synonymGroups", "distanceOne", "normalize", "exactTitles", "exactAliasGroup", "minimumMatches", "ru:", "en:"):
        if marker not in script:
            fail(f"Smart search is missing {marker}")
    for path, src in (
        ("index.html", '<script src="smart-search.js"></script>'),
        ("en/index.html", '<script src="../smart-search.js"></script>'),
    ):
        content = read_text(path)
        if src not in content or "window.rankGuideSearch" not in content:
            fail(f"{path}: shared smart-search is not loaded or used")
        if 'aria-describedby="searchHelp"' not in content or 'id="searchHelp"' not in content:
            fail(f"{path}: accessible search guidance is missing")
    if ".search-help" not in read_text("site.css"):
        fail("site.css is missing search-help styling")
    passed("Russian and English homepage search supports synonyms, typo tolerance and relevance ranking")


def check_privacy_search_state() -> None:
    requirements = (
        ("privacy.html", ("после знака <code>#</code>", "Не вводите в поиск конфиденциальные сведения", "с первым запросом")),
        ("en/privacy.html", ("after the <code>#</code> sign", "Do not search for confidential information", "initial page request")),
    )
    for path, markers in requirements:
        content = read_text(path)
        if any(marker not in content for marker in markers):
            fail(f"{path}: privacy notice must explain local search and legacy query links")
    for path in ("index.html", "en/index.html", "apps.html", "en/apps.html", "devices.html", "en/devices.html"):
        content = read_text(path)
        if 'window.localGuideSearch.write(shareUrl,rawQuery)' not in content or 'searchParams.set("q"' in content:
            fail(f"{path}: user search text must not be written to the HTTP query string")
    passed("Privacy notices explain local search URLs and the exception for old links")


def check_guide_feedback() -> None:
    script = read_text("related-guides.js")
    if "contact.html?" in script or "guide-feedback-choice" in script:
        fail("Guide page still prompts readers to submit to a retired feedback form")
    for path in ("contact.html", "en/contact.html"):
        content = read_text(path)
        if "data-feedback-paused" not in content or re.search(r"formspree\.io/f/|method=.{0,1}post|<textarea", content, re.I):
            fail(f"{path}: feedback must be paused, without a submission endpoint or message field")
    for path in ("index.html", "en/index.html"):
        content = read_text(path)
        if "ask=guide&search=" in content or 'id="requestGuide"' in content:
            fail(f"{path}: no-results state must not forward search text to an inactive feedback page")
    passed("The public website does not submit feedback to an external service")


def check_guide_sharing() -> None:
    script = read_text("related-guides.js")
    if 'favicon.href = "/techpomoshnik/favicon.ico"' not in script or "document.head.append(favicon)" not in script:
        fail("Shared guide script must install the site favicon on every guide page")
    for marker in ("printButton", "window.print()", "Распечатать инструкцию", "Print guide"):
        if marker not in script:
            fail(f"Guide print action is missing {marker}")
    css = read_text("site.css")
    if "@media print" not in css or ".guide-share" not in css:
        fail("Print stylesheet is missing or does not hide interactive guide controls")
    if "reading-progress" not in script or "aria-valuenow" not in script or "updateReadingProgress" not in script:
        fail("Guide reading progress indicator is missing accessible scroll tracking")
    for marker in ("back-to-top", "updateBackToTop", "window.scrollTo", "Вернуться к началу страницы", "Back to top"):
        if marker not in script:
            fail(f"Guide back-to-top control is missing {marker}")
    if ".back-to-top.is-visible" not in css or "@media(prefers-reduced-motion:reduce)" not in css:
        fail("Back-to-top control must have visible, responsive, reduced-motion-aware styles")
    css = read_text("site.css")
    if ".reading-progress-fill" not in css:
        fail("site.css is missing reading progress indicator styles")

    for marker in (
        "guide-share", "navigator.share", "navigator.clipboard.writeText",
        "copyPageLink", "aria-live", "window.location.href", "link[rel=\"canonical\"]",
        "shareGuide(guideTitle, targetUrl)"
    ):
        if marker not in script:
            fail(f"Guide sharing script is missing {marker}")
    css = read_text("site.css")
    if ".guide-share-button" not in css or ".guide-share-status" not in css:
        fail("site.css is missing visible guide-sharing controls or status styles")
    for marker in ("speechSynthesis", "SpeechSynthesisUtterance", "utterance.lang = voice.lang", "utterance.voice = voice", "voice.localService === true", "speech.pause()", "speech.resume()", "speech.cancel()", "setAttribute(\"aria-label\", label)", "aria-live"):
        if marker not in script:
            fail(f"Guide read-aloud feature is missing {marker}")
    if ".guide-audio" not in css or ".guide-audio-button" not in css or ".guide-audio" not in css[css.find("@media print"):]:
        fail("site.css is missing read-aloud controls or print suppression")
    for marker in ("guide-step-progress", "techpomoshnik-guide-progress-", "article.querySelectorAll(\":scope > ol > li, :scope > section.step\")", "localStorage.setItem(stepKey", "aria-live", "stepChecks.filter"):
        if marker not in script:
            fail(f"Guide checklist is missing {marker}")
    if ".guide-step-checkbox:focus-visible" not in css or ".guide-step-reset" not in css:
        fail("site.css is missing accessible guide checklist controls")
    for marker in ("guide-notes", "techpomoshnik-guide-notes-", "noteField.maxLength = 1000", "localStorage.setItem(noteKey", "localStorage.removeItem(noteKey)", "noteCopy.failed", "noteCopy.copied", "copyNoteButton"):
        if marker not in script:
            fail(f"Guide note feature is missing {marker}")
    if ".guide-notes textarea" not in css or ".guide-notes-copy" not in css or ".guide-notes-clear" not in css or ".guide-notes" not in css[css.find("@media print"):]:
        fail("site.css is missing private note controls or print suppression")
    for path in ("guide-01.html", "en/guide-01.html"):
        content = read_text(path)
        expected = 'src="related-guides.js"' if path == "guide-01.html" else 'src="../related-guides.js"'
        if expected not in content:
            fail(f"{path}: shared guide script is not loaded")
    passed(f"All {2 * GUIDE_TOTAL} guides receive private bilingual notes with copy controls, saved step checklists, accessible read-aloud controls and native sharing")


def check_shared_assets_and_info_pages() -> None:
    for home in ("index.html", "en/index.html"):
        content = read_text(home)
        for marker in ('id="saved-guides"', 'data-saved-list', 'data-saved-filter-wrap', 'data-saved-sort', 'data-saved-filter', 'data-saved-filter-clear', 'data-saved-no-match', 'site-favorites.js'):
            if marker not in content:
                fail(f"{home}: saved-guide list, filter or local storage script is missing {marker}")
    css = read_text("site.css")
    if ":focus-visible" not in css:
        fail("site.css is missing a visible keyboard-focus style")
    if "prefers-reduced-motion" not in css:
        fail("site.css is missing reduced-motion support")

    page_pairs = [
        ("index.html", "en/index.html"),
        ("apps.html", "en/apps.html"),
        ("diagnostics.html", "en/diagnostics.html"),
        ("about.html", "en/about.html"),
        ("contact.html", "en/contact.html"),
        ("privacy.html", "en/privacy.html"),
    ]
    for ru, en in page_pairs:
        if not (ROOT / ru).is_file() or not (ROOT / en).is_file():
            fail(f"Missing page pair: {ru} / {en}")
            continue
        ru_url, en_url = expected_url(ru), expected_url(en)
        check_page_metadata(ru, "ru", ru_url, en_url)
        check_page_metadata(en, "en", en_url, en_url)
    passed("Shared accessibility CSS and six bilingual page pairs checked")


def main() -> int:
    check_guide_pairs()
    check_internal_links()
    check_primary_navigation()
    check_filter_accessibility()
    check_pwa_support()
    check_sitemap()
    check_homepage_search_metadata()
    check_app_directories()
    check_device_knowledge()
    check_diagnostics()
    check_homepages()
    check_smart_search()
    check_privacy_search_state()
    check_guide_feedback()
    check_guide_sharing()
    check_shared_assets_and_info_pages()

    print("TechПомощник / Tech Helper — static-site validation")
    for item in checks:
        print(f"PASS: {item}")
    if errors:
        print(f"\nFAILED: {len(errors)} issue(s)")
        for item in errors:
            print(f" - {item}")
        return 1
    print("\nAll automated checks passed.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
