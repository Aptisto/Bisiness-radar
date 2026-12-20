import {markets} from './global.mjs'
const gh=q=>'https://api.github.com/search/issues?q='+encodeURIComponent('is:issue is:open in:title '+q)+'&sort=reactions&per_page=30'
const hn=q=>'https://hn.algolia.com/api/v1/search_by_date?tags=comment&query='+encodeURIComponent('"would pay" "'+q+'"')
const apple=(id,region='us')=>'https://itunes.apple.com/'+region+'/rss/customerreviews/id='+id+'/sortby=mostrecent/json'
const forum='https://forum.obsidian.md'
const codes={Booking:367003839,Uber:368677368,Airbnb:401626263,Duolingo:570060128,IKEA:1452164827}
export const channels={
 ...Object.fromEntries(Object.entries(markets).map(([k,name])=>['geo-'+k,apple(codes[name],k)])),
 s0:gh('"two-way" "calendar"'),s4:gh('"pdf export" "links"'),s3:gh('"offline reading"'),
 t0:gh('"duplicate transactions" comments:>2').replace('sort=reactions','sort=updated'),
 requests:'https://api.github.com/search/issues?q=is%3Aissue%20is%3Aopen%20label%3Aenhancement%20reactions%3A%3E10&sort=updated&per_page=30',
 p1:hn('calendar'),p2:hn('notes'),p3:hn('budget'),
 obs:forum+'/c/feature-requests/8.json',
 o2:forum+'/search.json?q=export%20%23feature-requests',o0:forum+'/search.json?q=calendar%20%23feature-requests',
 bit:'https://community.bitwarden.com/c/feature-requests/5.json',
 home:'https://community.home-assistant.io/c/feature-requests/13.json',
 stack:'https://api.stackexchange.com/2.3/questions?site=softwarerecs&pagesize=100',
 evernote:apple(281796108),notion:apple(1232780281),rocket:apple(1130616675),strava:apple(426826309),
 todoist:apple(572688855),ynab:apple(1010865877),goodnotes:apple(1444383602),notionDE:apple(1232780281,'de'),todoistGB:apple(572688855,'gb')
}
const strip=s=>String(s||'').replace(/<[^>]*>/g,' ').replaceAll('&#x27;',"'").replaceAll('&amp;','&').replaceAll('&quot;','"').replace(/\s+/g,' ').trim()
export const payWords=/\b(?:i(?:'d| would| am willing to)|would|willing to|happy to) pay\b/i
const hints=[
 ['calendar',/two.way|bidirectional/i,/calendar/i],['duplicates',/duplicat/i,/transaction/i],['pdf-links',/pdf/i,/link|reference/i],
 ['notion-ai',/notion/i,/\bAI\b/i],['notes-price',/evernote/i,/expensive|price|fees/i],
 ['routes',/strava/i,/subscription|premium|paywall/i],['bases',/bases?/i,/calendar/i],['offline-docs',/offline/i,/docs?|documentation|help|swift-book/i]]
export function parsePain(k,d){
 const u=new URL(channels[k])
 function make(source,product,url,date,raw,by){
  let s=strip(raw), at=s.search(payWords)
  const text=s.slice(Math.max(0,at-45),Math.max(0,at-45)+245)
  const hint=hints.find(([,a,b])=>a.test(product+' '+text)&&b.test(product+' '+text))?.[0]
  return {source,product,url,date:new Date(date).toISOString().slice(0,10),text,by:String(by||''),hint}
 }
 if(d.items&&k!=='stack')return d.items.filter(x=>!x.pull_request&&x.user?.type==='User'&&/^https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/issues\/\d+$/.test(x.html_url)).map(x=>make('GitHub Issues',x.html_url.split('/')[4],x.html_url,x.created_at,x.title,x.user.id))
 if(k==='stack')return d.items.map(x=>make('Stack Exchange','Software Recommendations','https://softwarerecs.stackexchange.com/questions/'+Number(x.question_id),x.creation_date*1000,x.title,x.owner?.user_id))
 if(d.hits)return d.hits.map(x=>make('Hacker News','Hacker News','https://news.ycombinator.com/item?id='+Number(x.objectID),x.created_at,x.comment_text,x.author))
 if(d.feed)return (d.feed.entry||[]).filter(x=>Number(x['im:rating']?.label)<=3||payWords.test(x.content?.label)).map(x=>{
 const [,,,id]=u.pathname.split('/').filter(Boolean)
 const product=markets[k.slice(4)]&&k.startsWith('geo-')?markets[k.slice(4)]:({rocket:'Rocket Money',ynab:'YNAB',goodnotes:'Goodnotes'})[k]||k[0].toUpperCase()+k.slice(1).replace(/DE$|GB$/,'')
 return make('App Store',product,'https://apps.apple.com/'+u.pathname.split('/')[1]+'/app/'+id.replace('=','')+'?see-all=reviews&platform=iphone&reviewId='+Number(x.id.label),x.updated.label,x.content.label,x.author?.uri?.label||x.author?.name?.label)
 })
 return (d.topic_list?.topics||d.topics).map(x=>make(u.hostname,u.hostname.split('.')[1],u.origin+'/t/'+Number(x.id),x.created_at,x.title,x.posters?.[0]?.user_id||d.posts?.find(p=>p.topic_id===x.id)?.username))
}
export async function collectPain(fallback={}){
 const pool=[],status={},recovered=[],fingerprinted=new WeakSet()
 const keys=Object.keys(channels)
 await Promise.all(Array.from({length:5},async()=>{
  while(keys.length){
   const key=keys.shift()
   try{
    if(key.startsWith('geo-')&&fallback[key])throw Error('Use collected storefront')
    let res=await fetch(channels[key],{headers:{'User-Agent':'BusinessRadar/1.1 personal research'},signal:AbortSignal.timeout(6000)})
    if(!res.ok)throw Error('HTTP '+res.status)
    const rows=parsePain(key,await res.json()).slice(0,key.startsWith('geo-')?25:100).filter(x=>x.text&&!x.url.includes('NaN')&&!/\S+@\S+\.\S+/.test(x.text))
    status[key]=rows.length
    pool.push(...rows)
   }catch(e){
    status[key]=/^HTTP \d+$/.test(e.message)?e.message:'Сбой чтения'
    try{
     const input=fallback?.[key]
     const raw=key==='stack'?{items:input.items}:channels[key].startsWith('https://itunes.apple.com/')?{feed:input.feed}:null
     if(!raw)continue
     const extra=parsePain(key,raw).filter(x=>x.text&&!x.url.includes('NaN')&&!/\S+@\S+\.\S+/.test(x.text)&&(!x.by||/^[a-f0-9]{24}$/.test(x.by))).slice(0,key.startsWith('geo-')?25:100)
     if(!extra.length)continue
     extra.forEach(x=>fingerprinted.add(x));recovered.push(key);status[key]=extra.length;pool.push(...extra)
    }catch{ /* Keep the original error for this channel. */ }
   }
  }
 }))
 const unique=[...new Map(pool.map(row=>[row.url,row])).values()].sort((a,b)=>b.date.localeCompare(a.date))
 for(const x of unique){
  if(x.by&&!fingerprinted.has(x))x.by=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(x.source+':'+x.by)))).slice(0,12).map(v=>v.toString(16).padStart(2,'0')).join('')
 }
 return {status,pool:unique,recovered}
}
