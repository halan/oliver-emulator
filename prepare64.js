// Download only emulator components from a pinned N64Wasm source revision.
const fs=require('node:fs')
const {createHash}=require('node:crypto')
const {execFileSync}=require('node:child_process')
fs.mkdirSync('dist',{recursive:true})
for(const [name,file,id] of [
  ['n64wasm.js','n64wasm.js','9f07810b0e34433e21b1051d82c89eed8641fa66'],
  ['n64wasm.wasm','core64.wasm','c96ff6009ec1025b2f6db86ca87b0b1c26d98113'],
  ['assets.zip','assets.zip','0536eb6b6feb92afe4d1bdbaa363cf7f2fb74d8b']
]){
  const path='dist/'+file
  if(!fs.existsSync(path)){
    const url='https://raw.githubusercontent.com/nbarkhina/N64Wasm/bfac222f8a27287022844b47000328531834e9c1/dist/'+name
    execFileSync('curl',['-fsSL',url,'-o',path])
  }
  const bytes=fs.readFileSync(path)
  const hash=createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex')
  if(hash!==id)throw Error('Arquivo do núcleo inválido: '+name)
}
