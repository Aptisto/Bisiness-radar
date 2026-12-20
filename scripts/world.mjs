import catalog from '../src/world.json' with {type:'json'}
import {canonical,allowed} from '../src/global.mjs'
import {collect} from '../src/sources.mjs'
import {pathToFileURL} from 'node:url'
const clean=s=>s.replace(/<!\[CDATA\[|\]\]>/g,'').replace(/<[^>]*>/g,' ').replace(/&amp;/g,'&').replace(/&#(\d{1,5});/g,(_,n)=>String.fromCodePoint(+n)).replace(/&quot;/g,'"').replace(/&lt;.*?&gt;/g,' ').replace(/\s+/g,' ').trim()
export function articles(key,raw){
 const [source]=catalog[key]
 const rows=key==='uk'?JSON.parse(raw).releases.filter(x=>x.tender?.status==='active'&&/^\d+-\d+$/.test(x.id)).map(x=>[x.tender.title,'https://www.find-tender.service.gov.uk/Notice/'+x.id,x.date,x.tender.description]):Array.from(raw.matchAll(/<(item|entry)\b[^>]*>([\s\S]*?)<\/\1>/gi),([,,block])=>{
 const field=k=>clean(block.match(new RegExp('<'+k+'(?:\\s[^>]*)?>([\\s\\S]*?)</'+k+'>','i'))?.[1]||'')
 return [field('title'),field('link')||block.match(/<link[^>]*href="([^"]+)"/)?.[1],field('pubDate')||field('published')||field('updated'),field('description')||field('summary')]
 })
 return rows.flatMap(([title,url,d,summary])=>{
 const time=Date.parse(d?.replace(' EET',' +0200'))
 if(!title||!allowed(source,url)||!Number.isFinite(time)||time>Date.now()+86400000)return []
 return [{source,title:clean(title).slice(0,320),url:canonical(url),date:new Date(time).toISOString().slice(0,10),original:clean(summary||title).slice(0,460)}]
 }).slice(0,35)
}
export async function search(){
 const channels=Object.keys(catalog),base=await collect(),feeds={},seen=new Set(),titles=new Set(),counts={},candidates=[]
 await Promise.all(Array.from({length:5},async()=>{while(channels.length){
 const k=channels.shift(),[name,url]=catalog[k]
 try{
 const r=await fetch(url,{signal:AbortSignal.timeout(18000)})
 if(!r.ok)throw Error('HTTP '+r.status)
 const rows=articles(k,await r.text())
 if(!rows.length)throw Error('Пустая лента')
 feeds[name]=rows
 }catch(e){feeds[name]={error:e.message.slice(0,45)}}
 }}))
 for(const [name,rows] of Object.entries({...base,...feeds})){
 if(!Array.isArray(rows)){counts[name]=rows.error;continue}
 counts[name]=0
 for(const x of rows){
 const url=canonical(x.url),title=x.title.toLowerCase().replace(/[^\p{L}\p{N}]+/gu,'')
 if(seen.has(url)||titles.has(title))continue
 seen.add(url);titles.add(title);counts[name]++;candidates.push({...x,url})
 }}
 return {counts,candidates}
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)console.log(JSON.stringify(await search()))
