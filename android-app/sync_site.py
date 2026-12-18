#!/usr/bin/env python3
"""Bundle the bilingual site and inject the native-style shell for Android."""
from __future__ import annotations

import re
import shutil
import sys
from pathlib import Path

PROJECT = Path(__file__).resolve().parent
REPOSITORY = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else PROJECT.parent
DESTINATION = PROJECT / "app" / "src" / "main" / "assets" / "site"

ROOT_FILES = [
    "index.html", "prep.html", "prep.css", "prep.js", "windows-errors.html", "windows-errors.css", "windows-errors.js", "battery-tools.html", "battery-tools.css", "battery-tools.js", "tools.html", "tools-directory.css", "tools-directory.js", "cases.html", "file-tools.html", "about.html", "apps.html", "contact.html", "devices.html",
    "android-guides.html", "windows-guides.html", "smartwatch-guides.html",
    "diagnostics.html", "privacy.html", "404.html", "offline.html", "offline-recovery.css", "offline-recovery.js", "site-status.js", "site.css", "site-theme.js", "cases.css", "file-tools.css", "file-tools.js", "case-store.js", "case-draft.js", "cases.js", "privacy-controls.js", "privacy-controls.css", "privacy-backup.js", "privacy-backup.css", "motion.js",
    "site-favorites.js", "smart-search.js", "app-search.js", "related-guides.js", "stereo-check.js", "keyboard-check.js", "screen-check.js", "frame-check.js", "input-check.js", "input-check.css", "microphone-check.js", "microphone-check.css", "camera-check.js", "camera-check.css", "network-check.js", "network-check.css", "diagnostics-progress.js", "diagnostics-search.js", "diagnostic-toolbox.js", "diagnostics-navigation.js", "diagnostics-summary.js", "port-chooser.js", "platform-search.js", "device-compare-link.js", "pwa.js", "service-worker.js",
    "site.webmanifest", "site-en.webmanifest", "favicon.ico",
]
APP_SHELL_FILES = ["app-shell.css", "app-shell.js"]


def main() -> None:
    sources = [REPOSITORY / name for name in ROOT_FILES]
    sources.extend(sorted(REPOSITORY.glob("guide-*.html")))
    sources.extend(sorted((REPOSITORY / "en").glob("*.html")))
    sources.extend(sorted((REPOSITORY / "icons").glob("*.png")))
    shell_sources = [PROJECT / name for name in APP_SHELL_FILES]
    missing = [str(path.relative_to(REPOSITORY)) for path in sources if not path.is_file()]
    missing.extend(str(path.relative_to(PROJECT)) for path in shell_sources if not path.is_file())
    if missing:
        raise SystemExit("Missing app/site files: " + ", ".join(missing))

    if DESTINATION.exists():
        shutil.rmtree(DESTINATION)
    DESTINATION.mkdir(parents=True)
    for source in sources:
        relative = source.relative_to(REPOSITORY)
        target = DESTINATION / relative
        target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(source, target)
        if target.suffix.lower() == ".html":
            page = target.read_text(encoding="utf-8")
            prefix = "../" if relative.parts[0] == "en" else ""
            injection = (
                '\n<meta name="techpomoshnik-native-app" content="true">'
                f'\n<link rel="stylesheet" href="{prefix}app-shell.css">'
                f'\n<script src="{prefix}app-shell.js" defer></script>\n'
            )
            page, count = re.subn(r"</head>", injection + "</head>", page, count=1, flags=re.IGNORECASE)
            if count != 1:
                raise SystemExit(f"Could not inject mobile shell into {relative}")
            target.write_text(page, encoding="utf-8")

    for source in shell_sources:
        shutil.copy2(source, DESTINATION / source.name)
    print(f"Bundled {len(sources)} local site pages and {len(shell_sources)} Android shell assets into {DESTINATION}")


if __name__ == "__main__":
    main()
