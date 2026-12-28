export function cursor(room){
 if(room.status!=='playing')return {}
 return {delta:{v:1,game:room.game,me:room.me,length:room.moves.length}}
}

function merge(old,changes){
 const next={...old,...changes.set}
 for(const key of changes.drop||[])delete next[key]
 for(const [key,edits] of Object.entries(changes.arrays||{})){
  if(!Array.isArray(old[key]))throw Error('invalid array')
  const a=next[key]=old[key].slice()
  for(const [i,value] of edits){
   if(!Number.isInteger(i)||i<0||i>=a.length)throw Error('invalid index')
   a[i]=value
  }
 }
 return next
}

// A late action response can duplicate a poll. null asks for a full sync.
// Keep the old board immutable for animations, review and private sandboxes.
export function updated(room,d){
 if(!room||d?.v!==1||d.code!==room.code||d.game!==room.game||d.me!==room.me)return null
 if(d.rev<=room.rev)return room
 if(d.base!==room.rev||d.rev!==room.rev+1||d.length!==room.moves.length||
    room.status!=='playing'||!!room.s!==!!d.state||!Array.isArray(d.presence))return null
 try{
  const next=merge(room,d.fields)
  next.rev=d.rev
  if(d.state)next.s=merge(room.s,d.state)
  if(d.move)next.moves=room.moves.concat(d.move)
  if(room.players){
   if(d.presence.length!==room.players.length)return null
   next.players=room.players.map((u,i)=>u&&{...u,...d.presence[i]})
  }else{
   if(d.presence.length!==2)return null
   next.red={...room.red,...d.presence[0]}
   next.black={...room.black,...d.presence[1]}
  }
  next.watchers=d.watchers
  if(d.guests)next.guests=d.guests
  return next
 }catch{return null}
}
