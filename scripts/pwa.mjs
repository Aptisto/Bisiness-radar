import sharp from 'sharp'
import {journey} from './journey.mjs'
import {chromium,webkit,devices} from '@playwright/test'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {previewPages} from './pages-preview.mjs'
import {pagesURL} from './brand.mjs'

const preview=process.argv.includes('--live')?null:await previewPages()
const url=preview?.url||pagesURL
const feed=JSON.parse(readFileSync('feed.json'))
try{
for(const engine of process.argv.includes('--webkit')?[chromium,webkit]:[chromium]){
 const android=engine===chromium
 const b=await engine.launchPersistentContext('',{...(android?(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{channel:'chrome'}):{executablePath:process.env.WEBKIT_PATH}),
  ...devices[android?'Pixel 7':'iPhone 13'],ignoreHTTPSErrors:process.env.PW_TEST_PROXY==='1'})
 const errors=[]
 try{
  const p=await b.newPage()
  p.on('response',r=>{if(!r.ok()&&r.status()!==304)errors.push([r.status(),r.url()])})
  p.on('pageerror',err=>errors.push(err.message))
  p.on('request',req=>{if(!req.url().startsWith(url)&&/^https?:/.test(req.url()))errors.push(req.url())})
  const click=s=>p.locator(s).first().click()
  const ready=()=>p.waitForFunction(()=>document.querySelector('#stats')?.textContent.includes('Материалы'))
  await p.goto(url+'#business')
  await ready()
  assert.equal(await p.locator('article').count(),feed.data.items.length)
  // Real touch input, including a noninteractive area and a button in a scroll container.
  const scales=await p.evaluate(()=>[visualViewport.scale,innerWidth])
  const hero=await p.locator('#hero').boundingBox()
  await p.touchscreen.tap(hero.x+hero.width-10,hero.y+10)
  await p.touchscreen.tap(hero.x+hero.width-10,hero.y+10)
  await p.waitForTimeout(400)
  assert.deepEqual(await p.evaluate(()=>[visualViewport.scale,innerWidth]),scales)
  const checkGestures=async selectors=>{
   for(const selector of selectors)assert.equal(await p.locator(selector).first().evaluate(e=>getComputedStyle(e).touchAction),'manipulation',selector)
  }
  await checkGestures(['html','body','#hero','nav button','article','.save','#find input'])
  await click('#filter')
  await checkGestures(['dialog','#inside','dialog select','dialog button'])
  await click('dialog .close')
  const check=await p.evaluate(async()=>{
   const m=await (await fetch(document.querySelector('link[rel=manifest]').href)).json()
   const urls=new Set([...m.icons.map(i=>i.src),...Array.from(document.querySelectorAll('link[type="image/png"],link[rel="apple-touch-icon"]'),i=>i.getAttribute('href'))])
   for(const src of urls){
    const img=new Image()
    img.src=src
    await img.decode()
    if(img.naturalWidth!==parseInt(src.match(/(\d+)\.png$/)[1])||img.naturalHeight!==img.naturalWidth)throw Error(src)
   }
   const mod=await import('./analyst.js')
   if(!mod.generate||!WebAssembly.validate(await (await fetch('./analyst.wasm')).arrayBuffer()))throw Error('AI runtime')
   return [m.start_url,m.scope,m.display,document.querySelector('link[rel=apple-touch-icon][sizes="180x180"]').href,urls.size]
  })
  console.log(engine.name(),check)
  const prefix=new URL(url).pathname
  assert.deepEqual(check.slice(0,3),[prefix,prefix,'standalone'])
  assert(check[3].startsWith(url+'icons/'))
  await click('.save')
  await click('nav [data-page="3"]')
  assert.equal(await p.locator('article').count(),feed.pain.groups.length)
  await click('nav [data-page="4"]')
  await journey(p)
  await click('#brief [data-desk="8"]')
  await p.locator('.trendCard').first().waitFor()
  assert((await p.locator('.trendCard').count())>=12)
  await click('[data-trend]')
  assert.equal(await p.locator('dialog .trendChart a').count(),24)
  await click('dialog [data-track-trend]')
  await click('#watchForm button')
  assert((await p.locator('.marketEvent').count())>0)
  await p.reload()
  await ready()
  await p.locator('.watchStream h2').waitFor()
  await click('[data-desk="7"]')
  await click('[data-fuse-lab]')
  await p.locator('[data-note="Сегмент и география"]').first().fill('Проверка')
  await p.reload()
  await ready()
  assert.equal(await p.locator('[data-note="Сегмент и география"]').first().inputValue(),'Проверка')
  await click('nav [data-page="1"]')
  assert.equal(await p.locator('article').count(),1)
  if(android){
   await p.waitForFunction(()=>!!navigator.serviceWorker.controller)
   const cdp=await p.context().newCDPSession(p)
   const manifest=await cdp.send('Page.getAppManifest')
   assert.equal(manifest.errors.filter(e=>e.critical).length,0)
   const {installabilityErrors}=await cdp.send('Page.getInstallabilityErrors')
   console.log({installabilityErrors})
   assert.deepEqual(installabilityErrors,[])
   const icon=await cdp.send('Page.getManifestIcons')
   assert(icon.primaryIcon?.length>100)
   const pixels=data=>sharp(data).resize(32,32).removeAlpha().raw().toBuffer()
   const actual=await pixels(Buffer.from(icon.primaryIcon,'base64'))
   const original=await pixels(check[3].slice(url.length))
   const error=actual.reduce((n,x,i)=>n+Math.abs(x-original[i]),0)/original.length
   console.log('Chrome primary icon mean pixel difference',error)
   assert(error<10)
   await p.context().setOffline(true)
   await p.reload()
   await ready()
   await click('nav [data-page="0"]')
   assert.equal(await p.locator('article').count(),feed.data.items.length)
   console.log('Offline launch OK')
  }
  assert.deepEqual(errors,[])
 }finally{await b.close()}
}
if(process.argv.includes('--install')){
 const ctx=await chromium.launchPersistentContext('',{
  ...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{channel:'chrome'}),
  viewport:null,headless:false,args:['--ozone-platform=headless','--disable-gpu'],
  ignoreHTTPSErrors:process.env.PW_TEST_PROXY==='1'
 })
 try{
  const tab=await ctx.newPage()
  await tab.goto(url)
  await tab.waitForFunction(()=>!!navigator.serviceWorker.controller)
  const cdp=await ctx.browser().newBrowserCDPSession()
  const app={manifestId:url}
  await cdp.send('PWA.install',{...app,installUrlOrBundleUrl:url})
  try{
   // The CDP installer defaults to a tab. Exercise the standalone preference.
   await cdp.send('PWA.changeAppUserSettings',{...app,displayMode:'standalone'})
   const [window]=await Promise.all([ctx.waitForEvent('page'),cdp.send('PWA.launch',app)])
   await window.waitForFunction(()=>matchMedia('(display-mode: standalone)').matches&&document.querySelector('#stats')?.textContent.includes('Материалы'))
   assert.equal(window.url(),url)
   console.log('Installed, launched standalone:',await window.title())
  }finally{await cdp.send('PWA.uninstall',app)}
 }finally{await ctx.close()}
}
}finally{preview?.close()}
