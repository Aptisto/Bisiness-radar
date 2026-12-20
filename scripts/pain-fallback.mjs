// Use only the same public feeds as the Worker. Never send credentials or raw profiles.
import {channels,parsePain} from '../src/pain-feeds.mjs'
import {createHash} from 'node:crypto'
const feeds=Object.entries(channels).filter(([k,url])=>k==='stack'||url.startsWith('https://itunes.apple.com/'))
const fallback={}
const fingerprint=(k,id)=>id?createHash('sha256').update(k+':'+id).digest('hex').slice(0,24):''
await Promise.all(feeds.map(async ([k,url])=>{
 try{
  const res=await fetch(url,{signal:AbortSignal.timeout(12000)})
  if(!res.ok)throw Error('HTTP '+res.status)
  const data=await res.json()
  // Keep the response schema so validation and origin URLs come from server adapters.
  if(k==='stack')fallback[k]={items:data.items.map(({question_id,title,creation_date,owner})=>({question_id,title,creation_date,owner:{user_id:fingerprint('Stack Exchange',owner?.user_id)}}))}
  else fallback[k]={feed:{entry:data.feed.entry.filter(x=>parsePain(k,{feed:{entry:[x]}}).length).map(x=>({
   id:x.id,updated:x.updated,'im:rating':x['im:rating'],content:{label:x.content.label.slice(0,400)},author:{uri:{label:fingerprint('App Store',x.author?.uri?.label||x.author?.name?.label)}}
  }))}}
 }catch(e){console.error(k,e.message)}
}))
console.log(JSON.stringify({fallback}))
