import {beginSeatCheck,clearSeatCheck} from './room-creation.js'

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
 history.replaceState({roomPage:r.code},'','?room='+r.code+(watch?'&watch=1':''))
}
export function restoringRoom(code){
 return history.state?.roomPage===code||performance.getEntriesByType('navigation')[0]?.type==='reload'
}
export function seatOf({code,game,me,host,seatKey,rev}){
 return {code,game,me,host,seatKey,rev}
}
