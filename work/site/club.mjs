import {isDice,retireDice,playDice} from './src/club/dice.js'
import {layoutFor,maskArmy,armyStart,retireArmy,validateLayout} from './src/club/army.js'
import {creationId,sameCreation} from './creation.mjs'
import {openArchives} from './archives.mjs'
import {randomUUID,randomInt,createHash} from 'node:crypto'
import {validate,initial,play,key,rebuild,markDead,scored,timeout,rotate,protectedSeat,actionOf,names,undoCount,finalPosition} from './src/club/rules.js'
import {retire} from './src/club/star.js'
import {previous,remember,canWait,packet,sameAdmission} from './room-updates.mjs'
import {batchAnalysis} from './analysis-batch.mjs'
import {inspectPosition,clubEngine} from './club-engine.mjs'
const now=()=>Date.now(),boot=now(),grace=120000
const requireOk=(ok,msg='请求不正确',status=400)=>{if(!ok)throw Object.assign(Error(msg),{status})}
const validIndex=(v,n)=>Number.isInteger(v)&&v>=0&&v<n
const place=(r,id)=>r.players.findIndex(s=>s?.id===id)
const seat=(a,id,ctx)=>({id,key:randomUUID(),name:ctx.nick(a.name),icon:ctx.seal(a.icon),ready:false})
const activeSeats=r=>r.players.map((_,p)=>p).filter(p=>!protectedSeat(r.s,p))
const roomState=cfg=>({cfg,s:initial(cfg),game:randomUUID(),status:'waiting',moves:[],result:null,offer:null,reply:null,again:[],dead:[],confirmed:[],left:null,since:null,ended:null,started:null})
const clockStart=r=>r.cfg.clocks.map(t=>t.total*1000||null)
const rules=fn=>{try{return fn()}catch(err){requireOk(false,err.message||'请检查棋局规则')}}
function arrange(cfg,old){
 if(cfg.kind!=='army')return
 cfg.layouts=cfg.adv.map((adv,i)=>{
  if(old?.[i]){try{return validateLayout(old[i],adv)}catch{}}
  return layoutFor(adv,()=>randomInt(1<<24)/(1<<24))
 })
}
function sanitize(r,id){
 const record=r.cfg.kind==='army'
 if(!record)return null
 const p=place(r,id),visible=r.status==='ended'&&p>=0||r.status==='playing'&&r.cfg.openArmy
 const {layouts,...cfg}=r.cfg
 return {s:maskArmy(r.s,p,visible),cfg}
}
export function createClub(ctx){
 const {sql,db,rate,localInvite,watcher,roster,unregister,audience,viewers,checkEntry,touchAudience,roomPassword,legacy,legacyBusy}=ctx
 db.exec(`CREATE TABLE IF NOT EXISTS club_rooms(code TEXT PRIMARY KEY,body TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS club_games(game TEXT PRIMARY KEY,stamp INTEGER NOT NULL,kind TEXT NOT NULL,body TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS club_players(game TEXT NOT NULL,player TEXT NOT NULL,seat INTEGER NOT NULL,PRIMARY KEY(game,player));
 CREATE INDEX IF NOT EXISTS club_player ON club_players(player,game);
 CREATE TABLE IF NOT EXISTS club_lines(owner TEXT,game TEXT,ply INTEGER,branch TEXT,label TEXT,body TEXT,stamp INTEGER,PRIMARY KEY(owner,game,ply,branch));
 CREATE TABLE IF NOT EXISTS club_cache(hash TEXT PRIMARY KEY,value TEXT NOT NULL);`)
 const archive=openArchives(db,sql)
 const rooms=new Map(sql('SELECT * FROM club_rooms').all().map(row=>[row.code,JSON.parse(row.body)]))
 // A pre-upgrade room can still contain a vote that would restore a
 // player who has already left. Invalidate it before clients reconnect.
 for(const r of rooms.values()){
  const o=r.offer
  if(o?.kind==='undo'&&(!o.count||o.count!==undoCount(r.moves,o.from,r.cfg.kind))){
   r.offer=null;r.rev++
   sql('UPDATE club_rooms SET body=? WHERE code=?').run(JSON.stringify(r),r.code)
  }
 }
 const online=new Map(),events=new Map(),cacheInFlight=new Map()
 const touch=(r,id)=>{if(place(r,id)>=0)online.set(r.code+id,now());else {const v=watcher(r,id);if(v)v.at=now()}}
 const connection=(r,u)=>{
  if(!u)return null
  const at=online.get(r.code+u.id)||Math.max(boot,r.started||0)
  return {online:now()-at<26000,until:at+grace}
 }
 const access=(r,id)=>place(r,id)>=0||!!watcher(r,id)
 const wake=r=>{for(const signal of [...(events.get(r.code)||[])])signal()}
 const publicUser=u=>u?{name:u.name,icon:u.icon}:null
 function record(r){
  const {code,game,cfg,status,moves,ended,started,s,result,dead,players,left}=r
  return {code,game,cfg,status,moves,ended,started,s,result,dead,players:players.map(publicUser),left}
 }
 const admission=(r,p,id)=>p<0?watcher(r,id)?.key:r.players[p]?.key||r.game
 function view(r,id){
  const {rev,since,offer,reply,again,confirmed}=r,me=place(r,id)
  return {...record(r),...sanitize(r,id),rev,since,offer,reply,again,confirmed,locked:!!r.lock,host:r.owner===id,ownerSeat:place(r,r.owner),
   players:r.players.map(u=>u?{...publicUser(u),ready:u.ready,...connection(r,u)}:null),me,seatKey:admission(r,me,id),...roster(r,id)}
 }
 function persist(r,base){
  r.rev++;r.updated=now()
  const save=r.status==='ended'&&!r.saved
  if(save)db.exec('BEGIN IMMEDIATE')
  try{
   if(save){
    sql('INSERT INTO club_games VALUES(?,?,?,?)').run(r.game,r.ended,r.cfg.kind,JSON.stringify(record(r)))
    r.players.forEach((u,p)=>sql('INSERT INTO club_players VALUES(?,?,?)').run(r.game,u.id,p))
    r.saved=true
   }
   sql('INSERT OR REPLACE INTO club_rooms VALUES(?,?)').run(r.code,JSON.stringify(r))
   if(save)db.exec('COMMIT')
  }catch(e){if(save)db.exec('ROLLBACK');throw e}
  rooms.set(r.code,r);remember(r,base);wake(r)
 }
 function forget(r){
  for(const u of r.players)if(u)online.delete(r.code+u.id)
  rooms.delete(r.code);audience.delete(r.code)
  sql('DELETE FROM club_rooms WHERE code=?').run(r.code)
  wake(r)
 }
 function end(r,result,t=now()){r.status='ended';r.ended=t;r.offer=null;r.result=result;r.again=[]}
 function begin(r){
  r.status='playing';r.since=r.started=now();r.left=clockStart(r)
  r.keys=[key(r.s)]
 }
 function elapsed(r,t){
  const p=r.s.turn
  if(r.left[p]!=null&&!r.s.scoring)r.left[p]=Math.max(0,r.left[p]-Math.max(0,t-r.since))
 }
 function apply(r,step,t){
  const old=r.s.turn
  const result=step.result||(r.moves.length+1>=2000?{winner:-1,reason:'达到房间 2000 手上限'}:null)
  // An opponent retiring leaves the current clock running unless the turn
  // changes or the game ends. Settle it before taking the replay snapshot.
  if(step.m.op==='retire'&&step.m.p!==old&&(result||step.s.turn!==old))elapsed(r,t)
  r.moves.push({...step.m,at:t,left:[...r.left]})
  r.s=step.s;r.offer=null
  r.keys.push(key(r.s))
  if(step.m.op!=='retire'||old===step.m.p||r.s.turn!==old)r.since=t
  if(result)end(r,result,t)
 }
 function eliminate(r,p,reason,t){
  if(isDice(r.cfg.kind))apply(r,retireDice(r.s,p,reason),t)
  else if(r.cfg.kind==='army')apply(r,retireArmy(r.s,p,reason),t)
  else if(r.cfg.kind==='star')apply(r,retire(r.s,p,reason),t)
  else end(r,reason==='超时'?timeout(r.s):{winner:1-p,reason},t)
 }
 function expire(r){
  if(r.status!=='playing'||r.s.scoring)return
  const p=r.s.turn,t=now(),cap=Math.min(r.left[p]??Infinity,r.cfg.clocks[p].step*1000||Infinity)
  if(t-r.since<cap)return
  elapsed(r,r.since+cap);eliminate(r,p,'超时',t);persist(r)
 }
 function occupied(id,except){
  for(const r of rooms.values())if(r.code!==except&&r.status!=='ended'&&place(r,id)>=0){
   expire(r)
   if(r.status!=='ended'&&!protectedSeat(r.s,place(r,id)))return r
  }
 }
 const busy=(id,except)=>occupied(id,except)||legacyBusy(id)
 function home(id){
  const current=busy(id)
  const data={active:current?.code||'',kind:current?(current.cfg.kind||'xiangqi'):'',stats:archive.stats(id)}
  if(!current&&ctx.pendingRematch(id))data.pendingRematch=true
  return data
 }
 function create(id,a){
  const key=creationId(a.creation),existing=occupied(id)
  if(sameCreation(existing,id,key)&&existing.cfg.kind===a.cfg?.kind)return {room:view(existing,id)}
  requireOk(!existing&&!legacyBusy(id),'你还有未结束的房间，请先返回原房间')
  requireOk(rooms.size<1200,'房间已满，请稍后再试')
  const cfg=rules(()=>validate(a.cfg))
  arrange(cfg)
  let code
  do{code=String(randomInt(100000,1000000))}while(rooms.has(code)||legacy.has(code))
  const players=Array(cfg.count).fill(null),host=cfg.hostSeat<0?randomInt(cfg.count):cfg.hostSeat
  players[host]=seat(a,id,ctx)
  const r={...roomState(cfg),code,players,rev:0,owner:id,creation:key,excluded:[],lock:roomPassword(a.password)}
  touch(r,id);persist(r);return {room:view(r,id)}
 }
 const unready=r=>r.players.forEach(u=>{if(u)u.ready=false})
 function removeUser(r,id,exclude){
  const who=place(r,id)
  if(exclude){
   requireOk(r.excluded.length<40,'请另建房间')
   r.excluded.push(id)
  }
  if(who>=0){
   r.players[who]=null;unready(r)
   if(r.cfg.kind==='army'){
    r.cfg.layouts[who]=layoutFor(r.cfg.adv[who])
    r.s=armyStart(r.cfg)
   }
  }
  unregister(r,id);online.delete(r.code+id)
 }
 function updateRoom(r,a){
  const d=rules(()=>validate(a.cfg))
  requireOk(d.kind===r.cfg.kind&&d.count>=r.players.filter(Boolean).length,'更换棋种需要新建房间，座位数需能容纳当前棋手')
  const lock=roomPassword(a.password,r.lock)
  if(lock?.hash!==r.lock?.hash||!d.watch)audience.delete(r.code)
  const host=d.hostSeat<0?randomInt(d.count):d.hostSeat
  const others=r.players.filter(u=>u&&u.id!==r.owner)
  const players=Array(d.count).fill(null)
  players[host]=r.players[place(r,r.owner)]
  for(const u of others){
   const seat=r.players.indexOf(u)
   players[seat<players.length&&!players[seat]?seat:players.indexOf(null)]=u
  }
  arrange(d,players.map(u=>u?r.cfg.layouts?.[place(r,u.id)]:null))
  Object.assign(r,{players,lock,cfg:d,s:initial(d)});unready(r)
 }
 function waitFor(r,id,a,req,res){
  const set=events.get(r.code)||new Set()
  requireOk(set.size<62,'连接过多，请关闭重复窗口',429)
  events.set(r.code,set)
  function clear(){clearTimeout(timer);set.delete(update);if(!set.size)events.delete(r.code)}
  function update(){
   clear()
   const current=rooms.get(r.code)
   const common={inviteOrigin:localInvite(req)}
   if(!current||!access(current,id))return ctx.send(res,{closed:true})
   if(current.rev!==a.rev)return ctx.send(res,{...common,...packet(current,id,a,view)})
   ctx.send(res,{...common,unchanged:true,presence:current.players.map(u=>connection(current,u)),...roster(current,id)})
  }
  const timer=setTimeout(update,9300)
  set.add(update);res.once('close',clear)
 }
 function inPlay(r,p,op,a){
  requireOk(!protectedSeat(r.s,p),'你已退出本局',403)
  const t=now()
  if(op==='resign'){
   if(p===r.s.turn||!['army','star','flight','estate'].includes(r.cfg.kind))elapsed(r,t)
   return eliminate(r,p,'认输',t)
  }
  if(op==='offline'){
   const q=r.s.scoring?1-p:r.s.turn,clock=r.cfg.clocks[q]
   requireOk(p!==q&&(r.s.scoring||(!clock.total&&!clock.step))&&connection(r,r.players[q]).until<=t,'棋友还有时间返回')
   if(['army','star','flight','estate'].includes(r.cfg.kind)&&r.cfg.count>2)eliminate(r,q,'离线退出',t)
   else end(r,{winner:-1,reason:'断线和棋'})
   return
  }
  if(r.s.scoring){
   if(op==='mark'){
    r.dead=rules(()=>markDead(r.s,r.dead,a.to));r.confirmed=[]
   }else if(op==='confirm'){
    requireOk(!r.confirmed.includes(p),'已确认，等待对方处理')
    r.confirmed.push(p)
    if(r.confirmed.length===2)end(r,scored(r.s,r.dead))
   }else if(op==='resume'){
    r.moves.at(-1).reopen=true
    r.s={...r.s,scoring:false,passes:0};r.dead=[];r.confirmed=[];r.since=t
   }else requireOk(false,'双方需要先确认数子或继续下棋')
   return
  }
  if(op==='move'){
   requireOk(r.s.turn===p,'还没轮到你')
   const random=isDice(r.cfg.kind)
   const change=rules(()=>random?playDice(r.s,a.move,randomInt):play(r.s,a.move,r.keys))
   elapsed(r,t)
   if(r.left[p]!=null&&(!random||change.m.op==='roll'))r.left[p]+=r.cfg.clocks[p].inc*1000
   apply(r,change,t)
  }else if(op==='claim'){
   requireOk(r.s.kind==='chess'&&r.s.turn===p,'当前不能申请和棋')
   const reason=r.s.claim||a.move&&rules(()=>play(r.s,a.move,r.keys)).s.claim
   requireOk(reason,'尚未达到可申请和棋的条件')
   elapsed(r,t);end(r,{winner:-1,reason})
  }else if(['undo','draw'].includes(op)){
   requireOk(!r.offer,'还有待处理的请求')
   const count=op==='undo'?undoCount(r.moves,p,r.s.kind):0
   if(op==='undo')requireOk(count>0,isDice(r.s.kind)?'掷骰、抽卡和离场不可撤回':
    r.s.kind==='army'&&r.s.out.length?'不能撤回导致棋友出局的着法':'还没有可以撤回的着法')
   r.offer={kind:op,from:p,yes:[p],count}
  }else if(op==='reply'&&r.offer){
   const o=r.offer
   if(a.accept===true){
    requireOk(!o.yes.includes(p),'已经表态')
    if(o.kind==='undo')requireOk(o.count>0&&o.count===undoCount(r.moves,o.from,r.s.kind),'悔棋范围已变化',409)
    if(o.yes.length+1<activeSeats(r).length){o.yes.push(p);return}
    if(o.kind==='draw'){elapsed(r,t);end(r,{winner:-1,reason:'协商和棋'})}
    else{
     const moves=r.moves.slice(0,-o.count),s=rebuild(r.cfg,moves).at(-1)
     requireOk(!r.s.out?.some(i=>!protectedSeat(s,i)),'不能通过悔棋恢复已出局棋位',409)
     r.moves=moves;r.keys.length=moves.length+1
     r.left=[...(moves.at(-1)?.left||clockStart(r))]
     r.s=s;r.since=t
    }
   }
   r.offer=null;r.reply={at:t,by:p,kind:o.kind,accept:a.accept===true,cancel:p===o.from}
  }else requireOk(false,'请求已失效')
 }
 function action(r,id,a,op){
  const p=place(r,id)
  if(op==='leave'){
   // Leave may overtake the join, or arrive after the watcher was seated.
   // Only this tab's exact transition may cross that change of role.
   const transfer=r.players[p]?.transfer
   const cancelling=transfer&&r.status==='waiting'&&a.game===r.game&&a.me===-1&&a.host===false&&
    a.seatKey===transfer.watchKey&&a.transfer===transfer.id
   requireOk(cancelling||sameAdmission(r,a,p,admission(r,p,id),id),'对局或座位已变化，请重新确认',409)
   if(p<0){unregister(r,id);wake(r);return {left:true}}
   requireOk(r.status!=='playing'||protectedSeat(r.s,p),'请先结束当前对局')
   if(r.status==='waiting'){
    if(r.owner===id)forget(r)
    else {removeUser(r,id);persist(r)}
   }else {
    online.delete(r.code+id)
    if(r.again.includes(p)){r.again=r.again.filter(i=>i!==p);persist(r)}
   }
   return {left:true}
  }
  requireOk(p>=0,'观战席不能操作对局',403)
  requireOk(r.rev===a.rev&&(a.game==null||r.game===a.game),'棋局已更新，请同步后重试',409)
  const base=previous(r,op)
  if(op==='kickWatch'&&id===r.owner){
   const v=viewers(r).find(v=>v.key===a.key)
   requireOk(v,'这位棋友已离开')
   removeUser(r,v.id,true)
  }else if(r.status==='waiting'){
   if(op==='layout'&&r.cfg.kind==='army'){
    requireOk(!r.players[p].ready,'请取消准备后再布阵')
    const list=rules(()=>validateLayout(a.layout,r.cfg.adv[p]))
    r.cfg.layouts[p]=list
    r.s=armyStart(r.cfg)
   }else if(op==='config'&&r.owner===id)updateRoom(r,a)
   else if(op==='kick'&&id===r.owner){
    requireOk(validIndex(a.seat,r.cfg.count)&&r.players[a.seat]&&a.seat!==p,'请选择其他在座棋手')
    removeUser(r,r.players[a.seat].id,true)
   }else if(op==='sit'){
    requireOk(validIndex(a.seat,r.cfg.count)&&!r.players[a.seat],'这里已有棋手')
    r.players[a.seat]=r.players[p];r.players[p]=null;unready(r)
    if(r.cfg.kind==='army'){
     const old=r.cfg.layouts[p];r.cfg.layouts[p]=null;r.cfg.layouts[a.seat]=old
     arrange(r.cfg,r.cfg.layouts);r.s=armyStart(r.cfg)
    }
    if(id===r.owner)r.cfg.hostSeat=a.seat
   }else if(op==='ready'){
    requireOk(r.players.every(Boolean),'等待所有棋友入座')
    r.players[p].ready=!r.players[p].ready
    if(r.players.every(u=>u.ready))begin(r)
   }else requireOk(false,'请先准备或等待房主操作')
   // Explicit player actions supersede a pending spectator cancellation.
   if(['sit','ready','layout'].includes(op))delete r.players[place(r,id)].transfer
  }else if(r.status==='playing')inPlay(r,p,op,a)
  else if(op==='again'){
   requireOk(!busy(id,r.code),'你还有未结束的房间')
   if(!r.again.includes(p)){
    if(r.again.length===r.cfg.count-1){
     requireOk(r.players.every(u=>!busy(u.id,r.code)),'其他棋友已在另一局中')
     const {cfg,same}=rules(()=>rotate(r.cfg))
     if(!same)r.players.unshift(r.players.pop())
     cfg.hostSeat=place(r,r.owner)
     arrange(cfg)
     delete r.creation
     Object.assign(r,roomState(cfg),{saved:false,keys:[]});unready(r)
    }else r.again.push(p)
   }else r.again=r.again.filter(q=>q!==p)
  }else requireOk(false,'本局已结束')
  persist(r,base);return packet(r,id,a,view)
 }
 function gameFor(id,game){
  requireOk(typeof game==='string','找不到棋谱')
  const row=sql('SELECT g.body,p.seat FROM club_games g JOIN club_players p ON p.game=g.game WHERE p.player=? AND g.game=?').get(id,game)
  requireOk(row,'仅可访问本人已结束的对局',403)
  return {...JSON.parse(row.body),me:row.seat}
 }
 function variations(id,game,ply){
  const list=sql('SELECT branch AS id,label,body FROM club_lines WHERE owner=? AND game=? AND ply=? ORDER BY stamp DESC,rowid DESC').all(id,game,ply)
  return list.map(({body,...item})=>({...item,line:JSON.parse(body)}))
 }
 function variationMoves(h,moves,line){
  const keys=h.map(key)
  let result
  for(const a of line){
   requireOk(!result&&!h.at(-1).scoring,'分支已结束')
   const t=rules(()=>play(h.at(-1),a,keys))
   moves.push(t.m);h.push(t.s);keys.push(key(t.s));result=t.result
  }
  return result
 }
 // Reuse only immutable, finished positions, after checking the player's access.
 // Keep a small bounded cache even when many people open long reviews.
 const replayCache=new Map()
 function replay(g){
  if(replayCache.has(g.game))return replayCache.get(g.game)
  const states=rebuild(g.cfg,g.moves)
  if(states.length<=1600){
   if(replayCache.size>=3)replayCache.delete(replayCache.keys().next().value)
   replayCache.set(g.game,states)
  }
  return states
 }
 const cacheKey=(deep,h,moves)=>createHash('sha256').update(JSON.stringify(['v3a',deep,h[0],moves.map(actionOf),h.at(-1)])).digest('hex')
 async function calculate({h,moves,key:hash},deep,id){
  const cached=sql('SELECT value FROM club_cache WHERE hash=?').get(hash)
  if(cached)return JSON.parse(cached.value)
  if(cacheInFlight.has(hash))return cacheInFlight.get(hash)
  const engine=clubEngine(h[0].kind)
  if(engine){
   engine.check()
   rate('newEngine'+id,100)
  }else rate('strategy'+id,500)
  const task=inspectPosition(h,moves,deep).then(value=>{
   sql('INSERT OR IGNORE INTO club_cache VALUES(?,?)').run(hash,JSON.stringify(value))
   return value
  }).finally(()=>cacheInFlight.delete(hash))
  cacheInFlight.set(hash,task)
  return task
 }
 async function reviewAction(a,op,id){
  const g=gameFor(id,a.game),game=g.game
  if(op==='review'){
   const branches={}
   for(const row of sql('SELECT DISTINCT ply FROM club_lines WHERE owner=? AND game=?').all(id,game))branches[row.ply]=variations(id,game,row.ply)
   return {game:g,branches,engine:clubEngine(g.cfg.kind)?.state()}
  }
  const i=a.ply
  requireOk(validIndex(i,g.moves.length+1),'请先选择局面')
  const list=variations(id,game,i),v=list.find(t=>t.id===a.branch)
  if(op==='deleteLine'||op==='renameLine'){
   requireOk(v,'找不到这条分支')
   if(op==='deleteLine')sql('DELETE FROM club_lines WHERE owner=? AND game=? AND ply=? AND branch=?').run(id,game,i,v.id)
   else sql('UPDATE club_lines SET label=? WHERE owner=? AND game=? AND ply=? AND branch=?').run(ctx.lineLabel(a.label,v.label),id,game,i,v.id)
   return {branches:variations(id,game,i)}
  }
  const history=replay(g),isFinal=ply=>finalPosition(g,ply)
  if(op==='saveLine'){
   requireOk(Array.isArray(a.line)&&a.line.length>0&&a.line.length<=120&&!isFinal(i),'请从可行棋的局面保存 1 至 120 手')
   const m=[]
   variationMoves(history.slice(0,i+1),m,a.line)
   const line=m.map(actionOf),body=JSON.stringify(line),same=list.find(b=>JSON.stringify(b.line)===body)
   requireOk(same||list.length<12,'此处已存 12 条分支，请先移除一条')
   const branch=same?.id||randomUUID(),label=ctx.lineLabel(a.label,same?.label||m[0].note+' · '+line.length+' 手')
   sql('INSERT OR REPLACE INTO club_lines VALUES(?,?,?,?,?,?,?)').run(id,game,i,branch,label,body,now())
   return {branch,branches:variations(id,game,i)}
  }
  const deep=a.mode==='deep',dice=isDice(g.cfg.kind)
  const entry=(ply,variation)=>{
   const h=history.slice(0,ply+1),moves=g.moves.slice(0,ply)
   const final=isFinal(ply)?g.result:variation?variationMoves(h,moves,variation):null
   if(final||h.at(-1).scoring)return {ply,value:{source:'终局',metric:'result',result:final||{winner:-1,reason:'等待数子'},pv:[]}}
   return {ply,h,moves,key:dice?null:cacheKey(deep,h,moves)}
  }
  const compute=e=>dice?inspectPosition(e.h,e.moves,deep):calculate(e,deep,id)
  if(a.branch!=null){
   requireOk(v,'请先保存分支')
   const e=entry(i,v.line)
   return {evaluation:e.value||await compute(e)}
  }
  const indexes=[...new Set([i,...(Array.isArray(a.more)?a.more.slice(0,63):[])])]
  requireOk(indexes.every(ply=>validIndex(ply,history.length)),'步数超出棋谱')
  return batchAnalysis({
   entries:indexes.map(ply=>entry(ply)),
   read:keys=>sql('SELECT hash AS key,value AS body FROM club_cache WHERE hash IN (SELECT value FROM json_each(?))').all(keys),
   compute,budget:dice?60:deep||g.cfg.kind==='go'?2:5,cacheOnly:a.cacheOnly===true
  })
 }
 async function handle(a,id,ip,req,res){
  const op=a.op.slice(5),code=String(a.code||'')
  if(op==='history')return archive.page(id,a)
  if(op==='home'){rate('chome'+id,60);return home(id)}
  if(['review','analysis','saveLine','deleteLine','renameLine'].includes(op))return reviewAction(a,op,id)
  if(op==='create'){rate('create'+ip,28);return create(id,a)}
  requireOk(/^\d{6}$/.test(code),'请输入六位房间号')
  if(op==='join'||op==='find')rate('join'+ip,125)
  const r=rooms.get(code)
  if(!r&&op==='find'&&legacy.has(code))return {kind:'xiangqi'}
  requireOk(r,'房间不存在或已过期',404)
  expire(r)
  if(op==='find')return {kind:r.cfg.kind,locked:!access(r,id)&&!!r.lock,watch:r.cfg.watch,member:place(r,id)>=0,open:r.status==='waiting'&&r.players.includes(null),count:r.cfg.count}
  if(op==='join'&&a.transfer!=null){
   const viewer=watcher(r,id)
   requireOk(viewer&&a.game===r.game&&a.me===-1&&a.seatKey===viewer.key&&a.watch!==true&&
    typeof a.transfer==='string'&&/^[a-f0-9]{32}$/.test(a.transfer),'观战席已变化，请重新进入房间',409)
  }
  if(op==='join'&&place(r,id)<0){
   requireOk(a.watch!==true||r.cfg.watch,'房主未开放观战',403)
   if(!watcher(r,id))checkEntry(r,a,id,ip)
   if(a.watch===true){touchAudience(r,id,a.name,a.icon);wake(r)}
   else{
    requireOk(r.status==='waiting'&&r.players.includes(null),r.cfg.watch?'座位已满，可改为观战':'棋位已满或棋局已结束',409)
    requireOk(!busy(id),'你还有未结束的房间，请先返回原房间')
    const p=a.seat??r.players.indexOf(null)
    requireOk(validIndex(p,r.cfg.count)&&!r.players[p],'该位置已有棋手')
    r.players[p]=seat(a,id,ctx)
    if(a.transfer!=null)r.players[p].transfer={id:a.transfer,watchKey:a.seatKey}
    unregister(r,id);touch(r,id);persist(r)
   }
  }
  requireOk(access(r,id),'你还没有入座',403)
  touch(r,id)
  if(op==='wait'&&canWait(r,a)){waitFor(r,id,a,req,res);return}
  if(op==='wait')return packet(r,id,a,view)
  if(op==='join'||op==='sync')return {room:view(r,id)}
  return action(r,id,a,op)
 }
 setInterval(()=>{for(const r of rooms.values())if(r.status==='playing')expire(r)},160).unref()
 setInterval(()=>{
  for(const r of rooms.values())if(r.status!=='playing'&&now()-r.updated>(r.status==='waiting'?3600000:7200000))forget(r)
 },60000).unref()
 return {handle,occupied,archive,view,has:code=>rooms.has(code)}
}
