import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {JSDOM} from 'jsdom'
import {parseCBR,refreshRates} from './scripts/cbr.mjs'
import {convert,projectMoney,validMoneyMeta} from './src/fx.mjs'
import {portfolioData,restorePortfolio} from './src/portfolio.mjs'
import {economics} from './src/intelligence.mjs'
import {priceDiff} from './src/markets.mjs'
import {validateMarket} from './scripts/market-schema.mjs'

// Synthetic XML intentionally uses a non-unit nominal for the parser.
const xml='<ValCurs Date="14.01.2026">'+['USD','EUR','GBP','CNY'].map((code,i)=>
 '<Valute ID="'+i+'"><CharCode>'+code+'</CharCode><Nominal>10</Nominal><Value>'+[805,900,1000,120][i]+',0000</Value></Valute>').join('')+'</ValCurs>'
const today='2026-01-15',quote=parseCBR(xml,today)
test('CBR nominal, effective date, cross rates, and exact half-kopeck rounding',()=>{
 assert.equal(quote.date,'2026-01-14')
 assert.equal(quote.rates.USD,80.5)
 assert.equal(convert(10,'EUR','CNY',quote),75)
 assert.equal(convert(.01,'USD','RUB',quote),.81)
 assert.equal(convert(25,'USD','RUB',{rates:{USD:83.4458,RUB:1}}),2086.15)
 assert.equal(convert(150000,'RUB','RUB',quote),150000)
 for(const bad of [xml.replace('805','-40'),xml.replace('EUR','XX'),xml.replace('14.01','31.02'),xml.replace('14.01','16.01')])assert.throws(()=>parseCBR(bad,today))
})
test('rate refresh uses official URL and retains the last complete observation on errors',async()=>{
 const fetchOK=async url=>{
  assert.equal(url,'https://www.cbr.ru/scripts/XML_daily.asp?date_req=15/01/2026')
  return new Response(xml)
 }
 assert.deepEqual(await refreshRates(null,today,fetchOK),quote)
 for(const fake of [async()=>new Response('unavailable',{status:503}),async()=>new Response(xml.slice(0,100)),async()=>new Response(xml.replace('14.01','10.01')),async()=>{throw Error('offline')}]){
  assert.deepEqual(await refreshRates(quote,today,fake),quote)
 }
 const published=JSON.parse(readFileSync('market.json'))
 validateMarket(published)
 published.fxHistory[0].rates.password='x'
 assert.throws(()=>validateMarket(published))
})
test('originals survive revaluation, subscriptions compare source amounts and the unit drives break-even',()=>{
 const old={mvp:100,price:20,fixed:30,variable:5,volume:10}
 const rub=projectMoney(old,'RUB',quote)
 assert.equal(rub.mvp,8050)
 assert.equal(rub.original.price.currency,'USD')
 assert.equal(rub.conversion.rates.price,80.5)
 assert.equal(economics(rub).threshold,2)
 assert.equal(economics(rub).scenarios[1].net,9660)
 const euro=projectMoney(rub,'EUR',quote)
 const next={date:today,rates:{...quote.rates,USD:88}}
 assert.equal(projectMoney(euro,'RUB',next).mvp,8800)
 assert.equal(projectMoney(euro,'USD',next).price,20)
 assert(validMoneyMeta(rub))
 assert.deepEqual(priceDiff([['A','5.00']],[['A','5.00']],String),[])
 assert.equal(priceDiff([['A','5.00']],[['A','5.01']],()=> '5').length,1)
})
test('legacy archives, mixed inputs, RUB profile, AI context and currency restoration',()=>{
 const dom=new JSDOM(readFileSync('preview/index.html','utf8'),{url:'https://test.local/',runScripts:'dangerously',beforeParse(w){
  w.scrollTo=()=>{};w.fetch=()=>new Promise(()=>{});w.ResizeObserver=class{observe(){}}
  w.HTMLDialogElement.prototype.showModal=function(){this.open=true}
  w.HTMLDialogElement.prototype.close=function(){this.open=false}
  w.localStorage.setItem('br:founder',JSON.stringify({budget:200,hours:15,deadline:4,skill:'Базовый',sector:'Любая',risk:'Умеренный',market:''}))
 }})
 const w=dom.window,run=expr=>w.eval(expr)
 try{
  assert.equal(run("cashText(150000)"),'150 000 ₽')
  assert.equal(run('personal().budget'),16689.16)
  assert.equal(run('priced("$10")'),'834,46 ₽')
  assert.match(run('pricePreview("10 EUR в месяц")'),/^893,79 ₽ в месяц/)
  assert.equal(run('priced("150 000 ₽")'),'150 000 ₽')
  assert.equal(run('priced("3 месяца")'),'3 месяца')
  assert.match(run('contextLine(items[0],false)'),/Сценарий RUB/)
  assert.match(run('founderLine()'),/16 689,16 ₽/)
  assert.equal(run('priced("€10")'),'893,79 ₽')
  run("cases[items[0].url]=stampAmounts({...inputCase(items[0]),price:350.25},inputCase(items[0]));save('cases',cases)")
  run("currency='EUR';refreshCurrency()")
  const doc=JSON.parse(run("JSON.stringify(exportPortfolio(localStorage,currency,reprice))"))
  const row=Object.values(doc.data.cases)[0]
  assert.equal(row.original.fixed.currency,'USD')
  assert.equal(row.original.price.currency,'RUB')
  assert.equal(row.conversion.currency,'EUR')
  assert.equal(row.conversion.date,'2026-12-19')
  assert.equal(projectMoney(row,'RUB',quote).price,350.25)
  restorePortfolio(w.localStorage,portfolioData(JSON.stringify(doc)))
  assert.equal(JSON.parse(w.localStorage['br:currency']),'EUR')
  row.original.price.currency='invalid'
  assert.throws(()=>portfolioData(JSON.stringify(doc)))
 }finally{w.close()}
})
