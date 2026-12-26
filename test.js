const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
async function check(){
  if(process.argv.includes('--android')) return require('node:child_process').execFileSync('bash',['android/test-audio.sh',...process.argv.slice(3)],{stdio:'inherit'})
  const browser=await chromium.launch()
  try{
    const page=await browser.newPage({viewport:{width:1024,height:640},hasTouch:true})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    await page.goto(pathToFileURL('Oliver.html').href)
    assert.deepEqual(errors,[])
    await page.screenshot({path:'/tmp/oliver-title.png'})
    await page.tap('#play')
    await page.waitForTimeout(500)
    assert(await page.evaluate(()=>audio.state==='running' && next>0))
    await page.tap('#sound')
    await page.waitForFunction(()=>muted && audio.state==='suspended')
    await page.tap('#sound')
    await page.waitForFunction(()=>!muted && audio.state==='running' && next>0)
    await page.evaluate(()=>{
      for(let i=0;i<720;i++)nes.frame()
      for(const [id,n] of [[7,80],[4,55],[0,190]]){
        nes.buttonDown(1,id)
        for(let i=0;i<n;i++)nes.frame()
        nes.buttonUp(1,id)
      }
      draw()
    })
    await page.screenshot({path:'/tmp/oliver-play.png'})
    const session=await page.context().newCDPSession(page)
    const touchPoints=[]
    for(const selector of ['#pad','[data-id="1"]','[data-id="0"]']){
      const b=await page.locator(selector).boundingBox()
      touchPoints.push({x:b.x+b.width*(selector==='#pad'?.85:.5),y:b.y+b.height/2})
      await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints})
    }
    assert.equal(await page.locator('.active').count(),3)
    await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
    assert.equal(await page.locator('.active').count(),0)
    await page.setViewportSize({width:640,height:1024})
    await page.screenshot({path:'/tmp/oliver-portrait.png'})
    await page.evaluate(()=>window.dispatchEvent(new Event('blur')))
    assert.equal(await page.evaluate(()=>running),false)
    await page.tap('#play')
    assert.equal(await page.evaluate(()=>running),true)
    assert.deepEqual(errors,[])
    const fs=require('node:fs')
    if(fs.existsSync('dist/Oliver-NES.apk') && fs.existsSync('dist/Oliver-Pessoal.apk')){
      const extract=name=>require('node:child_process').execFileSync('unzip',['-p','dist/'+name+'.apk','assets/index.html']).toString()
      const pub=extract('Oliver-NES')
      assert(pub.includes("const bundled = ''"))
      const rom=Buffer.from(extract('Oliver-Pessoal').match(/const bundled = '([^']+)'/)[1],'base64')
      assert(!pub.includes(rom.toString('base64').slice(0,100)))
      fs.writeFileSync('dist/check.html',pub)
      await page.goto(pathToFileURL('dist/check.html').href)
      assert.match(await page.innerText('#play'),/Abrir/)
      await page.tap('#testSound')
      await page.waitForFunction(()=>document.querySelector('#report').textContent.includes('Web Audio'))
      await page.tap('#done')
      assert(await page.isHidden('#diagnostics'))
      await page.setInputFiles('#file',{name:'test.nes',mimeType:'application/octet-stream',buffer:rom})
      await page.waitForFunction(()=>!!nes.rom)
      const {zipSync}=require('fflate')
      const upload=files=>page.setInputFiles('#file',{name:'test.zip',mimeType:'application/zip',buffer:Buffer.from(zipSync(files))})
      await page.evaluate(()=>localStorage.clear())
      await page.reload()
      if(process.argv[2])await page.setInputFiles('#file',process.argv[2])
      else await upload({'folder/game.NES':rom})
      await page.waitForFunction(()=>!!nes.rom)
      assert.equal(await page.evaluate(()=>localStorage.getItem(key)),rom.toString('base64'))
      await upload({'a.nes':rom,'__MACOSX/._a.nes':rom,'b/game.NES':rom})
      await page.waitForSelector('#choices')
      assert.equal(await page.locator('#choices option').count(),4)
      await page.selectOption('#choices','1')
      assert(await page.isHidden('#choices'))
      const message=new Promise(resolve=>page.once('dialog',d=>{resolve(d.message());d.dismiss()}))
      await upload({'readme.txt':Buffer.from('empty')})
      assert.match(await message,/não contém/)
      await page.reload()
      assert(await page.evaluate(()=>!!nes.rom))
      await page.tap('#play')
      await page.waitForTimeout(300)
      assert(await page.evaluate(()=>running && quickStart && started))
      assert.deepEqual(errors,[])
    }
    await page.addInitScript(()=>{
      window.playing=false
      window.blocks=0
      window.OliverAudio={
        start(){return window.playing=true},
        stop(){window.playing=false},
        write(data){
          if(!window.playing || atob(data).length!==2048)throw Error('Invalid PCM')
          if(/[^\x00]/.test(atob(data)))window.blocks++
          return true
        }
      }
    })
    await page.goto(pathToFileURL('Oliver.html').href)
    await page.tap('#play')
    await page.waitForFunction(()=>window.blocks>2)
    await page.tap('#pause')
    assert.equal(await page.evaluate(()=>window.playing),false)
    await page.tap('#play')
    assert.equal(await page.evaluate(()=>window.playing),true)
    await page.tap('#testSound')
    await page.waitForFunction(()=>document.querySelector('#report').textContent.includes('Android'))
    await page.tap('#web')
    await page.waitForFunction(()=>document.querySelector('#report').textContent.includes('Web Audio'))
    await page.tap('#done')
    await page.tap('#play')
    assert(await page.evaluate(()=>running && !nativeOutput && preferWeb))
    await page.tap('#testSound')
    await page.tap('#media')
    await page.tap('#done')
    await page.tap('#play')
    assert(await page.evaluate(()=>running && nativeOutput))
    assert.deepEqual(errors,[])
    console.log('OK')
  } finally {await browser.close()}
}
check().catch(e=>{console.error(e.message.slice(-750));process.exitCode=1})
