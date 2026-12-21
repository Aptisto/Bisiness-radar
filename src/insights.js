let founder=reprice(read('founder',null)),cases=Object.fromEntries(Object.entries(read('cases',{})).map(([k,v])=>[k,reprice(v)])),insights=new Map()
const personal=()=>founder||reprice(defaultFounder)
const inputCase=x=>cases[x.url]||scenarioFor(x)
const study=x=>{
 if(!insights.has(x))insights.set(x,evaluateLocal(x,personal(),inputCase(x),score(x),ageDays(x)))
 return insights.get(x)
}
const matchScore=x=>study(x).fit
const byFit=(a,b)=>matchScore(b)-matchScore(a)||study(b).demand-study(a).demand||b.date.localeCompare(a.date)
const dayKey=()=>new Date().toLocaleDateString('sv-SE',{timeZone:'Europe/Moscow'})

const smartActions=i=>`<div class="buttons"><button class="btn fit" data-insight="${i}">${I('chart-pie')}Подходит мне · ${matchScore(items[i])}</button><button class="btn" data-research="${i}">${I('sparkles')}AI Analyst</button>${labTools(i)}<button class="btn" data-watch-card="${i}">${I('radar')}Следить</button></div>`
const fields=(list,values)=>list.map(([key,title,min,max,step=1])=>`<label>${title}<input type="number" required name="${key}" min="${min}" max="${max}" step="${step}" value="${values[key]}"></label>`).join('')
const numbers=form=>Object.fromEntries([...new FormData(form)].map(([k,v])=>[k,Number(v)]))
const aiButtons='<button class="btn fit" data-chat>'+I('sparkles')+'AI Analyst</button><button class="btn" data-founder>'+I('circle-user-round')+'Мой профиль</button>'
function dayPanel(){
 $('#brief').innerHTML=decisionHome(founder?'По вашему профилю':'Пример профиля · настройте под себя')
}
function profileForm(){
 const p=personal()
 modal('Профиль предпринимателя',`<p>Подборка и оценка «Подходит мне» учитывают ваши ресурсы. Профиль хранится в этом браузере.</p>
 <form id="founderForm"><div class="machineFields">${fields([['budget','Бюджет MVP, '+symbols[currency],0,1000000000,.01],['hours','Часов в неделю',1,100],['deadline','Срок, нед.',1,104]],p)}
 <label>Опыт разработки${options('skill',['Начинающий','Базовый','Опытный'],p.skill)}</label>
 <label>Отрасль${options('sector',unique(['Любая',...items.map(x=>x.category),p.sector]),p.sector)}</label>
 <label>Допустимый риск${options('risk',['Низкий','Умеренный','Высокий'],p.risk)}</label></div>
 ${conversionDetails(p)}
 <label>Целевой рынок для аналитика<input name="market" maxlength="70" value="${esc(p.market)}" placeholder="Например, Казахстан"></label>
 <div class="buttons"><button class="btn primary">Сохранить профиль</button><button class="btn" type="button" data-defaults>Сбросить</button></div></form>`)
 $('#founderForm').onsubmit=e=>{
  e.preventDefault()
  const form=e.target
  const p={...stampAmounts(numbers(form),personal()),market:form.elements.market.value.trim()}
  for(const key of ['skill','sector','risk'])p[key]=$('#'+key).value
  changeProfile(p)
 }
}
function changeProfile(p){
 save('founder',p);founder=p
 dlg.close();render();notify(p?'Подборка пересчитана':'Включён пример профиля')
}
function scenarioView(v){
 const {unit,threshold,scenarios}=economics(v)
 const base=scenarios[1],margin=base.revenue?Math.round(base.net/base.revenue*100)+'%':'—'
 return `<div class="callout"><b>${threshold===null?'Положительной маржи нет':'Безубыточность · '+threshold+' продаж в месяц'}</b><br><small>Вклад одной продажи · ${cashText(unit)}. Маржа базового сценария · ${margin}. Для прибыли нужен объём выше точки равенства расходов и выручки.</small></div>
 <div class="scenarios">${scenarios.map((s,i)=>`<div><small>${['Осторожный','Базовый','Рост'][i]} · ${s.orders} шт.</small><strong class="${s.net<0?'negative':''}">${cashText(s.net)}</strong><small>Выручка ${cashText(s.revenue)}<br>Расходы ${cashText(s.expense)}<br>MVP · ${s.months===null?'не окупится':s.months+' мес.'}</small></div>`).join('')}</div>
 <small>Остаток в месяц до налогов и оплаты своего труда. Объём 50 / 100 / 150% от базы, неизменная цена. Срок возврата MVP отсчитывается с начала продаж при постоянном объёме. Это сценарии, не прогноз.</small>`
}
function insight(i){
 const x=items[i],r=study(x),v=inputCase(x),p=personal()
 const signals=x.evidence?x.evidence.map(e=>`<p>${source(e)} · ${date(e.date)}<br>${esc(e.summary)}</p>`).join(''):`<p>${source(x)} · ${date(x.date)}<br>${esc(x.ru)} ${esc(x.signal)}</p>`
 const bars=[['Сигналы спроса',r.demand],['Конкуренция',r.friction],['Сложность',r.effort],['Масштабирование',r.scale],['Риск',r.risk],['Соло с Codex',r.soloScore]]
 modal(x.name,`<div class="match"><strong>${r.fit}</strong><div><b>Подходит мне</b><small>${founder?'Ваш профиль':'Пример профиля'} · ${cashText(p.budget)} · ${p.hours} ч/нед.</small></div><button data-founder aria-label="Изменить профиль">${I('settings')}</button></div>
 <div class="buttons"><button class="btn primary" data-research="${i}">${I('sparkles')}Исследовать с ИИ</button><button class="btn" data-detail="${i}">Карточка</button><button class="btn" data-plan="${i}">План</button>${labTools(i)}<button class="btn" data-watch-card="${i}">${I('radar')}Следить</button></div>
 <h3>Оценки из 100</h3><div class="meters">${bars.map(([k,n])=>`<div>${k}<b>${n??'—'}</b><i style="--level:${n??0}%"></i></div>`).join('')}</div>
 <small>Для риска, конкуренции и сложности меньше — лучше. Баллы не являются вероятностью успеха.</small>
 <p>Соло с Codex · около ${r.duration} нед. при лимите ${p.deadline} нед. Бюджет MVP · ${cashText(v.mvp)}. Задача для ИИ — ${esc(x.ai)}.</p>
 <p>Масштабирование · ${r.repeat?'есть гипотеза повторных платежей':'нужно проверить повторяемость продаж'}. ${esc(x.transfer||'Проверьте, можно ли обслужить ещё десять клиентов без роста ручной работы.')}</p>
 <details><summary>Как получены баллы</summary>Базовый рейтинг даёт 14–26%, спрос 16%, доступность работы соло 34%, отрасль 10%, масштабирование 8%, запас по риску 6–18%. Соло зависит от бюджета, срока и сложности. Срок пересчитан с 15 ч/нед. с поправкой на опыт. Спрос учитывает давность, количество обращений, площадки и заявления об оплате. Масштабируемость оценена по модели оплаты, адаптации и сроку MVP. При неизвестной конкуренции для риска берём осторожное допущение 70/100.</details>
 <details><summary>Источники и факты · ${x.evidence?.length||1}</summary>${signals}</details>${scoreTrail(x)}
 <h3>Что может помешать</h3><ul>${r.warnings.map(w=>'<li>'+esc(w)+'</li>').join('')}</ul><p>Альтернативы для проверки · ${esc(x.rivals)}</p>
 <h3>Экономика проекта</h3><p>${esc(priced(x.money))}</p>
 <small>${cases[x.url]?'Ваши допущения':'Пример расчёта · замените условные значения своими'}. Валюта · ${currency}. Включите привлечение клиента в затраты на продажу.</small>
 <form id="moneyForm"><div class="machineFields">${fields([['mvp','MVP, разово',0,1000000000,.01],['fixed','Постоянные / мес.',0,1000000000,.01],['price','Цена продажи',0,1000000000,.01],['variable','Затраты на продажу',0,1000000000,.01],['volume','Продаж / мес.',1,1000000]],v)}</div>
 <div id="scenarios">${scenarioView(v)}${conversionDetails(v)}</div><div class="buttons"><button class="btn primary">Сохранить расчёт</button><button type="button" class="btn" data-example="${i}">Сбросить</button></div></form>
 <h3>Первые клиенты</h3><p>Найдите пять собеседников через профильные сообщества «${esc(x.category)}». Аудитория — ${esc(x.audience)}. Спросите о последнем случае и текущих затратах.</p>
 <p>${esc(x.test||'Покажите один результат — '+x.mvp+'. Предложите двум собеседникам платный пилот.')} До разработки зафиксируйте согласие на цену и критерий успеха.</p>
 <button class="btn fit" data-research="${i}">Задать вопрос аналитику</button>`)
 const f=$('#moneyForm')
 f.oninput=()=>$('#scenarios').innerHTML=f.checkValidity()?scenarioView(numbers(f))+conversionDetails(stampAmounts(numbers(f),v)):'Проверьте значения полей'
 f.onsubmit=e=>{e.preventDefault();saveCase(i,stampAmounts(numbers(f),v))}
}
function saveCase(i,v){
 if(v)cases[items[i].url]=v
 else delete cases[items[i].url]
 decisionCache=null;save('cases',cases);render();insight(i)
}
// Keep the base evidence trail independent of personal scenario/profile edits.
function recordSignals(){
 const log=read('scoreTrail',{})
 let changed=false
 for(const x of items){
  const events=log[x.url]||[],n=x.evidence?.length||1
  const last=events.at(-1),value=score(x),demand=study(x).demand
  if(last&&last.value===value&&last.n===n&&last.demand===demand)continue
  log[x.url]=[...events,{day:dayKey(),value,demand,n}].slice(-30)
  changed=true
 }
 if(changed)try{save('scoreTrail',log)}catch{notify('Не хватает места для истории оценок')}
}
function scoreTrail(x){
 const entries=read('scoreTrail',{})[x.url]||[]
 if(!entries.length)return ''
 return '<details><summary>История оценки · '+entries.length+'</summary><small>Последние изменения на этом устройстве при обновлениях ленты, включая изменение свежести.</small>'+entries.slice().reverse().map(e=>'<p>'+date(e.day)+' · рейтинг '+e.value+' · спрос '+e.demand+' · публикаций '+e.n+'</p>').join('')+'</details>'
}
