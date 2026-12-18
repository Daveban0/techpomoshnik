import unittest
from unittest.mock import patch
from urllib.error import URLError

from verify_live_assets import PUBLIC, matches


class Reply:
    def __init__(self, content, url):
        self.content, self.url = content, url

    def __enter__(self):
        return self

    def __exit__(self, *_):
        return False

    def geturl(self):
        return self.url

    def read(self, size):
        return self.content[:size]


class VerifyLiveAssetsTest(unittest.TestCase):
    def test_exact_bytes_without_cache_query(self):
        url = PUBLIC + "en/guide-77.html"
        with patch("verify_live_assets.urlopen", return_value=Reply(b"correct", url)) as fetch:
            self.assertEqual(matches("en/guide-77.html", b"correct", "211"), ("en/guide-77.html", None))
        self.assertEqual(fetch.call_args.args[0].full_url, url)

    def test_stale_cdn_or_temporary_outage_retries(self):
        url = PUBLIC + "connection-help.js"
        with patch("verify_live_assets.time.sleep"), patch("verify_live_assets.urlopen",
                side_effect=[URLError("temporary"), Reply(b"older", url), Reply(b"new", url)]) as fetch:
            self.assertEqual(matches("connection-help.js", b"new", "211"), ("connection-help.js", None))
        self.assertEqual(fetch.call_count, 3)
        self.assertIn("?verify=211-2", fetch.call_args.args[0].full_url)

    def test_oversized_content_and_out_of_scope_redirect_rejected(self):
        url = PUBLIC + "site.css"
        with patch("verify_live_assets.time.sleep"), patch("verify_live_assets.urlopen", return_value=Reply(b"new!", url)):
            self.assertIn("bytes differ", matches("site.css", b"new", "211")[1])
        with patch("verify_live_assets.urlopen", return_value=Reply(b"new", "https://example.invalid/site.css")):
            self.assertEqual(matches("site.css", b"new", "211")[1], "unexpected final URL")


if __name__ == "__main__":
    unittest.main()
