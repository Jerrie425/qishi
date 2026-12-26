import {$,ui,prefs,sound,silence,icon,esc,arm,prepare} from './shared.js'
import {primedFor,endSounds} from '../audio.js'
import {palette} from './themes.js'
import {isDice} from './dice.js'
import {travelImpact} from './travel-motion.js'
import {xy,unit} from './board.js'
import {badge} from './army-view.js'
import {figure} from './figures.js'
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
const light=()=>prefs.fx==='lite'||reduced.matches
const PI=Math.PI,TAU=PI*2
const rand=(a,b)=>a+Math.random()*(b-a)
const envelope=x=>Math.max(0,Math.min(x,1))
const modes={
 flight:['#3daefe','#fffce5','#ff4b30','dart'],
 estate:['#f8cb63','#fff9de','#35ffc1','stamp'],
 gobang:['#36e8ff','#e1fcff','#ff6933','shot'],
 go:['#ffe9b6','#fff8e4','#fb7743','water'],
 chess:['#f8cb70','#fff8df','#ed692b','sword'],
 star:['#ffdd38','#e2ffff','#68edff','dart'],
 army:['#e69b35','#ffebac','#fc3821','gate']
}
function inks(k){
 const a=modes[k]||modes.chess
 if(ui.light)return a
 const p=palette(k,ui.theme)
 return [p[4],a[1],p[12],a[3]]
}
export function vibe(ms){
 if(navigator.vibrate&&prefs.haptic&&document.visibilityState==='visible')try{navigator.vibrate(ms)}catch{}
}
const surface=(canvas,w,h,dpr=1.6)=>{
 const d=Math.min(devicePixelRatio||1,dpr)
 canvas.width=Math.round(w*d);canvas.height=Math.round(h*d)
 const c=canvas.getContext('2d')
 c.scale(d,d);return c
}
const dot=(c,x,y,r,color)=>{
 c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,TAU);c.fill()
}
const shine=(c,x,y,r,col,a)=>{
 if(r<=0||a<=0)return
 c.save();c.globalAlpha*=envelope(a)
 const g=c.createRadialGradient(x,y,0,x,y,r)
 g.addColorStop(0,'#fff');g.addColorStop(.075,col);g.addColorStop(.32,col+'77');g.addColorStop(1,col+'00')
 dot(c,x,y,r,g);c.restore()
}
const arc=(c,x,y,r,start,end,w,col,alpha=1)=>{
 if(r<=0||w<=0||alpha<=0)return
 c.save();c.globalAlpha*=envelope(alpha);c.strokeStyle=col;c.lineWidth=w
 c.beginPath();c.arc(x,y,r,start,end);c.stroke();c.restore()
}
function burst(c,x,y,r,arms,ratio,color,rotation=0){
 c.fillStyle=color;c.beginPath()
 for(let j=0;j<arms*2;j++){
  const t=rotation+j*PI/arms,d=j%2?r*ratio:r
  c.lineTo(x+d*Math.cos(t),y+d*Math.sin(t))
 }
 c.closePath();c.fill()
}
let stopAir=()=>{}
export function atmosphere(){
 stopAir()
 const canvas=$('#air'),k=ui.kind
 let w=innerWidth,h=innerHeight,c=surface(canvas,w,h,1.15),timer=0,last=0
 if(prefs.fx!=='full'||reduced.matches)return
 const size=Math.min(80,Math.floor(w*h/15000))
 const points=Array.from({length:Math.max(19,k==='gobang'?size*2:size)},()=>[rand(0,1),rand(0,1),rand(.38,1.42),rand(0,6)])
 const color=k==='hall'?'#ffcd72':inks(k)[0]
 function draw(time){
  timer=requestAnimationFrame(draw)
  if(time-last<50||document.hidden)return
  last=time
  if(innerWidth!==w||innerHeight!==h){w=innerWidth;h=innerHeight;c=surface(canvas,w,h,1.15)}
  c.clearRect(0,0,w,h)
  const t=time/1000
  for(const [x,y,z,j]of points){
   const u=x*w+Math.sin(j+t*.7)*9*z,fall=k==='gobang'?268:k==='go'?13:k==='star'?-12:-17
   const v=((y*h+z*t*fall)%h+h)%h
   c.globalAlpha=.12+.14*(1+Math.sin(t*1.6+j))
   if(k==='gobang'){
    c.strokeStyle=color;c.lineWidth=.75*z;c.globalAlpha*=.72;c.beginPath();c.moveTo(u-v*.15,v);c.lineTo(u-v*.15+1.6*z,v-12*z);c.stroke()
   }else if(k==='go'){
    c.save();c.translate(u,v);c.rotate(j+t*.76);c.fillStyle=['#984728','#376345','#cb5d72','#a1741a','#ffdf9a'][ui.theme];c.beginPath();c.ellipse(0,0,z*4,z*1.75,0,0,TAU);c.fill();c.restore()
   }else if(k==='star')burst(c,u,v,z*4.8,4,.28,'#fff')
   else{
    if(k!=='hall')shine(c,u,v,3*z,color,.53)
    dot(c,u,v,z*.91,color)
   }
  }
 }
 timer=requestAnimationFrame(draw)
 stopAir=()=>{cancelAnimationFrame(timer);c.clearRect(0,0,w,h)}
}
function tone(k,level,offset=0,pitch=1,channel='board'){sound(k,level,offset,channel,pitch)}
function collision(k,m,at,final=false,quiet=false){
 const a=quiet?.55:1,hit=m.cap?.length||0,rate=m.p%2?1.09:.95
 if(m.op==='pass'){tone('take',.38*a,0,.92);return}
 if(m.op==='retire'){tone('gate',.45*a,0,.79);return}
 if(k==='star'){
  const n=Math.max(1,m.path.length-1)
  for(let i=0;i<Math.min(n,9);i++)tone('clack',a*(i===n-1?.79:.46),at*(1+i)/n,1.05+i*.078)
  if(m.call){tone('dart',.41*a,at,.98);tone('water',.34*a,at+.054,1.36)}
 }else if(k==='go'){
  tone('clack',.82*a,at,rate*1.095);tone('stamp',.23*a,at+.007,1.24)
  if(hit){
   for(let i=0;i<Math.min(hit,6);i++)tone('take',.57*a,at+.028*(i+1),1.1-i*.065)
   tone('water',.47*a,at+.04,hit>3?.8:1.04);tone('shock',.31*a,at+.061,.92)
  }
 }else if(k==='gobang'){
  tone('clack',.9*a,at,rate*.98);tone('hit',.36*a,at+.014,rate*1.18)
  if(m.call){tone('dart',.39*a,at+.05,1.07);tone('shot',.32*a,at+.064,1.25)}
 }else{
  const army=k==='army'
  tone('swing',a*(hit?.41:.23),Math.max(0,at-.178),army?.84:1.1)
  tone(hit?'hit':'clack',a*(hit?1.14:.88),at,rate*(army?.88:1))
  if(hit){
   tone(army?'shot':'sword',.51*a,at+.021,rate)
   tone('stamp',.52*a,at+.032,.8)
   if(hit>1)tone('shock',.48*a,at+.108,.78)
  }
  if(m.call&&(!hit||/将|营/.test(m.call)))tone(army?'gate':'shock',.58*a,at+.075,.89)
 }
 if(final){tone('stamp',.61,at+.02,.78);tone('shock',.68,at+.084,.76)}
}
function splinter(host,k,x,y,u,strong,first=0){
 if(!host||prefs.fx==='off'||reduced.matches)return
 const canvas=document.createElement('canvas')
 const span=Math.min(620,Math.ceil(u*(strong?10:5.7)))
 canvas.style.cssText=`position:absolute;pointer-events:none;left:${x}px;top:${y}px;transform:translate(-50%,-50%);width:${span}px;height:${span}px`
 host.append(canvas)
 const c=surface(canvas,span,span),r=span/2,palette=inks(k)
 const total=light()?8:strong?64:24
 const rays=Array.from({length:total},(_,j)=>[j*TAU/total+rand(-.15,.15),rand(.52,1),rand(.25,1),palette[j%3]])
 const start=performance.now()+first,life=light()?245:strong?720:430
 function fire(t){
  if(!host.isConnected)return
  const p=envelope((t-start)/life)
  if(p>=1){canvas.remove();return}
  if(t>start){
   c.clearRect(0,0,span,span)
   c.globalAlpha=1-p
   const ease=1-(1-p)**3,v=(strong?2.45:1.48)*u
   if(!light()){
    shine(c,r,r,(1.2-p*.68)*u,palette[0],.57*(1-p))
    arc(c,r,r,(.12+ease)*v,0,TAU,Math.max(1,3-3*p),palette[0],1-p)
    for(let n=0;n<4;n++)arc(c,r,r,(.2+ease*.52)*v,p*3+n*PI/2,p*3+.68+n*PI/2,1.8,palette[1],.78)
   }
   for(const [a,d,z,col] of rays){
    const len=(ease*d+.13)*v*1.52,xx=r+Math.cos(a)*len,yy=r+Math.sin(a)*len+p*p*u*.53
    if(k==='go')dot(c,xx,yy,u*z*.08*(1-p),ui.theme===4?'#f8eaca':'#45221c')
    else if(k==='star')burst(c,xx,yy,z*u*.14,5,.44,col,a+2*p)
    else{
     c.lineWidth=Math.max(.5,(1-p)*3*z);c.strokeStyle=col
     c.beginPath();c.moveTo(xx,yy);c.lineTo(xx-Math.cos(a)*z*u*.4,yy-Math.sin(a)*z*u*.4);c.stroke()
    }
   }
  }
  requestAnimationFrame(fire)
 }
 requestAnimationFrame(fire)
}
const inBoard=(board,i)=>board.querySelector('.cell[data-i="'+i+'"] .piece')
const delay=(el,fn,ms)=>setTimeout(()=>{if(el?.isConnected)fn()},ms)
export function moveFx(board,s,before,m,opt={}){
 if(!board||!m)return 0
 if(isDice(s.kind))return travelImpact(board,s,before,m,opt,{splinter,vibe,tone,lite:light(),off:prefs.fx==='off'||reduced.matches})
 const {seat=0,flip=false,ending=false,quiet=false}=opt
 const k=s.kind,lite=light(),off=prefs.fx==='off'||reduced.matches
 const route=m.path||[m.from,m.to].filter(x=>x!=null)
 const bumps=k==='star'&&route.length>1
 const ms=off?0:lite?85:bumps?Math.min(990,176*(route.length-1)):m.from==null?106:210
 const strong=!!(m.cap?.length||m.call||ending)
 collision(k,m,ms/1000,ending,quiet)
 if(m.to==null)return 0
 if(!quiet&&prefs.fx!=='off')delay(board,()=>vibe(strong?[18,30,30]:10),ms)
 if(off)return 0
 const scale=board.clientWidth/1000,u=scale*unit(s),point=i=>xy(s,i,flip,seat).map(n=>n*scale),[x,y]=point(m.to)
 const host=$('.sparks',board)
 let dest=inBoard(board,m.to)
 const lost=k==='army'&&m.duel<=0
 if(lost){
  const ghost=document.createElement('div')
  ghost.className='cell'
  ghost.style.left=x+'px';ghost.style.top=y+'px'
  ghost.innerHTML=badge(before.ranks[m.from],m.p)
  host.append(ghost);dest=$('.piece',ghost)
  delay(ghost,()=>ghost.remove(),ms+70)
 }
 if(dest){
  const frames=[]
  if(bumps&&!lite){
   for(let i=1;i<route.length;i++){
    const [a,b]=point(route[i-1]),[c,d]=point(route[i])
    frames.push({transform:`translate(${a-x}px,${b-y}px) scale(.93)`,offset:(i-1)/(route.length-1)})
    frames.push({transform:`translate(${(a+c)/2-x}px,${(b+d)/2-y-u*.68}px) scale(1.19)`,offset:(i-.5)/(route.length-1)})
    if(i<route.length-1)splinter(host,k,c,d,u*.55,false,ms*i/(route.length-1))
   }
  }else if(k==='army'&&route.length>1&&!lite){
   for(let j=0;j<route.length-1;j++){
    const [a,b]=point(route[j])
    frames.push({transform:`translate(${a-x}px,${b-y}px) scale(1.06)`,offset:j/(route.length-1)})
   }
  }else if(m.from!=null){
   const [a,b]=point(m.from)
   frames.push({transform:`translate(${a-x}px,${b-y}px) scale(1.07)`},{transform:`translate(${(a-x)*.44}px,${(b-y)*.44-u*.29}px) scale(1.1)`})
  }else frames.push({transform:`translateY(-${u*.61}px) scale(1.38)`,opacity:.43},{transform:`translateY(-${u*.27}px) scale(1.14)`})
  frames.push({transform:'translate(0,0) scale(1)',opacity:1})
  dest.parentElement.style.zIndex='9'
  dest.animate(frames,{duration:ms,easing:bumps?'linear':'cubic-bezier(.27,.58,.55,1)'}).onfinish=()=>{if(dest.parentElement)dest.parentElement.style.zIndex=''}
  dest.animate([{transform:'scale(1.08,.88)'},{transform:'scale(.98,1.04)'},{transform:'scale(1)'}],{duration:152,delay:ms})
 }
 if(m.rook){
  const [a,b]=point(m.rook[0]),[c,d]=point(m.rook[1])
  inBoard(board,m.rook[1])?.animate([{transform:`translate(${a-c}px,${b-d}px)`},{transform:'none'}],{duration:ms})
 }
 for(const i of (m.cap||[]).slice(0,32)){
  if(i===m.from)continue
  const [a,b]=point(i)
  const ghost=document.createElement('div')
  ghost.className='cell'
  ghost.style.left=a+'px';ghost.style.top=b+'px'
  ghost.innerHTML=k==='army'?badge(before.ranks[i],before.b[i]-1):k==='go'?`<span class="piece"><span class="disc disc-${before.b[i]-1}"></span></span>`:`<span class="piece">${figure(before.pc[i])}</span>`
  host.append(ghost)
  const clone=$('.piece',ghost)
  clone.animate([{transform:'none',opacity:.98},{transform:`translateY(-${u*.48}px) rotate(12deg) scale(1.2)`,opacity:.48},{transform:'scale(.1)',opacity:0}],{delay:ms-26,duration:265,fill:'both'}).onfinish=()=>ghost.remove()
  if(i!==m.to&&m.cap.length<9)splinter(host,k,a,b,u*.49,false,ms)
 }
 splinter(host,k,x,y,u,strong,ms-12)
 if(!lite&&strong){
  const amp=ending?5.8:m.cap?.length?3.5:1.9
  board.animate([0,-1,.76,-.38,.22,0].map((n,i)=>({transform:`translate(${amp*n}px,${n*amp*(i%2?.63:-.8)}px)`})),{delay:ms,duration:181})
 }
 if(!ending&&m.call&&!quiet){
  const el=document.createElement('b')
  el.textContent=m.call;el.className='callout'
  host.append(el)
  el.animate([{opacity:0,transform:'translate(-50%,-15%) scale(1.48)'},{opacity:1,transform:'translate(-50%,-50%) scale(1)',offset:.15},{opacity:1,offset:.67},{opacity:0,transform:'translate(-50%,-110%) scale(.91)'}],{duration:815,delay:ms+24,fill:'both'}).onfinish=()=>el.remove()
 }
 return ms
}
let run=0,frame,finishAt
export function clearEnd(hush=false){
 run++;clearTimeout(finishAt);cancelAnimationFrame(frame);$('#endFx').replaceChildren()
 if(hush)silence()
}
export const examples={flight:'全队凯旋',estate:'独占云湾',chess:'骑士将杀',gobang:'五子连珠',go:'山河定局',star:'飞星入营',army:'攻破大本营'}
const badgeSVG=k=>{
 const crown='M-66 16L-81 -57L-42 -23L-24 -72L0 -26L24 -72L42 -23L81 -57L66 16Z M-62 30H62 M-57 43H57 M0 -58V-103 M-17 -86H17'
 const nodes=Array.from({length:5},(_,i)=>`<circle cx="${(i-2)*40}" cy="${(i-2)*-17}" r="14"/>`).join('')
 if(k==='flight')return '<g transform="translate(0 -29) rotate(24)"><path d="M0-81Q13-79 13-27L85 10V25L11 12L8 52L34 73V81L0 73L-34 81V73L-8 52L-11 12L-85 25V10L-85-1L-13-27Q-13-79 0-81Z"/></g><path d="M-91 32L-75 0M-81 41L-65 9M-65 45L-49 14"/>'
 if(k==='estate')return '<path d="M-93 47H93M-81 33V-25H-45V33M-35 33V-63H-18V-81H18V-63H35V33M44 33V-26H80V33M0-81V-106M-12 33V-51M12 33V-51M-63 25V-9M62 25V-9M-64 61H64"/>'
 if(k==='gobang')return `<g transform="translate(0 -20)">${nodes}<path d="M-113 48L113 -48M-119 54L-84 54M119 -54H84"/></g>`
 if(k==='go')return '<g transform="translate(0 -28)"><path d="M68 -20A71 71 0 1 0 67 22M76 -13A76 76 0 1 0 64 42" stroke-width="2"/><circle fill="#131619" cx="-20" cy="12" r="30"/><circle fill="#fff6da" cx="21" cy="-12" r="29"/></g>'
 if(k==='star')return '<path d="M0 -105L23 -62H74L49 -19L74 23H24L0 67L-23 23H-74L-49 -19L-74 -62H-24Z" transform="translate(0 -9)"/><circle cy="-27" r="26"/>'
 if(k==='army')return '<path d="M0 -109L22 -51L85 -48L35 -7L51 52L0 18L-51 52L-35 -7L-85 -48L-22 -51Z M-89 -2L-64 61L0 89L64 61L89 -2M-105 -24L-74 72L0 104L74 72L105 -24" transform="translate(0 -28) scale(.8)"/>'
 return `<path d="${crown}"/>`
}
function radiance(canvas,k,accent,anim,life,id){
 const w=innerWidth,h=innerHeight,c=surface(canvas,w,h,1.55)
 const r=Math.min(w*.44,h*.4,400)
 const dust=Array.from({length:anim?215:38},(_,i)=>[rand(0,TAU),rand(.18,1.4),rand(.06,.68),rand(.5,2.1),i%4])
 const colors=[accent[0],accent[1],accent[2],'#fff4d2']
 const start=performance.now()
 function draw(now){
  if(id!==run)return
  const p=envelope((now-start)/life)
  c.clearRect(0,0,w,h);c.save();c.translate(w/2,h*.49)
  c.globalCompositeOperation='lighter'
  const onset=1-(1-envelope(p/.27))**3
  const wave=envelope((p-.27)/.33)
  const out=1-envelope((p-.82)*5.5)
  const d=onset*r
  shine(c,0,0,r*(.58+.52*onset),colors[0],.49*out)
  if(anim){
   c.save();c.rotate(p*.85)
   for(let j=0;j<68;j++){
    c.rotate(TAU/68)
    const a=12+j*4,alpha=(j%6===0?.19:.075)*out
    const lens=d*(1.9+(j%8)*.21)
    const ray=c.createLinearGradient(0,0,lens,0)
    ray.addColorStop(0,colors[0]+'08');ray.addColorStop(.29,colors[0]+'b0');ray.addColorStop(1,colors[0]+'00')
    c.fillStyle=ray;c.globalAlpha=alpha
    c.beginPath();c.moveTo(d*.22,0);c.lineTo(lens,a*.25);c.lineTo(lens,-a*.25);c.fill()
   }
   c.restore()
   for(let j=0;j<3;j++){
    const a=wave-j*.09
    if(a<=0||a>=1)continue
    arc(c,0,0,r*(a*1.6+.1),0,TAU,2+2*(1-a),colors[j],.82*(1-a))
   }
  }
  c.save()
  c.rotate((1-onset)*.84)
  arc(c,0,0,d*.87,0,TAU,1,colors[0],.7*out)
  arc(c,0,0,d*.895,0,TAU,1,colors[0],.38*out)
  for(let i=0;i<12;i++){
   const a=TAU*i/12
   arc(c,0,0,d*.815,a+.03+p*.29,a+.46+p*.29,i%3?1:3,colors[0],.65*out)
   const x=d*.87*Math.cos(a-p*.33),y=d*.87*Math.sin(a-p*.33)
   burst(c,x,y,Math.max(d*.028,0),4,.51,colors[i%2],a-p*.33)
  }
  if(k==='army'||k==='chess'){
   c.lineWidth=1.5
   for(const sign of [-1,1])for(let n=0;n<18;n++){
    const a=.48+n*.105,x=sign*Math.cos(a-.72)*d*.73,y=Math.sin(a-.72)*d*.73
    c.save();c.translate(x,y);c.rotate((a-1.6)*sign)
    c.globalAlpha=.72*out;c.beginPath();c.ellipse(0,0,d*.068,d*.018,0,0,TAU)
    c.fillStyle=colors[n%2];c.fill();c.restore()
   }
  }
  c.restore()
  if(k==='go'){
   for(let i=0;i<28;i++)arc(c,0,0,d*(.7+.004*i),p*.41+i*.04,p*.41+4.9+i*.013,.8+i%6,colors[0],.055*out)
  }
  if(k==='gobang'){
   c.save();c.rotate(-.29)
   const width=w*envelope(p/.28),grad=c.createLinearGradient(-width,0,width,0)
   grad.addColorStop(0,'transparent');grad.addColorStop(.5,'#96fcff');grad.addColorStop(1,'transparent')
   c.fillStyle=grad;c.globalAlpha=.56*out;c.fillRect(-width,-2,width*2,3);c.restore()
  }
  for(const [a,f,delay,z,j]of dust){
   const ftime=envelope((p-delay*.51)/.85)
   if(ftime<=0)continue
   const radius=(.32+Math.pow(ftime,.56)*2.5*f)*r,x=radius*Math.cos(a),y=radius*Math.sin(a)+ftime*ftime*r*.17
   c.globalAlpha=envelope(Math.sin(ftime*PI)*.92)*out
   if(k==='star')burst(c,x,y,z*3,5,.36,colors[j],p*4+a)
   else if(j===0)shine(c,x,y,z*6,colors[j],.88)
   else{
    c.strokeStyle=colors[j];c.lineWidth=z;c.beginPath();c.moveTo(x,y)
    c.lineTo(x-z*Math.cos(a)*(11-ftime*9),y-z*Math.sin(a)*(11-ftime*9));c.stroke()
   }
  }
  c.restore()
  if(p<1)frame=requestAnimationFrame(draw)
 }
 frame=requestAnimationFrame(draw)
}
export function finale(k,result,winner,preview=false,after=0){
 clearEnd()
 const id=run,accent=inks(k),draw=result.winner<0
 const msg=draw?'和棋':result.call||({认输:'胜局已定',超时:'时间胜',大本营失守:'攻破大本营'}[result.reason]||'胜局已定')
 const strong=!!result.call&&!light(),lifetime=light()?1550:strong?2980:2100
 const show=()=>{
  if(id!==run||document.hidden)return
  const shell=$('#endFx')
  if(!draw){
   const f=(t,g,d,p=1)=>tone(t,g,d,p,'finish')
   f('swing',.39,0,.77);f(accent[3],.74,.06,k==='star'?1.34:.88)
   f('finish',.73,.19,.94);f('stamp',.87,.55,.89);f('shock',.6,.59,.79)
   if(strong){f('clack',.49,.62,1.18);f(k==='army'?'shot':k==='star'?'dart':'sword',.4,.74,.98);f('gate',.27,1.05,.82)}
  }else tone('water',.48,.06,1,'finish')
  if(prefs.fx==='off'&&!preview)return
  const colors=draw?['#c8d6e0','#ffffff','#8290ae']:accent
  shell.style.setProperty('--beam',colors[0])
  shell.style.setProperty('--beam2',colors[2])
  shell.style.setProperty('--time',lifetime+'ms')
  const description=draw?result.reason:winner
  shell.innerHTML=`<button type="button" class="celebrate ${k} ${light()?'still':''}" data-a="skip" aria-label="关闭终局特效">
    <canvas></canvas><div class="victoryMark">
    <svg viewBox="-130 -116 260 195" stroke="currentColor" fill="none" stroke-width="4" stroke-linejoin="round" stroke-linecap="round">${badgeSVG(k)}</svg>
    <strong class="length-${msg.length}">${esc(msg)}</strong>
    <div><i></i>${esc(description)}<i></i></div></div>
    <span>${icon('close',17)} 收起</span></button>`
  if(!light())radiance($('canvas',shell),k,colors,strong,lifetime,id)
  if(!draw&&prefs.fx!=='off')vibe([24,66,50,136,35])
  finishAt=setTimeout(()=>{if(id===run)clearEnd()},lifetime)
 }
 if(preview){arm();prepare();primedFor(endSounds).then(show)}
 else finishAt=setTimeout(show,after+128)
}
