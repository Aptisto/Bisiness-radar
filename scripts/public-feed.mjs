// Project the two read APIs onto a public schema. No database or site credentials.
import {readFileSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {valid} from '../src/worker.mjs'
import {channels} from '../src/pain-feeds.mjs'
import {feeds} from '../src/sources.mjs'
import {outlets} from '../src/global.mjs'
import {analyze} from '../src/pain-core.mjs'
import assert from 'node:assert/strict'

const approvedHosts=['apps.apple.com','github.com','forum.obsidian.md','news.ycombinator.com']
function safeURL(value){
 const u=new URL(value)
 assert(u.protocol==='https:'&&!u.username&&!u.password&&!u.hash&&!u.port)
 for(const [k,v] of u.searchParams){
  assert((k==='id'||k==='reviewId')&&/^\d+$/.test(v)||k==='see-all'&&v==='reviews'||k==='platform'&&v==='iphone','Unexpected source parameter')
 }
 return u.href
}
function pick(row,fields){
 const out={}
 for(const key of fields.split(' ')){
  const value=row[key]
  if(value===undefined)continue
  if(typeof value==='string'){
   assert(!/[\w.+-]+@[\w.-]+\.[a-z]{2,}|bearer\s+|gh[pousr]_|github_pat_|(?:api.key|password|token)\s*[:=]/i.test(value),'Review public text')
   assert(value.length<=1200)
  }else assert(typeof value==='boolean'||Number.isFinite(value))
  out[key]=value
 }
 return out
}
function counts(input,known){
 return Object.fromEntries(Object.keys(known).filter(k=>Object.hasOwn(input,k)).map(k=>{
  const v=input[k]
  return [k,Number.isSafeInteger(v)&&v>=0?v:/^(?:HTTP )?\d{1,5}$/.test(String(v))?String(v):'Нет данных']
 }))
}
export function publicFeed({data,pain}){
 const items=data.items.map(x=>{
  assert(valid(x),'Invalid publication')
  safeURL(x.url)
  return {...pick(x,'name title original date source url category icon cost weeks ru problem audience rivals mvp money ai signal country competition transfer added'),parts:x.parts}
 })
 const groups=pain.groups.map(x=>{
  const g=pick(x,'id icon weeks cost name category kind problem audience rivals product mvp money ai competition test impact transfer')
  assert(/^[a-z0-9-]+$/.test(g.id)&&x.evidence.length>=2)
  g.evidence=x.evidence.map(e=>{
   const url=safeURL(e.url)
   assert(approvedHosts.includes(new URL(url).hostname))
   return {...pick(e,'source product date summary quote paid found'),url}
  })
  return g
 })
 const history=pain.history.map(r=>({...pick(r,'day time total added'),status:counts(r.status,channels),
  top:r.top.filter(t=>groups.some(g=>g.id===t.id)).map(t=>pick(t,'id score'))}))
 assert(items.length&&groups.length&&Number.isFinite(data.scan.time))
 assert(new Set(items.map(x=>x.url)).size===items.length&&new Set(groups.map(x=>x.id)).size===groups.length)
 for(const g of groups)assert(Number.isFinite(analyze(g).score))
 const known={...feeds,...outlets}
 const scan={time:data.scan.time,status:counts(data.scan.status,known),counts:counts(data.scan.counts,known)}
 return {data:{items,scan},pain:{groups,history,channels}}
}
if(resolve(process.argv[1]||'')===fileURLToPath(import.meta.url)){
 const feed=publicFeed(JSON.parse(readFileSync(0,'utf8')))
 writeFileSync('feed.json',JSON.stringify(feed,null,2)+'\n')
 console.log('Public items / problems:',feed.data.items.length,feed.pain.groups.length)
}
