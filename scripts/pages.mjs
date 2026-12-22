import {validateMarket} from './market-schema.mjs'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {brand,pagesURL} from './brand.mjs'
import {publicFeed} from './public-feed.mjs'
import {isDeepStrictEqual} from 'node:util'

// Fresh allowlisted artifact: never upload a checkout or dist/server.
export function buildPages(template,modelJS,modelWasm){
 const prefix=new URL(pagesURL).pathname
 const files=[]
 function put(path,data){
  const cut=path.lastIndexOf('/')
  if(cut>0)mkdirSync(path.slice(0,cut),{recursive:true})
  writeFileSync(path,data)
  files.push(path)
 }
 validateMarket(JSON.parse(readFileSync('market.json','utf8')))
 const feed=JSON.parse(readFileSync('feed.json','utf8'))
 if(!isDeepStrictEqual(publicFeed(feed),feed))throw Error('Public feed is not in the approved format')
 const manifest=JSON.parse(brand.manifest)
 for(const key of ['start_url','id','scope'])manifest[key]=prefix
 for(const icon of manifest.icons)icon.src=icon.src.replace(pagesURL,prefix)
 const html=template.replaceAll(pagesURL,prefix)
  .replace('href="/manifest.webmanifest','href="'+prefix+'manifest.webmanifest')
  .replace('crossorigin="use-credentials"','crossorigin="anonymous"')
  .replaceAll('="/icons/','="'+prefix+'icons/')
  .replace('const pagesBuild=false','const pagesBuild=true')
  .replaceAll("import('/analyst.mjs')","import('./analyst.js')")
  .replace('</head>','<meta http-equiv="Content-Security-Policy" content="object-src \'none\'; base-uri \'none\'"></head>')
 put('index.html',html)
 put('manifest.webmanifest',JSON.stringify(manifest))
 put('release.json',JSON.stringify({version:JSON.parse(readFileSync('package.json','utf8')).version}))
 files.push('feed.json','market.json')
 put('analyst.js',modelJS)
 put('analyst.wasm',Buffer.from(modelWasm,'base64'))
 const icon=f=>readFileSync('brand/icons/'+f)
 for(const f of [...Object.keys(brand.assets),'maskable-192.png','maskable-512.png'])put('icons/'+brand.version+'/'+f,icon(f))
 for(const n of [76,120,152,167,180])put('apple-touch-icon-'+n+'x'+n+'.png',icon('icon-'+n+'.png'))
 for(const name of ['apple-touch-icon.png','apple-touch-icon-precomposed.png'])put(name,icon('icon-180.png'))
 put('favicon.ico',icon('favicon.ico'))
 const sw=readFileSync('src/pages-sw.js','utf8')
 const hash=createHash('sha256').update(sw)
 for(const f of files)hash.update(f).update(['feed.json','market.json'].includes(f)?'':readFileSync(f))
 put('sw.js',sw.replace('__BUILD__',hash.digest('hex').slice(0,16)).replace('__FILES__',JSON.stringify(files.map(f=>f==='index.html'?'./':f))))
}
