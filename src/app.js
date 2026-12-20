const $=q=>document.querySelector(q),I=k=>icons[k],esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';'),read=(k,d)=>JSON.parse(localStorage.getItem('br:'+k)||'null')??d,save=(k,v)=>localStorage.setItem('br:'+k,JSON.stringify(v))
const titles=['Радар идей','Избранное','Сравнение','Pain Radar'],navIcons=['radar','bookmark','git-compare-arrows','activity'],paths=['chart-no-axes-column-increasing','calendar-check','scan-text','messages-square','bot','scissors','shapes','palette','graduation-cap','file-text','folder','audio-lines'],colors=['9981ff 5932e4','49baff 2070e9','36cfb0 009e87','ffa76a f15b34','494a64 181926','ff85b4 d93c86','9275ff 6046d8','ff97bd f5606e','49c9da 028bbd','92bcff 4360db','ffba64 f48929','a573ff 7855e0']
let items=[...initial,...painSeed.map(g=>analyze(g))],page=location.hash==="#pain"?3:0,mode=read('mode',0),fav=read('fav',[]),cmp=read('cmp',[]),filters={},scan,seen=read('seen',[]),threshold=read('threshold',85),timer
const score=x=>x.parts.reduce((a,b)=>a+b),level=x=>x.weeks<=2?'Низкая':x.weeks<=4?'Средняя':'Высокая',date=t=>new Date(t).toLocaleDateString('ru',{day:'numeric',month:'short',year:new Date(t).getFullYear()===new Date().getFullYear()?undefined:'numeric'}),cost=x=>'$'+x.cost,weeks=x=>x.weeks+' нед.',lookup=u=>items.find(x=>x.url===u),notify=msg=>{$('#toast').textContent=msg;clearTimeout(timer);timer=setTimeout(()=>$('#toast').textContent='',2400)}
const actions=(name,i)=>'data-'+name+'="'+i+'"',btn=(k,name,i,cls='',label='')=>'<button class="'+cls+'" '+actions(name,i)+' title="'+label+'" aria-label="'+label+'">'+I(k)+'</button>'
$('#logo').innerHTML=I('radar')
$('#bell').innerHTML=I('bell')
$('#filter').innerHTML=I('sliders-horizontal')+'Фильтры'
$('#find').innerHTML=I('search')+'<input type="search" aria-label="Поиск" placeholder="Поиск идей и стартапов">'
$('#sort').innerHTML=I('arrow-down-wide-narrow')+'<select aria-label="Сортировка"><option>По рейтингу</option><option>Сначала новые</option><option>Дешевле</option><option>Быстрее</option></select>'
$('#find input').oninput=render
$('#sort select').onchange=render
$('footer').innerHTML='<button data-help>'+I('circle-help')+'Как считается рейтинг</button><button data-feed>'+I('database')+'Источники и обновления</button>'
function tile(x){let [a,b]=colors[x.icon].split(' ');return '<span class="tile" style="--a:#'+a+';--b:#'+b+'">'+I(paths[x.icon])+'</span>'}
function source(x){
 let [color,l]={'Product Hunt':['#ef6547','P'],'GitHub':['#181824','G'],'Hacker News':['#ff6600','Y'],DEV:['#111','D'],Reddit:['#ff4500','R']}[x.source]
 let mark=l==='G'?'<svg viewBox="0 0 16 16" fill="#171822"><path d="M8 0a8 8 0 0 0-2.53 15.59c.4.07.55-.17.55-.38v-1.49c-2.23.48-2.7-.95-2.7-.95-.36-.93-.89-1.17-.89-1.17-.73-.5.06-.49.06-.49.8.06 1.23.83 1.23.83.71 1.23 1.87.88 2.33.67.07-.52.28-.88.51-1.08-1.78-.2-3.65-.89-3.65-3.96 0-.88.31-1.59.83-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82a7.6 7.6 0 0 1 4 0c1.53-1.03 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.52.56.83 1.27.83 2.15 0 3.08-1.88 3.75-3.66 3.95.29.25.54.74.54 1.49v2.21c0 .21.15.46.55.38A8 8 0 0 0 8 0"/></svg>':'<b style="background:'+color+'">'+l+'</b>'
 return '<a class="source" href="'+esc(x.url)+'" target="_blank" rel="noopener noreferrer">'+mark+x.source+'</a><time>'+date(x.date)+'</time>'
}
function rating(x){return '<span class="rating" title="Оценка из 100">'+I('trending-up')+score(x)+'</span>'}
function card(x){
 if(x.evidence)return painCard(x)
 let i=items.indexOf(x)
 return `<article data-detail="${i}"><div class="row">${tile(x)}<div class="space"></div>${rating(x)}${btn('bookmark','fav',i,'save '+(fav.includes(x.url)?'active':''),'Избранное')}</div>
 <h2><button data-detail="${i}">${esc(x.name)}</button></h2><p>${esc(x.problem)}</p>
 <div class="row tags"><span class="tag">${esc(x.category)}</span><span class="tag gray">${I('clock-3')}${weeks(x)}</span><span class="tag gray">${I('wallet')}${cost(x)}</span></div>
 <div class="meta">${source(x)}${btn('git-compare-arrows','cmp',i,'cmp '+(cmp.includes(x.url)?'active':''),'Сравнение')}</div></article>`
}
const dims=['Проблема','Экономичность','Реализация с ИИ','Потенциал ниши']
function compare(){
 const a=cmp.map(lookup).filter(Boolean)
 if(!a.length)return '<div class="panel">Выберите до четырёх идей кнопкой сравнения внизу карточки.<div class="buttons"><button class="btn primary" data-page="0">К идеям</button></div></div>'
 return '<div class="panel"><table><tr><th>Критерии</th>'+a.map(x=>'<th><button data-detail="'+items.indexOf(x)+'">'+esc(x.name)+'</button></th>').join('')+'</tr>'+Object.entries({'Рейтинг':score,'Публикации':x=>x.evidence?.length||'—','Достоверность':x=>x.confidence||'—','Конкуренция':x=>x.competition||'—','Намерение платить':x=>x.evidence?(x.paid?'Заявлено':'Не найдено'):'—','Бюджет MVP':cost,'Срок':weeks,'Сложность':level,'Аудитория':x=>x.audience,'Альтернативы':x=>x.rivals,'Монетизация':x=>x.money,'Роль ИИ':x=>x.ai}).map(([k,f])=>'<tr><th>'+k+'</th>'+a.map(x=>'<td>'+esc(f(x))+'</td>').join('')+'</tr>').join('')+'<tr><td></td>'+a.map(x=>'<td><button data-cmp="'+items.indexOf(x)+'">Убрать</button></td>').join('')+'</tr></table></div>'
}
function matches(x,k,v){return k==='channel'?x.evidence?.some(e=>e.source===v): k==='cost'?x.cost<=+v:k==='weeks'?x.weeks<=+v:k==='score'?score(x)>=+v:x[k]===v}
const labels={category:'Категория',source:'Источник',cost:'Бюджет до, $',weeks:'Срок до, нед.',score:'Рейтинг от'}
function reset(){painMode=0;filters={};$('#find input').value=''}
function render(){
 $('nav').innerHTML=[0,3,1,2].map(i=>'<button data-page="'+i+'" class="'+(page===i?'active':'')+'">'+I(navIcons[i])+(i?titles[i]:'Лента идей')+([0,fav.length,cmp.length][i]?'<em>'+[0,fav.length,cmp.length][i]+'</em>':'')+'</button>').join('')
 $('#bell').classList.toggle('new',items.some(x=>score(x)>=threshold&&!seen.includes(x.url)))
 $('h1').textContent=titles[page]
 $('#live').textContent='Проверка источников · '+new Date(scan?.time||'2026-12-20T16:37Z').toLocaleString('ru',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})
 painHeader()
 $('#modes').innerHTML=['layout-grid','list'].map((k,i)=>btn(k,'mode',i,i===mode?'active':'',['Сетка','Список'][i])).join('')
 $('#chips').innerHTML=Object.entries(filters).map(([k,v])=>'<button class="tag" data-drop="'+k+'">'+visibleLabels()[k]+' '+esc(v)+I('x')+'</button>').join('')
 let q=$('#find input').value.trim().toLowerCase(),a=items.filter(x=>inFeed(x)&&Object.entries(filters).every(([k,v])=>matches(x,k,v))&&JSON.stringify(x).toLowerCase().includes(q))
 a.sort([(x,y)=>score(y)-score(x),(x,y)=>y.date.localeCompare(x.date),(x,y)=>x.cost-y.cost,(x,y)=>x.weeks-y.weeks][$('#sort select').selectedIndex])
 $('#grid').className=mode?'list':''
 $('#grid').innerHTML=page===2?compare():page===3&&painMode===4?archive():a.map(card).join('')||'<div class="panel">'+(page===1&&!fav.length?'Сохраните идею значком закладки.':'Ничего не найдено.')+'<div class="buttons"><button class="btn" data-page="'+(page===1&&!fav.length?0:page)+'">Показать все</button></div></div>'
}
const dlg=$('dialog')
function modal(title,body){$('#inside').innerHTML=btn('x','close',1,'close','Закрыть')+'<h2>'+esc(title)+'</h2>'+body;if(!dlg.open)dlg.showModal();dlg.scrollTop=0}
function options(k,values,v){return '<select id="'+k+'">'+values.map(x=>'<option '+(String(x)===String(v)?'selected':'')+'>'+esc(x)+'</option>').join('')+'</select>'}
$('#filter').onclick=()=>modal('Фильтры',Object.entries(visibleLabels()).map(([k,t])=>'<label>'+t+options(k,['Все',...({cost:[30,50,100,200,300,500],weeks:[1,2,3,4,6],score:[70,80,85,90]}[k]||new Set(k==='channel'?painItems().flatMap(g=>g.evidence.map(e=>e.source)):items.filter(inFeed).map(x=>x[k])))],filters[k])+'</label>').join('')+'<div class="buttons"><button class="btn primary" data-apply>Применить</button><button class="btn" data-reset>Сбросить</button></div>')
function plan(x){
 let steps=['Провести пять интервью. Целевая группа — '+x.audience+'. Узнать, как часто возникает проблема и сколько стоит её решение.','Сопоставить два варианта из группы «'+x.rivals+'». Найти один сценарий, в котором можно сэкономить время.','Проверить предложение «'+x.name+'» на лендинге. Запросить две заявки на пилот до разработки.','Собрать MVP за '+weeks(x)+' с лимитом '+cost(x)+'. Задача — '+x.mvp+'.','Использовать ИИ, чтобы '+x.ai+'. Замерить время на десяти примерах и записать ошибки.','Предложить пилот трём пользователям. Модель оплаты — '+x.money+'. Продолжать при первой оплате или вернуться к интервью.']
 if(x.evidence)steps.splice(2,1,x.test)
 modal(x.name,'<p>План запуска · '+weeks(x)+'</p>'+steps.map((s,i)=>'<label class="task"><input type="checkbox" data-step="'+esc(x.url+i)+'" '+(read(x.url+i,false)?'checked':'')+'>'+esc(s)+'</label>').join('')+'<button class="btn" data-detail="'+items.indexOf(x)+'">К разбору</button>')
}
function detail(i){
 let x=items[i];if(x.evidence)return painDetail(x,i)
 let others=items.filter(y=>!y.evidence&&y!==x&&x.category===y.category)
 modal(x.name,`<div class="row">${rating(x)}<span class="tag">${esc(x.category)}</span></div><div class="meta">${source(x)}</div>
 <h3>${esc(x.title)}</h3><p>${esc(x.ru)}</p><details><summary>Оригинал публикации</summary>${esc(x.original)}</details>
 <div class="buttons"><button class="btn primary" data-plan="${i}">${I('list-checks')}План запуска</button><button class="btn" data-fav="${i}">${fav.includes(x.url)?'Убрать из избранного':'Сохранить'}</button><button class="btn" data-cmp="${i}">${cmp.includes(x.url)?'Убрать из сравнения':'Сравнить'}</button></div>
 <h3>Гипотеза для своего продукта</h3><p>${esc(x.problem)} Кому предложить — ${esc(x.audience)}.</p>
 <h3>Спрос и конкуренция</h3><p>${x.signal?'Реакция в источнике на момент сбора — '+esc(x.signal)+'.':'В ленте источника нет чисел по спросу.'} Готовность платить неизвестна. Альтернативы для проверки — ${esc(x.rivals)}. ${others.length?'В той же категории — '+others.map(y=>esc(y.title)).join(', ')+'.':''}</p>
 <h3>Первая версия · ${cost(x)} · ${weeks(x)}</h3><p>Сложность — ${level(x).toLowerCase()}. Для проверки достаточно выполнить одну задачу — ${esc(x.mvp)}. С помощью ИИ можно ${esc(x.ai)}.</p>
 <h3>Как заработать</h3><p>${esc(x.money)}. Проверьте цену на платном пилоте.</p>
 <details><summary>Из чего складывается оценка ${score(x)}/100</summary>${dims.map((k,j)=>k+' — '+x.parts[j]+'/25').join('<br>')}</details><small>Срок, бюджет без оплаты своего труда и баллы — экспертные предположения. Прогноз выручки не рассчитывается.</small>`)
}
$('#user').onclick=()=>modal('Мои настройки','<label>Уведомлять от '+options('threshold',[70,75,80,85,90,95],threshold)+'</label><p>Порог для значка колокольчика. Избранное, сравнения и прогресс хранятся в этом браузере.</p><button class="btn primary" data-pref>Сохранить</button>')
$('#bell').onclick=()=>{
 let a=items.filter(x=>score(x)>=threshold).sort((a,b)=>(b.added||0)-(a.added||0))
 modal('Перспективные находки','<small>Рейтинг от '+threshold+' · новые отмечены точкой</small>'+a.map(x=>'<button class="notice" data-detail="'+items.indexOf(x)+'">'+rating(x)+(seen.includes(x.url)?'':' • ')+esc(x.name)+'</button>').join('')+(a.length?'':'<p>Пока нет идей с таким баллом.</p>'))
 seen=[...new Set([...seen,...a.map(x=>x.url)])];save('seen',seen);render()
}
document.addEventListener('change',e=>{if(e.target.dataset.step)save(e.target.dataset.step,e.target.checked)})
document.addEventListener('click',e=>{
 if(e.target===dlg){dlg.close();return}
 if(e.target.closest('a,select,input'))return
 let b=e.target.closest('button,article');if(!b)return
 let d=b.dataset
 if('close'in d)return dlg.close()
 if('detail'in d)return detail(+d.detail)
 if('plan'in d)return plan(items[d.plan])
 if('pick'in d){reset();painMode=+d.pick;render();return}
 if('feed'in d&&page===3)return feedStatus()
 if('help'in d&&page===3)return modal('Как оцениваем проблемы',methodology)
 if('help'in d)return modal('Методика оценки','<p>Суммируем четыре редакционные оценки от 0 до 25 за понятность проблемы, экономичность запуска, возможность разработки с ИИ и потенциал ниши. Высший балл означает чёткую боль, малые расходы, автономную разработку и понятный путь к покупателю.</p><p>Бюджет в долларах включает ориентир на хостинг, домен и API на этапе MVP. Сложность определяется по сроку для одного разработчика — до двух недель низкая, до четырёх средняя, далее высокая. Баллы не показывают вероятность успеха.</p>')
 if('feed'in d)return modal('Источники и обновления','<p>'+esc($('#live').textContent)+'</p>'+Object.entries(scan?.status||{'GitHub':'получено','Product Hunt':'получено','Hacker News':'получено','DEV':'получено','Reddit':'HTTP 403'}).map(([k,v])=>'<p>'+esc(k)+' — '+esc(v)+'</p>').join('')+'<small>Дата карточки — публикация или создание репозитория. При сбое показывается предыдущая подборка.</small><div class="buttons"><button class="btn" data-reload>Обновить ленту</button></div>')
 if('reload'in d){dlg.close();return sync(true)}
 if('page'in d){page=+d.page;reset();history.replaceState(null,'',page===3?'#pain':location.pathname);window.scrollTo(0,0)}
 if('mode'in d){mode=+d.mode;save('mode',mode)}
 if('pref'in d){threshold=+$('#threshold').value;save('threshold',threshold);dlg.close()}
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
async function sync(manual=false){
 try{let r=await fetch('/api/data',{cache:'no-store'});if(!r.ok)throw Error()
 let data=await r.json()
 try{
  let pr=await fetch('/api/pain',{cache:'no-store'})
  if(!pr.ok)throw Error()
  let pd=await pr.json()
  if(dlg.open)return
  data.items.push(...pd.groups);reports=pd.history;feedURLs=pd.channels;painOnline=true
 }catch{data.items.push(...items.filter(x=>x.evidence));painOnline=false}
 if(dlg.open)return
 items=data.items.concat(read('kept',[]).filter(x=>!data.items.some(y=>x.url===y.url)));scan=data.scan;render();if(manual)notify('Лента загружена')
 }catch{$('#live').textContent='Нет связи · резервная подборка';if(manual)notify('Не удалось получить обновления')}
}
function draw(){
 let c=$('canvas'),w=c.clientWidth,h=c.clientHeight,s=Math.min(devicePixelRatio,2);c.width=w*s;c.height=h*s
 let g=c.getContext('2d');g.scale(s,s)
 let cx=w*(w<650?.87:.775),cy=h*.49,r=Math.min(w*.2,235),pi=Math.PI
 const circle=(x,y,n,fill,stroke)=>{g.beginPath();g.arc(x,y,n,0,2*pi);if(fill){g.fillStyle=fill;g.fill()}if(stroke){g.strokeStyle=stroke;g.stroke()}}
 let haze=g.createRadialGradient(cx,cy,1,cx,cy,r*1.35);haze.addColorStop(0,'#a998ff');haze.addColorStop(1,'#a390ff00');g.fillStyle=haze;g.fillRect(0,0,w,h)
 for(let x=w*.4;x<w;x+=12)for(let y=0;y<h;y+=12)circle(x,y,.8,'#6850d22b')
 g.save();g.translate(cx,cy);g.scale(1,.58);g.lineWidth=1.2
 for(let j=1;j<=6;j++)circle(0,0,r*j/5,null,'#ffffffaa')
 for(let j=0;j<12;j++){g.rotate(pi/6);g.beginPath();g.moveTo(0,0);g.lineTo(r*1.5,0);g.strokeStyle='#ffffff63';g.stroke()}
 for(let j=0;j<100;j++){g.beginPath();g.moveTo(0,0);g.arc(0,0,r,-2.16+j*.014,-2.143+j*.014);g.fillStyle='rgba(103,59,255,'+j*.005+')';g.fill()}
 g.beginPath();g.moveTo(0,0);g.lineTo(r*.725,-r*.69);g.strokeStyle='white';g.lineWidth=3;g.stroke();g.restore()
 for(let j=0;j<52;j++){g.beginPath();for(let x=w*.15;x<=w;x+=3){let t=(x-cx)/w;let y=h*(.84+.004*j+.15*Math.sin(16*t+j*.055)+.065*Math.cos(23*t-j*.045)-.33*Math.exp(-((t-.203)**2)/.003));g.lineTo(x,y)}g.strokeStyle=j%3?'#8050f846':'#ffffffae';g.lineWidth=.85;g.stroke()}
 for(let [x,y,n] of [[0,0,7],[-.46,-.27,5],[.57,-.33,5],[-.95,.09,4],[.36,.27,4],[1.08,-.09,4],[-.76,-.49,3]]){let a=cx+x*r,b=cy+y*r;circle(a,b,n*2.7,'#7850f82e','#ffffff73');g.shadowColor='#5023fc';g.shadowBlur=10;circle(a,b,n+2,'white');g.shadowBlur=0;circle(a,b,n,'#6941ff')}
 let fade=g.createLinearGradient(w*.25,0,w*(w<650?.81:.6),0);fade.addColorStop(0,'#eeebff');fade.addColorStop(1,'#eeebff00');g.fillStyle=fade;g.fillRect(0,0,w,h)
}
render();new ResizeObserver(draw).observe($('#hero'));sync();setInterval(()=>sync(),600000)
