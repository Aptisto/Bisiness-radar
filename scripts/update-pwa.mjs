import {createServer} from 'node:http'
import {readFileSync} from 'node:fs'
import {extname} from 'node:path'
import {chromium,devices} from '@playwright/test'
import assert from 'node:assert/strict'
import {pagesURL} from './brand.mjs'

const prefix=new URL(pagesURL).pathname
const version=JSON.parse(readFileSync('package.json')).version
const newer='99.0.0'
const original=JSON.parse(readFileSync('feed.json'))
const latest=structuredClone(original)
latest.data.scan.time+=60000
latest.data.items.unshift({...original.data.items[0],name:'Тестовая новая идея',url:'https://example.org/radar-regression',added:latest.data.scan.time})
let selected=original,newBuild=false
const fileTypes={'.html':'text/html; charset=utf-8','.webmanifest':'application/manifest+json','.json':'application/json','.png':'image/png','.ico':'image/x-icon','.js':'text/javascript','.wasm':'application/wasm'}
const paths=JSON.parse(readFileSync('sw.js','utf8').match(/const files=(\[.*\])\.map/)[1])
const safe=new Set([...paths,'sw.js','index.html'].map(p=>prefix+(p==='./'?'':p)))
const server=createServer((req,res)=>{
 const path=new URL(req.url,'http://localhost').pathname
 if(!safe.has(path))return res.writeHead(404).end()
 const file=path.slice(prefix.length)||'index.html'
 let body=readFileSync(file)
 if(file==='feed.json')body=JSON.stringify(selected)
 if(newBuild&&file==='sw.js')body=body.toString().replace(/const version='br-pages-[^']+'/,"const version='br-pages-regression-new'")
 if(newBuild&&file==='index.html')body=body.toString().replace("const appVersion='"+version+"'","const appVersion='"+newer+"'")
 if(newBuild&&file==='release.json')body=JSON.stringify({version:newer})
 res.writeHead(200,{'content-type':fileTypes[extname(file)],'cache-control':'no-store'}).end(body)
})
await new Promise(r=>server.listen(0,'127.0.0.1',r))
const url='http://127.0.0.1:'+server.address().port+prefix
let context
try{
 context=await chromium.launchPersistentContext('',{...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{channel:'chrome'}),...devices['iPhone 13']})
 const page=await context.newPage()
 const error=[];page.on('pageerror',e=>error.push(e.message))
 await page.goto(url+'#business')
 await page.waitForFunction(()=>navigator.serviceWorker.controller&&document.querySelector('#feedStatus')?.textContent.includes('обновлены'))
 assert.equal(await page.locator('article').count(),original.data.items.length)
 await page.locator('article .save').first().click()
 const favorite=await page.evaluate(()=>localStorage.getItem('br:fav'))
 await page.locator('#theme').click()
 const theme=await page.evaluate(()=>localStorage.getItem('br:theme'))
 selected=latest
 await page.locator('#refreshData').click()
 await page.waitForFunction(()=>Array.from(document.querySelectorAll('article')).some(x=>x.textContent.includes('Тестовая новая идея')))
 assert.equal(await page.locator('article').count(),latest.data.items.length)
 // Returning online uses the automatic path, without clicking Refresh.
 const auto=structuredClone(latest)
 auto.data.scan.time+=60000
 auto.data.items.unshift({...original.data.items[0],name:'Автоматически полученная идея',url:'https://example.org/radar-auto-regression',added:auto.data.scan.time})
 selected=auto
 await page.evaluate(()=>window.dispatchEvent(new Event('online')))
 await page.waitForFunction(()=>Array.from(document.querySelectorAll('article')).some(x=>x.textContent.includes('Автоматически полученная идея')))
 latest.data=auto.data
 assert.equal(await page.locator('article').count(),latest.data.items.length)
 // A stale upstream response must not replace the last valid snapshot.
 selected=original
 await page.locator('#refreshData').click()
 await page.waitForFunction(()=>document.querySelector('#feedStatus').textContent.includes('более свежая'))
 assert.equal(await page.locator('article').count(),latest.data.items.length)
 await context.setOffline(true)
 await page.locator('#refreshData').click()
 await page.waitForFunction(()=>document.querySelector('#feedStatus').textContent.includes('Офлайн-копия'))
 assert.equal(await page.locator('article').count(),latest.data.items.length)
 await page.reload()
 await page.waitForFunction(()=>document.body.textContent.includes('Тестовая новая идея'))
 await context.setOffline(false)
 selected=latest
 newBuild=true
 await page.evaluate(async()=>{const reg=await navigator.serviceWorker.getRegistration();await reg.update()})
 await page.locator('#appUpdate').waitFor({state:'visible'})
 await page.locator('#laterApp').click()
 assert.equal(await page.locator('#appUpdate').isVisible(),false)
 assert.equal(await page.locator('#appVersion').innerText(),'Версия '+version)
 // Reopen while waiting: old shell remains and the next launch offers the update.
 await page.reload()
 await page.locator('#appUpdate').waitFor({state:'visible'})
 assert.equal(await page.locator('#appVersion').innerText(),'Версия '+version)
 await page.locator('#updateApp').click()
 await page.waitForFunction(v=>document.querySelector('#appVersion')?.textContent==='Версия '+v,newer)
 assert.equal(await page.evaluate(()=>localStorage.getItem('br:fav')),favorite)
 assert.equal(await page.evaluate(()=>localStorage.getItem('br:theme')),theme)
 assert.equal(await page.locator('article').count(),latest.data.items.length)
 assert.deepEqual(error,[])
 console.log('PWA: обновление ленты, отсутствие отката, офлайн-перезапуск, Позже/Обновить, сохранение настроек и избранного — OK')
}finally{await context?.close();server.close()}
