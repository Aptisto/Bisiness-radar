import initial from './pain-seed.json' with {type:'json'}
import {analyze,similar,suggestions} from './pain-core.mjs'
import {collectPain,payWords,channels} from './pain-feeds.mjs'
const day=n=>new Date(n+10800000).toISOString().slice(0,10)
const fields='name category kind problem audience rivals product mvp money ai competition test'.split(' ')
const text=(v,max=700)=>typeof v==='string'&&v.trim().length>0&&v.length<=max&&!/[<>]|https?:|\S+@\S+\./i.test(v)
export function mergeGroups(prior,changes,pool,found){
 if(!Array.isArray(changes)||changes.length>12)throw Error('groups')
 const all=structuredClone(prior),accepted=[],byURL=new Map(pool.map(x=>[x.url,x]))
 const used=new Set(all.flatMap(x=>x.evidence.map(e=>e.url)))
 for(const g of changes){
  if(!/^[a-z][a-z0-9-]{2,45}$/.test(g.id)||!Array.isArray(g.evidence)||g.evidence.length>12)throw Error('id or evidence')
  let base=all.find(x=>x.id===g.id)
  if(!base){
   if(!fields.every(k=>text(g[k]))||!['Низкая','Средняя','Высокая'].includes(g.competition)||![g.weeks,g.icon,g.cost].every(Number.isInteger)||g.weeks<1||g.weeks>100||g.icon<0||g.icon>11||g.cost<0||g.cost>100000)throw Error('analysis')
   if(all.some(x=>similar(g.name,x.name)||similar(g.problem,x.problem)))throw Error('use existing id')
   base={id:g.id,...Object.fromEntries([...fields,'weeks','cost','icon'].map(k=>[k,g[k]])),evidence:[]}
   all.push(base)
  }
  const fresh=[]
  for(const item of g.evidence){
   if(used.has(item.url))continue
   const ref=byURL.get(item.url)
   if(!ref||!text(item.summary,350)||!text(item.quote,140)||item.quote.length<6||!ref.text.includes(item.quote)||typeof item.paid!=='boolean'||(item.paid&&!payWords.test(item.quote)))throw Error('unverified evidence')
   if(base.evidence.some(e=>similar(e.quote,item.quote)||ref.by&&e.by===ref.by))continue
   const {url,date,source,product,by}=ref
   const row={url,date,source,product,by,found,quote:item.quote,summary:item.summary,paid:item.paid}
   used.add(url);base.evidence.push(row);fresh.push(row)
  }
  if(base.evidence.length<2)throw Error('two distinct references required')
  if(fresh.length){
   if(g.transfer&&text(g.transfer,600)&&!base.transfer)base.transfer=g.transfer
   if(Number.isInteger(g.impact)&&g.impact>=0&&g.impact<=5&&base.impact==null)base.impact=g.impact
   accepted.push({...base,evidence:fresh})
  }
 }
 return {accepted,all}
}
async function load(db){
 const groups=structuredClone(initial)
 const {results}=await db.prepare("SELECT body FROM records WHERE id GLOB 'pain/event/*' ORDER BY created").all()
 for(const {body} of results){
  const g=JSON.parse(body),existing=groups.find(x=>x.id===g.id)
  if(existing){existing.evidence.push(...g.evidence);if(g.transfer)existing.transfer=g.transfer;if(g.impact!=null)existing.impact=g.impact}
  else groups.push(g)
 }
 return groups
}
const put=(db,id,body,n)=>db.prepare("INSERT OR REPLACE INTO records VALUES (?,?,?)").bind(id,JSON.stringify(body),n)
const get=async(db,id)=>JSON.parse((await db.prepare('SELECT body FROM records WHERE id=?').bind(id).first())?.body||'null')
const order=rows=>rows.map(x=>analyze(x)).sort((a,b)=>b.score-a.score||b.date.localeCompare(a.date))
const strip=({by,...e})=>e
const publicGroup=g=>({...g,evidence:g.evidence.map(strip)})
export async function painApi(req,db,path){
 const now=Date.now(),today=day(now),json=(x,status=200)=>Response.json(x,{status,headers:{'Cache-Control':'no-store'}})
 if(path==='/api/pain'&&req.method==='GET'){
  const history=await db.prepare("SELECT body FROM records WHERE id GLOB 'pain/report/*' ORDER BY created DESC LIMIT 90").all()
  return json({groups:order(await load(db)).map(publicGroup),history:history.results.map(x=>JSON.parse(x.body)),channels})
 }
 if(req.method!=='POST'||req.headers.get('x-radar-import')!=='1'||req.headers.has('origin')||req.headers.has('oai-authenticated-user-id'))return json({error:'service only'},403)
 if(path==='/api/pain/backup'){
  const offset=Number(new URL(req.url).searchParams.get('offset')||0)
  if(!Number.isSafeInteger(offset)||offset<0)return json({error:'offset'},400)
  const {results}=await db.prepare("SELECT * FROM records WHERE id NOT GLOB 'pain/cache/*' AND id!='pain/scan' ORDER BY id LIMIT 25 OFFSET ?").bind(offset).all()
  return json({rows:results,next:results.length===25?offset+25:null})
 }
 if(path==='/api/pain/scan'){
  const input=await req.json().catch(()=>({}))
  const {status,pool,recovered}=await collectPain(input?.fallback)
  if(!pool.length)return json({error:'no sources',status},503)
  const groups=await load(db),used=new Set(groups.flatMap(g=>g.evidence.map(e=>e.url)))
  const unseen=pool.filter(x=>!used.has(x.url))
  const batch={token:crypto.randomUUID(),time:now,status,recovered,total:pool.length,unseen:unseen.length}
  const ops=[db.prepare("DELETE FROM records WHERE id GLOB 'pain/cache/*'"),put(db,'pain/scan',batch,now)]
  for(let i=0;i<unseen.length;i+=50)ops.push(put(db,'pain/cache/'+i,unseen.slice(i,i+50),now))
  await db.batch(ops)
  return json({...batch,suggestions:suggestions(unseen),candidates:unseen.map(strip)})
 }
 if(path==='/api/pain/import'){
  const data=await req.json(),scan=await get(db,'pain/scan')
  if(!scan||scan.token!==data.token||now-scan.time>7200000)return json({error:'repeat scan'},409)
  const {results}=await db.prepare("SELECT body FROM records WHERE id GLOB 'pain/cache/*'").all()
  if(!results.length&&scan.unseen)return json({error:'already imported'},409)
  const pool=results.flatMap(r=>JSON.parse(r.body))
  let merged
  try{merged=mergeGroups(await load(db),data.groups,pool,today)}catch(e){return json({error:e.message},400)}
  const added=merged.accepted.flatMap(g=>g.evidence).length
  const report={day:today,time:now,total:scan.total,status:scan.status,recovered:scan.recovered,added:merged.all.flatMap(g=>g.evidence).filter(e=>e.found===today).length,top:order(merged.all).filter(x=>!x.stale).slice(0,3).map(x=>({id:x.id,score:x.score}))}
  const ops=merged.accepted.map((g,i)=>put(db,'pain/event/'+scan.token+'/'+i,g,now))
  ops.push(put(db,'pain/report/'+today,report,now),db.prepare("DELETE FROM records WHERE id GLOB 'pain/cache/*' OR id='pain/scan'"))
  await db.batch(ops)
  return json({added,report})
 }
 return json({},404)
}
