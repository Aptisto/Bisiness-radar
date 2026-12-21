// Each rule describes a transferable workflow, not evidence about the new market.
const bridges=[
 [/двоят|дубл|дважды|повторн.*спис/i,/сверк|доход|расход|плат[её]ж|сумм|бюджет|сч[её]т|csv/i,'Без дублей','сопоставлять записи по дате и сумме перед импортом, показывая причины совпадений','число повторов, которые пришлось исправлять вручную','проверенную выписку'],
 [/календар|расписани/i,/слот|смен|брон|запис|расписани|планир|доставк|заявк|таймер/i,'Свободное окно','показывать конфликты в общем календаре и подтверждать перенос до изменения расписания','число пересечений в расписании','подключённое расписание'],
 [/ссылк|экспорт.*pdf/i,/документ|pdf|инструкц|меню|ссылк|файл|акт /i,'Проверка экспорта','перед выдачей файла сверять исходные ссылки и разделы с экспортом и подсвечивать пропуски','число пропусков в готовом документе','проверенный документ'],
 [/возврат|возмещени/i,/удержан|плат[её]ж|брони|доход|расход|продавц|торговл|поставщик|поездк/i,'Контроль возврата','вести журнал сумм и обещанных сроков, напоминать об отсутствии платежа и готовить обращение','время на выяснение статуса платежа','закрытое обращение'],
 [/отмен|ожидани.*такси/i,/доставк|транспорт|логист|заявк|поездк|туризм|рейс|брон|слот|водител/i,'Резерв на случай отмены','до контрольного срока проверять доступность исполнителя и предлагать согласованный запасной вариант','время поиска замены после отмены','подтверждённую замену'],
 [/дорого|архив/i,/архив|журнал|замет|файл|документ|изображ|истори|лог[аи]|отч[её]т/i,'Свой архив','переносить старые записи в доступный без подписки архив с поиском и проверкой полноты','стоимость хранения и время восстановления записи','перенос архива'],
 [/трениров|gpx/i,/маршрут|туризм|поездк|рейс|доставк|пешком/i,'Маршрут без подписки','создавать печатную карточку маршрута из собственного трека и отмечать контрольные точки','время подготовки маршрута без платного кабинета','подготовленный маршрут'],
 [/отвлека|лишн.*функц/i,/агент| ии(?: |$)|помощник|автомат|вопрос|нейро|подсказк|заметк|ответ/i,'Ручной режим','дать выполнить ключевое действие без ИИ и включать подсказку только по запросу','время выполнения задачи и число лишних действий','настройку рабочего места'],
 [/без сети|офлайн|интернет/i,/обуч|инструкц|документ|справочник|файл|вопрос|меню|туризм|материал|паспорт|проверк/i,'Доступ без сети','заранее сохранять разрешённые материалы на устройстве, показывать дату версии и обновлять после подключения','долю задач, завершённых без сети','обновляемый пакет'],
]
const genericBridge=[/.*/,/(?!)/,'Проверка перед выдачей','добавить проверку результата с ручным подтверждением и журналом исключений','время исправления ошибок','проверенный результат']
const conceptsText=x=>[x.name,x.category,x.problem,x.mvp,x.product].filter(Boolean).join(' ')
const lexicon=text=>new Set(text.toLowerCase().replace(/ё/g,'е').match(/[\p{L}\d]{4,}/gu)?.map(w=>w.slice(0,6)))
function overlap(a,b){
 let n=0
 for(const w of a)if(b.has(w))n++
 return n/Math.max(1,a.size+b.size-n)
}
export function fusionPairs(items,{mode='match',business,pain,market=''}={},fit=()=>50){
 const list=[]
 const pool=items.filter(x=>!x.evidence&&(!business||x.url===business))
 for(const p of items.filter(x=>x.evidence?.length&&(!pain||x.url===pain))){
  const rule=bridges.find(([re])=>re.test(p.name+' '+(p.product||'')))||genericBridge
  const words=lexicon(conceptsText(p))
  for(const a of pool){
   if(mode==='cross'&&a.category===p.category)continue
   if(mode==='local'&&(!a.country||!market.trim()))continue
   const common=overlap(words,lexicon(conceptsText(a)))
   const direct=rule[1].test(a.name)
   const matches=direct||rule[1].test(a.category+" "+a.mvp)
   if(!matches&&!(business&&pain))continue
   const value=(direct?49:matches?34:0)+common*32+fit(a)*.23+fit(p)*.12+(a.category!==p.category?6:0)+(p.stale?0:8)
   list.push({a,p,rule:matches?rule:genericBridge,value,weak:!matches})
  }
 }
 return list.sort((a,b)=>b.value-a.value)
}
export function distinctPairs(pairs,offset=0){
 const chosen=[],rotated=pairs.slice(offset).concat(pairs.slice(0,offset))
 for(const diverse of [true,false])for(const pair of rotated){
  if(chosen.length===3)return chosen
  if(chosen.includes(pair)||diverse&&chosen.some(q=>q.a===pair.a||q.rule===pair.rule))continue
  chosen.push(pair)
 }
 return chosen
}
export function newConcept(pair,{mode,market,origin},pool){
 const {a,p,rule,weak}=pair
 const [,,feature,action,metric,unit]=rule
 const local=mode==='local',alt=mode==='model'
 const target=local?market.trim():''
 const name=a.name+' · '+feature.toLowerCase()+(target?' · '+target:'')
 const base='Плата за '+unit+' после приёмки клиентом'
 const service='Разовая настройка и обучение команды с отдельной оплатой поддержки'
 const money=alt?(/подпис|месяц|ежемес/i.test(a.money)?service:'Подписка на команду с лимитом операций и пробным периодом'):base
 const advantage=weak?'Ввести контрольный шаг по мотивам запроса «'+p.name+'». До разработки выяснить, возникает ли такая проблема в новом процессе.':
  'Предлагаем '+action+'. Сравните с текущим способом работы по показателю «'+metric+'».'
 const mvp=a.mvp+'; '+(weak?'проверить на одном примере, как устранить проблему «'+p.name+'»':action)
 const words=lexicon(name+' '+mvp+' '+a.audience)
 const nearest=pool.map(x=>({name:x.name,n:overlap(words,lexicon(x.name+' '+x.mvp+' '+x.audience))})).sort((x,y)=>y.n-x.n)[0]
 const novelty=Math.round(100*(1-(nearest?.n||0)))
 const inputs=[a.url,p.url]
 return {key:JSON.stringify([...inputs,target.toLowerCase(),alt]),name,inputs,category:a.category,generated:true,market:target,
  audience:a.audience+(target?' · '+target:''),rivals:a.rivals,problem:a.problem,
  gap:p.name,advantage,mvp,money,alternative:alt?base:service,ai:a.ai,
  rationale:('«'+a.name+'» даёт рабочий сценарий. В другой группе публикаций встречается проблема «'+p.name+'». '+
    (weak?'Связь слабая, это поисковая гипотеза.':'Проверяем, можно ли перенести решение в отрасль «'+a.category+'».')+
    (local?' Исходный рынок — '+origin+'. Целевой — '+target+'. '+(a.transfer||'Сверьте местные правила и привычные способы оплаты.'):'')+
    (alt?' Вместо исходного варианта «'+a.money+'» тестируем другую схему оплаты.':'')),
  test:'Найдите пять представителей сегмента «'+a.audience+'»'+(target?' на рынке «'+target+'»':'')+'. Попросите показать последний случай. На двух примерах измерьте '+metric+'. Предложите платный пилот. Ориентир для следующего шага — хотя бы одно согласие на оплату.',
  cost:Math.max(a.cost,p.cost),weeks:Math.max(a.weeks,p.weeks)+1,novelty,nearest:nearest?.name,sourceMoney:a.money,
  transfer:local?a.transfer:'',mode}
}
export function originalHypothesis(x){
 const idea=x.product||x.name
 return {name:idea,key:x.url,inputs:[x.url],category:x.category,cost:x.cost,weeks:x.weeks,generated:false,
  problem:x.problem,audience:x.audience,rivals:x.rivals,gap:x.name,ai:x.ai,mvp:x.mvp,money:x.money,
  rationale:x.product||x.ru,advantage:'Проверить, сокращает ли решение время на задачу по сравнению с альтернативами. Задача — '+x.mvp+'.',
  alternative:/подпис|месяц/i.test(x.money)?'Оплата за разовую настройку и сопровождение':'Подписка за рабочее место после пробного периода',
  test:x.test||'Показать результат на реальном примере и запросить оплату пилота у двух представителей сегмента «'+x.audience+'».',
  transfer:x.transfer||'',market:''}
}
export function experimentResult(test){
 if(!test.outcome.trim()||test.observed==='')return 'Нет результата'
 if(!test.metric.trim()||test.target==='')return 'Нет критерия'
 return Number(test.observed)>=Number(test.target)?'Порог достигнут':'Ниже порога'
}
export function labTasks(h){
 return [
  'Опишите входные данные и критерий приёмки. Один сценарий — '+h.mvp+'.',
  'Попросите Codex создать минимальный проект, README и тестовые примеры без реальных данных клиентов.',
  'Соберите с Codex первую функцию — '+h.ai+'. Проверьте результат вручную.',
  'Добавьте тесты на пустой ввод, повтор и ошибку. Проверьте, как обрабатываются персональные данные.',
  'Разверните закрытый пилот с журналом ошибок. Сверьте результат с ручным способом и подготовьте откат.',
  'Обсудите результат с заказчиком, предложите оплату и внесите фактический итог в эксперименты.'
 ]
}
export function labFit(h,profile,v,engine){
 // Feasibility only. Never copy demand scores from source products.
 const r=engine(h,profile,v,0,Infinity)
 const sector=profile.sector==='Любая'?65:profile.sector===h.category?100:0
 const riskCost=({Низкий:16,Умеренный:10,Высокий:4})[profile.risk]
 const penalty=r.model.unit<=0?riskCost:r.model.scenarios[1].net<=0?riskCost/2:0
 return {fit:Math.max(0,Math.round(r.soloScore*.8+sector*.2-penalty)),duration:r.duration,solo:r.soloScore}
}
