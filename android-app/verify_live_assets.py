#!/usr/bin/env python3
"""Check that every packaged public website asset is served by GitHub Pages.

The APK is locally checked first. This utility then compares the published site
with the same checkout, without using the app's HTML shell injections.
"""
from __future__ import annotations

import argparse
from concurrent.futures import ThreadPoolExecutor
from hashlib import sha256
from pathlib import Path
import time
from urllib.error import HTTPError, URLError
from urllib.parse import quote, urlsplit
from urllib.request import Request, urlopen

from sync_site import eligible, source_assets, verify_apk

PUBLIC = "https://daveban0.github.io/techpomoshnik/"
SCOPE = urlsplit(PUBLIC)


def matches(path: str, expected: bytes, release: str) -> tuple[str, str | None]:
    desired = sha256(expected).hexdigest()
    url = PUBLIC + quote(path, safe="/")
    problem = ""
    for attempt in range(3):
        get = url if attempt == 0 else f"{url}?verify={release}-{attempt}"
        request = Request(get, headers={"Cache-Control": "no-cache", "Accept-Encoding": "identity",
                                        "User-Agent": "TechPomoshnik release check"})
        try:
            with urlopen(request, timeout=14) as response:
                final = urlsplit(response.geturl())
                if final.scheme != SCOPE.scheme or final.netloc != SCOPE.netloc or final.path != urlsplit(url).path:
                    return path, "unexpected final URL"
                # Never consume more than the expected asset plus one byte.
                actual = response.read(len(expected) + 1)
            if actual == expected:
                return path, None
            problem = "bytes differ, expected SHA-256 " + desired
        except (HTTPError, URLError, TimeoutError, OSError) as exc:
            problem = str(exc)
        if attempt < 2:
            time.sleep(1 + attempt)
    return path, problem


def main() -> None:
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("apk", type=Path, help="APK already downloaded from the exact published release")
    p.add_argument("--repository", type=Path, default=Path(__file__).resolve().parents[1])
    p.add_argument("--release", required=True, help="Release number for a cache recheck, such as 210")
    args = p.parse_args()
    if not args.release.isascii() or not args.release.isdecimal() or len(args.release) > 8:
        p.error("--release needs a numeric release number")
    root = args.repository.resolve()
    verify_apk(args.apk, source_assets(root))
    public = [(name, asset.read_bytes()) for name, asset in eligible(root).items()]
    with ThreadPoolExecutor(max_workers=5) as pool:
        results = list(pool.map(lambda item: matches(*item, args.release), public))
    errors = [(name, reason) for name, reason in results if reason]
    for name, reason in errors:
        print(f"Mismatch {name}: {reason}")
    if errors:
        raise SystemExit(f"{len(errors)} of {len(public)} public files did not match the paired release")
    print(f"Verified the published site and exact APK against {len(public)} public files.")


if __name__ == "__main__":
    main()
