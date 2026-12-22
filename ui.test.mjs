import {JSDOM} from 'jsdom'
import {readFileSync} from 'node:fs'
import test from 'node:test'
import assert from 'node:assert/strict'
test('search filters saved comparison plan',()=>{
const dom=new JSDOM(readFileSync('preview/index.html','utf8'),{url:'https://example.org',runScripts:'dangerously',beforeParse(w){w.HTMLDialogElement.prototype.showModal=function(){this.open=true};w.HTMLDialogElement.prototype.close=function(){this.open=false};w.ResizeObserver=class{observe(){}};w.scrollTo=()=>{};w.fetch=()=>new Promise(()=>{})}})
const $=q=>dom.window.document.querySelector(q),count=()=>dom.window.document.querySelectorAll('article').length,click=q=>$(q).click()
try{
assert.equal(count(),9);click('nav [data-page="0"]');assert.equal(count(),24);click('.save');click('.cmp');click('article:nth-child(2) .cmp');click('[data-page="2"]');assert.equal(dom.window.document.querySelectorAll('tr:first-child th').length,3)
click('[data-page="1"]');assert.equal(count(),1);click('article');click('[data-plan]');click('.task input');assert($('.task input').checked)
click('.close');click('[data-page="0"]');click('#filter');$('#cost').selectedIndex=1
assert.equal($('#cost').selectedOptions[0].textContent,'3 000 ₽')
click('[data-apply]')
const seed=['seed','world-seed'].flatMap(n=>JSON.parse(readFileSync('src/'+n+'.json')))
assert.equal(count(),seed.filter(x=>x.cost*83.4458<=3000).length)
assert.match($('#chips').textContent,/3 000 ₽/)
click('[data-drop]');$('#find input').value='Morgen';$('#find input').oninput();assert.equal(count(),1)
}finally{dom.window.close()}
})
test('Pain Radar deep link, filters, references, saved plan, compare and history',()=>{
 const dom=new JSDOM(readFileSync('preview/index.html','utf8'),{url:'https://example.org/#pain',runScripts:'dangerously',beforeParse(w){w.HTMLDialogElement.prototype.showModal=function(){this.open=true};w.HTMLDialogElement.prototype.close=function(){this.open=false};w.ResizeObserver=class{observe(){}};w.scrollTo=()=>{};w.fetch=()=>new Promise(()=>{})}})
 const $=q=>dom.window.document.querySelector(q),count=q=>dom.window.document.querySelectorAll(q).length,click=q=>$(q).click()
 try{
  assert.equal(count('.painCard'),8);click('[data-pick="2"]');assert.equal(count('.painCard'),1)
  click('.save');click('.cmp');click('article');assert.equal(count('.proof'),3);assert.equal(count('.proof b'),1)
  click('[data-plan]');click('.task input');assert($('.task input').checked);click('.close')
  click('[data-page="1"]');assert.equal(count('article'),1);click('[data-page="2"]');assert($('table').textContent.includes('Намерение платить'))
  click('[data-page="3"]');click('#filter');$('#channel').value='App Store';click('[data-apply]')
  assert.equal(count('.painCard'),4);click('[data-pick="4"]');assert($('.panel'));click('[data-page="0"]');assert.equal(count('article'),24)
 }finally{dom.window.close()}
})
test('fresh ideas tab uses Moscow import date and leaves archive and saved items available',async()=>{
 const snapshot=JSON.parse(readFileSync('feed.json','utf8')), now=Date.now()
 const previous={...snapshot.data.items[0],url:'https://example.org/older',name:'Прежняя проверенная идея',added:now-86400000}
 const fresh={...snapshot.data.items[1],url:'https://example.org/today',name:'Новая проверенная идея',added:now}
 const data={items:[previous,fresh],scan:{time:now,status:{}}}
 const dom=new JSDOM(readFileSync('preview/index.html','utf8'),{url:'https://example.org/#business',runScripts:'dangerously',pretendToBeVisual:true,beforeParse(w){w.HTMLDialogElement.prototype.showModal=function(){this.open=true};w.HTMLDialogElement.prototype.close=function(){this.open=false};w.ResizeObserver=class{observe(){}};w.scrollTo=()=>{};w.fetch=async u=>({ok:true,headers:{get:()=>null},json:async()=>String(u).includes('/api/data')?data:String(u).includes('/api/pain')?snapshot.pain:JSON.parse(readFileSync('market.json','utf8'))})}})
 const $=q=>dom.window.document.querySelector(q), count=()=>dom.window.document.querySelectorAll('article').length
 try{
  await new Promise(r=>setTimeout(r,50))
  assert.equal(count(),2)
  $('[data-idea-collection="today"]').click()
  assert.equal(count(),1);assert.match($('article').textContent,/Новая проверенная идея/)
  $('.save').click()
  $('[data-idea-collection="all"]').click()
  assert.equal(count(),2)
  $('[data-page="1"]').click()
  assert.equal(count(),1);assert.match($('article').textContent,/Новая проверенная идея/)
  assert.equal($('#appVersion').textContent,'Версия '+JSON.parse(readFileSync('package.json','utf8')).version)
 }finally{dom.window.close()}
})
