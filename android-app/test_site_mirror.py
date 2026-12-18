"""Regression tests for the website-to-APK mirror inventory."""
from pathlib import Path
import tempfile
import unittest
import warnings
import zipfile

from sync_site import RUSSIAN_AND_ENGLISH, source_assets, verify_apk

class SiteMirrorTest(unittest.TestCase):
    def setUp(self):
        self.temp=tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root=Path(self.temp.name)
        for folder in ("en","icons"):
            (self.root/folder).mkdir()
        for name in RUSSIAN_AND_ENGLISH:
            (self.root/name).write_text("<html><head></head><body>Content</body></html>",encoding="utf-8")
        (self.root/"service-worker.js").write_text('const CACHE_NAME = `${CACHE_PREFIX}v107`;')
    def put(self,name,content):
        path=self.root/name
        path.parent.mkdir(parents=True,exist_ok=True)
        path.write_text(content,encoding="utf-8")
        return path
    def make_apk(self,files,duplicate=None):
        path=self.root/"candidate.apk"
        with zipfile.ZipFile(path,"w") as archive:
            for name,data in files.items():
                archive.writestr("assets/site/"+name,data)
            if duplicate:
                with warnings.catch_warnings():
                    warnings.simplefilter("ignore", UserWarning)
                    archive.writestr("assets/site/"+duplicate,files[duplicate])
            archive.writestr("classes.dex",b"ignored outside web assets")
        return path

    def test_auto_includes_public_product_content(self):
        self.put("new-tool.html",'<html><head><link rel="stylesheet" href="new-tool.css"></head><body><a href="en/new-tool.html">English</a></body></html>')
        self.put("en/new-tool.html","<html><head></head><body>New tool in English</body></html>")
        self.put("new-tool.css",".tool{min-height:44px}")
        self.put("google12345678.html","site ownership proof")
        self.put("network-signal.txt","online intentionally")
        self.put("scripts/internal.js","not public assets")
        self.put("icons/look.svg","<svg xmlns='http://www.w3.org/2000/svg'/>")
        assets=source_assets(self.root)
        self.assertIn("new-tool.html",assets)
        self.assertIn("en/new-tool.html",assets)
        self.assertEqual(assets["new-tool.css"],b".tool{min-height:44px}")
        self.assertIn(b'name="techpomoshnik-site-build" content="107"',assets["new-tool.html"])
        self.assertIn(b'href="../app-shell.css"',assets["en/new-tool.html"])
        self.assertIn("icons/look.svg",assets)
        self.assertNotIn("google12345678.html",assets)
        self.assertNotIn("network-signal.txt",assets)
        self.assertNotIn("scripts/internal.js",assets)

    def test_missing_local_link_fails_before_build(self):
        self.put("new.html",'<html><head></head><body><a href="en/missing.html">missing asset</a></body></html>')
        with self.assertRaisesRegex(ValueError,"en/missing.html"):
            source_assets(self.root)

    def test_missing_sitemap_target_fails_before_build(self):
        self.put("sitemap.xml",'<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>https://daveban0.github.io/techpomoshnik/new.html</loc></url></urlset>')
        with self.assertRaisesRegex(ValueError,"new.html"):
            source_assets(self.root)

    def test_apk_exact_assets_reject_stale_modified_missing_and_duplicate(self):
        expected=source_assets(self.root)
        verify_apk(self.make_apk(expected),expected)
        for files in (
            {**expected,"index.html":b"old page"},
            {k:v for k,v in expected.items() if k!="index.html"},
            {**expected,"extra-old.html":b"obsolete"},
        ):
            with self.assertRaises(ValueError):
                verify_apk(self.make_apk(files),expected)
        with self.assertRaisesRegex(ValueError,"duplicate"):
            verify_apk(self.make_apk(expected,"index.html"),expected)

if __name__=="__main__":
    unittest.main()
