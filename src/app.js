const pagesBuild=false
const appVersion='__APP_VERSION__'
const $=q=>document.querySelector(q),I=k=>icons[k],esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';'),read=(k,d)=>JSON.parse(localStorage.getItem('br:'+k)||'null')??d,save=(k,v)=>localStorage.setItem('br:'+k,JSON.stringify(v))
const titles=['Business Radar','Избранное','Сравнение','Pain Radar','Обзор дня','Настройки','Business Lab','Idea Fusion','Trend Radar','Market Monitor'],navIcons=['radar','bookmark','git-compare-arrows','activity','house','settings'],paths=['chart-no-axes-column-increasing','calendar-check','scan-text','messages-square','bot','scissors','shapes','palette','graduation-cap','file-text','folder','audio-lines']
let items=[...initial,...painSeed.map(g=>analyze(g))],page=readRoute(),mode=read('mode',0),fav=read('fav',[]),cmp=read('cmp',[]),filters={},scan,seen=read('seen',[]),threshold=read('threshold',85),timer
const level=x=>x.weeks<=2?'Низкая':x.weeks<=4?'Средняя':'Высокая',date=t=>new Date(t).toLocaleDateString('ru',{day:'numeric',month:'short',year:new Date(t).getFullYear()===new Date().getFullYear()?undefined:'numeric'}),cost=x=>cashText(dollars(x.cost)),weeks=x=>x.weeks+' нед.',lookup=u=>items.find(x=>x.url===u),notify=msg=>{$('#toast').textContent=msg;clearTimeout(timer);timer=setTimeout(()=>$('#toast').textContent='',2400)}
const actions=(name,i)=>'data-'+name+'="'+i+'"',btn=(k,name,i,cls='',label='')=>'<button class="'+cls+'" '+actions(name,i)+' title="'+label+'" aria-label="'+label+'">'+I(k)+'</button>'
/*insights*/
$('#user').innerHTML=I('circle-user-round')
$('#bell').innerHTML=I('bell')
$('#filter').innerHTML=I('sliders-horizontal')+'Фильтры'
$('#find').innerHTML=I('search')+'<input type="search" aria-label="Поиск" placeholder="Поиск идей и стартапов"><kbd>/</kbd>'
$('#sort').innerHTML=I('arrow-down-wide-narrow')+'<select aria-label="Сортировка"><option>По рейтингу</option><option>Сначала новые</option><option>Дешевле</option><option>Быстрее</option><option>Подходит мне</option></select>'
$('#find input').oninput=()=>{if([2,5,6,7,9].includes(page)||page===3&&painMode===4){let q=$('#find input').value;go(4);$('#find input').value=q}render()}
$('#sort select').onchange=render
$('footer').innerHTML='<button data-help>'+I('circle-help')+'Как считается рейтинг</button><button data-feed>'+I('database')+'Источники и обновления</button>'
function source(x){
 return '<a class="source" href="'+esc(x.url)+'" target="_blank" rel="noopener noreferrer">'+esc(x.source)+'</a>'
}
const dims=['Проблема','Экономичность','Реализация с ИИ','Потенциал ниши']
function compare(){
 const a=cmp.map(lookup).filter(Boolean)
 if(!a.length)return '<div class="panel">Выберите до четырёх идей кнопкой сравнения внизу карточки.<div class="buttons"><button class="btn primary" data-page="0">К идеям</button></div></div>'
 return '<div class="panel"><button class="btn fit" data-multichat>'+I('sparkles')+'Сравнить с AI Analyst</button><table><tr><th>Критерии</th>'+a.map(x=>'<th><button data-detail="'+items.indexOf(x)+'">'+esc(x.name)+'</button></th>').join('')+'</tr>'+Object.entries({'Подходит мне':matchScore,'Сигналы спроса':x=>study(x).demand,'Риск':x=>study(x).risk,'Безубыточность, продаж / мес. (сценарий)':x=>study(x).model.threshold??'Недостижима','Рейтинг':score,'Самостоятельно с ИИ':solo,'Рынок / витрина':x=>countriesFor(x).join(', ')||'—','Публикации':x=>x.evidence?.length||'—','Достоверность':x=>x.confidence||'—','Конкуренция':x=>x.competition||'—','Намерение платить':x=>x.evidence?(x.paid?'Заявлено':'Не найдено'):'—','Бюджет MVP':cost,'Срок':weeks,'Сложность':level,'Аудитория':x=>x.audience,'Альтернативы':x=>x.rivals,'Монетизация':x=>priced(x.money),'Роль ИИ':x=>x.ai}).map(([k,f])=>'<tr><th>'+k+'</th>'+a.map(x=>'<td>'+esc(f(x))+'</td>').join('')+'</tr>').join('')+'<tr><td></td>'+a.map(x=>'<td><button data-cmp="'+items.indexOf(x)+'">Убрать</button></td>').join('')+'</tr></table></div>'
}
function matches(x,k,v){return k==='cost'?dollars(x.cost)<=+v:k==='weeks'?x.weeks<=+v:k==='score'?score(x)>=+v:locationFields(x)[k]?.includes(v)}
const labels={country:'Страна / витрина',region:'Регион',category:'Отрасль',cost:'Бюджет до',weeks:'Срок до, нед.',competition:'Конкуренция',solo:'Самостоятельно с ИИ',score:'Рейтинг от',source:'Источник'}
let ideaCollection='all'
const moscowDay=t=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Moscow',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(t))
const todayIdea=x=>!x.evidence&&Number.isFinite(x.added)&&x.added>0&&moscowDay(x.added)===moscowDay(Date.now())
function ideaCollections(){
 const el=$('#ideaCollections');el.hidden=![0,4].includes(page)
 if(el.hidden)return
 const all=items.filter(x=>!x.evidence),fresh=all.filter(todayIdea).length
 const state=page===0?ideaCollection:''
 el.innerHTML='<button data-idea-collection="today" aria-pressed="'+(state==='today')+'"><span>'+I('sparkles')+'Новые сегодня</span><strong>'+fresh+'</strong></button><button data-idea-collection="all" aria-pressed="'+(state==='all')+'"><span>'+I('layers')+'Все идеи</span><strong>'+all.length+'</strong></button>'
}
function reset(){painMode=0;segment=0;filters={};$('#find input').value=''}
function render(){
 if(pendingFeed&&!dlg.open&&!confirmationDialog){
  const {data,pain}=pendingFeed
  pendingFeed=null;applyQuote(marketData?.fx)
  painOnline=!!pain
  if(pain){reports=pain.history;feedURLs=pain.channels}
  const feed=data.items.concat(pain?.groups||items.filter(x=>x.evidence))
  const urls=new Set(feed.map(x=>x.url))
  items=feed.concat(read('kept',[]).filter(x=>!urls.has(x.url))).map(x=>x.evidence?analyze(x):x)
  scan=data.scan;insights.clear();recordSignals()
 }
 insights.clear();alertCache=null;watchPool=null
 $('#brief').innerHTML=''
 if(page===4&&!$('#find input').value.trim())dayPanel()
 $('nav').innerHTML=[4,0,3,1,5].map(i=>'<button data-page="'+i+'" aria-label="'+titles[i]+'" '+(page===i?'aria-current="page"':'')+' class="'+(page===i?'active':'')+'">'+I(navIcons[i])+'<span>'+['Бизнес','Избранное','','Pain Radar','Главная','Настройки'][i]+'</span></button>').join('')
 $('#bell').classList.toggle('new',marketAlerts()||items.some(x=>score(x)>=threshold&&!seen.includes(x.url)))
 $('h1').textContent=titles[page]
 $('#live').textContent='Проверка источников · '+new Date(scan?.time||'2026-12-20T16:37Z').toLocaleString('ru',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})
 painHeader();heading();ideaCollections()
 $('#labDesk').hidden=page<6
 if(page>=6){
  $('#tools').hidden=$('#hero').hidden=true
  $('#grid').innerHTML=$('#chips').innerHTML=$('#heading').innerHTML=''
  return showDesk()
 }
 $('#labDesk').innerHTML=''
 $('#modes').innerHTML=['layout-grid','list'].map((k,i)=>btn(k,'mode',i,i===mode?'active':'',['Сетка','Список'][i])).join('')
 $('#chips').innerHTML=Object.entries(filters).map(([k,v])=>'<button class="tag" data-drop="'+k+'">'+visibleLabels()[k]+' '+(k==='cost'?cashText(+v):esc(v))+I('x')+'</button>').join('')
 let q=$('#find input').value.trim().toLowerCase(),a=items.filter(x=>inFeed(x)&&Object.entries(filters).every(([k,v])=>matches(x,k,v))&&(JSON.stringify(x)+JSON.stringify(locationFields(x))).toLowerCase().includes(q))
 a.sort([(x,y)=>score(y)-score(x),(x,y)=>(y.added||0)-(x.added||0)||y.date.localeCompare(x.date),(x,y)=>x.cost-y.cost,(x,y)=>x.weeks-y.weeks,byFit][$('#sort select').selectedIndex])
 if(page===5){$('#grid').innerHTML=settings();return}
 if(page===4&&!q&&!segment&&!Object.keys(filters).length&&!$('#sort select').selectedIndex){
 const best=a.filter(x=>!x.evidence).slice(0,2),pain=a.find(x=>x.evidence&&!x.stale)
 if(pain)best.push(pain)
 best.sort((a,b)=>score(b)-score(a))
 a=[...best,...a.filter(x=>!best.includes(x))].slice(0,9)
 }
 $('#grid').innerHTML=page===2?compare():page===3&&painMode===4?archive():a.map(card).join('')||'<div class="panel">'+(page===0&&ideaCollection==='today'&&!items.some(todayIdea)?'Сегодня новых проверенных идей пока нет. Все прежние идеи сохранены.':page===1&&!fav.length?'Сохраните идею значком закладки.':'Ничего не найдено.')+'<div class="buttons"><button class="btn" '+(page===0&&ideaCollection==='today'?'data-idea-collection="all"':'data-page="'+(page===1&&!fav.length?0:page)+'"')+'>Показать все</button></div></div>'
}
const dlg=$('dialog')
let confirmationDialog=null,cancelConfirmation=null
// A separate top-layer dialog keeps the underlying editor/history intact.
function confirmAction(title,message,action='Удалить'){
 if(confirmationDialog)return Promise.resolve(false)
 return new Promise(resolve=>{
  const box=document.createElement('dialog'),destructive=action==='Удалить'
  box.className='confirmDialog'+(destructive?'':' restore')
  box.setAttribute('role','alertdialog')
  box.setAttribute('aria-modal','true')
  box.setAttribute('aria-labelledby','confirmTitle')
  box.setAttribute('aria-describedby','confirmMessage')
  box.innerHTML='<div class="confirmMark" aria-hidden="true">'+I(destructive?'trash-2':'upload')+'</div><h2 id="confirmTitle"></h2><p id="confirmMessage"></p><div class="confirmButtons"><button type="button" class="btn" data-confirm-cancel autofocus>Отмена</button><button type="button" class="btn '+(destructive?'danger':'primary')+'" data-confirm-accept></button></div>'
  box.querySelector('#confirmTitle').textContent=title
  box.querySelector('#confirmMessage').textContent=message
  box.querySelector('[data-confirm-accept]').textContent=action
  const previous=document.activeElement
  const finish=accepted=>{
   if(confirmationDialog!==box)return
   if(box.open)box.close()
   box.remove();confirmationDialog=null;cancelConfirmation=null
   if(previous?.isConnected)previous.focus({preventScroll:true})
   resolve(accepted)
   setTimeout(()=>{if(pendingFeed&&!visibleEditor())render()},0)
  }
  cancelConfirmation=()=>finish(false)
  box.querySelector('[data-confirm-cancel]').onclick=cancelConfirmation
  box.querySelector('[data-confirm-accept]').onclick=()=>finish(true)
  box.addEventListener('cancel',e=>{e.preventDefault();finish(false)})
  box.addEventListener('close',()=>finish(false))
  document.body.append(box);confirmationDialog=box
  try{box.showModal();box.querySelector('[data-confirm-cancel]').focus({preventScroll:true})}
  catch{finish(false);notify('Не удалось открыть подтверждение')}
 })
}
function modal(title,body){$('#inside').innerHTML=btn('x','close',1,'close','Закрыть')+'<h2>'+esc(title)+'</h2>'+body;if(!dlg.open)dlg.showModal();dlg.scrollTop=0}
function options(k,values,v){return '<select id="'+k+'">'+values.map(x=>'<option value="'+esc(x)+'" '+(String(x)===String(v)?'selected':'')+'>'+(k==='cost'&&typeof x==='number'?cashText(x):esc(x))+'</option>').join('')+'</select>'}
$('#filter').onclick=openFilter
function plan(x){
 let steps=['Провести пять интервью. Целевая группа — '+x.audience+'. Узнать, как часто возникает проблема и сколько стоит её решение.','Сопоставить два варианта из группы «'+x.rivals+'». Найти один сценарий, в котором можно сэкономить время.','Проверить предложение «'+x.name+'» на лендинге. Запросить две заявки на пилот до разработки.','Собрать MVP за '+weeks(x)+' с лимитом '+cost(x)+'. Задача — '+x.mvp+'.','Использовать ИИ, чтобы '+x.ai+'. Замерить время на десяти примерах и записать ошибки.','Предложить пилот трём пользователям. Модель оплаты — '+priced(x.money)+'. Продолжать при первой оплате или вернуться к интервью.']
 if(x.transfer)steps.push(x.transfer)
 if(x.evidence)steps.splice(2,1,x.test)
 modal(x.name,'<p>План запуска · '+weeks(x)+'</p>'+steps.map((s,i)=>'<label class="task"><input type="checkbox" data-step="'+esc(x.url+i)+'" '+(read(x.url+i,false)?'checked':'')+'>'+esc(s)+'</label>').join('')+'<button class="btn" data-detail="'+items.indexOf(x)+'">К разбору</button>')
}
function detail(i){
 let x=items[i];if(x.evidence)return painDetail(x,i)
 let others=items.filter(y=>!y.evidence&&y!==x&&x.category===y.category)
 modal(x.name,`<div class="row">${rating(x)}<span class="tag">${esc(x.category)}</span></div><div class="meta">${source(x)} · ${date(x.date)}</div>${smartActions(i)}${regionNote(x)}
 <h3>По материалам источника</h3><p>${esc(x.ru)}</p><details><summary>Оригинал публикации</summary><b>${esc(x.title)}</b><br>${esc(x.original)}</details>
 <div class="buttons"><button class="btn primary" data-plan="${i}">${I('list-checks')}План запуска</button><button class="btn" data-fav="${i}">${fav.includes(x.url)?'Убрать из избранного':'Сохранить'}</button><button class="btn" data-cmp="${i}">${cmp.includes(x.url)?'Убрать из сравнения':'Сравнить'}</button></div>
 <h3>Гипотеза для своего продукта</h3><p>${esc(x.problem)} Кому предложить — ${esc(x.audience)}.</p>
 <h3>Спрос и конкуренция</h3><p>${x.signal?'Сведения на момент сбора — '+esc(x.signal)+'.':'В ленте источника нет чисел по спросу.'} Готовность платить неизвестна. Альтернативы для проверки — ${esc(x.rivals)}. ${others.length?'В той же категории — '+others.map(y=>esc(y.title)).join(', ')+'.':''}</p>
 <h3>Первая версия · ${cost(x)} · ${weeks(x)}</h3><p>Сложность — ${level(x).toLowerCase()}. Для проверки достаточно выполнить одну задачу — ${esc(x.mvp)}. С помощью ИИ можно ${esc(x.ai)}.</p>
 <h3>Как заработать</h3><p>${esc(priced(x.money))}. Проверьте цену на платном пилоте.</p>
 <details><summary>Рейтинг ${score(x)}/100 · из чего он состоит</summary><p>${Object.entries(charts(x)).map(([k,n])=>k+' — '+n).join('<br>')}</p>${priced(guide)}</details><small>Срок, бюджет без оплаты своего труда и баллы — экспертные предположения. Прогноз выручки не рассчитывается.</small>`)
}
$('#user').onclick=()=>go(5)
$('#theme').onclick=()=>setTheme(document.documentElement.dataset.theme==='dark'?'light':'dark')
function setTheme(m){save('theme',m);theme(m);if(page===5)render()}
function go(p){cancelConfirmation?.();$('#toast').textContent='';page=p;reset();history.replaceState(null,'',location.pathname+(routes[p]?'#'+routes[p]:''));window.scrollTo(0,0);render()}
window.addEventListener('hashchange',()=>go(readRoute()))
document.addEventListener('keydown',e=>{if(e.key==='/'&&!dlg.open&&!confirmationDialog&&!['INPUT','TEXTAREA'].includes(e.target.tagName)){e.preventDefault();$('#find input').focus()}})
$('#bell').onclick=()=>{
 let a=items.filter(x=>score(x)>=threshold).sort((a,b)=>(b.added||0)-(a.added||0))
 modal('Перспективные находки',marketBell()+'<small>Рейтинг от '+threshold+' · новые отмечены точкой</small>'+a.map(x=>'<button class="notice" data-detail="'+items.indexOf(x)+'">'+rating(x)+(seen.includes(x.url)?'':' • ')+esc(x.name)+'</button>').join('')+(a.length?'':'<p>Пока нет идей с таким баллом.</p>'))
 seen=[...new Set([...seen,...a.map(x=>x.url)])];save('seen',seen);render()
}
document.addEventListener('change',e=>{if(e.target.dataset.step)save(e.target.dataset.step,e.target.checked)})
document.addEventListener('click',e=>{
 if(e.target.closest('.confirmDialog'))return
 if(e.target===dlg){dlg.close();return}
 if(e.target.closest('a,select,input'))return
 let b=e.target.closest('button,article');if(!b)return
 let d=b.dataset
 if(b.id&&b.id!=='stats'||b.matches('form button:not([type]),button[type=submit]'))return
 if(decisionAction(d)||marketAction(d)||deskAction(d)||intelligenceAction(d))return
 if('close'in d)return dlg.close()
 if('detail'in d)return detail(+d.detail)
 if('plan'in d)return plan(items[d.plan])
 if('pick'in d){reset();painMode=+d.pick;render();return}
 if('feed'in d&&page===3)return feedStatus()
 if('help'in d&&page===3)return modal('Как оцениваем проблемы',priced(methodology))
 if('help'in d)return modal('Как считается рейтинг',priced(guide)+'<h3>Pain Radar</h3>'+priced(methodology))
 if('coverage'in d)return coverage()
 if('color'in d)return setTheme(d.color)
 if('ideaCollection'in d){ideaCollection=d.ideaCollection==='today'?'today':'all';go(0);return}
 if('segment'in d){segment=+d.segment;filters={};render();return}
 if('feed'in d)return modal('Источники и обновления','<p>'+esc(scan?stamp(scan.time):'Нет отчёта')+'</p>'+Object.entries(scan?.status||{}).map(([k,v])=>'<p>'+esc(k)+' — '+esc(v)+'</p>').join('')+'<small>Дата карточки — публикация или создание репозитория. При сбое показывается предыдущая подборка.</small><div class="buttons"><button class="btn" data-reload>Обновить ленту</button></div>')
 if('reload'in d){dlg.close();return sync(true)}
 if('page'in d)return go(+d.page)
 if('mode'in d){mode=+d.mode;save('mode',mode)}
 if('pref'in d){threshold=+$('#threshold').value;save('threshold',threshold);notify('Настройки сохранены')}
 if('apply'in d){filters={};for(let k in visibleLabels()){let el=$('#'+k);if(el.selectedIndex)filters[k]=el.value}dlg.close()}
 if('drop'in d)delete filters[d.drop]
 if('reset'in d){reset();dlg.close()}
 for(let k of ['fav','cmp'])if(k in d){
 let a=k==='fav'?fav:cmp,url=items[d[k]].url,j=a.indexOf(url)
 if(j>=0)a.splice(j,1)
 else if(k==='cmp'&&a.length>=4){if(dlg.open)dlg.close();return notify('Можно сравнить до четырёх идей')}
 else a.push(url)
 save(k,a);save('kept',items.filter(x=>cmp.includes(x.url)||fav.includes(x.url)))
 if(dlg.open)detail(+d[k]);else notify(j>=0?'Убрано':k==='fav'?'Сохранено в избранном':'Добавлено в сравнение')
 }
 render()
})
let pendingFeed,syncTask,refreshManual=false,lastForeground=0
const refreshButton=$('#refreshData'),feedStatusEl=$('#feedStatus')
$('#appVersion').textContent='Версия '+appVersion
refreshButton.innerHTML=I('refresh-cw')+'Обновить данные'
refreshButton.onclick=()=>sync(true)
const visibleEditor=()=>!!confirmationDialog||dlg.open||page>=6&&$('#labDesk').contains(document.activeElement)
const feedDate=()=>pendingFeed?.data.scan?.time||scan?.time||0
function setFeedStatus(label){feedStatusEl.textContent=label+(feedDate()?' · '+stamp(feedDate()):'')}
function flushFeed(){if(!visibleEditor())render()}
dlg.addEventListener('close',()=>{if(pendingFeed&&!visibleEditor())render()})
document.addEventListener('focusout',()=>{if(pendingFeed)setTimeout(()=>{if(!visibleEditor())render()},0)})
function sync(manual=false){
 if(manual)refreshManual=true
 if(syncTask)return syncTask
 refreshButton.disabled=true
 refreshButton.setAttribute('aria-busy','true')
 setFeedStatus('Проверяем данные…')
 syncTask=(async()=>{
  try{
   const getFeed=async url=>{
    const fresh=new URL(url,location.href)
    if(pagesBuild)fresh.searchParams.set('refresh',Date.now().toString())
    const r=await fetch(pagesBuild?fresh.href:url,{cache:'no-store',signal:AbortSignal.timeout(12000)})
    if(!r.ok)throw Error('feed')
    return {value:await r.json(),cached:r.headers?.get?.('X-Business-Radar-Cache')==='1',stale:r.headers?.get?.('X-Business-Radar-Reason')==='stale'}
   }
   // Market history must never delay or prevent delivery of the ideas.
   const marketRequest=marketSync().then(()=>{if(!pendingFeed&&!visibleEditor()&&!refreshManual)render()}).catch(()=>{})
   const snapshot=pagesBuild?await getFeed('./feed.json'):null
   const painRequest=pagesBuild?null:getFeed('/api/pain').catch(()=>null)
   const result=pagesBuild?{value:snapshot.value.data,cached:snapshot.cached,stale:snapshot.stale}:await getFeed('/api/data')
   const pain=pagesBuild?snapshot.value.pain:(await painRequest)?.value
   const data=result.value
   if(!Array.isArray(data?.items)||pagesBuild&&(!Array.isArray(pain?.groups)||!Number.isFinite(data.scan?.time)))throw Error('invalid feed')
   const previous=feedDate()
   const next=data.scan?.time||0
   if(previous&&next<previous){setFeedStatus('Сохранена более свежая лента');if(refreshManual)notify('На сервере пока более старая лента');return}
   pendingFeed={data,pain:Array.isArray(pain?.groups)?pain:null}
   flushFeed()
   const cached=result.cached||navigator.onLine===false
   setFeedStatus(result.stale?'Сохранена более свежая лента':cached?'Офлайн-копия':next>previous?'Данные обновлены':'Последняя подборка')
   if(refreshManual)notify(result.stale?'На сервере устаревшие данные; сохранена последняя лента':cached?'Нет сети, показана сохранённая лента':next>previous?'Данные обновлены':'Лента уже актуальна')
   void marketRequest
  }catch{setFeedStatus('Нет связи / обновление недоступно');if(refreshManual)notify('Не удалось получить новые данные; прежние сохранены')}
  finally{refreshButton.disabled=false;refreshButton.removeAttribute('aria-busy');refreshManual=false;syncTask=null}
 })()
 return syncTask
}

// A new code release waits for consent; feed refresh is independent of it.
let updateRegistration,updateDismissed=null,waitingWorker=null,reloadOnActivation=false,reloadReady=false
const updateBanner=$('#appUpdate'),updateButton=$('#updateApp')
function offerUpdate(worker){
 waitingWorker=worker||waitingWorker
 if(updateDismissed!==waitingWorker||reloadReady){updateBanner.hidden=false;updateButton.disabled=false}
}
function observeUpdate(reg){
 if(reg.waiting&&navigator.serviceWorker.controller)offerUpdate(reg.waiting)
 const worker=reg.installing
 if(worker)worker.addEventListener('statechange',()=>{if(worker.state==='installed'&&navigator.serviceWorker.controller)offerUpdate(reg.waiting||worker)})
}
async function checkAppUpdate(){
 if(!updateRegistration)return
 try{await updateRegistration.update();observeUpdate(updateRegistration)}catch{}
}
function startAppUpdates(){
 if(!pagesBuild||!('serviceWorker' in navigator))return
 let controlled=!!navigator.serviceWorker.controller
 navigator.serviceWorker.addEventListener('controllerchange',()=>{
  if(reloadOnActivation){location.reload();return}
  if(controlled){reloadReady=true;offerUpdate(null)}
  controlled=!!navigator.serviceWorker.controller
 })
 navigator.serviceWorker.register('./sw.js',{scope:'./',updateViaCache:'none'}).then(reg=>{
  updateRegistration=reg;observeUpdate(reg)
  reg.addEventListener('updatefound',()=>observeUpdate(reg))
  checkAppUpdate()
 }).catch(()=>{})
}
$('#laterApp').onclick=()=>{updateDismissed=waitingWorker;reloadReady=false;updateBanner.hidden=true}
updateButton.onclick=()=>{
 if(reloadReady){location.reload();return}
 const worker=updateRegistration?.waiting||waitingWorker
 if(!worker||worker.state==='redundant'){checkAppUpdate();return}
 updateButton.disabled=true;reloadOnActivation=true
 worker.postMessage({type:'BR_ACTIVATE_UPDATE'})
 setTimeout(()=>{if(reloadOnActivation){reloadOnActivation=false;updateButton.disabled=false;notify('Обновление ещё готовится; попробуйте снова')}},12000)
}
function foregroundRefresh(force=false){
 if(document.visibilityState==='hidden')return
 if(!force&&Date.now()-lastForeground<1000)return
 lastForeground=Date.now();sync();checkAppUpdate()
}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')foregroundRefresh()})
window.addEventListener('pageshow',()=>foregroundRefresh())
window.addEventListener('online',()=>foregroundRefresh(true))
theme(read('theme','dark'));render();new ResizeObserver(draw).observe($('#hero'))
startAppUpdates();foregroundRefresh(true)
setInterval(()=>{if(document.visibilityState!=='hidden')foregroundRefresh(true)},600000)
