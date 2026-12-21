#!/usr/bin/env python3
"""Build a bilingual, offline-first error guide. Pasted input is never echoed."""
from argparse import ArgumentParser
from html import escape as h
from pathlib import Path
import re

from sync_content_security_policy import secure_html

ROOT = Path(__file__).resolve().parents[1]
BASE = "https://daveban0.github.io/techpomoshnik/"
ARDUINO = "https://support.arduino.cc/hc/en-us/articles/"
ESP = "https://docs.espressif.com/projects/esptool/en/latest/esp32/troubleshooting.html"
LAYOUT = {
 "ru": {
  "title":"Где остановилась загрузка Arduino или ESP?",
  "desc":"Найди первый полезный шаг по строке ошибки: сборка, COM-порт, модель платы, Connecting или обрыв записи. Работает офлайн.",
  "priv":"Вставь только строку ошибки из последней попытки, без паролей, ключей и личных путей. Поле не отправляется и не сохраняется сайтом.",
  "label":"Первая содержательная строка ошибки", "action":"Разобрать строку", "clear":"Очистить",
  "examples":"Или попробуй один из примеров", "choose":"Выбрать этап без лога",
  "fallback":"Если разбор строки недоступен, выбери подходящий этап ниже.", "official":"Официальная справка",
  "guide":"Инструкция на сайте", "tools":"Все инструменты", "brand":"Техпомощник", "skip":"Перейти к содержимому",
  "badge":"Офлайн-помощник", "caution":"Не стирай flash и не ставь случайный драйвер из-за одной ошибки. Сначала определи этап.",
  "done":"Распознан этап: ", "empty":"Вставь строку ошибки или выбери этап вручную.",
  "unknown":"Строка не указывает точный этап. Посмотри строки выше exit status или выбери этап вручную.",
  "reset":"Поле очищено.", "truncate":"Для разбора нужна одна-две строки из последней попытки, не весь журнал.",
 },
 "en": {
  "title":"Where did the Arduino or ESP upload stop?",
  "desc":"Find the first useful check for a build error, serial port, board mismatch, Connecting or interrupted write. Works offline.",
  "priv":"Paste only the error from the latest attempt, without passwords, keys or private paths. The site does not send or save the input.",
  "label":"First meaningful error line", "action":"Identify the stage", "clear":"Clear",
  "examples":"Or try an example", "choose":"Choose a stage without a log",
  "fallback":"If line matching is unavailable, choose the relevant stage below.", "official":"Official support",
  "guide":"Guide on this site", "tools":"All tools", "brand":"Tech Helper", "skip":"Skip to content",
  "badge":"Offline helper", "caution":"Do not erase flash or install a random driver because of one error. Identify the stage first.",
  "done":"Stage identified: ", "empty":"Enter an error line or choose a stage.",
  "unknown":"The line does not identify a stage. Look above exit status or choose a stage manually.",
  "reset":"Input cleared.", "truncate":"Use one or two lines from the latest attempt, not the whole log.",
 },
}
STAGES = {
 "build": {
  "ru": ("Скетч не компилируется",
    "Загрузка на плату ещё не началась. Изменение кабеля или COM-порта, как правило, не исправит ошибку сборки.",
    ("Нажми «Проверить» в IDE, чтобы повторить только компиляцию.", "Найди сообщение с файлом и строкой выше exit status. Если указана библиотека, сверяй её точное имя и официальный источник.", "Если указан Missing FQBN, проверь выбор платы и установленный пакет её семейства.")),
  "en": ("The sketch does not compile",
    "The upload has not started yet. Changing a cable or serial port normally will not fix a build error.",
    ("Use Verify in the IDE to repeat compilation only.", "Look for a file and line above exit status. If it names a library, check its exact name and official source.", "If it says Missing FQBN, check the board selection and its installed package.")),
  "source": ARDUINO+"4402764401554-If-your-sketch-doesn-t-compile",
  "local": "",
 },
 "port": {
  "ru": ("Порт не открывается",
    "Загрузчик не смог открыть или настроить интерфейс. Начни с поиска порта, а не с замены прошивки.",
    ("Переподключи плату и сравни список портов до и после. На Windows это «Диспетчер устройств → Порты».", "Закрой монитор порта и другие программы, которые пользуются тем же портом.", "Попробуй известный кабель передачи данных напрямую. Драйвер подбирай только после определения USB-интерфейса.")),
  "en": ("The serial port will not open",
    "The uploader could not open or configure the interface. Check the port before changing firmware.",
    ("Reconnect the board and compare the ports that appear. On Windows, use Device Manager → Ports.", "Close the serial monitor and other programs using that port.", "Use a known data cable directly. Identify the actual USB interface before selecting a driver.")),
  "source": ESP+"#a-serial-exception-error-occurred",
  "local": "guide-83.html",
 },
 "chip": {
  "ru": ("Не совпадает семейство чипа",
    "По сообщению загрузчика связь уже дошла до определения микроконтроллера. Профиль платы и обнаруженный чип не совпадают.",
    ("Сверь название модуля и модель платы по документации производителя.", "В IDE проверь одновременно «Инструменты → Плата» и порт от этой платы.", "Не стирай flash. Загружай новый скетч только когда хочешь заменить текущую программу.")),
  "en": ("The chip family does not match",
    "The uploader got far enough to identify the chip. Its identification and the selected board profile differ.",
    ("Confirm the module markings and exact board model with the maker.", "Check both Tools → Board and the port for that board.", "Do not erase flash. Only upload a new sketch when you intend to replace the current one.")),
  "source": ARDUINO+"4406856349970-Select-board-and-port-in-Arduino-IDE",
  "local": "guide-84.html",
 },
 "sync": {
  "ru": ("Загрузчик не получил ответ",
    "Порт мог открыться, но плата не ответила или не вошла в режим загрузки. Одна надпись Connecting ещё не объясняет причину.",
    ("Проверь, что выбрана нужная плата и её текущий порт, особенно если подключено несколько устройств.", "Подключи напрямую исправным кабелем и не шевели разъём во время проверки.", "Если ошибка сохраняется, проверь инструкцию производителя о режиме загрузки именно своей платы. Не замыкай неизвестные выводы.")),
  "en": ("The uploader got no usable reply",
    "The port may be open, but the board did not respond or did not enter download mode. Connecting alone does not identify the cause.",
    ("Confirm the board and its current port, especially if several devices are attached.", "Connect directly with a known data cable and keep the plug still.", "If it persists, follow the maker’s download-mode instructions for your exact board. Do not short unknown pins.")),
  "source": ESP+"#no-serial-data-received",
  "local": "guide-83.html",
 },
 "write": {
  "ru": ("Передача данных прервалась",
    "Сообщение о пакете или прерванной записи указывает на проблему передачи. Это не повод стирать память наугад.",
    ("Убери USB-хаб и проверь другой короткий кабель передачи данных.", "Проверь надёжность питания и разъёма без изменения проводки под напряжением.", "Если для твоей платы доступна настройка Upload Speed, попробуй более низкую скорость по инструкции производителя.")),
  "en": ("Data transfer was interrupted",
    "A packet or interrupted write error points to the transfer. It is not a reason to erase memory at random.",
    ("Remove the USB hub and try another short data cable.", "Check the power source and connector, without changing wiring while powered.", "If the board profile offers Upload Speed, try a lower speed according to the maker’s instructions.")),
  "source": ESP+"#invalid-head-of-packet-0xxx-possible-serial-noise-or-corruption",
  "local": "",
 },
}
SAMPLES = ("Cannot configure port", "Wrong chip argument", "No serial data received", "Invalid head of packet", "Missing FQBN")

def make(language: str) -> str:
    en = language == "en"
    d = LAYOUT[language]
    lx = "en/" if en else ""
    px = "../" if en else ""
    ordinary = (ROOT / lx / "tools.html").read_text()
    nav = re.search(r'<nav class="site-nav".*?</nav>', ordinary, re.S)[0]
    anchors = ''.join(f'<li><a href="#board-{key}" data-board-choose="{key}">{h(item[language][0])}</a></li>' for key,item in STAGES.items())
    buttons = ''.join(f'<button type="button" class="board-example" data-board-example="{h(x,quote=True)}">{h(x)}</button>' for x in SAMPLES)
    results = []
    for key,x in STAGES.items():
        title, lead, steps = x[language]
        steps = ''.join('<li>'+h(step)+'</li>' for step in steps)
        guide = f' · <a href="{x["local"]}">{h(d["guide"])}</a>' if x["local"] else ""
        results.append(f'<article class="prep-card board-result" id="board-{key}" data-board-answer="{key}" aria-labelledby="board-{key}-title"><h2 id="board-{key}-title" tabindex="-1">{h(title)}</h2><p>{h(lead)}</p><ol>{steps}</ol><p><a href="{h(x["source"],quote=True)}">{h(d["official"])}</a>{guide}</p></article>')
    results = "\n".join(results)
    return f'''<!doctype html>
<html lang="{language}">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{h(d["title"])} · {h(d["brand"])}</title><meta name="description" content="{h(d["desc"],quote=True)}">
<link rel="canonical" href="{BASE}{lx}board-help.html"><link rel="alternate" hreflang="ru" href="{BASE}board-help.html"><link rel="alternate" hreflang="en" href="{BASE}en/board-help.html"><link rel="alternate" hreflang="x-default" href="{BASE}en/board-help.html">
<link rel="icon" href="/techpomoshnik/favicon.ico" type="image/x-icon"><meta name="theme-color" content="#10234c"><link rel="manifest" href="{px}{'site-en.webmanifest' if en else 'site.webmanifest'}">
<link rel="stylesheet" href="{px}site.css"><link rel="stylesheet" href="{px}prep.css"><link rel="stylesheet" href="{px}board-help.css">
<script src="{px}site-theme.js"></script><script src="{px}pwa.js" defer></script><script src="{px}board-help.js" defer></script></head>
<body class="prep-page board-page">
<a class="skip-link" href="#main-content">{h(d["skip"])}</a>
<header class="prep-hero"><div class="prep-wrap">
<div class="library-brand"><a class="logo" href="index.html">{h(d["brand"])}</a><a href="{('../' if en else 'en/')}board-help.html" hreflang="{('ru' if en else 'en')}" lang="{('ru' if en else 'en')}">{('Русский' if en else 'English')}</a></div>
<div class="prep-hero-content"><div><p class="prep-badge">{h(d["badge"])}</p><h1>{h(d["title"])}</h1><p>{h(d["desc"])}</p></div>
<svg width="96" height="96" viewBox="0 0 96 96" fill="none" aria-hidden="true"><rect x="25" y="27" width="46" height="42" rx="8"/><path d="M37 27v-8m22 8v-8M37 69v8m22-8v8M25 42h-8m8 13h-8m54-13h8m-8 13h8M37 48l7 7 15-15"/></svg></div>
</div></header>
{nav}
<main class="prep-wrap" id="main-content" tabindex="-1" data-board-help data-empty="{h(d['empty'],quote=True)}" data-unknown="{h(d['unknown'],quote=True)}" data-done="{h(d['done'],quote=True)}" data-reset="{h(d['reset'],quote=True)}" data-truncate="{h(d['truncate'],quote=True)}">
<p class="prep-privacy" id="board-privacy">{h(d["priv"])}</p>
<noscript><p>{h(d["fallback"])}</p></noscript>
<section class="prep-card board-input" data-board-input hidden aria-labelledby="board-log-title">
<h2 id="board-log-title">{h(d["label"])}</h2><form autocomplete="off" data-board-form>
<label class="sr-only" for="board-line">{h(d["label"])}</label>
<textarea id="board-line" data-board-line aria-describedby="board-privacy" rows="3" maxlength="1600" spellcheck="false" autocomplete="off" placeholder="Cannot configure port"></textarea>
<div class="board-actions"><button type="submit">{h(d["action"])}</button><button type="button" data-board-clear>{h(d["clear"])}</button></div>
</form>
<p data-board-status role="status" aria-atomic="true"></p>
<div class="board-examples"><h3>{h(d["examples"])}</h3><div>{buttons}</div></div>
</section>
<nav class="board-stage-picker" aria-labelledby="board-stages-title"><h2 id="board-stages-title">{h(d["choose"])}</h2><ul>{anchors}</ul></nav>
<section data-board-results aria-label="{h(d['choose'],quote=True)}">{results}</section>
<p class="prep-privacy">{h(d["caution"])}</p>
</main>
<footer class="prep-wrap"><p><a href="tools.html">{h(d["tools"])}</a></p></footer>
</body></html>
'''

if __name__=="__main__":
    p=ArgumentParser(description=__doc__);p.add_argument("--check",action="store_true");args=p.parse_args()
    for lang in ("ru","en"):
        path=ROOT / ("en/board-help.html" if lang=="en" else "board-help.html")
        content=secure_html(make(lang),str(path))
        if args.check:
            if not path.is_file() or path.read_text()!=content:
                raise SystemExit(f"Run python scripts/generate_board_help.py: {path.name}")
        else:
            path.write_text(content)
    print("Bilingual board error steps are in sync.")
