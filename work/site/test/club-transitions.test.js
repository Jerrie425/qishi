import test from 'node:test'
import assert from 'node:assert/strict'
import {setTimeout as delay} from 'node:timers/promises'
import {defaults} from '../src/club/rules.js'
import {paths} from '../src/club/star.js'
import {pathsArmy} from '../src/club/army.js'
import {seatOf} from '../src/room-join.js'
import {fixture,user} from './fixtures.mjs'

const kinds=['gobang','go','chess','star','army','flight','estate']
const guest={name:'远山',icon:1}
const ticket=r=>({...seatOf(r),transfer:user().slice(0,32)})

test('关闭观战时，即使有密码也不再向旧观战链接索取密码，普通邀请仍可入座',async t=>{
 const {rpc}=await fixture(t)
 for(const kind of kinds){
  const id=user(),password='6129',cfg={...defaults(kind),watch:true}
  const {room:r}=await rpc('club.create',{cfg,password,name:'棋主'})
  const {code}=r
  const {room:s}=await rpc('club.config',{...seatOf(r),cfg:{...cfg,watch:false}})
  assert.equal(s.locked,true)
  for(const pass of ['',password]){
   const a=await rpc('club.join',{code,...guest,watch:true,password:pass},403,id)
   assert.match(a.error,/未开放观战/)
  }
  assert.equal((await rpc('club.home',{},200,id)).active,'')
  const {room:p}=await rpc('club.join',{code,...guest,password},200,id)
  assert.equal(p.me,1)
  await rpc('club.leave',{...seatOf(s),rev:p.rev})
 }
})

test('从观战入座后立即离开，先退出和先入座都释放棋位，迟到的入座不能复活',async t=>{
 const {rpc}=await fixture(t)
 for(const kind of kinds){
  const id=user(),cfg={...defaults(kind),watch:true}
  const {room:r}=await rpc('club.create',{cfg,name:'棋主'})
  const {code}=r
  const join=(data={},status=200)=>rpc('club.join',{code,...guest,...data},status,id)
  const watch=async()=>ticket((await join({watch:true})).room)
  const leave=x=>rpc('club.leave',x,200,id)
  const first=await watch()
  await leave(first)
  await join(first,409)
  const second=await watch()
  await join(first,409)
  const {room:seated}=await join(second)
  assert.equal(seated.me,1)
  assert.ok(!JSON.stringify(seated).includes(second.transfer))
  await leave(second)
  await join(second,409)
  const {room:empty}=await rpc('club.sync',{code})
  assert.equal(empty.watchers,0)
  assert.equal(empty.players[1],null)
  assert.equal((await rpc('club.home',{},200,id)).active,'')
  await rpc('club.leave',seatOf(empty))
 }
})

test('观战凭据失效和多窗口竞争不能占座或退出另一个窗口的新棋位',async t=>{
 const {rpc}=await fixture(t)
 const id=user(),cfg={...defaults('star'),watch:true,count:3}
 const {room:r}=await rpc('club.create',{cfg,name:'棋主'})
 const {code}=r
 const join=(data={},status=200)=>rpc('club.join',{code,...guest,...data},status,id)
 const watch=async()=>ticket((await join({watch:true})).room)
 const old=await watch()
 const {room:closed}=await rpc('club.config',{...seatOf(r),cfg:{...cfg,watch:false}})
 await join(old,409)
 await rpc('club.config',{...seatOf(closed),cfg})
 const a=await watch(),b={...a,transfer:user().slice(0,32)}
 await join({...a,game:'old'},409)
 const {room:p}=await join({...b,seat:2})
 await rpc('club.leave',a,409,id)
 assert.equal((await rpc('club.sync',{code},200,id)).room.seatKey,p.seatKey)
 const {room:moved}=await rpc('club.sit',{code,rev:p.rev,seat:1},200,id)
 await rpc('club.leave',b,409,id)
 assert.equal((await rpc('club.sync',{code},200,id)).room.me,1)
 await rpc('club.leave',seatOf(moved),200,id)
 const {room:newSeat}=await join({seat:2})
 await rpc('club.leave',b,409,id)
 assert.equal((await rpc('club.sync',{code},200,id)).room.seatKey,newSeat.seatKey)
})

for(const kind of ['star','army'])for(const count of [2,4]){
 test(`${kind} ${count} 人 · 非行棋方认输，按最终落表时间结算一次，棋谱与双方余时一致`,async t=>{
  const {rpc,who}=await fixture(t)
  const ids=[who,...Array.from({length:count-1},user)]
  const cfg={...defaults(kind),count}
  let {room:r}=await rpc('club.create',{cfg,name:'甲'})
  async function act(p,op,args={}){
   const result=await rpc('club.'+op,{code:r.code,rev:r.rev,...args},200,ids[p])
   r=result.room
  }
  for(let i=1;i<count;i++)await act(i,'join',{name:'棋手'+i})
  for(let i=0;i<count;i++)await act(i,'ready')
  const start=r.since,before=[...r.left]
  assert.equal(r.s.turn,0)
  const resigners=count===2?[1]:kind==='army'?[1,3]:[1,2,3]
  for(const [i,p] of resigners.entries()){
   await delay(15)
   await act(p,'resign')
   if(i+1<resigners.length){
    assert.equal(r.status,'playing')
    assert.equal(r.since,start)
    assert.deepEqual(r.left,before)
   }
  }
  assert.equal(r.status,'ended')
  assert.equal(r.result.winner,0)
  const last=r.moves.at(-1)
  assert.ok(last.at>start)
  before[0]-=last.at-start
  assert.deepEqual(r.left,before)
  assert.equal(r.ended,last.at)
  assert.deepEqual(last.left,before)
  for(const token of [ids[0],ids.at(-1)]){
   const {game}=await rpc('club.review',{game:r.game},200,token)
   assert.deepEqual(game.left,before)
   assert.deepEqual(game.moves.at(-1).left,before)
  }
 })
}

for(const kind of ['star','army'])test(kind+' · 走棋后立即认输，保留己方加秒并扣对手最后一段时间',async t=>{
 const {rpc}=await fixture(t),other=user(),cfg=defaults(kind)
 cfg.openArmy=true
 cfg.clocks.forEach(c=>c.inc=5)
 const {room:r}=await rpc('club.create',{name:'棋主',cfg})
 const {code}=r
 const {room:j}=await rpc('club.join',{code,...guest},200,other)
 const {room:h}=await rpc('club.ready',{code,rev:j.rev})
 const {room:start}=await rpc('club.ready',{code,rev:h.rev},200,other)
 const {s}=start,options=kind==='star'?paths:pathsArmy
 const from=s.b.findIndex((p,i)=>p===1&&[...options(s,i).keys()].some(to=>!s.b[to]))
 const to=[...options(s,from).keys()].find(to=>!s.b[to])
 const {room:next}=await rpc('club.move',{code,rev:start.rev,move:{from,to}})
 assert.equal(next.s.turn,1)
 assert.equal(next.left[0],start.left[0]-(next.since-start.since)+5000)
 await delay(15)
 const {room:end}=await rpc('club.resign',{code,rev:next.rev})
 assert.equal(end.result.winner,1)
 assert.ok(end.ended>next.since)
 assert.deepEqual(end.left,[next.left[0],next.left[1]-(end.ended-next.since)])
 const {game}=await rpc('club.review',{game:r.game},200,other)
 assert.deepEqual(game.left,end.left)
 assert.deepEqual(game.moves[0].left,next.left)
 assert.deepEqual(game.moves[1].left,end.left)
})
