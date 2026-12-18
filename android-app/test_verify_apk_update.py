"""Unit tests for the conservative static update check."""
import io
from contextlib import redirect_stderr, redirect_stdout
import subprocess
import unittest
from unittest.mock import patch
from verify_apk_update import Apk, CheckError, check_update, main, manifest_identity, signing_certificate

PACKAGE = "no.techpomoshnik.app"
PRINT_CERTS = f"Verifies\nNumber of signers: 1\nSigner #1 certificate SHA-256 digest: {'A' * 64}\n"
ANDROID_NAMESPACE = "http://schemas.android.com/apk/res/android"


def metadata(code=133, package=PACKAGE, major=None, split=False):
    badging = f"package: name='{package}' versionCode='{code}' versionName='1.1.{code}'\n"
    tree = f"E: manifest (line=2)\n  A: {ANDROID_NAMESPACE}:versionCode(0x0101021b)={code}\n"
    if major is not None:
        tree += f"  A: {ANDROID_NAMESPACE}:versionCodeMajor(0x01010576)={major}\n"
    if split:
        tree += '  A: split="config.arm64_v8a" (Raw: "config.arm64_v8a")\n'
    return badging, tree


class UpdateCheckTest(unittest.TestCase):
    def test_metadata(self):
        self.assertEqual(manifest_identity(*metadata()), (PACKAGE, 133))
        self.assertEqual(manifest_identity(*metadata(major="0x1")), (PACKAGE, (1 << 32) + 133))
        with self.assertRaises(CheckError):
            manifest_identity(*metadata(split=True))
        with self.assertRaises(CheckError):
            manifest_identity(metadata(134)[0], metadata()[1])

    def test_signature_evidence(self):
        self.assertEqual(signing_certificate(PRINT_CERTS), "a" * 64)
        for report in ("", PRINT_CERTS.replace("Verifies", "DOES NOT VERIFY"),
                       PRINT_CERTS.replace("signers: 1", "signers: 2"), PRINT_CERTS.replace("A", "z"),
                       PRINT_CERTS + f"Signer #1 certificate SHA-256 digest: {'B' * 64}\n"):
            with self.subTest(report=report), self.assertRaises(CheckError):
                signing_certificate(report)

    def test_update_constraints(self):
        previous = Apk(PACKAGE, 133, "a" * 64)
        check_update(previous, Apk(PACKAGE, 140, "a" * 64))
        for candidate in (Apk("no.other.app", 140, "a" * 64),
                          Apk(PACKAGE, 133, "a" * 64),
                          Apk(PACKAGE, 132, "a" * 64),
                          Apk(PACKAGE, 140, "b" * 64)):
            with self.subTest(candidate=candidate), self.assertRaises(CheckError):
                check_update(previous, candidate)

    @patch("verify_apk_update.Path.is_file", return_value=True)
    @patch("verify_apk_update.subprocess.run")
    def test_cli_fails_closed_on_sdk_error(self, sdk, is_file):
        sdk.return_value = subprocess.CompletedProcess("apksigner", 1, "", "DOES NOT VERIFY")
        stream = io.StringIO()
        with redirect_stderr(stream):
            self.assertEqual(main(["previous.apk", "candidate.apk"]), 1)
        self.assertIn("apksigner failed", stream.getvalue())
        sdk.assert_called_once()

    @patch("verify_apk_update.Path.is_file", return_value=True)
    @patch("verify_apk_update.subprocess.run")
    def test_cli_pass_does_not_claim_data_retention(self, sdk, is_file):
        returns = [PRINT_CERTS, *metadata(), PRINT_CERTS, *metadata(140)]
        sdk.side_effect = [subprocess.CompletedProcess("sdk", 0, output, "") for output in returns]
        stream = io.StringIO()
        with redirect_stdout(stream):
            self.assertEqual(main(["previous.apk", "candidate.apk"]), 0)
        self.assertIn("PASS (static only)", stream.getvalue())
        self.assertIn("emulator update test", stream.getvalue())


if __name__ == "__main__":
    unittest.main()
