import subprocess
import tempfile
import unittest
from pathlib import Path

from release_cadence import count_updates, is_site_update


class ReleaseCadenceTest(unittest.TestCase):
    def test_scopes_and_count(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)

            def git(*args):
                return subprocess.check_output(["git", "-C", temp, *args], text=True, stderr=subprocess.DEVNULL).strip()

            def change(message, *paths):
                for name in paths:
                    target = root / name
                    target.parent.mkdir(parents=True, exist_ok=True)
                    target.write_text(message, encoding="utf-8")
                git("add", ".")
                git("commit", "-m", message)
                return git("rev-parse", "HEAD")

            git("init", "-b", "main")
            git("config", "user.name", "Test")
            git("config", "user.email", "test@example.invalid")
            base = change("Start cycle", "index.html")
            self.assertEqual(count_updates(root, base, "HEAD"), 0)
            change("Release and cache maintenance", "android-app/README.md", "service-worker.js")
            self.assertEqual(count_updates(root, base, "HEAD"), 0)
            change("Improve homepage", "index.html", "en/index.html", "site.css")
            self.assertEqual(count_updates(root, base, "HEAD"), 1)
            git("switch", "-c", "feature")
            side = change("Improve camera tool", "camera.js")
            change("Add a guide", "en/guide-50.html")
            git("switch", "main")
            git("merge", "--no-ff", "feature", "-m", "Publish diagnostics and guide as one update")
            self.assertEqual(count_updates(root, base, "HEAD"), 2)
            with self.assertRaises(ValueError):
                count_updates(root, side, "HEAD")
            third = change("Refresh app icons", "icons/app-192.png")
            self.assertEqual(count_updates(root, base, "HEAD"), 3)
            self.assertEqual(count_updates(root, third, "HEAD"), 0)

    def test_excludes_internal_files(self):
        for path in ["scripts/test_home.js", "android-app/app.js", ".github/workflows/build-apk.yml", "service-worker.js", "README.md"]:
            self.assertFalse(is_site_update(path), path)
        for path in ["index.html", "en/guide-05.html", "site.css", "camera-check.js", "site.webmanifest", "favicon.ico", "icons/app-192.png"]:
            self.assertTrue(is_site_update(path), path)


if __name__ == "__main__":
    unittest.main()
