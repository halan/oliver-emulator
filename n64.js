// Each N64 session owns an isolated Emscripten runtime and WebGL canvas.
async function open64(bytes){
  const host=document.createElement('iframe')
  host.title='Nintendo 64'
  host.className='n64screen'
  ctx.canvas.after(host)
  const w=host.contentWindow
  const doc=w.document
  doc.body.style='margin:0;background:#000;overflow:hidden'
  const canvas=doc.createElement('canvas')
  canvas.id='canvas'
  canvas.width=640
  canvas.height=480
  canvas.style='display:block;width:100vw;height:100vh'
  doc.body.append(canvas)
  const active=new Set()
  let x=0,y=0,send,read=0
  function controls(){
    const keys=[4,5,6,7,0,1,3,2,10,11,12,13,14,15]
    const direction=(p,n)=>Number(active.has(p))-Number(active.has(n))
    send(keys.map(k=>active.has(k)?1:0).join(''),String(x||direction(7,6)),String(y||direction(4,5)))
  }
  w.myApp={rivetsData:{inputController:{updateMobileControls:controls}},localCallback(){}}
  const emit=pcmSink(44100)
  const close=()=>host.remove()
  try{
    const module=await new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>reject(Error('Falha ao iniciar N64.')),20000)
      w.Module={canvas,noInitialRun:true,wasmBinary:binaryBytes(atob('N64_WASM')),
        onRuntimeInitialized(){clearTimeout(timer);resolve(w.Module)},
        onAbort(){clearTimeout(timer);reject(Error('O núcleo N64 não iniciou.'))}}
      const script=doc.createElement('script')
      script.textContent=document.querySelector('#n64-loader').textContent
      doc.body.append(script)
    })
    const fs=w.FS
    fs.writeFile('assets.zip',binaryBytes(atob('N64_ASSETS')))
    fs.writeFile('custom.v64',bytes)
    const config=Array(48).fill('0')
    config.fill('p',15,34)
    config[43]='1';config[44]='1'
    fs.writeFile('config.txt',config.join('\r\n')+'\r\n')
    fs.writeFile('cheat.txt','')
    send=module.cwrap('neil_send_mobile_controls',null,['string','string','string'])
    module.callMain(['custom.v64'])
    const pcm=new Int16Array(module.HEAP16.buffer,module._neilGetSoundBufferResampledAddress(),64000)
    return {
      fps:'DFIPSUXY'.includes(String.fromCharCode(bytes[62]))?50:60,
      input(id,on){if(on)active.add(id);else active.delete(id)},
      stick(dx,dy){x=dx;y=dy},
      close,
      frame(){
        module._runMainLoop()
        const end=module._neilGetAudioWritePosition()
        for(let i=0;i<32000 && end!==read;i++){
          emit(pcm[read],pcm[read+1])
          read=(read+2)%64000
        }
      }
    }
  }catch(e){close();throw e}
}
