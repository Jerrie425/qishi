import {joinRoom,showRoomURL,restoringRoom,seatOf,submitVote,redeemPlayer,resumePlayer} from './room-join.js'
import {createRoom,lobbyLookup,pendingSeat,clearSeatCheck,saveRoomEdit,settingsChanged,noteSeatActivity} from './room-creation.js'
import {cursor,updated,actionSettled,clockSamples} from './room-updates.js'
import {pager,recordsLoader,loadReview,cancelReview,renameBranch,savePrivateLine,removePrivateLine} from './history.js'
import {blocked,analysisError,runAnalysis,withProgress} from './analysis-progress.js'
import {localPage as isHostMac,shareBase} from './invite.js'
import {media,paced,actionStart} from './traffic.js'
import {reportFor,rankMove} from './report.js'
import {beginAtmosphere} from './impact.js'
import QRCode from 'qrcode'
import {themes,applyTheme,selectTheme,preview,prepareTheme} from './themes.js'
import {pos,fen,initial,play,opp,names,token,color,notation} from './rules'
import {icons} from './icons'
import {draw,stone} from './board'
import {prefs,primedFor,arm,prepare,mute,sound,save,silence,endSounds} from './audio'
import {finale,clearFx,shows} from './fx'
const $=q=>document.querySelector(q),$$=q=>Array.from(document.querySelectorAll(q))
const main=$('#main'),head=$('#head'),overlay=$('#overlay'),layer=$('#sand'),db=localStorage
const esc=s=>String(s??'').replace(/[<>"'&]/g,k=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[k]))
const pick=a=>a[Math.floor(Math.random()*a.length)]
const randomName=()=>pick(['观澜','听松','竹隐','照夜','怀川','星野','青岚','弈秋','闲云','墨白','长风','无涯','执墨','鹤归','江舟','溪月','南山','知弈','春山','长安'])
const getName=()=>db.getItem('chess_name')||''
let identity=db.getItem('chess_token')||Array.from(crypto.getRandomValues(new Uint8Array(32)),v=>v.toString(16).padStart(2,'0')).join('')
db.setItem('chess_token',identity)
applyTheme(prefs.theme)
beginAtmosphere()
const iconsMore={muted:'M3 9H7L12 5V19L7 15H3ZM16 9L22 15M16 15L22 9',close:'M5 5L19 19M5 19L19 5',pause:'M8 5V19M16 5V19',user:'M5 21C5 12 19 12 19 21M16 8A4 4 0 1 1 8 8A4 4 0 0 1 16 8',swap:'M3 7H20L16 3M21 17H4L8 21',download:'M12 3V16M7 11L12 16L17 11M4 17V21H20V17',link:'M9 8L12 5C18 -1 26 7 19 13L16 16M8 9L5 12C-1 18 7 26 13 19L15 17M8 16L16 8',qr:'M3 3H10V10H3ZM14 3H21V10H14ZM3 14H10V21H3ZM14 14H17V17H14ZM20 14V21H15',image:'M3 4H21V20H3ZM3 16L9 10L15 16L18 13L21 16M15 8H16'}
function icon(i,n=20){return `<svg width="${n}" height="${n}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${icons[i]||iconsMore[i]}"/></svg>`}
const tool=(a,k,title,extra='')=>`<button type="button" class="icon" data-a="${a}" title="${title}" aria-label="${title}" ${extra}>${icon(k)}</button>`
const btn=(a,t,cl='',k='',attrs='')=>`<button type="button" class="${cl}" data-a="${a}" ${attrs}>${k?icon(k):''}${t}</button>`
const line='<div class="rule"></div>'
const brand='<span role="img" aria-label="象棋" class="brand brushmark"><img src="/assets/xiangqi-title.webp" alt=""></span>'
document.addEventListener('load',event=>{
 if(event.target.matches?.('.brushmark img'))event.target.parentNode?.classList.add('painted')
},true)
let page='entry',room=null,active='',rematch=null,cfg,editing=false,modalKind='',sand=null,review=null,filter='',dateFilter='',nameFilter='',animating=false
let analysisCtrl
let syncId=0,pollCtrl=null,serverDelta=0,netError=false,pending=false,analysisCycle=0,auto=0,toastTimer,dialogOk=null,moveToken=0,recentSync=0
let inviteOrigin='',lastOriginAt=0,watchArg=new URLSearchParams(location.search).get('watch')==='1'
let viewingBlack=false,joinWatch=false,draftPass='',usePass=false,keepPass=false,nextRetry=0,dropStart=0
let tempSeal=0,pairTimer
const myIcon=()=>Math.min(7,Math.max(0,Number(db.getItem('chess_seal'))||0))|0
const sealNames=['弈','山','云','松','竹','月','鹤','龙']
function mark(i=myIcon(),side=''){
 return '<span class="signet '+side+' s'+i+'" aria-hidden="true"><i>'+sealNames[i]+'</i></span>'
}
const spectating=()=>room?.me==='watch'

let codeArg=new URLSearchParams(location.search).get('room')||''
const roomText=code=>code.slice(0,3)+' '+code.slice(3)
const human=(n)=>n<10?'0'+n:String(n)
function toast(msg,ttl=2750){const box=$('#notice');box.textContent=msg;box.classList.add('visible');clearTimeout(toastTimer);toastTimer=setTimeout(()=>box.classList.remove('visible'),ttl)}
const sampleClock=clockSamples()
async function api(op,data={},signal,timeout=35000){
 const scope=syncId,finish=op==='wait'?null:actionStart()
 const t=Date.now(),ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),timeout)
 const abort=()=>ctrl.abort()
 if(signal?.aborted)abort()
 else signal?.addEventListener('abort',abort,{once:true})
 let res,json
 try{
  res=await fetch('/api',{method:'POST',headers:{'Content-Type':'application/json','X-Player':identity},body:JSON.stringify({op,...data}),priority:'high',signal:ctrl.signal,cache:'no-store'})
  json=await res.json()
 }catch(e){if(signal?.aborted)throw e;throw Error('网络连接中断，请重试')}finally{clearTimeout(timer);signal?.removeEventListener('abort',abort);finish?.()}
 if(!res.ok)throw analysisError(json,res)
 if(scope!==syncId||signal?.aborted)return json
 if(sampleClock(json.now,op==='wait')&&op!=='analysis'&&Date.now()-t<4500)serverDelta=json.now-(t+Date.now())/2
 if(typeof json.inviteOrigin==='string'&&json.now>=lastOriginAt){
  lastOriginAt=json.now
  if(inviteOrigin!==json.inviteOrigin){
   inviteOrigin=json.inviteOrigin
   if(page==='room'&&room)refreshInvite()
  }
 }
 return json
}
function header(title='',back='',home=false){
 head.innerHTML=`<div class="brandbar"><a href="/" title="返回棋室" aria-label="返回棋室" class="logo brushmark"><img src="/assets/xiangqi-logo.webp" alt=""></a>${title?'<span class="roomTitle">'+title+'</span>':''}</div>
 <div class="tools">${home?btn('profile',mark()+'<span>'+esc(getName())+'</span>','playerTag'):''}${tool('mute',prefs.muted?'muted':'sound',prefs.muted?'开启音效':'静音')}${document.fullscreenEnabled?tool('full','full','切换全屏'):''}${tool('settings','settings','主题与音效') }${back?btn('back',back,'back','back'):''}</div>`
}
let finishScene
function prepareFinale(){
 if(finishScene)return
 finishScene=new Image()
 finishScene.fetchPriority='low'
 finishScene.onerror=()=>{finishScene=null}
 const scene=finishScene
 media(()=>new Promise(resolve=>{
  scene.addEventListener('load',resolve,{once:true});scene.addEventListener('error',resolve,{once:true})
  scene.src='/assets/dragons.webp'
 }),7,1700)
}
function go(name){
 cancelReview()
 page=name;document.body.dataset.page=name
 if(page!=='review'){stopAuto();analysisCycle++;analysisCtrl?.abort()}
 if(name!=='room'){document.body.classList.remove('offline');document.getElementById('connection')?.replaceChildren()}
 if(name==='room'||name==='config'||name==='review'){
  if(name==='room'&&room?.status==='playing'&&prefs.fx!=='off')prepareFinale()
  if(!paced&&name==='room'&&room?.status==='playing')for(const title of ['将','吃','红方胜','黑方胜','和棋']){
   const image=new Image();image.fetchPriority='low';image.src='/assets/字'+title+'.webp'
  }
 }
 window.scrollTo(0,0)
}
let focusBack
function modal(kind,title,html,wide=false){
 clearInterval(pairTimer)
 if(!modalKind)focusBack=document.activeElement
 modalKind=kind
 overlay.innerHTML=`<div class="shade" data-a="shade"><section role="dialog" aria-modal="true" aria-label="${title}" class="panel modal ${wide?'wide':''}"><div class="titlebar"><h2>${title}</h2>${tool('close','close','关闭')}</div>${html}</section></div>`
 overlay.querySelector('input:not([type=range]),button')?.focus({preventScroll:true})
}
function closeModal(){
 if(modalKind==='branches')review?.branchCtrl?.abort()
 clearInterval(pairTimer)
 if(modalKind==='audio'){silence();clearFx()}
 modalKind='';overlay.innerHTML='';dialogOk=null
 if(focusBack?.isConnected)focusBack.focus({preventScroll:true})
}
function ask(title,content,yes,fn){modal('ask',title,`<p>${content}</p><div class="actions">${btn('close','取消','outline')}${btn('ok',yes,'gold')}</div>`);dialogOk=fn}
function nicknameForm(old=''){
 tempSeal=myIcon()
 return `<label for="nickname">${old?'修改棋名':'给自己取个棋名'}</label><div class="nickname">${btn('chooseSeal',mark(tempSeal),'sealpick','','aria-label="选择头像"')}<input id="nickname"  autocomplete="nickname" maxlength="12" value="${esc(old||randomName())}" placeholder="输入棋名">${btn('random','换一个','','restart')}</div>
 <button class="gold primary" type="submit">${old?'保存棋名':codeArg?(watchArg?'观战 ':'加入好友房 ')+roomText(codeArg):'进入棋室'}</button>`
}
function entry(){
 go('entry');header()
 main.innerHTML=`<section class="gateway enter">${brand}<form id="intro">${nicknameForm()}</form><div class="rule entryRule"></div><span class="caption">${codeArg?(watchArg?'好友邀你观战':'好友邀你对弈'):'下次将记住你的棋名'}</span>${btn('pairIn','从另一台设备接续','pairEntry','swap')}</section>`
}
function showActive(uncertain=false){
 const slot=$('#activeGame')
 if(!slot)return
 const state=active||(rematch?'again'+rematch.code:uncertain?'retry':pendingSeat()?'pending':'empty')
 if(slot.dataset.state===state)return
 slot.dataset.state=state
 const entry=active?btn('resume','回到对局 · '+roomText(active),'gold primary','board'):
  rematch?btn('resume','等待再战 · '+roomText(rematch.code),'gold primary','board'):
  uncertain?btn('checkRoom','房间状态待确认 · 重试','outline primary'):
  pendingSeat()?btn('checkRoom','正在核实房间状态…','outline primary'):''
 slot.innerHTML=entry
 const create=$('[data-a=create]')
 create.className=(active||rematch?'outline':'gold')+' primary'
}
function updateActive(data){
 active=data.active;rematch=data.rematch
 if(sessionStorage.getItem('room')!==active)sessionStorage.removeItem('room')
 showActive()
}
const checkActive=lobbyLookup(()=>api('who',{},null,6000),updateActive,()=>showActive(true))
function refreshLobby(lookup){if(page==='lobby')return checkActive($('#activeGame'),lookup)}
async function resumeSeat(create=false){
 const code=active||!create&&rematch?.code,intent=++joining
 if(!code){if(create)openConfig();return}
 const data=await refreshLobby(()=>api('who',{resume:code},null,6000))
 if(page!=='lobby'||modalKind||intent!==joining)return
 if(!data){toast('暂时无法确认棋位，请联网后重试');return}
 if(!data.active&&(create||!data.rematch)){
  if(create)openConfig()
  else toast('房间已关闭或你已离开，可以创建新房间。')
  return
 }
 if((data.active||data.rematch?.code)!==code||data.room?.code!==code){toast('棋位已变化，请从大厅重新进入。');return}
 if((data.kind||data.rematch?.kind)!=='xiangqi'){location.assign('/?resume='+code);return}
 bindRoom(data.room)
}
function lobby(known){
 joining++
 closeModal();stopPoll();closeSand(false);room=null;review=null;editing=false;codeArg='';watchArg=false;history.replaceState(null,'',location.pathname)
 go('lobby');header('','',true)
 main.innerHTML=`<section class="gateway hall enter">${brand}
 <div id="activeGame" aria-live="polite"></div>
 ${btn('create','创建房间',active?'outline primary':'gold primary','board')}
 ${btn('join','加入房间','outline primary','link')}
 <div class="hallLinks">${btn('history','历史记录','subprimary','book')}<i></i>${btn('profile','我的战绩','subprimary','bars')}</div><a class="clubBack" href="/">${icon('back',15)} 全部棋种</a></section>`
 showActive();refreshLobby(known?()=>known:undefined)
}
function connectionPanel(code,watch,attempt){
 go('connecting');header()
 const task=watch?'进入观战席':'加入好友房'
 main.innerHTML=`<section class="gateway enter joining">${brand}<div class="panel connectingBox">
  <h2>${task}　${roomText(code)}</h2>
  <div class="statusLine" role="status" id="joinStatus">${attempt?'正在重连 · 第 '+attempt+' 次':'正在连接棋室…'}</div>
  <div id="connectActions"></div></div></section>`
}
let joining=0
async function enterInvite(code,watch,attempt=0){
 const intent=++joining
 connectionPanel(code,watch,attempt)
 try{await join(code,watch,'',intent)}
 catch(e){
  if(page!=='connecting'||joining!==intent)return
  if(e.status&&e.status<500){
   lobby();toast(e.message);return
  }
  const msg=$('#joinStatus'),actions=$('#connectActions')
  msg.textContent='暂时连不上棋室，已为你保留房间号。'
  actions.innerHTML=btn('retryInvite','重新连接','gold primary')+btn('home','返回大厅','subprimary')
  if(attempt<4){
   let count=Math.min(9,2+attempt*2)
   while(count>0&&intent===joining&&page==='connecting'){
    msg.textContent='连接中断 · '+count+' 秒后自动重试'
    await new Promise(resolve=>setTimeout(resolve,1000));count--
   }
   if(intent===joining&&page==='connecting')return enterInvite(code,watch,attempt+1)
  }
 }
}
async function boot(fresh=false){
 if(!/^\d{6}$/.test(codeArg)){codeArg='';watchArg=false}
 if(!getName()){entry();return}
 if(codeArg&&!fresh&&restoringRoom(codeArg)){
  const intent=++joining,code=codeArg
  try{
   const {room:r}=await api('sync',{code},null,6000)
   if(intent===joining)bindRoom(r)
  }catch(e){
   if(intent!==joining)return
   if(sessionStorage.getItem('room')===code)sessionStorage.removeItem('room')
   lobby();toast([403,404].includes(e.status)?'房间已关闭或你已离开。':'暂时无法确认棋位，联网后可从大厅返回。')
  }
  return
 }
 if(codeArg){await enterInvite(codeArg,watchArg);return}
 const gameId=new URLSearchParams(location.search).get('review')
 if(gameId){try{await openReview(gameId);return}catch(e){toast(e.message)}}
 if(fresh){lobby();return}
 try{
  const prev=new URLSearchParams(location.search).get('resume')||sessionStorage.getItem('room')
  const who=await api('who',prev?{resume:prev}:{},null,6000);active=who.active
  if(active)clearSeatCheck()
  if(prev&&who.room?.code===prev&&(who.kind||who.rematch?.kind)==='xiangqi'){bindRoom(who.room);return}
  if(!active&&!pendingSeat()&&new URLSearchParams(location.search).has('setup')){history.replaceState(null,'',location.pathname);openConfig();return}
  return lobby(pendingSeat()&&!active?null:who)
 }catch(e){toast(e.message)}
 lobby()
}
function showJoin(code='',watch=false,locked=false){
 joining++;joinWatch=watch
 const field=$('#joinForm input[type=password]')?.value||''
 modal('join',locked?'输入房间密码':'加入房间',`<form id="joinForm">
 <div class="seg joinTabs">${['入座对弈','好友观战'].map((t,i)=>btn('joinMode',t,Boolean(i)===watch?'on':'','','data-v="'+i+'"')).join('')}</div>
 <label for="inviteCode">房间号</label><input id="inviteCode" maxlength="6" inputmode="numeric" pattern="[0-9]{6}" required autocomplete="off" placeholder="输入六位房间号" value="${esc(code)}">
 <label for="entryPass">房间密码 <small>${locked?'此房间需要密码':'无密码时留空'}</small></label>
 <input id="entryPass" type="password" maxlength="8" inputmode="numeric" pattern="[0-9]{4,8}" autocomplete="off" value="${esc(field)}" placeholder="4 至 8 位数字" ${locked?'required':''}>
 <button class="gold primary" type="submit">${watch?'进入观战席':'加入棋局'}</button>
 </form>`)
 $(code?'#entryPass':'#inviteCode').focus()
}
function chooseSeal(){
 const shown=$('.sealChoices')
 if(shown){shown.remove();return}
 $('.nickname').insertAdjacentHTML('afterend','<div class="sealChoices">'+sealNames.map((a,i)=>btn('seal',mark(i),i===tempSeal?'on':'','','data-v="'+i+'" aria-label="印章头像 '+a+'"')).join('')+'</div>')
}
async function profile(){
 modal('profile','我的战绩',`<div class="profileTop">${mark()}<b>${esc(getName())}</b>${btn('rename','编辑棋手','smallText','user')}</div><div id="stats">正在读取战绩…</div>
 ${line}<div class="pairLinks">${btn('pairOut','生成接续码','outline','swap')}${btn('pairIn','输入接续码','outline')}</div>
 <p class="fineprint">在新设备上继续对局，保留棋名、历史记录和沙盘分支。</p>`)
 const el=$('#stats')
 const {stats:s}=await api('stats')
 if(!el.isConnected)return
 const ratio=(n,total)=>total?Math.round(n/total*100)+'%':'—'
 el.innerHTML=`<div class="statline">${[['对局',s.total],['胜率',ratio(s.wins,s.total)],['最长连胜',s.best],['绝杀',s.mates]].map(([k,val])=>'<div><b>'+val+'</b><small>'+k+'</small></div>').join('')}</div>
 <div class="outcomes"><span>胜　${s.wins}</span><span>和　${s.draws}</span><span>负　${s.losses}</span></div>
 <div class="splitStats"><span>执红胜率　<b>${ratio(s.red.w,s.red.n)}</b></span><span>执黑胜率　<b>${ratio(s.black.w,s.black.n)}</b></span></div>
 <div class="recent">${s.total?'近 '+s.recent.length+' 局　'+s.recent.map(v=>'<i class="'+(v==='胜'?'good':v==='负'?'bad':'')+'">'+v+'</i>').join(''):'下一盘棋后，这里会显示近期战绩。'}</div>`
}
async function issuePair(){
 const opener=$('[data-a=pairOut]')
 const {pairCode,until}=await api('pairIssue',{name:getName(),icon:myIcon()})
 if(!opener?.isConnected)return
 modal('pairOut','换设备接续',`<p>在另一台设备打开棋室，选择「从另一台设备接续」，输入以下接续码。</p>
 <strong class="pairCode">${pairCode.slice(0,5)} ${pairCode.slice(5)}</strong>
 <p id="pairLeft"></p><p class="warnLine">仅在你自己的设备上输入。持码者可以使用你的棋位，查看你的全部棋谱。</p>
 <div class="actions">${btn('revoke','作废并关闭','outline')}${btn('copyPair','复制接续码','gold','copy')}</div>`)
 const tick=()=>{
  const el=$('#pairLeft')
  if(!el)return
  const remain=Math.max(0,Math.ceil((until-Date.now()-serverDelta)/1000))
  el.textContent=remain?'一次有效 · '+formatTime(remain*1000)+' 后失效':'已失效，请重新生成'
  if(!remain){clearInterval(pairTimer);$('.pairCode').textContent='已过期';$('[data-a=copyPair]').disabled=true}
 }
 pairTimer=setInterval(tick,500);tick()
}
function showPair(){
 modal('pairIn','接续棋手身份',`<form id="pairForm"><p>在原设备「我的战绩」中生成接续码，也可在对局的房间菜单里生成。</p>
 <label for="pairInput">一次性接续码</label><input id="pairInput" inputmode="numeric" pattern="[0-9]{10}" maxlength="12" autocomplete="one-time-code" placeholder="输入 10 位接续码" required>
 ${getName()?'<p class="warnLine">接续后将切换本机棋手，当前棋手的记录不会合并。请先确保旧身份有其他设备可以使用。</p>':''}
 <button class="primary gold" type="submit">接续到本机</button></form>`)
 $('#pairInput').focus()
}
async function adopt(form){
 const value=await redeemPlayer(api,form,$('#pairInput').value)
 if(!value)return
 identity=value.device;active=value.active;rematch=null;closeModal()
 if(active&&!watchArg)return resumePlayer(value)
 if(codeArg)return boot(true)
 lobby();toast('已接续棋手 '+value.name)
}
function roomOptions(){
 const option=(id,label,state,help)=>`<label class="prefSwitch"><span>${label}<small>${help}</small></span><input type="checkbox" class="switch" id="${id}" ${state?'checked':''}></label>`
 const who=(id,title,state)=>`<div class="prefSelect"><span>${title}</span><select id="${id}" aria-label="${title}"><option value="person" ${state?'selected':''}>随棋手</option><option value="side" ${!state?'selected':''}>随红黑方</option></select></div>`
 modal('roomOptions','进房与换边',`<form id="extraForm">
 ${option('lockOpt','房间密码',usePass,'入座和观战都需要，邀请链接不带密码')}
 <input id="roomPass" aria-label="房间密码" type="password" maxlength="8" inputmode="numeric" autocomplete="new-password" pattern="[0-9]{4,8}" value="${esc(draftPass)}" placeholder="${keepPass?'留空保留现有密码':'4 至 8 位数字'}" ${usePass?'':'hidden disabled'}>
 ${option('allowWatch','允许好友观战',cfg.watch,'观战席无法走棋，也看不到沙盘')}
 ${line}<h3>换边再战</h3>
 ${who('followTime','对局用时',cfg.byTime)}${who('followPiece','让子设置',cfg.byPiece)}
 <p class="fineprint">随棋手时，换边后同一位棋手保留原用时或让子。随红黑方时，设置留在原来的一方。</p>
 <button type="submit" class="gold primary">确认设置</button></form>`)
}
function saveRoomOptions(){
 const locked=$('#lockOpt').checked,password=$('#roomPass').value
 if(locked&&!keepPass&&!/^\d{4,8}$/.test(password)){toast('请输入 4 至 8 位数字');$('#roomPass').focus();return}
 usePass=locked;draftPass=locked?password:'';keepPass=locked&&keepPass&&!password
 cfg.watch=$('#allowWatch').checked
 cfg.byPiece=$('#followPiece').value==='person';cfg.byTime=$('#followTime').value==='person'
 closeModal();drawSetup()
}

function showSettings(){
 modal('settings','主题与音效',`<div class="labelrow skinheading"><span>棋室主题</span><small id="selection" aria-live="polite">${themes[prefs.theme].description}</small></div><div class="themes">${themes.map((s,i)=>`<button data-a="theme" data-v="${i}" aria-pressed="${prefs.theme===i}" class="${prefs.theme===i?'on':''}">${preview(i)}${s.name}</button>`).join('')}</div>
 ${line}<div class="labelrow">音效${btn('mute',prefs.muted?'已静音':'已开启','smallText',prefs.muted?'muted':'sound')}</div>
 ${[['board','行棋音效'],['finish','终局音效']].map(([key,title])=>`<label class="volume">${title}<input type="range" min="0" max="100" data-vol="${key}" value="${prefs[key]}"><span>${prefs[key]}</span></label>`).join('')}
 <div class="labelrow">特效强度 <div class="seg">${['full','lite','off'].map((v,i)=>btn('fx',['完整','轻量','关闭'][i],prefs.fx===v?'on':'','','data-v="'+v+'"')).join('')}</div></div>
 ${navigator.vibrate?'<div class="labelrow">落子振感'+btn('haptics',prefs.haptic?'已开启':'已关闭','toggle '+(prefs.haptic?'on':''))+'</div>':''}
 ${btn('audio','预览终局特效','outline primary','play')}<div class="metaLinks">${btn('rules','行棋规则')}<a href="/license.txt" target="_blank" rel="noopener">开源许可</a></div>`,true)
}
function sounds(){
 prepareFinale()
 prepareTheme(prefs.theme)
 modal('audio','终局特效',`<div class="picks endings">${shows.map(n=>btn('showFX',n,'','','data-v="'+n+'"')).join('')}</div>${btn('settings','返回设置','subprimary','back')}`,true)
}
function rules(){
 modal('rules','好友房规则',`<h3>走棋与计时</h3><p>红方先走。轮到你时点击或拖动棋子。绿圈是可吃的对方棋子，红圈是受攻的己方棋子，白圈记录上一步。局时和步时任一用尽即判负，落子确认后加秒。断线和推演时实战继续计时。</p><h3>胜负与和棋</h3><p>将死、困毙、超时或认输判负。双方同意、双方只剩将帅士象，或连续 60 回合未吃子判和。</p><p>好友房采用简化重复规则。同一方行棋的相同局面出现三次，单方连续将军判负。单方连续以非兵、非将的子捉车马炮且对方每步移开被捉子，按长捉判负。其余重复判和。</p><h3>悔棋与记录</h3><p>须对方同意，退回到申请人上次落子前并恢复相应棋钟。已结束棋局按当前浏览器身份保存。换设备前，可从「我的战绩」生成一次性接续码，在新设备恢复棋位和棋谱。</p><h3>观战和断线</h3><p>观战席只读。密码和移出限制对棋手和观战席均有效。断线继续计时，当前行棋方局时与步时都不限，连续离线两分钟后，对方可结束为和。</p>`)
}
const defaults=()=>({red:{total:600,step:60,inc:3},black:{total:600,step:60,inc:3},hostSide:'red',remove:[],give:'red',separate:false,watch:false,byTime:true,byPiece:true})
function openConfig(){
 editing=page==='room'?room:null
 usePass=keepPass=editing&&!!room.locked;draftPass=''
 cfg=editing?JSON.parse(JSON.stringify(room.cfg)):JSON.parse(db.getItem('lastConfig')||'null')||defaults()
 if(editing){cfg.separate=JSON.stringify(cfg.red)!==JSON.stringify(cfg.black);cfg.give=cfg.remove.some(i=>i>44)?'black':'red'}
 go('config');header(editing?'修改房间':'创建好友房',editing?'返回房间':'返回大厅')
 main.innerHTML=`<section class="arena setup enter"><div class="aside"><div><h2>开局预览</h2><p id="giveNote"></p></div><p>点棋子移除或恢复</p></div>
 <div class="boardbox"><div id="board"></div></div><aside class="panel control setupSide" id="setup"></aside></section>`
 drawSetup()
}
function times(c){
 const o=cfg[c]
 return `<div class="timegrid"><span>${cfg.separate?color(c):'双方'}</span>${['total','step','inc'].map((k,i)=>`<label><input aria-label="${color(c)}${['局时分钟','步时秒','每步加秒'][i]}" type="number" min="0" step="1" max="${[1440,3600,600][i]}" data-time="${c}.${k}" inputmode="numeric" value="${k==='total'?o[k]/60:o[k]}"><small>${i?'秒':'分'}</small></label>`).join('')}</div>`
}
function giveText(ids){
 const b=pos(initial)
 return ['red','black'].map(c=>{
  const l=ids.filter(i=>b.board.get(i)?.color===c).map(i=>{let x=c==='red'?i%9:8-i%9;return (x<4?'左':x>4?'右':'中')+names[token(b.board.get(i))]})
  return l.length?color(c)+'让'+l.join('、'):''
 }).filter(Boolean).join('，')||'标准开局 · 不让子'
}
function drawSetup(){
 const box=$('#setup'),top=box.scrollTop
 const choice=(k,d)=>'<div class="seg">'+Object.entries(d).map(([v,n])=>btn('cfg',n,cfg[k]===v?'on':'','','data-v="'+k+'.'+v+'"')).join('')+'</div>'
 box.innerHTML=`<div class="titlebar"><h2>房间设置</h2>${btn('resetCfg','恢复默认','smallText')}</div>
 <div class="labelrow">我执</div>${choice('hostSide',{red:'红方',black:'黑方',random:'随机'})}${line}
 <div class="labelrow">对局用时${btn('separate','双方分别设置','toggle '+(cfg.separate?'on':''))}</div>
 <div class="timegrid legends"><span></span><span>局时</span><span>步时</span><span>每步加秒</span></div>
 ${times('red')}${cfg.separate?times('black'):''}
 <div class="labelrow presets">${[3,5,10,15,0].map(t=>btn('preset',t?t+' 分':'不限时','','','data-v="'+t+'"')).join('')}</div>
 <small>局时和步时填 0 表示不限时</small>${line}
 <div class="labelrow">让子设置<div class="seg mini">${['red','black'].map(c=>btn('cfg',color(c)+'让',cfg.give===c?'on':'','','data-v="give.'+c+'"')).join('')}</div></div>
 <div class="picks handicap">${['不让子','左马','右马','双马','左车','右车','双炮'].map((n,i)=>btn('handicap',n,!i&&!cfg.remove.length?'on':'','','data-v="'+i+'"')).join('')}</div>
 <p class="tiny">${giveText(cfg.remove)} · 可点棋子自选</p>
 <div class="extraPrefs">
 ${btn('roomOptions',icon('settings',17)+'<span>进房与换边</span><small>'+[usePass?'有密码':'免密',cfg.watch?'可观战':'仅对弈'].join(' · ')+'</small>'+icon('go',16),'roomPrefs')}
 </div>
 ${btn('submitConfig',editing?'保存设置':'创建房间并邀请','gold primary')}`
 box.scrollTop=top
 $('#giveNote').textContent=giveText(cfg.remove)
 draw($('#board'),{fen:initial,config:true,removals:cfg.remove,select:i=>{
   if(cfg.remove.includes(i))cfg.remove=cfg.remove.filter(n=>n!==i)
   else {cfg.remove.push(i);cfg.give=i>44?'black':'red'}
   sound('clack',.41);drawSetup()
 }})
}
async function submitConfig(){
 for(const e of $$('[data-time]'))if(e.value===''||!e.checkValidity()){e.focus();toast('请检查时间数值');return}
 if(!cfg.separate)cfg.black={...cfg.red}
 if(usePass&&!keepPass&&!/^\d{4,8}$/.test(draftPass)){roomOptions();toast('请设置 4 至 8 位房间密码');return}
 const password=usePass?(keepPass?undefined:draftPass):''
 if(editing){
  const result=await saveRoomEdit(api,editing,$('.arena.setup'),{cfg,password},()=>room)
  if(!result||exitIntent)return
  draftPass='';bindRoom(result.room)
  if(result.conflict)toast(settingsChanged,4500)
 }
 else {
  const form=$('.arena.setup'),id=syncId
  const created=await createRoom({api,kind:'xiangqi',params:{cfg,name:getName(),icon:myIcon(),password},
   form,button:$('[data-a=submitConfig]'),refresh:refreshLobby,
   toLobby:(found,message)=>{lobby(found);toast(message,4200)}})
  if(!created||id!==syncId||!form.isConnected)return
  draftPass='';db.setItem('lastConfig',JSON.stringify(cfg));bindRoom(created)
 }
}


let onlineTimer=0,exitIntent=null
function stopPoll(){
 syncId++;pollCtrl?.abort();pollCtrl=null;clearTimeout(onlineTimer)
 pending=false;pendingMove=null;clearExit()
}
function current(id,code){return id===syncId&&room?.code===code}
function endRoom(id,code,message=''){
 if(!current(id,code))return
 const ownExit=exitIntent?.phase&&exitIntent.phase!=='confirm'
 if(active===code)active=''
 if(sessionStorage.getItem('room')===code)sessionStorage.removeItem('room')
 lobby()
 if(!ownExit&&message)toast(message)
}
// Watching never claims or releases the player's own seat.
function rememberSeat(r){
 if(r.me==='watch')return
 rematch=null
 if(r.status!=='ended'){
  active=r.code
  sessionStorage.setItem('room',r.code)
 }else{
  if(active===r.code)active=''
  if(sessionStorage.getItem('room')===r.code)sessionStorage.removeItem('room')
 }
}
function bindRoom(r){
 clearTimeout(toastTimer);$('#notice').classList.remove('visible')
 closeModal();stopPoll();closeSand(false);clearFx();animating=false
 editing=false;room=r;rememberSeat(r);netError=false;dropStart=nextRetry=0;viewingBlack=false
 showRoomURL(r)
 go('room');drawRoom();watch(syncId)
}
async function join(code,watch=false,password='',joinId=++joining){
 const scope=syncId,form=$('#joinForm')
 const current=()=>joinId===joining&&scope===syncId&&(!form||form.isConnected)
 try{
  const data=await joinRoom({api,op:watch?'spectate':'join',params:{code,name:getName(),icon:myIcon(),password},
   form,current,refresh:refreshLobby,unconfirmed:()=>{
    lobby();toast(watch?'观战连接中断，请重新进入。':'暂时无法确认入座结果，联网后会自动核实。',4200)
   }})
  if(!data||!current())return
  if(data.clubRoute){location.assign('/?room='+encodeURIComponent(code)+(watch?'&watch=1':''));return}
  bindRoom(data.room)
 }catch(e){
  if(!current())return
  if(e.status===401||e.status===409&&e.message.includes('观战')){
   if(page==='entry'||page==='connecting'||!main.firstElementChild)lobby()
   showJoin(code,e.status===409?true:watch,e.status===401)
   if(e.status===409||password)toast(e.message)
   return
  }
  if([403,404].includes(e.status)&&code===active){
   active=''
   if(sessionStorage.getItem('room')===code)sessionStorage.removeItem('room')
   showActive()
  }
  if(page==='entry'&&getName())lobby()
  else if([400,403,404,409].includes(e.status))refreshLobby()
  throw e
 }
}
function syncPresence(v){
 if(!room)return
 for(const c of ['red','black']){
  const p=v.presence?.[c]||v[c]
  if(room[c]&&p)Object.assign(room[c],{online:p.online,until:p.until})
 }
 if(v.guests)room.guests=v.guests
 if(typeof v.watchers==='number')room.watchers=v.watchers
 const tag=$('#watchCount')
 if(tag)tag.textContent=room.watchers+' 人观战'
 if(modalKind==='roomInfo'&&$('#audience'))$('#audience').innerHTML=audienceHTML()
}
function renderNetwork(){
 const notice=$('#connection')
 if(!room||page!=='room'){notice?.replaceChildren();return}
 for(const el of $$('[data-online]')){
  const p=room[el.dataset.online]
  const html=p?(p.online?'已连接':'暂时离线'):'等待棋友'
  if(el.textContent!==html)el.textContent=html
 }
 document.body.classList.toggle('offline',netError)
 let html=''
 if(netError){
  const secs=Math.max(0,Math.ceil((nextRetry-Date.now())/1000))
  html=navigator.onLine===false?'网络已断开 · 联网后自动接续':secs?'连接中断 · '+secs+' 秒后重试':'正在恢复棋局…'
 }else if(room.status==='playing'&&!spectating()){
  const playing=opp(room.me),p=room[playing],time=room.cfg[playing]
  if(p&&!p.online){
   const left=Math.max(0,Math.ceil(((p.until||0)-Date.now()-serverDelta)/1000))
   html=room.turn===playing&&!time.total&&!time.step?(left?'对方离线 · '+left+' 秒后可结束为和':'对方仍未返回 '+btn('disconnectDraw','结束为和','smallText')):'对方离线 · 棋钟继续'
  }
 }
 if(notice&&notice.innerHTML!==html)notice.innerHTML=html
}
setInterval(()=>{if(room&&page==='room')renderNetwork()},500)
function audienceHTML(){
 if(!room.cfg.watch)return ''
 const people=room.host?(room.guests||[]):[]
 return `<div class="labelrow">观战席<small>${room.watchers||0} 人</small></div>`+people.map(p=>`<div class="rosterItem">${mark(p.icon)}<span>${esc(p.name)}</span>${btn('kickWatch','移出','smallText','','data-v="'+p.key+'"')}</div>`).join('')
}
function showRoomInfo(){
 const r=room,viewer=spectating(),enemy=r[opp(r.me)]
 modal('roomInfo',viewer?'好友观战':'好友房 · '+roomText(r.code),`<div class="detailSheet">${details(r)}</div>
 <p class="localOnly" hidden>当前仅本机可用，暂时无法分享邀请链接。</p>
 <div class="roomTools">${btn('copyCode','复制房间号','outline','copy')}${btn('copyLink','复制入座链接','outline','link')}${r.cfg.watch?btn('copyWatch','复制观战链接','outline','image'):''}
 ${!viewer?btn('pairOut','换设备接续','outline','swap'):''}${btn('rules','行棋规则','outline','help')}</div>
 ${r.locked?'<p class="fineprint">已设进房密码，请另行告诉受邀棋友。</p>':''}
 ${r.host&&r.status==='waiting'&&enemy?'<div class="rosterItem">'+mark(enemy.icon)+'<span>'+esc(enemy.name)+'</span>'+btn('kick','移出棋友','smallText','','data-v="'+r.rev+'"')+'</div>':''}
 <div id="audience">${audienceHTML()}</div>`)
 refreshInvite()
}

async function watch(id){
 while(id===syncId&&room){
  try{
   pollCtrl=new AbortController()
   const ctl=pollCtrl,t=setTimeout(()=>ctl.abort(),19500)
   let r
   try{r=await api('wait',{code:room.code,rev:netError?-1:room.rev,...(!netError?cursor(room):{})},ctl.signal)}finally{clearTimeout(t)}
   if(id!==syncId||!room)return
   if(r.closed)return endRoom(id,room.code,'已离开房间或被房主移出')
   if(netError){netError=false;dropStart=nextRetry=0;toast('已恢复连接')}
   if(r.delta){
    const next=updated(room,r.delta)
    if(!next){await resync();continue}
    if(next!==room)receive(next)
   }else if(r.room)receive(r.room)
   else syncPresence(r)
   renderNetwork()
  }catch(e){
   if(id!==syncId)return
   if(e.status===404||e.status===403)return endRoom(id,room.code,'房间已关闭')
   netError=true
   if(!dropStart)dropStart=Date.now()
   const delay=Math.min(5200,1500+Math.floor((Date.now()-dropStart)/10000)*850)
   nextRetry=Date.now()+delay;renderNetwork();await new Promise(r=>setTimeout(r,delay))
  }
 }
}
async function resync(){
 if(!room)return
 const {code}=room,id=syncId
 try{
  const {room:r}=await api('sync',{code},null,6000)
  if(!current(id,code))return
  netError=false;dropStart=nextRetry=0;receive(r);renderNetwork()
  if(exitIntent?.phase==='unknown')exitFeedback(exitIntent,'retry')
  return true
 }catch(e){
  if(!current(id,code))return
  if(e.status===403||e.status===404)return endRoom(id,code,'房间已关闭或已离开')
  netError=true;renderNetwork()
 }
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden){resync();refreshLobby();arm()}else stopAuto()})
window.addEventListener('online',()=>{if(netError)pollCtrl?.abort();resync();refreshLobby()})
window.addEventListener('pagehide',cancelReview)
window.addEventListener('pageshow',e=>{if(e.persisted)refreshLobby()})
window.addEventListener('storage',e=>{if(e.key==='chess_token'&&e.newValue!==identity)location.reload()})
window.addEventListener('offline',()=>{if(!room)return;netError=true;dropStart=Date.now();nextRetry=0;pollCtrl?.abort();renderNetwork()})
let pendingMove=null
function previewMove(m){
 if(netError){toast('连接恢复后再落子');resync();return}
 if(!room||pending||pendingMove||room.turn!==room.me||page!=='room'||sand||room.status!=='playing')return
 const r=room,board=$('#board'),latest=play(r.moves.at(-1)?.fen||r.start,m,r.moves.length)
 const token={game:r.game,rev:r.rev,latest,board,at:performance.now()}
 pendingMove=token
 draw(board,{fen:latest.fen,latest,rev:r.me==='black',me:r.me,can:false,animate:true})
 board.setAttribute('aria-busy','true')
 const ops=$('.opbar')
 if(ops)ops.inert=true
 const timer=setTimeout(()=>{if(pendingMove===token&&$('.mine .pname small'))$('.mine .pname small').textContent='正在同步…'},450)
 sendAction('move',m).finally(()=>{
  clearTimeout(timer)
  if(pendingMove!==token)return
  pendingMove=null
  if(page==='room'&&room?.game===r.game&&!sand)drawRoom()
 })
}
const finaleDelay=()=>prefs.fx==='full'?1270:prefs.fx==='off'?90:610
function receive(r){
 if(!room||room.code!==r.code||r.rev<room.rev)return
 if(r.rev===room.rev&&r.seatKey===room.seatKey){syncPresence(r);return}
 const old=room;room=r;rememberSeat(r)
 if(r.me!=='watch'&&r.status!=='ended'&&(old.game!==r.game||old.status!==r.status))noteSeatActivity()
 const newMove=old.game===r.game&&old.moves.length+1===r.moves.length
 const ended=r.status==='ended'&&old.status!=='ended'
 const prev=pendingMove,confirmed=newMove&&prev?.game===r.game&&prev.rev===old.rev&&prev.latest.fen===r.moves.at(-1).fen
 const keep=confirmed&&prev.board.isConnected?prev.board:null
 if(prev?.game===old.game)pendingMove=null
 if(exitIntent&&!validExit(exitIntent))cancelChangedExit()
 if(!exitIntent&&actionSettled(pending,old,r))pending=false
 if(r.game!==old.game||ended||old.status!==r.status){
  if(!exitIntent)closeModal()
  closeSand(false);clearFx();animating=false;go('room')
 }
 if(page!=='room')return
 if(sand){
  $('#sandChanged').textContent='实战已更新'
  const box=$('.sandClock')
  if(box)box.innerHTML='<small>实战倒计时 · '+color(r.turn)+'</small><div class="clock" data-clock="'+r.turn+'"></div>'
  clocks()
  if(!spectating()&&r.offer&&r.offer.side!==r.me)toast('对方发来请求，返回实战可处理')
  return
 }
 if(r.reply&&r.reply.at!==old.reply?.at)toast(r.reply.cancel?'请求已撤回':(r.reply.kind==='undo'?'悔棋':'求和')+(r.reply.accept?'已同意':'被拒绝'))
 if(ended&&r.result.call&&newMove){
  animating=true;drawRoom(!keep,keep)
  const id=++moveToken
  const img=new Image();img.src='/assets/字'+r.result.call+'.webp'
  primedFor(endSounds)
  setTimeout(()=>{
   if(id!==moveToken||page!=='room'||r.game!==room?.game)return
   finale(r.result.call,()=>{animating=false;if(room&&page==='room')drawRoom()})
  },keep?Math.max(60,finaleDelay()-(performance.now()-prev.at)):finaleDelay())
 }else drawRoom(newMove&&!keep,keep)
}
async function sendAction(op,extra={}){
 if(pending||!room||exitIntent)return
 if(op==='again')cancelReview()
 const request=pending={op}
 const {code,game,rev}=room,id=syncId
 try{
  const data=op==='again'||op==='ready'?await submitVote(api,op,room,refreshLobby):
   await api(op,{code,rev,...cursor(room),...extra})
  if(pending!==request||!current(id,code)||room.game!==game)return
  if(data.delta){
   const next=updated(room,data.delta)
   if(!next)await resync()
   else if(next!==room)receive(next)
  }else if(data.room)receive(data.room)
 }catch(e){
  if(pending!==request||!current(id,code))return
  if(!exitIntent)toast(e.message)
  await resync()
 }finally{
  if(pending===request&&current(id,code)){
   pending=false
   if(exitIntent?.phase==='queued')commitExit(exitIntent)
  }
 }
}
const formatTime=ms=>ms==null?'不限时':(human(Math.floor(Math.max(0,Math.ceil(ms/1000))/60))+':'+human(Math.max(0,Math.ceil(ms/1000))%60))
function link(){
 const base=shareBase(inviteOrigin)
 return base?base+'/xiangqi?room='+room.code:''
}
function refreshInvite(){
 const holder=$('.qrcode'),url=link()
 for(const b of $$('[data-a=copyLink],[data-a=copyWatch]')){
  b.hidden=!url
  b.title=url+(url&&b.dataset.a==='copyWatch'?'&watch=1':'')
  if(url&&b.closest('.invite'))b.innerHTML=icon('link')+(url.startsWith('https:')?'复制公网邀请链接':inviteOrigin?'复制局域网链接':'复制邀请链接')
 }
 for(const el of $$('.localOnly'))el.hidden=!!url
 if(!holder)return
 const tip=$('.inviteTip')
 if(tip)tip.hidden=!url
 holder.hidden=!url
 if(holder.dataset.url===url)return
 holder.dataset.url=url
 if(!url){holder.replaceChildren();return}
 QRCode.toDataURL(url,{width:240,margin:3,color:{dark:'#102b23',light:'#fff7dd'}})
  .then(src=>{if(holder.dataset.url===url)holder.innerHTML='<img alt="扫码入座" src="'+src+'">'})
  .catch(()=>{if(holder.dataset.url===url)holder.textContent='请复制链接'})
}
function cfgTime(cfg,c){
 const t=cfg[c]
 return (t.total?t.total/60+' 分':'局时不限')+' · '+(t.step?t.step+' 秒/步':'步时不限')+(t.inc?' · 加 '+t.inc+' 秒':'')
}
function details(r){return `<h3>${giveText(r.cfg.remove)}</h3><div class="ruleDetails"><p>红方　${cfgTime(r.cfg,'red')}</p><p>黑方　${cfgTime(r.cfg,'black')}</p></div>`}
function player(r,c,wait=false){
 const p=r[c],self=c===r.me,turn=r.status==='playing'&&r.turn===c
 const bottom=spectating()?(viewingBlack?'black':'red'):r.me
 return `<div class="player ${turn?'turn':''} ${c===bottom?'bottom':'opponent'} ${self?'mine':''} ${c}">
  ${p?mark(p.icon??0,c):'<span class="emptySeal">'+color(c)[0]+'</span>'}
  <div class="pname"><b>${p?esc(p.name):'虚位以待'}</b><small>${color(c)}${self?' · 我':p?' · <span data-online="'+c+'"></span>':''}${!wait&&turn?' · 行棋中':''}</small></div>
  ${wait?'<span class="rdy '+(p?.ready?'ok':'')+'">'+(p?(p.ready?'已准备':'未准备'):'待入座')+'</span>':'<div class="clock" data-clock="'+c+'">'+formatTime(r.left?.[c])+'</div>'}
 </div>`
}
const roomHeader=()=>{
 header(btn('roomInfo','<span>'+(spectating()?'观战':'好友房')+'</span> '+roomText(room.code)+icon('chev',16),'roomCode','','aria-label="房间菜单 '+roomText(room.code)+'"'),spectating()?'退出观战':room.status==='waiting'?(room.host?'解散房间':'退出房间'):'返回大厅')
 if(room.status==='waiting'||spectating())head.querySelector('.back').classList.add('roomExit')
}
function drawRoom(animate=false,keep=null){
 const r=room,viewer=spectating(),c=viewer?(viewingBlack?'black':'red'):r.me,h=opp(c),waiting=r.status==='waiting',done=r.status==='ended'
 roomHeader()
 const audience=r.cfg.watch?btn('roomInfo','<span id="watchCount">'+(r.watchers||0)+' 人观战</span>','smallText','image'):''
 const watchLink=r.cfg.watch?btn('copyWatch','复制观战链接','smallText','link'):''
 if(waiting){
  main.innerHTML=`<section class="arena setup waiting"><aside class="aside">${details(r)}${btn('rules','行棋规则','quiet','help')}</aside>
   <div class="boardbox"><div id="board"></div></div><aside class="panel control waitPanel">
   <div class="titlebar"><h2>${viewer?'好友观战':'好友房'}${r.locked?' <small>有密码</small>':''}</h2>${r.host?btn('edit','修改设置','smallText','settings'):btn('rules','行棋规则','smallText','help')}</div>
   <div class="invite"><div class="qrcode"></div><div><small>邀请棋友 · 房间号</small><strong>${roomText(r.code)}</strong><small class="localOnly" hidden>当前仅本机可用</small>${btn('copyLink','复制邀请链接','textGold','link','title="'+esc(link())+'"')}</div></div>
   ${r.cfg.watch?'<div class="watchLine">'+audience+watchLink+'</div>':''}
   ${line}<div class="readylist">${player(r,'red',true)}${player(r,'black',true)}</div>${line}
   <section class="compactSummary">${details(r)}</section>
   <p class="tiny${!viewer&&!r[h]?' inviteTip':''}">${viewer?'双方准备后将自动进入观战席':r[h]?'双方准备后开局，红方先行':r.locked?'请将密码单独告诉好友':'把链接发给棋友，或扫码入座'}</p>
   ${viewer?btn('back','退出观战','outline primary'):btn('ready',r[c].ready?'取消准备':r[h]?'准备开局':'等待对方加入','gold primary','',r[h]?'':'disabled')}
   <div class="waitActions">${btn('roomInfo','房间管理','subprimary','settings')}${r.host&&r[h]?btn('kick','移出棋友','subprimary','','data-v="'+r.rev+'"'):btn('rules','行棋规则','subprimary')}</div>
   </aside></section>`
 }else{
  const o=viewer?null:r.offer
  const offer=o?`<div class="offer">${o.side===c?'已申请':'对方申请'}${o.kind==='undo'?'悔棋 '+o.count+' 手':'和棋'}${o.side===c?btn('cancelReq','撤回','textGold'):btn('decline','拒绝')+btn('accept','同意','gold')}</div>`:''
  const quick=done?'':`<div class="miniops">${btn('undo','悔棋','','undo',o||r.moves.length<(r.turn===c?2:1)?'disabled':'')}${btn('draw','求和','','equal',o?'disabled':'')}${btn('resign','认输','','flag')}</div>`
  const viewerTools=btn('viewFlip','翻转棋盘','outline','swap')+btn('moves','棋谱','gold','book')+(done?btn('back','退出观战','subprimary'):'')
  main.innerHTML=`<section class="arena live ${viewer?'watching':''}"><aside class="aside">${details(r)}${btn('rules','行棋规则','quiet','help')}${r.cfg.watch?watchLink:btn('copyLink','复制房间链接','quiet','link')}</aside>
   <div class="boardbox"><div id="board"></div></div>
   <aside class="panel control playcol">
   ${player(r,h)}<div class="movespace">${line}<div class="titlebar"><h3>对局棋谱</h3>${audience||'<small>第 '+(Math.floor(r.moves.length/2)+1)+' 回合</small>'}</div>${recordList(r.moves)}${line}</div>
   ${player(r,c)}
   <div class="opbar">${viewer?viewerTools:offer+(!done?btn('sandbox','沙 盘','gold primary','sand')+btn('moves','棋谱','outline mobileOnly','book'):'')+quick}</div></aside></section>`
  const list=$('.record')
  if(list)list.scrollTop=list.scrollHeight
  if(done&&!animating)result(r)
 }
 refreshInvite()
 if(keep){
  keep.removeAttribute('aria-busy')
  $('#board').replaceWith(keep)
 }else draw($('#board'),{fen:r.moves.at(-1)?.fen||r.start,rev:c==='black',latest:r.moves.at(-1),me:c,quiet:waiting,can:!viewer&&r.status==='playing'&&r.turn===c,animate,onMove:previewMove})
 renderNetwork();clocks()
}

function recordList(moves,at=-1){
 return '<div class="record">'+(moves.length?moves.reduce((s,m,i)=>s+(i%2===0?'<div class="moveRow"><em>'+String(1+Math.floor(i/2)).padStart(2,'0')+'</em>':'')+btn('goto',m.note,(i+1===(at<0?moves.length:at)?'on ':'')+m.side,'',at<0?'disabled':'data-v="'+(i+1)+'"')+(i%2||i===moves.length-1?'</div>':''),''):'<p class="empty">红方先行</p>')+'</div>'
}
function result(r){
 const win=r.result.winner,res=win?color(win)+'胜':'和棋'
 const view=spectating(),mood=view?'neutral':!win?'draw':win===r.me?'won':'lost'
 const sign=view?'观战结束':({draw:'平分秋色',won:'旗开得胜',lost:'再战一局'})[mood]
 modal('result',view?'本局结束':mood==='won'?'胜局':mood==='lost'?'负局':'和局',`<div class="result ${mood}">
 <div class="verdict"><i></i><img class="resultWord" alt="${res}" src="/assets/字${res}.webp"><i></i></div>
 <div class="resultSeal">${sign}</div>
 <div class="sidesEnd">${mark(r.red.icon??0,'red')}<b>${esc(r.red.name)}</b><span>对</span><b>${esc(r.black.name)}</b>${mark(r.black.icon??0,'black')}</div>
 <p>${r.result.call&&r.result.call!==r.result.reason?r.result.call+' · ':''}${r.result.reason}　共 ${r.moves.length} 手</p>${line}
 ${!view&&r.again.includes(opp(r.me))?'<p class="textGold">对方邀请你换边再战</p>':''}</div>
 ${view?btn('back','退出观战','gold primary'):'<div class="actions">'+btn("again",r.again.includes(r.me)?"已邀请对方":"换边再战","outline","",r.again.includes(r.me)?"disabled":"")+btn("review","复盘分析","gold","book",'data-v="'+r.game+'"')+'</div>'+btn("home","返回大厅","subprimary")}`)
}

function clocks(){
 if(!room||room.status!=='playing'||page!=='room')return
 const elapsed=Math.max(0,Date.now()+serverDelta-room.since)
 for(const timer of $$('[data-clock]')){
  const c=timer.dataset.clock,t=room.left[c],turn=room.turn===c
  const total=t===null?null:t-(turn?elapsed:0),step=room.cfg[c].step*1000
  const urgency=turn&&Math.min(total??Infinity,step?step-elapsed:Infinity)<=10000
  const html=formatTime(total)+(step?'<small>步时 '+formatTime(step-(turn?elapsed:0))+'</small>':'')
  if(timer.innerHTML!==html)timer.innerHTML=html
  timer.classList.toggle('low',urgency)
 }
}
setInterval(clocks,175)
async function copy(s){
 try{if(navigator.clipboard)await navigator.clipboard.writeText(s)
 else{const tmp=document.createElement('textarea');tmp.value=s;tmp.style='position:fixed;opacity:0';document.body.appendChild(tmp);tmp.select();const ok=document.execCommand('copy');tmp.remove();if(!ok)throw Error()}
 toast('已复制，可直接发给棋友')
 }catch{modal('copy','长按选择并复制',`<input value="${esc(s)}" readonly>`);overlay.querySelector('input').select()}
}


function sandbox(branch='',storedIndex=0){
 stopAuto();closeModal()
 const replay=page==='review',g=replay?review.game:room,i=replay?review.i:g.moves.length
 const f=i?g.moves[i-1].fen:g.start
 sand={replay,g,i,fen:f,idx:0,line:[],rev:replay?review.flip:g.me==='black',source:g.rev}
 if(replay&&branch){
  let base=f
  for(const m of (branch==='saved'?review.branches[i]?.[storedIndex]?.line:review.values[i]?.pv)||[]){
   const q=play(base,m,1);sand.line.push(q);base=q.fen
  }
  sand.idx=branch==='saved'?sand.line.length:Math.min(1,sand.line.length)
 }
 document.body.classList.add('inSand');$('#world').inert=true;drawSand()
}
function drawSand(animate=false){
 const s=sand
 const latest=s.line[s.idx-1],f=latest?.fen||s.fen,b=pos(f)
 const state=latest?.result
 layer.innerHTML=`<section class="arena sandStage"><div class="boardbox"><div id="sandboxBoard"></div></div><aside class="control panel sandboxCol">
 <div class="titlebar"><h2>${icon('sand',26)} 沙盘推演</h2>${tool('flip','swap','翻转棋盘')}</div>
 <p>${s.replay?'原谱第 '+s.i+' 手':'仅自己可见'} · 推演 ${s.idx} 手</p>
 ${!s.replay?`<div class="sandClock"><small>实战倒计时 · ${color(room.turn)}</small><div class="clock" data-clock="${room.turn}"></div></div><div id="sandChanged">${s.source!==room.rev?'实战已更新':''}</div>`:''}
 <h3>${state?state.reason:color(b.turn)+'行棋'}</h3>
 <div class="sandMoves">${recordList(s.line,s.idx)}</div>
 <div class="navset">${tool('sandPrev','undo','后退',!s.idx?'disabled':'')}${tool('sandNext','redo','前进',s.idx===s.line.length?'disabled':'')}${tool('resetSand','restart','重置推演')}</div>
 <div class="sandBottom">${s.replay?btn('saveLine','保存分支','outline','',''+(s.idx?'':'disabled')):''}${btn('closeSand',s.replay?'返回复盘':'返回实战','gold')}</div>
 </aside></section>`
 draw($('#sandboxBoard'),{fen:f,rev:s.rev,me:b.turn,latest,animate,sandbox:true,can:!state,onMove:m=>{s.line.length=s.idx;s.line.push(play(f,m,1));s.idx++;drawSand(true)}})
 const current=$('#sand .record .on');if(current)current.scrollIntoView({block:'nearest'})
 clocks()
}
function closeSand(refresh=true){
 if(!sand)return
 layer.innerHTML='';sand=null;document.body.classList.remove('inSand');$('#world').inert=false
 if(refresh){if(page==='room')drawRoom();else if(page==='review')drawReview()}
}
async function saveLine(){
 const s=sand,owner=review
 await savePrivateLine(api,owner,s.i,s.line.slice(0,s.idx).map(({from,to})=>({from,to})))
 if(review!==owner)return
 refreshBranches(owner,s.i)
 if(sand!==s)return
 toast('已保存'+(s.i?'第 '+s.i+' 手':'初始局面')+'的推演分支')
}
const dateLabel=t=>{let d=new Date(t);return d.getFullYear()+'-'+human(d.getMonth()+1)+'-'+human(d.getDate())}
const timeLabel=t=>human(new Date(t).getHours())+':'+human(new Date(t).getMinutes())
async function historyView(keep=false){
 if(!keep)nameFilter=filter=dateFilter=''
 review?.branchCtrl?.abort();closeModal();stopPoll();room=null;review=null;history.replaceState(null,'',location.pathname)
 go('history');header('历史记录','返回大厅')
 main.innerHTML=`<section class="panel archives enter"><div class="titlebar"><h2>历史记录</h2><small id="gameCount"></small></div>
 <div class="searchFilters"><input id="filterName" maxlength="60" aria-label="对手或房间号" placeholder="对手或房间号" value="${esc(nameFilter)}"><div class="dayPicker"><input type="date" id="filterDate" aria-label="对局日期" value="${dateFilter}" data-empty="${!dateFilter}"><span aria-hidden="true">全部日期</span></div><select id="filterResult" aria-label="对局胜负">${['','胜','负','和'].map(x=>'<option value="'+x+'" '+(x===filter?'selected':'')+'>'+(x?'我方'+x:'全部结果')+'</option>').join('')}</select>${tool('clearFilters','reset','清除筛选')}</div>
 <div id="historyRows">正在读取棋谱…</div><div id="archiveNav"></div><small>可在「我的战绩」生成接续码，换设备继续复盘。</small></section>`
 return showHistory(keep?'keep':'reset')
}
const loadRecords=recordsLoader(api,(rows,data)=>{
 $('#gameCount').textContent=data.total+' 局'
 $('#archiveNav').innerHTML=pager(data,true)
 const filtered=filter||dateFilter||nameFilter.trim()
 rows.innerHTML=data.games.map(g=>`<button class="historyRow" data-a="review" data-v="${esc(g.game)}">
 <span class="seal ${g.outcome==='胜'?'red':''}">${g.outcome}</span><b>${esc(g.red)}<i> 对 </i>${esc(g.black)}</b><span>${esc(g.result.call||g.result.reason)} · ${g.count} 手</span>
 <small>${dateLabel(g.ended)}　${timeLabel(g.ended)}<br>房间 ${esc(g.code)}</small><span class="textGold">复盘 ${icon('go',16)}</span></button>`).join('')||
 '<div class="emptySpace">'+icon('book',46)+'<h3>'+(filtered?'没有匹配的对局':'尚无棋谱')+'</h3><p>'+(filtered?'可以更换筛选条件':'对局结束后，棋谱会自动保存在这里。')+'</p>'+btn(filtered?'clearFilters':'home',filtered?'清除筛选':'返回大厅','outline')+'</div>'
})
function showHistory(target='reset',delay=0){
 return loadRecords({kind:'xiangqi',q:nameFilter,date:dateFilter,outcome:filter},target,delay)
}
async function openReview(id){
 const fromHistory=page==='history'
 const data=await loadReview(api,id)
 if(!data)return
 closeModal();clearFx();stopPoll();room=null
 history.replaceState(null,'',location.pathname+'?review='+encodeURIComponent(id))
 go('review')
 const cache={quick:{},deep:{}}
 review={...data,fromHistory,i:0,cache,mode:'quick',values:cache.quick,branches:data.branches||{},branchValues:{},rated:{},flip:data.game.me==='black',working:false,analysing:false,failed:false}
 header('历史记录　/　复盘分析','历史记录')
 drawReview()
 if(blocked(review.engine))await analyse(true)
}
function verdict(n){if(!n)return '和棋';return color(n)+'胜'}
function score(v){
 if(!v)return '分析中'
 if(v.terminal)return v.score<0?'黑方胜':'红方胜'
 if(v.mate)return (v.mate>0?'红':'黑')+'方 '+Math.abs(v.mate)+' 步杀'
 return (v.score>0?'+':'')+(v.score/100).toFixed(2)
}
function delta(i){
 if(!i)return null
 const {values:v,game:g}=review
 return rankMove(g.moves[i-1],v[i-1],v[i])?.label||null
}
function chart(){
 const {game:g,values:v,i}=review,n=g.moves.length
 const mapped=Object.keys(v).map(Number).sort((a,b)=>a-b),x=k=>6+k*328/(n||1),y=s=>49-Math.tanh(s/440)*40
 let path='',dots=''
 for(const k of mapped){
  const u=x(k),w=y(v[k].score);path+=(v[k-1]?'L':'M')+u+' '+w
  const label=delta(k);if(label&&label!=="首选")dots+=`<circle cx="${u}" cy="${w}" r="4" fill="${label==="妙手"?"#85efb2":"#ff865b"}"/>`
 }
 return `<svg class="graph" id="graph" viewBox="0 0 340 98" preserveAspectRatio="none" role="img" aria-label="局势曲线，正值红方优势"><defs><linearGradient id="wash" x1="0%" y1="0%" x2="0%" y2="100%"><stop stop-color="#f8cb73" stop-opacity=".36"/><stop offset="100%" stop-color="#f8cb73" stop-opacity=".02"/></linearGradient></defs>
 <path d="M5 49H336" stroke="#fff4cc48" stroke-dasharray="4 4"/><path d="M5 93H336" stroke="#fffcce38"/>
 ${mapped.length===n+1?'<path fill="url(#wash)" d="'+path+' L334 93H6Z"/>':''}
 <path d="${path}" fill="none" stroke="#fbd485" stroke-width="2.4" stroke-linejoin="round"/>${dots}<path d="M${x(i)} 3V94" stroke="#e9ebd3" stroke-width="1.2"/>${v[i]?`<circle cx="${x(i)}" cy="${y(v[i].score)}" r="4.3" fill="#f3f8e6"/>`:''}</svg>`
}
function insight(v,w,m,issue){
 if(!m||!v||!w||!v.pv.length)return ''
 const same=v.pv[0].from===m.from&&v.pv[0].to===m.to
 const side=color(m.side),enemy=color(opp(m.side)),reply=w.pv[0]?.note
 if(w.terminal)return side+'以'+m.note+(m.result?.reason==='困毙'?'困毙对方':'将死对方')+'。'
 if(issue==='漏杀')return side+'错过了 '+Math.abs(v.mate)+' 步杀，可在沙盘试走。'
 if(issue==='败着'&&reply&&w.mate)return enemy+'可走'+reply+'，形成 '+Math.abs(w.mate)+' 步杀。'
 if(issue==='妙手')return '这步与引擎首选一致，'+(m.call?'形成'+m.call+'。':'取得进攻机会。')
 if(issue&&!same)return '实战后，红方视角的评估从 '+score(v)+' 变为 '+score(w)+'。'
 if(same)return '实战与首选一致。'+(reply?'预计'+enemy+'应以'+reply+'。':'')
 return ''
}
function analysisTabs(r){
 return '<div class="seg depthModes">'+['快速分析','深度分析'].map((name,i)=>btn('depth',name,r.mode===(i?'deep':'quick')?'on':'','','data-v="'+(i?'deep':'quick')+'"')).join('')+'</div>'
}
function reportModal(){
 const r=review,report=reportFor(r.game,r.values)
 const {stats,top,text}=report
 stopAuto()
 modal('report','整局总结',`<p class="reportText">${esc(text)}</p>
 <div class="statCompare"><div class="red">${mark(r.game.red.icon??0,'red')}<span>红方准确率<b>${report.red}</b></span></div>
 <div class="black">${mark(r.game.black.icon??0,'black')}<span>黑方准确率<b>${report.black}</b></span></div></div>
 <div class="compareTable">${[['引擎首选','best'],['妙手','good'],['失误与漏杀','bad']].map(([label,key])=>'<p><b>'+stats.red[key]+'</b>'+label+'<b>'+stats.black[key]+'</b></p>').join('')}</div>
 ${top.length?'<div class="labelrow">本局关键着<small>点击回到落子前</small></div>':''}
 <div class="highlights">${top.map(x=>btn('highlight','<span>第 '+x.ply+' 手</span><strong>'+color(x.side)+'　'+x.note+'</strong><em class="'+(x.label==='妙手'||x.same?'good':x.label?'bad':'')+'">'+(x.label||'变化')+'</em>'+icon('go',16),'','','data-v="'+(x.ply-1)+'"')).join('')}</div>
 <p class="fineprint">${r.mode==='deep'?'深度':'快速'}分析 · 皮卡鱼。准确率按每手落子前后的局势损失估算，首选着计满分。妙手和失误由本站按战术与分差标注，搜索时间会影响结果。</p>`)
}
function reviewAnalysis(){
 const r=review,i=r.i,g=r.game,m=g.moves[i],curr=r.values[i],best=curr?.pv[0],issue=delta(i+1),n=g.moves.length
 const unavailable=blocked(r.engine)
 const modes=(r.engine?.message?'<p class="engineInfo">'+esc(r.engine.message)+(unavailable?' 仍可回放、推演和导出棋谱。':'')+'</p>':'')+
  (unavailable?'':analysisTabs(r))+'<p class="analysisWait" role="status">'+esc(r.notice)+'</p>'
 if(unavailable&&!Object.keys(r.values).length)return modes
 if(!r.analysing)return `<div class="analysisIntro">${modes}<p>${r.mode==='deep'?'每局面约 1 秒，适合细看关键变化。':'先看局势起伏和三处关键着。'}</p>${btn('analyse','分析棋局','gold primary','bars')}</div>`
 const done=Object.keys(r.values).length,complete=done===n+1,reason=insight(curr,r.values[i+1],m,issue)
 const tips=Object.keys(r.values).map(Number).filter(x=>x&&delta(x)&&!['首选','妙手'].includes(delta(x)))
 const report=complete?reportFor(g,r.values):null
 return `${modes}<div class="scoreline"><span>红方视角　<b>${score(curr)}</b></span><small>${curr?.depth?'深度 '+curr.depth+' · ':''}${r.failed?'未完成':complete?'完成分析':done+' / '+(n+1)}</small></div>
 ${chart()}<div class="sides"><small>开局</small>${tips.length?btn('key','失分 · '+tips.length+' 处 ›','smallText'):''}<small>第 ${n} 手</small></div>
 ${report?btn('report','<span>整局总结</span><small>红 '+report.red+'　黑 '+report.black+'</small>'+icon('go',15),'summaryButton'):''}
 ${!unavailable&&!complete?(r.working?btn('stopAnalysis','停止分析','smallText'):btn('analyse','继续分析','outline primary')):''}
 ${m?`<div class="comparison"><div><span class="bad">实战</span>${m.note}　<small class="${['首选','妙手'].includes(issue)?'good':'bad'}">${issue||''}</small></div>
 <div><span class="good">建议</span>${best?.note||(r.working&&!unavailable?'正在计算':'暂无分析')}</div></div>`:'<p>本局结束 · '+g.result.reason+'</p>'}
 ${reason?'<p class="insight">'+reason+'</p>':''}
 ${best&&m?'<div class="variation">'+curr.pv.map(u=>u.note).join('　')+'</div>':''}
 ${r.branchValues[i]?'<div class="good">保存分支末局　'+score(r.branchValues[i])+'</div>':''}
 ${best&&m?btn('tryBest','试走建议','smallText','sand'):''}`
}
function modeSelect(v){
 const r=review
 if(!r||v===r.mode)return
 const running=r.analysing
 ++analysisCycle;analysisCtrl?.abort();r.working=false;r.failed=false;r.analysing=false;r.notice=""
 r.mode=v;r.values=r.cache[v];r.branchValues={}
 if(running)analyse()
 else drawReview()
}
function lineText(r,line){
 const b=pos(r.i?r.game.moves[r.i-1].fen:r.game.start)
 return line.map(m=>{const note=notation(b,m);b.play(m);return note}).join('　')
}
function listBranches(){
 const r=review,items=r.branches[r.i]||[]
 stopAuto()
 modal('branches',(r.i?'第 '+r.i+' 手':'初始局面')+' · 沙盘分支',`<p class="fineprint">本局面已存 ${items.length} / 12 条，仅自己可见。</p><div class="branchRows">${items.map((v,j)=>`<div class="branchItem">
 <div class="titlebar"><h3>${esc(v.label)}</h3><span data-eval="${esc(v.id)}">${r.rated[r.mode+v.id]?score(r.rated[r.mode+v.id]):v.line.length+' 手'}</span></div>
 <p>${lineText(r,v.line)}</p>
 <div>${[['branch','试走'],['branchScore','分析分支'],['labelBranch','改名'],['dropBranch','删除']].filter(([a])=>a!=='branchScore'||!blocked(r.engine)).map(([action,label])=>btn(action,label,'smallText','','data-v="'+j+'"')).join('')}</div></div>`).join('')}</div>
 ${btn('emptyLine','新建分支','gold primary','sand')}`)
}
function refreshBranches(r,ply){
 const list=r.branches[ply]||[]
 if(list.length)r.lines[ply]=list[0].line
 else delete r.lines[ply]
 delete r.branchValues[ply]
}
async function renameLine(form){
 const r=review
 if(!await renameBranch(api,r,form,$('#branchName').value)||r!==review||r.i!==Number(form.dataset.ply))return
 if(form.isConnected){closeModal();listBranches()}
 else if(modalKind==='branches')listBranches()
}
async function deleteBranch(branch){
 const r=review,ply=r.i
 await removePrivateLine(api,r,ply,branch)
 if(r!==review)return
 refreshBranches(r,ply)
 if(r.i!==ply||sand||modalKind&&modalKind!=='branches')return
 drawReview()
 if(r.branches[ply].length)listBranches()
 else if(modalKind==='branches')closeModal()
}
async function rateBranch(v){
 const r=review,ply=r.i,mode=r.mode,entry=r.branches[ply][Number(v||0)]
 const target=$('[data-eval="'+entry.id+'"]')
 if(target)target.textContent='分析中…'
 try{
  const args={game:r.game.game,ply,branch:entry.id,mode}
  const ctrl=r.branchCtrl=new AbortController()
  const x=await withProgress(()=>api('analysis',args,ctrl.signal),ctrl.signal,t=>{
   if(target?.isConnected)target.textContent=t||'分析中…'
   else if(t)toast(t)
  })
  if(!x)return
  if(r!==review||r.mode!==mode)return
  r.rated[mode+entry.id]=x.evaluation
  if(target?.isConnected)target.textContent=score(x.evaluation)
  else{
   r.branchValues[ply]=x.evaluation
   if(!r.analysing)analyse();else drawReview()
  }
 }catch(e){
  if(target?.isConnected)target.textContent='未完成'
  if(r===review&&e.engine){r.engine=e.engine;drawReview()}
  throw e
 }
}

function drawReview(animate=false){
 if(!review||page!=='review')return
 const r=review,g=r.game,m=g.moves[r.i-1],f=m?.fen||g.start,n=g.moves.length
 main.innerHTML=`<section class="arena replay">
 <aside class="aside"><h2>${verdict(g.result.winner)}</h2><p>${esc(g.red.name)}　对　${esc(g.black.name)}</p><p>${dateLabel(g.ended)} · ${g.result.call||g.result.reason}</p>${details(g)}</aside>
 <div class="boardbox"><div id="board"></div></div><div class="control panel reviewPanel">
 <div class="titlebar"><h2>复盘分析</h2><div class="row">${tool('moves','book','对局棋谱')}${tool('flip','swap','翻转棋盘')}${tool('export','download','导出棋谱')}</div></div>
 <div class="mobileSummary">${esc(g.red.name)} 对 ${esc(g.black.name)} · ${verdict(g.result.winner)}</div>
 <div id="analysis">${reviewAnalysis()}</div>
 <div class="reviewFoot">
 <div class="titlebar"><h3>${r.i?m.note:'初始局面'}</h3><span class="smallText">${r.i} / ${n} 手</span></div>
 <input type="range" min="0" max="${n}" value="${r.i}" id="seek" aria-label="棋谱进度" ${!n?'disabled':''}>
 <div class="navset">${[['start','首步'],['prev','上一步'],[auto?'pause':'play',auto?'暂停':'自动播放'],['go','下一步'],['end','末步']].map(([k,t],i)=>tool('nav'+i,k,t,(!n||i<2&&!r.i||i>2&&r.i===n)?'disabled':'')).join('')}</div>
 ${r.lines[r.i]?'<div class="row saved">'+btn('branchList','已存分支 · '+r.branches[r.i].length+' 条','smallText','sand')+ (blocked(r.engine)?'':btn('branchScore','分析分支','smallText','bars'))+'</div>':''}
 ${btn('sandbox','在沙盘试走','gold primary','sand',m?.result?'disabled':'')}
 </div></div></section>`
 reviewBoard(animate)
}
function reviewBoard(animate=false){
 if(!review||!$('#board')||sand)return
 const r=review,latest=r.game.moves[r.i-1],guide=r.values[r.i]?.pv[0]
 draw($('#board'),{fen:latest?.fen||r.game.start,latest,rev:r.flip,animate,guide,actual:guide?r.game.moves[r.i]:null,quiet:true})
}
function stopAuto(){clearInterval(auto);auto=0}
function jumpTo(i,fromAuto=false){
 const r=review;if(!r)return
 if(!fromAuto)stopAuto()
 const j=Math.max(0,Math.min(r.game.moves.length,i)),ani=j===r.i+1;r.i=j
 if(j===r.game.moves.length)stopAuto()
 drawReview(ani)
}
async function analyse(restore=false){
 const r=review;if(!r||r.working||!restore&&blocked(r.engine))return
 r.analysing=true;r.failed=false;r.working=true;r.notice='';drawReview()
 const seq=++analysisCycle,n=r.game.moves.length,mode=r.mode
 const ctrl=analysisCtrl=new AbortController(),{signal}=ctrl
 const notice=text=>{
  if(seq!==analysisCycle||r!==review)return
  r.notice=text
  const el=$('#analysis .analysisWait')
  if(el)el.textContent=text
 }
 try{
  const plan=[r.i,r.i+1,r.i-1,...Array.from({length:n+1},(_,i)=>i)].filter(i=>i>=0&&i<=n&&!r.values[i])
  await runAnalysis({api,game:r.game.game,mode,plan,budget:mode==='deep'?4:6,signal,notice,cacheOnly:restore,
   accept:values=>{
    if(seq!==analysisCycle||r!==review)return
    Object.assign(r.values,values)
    if(r.engine?.status==='busy')r.engine=null
    if($('#analysis'))$('#analysis').innerHTML=reviewAnalysis()
    reviewBoard()
   }})
 }catch(e){
  if(seq!==analysisCycle||r!==review||signal.aborted)return
  if(e.engine)r.engine=e.engine
  else if(!restore){r.failed=true;toast(e.message)}
 }finally{
  if(seq===analysisCycle&&r===review){
   r.working=false;r.notice=''
   if($('#analysis'))$('#analysis').innerHTML=reviewAnalysis()
  }
 }
}
function exportGame(){
 const g=review.game
 const body=['象棋　'+dateLabel(g.ended)+' '+timeLabel(g.ended),'红方 '+g.red.name+'　黑方 '+g.black.name,verdict(g.result.winner)+' · '+g.result.reason,'初始局面 '+g.start,'红方 '+cfgTime(g.cfg,'red'),'黑方 '+cfgTime(g.cfg,'black'),'',...g.moves.map((m,i)=>[i+1,m.note,formatTime(m.left[m.side]),m.call,m.fen].join('  ')),'','推演分支',JSON.stringify(review.branches,null,2)].join('\n')
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\uFEFF',body],{type:'text/plain;charset=utf-8'}));a.download='象棋棋谱-'+dateLabel(g.ended)+'-'+g.code+'.txt';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}


// One confirmation belongs to one room session. The long poll may finish it first.
function clearExit(){
 clearTimeout(exitIntent?.timer)
 exitIntent=null
}
function validExit(x){
 return x===exitIntent&&current(x.id,x.code)&&x.game===room.game&&x.me===room.me&&x.host===room.host&&x.seatKey===room.seatKey&&
  (x.me==='watch'||room.status==='waiting')
}
function cancelChangedExit(){
 clearExit();closeModal()
 toast(room.status==='playing'?'对局已开始，已取消退出。可从右上角暂离棋盘。':'对局或座位已变化，请重新确认。',4200)
}
function canDismiss(x){return ['confirm','unknown','retry'].includes(x.phase)}
function exitFeedback(x,phase){
 if(x!==exitIntent)return
 x.phase=phase
 const busy=!canDismiss(x)
 const msg={
  confirm:x.host?'解散后，所有人将返回大厅，原邀请链接失效。':'退出后将让出棋位，房间仍保留。',
  queued:'正在等待上一项操作完成…',
  sending:x.host?'正在解散房间，请稍候…':'正在退出，请稍候…',
  checking:'正在核实房间状态…',
  retry:'你仍在房间内。请重试，或取消并留在房间。',
  unknown:'暂时无法确认是否退出。已保留房号，联网后将自动核实。'
 }[phase]
 const ok=overlay.querySelector('[data-a=ok]')
 overlay.querySelector('[role=status]').textContent=msg
 for(const b of overlay.querySelectorAll('button'))b.disabled=busy
 ok.textContent=busy?(phase==='checking'?'正在核实…':x.host?'正在解散…':'正在退出…'):phase==='confirm'?'确定':'重试'
 ok.setAttribute('aria-busy',String(busy))
 if(!busy&&phase!=='confirm')ok.focus({preventScroll:true})
}
function requestExit(){
 if(exitIntent)return
 const {me,host}=room
 const x=exitIntent={id:syncId,...seatOf(room)}
 modal('leave',me==='watch'?'退出观战':host?'解散房间':'退出房间',
  '<p role="status"></p><div class="actions">'+btn('close','取消','outline')+btn('ok','确定','gold')+'</div>')
 exitFeedback(x,'confirm')
 if(me==='watch')return commitExit(x)
}
async function commitExit(x){
 if(!x||x!==exitIntent||!canDismiss(x)&&x.phase!=='queued')return
 if(!validExit(x))return cancelChangedExit()
 if(pending)return exitFeedback(x,'queued')
 if(x.phase==='unknown'){
  exitFeedback(x,'checking')
  if(!await resync())return exitFeedback(x,'unknown')
  if(!validExit(x))return
 }
 const {id,code}=x
 exitFeedback(x,'sending')
 x.timer=setTimeout(()=>{
  if(x!==exitIntent)return
  exitFeedback(x,'checking')
  resync()
 },3000)
 try{
  const data=await api('leave',seatOf(x),null,9000)
  if(x===exitIntent&&data.left)return endRoom(id,code)
 }catch{
  // A timeout may mean only the reply was lost. Check membership before retrying.
 }finally{clearTimeout(x.timer)}
 if(x!==exitIntent)return
 exitFeedback(x,'checking')
 const known=await resync()
 if(validExit(x))exitFeedback(x,known?'retry':'unknown')
}
async function returnToLobby(){
 const r=room,id=syncId
 if(r?.status!=='ended'||spectating()||!pending&&!r.again.includes(r.me))return lobby()
 cancelReview()
 let warning=''
 try{
  await api('leave',{...seatOf(r),cancelAgain:true},null,6000)
 }catch(e){
  if(e.status!==409&&e.status!==404)warning='暂时无法确认再战邀请是否已撤回，联网后将核实房间。'
 }
 // A simultaneous acceptance may already have created a different match.
 // Do not dissolve it. The lobby will look up the actual current seat.
 if(!current(id,r.code))return
 // The room number survives a rematch. Honour a request to return to
 // the lobby only until the player commits to the new game.
 if(room.game!==r.game&&(room.status!=='waiting'||room[room.me]?.ready||pending?.op==='ready'||editing||exitIntent))return
 lobby()
 if(warning)toast(warning,4500)
}
async function leaveRoom(){
 if(page==='review')return historyView(review?.fromHistory)
 if(page==='config'&&editing){editing=false;go('room');drawRoom();return}
 if(page==='room'&&(spectating()||room.status==='waiting'))return requestExit()
 if(page==='room'&&room.status==='playing'){
  return ask('暂离棋盘','实战棋钟仍在继续。可从大厅返回本局。','暂离',lobby)
 }
 return returnToLobby()
}
let audition=0
function updateMute(){const t=head.querySelector('[data-a="mute"]');if(t)t.outerHTML=tool('mute',prefs.muted?'muted':'sound',prefs.muted?'开启音效':'静音')}
async function doAction(a,v,el){
 if(exitIntent){
  if(a==='ok')return commitExit(exitIntent)
  if(!['close','shade'].includes(a)||!canDismiss(exitIntent))return
  clearExit()
 }
 switch(a){
  case 'shade':case 'close':
   if(modalKind==='join'){
    const busy=$('#joinForm')?.inert
    joining++;closeModal()
    if(busy)refreshLobby()
    return
   }
   if(modalKind==='result')cancelReview()
   if(modalKind==='result'&&spectating()){closeModal();return}
   if(modalKind==='result'){closeModal();const p=$('.opbar');if(p)p.innerHTML=btn('result','对局结果','gold primary')+btn('review','复盘','outline','','data-v="'+room.game+'"');return}
   closeModal();break
  case 'ok':{let fn=dialogOk;closeModal();await fn?.();break}
  case 'result':result(room);break
  case 'chooseSeal':chooseSeal();break
  case 'seal':tempSeal=+v;$('.sealpick').innerHTML=mark(tempSeal);$('.sealChoices')?.remove();break
  case 'profile':await profile();break
  case 'pairOut':await issuePair();break
  case 'pairIn':showPair();break
  case 'copyPair':await copy($('.pairCode').textContent.replace(/\s/g,''));break
  case 'revoke':await api('pairRevoke');closeModal();toast('接续码已作废');break
  case 'roomOptions':roomOptions();break
  case 'joinMode':showJoin($('#inviteCode').value,!!+v,$('#entryPass').required);break
  case 'roomInfo':showRoomInfo();break
  case 'viewFlip':viewingBlack=!viewingBlack;drawRoom();break
  case 'kick':{
   const {game,rev}=room,target=room[opp(room.me)]
   const changed=()=>toast('棋位已变化，请重新确认要移出的棋友。')
   if(!target||rev!==Number(v)){closeModal();changed();break}
   ask('移出棋友？','将 '+esc(target.name)+' 移出，且不能再次加入该房间。','移出',()=>{
    if(room?.game!==game||room.rev!==rev)return changed()
    return sendAction('kick',{game,rev})
   })
   break
  }
  case 'kickWatch':ask('移出观战席？','这位棋友将无法继续观看本房间。','移出',()=>sendAction('kickWatch',{key:v}));break
  case 'disconnectDraw':ask('结束为和棋？','对方已连续离线两分钟，本局将以和棋结束。','结束为和',()=>sendAction('disconnectDraw'));break

  case 'random':$('#nickname').value=randomName();$('#nickname').focus();$('#nickname').select();break
  case 'rename':modal('rename','棋手信息','<form id="intro">'+nicknameForm(getName())+'</form>');break
  case 'mute':mute();updateMute();if(modalKind==='settings')showSettings();break
  case 'full':if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();break
  case 'settings':showSettings();break
  case 'rules':showRules();break
  case 'haptics':prefs.haptic=!prefs.haptic;save();showSettings();break
  case 'fx':prefs.fx=v;applyTheme(prefs.theme);showSettings();break
  case 'theme':{
   const status=$('#selection')
   el.setAttribute('aria-busy','true')
   if(status)status.textContent='正在载入'+themes[+v].name+'…'
   try{
    if(await selectTheme(+v)){
     $$('.themes button').forEach(t=>{const on=+t.dataset.v===prefs.theme;t.classList.toggle('on',on);t.setAttribute('aria-pressed',String(on))})
     if($('#selection'))$('#selection').textContent=themes[prefs.theme].description
    }
   }finally{
    el.removeAttribute('aria-busy')
    if(status&&!$('.themes [aria-busy]'))status.textContent=themes[prefs.theme].description
   }
   break
  }
  case 'audio':sounds();break
  case 'showFX':{
   clearFx();silence()
   const id=++audition,img=new Image()
   img.src='/assets/字'+v+'.webp'
   el.disabled=true
   await Promise.all([primedFor(endSounds),img.decode().catch(()=>null)])
   if(id!==audition||!el.isConnected)break
   if(prefs.fx==='off')toast(prefs.muted?'已关闭特效并静音':'特效已关闭，当前仅播放音效')
   finale(v,()=>{})
   break
  }
  case 'retryInvite':await enterInvite(codeArg||sessionStorage.getItem('room'),watchArg);break
  case 'home':await returnToLobby();break
  case 'back':await leaveRoom();break
  case 'create':await resumeSeat(true);break
  case 'join':showJoin('',!!active);break
  case 'checkRoom':await refreshLobby();break
  case 'resume':await resumeSeat();break
  case 'edit':openConfig();break
  case 'resetCfg':cfg=defaults();usePass=keepPass=false;draftPass='';drawSetup();break
  case 'cfg':{const [key,x]=v.split('.');if(key==='give'&&cfg.give!==x)cfg.remove=cfg.remove.map(n=>89-n);cfg[key]=x;drawSetup();break}
  case 'preset':for(const c of ['red','black']){cfg[c].total=+v*60;cfg[c].step=+v?60:0;cfg[c].inc=+v?3:0}drawSetup();break
  case 'separate':cfg.separate=!cfg.separate;drawSetup();break
  case 'handicap':cfg.remove=[[],[1],[7],[1,7],[0],[8],[19,25]][+v].map(n=>cfg.give==='red'?n:89-n);drawSetup();break
  case 'submitConfig':await submitConfig();break
  case 'copyCode':await copy(room.code);break
  case 'copyWatch':case 'copyLink':{
   const code=room?.code
   if(isHostMac)await api('who')
   if(!room||room.code!==code)break
   const url=link()+(link()&&a==='copyWatch'?'&watch=1':'')
   if(!url){toast('暂无可分享的地址，请检查网络连接');break}
   await copy(url)
   break
  }
  case 'ready':case 'again':case 'undo':case 'draw':await sendAction(a);break
  case 'accept':case 'cancelReq':case 'decline':await sendAction('reply',{accept:a==='accept'});break
  case 'resign':ask('确认认输？','认输将结束本局，棋谱会存入历史记录。','认输',()=>sendAction('resign'));break
  case 'moves':{
    stopAuto()
    const playing=page==='room',g=playing?room:review.game
    modal('moves','对局棋谱',details(g)+recordList(g.moves,playing?-1:review.i))
    const z=$('#overlay .record .on');if(z)z.scrollIntoView({block:'center'})
    break
  }
  case 'goto':if(sand){sand.idx=+v;drawSand()}else if(page==='review'){closeModal();jumpTo(+v)}break
  case 'sandbox':sandbox();break
  case 'closeSand':closeSand();break
  case 'sandPrev':if(sand.idx)sand.idx--;drawSand();break
  case 'sandNext':if(sand.idx<sand.line.length)sand.idx++;drawSand(true);break
  case 'resetSand':sand.line=[];sand.idx=0;drawSand();break
  case 'flip':if(sand){sand.rev=!sand.rev;drawSand()}else{review.flip=!review.flip;drawReview()}break
  case 'saveLine':await saveLine();break
  case 'history':await historyView();break
  case 'historyPage':await showHistory(+v);break
  case 'clearFilters':nameFilter=filter=dateFilter='';await historyView();break
  case 'review':await openReview(v);break
  case 'depth':modeSelect(v);break
  case 'report':reportModal();break
  case 'highlight':closeModal();jumpTo(+v);break
  case 'branchList':listBranches();break
  case 'emptyLine':sandbox();break
  case 'branch':sandbox('saved',Number(v||0));break
  case 'labelBranch':{
   const item=review.branches[review.i][+v]
   modal('labelBranch','分支改名',`<form id="renameLineForm" data-ply="${review.i}" data-branch="${esc(item.id)}"><input id="branchName" aria-label="分支名称" maxlength="18" value="${esc(item.label)}" required><button class="primary gold" type="submit">保存名称</button></form>`);break
  }
  case 'dropBranch':{
   const item=review.branches[review.i][+v]
   ask('删除分支？','将从本局面移除「'+esc(item.label)+'」。','删除',()=>deleteBranch(item.id));break
  }

  case 'tryBest':sandbox('best');break
  case 'branchScore':await rateBranch(v);break
  case 'nav0':jumpTo(0);break
  case 'nav1':jumpTo(review.i-1);break
  case 'nav2':{
   if(auto)stopAuto()
   else {if(review.i===review.game.moves.length)review.i=0;auto=setInterval(()=>jumpTo(review.i+1,true),1550)}
   drawReview();break
  }
  case 'nav3':jumpTo(review.i+1);break
  case 'nav4':jumpTo(review.game.moves.length);break
  case 'analyse':await analyse();break
  case 'stopAnalysis':analysisCtrl?.abort();break
  case 'key':{const list=Object.keys(review.values).map(Number).filter(x=>x&&delta(x)&&!['首选','妙手'].includes(delta(x)));jumpTo((list.find(n=>n>review.i+1)||list[0])-1);break}
  case 'export':exportGame();break
 }
}
function showRules(){rules()}
document.addEventListener('click',async e=>{
 const g=e.target.closest('#graph')
 if(g&&review){const b=g.getBoundingClientRect();jumpTo(Math.round((e.clientX-b.left)/b.width*review.game.moves.length));return}
 const el=e.target.closest('[data-a]');if(!el||el.disabled)return
 const {a,v}=el.dataset
 if(a==='shade'&&e.target!==el)return
 try{
  if(['submitConfig','ready','create','resume','checkRoom','join','home','again','review','branchScore','pairOut','profile','disconnectDraw'].includes(a))el.disabled=true
  await doAction(a,v,el)
 }catch(e){toast(e.message)}finally{if(!exitIntent&&el.isConnected&&el.dataset.a!=='ready')el.disabled=false;else if(el.isConnected&&a==='ready'&&room?.[opp(room.me)])el.disabled=false}
})
document.addEventListener('submit',async e=>{
 e.preventDefault();const sub=e.target.querySelector('button[type="submit"],.gold');if(sub.disabled)return
 sub.disabled=true;arm();prepare()
 try{
  if(e.target.id==='intro'){
   const n=$('#nickname').value.trim().replace(/[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/g,'')
   if(!n){toast('请先取个棋名');$('#nickname').focus();return}
   const fresh=!getName()
   db.setItem('chess_name',n);db.setItem('chess_seal',tempSeal);closeModal();sound('clack',.43);await boot(fresh)
  }else if(e.target.id==='joinForm')await join($('#inviteCode').value.trim(),joinWatch,$('#entryPass').value)
  else if(e.target.id==='pairForm')await adopt(e.target)
  else if(e.target.id==='extraForm')saveRoomOptions()
  else if(e.target.id==='renameLineForm')await renameLine(e.target)

 }catch(e){toast(e.message)}finally{if(sub.isConnected)sub.disabled=false}
})
document.addEventListener('input',e=>{
 const q=e.target
 if(q.dataset.time){const [c,k]=q.dataset.time.split('.');cfg[c][k]=Number(q.value)*(k==='total'?60:1)}
 if(q.dataset.vol){prefs[q.dataset.vol]=+q.value;q.nextElementSibling.textContent=q.value;save()}
 if(q.id==='pairInput')q.value=q.value.replace(/\D/g,'').slice(0,10)
 if(q.id==='roomPass'||q.id==='entryPass')q.value=q.value.replace(/\D/g,'').slice(0,8)
 if(q.id==='inviteCode')q.value=q.value.replace(/\D/g,'').slice(0,6)
 if(q.id==='seek'&&review){const i=+q.value;stopAuto();review.i=i;reviewBoard();$('.reviewFoot .titlebar').innerHTML=`<h3>${review.game.moves[i-1]?.note||'初始局面'}</h3><span class="smallText">${i} / ${review.game.moves.length} 手</span>`;$('#analysis').innerHTML=reviewAnalysis()}
 if(['filterName','filterDate','filterResult'].includes(q.id)){nameFilter=$('#filterName').value;dateFilter=$('#filterDate').value;$('#filterDate').dataset.empty=String(!dateFilter);filter=$('#filterResult').value;showHistory('reset',q.id==='filterName'?220:0)}
})
document.addEventListener('change',e=>{
 if(e.target.id==='lockOpt'){const x=$('#roomPass');x.disabled=x.hidden=!e.target.checked;if(e.target.checked)x.focus()}
 if(e.target.id==='seek'&&review)drawReview()
 if(e.target.dataset.vol&&!prefs.muted){silence();const k=e.target.dataset.vol;sound(k==='finish'?'stamp':'clack',.8,0,k)}
})
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'){
  if($('#end button'))$('#end button').click()
  else if(modalKind)doAction('close')
  else if(sand)closeSand()
 }else if(!modalKind&&page==='review'&&!sand&&e.target.tagName!=='INPUT'){
  if(e.key==='ArrowRight')jumpTo(review.i+1);if(e.key==='ArrowLeft')jumpTo(review.i-1)
 }
})
boot()
