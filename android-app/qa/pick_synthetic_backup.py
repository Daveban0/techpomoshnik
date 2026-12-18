"""Drive the stock document picker on this isolated test emulator only."""
import re
import subprocess
import sys
import time
import xml.etree.ElementTree as ET

action, = sys.argv[1:]
assert action in {"save", "open", "trigger-save", "trigger-open"}
dest = "/sdcard/qa-techpomoshnik-picker.xml"

def adb(*args, inherit=False):
    return subprocess.run(["adb", *args], text=True, capture_output=not inherit, timeout=16, check=True)

def nodes():
    adb("shell", "uiautomator", "dump", "--compressed", dest)
    data = adb("exec-out", "cat", dest).stdout
    root = ET.fromstring(data)
    return list(root.iter("node"))

def tap(node):
    x1, y1, x2, y2 = map(int, re.findall(r"\d+", node.get("bounds", "")))
    if x2 <= x1 or y2 <= y1:
        return False
    adb("shell", "input", "tap", str((x1+x2)//2), str((y1+y2)//2))
    return True

navigated = set()
last_summary = []
for i in range(10):
    try:
        children=nodes()
        last_summary=[(n.get("package",""),n.get("text","")[:96],n.get("content-desc","")[:72],n.get("resource-id","")) for n in children if n.get("text") or n.get("content-desc")]
        if action.startswith("trigger"):
            labels = {"trigger-save": {"сохранить файл на устройстве", "save file on device"},
                      "trigger-open": {"открыть файл с устройства", "open file from device"}}[action]
            controls=[n for n in children if n.get("package")=="no.techpomoshnik.app" and
             any(n.get(k,"").strip().lower() in labels for k in ("text","content-desc"))]
            if any(tap(n) for n in controls if n.get("enabled")=="true"):
                print("Tapped the actual Android app backup control.")
                break
            time.sleep(.65)
            continue
        stock=[n for n in children if "documentsui" in n.get("package","").lower()]
        if not stock:
            time.sleep(.65)
            continue
        def exact(*words):
            return [n for n in stock if n.get("text","").strip().lower() in words]
        if action == "save":
            buttons=[n for n in stock if n.get("resource-id","").endswith(("/action_menu_save","/menu_save"))]
            buttons+=exact("save","сохранить")
            if any(tap(n) for n in buttons if n.get("enabled")=="true"):
                print("Saved the synthetic backup through the stock document picker.")
                break
        else:
            files=exact("techpomoshnik-backup.json")
            if any(tap(n) for n in files):
                print("Selected the saved synthetic JSON file after reinstalling.")
                break
            folders=exact("downloads","загрузки")
            if folders and "download" not in navigated and any(tap(n) for n in folders):
                navigated.add("download")
                time.sleep(.7)
                continue
            roots=[n for n in stock if re.search(r"show roots|open navigation drawer|показать корневые",n.get("content-desc",""),re.I)]
            if roots and "drawer" not in navigated and any(tap(n) for n in roots):
                navigated.add("drawer")
    except (subprocess.SubprocessError, ET.ParseError):
        pass
    time.sleep(.8)
else:
    print("Observed synthetic UI:", last_summary[:32])
    raise SystemExit(f"Synthetic Android DocumentsUI {action} control not found")
