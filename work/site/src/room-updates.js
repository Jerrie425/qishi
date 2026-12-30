export function cursor(room){
 if(room.status!=='playing')return {}
 return {delta:{v:1,game:room.game,me:room.me,length:room.moves.length}}
}

// The long poll often acknowledges a write before its HTTP reply. A vote
// by somebody else cannot unlock our toggle. A move, unlike a vote, is
// bound to one exact position and cannot commit after a newer revision.
export function actionSettled(request,before,next){
 if(!request||!before||before.code!==next.code)return false
 if(before.game!==next.game||before.status!==next.status||before.seatKey!==next.seatKey)return true
 if(next.rev<=before.rev)return false
 const p=before.me
 switch(request.op){
  case 'move':case 'undo':case 'draw':case 'mark':case 'resume':return true
  case 'ready':return (before.players||before)[p]?.ready!==(next.players||next)[p]?.ready
  case 'again':return before.again.includes(p)!==next.again.includes(p)
  case 'confirm':return !next.s.scoring||next.confirmed.includes(p)
  case 'reply':return !next.offer||!!next.offer.yes?.includes(p)
  default:return false
 }
}

// A delayed write reply must not move the displayed clock backwards
// after a newer server update has already reached this browser.
export function clockSamples(){
 let newest=0
 return (stamp,poll)=>{
  if(!Number.isFinite(stamp)||stamp<=newest)return false
  newest=stamp
  return !poll
 }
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
