import {refreshRates} from './cbr.mjs'
import {validateMarket} from './market-schema.mjs'
import {panels,periodList,hnUrl,discoverTerms} from '../src/markets.mjs'
import {readFileSync,writeFileSync,existsSync,renameSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
const catalog={1232780281:'Notion',281796108:'Evernote',1557175442:'Obsidian',426826309:'Strava',367003839:'Booking',401626263:'Airbnb',368677368:'Uber',570060128:'Duolingo',1010865877:'YNAB',1130616675:'Rocket Money',909319292:'Google Calendar',469337564:'Adobe'}
const clean=t=>String(t||'').replace(/<[^>]+>/g,' ').replace(/&amp;/g,'&').replace(/\s+/g,' ').trim()
const safe=t=>t&&!/https?:|@|bearer |github_pat_|gh[pousr]_|\d{10}/i.test(t)
export function tariffs(html){
 const section=html.split('>In-App Purchases<')[1]?.split('</details>')[0]||''
 const pairs=[...section.matchAll(/<span>([^<>]+)<\/span>\s*<span>\$([\d.,]+)<\/span>/g)].map(([,label,n])=>[clean(label),n.replaceAll(',','')])
 return pairs.filter(([k,v])=>k.length<=90&&safe(k)&&/^\d+\.\d\d$/.test(v)).sort()
}
async function request(url){
 const r=await fetch(url,{signal:AbortSignal.timeout(16000),credentials:'omit'})
 if(!r.ok)throw Error('HTTP '+r.status)
 return r
}
export function intentRefs(hits){
 const refs=new Map()
 for(const h of hits){
  if(!/^\d+$/.test(h.objectID))continue
  const label=[
   [/\b(?:i would pay|i'd pay|willing to pay|happy to pay)\b/i,'Упоминание готовности платить'],
   [/\b(?:looking for (?:a |an |the )?(?:tool|app|service|solution|alternative|software)|can (?:you|anyone) recommend|recommendations? for|alternative to|is there (?:a|an) (?:tool|app|service|way)|need (?:a|an) (?:tool|app|service))\b/i,'Поиск решения'],
   [/\b(?:what (?:tools?|software|apps?) (?:do|are) you|what (?:are you using|do you use) (?:to|for)|how (?:do|are) you (?:manage|managing|track|tracking|using|use))\b/i,'Вопрос о практике']
  ].find(([re])=>re.test(clean(h.title+' '+(h.story_text||''))))?.[1]
  if(label)refs.set(h.objectID,{id:h.objectID,date:h.created_at.slice(0,10),label})
 }
 return [...refs.values()]
}
export async function collectMarket(prev,now=new Date()){
 const today=now.toISOString().slice(0,10),series=structuredClone(prev.series),events=[...prev.events]
 const queue=[],issues=[],done=[]
 const task=(name,fn)=>queue.push(async()=>{try{await fn();done.push(name)}catch(e){issues.push(name);console.error(name,e.message.slice(0,50))}})
 const known=new Set(events.map(e=>e.key))
 const add=e=>{if(e.date<=today&&!known.has(e.key)){known.add(e.key);events.push(e)}}
 const recent=prev.events.filter(e=>Date.parse(today)-Date.parse(e.date)<14*86400000)
 const extra=discoverTerms(recent).filter(q=>q!=='hacker news'&&q.split(' ').every(s=>s.length<=40)&&!panels.some(p=>p[0].toLowerCase()===q)).slice(0,4)
 for(const [q] of [...panels,...extra.map(q=>[q])])for(const month of periodList(now)){
  for(const tag of ['story','ask_hn','show_hn','intent']){
   if(series.some(r=>r.q===q&&r.month===month&&r.tag===tag))continue
   task(q+' '+month+' '+tag,async()=>{
    const r=await (await request(hnUrl(q,month,tag))).json()
    if(!Number.isSafeInteger(r.nbHits)||r.nbHits<0||!(r.exhaustiveNbHits??r.exhaustive?.nbHits)||r.query!=='"'+q+'"'||r.nbHits&&!r.hits[0]?.created_at.startsWith(month))throw Error('incomplete')
    if(tag==='intent'){
     if(r.nbHits!==r.hits.length||r.hits.some(h=>!h.created_at.startsWith(month)))throw Error('partial result')
     const refs=intentRefs(r.hits)
     series.push({q,month,tag,n:refs.length,refs,checked:today})
    }else series.push({q,month,tag,n:r.nbHits,checked:today})
   })
  }
 }
 for(const [id,product] of Object.entries(catalog)){
  task(product+' отзывы',async()=>{
   const r=await (await request('https://itunes.apple.com/us/rss/customerreviews/id='+id+'/sortby=mostrecent/json')).json()
   if(!r.feed?.entry?.length)throw Error('empty')
   const labels=[['Тарифы',/paywall|price|subscription|expensive|paying/i],['Оплата и возвраты',/refund|charged|billing/i],['Надёжность',/crash|not working|bug|broken|freeze/i],['Нужная функция',/please add|missing|wish|bring back/i],['Доступ',/login|sign in|locked out/i]]
   for(const review of r.feed.entry){
    const rating=Number(review['im:rating']?.label),n=review.id?.label
    if(![1,2].includes(rating)||!/^\d+$/.test(n))continue
    const topic=labels.find(([,re])=>re.test(review.content?.label))?.[0]
    if(!topic)continue
    add({key:'review:'+n,date:review.updated.label.slice(0,10),product,source:'App Store US',url:'https://apps.apple.com/us/app/id'+id+'?see-all=reviews&platform=iphone&reviewId='+n,kind:'review',title:topic+' · '+rating+' из 5'})
   }
  })
 }
 task('App Store US',async()=>{
  const data=await (await request('https://itunes.apple.com/lookup?id='+Object.keys(catalog).join(',')+'&country=us')).json()
  if(!data.resultCount)throw Error('empty')
  for(const x of data.results){
   const product=catalog[x.trackId],date=x.currentVersionReleaseDate?.slice(0,10)
   if(!product||!date||!x.trackName.toLowerCase().includes(product.split(' ')[0].toLowerCase())||!/^\d[\d.]{0,28}$/.test(x.version))continue
   const id=x.trackId,url=x.trackViewUrl.split('?')[0]
   if(!url.startsWith('https://apps.apple.com/us/app/')||!url.endsWith('/id'+id))continue
   const note=clean(x.releaseNotes).slice(0,165)
   add({key:'release:'+id+':'+x.version,date,product,url,source:'App Store US',kind:'release',title:'Версия '+x.version+(safe(note)?' · '+note:'')})
   task(product+' USD',async()=>{
    const plans=tariffs(await (await request(url)).text())
    if(!plans.length)throw Error('no visible plans')
    const last=events.findLast(x=>x.product===product&&x.kind==='price')
    if(last&&JSON.stringify(plans)===JSON.stringify(last.plans))return
    add({key:'price:'+id+':'+today,date:today,product,url,source:'App Store US',kind:'price',plans,initial:!last})
   })
  }
 })
 task('Show HN',async()=>{
  const data=await (await request('https://hn.algolia.com/api/v1/search_by_date?tags=show_hn&hitsPerPage=50')).json()
  for(const h of data.hits){
   const title=clean(h.title).replace(/^Show HN:\s*/i,'')
   if(!safe(title)||!/^\d+$/.test(h.objectID)||title.length>150||!h.created_at)continue
   add({key:'hn:'+h.objectID,date:h.created_at.slice(0,10),product:'',title,url:'https://news.ycombinator.com/item?id='+h.objectID,source:'Show HN',kind:'launch'})
  }
 })
 await Promise.all(Array.from({length:4},async()=>{while(queue.length){await queue.shift()();await new Promise(r=>setTimeout(r,160))}}))
 if(!done.length)throw Error('All channels failed')
 series.sort((a,b)=>(a.q+a.month+a.tag).localeCompare(b.q+b.month+b.tag,'en'))
 events.sort((a,b)=>a.date.localeCompare(b.date)||a.key.localeCompare(b.key))
 return {checked:today,issues:issues.sort(),extra,series,events}
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 const file='market.json'
 const prev=existsSync(file)?JSON.parse(readFileSync(file)):{series:[],events:[]}
 const now=new Date(),today=now.toISOString().slice(0,10)
 const [scan,rates]=await Promise.allSettled([collectMarket(prev,now),refreshRates(prev.fx,today)])
 if(rates.status==='rejected')throw rates.reason
 if(scan.status==='rejected'&&(!prev.checked||!prev.fx||rates.value.date===prev.fx.date))throw scan.reason
 const next=scan.status==='fulfilled'?scan.value:{...prev,issues:['Нет новых данных рынка']}
 next.fx=rates.value
 if(scan.status==='rejected')console.warn('Сохранены прежние рыночные данные, обновлён только курс')
 const history=prev.fxHistory||[]
 next.fxHistory=[...history.filter(q=>q.date<next.fx.date),next.fx]
 validateMarket(next)
 writeFileSync(file+'.tmp',JSON.stringify(next,null,2)+'\n')
 renameSync(file+'.tmp',file)
 console.log(next.series.length,next.events.length,next.issues.length)
}
