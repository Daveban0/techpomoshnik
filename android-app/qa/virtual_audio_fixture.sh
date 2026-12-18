#!/usr/bin/env bash
# Sourced by the disposable emulator job. Never connects to a host microphone.
tp_start_virtual_audio() {
  local where=$1
  if ! command -v pulseaudio >/dev/null || ! command -v pactl >/dev/null || ! command -v ffmpeg >/dev/null; then
    sudo apt-get -qq update
    sudo apt-get -qq install -y --no-install-recommends pulseaudio pulseaudio-utils ffmpeg
  fi
  tp_audio_dir="$(mktemp -d "${RUNNER_TEMP:-/tmp}/tp-audio.XXXXXX")"
  mkdir -m 700 "$tp_audio_dir/pulse" "$tp_audio_dir/state"
  export XDG_RUNTIME_DIR="$tp_audio_dir"
  export PULSE_RUNTIME_PATH="$tp_audio_dir/pulse" PULSE_STATE_PATH="$tp_audio_dir/state"
  export PULSE_SERVER="unix:$PULSE_RUNTIME_PATH/native"
  export PULSE_SINK=tp_silent_output
  export PULSE_SOURCE=tp_fixture_input.monitor
  # The private socket is inside the runner's 0700 directory. Load no hardware devices.
  pulseaudio -n --daemonize=no --exit-idle-time=-1 --use-pid-file=no --log-target=stderr \
    -L "module-native-protocol-unix socket=$PULSE_RUNTIME_PATH/native auth-anonymous=1" \
    -L "module-null-sink sink_name=tp_fixture_input rate=48000 channels=1" \
    -L "module-null-sink sink_name=tp_silent_output rate=48000 channels=2" \
    >"$where/pulse-fixture.log" 2>&1 &
  tp_pulse=$!
  local ready=0
  for _ in $(seq 1 32); do
    if pactl info >/dev/null 2>&1; then ready=1; break; fi
    sleep .25
  done
  if [ "$ready" != 1 ]; then cat "$where/pulse-fixture.log"; return 1; fi
  pactl set-default-sink "$PULSE_SINK"
  pactl set-default-source "$PULSE_SOURCE"
  test "$(pactl get-default-source)" = "tp_fixture_input.monitor"
  pactl list short sources >"$where/audio-sources.txt"
  test "$(wc -l <"$where/audio-sources.txt")" -eq 2
  grep -Ew 'tp_fixture_input\.monitor|tp_silent_output\.monitor' "$where/audio-sources.txt" >/dev/null
  ffmpeg -nostdin -loglevel error -re -f lavfi \
    -i 'aevalsrc=0.3*sin(2*PI*440*t)*(0.65+0.35*sin(2*PI*3*t)):s=48000' \
    -f pulse -device tp_fixture_input 'TechPomoshnik synthetic input' \
    >"$where/audio-tone.log" 2>&1 &
  tp_audio_tone=$!
  sleep 1
  kill -0 "$tp_audio_tone"
  export QEMU_AUDIO_DRV=pa QEMU_PA_SERVER="$PULSE_SERVER" QEMU_PA_SOURCE="$PULSE_SOURCE" QEMU_PA_SINK="$PULSE_SINK"
}

tp_stop_virtual_audio() {
  if [ -n "${tp_audio_tone:-}" ]; then kill "$tp_audio_tone" 2>/dev/null || true; fi
  if [ -n "${tp_pulse:-}" ]; then kill "$tp_pulse" 2>/dev/null || true; fi
  if [ -n "${tp_audio_dir:-}" ]; then rm -rf "$tp_audio_dir"; fi
}
