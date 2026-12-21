// Network first. Only the public application files enter this cache.
// Never intercept other projects, model weights, user history or remote URLs.
const version='br-pages-__BUILD__'
const base=self.registration.scope
const home=new URL(base)
const files=__FILES__.map(f=>new URL(f,base).href)
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const store=await caches.open(version)
 await store.addAll(files.filter(url=>!url.endsWith('.wasm')).map(url=>new Request(url,{cache:'reload',credentials:'omit'})))
 await self.skipWaiting()
})()))
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 for(const key of await caches.keys())if(key.startsWith('br-pages-')&&key!==version)await caches.delete(key)
 await self.clients.claim()
})()))
self.addEventListener('fetch',event=>{
 if(event.request.method!=='GET')return
 const u=new URL(event.request.url)
 if(u.origin!==home.origin||!u.pathname.startsWith(home.pathname))return
 if(u.pathname===home.pathname+'index.html')u.pathname=home.pathname
 u.search='';u.hash=''
 if(!files.includes(u.href))return
 event.respondWith((async()=>{
  const store=await caches.open(version)
  try{
   const response=await fetch(event.request)
   if(response.ok&&!response.redirected)await store.put(u.href,response.clone()).catch(()=>{})
   if(response.ok||response.status<500)return response
  }catch{}
  return await store.match(u.href)||Response.error()
 })())
})
