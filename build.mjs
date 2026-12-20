import fs from 'node:fs'
import {build} from 'esbuild'
const read=p=>fs.readFileSync(p,'utf8')
const icons=Object.fromEntries('radar bookmark git-compare-arrows bell search settings-2 sliders-horizontal chevron-down arrow-down-wide-narrow layout-grid list x calendar-days clock-3 wallet chart-no-axes-column-increasing sparkles check circle-help database layers code-xml calendar-check scan-text messages-square bot scissors shapes palette graduation-cap file-text folder audio-lines activity trending-up globe send circle-check bookmark-check refresh-cw list-checks info plus'.split(' ').map(k=>[k,read('node_modules/lucide-static/icons/'+k+'.svg')]))
let fonts=['latin','cyrillic'].map((k,i)=>'@font-face{font-family:Manrope;font-weight:200 800;src:url(data:font/woff2;base64,'+fs.readFileSync('node_modules/@fontsource-variable/manrope/files/manrope-'+k+'-wght-normal.woff2').toString('base64')+');unicode-range:'+(i?'U+0400-04FF':'U+0000-03FF,U+2000-2FFF')+'}').join('')
let html=read('src/index.html').replace('/*css*/',()=>fonts+read('src/style.css')).replace('/*app*/',()=> 'const icons='+JSON.stringify(icons)+';const initial='+read('src/seed.json').replaceAll('<','\\u003c')+';'+ 'const painSeed='+read('src/pain-seed.json').replaceAll('<','\\u003c')+';'+read('src/pain-core.mjs').replaceAll('export ','')+'\n'+read('src/pain-ui.js')+'\n'+read('src/app.js'))
await build({entryPoints:['src/worker.mjs'],bundle:true,format:'esm',outfile:'dist/server/index.js',define:{HTML:JSON.stringify(html)}})
fs.cpSync('drizzle','dist/server/drizzle',{recursive:true})
fs.mkdirSync('preview',{recursive:true})
fs.writeFileSync('preview/index.html',html)
