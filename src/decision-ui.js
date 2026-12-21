let rankedToday=[],decisionCache,alertCache,watchPool
const decisionName=x=>x.evidence?'Pain Radar':'Business Radar'
const rankLabels={fit:'Личное соответствие',demand:'Оценка спроса',diversity:'Разные площадки',payment:'Заявленное намерение платить',recent:'Свежесть',trend:'Стадия обсуждений',market:'Отзывы и запуски',watch:'Ваши наблюдения',limits:'Ограничения и давность'}
function dailyRank(){
 const day=dayKey()
 const key=[day,items,marketData,founder,cases,watching]
 if(decisionCache&&key.every((v,i)=>v===decisionCache.key[i]))return decisionCache.rows
 const trends=panelRows()
 const events=(marketData?.events||[]).map(e=>[e,normMarket(e.product||''),' '+normMarket(e.title||'')+' '])
 const rows=items.flatMap((x,i)=>{
  if(x.date>day||ageDays(x)>365)return []
  const trend=trends.find(t=>t.links.includes(x))
  const names=new Set((x.evidence||[]).map(e=>e.product).filter(n=>n&&!['App','Hacker News','calendar'].includes(n)).map(normMarket))
  if(!x.evidence&&x.source==='GitHub')names.add(normMarket(x.url.split('/').pop()))
  const phrase=trend&&' '+normMarket(trend.q)+' '
  const signals=events.filter(([e,n,title])=>names.has(n)||e.kind==='launch'&&phrase&&title.includes(phrase)).map(([e])=>e)
  const watched=watching.some(w=>w.url===x.url||watchMatch(w,{subject:x.name,category:x.category})||signals.some(e=>watchMatch(w,e)))
  const report=study(x),values=inputCase(x)
  const r=decisionRank(x,report,personal(),values,trend,signals,watched,day)
  return [{x,i,trend,report,values,...r}]
 }).sort((a,b)=>b.priority-a.priority||b.paid-a.paid||b.x.date.localeCompare(a.x.date)||a.x.url.localeCompare(b.x.url))
 decisionCache={key,rows}
 return rows
}
const flowFor=p=>projectRoute(p,economics(p.money),personal())
function currentProjects(){
 return [...labProjects].sort((a,b)=>Number(!!b.focus)-Number(!!a.focus)||Number(flowFor(a).complete)-Number(flowFor(b).complete)||b.changed-a.changed)
}
const routeButton=p=>'<button class="resumeLine" data-continue="'+p.id+'"><span>'+I(p.focus?'star':'flask-conical')+'</span><span><small>'+esc(p.title)+'</small><b>'+esc(flowFor(p).next)+'</b></span>'+I('arrow-right')+'</button>'
function priorityLine(r){
 return '<button class="decisionRow" data-priority="'+r.i+'"><strong>'+r.priority+'</strong><span><b>'+esc(r.x.name)+'</b><small>'+r.next+'</small></span>'+I('chevron-right')+'</button>'
}
function decisionHome(note){
 rankedToday=dailyRank()
 const active=currentProjects()
 const fresh=rankedToday.filter(r=>!active.some(p=>p.h.inputs.includes(r.x.url)))
 const choices=fresh.length?fresh:rankedToday
 const lead=choices[0]
 if(!lead)return '<section class="daily"><h2>Центр решений</h2><p>Нет свежих материалов для рейтинга.</p>'+active.slice(0,2).map(routeButton).join('')+'</section>'
 const x=lead.x
 const picks=choices.slice(1,3)
 const other=choices.find(r=>!!r.x.evidence!==!!x.evidence)
 if(other&&picks.length>1&&picks.every(r=>!!r.x.evidence===!!x.evidence))picks[1]=other
 return '<section class="daily command"><div class="commandTitle"><div><small>'+note+' · '+date(dayKey())+'</small><h2>Центр решений</h2></div><button class="btn" data-all-priorities>'+I('list-checks')+'Приоритеты · '+rankedToday.length+'</button></div>'+
 '<div class="decisionGrid"><div class="leadPick"><div class="leadTag">'+I('radar')+'Приоритет дня · '+decisionName(x)+'</div><h3>'+esc(x.name)+'</h3>'+
 '<p>'+esc(x.problem)+'</p><div class="leadFacts"><span>'+lead.refs+' '+(x.evidence?'обращ.':'публ.')+'</span><span>MVP ≈ '+cashText(lead.values.mvp)+'</span><span>≈ '+lead.report.duration+' нед.</span></div>'+
 '<div class="buttons"><button class="btn primary" data-priority="'+lead.i+'">'+lead.next+I('arrow-right')+'</button><button class="btn" data-insight="'+lead.i+'">Подходит мне · '+lead.report.fit+'</button></div></div>'+
 '<div class="secondPicks">'+(active.length?'<small>Продолжить работу</small>'+routeButton(active[0]):'')+'<small>Ещё для проверки</small>'+picks.map(priorityLine).join('')+'</div></div>'+
 marketBell()+'<div class="buttons moduleLinks">'+aiButtons+labEntry+marketTabs+'</div></section>'
}
function priorityList(){
 rankedToday=dailyRank()
 const active=currentProjects()
 modal('Мои приоритеты',(active.length?'<h3>Проекты · '+active.length+'</h3>'+active.map(routeButton).join(''):'')+
 '<h3>Очередь проверок</h3><p>Балл от 0 до 100 показывает очерёдность проверки с учётом профиля, источников, рыночных сигналов и ограничений. Вероятность успеха неизвестна.</p>'+rankedToday.map(priorityLine).join(''))
}
function decisionRefs(r){
 const refs=r.live.slice(0,6).map(e=>({source:e.source,url:e.url,date:e.date,summary:[e.product,eventText(e)].join(' ')}))
 if(r.trend){
  const t=r.trend
  for(const [i,n] of t.stories.entries())if(n!==null)refs.push({source:'Hacker News',url:hnUrl(t.q,t.months[i]),date:t.months[i]+'-01',summary:t.q+' · '+t.months[i]+' · '+n+' публикаций'})
 }
 return refs
}
function decisionBrief(r){
 return 'Приоритет проверки '+r.priority+'/100. '+r.next+'. Материалов за год '+r.refs+', площадок '+r.channels+'. Заявили о готовности платить за 90 дней: '+r.paid+'. '+(r.trend?trendText(r.trend):'Нет истории тренда.')+' Дополнительные отзывы: '+r.reviews+'. Смежные запуски: '+r.launches+'. Продажи не подтверждены.'
}
function decisionDetail(r){
 const {x,i,report,trend}=r
 const related=decisionRefs(r)
 const candidates=fusionPairs(items,x.evidence?{pain:x.url}:{business:x.url},matchScore)
 const match=candidates[0],partner=match&&(x.evidence?match.a:match.p)
 const existing=labProjects.find(p=>p.h.key===x.url)
 modal(x.name,'<div class="match"><strong>'+r.priority+'</strong><div><b>'+r.next+'</b><small>Приоритет проверки из 100 · '+(founder?'ваш профиль':'пример профиля')+'</small></div></div>'+
 '<h3>Основания</h3><p>За год собрано материалов — '+r.refs+' на '+r.channels+' площадк'+(r.channels===1?'е':'ах')+'. '+(r.paid?'За 90 дней найдено упоминаний готовности платить — '+r.paid+'.':'За 90 дней явных заявлений о готовности платить не найдено.')+'</p>'+
 '<p>'+(trend?esc(trend.name)+' · обсуждения на Hacker News — '+esc(trend.stage.toLowerCase()+' '+changeLabel(trend))+'. ':'Нет связанного ряда наблюдений. ')+'Дополнительных отзывов — '+r.reviews+', смежных запусков — '+r.launches+'. Продажи не подтверждены.</p>'+
 '<details><summary>Из чего сложился балл</summary>'+Object.entries(r.factors).map(([k,v])=>'<div class="planLine"><span>'+rankLabels[k]+'</span><b>'+(v>0?'+':'')+v+'</b></div>').join('')+'</details>'+
 '<div class="buttons"><button class="btn primary" data-launch="'+i+'">'+I('flask-conical')+(existing?'Продолжить проект':'Начать исследование')+'</button><button class="btn" data-brief-chat="'+i+'">'+I('sparkles')+'AI Analyst</button></div>'+
 '<h3>Проблема</h3><p>'+esc(x.problem)+'</p><h3>Гипотеза</h3><p>'+esc(x.product||x.mvp)+'</p><p>'+esc(x.test||originalHypothesis(x).test)+'</p>'+
 '<div class="labHint">'+esc(report.warnings.slice(0,3).join(' ')||'Проверьте цену и стоимость привлечения на пилоте.')+'</div>'+
 '<h3>Первоисточники</h3>'+labSources([labEvidence(x),...(related.length?[{name:'Тренд и мониторинг',refs:related}]:[])])+
 (partner?'<h3>Смежная гипотеза</h3><p>Проверить сочетание с темой «'+esc(partner.name)+'». Общий спрос ещё не проверен.</p><button class="btn fit" data-pair="'+i+'" data-other="'+items.indexOf(partner)+'">'+I('combine')+'Собрать в Idea Fusion</button>':'')+
 '<div class="buttons"><button class="btn" data-detail="'+i+'">Карточка</button><button class="btn" data-insight="'+i+'">Финансы</button><button class="btn" data-watch-card="'+i+'">Следить</button>'+(trend?'<button class="btn" data-open-trend="'+i+'">Тренд</button>':'')+'<button class="btn" data-all-priorities>Все приоритеты</button></div>')
}
function projectRouteView(p){
 const state=flowFor(p)
 return '<div class="roadmap"><div class="commandTitle"><b>'+esc(state.next)+'</b><button type="button" class="btn" aria-pressed="'+!!p.focus+'" data-focus>'+I('star')+(p.focus?'В фокусе':'В фокус')+'</button></div>'+
 '<div class="steps">'+routeLabels.map((s,i)=>'<button data-lab-tab="'+Math.max(0,i-2)+'" class="'+(state.phase===i&&!state.complete?'current ':'')+(state.completed[i]?'passed':'')+'"><i>'+(state.completed[i]?I('check'):i+1)+'</i>'+s+'</button>').join('')+'</div>'+
 '<small>Шаги доступны в любом порядке. Достижение порога эксперимента само по себе не подтверждает продажи.</small></div>'
}
function pipelineView(p){
 const keys={contacts:'Контакты',demos:'Показы',pilots:'Пилоты',paid:'Оплатили'}
 return '<h3>Фактическая воронка</h3><small>Одна группа клиентов. Укажите число людей, прошедших каждый шаг, без имён и контактов.</small><form id="pipeline"><div class="machineFields">'+fields(Object.entries(keys).map(([k,label])=>[k,label,0,1e8]),p.pipeline||{contacts:'',demos:'',pilots:'',paid:''})+'</div><button type="submit" class="btn fit">Записать результат</button><p id="pipelineResult" role="status">'+pipelineResult(p)+'</p></form>'
}
function pipelineResult(p){
 const f=p.pipeline
 return f?'По вашим данным · оплатили '+f.paid+' из '+f.contacts+(f.contacts?' · '+(100*f.paid/f.contacts).toLocaleString('ru',{maximumFractionDigits:1})+'%':''):'Пока нет записанных результатов.'
}
function recordPipeline(p,form){
 const f=numbers(form)
 if(!validPipeline(f)){$('#pipelineResult').textContent='Каждый следующий шаг не может превышать предыдущий.';return}
 p.pipeline=f
 if(storeProject()){
  $('#pipelineResult').textContent=pipelineResult(p)
  $('.roadmap').outerHTML=projectRouteView(p)
 }
}
function decisionAction(d){
 if('installApp'in d){installRadar();return true}
 if('allPriorities'in d){priorityList();return true}
 const p=labProject()
 if('focus'in d&&p){
  const next=!p.focus
  for(const other of labProjects)other.focus=other===p&&next
  storeProject();$('.roadmap').outerHTML=projectRouteView(p);return true
 }
 if('continue'in d){
  const target=labProjects.find(v=>v.id===+d.continue)
  if(target)labOpen(target.id,flowFor(target).tab)
  return true
 }
 const k=['priority','launch','briefChat','pair','openTrend'].find(k=>k in d)
 if(!k)return false
 const r=dailyRank().find(row=>row.i===+d[k])
 if(!r)return true
 const {x,trend}=r
 if(k==='priority')decisionDetail(r)
 if(k==='launch'){
  const project=labProjects.find(p=>p.h.key===x.url)
  if(project)labOpen(project.id,flowFor(project).tab)
  else{
   const h=originalHypothesis(x),refs=decisionRefs(r)
   h.rationale=decisionBrief(r)+' '+h.rationale
   startLab(h,[labEvidence(x),...(refs.length?[{name:'Контекст рынка · '+dayKey(),category:x.category,refs}]:[])])
  }
 }
 if(k==='pair'){
  const y=items[d.other]
  fusionConfig={mode:'match',business:(x.evidence?y:x).url,pain:(x.evidence?x:y).url,market:''}
  dlg.close();go(7)
 }
 if(k==='openTrend'&&trend){dlg.close();trendFilter='Все';go(8);const i=trendRows.findIndex(t=>t.q===trend.q);if(i>=0)trendDetail(i)}
 if(k==='briefChat'){
  const summary=decisionBrief(r),data=summary+' '+contextLine(x,false)
  const links=[...(x.evidence||[x]),...decisionRefs(r)].map(({source,url})=>({source,url}))
  newThread([],{origin:'Центр решений',name:x.name,data,mobile:summary.slice(0,360)+' '+compactRecord(contextLine(x,true),'спрос, риск, клиенты',2),links})
 }
 return true
}
let installRequest
window.addEventListener('beforeinstallprompt',e=>{installRequest=e})
window.addEventListener('appinstalled',()=>{installRequest=null;if(page===5)render();notify('Business Radar установлен')})
function installSection(){
 const installed=window.matchMedia?.('(display-mode: standalone)').matches||navigator.standalone
 return '<section class="panel prefs"><h2>Приложение на устройстве</h2><p>'+(installed?'Business Radar открыт в отдельном окне.':'Добавьте Business Radar на главный экран с фирменной иконкой.')+'</p><button class="btn fit" data-install-app>'+I('download')+(installed?'Обновить ярлык':'Установить приложение')+'</button></section>'
}
async function installRadar(){
 if(installRequest){
  const event=installRequest;installRequest=null
  try{await event.prompt();await event.userChoice;return}catch{}
 }
 const icon=document.querySelector('link[rel="apple-touch-icon"][sizes="180x180"]').href
 modal('Установка Business Radar','<img width="80" height="80" style="border-radius:18px" src="'+esc(icon)+'" alt="Фирменная иконка Business Radar"><h3>iPhone и iPad</h3><p>Откройте эту страницу в Safari → Поделиться → На экран «Домой». Включите «Открывать как веб-приложение», если доступно.</p><h3>Android</h3><p>В Chrome откройте меню → Установить приложение или Добавить на главный экран.</p><p>Старый значок может храниться в системе. Сначала экспортируйте личный архив и проверьте новый ярлык. Не очищайте данные сайта.</p>'+(pagesBuild?'':'<p>Для приватного сайта нужен вход. Если установка не поддерживается, доступна версия на <a href="https://aptisto.github.io/Bisiness-radar/" target="_blank" rel="noopener noreferrer">GitHub Pages</a>. Перенесите данные через личный архив.</p>'))
}
