#!/usr/bin/env python3
"""Copy the bilingual static site into Android app assets before building."""
from __future__ import annotations

import shutil
import sys
from pathlib import Path

PROJECT = Path(__file__).resolve().parent
REPOSITORY = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else PROJECT.parent
DESTINATION = PROJECT / "app" / "src" / "main" / "assets" / "site"

ROOT_FILES = [
    "index.html", "about.html", "apps.html", "contact.html", "devices.html",
    "diagnostics.html", "privacy.html", "404.html", "site.css", "site-theme.js",
    "site-favorites.js", "smart-search.js", "related-guides.js", "favicon.ico",
]


def main() -> None:
    sources = [REPOSITORY / name for name in ROOT_FILES]
    sources.extend(sorted(REPOSITORY.glob("guide-*.html")))
    sources.extend(sorted((REPOSITORY / "en").glob("*.html")))
    missing = [str(path.relative_to(REPOSITORY)) for path in sources if not path.is_file()]
    if missing:
        raise SystemExit("Missing site files: " + ", ".join(missing))

    if DESTINATION.exists():
        shutil.rmtree(DESTINATION)
    DESTINATION.mkdir(parents=True)
    for source in sources:
        relative = source.relative_to(REPOSITORY)
        target = DESTINATION / relative
        target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(source, target)
    print(f"Bundled {len(sources)} local site files into {DESTINATION}")


if __name__ == "__main__":
    main()
