let reports=[],painMode=0,painOnline=false,feedURLs={}
const painFields={kind:'Тип проблемы',competition:'Конкуренция',confidence:'Достоверность',channel:'Площадка'}
const visibleLabels=()=>page===3?{...painFields,category:'Категория',cost:labels.cost,weeks:labels.weeks,score:labels.score}:labels
const painItems=()=>items.filter(x=>x.evidence)
const stamp=t=>new Date(t).toLocaleString('ru',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})
function digest(){
 const active=painItems().filter(x=>!x.stale).sort((a,b)=>score(b)-score(a)||b.date.localeCompare(a.date)).slice(0,3)
 return reports[0]?.top||active.map(x=>({id:x.id,score:score(x)}))
}
function painHeader(){
 const on=page===3
 document.body.classList.toggle('pain',on)
 $('#find input').placeholder=on?'Поиск проблем, сервисов и отзывов':'Поиск идей и стартапов'
 const group=painItems(),ev=group.flatMap(g=>g.evidence)
 const size=items.length-group.length
 $('#stats').innerHTML=(on?[['layers',group.length,'Темы'],['messages-square',ev.length,'Публикации'],['globe',new Set(ev.map(e=>e.source)).size,'Площадки']]:[['layers',size,'в ленте'],['sparkles',items.filter(x=>!x.evidence&&score(x)>=threshold).length,'от '+threshold+' баллов'],['globe',new Set(items.filter(x=>!x.evidence).map(x=>x.source)).size,'источника']]).map(([k,n,t])=>'<span>'+I(k)+(on?t+' <b>'+n+'</b>':'<b>'+n+'</b> '+t)+'</span>').join('')
 $('#painBar').innerHTML=on?['Все темы','Подборка утра','Готовы платить','Разные площадки','История'].map((t,i)=>'<button data-pick="'+i+'" class="'+(painMode===i?'selected':'')+'">'+I(['layers','sparkles','wallet','globe','clock-3'][i])+t+'</button>').join(''):''
 if(on)$('#live').textContent=reports.length?'Обзор за '+stamp(reports[0].time)+(painOnline?'':' · офлайн'):painOnline?'Стартовая подборка · 20 дек. 2026':'Сохранённая подборка · 20 дек. 2026'
 $('#context').textContent=on?['Проблемы с двумя и более публикациями. Рейтинг учитывает давность и разнообразие источников.', 'Лучшие темы со свежими свидетельствами. В подборку могут вернуться ранее найденные проблемы.', 'Есть прямое заявление о готовности платить. Факт оплаты не подтверждён.', 'О похожей проблеме пишут как минимум на двух площадках.', 'История обзоров за последние 90 дней. Баллы зафиксированы на дату обзора.'][painMode]:''
 $('#tools').style.display=page===2||on&&painMode===4?'none':'flex'
}
function inFeed(x){
 if(page===1)return fav.includes(x.url)
 if(page!==3)return !x.evidence
 return !!x.evidence&&[true,digest().some(t=>t.id===x.id),x.paid>0,x.sources>1,false][painMode]
}
function painCard(x){
 const i=items.indexOf(x)
 return `<article data-detail="${i}" class="painCard">
 <div class="row">${tile(x)}<div class="kind">${esc(x.kind)}</div><div class="space"></div>${rating(x)}${btn('bookmark','fav',i,'save '+(fav.includes(x.url)?'active':''),'Избранное')}</div>
 <h2><button data-detail="${i}">${esc(x.name)}</button></h2>
 <p>${esc(x.problem)}</p>
 <div class="signals"><div class="row">${I('messages-square')}Публикации · ${x.evidence.length}<div class="space"></div><span>Площадки · ${x.sources}</span></div>
 <div class="logos">${[...new Set(x.evidence.map(e=>e.source))].map(esc).join(' · ')}</div><div class="row">${I('activity')}Достоверность<div class="space"></div><b class="trust${x.confidence}">${x.confidence}</b></div></div>
 <div class="row tags"><span class="tag">${x.paid?'Есть намерение платить':x.stale?'Нужна перепроверка':esc(x.category)}</span><span class="tag gray">${I('clock-3')}${weeks(x)}</span><span class="tag gray">${I('wallet')}${cost(x)}</span></div>
 <div class="meta"><button data-detail="${i}">Разбор и источники</button><time>${date(x.date)}</time>${btn('git-compare-arrows','cmp',i,'cmp '+(cmp.includes(x.url)?'active':''),'Сравнение')}</div></article>`
}
function archive(){
 return (reports.length?reports:[{day:'2026-12-20',added:painItems().flatMap(g=>g.evidence).length,top:digest()}]).map(r=>'<section class="panel"><div class="row"><strong>'+date(r.day)+'</strong><span class="tag">Новых публикаций · '+r.added+'</span></div>'+r.top.map(t=>{const i=items.findIndex(x=>x.id===t.id);return i<0?'':'<button class="notice" data-detail="'+i+'"><span class="rating">'+t.score+'</span>'+esc(items[i].name)+'</button>'}).join('')+'</section>').join('')
}
function proof(e){
 const apple=e.source==='App Store'?new URL(e.url):null
 const review=apple?.searchParams.get('reviewId')
 const feed=apple?'https://itunes.apple.com/'+apple.pathname.split('/')[1]+'/rss/customerreviews/id='+apple.pathname.split('/').pop().slice(2)+'/sortby=mostrecent/json':''
 return `<section class="proof"><a target="_blank" rel="noopener noreferrer" href="${esc(e.url)}">${esc(e.source)} · ${esc(e.product)}</a><small>${date(e.date)}</small><p>${esc(e.summary)}</p><q>${esc(e.quote)}</q>${apple?'<a class="review" target="_blank" rel="noreferrer" href="'+esc(feed)+'">Лента Apple · ID '+esc(review)+'</a>':''}${e.paid?'<b>Заявлена готовность платить</b>':''}</section>`
}
const methodology='<p>До 25 баллов за повторы (7 за публикацию), до 30 за разнообразие (по 10 за площадку и по 5 за продукт, максимум два каждого вида). За прямое намерение платить — 20 за последний год или 8 за более раннее. Свежесть даёт 15, 10, 5 или 0 баллов за сроки до 90, 365, 730 дней или больше. За доступность MVP — 10 при бюджете до $100 и сроке до трёх недель, 6 до $300 и шести недель, иначе 2.</p><p>Высокая достоверность проблемы требует трёх публикаций на двух площадках и двух сообщений за год. Если последнее старше года, достоверность низкая. В остальных случаях — средняя. Число публикаций не равно числу покупателей. Ни выручка, ни объём рынка по этим данным не известны.</p>'
function painDetail(x,i){
 modal(x.name,`<div class="row tags">${rating(x)}<span class="tag">${esc(x.kind)}</span><span class="tag gray">${x.confidence} достоверность</span></div>
 <h3>Что беспокоит людей</h3><p>${esc(x.problem)}</p>
 <div class="callout"><small>Идея продукта · гипотеза</small><h3>${esc(x.product)}</h3><p>Для кого — ${esc(x.audience)}.</p>
 <div class="buttons"><button class="btn primary" data-plan="${i}">${I('list-checks')}План запуска</button><button class="btn" data-fav="${i}">${fav.includes(x.url)?'Убрать':'Сохранить'}</button><button class="btn" data-cmp="${i}">${cmp.includes(x.url)?'Не сравнивать':'Сравнить'}</button></div></div>
 <h3>Свидетельства спроса · ${x.evidence.length}</h3>
 <p>${x.paid?'Прямых заявлений о готовности платить — '+x.paid+'. Оплата не подтверждена.':'Прямых свидетельств готовности платить в этих публикациях нет.'} ${x.stale?'Все обращения старше года. Проверьте текущие версии.':''}</p>
 ${[...x.evidence].sort((a,b)=>b.date.localeCompare(a.date)).map(proof).join('')}
 <small>Даты относятся к публикациям. Для отзывов App Store указана дата обновления. Если магазин откроет общий список, сверьте фрагмент по ID в ленте Apple. Старые отзывы могут исчезать из неё. Отзывы отражают опыт авторов.</small>
 <h3>Конкуренция · ${x.competition.toLowerCase()} по оценке</h3><p>${esc(x.rivals)}</p>
 <h3>Оценка MVP · ${cost(x)} · ${weeks(x)}</h3><p>Первый шаг — ${esc(x.mvp)}. Сложность — ${level(x).toLowerCase()}. Для одного разработчика с ИИ предлагается ${esc(x.ai)}.</p>
 <small>Бюджет на инструменты и инфраструктуру, без оплаты своего труда. Срок и затраты ориентировочные.</small>
 <h3>Монетизация · гипотеза</h3><p>${esc(x.money)}</p><h3>Как проверить оплатой</h3><p>${esc(x.test)}</p>
 <details><summary>Рейтинг ${score(x)}/100 · из чего он состоит</summary><p>${['Повторы','Разнообразие','Готовность платить','Свежесть','Доступность'].map((t,j)=>t+' — '+x.parts[j]).join(' · ')}</p>${methodology}</details>`)
}
function feedStatus(){
 const r=reports[0]
 modal('Источники Pain Radar',r?'<p>'+stamp(r.time)+' · '+r.total+' уникальных публикаций до отбора. Добавлено за день — '+r.added+'.</p>'+Object.entries(r.status).map(([k,v])=>'<div class="notice"><a target="_blank" rel="noreferrer" href="'+esc(feedURLs[k])+'">'+esc(k)+' · '+esc(new URL(feedURLs[k]).hostname)+(r.recovered?.includes(k)?' (резерв)':'')+'</a><b>'+esc(v)+'</b></div>').join(''):'<p>Источники стартовой подборки доступны в разборах. Подробный отчёт появится после сканирования.</p>')
}
