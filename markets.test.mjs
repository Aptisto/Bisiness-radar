import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {classifySeries,trendSummary,periodList,hnUrl,panels,watchMatch,priceDiff,discoverTerms} from './src/markets.mjs'
import {intentRefs,tariffs} from './scripts/market-scan.mjs'
import {validateMarket} from './scripts/market-schema.mjs'
import {exportPortfolio,portfolioData,restorePortfolio} from './src/portfolio.mjs'
const data=JSON.parse(readFileSync('market.json'))
test('full UTC windows, missing samples, small bases and single spikes',()=>{
 assert.deepEqual(periodList('2026-03-15',3),['2025-12','2026-01','2026-02'])
 const bounds=new URL(hnUrl('AI agent','2024-02')).searchParams.get('numericFilters')
 assert.equal(bounds,'created_at_i>=1706745600,created_at_i<1709251200')
 for(const v of [[50,50,null,70,80,90],[1,1,1,1,2,2],[5,7,10]])assert.deepEqual(classifySeries(v),{stage:'Мало данных',delta:null})
 for(const [a,stage] of [[[0,1,0,3,7,13],'Зарождение'],[[30,35,30,50,50,60],'Рост'],[[10,11,12,10,9,12],'Зрелость'],[[50,50,48,20,20,20],'Спад'],[[10,10,10,10,10,60],'Неясно']])assert.equal(classifySeries(a).stage,stage)
 assert.equal(classifySeries([0,1,0,3,7,13]).delta,null)
})
test('ratings respond to the founder, questions and launches are not paid orders',()=>{
 const months=periodList(data.checked),p=panels[2],item={name:'PDF',category:'Документы'}
 const score=fit=>trendSummary(p,data.series,months,[item],()=>fit)
 assert(score(80).rating>score(20).rating)
 assert.equal(score(80).paid,0)
 const r=trendSummary(p,[],months,[],()=>90)
 assert.equal(r.rating,null);assert.equal(r.stage,'Мало данных');assert(!r.niche)
})
test('repeat terms require distinct launches, watch aliases respect word boundaries',()=>{
 const launch=title=>({kind:'launch',title})
 assert.deepEqual(discoverTerms([launch('Local coding agents'),launch('Local coding agents')]),[])
 assert(discoverTerms([launch('Local coding agents'),launch('New coding agents')]).includes('coding agents'))
 const w={name:'Uber',aliases:['Такси','ride hail']}
 assert(!watchMatch(w,{title:'Hubert'}));assert(watchMatch(w,{product:'UBER'}));assert(watchMatch(w,{title:'Сервис такси'}))
 assert(watchMatch(w,{title:'New ride-hail app'}))
})
test('price lists keep same-label variants and filter unrelated page amounts',()=>{
 const plans=tariffs('<span>A</span><span>$1.00</span><dt>In-App Purchases</dt><span>Pro</span><span>$9.00</span><span>Pro</span> <span>$12.00</span></details>')
 assert.equal(plans.length,2)
 assert.deepEqual(priceDiff(plans,[...plans].reverse()),[])
 assert.equal(priceDiff(plans,[['Pro','15.00']]).length,1)
 assert.equal(priceDiff(plans,[['New','12.00']]).length,2)
})
test('explicit asks have dated identifiers, not personal data or generic questions',()=>{
 const post={objectID:'145',created_at:'2026-05-04',title:'Looking for a tool',author:'redacted'}
 assert.deepEqual(intentRefs([post,post,{...post,title:'general news',objectID:'146'}]),[{id:'145',date:'2026-05-04',label:'Поиск решения'}])
})
test('published history allowlist rejects unsafe URLs, duplicate measurements and private keys',()=>{
 assert(validateMarket(data))
 for(const mutate of [m=>m.events[0].by='redacted',m=>m.events[0].url='javascript:void(0)',m=>m.series.push(m.series[0]),m=>m.series[0].n=-2]){
  const m=structuredClone(data);mutate(m);assert.throws(()=>validateMarket(m))
 }
})
test('local archive round-trip, strict format, URL validation and rollback after quota errors',()=>{
 const records=new Map([['unrelated','private'],['br:fav','["pain:test"]']])
 const store={getItem:k=>records.get(k)??null,setItem:(k,v)=>records.set(k,v),removeItem:k=>records.delete(k)}
 const doc=exportPortfolio(store)
 assert(!JSON.stringify(doc).includes('private'))
 const check=()=>portfolioData(JSON.stringify(doc))
 assert.deepEqual(check(),doc.data)
 doc.data.watching=[{id:10,type:'Ниша',name:'Туризм',aliases:['travel'],alert:true,notes:[{date:'2026-02-01',url:'https://example.com',kind:'manual',title:'Заметка'}],seen:[]}]
 restorePortfolio(store,check())
 assert.deepEqual(exportPortfolio(store).data.watching,doc.data.watching)
 const old=exportPortfolio(store)
 doc.data.fav=[]
 let fail=true
 assert.throws(()=>restorePortfolio({...store,setItem(k,v){if(fail&&k==='br:cmp'){fail=false;throw Error('quota')}store.setItem(k,v)}},check()))
 assert.deepEqual(exportPortfolio(store).data,old.data)
 doc.data.watching[0].notes[0].url='javascript:void(0)'
 assert.throws(check)
 assert.throws(()=>portfolioData('{"__proto__":{}}'))
})
