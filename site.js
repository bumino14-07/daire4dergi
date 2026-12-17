const $=s=>document.querySelector(s)
function toggle(open){$('#menu').setAttribute('aria-expanded',open);$('#links').classList.toggle('open',open)}
$('#menu').onclick=()=>toggle(!$('#links').classList.contains('open'))
document.addEventListener('click',e=>{if(!e.target.closest('#menu')) toggle(false)})
document.addEventListener('keydown',e=>{if(e.key==='Escape')toggle(false)})
const stage=$('.stage')
if(stage){
 const book=$('.book')
 let angle=0,start,base,dragged=false
 function pose(a){
  angle=a
  book.style.setProperty('--turn',a+'deg')
  stage.setAttribute('aria-label','Derginin '+(Math.cos(a*Math.PI/180)>0?'arka':'ön')+' kapağını göster')
 }
 stage.onpointerdown=e=>{
  if(!e.isPrimary||e.button!==0)return
  start=e.clientX;base=angle;dragged=false
  stage.setPointerCapture(e.pointerId)
 }
 stage.onpointermove=e=>{
  if(start==null||!e.isPrimary)return
  const dx=e.clientX-start
  if(Math.abs(dx)>5)dragged=true
  if(dragged){
   stage.classList.add('dragging')
   pose(base+dx/stage.clientWidth*260)
  }
 }
 stage.onlostpointercapture=stage.onpointercancel=()=>{
  start=null;stage.classList.remove('dragging')
  if(dragged)pose(Math.round(angle/180)*180)
 }
 stage.onclick=e=>{if(!dragged||!e.detail)pose(angle+180);dragged=false}
 stage.onkeydown=e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();pose(angle+(e.key==='ArrowLeft'?-180:180))}}
}

const motion=matchMedia('(prefers-reduced-motion: no-preference)')
const collage=$('.sculpt')
let photos=[...document.querySelectorAll('.photo')]
let entries=[...document.querySelectorAll('.entry')]
const clamp=x=>Math.max(0,Math.min(1,x))
const smooth=x=>x*x*(3-2*x)
const ink=$('.spiral path')
const resting=ink?.getAttribute('d')
const points=resting?.match(/-?\d+(?:\.\d+)?/g).map(Number)
const openLine=[
 206,150,
 185,145,208,107,245,111,
 289,115,277,178,225,183,
 151,190,138,100,217,76,
 311,47,354,155,282,203,
 201,255,105,175,146,91,
 188,7,315,14,353,92,
 397,184,281,263,252,220,
 224,179,378,124,384,203,
 391,280,179,301,148,260,
 112,211,349,172,336,254,
 325,324,80,370,53,323,
 29,282,226,248,227,295,
 228,340,118,367,20,380
]
let lastProgress=-1
function unwind(p){
 if(!ink||p===lastProgress)return
 lastProgress=p
 if(!p){ink.setAttribute('d',resting);return}
 const head=1-(1-p)**2
 const end=smooth(p)
 let d=''
 for(let i=0;i<points.length;i+=2){
  const delay=smooth(clamp((i-30)/34))
  const t=head+(end-head)*delay
  let x=points[i]+(openLine[i]-points[i])*t
  let y=points[i+1]+(openLine[i+1]-points[i+1])*t
  if(i<=48){
   const a=points[i]-302,b=points[i+1]-89
   const theta=t*(2.1-2.1*i/48)
   const size=1+.20*t
   x=302-61*t+size*(a*Math.cos(theta)-b*Math.sin(theta))
   y=89+70*t+size*(a*Math.sin(theta)+b*Math.cos(theta))
  }
  d+=(i===0?'M':i%6===2?'C':' ')+x.toFixed(2)+' '+y.toFixed(2)
 }
 ink.setAttribute('d',d)
}

let pending=false
function paint(){
 pending=false
 if(!motion.matches)return
 const height=innerHeight
 const hero=collage?.parentElement.getBoundingClientRect()
 const paper=stage?.getBoundingClientRect()
 const rows=entries.map(el=>el.getBoundingClientRect().top-Number(el.dataset.offset||0))
 if(hero){
  const p=clamp(scrollY/(hero.height*.72))
  const q=Math.sin(p*Math.PI)
  const style=collage.style
  const travel=clamp(scrollY/Math.min(hero.height*.68,height*.62))
  unwind(travel)
  style.setProperty('--remaining',24*(1-smooth(travel)))
  style.setProperty('--lift',-5*p+'%')
  style.setProperty('--look',-6.5*q+'%')
  style.setProperty('--flight',-7*p+'%')
  style.setProperty('--tilt',-3*q+'deg')
  style.setProperty('--spin',p*135+'deg')
  style.setProperty('--drift',-3*p+'%')
 }
 if(paper){
  const p=smooth(clamp((height-paper.top)/Math.min(height*.68,paper.height*1.1)))
  const tail=smooth(clamp(-paper.top/paper.height))
  stage.style.setProperty('--yaw',(-51*(1-p)+30*tail)+'deg')
  stage.style.setProperty('--roll',(17*(1-p)-6*tail)+'deg')
  stage.style.setProperty('--shade',.3+.7*p)
 }
 photos.forEach(ph=>{
  const frame=ph.getBoundingClientRect()
  const p=clamp((height-frame.top)/(height+frame.height))
  ph.style.setProperty('--pan',8-16*p+'%')
 })
 entries.forEach((el,i)=>{
  const y=24*smooth(clamp((rows[i]-height*.73)/(height*.25)))
  el.dataset.offset=y
  el.style.setProperty('--rise',y+'px')
 })
}
function schedule(){
 if(!pending&&motion.matches){pending=true;requestAnimationFrame(paint)}
}
window.daire4RefreshMotion=()=>{
 photos=[...document.querySelectorAll('.photo')]
 entries=[...document.querySelectorAll('.entry')]
 paint()
}
addEventListener('scroll',schedule,{passive:true})
addEventListener('resize',schedule)
addEventListener('pageshow',schedule)
motion.addEventListener('change',()=>motion.matches?schedule():unwind(0))
document.fonts.ready.then(schedule)
paint()

window.va=window.va||function(){(window.vaq=window.vaq||[]).push(arguments)}
if(!document.querySelector('script[src="/_vercel/insights/script.js"]')){
 const va=document.createElement('script')
 va.defer=true
 va.src='/_vercel/insights/script.js'
 document.head.appendChild(va)
}
