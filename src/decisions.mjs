// Score a next investigation, not the likelihood of a profitable business.
export function decisionRank(x,study,profile,values,trend,signals,watched,day){
 const withinYear=e=>e.date<=day&&Date.parse(day)-Date.parse(e.date)<=365*86400000
 const refs=new Map((x.evidence||[x]).filter(withinYear).map(e=>[e.url,e]))
 const sources=new Set([...refs.values()].map(e=>e.source))
 const fresh=[...refs.values()].filter(e=>Date.parse(day)-Date.parse(e.date)<=90*86400000)
 const paid=fresh.filter(e=>e.paid).length
 const recentSignals=signals.filter(e=>!refs.has(e.url)&&e.date<=day&&Date.parse(day)-Date.parse(e.date)<=90*86400000)
 const live=[...new Map(recentSignals.map(e=>[e.kind+'|'+e.url,e])).values()]
 const reviews=new Set(live.filter(e=>e.kind==='review').map(e=>e.url)).size
 const launches=live.filter(e=>e.kind==='launch').length
 const over=values.mvp>profile.budget||study.duration>profile.deadline
 const unviable=study.model.unit<=0
 const factors={
  fit:Math.round(study.fit*.52),
  demand:Math.round(study.demand*.2),
  diversity:Math.min(6,Math.max(0,sources.size-1)*3),
  payment:paid?7:0,
  recent:fresh.length?5:0,
  trend:trend?({'Рост':4,'Зарождение':3,'Зрелость':1,'Спад':-3}[trend.stage]||0):0,
  market:Math.min(3,reviews)-(launches>=3?2:0),
  watch:watched?3:0,
  limits:(over?-12:0)+(unviable?-15:0)+(!refs.size?-20:0)
 }
 const priority=Math.min(100,Math.max(0,Object.values(factors).reduce((a,b)=>a+b,0)))
 const next=unviable?'Пересчитать цену и расходы':over?'Сократить объём MVP':!fresh.length?'Обновить доказательства':paid?'Предложить платный пилот':x.evidence?'Проверить готовность платить':'Найти подтверждение проблемы'
 return {priority,factors,next,refs:refs.size,channels:sources.size,paid,reviews,launches,over,unviable,live}
}
export const routeLabels=['Проблема','Идея','Исследование','Спрос','Финансы','MVP','Клиенты']
export function projectRoute(p,model,profile){
 const notes=p.notes
 const researched=!!notes['Сегмент и география']?.trim()&&!!notes['Незакрытые потребности']?.trim()
 const tests=p.tests.filter(t=>t.metric.trim()&&t.claim.trim()&&t.outcome.trim()&&t.observed!==''&&Number(t.target)>0)
 const passed=tests.some(t=>Number(t.observed)>=Number(t.target))
 const affordable=p.money.mvp<=profile.budget
 const feasible=!!p.edited&&model.unit>0&&model.scenarios[1].net>=0&&affordable
 const built=new Set(p.done).size===6
 const paid=(p.pipeline?.paid||0)>0
 const completed=[p.sources.some(s=>s.refs.length>0),!!p.h.mvp.trim(),researched,passed,feasible,built,paid]
 const step=completed.indexOf(false)
 const phase=step<0?6:step
 const moves=['Проверить первоисточники','Описать решение','Уточнить сегмент и потребность',
  tests.length?'Пересмотреть несработавшую гипотезу':'Провести тест спроса',
  !p.edited?'Задать свой финансовый сценарий':!affordable?'Уложиться в бюджет MVP':model.unit<=0?'Исправить отрицательную маржу':'Проверить безубыточность',
  'Завершить MVP · '+p.done.length+' из 6',step<0?'Проверить повторные продажи':'Найти первого платящего клиента']
 return {completed,phase,tab:Math.max(0,phase-2),next:moves[phase],complete:step<0}
}
export function validPipeline(p){
 return p&&['contacts','demos','pilots','paid'].every(k=>Number.isSafeInteger(p[k])&&p[k]>=0&&p[k]<=1e8)
  &&p.paid<=p.pilots&&p.pilots<=p.demos&&p.demos<=p.contacts
}
