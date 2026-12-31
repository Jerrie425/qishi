import {isDice,colors,dye,diceSide,diceStart,playDice,retireDice,diceAction,canRetract} from './dice.js'
import {armyStart,playArmy,retireArmy,forces,uniforms} from './army.js'
import {playGrid,handicap,area,cluster} from './grid.js'
import {westStart,playWest,chessKey,westState,matePotential} from './west.js'
import {branches,starStart,playStar,retire,shade} from './star.js'
import {Chess} from 'chess.js'
export const names={xiangqi:'象棋',gobang:'五子棋',go:'围棋',chess:'国际象棋',star:'跳棋',army:'军棋',flight:'飞行棋',estate:'大富翁'}
export const games=['xiangqi','gobang','go','chess','star','army','flight','estate']
export const seatLabels=['珊瑚红','琥珀黄','青柠绿','海洋蓝','薄荷青','玫瑰粉']
export const side=(cfg,p)=>p<0?'观战':isDice(cfg.kind)?diceSide(cfg,p):cfg.kind==='army'?forces[p]:cfg.kind==='star'?seatLabels[branches[cfg.count][p]]:cfg.kind==='chess'?['白方','黑方'][p]:['黑方','白方'][p]
export const tint=(cfg,p)=>isDice(cfg.kind)?colors[dye(cfg.kind,cfg.count,p)]:cfg.kind==='army'?uniforms[p]:cfg.kind==='star'?shade[branches[cfg.count][p]]:(cfg.kind==='chess'?p===0:p===1)?'#fff5d8':'#15212c'
export const clockDefaults=kind=>isDice(kind)?{total:0,step:0,inc:0}:({total:kind==='go'?1800:kind==='gobang'?300:600,step:kind==='go'?90:60,inc:kind==='star'?0:3})
export function defaults(kind){
 const count=2
 return {kind,count,...(kind==='flight'?{launch:6}:kind==='estate'?{cash:1500,rounds:0}:{}),n:{go:19,gobang:15,star:0,chess:8,army:0}[kind],hostSeat:0,clocks:Array.from({length:6},()=>clockDefaults(kind)),separate:false,watch:false,byTime:true,byPiece:true,remove:[],adv:[0,0,0,0,0,0],komi:7.5,hc:0,exact:false,bridge:false,openArmy:false}
}
function valid(value,msg='房间参数不正确'){
 if(!value)throw Error(msg)
}
const inRange=(v,max)=>Number.isInteger(v)&&v>=0&&v<=max
export function validate(cfg){
 valid(cfg&&games.slice(1).includes(cfg.kind),'请选择棋种')
 const kind=cfg.kind,count=kind==='star'||kind==='army'||isDice(kind)?cfg.count:2
 if(isDice(kind))valid(Number.isInteger(count)&&count>=2&&count<=(kind==='flight'?4:6),'请检查对局人数')
 else valid(Number.isInteger(count)&&!!branches[count],'请选择 2、3、4 或 6 人')
 if(kind==='army')valid([2,4].includes(count),'军棋可选二人或四人')
 const d=defaults(kind)
 d.count=count
 valid(cfg.hostSeat===-1||inRange(cfg.hostSeat,count-1),'执棋方不正确')
 d.hostSeat=cfg.hostSeat
 for(const k of ['separate','byTime','byPiece','watch'])d[k]=cfg[k]===true
 valid(Array.isArray(cfg.clocks))
 d.clocks=Array.from({length:count},(_,i)=>{
  const t=cfg.clocks[d.separate?i:0]
  valid(t&&inRange(t.total,86400)&&inRange(t.step,3600)&&inRange(t.inc,600),'请检查对局用时')
  return {total:t.total,step:t.step,inc:t.inc}
 })
 if(isDice(kind)){
  if(kind==='flight'){
   valid([4,5,6].includes(cfg.launch),'起飞点数有误');d.launch=cfg.launch
  }else{
   valid([1000,1500,2000].includes(cfg.cash)&&[0,20,40].includes(cfg.rounds),'起始资金或轮数有误')
   d.cash=cfg.cash;d.rounds=cfg.rounds
  }
  d.adv=d.clocks.map((_,p)=>{
   const a=cfg.adv?.[p]??0
   valid(inRange(a,kind==='flight'?3:500),'请检查各方初始优势')
   return a
  })
 }else if(kind==='chess'){
  valid(Array.isArray(cfg.remove)&&cfg.remove.length<=30&&new Set(cfg.remove).size===cfg.remove.length)
  d.remove=cfg.remove.slice()
 }else if(kind==='army'){
  d.openArmy=cfg.openArmy===true
  d.adv=d.clocks.map((_,p)=>{const a=cfg.adv?.[p]??0;valid(inRange(a,3),'军棋让子限 0 至 3 枚排长');return a})
 }else if(kind==='star'){
  d.bridge=cfg.bridge===true
  d.adv=d.clocks.map((_,p)=>{
   const a=cfg.adv?.[p]??0
   valid(inRange(a,5),'让子只能选 0 至 5 枚')
   return a
  })
 }else{
  valid((kind==='go'?[9,13,19]:[13,15,19]).includes(cfg.n),'请选择棋盘大小')
  d.n=cfg.n
  valid(inRange(cfg.hc,kind==='go'?9:4),'请检查让子数')
  d.hc=cfg.hc
  if(kind==='go'){
   valid(inRange(cfg.komi*2,31)&&typeof cfg.komi==='number','贴目请按半目设置')
   d.komi=cfg.komi
  }else d.exact=cfg.exact===true
 }
 initial(d)
 return d
}
export function initial(cfg){
 const {kind,n,hc}=cfg
 if(isDice(kind))return diceStart(cfg)
 if(kind==='army')return armyStart(cfg)
 if(kind==='star')return starStart(cfg)
 if(kind==='chess')return westStart(cfg.remove)
 const b=Array(n*n).fill(0)
 for(const i of handicap(n,hc))b[i]=1
 return {kind,n,b,turn:hc?1:0,players:2,...(kind==='go'?{komi:cfg.komi,taken:[0,0],passes:0,scoring:false}:{exact:cfg.exact})}
}
export const key=s=>isDice(s.kind)?s.turn+':'+s.rolls+':'+s.phase:s.kind==='chess'?chessKey(s.fen):s.kind==='go'?s.b.join(''):s.turn+':'+s.b.join('')
export function play(s,m,keys=[key(s)]){
 if(!m||typeof m!=='object')throw Error('无法识别落子')
 if(isDice(s.kind))return playDice(s,m)
 if(s.scoring)throw Error('请先处理数子')
 if(s.kind==='chess')return playWest(s,m,keys)
 if(s.kind==='army')return playArmy(s,m)
 if(s.kind==='star')return playStar(s,m)
 return playGrid(s,m,s.kind==='go'?new Set(keys):null)
}
export function after(s,m){
 if(isDice(s.kind))return (m.op==='retire'?retireDice(s,m.p,m.reason):playDice(s,m)).s
 if(s.kind==='chess'){
  const t=westState(new Chess(m.fen,{skipValidation:true}))
  if(m.claim)t.claim=m.claim
  return t
 }
 if(s.kind==='army')return (m.op==='retire'?retireArmy(s,m.p,m.note):playArmy(s,m)).s
 if(m.op==='retire')return retire(s,m.p,m.note).s
 if(s.kind==='star')return playStar(s,m).s
 if(m.op==='pass')return {...s,turn:1-m.p,passes:m.reopen?0:s.passes+1,scoring:!m.reopen&&s.passes>=1}
 const next={...s,turn:1-m.p,b:s.b.slice(),passes:0}
 next.b[m.to]=m.p+1
 if(s.kind==='go'){
  next.taken=s.taken.slice();next.taken[m.p]+=m.cap.length
  for(const t of m.cap)next.b[t]=0
 }
 return next
}
export function rebuild(cfg,moves){
 const states=[initial(cfg)]
 for(const m of moves)states.push(after(states.at(-1),m))
 return states
}
export function markDead(s,old,to){
 if(!s.scoring||!Number.isInteger(to)||!s.b[to])throw Error('请点选盘上的棋子')
 const {items}=cluster(s.b,s.n,to),mark=new Set(old)
 if(mark.has(to))items.forEach(i=>mark.delete(i));else items.forEach(i=>mark.add(i))
 return [...mark].sort((a,b)=>a-b)
}
export function scored(s,dead){
 const details=area(s,dead),winner=details.diff===0?-1:details.diff>0?0:1
 return {winner,reason:winner===-1?'数子和棋':'数子胜 '+Math.abs(details.diff)+' 目',details,call:winner===-1?'':'山河定局'}
}
export function timeout(s){
 if(s.kind==='chess'&&!matePotential(s,1-s.turn))return {winner:-1,reason:'超时，另一方无将死子力'}
 return {winner:1-s.turn,reason:'超时'}
}
export function rotate(cfg){
 const d=structuredClone(cfg),shift=a=>[a.at(-1),...a.slice(0,-1)]
 if(d.byTime)d.clocks=shift(d.clocks)
 if(d.kind==='army')delete d.layouts
 if(d.byPiece&&['star','army','flight','estate'].includes(d.kind))d.adv=shift(d.adv)
 if(d.byPiece&&d.kind==='chess')d.remove=d.remove.map(i=>i^56)
 // A Go/Gomoku handicap requires the giver to play white. Keep the two
 // players' roles on a personal handicap rematch, otherwise swap normally.
 const same=(d.kind==='go'||d.kind==='gobang')&&d.hc>0&&d.byPiece
 if(same&&d.byTime)d.clocks=structuredClone(cfg.clocks)
 initial(d)
 return {cfg:d,same}
}
export const actionOf=m=>m.op&&m.op!=='pass'&&m.op!=='retire'?diceAction(m):m.op==='pass'?{op:'pass'}:{to:m.to,...(m.from==null?{}:{from:m.from}),...(m.path?{path:m.path}:{}),...(m.promo?{promo:m.promo}:{})}
export const shorthand=m=>m.op&&m.op!=='pass'?JSON.stringify(diceAction(m)):m.op==='pass'?'pass':[m.from??'',m.to,m.promo||''].join(':')
// Once a player is out, their seat is free to join another table. Rewind
// must never cross that boundary, including captures and immobilization.
export function undoCount(moves,p,kind){
 const start=moves.findLastIndex(m=>m.p===p)
 if(start<0||isDice(kind)&&!canRetract(moves,p))return 0
 for(let i=start;i<moves.length;i++){
  if(moves[i].op==='retire'||moves[i].eliminated?.length)return 0
 }
 return moves.length-start
}
// A recorded ending may have no line or list of winners (withdrawal,
// agreed draw, timeout, or the move limit). It still terminates the line.
export function finalPosition(g,ply){
 if(ply!==g.moves.length||!g.result)return false
 const k=g.cfg.kind,r=g.result
 // Resignation or disconnection can end scoring without an agreed count.
 if(k==='go'&&g.s?.scoring)return true
 return k==='army'||k==='star'||isDice(k)||!!(r.lines||r.details||r.winners)||
  ['逼和','子力不足','五次重复','75 回合规则','满盘和棋'].includes(r.reason)
}
export const protectedSeat=(s,i)=>s.out?.includes(i)===true
export function summary(d){
 if(d.kind==='flight')return d.count+' 人 · '+(d.launch===6?'6':d.launch+'–6')+' 点起飞'
 if(d.kind==='estate')return d.count+' 人 · '+d.cash+' 起步 · '+(d.rounds?d.rounds+' 轮':'不限轮')
 if(d.kind==='chess')return d.remove.length?'让 '+d.remove.length+' 枚棋子':'标准开局'
 if(d.kind==='army')return (d.count===4?'四人对家':'二人对战')+' · '+(d.openArmy?'明棋':'暗棋')
 if(d.kind==='star')return d.count+' 人 · '+(d.bridge?'等距跳':'相邻跳')+(d.adv.some(Boolean)?' · 让子':'')
 return d.n+' 路 · '+(d.kind==='go'?'贴 '+d.komi+' 目':d.exact?'正好五子':'自由连五')+(d.hc?' · 让 '+d.hc+' 子':'')
}

export const didWin=(r,p)=>r.winner===p||r.winners?.includes(p)===true
