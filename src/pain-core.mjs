export function analyze(group,now=Date.now()){
 const ev=group.evidence, sources=new Set(ev.map(e=>e.source)).size, products=new Set(ev.map(e=>e.product)).size
 const age=e=>Math.max(0,(now-Date.parse(e.date))/86400000)
 const recent=Math.min(...ev.map(age)), paid=ev.filter(e=>e.paid)
 const parts=[Math.min(25,ev.length*7),Math.min(12,6*sources)+Math.min(8,4*products),paid.some(e=>age(e)<=365)?20:paid.length?8:0,recent<=90?15:recent<=365?10:recent<=730?5:0,group.cost<=100&&group.weeks<=3?10:group.cost<=300&&group.weeks<=6?6:2,group.impact||0,({Низкая:3,Средняя:2,Высокая:1})[group.competition]||0,group.transfer?2:0]
 const confidence=recent>365||ev.length<2?'Низкая':sources>=2&&ev.length>=3&&ev.filter(e=>age(e)<=365).length>=2?'Высокая':'Средняя'
 const date=ev.map(e=>e.date).sort().at(-1),found=ev.map(e=>e.found).sort().at(-1)
 return {...group,url:'pain:'+group.id,source:'Pain Radar',date,found,parts,score:parts.reduce((a,b)=>a+b),confidence,sources,products,paid:paid.length,stale:recent>365}
}
export const norm=s=>s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim()
export function similar(a,b){
 const left=new Set(norm(a).split(' ')),right=new Set(norm(b).split(' '))
 let common=0
 for(const x of left)if(right.has(x))common++
 return common/(left.size+right.size-common)>=.82
}

// Advisory pairs for editorial review. A text match never becomes payment evidence.
export function suggestions(pool){
 const stop=new Set('the this that then with what from when app into been have about just would ever some only more cannot your using used even feature request support make want will added they their time after before really paid subscription please there need very still should again does which also instead like work could'.split(' '))
 const index=new Map(),groups=new Map()
 pool.forEach((row,i)=>{
  if(row.hint){
   if(!groups.has(row.hint))groups.set(row.hint,[])
   groups.get(row.hint).push(i)
  }
  const terms=[...new Set(norm(row.text).split(' ').filter(t=>t.length>=4&&!stop.has(t)))].slice(0,12).sort()
  for(let j=0;j<terms.length;j++)for(let k=j+1;k<terms.length;k++){
   const key=terms[j]+' '+terms[k]
   if(!index.has(key))index.set(key,[])
   index.get(key).push(i)
  }
 })
 const paired=new Set()
 const discovered=[]
 for(const [phrase,ids] of [...index].filter(([,v])=>v.length>=2&&v.length<=10).sort((a,b)=>b[1].length-a[1].length)){
  const kept=ids.filter(i=>!pool[i].hint&&!paired.has(i))
  if(kept.length<2)continue
  discovered.push({phrase,ids:kept})
  kept.forEach(i=>paired.add(i))
 }
 return {existing:Object.fromEntries(groups),discovered}
}
