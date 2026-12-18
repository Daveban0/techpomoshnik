"""Count website updates since the current Android release-cycle checkpoint."""

from __future__ import annotations

import argparse
import re
import subprocess
from pathlib import Path

START = "69adb6335683e2d6ffec504a88036aa4ee749bc3"  # Exact Android 1.1.201 source. Promote only after the release is verified.
BATCH = 3
WEB_PAGE = re.compile(r"(?:en/)?[^/]+\.html\Z")
WEB_ASSET = re.compile(r"[^/]+\.(?:css|js|webmanifest|ico)\Z|icons/[^/]+\.(?:png|svg|webp)\Z")
EXCLUDED = {"service-worker.js"}  # Changing only a cache version is housekeeping.


def git(repository: Path, *args: str) -> str:
    return subprocess.check_output(["git", "-C", str(repository), *args], text=True)


def is_site_update(path: str) -> bool:
    return path not in EXCLUDED and bool(WEB_PAGE.fullmatch(path) or WEB_ASSET.fullmatch(path))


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
    args = parser.parse_args()
    count = count_updates(Path(__file__).resolve().parents[1], START, args.head)
    print("### Android release cadence")
    print()
    print(f"- Website updates this cycle: **{count}** (target: {BATCH}).")
    print(f"- Release review: **{'due' if count >= BATCH else 'not yet due'}**.")
    print("- Publish separately after review. If the certificate differs, label the APK for a fresh installation and warn about local data loss.")
    print("- A workflow artifact is not a public release.")


if __name__ == "__main__":
    main()
