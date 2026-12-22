let reports=[],painMode=0,painOnline=false,feedURLs={}
const painFields={kind:'Тип проблемы',competition:'Конкуренция',confidence:'Достоверность',channel:'Площадка'}
const visibleLabels=()=>page===3?Object.fromEntries(Object.entries({...labels,...painFields}).filter(([k])=>k!=='source')):labels
const painItems=()=>items.filter(x=>x.evidence)
const stamp=t=>new Date(t).toLocaleString('ru',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})
function digest(){
 const active=painItems().filter(x=>!x.stale).sort((a,b)=>score(b)-score(a)||b.date.localeCompare(a.date)).slice(0,3)
 return reports[0]?.top||active.map(x=>({id:x.id,score:score(x)}))
}
function painHeader(){
 const on=page===3
 $('#painBar').innerHTML=on?['Все темы','Подборка утра','Готовы платить','Разные площадки','История'].map((t,i)=>'<button data-pick="'+i+'" class="'+(painMode===i?'selected':'')+'">'+I(['layers','sparkles','wallet','globe','clock-3'][i])+t+'</button>').join(''):''
 $('#context').textContent=on?['Проблемы с двумя и более публикациями. Рейтинг учитывает давность и разнообразие источников.', 'Лучшие темы со свежими свидетельствами. В подборку могут вернуться ранее найденные проблемы.', 'Есть прямое заявление о готовности платить. Факт оплаты не подтверждён.', 'О похожей проблеме пишут как минимум на двух площадках.', 'История обзоров за последние 90 дней. Баллы зафиксированы на дату обзора.'][painMode]:''
}
function inFeed(x){
 if(page===1&&!fav.includes(x.url))return false
 if(page===1||page===4)return !segment||(segment===2)===!!x.evidence
 if(page===0)return !x.evidence&&(ideaCollection!=='today'||todayIdea(x))
 if(page!==3)return !x.evidence
 return !!x.evidence&&[true,digest().some(t=>t.id===x.id),x.paid>0,x.sources>1,false][painMode]
}
function archive(){
 return (reports.length?reports:[{day:'2026-12-20',added:painItems().flatMap(g=>g.evidence).length,top:digest()}]).map(r=>'<section class="panel"><div class="row"><strong>'+date(r.day)+'</strong><span class="tag">Новых публикаций · '+r.added+'</span></div>'+r.top.map(t=>{const i=items.findIndex(x=>x.id===t.id);return i<0?'':'<button class="notice" data-detail="'+i+'"><span class="rating" style="--pct:'+t.score+'%"><b>'+t.score+'</b></span>'+esc(items[i].name)+'</button>'}).join('')+'</section>').join('')
}
function proof(e){
 const apple=e.source==='App Store'?new URL(e.url):null
 const review=apple?.searchParams.get('reviewId')
 const feed=apple?'https://itunes.apple.com/'+apple.pathname.split('/')[1]+'/rss/customerreviews/id='+apple.pathname.split('/').pop().slice(2)+'/sortby=mostrecent/json':''
 return `<section class="proof"><a target="_blank" rel="noopener noreferrer" href="${esc(e.url)}">${esc(e.source)} · ${esc(e.product)}</a><small>${date(e.date)}</small><p>${esc(e.summary)}</p><q>${esc(e.quote)}</q>${apple?'<a class="review" target="_blank" rel="noreferrer" href="'+esc(feed)+'">Лента Apple · ID '+esc(review)+'</a>':''}${e.paid?'<b>Заявлена готовность платить</b>':''}</section>`
}
const methodology='<p>До 25 баллов за повторы (7 за публикацию), до 20 за разнообразие (по 6 за площадку и по 4 за продукт, максимум два каждого вида). За прямое намерение платить — 20 за последний год или 8 за более раннее. Свежесть даёт 15, 10, 5 или 0 баллов за сроки до 90, 365, 730 дней или больше. За доступность MVP — 10 при бюджете до $100 и сроке до трёх недель, 6 до $300 и шести недель, иначе 2. За последствия для пользователя даём от 0 до 5, за низкую, среднюю или высокую конкуренцию — 3, 2 или 1. За конкретный способ адаптации — 2. При отсутствии оценки последствий или адаптации баллы за них не начисляются.</p><p>Высокая достоверность проблемы требует трёх публикаций на двух площадках и двух сообщений за год. Если последнее старше года, достоверность низкая. В остальных случаях — средняя. Число публикаций не равно числу покупателей. Ни выручка, ни объём рынка по этим данным не известны.</p>'
function painDetail(x,i){
 modal(x.name,`<div class="row tags">${rating(x)}<span class="tag">${esc(x.kind)}</span><span class="tag gray">${x.confidence} достоверность</span></div>
 ${smartActions(i)}${regionNote(x)}<h3>Что беспокоит людей</h3><p>${esc(x.problem)}</p>
 <div class="callout"><small>Идея продукта · гипотеза</small><h3>${esc(x.product)}</h3><p>Для кого — ${esc(x.audience)}.</p>
 <div class="buttons"><button class="btn primary" data-plan="${i}">${I('list-checks')}План запуска</button><button class="btn" data-fav="${i}">${fav.includes(x.url)?'Убрать':'Сохранить'}</button><button class="btn" data-cmp="${i}">${cmp.includes(x.url)?'Не сравнивать':'Сравнить'}</button></div></div>
 <h3>Свидетельства спроса · ${x.evidence.length}</h3>
 <p>${x.paid?'Прямых заявлений о готовности платить — '+x.paid+'. Оплата не подтверждена.':'Прямых свидетельств готовности платить в этих публикациях нет.'} ${x.stale?'Все обращения старше года. Проверьте текущие версии.':''}</p>
 ${[...x.evidence].sort((a,b)=>b.date.localeCompare(a.date)).map(proof).join('')}
 <small>Даты относятся к публикациям. Для отзывов App Store указана дата обновления. Если магазин откроет общий список, сверьте фрагмент по ID в ленте Apple. Старые отзывы могут исчезать из неё. Отзывы отражают опыт авторов.</small>
 <h3>Конкуренция · ${x.competition.toLowerCase()} по оценке</h3><p>${esc(x.rivals)}</p>
 <h3>Оценка MVP · ${cost(x)} · ${weeks(x)}</h3><p>Первый шаг — ${esc(x.mvp)}. Сложность — ${level(x).toLowerCase()}. Для одного разработчика с ИИ предлагается ${esc(x.ai)}.</p>
 <small>Бюджет на инструменты и инфраструктуру, без оплаты своего труда. Срок и затраты ориентировочные.</small>
 <h3>Монетизация · гипотеза</h3><p>${esc(priced(x.money))}</p><h3>Как проверить оплатой</h3><p>${esc(x.test)}</p>
 <details><summary>Рейтинг ${score(x)}/100 · из чего он состоит</summary><p>${['Повторы','Разнообразие','Готовность платить','Свежесть','Доступность','Последствия','Конкуренция','Адаптация'].slice(0,x.parts.length).map((t,j)=>t+' — '+x.parts[j]).join(' · ')}</p>${priced(methodology)}</details>`)
}
function feedStatus(){
 const r=reports[0]
 modal('Источники Pain Radar',r?'<p>'+stamp(r.time)+' · '+r.total+' уникальных публикаций до отбора. Добавлено за день — '+r.added+'.</p>'+Object.entries(r.status).map(([k,v])=>'<div class="notice"><a target="_blank" rel="noreferrer" href="'+esc(feedURLs[k])+'">'+esc(k)+' · '+esc(new URL(feedURLs[k]).hostname)+(r.recovered?.includes(k)?' (резерв)':'')+'</a><b>'+esc(v)+'</b></div>').join(''):'<p>Источники стартовой подборки доступны в разборах. Подробный отчёт появится после сканирования.</p>')
}
