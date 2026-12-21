import {chromium} from '@playwright/test'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync,mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
import app from '../dist/server/index.js'
import {pagesURL} from './brand.mjs'
import coverage from '../data/coverage.json' with {type:'json'}
const db=new DatabaseSync(':memory:')
db.exec(readFileSync('drizzle/0000_records.sql','utf8'))
const {time,counts,status,total}=coverage
for(const [id,value] of [['scan',{time,counts,status:counts}],['pain/report/snapshot',{time,status,total,day:new Date(time).toISOString().slice(0,10),added:0,top:[]}]])db.prepare('insert into records values (?,?,?)').run(id,JSON.stringify(value),time)
const DB={prepare(sql){return {all:()=>({results:db.prepare(sql).all()})}}}
mkdirSync('screens',{recursive:true})
const browser=await chromium.launch(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{channel:'chrome'})
const errors=[]
try{
for(const [width,height] of [[1440,1000],[390,844],[320,720],[768,1024],[1100,800]]){
 const p=await browser.newPage({viewport:{width,height},locale:'ru-RU',timezoneId:'Europe/Moscow',reducedMotion:'reduce'})
 p.setDefaultTimeout(4500)
 p.on('pageerror',err=>errors.push(String(err)))
 await p.route(pagesURL+'icons/**',r=>r.fulfill({path:new URL(r.request().url()).pathname.slice(new URL(pagesURL).pathname.length)}))
 await p.route('https://radar.test/**',async r=>{
  const response=await app.fetch(new Request(r.request().url()),{DB})
  await r.fulfill({status:response.status,body:Buffer.from(await response.arrayBuffer()),headers:Object.fromEntries(response.headers)})
 })
 await p.goto('https://radar.test/')
 await p.waitForFunction(()=>document.querySelector('#stats')?.textContent.includes('Материалы'))
 async function capture(label){
  await p.evaluate(()=>document.fonts.ready)
  const name=width+'-'+label
  if([1440,390,320].includes(width)||label==='home')await p.screenshot({path:'screens/'+name+'.png'})
  const overflow=await p.evaluate(()=>[document.documentElement,...document.querySelectorAll('nav,article,dialog[open],.labBox,.deskBar,.picks')].filter(e=>e.scrollWidth>e.clientWidth+2).map(e=>[e.tagName,e.scrollWidth,e.clientWidth]))
  if(overflow.length)errors.push([name,overflow])
 }
 const click=s=>p.locator(s).first().click()
 for(const img of await p.locator('#logo,nav img').all()){
  await img.evaluate(e=>e.decode())
  assert(await img.evaluate(e=>e.naturalWidth>=e.width&&e.naturalWidth===e.naturalHeight))
 }
 if(width===390){
  const cdp=await p.context().newCDPSession(p)
  await cdp.send('Page.enable')
  const result=await cdp.send('Page.getAppManifest')
  assert.deepEqual(result.errors.filter(e=>e.critical),[])
  const manifest=JSON.parse(result.data)
  assert.equal(manifest.display,'standalone')
  assert.equal(manifest.name,'Business Radar')
  assert(await p.evaluate(async icons=>{
   for(const icon of icons){
    const img=new Image()
    img.src=icon.src
    await img.decode()
    if(img.naturalWidth+'x'+img.naturalHeight!==icon.sizes)return false
   }
   return true
  },manifest.icons))
 }
 await capture('home')
 assert(await p.locator('.picks strong').evaluateAll(list=>list.every(el=>el.offsetHeight<=parseFloat(getComputedStyle(el).lineHeight)+1)))
 await click('#brief [data-founder]');await capture('profile')
 await p.fill('[name=budget]','80');await p.fill('[name=market]','Казахстан')
 await click('#founderForm .primary')
 assert(await p.locator('#brief').innerText().then(s=>s.includes('По вашему профилю')))
 await click('article [data-insight]');await capture('study')
 await p.fill('[name=price]','4')
 assert((await p.locator('#scenarios').innerText()).includes('Положительной маржи нет'))
 await p.fill('[name=price]','25');await click('#moneyForm .primary')
 assert.equal(await p.inputValue('[name=price]'),'25')
 await click('#inside [data-research]');await capture('chat')
 await click('[data-suggest="2"]');assert((await p.inputValue('textarea')).includes('риски'))
 await click('[data-scope]');await click('#pool label:nth-child(2)');await click('[data-attach]')
 assert.equal(await p.locator('.scope button').count(),2)
 await click('.close')
 await click('#stats');await p.locator('dialog[open] .geo').first().waitFor()
 assert.equal(await p.locator('.geo').count(),10);await click('.close')
 await click('#theme');await capture('light')
 await click('nav [data-page="0"]');await capture('business')
 await click('article [data-research]');await capture('chat-light');await click('.close')
 await click('#filter');await capture('filters')
 await p.selectOption('#region',{label:'Африка'});await click('[data-apply]')
 assert.equal(await p.locator('article').count(),1)
 await click('.save');await click('.cmp')
 await click('article h2 button');await capture('detail')
 await click('[data-plan]');await click('.task input');await capture('plan')
 await click('.close')
 await p.reload()
 assert.equal(await p.locator('html').getAttribute('data-theme'),'light')
 await click('nav [data-page="1"]')
 assert.equal(await p.locator('article').count(),1)
 await click('article h2 button');await click('[data-plan]')
 assert(await p.locator('.task input').first().isChecked())
 await click('.close');await click('#theme');await click('nav [data-page="3"]');await capture('pain')
 await click('article h2 button');await capture('proof')
 assert(await p.locator('.proof').count()>=2);await click('.close')
 await click('.cmp');await click('.compare');await capture('compare')
 assert.equal(await p.locator('tr:first-child th').count(),3)
 await click('[data-multichat]');assert.equal(await p.locator('.scope button').count(),2);await click('.close')
 await click('nav [data-page="1"]');await capture('saved')
 await click('nav [data-page="5"]');await capture('settings')
 await click('.prefs [data-coverage]');await capture('coverage')
 await click('.close')
 await click('nav [data-page="4"]');await click('#brief [data-desk="7"]')
 await capture('fusion')
 assert.equal(await p.locator('.concept').count(),3)
 await p.selectOption('[name=mode]','local')
 await p.fill('#targetMarket input','Казахстан')
 await click('#fusionForm button')
 assert((await p.locator('.concept').first().innerText()).includes('Казахстан'))
 await click('[data-fuse-lab]');await capture('lab')
 await p.locator('[data-note="Сегмент и география"]').first().fill('Мой сегмент')
 await click('.reach summary')
 await p.fill('[data-reach=buyers]','10');await p.fill('[data-reach=orders]','3')
 assert((await p.locator('#reachResult').innerText()).includes('30 продаж'))
 await click('[data-add-rival]');await p.fill('[data-rival=name]','Тест конкурента')
 await p.fill('[data-rival=link]','javascript:void(0)');assert(await p.locator('.rivalRow a').isHidden())
 await p.fill('[data-rival=link]','https://example.com/');assert(await p.locator('.rivalRow a').isVisible())
 await click('[data-lab-tab="1"]')
 await p.fill('[data-field=observed]','0');await p.fill('[data-field=outcome]','Интервью')
 assert.equal(await p.locator('[data-outcome]').textContent(),'Ниже порога')
 await capture('experiments')
 await click('[data-more-test]');assert.equal(await p.locator('.experiment').count(),2)
 await click('[data-lab-tab="2"]');await p.fill('#labMoney [name=price]','36')
 await capture('lab-money')
 await click('[data-lab-tab="3"]');await click('[data-lab-step="0"]')
 await p.reload();await p.locator('#labDesk .labEditor').waitFor()
 await p.waitForFunction(()=>document.querySelector('#stats')?.textContent.includes('Материалы'))
 assert.equal(await p.locator('[data-note="Сегмент и география"]').first().inputValue(),'Мой сегмент')
 assert.equal(await p.inputValue('[data-rival=name]'),'Тест конкурента')
 const downloadPromise=p.waitForEvent('download')
 await click('[data-lab-export]')
 const file=await downloadPromise
 assert(readFileSync(await file.path(),'utf8').includes('Тест конкурента'))
 await click('[data-lab-tab="3"]');assert(await p.locator('[data-lab-step="0"]').isChecked())
 await click('#theme');await capture('lab-light')
 await click('[data-lab-tab="2"]');assert.equal(await p.inputValue('#labMoney [name=price]'),'36')
 await click('[data-lab-tab="4"]');await click('[data-project-chat]')
 assert((await p.locator('.scope').innerText()).includes('Гипотеза'))
 assert.equal(await p.isChecked('#lite'),width<=760||await p.evaluate(()=>navigator.deviceMemory<=4))
 await click('.close');await click('[data-projects]');await capture('projects')
 await click('[data-new-lab]');await click('[data-create-lab]')
 assert(await p.locator('.labEditor').isVisible())
 await p.close()
}
assert.deepEqual(errors,[])
}finally{await browser.close()}
