import {field,corps,coordArmy,ranks,forces,uniforms,hidden,flag,mine,pathsArmy,isHQ} from './army.js'
import {esc} from './shared.js'
export function armyXY(s,i,flip,seat){
 let {x,y}=field(s).nodes[i],a=corps(s.players,Math.max(0,seat))+(flip?2:0)
 while(a-->0)[x,y]=[y,-x]
 return s.players===4?[500+x*56.6,500+y*56.6]:[500+x*157,500+y*76.5]
}
const star='M0 -14 L3.8 -4.4 14 -4.4 5.7 2 9 12 0 6 -9 12 -5.7 2 -14 -4.4 -3.8 -4.4 Z'
function track(s,flip,seat){
 const {nodes,road,rail,curves}=field(s),at=i=>armyXY(s,i,flip,seat)
 const two=s.players===2
 let rails='',roads='',dots=''
 for(const node of nodes){
  const i=node.id,[x,y]=at(i)
  for(const other of road[i])if(i<other&&!rail[i].includes(other))roads+='M'+at(i)+'L'+at(other)
  for(const other of rail[i])if(i<other){
   const curve=curves.some(p=>p.includes(i)&&p.includes(other))
   const [u,v]=at(other)
   const ctrl=[(Math.abs(x-500)<Math.abs(u-500)?x:u),(Math.abs(y-500)<Math.abs(v-500)?y:v)]
   rails+='M'+at(i)+(curve?'Q'+ctrl+' ':'L')+at(other)
  }
  const fill=node.p>=0?uniforms[node.p]:'var(--bottom)'
  const radius=two?28:20
  const square=`<rect x="${two?-46:-21}" y="${two?-23:-16}" width="${two?92:42}" height="${two?46:32}" rx="5" class="block" />`
  dots+=`<g class="station ${node.hq?'hq':node.camp?'camp':''}" transform="translate(${x} ${y})" style="--army:${fill}">${node.camp||node.p===-1?`<circle r="${radius}" class="block"/>`:square}
   ${node.hq||node.camp?`<text y="1" text-anchor="middle" dominant-baseline="middle" font-size="${two?26:19}">${node.hq?'本':'营'}</text>`:node.p===-1?`<path d="${star}" fill="var(--grid)" opacity=".55"/>`:`<circle r="${two?6:3}" fill="var(--grid)" opacity=".75"/>`}</g>`
 }
 return `<svg class="plate" viewBox="0 0 1000 1000" aria-hidden="true">
 <g fill="none" stroke="var(--grid)" stroke-width="${two?3.5:2.2}"><path d="${roads}" opacity=".79"/>
 <path d="${rails}" stroke-width="${two?11:8}" stroke-linejoin="round"/>
 <path d="${rails}" stroke="var(--bottom)" stroke-width="${two?6:4.7}" stroke-dasharray="${two?'10 5':'6 3'}"/></g>
 ${two?`<g text-anchor="middle" dominant-baseline="middle" fill="var(--grid)" font-size="31" letter-spacing="12"><text x="350" y="506">山界</text><text x="660" y="506">山界</text></g>`:''}${dots}</svg>`
}
const layer=new Map()
export function badge(t,p,secret=false){
 return `<span class="piece"><span class="troop army-${p} ${t===hidden?'covered':''} ${secret?'assumed':''}" style="--army:${uniforms[p]}">${t===hidden?`<svg viewBox="-16 -16 32 32"><path d="${star}"/></svg>`:ranks[t]}</span></span>`
}
export function armyBoard(s,o){
 const {seat=0,flip=false,selected=-1,last,read=false,waiting=false,assumed=[]}=o
 const id=[s.players,seat,flip].join(':')
 if(!layer.has(id))layer.set(id,track(s,flip,seat))
 const dest=!waiting&&selected>=0?pathsArmy(s,selected):new Map()
 const at=i=>armyXY(s,i,flip,seat),fieldData=field(s)
 const pieces=s.b.map((owner,i)=>{
  const t=s.ranks[i],from=last?.from===i,to=last?.to===i
  const [x,y]=at(i),cl=[selected===i?'lift':'',from?'origin':'',to?'recent':'',dest.has(i)?owner?'victim':'valid':'',fieldData.nodes[i].hq?'baseCell':'',waiting&&fieldData.nodes[i].p===seat?'mineSeat':''].join(' ')
  const description=coordArmy(i)+' '+(isHQ(i)?'大本营 ':'')+(owner?forces[owner-1]+' '+ranks[t]:fieldData.nodes[i].camp?'行营':'空位')
  const tag=read?'span':'button'
  return `<${tag} class="cell ${cl}" data-i="${i}" style="left:${x/10}%;top:${y/10}%" ${read?'':`type="button" data-a="cell" aria-label="${esc(description)}" title="${esc(description)}" tabindex="${i===(selected>=0?selected:last?.to??Math.max(0,seat)*30)?0:-1}"`}>${t?badge(t,owner-1,assumed.includes(i)):''}</${tag}>`
 }).join('')
 const line=last?.path?.length>1?`<polyline class="armyTrail" points="${last.path.map(at).join(' ')}"/>`:''
 return `<div class="board army battalions${s.players} ${read?'static':''}" role="group" aria-label="军棋棋盘" style="--step:${s.players===2?7.65:5.66}%">
 ${layer.get(id)}<svg class="tracks" viewBox="0 0 1000 1000" aria-hidden="true">${line}</svg>${pieces}<div class="sparks"></div></div>`
}
