import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {JSDOM} from 'jsdom'
import {brand,pagesURL} from './scripts/brand.mjs'
import {publicFeed} from './scripts/public-feed.mjs'

const read=f=>readFileSync(f,'utf8')
const prefix=new URL(pagesURL).pathname
test('Pages app, mobile icons, runtime and worker stay within the project path',()=>{
 const html=read('index.html')
 const doc=new JSDOM(html,{url:pagesURL}).window.document
 const manifest=JSON.parse(read('manifest.webmanifest'))
 const link=doc.querySelector('link[rel=manifest]')
 assert.equal(link.href,pagesURL+'manifest.webmanifest?v='+brand.version)
 assert.equal(link.crossOrigin,'anonymous')
 assert.equal(manifest.display,'standalone')
 for(const field of ['start_url','scope','id'])assert.equal(manifest[field],prefix)
 const files=JSON.parse(read('sw.js').match(/const files=(\[.*\])\.map/)[1])
 for(const f of files)assert(/^(?:\.\/|(?:feed|market|release)\.json|analyst\.(js|wasm)|manifest\.webmanifest|apple-touch-icon[-\dxprecomsd]*\.png|favicon\.ico|icons\/[a-f0-9]+\/[\w.-]+)$/.test(f),f)
 for(const path of [...manifest.icons.map(i=>i.src),...Array.from(doc.querySelectorAll('link[rel*=icon],#logo'),n=>n.getAttribute('href')||n.getAttribute('src'))]){
  assert(path.startsWith(prefix+'icons/'+brand.version+'/'))
  const file=path.slice(prefix.length)
  assert(files.includes(file))
  assert(readFileSync(file).equals(readFileSync('brand/icons/'+file.split('/').pop())))
 }
 assert(readFileSync('apple-touch-icon.png').equals(readFileSync('brand/icons/icon-180.png')))
 assert(html.includes('const pagesBuild=true')&&html.includes("import('./analyst.js')")&&!html.includes("import('/analyst.mjs')"))
 assert.equal(JSON.parse(read('release.json')).version,JSON.parse(read('package.json')).version)
 assert(WebAssembly.validate(readFileSync('analyst.wasm')))
})
test('public snapshot omits private fields and rejects credentials, unsafe URLs and duplicate rows',()=>{
 const f=JSON.parse(read('feed.json'))
 const input=structuredClone(f)
 input.data.items[0].profile='do not publish'
 input.pain.groups[0].evidence[0].by='do not publish'
 input.pain.history[0].status.private='do not publish'
 input.pain.tokens=['do not publish']
 assert.deepEqual(publicFeed(input),f)
 for(const mutate of [
  x=>x.data.items.push(x.data.items[0]),
  x=>x.data.items[0].url+='?secret=private',
  x=>x.pain.groups[0].evidence[0].url='https://invalid.example/path',
  x=>x.pain.groups[0].evidence[0].quote='mail@example.org'
 ]){
  const copy=structuredClone(f)
  mutate(copy)
  assert.throws(()=>publicFeed(copy))
 }
})
