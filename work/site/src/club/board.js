import {armyBoard,armyXY} from './army-view.js'
import {pathsArmy,coordArmy} from './army.js'
import {man,westMoves,alg,westStart} from './west.js'
import {paths,steps,jumps,shade,locations,camps,lines,labelStar,target} from './star.js'
import {coord,handicap} from './grid.js'
import {figure} from './figures.js'
import {side,names} from './rules.js'
const round=x=>Math.round(x*100)/100
const v=(x,y)=>[round(x),round(y)]
const TAU=Math.PI*2
export function unit(s){return s.kind==='army'?(s.players===2?76.5:56.6):s.kind==='star'?63:s.kind==='chess'?115:1000/(s.n+.88)}
export function xy(s,i,flip=false,seat=0){
 if(s.kind==='army')return armyXY(s,i,flip,seat)
 if(s.kind==='star'){
  const loc=locations[i],angle=-(s.arms[Math.max(seat,0)]||0)*TAU/6+(flip?Math.PI:0)
  return turnPoint(loc.x,loc.y,angle)
 }
 if(flip)i=s.b.length-1-i
 const k=unit(s),pad=(1000-(s.n-1)*k)/2
 return v(pad+i%s.n*k,pad+Math.floor(i/s.n)*k)
}
function turnPoint(x,y,a){
 return v(500+63*(x*Math.cos(a)-y*Math.sin(a)),500+63*(x*Math.sin(a)+y*Math.cos(a)))
}
const sega=(a,b)=>'M'+a+'L'+b
const text=(x,y,t,size,cl='axis')=>`<text x="${round(x)}" y="${round(y)}" class="${cl}" text-anchor="middle" dominant-baseline="central" font-size="${size}">${t}</text>`
const series=n=>Array.from({length:n},(_,i)=>i)
function squares(s,flip){
 const {n}=s,west=s.kind==='chess',neon=s.kind==='gobang',go=s.kind==='go',u=unit(s)
 const [a]=xy(s,0),b=1000-a,pts=series(n)
 let art=''
 if(west){
  for(const i of series(64)){
   const [x,y]=xy(s,i)
   art+=`<rect class="tile-${(Math.floor(i/8)+i%8)%2}" x="${x-57.5}" y="${y-57.5}" width="115.2" height="115.2"/>`
  }
  art+=' <rect x="40" y="40" width="920" height="920" fill="none" stroke="var(--grid)" stroke-width="3"/>'
 }else{
  const path=pts.map(i=>sega(xy(s,i),xy(s,n*(n-1)+i))+sega(xy(s,n*i),xy(s,n*i+n-1))).join('')
  art=`<path d="${path}" class="intersections"/>
   <rect x="${a}" y="${a}" width="${b-a}" height="${b-a}" class="rimline" fill="none"/>`
  const spots=handicap(n,go&&n>9?9:5)
  for(const i of spots){
   const [x,y]=xy(s,i)
   art+=`<circle cx="${x}" cy="${y}" r="${u*(neon?.106:.093)}" class="hoshi"/>`
   if(neon)art+=`<circle cx="${x}" cy="${y}" r="${u*.2}" fill="none" stroke="var(--accent)" opacity=".55" stroke-width="1.5"/>`
  }
  if(neon){
   const d=a-16
   for(let j=0;j<4;j++)art+=`<path d="M${d} ${d+113}v-85l28-28h85m10 0h19" transform="rotate(${j*90} 500 500)" fill="none" stroke="var(--accent)" stroke-width="4"/>`
  }
 }
 for(const i of pts){
  const [x]=xy(s,i),which=flip?n-1-i:i,px=west?20:a*.49,sz=west?23:Math.min(23,u*.35)
  const ch=west?'abcdefgh'[which]:coord(which,n,go)[0]
  art+=text(x,px,ch,sz)+text(x,1000-px,ch,sz)+text(px,x,n-which,sz)+text(1000-px,x,n-which,sz)
 }
 return art
}
function starBoard(s,flip,seat){
 const at=i=>xy(s,i,flip,seat),a=-(s.arms[Math.max(seat,0)]||0)*TAU/6+(flip?Math.PI:0)
 let art='',grid=''
 const shape=series(12).map(j=>{
  const angle=j*Math.PI/6+a,l=j%2?4.5:7.78
  return turnPoint(-l*Math.sin(angle),l*Math.cos(angle),0)
 })
 const d='M'+shape.join('L')+'Z'
 art+=`<path class="baseShadow" d="${d}" transform="translate(0 11)"/><path class="basePlate" d="${d}"/>`
 const armLine=(j,r)=>turnPoint(-r*Math.sin(j*Math.PI/3+a),r*Math.cos(j*Math.PI/3+a),0)
 for(let j=0;j<6;j++){
  const color=shade[j],used=s.arms.includes(j)||s.arms.includes((j+3)%6)
  const wedge='M'+[armLine(j-.5,4.27),armLine(j,7.44),armLine(j+.5,4.27)].join('L')+'Z'
  art+=`<path d="${wedge}" stroke-linejoin="round" fill="${color}" fill-opacity="${used?.49:.19}" stroke-width="6" stroke="${color}" stroke-opacity=".46"/>`
 }
 for(const l of locations)for(const way of lines[l.id]){
  if(way.length&&way[0]>l.id)grid+=sega(at(l.id),at(way[0]))
 }
 art+=`<path d="${grid}" fill="none" stroke="var(--grid)" stroke-width="2.05" opacity=".53"/>`
 for(const {id,camp} of locations){
  const [x,y]=at(id)
  const goal=seat>=0&&camp===target(s,seat)
  art+=`<circle cx="${x}" cy="${y+2}" r="23" fill="white" opacity=".72"/>
   <circle cx="${x}" cy="${y}" r="21.4" fill="${camp<0?'var(--grid)':shade[camp]}" opacity=".68"/>
   <circle cx="${x}" cy="${y}" r="19.8" class="well"/>`
  if(goal)art+=`<circle cx="${x}" cy="${y}" r="25" fill="none" stroke="${shade[s.arms[seat]]}" stroke-width="3.3" stroke-opacity=".85" stroke-dasharray="6 4"/>`
 }
 return art
}
const atStyle=([x,y])=>`left:${round(x/10)}%;top:${round(y/10)}%`
export function cellName(s,i){
 if(s.kind==='army')return coordArmy(i)
 if(s.kind==='star')return labelStar(i)
 if(s.kind==='chess')return alg(i)
 return coord(i,s.n,s.kind==='go')
}
function piece(s,i,c,p){
 if(s.kind==='chess')return figure(c)
 if(s.kind==='star')return `<span class="marble ball-${s.arms[p]}" style="--ball:${shade[s.arms[p]]}"></span>`
 return `<span class="disc disc-${p}"></span>`
}
const setup=westStart()
const data=new Map()
function staticLayer(s,flip,seat){
 const id=[s.kind,s.n,s.players,seat,flip].join(':')
 if(!data.has(id)){
  if(data.size>36)data.clear()
  const bg=s.kind==='star'?starBoard(s,flip,seat):squares(s,flip)
  data.set(id,`<svg viewBox="0 0 1000 1000" class="plate" aria-hidden="true">${bg}</svg>`)
 }
 return data.get(id)
}
export function destinations(s,from,manual=false,route=[]){
 if(from<0)return []
 if(s.kind==='army')return [...pathsArmy(s,from).keys()]
 if(s.kind==='chess')return westMoves(s,from).map(t=>t.to)
 if(s.kind!=='star')return []
 return manual?(route.length>1?jumps(s,from,route.at(-1)).filter(t=>!route.includes(t)):[...steps(s,from),...jumps(s,from)]):[...paths(s,from).keys()]
}
import {travelBoard} from './travel-view.js'
import {isDice} from './dice.js'
export function board(s,o={}){
 if(isDice(s.kind))return travelBoard(s,o)
 if(s.kind==='army')return armyBoard(s,o)
 const {flip=false,seat=0,selected=-1,last=null,route=[],manual=false,score=null,edit=false,read=false,mark=-1,lines=[],cfg}=o
 const u=unit(s),at=i=>xy(s,i,flip,seat),star=s.kind==='star',west=s.kind==='chess'
 const moves=new Set(destinations(s,selected,manual,route)),hasRoute=route.length>1
 const dead=new Set(score?.dead||[]),stepsTaken=hasRoute?route:last?.path||[]
 let cells='',overlay=''
 const focusItem=selected>=0?selected:last?.to??(star?30:Math.floor(s.b.length/2))
 if(stepsTaken.length>=2)overlay+=`<polyline class="marbleRoute ${hasRoute?'chosen':''}" points="${stepsTaken.map(at).join(' ')}"/>`
 for(const chain of lines||[])if(chain.length>1)overlay+=`<polyline class="winpath" points="${chain.map(at).join(' ')}"/>`
 for(let i=0;i<s.b.length;i++){
  const removed=edit&&west&&setup.pc[i]&&!s.pc[i],ch=removed?setup.pc[i]:s.pc?.[i],p=(removed?setup.b[i]:s.b[i])-1
  const sel=i===selected,occupied=p>=0,hit=moves.has(i)
  const pos=atStyle(at(i)),markEnd=hasRoute&&route.at(-1)===i
  const type=[sel?'lift':'',i===last?.to?'recent':'',i===last?.from?'origin':'',hit?occupied?'victim':'valid':'',i===s.king&&s.check?'check':'',dead.has(i)?'marked':'',removed?'removed':'',markEnd?'routeEnd':'',i===mark?'aim':''].join(' ')
  const name=cellName(s,i)+(occupied?' '+(cfg?side(cfg,p):'')+(ch?man[ch.toLowerCase()]:''):' 空位')
  const dim=hasRoute&&selected===i
  const tag=read?'span':'button'
  cells+=`<${tag} class="cell ${type}" data-i="${i}" style="${pos}" ${read?'':`type="button" data-a="cell" aria-label="${name}" ${ch?'title="'+name+'"':''} tabindex="${i===focusItem?0:-1}"`}>`
  if(occupied||markEnd)cells+=`<span class="piece${dim?' ghost':''}">${piece(s,i,ch,markEnd?s.turn:p)}</span>`
  if(score?.owner[i]&&(!s.b[i]||dead.has(i)))cells+=`<i class="territory t${score.owner[i]}"></i>`
  if(i===mark&&!occupied)cells+=`<span class="piece hovering">${piece(s,i,'',s.turn)}</span>`
  cells+=`</${tag}>`
 }
 return `<div class="board ${s.kind} ${read?'static':''} ${edit?'tuning':''} ${selected>=0?'choosing':''} turn${s.turn}" role="group" aria-label="${names[s.kind]}棋盘" style="--step:${u/10}%">
 ${staticLayer(s,flip,seat)}
 <svg viewBox="0 0 1000 1000" class="tracks" aria-hidden="true">${overlay}</svg>${cells}<div class="sparks"></div></div>`
}
export function focusCell(board,s,key,from,flip,seat){
 const [x,y]=xy(s,from,flip,seat),[dx,dy]=({ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]})[key]
 let best=Infinity,index=from
 for(let i=0;i<s.b.length;i++){
  const [tx,ty]=xy(s,i,flip,seat),a=tx-x,b=ty-y
  if(a*dx+b*dy<=0)continue
  const d=Math.hypot(a,b)+Math.abs(a*dy-b*dx)*1.3
  if(d<best){best=d;index=i}
 }
 const e=board.querySelector(`[data-i="${index}"]`)
 board.querySelector('[tabindex="0"]')?.setAttribute('tabindex','-1')
 e.tabIndex=0;e.focus({preventScroll:true})
}

// Remember a magnified view while rebuilding the board, e.g. after a jump,
// a change of rank in the sandbox, or an automatic replay step.
export function keepView(id,enabled,flip){
 const previous=document.getElementById(id)
 if(!enabled)return ()=>{}
 const same=previous?.classList.contains('zoom')
 const rotated=same&&String(!!flip)!==previous.dataset.flipped
 const rx=same?previous.scrollLeft/Math.max(1,previous.scrollWidth-previous.clientWidth):.5
 const ry=same?previous.scrollTop/Math.max(1,previous.scrollHeight-previous.clientHeight):flip?0:1
 return ()=>{
  const el=document.getElementById(id)
  if(!el)return
  el.dataset.flipped=!!flip
  el.scrollLeft=(rotated?1-rx:rx)*(el.scrollWidth-el.clientWidth)
  el.scrollTop=(rotated?1-ry:ry)*(el.scrollHeight-el.clientHeight)
 }
}
