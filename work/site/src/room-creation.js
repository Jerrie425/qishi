// The request identifier stays in memory. A tab only needs the submission time
// to recheck the player's seat after a reload. Never store the room password.
const pendingKey='chess_creating'
export function pendingCreation(){
 const t=Number(sessionStorage.getItem(pendingKey))
 return t&&Date.now()-t<60000?t:0
}
export function clearCreation(stamp){
 if(stamp==null||Number(sessionStorage.getItem(pendingKey))===stamp)sessionStorage.removeItem(pendingKey)
}

// Watch for a create that reached the service after the user had gone back.
// Successful lookups always come from the current player's server-side seat.
export function lobbyLookup(load,paint,failed){
 let revision=0,timer
 return async function refresh(container,attempt=0){
  if(!container)return
  clearTimeout(timer)
  const seq=++revision,stamp=pendingCreation()
  const current=()=>seq===revision&&container.isConnected
  let data
  try{data=await load()}
  catch{
   if(!current())return
   failed()
  }
  if(!current())return
  if(data){
   if(data.active)clearCreation(stamp)
   paint(data)
   if(data.active||!stamp)return
  }
  const delay=[800,1800,4000,9000][attempt]
  if(delay)timer=setTimeout(()=>{if(current())refresh(container,attempt+1)},delay)
  else if(data){clearCreation(stamp);paint(data)}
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
 const stamp=Date.now(),label=button.innerHTML
 sessionStorage.setItem(pendingKey,String(stamp))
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
   clearCreation(stamp)
  }catch(e){
   clearTimeout(timer)
   if(e.status&&e.status<500&&![400,408,409].includes(e.status)){
    clearCreation(stamp)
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
    clearCreation(stamp)
    if(found.kind!==kind||!found.room?.host||found.room.code!==found.active){
     returnedToLobby=true
     toLobby(found,'已有未结束的房间，请从大厅返回。')
     return
    }
    room=found.room
   }else{
    if(e.status===400||e.status===409){clearCreation(stamp);throw e}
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
