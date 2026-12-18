#!/usr/bin/env python3
"""Fingerprint optional offline pages for safe, network-free cache carry-forward."""
from argparse import ArgumentParser
from hashlib import sha256
import json
from pathlib import Path
import re

root = Path(__file__).resolve().parents[1]
worker = root / "service-worker.js"


def main() -> None:
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    source = worker.read_text(encoding="utf-8")
    start, stop = "// BEGIN OPTIONAL OFFLINE REVISIONS\n", "// END OPTIONAL OFFLINE REVISIONS"
    table = re.search(r"const VISITED_PAGE_ASSETS = \{\n([\s\S]*?)\n\};", source)[1]
    files = set()
    for line in table.splitlines():
        match = re.fullmatch(r'\s+"([^"/]+\.html)": (\[[^\]]*\]),', line)
        if not match:
            raise ValueError("Unexpected optional offline page entry: " + line)
        file, assets = match.groups()
        files.update((file, "en/" + file, *json.loads(assets)))
    if len(files) > 50:
        raise ValueError("Optional offline carry-forward inventory is unexpectedly large")
    entries = []
    for file in sorted(files):
        if not re.fullmatch(r"(?:en/)?[\w.-]+\.(?:html|css|js)", file, re.ASCII):
            raise ValueError("Invalid optional offline path: " + file)
        data = (root / file).read_bytes()
        entries.append(f'  "{file}": [{len(data)}, "{sha256(data).hexdigest()}"]')
    declaration = "const OPTIONAL_OFFLINE_REVISIONS = {\n" + ",\n".join(entries) + "\n};\n"
    before, rest = source.split(start)
    current, after = rest.split(stop)
    if args.check and current != declaration:
        raise SystemExit("Optional offline revisions are stale. Run python scripts/sync_offline_optional_assets.py")
    if not args.check and current != declaration:
        worker.write_text(before + start + declaration + stop + after, encoding="utf-8")
    print(f"{len(files)} optional offline assets can only be reused if their exact bytes still match.")


if __name__ == "__main__":
    main()
