export const feeds={
'Product Hunt':'https://www.producthunt.com/feed',
'GitHub':'https://api.github.com/search/repositories?q=topic:saas&sort=updated',
'Hacker News':'https://hn.algolia.com/api/v1/search_by_date?tags=show_hn',
'DEV':'https://dev.to/api/articles?tag=showdev&per_page=10',
'Reddit':'https://www.reddit.com/r/SideProject/new.json'}
export function parse(source,t){
 const row=(url,title,original,date,signal='')=>({source,url,title,original,date:new Date(date).toISOString().slice(0,10),signal})
 if(source==='Product Hunt')return [...t.matchAll(/<entry>([\s\S]*?)<\/entry>/g)].map(([,s])=>row(s.match(/href="([^"]+)/)[1],s.match(/<title>(.*?)<\/title>/)[1],s.split('&lt;p&gt;')[1].split('&lt;/p&gt;')[0].trim().replaceAll('&amp;','&'),s.match(/<published>(.*?)</)[1]))
 let j=JSON.parse(t)
 if(source==='GitHub')return j.items.filter(x=>x.description).map(x=>row(x.html_url,x.name,x.description,x.created_at,x.stargazers_count+' ★'))
 if(source==='Hacker News')return j.hits.map(x=>row('https://news.ycombinator.com/item?id='+x.objectID,x.title.replace('Show HN: ',''),x.title,x.created_at,x.points+' балл. · '+x.num_comments+' коммент.'))
 if(source==='DEV')return j.map(x=>row(x.url,x.title,x.description,x.published_at,x.positive_reactions_count+' реакц.'))
 return j.data.children.map(({data:x})=>row('https://www.reddit.com'+x.permalink,x.title,x.selftext.slice(0,300)||x.title,x.created_utc*1000,x.score+' балл.'))
}
// Official HN API fallback for an unavailable search index; bounded reads, no user profiles.
export async function hnFallback(fetcher=fetch){
 const get=async path=>{
  const r=await fetcher('https://hacker-news.firebaseio.com/v0/'+path+'.json',{signal:AbortSignal.timeout(9000)})
  if(!r.ok)throw Error('HTTP '+r.status)
  return r.json()
 }
 const ids=await get('showstories')
 if(!Array.isArray(ids))throw Error('Нет списка Show HN')
 const rows=[]
 for(let i=0;i<Math.min(ids.length,30);i+=5){
  const found=await Promise.all(ids.slice(i,i+5).filter(Number.isInteger).map(id=>get('item/'+id).catch(()=>null)))
  for(const x of found)if(x?.type==='story'&&!x.dead&&!x.deleted&&typeof x.title==='string'&&Number.isFinite(x.time))rows.push({source:'Hacker News',url:'https://news.ycombinator.com/item?id='+x.id,title:x.title.replace(/^Show HN: /,''),original:x.title,date:new Date(x.time*1000).toISOString().slice(0,10),signal:(x.score||0)+' балл. · '+(x.descendants||0)+' коммент.'})
 }
 if(ids.length&&!rows.length)throw Error('Нет доступных запусков Show HN')
 return rows.slice(0,25)
}
export async function collect(){
 return Object.fromEntries(await Promise.all(Object.entries(feeds).map(async ([name,url])=>{
 try{let r=await fetch(url,{headers:{'User-Agent':'BusinessRadar/1.0 (personal discovery)'},signal:AbortSignal.timeout(9000)})
 if(!r.ok)throw Error('HTTP '+r.status)
 const rows=parse(name,await r.text()).slice(0,25)
 if(name==='Hacker News'&&!rows.length)return [name,await hnFallback()]
 return [name,rows]}catch(e){if(name==='Hacker News')try{return [name,await hnFallback()]}catch{};return [name,{error:String(e.message).slice(0,70)}]}
 })))
}
