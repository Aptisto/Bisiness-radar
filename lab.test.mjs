import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {JSDOM} from 'jsdom'
import ideas from './src/seed.json' with {type:'json'}
import world from './src/world-seed.json' with {type:'json'}
import groups from './src/pain-seed.json' with {type:'json'}
import {analyze} from './src/pain-core.mjs'
import {compactRecord,defaultFounder,exampleCase,evaluateIdea} from './src/intelligence.mjs'
import {fusionPairs,distinctPairs,newConcept,originalHypothesis,labFit,experimentResult,labTasks} from './src/fusion.mjs'
const pool=[...ideas,...world,...groups.map(g=>analyze(g))]
test('fusion uses real pairs with provenance, distinct hypotheses and no inherited demand',()=>{
 const snapshot=JSON.stringify(pool)
 for(const mode of ['match','model','cross','local']){
  const cfg={mode,market:'Казахстан'}
  const pairs=distinctPairs(fusionPairs(pool,cfg))
  assert.equal(pairs.length,3)
  const keys=new Set()
  for(const pair of pairs){
   const h=newConcept(pair,{...cfg,origin:'рынок источника'},pool)
   keys.add(h.key)
   assert.deepEqual(h.inputs,[pair.a.url,pair.p.url])
   assert(pair.p.evidence.every(e=>e.url.startsWith('https://')))
   for(const k of ['audience','advantage','test','rationale','money','alternative','mvp'])assert(h[k])
   for(const k of ['paid','demand','score','evidence'])assert(!Object.hasOwn(h,k))
   assert(h.novelty>=0&&h.novelty<=100)
   if(mode==='cross')assert.notEqual(pair.a.category,pair.p.category)
   if(mode==='local'){assert(pair.a.country);assert(h.rationale.includes(cfg.market))}
   if(mode==='model')assert.notEqual(h.money,pair.a.money)
   assert.equal(labTasks(h).length,6)
  }
  assert.equal(keys.size,3)
 }
 assert.equal(JSON.stringify(pool),snapshot)
 assert.equal(fusionPairs(pool,{mode:'local'}).length,0)
})
test('unrelated manual pair warns about weak evidence and keeps links',()=>{
 const p=pool.find(x=>x.id==='duplicates'),a=pool.find(x=>x.category==='Дизайн')
 const pair=fusionPairs(pool,{business:a.url,pain:p.url})[0]
 assert(pair.weak)
 assert(newConcept(pair,{},pool).rationale.includes('Связь слабая'))
 assert.equal(originalHypothesis(p).inputs[0],p.url)
})
test('fit is constrained by actual time and budget, not the demand of the input',()=>{
 const h=newConcept(fusionPairs(pool)[0],{},pool)
 const rate=overrides=>labFit(h,{...defaultFounder,...overrides},exampleCase(h),evaluateIdea)
 assert(rate({hours:1,budget:0}).fit<rate({hours:30,budget:500}).fit)
 const result=rate({})
 h.evidence=groups[0].evidence
 assert.deepEqual(rate({}),result)
})
test('absence of observation differs from zero and meeting a threshold',()=>{
 const t={outcome:'',observed:'',target:'1',metric:'Пилоты'}
 assert.equal(experimentResult(t),'Нет результата')
 t.outcome='Пять предложений';t.observed='0'
 assert.equal(experimentResult(t),'Ниже порога')
 t.observed='1';assert.equal(experimentResult(t),'Порог достигнут')
 t.target='';assert.equal(experimentResult(t),'Нет критерия')
})
test('compact mode respects record budget and keeps relevant financial fields',()=>{
 const s='Тема [1]. Клиенты: команды. Оплата: подписка. Сценарий USD: цена 30. MVP: '+('описание '.repeat(130))
 const t=compactRecord(s,'Какая цена?',4)
 assert(t.length<=225&&t.includes('цена 30'))
})
test('projects preserve scoped finance, experiments, reference snapshots and drafts across reloads',()=>{
 const create=(storage={})=>new JSDOM(readFileSync('preview/index.html','utf8'),{url:'https://test.local/#fusion',runScripts:'dangerously',beforeParse(w){
  w.scrollTo=()=>{};w.fetch=()=>new Promise(()=>{});w.ResizeObserver=class{observe(){}}
  w.HTMLDialogElement.prototype.showModal=function(){this.open=true}
  w.HTMLDialogElement.prototype.close=function(){this.open=false}
  for(const [k,v]of Object.entries(storage))w.localStorage.setItem(k,v)
 }})
 let w=create().window
 const $=q=>w.document.querySelector(q),click=q=>$(q).click(),edit=(q,v)=>{$(q).value=v;$(q).dispatchEvent(new w.Event('input',{bubbles:true}))}
 try{
  click('[data-fuse-lab]')
  edit('[data-note="Сегмент и география"]','</textarea><img id="unsafe">')
  click('[data-lab-tab="1"]');edit('[data-field=outcome]','Интервью');edit('[data-field=observed]','3')
  click('[data-lab-tab="2"]');edit('#labMoney [name=price]','25')
  click('[data-lab-tab="3"]');click('[data-lab-step]')
  click('[data-project-chat]')
  assert(w.eval('thread.lab.data').includes('Интервью'))
  assert(w.eval('thread.lab.links').length>=3)
  assert(!w.localStorage['br:cases'])
  const storage={...w.localStorage};w.close();w=create(storage).window
  click('[data-fuse-lab]')
  assert.equal(w.eval('labProjects.length'),1)
  assert.equal(w.eval('labProject().money.price'),25)
  assert.equal(w.eval('labProject().done.length'),1)
  assert(!$('#unsafe'));assert($('[data-note="Сегмент и география"]').value.includes('<img'))
  click('[data-lab-tab="1"]');assert.equal($('[data-outcome]').textContent,'Порог достигнут')
 }finally{w.close()}
})

test('themed confirmation cancels or deletes exactly the selected project, experiments and rivals',async()=>{
 const w=new JSDOM(readFileSync('preview/index.html','utf8'),{url:'https://test.local/#fusion',runScripts:'dangerously',beforeParse(w){
  w.scrollTo=()=>{};w.fetch=()=>new Promise(()=>{});w.ResizeObserver=class{observe(){}}
  w.HTMLDialogElement.prototype.showModal=function(){this.open=true}
  w.HTMLDialogElement.prototype.close=function(){this.open=false}
  w.confirm=()=>{throw Error('native confirm must not be used')}
 }}).window
 const $=q=>w.document.querySelector(q),click=q=>$(q).click(),flush=()=>new Promise(r=>setTimeout(r,0))
 const decide=async(yes)=>{click(yes?'[data-confirm-accept]':'[data-confirm-cancel]');await flush();assert(!$('[role=alertdialog]'))}
 try{
  click('[data-fuse-lab]')
  const record=()=>JSON.parse(w.localStorage['br:projects'])
  const initial=record()[0]
  w.eval("researchLog=[{id:99,lab:{id:labProject().id},turns:[{q:'Тестовая история',time:1}]}];save('research',researchLog)")
  click('[data-delete-lab]')
  assert.match($('[role=alertdialog]').textContent,/Диалоги в истории AI Analyst сохранятся/)
  await decide(false);assert.deepEqual(record()[0],initial)
  click('[data-add-rival]');click('[data-rival-delete]')
  await decide(false);assert.equal(record()[0].rivals.length,1)
  click('[data-rival-delete]');await decide(true);assert.equal(record()[0].rivals.length,0)
  click('[data-lab-tab="1"]');click('[data-more-test]');click('[data-remove-test]')
  await decide(false);assert.equal(record()[0].tests.length,2)
  click('[data-remove-test]');await decide(true);assert.equal(record()[0].tests.length,1)
  click('[data-delete-lab]');await decide(true)
  assert.equal(record().length,0)
  assert.equal(JSON.parse(w.localStorage['br:research']).length,1)
 }finally{w.close()}
})
