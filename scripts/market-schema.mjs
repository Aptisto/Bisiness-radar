import {validRates,symbols} from '../src/fx.mjs'
import assert from 'node:assert/strict'
import {panels} from '../src/markets.mjs'
const term=q=>panels.some(p=>p[0]===q)||/^[a-z][a-z0-9-]{1,39} [a-z][a-z0-9-]{1,39}$/.test(q)
const exact=(row,allowed)=>assert(Object.keys(row).every(k=>allowed.split(' ').includes(k)),'Unexpected field')
const day=s=>/^\d{4}-\d\d-\d\d$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s
const text=(s,n)=>typeof s==='string'&&s.length>0&&s.length<=n&&!/https?:|@|bearer |github_pat_|gh[pousr]_|\d{10}|(?:password|token|key)\s*[:=]/i.test(s)
export function validateMarket(m){
 exact(m,'checked issues extra series events fx fxHistory')
 if(m.fxHistory){
  assert(Array.isArray(m.fxHistory)&&m.fxHistory.length)
  assert.deepEqual(m.fxHistory.at(-1),m.fx)
 }
 for(const [i,q] of (m.fxHistory||(m.fx?[m.fx]:[])).entries()){
  exact(q,'date rates');exact(q.rates,Object.keys(symbols).join(' '))
  assert(validRates(q)&&(!i||m.fxHistory[i-1].date<q.date))
 }
 assert(day(m.checked)&&m.extra.every(term)&&m.issues.every(s=>text(s,120)))
 const series=new Set(),events=new Set()
 for(const r of m.series){
  exact(r,'q month tag n checked refs')
  const id=[r.month,r.q,r.tag].join('/')
  assert(day(r.month+'-01')&&r.month<r.checked.slice(0,7)&&day(r.checked)&&r.checked<=m.checked&&term(r.q)&&['story','intent','ask_hn','show_hn'].includes(r.tag)&&Number.isSafeInteger(r.n)&&r.n>=0&&!series.has(id))
  series.add(id)
  if(r.tag==='intent'){
   assert(Array.isArray(r.refs)&&r.refs.length===r.n)
   for(const e of r.refs){
    exact(e,'id date label')
    assert(/^\d+$/.test(e.id)&&day(e.date)&&e.date.startsWith(r.month)&&text(e.label,80))
   }
  }else assert(!r.refs)
 }
 for(const e of m.events){
  exact(e,'date source product kind key url title plans initial')
  assert(day(e.date)&&e.date<=m.checked&&['launch','price','release','review'].includes(e.kind))
  assert(!events.has(e.key)&&/^(?:hn|release|price|review):[\d.:-]+$/.test(e.key))
  events.add(e.key)
  if(e.kind==='launch'){
   assert(e.product===''&&e.source==='Show HN'&&/^https:\/\/news\.ycombinator\.com\/item\?id=\d+$/.test(e.url))
  }else{
   assert(text(e.product,70)&&e.source==='App Store US'&&/^https:\/\/apps\.apple\.com\/us\/app\/(?:[a-z0-9-]+\/)?id\d+(?:\?see-all=reviews&platform=iphone&reviewId=\d+)?$/i.test(e.url))
  }
  if(e.kind==='price'){
   assert(typeof e.initial==='boolean'&&!e.title&&Array.isArray(e.plans)&&e.plans.length)
   for(const plan of e.plans)assert(Array.isArray(plan)&&plan.length===2&&text(plan[0],90)&&/^\d+\.\d\d$/.test(plan[1]))
  }else assert(text(e.title,225)&&!e.plans&&e.initial===undefined)
 }
 return true
}
