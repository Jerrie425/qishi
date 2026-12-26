import {prefs,movement} from './audio.js'
import {currentSprites} from './themes.js'

const TAU=Math.PI*2,pi=Math.PI,clamp=x=>Math.max(0,Math.min(1,x))
const ease=t=>1-(1-clamp(t))**3
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
const palettes=[
 ['#72fdda','#f4c578','#fff4ba','#0d5748'],
 ['#bacbb4','#e86546','#f9efcb','#17231f'],
 ['#92dfff','#fa878a','#edfeff','#6378bb'],
 ['#ffb126','#34d8bd','#fff6a6','#9f4017'],
 ['#8bb2ff','#bb79ff','#bfffff','#484fc7']
]
export const styleAt=(i=prefs.theme)=>palettes[i]||palettes[0]
function path(c,points,color,w=1){
 c.beginPath()
 for(let j=0;j<points.length;j+=2)c[j?'lineTo':'moveTo'](points[j],points[j+1])
 c.lineWidth=w;c.strokeStyle=color;c.stroke()
}
function oval(c,x,y,rx,ry,col,rotation=0){
 c.fillStyle=col;c.beginPath();c.ellipse(x,y,Math.max(0,rx),Math.max(0,ry),rotation,0,TAU);c.fill()
}
function corona(c,x,y,r,color,k=1){
 if(r<.1||k<.001)return
 c.save();c.globalAlpha*=k
 const g=c.createRadialGradient(x,y,0,x,y,r)
 g.addColorStop(0,color);g.addColorStop(.24,color+'8c');g.addColorStop(1,color+'00')
 c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);c.restore()
}
const randomSeq=seed=>()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
function arc(c,x,y,r,color,w,a=0,b=TAU){
 if(r<=0||w<=0)return
 c.beginPath();c.arc(x,y,r,a,b)
 c.lineWidth=w;c.strokeStyle=color;c.stroke()
}
function facet(c,r,color,t){
 c.fillStyle=color;c.beginPath()
 c.moveTo(-r*.35,0);c.lineTo(0,-r*1.1);c.lineTo(r*.46,r*.2);c.lineTo(0,r*.85);c.closePath();c.fill()
 path(c,[0,-r,0,r*.68],'#fff9d5a0',Math.max(.5,r*.1))
}
function blossom(c,x,y,r,t,i,col){
 c.save();c.translate(x,y);c.rotate(t)
 if(i===2){
  if(r>2.5&&Math.abs(t)%2>.95){
   for(let j=0;j<3;j++){c.rotate(pi/3);path(c,[-r,0,r,0],col,r*.23)}
  }else oval(c,0,0,r,r*.75,col)
 }else if(i===3||i===4){
  facet(c,r,col,t)
 }else{
  c.beginPath();c.moveTo(-r,0);c.quadraticCurveTo(0,-r*.68,r,0);c.quadraticCurveTo(-r*.15,r*.35,-r,0);c.fillStyle=col;c.fill()
 }
 c.restore()
}
// Build a transparent bank of windblown mist once. Only its position changes.
function makeMist(dark,seed){
 const tile=document.createElement('canvas'),rnd=randomSeq(seed)
 tile.width=720;tile.height=134
 const c=tile.getContext('2d')
 for(let j=0;j<82;j++){
  const x=58+rnd()*602,y=65+Math.sin(j*.7)*16+14*Math.cos(x*.023)
  c.save();c.translate(x,y);c.scale(1,.12+rnd()*.27)
  corona(c,0,0,48+rnd()*97,dark?'#435849':'#e6ecdc',.038+rnd()*.092);c.restore()
 }
 return tile
}
export function beginAtmosphere(){
 const el=document.createElement('canvas')
 el.id='drift';el.setAttribute('aria-hidden','true');document.getElementById('sky').after(el)
 const c=el.getContext('2d'),rnd=randomSeq(923)
 if(!c)return
 const motes=Array.from({length:84},()=>[rnd(),rnd(),rnd(),rnd(),rnd()])
 let haze,theme=-1,previous=0,w=0,h=0,stopped=true
 function paint(ms){
  if(stopped)return
  requestAnimationFrame(paint)
  const full=prefs.fx==='full',i=prefs.theme
  if(!full||reduced.matches){if(el.width!==1){el.width=1;w=0}return}
  if(ms-previous<(innerWidth<600?56:42))return
  previous=ms
  if(!w||w!==innerWidth||h!==innerHeight){
   w=innerWidth;h=innerHeight;const d=Math.min(1,1760/w)
   el.width=Math.floor(w*d);el.height=Math.floor(h*d);c.setTransform(d,0,0,d,0,0)
  }
  if(theme!==i){haze=makeMist(i===1,90+i);theme=i}
  if(document.querySelector('#end.cinema')||document.body.classList.contains('inSand'))return
  c.clearRect(0,0,w,h)
  const t=ms*.001,[primary,accent,light,ink]=styleAt()
  const playing=document.body.dataset.page==='room'
  c.globalAlpha=playing?.28:.49
  for(let j=0;j<3;j++){
   const k=1.05-.12*j,z=(t*.008*(j%2?-1:1)+j*.34)%2
   const x=((z+3)%2-1.14)*w,y=h*(.28+.17*j+.025*Math.cos(t*.081+j))
   c.drawImage(haze,x,y,w*k,h*(.18+j*.03))
   c.drawImage(haze,x+1.85*w,y,w*k,h*(.18+j*.03))
  }
  const L=w<600?40:76
  for(let j=0;j<L;j++){
   const [u,v,a,b,d]=motes[j],rise=i===3||i===0
   let x=w*u+19*Math.sin(b*10+t*.61)+13*Math.cos(t*.7+a*8)
   let y=(((v+t*(rise?-1:1)*(.012+.04*a))%1+1)%1)*(h+40)-20
   let col=a>.67?accent:light
   if(i===4){
    x=w*u;y=h*v*.9;c.globalAlpha=(.28+.66*Math.sin(t*(.4+a)+u*50)**2)*(playing?.45:.92)
    if(j%13===0){
     const x1=((b*3+.14*t)%1)*w*1.4
     path(c,[x1-65,y+21,x1,y],primary+'88',.85)
     corona(c,x1,y,4.7,light)
    }
    oval(c,x,y,1.55*d,1.55*d,col)
    continue
   }
   c.globalAlpha=(.23+.6*b)*(.45+.55*Math.sin(a*7+t*.62)**2)*(playing?.54:.86)
   if(i===0&&d<.73){
    corona(c,x,y,4+a*6,primary,.6);oval(c,x,y,1.8*d+.4,1.8*d+.4,light)
   }else{
    if(i===1)col=d<.33?'#364533':ink
    if(i===2)col=b>.89?'#f8b8b2':light
    blossom(c,x,y,(i===1?10:4)*a+1,t*(.55+d)+u*16,i,col)
   }
  }
  c.globalAlpha=1
 }
 function run(){
  if(!stopped)return
  stopped=false;requestAnimationFrame(paint)
 }
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stopped=true;else run()})
 run()
}
function bolt(c,x,y,x2,y2,mag,seed,col){
 const rnd=randomSeq(seed),len=Math.hypot(x2-x,y2-y)||1,ux=(x2-x)/len,uy=(y2-y)/len
 const points=[x,y]
 for(let j=1;j<=14;j++){
  const d=j/14,offset=(rnd()-.5)*mag*Math.sin(pi*d)
  points.push(x+ux*len*d-uy*offset,y+uy*len*d+ux*offset)
 }
 path(c,points,col+'74',7);path(c,points,'#ebffff',1.64)
}
function splash(c,um,col,seed){
 const rand=randomSeq(seed)
 c.save()
 for(let j=0;j<25;j++){
  const angle=rand()*TAU,d=(30+rand()*152)*ease(um*1.6),w=rand()*6.5+1
  oval(c,d*Math.cos(angle),d*Math.sin(angle),w*(1+rand()*3),w*.75,col,angle)
 }
 c.restore()
}
// Animated rings, ink streaks, snow, enamel ornaments or lightning.
export function themeBurst(c,x,y,t,i,level=1){
 if(t<=0||t>=1)return
 const [a,b,l,k]=styleAt(i),q=ease(t),f=(1-t)**1.5,r=12+178*q
 c.save();c.translate(x,y);c.scale(level,level);c.globalAlpha*=f
 if(i===1){
  splash(c,t,'#111f1cbb',799)
  for(let j=0;j<20;j++)arc(c,0,0,r*(.42+.013*j),j%4?k+'bd':b+'91',j%3===0?2.8:.86,-1.7-j*.08,(1.7+j*.14)*q)
 }else if(i===2){
  for(let j=0;j<12;j++){
   c.rotate(pi/6)
   const z=j%2?r*.7:r
   path(c,[z*.25,0,z,0,z*.67,9,z*.5,0],l+'cf',2)
   path(c,[z*.63,0,z*.79,-13],a,3.8)
   if(j%2===0){c.save();c.translate(z+6,0);c.rotate(pi/2);facet(c,12+j*.7,l);c.restore()}
  }
 }else if(i===3){
  for(let j=0;j<24;j++){
   c.rotate(pi/12)
   c.strokeStyle=j%2?b:a;c.lineWidth=2.2
   c.beginPath();c.moveTo(r*.46,0);c.bezierCurveTo(r*.66,-39*q,r*.9,-7,r,0);c.bezierCurveTo(r*.82,7,r*.67,39*q,r*.46,0);c.stroke()
   oval(c,r,0,3.9,2.1,l)
  }
 }else if(i===4){
  for(let j=0;j<7;j++){
   const theta=j*TAU/7+.42,dx=r*Math.cos(theta),dy=r*Math.sin(theta)
   bolt(c,dx*.14,dy*.14,dx,dy,58,j*1103+Math.floor(t*22),a)
   if(j%2)bolt(c,dx*.68,dy*.68,dx*1.08+dy*.35,dy*1.08-dx*.35,35,j+321,b)
  }
 }else{
  for(let j=0;j<3;j++){
   c.save();c.scale(1,.43+j*.085);c.rotate(j*pi/4)
   arc(c,0,0,r*(1-.17*j),j%2?l:a,2.95-j*.5)
   arc(c,0,0,r*1.04,l,1.3,1+3*t,j+5+3*t)
   c.restore()
  }
 }
 c.restore()
}

function fragments(c,stamp,sprite,t,energy){
 if(!stamp||t<=0||t>=1||!sprite.naturalWidth)return
 const index='KRNCBAPkrncbap'.indexOf(stamp)
 if(index<0)return
 const size=sprite.naturalWidth/7
 const rnd=randomSeq(8344+index),n=15,d=ease(t*.84)
 for(let j=0;j<n;j++){
  const a=TAU*(j+.41)/n,r=(29+rnd()*114)*d*energy
  const spread=a+(rnd()-.5)*.51
  c.save()
  const x=r*Math.cos(spread),y=r*Math.sin(spread)+118*t*t-29*Math.sin(t*pi)
  c.translate(x,y)
  c.rotate((rnd()-.5)*13*t)
  c.scale(Math.max(.05,1-.81*t),Math.cos((j%5+1)*3*t))
  c.globalAlpha*=(1-t**1.5)
  c.beginPath();c.moveTo(0,0);c.arc(0,0,45,a-.20,a+.22);c.closePath();c.clip()
  c.drawImage(sprite,(index%7)*size,Math.floor(index/7)*size,size,size,-50,-50,100,100)
  path(c,[0,0,36*Math.cos(a+.2),36*Math.sin(a+.2)],'#fff0beaf',1.8)
  c.restore()
 }
}
function spray(c,t,theme,amt,level){
 const [a,b,l,k]=styleAt(theme),rnd=randomSeq(907)
 c.save()
 if(theme!==1)c.globalCompositeOperation='lighter'
 for(let i=0;i<amt;i++){
  const span=.55+.47*rnd()
  const f=clamp(t/span)
  const angle=rnd()*TAU,r=(33+rnd()**2*232)*level
  const speed=1-(1-f)**2.4
  const dx=Math.cos(angle),dy=Math.sin(angle)
  const x=r*dx*speed,y=r*dy*speed+56*f**2
  const size=1+rnd()*4.5,streak=(6+18*rnd())*(1-f)
  const col=i%6===0?l:i%3===0?b:theme===1?k:a
  if(f>=1)continue
  c.globalAlpha=(1-f**1.6)*.92
  if(i%3===1)blossom(c,x,y,size,angle+t*5,theme,col)
  else path(c,[x,y,x+dx*streak,y+dy*streak],col,Math.max(.35,size*.56*(1-f)))
 }
 c.restore()
}
const cursors=new WeakMap()
const anim=(el,frames,span,extra={})=>el.animate(frames,{duration:span,fill:'none',...extra})
function chant(el,word,light){
 const stamp=document.createElement('span')
 stamp.className='callout '+(light?'tactical':'')+(word==='吃'?' bite':'')
 const image=new Image()
 image.alt=word;image.src='/assets/字'+word+'.webp'
 stamp.textContent=word
 const show=()=>{if(stamp.isConnected)stamp.replaceChildren(image)}
 image.onload=show
 el.append(stamp)
 if(image.naturalWidth)show()
 setTimeout(()=>stamp.remove(),light?820:670)
}
function hitShake(el,m,strength,final){
 const angle=Math.atan2(Math.floor(m.to/9)-Math.floor(m.from/9),m.to%9-m.from%9)
 const dx=Math.cos(angle)*strength,dy=-Math.sin(angle)*strength
 const frames=[0,1,-.74,.47,-.28,.11,0].map((k,j)=>({
  translate:(dx*k+dy*(j%2?k*.34:0))+'px '+(dy*k-dx*k*.17)+'px'
 }))
 anim(el,frames,final?285:m.capture?218:132,{easing:'ease-out'})
}
function pulseDevice(m,force){
 if(!prefs.haptic||!navigator.vibrate||document.hidden)return
 try{navigator.vibrate(m.result?.call?[32,36,55]:m.capture?[18,21,30]:m.check?27:Math.round(7+7*force))}catch{}
}
function doomLanes(c,t,from,king,theme,strong){
 if(!king||!from.length||t<0||t>1)return
 const [x,y]=king,[a,b,l]=styleAt(theme)
 const q=ease(t*3.4),opacity=clamp((1-t)*2.1)*q
 c.save()
 c.globalAlpha=opacity
 const grad=c.createRadialGradient(x,y,27,x,y,590)
 grad.addColorStop(0,'#00000000');grad.addColorStop(1,'#04080f7a')
 c.fillStyle=grad;c.fillRect(0,0,784,868)
 c.globalCompositeOperation='lighter'
 for(const [u,v]of from){
  const px=u+(x-u)*q,py=v+(y-v)*q
  const g=c.createLinearGradient(u,v,px,py)
  g.addColorStop(0,a+'22');g.addColorStop(.85,b+'a0');g.addColorStop(1,l)
  path(c,[u,v,px,py],g,strong?17:10)
  path(c,[u,v,px,py],l,3)
  if(theme===4)bolt(c,u,v,px,py,36,Math.floor(t*28)+u,a)
  corona(c,px,py,63,b)
 }
 for(let j=0;j<4;j++)arc(c,x,y,39+(1-q)*80+j*2,j%2?'#f56933':l,2.4,pi*.5*j+t*4,pi*.5*j+1.15+t*4)
 c.restore()
}
function paints(el,m,start,points,contact,full){
 const {to:[x,y],from:[u,v],attackers,king}=points
 const strength=m.result?.call?1.32:m.check?1.05:m.capture?.95:.43
 const theme=prefs.theme,[a,b,l]=styleAt(theme)
 const layer=document.createElement('canvas'),scale=Math.min(1.7,Math.max(.65,el.clientWidth/784*Math.min(devicePixelRatio||1,2)))
 layer.className='strikeCanvas';layer.setAttribute('aria-hidden','true')
 layer.width=Math.round(784*scale);layer.height=Math.round(868*scale)
 const c=layer.getContext('2d')
 if(!c)return
 c.setTransform(layer.width/784,0,0,layer.height/868,0,0)
 el.append(layer)
 const sprite=currentSprites(),span=m.result?.call?880:m.check?708:m.capture?602:355
 function step(now){
  if(!layer.isConnected)return
  const dt=now-start
  const q=(dt-contact)/span
  if(q>=1||prefs.fx==='off'||reduced.matches){layer.remove();return}
  c.clearRect(0,0,784,868)
  if(dt<=contact+76&&full){
   const f=ease(Math.max(0,dt/contact)*.94)
   const xx=u+(x-u)*f,yy=v+(y-v)*f-17*Math.sin(pi*f)
   const grad=c.createLinearGradient(u,v,xx,yy)
   grad.addColorStop(0,a+'00');grad.addColorStop(.6,a+'58');grad.addColorStop(1,l+'c0')
   c.save();c.globalAlpha=q<0?.65:.65*clamp(1-q*6)
   path(c,[u,v,xx,yy],grad,5+strength*3)
   path(c,[u-8,v+8,xx,yy],grad,1.35)
   corona(c,xx,yy,37,l,.75);c.restore()
  }
  if(q>0){
   if(m.check)doomLanes(c,q,attackers,king,theme,Boolean(m.result))
   c.save();c.translate(x,y)
   c.globalAlpha=(1-q)**1.4
   const radius=30+(55+100*strength)*ease(q*1.6)
   const glow=clamp(1-q*2.85)
   corona(c,0,0,40+90*strength,a,glow*.84)
   corona(c,0,0,36+50*strength,l,glow*.92)
   arc(c,0,0,radius,a,(full?4.7:2)*(1-q))
   arc(c,0,0,radius*.92,l,1.8)
   if(full){
    if(m.capture||m.check||m.result)themeBurst(c,0,0,q,theme,strength)
    if(m.capture||m.check){
     c.save();c.scale(1,.039);corona(c,0,0,312*strength,l,glow);c.restore()
    }
    c.globalAlpha=1
    fragments(c,m.capture,sprite,q,strength)
    spray(c,q,theme,m.result?141:m.check||m.capture?83:20,strength)
   }
   c.restore()
   if(m.result?.call&&king&&full)themeBurst(c,king[0],king[1],(q-.17)*1.24,theme,1.09)
  }
  requestAnimationFrame(step)
 }
 requestAnimationFrame(step)
}

export function animateMove({el,m,cells,xy,spot,stone,attackers,king,sandbox,quiet}){
 const enabled=prefs.fx!=='off'&&!reduced.matches
 const full=enabled&&prefs.fx==='full',final=Boolean(m.result?.call&&!sandbox&&!quiet)
 const [u,v]=xy(m.from),[x,y]=xy(m.to)
 const force=clamp(Math.hypot(u-x,v-y)/565)
 const contact=full&&final?532:enabled?Math.round((full?147:113)+65*force+(m.capture?47:0)):0
 const span=contact+(final?230:m.capture?136:88)
 movement(m,sandbox,contact/1000,force,final)
 if(!enabled)return
 const cell=cells[m.to],piece=cell.querySelector('.stone')
 if(!piece)return
 const start=performance.now()
 const dx=u-x,dy=v-y
 const where=(d,z,scale,tilt)=>'translate('+dx*d+'%,'+(dy*d-z)+'%) rotate('+tilt+'deg) scale('+scale+')'
 const peak=full?(final?44:m.capture?28:20)+force*8:11
 const strike=contact/span
 cell.style.zIndex=8
 const frames=[
  {transform:where(1,11,1.08,-1.7),offset:0,easing:'cubic-bezier(.15,.55,.42,.99)'},
  {transform:where(final?.31:.38,peak,final?1.31:1.13,full?3:0),offset:strike*(final?.52:.43),easing:final?'cubic-bezier(.24,.02,.72,.03)':'ease-in'},
  {transform:where(0,0,.91,0),offset:strike},
  {transform:where(0,0,.92,0),offset:strike+(1-strike)*.31},
  {transform:where(0,3,1.046,0),offset:strike+(1-strike)*.61},
  {transform:'none',offset:1}]
 const flying=anim(piece,frames,span)
 flying.onfinish=()=>{cell.style.zIndex=''}
 if(m.capture){
  const victim=document.createElement('span')
  victim.className='victim';victim.style.cssText=spot(m.to)+';animation:none'
  victim.innerHTML=stone(m.capture);el.append(victim)
  anim(victim,[{filter:'none'},{filter:'brightness(1.6)'}],75,{delay:Math.max(0,contact-69)})
  setTimeout(()=>victim.remove(),contact+5)
 }
 if(full&&final){
  const ox=clamp(((king?.[0]??x)+x)/1568),oy=clamp(((king?.[1]??y)+y)/1736)
  anim(el,[
   {scale:'1',transformOrigin:ox*100+'% '+oy*100+'%',offset:0},
   {scale:'1.064',transformOrigin:ox*100+'% '+oy*100+'%',offset:.33},
   {scale:'1.145',transformOrigin:ox*100+'% '+oy*100+'%',offset:.5},
   {scale:'1.09',transformOrigin:ox*100+'% '+oy*100+'%',offset:.8},
   {scale:'1',transformOrigin:ox*100+'% '+oy*100+'%',offset:1}],1330,{easing:'ease-in-out'})
 }
 const old=cursors.get(el);if(old)clearTimeout(old)
 const hit=setTimeout(()=>{
  if(!cell.isConnected||prefs.fx==='off')return
  if(!quiet)pulseDevice(m,force)
  if(full)hitShake(el,m,final?8:m.capture?4.8+force:m.check?3.7:1+force,final)
  if(m.check&&cells[king?.[2]]){
   const royal=cells[king[2]].querySelector('.stone')
   if(royal)anim(royal,[0,1,-1,.87,-.67,.51,-.25,0].map((k,i)=>({translate:k*6+'% '+k*1.25+'%',rotate:k*6+'deg',filter:'brightness('+(1+.5*Math.abs(k))+')'})),400,{delay:136})
  }
  if(!sandbox&&!m.result&&!quiet){
   if(['捉双','打死车','闪击','串打','将军抽车','将军抽马','将军抽炮','闪将'].includes(m.call))chant(el,m.call,true)
   else if(m.check)chant(el,'将',false)
   else if(m.capture)chant(el,'吃',false)
  }
 },contact)
 cursors.set(el,hit)
 paints(el,m,start,{from:[u,v],to:[x,y],attackers,king},contact,full)
}

