// Opt-in real inference using a verified local Qwen GGUF. No credentials or API.
import {chromium} from '@playwright/test'
import worker from '../dist/server/index.js'
import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {previewPages} from './pages-preview.mjs'
const file=process.argv[2]
if(!file)throw Error('Provide Qwen3-0.6B-Q4_K_M.gguf')
const pages=process.argv.includes('--pages')?await previewPages():null
const b=await chromium.launch(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{channel:'chrome'})
try{
 const p=await b.newPage({viewport:{width:390,height:844}})
 p.on('pageerror',err=>console.error(err.message))
 if(!pages)await p.route('**/*',async r=>{
  const url=new URL(r.request().url())
  if(url.hostname!=='radar.test'||url.pathname.startsWith('/api/'))return r.abort()
  const res=await worker.fetch(new Request(url),{})
  return r.fulfill({status:res.status,body:Buffer.from(await res.arrayBuffer()),headers:Object.fromEntries(res.headers)})
 })
 const decisions=process.argv.includes('--decisions'),trends=process.argv.includes('--trends'),lab=process.argv.includes('--lab')
 await p.goto((pages?.url??'https://radar.test/')+(decisions?'':trends?'#trends':lab?'#fusion':'#business'))
 if(decisions){await p.locator('.leadPick [data-priority]').click();await p.click('[data-brief-chat]')}
 else if(trends){await p.locator('[data-trend]').first().click();await p.click('[data-trend-chat]')}
 else if(lab){
  await p.locator('[data-fuse-lab]').first().click()
  await p.locator('[data-project-chat]').click()
 }else await p.locator('[data-research]').first().click()
 assert(await p.locator('#lite').isChecked())
 await p.setInputFiles('#gguf',resolve(file))
 await p.fill('#askForm textarea','Для кого этот продукт? Ответь одним коротким предложением.')
 await p.click('#askForm [type=submit]')
 await p.waitForSelector('#chatPane.running',{state:'attached'})
 await p.waitForSelector('#chatPane.running',{state:'detached',timeout:600000})
 assert.equal(await p.locator('#pending').textContent(),'')
 const a=await p.locator('#transcript .bubble:not(.ask)').innerText()
 assert.match(a,/[а-я]{3,}/i)
 console.log(a.slice(0,200))
 await p.reload()
 if(decisions)await p.locator('.leadPick [data-priority]').click()
 if(trends)await p.locator('[data-trend]').first().click()
 await p.locator(decisions?'[data-brief-chat]':trends?'[data-trend-chat]':lab?'[data-project-chat]':'[data-research]').first().click()
 await p.click('[data-library]')
 await p.click('dialog[open] [data-resume]')
 assert.equal(await p.locator('#transcript .bubble:not(.ask)').innerText(),a)
 assert((await p.locator('#transcript a').count())>=(lab?2:1))
}finally{pages?.close();await b.close()}
