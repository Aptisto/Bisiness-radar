const routes=['business','saved','compare','pain','','settings','lab','fusion','trends','monitor']
const names=new Intl.DisplayNames('ru',{type:'region'})
const countryName=c=>({kr:'Южная Корея',us:'США'})[c]||names.of(c.toUpperCase())
const unique=arr=>[...new Set(arr)]
const countryCodes=x=>unique([x.country,...(x.evidence||[]).map(e=>e.url.match(/^https:\/\/apps\.apple\.com\/([a-z]{2})\//)?.[1])].filter(Boolean))
const levels=['Высокая','Средняя','Низкая']
const solo=x=>x.weeks<=3&&x.cost<=100?levels[0]:x.weeks<=5?levels[1]:levels[2]
const competition=x=>x.competition||'Нет оценки'
const countriesFor=x=>countryCodes(x).map(countryName)
const ageDays=x=>Math.max(0,Math.floor((Date.now()-Date.parse(x.date))/86400000))
const charts=x=>{
 const base=x.parts.slice(0,4).reduce((a,b)=>a+b,0)
 const age=ageDays(x)
 return {'Задача, затраты, ИИ и ниша':Math.round(base*.65),'Свежесть':age<=30?10:age<=90?8:age<=365?5:1,'Основание':x.source==='Find a Tender'?7:parseInt(x.signal)>0?4:2,'Конкуренция':({'Низкая':7,'Средняя':5,'Высокая':2})[x.competition]||1,'Адаптация':x.transfer?8:2}
}
const score=x=>x.evidence?x.parts.reduce((a,b)=>a+b):Object.values(charts(x)).reduce((a,b)=>a+b)
const readRoute=()=>Math.max(0,routes.indexOf(location.hash.slice(1)))
let segment=0
const guide='<p>Рейтинг идей — оценка для отбора. До 65 баллов даёт сумма четырёх редакционных оценок с весом 0,65. Учитываем масштаб задачи, стоимость первой версии, доступность разработки с ИИ и качество альтернатив. Свежесть даёт до 10, конкуренция до 7, конкретный план адаптации до 8. За основание начисляем 2 за публикацию, 4 при наличии реакций, 7 за запрос на закупку. Остальные 3 балла зарезервированы для подтверждённой оплаты продукта. Без неё максимум 97.</p><p>Бюджет не включает собственную работу. Оценка самостоятельной реализации высокая при сроке до 3 недель и бюджете до $100, средняя до 5 недель, далее низкая. Для старых карточек без оценки конкуренции применяется минимальный балл.</p>'
function theme(mode){
 document.documentElement.dataset.theme=mode
 $('meta[name=theme-color]').content=mode==='light'?'#f4f7fa':'#090e15'
 $('#theme').innerHTML=I(mode==='dark'?'sun':'moon')
 draw()
}
function locationFields(x){
 const list=countriesFor(x)
 return {country:list.length?list:['Не указана'],region:countryCodes(x).length?unique(countryCodes(x).map(regionFor)):['Без привязки'],category:[x.category],competition:[competition(x)],solo:[solo(x)],source:[x.source],channel:unique((x.evidence||[]).map(e=>e.source)),kind:[x.kind],confidence:[x.confidence]}
}
function regionNote(x){
 let c=countriesFor(x)
 return '<div class="facts"><div><small>'+(x.evidence?'Витрина отзывов':'Рынок публикации')+'</small><strong>'+esc(c.join(', ')||'Не указан')+'</strong></div><div><small>Самостоятельно с ИИ</small><strong>'+solo(x)+'</strong></div><div><small>Конкуренция</small><strong>'+esc(competition(x))+'</strong></div></div>'+(x.transfer?'<h3>Как адаптировать</h3><p>'+esc(x.transfer)+'</p>':'')
}
function stats(){
 const channels=reports[0]?.status||{},counts=scan?.counts||{}
 const good=Object.keys(channels).filter(k=>Number(channels[k])>0)
 const checked=unique([...items.flatMap(countryCodes),...good.filter(k=>k.startsWith('geo-')).map(k=>k.slice(4))]).sort()
 const outlets=unique([...good.map(k=>feedURLs[k]?new URL(feedURLs[k]).hostname.replace(/^www\./,''):k),...Object.keys(counts).filter(k=>Number(counts[k])>0).map(k=>k==='GitHub'?'api.github.com':k==='Hacker News'?'hn.algolia.com':k)])
 const total=(reports[0]?.total||0)+Object.values(counts).reduce((s,n)=>s+(Number(n)||0),0)
 const fields=unique(items.map(x=>x.category))
 return {channels,counts,checked,fields,total,outlets,summary:[['earth',checked.length,'Страны'],['database',outlets.length||'—','Источники'],['layers',fields.length,'Отрасли'],['file-text',total?total.toLocaleString('ru'):'—','Материалы']]}
}
function coverage(){
 const {checked,fields,channels,counts,total}=stats()
 const list=Object.entries(territories).map(([name,codes])=>{
  const c=codes.split(' ').filter(k=>checked.includes(k))
  return '<div class="geo"><b>'+name+'</b><span>'+c.map(countryName).join(', ')+'</span><span class="bars" aria-label="Стран в выборке"><i style="width:'+100*c.length/6+'%"></i></span></div>'
 }).join('')
 const rows=o=>Object.entries(o).map(([k,n])=>'<div class="notice">'+esc(k.startsWith('geo-')?countryName(k.slice(4))+' · '+markets[k.slice(4)]:feedURLs[k]?new URL(feedURLs[k]).hostname+' · '+k:k)+'<b>'+esc(n)+'</b></div>').join('')
 modal('Глобальный охват','<p>Шкала показывает число стран в выборке региона от 0 до 6. Показаны страны из разборов и доступные витрины App Store. Витрина не определяет гражданство автора. Регион издания сам по себе не определяет рынок идеи.</p>'+list+'<h3>Отрасли и направления · '+fields.length+'</h3><p>'+esc(fields.sort().join(' · '))+'</p><h3>Последние проверки · '+total+'</h3><p>Сумма материалов после удаления повторов внутри каждого радара. Площадки с несколькими лентами считаются один раз.</p><details><summary>Business Radar · '+(scan?stamp(scan.time):'нет отчёта')+'</summary>'+rows(counts)+'</details><details><summary>Pain Radar · '+(reports.length?stamp(reports[0].time):'нет отчёта')+'</summary>'+rows(channels)+'</details>')
}
function settings(){
 const dark=document.documentElement.dataset.theme==='dark'
 return '<section class="panel prefs"><h2>Персонализация</h2><div class="buttons">'+aiButtons+labEntry+marketTabs+'</div><button class="notice" data-library>История исследований</button><h2>Оформление</h2><div class="choice">'+['dark','light'].map((m,i)=>'<button data-color="'+m+'" class="'+(dark===!i?'active':'')+'">'+I(i?'sun':'moon')+(i?'Светлая':'Тёмная')+'</button>').join('')+'</div><h2>Уведомления</h2><label>Рейтинг от '+options('threshold',[70,75,80,85,90,95],threshold)+'</label><p>Порог для колокольчика на этом устройстве. Утренний обзор запланирован на 09:00 по Москве.</p><button class="btn primary" data-pref>Сохранить</button></section><section class="panel prefs"><h2>Данные приложения</h2><p>Избранное, сравнения и планы сохраняются в этом браузере.</p><button class="notice" data-coverage>'+I('earth')+'География и источники</button><button class="notice" data-reload>'+I('refresh-cw')+'Загрузить обновления</button><button class="notice" data-help>'+I('circle-help')+'Методика оценки</button><small>Business Radar · '+esc(appVersion)+'</small></section>'+currencyPanel()+portfolioPanel+installSection()
}
function heading(){
 const home=page===4
 document.body.dataset.page=page
 document.title=titles[page]+' · Business Radar'
 $('#heading').innerHTML='<h2>'+['Бизнес-идеи','Избранное','Сравнение','Проблемы и спрос','Лучшие возможности','Настройки'][page]+'</h2><div class="space"></div>'+(page===5?'':'<button class="compare" data-page="'+(page===2?4:2)+'">'+I(page===2?'house':'git-compare-arrows')+(page===2?'На главную':'Сравнить'+(cmp.length?' · '+cmp.length:''))+'</button>')
 $('#segments').innerHTML=home||page===1?['Все','Бизнес-идеи','Проблемы'].map((l,i)=>'<button class="'+(segment===i?'active':'')+'" data-segment="'+i+'">'+l+'</button>').join(''):''
 $('#stats').innerHTML=stats().summary.map(([k,n,l])=>'<span>'+I(k)+'<b>'+n+'</b><small>'+l+'</small></span>').join('')
 $('#live').textContent=home?new Date().toLocaleDateString('ru',{weekday:'long',day:'numeric',month:'long'}):page===3?'Анализ обращений':'Глобальный поиск'
 if(home)$('#live').innerHTML='<i></i>'+esc($('#live').textContent)
 $('#find input').placeholder='Поиск идей, стран и отраслей'
 $('#tools').hidden=page===5||page===2||page===3&&painMode===4
 $('#hero').hidden=[1,2,5].includes(page)
 $('#filter').classList.toggle('active',!!Object.keys(filters).length)
 $('#grid').className=page===5?'preferences':mode?'list':''
}
const accents={'Бытовые услуги':['sparkles',0],'Строительство':['hard-hat',3],'Образование':['graduation-cap',2],'Транспорт':['car',1],'Производство':['factory',3],'Туризм':['route',4],'Общепит':['chef-hat',3],'Логистика':['truck',1],'Торговля':['shopping-bag',2],'Финансы':['wallet',0],'Документы':['scan-text',1],'Интеграции':['calendar-check',2]}
function tile(x){
 const [icon,n]=accents[x.category]||[paths[x.icon],(x.icon+1)%5]
 return '<span class="tile t'+n+'">'+I(icon)+'</span>'
}
function rating(x){
 const n=score(x)
 return '<span class="rating" style="--pct:'+n+'%" title="Рейтинг '+n+' из 100"><b>'+n+'</b></span>'
}
function card(x){
 const i=items.indexOf(x),pain=!!x.evidence
 const country=countriesFor(x)
 const label=pain?'Pain Radar':'Business Radar'
 return `<article data-detail="${i}" class="${pain?'painCard':''}">
 <div class="row lead">${tile(x)}<div class="eyebrow ${pain?'violet':''}">${label}<small>${esc(x.category)}</small></div><div class="space"></div>${rating(x)}${btn('bookmark','fav',i,'save '+(fav.includes(x.url)?'active':''),'Избранное')}</div>
 <div class="overview"><h2><button data-detail="${i}">${esc(x.name)}</button></h2><p>${esc(x.problem)}</p></div>
 ${pain?'<div class="signal">'+I('activity')+'Публикации · '+x.evidence.length+'<span>'+x.confidence+' достоверность</span></div>':''}
 <div class="tags row"><span>${I('wallet')}${cost(x)}</span><span>${I('clock-3')}${weeks(x)}</span><span>${I('sparkles')}ИИ · ${solo(x).toLowerCase()}</span></div>
 <div class="lens"><button data-insight="${i}">${I('chart-pie')}Подходит мне · ${matchScore(x)}</button><button data-research="${i}">${I('sparkles')}AI Analyst</button></div>
 <div class="meta">${country.length?I('map-pin')+esc(country[0])+(country.length>1?' +'+(country.length-1):''):I('globe')+'Без региона'}<em>·</em>${pain?'<button data-detail="'+i+'">Источники</button>':source(x)}${btn('git-compare-arrows','cmp',i,'cmp '+(cmp.includes(x.url)?'active':''),'Сравнение')}</div></article>`
}
function openFilter(){
 const controls=Object.entries(visibleLabels()).map(([k,t])=>{
 const values={cost:currency==='RUB'?[3000,5000,10000,15000,25000,50000]:[30,50,100,200,300,500].map(dollars),weeks:[1,2,3,4,6],score:[50,60,70,75,80,85,90]}[k]||unique(items.filter(inFeed).flatMap(x=>locationFields(x)[k]||[]).filter(Boolean)).sort()
 return '<label>'+t+options(k,['Все',...values],filters[k])+'</label>'
 }).join('')
 modal('Фильтры','<div class="filterFields">'+controls+'</div><div class="buttons"><button class="btn primary" data-apply>Применить</button><button class="btn" data-reset>Сбросить</button></div>')
}
