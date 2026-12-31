import {travelControls,turnLine} from './travel-controls.js'
import {isDice} from './dice.js'
import {landed} from './flight.js'
import QRCode from 'qrcode'
import {cursor,updated,actionSettled} from '../room-updates.js'
import {noteSeatActivity} from '../room-creation.js'
import {shareBase} from '../invite.js'
import {$,$$,ui,btn,tool,val,icon,esc,db,api,me,fresh,active,disabled,pip,label,brief,title,setPage,names,toast,close,dialog,human,now,duration,seal,resetSelection,verdict,confirmIt,sound,prefs} from './shared.js'
import {apply} from './themes.js'
import {side,summary,protectedSeat,didWin,undoCount} from './rules.js'
import {area} from './grid.js'
import {arrive} from './star.js'
import {layoutFor,validateLayout,preset,forces,field,ranks,coordArmy} from './army.js'
import {board} from './board.js'
import {header,joinDialog,refreshHall} from './lobby.js'
import {cancelReview} from '../history.js'
import {joinRoom,showRoomURL,seatOf,submitVote} from '../room-join.js'
import {moveFx,finale,clearEnd,atmosphere} from './motion.js'
const actionKey=(r)=>r.game+':'+r.rev
const canSeat=r=>r.me>=0&&!protectedSeat(r.s,r.me)
const owns=r=>r.players[r.me]
const gone=r=>!r||ui.r?.code!==r.code
let session=0,returning=null,controller=null,tick=null,watchdog=0,departure=null,taking=null
let callbacks={}
export function roomBindings(f){callbacks=f}
function network(lost){
 ui.net=lost
 $('#offline').textContent=lost?'连接中断，正在重连…':''
}
export function stopRoom(){
 taking=null;returning=null;clearDeparture()
 session++;ui.pending=false;controller?.abort();controller=null;clearInterval(tick);clearTimeout(watchdog);network(false)
}
export function roomURL(r,watch=false){
 const path='/?room='+r.code+(watch?'&watch=1':'')
 const base=shareBase(ui.origin)
 return base?base+path:''
}
export async function invite(watch=false){
 const r=ui.r
 if(!r)return
 ui.refreshInvite=()=>invite(watch)
 const url=roomURL(r,watch)
 if(!url)return dialog('invite','房间信息',`<div class="invitePane"><div class="joinCode">${human(r.code)}</div>
  <p class="hint">当前仅本机可用。连接到可共享的网络后，这里会显示邀请链接和二维码。</p>
  ${btn('close','知道了','primary wide')}</div>`)
 dialog('invite',watch?'邀请观战':'邀请棋友',`<div class="invitePane">
 <div class="joinCode">${human(r.code)}${tool('copy','copy','复制房间号',val(r.code))}</div>
 <canvas id="qrCode" aria-label="房间二维码"></canvas>
 <p class="hint">用浏览器扫码${watch?'观战':'入座'}，或发送下面的链接。${r.locked?'密码请单独告诉好友。':''}</p>
 <input id="friendURL" readonly aria-label="邀请链接" value="${esc(url)}">
 <div class="actions">${btn('copy','复制链接','primary','copy',val(url))}${navigator.share?btn('share','发送给好友','','link',val(url)):''}</div>
 ${r.cfg.watch&&r.status==='waiting'?btn(watch?'invite':'watchLink',watch?'切换入座链接':'切换观战链接','flat wide',watch?'users':'eye'):''}
 </div>`)
 const qr=$('#qrCode')
 try{await QRCode.toCanvas(qr,url,{margin:2,width:230,errorCorrectionLevel:'M',color:{dark:'#14201f',light:'#ffffff'}})}catch{qr.hidden=true}
}
export function guests(){
 const r=ui.r
 dialog('audience','观战席 · '+r.watchers,`<div class="guestList">${r.guests?.length?r.guests.map(g=>`<div>${seal(g.icon)}${esc(g.name)}${btn('kickWatch','移出','compact','',val(g.key))}</div>`).join(''):'<p class="hint">'+(r.watchers?'仅房主可管理观战席。':'还没有观战棋友。')+'</p>'}</div>${r.cfg.watch?btn('watchLink','邀请观战','primary wide','eye'):''}`)
}
const timed=(r,p)=>{
 if(!r.left)return null
 const t=r.cfg.clocks[p],el=r.status==='playing'&&r.s.turn===p&&!r.s.scoring
 const elapsed=el?Math.max(0,now()-r.since):0
 return {total:r.left[p]==null?null:Math.max(0,r.left[p]-elapsed),step:t.step?Math.max(0,1000*t.step-elapsed):null,el}
}
function paintClock(){
 const r=ui.r
 if(!r||ui.page!=='room')return
 for(const el of $$('[data-clock]')){
  const p=+el.dataset.clock,t=timed(r,p)
  if(!t)continue
  const txt=duration(t.total??t.step)
  if(el.textContent!==txt)el.textContent=txt
  const low=Math.min(t.step??Infinity,t.total??Infinity)
  el.classList.toggle('low',t.el&&low<=10000)
 }
 for(const el of $$('[data-step]')){
  const t=timed(r,+el.dataset.step)
  if(t?.step!=null){const a=Math.ceil(t.step/1000)+'秒';if(el.textContent!==a)el.textContent=a}
 }
 const q=r.s.scoring?1-r.me:r.s.turn,t=r.cfg.clocks[q]
 const visible=canSeat(r)&&r.status==='playing'&&q!==r.me&&t&&(r.s.scoring||(!t.total&&!t.step))&&r.players[q]?.until<now()
 if($('#offlineOption'))$('#offlineOption').hidden=!visible
}
function subline(r,p){
 if(!r.players[p])return '空位'
 if(protectedSeat(r.s,p))return '已出局'
 if(r.status==='waiting')return r.players[p].ready?'已准备':r.cfg.kind==='army'?'布阵中':'未准备'
 if(r.status==='ended')return r.again.includes(p)?'邀你再战':didWin(r.result,p)?'胜方':r.result.winner<0?'和棋':'负方'
 if(r.s.scoring)return r.confirmed.includes(p)?'已确认':'数子中'
 if(r.s.kind==='flight')return '抵达 '+landed(r.s,p)+' / 4'
 if(r.s.kind==='estate')return '现金 '+r.s.cash[p]
 if(r.s.kind==='go')return '提 '+r.s.taken[p]+' 子'
 if(r.s.kind==='star')return '入营 '+arrive(r.s,p)+' / '+r.s.goal[p]
 if(r.s.kind==='army')return '存 '+r.s.b.filter(v=>v===p+1).length+' 子'
 if(r.s.kind==='chess')return '余 '+r.s.b.filter(v=>v===p+1).length+' 子'
 return r.s.b.filter(v=>v===p+1).length+' 子'
}
function player(r,p){
 const u=r.players[p],t=r.cfg.clocks[p],out=protectedSeat(r.s,p)
 const mine=r.me===p,focus=r.status==='playing'&&!r.s.scoring&&r.s.turn===p
 const privateSpare=r.status==='waiting'&&r.host&&r.ownerSeat!==p
 return `<article class="player psize${r.cfg.count} ${focus?'onturn':''} ${out?'retired':''}" data-p="${p}">
  <div class="seatLabel">${pip(r.cfg,p)}${side(r.cfg,p)}${u&&p===r.ownerSeat?icon('crown',14):''}<small>${subline(r,p)}</small></div>
  ${u?`<div class="seatName">${seal(u.icon)}<span>${esc(u.name)}</span>${mine?'<i>我</i>':''}<em class="presence ${u.online?'':'absent'}" title="${u.online?'在线':'暂时离线'}"></em>${privateSpare?tool('kick','close','移出'+u.name,val(p)):''}</div>
  ${r.left&&!out?`<div class="countdown${!t.step&&!t.total?' leisurely':''}"><b data-clock="${p}">${duration(r.left[p])}</b>${t.step&&t.total?`<small data-step="${p}">${t.step}秒</small>`:''}</div>`:`<small class="timing">${out?'本席已结束':brief(t)}</small>`}`:
  `<div class="vacant">${r.me<0?btn('takeSeat','入座','flat compact','plus',val(p)):btn('sit','坐这里','flat compact','swap',val(p))}</div>`}
 </article>`
}
function readiness(r){
 if(r.me<0)return r.players.includes(null)?'可以入座':'观战中'
 if(!r.players.every(Boolean))return '等待棋友入座'
 return owns(r).ready?'已准备，等待其他棋手':'棋手已到齐'
}
function status(r){
 if(r.status==='waiting')return readiness(r)
 if(r.status==='ended')return verdict(r)+' · '+(r.result.call||r.result.reason)
 if(isDice(r.s.kind))return turnLine(r.s,r.cfg,r.me)
 if(r.s.scoring)return '数子 · 点棋块标记死子'
 return (r.s.turn===r.me?'轮到你了':side(r.cfg,r.s.turn)+'行棋')+(r.s.check?' · 将军':'')
}
function bar(r){
 const army=r.s.kind==='army'
 return `<div class="boardTop">
  <span class="turnText" role="status">${r.status==='playing'&&!r.s.scoring?pip(r.cfg,r.s.turn):''}${status(r)}</span>
  <div>${r.moves.length?`<small>${r.moves.length} 手</small>`:''}${(army&&r.cfg.count===4||isDice(r.s.kind))?tool('zoom',ui.zoom?'reset':'search',ui.zoom?'还原棋盘':'放大棋盘'):''}${tool('flip','flip','翻转棋盘')}</div>
 </div>`
}
export function scoring(s,details){
 const {stones,territory,total,komi,neutral,diff}=details
 return `<div class="scoreTable">
  <div><span></span><span>活子</span><span>围空</span><span>贴目</span><b>合计</b></div>
  ${[0,1].map(p=>`<div><span>${p?'白':'黑'}</span><span>${stones[p]}</span><span>${territory[p]}</span><span>${p?komi:0}</span><b>${total[p]}</b></div>`).join('')}
  <small>中立 ${neutral} 点 · ${diff?(diff>0?'黑':'白')+'方领先 '+Math.abs(diff)+' 目':'双方平分'}</small></div>`
}
function offer(r){
 const o=r.offer
 if(!o)return ''
 const mine=o.from===r.me,tag=o.kind==='draw'?'和棋':'悔棋',count=o.kind==='undo'?' · 撤回 '+o.count+' 手':''
 return `<div class="offer"><b>${mine?'你':esc(r.players[o.from].name)}申请${tag}${count}</b>
  ${canSeat(r)?`<div class="actions">${btn('reject',mine?'撤回请求':'拒绝','compact')}${o.yes.includes(r.me)?'<small>等待其他棋手</small>':btn('accept','同意','primary compact','check')}</div>`:''}</div>`
}
function shortcut(r){
 if(r.s.kind==='go'&&!r.s.scoring&&r.s.turn===r.me)return btn('pass','停一手','compact','pass')
 if(r.s.kind==='chess'&&r.s.claim&&r.s.turn===r.me)return btn('claim','申请'+r.s.claim+'和棋','compact','equal')
 if(r.s.kind==='star'&&r.s.turn===r.me)return btn('manual',ui.manual?'逐跳中':'逐跳','compact'+active(ui.manual),'route')
 return ''
}
export function routeTools(){
 if(!ui.manual||ui.route.length<2)return ''
 return `<div class="routeTools">${btn('routeBack','退一跳','compact','undo')}<b>第 ${ui.route.length-1} 跳</b>${btn('routeDone','落定','compact primary','check')}</div>`
}
function commands(r){
 const p=r.me,open=canSeat(r),member=p>=0,own=owns(r)
 if(r.status==='waiting'){
  return `<div class="commands waitCmd">
   ${member?btn('ready',own.ready?'取消准备':'准备',own.ready?'':'primary','check',disabled(!r.players.every(Boolean))):r.players.includes(null)?btn('takeSeat','入座','primary','plus'):''}
   ${member?btn('invite','邀请好友',!r.players.every(Boolean)?'primary':'','link'):''}
   ${r.host?btn('edit','房间设置','','settings'):''}${btn('leave',r.host?'解散':'离开','flat','exit')}
  </div>`
 }
 if(r.status==='ended'){
  const ready=r.again.includes(p)
  return `<div class="commands endCmd">
   ${member?btn('openReview','复盘分析','primary','bars')+btn('again',ready?'取消再战':'再来一局','','restart'):''}
   ${r.result.call?btn('showEnd','重播终局','','play'):''}${btn('leave','回棋室','flat','back')}
  </div>`
 }
 if(r.s.scoring&&open)return `<div class="commands">${btn('confirm','确认数子','primary','check',disabled(r.confirmed.includes(p)))}${btn('resumePlay','继续下','','play')}${btn('resign','认输','flat','flag')}</div>`
 return `<div class="commands playCmd">
  ${open?shortcut(r):''}
  ${!r.s.scoring?btn('sand','沙盘','compact','sand'):''}
  ${open?btn('undo','悔棋','compact','undo',disabled(!undoCount(r.moves,p,r.s.kind)||r.offer))+btn('draw','求和','compact','equal',disabled(!!r.offer))+btn('resign','认输','compact','flag'):btn('leave','退出','compact','exit')}
 </div>`
}
export function logRows(r,lastLimit=60){
 const moves=r.moves,show=moves.slice(-lastLimit)
 return `<div class="ledger"><div class="ledgerTop"><b>行棋记录</b><small>${moves.length} 手</small></div>
 <div class="ledgerRows">${show.map((m,i)=>`<div><small>${moves.length-show.length+i+1}</small>${pip(r.cfg,m.p)}<b>${esc(m.note)}</b><small>${esc(m.call||'')}</small></div>`).join('')||'<small class="blank">等待第一手</small>'}</div></div>`
}
function armyInfo(r){
 if(r.cfg.kind!=='army'||r.me<0)return ''
 if(r.status==='waiting')return `<div class="deployment"><b>布阵</b><p class="hint">${owns(r).ready?'阵型已锁定。':'依次点两个己方位置交换，金框为大本营。'}</p>
 ${!owns(r).ready?`<div class="actions">${btn('shuffle','随机布阵','compact','swap')}${btn('presetArmy','标准阵','compact')}${db.getItem('formation'+r.cfg.adv[r.me])?btn('previousArmy','上次','compact'):''}</div>`:''}
 <p class="hint">地雷限后两排，炸弹禁放首排。攻下任一大本营便能淘汰对手。</p></div>`
 return r.status==='playing'?`<small class="tacticalLine">${r.cfg.count===4?'红黄同队 · 蓝绿同队':'先攻下敌军任一大本营'}${r.s.shown.length?' · '+r.s.shown.map(i=>forces[i]).join('、')+'亮旗':''}</small>`:''
}
function control(r){
 const waiting=r.status==='waiting',end=r.status==='ended',go=r.s.scoring&&(!end||!!r.result.details)
 return `<div class="ticket"><div><span>房间</span>${r.locked?icon('lock',15):''}
  ${btn('copy',human(r.code),'flat roomNumber','',val(r.code)+' title="复制房间号"')}
  ${tool('copy','copy','复制房间号',val(r.code))}</div>
  ${r.cfg.watch?btn('guests',r.watchers,'flat compact','eye','title="观战席"'):''}</div>
  <div class="roomSummary">${summary(r.cfg)}${r.me<0?' · 观战中':''}</div>
  ${waiting?`<div class="waitText"><div class="waitMarker">${r.players.filter(Boolean).length}<small> / ${r.cfg.count}</small></div><b>${readiness(r)}</b></div>`:''}
  ${end?`<div class="resultText"><h2>${verdict(r)}</h2><p>${esc(r.result.reason)}${r.result.call&&r.result.call!==r.result.reason?' · '+esc(r.result.call):''}</p></div>`:''}
  ${go?scoring(r.s,r.result?.details||area(r.s,r.dead)):''}
  ${go&&!end?'<p class="hint">共同标记死子，确认后结算。修改标记会取消双方确认。</p>':''}
  ${offer(r)}
  <div id="routeStrip">${routeTools()}</div>
  ${armyInfo(r)}
  ${!waiting?travelControls(r.s,r.cfg,r.me,r.moves.at(-1),false,end):''}
  ${commands(r)}
  <div id="offlineOption" hidden>${btn('offline',r.cfg.count===2?'申请断线和棋':'移除离线棋手','compact wide','clock')}</div>
  ${!waiting&&!go?logRows(r):''}
  ${waiting&&r.cfg.kind!=='army'?'<div class="waitingNote">可复制房间号，或通过邀请链接和二维码入座。所有棋手准备后自动开局。</div>':''}`
}
function drawBoard(r){
 const areaBoard=r.s.scoring?(r.result?r.result.details:area(r.s,r.dead)):null
 return board(r.s,{seat:r.me,flip:ui.flip,cfg:r.cfg,selected:ui.selected,manual:ui.manual,route:ui.route,last:r.moves.at(-1),waiting:r.status==='waiting',read:r.status==='ended'||r.me<0||r.status==='waiting'&&r.cfg.kind!=='army',score:areaBoard,lines:r.result?.lines})
}
export function roomBoard(){
 const r=ui.r
 if(!r||ui.page!=='room')return
 const b=$('#liveBoard')
 b.innerHTML=drawBoard(r)
 b.classList.toggle('zoom',!!ui.zoom)
 if($('#routeStrip'))$('#routeStrip').innerHTML=routeTools()
}
export function drawRoom(){
 const r=ui.r
 if(!r||ui.page!=='room')return
 const stage=$('#stage'),left=$('#liveBoard')?.scrollLeft,top=$('#liveBoard')?.scrollTop
 stage.dataset.status=r.status;stage.dataset.count=r.cfg.count
 const order=r.players.map((_,p)=>p)
 if(r.me>0)order.unshift(order.splice(r.me,1)[0])
 stage.innerHTML=`<section class="players panel" aria-label="房间棋手">${order.map(i=>player(r,i)).join('')}</section>
 <div class="arena">${bar(r)}<div class="boardPortal ${ui.zoom?'zoom':''}" id="liveBoard">${drawBoard(r)}</div></div>
 <aside class="control panel">${control(r)}</aside>`
 if(ui.zoom&&top!=null){$('#liveBoard').scrollTop=top;$('#liveBoard').scrollLeft=left}
 const log=$('.ledgerRows');if(log)log.scrollTop=log.scrollHeight
 paintClock()
}
function ingest(r,initial=false){
 const before=ui.r,old=before?.game===r.game
 if(!initial&&before&&(r.code!==before.code||r.rev<before.rev||r.rev===before.rev&&r.seatKey===before.seatKey))return
 const changed=!old||before.moves.length!==r.moves.length
 const newMove=old&&r.moves.length===before.moves.length+1&&before.status==='playing'
 const ended=old&&r.status==='ended'&&before.status!=='ended'
 const started=old&&before.status==='waiting'&&r.status==='playing'
 ui.r=r
 if(started&&r.me>=0)noteSeatActivity()
 if(departure&&!sameSeat(departure))cancelDeparture()
 if(!departure&&actionSettled(ui.pending,before,r))ui.pending=false
 if(returning&&returning.game!==r.game&&r.status!=='waiting')returning=null
 if(!ui.sand&&(changed||started||initial||r.s.scoring))resetSelection()
 if(initial||!old||before.me!==r.me||before.status==='waiting'&&r.cfg.count!==before.cfg.count){
  ui.flip=r.cfg.kind==='chess'&&r.me===1;ui.manual=false;ui.zoom=false
 }
 if(!initial&&ui.page==='config'&&ui.edit&&r.status==='waiting')return
 if(initial||ui.page!=='room'||!old){
  close();clearEnd();ui.edit=false;setPage('room');apply(r.cfg.kind);atmosphere()
  title(names[r.cfg.kind]+' · '+r.code)
  showRoomURL(r)
  header()
 }
 if(changed&&!ui.sand&&['travel','claimMove'].includes(ui.modal))close()
 if((started||ended||newMove)&&(!ui.sand||ended)&&ui.modal&&['ask','promotion','invite','audience'].includes(ui.modal))close()
 if(ui.sand&&(!old||ended)){callbacks.dismissSand?.();resetSelection()}
 if(ended)close()
 if(started){
  if(r.cfg.kind==='army'&&r.me>=0)db.setItem('formation'+r.cfg.adv[r.me],JSON.stringify(r.s.ranks.slice(r.me*30,r.me*30+30)))
  sound('gate',.45);sound('clack',.68,.16)
 }
 drawRoom()
 let ms=0
 if(newMove&&!ui.sand){
  const event=r.moves.at(-1)
  ms=moveFx($('#liveBoard .board'),r.s,before.s,event,{seat:r.me,flip:ui.flip,ending:ended})
  if(event.eliminated?.length&&r.status!=='ended')toast(event.eliminated.map(v=>side(r.cfg,v.p)+' · '+v.why+'，已出局').join('　'))
 }
 if(ended)finale(ui.kind,r.result,verdict(r),false,ms)
 if(old&&before.reply?.at!==r.reply?.at&&r.reply)toast((r.reply.cancel?'已撤回':r.reply.accept?'已同意':'已拒绝')+(r.reply.kind==='draw'?'求和':'悔棋'))
 if(ui.sand)callbacks.sandNotice?.()
}
async function reconnect(id,fast=false){
 let fails=0
 while(session===id&&ui.r){
  const req=controller=new AbortController(),{code,rev}=ui.r
  try{
   const a=await api(fast?'sync':'wait',{code,rev,...(!fast?cursor(ui.r):{})},req.signal)
   if(session!==id)return
   if(a.closed){if(departure)callbacks.left?.();else callbacks.closed?.('房间已关闭或你已被移出');return}
   if(a.delta){
    const next=updated(ui.r,a.delta)
    if(!next){fast=true;continue}
    if(next!==ui.r)ingest(next)
   }else if(a.room){
    if(ui.r.rev!==a.room.rev||ui.r.seatKey!==a.room.seatKey)ingest(a.room)
    else syncRoster(a.room.players,a.room)
   }else if(a.presence)syncRoster(a.presence,a)
   fails=0;network(false);fast=false
  }catch(e){
   if(session!==id)return
   if(req.signal.aborted){fast=true;continue}
   if([403,404].includes(e.status)){
    if(departure){callbacks.left?.();return}
    if(ui.r?.me===-1&&e.status===403){callbacks.closed?.('观战连接中断，请重新进入房间');return}
    callbacks.closed?.(e.message);return
   }
   network(true);fast=true;fails++
   await new Promise(resolve=>setTimeout(resolve,Math.min(8000,400*2**Math.min(5,fails))))
  }
 }
}
function syncRoster(presence,data){
 const r=ui.r
 if(!r)return
 r.watchers=data.watchers;r.guests=data.guests
 const g=$('.ticket [data-a=guests]')
 if(g&&g.lastChild?.nodeType===3)g.lastChild.textContent=String(r.watchers)
 if(ui.modal==='audience')guests()
 for(const [p,u] of r.players.entries())if(u&&presence[p]){
  const {online,until}=presence[p]
  Object.assign(u,{online,until})
  const el=$(`[data-p="${p}"] .presence`)
  if(el){el.classList.toggle('absent',!online);el.title=online?'在线':'暂时离线'}
 }
}
export function enterRoom(r){
 stopRoom();ui.r=null;ingest(r,true)
 tick=setInterval(paintClock,215)
 reconnect(session)
}
export function resync(){if(ui.r)controller?.abort()}
function clearDeparture(){
 clearTimeout(departure?.timer)
 departure=null
}
function sameSeat(x){
 const r=ui.r
 return x===departure&&x.session===session&&r?.code===x.code&&r.game===x.game&&r.me===x.me&&r.host===x.host&&r.seatKey===x.seatKey&&
  (r.me===-1||r.status==='waiting')
}
function cancelDeparture(){
 clearDeparture()
 if(ui.modal==='leaving')close()
 toast(ui.r?.status==='playing'?'对局已开始，已取消退出。可暂回棋室。':'对局或座位已变化，请重新确认。',4200)
}
async function leaveWaiting(x){
 if(!sameSeat(x))return
 const {code,game,me,host}=x
 const title=me===-1?'退出观战':host?'解散房间':'退出房间'
 const busy=host?'正在解散…':'正在退出…'
 if(x.queued==null){
  dialog('leaving',title,`<p class="hint" role="status">${ui.pending?'正在等待上一项操作完成…':busy}</p>
   ${btn('leaving',busy,'primary wide','','aria-busy="true" disabled')}`)
  $('#over .modal [data-a=close]').disabled=true
 }
 x.queued=!!ui.pending
 if(x.queued)return
 const text=$('#over [role=status]')
 if(text)text.textContent=busy
 x.timer=setTimeout(()=>{if(sameSeat(x)&&text)text.textContent='正在核实房间状态…'},3000)
 try{
  const answer=await api('leave',{...seatOf(x),transfer:x.transfer})
  if(!sameSeat(x))return
  if(answer.left)return callbacks.left?.()
 }catch{
  // The server may already have removed the seat. Check before retrying.
 }finally{clearTimeout(x.timer)}
 if(!sameSeat(x))return
 if(text)text.textContent='正在核实房间状态…'
 let known=false
 try{
  const a=await api('sync',{code})
  if(!sameSeat(x))return
  ingest(a.room);known=true
 }catch(e){
  if(!sameSeat(x))return
  if(e.status===403||e.status===404)return callbacks.left?.()
 }
 if(!sameSeat(x))return
 clearDeparture()
 confirmIt(title,known?'你仍在房间内，可以重试。':'暂时无法确认是否退出。房号已保留，请联网后重试。',
  ()=>{if(session===x.session&&ui.r?.game===game&&ui.r.me===me&&ui.r.seatKey===x.seatKey)return change('leave')},'重试')
}
export async function change(op,args={}){
 const r=ui.r
 if(returning&&r&&returning.game!==r.game)returning=null
 if(!r||departure||returning)return
 if(op==='again'||op==='leave')cancelReview()
 if(op==='leave'&&r.status==='ended'&&r.me>=0){
  // Do not queue behind Again. Leave can win the race, or a new game
  // can already own the seat. In either case return to a fresh hall.
  const id=session
  returning=r
  let warning=''
  try{await api('leave',{...seatOf(r),cancelAgain:!!ui.pending||r.again.includes(r.me)},null,6000)}
  catch(e){if(![403,404,409].includes(e.status))warning='暂时无法确认再战状态，请联网后查看房间。'}
  if(id===session&&returning===r)callbacks.closed?.(warning)
  return
 }
 if(op==='leave'&&(r.status==='waiting'||r.me===-1)){
  const x=departure={session,...seatOf(r),transfer:taking}
  if(!taking)return leaveWaiting(x)
  taking=null
  try{return await leaveWaiting(x)}
  finally{if(session===x.session)reconnect(session,true)}
 }
 if(ui.pending)return
 const request=ui.pending={op},id=session
 try{
  const a=op==='again'||op==='ready'?await submitVote(api,op,r,refreshHall):
   await api(op,{code:r.code,rev:r.rev,...cursor(r),...(op==='leave'?seatOf(r):{}),...args})
  if(id!==session||ui.pending!==request)return
  if(a.left){callbacks.left?.();return}
  if(a.delta){
   const next=updated(ui.r,a.delta)
   if(!next){resync();return}
   if(next!==ui.r)ingest(next)
  }else if(a.room)ingest(a.room)
  if(ui.modal==='audience')guests()
  network(false)
  return ui.r
 }catch(e){
  if(id===session&&ui.pending===request&&!returning){resync();throw e}
 }finally{
  if(session===id&&ui.pending===request){
   ui.pending=false
   if(departure?.queued)await leaveWaiting(departure)
  }
 }
}
async function takeSeat(r,seat){
 if(taking||departure||r.me!==-1||r.status!=='waiting')return
 // A poll can reveal the new seat before the join reply. Keep the watcher
 // ticket stable until this request (or the matching Leave) has settled.
 const transfer=taking=fresh(16),scope=++session
 controller?.abort()
 const current=()=>session===scope&&taking===transfer
 try{
  const result=await joinRoom({api,params:{...seatOf(r),...me(),seat,transfer,watch:false},current,
   refresh:refreshHall,unconfirmed:()=>toast('正在核实棋位…')})
  if(result&&current())enterRoom(result.room)
 }finally{
  if(current()){taking=null;reconnect(scope,true)}
 }
}
export async function enter(code,watch=false,password=''){
 code=String(code).trim()
 const match=code.match(/[?&]room=(\d{6})\b/)
 if(match){watch=watch||/[?&]watch=1/.test(code);code=match[1]}
 code=code.replace(/\s/g,'')
 if(!/^\d{6}$/.test(code))throw Error('请输入六位房间号')
 const n=++ui.joining,form=$('#joinForm'),scope=session
 const current=()=>n===ui.joining&&session===scope&&(!form||form.isConnected)
 let info
 const prepare=data=>{
  info=data
  if(info.kind==='xiangqi'){location.assign('/xiangqi?room='+code+(watch?'&watch=1':''));return false}
  if(!info.member){
   if(watch&&!info.watch){callbacks.closed?.('房主未开放观战');return false}
   if(info.watch&&!info.open&&!watch){joinDialog(code,info,true,'棋位已满，可进入观战席');return false}
   if(info.locked&&!password){joinDialog(code,info,watch);return false}
  }
  return true
 }
 try{
  const result=await joinRoom({api,params:{code,...me(),password,watch},form,current,prepare,
   refresh:refreshHall,unconfirmed:()=>{
    if(ui.page==='room'){resync();toast('正在核实棋位…');return}
    callbacks.closed?.(watch?'观战连接中断，请重新进入。':'暂时无法确认入座结果，联网后会自动核实。')
   }})
  if(result&&current())enterRoom(result.room)
 }catch(e){
  if(!current())return
  if(watch&&e.status===403)return callbacks.closed?.(e.message)
  if(e.status===401){joinDialog(code,{...info,locked:true},watch,e.message);return}
  if([400,403,404,409].includes(e.status))refreshHall()
  throw e
 }
}
export function layoutPick(i){
 const r=ui.r,p=r.me
 if(r.cfg.kind!=='army'||p<0||owns(r).ready)return
 const at=field(r.s).nodes[i]
 if(at.p!==p||at.camp)return toast('请点自己阵地内的兵站或大本营')
 if(ui.selected<0){ui.selected=i;sound('take',.52);roomBoard();return}
 const j=ui.selected;resetSelection();roomBoard()
 if(j===i)return
 const list=r.s.ranks.slice(30*p,30*p+30)
 ;[list[i%30],list[j%30]]=[list[j%30],list[i%30]]
 validateLayout(list,r.cfg.adv[p])
 sound('clack',.54)
 return change('layout',{layout:list})
}
export function roomAction(a,v){
 const r=ui.r
 switch(a){
  case 'invite':return invite()
  case 'watchLink':return invite(true)
  case 'share':return navigator.share({title:names[r.cfg.kind]+' · 好友房',url:v}).catch(e=>{if(e.name!=='AbortError')throw e})
  case 'guests':return guests()
  case 'kickWatch':return change('kickWatch',{key:v})
  case 'kick':{
   const {rev,game}=r,seat=+v
   return confirmIt('移出棋友','将 '+esc(r.players[seat]?.name)+' 移出，且不能再次加入该房间。',()=>{
    if(ui.r?.game!==game||ui.r.rev!==rev)return toast('棋位已变化，请重新确认要移出的棋友。')
    return change('kick',{seat,game,rev})
   },'移出',true)
  }
  case 'takeSeat':return takeSeat(r,v!=null?+v:undefined)
  case 'sit':return change('sit',{seat:+v})
  case 'ready':case 'undo':case 'draw':case 'again':case 'claim':return change(a)
  case 'offline':return confirmIt('断线处理','棋友已离线超过两分钟，确认处理本局？',()=>change('offline'))
  case 'reject':case 'accept':return change('reply',{accept:a==='accept'})
  case 'resign':return confirmIt('确认认输',r.cfg.count>2?'你将退出本局，其余棋手可以继续。':'本局将结束，结果会记入双方棋谱。',()=>change('resign'),'认输',true)
  case 'leave':return r.host&&r.status==='waiting'?confirmIt('解散房间','解散后，其他棋手和观战者也将退出。',()=>change('leave'),'解散',true):change('leave')
  case 'confirm':return change('confirm')
  case 'resumePlay':return change('resume')
  case 'showEnd':return finale(ui.kind,r.result,verdict(r),true)
  case 'shuffle':case 'presetArmy':case 'previousArmy':{
   const n=r.cfg.adv[r.me],layout=a==='shuffle'?layoutFor(n):a==='presetArmy'?preset(n):validateLayout(JSON.parse(db.getItem('formation'+n)),n)
   resetSelection();return change('layout',{layout})
  }
  case 'zoom':ui.zoom=!ui.zoom;drawRoom();if(ui.zoom){const b=$('#liveBoard');b.scrollTop=b.scrollHeight;b.scrollLeft=(b.scrollWidth-b.clientWidth)/2}return
 }
}
