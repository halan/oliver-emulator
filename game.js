const $ = s => document.querySelector(s)
const ctx = $('canvas').getContext('2d',{alpha:false})
const frame = ctx.createImageData(256,240)
const pixels = new Uint32Array(frame.data.buffer)
let audio, gain, next = 0, count = 0, muted = false
let nativeOutput=false, testing=false, testTimer
let preferWeb=false
try{preferWeb=localStorage.getItem('audioMode')==='web'}catch{}
const pcm = new Int16Array(1024)
const pcmBytes = new Uint8Array(pcm.buffer)
function soundLabel(){
  const ready=nativeOutput || audio?.state==='running'
  $('#sound').textContent=muted?'Sem som':running && !ready?'Ativar som':'Som ligado'
}
function stopAudio(){
  count=next=0
  if(nativeOutput) window.OliverAudio.stop()
  nativeOutput=false
  audio?.suspend().catch(soundLabel)
  soundLabel()
}
function startAudio(useNative=!preferWeb){
  if((!running && !testing) || muted)return soundLabel()
  if(useNative && window.OliverAudio){
    try{nativeOutput=window.OliverAudio.start()}catch{nativeOutput=false}
    if(nativeOutput)return soundLabel()
  }
  try{
    if(!audio || audio.state==='closed'){
      audio=new AudioContext()
      gain=audio.createGain()
      gain.gain.value=.85
      gain.connect(audio.destination)
      audio.onstatechange=soundLabel
    }
    audio.resume().then(soundLabel,soundLabel)
  }catch{audio=null}
  soundLabel()
}
const samples = new Float32Array(1024)
function sample(left,right){
  if ((!running && !testing) || muted) return
  // Lift quiet passages with soft limiting, without changing system volume.
  const signal=Math.tanh((left+right)*1.35)
  if(nativeOutput){
    pcm[count++]=signal*32767
    if(count===pcm.length){
      count=0
      if(!window.OliverAudio.write(btoa(String.fromCharCode(...pcmBytes)))){
        stopAudio()
        startAudio(false)
      }
    }
    return
  }
  if (!audio || audio.state !== 'running') return
  samples[count++] = signal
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
let running=false,clock,request,started=false,snes=null,system="nes",loading=false
function tick(now){
  if(clock(now)){
    if(snes){
      try{snes.frame()}catch(error){toggle();showError(error);return}
    }
    else {nes.frame();draw()}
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
    if(active===el.classList.contains('active') || (active && !el.getClientRects().length))continue
    el.classList.toggle('active',active)
    if(snes)snes.input(id,active)
    else if(active && id<8) nes.buttonDown(1,id)
    else if(id<8) nes.buttonUp(1,id)
  }
}
function endTest(){
  clearInterval(testTimer)
  if(testing)stopAudio()
  testing=false
  $('#diagnostics').hidden=true
}
function testSound(web){
  endTest()
  if(running)toggle()
  muted=false
  testing=true
  preferWeb=web
  try{localStorage.setItem('audioMode',web?'web':'android')}catch{}
  $('#diagnostics').hidden=false
  $('#media').hidden=!window.OliverAudio
  $('#report').textContent='Testando…'
  startAudio()
  let block=0
  testTimer=setInterval(()=>{
    if(block<20){
      for(let i=0;i<1024;i++){
        const n=block*1024+i
        const tone=.08*Math.sin(2*Math.PI*660*n/48000)*Math.min(1,n/480,(20480-n)/480)
        sample(tone,tone)
      }
    }
    if(++block===16){
      const mode=nativeOutput?'Android':audio?.state==='running'?'Web Audio':'Sem saída'
      const status=window.OliverAudio?.status?.() || ''
      $('#report').textContent=[mode,status].filter(Boolean).join(' · ')
    }
    if(block>=31){
      clearInterval(testTimer)
      stopAudio()
      testing=false
    }
  },21)
}
$('#testSound').onclick=()=>testSound(preferWeb || !window.OliverAudio)
$('#media').onclick=()=>testSound(false)
$('#web').onclick=()=>testSound(true)
$('#done').onclick=endTest
function toggle(){
  endTest()
  if(!choices.hidden)closeChoices()
  if(loading)return
  if(!snes && !nes.rom){file.click();return}
  running=!running
  $('aside').hidden=running
  $('#pause').textContent=running?'Pausa':'Voltar'
  if(!running){
    cancelAnimationFrame(request)
    held.clear()
    resetStick()
    press(null)
    $('#play').textContent='▶ Continuar'
    stopAudio()
    return
  }
  startAudio()
  if(!started && quickStart){
    started=true
    nes.buttonDown(1,3)
    for(let i=0;i<5;i++) nes.frame()
    nes.buttonUp(1,3)
  }
  clock=makeClock(snes?snes.fps:60)
  clock(performance.now())
  request=requestAnimationFrame(tick)
}
$('#play').onclick=$('#pause').onclick=toggle
$('#sound').onclick=()=>{
  endTest()
  if(running && !muted && !nativeOutput && audio?.state!=='running')return startAudio()
  muted=!muted
  if(muted)stopAudio()
  else startAudio()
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
const stick=$('#stick')
function resetStick(){
  snes?.stick?.(0,0)
  stick.firstElementChild.style.transform=''
}
function moveStick(e){
  if(!running || !stick.hasPointerCapture(e.pointerId))return
  const r=stick.getBoundingClientRect()
  const dx=e.clientX-r.left-r.width/2,dy=e.clientY-r.top-r.height/2
  const scale=Math.max(r.width*.32,Math.hypot(dx,dy))
  snes?.stick?.(dx/scale,-dy/scale)
  stick.firstElementChild.style.transform='translate('+dx/scale*70+'%,'+dy/scale*70+'%)'
}
stick.onpointerdown=e=>{stick.setPointerCapture(e.pointerId);moveStick(e)}
stick.onpointermove=moveStick
stick.onpointerup=stick.onpointercancel=stick.onlostpointercapture=resetStick
const keys={KeyI:12,KeyK:13,KeyJ:14,KeyL:15,KeyC:2,KeyX:0,KeyZ:1,KeyS:8,KeyA:9,KeyQ:10,KeyW:11,ShiftLeft:2,ShiftRight:2,Enter:3,ArrowUp:4,ArrowDown:5,ArrowLeft:6,ArrowRight:7}
document.onkeydown=e=>{
  if(!$('#library').hidden){if(e.code==='Escape')closeShelf();return}
  if(e.code==='Space'||e.code in keys){
    e.preventDefault()
    if(e.repeat)return
    if(e.code==='Space'||(!running&&e.code==='Enter')) toggle()
    else if(running) press(e.code,[keys[e.code]])
  }
}
document.onkeyup=e=>press(e.code)
document.oncontextmenu=()=>false
window.onblur=()=>{endTest();if(running)toggle()}
document.onvisibilitychange=()=>{if(document.hidden&&running)toggle()}
const file=$('#file')
const key='oliver.nes'
let quickStart=false
const choices=$('#choices')
$('#pick').onclick=()=>{
  if(running) toggle()
  file.click()
}
function cartridgeCRC(rom){
  let crc=-1
  for(let i=0;i<rom.length;i++){
    crc^=rom.charCodeAt(i)
    for(let bit=0;bit<8;bit++)crc=(crc>>>1)^((crc&1)?0xedb88320:0)
  }
  return (~crc)>>>0
}
async function load(data){
  const bytes=typeof data==='string'?binaryBytes(atob(data)):data
  const type=systemFor(bytes)
  const rom=['nes','snes'].includes(type)?(typeof data==='string'?atob(data):binaryString(bytes)):null
  const previous=snes
  const isNes=type==='nes'
  if(!isNes){
    snes=type==='snes'?await openSnes(rom):type==='n64'?await open64(bytes):await openHandheld(bytes,type)
    quickStart=false
    snes.frame()
  }else{
    if(rom.length<16+16384*rom.charCodeAt(4)+8192*rom.charCodeAt(5)) throw Error()
    // Apply the quick start only to the tested cartridge revision.
    quickStart=rom.length===393232 && cartridgeCRC(rom)===0x0b742b33
    nes.loadROM(rom)
    snes=null
    ctx.canvas.width=256
    ctx.canvas.height=240
    started=false
    if(quickStart){
      // Stop at the title menu until the player taps Play.
      for(let i=0;i<9;i++) nes.frame()
      nes.buttonDown(1,3)
      for(let i=0;i<10;i++) nes.frame()
      nes.buttonUp(1,3)
      for(let i=0;i<110;i++) nes.frame()
    }else nes.frame()
    draw()
  }
  previous?.close?.()
  system=type
  document.body.className=type
  ctx.canvas.hidden=type==='n64'
  $('[data-id="2"]').textContent=type==='n64'?'Z':'SELECT'
  $('strong').textContent=type==='nes'?'OLIVER':'OLIVER • '+type.toUpperCase()
  $('#play').textContent='▶ Jogar'
  $('#pause').hidden=false
}
function empty(){
  nes.rom=null
  $('#play').textContent='Abrir ROM ou ZIP'
  $('#pause').hidden=true
}
function closeChoices(){
  choices.hidden=true
  choices.onchange=null
  choices.replaceChildren()
  $('#play').hidden=false
}
function showError(error){
  alert(error.code || !(error instanceof Error) ? 'Não foi possível ler o arquivo. Confira o ZIP ou a ROM.' : error.message || 'ROM incompatível.')
}
function largeRom(data){
  return new Promise((resolve,reject)=>{
    const req=indexedDB.open('oliver',1)
    req.onupgradeneeded=()=>req.result.createObjectStore('roms')
    req.onerror=()=>reject(req.error)
    req.onsuccess=()=>{
      const db=req.result
      const tx=db.transaction('roms',data?'readwrite':'readonly')
      const store=tx.objectStore('roms')
      const op=data?store.put(data,'last'):store.get('last')
      tx.oncomplete=()=>{db.close();resolve(op.result)}
      tx.onabort=()=>{db.close();reject(tx.error)}
    }
  })
}
function busy(value){
  loading=value
  $('#pick').disabled=$('#play').disabled=$('#pause').disabled=value
}
function binaryString(bytes){
  let binary=''
  for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192))
  return binary
}
async function useRom(archive,index){
  busy(true)
  try{
    const bytes=archive.read(index)
    await load(bytes)
    try{
      if(bytes.length>2900000){
        await largeRom(bytes)
        localStorage.setItem(key,'indexed')
      }else localStorage.setItem(key,btoa(binaryString(bytes)))
    }catch{alert('O jogo abriu, mas não foi possível guardar a ROM.')}
    return true
  }catch(error){showError(error);return false}finally{busy(false)}
}
file.onchange=async()=>{
  const f=file.files[0]
  if(!f)return
  file.value=''
  closeChoices()
  try{
    if(f.size>72*1024*1024)throw Error('O arquivo ultrapassa 72 MB.')
    await importBytes(new Uint8Array(await f.arrayBuffer()))
  }catch(error){showError(error)}
}
async function importBytes(bytes){
  if(!shelf.hidden)closeShelf()
  closeChoices()
  try{
    const archive=openArchive(bytes,fflate.unzipSync)
    if(archive.names.length<2)return useRom(archive,0)
    choices.add(new Option('Escolha um jogo…',''))
    archive.names.forEach((name,i)=>choices.add(new Option(name,String(i))))
    choices.add(new Option('Cancelar','cancel'))
    $('#play').hidden=true
    choices.hidden=false
    choices.onchange=()=>{
      const value=choices.value
      closeChoices()
      if(value && value!=='cancel'){
        try{useRom(archive,Number(value))}catch(error){showError(error)}
      }
    }
  }catch(error){showError(error)}
}
async function restore(){
  busy(true)
  try{
    let data=localStorage.getItem(key) || bundled
    if(data==='indexed')data=await largeRom()
    if(data)await load(data)
    else empty()
  }catch{
    if(bundled)await load(bundled)
    else empty()
  }finally{busy(false)}
}
restore()
