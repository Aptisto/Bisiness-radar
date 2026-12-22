let researchLog=read('research',[]),thread,job,modelFile
const liteMode=()=>read('lite',window.matchMedia?.('(max-width: 760px)')?.matches||navigator.deviceMemory<=4||false)
const prompts=['Проведи глубокий разбор. Что проверить в первую очередь?','Сравни варианты по спросу и бюджету. Обоснуй выбор.','Какие риски скрыты в экономике и конкуренции?','Где найти первых клиентов и чем отличаться от конкурентов?','Как адаптировать продукт к моему рынку?','Составь пошаговый план запуска с Codex.']
const modelLabel={small:'Qwen3 0.6B · 397 МБ',large:'Qwen3 1.7B · 1,11 ГБ'}
function contextLine(x,compact){
 const r=study(x),v=inputCase(x),m=r.model
 const facts=x.evidence?[...x.evidence].sort((a,b)=>Number(b.paid)-Number(a.paid)||b.date.localeCompare(a.date)).slice(0,compact?1:3).map(e=>e.source+' '+e.date+' '+e.summary).join('; '):x.source+' '+x.date+' '+x.ru+' '+x.signal
 const cut=t=>String(t||'').slice(0,compact?85:180)
 return [x.name,'Источники: '+facts.slice(0,compact?140:450),'Гипотезы: '+cut(x.problem),'Клиенты: '+cut(x.audience),'Альтернативы: '+cut(x.rivals),'MVP: '+cut(x.mvp),'Codex: '+cut(x.ai),'Оплата: '+cut(priced(x.money)),cut(x.transfer),
  'Оценки /100: соответствие '+r.fit+', спрос '+r.demand+', риск '+r.risk+', конкуренция '+(r.friction??'неизвестна')+', соло '+r.soloScore,
  'Сценарий '+currency+' ('+(cases[x.url]?'ручной':'пример')+'): '+financialSummary(v,m)+', срок '+r.duration+' нед.'].filter(Boolean).join('. ')
}
function founderLine(){
 const p=personal()
 return (founder?'':'Пример. ')+p.skill+' опыт, бюджет '+cashText(p.budget)+' · расчёты в '+currency+' по ЦБ РФ на '+quote.date+', '+p.hours+' ч/нед., срок '+p.deadline+' нед., отрасль '+p.sector+', допустимый риск '+p.risk+', рынок '+(p.market||'не выбран')
}
function newThread(xs=[],lab=null){
 if(job)return showChat()
 thread={id:Date.now(),lab,urls:xs.map(x=>x.url),turns:[]}
 showChat()
}
function threadCards(){
 return thread.urls.map(lookup).filter(Boolean)
}
function transcript(){
 return thread.turns.map(t=>`<div class="bubble ask">${esc(t.q)}</div><div class="bubble">${esc(t.a)}</div>
 <details><summary>${esc(t.model)} · ${stamp(t.time)} · материалы</summary><p>${esc(t.profile)}</p>${t.refs.map((x,j)=>`<b>[${j+1}] ${esc(x.name)}</b><p>${x.links.filter(e=>/^https:\/\//.test(e.url)).map(source).join(' · ')}</p><small>${esc(x.data)}</small><br>`).join('')}</details>`).join('')
}
function showChat(){
 if(!job)modelFile=null
 if(!thread)return newThread()
 const xs=threadCards(),lite=liteMode()
 modal('AI Analyst',`<div id="chatPane">
 <div class="buttons"><button data-newchat>${I('plus')}Новый</button><button data-library>${I('history')}История · ${researchLog.length}</button>${thread.lab?'':'<button data-scope>'+I('layers')+'Выбрать темы</button>'}</div>
 <div class="scope">${thread.lab?(thread.lab.origin?esc(thread.lab.origin):'Гипотеза')+' · '+esc(thread.lab.name):xs.length?xs.map(x=>`<button data-insight="${items.indexOf(x)}">${esc(x.name)}</button>`).join(''):'Автопоиск по вопросу · оба радара'}</div>
 <small>${founder?'Ваш профиль':'Пример профиля'} · Ответы модели могут быть ошибочны. Сверяйте выводы с источниками.</small>
 <div id="transcript">${transcript()}</div>
 <div id="pending" role="status"></div>
 <div class="promptList">${prompts.map((q,i)=>`<button data-suggest="${i}">${['Разбор','Сравнение','Риски','Клиенты','Адаптация','План'][i]}</button>`).join('')}</div>
 <form id="askForm"><textarea maxlength="650" placeholder="Что вы хотите проверить?" aria-label="Вопрос аналитику" required></textarea>
 <div class="modelRow"><select aria-label="Локальная модель" id="modelKey">${Object.entries(modelLabel).map(([v,k])=>`<option value="${v}" ${read(lite?'mobileModel':'model','small')===v?'selected':''}>${k}</option>`).join('')}</select><button class="btn primary" type="submit">${I('send')}Спросить</button><button class="btn" type="button" data-halt>Стоп</button></div>
 <label class="liteToggle"><input type="checkbox" id="lite" ${lite?'checked':''}>Экономный режим · короткий ответ</label>
 <small>При первом запросе браузер загрузит выбранную модель с Hugging Face. Нужны свободная память и время. Вопросы, профиль и история остаются здесь.</small>
 <details><summary>Модель и приватность</summary>Бесплатный запуск на процессоре через WebAssembly. Версия 1.7B требует больше памяти. При нехватке места загрузка может повториться. В контекст входят выбранные материалы и выдержки двух последних ответов. Модель не ищет в интернете.
 <p>Если загрузка заблокирована, выберите тот же файл GGUF с устройства. Проверяем контрольную сумму.</p>
 <input id="gguf" type="file" accept=".gguf" aria-label="Загрузить GGUF"><div class="buttons"><button type="button" data-evict>Удалить кэш моделей</button></div></details></form></div>`)
 $('#lite').onchange=e=>{
  save('lite',e.target.checked)
  $('#modelKey').value=read(e.target.checked?'mobileModel':'model','small')
  modelFile=null;$('#gguf').value=''
 }
 $('#askForm').onsubmit=e=>{e.preventDefault();ask()}
 $('#gguf').onchange=e=>modelFile=e.target.files[0]
 $('#modelKey').onchange=()=>{modelFile=null;$('#gguf').value=''}
 $('#askForm textarea').onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();$('#askForm').requestSubmit()}}
 updateJob()
 if(thread.turns.length||job)$('#pending').scrollIntoView?.({block:'center'})
}
function updateJob(){
 const el=$('#pending')
 if(!el)return
 $('#chatPane').classList.toggle('running',!!job)
 for(const b of document.querySelectorAll('#chatPane button:not([data-halt]),#askForm select,#askForm input,#askForm textarea'))b.disabled=!!job
 if(job)$('#askForm textarea').value=job.q
 el.textContent=job?job.text:''
}
function selectScope(){
 const selected=threadCards()
 const pool=[...selected,...items.filter(x=>!selected.includes(x)).sort(byFit)]
 modal('Материалы для анализа',`<small>Выберите до четырёх карточек или оставьте список пустым для автоматического поиска.</small><div class="buttons"><button class="btn primary" data-attach>В чат</button><button data-uncheck>Снять выбор</button></div>
 <input id="topicSearch" type="search" placeholder="Найти тему" aria-label="Поиск темы"><div id="pool">${pool.map(x=>`<label class="task"><input type="checkbox" value="${items.indexOf(x)}" ${selected.includes(x)?'checked':''}>${esc(x.name)} · ${x.evidence?'Pain Radar':'Бизнес'}</label>`).join('')}</div>`)
 $('#topicSearch').oninput=e=>{for(const l of document.querySelectorAll('#pool label'))l.hidden=!l.textContent.toLowerCase().includes(e.target.value.toLowerCase())}
 $('#pool').onchange=e=>{if(document.querySelectorAll('#pool :checked').length>4){e.target.checked=false;notify('Максимум четыре темы')}}
}
function library(){
 if(job)return showChat()
 modal('История исследований','<small>Только в этом браузере. В каждом ответе сохранён снимок материалов.</small><div class="buttons"><button class="btn" data-chat>В чат</button><button class="btn" data-newchat>Новое исследование</button></div>'+researchLog.map((t,i)=>`<div class="historyLine"><button data-resume="${i}">${esc(t.turns[0].q.slice(0,90))}<small>${stamp(t.turns.at(-1).time)} · ответов ${t.turns.length}</small></button>${btn('x','forget',i,'','Удалить исследование')}</div>`).join(''))
}
async function ask(){
 const box=$('#askForm textarea'),q=box.value.trim()
 if(!q||job)return
 const lite=$('#lite').checked
 const xs=thread.lab?[]:thread.urls.length?threadCards():findFocus(items,q,matchScore)
 if(!thread.lab&&(!xs.length||thread.urls.length&&xs.length!==thread.urls.length)){$('#pending').textContent='Выберите доступные карточки.';return}
 const key=$('#modelKey').value,profile=founderLine()
 const currentProject=thread.lab?.id&&labProjects.find(p=>p.id===thread.lab.id)
 if(currentProject)thread.lab=labPacket(currentProject.h,currentProject.sources,currentProject)
 const refs=thread.lab?[thread.lab]:xs.map(x=>{
  const r=dailyRank().find(a=>a.x===x)
  const extra=r&&xs.length===1?' '+decisionBrief(r):''
  return {name:x.name,data:contextLine(x,xs.length>1)+extra,links:[...(x.evidence||[x]),...(extra?decisionRefs(r):[])].map(({source,url})=>({source,url}))}
 })
 const lines=lite?refs.map((r,i)=>r.mobile||'Аудитория: '+xs[i].audience.slice(0,100)+'. '+compactRecord(r.data,q,refs.length)):refs.map(r=>r.data)
 const prompt=analystPrompt(q,lines,profile,lite?thread.turns.slice(-1):thread.turns,lite)
 const controller=new AbortController()
 const report=text=>{
  if(controller.signal.aborted)return
  job.text=text
  const el=$('#pending')
  if(el)el.textContent=text
 }
 job={controller,q,text:'Подготавливаю материалы…'}
 try{save(lite?'mobileModel':'model',key)}catch{}
 updateJob()
 let error='',answer
 try{
  const {generate}=await import('/analyst.mjs')
  answer=await generate({key,lite,limit:lite?240:540,prompt,signal:controller.signal,progress:report,token:report,file:modelFile})
 }catch(e){
  error=controller.signal.aborted?'Запрос остановлен.':e.message==='context'?'Слишком много текста. Выберите меньше карточек или начните новый чат.':
   ['integrity','size'].includes(e.message)?'Файл не совпадает с выбранной моделью. Проверьте версию GGUF.':'Модель не запустилась. Проверьте сеть и свободную память, используйте 0.6B или локальный файл GGUF. Ответ не сгенерирован.'
 }
 job=null;modelFile=null
 if(answer){
  if(!thread.lab&&!thread.urls.length)thread.urls=xs.map(x=>x.url)
  thread.turns.push({q,a:answer,model:modelLabel[key],refs:refs.map((r,i)=>({name:r.name,links:r.links,data:lines[i]})),profile,time:Date.now()})
  researchLog=[thread,...researchLog.filter(t=>t.id!==thread.id)]
  try{save('research',researchLog)}catch{error='Недостаточно места для сохранения. Удалите старые исследования.'}
 }
 if(answer&&thread.lab&&page===6&&labProject()?.id===thread.lab.id)showDesk()
 if($('#chatPane')&&dlg.open){
  showChat()
  if(!answer)$('#askForm textarea').value=q
  $('#pending').textContent=error
 }else notify(error||'Исследование готово · AI Analyst')
}
function intelligenceAction(d){
 if('founder'in d)profileForm()
 else if('defaults'in d)changeProfile(null)
 else if('insight'in d)insight(+d.insight)
 else if('example'in d)saveCase(+d.example,null)
 else if('research'in d)newThread([items[d.research]])
 else if('multichat'in d)newThread(cmp.map(lookup).filter(Boolean))
 else if('chat'in d)showChat()
 else if('newchat'in d)newThread()
 else if('library'in d)library()
 else if('scope'in d)selectScope()
 else if('uncheck'in d)document.querySelectorAll('#pool input').forEach(el=>el.checked=false)
 else if('attach'in d){thread.urls=Array.from(document.querySelectorAll('#pool :checked'),el=>items[el.value].url);showChat()}
 else if('resume'in d){thread=researchLog[d.resume];showChat()}
 else if('forget'in d){
  const target=researchLog[+d.forget]
  if(target)confirmAction('Удалить исследование?','Диалог и сохранённые результаты будут удалены с этого устройства.').then(yes=>{
   if(!yes||!researchLog.includes(target))return
   researchLog.splice(researchLog.indexOf(target),1);if(thread===target)thread=null;save('research',researchLog);library()
  })
 }
 else if('suggest'in d){const box=$('#askForm textarea');box.value=prompts[d.suggest];box.focus()}
 else if('halt'in d){job?.controller.abort();$('#pending').textContent='Останавливаю расчёт…'}
 else if('evict'in d){
  modelFile=null
  $('#gguf').value=''
  import('/analyst.mjs').then(m=>m.clearModel()).then(()=>$('#pending').textContent='Кэш моделей удалён').catch(()=>notify('Не удалось удалить кэш'))
 }
 else return false
 return true
}
