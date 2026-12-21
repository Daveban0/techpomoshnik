#!/usr/bin/env python3
"""Generate new bilingual guide pairs and their catalog and offline inventory entries."""
from __future__ import annotations
from argparse import ArgumentParser

import argparse
from html import escape
import json
from pathlib import Path
import re
import xml.etree.ElementTree as ET
from urllib.parse import urlsplit

from sync_content_security_policy import secure_html

ROOT = Path(__file__).resolve().parents[1]
BASE = "https://daveban0.github.io/techpomoshnik/"
STEMS = {
    "android": ("Android","Android","android-guides.html"),
    "windows": ("Windows","Windows","windows-guides.html"),
    "smartwatch": ("Умные часы","Smartwatches","smartwatch-guides.html"),
}
START_MARKER = "// BEGIN EXTRA GUIDES"
END_MARKER = "// END EXTRA GUIDES"

def data():
    entries=json.loads((ROOT/"scripts/extra_guides.json").read_text())
    ids=[entry["id"] for entry in entries]
    if ids!=list(range(51,51+len(ids))) or max(ids,default=50)>999:
        raise ValueError("Extended guide IDs must be consecutive between 51 and 999")
    return entries

def text(name):
    return (ROOT/name).read_text(encoding="utf-8")

def guide(item, language):
    en=language=="en"
    folder="en/" if en else ""
    prefix="../" if en else ""
    other=("en/" if not en else "../")+f"guide-{item['id']:02d}.html"
    file=f"guide-{item['id']:02d}.html"
    brand="Tech Helper" if en else "ТехПомощник"
    d=item[language]
    version = d["version"] if en else "Пункты меню могут отличаться. " + d["version"]
    ru,en_title=item["ru"]["title"],item["en"]["title"]
    cat_ru,cat_en,platform_link=STEMS[item["platform"]]
    category=cat_en if en else cat_ru
    source_template=text(folder+"guide-36.html")
    css=re.search(r'<style>.*?</style>',source_template,re.S)[0]
    # The homepage has a local search jump; guides need the interior search form.
    nav=re.search(r'<nav class="site-nav".*?</nav>',source_template,re.S)[0].replace(' aria-current="page"','')
    title=escape(d["title"])
    desc=escape(d["description"])
    canonical=BASE+folder+file
    alt_ru=BASE+file
    alt_en=BASE+"en/"+file
    steps='\n'.join(f'<section class="step"><h2>{i}. {escape(name)}</h2><p>{escape(body)}</p></section>'
      for i,(name,body) in enumerate(d["steps"],1))
    checks='\n'.join(f'<li><strong>{escape(name)}.</strong> {escape(body)}</li>' for name,body in d["checks"])
    source=escape(item["source"],quote=True)
    default_source_label="Official support" if en else "Официальная справка"
    source_label=escape(item.get("source_labels",{}).get(language,default_source_label))

    providers={"support.google.com","support.microsoft.com","learn.microsoft.com","developer.android.com",
               "support.arduino.cc","docs.espressif.com","www.samsung.com"}
    follow_up=item.get("further_reading",[])
    if not isinstance(follow_up,list) or len(follow_up)>3:
        raise ValueError(f"{file}: expected up to three further reading links")
    secondary=[]
    seen={item["source"]}
    for reading in follow_up:
        href=reading["url"]
        url=urlsplit(href)
        name=reading[language]
        if (href in seen or url.scheme!="https" or url.netloc not in providers or
                not url.path.startswith("/") or not isinstance(name,str) or not 4<=len(name)<=120):
            raise ValueError(f"{file}: invalid or duplicate official support link")
        seen.add(href)
        secondary.append(f'<a href="{escape(href,quote=True)}">{escape(name)}</a>')
    more_sources=(" · "+" · ".join(secondary)) if secondary else ""

    diagnostic=item["diagnostic"]
    if en:
        diagnostic=diagnostic.replace("%D0%A3%D0%BC%D0%BD%D1%8B%D0%B5+%D1%87%D0%B0%D1%81%D1%8B","Smartwatches")
    capacity_note=""
    if d.get("capacity_note"):
        title_capacity="Check whether the files will fit" if en else "Проверить, хватит ли места"
        link_capacity="Free-space calculator" if en else "Расчёт свободного места"
        capacity_note=(f'<section class="file-capacity-guide" aria-labelledby="file-capacity-guide-title">'
            f'<h2 id="file-capacity-guide-title">{title_capacity}</h2><p>{escape(d["capacity_note"])}</p>'
            f'<p><a href="file-tools.html#file-capacity">{link_capacity}</a></p></section>\n')
    if item.get("battery_calculator"):
        calculator_title = "Calculate estimated battery capacity" if en else "Рассчитать остаточную ёмкость"
        calculator_note = ("Use just the two numbers in the report. The calculator reads no files and works offline after loading."
                           if en else "Введи только два числа из отчёта. Калькулятор не читает файлы и после загрузки работает офлайн.")
        capacity_note += (f'<section class="file-capacity-guide" aria-labelledby="battery-capacity-guide-title">'
                          f'<h2 id="battery-capacity-guide-title">{calculator_title}</h2><p>{calculator_note}</p>'
                          f'<p><a href="battery-tools.html#battery-capacity">{calculator_title}</a></p></section>\n')
    return f'''<!doctype html>
<html lang="{language}"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{title} — {brand}</title><meta name="description" content="{desc}">
<link rel="canonical" href="{canonical}"><link rel="alternate" hreflang="ru" href="{alt_ru}"><link rel="alternate" hreflang="en" href="{alt_en}"><link rel="alternate" hreflang="x-default" href="{alt_en}">
<meta property="og:type" content="article"><meta property="og:title" content="{title} — {brand}"><meta property="og:description" content="{desc}"><meta property="og:url" content="{canonical}">
<link rel="icon" href="/techpomoshnik/favicon.ico" type="image/x-icon"><link rel="stylesheet" href="{prefix}site.css">
{css}<script src="{prefix}site-theme.js"></script>
<link rel="manifest" href="{prefix}{'site-en.webmanifest' if en else 'site.webmanifest'}">
<link rel="apple-touch-icon" href="{prefix}icons/app-192.png"><meta name="theme-color" content="#10234c">
<script src="{prefix}pwa.js" defer></script></head><body>
<a class="skip-link" href="#main-content">{'Skip to content' if en else 'Перейти к содержимому'}</a>
<header><div class="wrap top"><a class="logo" href="index.html">⚡ {brand}</a><nav aria-label="{'Page language' if en else 'Язык страницы'}"><a href="{other}" lang="{'ru' if en else 'en'}" hreflang="{'ru' if en else 'en'}">{'Русский' if en else 'English'}</a></nav></div></header>
{nav}
<main id="main-content" tabindex="-1" class="wrap"><p class="crumb"><a href="index.html">{'Home' if en else 'Главная'}</a> / <a href="{platform_link}">{escape(category)}</a></p><article>
<div class="category">{escape(category)} · {'Guide' if en else 'Инструкция'} {item['id']}</div>
<h1>{title}</h1><p class="lead">{escape(d["intro"])}</p>
<p class="version-note">{escape(version)}</p>
<h2>{'Step-by-step instructions' if en else 'Что нужно сделать'}</h2>
{steps}
<div class="notice"><strong>{'Safety:' if en else 'Важно:'}</strong> {escape(d["safe"])}</div>
<section class="guide-details" id="more-checks" aria-labelledby="guide-details-title"><h2 id="guide-details-title">{'What else to check' if en else 'Что ещё проверить'}</h2>
<ul>{checks}</ul><p class="guide-details-source"><a href="{source}">{source_label}</a>{more_sources} · <a href="{escape(diagnostic,quote=True)}">{'Related checks on Tech Helper' if en else 'Подходящие проверки в Техпомощнике'}</a></p></section>
<button class="guide-favorite" type="button" data-guide-favorite data-guide-id="{item['id']}" data-ru-title="{escape(ru,quote=True)}" data-en-title="{escape(en_title,quote=True)}" aria-pressed="false">{'☆ Save guide' if en else '☆ Сохранить инструкцию'}</button>
<a class="back" href="{platform_link}">← {'Back to platform guides' if en else 'К инструкциям по устройству'}</a>
{capacity_note}</article></main>
<script src="{prefix}related-guides.js" defer></script><script src="{prefix}site-favorites.js" defer></script>
</body></html>
'''

def catalog_changes(entries):
    ru=text("index.html")
    a=ru.index("const articles=[")+len("const articles=[")
    b=ru.index("\n];",a)
    original=ru[a:b].split(START_MARKER,1)[0].rstrip().rstrip(",")
    def q(v):
        return json.dumps(v,ensure_ascii=False)
    cards=[]
    for item in entries:
        d=item["ru"]
        cat=STEMS[item["platform"]][0]
        cards.append('{cat:'+q(cat)+',icon:'+q(item["icon"])+',title:'+q(d["title"])+',desc:'+q(d["description"])+'}')
    ru=ru[:a]+original+",\n"+START_MARKER+"\n"+",\n".join(cards)+"\n"+END_MARKER+ru[b:]

    en=text("en/index.html")
    a=en.index("const items=")+len("const items=")
    items,end=json.JSONDecoder().raw_decode(en[a:])
    rows={f'guide-{item["id"]:02d}.html' for item in entries}
    items=[x for x in items if x["url"] not in rows]
    for item in entries:
        d=item["en"]
        items.append({"title":d["title"],"desc":d["description"],"cat":STEMS[item["platform"]][1],
                      "icon":item["icon"],"url":f"guide-{item['id']:02d}.html"})
    en=en[:a]+json.dumps(items,ensure_ascii=False,separators=(",",":"))+en[a+end:]
    en=re.sub(r'\b\d+ practical troubleshooting guides\b',f'{len(items)} practical troubleshooting guides',en)
    return {
        "index.html": secure_html(latest_guides(ru, entries, "ru"), "index.html"),
        "en/index.html": secure_html(latest_guides(en, entries, "en"), "en/index.html"),
    }

def latest_guides(content, entries, lang):
    start, end = " <!-- BEGIN LATEST GUIDE LINKS -->", " <!-- END LATEST GUIDE LINKS -->"
    content = re.sub(re.escape(start) + r".*?" + re.escape(end) + r"\n", "", content, flags=re.S)
    recent = entries[-4:][::-1]
    label = "Recently added guides" if lang == "en" else "Новые инструкции"
    summary = "New in the library" if lang == "en" else "Новое в библиотеке"
    lines = []
    for item in recent:
        file = f"guide-{item['id']:02d}.html"
        d = item[lang]
        lines.append(f'  <li><a href="{file}">{escape(d["title"])}</a><p>{escape(d["description"])}</p></li>')
    teaser = ("Latest: " if lang == "en" else "Последняя: ") + recent[0][lang]["title"] if recent else ""
    section = (start + "\n"
        + f'<details id="new-guides" class="latest-guide-links"><summary>{summary}<span class="latest-guide-teaser">{escape(teaser)}</span></summary>'
        + f'<ul aria-label="{label}">\n' + "\n".join(lines)
        + "\n</ul></details>\n" + end + "\n")
    target = re.search(r'^ *<section class="home-resources"', content, re.M)
    if not target:
        raise ValueError("Missing home resources section marker")
    position = target.start()
    return content[:position] + section + content[position:]


def sitemap_changes(entries):
    s=text("sitemap.xml")
    s=re.sub(r'  <!-- extended guides -->\n.*?  <!-- end extended guides -->\n', '', s, flags=re.S)
    blocks=["  <!-- extended guides -->\n"]
    for item in entries:
        name=f"guide-{item['id']:02d}.html"; ru=BASE+name; en=BASE+"en/"+name
        for url in (ru,en):
            blocks.append(f'''  <url>
    <loc>{url}</loc>
    <xhtml:link rel="alternate" hreflang="ru" href="{ru}" />
    <xhtml:link rel="alternate" hreflang="en" href="{en}" />
    <xhtml:link rel="alternate" hreflang="x-default" href="{en}" />
  </url>
''')
    blocks.append("  <!-- end extended guides -->\n")
    s=s.replace("</urlset>","".join(blocks)+"</urlset>")
    locs=ET.fromstring(s).findall('.//{http://www.sitemaps.org/schemas/sitemap/0.9}loc')
    return {"sitemap.xml":s,"sitemap.txt":"\n".join(el.text for el in locs)+"\n"}

def more_links(entries):
    s=text("related-guides.js")
    s=re.sub(r",\n    // BEGIN EXTENDED GUIDE LINKS\n.*?\n    // END EXTENDED GUIDE LINKS","",s,flags=re.S)
    needle="50:[47,29,30]"
    assert s.count(needle)==1
    a=s.index(needle)+len(needle)
    rows=",\n".join(f"    {d['id']}:{json.dumps(d['related'],separators=(',',':'))}" for d in entries)
    return s[:a]+",\n    // BEGIN EXTENDED GUIDE LINKS\n"+rows+"\n    // END EXTENDED GUIDE LINKS"+s[a:]

def main():
    parser=ArgumentParser()
    parser.add_argument("--check",action="store_true")
    args=parser.parse_args()
    entries=data()
    outputs={}
    for entry in entries:
        for lang in ("ru","en"):
            key=("en/" if lang=="en" else "")+f"guide-{entry['id']:02d}.html"
            outputs[key]=secure_html(guide(entry,lang),key)
    for name in ("service-worker.js","404.html","privacy-backup.js","privacy-controls.js","site-favorites.js","pwa.js"):
        s,n=re.subn(r"(const GUIDE_TOTAL = )\d+(; // synced with guide inventory)",lambda m:m[1]+str(50+len(entries))+m[2],text(name),count=1)
        if n!=1:
            raise ValueError("Missing guide limit marker in "+name)
        outputs[name]=s
    if not args.check:
        outputs.update(catalog_changes(entries))
    else:
        # The static cards are regenerated by sync_home_cards.py; check only the item data block here.
        for k,v in catalog_changes(entries).items():
            if v!=text(k):
                raise SystemExit("Extended guide catalog outdated: "+k)
    outputs.update(sitemap_changes(entries))
    outputs["related-guides.js"]=more_links(entries)
    # The marker owns the comma that precedes the generated children.
    for file,value in outputs.items():
        path=ROOT/file
        if args.check:
            if not path.exists() or path.read_text()!=value:
                raise SystemExit("Regenerate additional guide files: "+file)
        else:
            path.write_text(value,encoding="utf-8")
    print(f"Additional bilingual guide inventory is consistent: {len(entries)} pairs.")

if __name__=="__main__":
    main()
