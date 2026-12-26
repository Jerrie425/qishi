// Post-game only. Evaluate a fully revealed formation. One ply considers
// every legal contact and the defence of both bases. Deeper review also
// considers the strongest immediate reply to each shortlisted move.
import {pathsArmy,playArmy,fight,isHQ,isSafe,sameTeam,field,mine,flag,engineer} from './src/club/army.js'
const power=[0,3.8,1,1.35,1.65,2.1,2.8,3.8,5.3,7.2,5,1.3,0]
const value=(s,i)=>isHQ(i)?26:power[s.ranks[i]]||0
const score=s=>{
 const material=[0,0],active=[0,0]
 s.b.forEach((v,i)=>{if(v){material[(v-1)%2]+=value(s,i);if(!isHQ(i)&&s.ranks[i]<mine)active[(v-1)%2]++}})
 return {material:material.map(x=>Math.round(x*10)/10),active,score:Math.round((material[0]-material[1])*10)/10}
}
function options(s){
 const p=s.turn,goals=[],list=[],threats=new Set(),zones=field(s).nodes
 s.b.forEach((v,i)=>{
  if(!v||sameTeam(p,v-1))return
  if(isHQ(i))goals.push(i)
  for(const [to] of pathsArmy(s,i))if(!s.b[to]||fight(s.ranks[i],s.ranks[to])>=0)threats.add(to)
 })
 const range=j=>Math.min(20,...goals.map(i=>Math.abs(zones[i].x-zones[j].x)+Math.abs(zones[i].y-zones[j].y)))
 s.b.forEach((v,i)=>{
  if(v!==p+1)return
  const atk=s.ranks[i]
  for(const [to,path] of pathsArmy(s,i)){
   const def=s.ranks[to],r=fight(atk,def)
   const swing=(r>=0?value(s,to):0)-(r<=0?value(s,i):0)
   const rush=(range(i)-range(to))*.1
   const positional=(threats.has(i)?.45*value(s,i):0)-(threats.has(to)&&r>0?.47*value(s,i):0)+(isSafe(to)?.67:0)-(!def&&isHQ(to)?value(s,i):0)
   const bonus=atk===engineer&&def===mine?2:0
   list.push({from:i,to,rank:swing+rush+positional+bonus})
  }
 })
 return list.sort((a,b)=>b.rank-a.rank)
}
function best(s,deep){
 const picks=options(s).slice(0,deep?10:1)
 if(deep)for(const m of picks){
  const step=playArmy(s,m)
  if(step.result)m.rank+=step.result.winners?.includes(s.turn)?400:-200
  else{
   const next=options(step.s)[0]
   if(next)m.rank+=next.rank*(sameTeam(s.turn,step.s.turn)?.5:-.72)
  }
 }
 return picks.sort((a,b)=>b.rank-a.rank)[0]
}
export function armyAnalysis(s,deep){
 const pv=[]
 let t=s
 for(let i=0;i<(deep?5:3);i++){
  const m=best(t,deep&&i<2)
  if(!m)break
  const step=playArmy(t,m)
  pv.push(step.m);t=step.s
  if(step.result)break
 }
 return {source:'军棋战术评估',metric:'army',...score(s),pv,mode:deep?'deep':'quick'}
}
