// Network first. Only the public application files enter this cache.
// Never intercept other projects, model weights, user history or remote URLs.
const version='br-pages-c334da150105516a'
const base=self.registration.scope
const home=new URL(base)
const files=["./","manifest.webmanifest","feed.json","market.json","analyst.js","analyst.wasm","icons/6f0e31d9d5b03e3b/favicon.ico","icons/6f0e31d9d5b03e3b/icon-16.png","icons/6f0e31d9d5b03e3b/icon-32.png","icons/6f0e31d9d5b03e3b/icon-48.png","icons/6f0e31d9d5b03e3b/icon-72.png","icons/6f0e31d9d5b03e3b/icon-76.png","icons/6f0e31d9d5b03e3b/icon-96.png","icons/6f0e31d9d5b03e3b/icon-120.png","icons/6f0e31d9d5b03e3b/icon-144.png","icons/6f0e31d9d5b03e3b/icon-152.png","icons/6f0e31d9d5b03e3b/icon-167.png","icons/6f0e31d9d5b03e3b/icon-180.png","icons/6f0e31d9d5b03e3b/icon-192.png","icons/6f0e31d9d5b03e3b/icon-256.png","icons/6f0e31d9d5b03e3b/icon-384.png","icons/6f0e31d9d5b03e3b/icon-512.png","icons/6f0e31d9d5b03e3b/maskable-192.png","icons/6f0e31d9d5b03e3b/maskable-512.png","apple-touch-icon-76x76.png","apple-touch-icon-120x120.png","apple-touch-icon-152x152.png","apple-touch-icon-167x167.png","apple-touch-icon-180x180.png","apple-touch-icon.png","apple-touch-icon-precomposed.png","favicon.ico"].map(f=>new URL(f,base).href)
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
