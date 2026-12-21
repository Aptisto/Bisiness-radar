import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
import {createHash} from 'node:crypto'
import sharp from 'sharp'
import {JSDOM} from 'jsdom'
import worker from './dist/server/index.js'
import {brand,pagesURL} from './scripts/brand.mjs'
const get=(path,method='GET')=>worker.fetch(new Request(new URL(path,'https://radar.test'),{method}),{})
const bytes=async res=>Buffer.from(await res.arrayBuffer())
const icon=n=>readFileSync('brand/icons/'+n)
const original=readFileSync('brand/original.png')
test('master is byte-identical and exports are opaque, square sRGB PNGs',async()=>{
 assert.equal(createHash('sha256').update(original).digest('hex'),'d280340a6e4b429a1fc235dfad11215183b8de45aa8a156c5fed750c1b5503e9')
 for(const name of readdirSync('brand/icons').filter(n=>n.endsWith('.png'))){
  const size=Number(name.match(/(\d+)\.png$/)[1])
  const meta=await sharp(icon(name)).metadata()
  assert.deepEqual([meta.width,meta.height,meta.space,meta.hasAlpha],[size,size,'srgb',false])
 }
 for(const size of [192,512]){
  const mask=icon('maskable-'+size+'.png')
  assert(mask.equals(icon('icon-'+size+'.png')))
  const rgb=await sharp(mask).raw().toBuffer()
  for(let i=0;i<size*size;i++){
   const radius=Math.hypot(i%size+.5-size/2,Math.floor(i/size)+.5-size/2)
   // Exclude the outer bevel of the original tile.
   if(radius>=.4*size && radius<.48*size)assert(Math.max(...rgb.subarray(i*3,i*3+3))<140,'bright artwork outside safe zone')
  }
 }
})
test('browser, iOS and manifest reference versioned files, all links resolve to original exports',async()=>{
 const root=await get('/')
 assert.match(root.headers.get('cache-control'),/no-cache/)
 const doc=new JSDOM(await root.text()).window.document
 const manifestLink=doc.querySelector('link[rel=manifest]')
 assert.equal(manifestLink.crossOrigin,'use-credentials')
 assert.equal(manifestLink.href,'/manifest.webmanifest?v='+brand.version)
 const response=await get(manifestLink.href)
 assert.match(response.headers.get('Content-Type'),/^application\/manifest\+json/)
 assert.match(response.headers.get('cache-control'),/no-cache/)
 const manifest=await response.json()
 assert.deepEqual([manifest.name,manifest.display,manifest.start_url,manifest.scope],['Business Radar','standalone','/','/'])
 for(const purpose of ['any','maskable'])for(const n of [192,512])assert(manifest.icons.some(i=>i.purpose===purpose&&i.sizes===n+'x'+n))
 for(const n of [120,152,167,180])assert(doc.querySelector('link[rel=apple-touch-icon][sizes="'+n+'x'+n+'"]'))
 for(const url of [...manifest.icons.map(i=>i.src),...Array.from(doc.querySelectorAll('link[rel*=icon]'),l=>l.href),doc.querySelector('#logo').src]){
  const local=url===doc.querySelector('#logo').src
  assert(url.startsWith((local?'/':pagesURL)+'icons/'+brand.version+'/'))
  const route=url.replace(pagesURL,'/')
  if(!local)assert(readFileSync(route.slice(1)).equals(icon(url.split('/').pop())))
  const res=await get(route)
  assert.equal(res.status,200)
  assert.match(res.headers.get('cache-control'),/immutable/)
  assert.equal(res.headers.get('Content-Type'),url.endsWith('ico')?'image/x-icon':'image/png')
  assert((await bytes(res)).equals(icon(url.split('/').pop())))
  assert.equal((await bytes(await get(route,'HEAD'))).length,0)
 }
 assert.equal((await get('/icons/wrong/icon-192.png')).status,404)
 assert.equal((await get('/icons/'+brand.version+'/original.png')).status,404)
 doc.defaultView.close()
})
test('legacy Apple and ICO paths revalidate, ICO contains all four PNG sizes',async()=>{
 for(const url of ['/apple-touch-icon.png','/apple-touch-icon-precomposed.png','/favicon.ico']){
  const r=await get(url)
  assert.match(r.headers.get('cache-control'),/no-cache/)
  assert((await bytes(r)).equals(icon(url.endsWith('.png')?'icon-180.png':'favicon.ico')))
 }
 const ico=icon('favicon.ico')
 assert.equal(ico.readUInt16LE(4),4)
 for(const [i,n] of [16,32,48,64].entries()){
  const pos=6+16*i,start=ico.readUInt32LE(pos+12)
  assert.equal(ico[pos],n)
  assert(ico.subarray(start,start+ico.readUInt32LE(pos+8)).equals(icon('icon-'+n+'.png')))
 }
})
