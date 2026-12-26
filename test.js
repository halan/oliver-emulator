const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
async function check(){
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
      await page.setInputFiles('#file',{name:'test.nes',mimeType:'application/octet-stream',buffer:rom})
      await page.waitForFunction(()=>!!nes.rom)
      await page.reload()
      assert(await page.evaluate(()=>!!nes.rom))
      await page.tap('#play')
      await page.waitForTimeout(300)
      assert(await page.evaluate(()=>running))
      assert.deepEqual(errors,[])
    }
    console.log('OK')
  } finally {await browser.close()}
}
check().catch(e=>{console.error(e.message.slice(-750));process.exitCode=1})
