const shelf=$('#library')
const folderPicker=$('#folders')
const androidLibrary=window.OliverLibrary
const macLibrary=window.webkit?.messageHandlers?.library
const pendingLibrary=new Map()
let ticket=0
window.libraryChunk=(id,encoded)=>{
  pendingLibrary.get(id)?.blocks.push(binaryBytes(atob(encoded)))
}
window.libraryResult=(id,data,error)=>{
  const job=pendingLibrary.get(id)
  if(!job)return
  pendingLibrary.delete(id)
  if(error)job.reject(Error(data))
  else if(job.blocks)job.resolve(new Blob(job.blocks).arrayBuffer().then(buffer=>new Uint8Array(buffer)))
  else job.resolve(data)
}
async function nativeLibrary(op,id='',limit=0){
  if(macLibrary)return macLibrary.postMessage({op,id,limit})
  const data=await new Promise((resolve,reject)=>{
    pendingLibrary.set(++ticket,{resolve,reject,blocks:op==='read'?[]:null})
    androidLibrary.request(ticket,op,id,limit)
  })
  return op==='read'||op==='cover'?data:data?JSON.parse(data):null
}
const consoles={nes:'NES',snes:'SNES',gb:'Game Boy',gbc:'Game Boy Color',gba:'Game Boy Advance',n64:'Nintendo 64'}
const repositories={nes:'Nintendo_Entertainment_System',snes:'Super_Nintendo_Entertainment_System',
  gb:'Game_Boy',gbc:'Game_Boy_Color',gba:'Game_Boy_Advance',n64:'Nintendo_64'}
const extRe=/\.(nes|sfc|smc|gb|gbc|gba|n64|z64|v64|zip)$/i
const stem=path=>path.split('/').pop().replace(/\.[^.]+$/,'')
const titleOf=name=>name.replace(/\s*(\([^)]*\)|\[[^\]]*\])/g,'').replaceAll('_',' ').trim()||name
const fold=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
const meg=1024*1024
const grid=$('#games')
const info=$('#libraryCount')
const online=$('#online')
let games=[],images=new Map(),currentFolder,scanning=false,renderId=0
try{online.checked=localStorage.getItem('covers')!=='off'}catch{}
for(const [code,label] of Object.entries(consoles))$('#consoleFilter').add(new Option(label,code))

async function getBytes(file,limit=72*meg){
  if(file.blob)return new Uint8Array(await file.blob.slice(0,limit).arrayBuffer())
  const bytes=await nativeLibrary('read',file.id,limit)
  return macLibrary?binaryBytes(atob(bytes)):bytes
}
function setScanning(value){
  scanning=value
  for(const b of [$('#chooseFolder'),$('#rescan'),$('#searchGames'),$('#consoleFilter')])b.disabled=value
}
async function scanFolder(folder){
  currentFolder=folder
  games=[]
  images.clear()
  const seen=new Set()
  const candidates=[]
  ++renderId
  grid.replaceChildren()
  $('#folderName').textContent=folder.folder||'Minha pasta'
  for(const f of folder.files){
    if(/(^|\/)(\.|__MACOSX\/)/.test(f.path))continue
    if(/\.(png|jpe?g|webp)$/i.test(f.path)){
      images.set(fold(f.path.replace(/\.[^.]+$/,'')),f)
      images.set(fold(stem(f.path)),f)
    }else if(extRe.test(f.path))candidates.push(f)
  }
  let skipped=0
  for(const [i,file] of candidates.entries()){
    info.textContent='Verificando '+(i+1)+' de '+candidates.length
    try{
      const bytes=await getBytes(file)
      const archive=openArchive(bytes,fflate.unzipSync)
      const entries=archive.names.length?archive.names:[file.path]
      for(const [index,path] of entries.entries()){
        try{
          const data=archive.read(index)
          const type=systemFor(data)
          if(type==='nes' && data.length<16+data[4]*16384+data[5]*8192)throw Error()
          const signature=type+'-'+data.length+'-'+crcBytes(data)
          if(seen.has(signature))continue
          seen.add(signature)
          const name=stem(path)
          games.push({file,index,path,type,name,title:titleOf(name),signature})
        }catch{skipped++}
      }
    }catch{skipped++}
    if(i%5===0)await new Promise(r=>setTimeout(r,0))
  }
  games.sort((a,b)=>a.title.localeCompare(b.title,'pt-BR',{numeric:true}))
  $('#searchGames').value=''
  $('#consoleFilter').value=''
  showGames()
  if(skipped)info.textContent+=' · '+skipped+(skipped===1?' arquivo ignorado':' arquivos ignorados')
}
const crcTable=Uint32Array.from({length:256},(_,n)=>{
  for(let i=0;i<8;i++)n=(n>>>1)^((n&1)?0xedb88320:0)
  return n
})
function crcBytes(data){
  let crc=-1
  for(let i=0;i<data.length;i++)crc=crcTable[(crc^data[i])&255]^(crc>>>8)
  return (~crc)>>>0
}
function openShelf(){
  if(running)toggle()
  endTest()
  shelf.hidden=false
}
function closeShelf(){
  shelf.hidden=true
  $('#libraryButton').focus()
}
async function chooseFolder(op){
  if(scanning)return
  if(!macLibrary&&!androidLibrary && op==='choose'){folderPicker.click();return}
  setScanning(true)
  try{
    const folder=macLibrary||androidLibrary?await nativeLibrary(op):currentFolder
    if(folder){openShelf();await scanFolder(folder)}
  }catch(e){openShelf();info.textContent=String(e.message||e)}
  finally{setScanning(false)}
}
folderPicker.onchange=async()=>{
  const list=Array.from(folderPicker.files,blob=>({blob,path:blob.webkitRelativePath||blob.name}))
  if(!list.length)return
  folderPicker.value=''
  setScanning(true)
  try{await scanFolder({folder:list[0].path.split('/')[0],files:list})}finally{setScanning(false)}
}
$('#chooseFolder').onclick=()=>chooseFolder('choose')
$('#rescan').onclick=()=>chooseFolder('refresh')
$('#libraryButton').onclick=openShelf
$('#closeLibrary').onclick=closeShelf
$('#searchGames').oninput=$('#consoleFilter').onchange=showGames
online.onchange=()=>{
  try{localStorage.setItem('covers',online.checked?'on':'off')}catch{}
  showGames()
}
function showGames(){
  const id=++renderId
  const query=fold($('#searchGames').value.trim())
  const platform=$('#consoleFilter').value
  const results=games.filter(g=>(!platform||g.type===platform)&&fold(g.name+' '+g.title).includes(query))
  info.textContent=results.length+(results.length===1?' jogo':' jogos')
  grid.replaceChildren()
  if(!results.length){
    grid.textContent=games.length?'Nenhum jogo corresponde à busca.':'Escolha uma pasta com ROMs ou arquivos ZIP.'
    return
  }
  const tasks=[]
  for(const game of results){
    const card=document.createElement('button')
    card.className='gameCard '+game.type+'Card'
    card.title=game.path
    const art=document.createElement('span')
    art.className='boxArt'
    art.textContent=game.title
    const label=document.createElement('b')
    label.textContent=game.title
    const meta=document.createElement('small')
    meta.textContent=consoles[game.type]+'  '+(game.name.match(/\([^)]*\)/g)||[]).join(' ')
    card.append(art,label,meta)
    grid.append(card)
    card.onclick=async()=>{
      if(loading||scanning)return
      try{
        setScanning(true)
        const archive=openArchive(await getBytes(game.file),fflate.unzipSync)
        const index=archive.names.length?archive.names.indexOf(game.path):0
        if(index<0)throw Error('O ZIP mudou. Atualize a biblioteca.')
        closeChoices()
        if(await useRom(archive,index)){
          closeShelf()
          toggle()
        }
      }catch(e){showError(e)}finally{setScanning(false)}
    }
    tasks.push({game,art})
  }
  async function fill(){
    while(tasks.length && id===renderId){
      const {game,art}=tasks.shift()
      try{
        const src=await artwork(game)
        if(!src || id!==renderId)continue
        const img=new Image()
        img.alt=''
        img.onload=()=>art.replaceChildren(img)
        img.src=src
      }catch{}
    }
  }
  for(let i=0;i<3;i++)fill()
}
function artCache(key,value){
  return new Promise((resolve,reject)=>{
    const req=indexedDB.open('oliver-art',1)
    req.onupgradeneeded=()=>req.result.createObjectStore('covers')
    req.onerror=()=>reject(req.error)
    req.onsuccess=()=>{
      const db=req.result
      const tx=db.transaction('covers',value?'readwrite':'readonly')
      const s=tx.objectStore('covers')
      const job=value?s.put(value,key):s.get(key)
      tx.oncomplete=()=>{db.close();resolve(job.result)}
      tx.onabort=()=>{db.close();reject(tx.error)}
    }
  })
}
async function artwork(game){
  const {file,name,title,type,signature}=game
  const local=[file.path.replace(/\.[^.]+$/,''),name,title,stem(file.path)].map(k=>images.get(fold(k))).find(Boolean)
  if(local){
    const bytes=await getBytes(local,5*meg)
    const mime=bytes[0]===137?'png':bytes[0]===255?'jpeg':bytes[0]===82?'webp':''
    if(mime)return 'data:image/'+mime+';base64,'+btoa(binaryString(bytes))
  }
  const saved=await artCache(signature).catch(()=>null)
  if(saved || !online.checked)return saved
  const base='https://raw.githubusercontent.com/libretro-thumbnails/Nintendo_-_'+repositories[type]+'/master/Named_Boxarts/'
  const variants=new Set([name,title+' (USA)',title+' (USA, Europe)',title+' (World)'])
  for(const candidate of variants){
    if(!online.checked)return
    try{
      const url=base+encodeURIComponent(candidate.replace(/[&*\/:<>?\\|]/g,'_'))+'.png'
      let src
      if(androidLibrary)src='data:image/png;base64,'+await nativeLibrary('cover',url)
      else{
        const r=await fetch(url,{credentials:'omit',referrerPolicy:'no-referrer',redirect:'error'})
        if(!r.ok || +r.headers.get('content-length')>4*meg)continue
        const bytes=new Uint8Array(await r.arrayBuffer())
        if(bytes.length>4*meg || bytes[0]!==137)continue
        src='data:image/png;base64,'+btoa(binaryString(bytes))
      }
      const img=new Image()
      img.src=src
      await img.decode()
      const canvas=document.createElement('canvas')
      const scale=Math.min(1,460/Math.max(img.width,img.height))
      canvas.width=img.width*scale
      canvas.height=img.height*scale
      canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height)
      const thumb=canvas.toDataURL('image/jpeg',.9)
      artCache(signature,thumb).catch(()=>{})
      return thumb
    }catch{}
  }
}
if(macLibrary||androidLibrary)chooseFolder('refresh')
