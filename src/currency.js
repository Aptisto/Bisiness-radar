const fallbackRates={date:'2026-12-19',rates:{RUB:1,GBP:106.3851,USD:83.4458,EUR:89.3788,CNY:12.3702}}
function readPreference(key){
 try{return JSON.parse(localStorage.getItem('br:'+key))}catch{return null}
}
const cachedQuote=readPreference('rates')
let quote=validRates(cachedQuote)&&cachedQuote.date>=fallbackRates.date&&cachedQuote.date<=new Date().toLocaleDateString('sv-SE',{timeZone:'Europe/Moscow'})?cachedQuote:fallbackRates
const chosen=readPreference('currency')
let currency=typeof chosen==='string'&&Object.hasOwn(symbols,chosen)?chosen:'RUB'
const cashText=n=>n.toLocaleString('ru-RU',{maximumFractionDigits:2}).replaceAll('\u00a0',' ')+' '+symbols[currency]
const dollars=n=>convert(+n,'USD',currency,quote)
// Only explicit currencies in price fields. Leave source quotes and ambiguous amounts intact.
const moneyPattern=/(?:US\$|[$€£₽]|\b(?:USD|RUB|EUR|CNY|GBP))\s*\d+(?:[ \u00a0\u202f]\d{3})*(?:[.,]\d{1,2})?(?!\d|[.,]\d)|(?<![\d.,])\d+(?:[ \u00a0\u202f]\d{3})*(?:[.,]\d{1,2})?\s*(?:US\$|[$€£₽]|(?:USD|RUB|EUR|CNY|GBP)\b)/g
const priced=t=>String(t??'').replace(moneyPattern,token=>{
 const amount=token.match(/\d[\d.,\s]*/)[0]
 const unit=token.replace(amount,'').trim()
 const code=({'US$':'USD','$':'USD','€':'EUR','£':'GBP','₽':'RUB'})[unit]||unit
 const n=Number(amount.replace(/\s/g,'').replace(',','.'))
 return n<=1e9?cashText(convert(n,code,currency,quote)):token
})
const reprice=v=>projectMoney(v,currency,quote)
const hydrateProjects=rows=>rows.map(p=>({...p,money:reprice(p.money)}))
function refreshCurrency(){
 founder=reprice(founder)
 for(const key of Object.keys(cases))cases[key]=reprice(cases[key])
 for(const p of labProjects)p.money=reprice(p.money)
 insights.clear();decisionCache=null
}
function applyQuote(q){
 if(!validRates(q)||q.date<quote.date||q.date>dayKey()||q.date===quote.date&&Object.keys(symbols).every(k=>quote.rates[k]===q.rates[k]))return
 quote=q
 try{save('rates',q)}catch{}
 refreshCurrency()
}
function currencyPanel(){
 const rows=Object.keys(symbols).filter(k=>k!=='RUB').map(k=>'<div class="planLine"><span>1 '+k+'</span><b>'+quote.rates[k].toLocaleString('ru',{maximumFractionDigits:8})+' ₽</b></div>').join('')
 const date=quote.date.split('-').reverse().join('.')
 return '<section class="panel prefs"><h2>Валюта расчётов</h2><label>Отображение и ввод'+options('currency',Object.keys(symbols),currency)+'</label><p>Курс ЦБ РФ на '+date+'</p><div class="rateTable">'+rows+'</div><small>Если обновление недоступно, используется последний подтверждённый курс. Исходные суммы хранятся в валюте ввода.</small><a rel="noopener noreferrer" target="_blank" href="https://www.cbr.ru/currency_base/daily/?UniDbQuery.Posted=True&UniDbQuery.To='+date+'">Проверить на сайте Банка России</a></section>'
}
document.addEventListener('change',e=>{
 if(e.target.id!=='currency'||!Object.hasOwn(symbols,e.target.value))return
 currency=e.target.value;save('currency',currency);filters={}
 refreshCurrency();render()
})
function stampAmounts(row,previous){
 const keys=monetary.filter(k=>Object.hasOwn(row,k))
 if(!keys.length)return row
 const original={}
 for(const k of keys)original[k]=previous?.original?.[k]&&row[k]===previous[k]?previous.original[k]:{amount:row[k],currency,date:quote.date,rate:quote.rates[currency]}
 return reprice({...row,original})
}
const scenarioFor=x=>reprice(exampleCase(x))
const evaluateLocal=(x,p,v,base,age)=>evaluateIdea(x,p,v,base,age,convert(v.mvp,currency,'USD',quote),cashText)
function financialSummary(v,m=economics(v)){
 const b=m.scenarios[1]
 return 'MVP '+v.mvp+', цена '+v.price+', при '+v.volume+' продажах в месяц выручка '+b.revenue+', расходы '+b.expense+', остаток '+b.net+', порог продаж '+(m.threshold??'недостижим')+', переменные на продажу '+v.variable+', постоянные '+v.fixed
}
function rateLabel(code){
 const rate=(quote.rates[code]/quote.rates[currency]).toLocaleString('ru',{maximumFractionDigits:8})
 return 'ЦБ РФ на '+quote.date.split('-').reverse().join('.')+' · 1 '+code+' = '+rate+' '+currency
}
function conversionLines(v){
 const names={budget:'Бюджет',mvp:'MVP',fixed:'Постоянные расходы',price:'Цена',variable:'Затраты на продажу'}
 const lines=[],seen=new Set()
 for(const k of monetary){
  const source=v.original?.[k]
  if(!source||source.currency===currency)continue
  if(!seen.has(source.currency))lines.push(rateLabel(source.currency))
  seen.add(source.currency)
  lines.push(names[k]+' · '+source.amount.toLocaleString('ru',{maximumFractionDigits:2})+' '+source.currency+' → '+cashText(v[k]))
 }
 return lines
}
function conversionDetails(v){
 const lines=conversionLines(v)
 return lines.length?'<details class="exchange"><summary>Исходные суммы и курс ЦБ РФ</summary>'+lines.map(s=>'<small>'+esc(s)+'</small>').join('')+'</details>':''
}
