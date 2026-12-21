// Fixed query panels. Keep query identity across runs and use complete UTC months.
export const panels=[
 ['AI agent','ИИ-агенты','агент.*ии|ии-агент|расходов на ии','Проверка действий агента перед списанием средств'],
 ['note taking','Цифровые заметки','заметок|заметки|базы заметок|Notion|Evernote|Obsidian','Локальный архив с поиском без подписки'],
 ['PDF','Обработка PDF','pdf|документов для ии','Контроль качества документов перед отправкой'],
 ['calendar','Календари и запись','календар|планировщик|онлайн-запись','Проверка пересечений между календарями и бронями'],
 ['personal finance','Личные финансы','двоятся|сверка доходов|Rocket Money|YNAB','Поиск дублей до импорта банковских операций'],
 ['text to speech','Синтез речи','голосовой помощник','Озвучка коротких инструкций для сотрудников'],
 ['robotics','Роботизация','робота|робототех','Общий журнал обслуживания парка роботов'],
 ['logistics','Логистика','доставка на стройку|задержек грузов|логистика','Оповещения о риске срыва отгрузки'],
 ['education','Образование','обучение|образование|репетитор|онлайн-школ','Аудит обратной связи на курсе'],
 ['travel','Поездки и бронирование','туры|туризм|между пересадками|возврат за бронь|Booking|Airbnb','Сопровождение возвратов для небольших турфирм'],
 ['cycling','Велоспорт','Strava|тренировок','Разовый пакет маршрутов на день соревнований'],
 ['construction','Строительство','стройку|строительство','Диспетчер разгрузки для одной стройплощадки']
]
export function periodList(now,n=6){
 const d=new Date(now)
 return Array.from({length:n},(_,i)=>new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()-n+i,1)).toISOString().slice(0,7))
}
export function hnUrl(q,month,tag='story'){
 const d=new Date(month+'-01T00:00:00Z'),start=d.getTime()/1000
 const end=d.setUTCMonth(d.getUTCMonth()+1)/1000
 return 'https://hn.algolia.com/api/v1/search_by_date?query='+encodeURIComponent('"'+q+'"')+'&tags='+(tag==='intent'?'ask_hn':tag)+'&numericFilters=created_at_i%3E%3D'+start+'%2Ccreated_at_i%3C'+end+'&hitsPerPage='+(tag==='intent'?100:1)
}

// A stage describes discussion on HN, never market revenue or purchase volume.
export function classifySeries(values){
 const missing={stage:'Мало данных',delta:null}
 if(values.length!==6||!values.every(n=>Number.isSafeInteger(n)&&n>=0))return missing
 const [a,b,c,d,e,f]=values,first=a+b+c,last=d+e+f
 if(first+last<24||values.filter(Boolean).length<3)return missing
 if(first<=3&&last>=21&&d>0&&e>=d&&f>=e)return {stage:'Зарождение',delta:null}
 if(first<12)return missing
 const raw=100*(last-first)/first,delta=Math.round(raw)
 const sustained=[d-a,e-b,f-c]
 const stage=raw>=25&&sustained.filter(n=>n>0).length>=2?'Рост':
  raw<=-25&&sustained.filter(n=>n<0).length>=2?'Спад':
  Math.abs(raw)<=15&&Math.max(...values)<=Math.min(...values)*2?'Зрелость':'Неясно'
 return {stage,delta}
}
export function trendSummary(panel,series,months,items,fit){
 const [q,name,pattern,concept]=panel
 const samples=series.filter(r=>r.q===q)
 const values=t=>months.map(m=>samples.find(r=>r.tag===t&&r.month===m)?.n??null)
 const intent=values('intent'),stories=values('story'),ask=values('ask_hn'),launch=values('show_hn')
 const {stage,delta}=classifySeries(stories)
 const re=new RegExp(pattern,'iu')
 const links=items.filter(x=>re.test([x.name,x.category,x.title,...(x.evidence||[]).map(e=>e.product)].join(' '))).sort((a,b)=>fit(b)-fit(a))
 const proof=[...new Map(links.flatMap(x=>x.evidence||[]).map(e=>[e.url,e])).values()]
 const recent=proof.filter(e=>months.slice(-3).includes(e.date.slice(0,7)))
 const paid=recent.filter(e=>e.paid).length
 const few=launch.slice(-3).every(n=>n!==null)&&launch.slice(-3).reduce((a,b)=>a+b,0)<=5
 const high=links.some(x=>x.competition==='Высокая')
 const niche=few&&!high&&(recent.length>=2||intent.slice(-3).every(n=>n!==null)&&intent.slice(-3).reduce((a,b)=>a+b,0)>=2)
 const rating=links.length?Math.min(100,Math.round(.6*fit(links[0]))+
  ({'Рост':18,'Зарождение':14,'Зрелость':8}[stage]||0)+Math.min(12,recent.length*3)+(paid?6:0)+(niche?4:0)):null
 const intentRefs=samples.filter(r=>r.tag==='intent'&&months.includes(r.month)).flatMap(r=>r.refs)
 return {intentRefs,name,q,concept,links,months,stories,intent,ask,launch,stage,delta,proof,paid,niche,high,rating}
}
export function discoverTerms(events){
 const pairs=new Map()
 for(const e of events.filter(e=>e.kind==='launch')){
  const words=e.title.toLowerCase().match(/[a-z][a-z0-9-]+/g)||[]
  for(let i=1;i<words.length;i++){
   const phrase=words.slice(i-1,i+1).join(' ')
   if(phrase.length>70||/\b(a|is|it|with|for|your|all|to|the|of|you|and|my|in|by|on|at|that|from|this|into|built|open-source|an|are|using|how)\b/.test(phrase))continue
   if(!pairs.has(phrase))pairs.set(phrase,new Set())
   pairs.get(phrase).add(e.title.toLowerCase())
  }
 }
 return [...pairs].filter(([,s])=>s.size>=2).sort((a,b)=>b[1].size-a[1].size).map(([k])=>k)
}
export function watchMatch(w,e){
 if(w.url&&e.card===w.url)return true
 const text=' '+normMarket([e.product,e.title,e.subject,e.category,e.source].filter(Boolean).join(' '))+' '
 return [w.name,...w.aliases].some(term=>normMarket(term)&&text.includes(' '+normMarket(term)+' '))
}
export const normMarket=x=>x.toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim()
export function priceDiff(before,after,format=v=>v){
 const list=arr=>[...new Set(arr.map(([k])=>k))].map(k=>[k,arr.filter(([label])=>label===k).map(([,v])=>v).sort().join(' / ')])
 const a=new Map(list(before)),b=new Map(list(after))
 const display=values=>values?values.split(' / ').map(format).join(' / '):'нет в списке'
 return [...new Set([...a.keys(),...b.keys()])].filter(k=>a.get(k)!==b.get(k)).map(k=>k+' · '+display(a.get(k))+' → '+display(b.get(k)))
}
