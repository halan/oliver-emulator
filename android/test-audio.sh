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
zipfile=${1:-}
apk=dist/Oliver-Pessoal.apk
if [[ -n "$zipfile" ]]; then
  apk=dist/Oliver-NES.apk
  sleep 5
  if [[ "$zipfile" != library ]]; then
  device shell mkdir -p /sdcard/Download
  device push "$zipfile" /sdcard/Download/OliverTest.zip
  device shell am broadcast -a android.intent.action.MEDIA_SCANNER_SCAN_FILE -d file:///sdcard/Download/OliverTest.zip
  fi
fi
device install --no-incremental -r "$apk"
device shell am start -W -n br.com.halan.oliveremu/.MainActivity
sleep 3
device exec-out screencap -p >dist/android-start.png
if [[ "$zipfile" == library ]]; then source android/test-library.sh; exit 0; fi
read -r w h <<< "$(device shell wm size | head -1 | sed 's/.*: //;s/x/ /' | tr -d '\r')"
device shell input tap "$((w/2))" "$((h/2))"
if [[ -n "$zipfile" ]]; then
  sleep 2
  device exec-out screencap -p >dist/picker.png
  device shell uiautomator dump /sdcard/picker.xml
  device exec-out cat /sdcard/picker.xml >dist/picker.xml
  coords=$(python3 - <<'PYTHON'
import re, xml.etree.ElementTree as ET
for node in ET.parse("dist/picker.xml").iter("node"):
    if "OliverTest" in node.get("text",""):
        a,b,c,d=map(int,re.findall(r"\d+",node.get("bounds")))
        print((a+c)//2,(b+d)//2)
        break
else: raise SystemExit("Test archive missing in picker")
PYTHON
)
  device shell input tap $coords
  sleep 2
  device exec-out screencap -p >dist/selected.png
  device shell input tap "$((w/2))" "$((h/2))"
fi
sleep 4
device exec-out screencap -p >dist/android-play.png
device shell dumpsys audio >dist/audio.txt
device shell dumpsys media.audio_flinger >dist/mixer.txt
device logcat -d -t 300 | grep -E 'chromium|AudioTrack|AndroidRuntime' | tail -12 || true
grep 'state:started.*USAGE_MEDIA' dist/audio.txt
if [[ "$zipfile" == dist/test-*.zip ]]; then
  cp dist/android-play.png "${zipfile%.zip}-android.png"
  python3 - "$zipfile" <<'PYTHON'
import sys
from PIL import Image
image=Image.open('dist/android-play.png')
color=image.getpixel((image.width//2,image.height//2))[:3]
print(sys.argv[1],color)
channel = 1 if 'gba' in sys.argv[1] else 0
assert color[channel]>200 and color[1-channel]<30
PYTHON
  exit 0
fi
if [[ "$zipfile" == dist/test.zip ]]; then
  cp dist/android-play.png dist/android-snes.png
  device shell input swipe "$((w*88/100))" "$((h*60/100))" "$((w*88/100))" "$((h*60/100))" 2000 &
  hold=$!
  sleep 0.6
  device exec-out screencap -p >dist/android-snes-x.png
  wait "$hold"
  python3 - <<'PYTHON'
from PIL import Image
def center(name):
    image=Image.open('dist/'+name+'.png')
    return image.getpixel((image.width//2,image.height//2))[:3]
normal=center('android-snes')
held=center('android-snes-x')
print(normal,held)
assert normal==(49,166,206) and held!=normal
PYTHON
  exit 0
fi
grep -A 8 'Signal power history (resolution: 50' dist/mixer.txt
python3 - <<'PYTHON'
import re
text=open('dist/mixer.txt').read().split('Signal power history (resolution: 50.0 ms):',1)[1].split('\n\n')[0]
levels=re.findall(r' -[0-9]+\.[0-9]+',text)
assert len(levels)>20, 'Expected sustained audio after starting the game'
PYTHON
