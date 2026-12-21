import {buildPages} from './scripts/pages.mjs'
import {brand,pagesURL} from './scripts/brand.mjs'
import {earth,cities} from './scripts/globe.mjs'
import fs from 'node:fs'
import {build} from 'esbuild'
const read=p=>fs.readFileSync(p,'utf8')
const icons=Object.fromEntries('house settings moon sun earth building-2 truck receipt hard-hat chef-hat book-open route landmark boxes qr-code store map-pin compass scan-line clipboard-check scale flame folder-open network car monitor hand-coins package star history chart-pie mail calendar arrow-up-down factory shopping-bag wrench chevron-right briefcase-business shield-check circle-user-round bookmark git-compare-arrows bell search settings-2 sliders-horizontal chevron-down arrow-down-wide-narrow layout-grid list x calendar-days clock-3 wallet chart-no-axes-column-increasing sparkles check circle-help database layers code-xml calendar-check scan-text messages-square bot scissors shapes palette graduation-cap file-text folder audio-lines activity trending-up globe send circle-check bookmark-check refresh-cw list-checks info plus combine flask-conical arrow-left arrow-right notebook-pen download trash-2 shuffle radar upload'.split(' ').map(k=>[k,read('node_modules/lucide-static/icons/'+k+'.svg')]))
let fonts=['latin','cyrillic'].map((k,i)=>'@font-face{font-family:Inter;font-weight:100 900;src:url(data:font/woff2;base64,'+fs.readFileSync('node_modules/@fontsource-variable/inter/files/inter-'+k+'-wght-normal.woff2').toString('base64')+');unicode-range:'+(i?'U+0400-04FF':'U+0000-03FF,U+2000-2FFF')+'}').join('')
let html=read('src/index.html').replace('/*css*/',()=>fonts+read('src/style.css')+read('src/analyst.css')+read('src/lab.css')+read('src/markets.css')+read('src/decisions.css')).replace('/*app*/',()=> 'const icons='+JSON.stringify(icons)+';const earth='+JSON.stringify(earth)+',cities='+JSON.stringify(cities)+';const initial='+JSON.stringify(['seed','world-seed'].flatMap(k=>JSON.parse(read('src/'+k+'.json')))).replaceAll('<','\\u003c')+';'+ 'const painSeed='+read('src/pain-seed.json').replaceAll('<','\\u003c')+';'+read('src/pain-core.mjs').replaceAll('export ','')+'\n'+read('src/global.mjs').split('export const territories')[1].split('export function allowed')[0].replace(/^/,'const territories').replaceAll('export ','')+'\n'+read('src/intelligence.mjs').replaceAll('export ','')+'\n'+read('src/dashboard.js')+'\n'+read('src/pain-ui.js')+'\n'+read('src/globe.js')+'\n'+read('src/app.js').replace('/*insights*/',()=>read('src/insights.js')+'\n'+read('src/analyst.js')+'\n'+read('src/fusion.mjs').replaceAll('export ','')+'\n'+read('src/lab.js')+'\n'+read('src/markets.mjs').replaceAll('export ','')+'\n'+read('src/decisions.mjs').replaceAll('export ','')+'\n'+read('src/decision-ui.js')+'\n'+read('src/portfolio.mjs').replace(/^import .*\n/,'').replaceAll('export ','')+'\n'+read('src/market-ui.js').replace('__PUBLIC_MARKET__',pagesURL+'market.json')))
html=html.replaceAll('/icons/','/icons/'+brand.version+'/').replace('/manifest.webmanifest','/manifest.webmanifest?v='+brand.version)
// The private host challenges unauthenticated icon fetches before the worker.
html=html.replace(/(<link rel="(?:apple-touch-icon(?:-precomposed)?|icon)"[^>]*href=")\/icons\//g,(_,tag)=>tag+pagesURL+'icons/')
const runtime=await build({entryPoints:['src/local-model.mjs'],bundle:true,format:'esm',minify:true,write:false})
const modelJS=runtime.outputFiles[0].text
const modelWasm=fs.readFileSync('node_modules/@wllama/wllama/esm/single-thread/wllama.wasm').toString('base64')
await build({entryPoints:['src/worker.mjs'],bundle:true,format:'esm',outfile:'dist/server/index.js',define:{RUNTIME:JSON.stringify(modelJS),WASM:JSON.stringify(modelWasm),BRAND:JSON.stringify(brand),HTML:JSON.stringify(html)}})
fs.cpSync('drizzle','dist/server/drizzle',{recursive:true})
fs.mkdirSync('preview',{recursive:true})
fs.writeFileSync('preview/index.html',html)
buildPages(html,modelJS,modelWasm)
