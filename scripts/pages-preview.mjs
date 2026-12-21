import {createServer} from 'node:http'
import {readFileSync} from 'node:fs'
import {extname} from 'node:path'
import {pagesURL} from './brand.mjs'

export async function previewPages(){
 const prefix=new URL(pagesURL).pathname
 const types={'.html':'text/html; charset=utf-8','.webmanifest':'application/manifest+json','.json':'application/json','.png':'image/png','.ico':'image/x-icon','.js':'text/javascript','.wasm':'application/wasm'}
 const paths=JSON.parse(readFileSync('sw.js','utf8').match(/const files=(\[.*\])\.map/)[1])
 const safe=new Set([...paths,'sw.js','index.html'].map(p=>prefix+(p==='./'?'':p)))
 const server=createServer((req,res)=>{
  const path=new URL(req.url,'http://localhost').pathname
  if(!safe.has(path))return res.writeHead(404).end()
  const file=path.slice(prefix.length)||'index.html'
  res.writeHead(200,{'content-type':types[extname(file)]}).end(readFileSync(file))
 })
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
 return {url:'http://127.0.0.1:'+server.address().port+prefix,close:()=>server.close()}
}
