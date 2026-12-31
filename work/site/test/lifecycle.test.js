import test from 'node:test'
import assert from 'node:assert/strict'
import {setTimeout as delay} from 'node:timers/promises'
import {defaults} from '../src/club/rules.js'
import {preset,pathsArmy} from '../src/club/army.js'
import {paths} from '../src/club/star.js'
import {parseMove} from '../src/rules.js'
import {fixture,user,prefill} from './fixtures.mjs'

const clock={total:300,step:90,inc:3}
const classic={red:clock,black:clock,hostSide:'red',remove:[],watch:true}
const snapshot=r=>({code:r.code,game:r.game,me:r.me,host:r.host,rev:r.rev,seatKey:r.seatKey})
async function table(t,kind,count=2,options={}){
 const f=await fixture(t),ids=Array.from({length:count+2},user)
 const prefix=kind==='xiangqi'?'':'club.'
 const cfg={...(prefix?{...defaults(kind),count,watch:true}:classic),...options}
 const call=(i,op,args={},status=200)=>f.rpc(prefix+op,args,status,ids[i])
 const {room}=await call(0,'create',{name:'山',cfg}),code=room.code
 const read=async i=>(await call(i,'sync',{code})).room
 const act=async(i,op,args={},status=200)=>call(i,op,{code,rev:(await read(i)).rev,...args},status)
 const enter=async i=>(await call(i,'join',{code,name:'同名'})).room
 for(let i=1;i<count;i++)await enter(i)
 async function start(){for(let i=0;i<count;i++)await act(i,'ready')}
 return {...f,ids,code,call,read,act,enter,cfg,restart:f.start,start}
}

for(const kind of ['xiangqi','gobang']){
 test(kind+' · 旧退出与旧移出不能影响重新入座的棋友，包括同名和同一人',async t=>{
  const {act,read,call,enter,code}=await table(t,kind)
  const old=await read(1),host=await read(0)
  await call(1,'leave',snapshot(old))
  const again=await enter(1)
  assert.equal(again.me,old.me)
  await call(1,'leave',snapshot(old),409)
  await call(1,'leave',{...snapshot(old),seatKey:undefined},409)
  await call(1,'leave',{...snapshot(old),rev:again.rev},409)
  assert.notEqual(again.seatKey,old.seatKey)
  assert.ok(!JSON.stringify(await read(0)).includes(again.seatKey))
  await call(1,'leave',snapshot(again))
  const third=await enter(2)
  await call(0,'kick',{code,rev:host.rev,seat:old.me,game:old.game},409)
  assert.equal((await read(2)).me,third.me)
  await act(2,'leave')
  assert.equal((await enter(2)).me,third.me)
  await act(0,'kick',{seat:third.me})
  await call(2,'join',{name:'同名',code},403)
 })

 test(kind+' · 观战重进时拒绝上一次的退出，普通准备状态变化仍可退座',async t=>{
  const {read,act,call,code}=await table(t,kind)
  const watch=async()=>(await call(2,kind==='xiangqi'?'spectate':'join',{code,name:'观棋',watch:true})).room
  const first=await watch()
  await call(2,'leave',snapshot(first))
  const second=await watch()
  assert.equal(second.rev,first.rev)
  await call(2,'leave',snapshot(first),409)
  assert.equal((await read(2)).seatKey,second.seatKey)
  const player=await read(1)
  await act(0,'ready')
  assert.ok((await call(1,'leave',snapshot(player))).left)
 })

 test(kind+' · 保存旧设置与跨局请求被拒，观战仍关闭',async t=>{
  const {cfg,act,call,read,code}=await table(t,kind)
  const before=await read(0)
  await act(0,'config',{cfg:{...cfg,watch:false}})
  await call(0,'config',{code,game:before.game,rev:before.rev,cfg},409)
  await act(0,'config',{game:'old-game',cfg},409)
  assert.equal((await read(0)).cfg.watch,false)
  await call(2,kind==='xiangqi'?'spectate':'join',{code,name:'观棋',watch:true},403)
 })
}

test('四人军棋 · 从初始阵型攻破大本营后，禁止跨过出局悔棋，后续普通着法仍可撤回',async t=>{
 const {read,act,ids,rpc,start,restart,db,stop}=await table(t,'army',4)
 for(let i=0;i<4;i++){
  const layout=preset()
  if(!i)[layout[0],layout[7]]=[layout[7],layout[0]]
  await act(i,'layout',{layout})
 }
 await start()
 const march=[0,34,39,44,49,54,59,58]
 const play=(i,from,to)=>act(i,'move',{move:{from,to}})
 for(let n=0;n<march.length-1;n++){
  await play(0,march[n],march[n+1])
  if(n===march.length-2)break
  for(let i=1;i<4;i++){
   const a=i*30+1
   if(n%2)await play(i,a+5,a)
   else await play(i,a,a+5)
  }
 }
 const hit=await read(0)
 assert.equal(hit.status,'playing')
 assert.deepEqual(hit.s.out,[1])
 assert.equal(hit.moves.at(-1).eliminated[0].why,'大本营失守')
 const {room:other}=await rpc('create',{name:'蓝',cfg:classic},200,ids[1])
 for(const i of [0,2,3])await act(i,'undo',{},400)
 assert.equal((await read(0)).offer,null)
 // A 4.1.2 room can be upgraded with an unsafe vote already in progress.
 const pending={kind:'undo',from:0,yes:[0,2],count:1}
 db.prepare("UPDATE club_rooms SET body=json_set(body,'$.offer',json(?)) WHERE code=?").run(JSON.stringify(pending),hit.code)
 await stop();await restart()
 assert.equal((await read(0)).offer,null)
 await act(3,'reply',{accept:true},400)
 assert.equal((await rpc('who',{},200,ids[1])).active,other.code)
 await play(2,61,66)
 await act(2,'undo')
 await act(3,'reply',{accept:true})
 await act(0,'reply',{accept:true})
 assert.deepEqual((await read(0)).s,hit.s)
 assert.equal((await rpc('who',{},200,ids[1])).active,other.code)
 await act(1,'move',{move:{from:31,to:36}},403)
})

test('象棋 · 提出再战后离开会撤回邀请，已开始的新局不接受旧退出',async t=>{
 const {read,act,call,start,rpc,ids}=await table(t,'xiangqi')
 await start()
 await act(1,'resign')
 const old=await read(0)
 await act(0,'again')
 for(const op of ['who','club.home'])assert.equal((await rpc(op,{},200,ids[0])).pendingRematch,true)
 await call(0,'leave',{...snapshot(old),cancelAgain:true})
 const next=(await act(1,'again')).room
 assert.equal(next.status,'ended')
 for(const op of ['who','club.home'])assert.ok(!(await rpc(op,{},200,ids[0])).pendingRematch)
 assert.deepEqual(next.again,['black'])
 await act(0,'again')
 await call(0,'leave',snapshot(old),409)
 assert.equal((await read(0)).status,'waiting')
})

for(const outcome of ['主动认输','非走棋方认输','双方同意和棋','不限时']){
 test('象棋 · '+outcome+'按终局时间结算当前方，复盘与实战相同',async t=>{
  const {read,act,call,start}=await table(t,'xiangqi',2,outcome==='不限时'?{black:{total:0,step:0,inc:0}}:{})
  await start()
  await act(0,'move',parseMove('h2e2'))
  const before=await read(0)
  if(outcome==='双方同意和棋')await act(1,'draw')
  await delay(65)
  if(outcome==='双方同意和棋')await act(0,'reply',{accept:true})
  else await act(outcome==='主动认输'?1:0,'resign')
  const end=await read(0)
  assert.equal(end.status,'ended')
  assert.equal(end.left.red,before.left.red)
  assert.equal(end.left.black,before.left.black==null?null:before.left.black-(end.ended-before.since))
  assert.deepEqual(end.moves,before.moves)
  const past=(await call(0,'review',{game:end.game})).game
  assert.deepEqual(past.left,end.left)
  assert.equal(past.seatKey,undefined)
 })
}

for(const kind of ['star','army']){
 test(kind+' · 和棋终局优先于旧推荐缓存，禁止在终点创建分支',async t=>{
  const {act,read,call,start,db}=await table(t,kind)
  await start()
  await act(0,'draw');await act(1,'reply',{accept:true})
  const {game}=await read(0),g=(await call(0,'review',{game})).game
  prefill(db,g)
  for(const opt of [{},{mode:'deep'},{cacheOnly:true}]){
   const {values}=await call(0,'analysis',{game,ply:0,...opt})
   assert.equal(values[0].metric,'result')
   assert.deepEqual(values[0].result,g.result)
   assert.deepEqual(values[0].pv,[])
  }
  const legal=kind==='army'?pathsArmy:paths
  const from=g.s.b.findIndex((v,i)=>v===1&&legal(g.s,i).size)
  const to=legal(g.s,from).keys().next().value
  assert.ok(Number.isInteger(to))
  await call(0,'saveLine',{game,ply:0,line:[{from,to}]},400)
  // Existing branches made from this endpoint before the fix must not
  // restore recommendations either.
  db.prepare('INSERT INTO club_lines VALUES(?,?,?,?,?,?,?)').run(
   db.prepare('SELECT player FROM club_players WHERE game=? AND seat=0').get(game).player,
   game,0,'earlier','旧分支',JSON.stringify([{from,to}]),Date.now())
  const branch=await call(0,'analysis',{game,ply:0,branch:'earlier'})
  assert.equal(branch.evaluation.metric,'result')
  assert.deepEqual(branch.evaluation.pv,[])
 })
 test(kind+' · 退赛后的终点仅显示结果，前一局面仍可分析',async t=>{
  const {act,read,call,start}=await table(t,kind)
  await start()
  await act(1,'resign')
  const r=await read(0)
  const {values}=await call(0,'analysis',{game:r.game,ply:r.moves.length,more:[0]})
  assert.equal(values[r.moves.length].metric,'result')
  assert.deepEqual(values[r.moves.length].pv,[])
  assert.notEqual(values[0].metric,'result')
  assert.ok(values[0].pv.length)
 })
}

for(const [kind,count] of [['xiangqi',2],['gobang',2],['go',2],['chess',2],['star',6],['army',4],['flight',4],['estate',4]]){
 test(kind+' · '+count+' 人从同一版本并发准备、再战，只开一局',async t=>{
  const {read,call,act}=await table(t,kind,count)
  const seats=Array.from({length:count},(_,p)=>p)
  const batch=async op=>{
   const before=await Promise.all(seats.map(read))
   assert.equal(new Set(before.map(r=>r.rev)).size,1)
   await Promise.all(before.map((r,i)=>call(i,op,snapshot(r))))
   await call(0,op,snapshot(before[0]),409)
   const after=await Promise.all(seats.map(read))
   assert.equal(new Set(after.map(r=>r.game)).size,1)
   assert.equal(after[0].rev,before[0].rev+count)
   return after[0]
  }
  const game=await batch('ready')
  assert.equal(game.status,'playing')
  for(const p of kind==='army'?[1,3]:seats.slice(1))await act(p,'resign')
  assert.equal((await read(0)).status,'ended')
  const next=await batch('again')
  assert.equal(next.status,'waiting')
  assert.notEqual(next.game,game.game)
  assert.equal((await batch('ready')).status,'playing')
 })
}
for(const kind of ['xiangqi','gobang']){
 test(kind+' · 同座重复投票、改设置、重新入座或撤回后，拒绝旧版本',async t=>{
  const {read,act,call,cfg,enter}=await table(t,kind)
  const old=snapshot(await read(1))
  await act(0,'config',{cfg:{...cfg,watch:false}})
  await act(0,'ready')
  await call(1,'ready',old,409)
  const left=snapshot(await read(1))
  await call(1,'leave',left);await enter(1)
  const first=snapshot(await read(0))
  await call(0,'ready',first)
  await call(0,'ready',first,409)
  await call(1,'ready',{...left,rev:first.rev},409)
  await act(1,'ready')
  await act(1,'resign')
  const end=snapshot(await read(0))
  await call(0,'leave',{...end,cancelAgain:true})
  await act(1,'again')
  await call(0,'again',end,409)
  assert.equal((await read(0)).status,'ended')
 })
 test(kind+' · 从复盘回大厅能找回待确认再战，别人无权读取，接受后入口转为新局',async t=>{
  const {read,act,call,start,rpc,ids,code}=await table(t,kind)
  await start();await act(1,'resign')
  const old=snapshot(await read(0))
  await act(0,'again')
  await call(0,'review',{game:old.game})
  for(const op of ['who','club.home']){
   const d=await rpc(op,{},200,ids[0])
   assert.equal(d.active,'')
   assert.equal(d.pendingRematch,true)
   assert.deepEqual(d.rematch,{kind,code})
   assert.equal((await rpc(op,{},200,ids[1])).rematch,undefined)
  }
  assert.equal((await rpc('who',{resume:code},200,ids[0])).room.game,old.game)
  for(const token of ids.slice(1))assert.equal((await rpc('who',{resume:code},200,token)).room,undefined)
  await act(1,'again')
  await call(0,'leave',{...old,cancelAgain:true},409)
  const next=await rpc('who',{resume:code},200,ids[0])
  assert.equal(next.active,code);assert.equal(next.room.status,'waiting')
  assert.equal(next.rematch,undefined)
 })
}


for(const kind of ['xiangqi','gobang']){
 test(kind+' · 反序改名、连续改名及另一台设备的过期修改均不覆盖新名，重启后也有效',async t=>{
  const {start,read,act,call,stop,restart}=await table(t,kind)
  await start()
  await act(0,'move',kind==='xiangqi'?parseMove('h2e2'):{move:{to:112}})
  await act(1,'resign')
  const game=(await read(0)).game
  const {branch}=await call(0,'saveLine',{game,ply:0,line:[kind==='xiangqi'?parseMove('b0c2'):{to:99}]})
  const writer='1'.repeat(32),other='2'.repeat(32)
  const rename=(label,n,base='',status=200,editor=writer)=>call(0,'renameLine',{game,ply:0,branch,label,base,edit:editor+'.'+n},status)
  const current=async()=>(await call(0,'review',{game})).branches[0][0]
  await rename('第二次',2)
  await stop();await restart()
  await rename('第一次',1,'',409)
  assert.equal((await current()).label,'第二次')
  await rename('第三次',3)
  await rename('第四次',4)
  const v=await current()
  assert.equal(v.label,'第四次')
  await rename('旧窗口',1,'',409,other)
  await rename('另一台设备',2,v.version,200,other)
  await rename('旧改名',5,v.version,409)
  assert.equal((await current()).label,'另一台设备')
  await call(0,'deleteLine',{game,ply:0,branch})
  await rename('不能复活',6,v.version,400)
 })
}

for(const [kind,count] of [['star',6],['army',4],['flight',4],['estate',6]]){
 test(kind+' · 同一和棋提议可同时表态，拒绝重复票和上一轮同意票',async t=>{
  const {read,act,call,start}=await table(t,kind,count)
  await start()
  const others=Array.from({length:count-1},(_,i)=>i+1)
  const ballot=async i=>({...snapshot(await read(i)),accept:true})
  await act(0,'draw')
  const old=await ballot(2)
  await act(1,'reply',{accept:false})
  await act(0,'draw')
  const current=await Promise.all(others.map(ballot))
  await call(1,'reply',current[0])
  await call(1,'reply',current[0],409)
  await call(2,'reply',old,409)
  assert.deepEqual((await read(0)).offer.yes,[0,1])
  await Promise.all(others.slice(1).map(i=>call(i,'reply',current[i-1])))
  const r=await read(0)
  assert.equal(r.status,'ended')
  assert.equal(r.result.reason,'协商和棋')
  await call(2,'reply',current[1],409)
 })
}
for(const kind of ['army','star']){
 test(kind+' · 悔棋只合并同一段走法的票，另一手的同意无效',async t=>{
  const {read,act,call,start}=await table(t,kind,4)
  await start()
  const move=async i=>{
   const {s}=await read(i),options=kind==='army'?pathsArmy:paths
   const from=s.b.findIndex((v,j)=>v===i+1&&[...options(s,j).keys()].some(k=>!s.b[k]))
   const to=[...options(s,from).keys()].find(j=>!s.b[j])
   assert.ok(Number.isInteger(to))
   await act(i,'move',{move:{from,to}})
  }
  await move(0);await act(0,'undo')
  const old={...snapshot(await read(3)),accept:true}
  await move(1);await act(0,'undo')
  const votes=await Promise.all([1,2,3].map(async p=>({...snapshot(await read(p)),accept:true})))
  await call(1,'reply',votes[0])
  await call(3,'reply',old,409)
  await Promise.all([2,3].map(i=>call(i,'reply',votes[i-1])))
  const r=await read(0)
  assert.equal(r.moves.length,0);assert.equal(r.s.turn,0)
  assert.equal(r.offer,null)
  await call(1,'reply',votes[0],409)
 })
}
test('围棋 · 数子期间认输，终局分析与保存的胜负一致',async t=>{
 const {start,act,read,call}=await table(t,'go')
 await start()
 for(const [p,move] of [[0,{to:37}],[1,{to:44}],[0,{op:'pass'}],[1,{op:'pass'}]])await act(p,'move',{move})
 assert.equal((await read(0)).s.scoring,true)
 await act(1,'mark',{to:37})
 await act(0,'resign')
 const {game}=await read(1)
 const {game:g}=await call(1,'review',{game})
 assert.deepEqual(g.result,{winner:1,reason:'认输'})
 const ply=g.moves.length
 for(const opts of [{},{mode:'deep'},{cacheOnly:true}]){
  const {values}=await call(1,'analysis',{game,ply,...opts})
  assert.deepEqual(values[ply].result,g.result)
  assert.deepEqual(values[ply].pv,[])
 }
})

test('围棋 · 双方同时确认可直接结算，改过死子或继续下棋后必须重投',async t=>{
 const {read,act,call,start}=await table(t,'go')
 await start()
 await act(0,'move',{move:{to:33}})
 const pass=async()=>{for(const i of [1,0])await act(i,'move',{move:{op:'pass'}})}
 await pass()
 const first=snapshot(await read(0))
 await act(1,'resume');await pass()
 const second=snapshot(await read(0))
 await act(0,'mark',{to:33})
 const a=snapshot(await read(0)),b=snapshot(await read(1))
 await call(1,'confirm',b)
 await call(1,'confirm',b,409)
 await call(0,'confirm',first,409);await call(0,'confirm',second,409)
 assert.deepEqual((await read(0)).confirmed,[1])
 const {room}=await call(0,'confirm',a)
 assert.equal(room.status,'ended');assert.deepEqual(room.dead,[33])
 await call(0,'confirm',a,409)
})
for(const kind of ['xiangqi','gobang']){
 test(kind+' · 只撤回对应的邀请，重启和同局重发后旧返回失效',async t=>{
  const {read,act,call,start,stop,restart}=await table(t,kind)
  await start();await act(1,'resign')
  const inflight={...snapshot(await read(0)),cancelAgain:true}
  await act(0,'again')
  const first={...snapshot(await read(0)),cancelAgain:true}
  await call(0,'leave',inflight)
  await act(0,'again')
  await stop();await restart()
  await call(0,'leave',first,409)
  await call(0,'leave',inflight,409)
  const pending=await read(0)
  assert.deepEqual(pending.again,[pending.me])
  assert.equal((await act(1,'again')).room.status,'waiting')
 })
 test(kind+' · 保存已有分支不会回退名称，主动编辑有序且删除后不能被旧保存复活',async t=>{
  const {start,read,act,call,stop,restart}=await table(t,kind)
  await start()
  await act(0,'move',kind==='xiangqi'?parseMove('h2e2'):{move:{to:112}})
  await act(1,'resign')
  const game=(await read(0)).game,ply=0,line=[kind==='xiangqi'?parseMove('b0c2'):{to:99}]
  const save={game,ply,line,label:'初稿'}
  const {branch}=await call(0,'saveLine',save)
  const version=n=>'3'.repeat(32)+'.'+n
  await call(0,'renameLine',{game,ply,branch,label:'修改完成',edit:version(2),base:''})
  const draft={...save,existing:branch}
  for(const args of [save,draft]){
   const {branches}=await call(0,'saveLine',args)
   assert.equal(branches.length,1)
   assert.equal(branches[0].version,version(2));assert.equal(branches[0].label,'修改完成')
  }
  await call(0,'saveLine',{...draft,edit:version(1),base:''},409)
  await call(0,'saveLine',{...draft,edit:'4'.repeat(32)+'.1',base:''},409)
  await call(0,'saveLine',{...draft,edit:version(3),label:'主动更名',base:version(2)})
  await stop();await restart()
  const after=await call(0,'review',{game})
  assert.equal(after.branches[0][0].label,'主动更名')
  assert.equal(after.branches[0][0].version,version(3))
  await call(0,'deleteLine',{game,ply,branch})
  await call(0,'saveLine',draft,409)
  assert.deepEqual((await call(0,'review',{game})).branches,{})
 })
}
