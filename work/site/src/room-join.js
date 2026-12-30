import {beginSeatCheck,clearSeatCheck,noteSeatActivity,seatActivity} from './room-creation.js'

// A closed/replaced dialog no longer authorizes navigation, even when the
// server has already accepted the request. Never send a second join or an
// automatic leave: either could change a seat since taken in another tab.
export async function joinRoom({api,params,op='join',form,current,prepare,refresh,unconfirmed}){
 const token=localStorage.getItem('chess_token'),{code}=params
 const samePlayer=()=>localStorage.getItem('chess_token')===token
 const valid=()=>samePlayer()&&current()&&(!form||form.isConnected)
 if(!valid()||form?.inert)return
 const button=form?.querySelector('button[type=submit]'),label=button?.innerHTML
 const watching=op==='spectate'||params.watch
 let stamp,started=false,uncertain=false
 if(form){
  form.inert=true
  form.setAttribute('aria-busy','true')
  button.textContent='正在加入…'
 }
 try{
  if(prepare){
   const info=await api('find',{code},null,7000)
   if(!valid()||!prepare(info))return
  }
  if(!watching)stamp=beginSeatCheck()
  started=true
  let result
  try{
   result=await api(op,params,null,10000)
   if(!result?.clubRoute&&result?.room?.code!==code)throw Error('未收到房间信息')
  }catch(e){
   if(e.status&&e.status<500&&e.status!==408){
    if(stamp)clearSeatCheck(stamp)
    throw e
   }
   if(!valid())return
   if(button)button.textContent='正在核实棋位…'
   // Sync is a read of an existing seat, scoped to this player and room.
   const synced=await api('sync',{code},null,6000).catch(()=>null)
   if(!valid())return
   const r=synced?.room
   if(!r||r.code!==code||!watching&&(r.me===-1||r.me==='watch')){
    uncertain=true
    unconfirmed()
    return
   }
   result=synced
  }
  if(stamp)clearSeatCheck(stamp)
  if(valid())return result
 }catch(e){
  if(valid())throw e
 }finally{
  if(form?.isConnected){
   form.inert=false
   form.removeAttribute('aria-busy')
   button.innerHTML=label
  }
  if(started&&!uncertain&&!valid()&&samePlayer())refresh()
 }
}

// A shared invitation and an existing board use the same address. Reloading
// the board must only read a seat, even when Leave lost its response.
export function showRoomURL(r){
 const watch=r.me==='watch'||r.me===-1
 if(!watch&&r.status!=='ended')noteSeatActivity()
 history.replaceState({roomPage:r.code},'','?room='+r.code+(watch?'&watch=1':''))
}
export function restoringRoom(code){
 return history.state?.roomPage===code||performance.getEntriesByType('navigation')[0]?.type==='reload'
}
export function seatOf({code,game,me,host,seatKey,rev}){
 return {code,game,me,host,seatKey,rev}
}

// Pairing changes localStorage for every tab. Only the still-open form may
// commit a result, and never replace an identity already in a live room.
export async function redeemPlayer(api,form,pairCode){
 const db=localStorage,token=db.getItem('chess_token'),url=location.href
 const activity=seatActivity()
 const ctrl=new AbortController(),cancel=()=>ctrl.abort()
 const current=()=>!ctrl.signal.aborted&&form.isConnected&&location.href===url&&db.getItem('chess_token')===token
 const check=async()=>{
  const seat=await api('who',{},ctrl.signal,6000)
  if(seat.active||seatActivity()!==activity)throw Error('当前棋手可能有未结束的房间，请先确认原房间。')
 }
 window.addEventListener('pagehide',cancel,{once:true})
 try{
  if(db.getItem('chess_name'))await check()
  if(!current())return
  const value=await api('pairRedeem',{pairCode},ctrl.signal)
  if(!current())return
  // Another window may have taken a seat while the reply was in flight.
  await check()
  if(!current())return
  clearSeatCheck();sessionStorage.removeItem('room')
  db.setItem('chess_name',value.name);db.setItem('chess_seal',String(value.icon))
  db.setItem('chess_token',value.device)
  return value
 }catch(e){
  if(current())throw e
 }finally{window.removeEventListener('pagehide',cancel)}
}
export function resumePlayer(value){
 location.replace((value.kind==='xiangqi'?'/xiangqi':'/')+'?resume='+value.active)
}


// A rematch can finish after the player has opened a review. Refresh the
// hall when mounted, but never navigate on behalf of a late vote.
export async function submitVote(api,op,r,refresh){
 const stamp=op==='again'?beginSeatCheck():0
 try{
  const data=await api(op,seatOf(r),null,op==='ready'?10000:35000)
  if(stamp)clearSeatCheck(stamp)
  return data
 }catch(e){
  if(stamp&&e.status&&e.status<500&&e.status!==408)clearSeatCheck(stamp)
  throw e
 }finally{if(stamp)refresh()}
}
