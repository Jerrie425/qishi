import {cancelReview} from '../history.js'
import {travelAction} from './travel-controls.js'
import {$,$$,ui,btn,tool,val,esc,db,api,me,active,disabled,saveURL,pip,label,brief,title,setPage,names,toast,close,dialog,human,now,duration,seal,resetSelection,verdict,confirmIt,sound,prefs,save,silence,mute,copy,generate,games,getName,myIcon} from './shared.js'
import {apply,themeName,themeList} from './themes.js'
import {restoringRoom} from '../room-join.js'
import {pendingSeat} from '../room-creation.js'
import {header,hall,fetchHome,refreshHall,showActive,withName,profile,nameDialog,submitName,issue,redeem,enterCode,joinDialog,settings,guide,historyPage,showRecords} from './lobby.js'
import {board,focusCell,destinations} from './board.js'
import {intendedClaim,man} from './west.js'
import {steps,jumps} from './star.js'
import {isHQ,mine,pathsArmy,ranks} from './army.js'
import {symbols,figure} from './figures.js'
import {configure,configField,configButton,renderConfig,make} from './config.js'
import {roomBindings,enter,enterRoom,change,roomAction,stopRoom,drawRoom,resync,roomBoard,layoutPick} from './room.js'
import {openSand,sandNow,closeSand,tryMove,renderSand,sandNotice,pickAssumption,sandAction,saveBranch} from './sandbox.js'
import {review,showReview,jump,quitReview,reviewAction,renameLine} from './review.js'
import {atmosphere,clearEnd,finale,examples} from './motion.js'
$('#arrivalStyle')?.remove()
$('#glyphs').innerHTML=symbols
const fail=err=>{if(err?.name!=='AbortError')toast(err?.message||'操作未完成，请重试')}
const run=fn=>Promise.resolve().then(fn).catch(fail)
function reset(){
 closeSand();close();stopRoom();clearEnd(true);quitReview()
 ui.pending=false;ui.r=null;ui.home=null;ui.edit=false;ui.zoom=false;ui.manual=false;ui.draft=null;ui.pass='';ui.joining++;ui.afterName=null
 window.scrollTo(0,0)
}
function toHall(message='',known=null){
 reset()
 if(known)ui.home={active:known.active,kind:known.kind,rematch:known.rematch,stats:{}}
 hall();atmosphere()
 if(message)toast(message)
 fetchHome().catch(fail)
}
function records(k='all',keep=false){
 if(!keep)ui.nameFilter=ui.outcome=ui.date=''
 reset();atmosphere()
 return historyPage(k,keep).then(()=>atmosphere())
}
function back(){
 if(ui.edit&&ui.r){enterRoom(ui.r);return}
 if(ui.page==='review')return ui.review?.fromHistory?records(ui.gameFilter,true):records()
 if(ui.page==='room'){
  if(ui.r.status==='playing'&&ui.r.me>=0&&!ui.r.s.out?.includes(ui.r.me))
   return confirmIt('暂回棋室','对局仍在进行，计时继续。可从首页返回本局。',()=>toHall(),'回棋室')
  if(ui.r.status==='ended'||ui.r.me<0)return change('leave')
 }
 toHall()
}
roomBindings({left:()=>toHall(),closed:toHall,dismissSand:closeSand,sandNotice})
function startConfig(k){
 if(k==='xiangqi'){location.assign('/xiangqi?setup=1');return}
 close();configure(k);atmosphere()
}
async function checkSeat(code,k,confirm=false){
 const n=++ui.joining
 const data=await refreshHall(()=>api('who',{resume:code},null,6000))
 if(n!==ui.joining||ui.page!=='hall'||ui.modal)return
 if(!data){toast('暂时无法确认棋位，请联网后重试');return}
 if(!data.active&&(k||!data.rematch)){
  if(k)startConfig(k)
  else toast('房间已关闭或你已离开，可以创建新房间。')
  return
 }
 if(confirm){
  const text='你在 '+names[data.kind]+' '+human(data.active)+' 号房。创建新房间前，需要先离开或结束原对局。'
  return confirmIt('有一间未结束的房间',text,()=>checkSeat(data.active,k),'返回原房间')
 }
 if((data.active||data.rematch?.code)!==code||data.room?.code!==code){toast('棋位已变化，请从大厅重新进入。');return}
 if((data.kind||data.rematch?.kind)==='xiangqi'){location.assign('/xiangqi?resume='+code);return}
 enterRoom(data.room)
}
function choose(k){
 if(!games.includes(k))return
 if(ui.home?.active)return checkSeat(ui.home.active,k,true)
 startConfig(k)
}
const activeState=()=>ui.sand?sandNow():ui.r?.s
function repaint(){return ui.sand?renderSand():roomBoard()}
async function put(m){
 if(ui.sand)return tryMove(m)
 const r=ui.r
 if(!r||r.me!==r.s.turn||ui.pending)return
 if(r.s.kind==='chess'){
  const reason=intendedClaim(r,m)
  if(reason){
   ui.accept=choice=>{
    if(ui.r!==r||ui.pending)return toast('棋局已更新，请重新选择走法')
    return change(choice==='claim'?'claim':'move',{move:m})
   }
   return dialog('claimMove','可申请和棋',`<p class="hint">这一步符合「${reason}」条件。申请和棋会直接结束本局，不落子。继续走棋将轮到对方。</p>
    <div class="actions">${btn('ok','继续走棋','','',val('move'))}${btn('ok','申请和棋','primary','equal',val('claim'))}</div>`)
  }
 }
 await change('move',{move:m})
}
function playable(){
 if(ui.sand)return true
 const r=ui.r
 return !!(r&&r.status==='playing'&&r.me>=0&&!r.s.out?.includes(r.me)&&!ui.pending)
}
function promotion(s,from,to){
 ui.promotion={from,to}
 dialog('promotion','选择升变棋子',`<div class="promotions">${['q','r','b','n'].map(code=>btn('promote',figure(s.turn?code:code.toUpperCase())+man[code],'','',val(code))).join('')}</div>`)
}
async function pick(i,el){
 if(ui.page==='config')return configButton('cell',null,el)
 if(ui.page==='review'&&!ui.sand)return
 if(ui.r?.status==='waiting'&&!ui.sand)return layoutPick(i)
 if(!playable())return
 if(ui.sand&&pickAssumption(i))return
 const s=activeState()
 if(s.scoring){if(!ui.sand&&s.b[i])await change('mark',{to:i});return}
 if(!ui.sand&&ui.r.me!==s.turn){toast('还没轮到你',1150);return}
 if(ui.sand?.outcomes[ui.sand.i-1])return toast('本条推演已结束，可退回上一步')
 if(s.kind==='gobang'||s.kind==='go'){
  if(s.b[i])return
  return put({to:i})
 }
 const from=ui.selected
 if(i===from){resetSelection();return repaint()}
 if(s.b[i]===s.turn+1){
  if(s.kind==='army'){
   if(isHQ(i))throw Error('大本营内的棋子不能移动')
   if(s.ranks[i]>=mine)throw Error('地雷和军旗不能移动')
  }
  resetSelection();ui.selected=i;ui.route=[i]
  sound('take',.6,0,'board',s.kind==='star'?1.27:.95)
  return repaint()
 }
 if(from<0)return
 const dest=destinations(s,from,ui.manual,ui.route)
 if(!dest.includes(i)){
  if(s.kind==='army'&&s.b[i])toast('该位置不能进攻')
  if(!ui.manual){resetSelection();repaint()}
  return
 }
 if(s.kind==='star'&&ui.manual){
  if(ui.route.length===1&&steps(s,from).includes(i))return put({from,to:i})
  ui.route.push(i);sound('clack',.41,0,'board',1+.035*ui.route.length);return repaint()
 }
 if(s.kind==='chess'&&s.pc[from].toLowerCase()==='p'&&(i<8||i>=56))return promotion(s,from,i)
 return put({from,to:i})
}
function toggleTheme(n){
 apply(ui.kind,n);atmosphere()
 $$('.themePick').forEach((el,i)=>el.classList.toggle('selected',n===i))
 $('#material').textContent=themeList(ui.kind)[n].text
 const q=$('#themeShortcut');if(q)q.lastChild.textContent=themeName(ui.kind)
 sound('clack',.56)
}
function closeOverlay(){
 if(ui.modal==='leaving')return
 if($('#stage .openingRoom')&&['name','join','redeem'].includes(ui.modal))return toHall()
 if(ui.modal==='join'){
  const busy=$('#joinForm')?.inert
  ui.joining++;close()
  if(busy)refreshHall()
  return
 }
 close()
}
async function handle(a,x,el){
 if(a==='skip'){clearEnd(true);return}
 if(a==='close'){closeOverlay();return}
 if(a==='ok'){const cb=ui.accept;close();return cb?.(x)}
 if(a==='back')return back()
 if(a==='choose')return withName(()=>choose(x))
 if(a==='checkRoom')return refreshHall()
 if(a==='resume'&&ui.home)return checkSeat(ui.home.active||ui.home.rematch?.code)
 if(a==='join')return withName(()=>joinDialog())
 if(a==='profile')return profile()
 if(a==='editName')return nameDialog(()=>profile())
 if(a==='pickSeal'){
  ui.icon=+x;$$('.sealChoices .btn').forEach((q,i)=>q.classList.toggle('selected',i===+x));return
 }
 if(a==='random'){$('#nameForm input').value=generate();return}
 if(a==='issue')return issue()
 if(a==='redeem')return redeem()
 if(a==='revoke'){await api('pairRevoke');close();toast('接续码已作废');return}
 if(a==='copy')return copy(x)
 if(a==='history')return records()
 if(a==='historyPage'){
  await showRecords(+x)
  $('#archiveNav')?.scrollIntoView({block:'start'})
  return
 }
 if(a==='recordsByGame')return records(x)
 if(a==='filter'){ui.gameFilter=x;$$('.gametabs button').forEach(b=>b.classList.toggle('selected',b.dataset.v===x));return showRecords()}
 if(a==='clearFilters'){ui.nameFilter=ui.outcome=ui.date='';return historyPage(ui.gameFilter)}
 if(a==='review')return review(x,el.dataset.kind)
 if(a==='settings')return settings()
 if(a==='rules')return guide()
 if(a==='theme')return toggleTheme(+x)
 if(a==='mute'||a==='soundOn'){mute();header();if(ui.modal==='settings')settings();return}
 if(a==='power'){prefs.fx=x;save();document.body.dataset.fx=x;atmosphere();settings();return}
 if(a==='demo'){
  const name={flight:'赤红队',estate:'赤红车',army:'红军',chess:'白方',go:'黑方',gobang:'黑方',star:'珊瑚红'}[ui.kind]
  return finale(ui.kind,{winner:0,call:examples[ui.kind]},name+'胜',true)
 }
 if(a==='full'){
  if(document.fullscreenElement)await document.exitFullscreen()
  else await document.documentElement.requestFullscreen()
  return
 }
 if(a==='make'){
  const r=await make((found,message)=>toHall(message,found))
  if(r){ui.edit=false;enterRoom(r);window.scrollTo(0,0)}
  return
 }
 if(a.startsWith('trip'))return travelAction(a,x,put)
 if(a==='cell')return pick(+el.dataset.i,el)
 if(a==='promote'){
  const m=ui.promotion
  close()
  if(m)return put({...m,promo:x})
  return
 }
 if(ui.page==='config')return configButton(a,x,el)
 if(a==='edit'){
  configure(ui.kind,true);window.scrollTo(0,0);return
 }
 if(a==='flip'){
  ui.flip=!ui.flip
  if(ui.review)return showReview()
  return drawRoom()
 }
 if(a==='pass'){
  if(ui.sand)return put({op:'pass'})
  return confirmIt('停一手',ui.r.s.passes?'对方已经停着，你也停着后将进入数子。':'本手不落子，由对方继续。',()=>put({op:'pass'}),'停一手')
 }
 if(a==='manual'){ui.manual=!ui.manual;resetSelection();return repaint()}
 if(a==='routeBack'){if(ui.route.length>1)ui.route.pop();return repaint()}
 if(a==='routeDone'&&ui.route.length>1)return put({from:ui.selected,to:ui.route.at(-1),path:ui.route.slice()})
 if(ui.sand)return sandAction(a,x)
 if(ui.page==='review')return reviewAction(a,x)
 if(a==='sand')return openSand()
 if(a==='openReview'){clearEnd();return review(ui.r.game,ui.kind)}
 if(ui.page==='room')return roomAction(a,x)
}
let drop=0,drag=null
document.addEventListener('pointerdown',e=>{
 // A delayed finale must not appear between press and release of a result
 // action. The dedicated replay control can always bring the effect back.
 if(ui.page==='room'&&ui.r?.status==='ended'&&!$('#endFx').firstChild&&
    e.target.closest('#workspace button[data-a]:not(.cell)'))clearEnd()
 if(e.pointerType!=='mouse'||e.button||!playable())return
 const el=e.target.closest('button.cell'),s=activeState()
 if(!el||!s||!['chess','star','army'].includes(s.kind)||s.b[+el.dataset.i]!==1+s.turn||ui.sand?.assume)return
 drag={i:+el.dataset.i,x:e.clientX,y:e.clientY,el,s}
})
document.addEventListener('pointermove',e=>{
 if(!drag||Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<6&&!drag.ghost)return
 if(!drag.ghost){
  const src=drag.el.querySelector('.piece')
  if(!src)return
  const d=drag.el.getBoundingClientRect(),g=drag.ghost=document.createElement('span')
  g.className='dragGhost '+drag.s.kind+(drag.s.kind==='army'?' board army battalions'+drag.s.players:'')
  g.style.width=d.width+'px';g.style.height=d.height+'px'
  g.append(src.cloneNode(true));document.body.append(g);src.style.opacity='.32'
 }
 drag.ghost.style.left=e.clientX+'px';drag.ghost.style.top=e.clientY+'px'
})
function clearDrag(){
 if(!drag)return
 const src=drag.el.querySelector('.piece');if(src)src.style.opacity=''
 drag.ghost?.remove();drag=null
}
document.addEventListener('pointercancel',clearDrag)
window.addEventListener('blur',clearDrag)
document.addEventListener('pointerup',e=>{
 const d=drag;clearDrag()
 if(!d?.ghost)return
 drop=performance.now()+240
 const t=document.elementFromPoint(e.clientX,e.clientY)?.closest('button.cell')
 if(!t||t===d.el||d.s!==activeState())return
 run(async()=>{if(ui.selected!==d.i)await pick(d.i,d.el);if(ui.selected===d.i)await pick(+t.dataset.i,t)})
})
document.addEventListener('click',e=>{
 if(e.target.classList.contains('scrim')){closeOverlay();return}
 if(e.target.id==='trend'||e.target.closest('#trend')){
  const b=$('#trend').getBoundingClientRect()
  if(ui.review)jump(Math.round((e.clientX-b.left)/b.width*(ui.review.states.length-1)))
  return
 }
 const el=e.target.closest('[data-a]')
 if(!el||el.disabled||el.dataset.a==='cell'&&performance.now()<drop)return
 const a=el.dataset.a
 const guarded=['make','choose','resume','checkRoom','review','openReview','issue','revoke','join','takeSeat','ok','ready','accept','confirm','share','again'].includes(a)
 if(guarded)el.disabled=true
 run(async()=>{try{await handle(a,el.dataset.v,el)}finally{if(guarded&&el.isConnected)el.disabled=false}})
})
document.addEventListener('submit',e=>{
 e.preventDefault();const f=e.target,t=f.querySelector('[type=submit]')
 if(!t||t.disabled)return
 t.disabled=true
 run(async()=>{
  try{
   if(f.id==='nameForm')await submitName(f)
   if(f.id==='joinForm')await enter(f.code.value,!!f.watch?.checked,f.password?.value||'')
   if(f.id==='redeemForm')await enterCode(f)
   if(f.id==='lineForm'&&await saveBranch(f)){ui.review.tab='branches';showReview()}
   if(f.id==='renameForm')await renameLine(f)
  }finally{if(t.isConnected)t.disabled=false}
 })
})
document.addEventListener('input',e=>{
 const el=e.target
 if(el.dataset.field)configField(el)
 if(el.dataset.vol){prefs[el.dataset.vol]=+el.value;el.nextElementSibling.value=el.value;save()}
 if(el.id==='haptic'){prefs.haptic=el.checked;save()}
 if(el.id==='opponent'){ui.nameFilter=el.value;showRecords('reset',220)}
 if(el.id==='pickDate'){ui.date=el.value;el.dataset.empty=String(!el.value);showRecords()}
 if(el.id==='outcome'){ui.outcome=el.value;showRecords()}
 if(el.id==='ply')el.nextElementSibling.textContent=el.value+' / '+(ui.review.states.length-1)
})
document.addEventListener('change',e=>{
 const el=e.target
 if(el.id==='ply')jump(+el.value)
 if(el.dataset.vol)sound(el.dataset.vol==='board'?'clack':'stamp',.6,0,el.dataset.vol)
})
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'){
  if($('#endFx').firstChild){clearEnd(true);return}
  if(ui.modal){closeOverlay();return}
  if(ui.sand){closeSand();return}
  if(ui.selected!==-1){resetSelection();repaint()}
  return
 }
 if(ui.modal){
  if(e.key==='Tab'){
   const f=$$('#over button:not(:disabled),#over input:not(:disabled),#over select,#over a')
   if(!f.length)return
   if(e.shiftKey&&e.target===f[0]){e.preventDefault();f.at(-1).focus()}
   if(!e.shiftKey&&e.target===f.at(-1)){e.preventDefault();f[0].focus()}
  }
  return
 }
 if(e.target.matches('input,select,textarea'))return
 if(e.target.matches('button.cell')&&e.key.startsWith('Arrow')){
  e.preventDefault()
  const s=ui.sand?sandNow():ui.page==='config'?ui.draft:ui.r.s
  const sqs=ui.page==='config'?{kind:'chess',n:8,b:Array(64)}:s
  focusCell(e.target.parentNode,sqs,e.key,+e.target.dataset.i,ui.sand?.flip??ui.flip,ui.r?.me??0)
  return
 }
 if(ui.page==='review'&&!ui.sand&&['ArrowLeft','ArrowRight','Home','End'].includes(e.key)){
  e.preventDefault()
  reviewAction(({ArrowLeft:'prev',ArrowRight:'next',Home:'start',End:'end'})[e.key])
 }
})
window.addEventListener('storage',e=>{if(e.key==='chess_token'&&e.newValue!==e.oldValue)location.reload()})
window.addEventListener('online',()=>{resync();refreshHall()})
window.addEventListener('offline',resync)
window.addEventListener('pagehide',cancelReview)
window.addEventListener('pageshow',e=>{if(e.persisted){resync();if(ui.page==='hall')fetchHome().catch(fail)}})
document.addEventListener('visibilitychange',()=>{
 if(document.hidden){clearEnd(true);return}
 resync();if(ui.page==='hall')fetchHome().catch(fail)
})
setInterval(()=>{if(ui.sand)sandNotice()},250)
async function boot(){
 const params=new URLSearchParams(location.search),code=params.get('room'),game=params.get('game'),rid=params.get('review'),watch=params.get('watch')==='1'
 if(rid){await review(rid);return}
 if(params.has('history'))return records()
 const resume=params.get('resume')
 if(!code&&resume&&getName()){
  const data=await api('who',{resume},null,6000)
  if(data.room?.code===resume&&(data.kind||data.rematch?.kind)!=='xiangqi')return enterRoom(data.room)
  return toHall('原棋位已变化，请查看大厅。',data)
 }
 if(!code&&game&&pendingSeat())return toHall()
 if(game&&games.includes(game)&&game!=='xiangqi'&&getName()){configure(game);atmosphere();return}
 if(code&&getName()&&restoringRoom(code)){
  const n=++ui.joining
  try{
   const {room}=await api('sync',{code},null,6000)
   if(n===ui.joining)enterRoom(room)
  }catch(e){
   if(n===ui.joining)toHall([403,404].includes(e.status)?'房间已关闭或你已离开。':'暂时无法确认棋位，联网后可从大厅返回。')
  }
  return
 }
 if(code||game&&games.includes(game)){
  // Go directly to the invitation. Do not fetch six posters or historical
  // records before a guest has even taken their seat.
  setPage('hall');apply('hall');header()
  $('#stage').innerHTML=`<div class="openingRoom"><p>${code?'正在进入房间':'正在打开'+names[game]}</p>${btn('back','返回棋室','compact','back')}</div>`
  if(!code)return withName(()=>choose(game))
  return withName(async()=>{
   try{await enter(code,watch)}
   catch(e){if($('#stage .openingRoom'))joinDialog(code,null,watch,e.message);else throw e}
  })
 }
 hall();atmosphere()
 await fetchHome().catch(fail)
}
boot().catch(e=>{toHall();fail(e)})
