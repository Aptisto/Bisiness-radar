import catalog from '../src/world.json' with {type:'json'}
import {canonical,allowed} from '../src/global.mjs'
import {collect} from '../src/sources.mjs'
import {pathToFileURL} from 'node:url'
const clean=s=>s.replace(/<!\[CDATA\[|\]\]>/g,'').replace(/<[^>]*>/g,' ').replace(/&amp;/g,'&').replace(/&#(\d{1,5});/g,(_,n)=>String.fromCodePoint(+n)).replace(/&quot;/g,'"').replace(/&apos;|&#39;/g,"'").replace(/&lt;.*?&gt;/g,' ').replace(/\s+/g,' ').trim()
// Keep only the public fields needed to identify and verify a launch.
const getText=(block,tag)=>clean(block.match(new RegExp('<'+tag+'(?:\\s[^>]*)?>([\\s\\S]*?)</'+tag+'>','i'))?.[1]||'')
function publicLaunchRows(key,raw){
 if(key==='productradar'){
  let day='',foundPeriod=false
  const rows=[]
  for(const [chunk,date,article] of raw.matchAll(/<time\b[^>]*class="products__period"[^>]*datetime="(\d{4}-\d{2}-\d{2})\/\d{4}-\d{2}-\d{2}"[^>]*>|(<article\b[^>]*class="products__item card"[^>]*>[\s\S]*?<\/article>)/gi)){
   if(date){day=date;foundPeriod=true;continue}
   if(!day||!article)continue
   const url=article.match(/<a\b[^>]*class="product-bg-link"[^>]*href="([^"]+)"/i)?.[1]
   const title=clean(article.match(/<h2\b[^>]*class="card__title"[^>]*>([\s\S]*?)<\/h2>/i)?.[1]||'')
   const summary=clean(article.match(/<p\b[^>]*class="card__description"[^>]*>([\s\S]*?)<\/p>/i)?.[1]||'')
   const votes=article.match(/data-votes="(\d+)"/)?.[1]
   const seeking=/category\/seeking-investors\//.test(article)
   if(title&&summary)rows.push([title,url,day,summary,[votes&&votes+' голос.',seeking&&'Ищет финансирование'].filter(Boolean).join(' · ')])
  }
  if(!foundPeriod)throw Error('Нет дат запуска')
  return rows
 }
 if(key==='nick'||key==='llama'){
  const d=JSON.parse(raw),items=key==='nick'?d.items:d.results
  if(!Array.isArray(items))throw Error('Неизвестный ответ API')
  return items.filter(x=>x&&typeof x.name==='string').map(x=>[x.name,key==='nick'?x.productUrl:x.url,key==='nick'?x.launchDate:x.created_at,x.tagline||x.short_description||x.name,Number.isFinite(x.upvotes)?x.upvotes+' голос.':''])
 }
 if(key==='uk')return JSON.parse(raw).releases.filter(x=>x.tender?.status==='active'&&/^\d+-\d+$/.test(x.id)).map(x=>[x.tender.title,'https://www.find-tender.service.gov.uk/Notice/'+x.id,x.date,x.tender.description])
 if(!/<(?:rss|feed|rdf:RDF)\b/i.test(raw))throw Error('Не XML-лента')
 return Array.from(raw.matchAll(/<(item|entry)\b[^>]*>([\s\S]*?)<\/\1>/gi),([,,block])=>{
  const field=k=>getText(block,k)
  let title=field('title'),url=field('link')||block.match(/<link[^>]*href="([^"]+)"/)?.[1],d=field('pubDate')||field('published')||field('updated'),summary=field('description')||field('summary')
  if(key==='sec'){
   if(!/^C - /.test(title))return []
   title=title.replace(/^C - /,'').replace(/\s*\(\d{10}\)\s*\(Filer\)\s*$/,'')
   return [title,url,d,'Новая публичная заявка Form C; проверьте описание бизнеса в документах SEC.','Предложение Reg CF, не факт спроса']
  }
  return [title,url,d,summary]
 })
}
export function articles(key,raw){
 const [source]=catalog[key]
 return publicLaunchRows(key,raw).flatMap(([title,url,d,summary,signal])=>{
 const time=Date.parse(d?.replace(' EET',' +0200'))
 if(typeof url==='string')url=url.replace(/&amp;/g,'&')
 if(!title||!allowed(source,url)||!Number.isFinite(time)||time>Date.now()+86400000)return []
 return [{source,title:clean(title).slice(0,320),url:canonical(url),date:new Date(time).toISOString().slice(0,10),original:clean(summary||title).slice(0,460),...(signal?{signal:clean(signal).slice(0,99)}:{})}]
 }).slice(0,35)
}
// Respect the actual publication date; vote count and a feed refresh cannot make an old launch new.
export function recentlyPublished(x,now=Date.now(),days=7){
 const time=Date.parse(x?.date)
 const today=new Date(now).toISOString().slice(0,10)
 return Number.isFinite(time)&&time>=Date.parse(today)-(days-1)*86400000&&time<=Date.parse(today)+86400000
}
export async function search(){
 const channels=Object.keys(catalog),base=await collect(),feeds={},seen=new Set(),titles=new Set(),counts={},candidates=[]
 await Promise.all(Array.from({length:5},async()=>{while(channels.length){
 const k=channels.shift(),[name,url]=catalog[k]
 try{
 const r=await fetch(url,{headers:{'User-Agent':'BusinessRadar/2.1 public research','Accept':'*/*'},signal:AbortSignal.timeout(18000)})
 if(!r.ok)throw Error('HTTP '+r.status)
 const rows=articles(k,await r.text())
 feeds[name]=rows
 }catch(e){feeds[name]={error:e.message.slice(0,45)}}
 }}))
 for(const [name,rows] of Object.entries({...base,...feeds})){
 if(!Array.isArray(rows)){counts[name]=rows.error;continue}
 counts[name]=0
 for(const x of rows){
 if(!recentlyPublished(x))continue
 const url=canonical(x.url),title=x.title.toLowerCase().replace(/[^\p{L}\p{N}]+/gu,'')
 if(seen.has(url)||titles.has(title))continue
 seen.add(url);titles.add(title);counts[name]++;candidates.push({...x,url})
 }}
 return {counts,candidates}
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)console.log(JSON.stringify(await search()))
