#!/usr/bin/env python3
"""Mirror public product pages into Android, with an exact APK verification mode."""
from __future__ import annotations

import argparse
from html.parser import HTMLParser
from pathlib import Path, PurePosixPath
import posixpath
import re
import shutil
import xml.etree.ElementTree as ET
import zipfile
from urllib.parse import unquote, urlsplit

PROJECT = Path(__file__).resolve().parent
DESTINATION = PROJECT / "app" / "src" / "main" / "assets" / "site"
WEB_SUFFIXES = {".html",".css",".js",".ico",".webmanifest",".png",".svg",".webp",".jpg",".jpeg"}
IMAGE_SUFFIXES = {".png",".svg",".webp",".jpg",".jpeg"}
HOST = "daveban0.github.io"
BASE = "/techpomoshnik/"
APP_SHELL_FILES = ("app-shell.css","app-shell.js")
WEB_ONLY = {"robots.txt","sitemap.xml","sitemap.txt","network-signal.txt"}
VERIFY_PAGE = re.compile(r"(?:google|yandex_)[a-f0-9]+\.html\Z",re.IGNORECASE)
BUILD = re.compile(r'const CACHE_NAME = `\$\{CACHE_PREFIX\}v(\d+)`;')
RUSSIAN_AND_ENGLISH = {"index.html","en/index.html","diagnostics.html","en/diagnostics.html","about.html","en/about.html"}

class Links(HTMLParser):
    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.paths: list[str] = []

    def handle_starttag(self, tag: str, attrs: list[tuple[str,str|None]]) -> None:
        for key,value in attrs:
            if key in {"href","src","action","poster"} and value:
                self.paths.append(value)

def eligible(root: Path) -> dict[str,Path]:
    """The public website is flat except for en/ and icons/. Other files are not product content."""
    out:dict[str,Path] = {}
    for folder,suffixes in (("",WEB_SUFFIXES),("en",WEB_SUFFIXES),("icons",IMAGE_SUFFIXES)):
        location = root / folder
        if not location.is_dir() or location.is_symlink():
            raise ValueError(f"Missing or redirected web directory: {folder or '.'}")
        for path in sorted(location.iterdir()):
            if path.name.startswith(".") or path.suffix.lower() not in suffixes:
                continue
            if VERIFY_PAGE.fullmatch(path.name):
                continue
            if path.is_symlink() or not path.is_file():
                raise ValueError(f"Not an ordinary web asset: {path.name}")
            out[path.relative_to(root).as_posix()] = path
    if missing:=RUSSIAN_AND_ENGLISH-out.keys():
        raise ValueError("Missing bilingual web entry points: "+", ".join(sorted(missing)))
    return out

def target(relative: str, value: str) -> str|None:
    parsed=urlsplit(value)
    if parsed.scheme and parsed.scheme.lower() not in {"https","http"}:
        return None
    if parsed.netloc and (parsed.hostname!=HOST or not parsed.path.startswith(BASE)):
        return None
    path=unquote(parsed.path)
    if not path:
        return None
    if path.startswith(BASE):
        local=path[len(BASE):]
    elif path.startswith("/"):
        local=path[1:]
    else:
        local=posixpath.join(posixpath.dirname(relative),path)
    if not local or local.endswith("/"):
        local+="index.html"
    return posixpath.normpath(local)

def source_assets(root: Path) -> dict[str,bytes]:
    found=eligible(root)
    if any(key in found for key in APP_SHELL_FILES):
        raise ValueError("Android-only shell must not shadow a website asset")
    try:
        version=BUILD.search((root/"service-worker.js").read_text(encoding="utf-8"))[1]
    except (OSError,TypeError):
        raise ValueError("Could not read the site's offline bundle number") from None
    if not 1<=int(version)<=100000:
        raise ValueError("Website bundle number looks invalid")
    sitemap=root/"sitemap.xml"
    if sitemap.is_file():
        for element in ET.parse(sitemap).findall(".//{http://www.sitemaps.org/schemas/sitemap/0.9}loc"):
            local=target("index.html",element.text or "")
            if local and local not in found:
                raise ValueError(f"Public page missing from the Android asset inventory: {local}")
    assets:dict[str,bytes]={}
    for key,path in found.items():
        data=path.read_bytes()
        if path.suffix.lower()==".html":
            page=data.decode("utf-8")
            links=Links()
            links.feed(page)
            for raw in links.paths:
                local=target(key,raw)
                if local is not None and local not in found and local not in WEB_ONLY:
                    raise ValueError(f"{key} references a local file missing from the Android bundle: {local}")
            if 'name="techpomoshnik-native-app"' in page or 'name="techpomoshnik-site-build"' in page:
                raise ValueError(f"Website unexpectedly contains Android-only metadata: {key}")
            prefix="../" if PurePosixPath(key).parts[0]=="en" else ""
            injection=(
                '\n<meta name="techpomoshnik-native-app" content="true">'
                f'\n<meta name="techpomoshnik-site-build" content="{version}">'
                f'\n<link rel="stylesheet" href="{prefix}app-shell.css">'
                f'\n<script src="{prefix}app-shell.js" defer></script>\n'
            )
            page,count=re.subn(r"</head>",injection+"</head>",page,count=1,flags=re.IGNORECASE)
            if count!=1:
                raise ValueError(f"Could not inject the Android shell into {key}")
            # Older versions used text I/O for HTML. No site content is otherwise transformed.
            data=page.encode("utf-8")
        assets[key]=data
    for name in APP_SHELL_FILES:
        assets[name]=(PROJECT/name).read_bytes()
    return assets

def verify_apk(apk: Path, expected:dict[str,bytes]) -> None:
    prefix="assets/site/"
    with zipfile.ZipFile(apk) as archive:
        actual=[n for n in archive.namelist() if n.startswith(prefix) and not n.endswith("/")]
        if len(set(actual))!=len(actual):
            raise ValueError("APK contains duplicate website assets")
        names={prefix+name for name in expected}
        if set(actual)!=names:
            raise ValueError("APK has a different website inventory. "
                             f"Missing: {sorted(names-set(actual))}. Extra: {sorted(set(actual)-names)}.")
        bad=[name for name,data in expected.items() if archive.read(prefix+name)!=data]
        if bad:
            raise ValueError("APK website bytes differ: "+", ".join(sorted(bad)))
    print(f"Verified the exact Android mirror of all {len(expected)} packaged web assets.")

def main() -> None:
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("repository",nargs="?",type=Path,default=PROJECT.parent)
    parser.add_argument("--check-apk",type=Path,help="Verify against a built APK instead of writing to the Android source tree")
    args=parser.parse_args()
    assets=source_assets(args.repository.resolve())
    if args.check_apk:
        verify_apk(args.check_apk,assets)
        return
    if DESTINATION.exists():
        shutil.rmtree(DESTINATION)
    for name,data in assets.items():
        target_file=DESTINATION/name
        target_file.parent.mkdir(parents=True,exist_ok=True)
        target_file.write_bytes(data)
    print(f"Bundled {len(assets)-len(APP_SHELL_FILES)} exact website assets and {len(APP_SHELL_FILES)} Android shell assets into {DESTINATION}.")

if __name__=="__main__":
    try:
        main()
    except (ValueError,OSError,ET.ParseError,zipfile.BadZipFile) as ex:
        raise SystemExit("FAIL: "+str(ex))
