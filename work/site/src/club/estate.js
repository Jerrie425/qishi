// 云湾市 · 32 stops. Prices and the street names belong to this board.
// All mutations are made on a private copy owned by playDice.
export const districts=['渔人码头','珊瑚海岸','青花集市','金砂半岛','云帆新区','鹭岛花园','星光长廊','明珠湾','海港线']
export const ribbons=['#ac684a','#409fc7','#c34985','#e38929','#cf4139','#d0ad24','#258b66','#474fb2','#465463']
const lot=(name,g,cost,rent)=>({name,g,cost,rent,build:g===8?0:50*(1+Math.floor(g/2))})
const spot=(name,type)=>({name,type})
export const lots=[
 spot('启航','start'),lot('贝壳街',0,60,4),lot('旧灯塔',0,80,6),spot('海风','wind'),
 lot('椰林路',1,100,7),lot('白沙滩',1,100,7),lot('日落湾',1,120,9),lot('西港站',8,200,25),
 spot('拘留所','cell'),lot('雨巷',2,140,11),lot('蓝瓦街',2,140,11),lot('花市',2,160,13),
 spot('商讯','news'),lot('金滩',3,180,15),lot('棕榈岛',3,200,17),spot('市政税','tax'),
 spot('假日岛','rest'),lot('云帆路',4,220,19),lot('会展馆',4,220,19),lot('新外滩',4,240,21),
 spot('海风','wind'),lot('白鹭洲',5,260,23),lot('海棠园',5,280,25),lot('东港站',8,200,25),
 spot('送往拘留所','detain'),lot('星光里',6,300,27),lot('月桂街',6,300,27),lot('云顶城',6,320,30),
 spot('商讯','news'),lot('明珠台',7,350,36),spot('港务税','tax'),lot('天际湾',7,400,48)
]
export const groups=districts.map((_,g)=>lots.flatMap((l,i)=>l.g===g?[i]:[]))
export const packs={
 wind:[
  ['白帆夺冠','奖金 150',150],['追逐信风','直抵启航，领取 200','start'],
  ['临时靠岸','停泊费 50',-50],['偏离航线','后退 3 格','back'],
  ['海上救援','获得一张出所卡','pass'],['闯入禁航区','立即前往拘留所','jail'],
  ['乘风破浪','前进 3 格','ahead'],['珊瑚市集','收入 80',80]
 ],
 news:[
  ['航运分红','入账 120',120],['城市更新','每栋住宅缴 25，每家酒店缴 100','repair'],
  ['展会赞助','缴纳 80',-80],['法务援助','获得一张出所卡','pass'],
  ['年度退税','入账 100',100],['违规施工','立即前往拘留所','jail'],
  ['港口扩建','缴纳 120',-120],['产业扶持','入账 180',180]
 ]
}
export const owns=(s,p)=>s.owner.flatMap((o,i)=>o===p?[i]:[])
export const complete=(s,i,p=s.owner[i])=>p>=0&&groups[lots[i].g].every(j=>s.owner[j]===p&&!s.mortgage[j])
export const net=(s,p)=>s.cash[p]+owns(s,p).reduce((a,i)=>a+lots[i].cost/(1+s.mortgage[i])+s.level[i]*lots[i].build,0)
export const housing=n=>n===5?'酒店':n?n+' 栋住宅':'空地'
export const charge=(s,i,level=s.level[i])=>{
 const l=lots[i]
 if(!l.cost||s.mortgage[i])return 0
 if(l.g===8)return complete(s,i)?75:25
 return Math.round(l.rent*(level?[0,5,14,25,32,40][level]:complete(s,i)?2:1))
}
export function openEstate(cfg){
 const n=cfg.count,players=x=>Array(n).fill(x),board=x=>Array(lots.length).fill(x)
 return {kind:'estate',players:n,turn:0,phase:'roll',out:[],dice:[],rolls:0,round:1,rounds:cfg.rounds,doubles:0,
  b:players(0),jail:players(0),passes:players(0),cash:players(cfg.cash).map((v,i)=>v+(cfg.adv?.[i]||0)),
  owner:board(-1),level:board(0),mortgage:board(0),used:{wind:[],news:[]},edits:0,offers:0}
}
function valid(value,msg='本次操作不可用'){
 if(!value)throw Error(msg)
}
const inRange=(i,len)=>Number.isInteger(i)&&i>=0&&i<len
const label=i=>lots[i].name
const player=p=>(p+1)+' 号'
const detail=(m,t)=>{m.note+=(m.note?' · ':'')+t}
const pay=(s,i,v)=>{s.cash[i]+=v}
const canSpend=(s,p,amt)=>{valid(s.cash[p]>=amt,'余额不足')}
const survivors=s=>s.b.map((_,p)=>p).filter(p=>!s.out.includes(p))
function champion(s){
 const left=survivors(s)
 if(left.length===1)return {winner:left[0],reason:'最后一家在营',call:'独占云湾'}
}
function advance(s,p,next){
 const win=champion(s)
 if(win)return win
 s.doubles=0;s.phase='roll';s.edits=s.offers=0
 s.turn=next(s,p)
 if(s.turn<=p){
  if(s.rounds&&s.round>=s.rounds){
   const ranked=survivors(s).sort((a,b)=>net(s,b)-net(s,a)),value=net(s,ranked[0])
   const winners=ranked.filter(i=>net(s,i)===value)
   return {winner:winners.length===1?winners[0]:-1,reason:s.round+' 轮结算 · '+(winners.length>1?'并列第一':'净资产 '+value),call:winners.length===1?'财富之冠':''}
  }
  s.round++
 }
}
function finish(s,m,next){
 if(s.doubles&&!s.jail[s.turn]&&!s.out.includes(s.turn)){
  s.phase='roll';s.edits=s.offers=0;detail(m,'双骰同点，再掷');return
 }
 return advance(s,s.turn,next)
}
function detain(s,m){
 const p=s.turn
 s.jail[p]=1;s.b[p]=8;s.doubles=0;m.route.push(8);m.call='拘留'
 detail(m,'送往拘留所')
}
function bill(s,m,loss,creditor=-1){
 const p=s.turn
 if(creditor>=0)pay(s,creditor,Math.min(loss,s.cash[p]))
 pay(s,p,-loss)
 if(s.cash[p]<0){
  s.phase='debt';s.debt={creditor,due:-s.cash[p]}
  detail(m,'缺口 '+s.debt.due);m.call='清偿'
 }
}
function travel(s,m,steps){
 const p=s.turn
 for(let i=0;i<Math.abs(steps);i++){
  s.b[p]=(s.b[p]+lots.length+Math.sign(steps))%lots.length
  m.route.push(s.b[p])
  if(!s.b[p]&&steps>0){pay(s,p,200);detail(m,'启航 +200')}
 }
}
function land(s,a,m,next,random){
 const p=s.turn,i=s.b[p],l=lots[i],o=s.owner[i]
 if(l.type!=='detain')detail(m,l.name)
 if(l.cost){
  if(o<0){
   s.phase='buy';detail(m,'地价 '+l.cost)
   return
  }
  if(o!==p){
   const sum=charge(s,i)
   if(sum){detail(m,'付给 '+player(o)+' 租金 '+sum);m.call='收租';m.rent=sum;m.payee=o;bill(s,m,sum,o)}
   else detail(m,'抵押中，免租')
  }else detail(m,'自有地块')
 }else if(l.type==='detain')detain(s,m)
 else if(l.type==='tax'){
  const tax=i===15?100:75
  bill(s,m,tax);detail(m,'缴税 '+tax);m.call='缴税'
 }else if(packs[l.type]){
  const deck=l.type,cards=packs[deck],used=s.used[deck]
  if(used.length===cards.length)used.length=0
  const rest=cards.map((_,n)=>n).filter(n=>!used.includes(n))
  const card=random?rest[random(rest.length)]:a.card??rest[0]
  valid(rest.includes(card),'本轮这张卡已经抽过了')
  used.push(card);m.card=card;m.deck=deck
  const [title,text,effect]=cards[card]
  detail(m,title+' · '+text);m.call=title
  if(effect==='jail')detain(s,m)
  else if(effect==='pass')s.passes[p]++
  else if(effect==='start'){s.b[p]=0;m.route.push(0);pay(s,p,200)}
  else if(effect==='ahead'||effect==='back'){
   travel(s,m,effect==='ahead'?3:-3)
   return land(s,a,m,next,random)
  }else if(effect==='repair'){
   const fee=owns(s,p).reduce((k,j)=>k+(s.level[j]===5?100:25*s.level[j]),0)
   bill(s,m,fee);detail(m,'合计 '+fee)
  }else if(effect<0)bill(s,m,-effect)
  else pay(s,p,effect)
 }
 if(s.phase!=='debt')return finish(s,m,next)
}
function roll(s,a,m,next,random){
 const [x,y]=s.dice,p=s.turn,pair=x===y
 m.route=[];m.note='掷出 '+x+' + '+y
 if(s.jail[p]){
  s.doubles=0
  if(pair){s.jail[p]=0;detail(m,'同点出所')}
  else if(s.jail[p]<3){s.jail[p]++;detail(m,'留在拘留所');return finish(s,m,next)}
  else{
   s.jail[p]=0;detail(m,'第三次缴费 50 出所');bill(s,m,50)
   if(s.phase==='debt'){s.debt.steps=x+y;return}
  }
 }else{
  s.doubles=pair?s.doubles+1:0
  if(s.doubles===3){detail(m,'连续三次同点');detain(s,m);return finish(s,m,next)}
 }
 travel(s,m,x+y)
 return land(s,a,m,next,random)
}
const commands=['build','sell','mortgage','redeem']
export const fees=(s,i)=>({
 build:-lots[i].build,sell:lots[i].build/2,mortgage:lots[i].cost/2,redeem:-Math.ceil(lots[i].cost*55/100)
})
const actionNames={build:'建造',sell:'出售建筑',mortgage:'抵押',redeem:'赎回'}
export function canManage(s,p,i,op){
 const l=lots[i]
 if(!inRange(i,lots.length)||s.owner[i]!==p||!commands.includes(op)||s.turn!==p)return false
 if(!['roll','debt','buy'].includes(s.phase)||s.phase!=='debt'&&s.edits>=36)return false
 const value=fees(s,i)[op]
 if(value<0&&(s.phase!=='roll'||s.cash[p]+value<0))return false
 const group=groups[l.g],level=s.level[i]
 if(op==='redeem')return !!s.mortgage[i]
 if(op==='mortgage')return !s.mortgage[i]&&!group.some(j=>s.level[j])
 if(!l.build)return false
 if(op==='sell')return level>0&&group.every(j=>s.level[j]<=level)
 return level<5&&complete(s,i)&&group.every(j=>s.level[j]>=level)
}
function manage(s,a,m,next,random){
 const i=a.lot,p=s.turn,op=a.op
 valid(canManage(s,p,i,op),'请检查余额、抵押状态和街区均衡建造条件')
 const value=fees(s,i)[op]
 if(op==='redeem'||op==='mortgage')s.mortgage[i]=Number(op==='mortgage')
 else s.level[i]+=op==='build'?1:-1
 s.edits++
 pay(s,p,value);m.lot=i;m.call=op==='build'&&s.level[i]===5?'酒店落成':actionNames[op]
 m.note=label(i)+' · '+m.call+' '+(value>0?'+':'')+value
 if(s.debt){
  const debt=s.debt
  if(debt.creditor>=0)pay(s,debt.creditor,Math.min(debt.due,value))
  debt.due=Math.max(0,-s.cash[p])
  if(!debt.due){
   delete s.debt;s.phase='roll';detail(m,'已结清')
   if(debt.steps){
    m.route=[];travel(s,m,debt.steps)
    return land(s,a,m,next,random)
   }
   return finish(s,m,next)
  }
 }
}
export const tradable=(s,p,i)=>i===-1||inRange(i,lots.length)&&s.owner[i]===p&&!s.mortgage[i]&&groups[lots[i].g].every(j=>!s.level[j])
function offer(s,a,m){
 const {give,want,other,amount}=a,p=s.turn
 valid(inRange(other,s.players)&&p!==other&&!s.out.includes(other)&&s.offers<3,'请选择可交易的对手，每轮最多提议三次')
 valid(tradable(s,p,give)&&tradable(s,other,want)&&Number.isSafeInteger(amount),'只能交易未抵押且同组没有建筑的地块')
 valid((give>=0||amount>0)&&(want>=0||amount<0),'交易双方都需提供地块或现金')
 canSpend(s,p,amount);canSpend(s,other,-amount)
 const deal={give,want,other,amount}
 s.offer={...deal,from:p};s.offers++;s.turn=other;s.phase='trade'
 Object.assign(m,deal)
 m.note='向 '+player(other)+' 提议 · '+describeOffer(s.offer)
}
export function describeOffer(t){
 const list=(i,v)=>[i>=0?label(i):'',v>0?'现金 '+v:''].filter(Boolean).join(' + ')
 return list(t.give,t.amount)+' 换 '+list(t.want,-t.amount)
}
function reply(s,a,m){
 const t=s.offer
 valid(a.op==='accept'||a.op==='decline','请回应本次交易')
 if(a.op==='accept'){
  if(t.give>=0)s.owner[t.give]=t.other
  if(t.want>=0)s.owner[t.want]=t.from
  pay(s,t.from,-t.amount);pay(s,t.other,t.amount)
  m.call='成交'
 }
 m.note=(a.op==='accept'?'同意':'拒绝')+'交易 · '+describeOffer(t)
 delete s.offer;s.turn=t.from;s.phase='roll'
}
function auctionStep(s,m,next,keep=false){
 const q=s.auction,active=survivors(s).filter(p=>!q.passed.includes(p)&&p!==q.lead&&s.cash[p]>q.price)
 if(active.length){
  if(keep&&active.includes(s.turn))return
  do s.turn=next(s,s.turn);while(!active.includes(s.turn))
  return
 }
 if(q.lead!==-1){
  s.owner[q.lot]=q.lead;pay(s,q.lead,-q.price);m.call='落槌'
  detail(m,player(q.lead)+' 以 '+q.price+' 拍得'+label(q.lot))
 }else detail(m,'无人竞价，流拍')
 delete s.auction;s.turn=q.from
 return finish(s,m,next)
}
function auction(s,a,m,next){
 const p=s.turn,q=s.auction
 valid(['bid','fold'].includes(a.op),'请出价或退出竞拍')
 if(a.op==='bid'){
  valid(Number.isSafeInteger(a.price)&&a.price>q.price,'请报出更高的整数价格')
  canSpend(s,p,a.price)
  q.price=m.price=a.price;q.lead=p
  m.note=label(q.lot)+' · 出价 '+q.price
 }else{q.passed.push(p);m.note=label(q.lot)+' · 退出竞拍'}
 return auctionStep(s,m,next)
}
function buy(s,a,m,next){
 const p=s.turn,i=s.b[p],l=lots[i]
 valid(['buy','auction'].includes(a.op),'请购买或发起拍卖')
 if(a.op==='buy'){
  canSpend(s,p,l.cost);s.owner[i]=p;pay(s,p,-l.cost)
  m.note='买入'+l.name+' · '+l.cost;m.call=complete(s,i)?'集齐街区':'购入'
  return finish(s,m,next)
 }
 s.phase='auction';s.auction={lot:i,price:0,lead:-1,from:p,passed:[]}
 m.note=l.name+' · 公开拍卖';m.call='开拍'
 return auctionStep(s,m,next)
}
// Debt is paid as funds are raised. A creditor takes residual deeds on
// insolvency. An ordinary departure returns the portfolio to the bank.
export function leaveEstate(s,p,m,next){
 const debt=s.debt,c=debt&&s.turn===p&&m.op==='bankrupt'?debt.creditor:-1
 for(const i of owns(s,p)){
  s.owner[i]=c
  if(c>=0)pay(s,c,s.level[i]*lots[i].build/2)
  else s.mortgage[i]=0
  s.level[i]=0
 }
 s.cash[p]=s.passes[p]=s.jail[p]=0;s.out.push(p)
 if(c>=0)detail(m,player(c)+' 接收剩余地契')
 if(debt?.creditor===p)debt.creditor=-1
 const win=champion(s)
 if(win)return win
 if(s.auction){
  if(s.auction.lead===p){s.auction.lead=-1;s.auction.price=0}
  if(s.auction.from===p)s.doubles=0
  return auctionStep(s,m,next,true)
 }
 if(s.offer){
  if(s.offer.other!==p&&s.offer.from!==p)return
  s.turn=s.offer.from;delete s.offer;s.phase='roll'
 }
 if(s.turn!==p)return
 delete s.debt
 return advance(s,p,next)
}
export function playEstate(s,a,m,next,random){
 const p=s.turn
 if(s.phase==='auction')return auction(s,a,m,next)
 if(s.phase==='trade')return reply(s,a,m)
 if(commands.includes(a.op))return manage(s,a,m,next,random)
 if(s.phase==='buy')return buy(s,a,m,next)
 if(s.phase==='debt'){
  valid(a.op==='bankrupt','请筹款结清欠款或宣告破产')
  m.note='未能清偿 '+s.debt.due+'，宣告破产';m.call='破产'
  return leaveEstate(s,p,m,next)
 }
 valid(s.phase==='roll')
 if(a.op==='propose')return offer(s,a,m)
 if(a.op==='bail'||a.op==='escape'){
  valid(s.jail[p],'当前无需出所')
  if(a.op==='bail'){canSpend(s,p,50);pay(s,p,-50);m.note='支付 50 出所'}
  else{valid(s.passes[p]>0,'没有出所卡');s.passes[p]--;m.note='使用出所卡'}
  s.jail[p]=0;return
 }
 valid(a.op==='roll','请先掷骰')
 return roll(s,a,m,next,random)
}
