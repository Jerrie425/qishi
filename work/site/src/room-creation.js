// The request identifier stays in memory. A tab only needs the submission time
// to recheck the player's seat after a reload. Never store the room password.
const pendingKey='chess_creating'
// A document in the same browser can start or restore a seat while the
// pairing tab is waiting for its last (possibly stale) identity lookup.
const activityKey='chess_seat_activity'
export const seatActivity=()=>localStorage.getItem(activityKey)
export function noteSeatActivity(){
 localStorage.setItem(activityKey,crypto.getRandomValues(new Uint32Array(4)).join('-'))
}
export function pendingSeat(){
 const t=Number(sessionStorage.getItem(pendingKey))
 return t&&Date.now()-t<60000?t:0
}
export function clearSeatCheck(stamp){
 if(stamp==null||Number(sessionStorage.getItem(pendingKey))===stamp)sessionStorage.removeItem(pendingKey)
}

export function beginSeatCheck(){
 noteSeatActivity()
 const stamp=Math.max(Date.now(),pendingSeat()+1)
 sessionStorage.setItem(pendingKey,String(stamp))
 return stamp
}

// Late results can update a hall only while its original container is mounted.
// Recheck visible return links so closures and removals in another tab expire.
export function lobbyLookup(load,paint,failed){
 let revision=0,timer,foreground
 return async function refresh(container,lookup=load,attempt=0){
  if(!container)return
  // A late join, online event or visibility change must not supersede an
  // explicit click on Resume. A newer explicit request still takes priority.
  if(lookup===load&&foreground?.container===container){
   foreground.recheck=true
   return
  }
  foreground=lookup===load?null:{container,recheck:false}
  clearTimeout(timer)
  const seq=++revision,stamp=pendingSeat()
  const current=()=>seq===revision&&container.isConnected
  let data
  try{data=await lookup()}
  catch{
   if(!current())return
   failed()
  }finally{
   if(seq===revision){
    // Merge refreshes received during a resume lookup. Let its caller finish
    // navigating first, then read the latest seat if this hall is still open.
    if(foreground?.recheck)setTimeout(()=>{if(current())refresh(container)},0)
    foreground=null
   }
  }
  if(!current())return
  if(data){
   if(data.active)clearSeatCheck(stamp)
   paint(data)
   if(data.active||data.pendingRematch){
    timer=setTimeout(()=>{if(current()&&!document.hidden)refresh(container)},data.pendingRematch?3000:15000)
    return data
   }
   if(!stamp)return data
  }
  const delay=[800,1800,4000,9000][attempt]
  if(delay)timer=setTimeout(()=>{if(current())refresh(container,load,attempt+1)},delay)
  else if(data){clearSeatCheck(stamp);paint(data)}
  return data
 }
}

// Never resend a write on a network error. If we are still on the same form,
// only a matching creation may open the board. Otherwise refresh the hall.
export async function createRoom({api,params,kind,form,button,refresh,toLobby}){
 if(!form||form.inert)return
 const token=localStorage.getItem('chess_token')
 const samePlayer=()=>localStorage.getItem('chess_token')===token
 const current=()=>samePlayer()&&form.isConnected
 const creation=Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('')
 const stamp=beginSeatCheck(),label=button.innerHTML
 form.inert=true
 button.textContent='正在创建房间…'
 button.setAttribute('aria-busy','true')
 const timer=setTimeout(()=>{if(current())button.textContent='正在等待开房确认…'},3000)
 let room,returnedToLobby=false
 try{
  try{
   const result=await api('create',{...params,creation},null,10000)
   if(!result?.room?.host||!result.room.code)throw Error('未收到房间号')
   room=result.room
   clearSeatCheck(stamp)
  }catch(e){
   clearTimeout(timer)
   if(e.status&&e.status<500&&![400,408,409].includes(e.status)){
    clearSeatCheck(stamp)
    if(current())throw e
    return
   }
   if(!current())return
   button.textContent='正在核实房间…'
   const found=await api('who',{creation},null,6000).catch(()=>null)
   if(!current())return
   if(!found){
    returnedToLobby=true
    toLobby(null,'暂时无法确认开房结果，联网后会自动核实。')
    return
   }
   if(found.active){
    clearSeatCheck(stamp)
    if(found.kind!==kind||!found.room?.host||found.room.code!==found.active){
     returnedToLobby=true
     toLobby(found,'已有未结束的房间，请从大厅返回。')
     return
    }
    room=found.room
   }else{
    if(e.status===400||e.status===409){clearSeatCheck(stamp);throw e}
    throw Error('暂未找到已建房间，请检查网络后重试。')
   }
  }
  if(current())return room
 }finally{
  clearTimeout(timer)
  if(current()){
   form.inert=false
   button.removeAttribute('aria-busy')
   button.innerHTML=label
  }else if(!returnedToLobby&&samePlayer())refresh()
 }
}

// The draft is based on the room seen when the editor was opened. Polling
// can advance the live room, but must never silently rebase that draft.
export async function saveRoomEdit(api,base,form,params,current){
 if(!form?.isConnected||form.inert)return
 const {code,game,rev}=base
 const active=()=>form.isConnected&&current()?.game===game&&current().code===code
 if(!active())return
 form.inert=true
 try{
  if(current().rev===rev){
   try{
    const {room}=await api('config',{...params,code,game,rev})
    if(!active()||room.game!==game)return
    if(current().rev<=room.rev)return {room}
   }catch(e){
    if(!active())return
    if(e.status!==409)throw e
   }
  }
  // A different tab may have saved before the local poll delivered it.
  const latest=current().rev===rev?(await api('sync',{code},null,6000)).room:current()
  if(!active()||latest.game!==game)return
  return {room:current().rev>latest.rev?current():latest,conflict:true}
 }finally{if(form.isConnected)form.inert=false}
}
export const settingsChanged='房间已更新，本次修改未保存。请重新打开设置确认。'
