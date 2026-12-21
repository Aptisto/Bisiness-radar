import {brandResponse} from './brand.mjs'
import {painApi} from './pain.mjs'
import {collect,feeds} from './sources.mjs'
import worldSeed from './world-seed.json' with {type:'json'}
import {allowed,canonical,outlets,regionFor} from './global.mjs'
import baseSeed from './seed.json' with {type:'json'}
const seed=[...baseSeed,...worldSeed]
const domains=['www.producthunt.com','github.com','news.ycombinator.com','dev.to','www.reddit.com']
export function valid(x){
 try{
 let u=new URL(x.url)
 return u.protocol==='https:'&&(u.hostname===domains[Object.keys(feeds).indexOf(x.source)]||allowed(x.source,x.url))&&!u.username&&!u.password&&
 ['title','original','name','category','ru','problem','audience','rivals','mvp','money','ai','date'].every(k=>typeof x[k]==='string'&&x[k].trim()&&x[k].length<1000)&&typeof x.signal==='string'&&x.signal.length<100&&x.url.length<700&&
 /^\d{4}-\d\d-\d\d$/.test(x.date)&&Date.parse(x.date)<=Date.now()+86400000&&
 (!x.country||regionFor(x.country)!=='Без привязки')&&(!x.competition||['Высокая','Средняя','Низкая'].includes(x.competition))&&
 (!x.transfer||typeof x.transfer==='string'&&x.transfer.length<=600)&&
 [x.icon,x.weeks,x.cost].every(Number.isInteger)&&x.icon>=0&&x.icon<12&&x.weeks>0&&x.weeks<=100&&x.cost>=0&&x.cost<=100000&&Array.isArray(x.parts)&&x.parts.length===4&&x.parts.every(n=>Number.isInteger(n)&&n>=0&&n<=25)
 }catch{return false}
}
export default {async fetch(req,env){
 let path=new URL(req.url).pathname,db=env.DB
 const json=x=>Response.json(x,{headers:{'Cache-Control':'no-store'}})
 if(path==='/api/pain'||path.startsWith('/api/pain/'))return painApi(req,db,path)
 if(path==='/api/candidates')return json(await collect())
 if(path==='/api/data'){
 let {results}=await db.prepare("SELECT * FROM records WHERE id NOT GLOB 'pain/*' ORDER BY created DESC LIMIT 500").all()
 return json({items:[...results.filter(x=>x.id!=='scan').map(r=>({...JSON.parse(r.body),added:r.created})),...seed],scan:JSON.parse(results.find(x=>x.id==='scan')?.body||'null')})
 }
 if(path==='/api/import'&&req.method==='POST'&&req.headers.get('x-radar-import')==='1'&&!req.headers.get('origin')&&!req.headers.get('oai-authenticated-user-id')){
 let data=await req.json(),now=Date.now()
 if(!Array.isArray(data.items)||data.items.length>20||!data.items.every(valid)||!data.status||!Object.keys(feeds).every(k=>typeof data.status[k]==='string'&&data.status[k].length<120))return new Response('Invalid batch',{status:400})
 const counts=data.counts||{}
 if(!Object.entries(counts).every(([k,n])=>(Object.hasOwn(outlets,k)||Object.hasOwn(feeds,k))&&(Number.isInteger(n)&&n>=0&&n<=500||typeof n==='string'&&n.length<100)))return new Response('Invalid counts',{status:400})
 const keys=new Set(seed.map(x=>canonical(x.url)))
 if(data.items.length){
  const existing=await db.prepare("SELECT * FROM records WHERE id NOT GLOB 'pain/*' AND id!='scan'").all()
  for(const row of existing.results)if(row.id!=='scan')keys.add(canonical(row.id))
 }
 const ops=[]
 for(const x of data.items){
  const url=canonical(x.url)
  if(keys.has(url))continue
  keys.add(url)
  const fields='name title original date source category icon cost weeks ru problem audience rivals mvp money ai signal parts country competition transfer'.split(' ')
  const clean={url,...Object.fromEntries(fields.map(k=>[k,x[k]]))}
  ops.push(db.prepare('INSERT OR IGNORE INTO records VALUES (?,?,?)').bind(url,JSON.stringify(clean),now))
 }
 ops.push(db.prepare('INSERT OR REPLACE INTO records VALUES (?,?,?)').bind('scan',JSON.stringify({time:now,status:data.status,counts}),now))
 let res=await db.batch(ops)
 return json({added:res.slice(0,-1).reduce((n,r)=>n+r.meta.changes,0),time:now})
 }
 if(path==='/analyst.mjs'||path==='/analyst.wasm'){
  const js=path.endsWith('.mjs')
  const headers={'Cache-Control':'private, no-cache','Content-Type':js?'text/javascript; charset=utf-8':'application/wasm'}
  return new Response(js?RUNTIME:Uint8Array.fromBase64?Uint8Array.fromBase64(WASM):Uint8Array.from(atob(WASM),c=>c.charCodeAt(0)),{headers})
 }
 if(path==='/')return new Response(HTML,{headers:{'Cache-Control':'private, no-cache','Content-Type':'text/html;charset=utf-8','Content-Security-Policy':"default-src 'self'; style-src 'unsafe-inline'; font-src data:; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'; worker-src blob:; connect-src 'self' https://aptisto.github.io/Bisiness-radar/market.json blob: https://huggingface.co https://*.huggingface.co https://*.hf.co; img-src 'self' data: https://aptisto.github.io/Bisiness-radar/; manifest-src 'self'; base-uri 'none'"}})
 if(typeof BRAND!=='undefined')return brandResponse(req,path,BRAND)
 return new Response('Нет страницы',{status:404})
}}
