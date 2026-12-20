import test from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import worker,{valid} from './src/worker.mjs'
import seed from './src/seed.json' with {type:'json'}
const db=new DatabaseSync(':memory:')
db.exec(readFileSync('drizzle/0000_records.sql','utf8'))
const DB={prepare(sql){const stmt=db.prepare(sql);return {bind:(...args)=>()=>({meta:stmt.run(...args)}),all:()=>({results:stmt.all()})}},batch:ops=>ops.map(f=>f())}
const call=(path,opt)=>worker.fetch(new Request('https://example.org/api/'+path,opt),{DB})
test('real seed',()=>{assert.equal(seed.filter(valid).length,12);assert.equal(new Set(seed.map(x=>x.url)).size,12)})
test('domain and score checks',()=>{assert(!valid({...seed[0],url:'javascript:alert(1)'}));assert(!valid({...seed[0],parts:[100,0,0,0]}))})
test('service import, persistence and deduplication',async()=>{
let opt={method:'POST',headers:{'x-radar-import':'1'},body:JSON.stringify({items:[{...seed[0],url:'https://github.com/test/example'}],status:{GitHub:'ok','Product Hunt':'ok','Hacker News':'ok',Reddit:'403',DEV:'ok'}})}
assert.equal((await call('import',{...opt,headers:{}})).status,404)
for(let n of [1,0])assert.equal((await (await call('import',opt)).json()).added,n)
assert.equal((await (await call('data')).json()).items.length,25)
})
test('scan counts survive a repeated upload and URL tracking does not duplicate ideas',async()=>{
 const data={items:[{...seed[0],url:seed[0].url+'?utm_source=feed'}],counts:{GitHub:3,Reddit:'HTTP 403'},status:{GitHub:'3','Product Hunt':'0','Hacker News':'0',Reddit:'403',DEV:'0'}}
 const submit=()=>call('import',{method:'POST',headers:{'x-radar-import':'1'},body:JSON.stringify(data)})
 assert.equal((await (await submit()).json()).added,0)
 const snapshot=await (await call('data')).json()
 assert.deepEqual(snapshot.scan.counts,data.counts)
 data.counts.GitHub=-1
 assert.equal((await submit()).status,400)
 assert.deepEqual(await (await call('data')).json(),snapshot)
})
