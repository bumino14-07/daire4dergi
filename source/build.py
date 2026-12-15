from pathlib import Path
import json,re,html,unicodedata
out=Path('dist')
# Trim the white margin and use the embedded artwork as an opacity mask.
source=Path('logo.svg').read_text()
source=source.replace('0 0 425.25 425.249985','116 140 198 182').replace('width="567"','width="198"').replace('height="567"','height="182"')
for name,color in [('logo','242321'),('logo-light','efece6')]:
 r,g,b=[int(color[i:i+2],16)/255 for i in (0,2,4)]
 matrix=f'0 0 0 0 {r} 0 0 0 0 {g} 0 0 0 0 {b} -1 0 0 1 0'
 markup=source.replace('</defs>',f'<filter id="knockout" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values="{matrix}"/></filter></defs><g filter="url(#knockout)">').replace('</svg>','</g></svg>')
 (out/(name+'.svg')).write_text(markup)
t=Path('layout.html').read_text()
head=t.split('<main>')[0].replace('href="#bas"','href="/"').replace('#yayinlar','/yayinlar/').replace('#hakkimizda','/hakkimizda/').replace('#etkinlikler','/etkinlikler/').replace('href="style.css"','href="/style.css"')
foot=t[t.index('<footer'):t.index('<dialog')]+'<script src="/site.js"></script></body></html>'
hero=t[t.index('<section'):t.index('<section class="wrap block"')].replace('#yayinlar','/yayinlar/').replace('Son sayıyı incele','Son sayıyı oku')
issue,event,about=re.findall('<section class="wrap block".*?</section>',t,re.S)
issue=issue.replace('<button class="cta" id="read">Sayıdaki yazılar</button>','<a class="cta" href="/yayinlar/">Yazıları oku</a>')
def page(path,title,body):
 d=out/path
 d.mkdir(exist_ok=True,parents=True)
 h=head.replace('<title>daire4 — bağımsız kültür kolektifi</title>','<title>'+title+' — daire4</title>') if path else head
 if path:
  active='/'+path.split('/')[0]+'/'
  h=h.replace('href="'+active+'"','aria-current="page" href="'+active+'"')
 (d/'index.html').write_text(h+'<main>'+body.replace('src="','src="/')+'</main>'+foot)
def slug(s):
 return re.sub('[^a-z0-9]+','-',unicodedata.normalize('NFKD',s.lower().replace('ı','i')).encode('ascii','ignore').decode()).strip('-')
items=json.loads((out/'yazilar.json').read_text())['yazilar'][::-1]
rows=''
for y in items:
 y['url']='yayinlar/'+slug(y['baslik'])
 y['date']=str(int(y['tarih'][-2:]))+' Aralık 2026'
 y.update({k:html.escape(v) for k,v in y.items()})
 rows+=f"""<a class="entry" href="/{y['url']}/"><small>{y['kategori']}</small><strong>{y['baslik']}</strong><span>{y['yazar']} · {y['date']}</span></a>"""
for i,y in enumerate(items):
 other=items[(i+1)%len(items)]
 article='<p>'+y['icerik'].replace('\n','</p><p>')+'</p>' if y.get('icerik') else '<p>'+y['ozet']+'</p><em>Bu yazının yalnızca özeti yayımlandı.</em>'
 page(y['url'],y['baslik'],f"""<article class="reader wrap"><a class="line" href="/yayinlar/">Tüm yazılar</a><div><small>{y['kategori']} &nbsp; / &nbsp; Sayı 03</small><h1>{y['baslik']}</h1><span>{y['yazar']} &nbsp; · &nbsp; {y['date']}</span></div><section>{article}</section><a class="next" href="/{other['url']}/"><small>Diğer yazı</small><strong>{other['baslik']}</strong></a></article>""")
rest=issue+'<section class="wrap homeposts"><h3>Son yazılar</h3>'+rows+'</section>'+event+about
page('yayinlar','Yayınlar','<section class="wrap block archive"><h2>Yayınlar</h2><h3>Aralık 2026 <small>SAYI 03</small></h3>'+rows+'</section>')
page('etkinlikler','Etkinlikler',event)
page('hakkimizda','Hakkımızda',about)

page('kolaj','Daire4',hero+rest)
newhero=re.sub('<div class="sculpt">.*?</div>', '''<div class="sculpt building"><img class="art" src="apartman.webp" alt="Ankara apartmanının kıvrımlı balkonları, mor bir sarmal ve bir kırlangıç"><span class="bird" aria-hidden="true"></span><svg class="spiral" viewBox="0 0 400 400" aria-hidden="true"><defs><filter id="inkgrain" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".45" numOctaves="3" result="texture" seed="13"/><feDisplacementMap in="SourceGraphic" in2="texture" scale="3.2" xChannelSelector="R" yChannelSelector="G"/></filter></defs><g filter="url(#inkgrain)"><path pathLength="100" d="M296 89 C307 68 335 81 309 101 C280 124 254 97 281 68 C320 26 366 69 337 108 C301 155 220 144 242 85 C260 34 340 8 364 54 C391 105 324 174 268 163 C203 150 186 96 238 47 C284 4 379 -2 388 74 C398 156 306 187 329 235 C344 267 396 253 382 224 C360 178 221 236 172 265 C120 297 195 293 249 268 C329 230 228 333 64 362"/></g></svg></div>''',hero)
page('','',newhero+rest)
page('etkinlikler/seramik-atolyesi','Seramik atölyesi','''<article class="wrap clay">
<a class="line" href="/etkinlikler/">Tüm etkinlikler</a>
<div class="spread"><div><small>GEÇMİŞ ETKİNLİK</small><h1>Seramik atölyesi</h1>
<dl><dt>Tarih</dt><dd>12 Aralık 2026</dd><dt>Yer</dt><dd>Studio Rutubet, Ankara</dd></dl>
<p>Atölyede ortak bir model seçmedik. Herkes kendi fikrinden yola çıkarak çamura elle şekil verdi.</p>
<p>Bu buluşma sona erdi. Bir sonraki atölyenin tarihini ve kayıt koşullarını merak ediyorsan bize yaz.</p>
<a class="eventbtn" href="https://ig.me/m/daire4collective">Instagram’dan mesaj gönder</a></div>
<div class="photo"><img src="kil.webp" alt="Kil şekillendiren eller"></div></div></article>''')

page('iletisim','İletişim','''<section class="wrap reach" aria-labelledby="reach-title">
<h1 id="reach-title">Bize Ulaşın!</h1>
<p>birlikte üretmek, bir fikir paylaşmak ya da sadece selam vermek için buradayız. bize yazabilirsin.</p>
<address>
<a href="https://daire4.com.tr/"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9.3"/><ellipse cx="12" cy="12" rx="4.1" ry="9.3"/><path d="M3 12h18"/></svg>web site</a>
<a href="mailto:daire4collective@gmail.com"><svg aria-hidden="true"><use href="#mail"/></svg><span>daire4collective@gmail.com</span></a>
<a href="https://instagram.com/daire4collective"><svg aria-hidden="true"><use href="#ig"/></svg>daire4collective</a>
</address></section>''')
