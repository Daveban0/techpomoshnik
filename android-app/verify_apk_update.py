#!/usr/bin/env python3
"""Conservative APK preflight: does not install or prove local data retention."""
import argparse
from dataclasses import dataclass
from pathlib import Path
import re
import subprocess
import sys


class CheckError(Exception):
    pass


@dataclass(frozen=True)
class Apk:
    package: str
    version_code: int
    signer: str


def one(matches, label):
    if len(matches) != 1:
        raise CheckError(f"Expected one {label}; found {len(matches)}")
    return matches[0]


def manifest_identity(badging, tree):
    package_line = one(re.findall(r"^package: (.*)$", badging, re.M), "package line")
    package, version = one(
        re.findall(r"^name='([A-Za-z][A-Za-z0-9_]*(?:\.[A-Za-z][A-Za-z0-9_]*)+)' versionCode='([0-9]+)'(?: |$)", package_line),
        "recognized package name and versionCode",
    )
    if re.search(r"(?:^| )split=", package_line) or re.search(r"^\s*A:\s+split(?:\(|=)", tree, re.M):
        raise CheckError("Split APKs are not supported by this check")
    one(re.findall(r"^\s*E: manifest(?:\s|\()", tree, re.M), "manifest element")

    def attribute(name, required=False):
        lines = re.findall(rf"^\s*A:\s+(?:android|http://schemas\.android\.com/apk/res/android):{name}\([^)]*\)=([^\n]+)$", tree, re.M)
        if not lines and not required:
            return 0
        value = one(lines, f"manifest {name}")
        match = re.fullmatch(r"(?:\(type 0x10\))?(0x[0-9a-fA-F]+|[0-9]+)", value.strip())
        if not match:
            raise CheckError(f"Unrecognized manifest {name}")
        result = int(match[1], 16 if match[1].startswith("0x") else 10)
        if not 0 <= result <= 0x7FFFFFFF:
            raise CheckError(f"Out-of-range manifest {name}")
        return result

    low = attribute("versionCode", required=True)
    major = attribute("versionCodeMajor")
    long_code = (major << 32) | low
    if int(version) not in {low, long_code} or long_code < 1:
        raise CheckError("Conflicting or invalid versionCode")
    return package, long_code


def signing_certificate(report):
    one(re.findall(r"^Verifies\s*$", report, re.M), "successful signature verification")
    if re.findall(r"^Number of signers:\s*([0-9]+)\s*$", report, re.M) != ["1"]:
        raise CheckError("Exactly one verified APK signer is required")
    certificates = re.findall(
        r"^Signer #([0-9]+) certificate SHA-256 digest:\s*([0-9a-fA-F]{64})[ \t]*$", report, re.M
    )
    if len(certificates) != 1 or certificates[0][0] != "1":
        raise CheckError("Could not identify exactly one SHA-256 signing certificate")
    return certificates[0][1].lower()


def run(command):
    try:
        completed = subprocess.run(command, capture_output=True, text=True, encoding="utf-8",
                                   errors="replace", timeout=60, check=False)
    except (OSError, subprocess.TimeoutExpired) as exc:
        raise CheckError(f"Could not run {Path(command[0]).name}: {exc}") from exc
    if completed.returncode:
        detail = (completed.stderr or completed.stdout).strip().splitlines()
        reason = detail[0][:300] if detail else f"exit status {completed.returncode}"
        raise CheckError(f"{Path(command[0]).name} failed: {reason}")
    return completed.stdout


def inspect_apk(path, aapt2, apksigner):
    path = path.resolve()
    if not path.is_file():
        raise CheckError(f"Not an APK file: {path}")
    certificate = signing_certificate(run([apksigner, "verify", "--verbose", "--print-certs", str(path)]))
    package, version = manifest_identity(
        run([aapt2, "dump", "badging", str(path)]),
        run([aapt2, "dump", "xmltree", "--file", "AndroidManifest.xml", str(path)]),
    )
    return Apk(package, version, certificate)


def check_update(previous, candidate):
    if previous.package != candidate.package:
        raise CheckError(f"Package mismatch: {previous.package} != {candidate.package}")
    if candidate.version_code <= previous.version_code:
        raise CheckError(f"versionCode must increase: {previous.version_code} -> {candidate.version_code}")
    if previous.signer != candidate.signer:
        raise CheckError("Signing certificate mismatch; candidate cannot update the previous APK "
                         f"under the exact-certificate policy ({previous.signer} != {candidate.signer})")


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("previous_apk", type=Path, help="exact previously distributed APK")
    parser.add_argument("candidate_apk", type=Path, help="candidate APK")
    parser.add_argument("--aapt2", default="aapt2", help="Android SDK Build Tools aapt2 executable")
    parser.add_argument("--apksigner", default="apksigner", help="Android SDK Build Tools apksigner executable")
    args = parser.parse_args(argv)
    try:
        previous = inspect_apk(args.previous_apk, args.aapt2, args.apksigner)
        candidate = inspect_apk(args.candidate_apk, args.aapt2, args.apksigner)
        check_update(previous, candidate)
    except CheckError as exc:
        print(f"FAIL: {exc}", file=sys.stderr)
        return 1
    print(f"PASS (static only): {candidate.package} versionCode "
          f"{previous.version_code} -> {candidate.version_code}; signer SHA-256 {candidate.signer}")
    print("Release still requires an emulator update test with existing notes and favorites.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
