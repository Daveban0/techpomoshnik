#!/usr/bin/env python3
"""Build indexed, JavaScript-optional platform libraries from the reviewed guides."""
from argparse import ArgumentParser
from html import escape
from html.parser import HTMLParser
from pathlib import Path
import json
import re

from sync_content_security_policy import secure_html

ROOT = Path(__file__).resolve().parents[1]
BASE = "https://daveban0.github.io/techpomoshnik/"
CATALOGS = {
    "android-guides": {
        "name": {"ru": "Android", "en": "Android"},
        "headline": {"ru": "Инструкции для Android", "en": "Android troubleshooting guides"},
        "intro": {
            "ru": "Проверь, с чем связана проблема: с сетью, настройкой приложения, памятью или питанием. Начинай без сброса телефона и не удаляй данные, пока не убедишься, что нужное сохранено.",
            "en": "Work out whether the problem is with connectivity, an app setting, storage or power. Start with reversible checks rather than resetting your phone or deleting files."
        },
        "description": {
            "ru": "Пошаговая помощь для Android: Wi-Fi и мобильный интернет, камера и микрофон, уведомления, зарядка и память.",
            "en": "Step-by-step Android help for Wi-Fi and mobile data, camera and microphone permissions, notifications, charging and storage."
        },
        "quick": [
            ("diagnostics.html?device=Android&issue=phone-startup", "Телефон не включается", "Phone won’t turn on"),
            ("diagnostics.html?device=Android&issue=charging", "Телефон не заряжается", "Phone won’t charge"),
            ("diagnostics.html?device=Android&issue=network", "Нет интернета", "No internet")
        ],
        "groups": [
            ("Связь, Bluetooth и геолокация", "Wi-Fi, Bluetooth and location", [3,77,14,96,80,20,24,16,51]),
            ("Приложения и уведомления", "Apps and notifications", [1,15,94,11,12,13,21,99,101,17,55,58,61]),
            ("Экран телефона", "Phone display", [71,74,85]),
            ("Включение и перезапуски", "Startup and restarts", [87,63]),
            ("Батарея, память и обновления", "Battery, storage and updates", [92,2,4,22,25,23,67,68]),
            ("Безопасность телефона и аккаунта", "Phone and account safety", [90,10,29,47,48,50])
        ]
    },
    "windows-guides": {
        "name": {"ru":"Windows", "en":"Windows"},
        "headline": {"ru":"Инструкции для Windows", "en":"Windows troubleshooting guides"},
        "intro": {
            "ru":"Сначала проверь, включается ли компьютер и виден ли логотип. Если Windows уже работает, выбери конкретную проблему. Перед переустановкой или изменением дисков сделай копию важных файлов.",
            "en":"First distinguish a power or startup problem from a problem that begins after Windows starts. Back up important files before reinstalling anything or changing a drive."
        },
        "description": {
            "ru":"Пошаговые инструкции для Windows: запуск, звук, внешний монитор, обновления, свободное место и резервные копии.",
            "en":"Step-by-step Windows help for startup, audio, external displays, updates, storage and backups."
        },
        "quick": [
            ("diagnostics.html?device=Windows&issue=pc-startup","ПК не включается","PC won’t start"),
            ("diagnostics.html?device=Windows&issue=pc-audio","Пропал звук","No sound"),
            ("diagnostics.html?device=Windows&issue=external-display","Второй экран не работает","External display won’t work"),
            ("file-tools.html#file-checksum", "Сверить скачанный файл", "Verify a downloaded file"),
            ("windows-errors.html", "Найти код ошибки обновления", "Look up an update error code"),
            ("board-help.html", "Разобрать ошибку платы", "Identify a board upload error")
        ],
        "groups": [
            ("Скорость, место и обновления", "Speed, storage and updates", [5,18,95,81,34,7,33]),
            ("Звук, печать и подключение", "Sound, printing and connectivity", [6,19,20,36,38,52,55,56,57,78,62,64,66,69]),
            ("Экран и спящий режим", "Display and sleep", [72,75,91,93,100]),
            ("Запуск и восстановление", "Startup and recovery", [88,97,89]),
            ("Файлы и накопители", "Files and drives", [31,37,39,54,60]),
            ("Платы и COM-порты", "Boards and COM ports", [83,84]),
            ("Безопасность и поддержка", "Security and support", [35,32,30,49,50])
        ]
    },
    "smartwatch-guides": {
        "name": {"ru":"Умные часы", "en":"Smartwatches"},
        "headline": {"ru":"Инструкции для умных часов", "en":"Smartwatch troubleshooting guides"},
        "intro": {
            "ru":"Для часов чаще всего важны две вещи: связь с телефоном и настройки приложения-компаньона. Сначала проверь их. Если меняешь телефон, не удаляй сопряжение и не сбрасывай часы, пока не сохранишь нужные данные.",
            "en":"Start by checking the connection to the phone and the watch’s companion app. If you are switching phones, save anything you need before unpairing or resetting the watch."
        },
        "description": {
            "ru":"Пошаговая помощь для умных часов: подключение к телефону, уведомления, зарядка, синхронизация активности и Wear OS.",
            "en":"Step-by-step smartwatch help for pairing, notifications, battery drain, activity sync and Wear OS."
        },
        "quick": [
            ("watch-pairing","Часы не подключаются","Watch won’t pair"),
            ("watch-notifications","Не приходят уведомления","Missing notifications"),
            ("watch-sync","Данные не синхронизируются","Activity data won’t sync")
        ],
        "groups": [
            ("Подключение и синхронизация", "Pairing and sync", [9,79,86,41,45,59,70]),
            ("Уведомления и приложения", "Notifications and apps", [8,40,98,27,44,65]),
            ("Циферблат и экран", "Watch face and display", [73,76,82]),
            ("Батарея, обновления и уход", "Battery, updates and care", [26,42,28,43,46,53])
        ]
    }
}

class GuideInfo(HTMLParser):
    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.inside_h1 = False
        self.title_parts = []
        self.description = ""

    def handle_starttag(self, tag, attrs):
        if tag == "h1":
            self.inside_h1 = True
        if tag == "meta" and dict(attrs).get("name") == "description":
            self.description = dict(attrs).get("content", "")

    def handle_endtag(self, tag):
        if tag == "h1":
            self.inside_h1 = False

    def handle_data(self, data):
        if self.inside_h1:
            self.title_parts.append(data)

def guide_info(folder, number):
    file = f"guide-{number:02d}.html"
    parser = GuideInfo()
    parser.feed((ROOT / folder / file).read_text())
    title = re.sub(r"\s+", " ", " ".join(parser.title_parts)).strip()
    if not title or not parser.description:
        raise ValueError(f"{folder}/{file}: missing guide title or description")
    return file, title, parser.description

def render(slug, lang):
    data = CATALOGS[slug]
    english = lang == "en"
    folder = "en/" if english else ""
    prefix = "../" if english else ""
    brand = "Tech Helper" if english else "ТехПомощник"
    home = "Home" if english else "Главная"
    label = cat_label = "Platform libraries" if english else "Подборки по платформам"
    breadcrumb = "Breadcrumbs" if english else "Хлебные крошки"
    skip = "Skip to content" if english else "Перейти к содержимому"
    quick_label = "Open a guided check" if english else "Перейти к быстрой диагностике"
    heading = data["headline"][lang]
    desc = data["description"][lang]
    intro = data["intro"][lang]
    # Reuse the interior search form, not the homepage's same-page shortcut.
    interior_src = (ROOT / folder / "guide-36.html").read_text(encoding="utf-8")
    nav = re.search(r'<nav class="site-nav".*?</nav>', interior_src, re.S)
    if not nav:
        raise ValueError("Missing interior site navigation")
    nav_html = nav[0].replace(' aria-current="page"', '')
    articles = []
    for index,(ru,en,ids) in enumerate(data["groups"],1):
        links = []
        for number in ids:
            file,title,description = guide_info(folder,number)
            links.append(f'<li><a href="{file}">{escape(title)}</a><p>{escape(description)}</p></li>')
        group_title = en if english else ru
        articles.append(f'<section class="library-group" aria-labelledby="library-group-{index}"><h2 id="library-group-{index}">{escape(group_title)}</h2><ul>{"".join(links)}</ul></section>')
    quick = []
    for url,ru,en in data["quick"]:
        if slug == "smartwatch-guides":
            device = "Smartwatches" if english else "%D0%A3%D0%BC%D0%BD%D1%8B%D0%B5+%D1%87%D0%B0%D1%81%D1%8B"
            url = f"diagnostics.html?device={device}&issue={url}"
        quick.append(f'<a href="{escape(url,quote=True)}">{escape(en if english else ru)}</a>')
    related = "".join(f'<a href="{key}.html"'+(' aria-current="page"' if key==slug else '')+f'>{escape(item["name"][lang])}</a>' for key,item in CATALOGS.items())
    canonical = BASE+folder+slug+".html"
    schema = {"@context":"https://schema.org","@type":"BreadcrumbList","itemListElement":[
        {"@type":"ListItem","position":1,"name":home,"item":BASE+folder},
        {"@type":"ListItem","position":2,"name":heading,"item":canonical}
    ]}
    lang_link = "../"+slug+".html" if english else "en/"+slug+".html"
    lang_label = "Русский" if english else "English"
    privacy = "Privacy" if english else "Конфиденциальность"
    contact = "Contact" if english else "Контакты"
    return f'''<!doctype html>
<html lang="{lang}">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>{escape(heading)} · {brand}</title>
<meta name="description" content="{escape(desc,quote=True)}">
<link rel="canonical" href="{canonical}">
<link rel="alternate" hreflang="ru" href="{BASE}{slug}.html">
<link rel="alternate" hreflang="en" href="{BASE}en/{slug}.html">
<link rel="alternate" hreflang="x-default" href="{BASE}en/{slug}.html">
<meta property="og:type" content="website"><meta property="og:title" content="{escape(heading,quote=True)}">
<meta property="og:description" content="{escape(desc,quote=True)}"><meta property="og:url" content="{canonical}">
<link rel="icon" href="/techpomoshnik/favicon.ico" type="image/x-icon">
<link rel="manifest" href="{prefix}{'site-en.webmanifest' if english else 'site.webmanifest'}">
<meta name="theme-color" content="#10234c">
<link rel="stylesheet" href="{prefix}site.css">
<script src="{prefix}site-theme.js"></script>
<script src="{prefix}pwa.js" defer></script>
<script src="{prefix}platform-search.js" defer></script>
<script type="application/ld+json">{json.dumps(schema,ensure_ascii=False,separators=(',',':'))}</script>
</head>
<body class="platform-library">
<a class="skip-link" href="#main-content">{skip}</a>
<header class="library-header"><div class="library-wrap">
<div class="library-brand"><a class="logo" href="index.html">⚡ {brand}</a><a href="{lang_link}" lang="{'ru' if english else 'en'}" hreflang="{'ru' if english else 'en'}">{lang_label}</a></div>
<nav class="library-crumb" aria-label="{breadcrumb}"><a href="index.html">{home}</a><span aria-hidden="true"> / </span><span>{escape(data["name"][lang])}</span></nav>
<h1>{escape(heading)}</h1><p>{escape(intro)}</p></div></header>
{nav_html}
<main class="library-wrap" id="main-content">
<section class="library-quick" aria-labelledby="library-quick-title"><h2 id="library-quick-title">{quick_label}</h2><div class="library-shortcuts">{"".join(quick)}</div></section>
<div class="library-search" data-platform-search role="search" aria-label="{'Find a platform guide' if english else 'Поиск по инструкциям для платформы'}" hidden>
<label for="platform-guide-query">{'Find an instruction in this section' if english else 'Найти инструкцию в этом разделе'}</label>
<div class="library-search-row"><input id="platform-guide-query" type="search" maxlength="120" spellcheck="false" autocomplete="off" placeholder="{'For example: Bluetooth' if english else 'Например, Bluetooth'}"><button type="button" hidden>{'Clear' if english else 'Очистить'}</button></div>
<p role="status" data-platform-status></p>
<p data-platform-empty hidden>{'Try a shorter query or look for a quick check above.' if english else 'Попробуй более короткий запрос или выбери быструю проверку выше.'}</p>
</div>
<div class="library-grid">{''.join(articles)}</div>
<nav class="library-related" aria-label="{label}"><strong>{cat_label}</strong><div class="library-shortcuts">{related}</div></nav>
</main>
<footer class="library-wrap library-footer"><a href="index.html">{home}</a> <a href="privacy.html">{privacy}</a> <a href="contact.html">{contact}</a></footer>
</body></html>
'''

def main():
    parser=ArgumentParser()
    parser.add_argument("--check", action="store_true")
    options=parser.parse_args()
    errors=[]
    for slug in CATALOGS:
        for lang in ("ru","en"):
            page=ROOT/("en" if lang=="en" else "")/(slug+".html")
            content=secure_html(render(slug,lang),str(page))
            if options.check:
                if not page.exists() or page.read_text()!=content:
                    errors.append(str(page.relative_to(ROOT)))
            else:
                page.write_text(content)
    if errors:
        raise SystemExit("Regenerate platform libraries: "+", ".join(errors))
    print("Bilingual platform libraries match their guide titles and descriptions.")

if __name__=="__main__":
    main()
