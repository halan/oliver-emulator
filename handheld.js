function binaryBytes(binary){
  const bytes=new Uint8Array(binary.length)
  for(let i=0;i<bytes.length;i++)bytes[i]=binary.charCodeAt(i)
  return bytes
}

// Convert each core's stereo PCM rate to the app's shared 48 kHz output.
function pcmSink(rate){
  let phase=0
  return (l,r)=>{
    phase+=48000
    while(phase>=rate){
      sample(l/32768,r/32768)
      phase-=rate
    }
  }
}
async function openHandheld(bytes,system){
  const compiled=await WebAssembly.compile(binaryBytes(atob('MGBA_WASM')))
  const m=await createMgbaModule({instantiateWasm(imports,receive){
    receive(new WebAssembly.Instance(compiled,imports))
  }})
  m._mgbawasm_init()
  const ptr=m._malloc(bytes.length)
  if(!ptr)throw Error('Sem memória para a ROM.')
  m.HEAPU8.set(bytes,ptr)
  const ok=m._mgbawasm_load(ptr,bytes.length,0,0,system==='gba'?0:1,0,1)
  m._free(ptr)
  if(!ok)throw Error('Cartucho de Game Boy inválido.')
  const audioPtr=m._malloc(4096*4)
  const emit=pcmSink(m._mgbawasm_sample_rate()||32768)
  const bits=[0,1,2,3,6,7,5,4,null,null,9,8]
  let mask=0,image
  return {
    fps:m._mgbawasm_framerate_micro()/1e6||59.73,
    input(id,active){
      if(bits[id]==null)return
      const bit=1<<bits[id]
      mask=active?mask|bit:mask&~bit
      m._mgbawasm_set_keys(mask)
    },
    frame(){
      m._mgbawasm_run_frame()
      const w=m._mgbawasm_video_width(),h=m._mgbawasm_video_height()
      if(!image || w!==image.width || h!==image.height){
        ctx.canvas.width=w
        ctx.canvas.height=h
        image=ctx.createImageData(w,h)
      }
      const start=m._mgbawasm_video_ptr()
      image.data.set(m.HEAPU8.subarray(start,start+w*h*4))
      for(let i=3;i<image.data.length;i+=4)image.data[i]=255
      ctx.putImageData(image,0,0)
      const size=m._mgbawasm_read_audio(audioPtr,4096)
      const offset=audioPtr>>1
      for(let i=offset;i<offset+2*size;i+=2)emit(m.HEAP16[i],m.HEAP16[i+1])
    },
    close(){m._mgbawasm_unload()}
  }
}
