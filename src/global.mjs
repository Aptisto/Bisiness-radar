import catalog from './world.json' with {type:'json'}
export const outlets=Object.fromEntries(Object.values(catalog))
export const territories={
 'Северная Америка':'us ca','Европа':'de gb fr es it se','Россия и СНГ':'ru kz uz','Китай':'cn','Япония и Южная Корея':'jp kr','Индия':'in','Ближний Восток':'ae sa eg il','Юго-Восточная Азия':'sg vn id th my ph','Латинская Америка':'br mx ar cl','Африка':'ke za ng gh'
}
export const regionFor=code=>Object.keys(territories).find(k=>territories[k].split(' ').includes(code))||'Без привязки'
export const markets={ca:'Booking',ru:'Duolingo',kz:'Duolingo',cn:'Duolingo',jp:'Airbnb',kr:'Booking',in:'Uber',ae:'Airbnb',sa:'Booking',sg:'Airbnb',id:'Airbnb',br:'Uber',mx:'Duolingo',za:'Uber',ng:'Booking',ke:'Uber',fr:'IKEA',us:'Airbnb',vn:'Booking',de:'Booking'}
export function canonical(raw){
 const u=new URL(raw)
 u.hash=''
 for(const k of [...u.searchParams.keys()])if(/^utm_|^from$|^ref$|^fbclid$/.test(k))u.searchParams.delete(k)
 u.searchParams.sort()
 return u.href
}
export function allowed(source,raw){
 try{
 const u=new URL(raw),domain=({'BetaList':'betalist.com','Launch Llama':'tools.launchllama.co'}[source]||new URL(outlets[source]).hostname).replace(/^www\./,'')
 return u.protocol==='https:'&&u.hostname.replace(/^www\./,'')===domain&&!u.username&&!u.password&&!u.port&&u.pathname.length>1&&
   (!['BetaList','Product Radar','SEC Form C','Nick Launches','Launch Llama','ScrollLaunch','StartupBase'].includes(source)||
    {'BetaList':/^\/startups\/[^/]+\/?$/,'Product Radar':/^\/product\/[^/]+\/?$/,'SEC Form C':/^\/Archives\/edgar\/data\/\d+\/\d+\/[0-9-]+-index\.htm$/,'Nick Launches':/^\/products\/[^/]+\/?$/,'Launch Llama':/^\/products\/[^/]+\/?$/,'ScrollLaunch':/^\/products\/[^/]+\/?$/,'StartupBase':/^\/blog\/[^/]+\/?$/}[source].test(u.pathname))
 }catch{return false}
}
