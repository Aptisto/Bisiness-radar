import {painApi} from './pain.mjs'
import {collect,feeds} from './sources.mjs'
import seed from './seed.json' with {type:'json'}
const domains=['www.producthunt.com','github.com','news.ycombinator.com','dev.to','www.reddit.com']
export function valid(x){
 try{
 let u=new URL(x.url)
 return u.protocol==='https:'&&u.hostname===domains[Object.keys(feeds).indexOf(x.source)]&&!u.username&&!u.password&&
 ['title','original','name','category','ru','problem','audience','rivals','mvp','money','ai','date'].every(k=>typeof x[k]==='string'&&x[k].trim()&&x[k].length<1000)&&typeof x.signal==='string'&&x.signal.length<100&&x.url.length<700&&
 /^\d{4}-\d\d-\d\d$/.test(x.date)&&Date.parse(x.date)<=Date.now()+86400000&&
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
 let ops=data.items.filter(x=>!seed.some(y=>y.url===x.url)).map(x=>db.prepare('INSERT OR IGNORE INTO records VALUES (?,?,?)').bind(x.url,JSON.stringify(x),now))
 ops.push(db.prepare('INSERT OR REPLACE INTO records VALUES (?,?,?)').bind('scan',JSON.stringify({time:now,status:data.status}),now))
 let res=await db.batch(ops)
 return json({added:res.slice(0,-1).reduce((n,r)=>n+r.meta.changes,0),time:now})
 }
 if(path==='/')return new Response(HTML,{headers:{'Content-Type':'text/html;charset=utf-8','Content-Security-Policy':"default-src 'self'; style-src 'unsafe-inline'; font-src data:; script-src 'unsafe-inline'; img-src data:; base-uri 'none'"}})
 return new Response('Нет страницы',{status:404})
}}
