import test from 'node:test'
import assert from 'node:assert/strict'
import {initial,defaults,validate,rotate,after,rebuild,actionOf,play,side,tint} from '../src/club/rules.js'
import {playDice,retireDice,canRetract} from '../src/club/dice.js'
import {landed,sorties,tail} from '../src/club/flight.js'
import {canManage,net,charge,lots,groups,packs,owns} from '../src/club/estate.js'
import {inspectPosition} from '../club-engine.mjs'

const cfg=(kind,count=2,args={})=>validate({...defaults(kind),count,...args})
const flight=(...x)=>initial(cfg('flight',...x))
const city=(...x)=>initial(cfg('estate',...x))
function step(s,a){
 const snapshot=structuredClone(s)
 const t=play(s,a)
 assert.deepEqual(s,snapshot)
 assert.deepEqual(t.s,after(s,t.m))
 assert.deepEqual(t,play(s,actionOf(t.m)))
 return t
}
const act=(s,op,extra={})=>step(s,{op,...extra}).s
const roll=(s,...dice)=>act(s,'roll',{dice})
const fly=(s,plane=0,group=false)=>step(s,{op:'fly',plane,group})
const own=(s,op,lot)=>act(s,op,{lot})
const bid=(s,price)=>act(s,'bid',{price})
const trade=(s,give,want,amount,other=1)=>act(s,'propose',{give,want,amount,other})
test('好友房 · 两至四架机队、两至六辆车、分座起步和换座',()=>{
 for(const kind of ['flight','estate']){
  for(const n of [1,2,3,4,5,6,7,2.5]){
   if(!Number.isInteger(n)||n<2||n>(kind==='flight'?4:6))assert.throws(()=>cfg(kind,n))
   else{
    const c=cfg(kind,n,{adv:[1,2,0,0,0,0]})
    assert.equal(new Set(c.clocks.map((_,p)=>tint(c,p))).size,n)
    assert.equal(new Set(c.clocks.map((_,p)=>side(c,p))).size,n)
    assert.equal(rotate(c).cfg.adv[1],1)
   }
  }
 }
 for(const v of [{cash:0},{cash:1e10},{rounds:10},{adv:[501]},{adv:[-1]}])assert.throws(()=>city(2,v))
 for(const v of [{launch:3},{launch:'6'},{adv:[4]}])assert.throws(()=>flight(2,v))
 assert.equal(landed(flight(2,{adv:[3]}),0),3)
 assert.deepEqual(city(2,{cash:2000,adv:[500]}).cash,[2500,2000])
})
test('房间掷骰 · 禁止注入点数或卡牌，回放复用记录',()=>{
 for(const state of [flight(),city()]){
  const random=n=>n-1
  for(const a of [{op:'roll',dice:[6]},{op:'fly',card:1},{op:'retire'},{op:'buy'},{op:'roll',card:null},null,{}])assert.throws(()=>playDice(state,a,random))
  const t=playDice(state,{op:'roll',player:4,route:[32],p:5},random)
  assert.deepEqual(t.m.dice,state.kind==='flight'?[6]:[6,6])
  if(state.kind==='estate')assert.equal(t.m.card,7)
  assert.equal(t.m.p,0)
  assert.deepEqual(t.s,after(state,t.m))
  assert.equal(canRetract([t.m],0),false)
  for(const dice of [[1.1],[0],[7],['2'],[-1,0],[1,1,1],null,{}])assert.throws(()=>play(state,{op:'roll',dice}))
 }
})
test('飞行棋 · 起飞点数、起飞坪、连掷和第三个六',()=>{
 const s=flight()
 assert.equal(roll(s,5).turn,1)
 for(const x of [4,5,6]){
  const g=roll(flight(4,{launch:x}),x)
  assert.equal(sorties(g).length,4)
  assert.throws(()=>roll(g,1))
  assert.equal(fly(g).s.turn,x===6?0:1)
  assert.equal(fly(g).s.b[0],0)
 }
 const s1=fly(roll(s,6),2).s,s2=fly(roll(s1,6),2).s
 assert.equal(s2.b[2],10)
 const s3=roll(s2,6)
 assert.equal(s3.turn,1);assert.equal(s3.phase,'roll');assert.equal(s3.chain,0)
 assert.deepEqual(s2.b,s3.b)
 assert.throws(()=>fly(s3))
})
test('飞行棋 · 飞跃及跳格先后顺序，跑道拦截和各落点撞机',()=>{
 for(let p=0;p<4;p++){
  const s=flight(4);s.turn=p
  const i=p*4,opp=((p+2)%4)*4,next=((p+1)%4)*4
  s.b[i]=13;s.b[opp]=54;s.b[next]=5;s.b[next+1]=17;s.b[next+2]=21
  assert.equal(tail(s,p,18),tail(s,next/4,5))
  const t=fly(roll(s,5))
  assert.deepEqual(t.m.route,[14,15,16,17,18,30,34])
  assert.equal(t.m.hits.length,4)
  for(const j of [opp,next,next+1,next+2])assert.equal(t.s.b[j],-1)
  assert.equal(t.s.b[i],34)
  assert.deepEqual(fly(roll(s,1)).m.route,[14,18,30])
 }
})
test('飞行棋 · 单架或编队、终点折返、提前抵达、退出不阻挡',()=>{
 const s=flight(2);s.b.splice(0,4,54,54,56,56)
 const t=roll(s,3)
 assert.deepEqual(sorties(t),[{op:'fly',plane:0},{op:'fly',plane:0,group:true}])
 assert.throws(()=>fly(t,2))
 assert.deepEqual(fly(t).s.b.slice(0,2),[55,54])
 const win=fly(roll(s,2),0,true)
 assert.equal(win.s.phase,'done');assert.equal(win.result.winner,0)
 assert.throws(()=>roll(win.s,5))
 const turn=roll(flight(3),6)
 const r=retireDice(turn,0,'认输').s
 assert.equal(r.turn,1);assert.equal(r.phase,'roll')
 assert.equal(retireDice(r,2,'认输').result.winner,1)
})
test('大富翁 · 地块覆盖、购买、收租、整组租金和车站',()=>{
 const s=city();assert.equal(lots.length,32)
 for(const [i,l] of lots.entries())if(l.cost)assert.ok(groups[l.g].includes(i))
 let t=roll(s,2,3)
 assert.equal(t.phase,'buy');assert.throws(()=>roll(t,1,2))
 t=act(t,'buy')
 assert.equal(t.owner[5],0);assert.equal(t.cash[0],1400);assert.equal(net(t,0),1500)
 const u=roll(t,3,2)
 assert.equal(u.turn,0);assert.deepEqual(u.cash,[1407,1493])
 u.owner[4]=u.owner[6]=0
 assert.equal(charge(u,5),14)
 u.owner[7]=u.owner[23]=1
 assert.equal(charge(u,7),75)
 u.mortgage[23]=1
 assert.equal(charge(u,7),25);assert.equal(charge(u,23),0)
})
test('大富翁 · 公开拍卖允许原玩家再竞价、流拍与离场收尾',()=>{
 const s=act(roll(city(3),2,3),'auction')
 assert.equal(s.turn,1)
 for(const x of [0,-5,1.1,1501,'15'])assert.throws(()=>bid(s,x))
 const t=bid(s,50)
 assert.throws(()=>bid(t,50));assert.equal(t.turn,2)
 const u=bid(act(t,'fold'),85)
 assert.equal(u.turn,1)
 const v=act(u,'fold')
 assert.equal(v.owner[5],0);assert.equal(v.cash[0],1415);assert.equal(v.turn,1);assert.equal(v.phase,'roll')
 const w=act(act(act(s,'fold'),'fold'),'fold')
 assert.equal(w.owner[5],-1);assert.equal(w.turn,1);assert.equal(w.phase,'roll')
 assert.equal(retireDice(u,1,'超时').s.owner[5],0)
 const r=retireDice(t,0,'认输').s
 assert.equal(r.turn,2)
 const last=act(r,'fold')
 assert.equal(last.owner[5],1);assert.equal(last.turn,1)
})
test('大富翁 · 同点连掷、三次同点拘留，出所卡、缴费及强制出所',()=>{
 const a=act(roll(city(),1,1),'buy')
 assert.equal(a.turn,0);assert.equal(a.doubles,1)
 const b=act(roll(a,1,1),'buy')
 const c=roll(b,1,1)
 assert.equal(c.b[0],8);assert.equal(c.jail[0],1);assert.equal(c.turn,1)
 c.turn=0
 const d=act(c,'bail')
 assert.equal(d.cash[0],1270);assert.equal(d.jail[0],0)
 assert.throws(()=>act(c,'escape'))
 c.passes[0]=1;assert.equal(act(c,'escape').passes[0],0)
 assert.equal(act(roll(c,1,1),'buy').turn,1)
 const f=roll(c,1,2);f.turn=0
 const g=roll(f,1,2);g.turn=0
 assert.equal(g.jail[0],3)
 const h=roll(g,1,2)
 assert.equal(h.b[0],11);assert.equal(h.cash[0],1270);assert.equal(h.jail[0],0)
 g.owner[1]=0;g.cash[0]=25
 const debt=roll(g,1,2)
 assert.equal(debt.phase,'debt');assert.equal(debt.b[0],8)
 const freed=own(debt,'mortgage',1)
 assert.equal(freed.phase,'buy');assert.equal(freed.b[0],11);assert.equal(freed.cash[0],5)
})
test('大富翁 · 两副事件牌无放回、环线过启航、移动、停靠和费用',()=>{
 for(const [deck,cards] of Object.entries(packs)){
  let s=city()
  for(let i=0;i<cards.length;i++){
   s.phase='roll';s.turn=0;s.doubles=0;s.b[0]=deck==='wind'?0:9;s.jail[0]=0
   if(i)assert.throws(()=>act(s,'roll',{dice:[1,2],card:i-1}))
   const t=step(s,{op:'roll',dice:[1,2],card:i})
   assert.equal(t.m.deck,deck);assert.equal(t.m.card,i);assert.equal(t.s.used[deck].length,i+1)
   if(deck==='wind'&&i===7)assert.equal(t.s.cash[0]-s.cash[0],80)
   s=t.s
  }
  s.phase='roll';s.turn=0;s.doubles=0;s.b[0]=deck==='wind'?0:9;s.jail[0]=0
  assert.deepEqual(act(s,'roll',{dice:[1,2],card:0}).used[deck],[0])
 }
 const s=city();s.b[0]=30
 assert.equal(roll(s,1,2).cash[0],1700)
 s.b[0]=12;assert.equal(roll(s,1,2).cash[0],1400)
 s.b[0]=21;assert.equal(roll(s,1,2).jail[0],1)
})

test('大富翁 · 均衡施工至酒店、抵押、赎回、净值与租金',()=>{
 let s=city();s.owner[1]=0
 assert.throws(()=>own(s,'build',1));s.owner[2]=0
 for(let i=0;i<5;i++){
  s=own(s,'build',1)
  assert.throws(()=>own(s,'build',1));assert.throws(()=>own(s,'sell',2))
  s=own(s,'build',2)
 }
 assert.equal(charge(s,1),160);assert.equal(net(s,0),1640)
 assert.throws(()=>own(s,'mortgage',1))
 for(let i=0;i<5;i++){s=own(s,'sell',1);s=own(s,'sell',2)}
 assert.equal(s.cash[0],1250)
 const t=own(s,'mortgage',1)
 assert.equal(t.cash[0],1280);assert.equal(net(t,0),1390);assert.equal(charge(t,2),6)
 assert.throws(()=>own(t,'build',2))
 assert.equal(own(t,'redeem',1).cash[0],1247)
})
test('大富翁 · 交易需同意，校验产权、资金，任一方离场能继续',()=>{
 const s=city(3);s.owner[1]=0;s.owner[6]=1;s.owner[17]=2
 for(const a of [[1,-1,0],[1,1,1],[1,6,1501],[1,6,-1501],[1,6,0,2],[6,1,0],[1,-1,-50,0],[-1,-1,0]])assert.throws(()=>trade(s,...a))
 const t=trade(s,1,6,60)
 assert.equal(t.turn,1);assert.equal(t.phase,'trade')
 assert.deepEqual(t.owner,s.owner);assert.throws(()=>roll(t,1,1))
 const u=act(t,'accept')
 assert.equal(u.turn,0);assert.equal(u.owner[1],1);assert.equal(u.owner[6],0)
 assert.deepEqual(u.cash,[1440,1560,1500])
 assert.deepEqual(act(t,'decline').owner,s.owner)
 for(const p of [0,1]){
  const r=retireDice(t,p,'超时').s
  assert.equal(r.turn,1-p);assert.equal(r.phase,'roll');assert.ok(!r.offer)
 }
 assert.throws(()=>trade(own(s,'mortgage',1),1,6,60))
 s.owner[2]=0;assert.throws(()=>trade(own(s,'build',2),1,6,60))
})
test('大富翁 · 现金不足先偿付可用余额，筹款和破产不会重复收租',()=>{
 const s=city(3);s.owner[1]=s.owner[2]=0;s.owner[5]=1;s.cash[0]=1
 const t=roll(s,1,4)
 assert.equal(t.phase,'debt');assert.equal(t.debt.due,6);assert.deepEqual(t.cash,[-6,1501,1500])
 assert.throws(()=>roll(t,3,2));assert.throws(()=>own(t,'build',1))
 const u=own(t,'mortgage',1)
 assert.deepEqual(u.cash,[24,1507,1500]);assert.equal(u.phase,'roll');assert.equal(u.turn,1)
 const b=act(t,'bankrupt')
 assert.equal(b.owner[1],1);assert.equal(b.owner[2],1);assert.equal(b.turn,1)
 assert.deepEqual(b.out,[0]);assert.equal(b.cash[1],1501)
 const v=retireDice(t,1,'认输').s
 assert.equal(v.debt.creditor,-1);assert.equal(own(v,'mortgage',2).turn,2)
})
test('大富翁 · 达到房间轮数按净资产结算，同分为和局',()=>{
 const s=city(2,{rounds:20});s.round=20;s.turn=1;s.b[1]=13
 assert.equal(step(s,{op:'roll',dice:[1,2]}).result.winner,-1)
 s.owner[1]=0;assert.equal(step(s,{op:'roll',dice:[1,2]}).result.winner,0)
 s.cash[1]=1600;assert.equal(step(s,{op:'roll',dice:[1,2]}).result.winner,1)
})
test('复盘 · 已知航线、尚未掷骰的概率、可执行参考走法、资产风险',async()=>{
 const route=flight(4);route.b[0]=13
 const end=roll(route,5),s=city();s.owner[1]=s.owner[2]=0;s.owner[5]=1
 for(const state of [route,end,s,roll(city(),2,3),trade(s,1,5,50),act(roll(s,2,4),'auction')]){
  for(const deep of [false,true]){
   const info=await inspectPosition([state],[],deep)
   assert.equal(info.metric,'travel');assert.equal(info.series.length,state.players)
   assert.ok(info.explanation);assert.ok(info.series.every(q=>q.progress>=0&&q.progress<=100))
   for(const a of info.pv)assert.doesNotThrow(()=>play(state,actionOf(a)))
   if(state===route)assert.equal(info.pv.length,0)
   if(state===end)assert.equal(info.pv[0].route.at(-1),34)
  }
 }
})
test('完整对局 · 所有人数从开局到获胜，点数、卡牌和每次选择均能重建',()=>{
 let seed=50177
 const rnd=n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed%n}
 for(const kind of ['flight','estate'])for(let n=2;n<=(kind==='flight'?4:6);n++){
  const c=cfg(kind,n,kind==='estate'?{rounds:20}:{}),moves=[]
  let s=initial(c),result
  while(!result&&moves.length<1900){
   assert.ok(!s.out.includes(s.turn))
   let a={op:'roll'}
   if(s.phase==='fly'){
    const choices=sorties(s);a=choices[rnd(choices.length)]
   }else if(s.phase==='buy')a={op:s.cash[s.turn]>=lots[s.b[s.turn]].cost&&rnd(4)?'buy':'auction'}
   else if(s.phase==='auction')a=s.auction.price||!rnd(3)?{op:'fold'}:{op:'bid',price:Math.min(50,s.cash[s.turn])}
   else if(s.phase==='debt'){
    const i=owns(s,s.turn).find(i=>canManage(s,s.turn,i,'mortgage'))
    a=i==null?{op:'bankrupt'}:{op:'mortgage',lot:i}
   }
   const t=playDice(s,a,rnd)
   moves.push(t.m);s=t.s;result=t.result
  }
  assert.ok(result,kind+' '+n)
  assert.equal(s.phase,'done')
  assert.deepEqual(rebuild(c,moves).at(-1),s)
 }
})
