// Only compile the embedded core when a SNES cartridge is opened.
let snesModule
async function openSnes(binary){
  if(!snesModule){
    const encoded=atob('SNES_WASM')
    const bytes=new Uint8Array(encoded.length)
    for(let i=0;i<bytes.length;i++)bytes[i]=encoded.charCodeAt(i)
    snesModule=await WebAssembly.compile(bytes)
  }
  const core=await createSnes9xModule({
    instantiateWasm(imports,receive){
      receive(new WebAssembly.Instance(snesModule,imports))
    }
  })
  if(!core._s9xwasm_setup(48000,0,2))throw Error('Não foi possível iniciar o SNES.')
  const ptr=core._malloc(binary.length)
  if(!ptr)throw Error('Memória insuficiente.')
  try{
    for(let i=0;i<binary.length;i++)core.HEAPU8[ptr+i]=binary.charCodeAt(i)
    if(!core._s9xwasm_load_rom(ptr,binary.length))throw Error('ROM de SNES incompatível.')
  }finally{core._free(ptr)}
  core._s9xwasm_reset()
  let mask=0,image
  const bits=[8,0,2,3,4,5,6,7,9,1,10,11]
  return {
    fps:core._s9xwasm_framerate_micro()/1e6,
    input(id,active){
      const bit=1<<bits[id]
      mask=active?mask|bit:mask&~bit
      core._s9xwasm_input(0,mask)
    },
    frame(){
      const size=core._s9xwasm_exec()
      const offset=core._s9xwasm_audio_ptr()>>1
      const samples=core.HEAP16
      for(let i=offset;i<offset+size;i+=2)sample(samples[i]/32768,samples[i+1]/32768)
      const w=core._s9xwasm_frame_width(),h=core._s9xwasm_frame_height()
      if(!w || !h)return
      if(!image || image.width!==w || image.height!==h){
        ctx.canvas.width=w
        ctx.canvas.height=h
        image=ctx.createImageData(w,h)
      }
      const start=core._s9xwasm_frame_rgba()
      image.data.set(core.HEAPU8.subarray(start,start+image.data.length))
      ctx.putImageData(image,0,0)
    }
  }
}
