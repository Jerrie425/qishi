// Retrospective only. No look-ahead into the recorded rolls or event cards.
// Progress, exposure and asset values are descriptive, not win probabilities.
import {landed,sorties} from './src/club/flight.js'
import {playDice} from './src/club/dice.js'
import {net,lots,groups,charge,owns,canManage,fees} from './src/club/estate.js'
const row=(s,fn)=>Array.from({length:s.players},(_,i)=>s.out.includes(i)?null:fn(i))
const one=n=>Math.round(n*10)/10
const fleet=(s,p)=>s.b.slice(p*4,p*4+4).reduce((a,d)=>a+d+1,0)
const chance=n=>one(100*n)+'%'
function rateFlight(s,a,deep){
 const p=s.turn,t=playDice(s,a),gain=fleet(t.s,p)-fleet(s,p)
 const captured=t.m.hits.reduce((v,i)=>v+s.b[i]+1,0)
 let danger=0
 if(deep&&!t.result&&t.s.turn!==p){
  const n=t.s.turn
  for(let d=1;d<=6;d++){
   const hypothetical={...t.s,phase:'fly',turn:n,dice:[d]}
   let loss=0
   for(const action of sorties(hypothetical)){
    const c=playDice(hypothetical,action)
    loss=Math.max(loss,fleet(t.s,p)-fleet(c.s,p))
   }
   danger+=loss/6
  }
 }
 const home=landed(t.s,p)-landed(s,p)
 const rank=gain+captured*.89+home*10-danger*.82+(t.result?10000:0)
 return {m:t.m,rank,gain,captured,danger,home}
}
function flight(s,deep){
 const p=s.turn
 const series=row(s,i=>{
  const n=fleet(s,i)
  return {progress:one(n/228*100),caption:landed(s,i)+' 架抵达 · 余 '+(228-n)+' 步'}
 })
 const report={metric:'travel',source:'航线评估',headline:'机队进度',series,pv:[]}
 if(s.phase==='fly'){
  const choices=sorties(s).map(a=>rateFlight(s,a,deep)).sort((a,b)=>b.rank-a.rank)
  const best=choices[0]
  report.pv=[best.m]
  report.explanation='当前 '+s.dice[0]+' 点。比较 '+choices.length+' 种选择，参考路线推进 '+best.gain+' 步'+(best.captured?'，让对手损失 '+best.captured+' 步':'')+'。'
  if(deep)report.explanation+='计入下一席六种点数的反击，按对方尽力撞机估计，平均风险 '+one(best.danger)+' 步。'
  report.scores=choices.map(({m,rank})=>({plane:m.plane,group:!!m.group,diff:one(best.rank-rank)}))
 }else{
  let fly=0,hit=0,flag=0
  for(let d=1;d<=6;d++){
   const t=playDice(s,{op:'roll',dice:[d]}).s
   if(t.phase!=='fly'||t.turn!==p)continue
   fly++
   const lines=sorties(t).map(a=>playDice(t,a))
   if(lines.some(v=>v.m.hits.length))hit++
   if(lines.some(v=>landed(v.s,p)>landed(t,p)))flag++
  }
  report.explanation='下一掷可行动的概率 '+chance(fly/6)+'，有机会撞机 '+chance(hit/6)+'，可抵达终点 '+chance(flag/6)+'。'
  if(deep)report.explanation+='起飞单计一步。每个点数分别枚举合法航线，计入跳格、编队和飞跃。'
 }
 return report
}
// Probability mass of the first ordinary landing tile. Event-card and
// later bonus rolls are deliberately excluded from this one-roll estimate.
function exposure(s,p){
 let mass=0,cost=0,worst=0
 for(let x=1;x<=6;x++)for(let y=1;y<=6;y++){
  if(s.jail[p]&&s.jail[p]<3&&x!==y||s.doubles===2&&x===y)continue
  const i=(s.b[p]+x+y)%lots.length
  if(s.owner[i]>=0&&s.owner[i]!==p){
   const fee=charge(s,i)
   if(fee){mass++;cost+=fee;worst=Math.max(worst,fee)}
  }
 }
 return {frequency:chance(mass/36),mean:one(cost/36),worst}
}
function estate(s,deep){
 const p=s.turn,money=s.cash[p],total=row(s,i=>net(s,i)).reduce((a,v)=>a+Math.max(0,v),0)
 const series=row(s,i=>{
  const amount=net(s,i)
  return {progress:total?one(100*Math.max(0,amount)/total):0,caption:'现金 '+s.cash[i]+' · 净值 '+amount}
 })
 const report={metric:'travel',source:'云湾资产评估',headline:'第 '+s.round+' 轮 · 净资产',series,pv:[]}
 const ref=a=>{report.pv=[playDice(s,a).m]}
 const risk=exposure(s,p),cashFloor=Math.max(100,risk.worst)
 let why=''
 if(s.phase==='buy'||s.phase==='auction'){
  const i=s.auction?.lot??s.b[p],l=lots[i],group=groups[l.g]
  const set=group.every(j=>i===j||s.owner[j]===p&&!s.mortgage[j])
  const ceiling=Math.max(0,Math.min(money-cashFloor,Math.floor(l.cost*(set?1.38:1))))
  why=l.name+'地价 '+l.cost+'，'+(set?'买入能集齐街区。':'单地基础租金 '+l.rent+'。')+'预留 '+cashFloor+' 后，预算上限 '+ceiling+'。'
  if(s.phase==='buy')ref({op:ceiling>=l.cost?'buy':'auction'})
  else ref(s.auction.price<ceiling?{op:'bid',price:Math.min(ceiling,s.auction.price+10)}:{op:'fold'})
 }else if(s.phase==='trade'){
  const t=s.offer,delta=(lots[t.give]?.cost||0)-(lots[t.want]?.cost||0)+t.amount
  why='接受交易后，按地价核算净资产变动 '+(delta>0?'+':'')+delta+'，现金为 '+(money+t.amount)+'。同时留意对手是否集齐同色街区。'
  ref({op:delta>=0&&money+t.amount>=cashFloor?'accept':'decline'})
 }else if(s.phase==='debt'){
  const actions=owns(s,p).flatMap(i=>['mortgage','sell'].filter(op=>canManage(s,p,i,op)).map(op=>({op,lot:i,amount:fees(s,i)[op]})))
  const possible=owns(s,p).reduce((v,i)=>v+(s.mortgage[i]?0:lots[i].cost/2)+s.level[i]*lots[i].build/2,0)
  why='现金缺口 '+(-money)+'，出售和抵押最多可筹 '+possible+'。'+(possible+money<0?'即使清算也不能付清。':'先抵押空地，尽量保留建筑收入。')
  if(possible+money<0)ref({op:'bankrupt'})
  else if(actions.length&&!s.debt.steps)ref(actions.sort((a,b)=>(a.op===b.op?b.amount-a.amount:a.op==='mortgage'?-1:1))[0])
 }else{
  why='下次双骰首落遇租概率 '+risk.frequency+'，平均支出 '+risk.mean+'，最高 '+risk.worst+'。不含抽卡与连掷。'
  if(s.jail[p]){
   if(s.passes[p])ref({op:'escape'})
   else if(money>cashFloor+50)ref({op:'bail'})
   why+='被拘留时，掷出同点概率为 1/6。'
  }else if(deep){
   const options=owns(s,p).flatMap(i=>['build','redeem'].filter(op=>canManage(s,p,i,op)&&money+fees(s,i)[op]>=cashFloor).map(op=>{
    const action={op,lot:i},t=playDice(s,action)
    const improvement=groups[lots[i].g].reduce((v,j)=>v+charge(t.s,j)-charge(s,j),0)
    return {action,improvement,ratio:improvement/(-fees(s,i)[op])}
   })).sort((a,b)=>b.ratio-a.ratio)
   if(options.length){
    const best=options[0]
    ref(best.action);why+='在留出 '+cashFloor+' 现金的可选操作中，这一步每单位投入的提租幅度最高，街区合计租金增加 '+best.improvement+'。'
   }else why+='扣除 '+cashFloor+' 的预留资金后，暂无可提租的建设或赎回方案。'
  }
 }
 if(deep&&s.phase!=='roll')why+='该席下一掷首落最高租金 '+risk.worst+'。'
 report.explanation=why
 return report
}
export function analyzeTravel(s,deep){
 return {mode:deep?'deep':'quick',...(s.kind==='flight'?flight(s,deep):estate(s,deep))}
}
