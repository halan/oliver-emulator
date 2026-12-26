#!/bin/bash
set -euo pipefail
export ANDROID_HOME="${ANDROID_HOME:-$PWD/../banda-do-oliver/.android-tools}"
export ANDROID_AVD_HOME="${ANDROID_AVD_HOME:-$ANDROID_HOME/avd}"
adb="$ANDROID_HOME/platform-tools/adb"
device(){ "$adb" -s emulator-5584 "$@"; }
if device get-state >/dev/null 2>&1; then echo "Emulator port already occupied"; exit 1; fi
"$ANDROID_HOME/emulator/emulator" -avd "${AVD_NAME:-Oliver}" -port 5584 -read-only -no-window -no-snapshot -no-boot-anim -no-metrics -gpu host >dist/emulator.log 2>&1 &
pid=$!
trap 'kill "$pid" 2>/dev/null || true' EXIT
for i in {1..90}; do
  if ! kill -0 "$pid"; then tail -15 dist/emulator.log; exit 1; fi
  if [[ "$(device shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')" == 1 ]]; then break; fi
  sleep 1
done
device install --no-incremental -r dist/Oliver-Pessoal.apk
device shell am start -W -n br.com.halan.oliveremu/.MainActivity
sleep 3
device exec-out screencap -p >dist/android-start.png
read -r w h <<< "$(device shell wm size | head -1 | sed 's/.*: //;s/x/ /' | tr -d '\r')"
device shell input tap "$((w/2))" "$((h/2))"
sleep 3
device exec-out screencap -p >dist/android-play.png
device shell dumpsys audio >dist/audio.txt
device shell dumpsys media.audio_flinger >dist/mixer.txt
device logcat -d -t 300 | grep -E 'chromium|AudioTrack|AndroidRuntime' | tail -12 || true
grep -i 'USAGE_GAME' dist/audio.txt |head
grep -i 'USAGE_GAME' dist/audio.txt |grep -i started >/dev/null
