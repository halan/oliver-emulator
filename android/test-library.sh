# Runs only in the temporary test AVD from test-audio.sh.
device push dist/shelf-test /sdcard/00OliverShelf
tapText(){
  sleep 1
  device shell uiautomator dump /sdcard/shelf.xml >/dev/null
  device exec-out cat /sdcard/shelf.xml >dist/shelf.xml
  local point
  point=$(python3 - "$1" <<'PY'
import re,sys,xml.etree.ElementTree as ET
nodes=list(ET.parse("dist/shelf.xml").iter("node"))
for n in nodes:
 text=n.get('text','')+' '+n.get('content-desc','')
 if re.search(sys.argv[1],text.strip(),re.I):
  x,y,a,b=map(int,re.findall(r'\d+',n.get('bounds')))
  print((x+a)//2,(y+b)//2)
  break
else:raise SystemExit(str([n.get('text') for n in nodes if n.get('text')])[:450])
PY
)
  device shell input tap $point
}
device shell input tap 860 28
sleep 1
device exec-out screencap -p >dist/avd-picker.png
device shell input tap 920 92
tapText '^00OliverShelf$'
tapText 'Use this folder|Usar esta pasta'
tapText '^Allow$|^Permitir$'
sleep 4
device exec-out screencap -p >dist/avd-shelf.png
device shell input tap 350 380
sleep 3
device exec-out screencap -p >dist/avd-opened.png
device shell am force-stop br.com.halan.oliveremu
device shell am start -W -n br.com.halan.oliveremu/.MainActivity
sleep 4
device exec-out screencap -p >dist/avd-restore.png
device shell input tap 350 380
