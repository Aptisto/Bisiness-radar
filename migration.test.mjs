import test from 'node:test'
import assert from 'node:assert/strict'
import {valid} from './src/worker.mjs'
import {feeds} from './src/sources.mjs'
import seed from './src/seed.json' with {type:'json'}
import data from './data/ideas.json' with {type:'json'}
import daily from './config/daily.json' with {type:'json'}
import {execFileSync} from 'node:child_process'
import {mkdtempSync,readFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {DatabaseSync} from 'node:sqlite'
test('public snapshot contains validated analysis only',()=>{
 assert.equal(data.length,13)
 assert.equal(new Set(data.map(x=>x.url)).size,data.length)
 for(const x of data){
  assert(valid(x))
  assert.deepEqual(Object.keys(x).sort(),Object.keys(seed[0]).sort())
 }
 assert.deepEqual(data.slice(1),seed)
})
test('daily configuration includes every feed',()=>{
 assert.equal(daily.timezone,'Europe/Moscow')
 assert.match(daily.schedule,/FREQ=DAILY;BYHOUR=9;/)
 for(const name of Object.keys(feeds))assert(daily.prompt.includes(name))
})
test('encrypted backup roundtrip and refusal to overwrite',()=>{
 const dir=mkdtempSync(join(tmpdir(),'br-'))
 const key=join(dir,'key'),cipher=join(dir,'copy'),dbPath=join(dir,'restore')
 const run=(args,input='')=>execFileSync(process.execPath,['scripts/backup.mjs',...args],{input,stdio:'pipe'})
 try{
  run(['key',key])
  const rows=[{id:data[0].url,body:JSON.stringify(data[0]),created:1}]
  run(['backup',key,cipher],JSON.stringify(rows))
  assert(!readFileSync(cipher).includes(data[0].url))
  run(['restore',key,dbPath,cipher])
  const db=new DatabaseSync(dbPath,{readOnly:true})
  assert.deepEqual({...db.prepare('SELECT * FROM records').get()},rows[0])
  db.close()
  assert.throws(()=>run(['restore',key,dbPath,cipher]))
 }finally{rmSync(dir,{recursive:true,force:true})}
})
