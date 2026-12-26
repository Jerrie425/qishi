// Distances are local to an airfield: -1 in hangar, 0 at the apron,
// 1..50 around the common circuit, 51..56 along the home runway.
export const flightColor=(n,p)=>n===2?p*2:p
export const tail=(s,p,d)=>((flightColor(s.players,p)*13+d+2)%52)
export const landed=(s,p)=>s.b.slice(p*4,p*4+4).filter(d=>d===56).length
export function openFlight(cfg){
 const n=cfg.count
 return {kind:'flight',players:n,turn:0,phase:'roll',out:[],dice:[],launch:cfg.launch,chain:0,rolls:0,
  b:Array.from({length:4*n},(_,i)=>i%4<cfg.adv[Math.floor(i/4)]?56:-1)}
}
const field=(s,i)=>s.b[i]>0&&s.b[i]<=50?tail(s,Math.floor(i/4),s.b[i]):-1
export function sorties(s){
 if(s.phase!=='fly'||s.out.includes(s.turn))return []
 const list=[],by=new Map()
 for(let plane=0;plane<4;plane++){
  const d=s.b[s.turn*4+plane]
  if(d===56||d<0&&s.dice[0]<s.launch)continue
  if(d<0||!by.has(d))list.push({op:'fly',plane})
  if(d>=0&&by.has(d)){
   const leader=by.get(d)
   if(!list.some(m=>m.plane===leader&&m.group))list.push({op:'fly',plane:leader,group:true})
  }else if(d>=0)by.set(d,plane)
 }
 return list
}
function endRoll(s,next){
 if(s.dice[0]!==6){s.turn=next(s,s.turn);s.chain=0}
 s.phase='roll'
}
export function playFlight(s,a,m,next){
 const p=s.turn
 if(s.phase==='roll'){
  const d=s.dice[0]
  s.chain=d===6?s.chain+1:0
  m.note='掷出 '+d+' 点'
  if(s.chain===3){
   s.turn=next(s,p);s.chain=0;m.note+=' · 连续三次六，停飞';m.call='停飞'
   return
  }
  s.phase='fly'
  if(!sorties(s).length){endRoll(s,next);m.note+=' · 未能起飞';m.call='轮转'}
  return
 }
 const plane=a.plane,from=s.b[p*4+plane],d=s.dice[0]
 if(!Number.isInteger(plane)||plane<0||plane>3||a.op!=='fly'||from===56||from<0&&d<s.launch)throw Error('请选择可起飞或前进的飞机')
 const squad=[p*4+plane]
 if(a.group){
  for(let i=p*4;i<p*4+4;i++)if(i!==squad[0]&&s.b[i]===from&&from>=0)squad.push(i)
  if(squad.length<2)throw Error('这里没有叠机')
  m.group=true
 }
 m.plane=plane
 const route=[],hits=[],calls=[]
 const hit=i=>{hits.push(i);s.b[i]=-1}
 const touch=dist=>{
  if(dist<1||dist>50)return
  const to=tail(s,p,dist)
  for(let i=0;i<s.b.length;i++)if(Math.floor(i/4)!==p&&field(s,i)===to)hit(i)
 }
 const jump=()=>{dist+=4;route.push(dist);touch(dist);calls.push('跳格')}
 const bridge=()=>{
  // The dashed flight corridor intersects the opposing fourth runway light.
  for(let i=0;i<s.b.length;i++)if(s.b[i]===54&&flightColor(s.players,Math.floor(i/4))===(flightColor(s.players,p)+2)%4)hit(i)
  dist+=12;route.push(dist);touch(dist);calls.push('飞跃')
 }
 let dist=from
 if(from<0){dist=0;route.push(0);calls.push('起飞')}
 else{
  for(let j=1;j<=d;j++)route.push(56-Math.abs(56-from-j))
  dist=route.at(-1);touch(dist)
  if(dist===18){bridge();jump()}
  else if(dist<=46&&dist%4===2){jump();if(dist===18)bridge()}
  if(from+d>56)calls.push('折返')
 }
 for(const i of squad)s.b[i]=dist
 if(hits.length)calls.push('击回 '+hits.length+' 架')
 if(dist===56)calls.push('抵达')
 m.route=route;m.hits=hits;m.squad=squad
 m.note=(m.group?squad.length+' 架编队':(plane+1)+' 号机')+' · '+(from<0?'驶入起飞坪':d+' 步')+(calls.length&&from>=0?' · '+calls.join(' · '):'')
 m.call=calls.at(-1)||''
 if(landed(s,p)===4)return {winner:p,reason:'四架飞机全部抵达',call:'全队凯旋'}
 endRoll(s,next)
 if(d===6)m.note+=' · 再掷'
}
