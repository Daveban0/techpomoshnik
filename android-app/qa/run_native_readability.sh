#!/usr/bin/env bash
set -euo pipefail
apk=$1
version=$2
root="$(cd "$(dirname "$0")" && pwd)"
sdk="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-/usr/local/lib/android/sdk}}"
export ANDROID_AVD_HOME="${RUNNER_TEMP:-/tmp}/techpomoshnik-readability-avd"
export PATH="$sdk/platform-tools:$PATH"
api="${QA_ANDROID_API:-34}"
case "$api" in 30|33|35|36) image=google_apis ;; 34) image=default ;; *) echo "Unexpected API"; exit 1 ;; esac
name=readability$api
proof="$PWD/visual-proof"
dir="$ANDROID_AVD_HOME/$name.avd"
mkdir -p "$dir" "$proof"
test -c /dev/kvm
if [ ! -w /dev/kvm ]; then sudo chmod 666 /dev/kvm; fi
"$sdk/cmdline-tools/latest/bin/sdkmanager" "system-images;android-$api;$image;x86_64" "platform-tools" "emulator"
printf 'avd.ini.encoding=UTF-8\npath=%s\ntarget=android-%s\n' "$dir" "$api" >"$ANDROID_AVD_HOME/$name.ini"
cat >"$dir/config.ini" <<AVD
AvdId=$name
abi.type=x86_64
hw.cpu.arch=x86_64
hw.cpu.ncore=2
hw.lcd.width=590
hw.lcd.height=1280
hw.lcd.density=240
hw.ramSize=3072
hw.gpu.enabled=yes
hw.keyboard=yes
image.sysdir.1=system-images/android-$api/$image/x86_64/
disk.dataPartition.size=1536M
tag.id=$image
AVD
"$sdk/emulator/emulator" -list-avds | grep -Fx "$name"
media_args=(-no-audio)
emulator=""
cleanup() {
  if [ -n "$emulator" ]; then
    if [ "${CHECK_LOCAL_MEDIA:-0}" = "1" ]; then
      timeout 8 adb logcat -d -t 2000 2>/dev/null |
        grep -Ei 'audio(record|flinger|track|stream|input|permission|routing)|audioserver|cr_Audio|cr_media|MediaStream|permission denied'         >"$proof/audio-logcat.txt" || true
    fi
    kill "$emulator" 2>/dev/null || true
  fi
  if declare -F tp_stop_virtual_audio >/dev/null; then tp_stop_virtual_audio; fi
}
trap cleanup EXIT
if [ "${CHECK_LOCAL_MEDIA:-0}" = "1" ]; then
  media_args=(-camera-back emulated -camera-front emulated)
  # This accepts Android's virtual input silently and verifies the native
  # permission/track lifetime. A separate Chromium test feeds known PCM audio.
  if [ "${CHECK_HOST_AUDIO_FIXTURE:-0}" = "1" ]; then
    source "$root/virtual_audio_fixture.sh"
    tp_start_virtual_audio "$proof"
    media_args+=(-allow-host-audio)
  fi
fi
"$sdk/emulator/emulator" -avd "$name" -accel on -gpu swiftshader -no-window "${media_args[@]}" -no-boot-anim -no-snapshot -no-metrics >"$proof/emulator.log" 2>&1 &
emulator=$!
if ! timeout 160 adb wait-for-device; then cat "$proof/emulator.log"; exit 1; fi
boot=""
for _ in $(seq 1 60); do
  boot=$(adb shell getprop sys.boot_completed | tr -d '\r')
  [ "$boot" = 1 ] && break
  sleep 2
done
[ "$boot" = 1 ]
adb shell getprop ro.build.version.release
adb shell dumpsys webviewupdate | sed -n '1,14p'
adb shell wm size 590x1280
adb shell wm density 240
adb shell input keyevent KEYCODE_WAKEUP
adb shell input keyevent 82
adb shell svc wifi disable
adb shell svc data disable
if [ "${CHECK_HOST_AUDIO_FIXTURE:-0}" = "1" ]; then adb emu avd hostmicon; fi
adb shell cmd uimode night no
adb shell settings put global animator_duration_scale 0
adb shell settings put global transition_animation_scale 0
adb shell settings put global window_animation_scale 0
adb install "$apk"
adb shell dumpsys package no.techpomoshnik.app >"$proof/app-version.txt"
grep -F "versionName=$version" "$proof/app-version.txt"
adb shell am start -W -n no.techpomoshnik.app/.MainActivity
sleep 12
pid="$(adb shell pidof no.techpomoshnik.app | tr -d '\r')"
case "$pid" in ""|*[!0-9]*) echo "Android app PID was not found"; exit 1;; esac
adb forward tcp:9225 "localabstract:webview_devtools_remote_$pid"
adb exec-out screencap -p >"$proof/light-top.png"
node "$root/check_native_readability.mjs" light "$proof"
sleep 1
adb exec-out screencap -p >"$proof/light-journal.png"
adb shell cmd uimode night yes
node "$root/check_native_readability.mjs" dark "$proof"
sleep 1
adb exec-out screencap -p >"$proof/dark-top.png"

if [ "${CHECK_LOCAL_MEDIA:-0}" = "1" ] || [ "${CHECK_CONNECTION_ONLY:-0}" = "1" ]; then
  node "$root/check_local_media.mjs" "$proof" "${CHECK_SHELL_VERSION:?Expected packaged website number}"
fi
