import {test} from 'node:test'
import assert from 'node:assert/strict'
import {valid} from './src/worker.mjs'
import {articles} from './scripts/world.mjs'
import {canonical,allowed,territories,regionFor,markets} from './src/global.mjs'
import seed from './src/world-seed.json' with {type:'json'}
import {channels,parsePain} from './src/pain-feeds.mjs'
test('stories and storefronts cover all ten regions, no guessed country',()=>{
 for(const codes of [seed.map(x=>x.country),Object.keys(markets)])assert.deepEqual(new Set(codes.map(regionFor)),new Set(Object.keys(territories)))
 assert.equal(regionFor(''),'Без привязки')
 assert(seed.every(valid))
 assert.equal(new Set(seed.map(x=>canonical(x.url))).size,seed.length)
 assert(!allowed('TechNode','https://technode.com.example.org/test'))
 assert(!valid({...seed[0],country:'xx'}))
 assert.equal(canonical('https://vc.ru/example?from=rss&utm_term=x&id=23#test'),'https://vc.ru/example?id=23')
})
test('RSS and Atom adapters clean markup, preserve URLs, drop undated entries',()=>{
 const rows=articles('vc','<rss><item><title><![CDATA[Описание <b>проверки</b>]]></title><link>https://vc.ru/test</link><pubDate>2024-12-10</pubDate></item><item><title>Нет даты</title><link>https://vc.ru/y</link></item></rss>')
 assert.equal(rows.length,1);assert.equal(rows[0].title,'Описание проверки')
 assert.equal(articles('kick','<feed><entry><link href="https://www.kickstarter.com/test"/><title>Books</title><published>2023-10-10</published></entry></feed>')[0].title,'Books')
})
test('public procurement restricts candidates to active notices',()=>{
 const row={id:'123-2025',date:'2025-01-03',tender:{title:'Example',status:'active'}}
 assert.equal(articles('uk',JSON.stringify({releases:[row,{...row,tender:{title:'other',status:'cancelled'}}]})).length,1)
})
test('international reviews retain the exact storefront and product',()=>{
 for(const [code,product] of Object.entries(markets)){
  const key='geo-'+code
  assert(new URL(channels[key]).pathname.startsWith('/'+code+'/'))
  const [v]=parsePain(key,{feed:{entry:[{'im:rating':{label:'2'},id:{label:'42'},content:{label:'Test'},updated:{label:'2026-01-01'}}]}})
  assert.equal(v.product,product)
  assert.equal(v.url.split('/')[3],code)
 }
})
test('dated startup launch, investor and crowdfunding adapters stay on public sources',()=>{
 const d=new Date().toISOString().slice(0,10)
 const beta=articles('betalist',`<feed><entry><link href="https://betalist.com/startups/example?utm_source=atom&amp;utm_medium=feed"/><title>Example</title><published>${d}</published></entry></feed>`)
 assert.equal(beta[0].url,'https://betalist.com/startups/example')
 assert(!allowed('BetaList','https://feeds.feedburner.com/BetaList'))
 assert(!allowed('BetaList','https://betalist.com/some-profile'))
 const pr=articles('productradar',`<time class="products__period" datetime="${d}/${d}">week</time><article class="products__item card"><a class="product-bg-link" href="https://productradar.ru/product/test/"></a><h2 class="card__title">Test</h2><p class="card__description">Product</p><a href="/category/seeking-investors/">Funding</a><button data-votes="42"></button></article>`)
 assert.equal(pr[0].date,d);assert.match(pr[0].signal,/Ищет финансирование/)
 const sec=articles('sec',`<feed><entry><title>C - Company LLC (0002170976) (Filer)</title><link href="https://www.sec.gov/Archives/edgar/data/2170976/000217097626000001/0002170976-26-000001-index.htm"/><updated>${d}</updated></entry><entry><title>C/A - old</title><updated>${d}</updated></entry></feed>`)
 assert.equal(sec.length,1);assert.equal(sec[0].title,'Company LLC');assert.match(sec[0].signal,/не факт спроса/)
 assert(!allowed('SEC Form C','https://www.sec.gov/edgar/browse/'))
 const nick=articles('nick',JSON.stringify({items:[{name:'Launch',tagline:'Product',productUrl:'https://nicklaunches.com/products/test/',launchDate:d,upvotes:5,maker:{name:'not exported'}}]}))
 assert.equal(nick[0].title,'Launch');assert(!('maker' in nick[0]));assert.match(nick[0].signal,/5 голос/)
 const llama=articles('llama',JSON.stringify({results:[{name:'Test',tagline:'Product',url:'https://tools.launchllama.co/products/test',created_at:d,maker_name:'not exported'}]}))
 assert.equal(llama[0].source,'Launch Llama');assert(!('maker_name' in llama[0]))
 for(const row of [...beta,...pr,...sec,...nick,...llama])assert(valid({...seed[0],...row,signal:row.signal||''}))
})
test('new candidate gate excludes older and undated records, not just recently updated listings',async()=>{
 const {recentlyPublished}=await import('./scripts/world.mjs')
 const now=Date.parse('2026-12-22T09:00:00Z')
 assert(recentlyPublished({date:'2026-12-22'},now))
 assert(recentlyPublished({date:'2026-12-16'},now))
 assert(!recentlyPublished({date:'2026-12-15',updated:'2026-12-22'},now))
 assert(!recentlyPublished({},now))
 assert(!recentlyPublished({date:'2026-12-25'},now))
})
test('official Show HN fallback ignores deleted stories and keeps public launch IDs',async()=>{
 const {hnFallback}=await import('./src/sources.mjs')
 const rows=await hnFallback(async u=>({ok:true,json:async()=>u.endsWith('showstories.json')?[1,2]:u.endsWith('1.json')?{id:1,type:'story',title:'Show HN: Product',time:Date.now()/1000,score:12,descendants:3,by:'not exported'}:{id:2,type:'story',deleted:true,title:'Deleted',time:Date.now()/1000}}))
 assert.equal(rows.length,1);assert.equal(rows[0].url,'https://news.ycombinator.com/item?id=1');assert(!('by' in rows[0]))
})
