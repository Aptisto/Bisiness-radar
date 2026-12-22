// Network first. Only the public application files enter this cache.
// Never intercept other projects, model weights, user history or remote URLs.
const version='br-pages-__BUILD__'
const base=self.registration.scope
const home=new URL(base)
const files=__FILES__.map(f=>new URL(f,base).href)
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const store=await caches.open(version)
 await store.addAll(files.filter(url=>!url.endsWith('.wasm')).map(url=>new Request(url,{cache:'reload',credentials:'omit'})))
})()))
self.addEventListener('message',event=>{if(event.data?.type==='BR_ACTIVATE_UPDATE')event.waitUntil(self.skipWaiting())})
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 for(const key of await caches.keys())if(key.startsWith('br-pages-')&&key!==version)await caches.delete(key)
 await self.clients.claim()
})()))
function cachedReply(cached,reason='offline'){
 if(!cached)return Response.error()
 const headers=new Headers(cached.headers);headers.set('X-Business-Radar-Cache','1');headers.set('X-Business-Radar-Reason',reason)
 return new Response(cached.body,{status:cached.status,statusText:cached.statusText,headers})
}
async function newestFeed(response,cached){
 try{
  const fresh=await response.clone().json(),old=cached?await cached.clone().json():null
  return Array.isArray(fresh?.data?.items)&&Array.isArray(fresh?.pain?.groups)&&Number.isFinite(fresh.data.scan?.time)&&(!Number.isFinite(old?.data?.scan?.time)||fresh.data.scan.time>=old.data.scan.time)
 }catch{return false}
}
self.addEventListener('fetch',event=>{
 if(event.request.method!=='GET')return
 const u=new URL(event.request.url)
 if(u.origin!==home.origin||!u.pathname.startsWith(home.pathname))return
 if(u.pathname===home.pathname+'index.html')u.pathname=home.pathname
 u.search='';u.hash=''
 if(!files.includes(u.href))return
 event.respondWith((async()=>{
  const store=await caches.open(version)
  const shell=u.href===home.href
  if(shell){const cached=await store.match(u.href);if(cached)return cached}
  try{
   const response=await fetch(event.request)
   if(response.ok&&!response.redirected){
    if(u.pathname===home.pathname+'feed.json'){
     const previous=await store.match(u.href)
     if(!await newestFeed(response,previous))return previous?cachedReply(previous,'stale'):response
    }
    await store.put(u.href,response.clone()).catch(()=>{})
    return response
   }
  }catch{}
  return cachedReply(await store.match(u.href))
 })())
})
