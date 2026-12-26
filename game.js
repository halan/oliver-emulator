const $ = s => document.querySelector(s)
const ctx = $('canvas').getContext('2d',{alpha:false})
const frame = ctx.createImageData(256,240)
const pixels = new Uint32Array(frame.data.buffer)
let audio, gain, next = 0, count = 0, muted = false
const samples = new Float32Array(1024)
function sample(left,right){
  if (!audio || audio.state !== 'running') return
  samples[count++] = (left+right)*0.5
  if(count !== samples.length) return
  count = 0
  if(next > audio.currentTime + .12) return
  const buffer = audio.createBuffer(1,samples.length,48000)
  buffer.copyToChannel(samples,0)
  const source = audio.createBufferSource()
  source.buffer = buffer
  source.connect(gain)
  if(next < audio.currentTime + .004) next = audio.currentTime + .045
  source.start(next)
  next += buffer.duration
}
const nes = new jsnes.NES({
  onFrame(data){
    for(let i=0;i<data.length;i++) pixels[i]=data[i]|0xff000000
  },
  onAudioSample:sample
})

const draw = () => ctx.putImageData(frame,0,0)
let running=false, last=0, elapsed=0, request, started=false
function tick(now){
  elapsed += Math.min(66,now-last)
  last=now
  if(elapsed>=1000/60){
    while(elapsed>=1000/60){
      nes.frame()
      elapsed-=1000/60
    }
    draw()
  }
  request=requestAnimationFrame(tick)
}
const held = new Map()
const buttons = [...document.querySelectorAll('[data-id]')]
function press(source,ids=[]){
  if(ids.length) held.set(source,ids)
  else held.delete(source)
  const down = new Set([...held.values()].flat())
  for(const el of buttons){
    const id=Number(el.dataset.id)
    const active=down.has(id)
    if(active===el.classList.contains('active')) continue
    el.classList.toggle('active',active)
    if(active) nes.buttonDown(1,id)
    else nes.buttonUp(1,id)
  }
}
function toggle(){
  if(!nes.rom){file.click();return}
  running=!running
  $('aside').hidden=running
  $('#pause').textContent=running?'Pausa':'Voltar'
  if(!running){
    cancelAnimationFrame(request)
    held.clear()
    press(null)
    $('#play').textContent='▶ Continuar'
    audio?.suspend()
    return
  }
  if(!audio && window.AudioContext){
    try{
      audio=new AudioContext()
      gain=audio.createGain()
      gain.gain.value=muted?0:.45
      gain.connect(audio.destination)
    }catch{audio=null}
  }
  audio?.resume()
  if(!started && bundled){
    started=true
    nes.buttonDown(1,3)
    for(let i=0;i<5;i++) nes.frame()
    nes.buttonUp(1,3)
  }
  last=performance.now()
  request=requestAnimationFrame(tick)
}
$('#play').onclick=$('#pause').onclick=toggle
$('#sound').onclick=()=>{
  muted=!muted
  if(gain) gain.gain.value=muted?0:.45
  $('#sound').textContent=muted?'Sem som':'Som ligado'
}
$('#full').hidden=!document.fullscreenEnabled
$('#full').onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()
document.onfullscreenchange=()=>$('#full').textContent=document.fullscreenElement?'Sair':'Tela cheia'
const pad=$('#pad')
function direction(e){
  const r=pad.getBoundingClientRect()
  const x=(e.clientX-r.left)/r.width-.5
  const y=(e.clientY-r.top)/r.height-.5
  const ids=[]
  if(Math.abs(x)>Math.max(.1,Math.abs(y)*.48)) ids.push(x>0?7:6)
  if(Math.abs(y)>Math.max(.1,Math.abs(x)*.48)) ids.push(y>0?5:4)
  press(e.pointerId,ids)
}
for(const el of [pad,...buttons.filter(b=>!pad.contains(b))]){
  el.onpointerdown=e=>{
    if(!running) return
    e.preventDefault()
    el.setPointerCapture(e.pointerId)
    if(el===pad) direction(e)
    else press(e.pointerId,[Number(el.dataset.id)])
  }
  el.onpointerup=el.onpointercancel=el.onlostpointercapture=e=>press(e.pointerId)
}
pad.onpointermove=e=>{
  if(running && pad.hasPointerCapture(e.pointerId)) direction(e)
}
const keys={KeyX:0,KeyZ:1,ShiftLeft:2,ShiftRight:2,Enter:3,ArrowUp:4,ArrowDown:5,ArrowLeft:6,ArrowRight:7}
document.onkeydown=e=>{
  if(e.code==='Space'||e.code in keys){
    e.preventDefault()
    if(e.repeat)return
    if(e.code==='Space'||(!running&&e.code==='Enter')) toggle()
    else if(running) press(e.code,[keys[e.code]])
  }
}
document.onkeyup=e=>press(e.code)
document.oncontextmenu=()=>false
window.onblur=()=>{if(running)toggle()}
document.onvisibilitychange=()=>{if(document.hidden&&running)toggle()}
const file=$('#file')
const key='oliver.nes'
$('#pick').hidden=!!bundled
$('#pick').onclick=()=>{
  if(running) toggle()
  file.click()
}
function load(data){
  const rom=atob(data)
  if(rom.slice(0,4)!=='NES\x1a' || rom.length<16+16384*rom.charCodeAt(4)+8192*rom.charCodeAt(5)) throw Error()
  nes.loadROM(rom)
  started=false
  if(bundled){
    // Skip the curtain only for the personal build.
    for(let i=0;i<9;i++) nes.frame()
    nes.buttonDown(1,3)
    for(let i=0;i<10;i++) nes.frame()
    nes.buttonUp(1,3)
    for(let i=0;i<110;i++) nes.frame()
  }else nes.frame()
  draw()
  $('#play').textContent='▶ Jogar'
  $('#pause').hidden=false
}
function empty(){
  nes.rom=null
  $('#play').textContent='Abrir .nes'
  $('#pause').hidden=true
}
file.onchange=async()=>{
  const f=file.files[0]
  if(!f)return
  file.value=''
  try{
    if(f.size>4*1024*1024)throw Error()
    const reader=new FileReader()
    const data=await new Promise((resolve,reject)=>{
      reader.onload=()=>resolve(reader.result.split(',')[1])
      reader.onerror=reject
      reader.readAsDataURL(f)
    })
    load(data)
    try{localStorage.setItem(key,data)}catch{alert('O jogo abriu, mas não foi possível guardar a ROM.')}
  }catch{
    empty()
    alert('Escolha uma ROM .nes compatível e descompactada de até 4 MB.')
  }
}
try{
  const data=bundled || localStorage.getItem(key)
  if(data) load(data)
  else empty()
}catch{empty()}
