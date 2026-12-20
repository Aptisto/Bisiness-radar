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
