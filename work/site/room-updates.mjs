// Only the immediately preceding revision is eligible for a delta. History
// and repetition keys are deliberately excluded from the short-lived copy.
const recent=new WeakMap()
const allowed=new Set(['move','draw','mark','confirm','reply'])
export function previous(r,op){
 if(r.status!=='playing'||!allowed.has(op)||op==='reply'&&r.offer?.kind==='undo')return
 const {moves,keys,...state}=r
 return {room:structuredClone({...state,moves:[]}),length:moves.length}
}
export function remember(r,base){
 if(base&&r.status==='playing'&&base.room.game===r.game&&base.room.rev+1===r.rev&&
    r.moves.length>=base.length&&r.moves.length<=base.length+1)recent.set(r,base)
 else recent.delete(r)
}
export function canWait(r,a){
 const d=a.delta
 return r.rev===a.rev&&(!d||d.game===r.game&&d.length===r.moves.length)
}
const skip=new Set(['code','game','me','rev','s','moves','players','red','black','watchers','guests'])
const equal=(a,b)=>a===b||JSON.stringify(a)===JSON.stringify(b)
function changes(old,next,skip){
 const set={},drop=[],arrays={}
 for(const k of Object.keys(old))if(!skip?.has(k)&&old[k]!==undefined&&next[k]===undefined)drop.push(k)
 for(const [k,v] of Object.entries(next)){
  if(skip?.has(k)||v===undefined||equal(old[k],v))continue
  if(Array.isArray(v)&&v.length>12&&old[k]?.length===v.length){
   const edits=[]
   for(let i=0;i<v.length;i++)if(!equal(v[i],old[k][i]))edits.push([i,v[i]])
   if(edits.length*3<v.length){arrays[k]=edits;continue}
  }
  set[k]=v
 }
 return {set,...drop.length?{drop}:{},...Object.keys(arrays).length?{arrays}:{}}
}
const presence=u=>u&&{online:u.online,until:u.until}
export function packet(r,id,a,view){
 const current=view(r,id),base=recent.get(r),d=a.delta
 if(!base||d?.v!==1||d.game!==r.game||d.length!==base.length||d.me!==current.me||
    a.rev!==r.rev-1||base.room.rev!==a.rev)return {room:current}
 // Both sides of the diff use the recipient's public view. In particular,
 // never diff raw ranks or army layouts, even when outputting array indices.
 const prior=view(base.room,id)
 if(prior.me!==current.me)return {room:current}
 const delta={
  v:1,code:r.code,game:r.game,me:current.me,base:a.rev,rev:r.rev,length:base.length,
  fields:changes(prior,current,skip),
  ...(current.s?{state:changes(prior.s,current.s)}:{}),
  ...(current.moves.length>base.length?{move:current.moves.at(-1)}:{}),
  presence:current.players?current.players.map(presence):[presence(current.red),presence(current.black)],
  watchers:current.watchers,guests:current.guests
 }
 return {delta}
}

// A room and seat number can be reused by the same person. Compare the
// particular admission that was visible when Leave was requested. Clients
// without a key must still match the revision. The owner retains the
// same seat assignment through guest departures and cannot leave/rejoin.
export function sameAdmission(r,a,me,key,id){
 return (a.game==null||a.game===r.game)&&(a.me==null||a.me===me)&&
  (a.host==null||a.host===(r.owner===id))&&
  (a.seatKey!=null?a.seatKey===key:r.owner===id||a.rev===r.rev)
}

// A player may cancel a still-in-flight invitation from its starting
// revision. After cancellation and reissue the old revision cannot match.
// Store this on the private seat so the boundary survives a restart.
export function inviteAgain(r,me,rev){
 const player=(r.players||r)[me]
 player.invitation={base:rev,accepted:r.rev+1}
 r.again.push(me)
}
export function mayWithdraw(r,a,me){
 if(r.status!=='ended'||!r.again.includes(me))return true
 const ticket=(r.players||r)[me].invitation
 if(!ticket)return true // Invitation from a pre-upgrade room.
 const floor=a.cancelAgain===true?ticket.base:ticket.accepted
 return Number.isSafeInteger(a.rev)&&a.rev>=floor&&a.rev<=r.rev
}

// Only consecutive votes by other seats commute. Acceptances must be
// for the same unbroken offer, confirmations for the same scoring board.
// A move, withdrawal, new offer, dead-stone edit or restart ends the window.
const votes=new WeakMap()
const voting=(r,op)=>op==='ready'&&r.status==='waiting'||op==='again'&&r.status==='ended'||
 r.status==='playing'&&(op==='reply'&&!!r.offer?.yes||op==='confirm'&&r.s?.scoring)
export function validAction(r,a,op,me,key,id){
 if(a.game!=null&&a.game!==r.game)return false
 if(!voting(r,op)||op==='reply'&&a.accept!==true)return a.rev===r.rev
 if(a.seatKey!=null&&!sameAdmission(r,a,me,key,id))return false
 if(a.rev===r.rev)return true
 const v=votes.get(r)
 return v?.rev===r.rev&&v.game===r.game&&v.op===op&&Number.isSafeInteger(a.rev)&&
  a.rev<r.rev&&a.rev>=(v.last.get(me)??v.base)
}
export function recordVote(r,op,me){
 if(!voting(r,op)){votes.delete(r);return}
 let v=votes.get(r)
 if(v?.rev!==r.rev-1||v.game!==r.game||v.op!==op){
  v={op,game:r.game,base:r.rev-1,last:new Map()}
  votes.set(r,v)
 }
 v.rev=r.rev
 v.last.set(me,r.rev)
}
