// Opt-in real inference using a verified local Qwen GGUF. No credentials or API.
import {chromium} from '@playwright/test'
import worker from '../dist/server/index.js'
import assert from 'node:assert/strict'
import {resolve} from 'node:path'
const file=process.argv[2]
if(!file)throw Error('Provide Qwen3-0.6B-Q4_K_M.gguf')
const b=await chromium.launch(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{channel:'chrome'})
try{
 const p=await b.newPage({viewport:{width:390,height:844}})
 p.on('pageerror',err=>console.error(err.message))
 await p.route('**/*',async r=>{
  const url=new URL(r.request().url())
  if(url.hostname!=='radar.test'||url.pathname.startsWith('/api/'))return r.abort()
  const res=await worker.fetch(new Request(url),{})
  return r.fulfill({status:res.status,body:Buffer.from(await res.arrayBuffer()),headers:Object.fromEntries(res.headers)})
 })
 await p.goto('https://radar.test/#business')
 await p.locator('[data-research]').first().click()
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
 await p.locator('[data-research]').first().click()
 await p.click('[data-library]')
 await p.click('[data-resume]')
 assert.equal(await p.locator('#transcript .bubble:not(.ask)').innerText(),a)
 assert(await p.locator('#transcript a').count())
}finally{await b.close()}
