import {$,$$,ui,val,esc,btn,disabled,dialog,close,confirmIt,label,toast} from './shared.js'
import {side} from './rules.js'
import {isDice,playDice,diceAction} from './dice.js'
import {sorties} from './flight.js'
import {lots,ribbons,groups,charge,districts,net,owns,canManage,fees,housing,tradable,describeOffer,packs} from './estate.js'
import {diceFaces,estateAction} from './travel-view.js'

export function turnLine(s,cfg,me){
 const who=s.turn===me?'你':side(cfg,s.turn)
 if(s.kind==='flight')return s.phase==='roll'?(s.chain?who+'再掷一次':'轮到'+who+'掷骰'):(s.turn===me?'请选择飞机':who+'选飞机')+' · '+s.dice[0]+' 点'
 return (s.turn===me?'轮到你':who)+' · '+estateAction(s)
}
const action=(op,title,primary=false,off=false)=>btn('tripDo',title,(primary?'primary ':'')+'compact','',val(op)+disabled(off))
const dieSelect=i=>`<select aria-label="第 ${i+1} 枚骰子" class="chooseDie"><option value="0">随机</option>${[1,2,3,4,5,6].map(v=>`<option value="${v}">${v} 点</option>`).join('')}</select>`
const control=(cmd,title,v,primary=false)=>btn('trip'+cmd,title,(primary?'primary ':'')+'compact','',val(v))
const roll=(s,sand)=>`<div class="rollBox">${sand?dieSelect(0)+(s.kind==='estate'?dieSelect(1):''):''}
 ${btn('tripRoll',sand?'模拟掷骰':s.kind==='flight'&&s.chain||s.kind==='estate'&&s.doubles?'再掷一次':'掷骰子','primary rollIt','')}</div>`
function pilot(s,can,sand){
 if(!can)return ''
 if(s.phase==='roll')return roll(s,sand)
 const choices=sorties(s).filter(a=>!a.group)
 return `<div class="pilot">${choices.map(({plane:i})=>control('Plane',(i+1)+' 号'+(s.b[s.turn*4+i]<0?'起飞':'前进'),i,true)).join('')}</div>`
}
const quote=q=>q.price?`${q.price} 领拍`:'底价 1'
function mayor(s,cfg,can,sand,end,me){
 let text='',choices=''
 const p=s.turn,i=s.b[p],money=s.cash[p],jail=s.jail[p]
 if(end)return `<div class="netTable">${s.b.map((_,j)=>j).sort((a,b)=>net(s,b)-net(s,a)).map(j=>`<span>${label(cfg,j)}　${s.out.includes(j)?'已出局':net(s,j)}</span>`).join('')}</div>`+control('Assets','查看资产',me)
 if(s.phase==='roll'){
  if(jail){
   text='拘留第 '+jail+' 次 · 掷出同点出所，第三次失败须交 50'
   choices=action('bail','付 50 出所',false,money<50)+(s.passes[p]?action('escape','用出所卡'):'')
  }
  if(can)choices+=roll(s,sand)
 }else if(s.phase==='buy'){
  text=lots[i].name+' · 地价 '+lots[i].cost+' · 现金 '+money
  choices=action('buy','买入 '+lots[i].cost,true,money<lots[i].cost)+action('auction','公开拍卖')
 }else if(s.phase==='auction'){
  const q=s.auction
  text=lots[q.lot].name+' · '+(q.lead>=0?side(cfg,q.lead)+' ':'')+quote(q)+' · 余额 '+money
  choices=`<div class="auctionControls"><input type="number" id="bidAmount" aria-label="出价金额" inputmode="numeric" min="${q.price+1}" max="${money}" step="1" value="${Math.min(q.price+10,money)}">${control('Bid','出价','',true)}${action('fold','退出竞拍')}</div>`
 }else if(s.phase==='trade'){
  text=side(cfg,s.offer.from)+' 用 '+describeOffer(s.offer)
  choices=action('accept','同意交易',true)+action('decline','拒绝')
 }else if(s.phase==='debt'){
  text='尚欠'+(s.debt.creditor<0?'银行':side(cfg,s.debt.creditor))+' '+s.debt.due
  choices=control('Assets','筹款还债',p,true)+action('bankrupt','宣告破产')
 }
 return `${text?`<b class="tradeLine">${text}</b>`:''}<div class="tripActions">${can?choices:''}
  ${s.phase!=='debt'||!can?control('Assets','资产',me):''}
  ${can&&s.phase==='roll'&&s.offers<3?control('Trade','交易',''):''}</div>`
}
export function travelControls(s,cfg,me,last,sand=false,end=false){
 if(!isDice(s.kind))return ''
 const can=(!end&&s.phase!=='done'&&(sand||me===s.turn)),plane=s.kind==='flight'
 const hand=s.dice.length?diceFaces(s.dice):''
 return `<section class="tripPanel ${s.kind}Panel">
  <div class="tripNow">${plane?hand:''}<span>${end?plane?'抵达终点':'净资产结算':turnLine(s,cfg,me)}</span>${!plane?`<small>第 ${s.round} 轮</small>`:''}</div>
  ${plane?pilot(s,can,sand):mayor(s,cfg,can,sand,end,me)}
  ${last?`<div class="tripEvent">${label(cfg,last.p)}　${esc(last.note)}</div>`:''}
 </section>`
}
const fact=(name,value)=>`<div class="deedRow"><span>${name}</span><b>${value}</b></div>`
const deedButtons=(s,i,can)=>{
 if(!can)return ''
 const money=fees(s,i)
 return Object.entries({build:'建造',sell:'出售建筑',mortgage:'抵押',redeem:'赎回'}).map(([op,title])=>canManage(s,s.turn,i,op)?control('Manage',title+' '+(money[op]>0?'+':'')+money[op],i+'-'+op,op==='build'):'').join('')
}
function deed(s,cfg,i,can){
 const l=lots[i],o=s.owner[i]
 let info=''
 if(!l.cost){
  const cards=packs[l.type]
  const rules={start:'经过或停在启航都领 200。沿箭头方向绕城前进。',tax:'向银行缴纳 '+(i===15?100:75)+'。',cell:'路过或正常到达不受影响。被送来后要掷出同点、付 50 或使用出所卡离开。',rest:'在岛上休息，不收取费用。',detain:'移至拘留所，不经过启航，本次连掷结束。'}
  info=cards?`<p class="hint">每轮不重复抽取，剩余 ${cards.length-s.used[l.type].length||cards.length} 张。</p>${cards.map(([name,t])=>fact(name,t)).join('')}`:`<p class="hint">${rules[l.type]}</p>`
 }else{
  const area=groups[l.g],f=fees(s,i)
  info=`<div class="deedBand" style="--district:${ribbons[l.g]}">${districts[l.g]}</div>
  ${fact('产权',o<0?'待购':label(cfg,o)+'　'+(s.mortgage[i]?'已抵押':l.build?housing(s.level[i]):'车站'))}
  ${fact('地价 / 当前租金',l.cost+' / '+(o<0?'—':charge(s,i)))}
  ${fact('抵押 / 赎回',f.mortgage+' / '+(-f.redeem))}
  ${l.build?fact('每级建造 / 卖回',l.build+' / '+(-f.build/2)):''}
  ${fact('基础租金 / 集齐',l.rent+' / '+(l.g===8?75:l.rent*2))}
  ${l.build?`<div class="rentScale">${[1,2,3,4,5].map(level=>`<span>${level===5?'酒店':level+' 栋'}<b>${Math.round(l.rent*[0,5,14,25,32,40][level])}</b></span>`).join('')}</div>`:''}
  <div class="tripActions">${area.map(j=>control('Lot',lots[j].name+(s.owner[j]===-1?'':' · '+(s.owner[j]+1)+' 号'),j,j===i)).join('')}</div>
  <p class="hint">${l.build?'集齐同色街区并解除抵押后，掷骰前可均衡建造。各地建筑相差不超过一级，全部出售后方可抵押。':'拥有两站时租金升至 75，抵押一站时另一站恢复基础租金。'}</p>
  <div class="tripActions">${deedButtons(s,i,can)}${control('Assets','全部资产',o>=0?o:s.turn)}</div>`
 }
 dialog('travel',l.name,`<div class="deed">${info}</div>`)
}
function assets(s,cfg,who,can){
 const p=who<0?s.turn:who,portfolio=owns(s,p)
 const cards=portfolio.map(i=>`<article class="assetItem" style="--district:${ribbons[lots[i].g]}">
  ${control('Lot',lots[i].name,i)}
  <small>${s.mortgage[i]?'已抵押':(lots[i].build?housing(s.level[i]):'车站')+' · 租 '+charge(s,i)}</small>
  <div class="tripActions">${deedButtons(s,i,can)}</div>
 </article>`).join('')
 dialog('travel','资产总览',`<div class="tripActions assetTabs">${s.b.map((_,j)=>control('Assets',label(cfg,j),j,j===p)).join('')}</div>
  ${fact('现金 / 净资产',s.cash[p]+' / '+net(s,p))}
  ${fact('地契 / 出所卡',portfolio.length+' / '+s.passes[p])}
  <p class="hint">${s.out.includes(p)?'本席已出局。':s.debt&&p===s.turn?'出售建筑或抵押地块筹款，足额后自动结清。':'点击街名查看租金。掷骰前可建造、抵押、赎回或出售建筑。'}</p>
  <div class="assetList">${cards||'<p class="hint">暂未持有地契。</p>'}</div>`)
}
function trade(s,cfg,partner){
 const p=s.turn,players=s.b.map((_,i)=>i).filter(i=>i!==p&&!s.out.includes(i))
 const other=players.includes(partner)?partner:players[0]
 const market=(j,id)=>{
  const items=owns(s,j).filter(i=>tradable(s,j,i))
  return `<select id="${id}" aria-label="${id==='give'?'交出地契':'换入地契'}"><option value="-1">不选地契</option>${items.map(i=>`<option value="${i}">${lots[i].name} · ${lots[i].cost}</option>`).join('')}</select>`
 }
 dialog('travel','发起交易',`<div class="tripActions">${players.map(j=>control('Trade',label(cfg,j),j,j===other)).join('')}</div>
 <div class="dealForm">${fact('我交出',market(p,'give'))}${fact('我换入',market(other,'want'))}
 ${fact('现金差额','<select id="direction" aria-label="付款方"><option value="1">我付</option><option value="-1">我收</option></select><input id="amount" aria-label="现金差额" type="number" inputmode="numeric" value="0" min="0" step="1">')}</div>
 <p class="hint">我有 ${s.cash[p]}，对方有 ${s.cash[other]}。双方都需提供地契或现金。仅未抵押、同色街区无建筑的地契可交易。</p>
 ${btn('tripOffer','发送给'+side(cfg,other),'primary wide','',val(other))}`)
}

export async function travelAction(a,x,put){
 const q=ui.sand,v=ui.review,r=q?.r||v?.game||ui.r
 const s=q?q.states[q.i]:v?v.states[v.i]:ui.r?.s
 if(!s||!isDice(s.kind))return
 const can=s.phase!=='done'&&(q||!v&&r.status==='playing'&&r.me===s.turn&&!ui.pending)
 const send=m=>{
  if(ui.modal)close()
  if(q){
   const fixed=m.dice||[]
   let i=0
   // Only the sandbox reads these selects. Live clients never send outcomes.
   const rand=n=>(fixed[i++]||Math.floor(Math.random()*n)+1)-1
   const {dice,...input}=m
   return put(diceAction(playDice(s,input,rand).m))
  }
  return put(m)
 }
 if(a==='tripLot')return deed(s,r.cfg,+x,can)
 if(a==='tripAssets')return assets(s,r.cfg,+x,can)
 if(!can)return
 if(a==='tripRoll'){
  const roll={op:'roll'}
  if(q)roll.dice=$$('#sandbox .chooseDie').map(el=>+el.value)
  return send(roll)
 }
 if(a==='tripPlane'){
  const all=sorties(s).filter(t=>t.plane===+x)
  if(all.length===1)return send(all[0])
  if(all.length>1)return dialog('travel','叠机出发',`<p class="hint">可让一架单独行动，或将同格的飞机一起前移。</p><div class="tripActions">${control('Fly','单架前进',x)}${control('Fleet','编队前进',x,true)}</div>`)
  return
 }
 if(a==='tripFleet'||a==='tripFly')return send({op:'fly',plane:+x,group:a==='tripFleet'})
 if(a==='tripDo'){
  if(x==='bankrupt')return confirmIt('确认破产','破产后退出本局，剩余地契按债务规则结算。',()=>send({op:x}),'确认破产',true)
  return send({op:x})
 }
 if(a==='tripBid'){
  const b=$('#bidAmount')
  if(!b.value||!b.checkValidity())return toast('请在 '+b.min+' 至 '+b.max+' 之间输入整数')
  return send({op:'bid',price:+b.value})
 }
 if(a==='tripManage'){
  const [i,op]=x.split('-')
  const portfolio=!!$('.assetList'),actor=s.turn
  await send({op,lot:+i})
  const current=q?q.states[q.i]:ui.r?.s
  if(!current||current.turn!==actor||current.phase!==s.phase||ui.modal)return
  if(q?ui.sand!==q:ui.r?.status!=='playing'||ui.r?.game!==r.game)return
  if(current.phase==='debt'||portfolio)assets(current,r.cfg,actor,true)
  else deed(current,r.cfg,+i,true)
  return
 }
 if(a==='tripTrade')return trade(s,r.cfg,x===''?-1:+x)
 if(a==='tripOffer'){
  if(!$('#amount').checkValidity())return toast('请输入非负整数金额')
  const m={op:'propose',other:+x,give:+$('#give').value,want:+$('#want').value,amount:+$('#direction').value*Number($('#amount').value)}
  playDice(s,m)
  return send(m)
 }
}
