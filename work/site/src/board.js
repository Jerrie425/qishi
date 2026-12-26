import {pos,file,rank,names,token,mapDests,threats,opp} from './rules'
import {stageBoard} from './themes.js'
import {sound} from './audio'
import {animateMove} from './impact.js'
const codes='KRNCBAPkrncbap'
const xy=(sq,rev)=>{const a=rev?89-sq:sq;return [72+file(a)*80,74+(9-rank(a))*80]}
export const stone=t=>{let i=codes.indexOf(t);return '<span aria-hidden="true" class="stone" data-piece="'+names[t]+'" data-army="'+(i<7?'red':'black')+'" style="--ix:'+i%7+';--iy:'+Math.floor(i/7)+'"></span>'}
const spot=(sq,rev)=>{const [x,y]=xy(sq,rev);return 'left:'+x/7.84+'%;top:'+y/8.68+'%'}
// A playable board is available before the themed images finish downloading.
const grid='<svg class="baseGrid" aria-hidden="true" viewBox="0 0 784 868"><g fill="none" stroke="currentColor" stroke-width="2">'+
 '<rect x="61" y="63" width="662" height="742" stroke-width="5"/><path d="M72 74V794 M712 74V794 M312 74L472 234 M472 74L312 234 M312 634L472 794 M472 634L312 794 '+
 Array.from({length:10},(_,i)=>'M72 '+(74+i*80)+'H712').join(' ')+
 Array.from({length:7},(_,i)=>'M'+(152+i*80)+' 74V394m0 80V794').join(' ')+
 '"/></g><text x="225" y="448">楚 河</text><text x="560" y="448">汉 界</text></svg>'
function arrow(m,rev,tag,clr,dash=false){
 const [x,y]=xy(m.from,rev),[u,v]=xy(m.to,rev),d=Math.hypot(u-x,v-y)
 if(!d)return ''
 const xx=u-16*(u-x)/d,yy=v-16*(v-y)/d
 return '<g><defs><marker id="'+tag+'" markerWidth="5" markerHeight="5" refX="3.7" refY="2.5" orient="auto"><path d="M0 0 L4.6 2.5 L0 5 L1.5 2.5Z" fill="'+clr+'"/></marker></defs><path d="M'+x+' '+y+' L'+xx+' '+yy+'" fill="none" stroke="'+clr+'" stroke-width="7" stroke-linecap="round" '+(dash?'stroke-dasharray="13 14"':'')+' marker-end="url(#'+tag+')"/></g>'
}
let serial=0
export function draw(el,o){
 if(!el)return
 let {fen,rev=false,latest,animate,me,can,select,onMove,config,removals=[],guide,actual,quiet=false}=o
 const b=pos(fen),k=b.board.kingOf(b.turn),danger=b.isCheck(),legal=can?mapDests(b):{},pov=me||b.turn
 const targets=quiet||config?[]:threats(b,pov), risks=quiet||config?[]:threats(b,opp(pov))
 let selected=null
 const key='guide'+(++serial)
 el.className='board'+(rev?' reverse':'')+(config?' setting':'')
 stageBoard(el,rev)
 el.innerHTML=grid+Array.from({length:90},(_,i)=>{
  const p=b.board.get(i),s=token(p),removed=removals.includes(i)
  let cl='cell'
  if(i===k&&danger)cl+=' checked'
  if(risks.includes(i))cl+=' risk'
  if(targets.includes(i))cl+=' target'
  if(latest?.to===i)cl+=' last'
  if(latest?.from===i)cl+=' origin'
  if(removed)cl+=' removed'
  if(p&&((config&&p.role!=='king')||(can&&p.color===b.turn)))cl+=' pick'
  return '<button class="'+cl+'" data-sq="'+i+'" style="'+spot(i,rev)+'" aria-label="'+(p?(p.color==='red'?'红':'黑')+names[s]:'空位')+' '+(file(i)+1)+'列'+(rank(i)+1)+'行" tabindex="'+(p?0:-1)+'">'+(s?stone(s):'')+'</button>'
 }).join('')+((guide||actual)?'<svg class="guides" viewBox="0 0 784 868">'+(actual&&(!guide||actual.from!==guide.from||actual.to!==guide.to)?arrow(actual,rev,key+'a','#ff7455',true):'')+(guide?arrow(guide,rev,key+'b','#62ffbd'):'')+'</svg>':'')
 const cells=Array.from(el.querySelectorAll('.cell'))
 function choose(i){
  if(selected===i)i=null
  selected=i
  for(const [j,cell] of cells.entries()){
   const ok=legal[i]?.includes(j)
   cell.classList.toggle('picked',i===j)
   cell.classList.toggle('dot',!!ok&&!b.board.get(j))
   cell.classList.toggle('eat',!!ok&&!!b.board.get(j))
   cell.classList.toggle('dimmed',i!=null&&!ok)
  }
  if(i!=null)sound('take',.53,0,'board',.94+((i%7)*.016))
 }
 function handle(i){
  const piece=b.board.get(i)
  if(config){if(piece&&piece.role!=='king')select(i);return}
  if(!can)return
  if(selected!=null&&legal[selected]?.includes(i)){
   const from=selected;choose(null);onMove({from,to:i});return
  }
  if(piece&&piece.color===b.turn)choose(i)
  else choose(null)
 }
 el.onclick=e=>{const c=e.target.closest('[data-sq]');if(c)handle(+c.dataset.sq)}
 let drag=null
 el.onpointerdown=e=>{
  if(!can||config||e.button!==0)return
  const p=e.target.closest('[data-sq]')
  if(p&&b.board.get(+p.dataset.sq)?.color===b.turn)drag={p,x:e.clientX,y:e.clientY,id:e.pointerId}
 }
 el.onpointermove=e=>{
  if(!drag||drag.id!==e.pointerId)return
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y
  if(!drag.active&&Math.hypot(dx,dy)>9){
   drag.active=true;drag.p.setPointerCapture(e.pointerId)
   drag.p.classList.add('carrying')
   if(selected!==+drag.p.dataset.sq)choose(+drag.p.dataset.sq)
  }
  if(drag.active){drag.p.style.translate=dx+'px '+dy+'px';drag.p.style.zIndex=15}
 }
 el.onpointerup=e=>{
  const d=drag;drag=null
  if(!d?.active)return
  d.p.style.translate='';d.p.style.zIndex='';d.p.classList.remove('carrying')
  const r=el.getBoundingClientRect(),col=Math.round(((e.clientX-r.left)*784/r.width-72)/80),row=Math.round(((e.clientY-r.top)*868/r.height-74)/80)
  el.addEventListener('click',ev=>{ev.stopImmediatePropagation()},{once:true,capture:true})
  if(col<0||col>8||row<0||row>9)return
  handle(rev?row*9+8-col:(9-row)*9+col)
 }
 el.onpointercancel=()=>{if(drag){drag.p.classList.remove('carrying');drag.p.style.translate='';drag.p.style.zIndex='';drag=null}}
 if(animate&&latest){
  const attackers=latest.check?[...b.ctx().checkers].map(i=>xy(i,rev)):[]
  const king=Number.isInteger(k)?[...xy(k,rev),k]:null
  animateMove({el,m:latest,cells,xy:i=>xy(i,rev),spot:i=>spot(i,rev),stone,attackers,king,sandbox:o.sandbox,quiet:o.quiet})
 }
}
