import {clubDelivery} from './client-delivery.mjs'
import {games as clubGames} from './src/club/rules.js'
import {createClub} from './club.mjs'
import {closeClubEngines} from './club-engine.mjs'
import {createServer} from 'node:http'
import {creationId,sameCreation} from './creation.mjs'
import {invitation} from './invitation.mjs'
import {brotliCompressSync,gzipSync,constants} from 'node:zlib'
import {createHash,randomInt,randomUUID,randomBytes,scryptSync,timingSafeEqual} from 'node:crypto'
import {DatabaseSync} from 'node:sqlite'
import {fileURLToPath} from 'node:url'
import {readFileSync,readdirSync,mkdirSync} from 'node:fs'
import {resolve,join,extname} from 'node:path'
import {setup,play,opp,adjudicate} from './src/rules.js'
import {previous,remember,canWait,packet,sameAdmission,validAction,recordVote,inviteAgain,mayWithdraw} from './room-updates.mjs'
import {batchAnalysis} from './analysis-batch.mjs'
import {evaluate,closeEngine,pikafish} from './engine.mjs'
const version=JSON.parse(readFileSync(new URL('./package.json',import.meta.url),'utf8')).version
const root=fileURLToPath(new URL('./public/',import.meta.url)), dir=resolve(process.env.DATA_DIR||fileURLToPath(new URL('../state/',import.meta.url)))
mkdirSync(dir,{recursive:true})
const db=new DatabaseSync(join(dir,'xiangqi.db'))
db.exec(`PRAGMA journal_mode=WAL;PRAGMA synchronous=NORMAL;
CREATE TABLE IF NOT EXISTS rooms(code TEXT PRIMARY KEY,body TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS games(id TEXT PRIMARY KEY,red TEXT NOT NULL,black TEXT NOT NULL,stamp INTEGER NOT NULL,body TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS gr ON games(red,stamp);CREATE INDEX IF NOT EXISTS gb ON games(black,stamp);
CREATE TABLE IF NOT EXISTS analysis(f TEXT PRIMARY KEY,body TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS lines(owner TEXT, game TEXT, ply INTEGER, body TEXT, PRIMARY KEY(owner,game,ply));
CREATE TABLE IF NOT EXISTS variations(owner TEXT,game TEXT,ply INTEGER,branch TEXT,label TEXT,body TEXT,stamp INTEGER,PRIMARY KEY(owner,game,ply,branch));
CREATE TABLE IF NOT EXISTS line_edits(owner TEXT,game TEXT,ply INTEGER,branch TEXT,version TEXT NOT NULL,PRIMARY KEY(owner,game,ply,branch));
CREATE TABLE IF NOT EXISTS devices(device TEXT PRIMARY KEY,owner TEXT NOT NULL,created INTEGER);
CREATE TABLE IF NOT EXISTS meta(k TEXT PRIMARY KEY,v TEXT);`)
if(!db.prepare("SELECT v FROM meta WHERE k='branches-v2'").get())db.exec(`BEGIN;
INSERT OR IGNORE INTO variations SELECT owner,game,ply,'first','原有分支',body,0 FROM lines;
INSERT INTO meta VALUES('branches-v2','1');COMMIT;`)
const sql=s=>db.prepare(s),rooms=new Map(sql('SELECT * FROM rooms').all().map(row=>[row.code,JSON.parse(row.body)]))
const now=()=>Date.now(),sideOf=(r,id)=>['red','black'].find(c=>r[c]?.id===id),sides=['red','black']
const invalid=(why,status=400)=>{throw Object.assign(Error(why),{status})}
const seal=n=>Number.isInteger(n)&&n>=0&&n<8?n:0
const seat=(id,name,icon)=>({id,key:randomUUID(),name,icon:seal(icon),ready:false})
const digest=text=>createHash('sha256').update(text).digest('hex')
const grace=120000,pairs=new Map(),audience=new Map()
function roomPassword(value,previous){
 if(value==null)return previous
 if(value==='')return undefined
 if(typeof value!=='string'||!/^\d{4,8}$/.test(value))invalid('房间密码需为 4 至 8 位数字')
 const salt=randomBytes(16).toString('hex')
 return {salt,hash:scryptSync(value,salt,32).toString('hex')}
}
function checkEntry(r,a,id,ip){
 if(r.excluded?.includes(id))invalid('房主已将你移出本房间',403)
 if(!r.lock)return
 if(typeof a.password!=='string'||!a.password)invalid('请输入房间密码',401)
 rate('lock'+ip+r.code,15,60000);rate('lockUser'+id,8,60000)
 if(!/^\d{4,8}$/.test(a.password)||!timingSafeEqual(scryptSync(a.password,r.lock.salt,32),Buffer.from(r.lock.hash,'hex')))invalid('房间密码不正确',401)
}
function viewers(r){
 let group=audience.get(r.code)
 if(!group)return []
 for(const [id,p] of group)if(!r.cfg.watch||p.at<now()-75000)group.delete(id)
 return [...group.values()]
}
const watcher=(r,id)=>viewers(r).find(v=>v.id===id)
function roster(r,id){
 const all=viewers(r)
 return {watchers:all.length,...(id===r.owner?{guests:all.map(({name,key,icon})=>({name,key,icon}))}:{})}
}
function access(r,id){return sideOf(r,id)||watcher(r,id)&&'watch'}
function unregister(r,id){audience.get(r.code)?.delete(id);presence.delete(r.code+id)}
function touchAudience(r,id,name,icon){
 if(!r.cfg.watch)invalid('房主未开放观战',403)
 if(!audience.has(r.code))audience.set(r.code,new Map())
 const old=watcher(r,id)
 if(!old&&viewers(r).length>=16)invalid('观战席已满')
 audience.get(r.code).set(id,{id,key:old?.key||randomUUID(),name:nick(name),icon:seal(icon),at:now()})
}
function notify(r){
 for(const cb of [...(listeners.get(r.code)||[])])cb()
}
function disconnected(r,c){
 const last=presence.get(r.code+r[c].id)||Math.max(bootAt,r.started||0)
 return now()-last>=grace
}
const bootAt=Date.now()

function nick(s){if(typeof s!=='string')invalid('请先取个棋名');s=s.trim().replace(/[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/g,'');if(!s||[...s].length>12)invalid('棋名需要 1 到 12 个字');return s}
const bounds=(v,max)=>{if(!Number.isInteger(v)||v<0||v>max)invalid('时间设置超出范围');return v}
function config(a){
 if(!a||!Array.isArray(a.remove)||a.remove.length>30)invalid('请检查房间规则')
 const o={remove:a.remove.slice(),hostSide:['red','black','random'].includes(a.hostSide)?a.hostSide:'red',watch:a.watch===true,byTime:a.byTime===true,byPiece:a.byPiece===true}
 for(const c of sides){let s=a[c]||{};o[c]={total:bounds(s.total,86400),step:bounds(s.step,3600),inc:bounds(s.inc,600)}}
 return [o,setup(o.remove)]
}
function makeRoom(id,name,options,icon,password){
 if(rooms.size>1000)invalid('当前房间已满，请稍后再试')
 const [cfg,start]=config(options)
 let code;do{code=String(randomInt(100000,1000000))}while(rooms.has(code)||club.has(code))
 const side=cfg.hostSide==='random'?sides[randomInt(2)]:cfg.hostSide
 const r={code,rev:0,owner:id,cfg,start,status:'waiting',game:randomUUID(),red:null,black:null,moves:[],updated:now(),[side]:seat(id,nick(name),icon),lock:roomPassword(password),excluded:[]}
 return r
}
function startGame(r){
 r.status='playing';r.turn='red';r.since=r.started=now();r.offer=null;r.moves=[];r.result=null;r.again=[]
 r.left={};for(const c of sides)r.left[c]=r.cfg[c].total*1000||null
 r.initial={...r.left}
}
const listeners=new Map(), presence=new Map()
function present(r,id){
 if(sideOf(r,id))presence.set(r.code+id,now())
 else {const v=watcher(r,id);if(v)v.at=now()}
}
function presenceFor(r,c){
 const p=r[c]
 if(!p)return null
 const last=presence.get(r.code+p.id)||Math.max(bootAt,r.started||0)
 return {online:now()-last<26000,until:last+grace}
}
// Existing saved rooms predate admission keys. Their current game provides
// a stable fallback until the player leaves and joins again.
const admission=(r,c,id)=>c==='watch'?watcher(r,id)?.key:r[c]?.key||r.game
function view(r,id){
 const side=sideOf(r,id)||'watch',seat=c=>!r[c]?null:{name:r[c].name,icon:seal(r[c].icon),ready:r[c].ready,...presenceFor(r,c)}
 const {owner,red,black,lock,excluded,creation,...pub}=r
 return {...pub,me:side,seatKey:admission(r,side,id),locked:!!lock,host:id===owner,red:seat('red'),black:seat('black'),...roster(r,id)}
}
function persist(r,base){
 r.rev++;r.updated=now()
 sql('INSERT OR REPLACE INTO rooms VALUES(?,?)').run(r.code,JSON.stringify(r))
 rooms.set(r.code,r);remember(r,base)
 for(const cb of [...(listeners.get(r.code)||[])])cb()
}
function removeRoom(r){
 audience.delete(r.code);rooms.delete(r.code);sql('DELETE FROM rooms WHERE code=?').run(r.code)
 for(const cb of [...(listeners.get(r.code)||[])])cb()
 for(const c of sides)if(r[c])presence.delete(r.code+r[c].id)
}
function finish(r,result,ended=now()){
 r.status='ended';r.result=result;r.ended=ended;r.offer=null;r.again=[]
 const {me,host,guests,locked,watchers,seatKey,...g}=view(r,r.owner)
 sql('INSERT OR IGNORE INTO games VALUES(?,?,?,?,?)').run(r.game,r.red.id,r.black.id,r.ended,JSON.stringify(g))
}
// Only manual endings still have a running clock. A move has already
// settled the mover's time and increment. A timeout charges just its cap.
function stopClock(r,result){
 const ended=now(),c=r.turn
 if(r.left[c]!==null)r.left[c]=Math.max(0,r.left[c]-Math.max(0,ended-r.since))
 finish(r,result,ended)
}
function timeOut(r){
 if(r.status!=='playing')return false
 const c=r.turn, cap=Math.min(r.left[c]??Infinity,r.cfg[c].step*1000||Infinity)
 if(now()-r.since<cap)return false
 if(r.left[c]!==null)r.left[c]=Math.max(0,r.left[c]-cap)
 finish(r,{winner:opp(c),reason:'超时'});persist(r);return true
}
function leave(r,id,cancelAgain){
 const c=sideOf(r,id)
 if(!c)return
 if(r.status==='playing')invalid('请先结束正在进行的对局')
 if(r.status==='waiting'){
  if(r.owner===id){removeRoom(r);return}
  r[c]=null;r[opp(c)].ready=false;persist(r)
 }else if(r.again.includes(c)||cancelAgain){
  // Increment the revision even if an earlier rematch request is still in flight.
  r.again=r.again.filter(side=>side!==c);persist(r)
 }
}
function occupied(id,except){
 for(const r of rooms.values())if(r.code!==except&&r.status!=='ended'&&sideOf(r,id)){timeOut(r);if(r.status!=='ended')return r}
}
function move(r,c,m){
 const step=play(r.moves.at(-1)?.fen||r.start,m,r.moves.length),clock=now()
 if(r.left[c]!==null)r.left[c]=Math.max(0,r.left[c]-(clock-r.since))+1000*r.cfg[c].inc
 r.since=clock;r.turn=opp(c);r.offer=null
 r.moves.push({...step,at:clock,left:{...r.left}})
 const result=adjudicate(r.start,r.moves)
 if(result)finish(r,result)
}
function action(r,id,a){
 const c=sideOf(r,id)
 if(!c)invalid('你还没入座',403)
 if(a.op==='leave'){leave(r,id,a.cancelAgain===true);return {left:true}}
 if(!validAction(r,a,a.op,c,admission(r,c,id),id))invalid('棋局已更新，请同步后重试',409)
 const base=previous(r,a.op)
 if(r.status==='waiting'){
  if(a.op==='config'&&r.owner===id){
   const [cfg,start]=config(a.cfg)
   const lock=roomPassword(a.password,r.lock)
   if(lock?.hash!==r.lock?.hash||!cfg.watch)audience.delete(r.code)
   r.lock=lock
   const side=cfg.hostSide==='random'?sides[randomInt(2)]:cfg.hostSide
   if(c!==side)[r.red,r.black]=[r.black,r.red]
   for(const s of sides)if(r[s])r[s].ready=false
   r.cfg=cfg;r.start=start
  }else if(a.op==='kick'&&id===r.owner){
   const other=r[opp(c)]
   if(!other)invalid('对方已离房')
   if((r.excluded?.length||0)>=40)invalid('请另建房间')
   ;(r.excluded??=[]).push(other.id);unregister(r,other.id)
   r[opp(c)]=null;r[c].ready=false
  }else if(a.op==='ready'){
   if(!r[opp(c)])invalid('等待棋友入座')
   r[c].ready=!r[c].ready
   if(r[c].ready&&r[opp(c)].ready)startGame(r)
  }else invalid('等待双方准备')
 }else if(r.status==='playing'){
  if(a.op==='disconnectDraw'){
   const t=r.cfg[r.turn]
   if(t.total||t.step||r.turn===c||!disconnected(r,r.turn))invalid('当前还不能申请断线和棋')
   stopClock(r,{winner:'',reason:'断线和棋'})
  }else if(a.op==='move'){
   if(c!==r.turn)invalid('请等对方走棋')
   move(r,c,a)
  }else if(a.op==='resign')stopClock(r,{winner:opp(c),reason:'认输'})
  else if(['draw','undo'].includes(a.op)){
   if(r.offer)invalid('已有待处理的请求')
   const count=r.turn===c?2:1
   if(a.op==='undo'&&r.moves.length<count)invalid('还没有可以撤回的着法')
   r.offer={side:c,kind:a.op,count}
  }else if(a.op==='reply'&&r.offer){
   const o=r.offer
   if(o.side===c&&a.accept)invalid('需要对方同意')
   if(a.accept){
    if(o.kind==='draw')stopClock(r,{winner:'',reason:'双方同意和棋'})
    else{
     r.moves.splice(-o.count);r.turn=o.side;r.left={...(r.moves.at(-1)?.left||r.initial)};r.since=now()
    }
   }
   r.offer=null;r.reply={at:now(),by:c,kind:o.kind,accept:!!a.accept,cancel:o.side===c}
  }else invalid('请求已失效')
 }else if(r.status==='ended'&&a.op==='again'){
  if(occupied(id,r.code)||club.occupied(id))invalid('请先退出其他房间')
  if(r.again.includes(opp(c))&&(occupied(r[opp(c)].id,r.code)||club.occupied(r[opp(c)].id)))invalid('对方已在其他对局')
  if(!r.again.includes(c))inviteAgain(r,c,a.rev)
  if(r.again.length===2){
   const removed=r.cfg.byPiece?r.cfg.remove.map(i=>89-i):r.cfg.remove.slice()
   const start=setup(removed)
   if(r.cfg.byTime)[r.cfg.red,r.cfg.black]=[r.cfg.black,r.cfg.red]
   r.cfg.remove=removed;r.start=start
   ;[r.red,r.black]=[r.black,r.red];r.cfg.hostSide=sideOf(r,r.owner)
   for(const p of sides)r[p].ready=false
   delete r.creation
   r.game=randomUUID();r.status='waiting';r.moves=[];r.turn='red';r.left=null;r.result=null;r.ended=null;r.reply=null;r.again=[];r.started=null;r.since=null;r.initial=null
  }
 }else invalid('本局已结束')
 persist(r,base);recordVote(r,a.op,c);return packet(r,id,a,view)
}
function gameFor(id,game){
 if(typeof game!=='string')invalid('棋局不存在')
 const data=sql('SELECT * FROM games WHERE id=? AND (red=? OR black=?)').get(game,id,id)
 if(!data)invalid('仅可访问本人已结束的对局',403)
 return {...JSON.parse(data.body),me:data.red===id?'red':'black'}
}
// Both archives have the same private branch structure. Keep the edit order
// independent of the display order and preserve it across server restarts.
function branchStore(table){
 const list=(id,game,ply)=>sql(`SELECT branch AS id,label,body,coalesce(version,'') AS version
  FROM ${table} AS b LEFT JOIN line_edits USING(owner,game,ply,branch)
  WHERE owner=? AND game=? AND ply=? ORDER BY b.stamp DESC,b.rowid DESC`).all(id,game,ply)
  .map(({body,...item})=>({...item,line:JSON.parse(body)}))
 function change(id,game,ply,v,a,remove){
  const key=[id,game,ply,v.id],edit=a.edit??''
  if(!remove){
   if(edit!==''&&(typeof edit!=='string'||!/^[a-f0-9]{32}\.[1-9]\d{0,12}$/.test(edit)))invalid('无效的改名序号')
   // A second edit from this page may be in flight before the first returns.
   // Another page or device must have seen the latest committed version.
   const same=v.version&&edit.slice(0,33)===v.version.slice(0,33)
   if(same?Number(edit.slice(33))<=Number(v.version.slice(33)):(a.base??'')!==v.version||!edit&&v.version)
    invalid('分支名称已更新，请重新打开复盘后再改名',409)
  }
  db.exec('BEGIN IMMEDIATE')
  try{
   if(remove){
    sql(`DELETE FROM ${table} WHERE owner=? AND game=? AND ply=? AND branch=?`).run(...key)
    sql('DELETE FROM line_edits WHERE owner=? AND game=? AND ply=? AND branch=?').run(...key)
   }else{
    sql(`UPDATE ${table} SET label=? WHERE owner=? AND game=? AND ply=? AND branch=?`).run(lineLabel(a.label,v.label),...key)
    if(edit)sql('INSERT OR REPLACE INTO line_edits VALUES(?,?,?,?,?)').run(...key,edit)
   }
   db.exec('COMMIT')
  }catch(e){db.exec('ROLLBACK');throw e}
  return {branches:list(id,game,ply)}
 }
 // A saved line is unique by moves. Re-saving it must not act as an
 // unversioned rename or recreate a branch deleted during the request.
 function save(id,game,ply,same,a,line,fallback){
  if(a.existing!=null&&same?.id!==a.existing)invalid('分支已变化，请重新打开复盘',409)
  if(same){
   if(a.existing===same.id&&a.edit)return {branch:same.id,...change(id,game,ply,same,a,false)}
   return {branch:same.id,branches:list(id,game,ply)}
  }
  const branch=randomUUID(),label=lineLabel(a.label,fallback)
  sql(`INSERT INTO ${table} VALUES(?,?,?,?,?,?,?)`).run(id,game,ply,branch,label,JSON.stringify(line),now())
  return {branch,branches:list(id,game,ply)}
 }
 return {list,change,save}
}
const {list:variations,change:changeLine,save:saveLine}=branchStore('variations')
function variationsFor(id,game){
 const groups={}
 for(const row of sql('SELECT DISTINCT ply FROM variations WHERE owner=? AND game=?').all(id,game))groups[row.ply]=variations(id,game,row.ply)
 return groups
}
function lineLabel(label,fallback){
 if(typeof label!=='string')return fallback
 return [...label.replace(/[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/g,'').trim()].slice(0,18).join('')||fallback
}
async function analysis(f,deep,id){
 const key=deep?'deep1050:'+f:f
 let q=sql('SELECT body FROM analysis WHERE f=?').get(key)
 if(q)return {...JSON.parse(q.body),mode:deep?'deep':'quick'}
 const value=await evaluate(f,deep,()=>rate(`pikafish:${id}`,200))
 sql('INSERT OR IGNORE INTO analysis VALUES(?,?)').run(key,JSON.stringify(value))
 return {...value,mode:deep?'deep':'quick'}
}
function profile(id){
 const stats={total:0,wins:0,losses:0,draws:0,red:{n:0,w:0},black:{n:0,w:0},streak:0,best:0,mates:0,recent:[]}
 let streak=0
 const rows=sql(`SELECT me,outcome,json_extract(result,'$.call') AS finish FROM game_summaries WHERE player=? AND kind='xiangqi' ORDER BY stamp ASC,game ASC`).iterate(id)
 for(const g of rows){
  const me=g.me?'black':'red',won=g.outcome==='胜'
  stats.total++;stats[me].n++
  if(won){stats.wins++;stats[me].w++;streak++;if(g.finish)stats.mates++}
  else {if(g.outcome==='和')stats.draws++;else stats.losses++;streak=0}
  stats.best=Math.max(stats.best,streak)
  stats.recent.push(g.outcome)
  if(stats.recent.length>10)stats.recent.shift()
 }
 stats.streak=streak
 return stats
}
function issuePair(a,id){
 const name=nick(a.name)
 for(const [hash,p]of pairs)if(p.id===id||p.until<now())pairs.delete(hash)
 let code
 do{code=String(randomInt(1000000000,10000000000))}while(pairs.has(digest(code)))
 const until=now()+180000
 pairs.set(digest(code),{id,until,name,icon:seal(a.icon)})
 return {pairCode:code,until}
}
function redeemPair(a){
 const code=typeof a.pairCode==='string'?a.pairCode.replace(/\s/g,''):''
 const key=digest(code),p=pairs.get(key)
 if(!/^\d{10}$/.test(code)||!p||p.until<=now())invalid('接续码无效或已过期',400)
 const device=randomBytes(32).toString('hex')
 sql('INSERT INTO devices VALUES(?,?,?)').run(digest(device),p.id,now())
 pairs.delete(key)
 const r=occupied(p.id)||club.occupied(p.id)
 return {device,name:p.name,icon:p.icon,active:r?.code||'',kind:r?(r.cfg.kind||'xiangqi'):''}
}
const headers={'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY','Content-Security-Policy':"default-src 'self'; connect-src 'self'; font-src 'self'; style-src 'self' 'unsafe-inline'; script-src 'self'; img-src 'self' data:; media-src 'self' blob:; frame-ancestors 'none'; base-uri 'none'; form-action 'self'"}
function encoding(req){
 const accepted=(req.headers['accept-encoding']||'').split(',').map(part=>part.trim().split(';')[0])
 return accepted.includes('br')?'br':accepted.includes('gzip')?'gzip':''
}
const compressBytes=(bytes,enc,quality=5)=>enc==='br'?brotliCompressSync(bytes,{params:{[constants.BROTLI_PARAM_QUALITY]:quality}}):enc==='gzip'?gzipSync(bytes,{level:quality}):bytes
function send(res,data,status=200){
 if(res.writableEnded||res.destroyed)return
 const raw=Buffer.from(JSON.stringify({...data,now:now()})),enc=raw.length>1100?encoding(res.req):''
 const body=compressBytes(raw,enc,3)
 res.writeHead(status,{...headers,'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store',Vary:'Accept-Encoding','Content-Length':body.length,...(data.retryAfter?{'Retry-After':String(data.retryAfter)}:{}),...(enc?{'Content-Encoding':enc}:{})})
 res.end(body)
}
function waitFor(req,res,code,id,a){
 const check=()=>{
  const r=rooms.get(code)
  if(!r||!access(r,id))return send(res,{closed:true})
  if(r.rev!==a.rev)return send(res,{...packet(r,id,a,view),inviteOrigin:localInvite(req)})
  return send(res,{unchanged:true,inviteOrigin:localInvite(req),presence:{red:presenceFor(r,'red'),black:presenceFor(r,'black')},...roster(r,id),online:sideOf(r,id)?presenceFor(r,opp(sideOf(r,id)))?.online??false:false})
 }
 const set=listeners.get(code)||new Set();listeners.set(code,set)
 if(set.size>=48)invalid('同一房间连接过多，请关闭重复窗口',429)
 function stop(){clearTimeout(timer);set.delete(wake);if(!set.size)listeners.delete(code)}
 function wake(){stop();check()}
 const timer=setTimeout(wake,11000);set.add(wake);res.once('close',stop)
}
const limits=new Map()
function rate(k,n,ms=60000){
 let meter=limits.get(k)
 if(!meter||meter.until<=now())limits.set(k,meter={count:0,until:now()+ms})
 if(++meter.count>n)throw Object.assign(Error('操作过于频繁，请稍后再试'),{status:429,retryAfter:Math.max(1,Math.ceil((meter.until-now())/1000))})
}
const localInvite=req=>invitation(req,server)
function pendingRematch(id){
 let pending=club.pendingRematch(id)
 for(const r of rooms.values())if(r.status==='ended'&&r.again?.includes(sideOf(r,id))&&
    (!pending||r.updated>pending.updated))pending=r
 return pending
}
const club=createClub({db,sql,send,lines:branchStore("club_lines"),pendingRematch,watcher,roster,unregister,audience,viewers,checkEntry,touchAudience,roomPassword,nick,seal,rate,localInvite,legacy:rooms,legacyBusy:occupied})
async function rpc(a,id,ip,req,res){
 const op=a.op,code=String(a.code||'')
 if(typeof op==='string'&&op.startsWith('club.'))return club.handle(a,id,ip,req,res)
 if(op==='pairIssue'){rate('issue'+id,6);return issuePair(a,id)}
 if(op==='pairRevoke'){
  for(const [hash,p]of pairs)if(p.id===id)pairs.delete(hash)
  return {ok:true}
 }
 if(op==='pairRedeem'){
  rate('redeem'+ip,20);rate('redeemUser'+id,6)
  return redeemPair(a)
 }
 if(op==='stats'){rate('stats'+id,30);return {stats:profile(id)}}
 if(op==='who'){
  const r=occupied(id)||club.occupied(id)
  const result={active:r?.code||'',kind:r?(r.cfg.kind||'xiangqi'):'',inviteOrigin:localInvite(req)}
  const pending=!r&&pendingRematch(id)
  if(pending){
   result.pendingRematch=true
   result.rematch={kind:pending.cfg.kind||'xiangqi',code:pending.code}
  }
  // Read only the caller's current seat or their own outstanding rematch.
  // An old invitation must never claim a new seat.
  const target=r||pending
  if(sameCreation(r,id,creationId(a.creation))||target&&a.resume===target.code)
   result.room=target.cfg.kind?club.view(target,id):view(target,id)
  return result
 }
 if(op==='history')return club.archive.page(id,a,true)
 if(['review','analysis','saveLine','deleteLine','renameLine'].includes(op)){
  const g=gameFor(id,a.game)
  if(op==='review'){
   const branches=variationsFor(id,g.game)
   const lines=Object.fromEntries(Object.entries(branches).map(([k,b])=>[k,b[0].line]))
   return {game:g,lines,branches,engine:pikafish.state()}
  }
  const i=bounds(a.ply,g.moves.length);let f=i?g.moves[i-1].fen:g.start
  const list=variations(id,g.game,i)
  if(op==='deleteLine'||op==='renameLine'){
   const v=list.find(x=>x.id===a.branch)
   if(!v)invalid('找不到这条分支')
   return changeLine(id,g.game,i,v,a,op==='deleteLine')
  }
  if(op==='saveLine'){
   if(!Array.isArray(a.line)||!a.line.length||a.line.length>120)invalid('分支最多保存 120 手')
   const out=[]
   for(const m of a.line){const v=play(f,m,1);out.push({from:v.from,to:v.to});f=v.fen}
   const identical=list.find(v=>v.line.length===out.length&&v.line.every((m,j)=>m.from===out[j].from&&m.to===out[j].to))
   if(!identical&&list.length>=12)invalid('此处已存 12 条分支，请先移除一条')
   const first=play(i?g.moves[i-1].fen:g.start,out[0],1).note
   return {line:out,...saveLine(id,g.game,i,identical,a,out,first+' · '+out.length+' 手')}
  }
  const deep=a.mode==='deep'
  if(a.branch!=null){
   const b=(a.branch===true?list[0]:list.find(v=>v.id===a.branch))?.line
   if(!b?.length)invalid('请先保存分支')
   for(const m of b)f=play(f,m,1).fen
   return {evaluation:await analysis(f,deep,id)}
  }
  const positions=[g.start,...g.moves.map(m=>m.fen)]
  const indexes=[...new Set([i,...(Array.isArray(a.more)?a.more.slice(0,63).map(x=>bounds(x,g.moves.length)):[])])]
  const result=await batchAnalysis({
   entries:indexes.map(ply=>({ply,key:(deep?'deep1050:':'')+positions[ply]})),
   read:keys=>sql('SELECT f AS key,body FROM analysis WHERE f IN (SELECT value FROM json_each(?))').all(keys),
   compute:({ply})=>analysis(positions[ply],deep,id),budget:deep?4:6,cacheOnly:a.cacheOnly===true
  })
  for(const v of Object.values(result.values))v.mode=deep?'deep':'quick'
  return result
 }
 if(op==='create'){
  rate('create'+ip,28)
  const key=creationId(a.creation),existing=occupied(id)
  if(sameCreation(existing,id,key))return {room:view(existing,id)}
  if(existing||club.occupied(id))invalid('你还有未结束的房间，请先返回原房间')
  const r=makeRoom(id,a.name,a.cfg,a.icon,a.password)
  r.creation=key
  present(r,id);persist(r);return {room:view(r,id)}
 }
 if(!/^\d{6}$/.test(code))invalid('请输入六位房间号')
 if(op==='join'||op==='spectate')rate('join'+ip,80)
 const r=rooms.get(code)
 if(!r&&['join','spectate'].includes(op)&&club.has(code))return {clubRoute:true}
 if(!r)invalid('房间不存在或已过期',404)
 timeOut(r)
 if((op==='spectate'||op==='join')&&!sideOf(r,id)){
  if(!watcher(r,id))checkEntry(r,a,id,ip)
  if(op==='spectate'){
   touchAudience(r,id,a.name,a.icon);notify(r)
  }else{
   if(r.status!=='waiting'||r.red&&r.black)invalid(r.cfg.watch?'棋位已满，可选择观战':'房间已满或已结束',409)
   if(occupied(id)||club.occupied(id))invalid('请先退出你当前的房间')
   const c=r.red?'black':'red'
   r[c]=seat(id,nick(a.name),a.icon);unregister(r,id);present(r,id);persist(r)
  }
 }
 if(!access(r,id))invalid('你还没有入座',403)
 if(op==='leave'){
  const me=access(r,id)
  if(!sameAdmission(r,a,me,admission(r,me,id),id))invalid('对局或座位已变化，请重新确认',409)
  if(!mayWithdraw(r,a,me))invalid('再战邀请已变化，请重新确认',409)
 }
 if(op==='kickWatch'&&id===r.owner){
  const v=viewers(r).find(v=>v.key===a.key)
  if(!v)invalid('这位棋友已离开')
  if((r.excluded?.length||0)>=40)invalid('请另建房间')
  ;(r.excluded??=[]).push(v.id);unregister(r,v.id)
  sql('UPDATE rooms SET body=? WHERE code=?').run(JSON.stringify(r),r.code)
  notify(r);return {room:view(r,id)}
 }
 if(!sideOf(r,id)){
  if(op==='leave'){unregister(r,id);notify(r);return {left:true}}
  if(!['sync','wait','spectate'].includes(op))invalid('观战席不能操作对局',403)
 }
 present(r,id)
 if(op==='wait'&&canWait(r,a)){waitFor(req,res,code,id,a);return}
 if(op==='wait')return packet(r,id,a,view)
 if(['join','spectate','sync'].includes(op))return {room:view(r,id)}
 return action(r,id,a)
}
const files=new Map()
function index(dir,key=''){
 for(const item of readdirSync(dir,{withFileTypes:true})){
  const path=join(dir,item.name),url=key+'/'+item.name
  if(item.isDirectory())index(path,url)
  else if(item.isFile()&&!item.name.startsWith('.'))files.set(url,path)
 }
}
index(root)
const types={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.webp':'image/webp','.png':'image/png','.mp3':'audio/mpeg','.svg':'image/svg+xml','.txt':'text/plain; charset=utf-8','.zip':'application/zip','.bin':'application/octet-stream'}
const assets=new Map()
const read=file=>readFileSync(join(root,file),'utf8').replace(/\r\n?/g,'\n')
const delivery=clubDelivery(read,headers['Content-Security-Policy'])
// Retain the single-request classic Xiangqi client.
function shell(){
 const script='app.js',style='style.css',js=read(script),css=read(style)
 if(/<\/script/i.test(js)||/<\/style/i.test(css))throw Error('构建产物不适合内嵌')
 const html=read('index.html').replace('<link rel="modulepreload" href="/app.js">','')
  .replace('<link rel="stylesheet" href="/'+style+'">',()=>'<style>'+css+'</style>')
  .replace('<script type="module" src="/'+script+'"></script>',()=>'<script type="module" data-src="/'+script+'">'+js+'</script>')
 const hash=createHash('sha256').update(js).digest('base64')
 const policy=headers['Content-Security-Policy'].replace("script-src 'self'","script-src 'self' 'sha256-"+hash+"'")
 return {body:Buffer.from(html),policy}
}
function staticResponse(file,req,res){
 const ext=extname(file),plain=types[ext]||'application/octet-stream'
 const bytesPart=delivery.assets.get(file)
 const compress=(bytesPart||/^\.(?:html|css|js|txt|svg)$/.test(ext))&&encoding(req)
 const key=file+':'+(compress||'raw')
 if(!assets.has(key)){
  const page=file===files.get('/index.html')?shell():file===files.get('/club.html')?delivery.page:null
  const bytes=page?page.body:bytesPart||readFileSync(file)
  const data=compressBytes(bytes,compress,bytesPart?9:5)
  const tag='"'+createHash('sha256').update(data).digest('hex').slice(0,20)+'"'
  const cache=bytesPart?'public,max-age=31536000,immutable':/^\.(webp|mp3|png|bin)$/.test(ext)?'public,max-age=86400':'no-cache'
  assets.set(key,{data,headers:{...headers,...(page?{'Content-Security-Policy':page.policy}:{}),'Content-Type':plain,'Cache-Control':cache,ETag:tag,Vary:'Accept-Encoding',...(compress?{'Content-Encoding':compress}:{})}})
 }
 const asset=assets.get(key)
 if(req.headers['if-none-match']===asset.headers.ETag){
  res.writeHead(304,asset.headers);return res.end()
 }
 res.writeHead(200,{...asset.headers,'Content-Length':asset.data.length})
 res.end(req.method==='HEAD'?undefined:asset.data)
}
const server=createServer(async(req,res)=>{
 try{
  const path=decodeURIComponent(req.url.split('?')[0])
  if(path==='/health')return send(res,{ok:true,service:'xiangqi',version,games:clubGames.length})
  if(req.method==='GET'||req.method==='HEAD'){
   const file=delivery.assets.has(path)?path:files.get(path==='/'?'/club.html':path==='/xiangqi'||path==='/xiangqi/'?'/index.html':path)
   if(!file)return send(res,{error:'不存在的页面'},404)
   return staticResponse(file,req,res)
  }
  if(path!=='/api'||req.method!=='POST'||!req.headers['content-type']?.startsWith('application/json'))invalid('无效请求',405)
  const raw=req.headers['x-player']
  if(typeof raw!=='string'||!/^[a-f0-9]{64}$/.test(raw))invalid('玩家身份无效',401)
  const hash=digest(raw),id=sql('SELECT owner FROM devices WHERE device=?').get(hash)?.owner||hash
  const addr=req.socket.remoteAddress,ip=addr==='127.0.0.1'&&(req.headers['cf-connecting-ip']||req.headers['x-forwarded-for']?.split(',').at(-1).trim())||addr
  rate('all'+ip,900);rate('id'+id,350)
  let body='';req.setEncoding('utf8')
  for await(const part of req){body+=part;if(body.length>14000)invalid('请求过长',413)}
  const data=JSON.parse(body)
  const response=await rpc(data,id,ip,req,res)
  if(response){
   if(['create','join','spectate','sync','wait','config','club.create','club.join','club.sync','club.wait','club.home','club.config'].includes(data.op))response.inviteOrigin=localInvite(req)
   send(res,response)
  }
 }catch(e){send(res,{retryAfter:e.retryAfter,engine:e.engine,values:e.values,error:e.status||e.message?.startsWith('请保留')||e.message?.includes('棋规')||e.message?.includes('让子')||e.message?.includes('分析')?e.message:'请求无效，请重试'},e.status||400)}
})
server.keepAliveTimeout=35000;server.requestTimeout=22000;server.headersTimeout=15000
setInterval(()=>{for(const r of rooms.values())if(r.status==='playing')timeOut(r)},130).unref()
setInterval(()=>{
 for(const [hash,p]of pairs)if(p.until<now())pairs.delete(hash)
 for(const [k,v]of limits)if(v.until<now())limits.delete(k)
 for(const [k,v]of presence)if(v<now()-3600000)presence.delete(k)
 for(const r of rooms.values())if(r.status!=='playing'&&now()-r.updated>(r.status==='waiting'?3600000:7200000))removeRoom(r)
},60000).unref()
for(const sig of ['SIGINT','SIGTERM'])process.on(sig,()=>{closeEngine();closeClubEngines();db.close();process.exit(0)})
server.listen(Number(process.env.PORT||8319),process.env.HOST||'0.0.0.0',()=>console.log('象棋 ready',server.address().port))
