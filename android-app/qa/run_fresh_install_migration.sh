#!/usr/bin/env bash
set -euo pipefail
old_apk=$(realpath "$1")
new_apk=$(realpath "$2")
old_version=$3
new_version=$4
[[ "$old_version" =~ ^1[.]1[.][0-9]+$ && "$new_version" =~ ^1[.]1[.][0-9]+$ ]]
fixture="$RUNNER_TEMP/fixture.json"
root="$(cd "$(dirname "$0")" && pwd)"
sdk="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-/usr/local/lib/android/sdk}}"
export ANDROID_AVD_HOME="${RUNNER_TEMP:-/tmp}/techpomoshnik-readability-avd"
export PATH="$sdk/platform-tools:$PATH"
name=readability34
proof="$PWD/migration-proof"
dir="$ANDROID_AVD_HOME/$name.avd"
mkdir -p "$dir" "$proof"
test -c /dev/kvm
if [ ! -w /dev/kvm ]; then sudo chmod 666 /dev/kvm; fi
"$sdk/cmdline-tools/latest/bin/sdkmanager" "system-images;android-34;default;x86_64" "platform-tools" "emulator"
printf 'avd.ini.encoding=UTF-8\npath=%s\ntarget=android-34\n' "$dir" >"$ANDROID_AVD_HOME/$name.ini"
cat >"$dir/config.ini" <<'AVD'
AvdId=readability34
abi.type=x86_64
hw.cpu.arch=x86_64
hw.cpu.ncore=2
hw.lcd.width=590
hw.lcd.height=1280
hw.lcd.density=240
hw.ramSize=2048
hw.gpu.enabled=yes
hw.keyboard=yes
image.sysdir.1=system-images/android-34/default/x86_64/
disk.dataPartition.size=1536M
tag.id=default
AVD
"$sdk/emulator/emulator" -list-avds | grep -Fx "$name"
"$sdk/emulator/emulator" -avd "$name" -accel on -gpu swiftshader -no-window -no-audio -no-boot-anim -no-snapshot -no-metrics >"$proof/emulator.log" 2>&1 &
emulator=$!
trap 'kill "$emulator" 2>/dev/null || true' EXIT
if ! timeout 160 adb wait-for-device; then cat "$proof/emulator.log"; exit 1; fi
boot=""
for _ in $(seq 1 60); do
  boot=$(adb shell getprop sys.boot_completed | tr -d '\r')
  [ "$boot" = 1 ] && break
  sleep 2
done
[ "$boot" = 1 ]
adb shell getprop ro.build.version.release
adb shell wm size 590x1280
adb shell wm density 240
adb shell input keyevent KEYCODE_WAKEUP
adb shell input keyevent 82
adb shell svc wifi disable
adb shell svc data disable
adb shell cmd uimode night no
pkg=no.techpomoshnik.app
start_app() {
  local version=$1
  adb shell dumpsys package "$pkg" | grep -F "versionName=$version" >"$proof/version-$version.txt"
  adb shell am start -W -n "$pkg/.MainActivity"
  local pid=""
  for _ in $(seq 1 32); do
    pid="$(adb shell pidof "$pkg" | tr -d '\r' || true)"
    [ -n "$pid" ] && break
    sleep 1
  done
  case "$pid" in ""|*[!0-9]*) echo "Android app PID was not found"; exit 1;; esac
  adb forward --remove tcp:9225 2>/dev/null || true
  adb forward tcp:9225 "localabstract:webview_devtools_remote_$pid"
}
adb install "$old_apk"
start_app "$old_version"
node "$root/verify_fresh_install_migration.mjs" export "$fixture" | tee "$proof/export.txt"
if adb install -r "$new_apk" >"$proof/in-place-compatibility.txt" 2>&1; then
  echo "The incompatible-signature APK unexpectedly upgraded in place"
  exit 1
fi
grep -F INSTALL_FAILED_UPDATE_INCOMPATIBLE "$proof/in-place-compatibility.txt"
adb uninstall "$pkg"
adb install "$new_apk"
start_app "$new_version"
node "$root/verify_fresh_install_migration.mjs" restore "$fixture" | tee "$proof/restore.txt"
rm -f "$fixture"
