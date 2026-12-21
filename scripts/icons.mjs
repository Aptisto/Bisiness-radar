import sharp from 'sharp'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {fileURLToPath} from 'node:url'

process.chdir(fileURLToPath(new URL('../',import.meta.url)))
const input=readFileSync('brand/original.png')
if(createHash('sha256').update(input).digest('hex')!=='d280340a6e4b429a1fc235dfad11215183b8de45aa8a156c5fed750c1b5503e9')
 throw Error('Unexpected artwork. Check the crop and safe zone before replacing the master.')

// Native bounding box. Repeat the two edge columns into the 7 px difference
// between width and height so the rings keep their exact proportions.
const master=await sharp(input).extract({left:66,top:71,width:1107,height:1114})
 .extend({top:0,bottom:0,left:3,right:4,extendWith:'copy'}).png().toBuffer()
const sizes=[16,20,29,32,36,40,48,57,58,60,64,72,76,80,87,96,114,120,128,144,152,167,180,192,256,384,512,1024]
mkdirSync('brand/icons',{recursive:true})
const png=new Map()
for(const size of sizes){
 const bytes=await sharp(master).resize(size,size,{kernel:sharp.kernel.lanczos3}).png({compressionLevel:9}).toBuffer()
 png.set(size,bytes)
 writeFileSync('brand/icons/icon-'+size+'.png',bytes)
}
// The artwork is already inside the maskable 80%-diameter safe zone.
for(const n of [192,512])writeFileSync('brand/icons/maskable-'+n+'.png',png.get(n))
const levels=[16,32,48,64]
const dir=Buffer.alloc(6+16*levels.length)
dir.writeUInt16LE(1,2)
dir.writeUInt16LE(levels.length,4)
let offset=dir.length
levels.forEach((size,i)=>{
 const start=6+i*16
 dir[start]=dir[start+1]=size
 dir.writeUInt16LE(1,start+4)
 dir.writeUInt16LE(32,start+6)
 dir.writeUInt32LE(png.get(size).length,start+8)
 dir.writeUInt32LE(offset,start+12)
 offset+=png.get(size).length
})
writeFileSync('brand/icons/favicon.ico',Buffer.concat([dir,...levels.map(n=>png.get(n))]))
