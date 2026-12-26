import {ui,esc} from './shared.js'
import {side} from './rules.js'
import {colors} from './dice.js'
import {flightColor,tail,landed} from './flight.js'
import {lots,ribbons,charge,packs} from './estate.js'
import {src} from './themes.js'

const spin=([x,y],n,w=14)=>n%4?spin([w-y,x],n-1,w):[x,y]
const quart=[[7,14],[6,14],[5,14],[5,13],[5,12],[5,11],[5,10],[4,9],[3,9],[2,9],[1,9],[0,9],[0,8]]
const point=i=>spin(quart[i%13],Math.floor(i/13))
const center=([x,y])=>[x*100+50,y*100+50]
const pc=n=>n/15+'%'
const pos=([x,y])=>'left:'+pc(x)+';top:'+pc(y)+';'
const hangar=(c,flip)=>spin([211,1289],c+2*flip,1500)
const cloud=(x,y,n)=>`<path fill="currentColor" opacity=".34" transform="translate(${x} ${y}) scale(${n})" d="M-89 16A21 21 0 0 1-66-12Q-46-53-16-35A42 42 0 0 1 57-16Q87-25 87 16Z"/>`
const path=points=>points.map(pair=>pair.join(',')).join(' ')
const planeMark='M0-39Q7-36 7-14L38 4V12L7 5L4 25L15 34V38L0 34L-15 38V34L-4 25L-7 5L-38 12V4L-7-14Q-7-36 0-39Z'
function aerodrome(s,flip){
 const pt=i=>center(spin(point(i%52),flip*2))
 let sky='',fields='',route='',runways='',marks='',corridor=''
 for(let c=0;c<4;c++){
  const rot=(c+flip*2)%4,col=colors[c],color=`style="--team:${col}"`
  const p=s.b.findIndex((_,i)=>flightColor(s.players,Math.floor(i/4))===c)/4
  const [x,y]=hangar(c,flip)
  const runway=Array.from({length:6},(_,i)=>center(spin([7,13-i],rot)))
  const bridge=path([pt(c*13+20),pt(c*13+32)])
  sky+=`<g transform="rotate(${90*rot} 750 750)">${cloud(220,535,.78)}${cloud(309,933,.65)}${cloud(484,1110,.47)}
    <path d="M393 1019H110Q64 1019 64 975" stroke-dasharray="6 12" stroke="var(--grid)" stroke-width="3" opacity=".36" fill="none"/></g>`
  fields+=`<g ${color} opacity="${p>=0&&!s.out.includes(p)?1:.39}" transform="translate(${x} ${y})">
    <rect x="-185" y="-180" rx="63" width="370" height="370" fill="#062c4426"/>
    <rect x="-185" y="-185" rx="63" width="370" height="370" fill="var(--team)" stroke="#fff" stroke-width="6"/>
    <rect x="-174" y="-174" rx="54" width="348" height="348" fill="url(#fieldGlow)" stroke="#ffffff85" stroke-width="3"/>
    <path stroke="#fff9" stroke-width="4" stroke-dasharray="10 13" d="M-161 0H161M0-161V163"/>
    ${Array.from({length:4},(_,j)=>`<g transform="translate(${j%2?84:-84} ${j>1?84:-84})"><circle r="71" fill="#0002" stroke="#fffa" stroke-width="3"/>
      <circle r="65" fill="#ffffffdf"/><text text-anchor="middle" fill="var(--team)" opacity=".6" y="16" font-size="46" font-weight="800">${j+1}</text></g>`).join('')}
   </g>`
  runways+=`<g ${color} transform="rotate(${rot*90} 750 750)">
    <path d="M450 1350L550 1350M750 1450V850" stroke="var(--team)" stroke-width="25" opacity=".67"/>
    <circle cx="450" cy="1350" r="44" stroke="#fffe" stroke-width="5" fill="var(--team)"/>
    <path transform="translate(450 1350) rotate(90) scale(.74)" fill="#fff" d="${planeMark}"/>
    <path fill="var(--team)" d="M675 832L750 750L825 832Z" stroke="#fff" stroke-width="4"/>
   </g>`
  for(const [j,[cx,cy]] of runway.entries()){
   runways+=`<g ${color} transform="translate(${cx} ${cy}) rotate(${rot*90})">
     <rect x="-42" y="-44" width="84" height="88" rx="19" fill="var(--team)" stroke="#fffd" stroke-width="5"/>
     <path d="${j===5?'M-24 22V-22H18L10-10L18 2H-24':'M-20 9L0-10L20 9'}" fill="${j===5?'#fff':'none'}" stroke="#fff" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/></g>`
  }
  corridor+=`<g stroke-linecap="round" fill="none"><polyline points="${bridge}" stroke-width="12" stroke="#fff9"/><polyline points="${bridge}" stroke-dasharray="21 22" stroke-width="9" stroke="${col}"/></g>`
  const [bx,by]=pt(c*13+20)
  marks+=`<g transform="translate(${bx} ${by}) rotate(${(rot+1)*90})"><path fill="white" d="${planeMark}"/></g>`
 }
 for(let i=0;i<52;i++){
  const [x,y]=pt(i),[u,v]=pt(i+1),angle=90+Math.atan2(v-y,u-x)*180/Math.PI
  route+=`<g transform="translate(${x} ${y})">
   <circle r="46" fill="#143d5c44" cy="4"/><circle r="45" fill="${colors[i%4]}" stroke="#fffe" stroke-width="5"/>
   <circle r="39" fill="url(#fieldGlow)"/>
   ${i%13===7?'':`<path d="M-15 7L0-7L15 7" transform="rotate(${i%13===0?(flip*2+Math.floor(i/13))*90:angle})" fill="none" stroke="#fff" stroke-width="8" opacity=".93" stroke-linecap="round" stroke-linejoin="round"/>`}</g>`
 }
 const pts=Array.from({length:52},(_,i)=>pt(i))
 return `<svg class="plate" viewBox="0 0 1500 1500" aria-hidden="true">
 <defs><linearGradient id="fieldGlow" x2="0" y2="1"><stop stop-color="#fff" stop-opacity=".33"/><stop offset="1" stop-color="#000" stop-opacity=".09"/></linearGradient></defs>
 ${sky}<polygon points="${path(pts)}" fill="#ffffff22" stroke="#fff8" stroke-linejoin="round" stroke-width="98"/>
 ${fields}${runways}${corridor}${route}${marks}
 <g transform="translate(750 750)"><circle r="64" fill="#fff" stroke="var(--grid)" stroke-width="3"/>
 <circle r="54" fill="var(--ebony)"/><path fill="#f9ce57" d="M0-42L11-14L42-14L18 6L25 36L0 18L-25 36L-18 6L-42-14L-11-14Z"/></g></svg>`
}
export function aircraft(s,i,d,flip=false){
 const p=Math.floor(i/4),c=flightColor(s.players,p)
 if(d<0){
  const [x,y]=hangar(c,flip)
  return [x+(i%2?84:-84),y+(i%4>1?84:-84)]
 }
 return center(spin(d?d>50?spin([7,64-d],c):point(tail(s,p,d)):spin([4,13],c),flip*2))
}
function bearing(s,i,d,flip){
 if(d<0)return 13
 const a=aircraft(s,i,d,flip),b=aircraft(s,i,d+1,flip)
 return 90+Math.atan2(b[1]-a[1],b[0]-a[0])*180/Math.PI
}
export const vehicle=(kind,c)=>`<i class="machine ${kind}-${c}" aria-hidden="true" style="--team:${colors[c]}">${kind==='racers'?`<svg viewBox="-45 -45 90 90"><path d="${planeMark}"/></svg>`:'<svg viewBox="0 0 48 36"><path d="M2 28V18L8 16L15 6H35L42 18L46 20V28H3Z"/><circle cx="11" cy="27" r="6"/><circle cx="36" cy="27" r="6"/></svg>'}</i>`
function planes(s,o){
 let html=aerodrome(s,o.flip)
 for(let p=0;p<s.players;p++){
  const c=flightColor(s.players,p),[x,y]=hangar(c,o.flip),done=landed(s,p)
  const top=(y<750?y+197:y-197),left=x+([0,136,0,-136][(c+o.flip*2)%4]),out=s.out.includes(p)
  html+=`<b class="flightName ${p===s.turn&&!o.waiting&&!o.edit&&!out?'leading':''}" style="${pos([left,top])}--team:${colors[c]}">${side(o.cfg,p)} · ${out?'离场':done+' / 4'}</b>`
  if(out)continue
  for(let j=0;j<4;j++){
   const i=p*4+j,d=s.b[i],team=s.b.slice(p*4,p*4+4)
   if(d===56||d>=0&&team.indexOf(d)!==j)continue
   const size=d<0?1:team.filter(v=>v===d).length,can=o.act&&p===s.turn&&s.phase==='fly'&&(d>=0||s.dice[0]>=s.launch)
   const tag=can?'button':'span'
   const text=side(o.cfg,p)+(j+1)+' 号机'+(size>1?' · 叠机 '+size+' 架':'')
   html+=`<${tag} class="craft ${d<0?'parked':''} ${can?'airworthy':''}" style="${pos(aircraft(s,i,d,o.flip))}--bearing:${bearing(s,i,d,o.flip)}deg;--team:${colors[c]}" data-craft="${i}" aria-label="${text}" ${can?`data-a="tripPlane" data-v="${j}" type="button"`:''}>
     ${vehicle('racers',c)}<small class="tagNum">${size>1?'×'+size:j+1}</small></${tag}>`
  }
 }
 return html
}
export const diceFaces=list=>`<span class="handDice" aria-label="${list.join(' + ')} 点">${list.map(n=>`<i class="die face${n}">${[[],[4],[0,8],[0,4,8],[0,2,6,8],[0,2,4,6,8],[0,2,3,5,6,8]][n].map(j=>`<b style="grid-area:${1+Math.floor(j/3)}/${j%3+1}"></b>`).join('')}</i>`).join('')}</span>`

// A 9 by 9 perimeter. Labels stay upright even when the map is rotated.
export function cityPoint(i,flip=false){
 const x=i<=8?8-i:i<16?0:i<=24?i-16:8
 const y=i<=8?8:i<16?16-i:i<=24?0:i-24
 return spin([x,y],2*flip,8).map(v=>(v+.5)*1500/9)
}
const icons={
 start:'M4 13H40M17 3L4 13L17 23M4 32H27M4 39H20',
 wind:'M3 16H28C43 16 39 1 32 4Q27 5 27 9M6 22H37C47 22 44 38 36 35M2 28H20C32 28 28 44 19 39',
 news:'M5 6H35V37C35 41 41 41 41 36V15H36M5 6V37Q5 40 9 40H38M12 12H28M12 18H27M12 25H17V32H12ZM23 25H29M23 32H29',
 tax:'M6 36L38 8M15 12A5 5 0 1 1 5 12A5 5 0 1 1 15 12M39 32A5 5 0 1 1 29 32A5 5 0 1 1 39 32',
 detain:'M6 16H38V39H6ZM12 16V12C12 -1 32 -1 32 12V16M22 24V31',
 cell:'M4 40H40M5 10H39V35H5ZM3 10L22 3L41 10M13 16V29M22 16V29M31 16V29',
 rest:'M4 40Q22 34 41 40M19 36L25 13M25 13Q19 3 6 8L25 13Q9 11 7 24L25 13Q29 2 41 5L25 13Q41 12 41 23Z',
 station:'M8 3H36V32H8ZM9 10H35V21H9M16 32L8 41M29 32L37 41M15 26V27M30 26V27M12 37H32'
}
const buildings=level=>level===5?'<strong class="tower">酒店</strong>':level?`<span class="cottages">${'<svg viewBox="0 0 20 21" aria-hidden="true"><path fill="#fff3c9" d="M2 9H18V20H2Z"/><path fill="#9d2715" d="M0 10L10 0L20 10Z"/><path fill="#613218" d="M8 13H12V20H8Z"/></svg>'.repeat(level)}</span>`:''
const tileIcon=k=>`<svg viewBox="0 0 44 44" fill="none" stroke="currentColor" stroke-width="3.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${icons[k]}"/></svg>`
export const estateAction=(s)=>({roll:s.jail[s.turn]?'拘留中':'掷骰前进',buy:'购地或拍卖',auction:'公开竞拍',trade:'交易提案',debt:'清偿欠款',done:'本局结算'})[s.phase]
function skyline(s,o){
 const cfg=o.cfg,isStart=o.waiting||o.edit,canRoll=o.act&&s.phase==='roll'
 const last=o.last,card=last?.deck?packs[last.deck][last.card]:null
 const city=src(s.kind,ui.theme,true),p=s.turn
 const dice=s.dice.length?diceFaces(s.dice):''
 const head=o.edit?'云湾市':isStart?'等待启航':s.phase==='done'?'本局结算':s.phase==='buy'?lots[s.b[p]].name:s.phase==='auction'?lots[s.auction.lot].name:side(cfg,p)
 let line=''
 if(s.phase==='auction')line=s.auction.price?side(cfg,s.auction.lead)+' 领拍　'+s.auction.price:'等待首位出价'
 else if(s.phase==='buy')line='地价 '+lots[s.b[p]].cost+'　基础租金 '+lots[s.b[p]].rent
 else if(s.phase==='debt')line='尚需筹集 '+(-s.cash[p])
 else if(s.phase==='trade')line=side(cfg,s.offer.from)+' 发来交易提议'
 else if(!isStart)line=last?.note?.split(' · ').filter(t=>!t.startsWith('掷出')).slice(-2).join(' · ')||'每次经过启航，领取 200'
 else line=cfg.count+' 人同行　初始资金 '+cfg.cash
 let html=`<div class="cityArt" style="--city:url('${city}')">
  <div class="citySign"><span>${isStart?'云 湾 市':'第 '+s.round+(s.rounds?' / '+s.rounds:'')+' 轮'}</span><b>${isStart&&o.edit?'沿海环线':head}</b></div>
  <div class="cityMessage">${card?`<span class="eventFace">${card[0]} · ${card[1]}</span>`:''}
  ${dice}
  <strong>${esc(line)}</strong>
  ${canRoll?`<button type="button" class="cityPlay" data-a="tripRoll">${s.jail[p]?'尝试掷出同点':'掷骰前进'}</button>`:`<span class="cityState">${isStart?'集齐街区 · 建造收租':s.phase==='roll'&&s.doubles?'双骰同点 · 继续掷骰':estateAction(s)}</span>`}
  </div></div>`
 const parade=isStart||!s.rolls&&s.phase==='roll'
 if(parade)html+='<span class="boulevard" aria-hidden="true"></span>'
 const group=s.b.map((u,j)=>s.out.includes(j)?-1:u)
 for(const [i,l] of lots.entries()){
  const [x,y]=cityPoint(i,o.flip),o1=s.owner[i],level=s.level[i]
  const station=l.g===8,own=o1>=0,focus=s.auction?.lot===i||s.b[p]===i&&!isStart
  const label=l.type==='detain'?'送拘':l.name
  const inner=l.cost?`<span class="street" style="background:${ribbons[l.g]}">${buildings(level)}</span>
    <b>${station?tileIcon('station'):''}${label}</b>
    <small>${s.mortgage[i]?'抵押':own?'租 '+charge(s,i):l.cost}</small>`:
    `${tileIcon(l.type)}<b>${label}</b>${l.type==='start'||l.type==='tax'?`<small>${l.type==='start'?'+200':i===15?'−100':'−75'}</small>`:''}`
  const title=l.name+(l.cost?own?' · '+side(cfg,o1)+(s.mortgage[i]?' 抵押中':' · 租金 '+charge(s,i)):' · 地价 '+l.cost:'')
  const prop=o.edit?'span':'button'
  html+=`<${prop} class="plot ${l.type==='cell'?'prison':l.type||''} ${own?'owned':''} ${focus?'visiting':''}" style="${pos([x,y])}--deed:${own?colors[o1]:'transparent'}" ${o.edit?'':`type="button" data-a="tripLot" data-v="${i}"`} aria-label="${title}" title="${title}">
     ${inner}${own?`<i class="flagTag">${o1+1}</i>`:''}</${prop}>`
  const visitors=group.flatMap((t,j)=>t===i?[j]:[])
  for(const [j,v] of visitors.entries()){
   const n=visitors.length,cars=Math.min(3,n)
   const shiftX=y<150?0:y>1350?0:x<150?86:-86,shiftY=y<150?85:y>1350?-85:0
   const gap=n>4?59:n>2?65:76
   const offset=(j%cars-(Math.min(n-j+j%cars,cars)-1)/2)*gap
   const row=n<=3?0:j<3?-27:27
   const here=parade?[750+(j-(n-1)/2)*161,806]:[x+offset+shiftX,y+row+shiftY]
   html+=`<span class="limousine ${p===v&&!parade?'driving':''}" data-car="${v}" style="${pos(here)}width:${parade?(n<=4?12.4:10.1):n<2?8.2:n<3?5.9:4.7}%;--team:${colors[v]}" aria-label="${side(cfg,v)}在${label}">${vehicle('motors',v)}</span>`
  }
 }
 return html
}
export function travelBoard(s,opts){
 const o={flip:false,...opts}
 o.act=!o.read&&!o.edit&&!o.waiting&&(o.sandbox||o.seat===s.turn)&&s.phase!=='done'
 const plane=s.kind==='flight'
 const field=plane?planes(s,o):skyline(s,o)
 return `<div class="board travel ${s.kind}" role="group" aria-label="${plane?'飞行棋航线':'大富翁云湾市地图'}" style="--tint:${colors[s.turn]}">${field}<div class="sparks"></div></div>`
}
