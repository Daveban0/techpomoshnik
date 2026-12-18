"""Count website updates since the current Android release-cycle checkpoint."""

from __future__ import annotations

import argparse
import re
import subprocess
from pathlib import Path

START = "1c3f118f16baf24806dfdb945f0dd9448571b7ce"  # Exact verified public Android 1.1.205 source.
BATCH = 1
WEB_PAGE = re.compile(r"(?:en/)?[^/]+\.html\Z")
WEB_ASSET = re.compile(r"(?:en/)?[^/]+\.(?:css|js|webmanifest|ico|png|svg|webp|jpg|jpeg)\Z|icons/[^/]+\.(?:png|svg|webp|jpg|jpeg)\Z")
EXCLUDED = {"service-worker.js"}  # Changing only a cache version is housekeeping.


def git(repository: Path, *args: str) -> str:
    return subprocess.check_output(["git", "-C", str(repository), *args], text=True)


def is_site_update(path: str) -> bool:
    return path not in EXCLUDED and bool(WEB_PAGE.fullmatch(path) or WEB_ASSET.fullmatch(path))


PAIRING_NATIVE = {
    "android-app/app-shell.css", "android-app/app-shell.js",
    "android-app/app/build.gradle.kts", "android-app/build.gradle.kts",
    "android-app/settings.gradle.kts", "android-app/gradle.properties",
    "android-app/sync_site.py",
}


def changes_packaged_release(path: str) -> bool:
    # Even cache-only changes alter the package bytes or offline behavior.
    return (path == "service-worker.js" or is_site_update(path)
            or path in PAIRING_NATIVE or path.startswith("android-app/app/src/main/"))


def count_updates(repository: Path, start: str, head: str) -> int:
    unpack = lambda revision: git(repository, "rev-parse", "--verify", revision + "^{commit}").strip()
    start, head = unpack(start), unpack(head)
    lineage = git(repository, "rev-list", "--first-parent", head).splitlines()
    if start not in lineage:
        raise ValueError("The Android release checkpoint is not on the first-parent branch.")
    count = 0
    for commit in lineage[:lineage.index(start)]:
        paths = git(repository, "diff", "--name-only", "-z", commit + "^1", commit).split("\0")
        count += any(is_site_update(path) for path in paths)
    return count


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--head", default="HEAD")
    parser.add_argument("--public-tag", help="Latest published Android release tag already verified with GitHub")
    parser.add_argument("--strict", action="store_true", help="Fail if the latest website and Android release differ")
    args = parser.parse_args()
    repository = Path(__file__).resolve().parents[1]
    if args.strict and not args.public_tag:
        parser.error("--strict requires --public-tag")
    if args.public_tag and not re.fullmatch(r"android-v1\.1\.[0-9]+", args.public_tag):
        parser.error("Unexpected Android release tag")
    start = "refs/tags/"+args.public_tag if args.public_tag else START
    count = count_updates(repository, start, args.head)
    names = git(repository, "diff", "--name-only", "-z", start, args.head).split("\0")
    drift = [name for name in names if changes_packaged_release(name)]
    print("### Android release cadence")
    print()
    print(f"- Website updates this cycle: **{count}** (target: {BATCH}).")
    print(f"- Release review: **{'due' if count >= BATCH else 'not yet due'}**.")
    print("- Verify and publish the exact sibling APK before promoting the website. Never label a different certificate as an in-place update.")
    if args.strict and drift:
        raise SystemExit("FAIL: the latest public Android release differs: " + ", ".join(sorted(drift)))
    print("- A workflow artifact is not a public release.")


if __name__ == "__main__":
    main()
