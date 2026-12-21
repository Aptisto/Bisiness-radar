import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'

export const pagesURL='https://aptisto.github.io/Bisiness-radar/'
const source=JSON.parse(readFileSync('src/manifest.webmanifest','utf8'))
const base=[16,32,48,72,76,96,120,144,152,167,180,192,256,384,512]
const files=['favicon.ico',...base.map(n=>'icon-'+n+'.png')]
const assets=Object.fromEntries(files.map(file=>[file,readFileSync('brand/icons/'+file).toString('base64')]))
const version=createHash('sha256').update(JSON.stringify([pagesURL,source,assets])).digest('hex').slice(0,16)
for(const entry of source.icons){
 const file=entry.src.split('/').pop()
 if(!assets[file.replace(/^maskable-/,'icon-')])throw Error('Missing icon '+file)
 entry.src=pagesURL+'icons/'+version+'/'+file
}
export const brand={version,manifest:JSON.stringify(source),assets}
