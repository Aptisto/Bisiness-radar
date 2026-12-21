import {readFileSync as read, writeFileSync as write, mkdirSync,readdirSync} from "node:fs"
import {createHash} from "node:crypto"
import {dirname} from "node:path"
const version=JSON.parse(read('package.json')).version
const base='preview/Business-Radar-Icons-'+version+'/'
mkdirSync('preview',{recursive:true})
mkdirSync(base) // Only package a fresh directory.
const sums=[]
function put(file,data){
 mkdirSync(dirname(base+file),{recursive:true})
 write(base+file,data)
 sums.push(createHash("sha256").update(read(base+file)).digest('hex')+"  "+file)
}
const icon=n=>read('brand/icons/icon-'+n+'.png')
put('original.png',read('brand/original.png'))
for(const f of readdirSync('brand/icons'))put('web/icons/'+f,read('brand/icons/'+f))
put('web/manifest.webmanifest',read('src/manifest.webmanifest'))
put('web/apple-touch-icon.png',icon(180))
put('web/favicon.ico',read('brand/icons/favicon.ico'))
for (const [density,n] of Object.entries({ldpi:36,mdpi:48,hdpi:72,xhdpi:96,xxhdpi:144,xxxhdpi:192}))put('android/res/mipmap-'+density+'/ic_launcher.png',icon(n))
put('android/play-store.png',icon(512))
const images=[]
for (const [idiom,sizes] of [['iphone',[[20,2,3],[29,2,3],[40,2,3],[60,2,3]]],['ipad',[[20,1,2],[29,1,2],[40,1,2],[76,1,2],[83.5,2]]],['ios-marketing',[[1024,1]]]]){
 for (const [size,...scales] of sizes)for (const scale of scales){
  const filename=idiom+'-'+size+'@'+scale+'x.png'
  images.push({idiom,size:size+'x'+size,scale:scale+'x',filename})
  put('ios/AppIcon.appiconset/'+filename,icon(size*scale))
 }
}
put('ios/AppIcon.appiconset/Contents.json',JSON.stringify({images,info:{version:1,author:'xcode'}},null,2))
put('README.txt',`Business Radar ${version} · Официальная иконка

original.png — исходное изображение владельца без изменений.
preview.html — локальный предпросмотр на двух фонах. Маски приблизительные.
web/ — комплект для корня сайта. Манифест использует пути от корня.
В опубликованной сборке адреса автоматически включают хеш файлов.
ios/ — набор AppIcon для каталога ресурсов Xcode.
android/ — обычные PNG по плотности для res/mipmap и файл 512 px.
Для устанавливаемого веб-приложения Android использует maskable из web/icons.
SHA256SUMS — контрольные суммы файлов. Проверка из папки архива командой sha256sum -c SHA256SUMS.

Если на главном экране осталась старая иконка, откройте приложение в браузере
и обновите страницу. При необходимости добавьте новый ярлык и проверьте его
перед удалением прежнего. Не очищайте данные сайта, в них хранится избранное.
`)
const cards=[[180,22,'iOS'],[192,50,'Android'],[512,28,'PWA'],[32,0,'Favicon']]
put('preview.html',`<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Business Radar · ${version}</title><style>
*{box-sizing:border-box}body{margin:0;background:#e8eef6;color:#101827;font:15px system-ui}main{max-width:920px;margin:auto;padding:28px}h1{font-size:26px;letter-spacing:-.7px;margin:0 0 20px}section{display:grid;grid-template-columns:repeat(4,1fr);padding:30px 12px;border-radius:22px;background:#fff;margin-bottom:16px}section+section{background:#090e15;color:#fff}figure{display:grid;grid-template-rows:134px auto;justify-items:center;align-items:center;margin:0;gap:14px}small{color:#60718a} @media(max-width:670px){section{grid-template-columns:repeat(2,1fr);gap:20px 0}main{padding:10px}img{max-width:98%}}
</style><main><h1>Business Radar · ${version}</h1>`+
[0,1].map(()=>'<section>'+cards.map(([n,r,l])=>'<figure><img alt="" src="web/icons/'+(r===50?'maskable-':'icon-')+n+'.png" width="'+Math.min(126,n)+'" style="border-radius:'+r+'%"><figcaption>'+l+'</figcaption></figure>').join('')+'</section>').join('')+'<small>Предпросмотр · Форма значка зависит от устройства и настроек системы.</small></main></html>')
write(base+'SHA256SUMS',sums.join('\n')+'\n')
