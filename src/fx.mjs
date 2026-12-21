export const symbols={RUB:'₽',USD:'$',EUR:'€',CNY:'¥',GBP:'£'}
export const monetary=['budget','mvp','fixed','price','variable']
const calendarDay=d=>typeof d==='string'&&/^\d{4}-\d\d-\d\d$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d
export const validRates=q=>!!q&&calendarDay(q.date)&&q.rates?.RUB===1&&Object.keys(symbols).every(k=>Number.isFinite(q.rates[k])&&q.rates[k]>=1e-8&&q.rates[k]<100000)
export function convert(n,from,to,q){
 if(from===to)return n
 // Prices have two minor digits. Use integer arithmetic at half-kopeck boundaries.
 const cents=Math.round(n*100)
 const rate=k=>BigInt(Math.round(q.rates[k]*1e8))
 const amount=BigInt(Math.abs(cents))*rate(from),divisor=rate(to)
 return Math.sign(cents)*Number((amount+divisor/2n)/divisor)/100
}
export function projectMoney(record,to,q){
 if(!record)return record
 const original={},rates={},result={...record,original,conversion:{date:q.date,currency:to,rates}}
 for(const k of monetary){
  if(!Object.hasOwn(record,k))continue
  const raw=record.original?.[k]||{currency:'USD',amount:record[k]}
  original[k]=raw
  rates[k]=q.rates[raw.currency]/q.rates[to]
  result[k]=convert(raw.amount,raw.currency,to,q)
 }
 return result
}
export function validMoneyMeta(o){
 if(o.original===undefined&&o.conversion===undefined)return true
 const c=o.conversion
 if(!c||!Object.hasOwn(symbols,c.currency)||!calendarDay(c.date)||typeof c.currency!=='string')return false
 return monetary.filter(k=>Object.hasOwn(o,k)).every(k=>{
  const raw=o.original?.[k],rate=c.rates?.[k]
  return raw&&typeof raw.currency==='string'&&Object.hasOwn(symbols,raw.currency)&&(raw.date===undefined||calendarDay(raw.date)&&Number.isFinite(raw.rate)&&raw.rate>0)&&Number.isFinite(rate)&&rate>0&&Number.isFinite(raw.amount)&&raw.amount>=0&&raw.amount<=1e9
 })
}
