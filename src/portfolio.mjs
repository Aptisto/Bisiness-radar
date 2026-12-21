import {validMoneyMeta,symbols} from './fx.mjs'
import {validPipeline} from './decisions.mjs'
export const portfolioKeys=['founder','projects','research','cases','watching','lastProject','fav','cmp','scoreTrail']
export function exportPortfolio(store,currency,project){
 const data=Object.fromEntries(portfolioKeys.map(k=>[k,JSON.parse(store.getItem('br:'+k)??(k==='lastProject'||k==='founder'?'null':k==='cases'||k==='scoreTrail'?'{}':'[]'))]))
 if(currency){
  data.currency=currency
  data.founder=project(data.founder)
  data.cases=Object.fromEntries(Object.entries(data.cases).map(([k,v])=>[k,project(v)]))
  data.projects=data.projects.map(p=>({...p,money:project(p.money)}))
 }
 return {format:'business-radar',schema:1,created:new Date().toISOString(),data}
}
export function portfolioData(text){
 const check=v=>{if(!v)throw Error('Неверная структура архива')}
 const obj=v=>v&&typeof v==='object'&&!Array.isArray(v)
 const string=v=>typeof v==='string'
 const num=v=>Number.isFinite(v)&&v>=0
 const list=(a,test)=>Array.isArray(a)&&a.every(test)
 const strings=(o,names)=>obj(o)&&names.split(' ').every(k=>string(o[k]))
 const values=o=>obj(o)&&Object.values(o).every(string)
 const money=o=>obj(o)&&validMoneyMeta(o)&&['mvp','fixed','price','variable','volume'].every(k=>num(o[k])&&o[k]<=1e9)
 const link=v=>{const u=new URL(v);return u.protocol==='https:'&&!u.username&&!u.password}
 const refs=a=>list(a,e=>strings(e,'source url')&&link(e.url))
 const safeId=n=>Number.isSafeInteger(n)&&n>0&&n<=8640000000000000
 const uniqueIds=a=>list(a,v=>obj(v)&&safeId(v.id))&&new Set(a.map(v=>v.id)).size===a.length
 const doc=JSON.parse(text,(k,v)=>{check(!['__proto__','constructor','prototype'].includes(k));return v})
 check(doc.format==='business-radar'&&doc.schema===1&&obj(doc.data))
 const d=doc.data
 const hasCurrency=Object.hasOwn(d,'currency')
 if(hasCurrency)check(typeof d.currency==='string'&&Object.hasOwn(symbols,d.currency))
 check(Object.keys(d).length===portfolioKeys.length+Number(hasCurrency)&&portfolioKeys.every(k=>Object.hasOwn(d,k)))
 const f=d.founder
 check(f===null||validMoneyMeta(f)&&strings(f,'skill risk sector market')&&num(f.budget)&&num(f.hours)&&f.hours>=1&&num(f.deadline)&&f.deadline>=1&&['Начинающий','Базовый','Опытный'].includes(f.skill)&&['Низкий','Умеренный','Высокий'].includes(f.risk))
 check(obj(d.cases)&&Object.values(d.cases).every(money)&&list(d.fav,string)&&list(d.cmp,string))
 check(obj(d.scoreTrail)&&Object.values(d.scoreTrail).every(a=>list(a,v=>string(v.day)&&Number.isFinite(Date.parse(v.day))&&[v.value,v.n,v.demand].every(num))))
 check(uniqueIds(d.projects)&&uniqueIds(d.research)&&uniqueIds(d.watching))
 check(d.lastProject===null||safeId(d.lastProject))
 for(const p of d.projects){
  check((p.pipeline===undefined||validPipeline(p.pipeline))&&(p.focus===undefined||typeof p.focus==='boolean'))
  check(string(p.title)&&safeId(p.changed)&&money(p.money)&&values(p.notes)&&list(p.done,n=>Number.isInteger(n)&&n>=0&&n<6))
  check(strings(p.h,'key name category problem mvp money audience ai test advantage rationale rivals gap alternative')&&list(p.h.inputs,string)&&p.h.inputs.length&&num(p.h.cost)&&num(p.h.weeks)&&(!p.h.generated||num(p.h.novelty)))
  check(list(p.sources,s=>strings(s,'name category')&&refs(s.refs))&&list(p.tests,values)&&p.tests.length&&p.tests.every(t=>strings(t,'claim method metric target observed outcome date')))
  check((!p.rivals||list(p.rivals,values))&&(!p.reach||values(p.reach)))
 }
 for(const t of d.research){
  check(list(t.urls,string)&&list(t.turns,v=>strings(v,'q a model profile')&&safeId(v.time)&&list(v.refs,r=>strings(r,'name data')&&refs(r.links)))&&t.turns.length)
  if(t.lab)check(strings(t.lab,'name data mobile')&&refs(t.lab.links))
 }
 for(const w of d.watching){
  check(strings(w,'name type')&&w.name.trim()&&list(w.aliases,string)&&list(w.seen,string)&&typeof w.alert==='boolean'&&list(w.notes,n=>strings(n,'date title kind url')&&link(n.url))&&(!w.url||string(w.url)))
 }
 return d
}
export function restorePortfolio(store,data){
 const keys=Object.hasOwn(data,'currency')?[...portfolioKeys,'currency']:portfolioKeys
 const old=keys.map(k=>[k,store.getItem('br:'+k)])
 try{
  for(const k of keys)store.setItem('br:'+k,JSON.stringify(data[k]))
 }catch(error){
  for(const [k] of old)store.removeItem('br:'+k)
  for(const [k,v] of old)if(v!==null)store.setItem('br:'+k,v)
  throw error
 }
}
