import test from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import {analyze,suggestions} from './src/pain-core.mjs'
import {parsePain,channels} from './src/pain-feeds.mjs'
import {mergeGroups} from './src/pain.mjs'
import seed from './src/pain-seed.json' with {type:'json'}
import worker from './src/worker.mjs'
const now=Date.parse('2026-12-21')
test('curated themes are recurrent and retain original source links',()=>{
 const ev=seed.flatMap(g=>g.evidence)
 assert.equal(new Set(ev.map(e=>e.url)).size,ev.length)
 assert.equal(ev.filter(e=>e.paid).length,1)
 for(const x of seed){
  const g=analyze(x,now)
  assert(g.evidence.length>=2&&g.score<=100&&g.score>=0)
  for(const e of g.evidence)assert(new URL(e.url).protocol==='https:'&&e.quote.length&&e.summary.length)
 }
 assert.equal(analyze(seed[0],now).parts[2],8)
 assert.equal(analyze(seed.at(-1),now).confidence,'Низкая')
 assert.equal(analyze(seed[3],now).parts[2],0)
})
const fake=(i,text,by)=>({url:'https://github.com/test/demo/issues/'+i,product:'demo',source:'GitHub Issues',date:'2026-12-20',text,by})
const pool=[fake(1,'Find duplicate invoices on upload','a'),fake(2,'Duplicate invoices after sync','b'),fake(3,'Double billing after import','b')]
const entries=pool.map(x=>({url:x.url,quote:x.text,summary:'Тестовая строка',paid:false}))
test('matching, repeat accounts, duplicate URL and exact quote validation',()=>{
 assert(suggestions(pool).discovered.some(x=>x.phrase==='duplicate invoices'))
 const changes=[{id:'duplicates',evidence:[...entries,entries[0]]}]
 const r=mergeGroups(seed,changes,pool,'2026-12-20')
 assert.equal(r.accepted[0].evidence.length,2)
 assert.equal(mergeGroups(r.all,changes,pool,'2026-12-20').accepted.length,0)
 for(const value of [{paid:true},{quote:'invented'},{url:'javascript:123'}])assert.throws(()=>mergeGroups(seed,[{id:'duplicates',evidence:[{...entries[0],...value}]}],pool,'2026-12-20'))
 assert.throws(()=>mergeGroups([], [{...seed[0],evidence:[entries[0]]}],pool,'2026-12-20'))
})
test('review URLs keep exact storefront and review id, no usernames in excerpts',()=>{
 const [v]=parsePain('notionDE',{feed:{entry:[{'im:rating':{label:'1'},id:{label:'42'},author:{name:{label:'Test'}},content:{label:'Text'},updated:{label:'2026-01-01'}}]}})
 assert.match(v.url,/de\/app\/id1232780281.*reviewId=42$/)
 assert.equal(v.text,'Text')
})
test('worker scan, service gate, import, isolation and replay protection',async t=>{
 const db=new DatabaseSync(':memory:')
 db.exec(readFileSync('drizzle/0000_records.sql','utf8'))
 const DB={prepare(sql){const stmt=db.prepare(sql);return {bind:(...args)=>({first:()=>stmt.get(...args),run:()=>stmt.run(...args)}),run:()=>stmt.run(),all:()=>({results:stmt.all()})}},batch:ops=>ops.map(op=>op.run())}
 const call=(path,opt={})=>worker.fetch(new Request('https://example.org/api/'+path,opt),{DB})
 const headers={'x-radar-import':'1'},post={method:'POST',headers}
 assert.equal((await call('pain/scan',{method:'POST',headers:{...headers,origin:'https://example.org'}})).status,403)
 t.mock.method(globalThis,'fetch',async u=>u===channels.s0?Response.json({items:pool.map((x,i)=>({html_url:x.url,user:{type:'User',id:i+1},created_at:x.date,title:x.text}))}):new Response('blocked',{status:403}))
 const scan=await (await call('pain/scan',post)).json()
 assert.equal(scan.candidates.length,3)
 assert(!scan.candidates[0].by)
 assert.equal(scan.status.bit,'HTTP 403')
 const body=JSON.stringify({token:scan.token,groups:[{id:'duplicates',evidence:entries}]})
 assert.equal((await (await call('pain/import',{...post,body})).json()).added,3)
 assert.equal((await call('pain/import',{...post,body})).status,409)
 const data=await (await call('pain')).json()
 assert.equal(data.groups.find(x=>x.id==='duplicates').evidence.length,6)
 assert.equal(data.history.length,1)
 assert.equal((await (await call('data')).json()).items.length,12)
 db.close()
})
test('secondary feed is used on failure only, author keys stay private',async t=>{
 const {collectPain}=await import('./src/pain-feeds.mjs')
 t.mock.method(globalThis,'fetch',async u=>u===channels.stack?Response.json({items:[]}):new Response('blocked',{status:403}))
 const fallback={stack:{items:[{question_id:1,creation_date:1,title:'old'}]},notion:{feed:{entry:[{'im:rating':{label:'2'},id:{label:'42'},author:{uri:{label:'a'.repeat(24)}},content:{label:'Example'},updated:{label:'2026-01-01'}}]}}}
 const {pool,status,recovered}=await collectPain(fallback)
 assert.deepEqual(recovered,['notion'])
 assert.equal(status.stack,0)
 assert.equal(pool.length,1)
 assert.equal(pool[0].by,'a'.repeat(24))
 assert.match(pool[0].url,/^https:\/\/apps.apple.com\//)
 const r=await worker.fetch(new Request('https://example.org/api/pain/backup'),{})
 assert.equal(r.status,403)
})
