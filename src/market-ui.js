let marketData=null,marketError=false,watching=read('watching',[]),selectedWatch=0,trendFilter='Все',trendOrder='Рейтинг',eventFilter='Все',trendRows=[]
const marketTabs='<button class="btn" data-desk="8">'+I('trending-up')+'Trend Radar</button><button class="btn" data-desk="9">'+I('radar')+'Market Monitor</button>'
const portfolioPanel='<section class="panel prefs"><h2>Личный архив</h2><p>Профиль, избранное, проекты, финансовые сценарии, исследования, история оценок и наблюдения. JSON содержит личные данные, храните его в безопасном месте.</p><div class="buttons"><button class="btn fit" data-export-all>'+I('download')+'Экспорт</button><button class="btn" data-restore-all>'+I('upload')+'Восстановить</button></div><input hidden type="file" accept=".json,application/json" id="restoreFile"></section>'
function downloadPortfolio(){
 const url=URL.createObjectURL(new Blob([JSON.stringify(exportPortfolio(localStorage,currency,reprice))],{type:'application/json'}))
 const a=document.createElement('a')
 a.href=url;a.download='Business-Radar-'+dayKey()+'.json';a.click()
 setTimeout(()=>URL.revokeObjectURL(url),2000)
}
async function loadPortfolio(file){
 if(!file)return
 try{
  if(file.size>10000000)throw Error()
  const data=portfolioData(await file.text())
  if(!await confirmAction('Восстановить личный архив?','Личные данные на этом устройстве будут заменены. В архиве проектов — '+data.projects.length+', исследований — '+data.research.length+', наблюдений — '+data.watching.length+'. Перед заменой будет скачана текущая копия.','Заменить'))return
  downloadPortfolio()
  restorePortfolio(localStorage,data)
  location.reload()
 }catch{notify('Архив повреждён, несовместим или не хватает места')}
}
function marketEvents(){
 if(watchPool)return watchPool
 const rows=items.flatMap(x=>(x.evidence||[x]).map(e=>({
  key:'card:'+e.url,card:x.url,source:e.source,url:e.url,date:e.date,product:e.product||'',subject:x.name,category:x.category,
  kind:x.evidence?'pain':'idea',title:x.evidence?e.summary:x.name+' · '+x.ru,original:x.title
 })))
 const byURL=new Set(rows.map(r=>r.url))
 const history=(marketData?.series||[]).filter(r=>r.tag==='story').map(r=>{
  const product=panels.find(p=>p[0]===r.q)?.[1]||r.q
  return {key:'monthly:'+r.q+':'+r.month,date:r.checked,source:'HN · '+r.q,product,title:'Публикации за '+r.month+' · '+r.n,kind:'monthly',url:hnUrl(r.q,r.month)}
 })
 return watchPool=[...rows,...history,...(marketData?.events||[]).filter(e=>e.kind!=='review'||!byURL.has(e.url))]
}
function watchEvents(w){
 return [...marketEvents().filter(e=>watchMatch(w,{...e,subject:[e.subject,e.original].join(' ')})),...w.notes.map((n,i)=>({...n,source:'Моя запись',key:'manual:'+i,product:w.name}))].sort((a,b)=>b.date.localeCompare(a.date))
}
const isAlert=(w,e)=>w.alert&&!w.seen.includes(e.key)&&!e.initial&&e.kind!=='manual'
const alertsFor=w=>watchEvents(w).filter(e=>isAlert(w,e))
function marketAlerts(){
 if(alertCache!==null&&alertCache!==undefined)return alertCache
 const unread=new Set(watching.flatMap(w=>alertsFor(w).map(e=>e.key)))
 return alertCache=unread.size
}
function marketBell(){
 const n=marketAlerts()
 return n?'<button class="notice" data-desk="9">'+I('radar')+'Market Monitor · новых событий '+n+'</button>':''
}
async function marketSync(){
 try{
  const res=await fetch(pagesBuild?'./market.json':'__PUBLIC_MARKET__',{cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(6000)})
  if(!res.ok)throw Error()
  const snapshot=await res.json()
  if(!snapshot.checked||!Array.isArray(snapshot.series)||!Array.isArray(snapshot.events)||!snapshot.events.every(e=>/^https:\/\/(apps\.apple\.com|news\.ycombinator\.com)\//.test(e.url)))throw Error()
  marketData=snapshot;marketError=false;watchPool=null;alertCache=null
 }catch{marketError=true}
}
const marketStatus=()=>'<small class="marketStatus">'+(marketError?'Обновление недоступно · ':'')+(marketData?'Последняя проверка · '+esc(marketData.checked):marketError?'Только данные радаров':'Загрузка истории…')+'</small>'
function panelRows(){
 if(!marketData)return []
 const extra=(marketData.extra||[]).filter(t=>/^[a-z0-9-]+ [a-z0-9-]+$/.test(t)).map(q=>{
  const dev=/agent|code|coding/.test(q)
  return [q,q,q+(dev?'|ии-агент|расходов на ии':''),'Пилот по теме «'+q+'» для одного сегмента']
 })
 const months=periodList(marketData.checked)
 return [...panels,...extra].map(panel=>trendSummary(panel,marketData.series,months,items,matchScore))
}
const trendColor=t=>['Рост','Зарождение'].includes(t.stage)?'up':t.stage==='Спад'?'down':''
const changeLabel=t=>t.delta===null?'':(t.delta>0?'+':'')+t.delta+'%'
const monthName=m=>new Date(m+'-01T00:00Z').toLocaleString('ru',{month:'short',timeZone:'UTC'}).replace('.','')
function trendChart(t,key,tag){
 const values=t[key],max=Math.max(1,...values)
 return '<div class="trendChart">'+values.map((n,i)=>{
  const m=t.months[i]
  return '<a rel="noopener noreferrer" target="_blank" title="'+m+' · '+(n??'нет замера')+'" href="'+esc(hnUrl(t.q,m,tag))+'"><b>'+(n??'—')+'</b><i style="height:'+Math.round((n||0)/max*52)+'px"></i><small>'+monthName(m)+'</small></a>'
 }).join('')+'</div>'
}
function trendCard(t,i){
 const n=t.stories.at(-1),state=trendColor(t)
 return '<section class="labBox trendCard '+state+'"><div class="trendTop"><span class="tag">'+t.stage+' '+changeLabel(t)+'</span><b>'+(t.rating===null?'Без оценки':t.rating+' / 100')+'</b></div><h2>'+esc(t.name)+'</h2><small>Публикации HN · '+(n??'нет замера')+' за '+monthName(t.months.at(-1))+'</small>'+
 trendChart(t,'stories','story')+'<p>'+(t.niche?'Мало запусков · проверить нишу':t.proof.length?'Свидетельства Pain Radar · '+t.proof.length:'Нет связанных жалоб в выборке')+'</p>'+
 '<div class="buttons"><button class="btn fit" data-trend="'+i+'">Разобрать '+I('arrow-right')+'</button><button class="btn" data-track-trend="'+i+'" title="Следить" aria-label="Следить за трендом">'+I('radar')+'</button></div></section>'
}
function trendView(){
 trendRows=panelRows().sort((a,b)=>trendOrder==='Рейтинг'?(b.rating??-1)-(a.rating??-1):(b.delta??-999)-(a.delta??-999))
 const filters=['Все','Рост','Зарождение','Зрелость','Спад','Проверить нишу','Новые темы']
 const q=normMarket($('#find input').value)
 const visible=trendRows.filter(t=>(!q||normMarket(t.q+' '+t.name).includes(q))&&(trendFilter==='Все'||t.stage===trendFilter||trendFilter==='Проверить нишу'&&t.niche||trendFilter==='Новые темы'&&marketData.extra.includes(t.q)))
 return '<div class="labTitle"><div>'+marketStatus()+'<h2>Trend Radar</h2></div><div class="buttons"><button class="btn" data-founder>'+I('circle-user-round')+(founder?'Мой профиль':'Пример профиля')+'</button><button class="btn" data-method>Методика</button></div></div>'+
 '<p class="marketCaption">Внимание к теме на Hacker News за шесть полных месяцев. Сравнение двух трёхмесячных периодов. Продажи и объём рынка неизвестны.</p>'+
 '<div class="marketFilters">'+options('trendFilter',filters,trendFilter)+options('trendOrder',['Рейтинг','Изменение'],trendOrder)+'</div><div class="trendGrid">'+
 (visible.map(t=>trendCard(t,trendRows.indexOf(t))).join('')||'<p class="labBox">'+(marketData?'Подходящих тем пока нет. Измените фильтр или поиск.':marketStatus())+'</p>')+'</div>'
}
const trendMethod='<p>Столбцы ведут к запросам HN за полные месяцы UTC. Вопросы Ask HN и запуски Show HN входят в публикации. Пропуски отмечены тире. Вопросы и запросы считаются по метке ask_hn и совпадениям ключевых фраз. Стадия описывает обсуждения в одном сообществе.</p><p>Нужно 6 месяцев, минимум 24 публикации и 3 активных месяца. Рост или спад — сдвиг сумм от 25% и совпадение направления хотя бы в двух парах месяцев. Зрелость — стабильность в пределах 15% при разбросе до двух раз. Зарождение — до 3 публикаций за первые три месяца и не менее 21 за следующие при устойчивой активности. При малой базе нет процентов.</p><p>Личный балл — до 60 за соответствие лучшей связанной карточки профилю, до 18 за стадию, до 12 за обращения, 6 за намерение платить, 4 за нишу. Для последних трёх факторов берём последние три полных месяца. Ниша требует до 5 публикаций Show HN, минимум 2 обращения либо 2 сигнала поиска решения или практики и отсутствие оценки высокой конкуренции. Реальный уровень конкуренции нужно проверить отдельно.</p><p>Новые темы — повторяющиеся пары слов из разных заголовков запусков за 14 дней. Вопросы, отзывы и заявления об оплате не подтверждают сделки.</p>'
function trendSources(t){
 const refs=t.months.flatMap((m,i)=>[['story','stories'],['ask_hn','ask'],['intent','intent'],['show_hn','launch']].filter(([,k])=>t[k][i]!==null).map(([tag,k])=>({source:'HN · '+tag,url:hnUrl(t.q,m,tag),date:m+'-01',summary:t.q+' · '+m+' · '+t[k][i]})))
 refs.push(...t.intentRefs.map(h=>({date:h.date,source:'Ask HN',url:'https://news.ycombinator.com/item?id='+h.id,summary:h.label})))
 return [{name:t.name,category:'История HN',refs},...t.links.map(labEvidence)]
}
function trendText(t){
 return t.name+' · '+t.months[0]+' — '+t.months.at(-1)+' · HN по месяцам '+t.stories.map(n=>n??'—').join(', ')+'. Стадия обсуждений — '+t.stage+' '+changeLabel(t)+'. Вопросы '+t.ask.map(n=>n??'—').join(', ')+'. Сигналы потребности '+t.intent.map(n=>n??'—').join(', ')+'. Запуски '+t.launch.map(n=>n??'—').join(', ')+'. Сигналы готовности платить в Pain Radar за три месяца — '+t.paid+'. Объём продаж неизвестен.'
}
function trendIdea(t){
 const x=t.links[0]
 if(!x)return
 const pair=fusionPairs(t.links,{mode:'match'},matchScore).find(p=>p.a===x||p.p===x)
 const h=pair?newConcept(pair,{mode:'match'},items):originalHypothesis(x)
 return {...h,origin:'Trend Radar',key:'trend:'+t.q+':'+h.key,name:pair?h.name:t.concept,rationale:trendText(t)+' Опорная задача — '+x.name+'. '+h.rationale+' Гипотеза требует проверки.',mvp:(pair?'':t.concept+'. Проверить один сценарий — ')+h.mvp,
 test:'Покажите прототип пяти представителям сегмента «'+h.audience+'». Сравните с текущим способом решения. Заранее задайте порог в один оплаченный пилот.'}
}
function trendDetail(i){
 const t=trendRows[i],h=trendIdea(t)
 const months=t.months.slice(-3)
 const older=marketData.series.filter(r=>r.q===t.q&&r.month<t.months[0]&&r.tag==='story')
 const demand=t.months.map(m=>t.proof.filter(e=>e.date.startsWith(m)))
 modal(t.name,'<div class="trendTop"><span class="tag">'+t.stage+' '+changeLabel(t)+'</span>'+marketStatus()+'</div><p>'+esc(trendText(t))+'</p>'+
 '<h3>Частота упоминаний</h3>'+trendChart(t,'stories','story')+'<h3>Публикации · Ask HN</h3>'+trendChart(t,'ask','ask')+'<h3>Запуски · Show HN</h3>'+trendChart(t,'launch','show_hn')+
 (older.length?'<details><summary>Архив упоминаний</summary>'+older.map(r=>'<p>'+source({url:hnUrl(r.q,r.month),source:r.month+' · '+r.n})+'</p>').join('')+'</details>':'')+
 '<h3>Сигналы потребности · Ask HN</h3>'+trendChart(t,'intent','intent')+
 '<small>Поиск решения, вопросы о практике и упоминания готовности платить по англоязычным фразам. Автоматический отбор, возможны ошибки.</small>'+
 (t.intentRefs.length?'<details><summary>Посмотреть совпадения · '+t.intentRefs.length+'</summary>'+t.intentRefs.map(r=>'<p>'+esc(r.date)+' · '+source({source:r.label,url:'https://news.ycombinator.com/item?id='+r.id})+'</p>').join('')+'</details>':'')+
 '<h3>Свидетельства потребностей</h3><small>Датированные жалобы и запросы из базы. Выборка неполная, динамику покупок оценить нельзя.</small>'+
 demand.map((a,j)=>a.length?'<p>'+t.months[j]+' · '+a.length+' обращ. · готовы платить '+a.filter(e=>e.paid).length+'</p>':'').join('')+
 (t.proof.length?'<details><summary>Публикации · '+t.proof.length+'</summary>'+t.proof.map(e=>'<p>'+source(e)+' · '+esc(e.date)+'<br>'+esc(e.summary)+'</p>').join('')+'</details>':'<p>Нет связанных обращений.</p>')+
 '<p>'+(t.niche?'Возможная ниша с малым числом запусков за '+months.join(', ')+'. Оцените прямые замены.':t.high?'Есть связанные карточки с высокой оценкой конкуренции.':'Недостаточно оснований считать нишу свободной.')+'</p>'+
 t.links.map(x=>'<button class="notice" data-detail="'+items.indexOf(x)+'">'+esc(x.name)+' · '+competition(x)+'</button>').join('')+
 (h?'<h3>Гипотеза · '+esc(h.name)+'</h3><p>'+esc(h.audience)+' · '+esc(h.mvp)+'</p><p>'+esc(priced(h.money))+'</p><p>'+esc(h.advantage)+'</p><p>'+esc(h.test)+'</p>':'<p>Нет подходящей карточки для предметной гипотезы. Обсудите тему с аналитиком.</p>')+
 '<div class="buttons"><button class="btn fit" data-track-trend="'+i+'">'+I('radar')+'Следить</button><button class="btn" data-trend-chat="'+i+'">AI Analyst</button>'+(h?'<button class="btn" data-trend-lab="'+i+'">Business Lab</button><button class="btn" data-mix="'+items.indexOf(t.links[0])+'">Idea Fusion</button>':'')+'</div>')
}
const eventNames={monthly:'Замер темы',release:'Версия и функции',launch:'Возможный конкурент',price:'Цены и тарифы',review:'Отзывы',pain:'Проблемы',idea:'Бизнес-идея',manual:'Моя запись'}
const watchTypes=['Рынок','Компания','Продукт','Ниша']
const activeWatch=()=>watching.find(w=>w.id===selectedWatch)||watching[0]
function storeWatches(next){
 try{save('watching',next);watching=next;alertCache=null;return true}
 catch{notify('Не хватает места для сохранения');return false}
}
function watchForm(seed={},editing=false){
 const products=unique((marketData?.events||[]).map(e=>e.product).filter(Boolean))
 modal(editing?'Изменить наблюдение':'Добавить в мониторинг','<form id="watchForm"><label>Тип'+options('watchKind',watchTypes,seed.type)+'</label><label>Что отслеживать<input name="subject" required maxlength="90" list="watchProducts" placeholder="Например, Notion" value="'+esc(seed.name||'')+'"></label><datalist id="watchProducts">'+products.map(s=>'<option value="'+esc(s)+'"></option>').join('')+'</datalist><label>Другие названия и ключевые фразы<input name="aliases" maxlength="400" value="'+esc((seed.aliases||[]).join(', '))+'" placeholder="Через запятую, в том числе по-английски"></label><label class="task"><input type="checkbox" name="alerts" '+(seed.alert===false?'':'checked')+'>Уведомления в приложении</label><p>Ищем совпадение любой фразы в общих лентах. Список остаётся на устройстве. Тарифы и версии доступны для части приложений.</p><div id="watchPreview"></div><div class="buttons"><button class="btn primary" type="submit">Сохранить</button></div></form>')
 const form=$('#watchForm')
 const record=()=>({id:seed.id||Date.now(),name:form.elements.subject.value.trim(),type:$('#watchKind').value,aliases:unique(form.elements.aliases.value.split(',').map(s=>s.trim()).filter(normMarket)),url:seed.url||'',alert:form.elements.alerts.checked,notes:seed.notes||[],seen:[]})
 const preview=()=>$('#watchPreview').textContent='Совпадений в истории · '+watchEvents(record()).length
 form.oninput=preview;preview()
 form.onsubmit=e=>{
  e.preventDefault()
  const w=record()
  if(!normMarket(w.name)||watching.some(a=>a.id!==w.id&&normMarket(a.name)===normMarket(w.name))){$('#watchPreview').textContent='Укажите уникальное название';return}
  w.seen=editing&&seed.alert&&w.alert?seed.seen:watchEvents(w).map(e=>e.key)
  if(!storeWatches([w,...watching.filter(x=>x.id!==w.id)]))return
  selectedWatch=w.id;eventFilter='Все';dlg.close();go(9)
 }
}
function recordObservation(w){
 modal('Наблюдение · '+w.name,'<form id="observation"><label>Дата<input name="day" type="date" required max="'+dayKey()+'" value="'+dayKey()+'"></label><label>Изменение тарифа, продукта или модели оплаты<textarea required maxlength="800" name="fact"></textarea></label><label>Ссылка на источник<input type="url" required name="link" maxlength="700" placeholder="https://"></label><button class="btn primary" type="submit">Записать</button><p id="noteError"></p></form>')
 $('#observation').onsubmit=e=>{
  e.preventDefault()
  const f=e.target.elements,url=f.link.value.trim()
  if(rivalLink(url)==='hidden'||!f.fact.value.trim()){$('#noteError').textContent='Укажите наблюдение и HTTPS-ссылку без логина и пароля';return}
  const note={title:f.fact.value.trim(),kind:'manual',url,date:f.day.value}
  if(storeWatches(watching.map(v=>w===v?{...w,notes:[...w.notes,note]}:v))){eventFilter='Все';dlg.close();render()}
 }
}
function watchSummary(w,events){
 const products=unique(events.filter(e=>e.kind==='launch').map(e=>e.title))
 const complaints=events.filter(e=>['pain','review'].includes(e.kind))
 const topics=complaints.map(e=>e.subject||e.title.split(' · ')[0])
 const repeat=unique(topics).map(k=>[k,topics.filter(t=>t===k).length]).sort((a,b)=>b[1]-a[1])[0]
 const lead=repeat&&repeat[1]>1?'Повторяется тема «'+repeat[0]+'» · '+repeat[1]+'. Проверьте платный пилот, который устранит этот барьер.':products.length?'Сравните запуски с привычным решением и найдите незакрытый сценарий.':'Пока недостаточно совпадений для вывода о повторяющейся проблеме.'
 return {lead,products,complaints}
}
function eventText(e){
 return e.plans?e.plans.map(([k,n])=>k+' '+cashText(dollars(n))).join(' · '):e.title
}
function watchEvent(w,e,all){
 let body=esc(e.title||'')
 if(['launch','release'].includes(e.kind)){
  const labels=[[/open.source/i,'открытый код'],[/pay.per|pay.by.use/i,'оплата за использование'],[/no subscription/i,'без подписки'],[/freemium/i,'базовый доступ бесплатно'],[/one.time purchase/i,'разовая покупка']]
  const tag=labels.find(([re])=>re.test(e.title))
  if(tag)body+='<p class="labHint">В описании упоминается · '+tag[1]+'</p>'
 }
 if(e.kind==='price'){
  const last=all.find(p=>p.kind==='price'&&p.product===e.product&&p.date<e.date)
  const changes=last?priceDiff(last.plans,e.plans,n=>cashText(dollars(n))):[]
  const cycle=plans=>unique(plans.flatMap(([label])=>/month/i.test(label)?['месяц']:/year|annual/i.test(label)?['год']:/subscription/i.test(label)?['подписка']:/lifetime|one.time/i.test(label)?['разовая покупка']:[])).sort().join(', ')
  const model=cycle(e.plans),previous=last&&cycle(last.plans)
  body=(changes.length?'<b>Изменения с '+esc(last.date)+' · '+currency+'</b><p>'+changes.map(esc).join('<br>')+'</p>':'Первый снимок · '+currency)+
   (last&&previous!==model?'<p>Условия в названиях · '+(previous||'не указаны')+' → '+(model||'не указаны')+'</p>':'')+
   '<details><summary>Покупки в приложении · '+(model||'условия уточняются')+'</summary>'+e.plans.map(([k,v])=>'<div class="planLine"><span>'+esc(k)+'</span><b>'+cashText(dollars(v))+'</b></div>').join('')+'<small>'+rateLabel('USD')+'. Одинаковые названия могут относиться к разным условиям. Меняется видимый список, полная сетка тарифов неизвестна.</small></details>'
 }
 return '<div class="marketEvent"><small>'+(isAlert(w,e)?'<strong>Новое · </strong>':'')+esc(e.date)+' · '+eventNames[e.kind]+'</small><h3>'+esc(e.product||e.subject||e.source)+'</h3><div>'+body+'</div><div class="buttons">'+source(e)+(e.card?'<button data-detail="'+items.findIndex(x=>x.url===e.card)+'">Карточка</button>':'')+'</div></div>'
}
function watchStream(w){
 const all=watchEvents(w),unread=alertsFor(w).length
 const {lead,products,complaints}=watchSummary(w,all)
 const linked=all.filter(e=>e.card).map(e=>e.card)
 const anchor=items.find(x=>x.url===w.url)||items.find(x=>linked.includes(x.url))
 const list=all.filter(e=>eventFilter==='Все'||(eventFilter==='Новые'?isAlert(w,e):eventFilter===eventNames[e.kind]))
 return '<div class="labBox watchStream"><div class="trendTop"><small>'+esc(w.type)+' · '+(w.alert?'уведомления включены':'без уведомлений')+'</small><button data-edit-watch>Изменить</button></div><h2>'+esc(w.name)+'</h2><small>'+esc(w.aliases.join(' · '))+'</small>'+
 '<div class="watchStats"><div><b>'+all.length+'</b>События</div><div><b>'+products.length+'</b>Запуски</div><div><b>'+complaints.length+'</b>Отзывы и запросы</div></div><p class="labHint">'+esc(lead)+'</p>'+
 '<div class="buttons"><button class="btn" data-observe>'+I('plus')+'Запись</button>'+(all.length?'<button class="btn fit" data-monitor-chat>AI Analyst</button>':'')+(anchor?'<button class="btn" data-watch-lab>Business Lab</button><button class="btn" data-mix="'+items.indexOf(anchor)+'">Idea Fusion</button>':'')+'<button class="btn" aria-label="Удалить наблюдение" data-delete-watch>'+I('trash-2')+'</button></div>'+
 '<div class="marketFilters">'+options('eventsFilter',['Все','Новые',...Object.values(eventNames)],eventFilter)+(unread?'<button data-mark-watch>Прочитать все · '+unread+'</button>':'')+'</div>'+
 (list.map(e=>watchEvent(w,e,all)).join('')||'<p>Совпадений пока нет. Измените фильтр, добавьте английский вариант названия или запишите наблюдение вручную.</p>')+'</div>'
}
function monitorView(){
 const w=activeWatch()
 const suggestions=unique([...(marketData?.events||[]).filter(e=>e.plans).map(e=>e.product),'Notion','Evernote','Strava','Booking']).filter(name=>!watching.some(v=>v.name===name))
 return '<div class="labTitle"><div>'+marketStatus()+'<h2>Market Monitor</h2></div><button class="btn primary" data-new-watch>'+I('plus')+'Наблюдать</button></div>'+
 '<details class="marketCaption"><summary>Что попадает в мониторинг</summary><p>Ежедневные ленты Business и Pain, новые запуски Show HN и выборка App Store США. Запуск — возможный конкурент. В отзывах на 1–2 звезды тема определяется по ключевым словам. Остальные жалобы берутся из Pain Radar. Уведомления появляются при открытии или обновлении приложения.</p><p>Снимки цен доступны для '+esc(unique((marketData?.events||[]).filter(e=>e.plans).map(e=>e.product)).join(', ')||'—')+'.</p><p>Нет наблюдений в последнем сборе · '+esc(marketData?.issues?.join(', ')||'—')+'</p></details>'+
 '<div class="monitorLayout"><div class="labBox watchRail"><h3>Мои наблюдения · '+watching.length+'</h3>'+watching.map(v=>'<button class="notice '+(v===w?'selectedWatch':'')+'" data-watch="'+v.id+'">'+esc(v.name)+'<b>'+(alertsFor(v).length||'')+'</b></button>').join('')+
 (suggestions.length?'<small>Быстро добавить</small><div class="buttons">'+suggestions.map(name=>'<button class="btn" data-quick="'+esc(name)+'">+ '+esc(name)+'</button>').join('')+'</div>':'')+'</div>'+
 (w?watchStream(w):'<div class="labBox labWelcome"><span>'+I('radar')+'</span><h2>Следите за изменениями</h2><p>Выберите компанию, продукт, рынок или нишу. Уже известные события попадут в историю. О новых сообщим через колокольчик.</p><button class="btn fit" data-new-watch>Добавить наблюдение</button></div>')+'</div>'
}
function marketDesk(){
 $('#labDesk').innerHTML='<div class="deskBar"><div>'+labEntry+marketTabs+'</div><button data-page="4">'+I('arrow-left')+'Главная</button></div>'+(page===8?trendView():monitorView())
 if(page===8){
  $('#find input').placeholder='Поиск трендов'
  $('#trendFilter').onchange=e=>{trendFilter=e.target.value;marketDesk()}
  $('#trendOrder').onchange=e=>{trendOrder=e.target.value;marketDesk()}
 }else if($('#eventsFilter'))$('#eventsFilter').onchange=e=>{eventFilter=e.target.value;marketDesk()}
}
function marketAction(d){
 const w=activeWatch()
 if('trend'in d)trendDetail(+d.trend)
 else if('method'in d)modal('Методика Trend Radar',trendMethod)
 else if('trendChat'in d){
  const t=trendRows[d.trendChat],h=trendIdea(t)
  const data=trendText(t)+(h?' Гипотеза: '+h.mvp+' '+h.test:'')+' '+t.proof.slice(0,3).map(e=>e.summary).join(' ')
  newThread([],{origin:'Trend Radar',name:t.name,data,mobile:data.slice(0,590),links:trendSources(t).flatMap(s=>s.refs.map(({url,source})=>({url,source})))})
 }
 else if('trendLab'in d){const t=trendRows[d.trendLab];startLab(trendIdea(t),trendSources(t))}
 else if('trackTrend'in d){
  const t=trendRows[d.trackTrend]
  watchForm({type:'Ниша',name:t.name,aliases:unique([t.q,...t.links.map(x=>x.name),...t.proof.map(e=>e.product).filter(name=>name&&!['App','Hacker News'].includes(name))]),url:t.links[0]?.url})
 }
 else if('watchCard'in d){
  const x=items[d.watchCard]
  watchForm({type:x.evidence?'Ниша':'Продукт',name:x.name,url:x.url,aliases:unique((x.evidence||[]).map(e=>e.product).filter(n=>n&&!['App','Hacker News'].includes(n)))})
 }
 else if('watchLab'in d){
  const all=watchEvents(w)
  const x=items.find(v=>v.url===w.url)||items.find(v=>all.some(e=>v.url===e.card))
  if(!x)return
  const h=originalHypothesis(x)
  h.key='monitor:'+w.id+':'+x.url;h.origin='Market Monitor';h.name=w.name+' · '+h.name
  h.rationale=watchSummary(w,all).lead+' '+h.rationale
  startLab(h,[labEvidence(x),{name:w.name,category:'Market Monitor',refs:all.filter(e=>!e.card).slice(0,20).map(e=>({source:e.source,url:e.url,date:e.date,summary:eventText(e)}))}])
 }
 else if('monitorChat'in d){
  const all=watchEvents(w)
  const data='Наблюдение '+w.name+'. '+watchSummary(w,all).lead+' Возможные совпадения. Мои записи не проверены. '+all.slice(0,12).map(e=>[e.date,e.product,eventNames[e.kind],eventText(e)].join(' ')).join('\n')
  newThread([],{origin:'Market Monitor',name:w.name,data:data.slice(0,3200),mobile:data.slice(0,650),links:all.slice(0,12).map(({source,url})=>({source,url}))})
 }
 else if('newWatch'in d)watchForm()
 else if('quick'in d)watchForm({type:'Продукт',name:d.quick})
 else if('watch'in d){selectedWatch=+d.watch;eventFilter='Все';render();if(innerWidth<740)$('.watchStream')?.scrollIntoView?.({block:'start'})}
 else if('editWatch'in d)watchForm(w,true)
 else if('observe'in d)recordObservation(w)
 else if('deleteWatch'in d){
  if(w)confirmAction('Удалить наблюдение?','Личные записи по этой теме также будут удалены.').then(yes=>{
   if(yes&&watching.includes(w)&&storeWatches(watching.filter(a=>a!==w))){selectedWatch=0;eventFilter='Все';render()}
  })
 }
 else if('markWatch'in d){
  if(storeWatches(watching.map(v=>v===w?{...v,seen:unique([...v.seen,...watchEvents(v).map(e=>e.key)])}:v))){eventFilter='Все';render()}
 }
 else if('exportAll'in d)downloadPortfolio()
 else if('restoreAll'in d){const f=$('#restoreFile');f.value='';f.onchange=()=>loadPortfolio(f.files[0]);f.click()}
 else return false
 return true
}
