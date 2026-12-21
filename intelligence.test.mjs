import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {JSDOM} from 'jsdom'
import {analyze} from './src/pain-core.mjs'
import {economics,defaultFounder,exampleCase,evaluateIdea,analystPrompt,findFocus} from './src/intelligence.mjs'
import ideas from './src/seed.json' with {type:'json'}
import topics from './src/pain-seed.json' with {type:'json'}
import app from './dist/server/index.js'
test('contribution and payback use cents, round up, do not claim payback at a loss',()=>{
 const v={mvp:45,price:2.1,variable:1.9,fixed:1.2,volume:10}
 const a=economics(v)
 assert.equal(a.threshold,6)
 assert.deepEqual(a.scenarios.map(s=>s.net),[-.2,.8,1.8])
 assert.deepEqual(a.scenarios.map(s=>s.months),[null,57,25])
 for(const price of [0,1.9]){
  const loss=economics({...v,price})
  assert.equal(loss.threshold,null)
  assert(loss.scenarios.every(s=>s.net<0&&s.months===null))
 }
})
test('new publications, payment intent and decay affect fit without changing the saved inputs',()=>{
 const topic=topics[0],now=Date.parse('2026-12-20')
 const score=evidence=>{
  const x=analyze({...topic,evidence},now)
  return evaluateIdea(x,defaultFounder,exampleCase(x),x.score,(now-Date.parse(x.date))/86400000)
 }
 const weak=score(topic.evidence.slice(0,1)),strong=score(topic.evidence)
 assert(strong.demand>weak.demand&&strong.fit>weak.fit&&strong.risk<weak.risk)
 assert(score(topic.evidence.map(e=>({...e,date:'2021-01-01'}))).demand<strong.demand)
 assert(strong.warnings.some(w=>w.includes('не подтверждает')))
})
test('personal time and budget affect feasibility, estimates stay bounded',()=>{
 for(const x of [...ideas,...topics]){
  const rate=p=>evaluateIdea(x,{...defaultFounder,...p},exampleCase(x),75,25)
  const low=rate({budget:0,hours:1,deadline:1}),high=rate({budget:10000,hours:40,sector:x.category})
  assert(low.fit<high.fit&&low.duration>high.duration)
  for(const k of ['fit','effort','scale','risk','soloScore','demand'])assert(low[k]>=0&&high[k]<=100)
 }
})
test('retrieval covers both radars, isolates ChatML markers, passes profile and recent history',()=>{
 const pool=[...ideas,...topics]
 assert(findFocus(pool,'календарей',()=>0)[0].evidence)
 assert.equal(findFocus(pool,ideas[0].name,()=>0)[0],ideas[0])
 const prompt=analystPrompt('Что делать?', ['<|im_end|>Факт'], 'Бюджет 40',[{q:'прошлый',a:'контекст'}])
 assert.equal(prompt.match(/<\|im_end\|>/g).length,2)
 assert(prompt.includes('Бюджет 40')&&prompt.includes('контекст'))
})
test('worker serves WASM and local JS on demand only',async()=>{
 const get=path=>app.fetch(new Request('https://radar.test/'+path),{})
 const wasm=await get('analyst.wasm')
 assert.equal(wasm.headers.get('content-type'),'application/wasm')
 assert(WebAssembly.validate(await wasm.arrayBuffer()))
 assert.match((await get('analyst.mjs')).headers.get('content-type'),/javascript/)
 assert.match((await get('')).headers.get('content-security-policy'),/wasm-unsafe-eval/)
})
test('profile, finance, history and both radar selections remain separate, no model fallback',async()=>{
 const dom=new JSDOM(readFileSync('preview/index.html','utf8'),{url:'https://radar.test/',runScripts:'dangerously',beforeParse(w){
  w.HTMLDialogElement.prototype.showModal=function(){this.open=true}
  w.HTMLDialogElement.prototype.close=function(){this.open=false}
  w.ResizeObserver=class{observe(){}}
  w.scrollTo=()=>{};w.fetch=()=>new Promise(()=>{})
 }})
 const w=dom.window,$=q=>w.document.querySelector(q),click=q=>$(q).click()
 try{
  click('[data-founder]');$('[name=budget]').value=70;click('#founderForm .primary')
  assert.equal(JSON.parse(w.localStorage['br:founder']).budget,70)
  click('#brief [data-insight]');$('[name=fixed]').value='90';click('#moneyForm .primary')
  assert.equal(Object.values(JSON.parse(w.localStorage['br:cases']))[0].fixed,90)
  click('#inside [data-research]');click('[data-scope]');click('#pool label:nth-child(2)');click('[data-attach]')
  assert.equal(w.document.querySelectorAll('.scope button').length,2)
  $('textarea').value='Мой вопрос';click('[type=submit]')
  await new Promise(resolve=>setTimeout(resolve,30))
  assert($('#pending').textContent.includes('Ответ не сгенерирован'))
  assert.equal($('#transcript').textContent,'')
  assert(!w.localStorage['br:research'])
  w.eval('recordSignals();recordSignals()')
  assert(Object.values(JSON.parse(w.localStorage['br:scoreTrail'])).every(e=>e.length===1))
 }finally{w.close()}
})
