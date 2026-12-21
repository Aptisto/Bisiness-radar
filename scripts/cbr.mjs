import {validRates,symbols} from '../src/fx.mjs'
export function parseCBR(xml,today){
 const [,d,m,y]=xml.match(/<ValCurs Date="(\d\d)\.(\d\d)\.(\d{4})"/)||[]
 const date=[y,m,d].join('-'),rates={RUB:1}
 for(const [row] of xml.matchAll(/<Valute\s[^>]*>.*?<\/Valute>/gs)){
  const get=k=>row.match(new RegExp('<'+k+'>([^<]+)</'+k+'>'))?.[1]
  const code=get('CharCode')
  if(code!=='RUB'&&Object.hasOwn(symbols,code))rates[code]=Number(get('Value')?.replace(',','.'))/Number(get('Nominal'))
 }
 if(!validRates({date,rates})||date>today||new Date(date).toISOString().slice(0,10)!==date)throw Error('Invalid CBR quote')
 return {date,rates}
}
export async function refreshRates(prev,today,request=fetch){
 try{
  const res=await request('https://www.cbr.ru/scripts/XML_daily.asp?date_req='+today.split('-').reverse().join('/'),{signal:AbortSignal.timeout(12000),redirect:'error'})
  if(!res.ok)throw Error('HTTP '+res.status)
  const q=parseCBR(await res.text(),today)
  if(!validRates(prev)||q.date>=prev.date)return q
 }catch{console.warn('ЦБ РФ недоступен. Использован последний проверенный курс.')}
 if(!validRates(prev))throw Error('No verified CBR rates')
 return prev
}
