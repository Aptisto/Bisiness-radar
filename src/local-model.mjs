import {Wllama} from '@wllama/wllama'
import {sha256} from '@noble/hashes/sha2.js'
import {bytesToHex} from '@noble/hashes/utils.js'

const models={
 small:['0.6B','50968a4468ef4233ed78cd7c3de230dd1d61a56b','ac2d97712095a558e31573f62f466a3f9d93990898b0ec79d7c974c1780d524a',396705472],
 large:['1.7B','d7f544eead698dbd1f15126ef60b45a1e1933222','b139949c5bd74937ad8ed8c8cf3d9ffb1e99c866c823204dc42c0d91fa181897',1107409472]
}
let llm,loaded
const cacheName='radar-qwen3-v1'
export async function clearModel(){
 await unload()
 if(window.caches)await caches.delete(cacheName)
}
async function unload(){
 const old=llm
 loaded=llm=null
 if(old)await old.exit().catch(()=>{})
}
async function checkedBlob(key,signal,progress,file){
 const [size,ref,digest,length]=models[key]
 const path='/weights/'+digest
 const cache=await window.caches?.open(cacheName).catch(()=>null)
 const hit=!file&&await cache?.match(path)
 const url='https://huggingface.co/unsloth/Qwen3-'+size+'-GGUF/resolve/'+ref+'/Qwen3-'+size+'-Q4_K_M.gguf'
 const response=file?new Response(file):hit||await fetch(url,{credentials:'omit',referrerPolicy:'no-referrer',signal,cache:'no-store'})
 if(!response.ok||!response.body)throw Error('download')
 const hash=sha256.create()
 let count=0,last=-1
 const stream=response.body.pipeThrough(new TransformStream({transform(chunk,controller){
  count+=chunk.length
  if(count>length)throw Error('size')
  hash.update(chunk)
  const pct=Math.floor(count/length*100)
  if(last!==pct)progress((hit||file?'Проверка':'Загрузка')+' Qwen3 '+size+' · '+pct+'%')
  last=pct
  controller.enqueue(chunk)
 }}),{signal})
 const blob=await new Response(stream).blob()
 if(count!==length||bytesToHex(hash.digest())!==digest){
  if(hit)await cache.delete(path)
  throw Error('integrity')
 }
 if(!hit)await cache?.put(path,new Response(blob)).catch(()=>{})
 return blob
}
export async function generate({key='small',prompt,signal,progress,token,file,limit=540}){
 if(loaded!==key||file){
  const blob=await checkedBlob(key,signal,progress,file)
  signal.throwIfAborted()
  await unload()
  progress('Запускаю модель на устройстве…')
  llm=new Wllama({'single-thread/wllama.wasm':location.origin+'/analyst.wasm'},{suppressNativeLog:true})
  try{
   await llm.loadModel([blob],{n_ctx:4096,n_threads:1,n_batch:128})
   loaded=key
  }catch(e){await unload();throw e}
 }
 signal.throwIfAborted()
 const ids=await llm.tokenize(prompt,true)
 if(llm.mustAddBosToken()&&ids[0]!==llm.getBOS())ids.unshift(llm.getBOS())
 if(ids.length+limit>4090)throw Error('context')
 await llm.samplingInit({temp:.32,top_p:.85,top_k:20,penalty_repeat:1.12})
 await llm.kvClear()
 await llm.samplingAccept(ids)
 // Bound the delay before cancellation when prefilling a long comparison.
 for(let i=0;i<ids.length;i+=32){
  signal.throwIfAborted()
  progress('Читаю материалы · '+Math.floor(100*i/ids.length)+'%')
  await llm.decode(ids.slice(i,i+32),{skipLogits:i+32<ids.length,abortSignal:signal})
 }
 let answer='',count=0
 const decoder=new TextDecoder()
 for(;count<limit;count++){
  signal.throwIfAborted()
  const next=await llm.samplingSample()
  if(llm.isTokenEOG(next.token))break
  answer+=decoder.decode(next.piece,{stream:true})
  token(answer)
  await llm.samplingAccept([next.token])
  await llm.decode([next.token],{abortSignal:signal})
 }
 signal.throwIfAborted()
 if(!answer.trim())throw Error('empty')
 return answer.trim()+(count===limit?'\n[Достигнут лимит ответа]':'')
}
