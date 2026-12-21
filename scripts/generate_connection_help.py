#!/usr/bin/env python3
"""Build a bilingual, usable-without-JavaScript connection troubleshooter."""
import argparse
from html import escape as h
import json
from pathlib import Path
import re

from sync_content_security_policy import secure_html

ROOT = Path(__file__).resolve().parents[1]
BASE = "https://daveban0.github.io/techpomoshnik/"
TEXT = {
    "ru": {
        "title":"Где пропала связь?",
        "description":"Выбери симптом и получи безопасные первые проверки Wi‑Fi, мобильного интернета, Bluetooth или USB. Помощник работает офлайн.",
        "badge":"Офлайн-помощник",
        "intro":"Не сбрасывай настройки наугад. Сравни симптомы и получи короткий план, с которого стоит начать.",
        "privacy":"Помощник не измеряет скорость и не сканирует сеть. Он работает по твоим ответам, не отправляет их и не сохраняет отметки после закрытия страницы.",
        "skip":"Перейти к содержимому",
        "choose":"Что не работает?",
        "all":"Показать все проверки",
        "all_title":"Проверки по симптомам",
        "prev":"Назад",
        "reset":"Начать заново",
        "check":"Отметь то, что уже проверил",
        "avoid":"Чего не делать",
        "guide":"Открыть подробную инструкцию",
        "more":"Ещё одна инструкция",
        "source":"Официальная справка",
        "copy":"Скопировать план",
        "share":"Скопировать ссылку",
        "journal":"В журнал отмеченные шаги",
        "answer_back":"Вернуться к симптомам",
        "copy_area":"План для копирования",
        "preference_note":"Хочешь сохранить результат? Это можно сделать вручную в журнале.",
        "offline_note":"План доступен без сети после загрузки страницы. Для подробных инструкций в браузере заранее сохрани библиотеку; официальная справка открывается с интернетом.",
        "offline_link":"Настроить офлайн-доступ",
        "usb_capabilities":"Не уверен, что поддерживают порт и кабель? Подобрать подключение USB-C",
        "back_tools":"Все проверки",
        "back_home":"Главная",
    },
    "en": {
        "title":"Where did the connection fail?",
        "description":"Pick a symptom to get safe first checks for Wi‑Fi, mobile data, Bluetooth or USB. This helper works offline.",
        "badge":"Offline helper",
        "intro":"Don’t reset settings at random. Compare symptoms and get a short plan of checks to start with.",
        "privacy":"This helper does not measure speed or scan networks. It uses your choices locally and does not send them or keep checkmarks after the page closes.",
        "skip":"Skip to content",
        "choose":"What stopped working?",
        "all":"Show all checks",
        "all_title":"Checks by symptom",
        "prev":"Back",
        "reset":"Start over",
        "check":"Mark what you have already checked",
        "avoid":"What to avoid",
        "guide":"Read the detailed guide",
        "more":"Read another guide",
        "source":"Official support",
        "copy":"Copy the plan",
        "share":"Copy link to this check",
        "journal":"Send checked steps to the journal",
        "answer_back":"Back to symptoms",
        "copy_area":"Plan to copy",
        "preference_note":"To keep what you checked, you can explicitly open a journal draft.",
        "offline_note":"The plan works offline after the page loads. Download the library to read the full guides offline in your browser. Official support pages need internet.",
        "offline_link":"Set up offline access",
        "usb_capabilities":"Not sure what the port and cable support? Choose a USB-C connection",
        "back_tools":"All tools",
        "back_home":"Home",
    },
}

USB_ROUTE = {
    "usb-android": (264, ("Компьютер", "USB-кабель", "Телефон"), ("Computer", "USB cable", "Phone")),
    "usb-drive": (264, ("Компьютер", "USB-порт", "Накопитель"), ("Computer", "USB port", "Drive")),
    "usb-monitor": (150, ("Видеовыход", "Кабель / док", "Монитор"), ("Video port", "Cable / dock", "Monitor")),
    "usb-drops": (150, ("Компьютер", "Кабель / хаб", "Устройство"), ("Computer", "Cable / hub", "Device")),
}


def usb_figure(key, en):
    if key not in USB_ROUTE:
        return ""
    stop, ru, english = USB_ROUTE[key]
    labels = "".join(f"<span>{h(name)}</span>" for name in (english if en else ru))
    caption = ("Connection diagram, not a measured test result." if en
               else "Схема подключения, а не результат измерения.")
    dots = "".join(f'<circle cx="{x}" cy="23" r="6"/>' for x in (36, 150, 264))
    return (f'<figure class="usb-route" data-usb-route>'
            f'<svg viewBox="0 0 300 48" aria-hidden="true" focusable="false">'
            f'<path class="usb-track" d="M36 23H264"/><path class="usb-trace" pathLength="100" d="M36 23H{stop}"/>'
            f'<g class="usb-dots">{dots}</g><circle class="usb-target" cx="{stop}" cy="23" r="11"/></svg>'
            f'<div class="usb-labels" aria-hidden="true">{labels}</div><figcaption>{h(caption)}</figcaption></figure>')


def render(lang, data):
    en = lang == "en"
    label = TEXT[lang]
    path = "en/" if en else ""
    pre = "../" if en else ""
    alternate = "../connection-help.html" if en else "en/connection-help.html"
    other = "ru" if en else "en"
    brand = "Tech Helper" if en else "Техпомощник"
    heads = {item["id"]: item for item in data["items"]}
    nav = re.search(r'<nav class="site-nav".*?</nav>', (ROOT/(path+"tools.html")).read_text(), re.S)[0]
    groups = []
    sections = []
    for group_index, group in enumerate(data["groups"], 1):
        key = group["id"]
        groups.append(f'<a href="#{key}" data-connection-group="{key}" class="connection-choice"><span aria-hidden="true">0{group_index}</span>{h(group[lang])}<b aria-hidden="true">→</b></a>')
        buttons = ''.join(f'<li><button type="button" class="connection-choice" data-connection-result="{id_}">{h(heads[id_][lang]["label"])} <b aria-hidden="true">→</b></button></li>' for id_ in group["ids"])
        sections.append(f'<section id="{key}" data-connection-question="{key}" aria-labelledby="question-{key}" hidden><h2 tabindex="-1" id="question-{key}">{h(group["prompt"][lang])}</h2><ul class="connection-answers">{buttons}</ul></section>')
    usb_shortcut = f'<p class="connection-usb-shortcut"><a href="devices.html#usb-c-check">{h(label["usb_capabilities"])} →</a></p>'
    cards = []
    for item in data["items"]:
        id_ = item["id"]
        item_text = item[lang]
        checks = ''.join(f'<li><label><input type="checkbox" data-connection-step disabled hidden><span>{h(step)}</span></label></li>' for step in item_text["steps"])
        links = []
        for i,link in enumerate(item["links"]):
            guide_title = re.search(r'<h1>(.*?)</h1>',(ROOT/(path+link)).read_text(),re.S)[1]
            clean_title = re.sub("<[^>]+>","",guide_title)
            links.append(f'<a href="{h(link)}" aria-label="{h(label["guide"]+": "+clean_title)}">{h(label["guide" if i == 0 else "more"])}</a>')
        links = ''.join(links)
        # IDs exist on static cards even without JavaScript; all choices remain readable.
        cards.append(f'''<article class="prep-card connection-card" id="{h(id_)}" data-connection-card="{h(id_)}" data-device="{h(item["device"])}">
<h3 tabindex="-1" data-connection-title>{h(item_text["title"])}</h3>
<p data-connection-reason>{h(item_text["reason"])}</p>
{usb_figure(id_, en)}
<p data-connection-check-label hidden>{h(label["check"])}</p>
<ol>{checks}</ol>
<p class="connection-avoid"><strong>{h(label["avoid"])}:</strong> {h(item_text["avoid"])}</p>
<p class="connection-card-links">{links} <a href="{h(item["source"])}">{h(label["source"])}</a></p>
<div class="prep-actions" data-connection-card-actions hidden>
<button type="button" data-connection-answer-back>{h(label["answer_back"])}</button>
<button type="button" data-connection-copy>{h(label["copy"])}</button>
<button type="button" data-connection-share>{h(label["share"])}</button>
<button type="button" data-connection-journal hidden>{h(label["journal"])}</button>
</div>
<p role="status" data-connection-card-status></p>
<textarea data-connection-output readonly hidden rows="4" spellcheck="false" aria-label="{h(label["copy_area"])}"></textarea>
</article>''')
    return f'''<!doctype html>
<html lang="{lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{h(label["title"])} · {brand}</title><meta name="description" content="{h(label["description"])}">
<link rel="canonical" href="{BASE}{path}connection-help.html"><link rel="alternate" hreflang="ru" href="{BASE}connection-help.html"><link rel="alternate" hreflang="en" href="{BASE}en/connection-help.html"><link rel="alternate" hreflang="x-default" href="{BASE}en/connection-help.html">
<link rel="icon" href="/techpomoshnik/favicon.ico" type="image/x-icon"><meta name="theme-color" content="#10234c"><link rel="manifest" href="{pre}{'site-en.webmanifest' if en else 'site.webmanifest'}">
<link rel="stylesheet" href="{pre}site.css"><link rel="stylesheet" href="{pre}prep.css"><link rel="stylesheet" href="{pre}connection-help.css">
<script src="{pre}site-theme.js"></script><script src="{pre}pwa.js" defer></script><script src="{pre}case-draft.js" defer></script><script src="{pre}connection-help.js" defer></script></head>
<body class="prep-page connection-page">
<a class="skip-link" href="#main-content">{h(label["skip"])}</a><header class="prep-hero"><div class="prep-wrap">
<div class="library-brand"><a class="logo" href="index.html">⚡ {brand}</a><a href="{alternate}" lang="{other}" hreflang="{other}">{'Русский' if en else 'English'}</a></div>
<div class="prep-hero-content"><div><p class="prep-badge">{h(label["badge"])}</p><h1>{h(label["title"])}</h1><p>{h(label["intro"])}</p></div>
<svg width="100" height="100" viewBox="0 0 96 96" fill="none" aria-hidden="true"><path d="M22 51a38 38 0 0 1 52 0M31 62a25 25 0 0 1 34 0M40 73a12 12 0 0 1 16 0M48 82h.1M16 33a54 54 0 0 1 64 0"/></svg></div>
</div></header>
{nav}
<main class="prep-wrap" id="main-content" tabindex="-1" data-connection-help>
<p class="prep-privacy">{h(label["privacy"])}</p>
{usb_shortcut}
<section class="prep-card connection-wizard" data-connection-wizard hidden aria-labelledby="connection-choose">
<div data-connection-start><h2 id="connection-choose" tabindex="-1">{h(label["choose"])}</h2><div class="connection-type-grid">{''.join(groups)}</div></div>
{''.join(sections)}
<div class="connection-actions prep-actions">
<button type="button" data-connection-back hidden>{h(label["prev"])}</button>
<button type="button" data-connection-reset hidden>{h(label["reset"])}</button>
<button type="button" data-connection-all aria-expanded="false" aria-controls="connection-results">{h(label["all"])}</button>
</div>
<p role="status" aria-atomic="true" data-connection-status></p>
</section>
<section id="connection-results" data-connection-cards aria-labelledby="connection-results-title">
<h2 id="connection-results-title" tabindex="-1">{h(label["all_title"])}</h2>
<div class="connection-card-grid">
{''.join(cards)}
</div><p class="prep-privacy connection-offline-note">{h(label["offline_note"])} <a href="index.html#install-options">{h(label["offline_link"])}</a>.</p></section>
</main><footer class="prep-wrap prep-footer"><a href="index.html">{h(label["back_home"])}</a> · <a href="tools.html">{h(label["back_tools"])}</a></footer>
</body></html>
'''

if __name__ == "__main__":
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--check",action="store_true")
    args=p.parse_args()
    data=json.loads((ROOT/"scripts/connection_help.json").read_text())
    ids=[item["id"] for item in data["items"]]
    if len(set(ids))!=len(ids) or set(ids)!={id_ for group in data["groups"] for id_ in group["ids"]}:
        raise SystemExit("Connection routes must match the bilingual result catalogue.")
    for lang in TEXT:
        file=ROOT/("en/connection-help.html" if lang=="en" else "connection-help.html")
        content=secure_html(render(lang,data),str(file))
        if args.check:
            if file.read_text()!=content:
                raise SystemExit("Regenerate "+str(file))
        else:
            file.write_text(content)
    print(f"Connection help: {len(ids)} matched scenarios, two languages.")
