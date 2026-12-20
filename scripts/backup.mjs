import {randomBytes,createCipheriv,createDecipheriv} from 'node:crypto'
import {readFileSync,writeFileSync,realpathSync,statSync} from 'node:fs'
import {resolve,dirname,basename,sep} from 'node:path'
import {fileURLToPath} from 'node:url'
import {DatabaseSync} from 'node:sqlite'

const project=fileURLToPath(new URL('../',import.meta.url))
const [action,keyPath,dest,input]=process.argv.slice(2)
process.umask(0o077)
function external(file){
 const dir=realpathSync(dirname(resolve(file)))
 if((dir+sep).startsWith(project)||(statSync(dir).mode&0o077))throw Error('Use a private directory outside the repository (0700)')
 return resolve(dir,basename(file))
}
const write=(file,data)=>writeFileSync(external(file),data,{mode:0o600,flag:'wx'})
if(action==='key'){
 write(keyPath,randomBytes(32))
}else{
 const key=readFileSync(external(keyPath))
 const magic=Buffer.from('BRD1')
 if(action==='backup'){
  const rows=JSON.parse(readFileSync(0,'utf8'))
  if(!Array.isArray(rows)||!rows.every(r=>typeof r.id==='string'&&typeof r.body==='string'&&Number.isSafeInteger(r.created)&&JSON.parse(r.body))||new Set(rows.map(r=>r.id)).size!==rows.length)throw Error('Invalid records')
  const nonce=randomBytes(12),c=createCipheriv('aes-256-gcm',key,nonce)
  const data=Buffer.concat([c.update(JSON.stringify(rows)),c.final()])
  write(dest,Buffer.concat([magic,nonce,c.getAuthTag(),data]))
 }else if(action==='restore'){
  const bytes=readFileSync(input)
  if(!bytes.subarray(0,4).equals(magic))throw Error('Unknown format')
  const d=createDecipheriv('aes-256-gcm',key,bytes.subarray(4,16))
  d.setAuthTag(bytes.subarray(16,32))
  const rows=JSON.parse(Buffer.concat([d.update(bytes.subarray(32)),d.final()]).toString())
  write(dest,'')
  const db=new DatabaseSync(external(dest))
  db.exec('BEGIN')
  db.exec(readFileSync(project+'drizzle/0000_records.sql','utf8'))
  const insert=db.prepare('INSERT INTO records (id,body,created) VALUES (?,?,?)')
  for(const row of rows)insert.run(row.id,row.body,row.created)
  db.exec('COMMIT')
  if(db.prepare('PRAGMA integrity_check').get().integrity_check!=='ok')throw Error('Failed integrity check')
  db.close()
  console.log('Verified records:',rows.length)
 }else throw Error('Choose key, backup or restore')
}
