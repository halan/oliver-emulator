const fs=require('node:fs')
const assert=require('node:assert/strict')
const {zipSync}=require('fflate')
const {pathToFileURL}=require('node:url')
function handheld(color){
  const rom=Buffer.alloc(32768)
  rom.set([0xc3,0x50,1],0x100)
  rom.write('OLIVER',0x134)
  rom[0x143]=color?0x80:0
  for(let i=0x134;i<=0x14c;i++)rom[0x14d]-=rom[i]+1
  rom.set([0xf3,0xaf,0xe0,0x40,0x3e,0x80,0xe0,0x68,0x3e,0x1f,0xe0,0x69,0xaf,0xe0,0x69,0x3e,0x91,0xe0,0x40,0x18,0xfe],0x150)
  return rom
}
function advance(){
  const rom=Buffer.alloc(262144)
  rom.writeUInt32LE(0xea00002e)
  rom[0xb2]=0x96
  // ARM mode 3, paint the first 38400 pixels green.
  ;[0xe3a00301,0xe3a01c04,0xe2811003,0xe5801000,0xe3a00406,0xe3a01e3e,0xe3a02c96,
    0xe0c010b2,0xe2522001,0x1afffffc,0xeafffffe].forEach((op,i)=>rom.writeUInt32LE(op,192+i*4))
  return rom
}
function nintendo64(){
  const rom=Buffer.alloc(2*1024*1024)
  rom.writeUInt32BE(0x80371240)
  rom.writeUInt32BE(0x80000400,8)
  rom.write('OLIVER              ',32)
  rom[62]=69
  // MIPS: configure VI for a 320x240 RGBA16 framebuffer and fill it.
  const words=[0x3c08a440]
  for(const [i,v] of [0x320e,0x100000,320,2,0,0x3e52239,525,0xc15,0xc150c15,0x006c02ec,0x002501ff,0xe0204,512,1024].entries()){
    words.push(0x3c090000|(v>>>16),0x35290000|(v&65535),0xad090000|i*4)
  }
  words.push(0x3c08a010,0x3c09f801,0x3529f801,0x3c0aa012,0x354a5800,
    0xad090000,0x25080004,0x150afffd,0,0x1000ffff,0)
  words.forEach((op,i)=>rom.writeUInt32BE(op>>>0,64+i*4))
  return rom
}
const games={gbc:handheld(true),gba:advance(),z64:nintendo64()}
async function check(){
  fs.mkdirSync('dist',{recursive:true})
  require('node:child_process').execFileSync(process.execPath,['build.js','','dist/new.html'])
  const {chromium}=require('playwright-core')
  const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']})
  try{
    const page=await browser.newPage({viewport:{width:1280,height:800},hasTouch:true})
    const errors=[];page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(!m.text().includes("WebGL:"))console.log(m.text().slice(0,160))})
    page.on('dialog',d=>{console.log(d.message());d.dismiss()})
    for(const [ext,bytes] of Object.entries(games)){
      console.log(ext)
      const path='dist/test-'+ext+'.zip'
      fs.writeFileSync(path,zipSync({['test.'+ext]:bytes}))
      await page.goto(pathToFileURL('dist/new.html').href)
      await page.evaluate(()=>localStorage.clear())
      await page.setInputFiles('#file',path)
      await page.waitForTimeout(900)
      console.log(await page.evaluate(()=>[system,loading,snes?.fps]))
      await page.tap('#play')
      await page.waitForTimeout(1200)
      await page.screenshot({path:'dist/qa-'+ext+'.png',timeout:3000})
      assert.deepEqual(await page.evaluate(()=>[system,running]),[ext==='z64'?'n64':ext,true])
      const png=await page.screenshot({clip:{x:640,y:400,width:1,height:1}})
      const rgb=require('node:child_process').execFileSync('python3',['-c','from PIL import Image;import sys;print(*Image.open(sys.stdin.buffer).getpixel((0,0))[:3])'],{input:png}).toString().trim().split(' ').map(Number)
      console.log(ext,rgb)
      const channel=ext==='gba'?1:0
      assert(rgb[channel]>200 && rgb[1-channel]<30)
      assert.deepEqual(errors,[])
    }
  }finally{await browser.close()}
}
check().catch(e=>{console.error(e.message.slice(0,300));process.exitCode=1})
