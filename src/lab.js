const labProjects=hydrateProjects(read('projects',[]))
let labSaved=true
// Another open tab may have added a project since this view was mounted.
window.addEventListener('storage',e=>{
 if(e.key!=='br:projects'||!labSaved)return
 const incoming=hydrateProjects(read('projects',[]))
 labProjects.splice(0,labProjects.length,...incoming)
 if(page===6){
  if($('#labDesk').contains(document.activeElement))notify('Проекты обновлены в другой вкладке')
  showDesk()
 }
})
let activeProject=read('lastProject',null),labTab=0
let fusionConfig={mode:'match',business:'',pain:'',market:''},drafts=[],fusionOffset=0
const labNames=['Исследование','Эксперименты','Бизнес-модель','MVP с Codex','Клиенты']
const labModes={match:'Улучшить продукт',cross:'На стыке отраслей',local:'Перенести на рынок',model:'Сменить монетизацию'}
const labEntry='<button class="btn" data-desk="6">'+I('flask-conical')+'Business Lab</button><button class="btn" data-desk="7">'+I('combine')+'Idea Fusion</button>'
const labProject=()=>labProjects.find(p=>p.id===activeProject)
const initialTest=h=>({claim:'Клиент готов оплатить пилот «'+h.name+'».',method:h.test,metric:'Согласия на платный пилот',target:'1',observed:'',outcome:'',date:''})
const labEvidence=x=>({url:x.url,name:x.name,category:x.category,problem:x.problem,rivals:x.rivals,
 refs:(x.evidence||[x]).map(e=>({source:e.source,url:e.url,date:e.date,summary:e.summary||e.ru,product:e.product}))})
function labSources(sources){
 return sources.map(s=>`<details class="labSource"><summary>${esc(s.name)} · ${s.refs.length}</summary>${s.refs.map(e=>`<p>${source(e)} · ${esc(e.date)} ${esc(e.product||'')}<br>${esc(e.summary)}</p>`).join('')}</details>`).join('')
}
function labPacket(h,sources,project){
 const notes=project?.notes||{},values=project?.money||scenarioFor(h)
 const tests=project?.tests.filter(t=>t.outcome.trim()).map(t=>[t.claim,t.metric,t.observed,t.outcome].join(' · ')).join(' / ')||''
 const rivals=(project?.rivals||[]).map(r=>[r.name,priced(r.price),r.limit].join(' · ')).join('; ')
 const personalNotes=Object.entries(notes).map(([k,v])=>k+' — '+v).join('; ')+' '+rivals
 const core='Непроверенная гипотеза «'+(project?.title||h.name)+'». Аудитория: '+h.audience+'. Идея: '+h.mvp+'. Оплата: '+priced(h.money)
 const calc=(project?.edited?'Сценарий автора':'Условный пример')+' '+currency+': '+financialSummary(values)
 const facts=sources.map(s=>s.name+' — '+s.refs[0]?.summary).join(' / ')
 const user=(project?'Следующий шаг — '+flowFor(project).next+'. '+pipelineResult(project)+' ':'')+'Наблюдения автора (не проверены): '+tests.slice(-350)+' '+personalNotes.slice(-350)
 return {name:project?.title||h.name,id:project?.id,links:sources.flatMap(s=>s.refs.map(({url,source})=>({url,source}))).concat((project?.rivals||[]).filter(r=>rivalLink(r.link)!=='hidden').map(r=>({source:r.name||'Конкурент',url:r.link.trim()}))),
  data:[core,priced(h.rationale),h.advantage,'Альтернативы: '+h.rivals,h.test,calc,user,'Источники о прототипах: '+facts].join('\n').slice(0,3800),
  mobile:[core.slice(0,440),calc,user.slice(0,245),'Исходные темы: '+facts.slice(0,220)].join('\n')}
}
function labOpen(id,tab=0){
 if(dlg.open)dlg.close()
 activeProject=id;labTab=tab
 try{save('lastProject',id)}catch{notify('Не хватает места на устройстве')}
 go(6)
}
function storeProject(){
 const p=labProject()
 if(p)p.changed=Date.now()
 const msg=$('#labStatus')
 try{save('projects',labProjects);labSaved=true;if(msg)msg.textContent='Сохранено на устройстве'}
 catch{labSaved=false;if(msg)msg.textContent='Не сохранено · экспортируйте проект';notify('Не хватает места для проекта');return false}
 return true
}
function startLab(h,sources){
 const old=labProjects.find(p=>p.h.key===h.key)
 if(old)return labOpen(old.id)
 const now=Date.now()
 const project={id:now,h,sources,title:h.name,created:now,changed:now,notes:{},tests:[initialTest(h)],done:[],money:{...(cases[h.key]||scenarioFor(h))},edited:!!cases[h.key]}
 labProjects.unshift(project)
 activeProject=now;storeProject();labOpen(now)
}
function labPick(){
 const choices=items.slice().sort(byFit)
 modal('Новый проект',`<p>Выберите основу исследования из любого радара.</p><input type="search" id="topicSearch" placeholder="Поиск по названию или отрасли" aria-label="Поиск карточки"><div id="labPick">${choices.map(x=>`<button data-create-lab="${items.indexOf(x)}"><b>${esc(x.name)}</b><small>${x.evidence?'Pain Radar':'Business Radar'} · ${esc(x.category)}</small></button>`).join('')}</div>`)
 $('#topicSearch').oninput=e=>{for(const el of document.querySelectorAll('#labPick button'))el.hidden=!el.textContent.toLowerCase().includes(e.target.value.toLowerCase())}
}
const labCompleted=p=>p.tests.filter(t=>experimentResult(t)==='Порог достигнут'||experimentResult(t)==='Ниже порога').length
function labShelf(){
 return `<div class="labTitle"><div><small>Личная лаборатория</small><h2>Мои проекты · ${labProjects.length}</h2></div><button class="btn primary" data-new-lab>${I('plus')}Новый проект</button></div>
 ${labProjects.length?`<div class="labCards">${[...labProjects].sort((a,b)=>b.changed-a.changed).map(p=>`<button class="labBox projectTile" data-open-lab="${p.id}"><small>${p.h.origin?esc(p.h.origin):p.h.generated?'Idea Fusion':p.h.inputs[0].startsWith('pain:')?'Pain Radar':'Business Radar'} · ${stamp(p.changed)}</small><b>${esc(p.title)}</b><progress value="${p.done.length}" max="6"></progress><small>MVP · ${p.done.length}/6　Эксперименты · ${labCompleted(p)}/${p.tests.length}</small></button>`).join('')}</div>`:
 `<div class="labBox labWelcome"><span>${I('flask-conical')}</span><h2>От первого сигнала до пилота</h2><p>Возьмите идею или жалобу из ленты. Изучите рынок, задайте критерий успеха и запишите результаты проверки. Для новой комбинации откройте Idea Fusion.</p><div class="buttons"><button class="btn fit" data-new-lab>Выбрать карточку</button><button class="btn" data-desk="7">Собрать гипотезу ${I('arrow-right')}</button></div></div>`}
 <p class="labFoot">Проекты и заметки сохраняются в этом браузере. Скачайте отчёт, прежде чем очищать данные сайта.</p>`
}
function labMetrics(h,values=scenarioFor(h)){
 const r=labFit(h,personal(),values,evaluateLocal)
 return `<div class="labNumbers"><div><b>${r.fit}</b><small>Подходит мне</small></div>${h.generated?`<div><b>${h.novelty}</b><small>Уникальность</small></div>`:''}<div><b>${r.duration} нед.</b><small>Оценка срока</small></div><div><b>${cashText(values.mvp)}</b><small>Оценка MVP</small></div></div>
 <details><summary>Как читать оценки</summary>${founder?'Ваш профиль':'Пример профиля'}. Из 100 баллов пригодности 80% даёт доступность самостоятельной разработки (срок, бюджет, сложность), 20% — отрасль. Убыточный сценарий снижает балл с поправкой на отношение к риску. Спрос не переносится. ${h.generated?'Уникальность — 100 минус максимальное сходство слов названия, MVP и аудитории с базой на момент генерации. Ближайшая запись — «'+esc(h.nearest)+'». Это не оценка мирового рынка. Для примера берём больший бюджет и больший срок двух карточек плюс неделю на интеграцию.':''}</details>`
}
function labNote(p,key,placeholder){
 return `<label>${esc(key)}<textarea data-note="${esc(key)}" maxlength="2500" placeholder="${esc(placeholder)}">${esc(p.notes[key]||'')}</textarea></label>`
}
function labSection(label,value){
 return `<h3>${label}</h3><p>${esc(priced(value))}</p>`
}
function labResearch(p){
 const h=p.h
 const peers=items.filter(x=>x.category===h.category&&!h.inputs.includes(x.url))
 const gaps=items.filter(x=>x.evidence&&(h.inputs.includes(x.url)||x.category===h.category))
 const related=fusionPairs(items,{business:h.inputs[0]},matchScore).filter(q=>!gaps.includes(q.p)).slice(0,3)
 const count=unique(p.sources.flatMap(s=>s.refs.map(e=>e.source))).length
 return `<h2>Рынок и потребность</h2>${labSection('Гипотеза',h.rationale)}
 <div class="labHint">${esc(h.category)} · сопоставимых карточек в базе ${peers.length}. Площадок в исходных материалах ${count}. Размер рынка и продажи неизвестны.</div>
 ${reachPanel(p)}${labSection('Аудитория',h.audience)}${labSection('Проблема',h.problem)}
 ${gaps.length?'<h3>Запросы из Pain Radar</h3>'+gaps.slice(0,5).map(x=>`<button class="notice" data-detail="${items.indexOf(x)}">${esc(x.name)} · ${x.evidence.length} публ. ${I('arrow-right')}</button>`).join(''):'<small>В этой отрасли прямых обращений в Pain Radar пока нет.</small>'}
 ${related.length?'<h3>Смежные жалобы</h3><small>Похожая задача в другой отрасли. Проверьте переносимость у своих клиентов.</small>'+related.map(({p:x,rule})=>`<button class="notice" data-detail="${items.indexOf(x)}">${esc(x.name)} · ${esc(rule[2])} ${I('arrow-right')}</button>`).join(''):''}
 ${labNote(p,'Сегмент и география','Кто уже платит за обходной путь? Как часто возникает проблема?')}
 ${labSection('Конкуренты и альтернативы',h.rivals)}
 ${peers.length?'<h3>Смежные решения из каталога</h3>'+peers.slice(0,3).map(x=>`<button class="notice" data-detail="${items.indexOf(x)}">${esc(x.name)} ${I('arrow-right')}</button>`).join(''):''}
 ${labSection('Предполагаемое преимущество',h.advantage)}
 ${rivalMatrix(p)}
 ${labNote(p,'Незакрытые потребности','Запишите факты интервью отдельно от интерпретации')}
 ${labNote(p,'Наше отличие','Какой измеримый результат предложим клиенту?')}`
}
function labTests(p){
 const field=(t,k,title,type)=>`<label>${title}${type?`<input type="${type}" data-field="${k}" value="${esc(t[k])}" ${type==='number'?'min="0" max="1000000000" step="any"':'maxlength="200"'}>`:`<textarea data-field="${k}" maxlength="1600">${esc(t[k])}</textarea>`}</label>`
 return `<h2>Проверка гипотез</h2><p>Задайте минимальный результат до запуска. Отдельно запишите, что произошло. Выполнение критерия в одной выборке не доказывает спрос на всём рынке.</p>
 ${p.tests.map((t,i)=>`<section class="experiment" data-test="${i}"><div class="labTitle"><b>Тест ${i+1}</b><span data-outcome class="tag">${experimentResult(t)}</span></div>
 ${field(t,'claim','Гипотеза')}${field(t,'method','Как проверяем')}
 ${field(t,'metric','Что измеряем','text')}
 <div class="machineFields">${field(t,'target','Порог ≥','number')}${field(t,'observed','Получено','number')}</div>
 ${field(t,'outcome','Наблюдения, размер выборки и решение')}${field(t,'date','Дата проверки','date')}
 ${i?'<button class="removeLab" data-remove-test="'+i+'">Удалить эксперимент</button>':''}</section>`).join('')}
 <button class="btn fit" data-more-test>${I('plus')}Ещё эксперимент</button>`
}
function labMoney(p){
 return `<h2>Бизнес-модель</h2>${labSection('Плательщик',p.h.audience)}${labSection('Механизм оплаты',p.h.money)}
 ${labSection('Вариант для второго предложения',p.h.alternative)}
 ${labNote(p,'Предложение и канал продаж','Ценность для покупателя, тариф, канал сделки, партнёры и ограничения')}
 <h3>Экономика MVP</h3><small id="caseLabel">${p.edited?'Ваш сценарий':'Условный пример'} · ${currency}. Учтите затраты на привлечение покупателя.</small>
 <form id="labMoney"><div class="machineFields">${fields([['mvp','MVP, разово',0,1000000000,.01],['fixed','Постоянные / мес.',0,1000000000,.01],['price','Цена продажи',0,1000000000,.01],['variable','Затраты на продажу',0,1000000000,.01],['volume','Продаж / мес.',1,1000000]],p.money)}</div></form>
 <div id="labScenario">${scenarioView(p.money)}${conversionDetails(p.money)}</div>${labNote(p,'Ключевые расходы и ресурсы','Затраты команды, поставщики и ограничения при масштабировании')}`
}
function labMvp(p){
 return `<h2>Сборка с Codex</h2><p>Границы первой версии — ${esc(p.h.mvp)}.</p>
 <progress max="6" value="${p.done.length}"></progress>${labTasks(p.h).map((text,i)=>`<label class="task"><input type="checkbox" data-lab-step="${i}" ${p.done.includes(i)?'checked':''}>${i+1}. ${esc(text)}</label>`).join('')}
 <h3>Задание для Codex</h3><p class="labHint">${esc('Создай минимальную версию «'+p.title+'». Пользователи — '+p.h.audience+'. Основной сценарий — '+p.h.mvp+'. Лимит внешних расходов '+cashText(p.money.mvp)+'. Без платных подключений. Покрой ключевой сценарий тестами и опиши запуск и откат. Используй синтетические примеры.')}</p>
 ${labNote(p,'Результат сборки','Ссылка на сборку, результаты тестов, ошибки и следующий шаг')}`
}
function labCustomers(p){
 const a=p.h
 const channels=/производ|строител|логист|торгов|транспорт/i.test(a.category)?'отраслевые ассоциации и каталоги поставщиков':/образован|разработ|документ/i.test(a.category)?'профильные сообщества специалистов и учебные группы':'местные бизнес-сообщества и профильные чаты'
 return `<h2>Первые клиенты</h2>${labSection('1 · Найти собеседников','Сегмент — '+a.audience+'. Проверьте два канала — '+channels+'. Получите разрешение на интервью у пяти участников.')}
 ${labSection('2 · Провести интервью','«Как вы сейчас решаете задачу „'+a.name+'“? Покажете последний случай? Каких затрат он потребовал?» Сначала изучите текущий процесс, затем предложите прототип.')}
 ${labSection('3 · Проверить продажу',a.test)}
 ${labSection('4 · Решить, продолжать ли','Сравните затраты на два канала, число демонстраций и оплат. Если заявки не переходят в оплату, проверьте альтернативу — '+a.alternative+'.')}
 ${pipelineView(p)}${labNote(p,'Воронка и выводы','Канал, число контактов, интервью, пилотов, оплат и стоимость привлечения. Без персональных данных.')}`
}
function labProjectView(p){
 const related=researchLog.filter(t=>t.lab?.id===p.id)
 return `<div class="labTitle"><button data-projects>${I('arrow-left')} Мои проекты</button><small id="labStatus">${labSaved?'Сохранено на устройстве':'Не сохранено · экспортируйте проект'}</small></div>
 <div class="labTitle"><h2>${esc(p.title)}</h2><div class="buttons"><button class="btn fit" data-project-chat>${I('sparkles')}AI Analyst</button>${btn('download','lab-export',1,'btn','Скачать отчёт')}${btn('notebook-pen','rename-lab',1,'btn','Переименовать')}${btn('trash-2','delete-lab',1,'btn','Удалить проект')}</div></div>
 ${projectRouteView(p)}<div class="labWorkspace"><div class="labRail"><div class="labTabs">${labNames.map((name,i)=>`<button data-lab-tab="${i}" class="${i===labTab?'active':''}">${I(['scan-text','flask-conical','wallet','code-xml','hand-coins'][i])}${name}</button>`).join('')}</div>
 <div class="labBox labSide"><small id="labProgress">${progressSummary(p)}</small><div id="labFit">${labMetrics(p.h,p.money)}</div>
 <h3>Первоисточники</h3>${labSources(p.sources)}
 ${related.length?'<h3>Диалоги проекта</h3>'+related.map(t=>'<button class="notice" data-resume="'+researchLog.indexOf(t)+'">'+esc(t.turns[0].q.slice(0,70))+'</button>').join(''):''}
 </div></div>
 <div class="labBox labEditor"><small>${p.h.origin?esc(p.h.origin)+' · гипотеза':p.h.generated?'Idea Fusion · гипотеза без подтверждения спроса':'Рабочая гипотеза'} · ${esc(p.h.category)}</small>
 ${[labResearch,labTests,labMoney,labMvp,labCustomers][labTab](p)}
 <div class="buttons"><button class="btn fit" data-lab-tab="${(labTab+1)%5}">${labNames[(labTab+1)%5]}${I('arrow-right')}</button></div></div></div>`
}
const progressSummary=p=>'MVP · '+p.done.length+'/6　Тестов с результатом · '+labCompleted(p)+'/'+p.tests.length
function projectInput(el){
 const p=labProject(),d=el.dataset
 if(!p||!el.closest('.labEditor'))return
 if('note'in d)p.notes[d.note]=el.value
 else if('reach'in d){
  if(!el.validity.valid){$('#reachResult').textContent='Укажите целое число от 1 до 1 000 000';return}
  p.reach??={}
  p.reach[d.reach]=el.value
  $('#reachResult').textContent=assessReach(p)
 }else if('rival'in d){
  const row=el.closest('[data-rival-index]')
  if(!p.rivals?.[row.dataset.rivalIndex])return showDesk()
  p.rivals[row.dataset.rivalIndex][d.rival]=el.value
  if(d.rival==='price')row.querySelector('[data-price-preview]').textContent=pricePreview(el.value)
  if(d.rival==='link'){
   const a=row.querySelector('a')
   a.hidden=rivalLink(el.value)==='hidden'
   if(!a.hidden)a.href=el.value
   else a.removeAttribute('href')
  }
 }else if('field'in d){
  if(!el.validity.valid){$('#labStatus').textContent='Проверьте значение · не сохранено';return}
  const section=el.closest('[data-test]'),t=p.tests[section.dataset.test]
  if(!t)return showDesk()
  t[d.field]=el.value
  section.querySelector('[data-outcome]').textContent=experimentResult(t)
 }else if('labStep'in d){
  p.done=p.done.filter(n=>n!==+d.labStep)
  if(el.checked)p.done.push(+d.labStep)
  $('.labEditor progress').value=p.done.length
 }else if(el.form?.id==='labMoney'){
  if(!el.form.checkValidity()){$('#labScenario').textContent='Проверьте числа · расчёт не сохранён';return}
  p.money=stampAmounts(numbers(el.form),p.money);p.edited=true
  $('#caseLabel').textContent='Ваш сценарий · '+currency
  $('#labScenario').innerHTML=scenarioView(p.money)+conversionDetails(p.money)
  $('#labFit').innerHTML=labMetrics(p.h,p.money)
 }else return
 $('#labProgress').textContent=progressSummary(p)
 $('.roadmap').outerHTML=projectRouteView(p)
 storeProject()
}
document.addEventListener('input',e=>projectInput(e.target))
function projectReport(p){
 const h=p.h,v=p.money,r=economics(v)
 const text=[p.title,flowFor(p).next,pipelineResult(p),'Рабочая гипотеза. Подтверждение спроса на новый продукт отсутствует.',priced(h.rationale),h.problem,h.audience,h.rivals,h.advantage,priced(h.money),priced(h.alternative),h.test,assessReach(p),...(p.rivals||[]).map(x=>[x.name,priced(x.price),x.limit,x.link].join(' · ')),
 ...Object.entries(p.notes).map(([k,v])=>k+' — '+v),'Эксперименты',
 ...p.tests.map(t=>[t.claim,t.method,t.metric,'Порог '+t.target+' · факт '+t.observed,t.outcome,t.date,experimentResult(t)].join('\n')),
 (p.edited?'Ваши допущения':'Пример')+' · '+currency+' · ЦБ РФ на '+quote.date+'. MVP '+cashText(v.mvp)+', цена '+cashText(v.price)+', на продажу '+cashText(v.variable)+', постоянные '+cashText(v.fixed)+', порог '+(r.threshold??'недостижим'),
 ...conversionLines(v),...r.scenarios.map(s=>s.orders+' продаж · остаток '+cashText(s.net)+' до налогов'),...labTasks(h).map((t,i)=>(p.done.includes(i)?'[x] ':'[ ] ')+t),
 'Источники',...p.sources.flatMap(s=>s.refs.map(e=>e.source+' · '+e.date+' · '+e.url+'\n'+e.summary))]
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([text.join('\n\n')],{type:'text/plain;charset=utf-8'}))
 a.download='Business-Lab-'+p.id+'.txt';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)
}
function fuseOptions(xs,value){
 return '<option value="">Автоподбор</option>'+xs.map(x=>`<option value="${esc(x.url)}" ${value===x.url?'selected':''}>${esc(x.name)}</option>`).join('')
}
function fusionPanel(){
 const f=fusionConfig
 return `<div class="labTitle"><div><small>Из материалов двух радаров</small><h2>Соберите новую гипотезу</h2></div></div>
 <form id="fusionForm" class="labBox">
 <div class="fusionControls"><label>Подход<select name="mode">${Object.entries(labModes).map(([v,k])=>`<option value="${v}" ${v===f.mode?'selected':''}>${k}</option>`).join('')}</select></label>
 <label>Business Radar<select name="business">${fuseOptions(items.filter(x=>!x.evidence),f.business)}</select></label>
 <label>Pain Radar<select name="pain">${fuseOptions(painItems(),f.pain)}</select></label>
 <label id="targetMarket" ${f.mode==='local'?'':'hidden'}>Целевой рынок<input name="market" maxlength="70" value="${esc(f.market||personal().market)}" placeholder="Например, Казахстан"></label>
 <button class="btn primary" type="submit">${I('shuffle')}Объединить</button></div>
 <small id="fusionHelp">Подбор по общим задачам, свежести и профилю. Автоподбор предлагает до трёх вариантов. Можно выбрать обе карточки вручную.</small></form>
 <div id="fusionOutput"></div>`
}
function generateFusion(more=false){
 const form=$('#fusionForm'),config=Object.fromEntries(new FormData(form))
 config.market=config.market.trim()
 const target=config.market.toLowerCase(),local=config.mode==='local'
 const aliases={us:['сша','соединённые штаты','usa'],gb:['uk','великобритания','британия'],ru:['россия','рф','российская федерация']}
 const targetCodes=unique(items.flatMap(countryCodes)).filter(c=>[c,countryName(c).toLowerCase(),...(aliases[c]||[])].includes(target))
 const available=items.filter(x=>!local||x.evidence||!targetCodes.includes(x.country))
 const pool=fusionPairs(available,config,matchScore)
 fusionOffset=more&&pool.length?(fusionOffset+3)%pool.length:0
 fusionConfig=config
 drafts=distinctPairs(pool,fusionOffset).map(pair=>{
  const h=newConcept(pair,{...config,origin:pair.a.country?countryName(pair.a.country):''},items)
  return {h,sources:[pair.a,pair.p].map(labEvidence)}
 })
 const output=$('#fusionOutput')
 if(!drafts.length){
  output.innerHTML='<div class="labBox"><p>'+ (local?'Укажите целевой рынок и выберите карточку с другим известным рынком публикации.':config.mode==='cross'?'Выберите разные отрасли.':'Недостаточно связей. Попробуйте выбрать обе карточки вручную.')+'</p></div>'
  return
 }
 output.innerHTML=`<div class="labTitle"><h3>Гипотезы · ${drafts.length}</h3>${pool.length>3?'<button data-rotate>'+I('refresh-cw')+'Другие варианты</button>':''}</div>
 <p class="labHint">Источники описывают исходные задачи. Спрос, успех на другом рынке и преимущества новой комбинации не подтверждены.</p>
 <div class="labCards">${drafts.map(({h,sources},i)=>`<section class="labBox concept">
 <small class="violet">${esc(sources.map(s=>s.category).join(' × '))}</small><h2>${esc(h.name)}</h2>
 ${labMetrics(h)} <div class="buttons"><button class="btn fit" data-fuse-lab="${i}">${I('flask-conical')}${labProjects.some(p=>p.h.key===h.key)?'Открыть проект':'В Business Lab'}</button>
 <button class="btn" data-fuse-chat="${i}">${I('sparkles')}AI Analyst</button></div><p>${esc(priced(h.rationale))}</p>${labSection('Клиенты',h.audience)}${labSection('Отличие',h.advantage)}${labSection('Монетизация',h.money)}
 <details><summary>Альтернативная модель и MVP</summary><p>${esc(priced(h.alternative))}</p><p>${esc(h.mvp)}</p></details>
 ${labSection('Проверка спроса',h.test)}<h3>Источники комбинации</h3>${labSources(sources)}
</section>`).join('')}</div>`
}
function showDesk(){
 if(page>=8)return marketDesk()
 const p=labProject(),fusion=page===7
 $('#labDesk').innerHTML=`<div class="deskBar"><div>${labEntry}${marketTabs}</div><button data-page="4">${I('arrow-left')}Главная</button></div>
 ${fusion?fusionPanel():p?labProjectView(p):labShelf()}`
 if(fusion){
  const form=$('#fusionForm')
  form.elements.mode.onchange=()=>{
   const loc=form.elements.mode.value==='local'
   $('#targetMarket').hidden=!loc
   $('#fusionHelp').textContent=loc?'Укажите другой целевой рынок. Учитываем только идеи с известной страной публикации.':'Выберите карточки или оставьте автоподбор.'
  }
  form.onsubmit=e=>{e.preventDefault();generateFusion()}
  form.oninput=()=>$('#fusionOutput').innerHTML=''
  generateFusion()
 }
 if($('#pipeline'))$('#pipeline').onsubmit=e=>{e.preventDefault();recordPipeline(p,e.target)}
 if($('#labMoney'))$('#labMoney').onsubmit=e=>e.preventDefault()
}
function deskAction(d){
 const p=labProject()
 if('desk'in d){if(dlg.open)dlg.close();if(+d.desk===6)labOpen(null);else go(+d.desk)}
 else if('projects'in d)labOpen(null)
 else if('newLab'in d)labPick()
 else if('createLab'in d){const x=items[d.createLab];startLab(originalHypothesis(x),[labEvidence(x)])}
 else if('mix'in d){
  const x=items[d.mix]
  fusionConfig={mode:'match',business:x.evidence?'':x.url,pain:x.evidence?x.url:'',market:''}
  dlg.close();go(7)
 }
 else if('rotate'in d)generateFusion(true)
 else if('openLab'in d)labOpen(+d.openLab)
 else if('fuseLab'in d){const draft=drafts[d.fuseLab];startLab(draft.h,draft.sources)}
 else if('fuseChat'in d){const draft=drafts[d.fuseChat];newThread([],labPacket(draft.h,draft.sources))}
 else if('projectChat'in d&&p)newThread([],labPacket(p.h,p.sources,p))
 else if('labTab'in d)labOpen(activeProject,+d.labTab)
 else if('addRival'in d){
  p.rivals??=[]
  p.rivals.push({name:'',price:'',link:'',limit:''})
  storeProject()
  $('.matrix').outerHTML=rivalMatrix(p)
  $('.rivalRow:last-of-type input').focus()
 }else if('rivalDelete'in d){
  const target=p.rivals[+d.rivalDelete]
  if(target)confirmAction('Удалить конкурента?','Записи о предложении, цене и ограничениях будут удалены.').then(yes=>{
   if(!yes||labProject()!==p||!p.rivals.includes(target))return
   p.rivals.splice(p.rivals.indexOf(target),1);storeProject();$('.matrix').outerHTML=rivalMatrix(p)
  })
 }else if('moreTest'in d){
  p.tests.push({claim:'',method:'',metric:'',target:'',observed:'',outcome:'',date:''})
  storeProject();showDesk();$('.experiment:last-of-type')?.scrollIntoView?.({block:'start'})
 }
 else if('removeTest'in d){
  const target=p.tests[+d.removeTest]
  if(target)confirmAction('Удалить эксперимент?','Результаты этого эксперимента также будут удалены.').then(yes=>{
   if(!yes||labProject()!==p||!p.tests.includes(target))return
   p.tests.splice(p.tests.indexOf(target),1);storeProject();showDesk()
  })
 }
 else if('labExport'in d)projectReport(p)
 else if('renameLab'in d){
  modal('Название проекта','<form id="labRename"><input aria-label="Название" required maxlength="120" value="'+esc(p.title)+'"><div class="buttons"><button class="btn primary">Сохранить</button></div></form>')
  $('#labRename').onsubmit=e=>{e.preventDefault();p.title=$('#labRename input').value.trim()||p.title;storeProject();dlg.close();showDesk()}
 }
 else if('deleteLab'in d){
  if(p)confirmAction('Удалить проект?','Проект будет удалён с этого устройства. Диалоги в истории AI Analyst сохранятся.').then(yes=>{
   if(!yes||labProject()!==p||!labProjects.includes(p))return
   labProjects.splice(labProjects.indexOf(p),1);activeProject=null;storeProject();labOpen(null)
  })
 }else return false
 return true
}
function labTools(i){
 return `<button class="btn" data-create-lab="${i}">${I('flask-conical')}Business Lab</button><button class="btn" data-mix="${i}">${I('combine')}Idea Fusion</button>`
}
function pricePreview(value){
 const result=priced(value)
 return result===value?'':result+' · ЦБ РФ на '+quote.date
}
function rivalMatrix(p){
 const entries=p.rivals||[]
 return `<section class="matrix"><h3>Сравнение предложений</h3>
 <small>Заполните по результатам проверки. Для пересчёта укажите валюту, например 15 USD в месяц. Сравнивайте одинаковые периоды и объёмы.</small>
 ${entries.map((r,i)=>`<div class="rivalRow" data-rival-index="${i}">${Object.entries({name:'Решение',price:'Цена и период',limit:'Ограничение',link:'Первоисточник (https://)'}).map(([field,label])=>`<label>${label}<input data-rival="${field}" aria-label="${label} ${i+1}" maxlength="420" value="${esc(r[field])}">${field==='price'?'<small data-price-preview>'+esc(pricePreview(r.price))+'</small>':''}</label>`).join('')}
 <a class="source" rel="noopener noreferrer" target="_blank" ${rivalLink(r.link)}>Открыть источник</a><button data-rival-delete="${i}">Убрать</button></div>`).join('')}
 <button class="btn fit" data-add-rival>${I('plus')}Добавить конкурента</button></section>`
}
function rivalLink(value){
 try{
  const url=new URL(value)
  if(url.protocol==='https:'&&!url.username&&!url.password)return 'href="'+esc(url.href)+'"'
 }catch{}
 return 'hidden'
}
function assessReach(p){
 const {buyers,orders}=p.reach||{}
 if(!buyers||!orders)return 'Укажите данные из своего исследования. Оценка учитывает цену продажи в бизнес-модели.'
 const capacity=+buyers*+orders
 const m=economics(p.money)
 return 'Потенциальный объём сегмента при полном охвате — '+capacity+' продаж в месяц ('+cashText(capacity*p.money.price)+'). '+
 (m.threshold===null?'При этой цене нет положительного вклада продажи.':m.threshold>capacity?'Даже весь сегмент не покроет постоянные расходы.':'Для покрытия постоянных расходов потребуется '+(m.threshold/capacity*100).toLocaleString('ru',{maximumFractionDigits:2})+'% этого объёма.')+' Это сценарий, не доказательство спроса.'
}
function reachPanel(p){
 return `<details class="reach"><summary>Оценить доступный сегмент</summary>
 <div class="machineFields">${Object.entries({buyers:'Доступных клиентов',orders:'Покупок в месяц на клиента'}).map(([key,title])=>`<label>${title}<input type="number" min="1" step="1" max="1000000" data-reach="${key}" value="${esc(p.reach?.[key]||'')}"></label>`).join('')}</div>
 <p id="reachResult" class="labHint">${assessReach(p)}</p>${labNote(p,'Основание оценки сегмента','Как считали клиентов и покупки, дата, ссылка на источник')}</details>`
}
