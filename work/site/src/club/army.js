// Junqi. Local cells run from the front line towards headquarters.
// Layouts and ranks are private until the game ends. Coordinates, ownership,
// paths, and contact outcomes can be shown without revealing unit ranks.
export const ranks=['','工兵','排长','连长','营长','团长','旅长','师长','军长','司令','炸弹','地雷','军旗','暗子']
export const forces=['红军','蓝军','黄军','绿军']
export const uniforms=['#cd342a','#1c579a','#9d6110','#1b7158']
export const HQ=[26,28],shelter=[6,8,12,16,18]
export const isHQ=i=>i<120&&HQ.includes(i%30)
export const isSafe=i=>i<120&&shelter.includes(i%30)
export const sameTeam=(p,q)=>p%2===q%2
export const corps=(count,p)=>count===2?p*2:p
export const flag=12,mine=11,bomb=10,general=9,engineer=1,hidden=13
const inventory=adv=>[0,3,3-adv,3,2,2,2,2,1,1,2,3,1]
const series=n=>Array.from({length:n},(_,i)=>i)
export function validateLayout(layout,adv=0){
 if(!Array.isArray(layout)||layout.length!==30)throw Error('布阵不完整')
 const cnt=inventory(adv)
 for(let i=0;i<30;i++){
  const t=layout[i]
  if(!Number.isInteger(t)||t<0||t>12)throw Error('棋子类型无效')
  if(isSafe(i)&&t!==0)throw Error('布阵时行营必须留空')
  if(!t&&isHQ(i))throw Error('两座大本营都要放入棋子')
  if(t===flag&&!isHQ(i))throw Error('军旗只能放在大本营')
  if(t===mine&&i<20)throw Error('地雷只能放在最后两排')
  if(t===bomb&&i<5)throw Error('炸弹不能放在第一排')
  if(t)cnt[t]--
 }
 if(cnt.some(Boolean))throw Error('棋子数量与本局不符')
 return layout.slice()
}
export function layoutFor(adv=0,random=Math.random){
 const b=Array(30).fill(0)
 const pick=a=>a[Math.floor(random()*a.length)]
 const place=(rank,filter=()=>true)=>{
  const choices=series(30).filter(i=>!b[i]&&!isSafe(i)&&filter(i))
  b[pick(choices)]=rank
 }
 place(flag,isHQ)
 for(let j=0;j<3;j++)place(mine,i=>i>=20)
 const tally=inventory(adv)
 if(HQ.some(i=>!b[i])){
  const rank=pick([1,3,4,5])
  place(rank,isHQ);tally[rank]--
 }
 place(bomb,i=>i>=5);place(bomb,i=>i>=5)
 for(let t=9;t>0;t--)for(let j=0;j<tally[t];j++)place(t)
 return validateLayout(b,adv)
}
const standard=[7,3,1,5,8,4,0,9,0,2,6,10,0,10,7,3,0,6,0,3,2,11,4,11,1,1,12,11,5,2]
export function preset(adv=0){
 let n=adv
 const t=standard.map(v=>v===2&&n>0?(n--,0):v)
 return validateLayout(t,adv)
}
function rotate(x,y,j){while(j-->0)[x,y]=[-y,x];return [x,y]}
function network(count){
 const nodes=[],road=[],rail=[],routes=[],curves=[],maps=[]
 const push=(p,x,y,row,col)=>{
  const id=nodes.length
  nodes.push({id,p,x,y,row,col,camp:isSafe(id),hq:isHQ(id)})
  road.push([]);rail.push([]);maps.push([])
 }
 const add=(a,b,r=false)=>{
  const l=r?rail:road
  if(!l[a].includes(b)){l[a].push(b);l[b].push(a)}
 }
 const train=(list)=>{
  routes.push(list)
  for(let j=1;j<list.length;j++)add(list[j-1],list[j],true)
 }
 for(let p=0;p<count;p++){
  for(let i=0;i<30;i++){
   const row=Math.floor(i/5),col=i%5
   const [x,y]=rotate(col-2,row+(count===2?.76:3),corps(count,p))
   push(p,x,y,row,col)
  }
  for(let i=0;i<30;i++){
   const id=p*30+i,x=i%5
   if(x<4)add(id,id+1)
   if(i<25)add(id,id+5)
   if(isSafe(i))for(const d of [-6,-4,4,6])add(id,id+d)
  }
  for(const row of [0,4])train(series(5).map(x=>p*30+row*5+x))
 }
 const sideRail=(p,x)=>series(5).map(y=>p*30+y*5+x)
 if(count===2){
  for(const x of [0,4])train([...sideRail(0,x).reverse(),...sideRail(1,4-x)])
  train([2,32])
 }else{
  for(const y of [-2,0,2])for(const x of [-2,0,2])push(-1,x,y)
  const center=(x,y)=>120+(y+2)*1.5+(x+2)*.5
  for(const p of [0,1])for(const x of [0,2,4]){
   const pass=[2,0,-2].map(y=>center(...rotate(x-2,y,p)))
   const a=x===2?[p*30+2]:sideRail(p,x).reverse()
   const b=x===2?[(p+2)*30+2]:sideRail(p+2,4-x)
   train([...a,...pass,...b])
  }
  // An arc continues the side rail of one army into the neighbouring side
  // rail. It doesn't permit a right-angle turn at the nine inner crossings.
  for(let p=0;p<4;p++){
   const a=sideRail(p,0),b=sideRail((p+1)%count,4)
   curves.push([a[0],b[0]]);train([...a.reverse(),...b])
  }
 }
 for(const ray of routes)for(let i=0;i<ray.length;i++)for(const dir of [-1,1]){
  const list=[]
  for(let j=i+dir;j>=0&&j<ray.length;j+=dir)list.push(ray[j])
  if(list.length)maps[ray[i]].push(list)
 }
 return {nodes,road,rail,maps,curves}
}
const boards={2:network(2),4:network(4)}
export const field=s=>boards[s.players]
export function armyStart(cfg){
 const ranks=[],b=[]
 for(let p=0;p<cfg.count;p++){
  const units=cfg.layouts?.[p]?validateLayout(cfg.layouts[p],cfg.adv[p]):preset(cfg.adv[p])
  ranks.push(...units);b.push(...units.map(v=>v?p+1:0))
 }
 if(cfg.count===4){ranks.push(...Array(9).fill(0));b.push(...Array(9).fill(0))}
 return {kind:'army',players:cfg.count,turn:0,b,ranks,out:[],shown:[],quiet:0}
}
export const coordArmy=i=>i>=120?'中'+(i-119):'红蓝黄绿'[Math.floor(i/30)]+'ABCDE'[i%5]+(Math.floor(i%30/5)+1)
export function pathsArmy(s,from,short=false){
 const unit=s.ranks[from],p=s.b[from]-1,out=new Map()
 if(p<0||!unit||isHQ(from)||unit>=mine||s.out.includes(p))return out
 const {road,rail,maps}=field(s)
 const takeable=to=>!s.b[to]||!sameTeam(p,s.b[to]-1)&&!isSafe(to)
 for(const to of road[from]){
  if(takeable(to))out.set(to,[from,to])
  if(short&&out.size)return out
 }
 if(unit===engineer){
  const q=[[from]],seen=new Set([from])
  for(const path of q)for(const to of rail[path.at(-1)]){
   if(seen.has(to))continue
   seen.add(to)
   const way=path.concat(to)
   if(takeable(to))out.set(to,way)
   if(short&&out.size)return out
   if(!s.b[to])q.push(way)
  }
 }else{
  for(const list of maps[from]){
   const route=[from]
   for(const to of list){
    route.push(to)
    if(takeable(to)&&!out.has(to))out.set(to,[...route])
    if(short&&out.size)return out
    if(s.b[to])break
   }
  }
 }
 return out
}
export function canAct(s,p){
 for(let i=0;i<s.b.length;i++)if(s.b[i]===p+1&&pathsArmy(s,i,true).size)return true
 return false
}
// 1 attacker survives, 0 mutual loss, -1 defender survives.
export function fight(a,d){
 if(!d)return 1
 if(a===bomb||d===bomb)return 0
 if(d===mine)return a===engineer?1:-1
 if(d===flag)return 1
 return Math.sign(a-d)
}
const clone=s=>({...s,b:s.b.slice(),ranks:s.ranks.slice(),out:s.out.slice(),shown:s.shown.slice()})
function rout(t,m,p,why){
 if(t.out.includes(p))return
 t.out.push(p)
 m.eliminated.push({p,why})
 for(let i=0;i<t.b.length;i++)if(t.b[i]===p+1)t.b[i]=t.ranks[i]=0
}
function settle(t,m,next){
 const all=series(t.players)
 const alive=()=>all.filter(i=>!t.out.includes(i))
 const stuck=alive().filter(p=>!canAct(t,p))
 for(const p of stuck)rout(t,m,p,'无子可动')
 const survivors=alive(),teams=new Set(survivors.map(p=>p%2))
 let result
 if(teams.size===0)result={winner:-1,reason:'双方无子可动'}
 else if(teams.size===1){
  const winners=all.filter(p=>sameTeam(survivors[0],p))
  const reason=m.eliminated.at(-1)?.why||'对方出局'
  result={winner:winners[0],winners,reason,call:reason==='大本营失守'?'攻破大本营':reason==='无子可动'?'全军封锁':'全军凯旋'}
 }else if(t.quiet>=120)result={winner:-1,reason:'连续 120 手未交战'}
 for(let i=0;i<t.players;i++){
  const p=(next+i)%t.players
  if(!t.out.includes(p)){t.turn=p;break}
 }
 return {s:t,m,result}
}
export function playArmy(s,m){
 const {from,to}=m,p=s.turn
 if(!Number.isInteger(from)||!Number.isInteger(to)||s.b[from]!==1+p)throw Error('请先选中自己的棋子')
 if(isHQ(from))throw Error('大本营内的棋子不能移动')
 if(s.ranks[from]>=mine)throw Error('地雷、军旗不能移动')
 if(isSafe(to)&&s.b[to])throw Error('行营内的棋子受保护')
 const path=pathsArmy(s,from).get(to)
 if(!path)throw Error('目的地不可达，请沿公路或铁路行棋')
 const t=clone(s),q=s.b[to]-1,atk=s.ranks[from],def=s.ranks[to],duel=fight(atk,def)
 if(def===hidden)throw Error('请在沙盘里先设定暗子')
 const cap=def?duel>0?[to]:duel===0?[from,to]:[from]:[]
 const event={p,from,to,path,cap,eliminated:[],duel,note:coordArmy(from)+'→'+coordArmy(to)}
 t.b[from]=t.ranks[from]=0
 if(duel>=0){t.b[to]=duel?p+1:0;t.ranks[to]=duel?atk:0}
 t.quiet=def?0:t.quiet+1
 if(def){
  event.call=duel===0?'同归于尽':duel<0?'失利':'攻克'
  if(atk===general&&duel<=0)t.shown.push(p)
  if(def===general&&duel>=0)t.shown.push(q)
  if(duel>=0&&isHQ(to)){
   event.call='攻破大本营';rout(t,event,q,'大本营失守')
  }else if(def===flag&&duel>=0)rout(t,event,q,'军旗失守')
 }
 return settle(t,event,(p+1)%s.players)
}
export function retireArmy(s,p,reason){
 const t=clone(s),m={op:'retire',p,note:reason,eliminated:[]}
 rout(t,m,p,reason)
 return settle(t,m,s.turn)
}
export function maskArmy(s,seat,open=false){
 if(open)return s
 return {...s,ranks:s.ranks.map((v,i)=>!v||s.b[i]===seat+1||v===flag&&s.shown.includes(s.b[i]-1)?v:hidden)}
}
export function teamName(r){
 const w=r.result?.winners
 return w?.length>1?w.map(i=>forces[i][0]).join('')+'联军':forces[r.result?.winner]||''
}
