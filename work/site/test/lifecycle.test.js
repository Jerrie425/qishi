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
