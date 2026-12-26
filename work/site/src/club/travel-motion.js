import {aircraft,cityPoint,vehicle,diceFaces} from './travel-view.js'
import {colors,dye} from './dice.js'

const put=(host,cls,body)=>{
 const el=document.createElement('span')
 el.className=cls;el.innerHTML=body;host.append(el)
 return el
}
const at=([x,y])=>({left:x/15+'%',top:y/15+'%'})
const hideDuring=(el,duration,delay=0)=>{
 if(el)el.animate([{opacity:0},{opacity:0},{opacity:1}],{duration:duration+90,delay,fill:'backwards'})
}
function toss(host,dice,ms,lite){
 const box=put(host,'diceStage',dice.map((d,i)=>{
  const right=[0,3,1,2,5,6,4][d],top=[0,2,3,1,6,4,5][d]
  return `<span class="cube">${diceFaces([d,right,7-d,7-right,top,7-top])}</span>`
 }).join(''))
 const anim={duration:ms,easing:'cubic-bezier(.15,.55,.18,1)',fill:'forwards'}
 for(const [j,cube] of [...box.children].entries()){
  const spin=j?-1:1
  const frames=lite?['scale(.8)','scale(1)']:[
   `translate(${spin*1.65}em,-.8em) rotateZ(${spin*80}deg) rotateY(${spin*530}deg) rotateX(-568deg) scale(.5)`,
   `translate(${spin*.1}em,.34em) rotateZ(${spin*27}deg) rotateY(${spin*294}deg) rotateX(-325deg) scale(.96)`,
   `translate(${spin*-.52}em,-.14em) rotateZ(${-spin*22}deg) rotateY(${spin*127}deg) rotateX(-160deg) scale(1.34)`,
   `translate(0,.1em) rotateZ(${spin*13}deg) rotateY(${spin*37}deg) rotateX(-45deg) scale(.87)`,
   `rotateZ(${spin*-8}deg) rotateY(${spin*11}deg) rotateX(-9deg)`]
  cube.animate(frames.map(transform=>({transform})),anim)
 }
 box.animate([{opacity:0},{opacity:1,offset:.12},{opacity:1,offset:.75},{opacity:0}],{duration:ms+(lite?190:365)}).onfinish=()=>box.remove()
}
function journey(host,plane,color,points,start,ms,lite){
 const craft=put(host,plane?'craft voyager':'limousine voyager',vehicle(plane?'racers':'motors',color))
 craft.style.setProperty('--team',colors[color])
 const frames=[],headings=[]
 const n=points.length-1
 let last=0
 for(let j=0;j<n;j++){
  const [x,y]=points[j],[a,b]=points[j+1]
  let heading=90+Math.atan2(b-y,a-x)*180/Math.PI
  while(heading-last>180)heading-=360
  while(heading-last< -180)heading+=360
  last=heading
  const lift=plane?Math.min(126,Math.hypot(a-x,b-y)*.27):24
  if(j===0)frames.push({...at([x,y]),offset:0,scale:'1'})
  if(!lite)frames.push({...at([(x+a)/2,(y+b)/2-lift]),offset:(j+.5)/n,scale:plane?'1.25':'1.08'})
  frames.push({...at([a,b]),offset:(j+1)/n,scale:'1'})
  headings.push({rotate:heading+'deg',offset:(j+.5)/n})
 }
 const timing={delay:start,duration:ms,fill:'both'}
 craft.animate(frames,timing).onfinish=()=>craft.remove()
 if(plane)craft.firstElementChild.animate(headings,timing)
 if(!lite){
  const trail=put(host,'airTrail',`<svg viewBox="0 0 1500 1500"><polyline points="${points.map(v=>v.join(',')).join(' ')}" pathLength="100" fill="none" stroke="${plane?colors[color]:'#ffce62'}" stroke-linejoin="round" stroke-linecap="round" stroke-width="12" stroke-dasharray="100 100"/></svg>`)
  trail.querySelector('polyline').animate([{strokeDashoffset:100},{strokeDashoffset:0}],timing)
  trail.animate([{opacity:0},{opacity:.83,offset:.3},{opacity:0}],{delay:start,duration:ms+320,fill:'both'}).onfinish=()=>trail.remove()
 }
}
export function travelImpact(board,s,before,m,opt,fx){
 const {lite,off,splinter,vibe,tone}=fx
 const host=board.querySelector('.sparks'),plane=s.kind==='flight',flip=!!opt.flip,p=m.p
 const c=dye(s.kind,s.players,p),route=m.route||[],fly=m.op==='fly',roll=m.op==='roll',n=route.length
 const hit=!!(m.hits?.length||m.rent),money=['buy','accept','build'].includes(m.op)||m.call==='落槌'
 const start=off||!roll?0:lite?110:445
 const ms=!n||off?0:lite?150:Math.min(945,plane?215+n*74:140+n*63)
 const finish=start+ms,impact=finish/1000,volume=opt.quiet?.42:.87
 const play=(id,v,at=0,pitch=1)=>tone(id,volume*v,at,pitch)
 if(roll){
  play('clack',.55,0,1.42);play('take',.38,.058,1.3);play('clack',.68,.125,1.08)
  play('clack',.52,.217,.9);play('stamp',.45,.287,1.08)
  if(plane&&s.dice[0]===6)play('dart',.67,.31,1.31)
  if(!off)toss(host,s.dice,start,lite)
 }
 if(n){
  if(plane)play('swing',.54,0,1.25)
  for(let i=0;i<Math.min(n,8);i++)play('clack',.33,(start+ms*(i+.64)/Math.min(n,8))/1000,.94+.06*i)
  play(plane?'dart':'stamp',.59,impact,1.02)
 }else if(!roll)play('clack',.68,0,m.op==='bid'?1.4:.98)
 if(hit||opt.ending){play('hit',.83,impact,.95);play('shock',.6,impact+.047,.84)}
 if(money){play('stamp',.79,.02,.88);play('water',.46,.08,1.47);play('clack',.65,.21,1.32)}
 if(m.deck)play('swing',.42,impact,1.15)
 if(!off&&(hit||money||n)&&!opt.quiet)vibe(hit?[24,36,32]:money?24:12)
 if(off)return 0
 const point=i=>cityPoint(i,flip)
 const unit=board.offsetWidth/1500
 let target
 if(n){
  const id=p*4+(m.plane||0),get=d=>plane?aircraft(s,id,d,flip):point(d)
  const points=[get(before.b[plane?id:p]),...route.map(get)]
  target=points.at(-1)
  if(fly){
   const dest=m.squad.find(i=>board.querySelector('[data-craft="'+i+'"]'))
   if(dest!=null)hideDuring(board.querySelector('[data-craft="'+dest+'"]'),ms)
   for(const i of m.hits){
    const from=aircraft(before,i,before.b[i],flip)
    hideDuring(board.querySelector('[data-craft="'+i+'"]'),ms+285)
    if(!lite)journey(host,true,dye(s.kind,s.players,Math.floor(i/4)),[from,aircraft(s,i,-1,flip)],ms,285,false)
    splinter(host,s.kind,from[0]*unit,from[1]*unit,90*unit,true,ms)
   }
  }else{
   const car=board.querySelector('[data-car="'+p+'"]')
   if(car){target=[parseFloat(car.style.left)*15,parseFloat(car.style.top)*15];points[points.length-1]=target}
   hideDuring(car,ms+start)
   hideDuring(board.querySelector('.cityMessage .handDice'),start)
  }
  journey(host,plane,c,points,start,ms,lite)
 }else if(!plane&&(money||m.lot!=null))target=point(m.lot??before.auction?.lot??before.b[p])
 if(target){
  const [x,y]=target.map(v=>unit*v)
  splinter(host,s.kind,x,y,(plane?77:99)*unit,hit||money||!!m.call,finish)
 }
 if(m.call&&!['轮转','退出竞拍'].includes(m.call)&&!opt.ending){
  const word=put(host,'tripStamp','')
  word.textContent=m.call
  word.animate([{opacity:0,scale:1.55},{opacity:1,scale:.94,offset:.2},{opacity:1,scale:1,offset:.58},{opacity:0,translate:'0 -28px'}],{duration:lite?480:900,delay:finish,fill:'backwards'}).onfinish=()=>word.remove()
 }
 return finish+(hit?165:0)
}
