import http from 'node:http'
import fs from 'node:fs'
import {analyze} from './src/pain-core.mjs'
import worker from './dist/server/index.js'
http.createServer(async(req,res)=>{
 const url=new URL(req.url,'http://localhost')
 if(['/api/data','/api/pain'].includes(url.pathname)){
  res.setHeader('content-type','application/json')
  const rows=k=>JSON.parse(fs.readFileSync('src/'+k+'.json'))
  res.end(JSON.stringify(url.pathname==='/api/pain'
   ?{groups:rows('pain-seed').map(g=>analyze(g)),history:[],channels:{}}
   :{items:['seed','world-seed'].flatMap(rows)}))
  return
 }
 if(url.pathname.startsWith('/api/')){res.writeHead(404).end();return}
 const response=await worker.fetch(new Request(url,{method:req.method}),{})
 res.writeHead(response.status,Object.fromEntries(response.headers))
 res.end(Buffer.from(await response.arrayBuffer()))
}).listen(Number(process.argv[process.argv.indexOf('--port')+1])||5173,process.argv.includes('--host')?process.argv[process.argv.indexOf('--host')+1]:'127.0.0.1')
