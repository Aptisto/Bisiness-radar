import {test} from 'node:test'
import assert from 'node:assert/strict'
import {decisionRank,projectRoute,validPipeline} from './src/decisions.mjs'
const day='2026-12-21'
const evidence={date:day,paid:true,url:'https://example.org/a',source:'A'}
const review={date:day,kind:'review',url:'https://example.org/b'}
const profile={budget:100,deadline:4}
const rank=(e,signals=[],cost=90,unit=1)=>decisionRank({evidence:e},{fit:65,demand:75,duration:4,model:{unit}},profile,{mvp:cost},{stage:'Рост'},signals,true,day)
test('decision ranking counts distinct observations and keeps payment intent separate',()=>{
 const r=rank([evidence,evidence],[review,review,{...review,url:evidence.url}])
 assert.equal(r.refs,1)
 assert.equal(r.paid,1)
 assert.equal(r.reviews,1)
 assert.equal(r.factors.trend,4)
 assert.equal(r.factors.watch,3)
 assert.equal(r.factors.diversity,0)
 assert.equal(r.next,'Предложить платный пилот')
 assert.equal(rank([evidence],[],101).priority,rank([evidence]).priority-12)
 assert.equal(rank([evidence],[],90,0).priority,rank([evidence]).priority-15)
 assert.equal(rank([evidence],[review,review,review].map(e=>({...e,kind:'launch'}))).launches,1)
})
test('old and future evidence does not establish recent willingness to pay',()=>{
 const r=rank([{...evidence,date:'2025-01-01'},{...evidence,date:'2027-01-01'}])
 assert.equal(r.paid,0)
 assert.equal(r.refs,0)
 assert.equal(r.next,'Обновить доказательства')
 assert.equal(rank([{...evidence,date:'2026-08-01'}]).refs,1)
 assert.equal(rank([{...evidence,date:'2026-08-01'}]).paid,0)
})
test('project decisions recompute after edits and distinguish targets from actual customers',()=>{
 const p={sources:[{refs:[evidence]}],h:{mvp:'demo'},notes:{},tests:[],money:{mvp:20},done:[]}
 const model={unit:2,scenarios:[{},{net:0}]}
 const status=()=>projectRoute(p,model,profile)
 assert.equal(status().phase,2)
 p.notes={'Сегмент и география':'a','Незакрытые потребности':'b'}
 const t={claim:'a',metric:'b',outcome:'c',target:'0',observed:'3'}
 p.tests.push(t)
 assert.equal(status().phase,3)
 t.target='3'
 assert.equal(status().phase,4)
 p.edited=true
 assert.equal(status().phase,5)
 p.done=[0,1,2,3,4,5]
 assert.equal(status().phase,6)
 assert.equal(status().complete,false)
 p.pipeline={contacts:6,demos:4,pilots:2,paid:1}
 assert.equal(status().complete,true)
 model.scenarios[1].net=-1
 assert.equal(status().phase,4)
 t.observed='1'
 assert.equal(status().phase,3)
})
test('pipeline rejects nonintegral, negative, missing and inverted totals',()=>{
 const f={contacts:10,demos:6,pilots:4,paid:2}
 assert(validPipeline(f))
 for(const change of [{paid:-1},{demos:4.5},{pilots:undefined},{contacts:5},{paid:5},{pilots:7}])assert(!validPipeline({...f,...change}))
})
