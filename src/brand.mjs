const aliases={
 '/favicon.ico':'favicon.ico',
 '/apple-touch-icon.png':'icon-180.png',
 '/apple-touch-icon-precomposed.png':'icon-180.png'
}
export function brandResponse(req,path,brand){
 if(!['GET','HEAD'].includes(req.method))return new Response(null,{status:404})
 const {version,manifest,assets}=brand
 const head=req.method==='HEAD'
 const headers={'Cache-Control':'private, no-cache','X-Content-Type-Options':'nosniff'}
 if(path==='/manifest.webmanifest'){
  headers['Content-Type']='application/manifest+json; charset=utf-8'
  return new Response(head?null:manifest,{headers})
 }
 const prefix='/icons/'+version+'/'
 const versioned=path.startsWith(prefix)
 let key=versioned?path.slice(prefix.length):aliases[path]
 const apple=path.match(/^\/apple-touch-icon-(76|120|152|167|180)x\1(?:-precomposed)?\.png$/)
 if(apple)key='icon-'+apple[1]+'.png'
 if(!key)return new Response(null,{status:404})
 // The same square image works under Android masks. Keep a single copy in the worker.
 if(/^maskable-(192|512)\.png$/.test(key))key=key.replace('maskable-','icon-')
 if(!Object.hasOwn(assets,key))return new Response(null,{status:404})
 if(versioned)headers['Cache-Control']='private, max-age=31536000, immutable'
 headers['Content-Type']=key.endsWith('.ico')?'image/x-icon':'image/png'
 const bytes=Uint8Array.from(atob(assets[key]),c=>c.charCodeAt(0))
 headers['Content-Length']=String(bytes.byteLength)
 return new Response(head?null:bytes,{headers})
}
