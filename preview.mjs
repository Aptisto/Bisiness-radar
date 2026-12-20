import {analyze} from './src/pain-core.mjs'
import http from 'node:http'
import fs from 'node:fs'
http.createServer((req,res)=>{res.setHeader('content-type',req.url==='/'?'text/html;charset=utf-8':'application/json');res.end(req.url==='/'?fs.readFileSync('preview/index.html'):req.url==='/api/pain'?JSON.stringify({groups:JSON.parse(fs.readFileSync('src/pain-seed.json')).map(g=>analyze(g)),history:[],channels:{}}):JSON.stringify({items:['seed','world-seed'].flatMap(k=>JSON.parse(fs.readFileSync('src/'+k+'.json')))}))}).listen(Number(process.argv[process.argv.indexOf('--port')+1])||5173,process.argv.includes('--host')?process.argv[process.argv.indexOf('--host')+1]:'127.0.0.1')
