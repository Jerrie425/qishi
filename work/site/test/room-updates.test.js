import test from 'node:test'
import assert from 'node:assert/strict'
import {gzipSync} from 'node:zlib'
import {DatabaseSync} from 'node:sqlite'
import {join} from 'node:path'
import {cursor,updated,actionSettled,clockSamples} from '../src/room-updates.js'
import {fixture,user} from './fixtures.mjs'
import {defaults,key,play} from '../src/club/rules.js'
import {paths} from '../src/club/star.js'
import {hidden,pathsArmy} from '../src/club/army.js'
import {parseMove} from '../src/rules.js'

test('同步先于请求返回时，落子按局面解锁，准备与再战只按本人的表态解锁',()=>{
 const before={status:'waiting',rev:4,me:0,players:[{ready:false},{ready:false}]}
 const other={...before,rev:5,players:[{ready:false},{ready:true}]}
 const own={...before,rev:5,players:[{ready:true},{ready:false}]}
 assert.equal(actionSettled({op:'ready'},before,other),false)
 assert.equal(actionSettled({op:'ready'},before,own),true)
 assert.equal(actionSettled({op:'ready'},own,{...before,rev:6}),true)
 const ended={...before,status:'ended',again:[]}
 assert.equal(actionSettled({op:'again'},ended,{...ended,rev:5,again:[1]}),false)
 assert.equal(actionSettled({op:'again'},ended,{...ended,rev:5,again:[0]}),true)
 const game={status:'playing',rev:7,me:'red',code:'123456'}
 assert.equal(actionSettled({op:'move'},game,{...game}),false)
 assert.equal(actionSettled({op:'move'},game,{...game,rev:9}),true)
 assert.equal(actionSettled({op:'move'},game,{...game,rev:9,code:'222333'}),false)
})
test('慢请求不能用过期服务器时间重设新棋钟',()=>{
 const sample=clockSamples()
 assert.equal(sample(501,false),true)
 assert.equal(sample(511,true),false)
 assert.equal(sample(507,false),false)
 assert.equal(sample(511,false),false)
 assert.equal(sample(512,false),true)
})

async function table(t,kind,count=2){
 const f=await fixture(t),tokens=Array.from({length:count+1},user),prefix=kind==='xiangqi'?'':'club.'
 const call=(seat,op,p={})=>f.rpc(prefix+op,p,200,tokens[seat])
 const clock={total:0,step:0,inc:0}
 const cfg=!prefix?{red:clock,black:clock,hostSide:'red',remove:[],watch:true}:
  {...defaults(kind),watch:true,count,clocks:Array(count).fill(clock)}
 const {room}=await call(0,'create',{name:'房主',cfg}),code=room.code
 const get=async seat=>(await call(seat,'sync',{code})).room
 const send=(seat,r,op,args={})=>call(seat,op,{code,rev:r.rev,...cursor(r),...args})
 for(let p=1;p<count;p++)await call(p,'join',{code,name:'棋友'+p})
 await call(count,prefix?'join':'spectate',{code,name:'观战',watch:true})
 for(let p=0;p<count;p++)await send(p,await get(p),'ready')
 return {f,get,send,count,code}
}
const same=(a,b)=>assert.deepEqual(JSON.parse(JSON.stringify(a,(k,v)=>k==='until'?undefined:v)),
 JSON.parse(JSON.stringify(b,(k,v)=>k==='until'?undefined:v)))
const settle=async(r,a,get,p)=>{
 assert.equal(a.room,undefined)
 assert.equal(a.delta?.base,r.rev)
 const before=structuredClone(r)
 const merged=updated(r,a.delta)
 assert.deepEqual(r,before)
 assert.ok(merged)
 assert.equal(updated(merged,a.delta),merged)
 same(merged,await get(p))
 return merged
}
for(const kind of ['xiangqi','gobang','go','chess','flight','estate']){
 test(kind+' · 落子响应、长轮询、观战和错版回退',async t=>{
  const {send,get}=await table(t,kind)
  const [a,b,w]=await Promise.all([0,1,2].map(get))
  const waiting=send(1,b,'wait')
  const move=kind==='xiangqi'?parseMove('h2e2'):{move:kind==='chess'?{from:52,to:36}:['flight','estate'].includes(kind)?{op:'roll'}:{to:20}}
  const res=await send(0,a,'move',move)
  assert.ok(res.delta?.move)
  const r=await settle(a,res,get,0)
  await settle(b,await waiting,get,1)
  await settle(w,await send(2,w,'wait'),get,2)
  assert.equal(r.moves.length,1)
  assert.equal(updated(a,{...res.delta,game:'other'}),null)
  assert.equal(updated(a,{...res.delta,rev:a.rev+2}),null)
  assert.equal(updated(a,{...res.delta,length:10}),null)
  assert.equal(updated(a,{...res.delta,me:b.me}),null)
  same((await send(0,a,'wait',{delta:undefined})).room,await get(0))
  same((await send(0,a,'wait',{delta:{...cursor(a).delta,length:9}})).room,await get(0))
  same((await send(0,r,'sync')).room,await get(0))
  if(['flight','estate'].includes(kind))return
  const offer=await send(0,r,'undo')
  assert.ok(offer.room?.offer)
  same((await send(1,b,'wait')).room,await get(1))
  const ok=await send(1,await get(1),'reply',{accept:true})
  assert.equal(ok.room.moves.length,0);same(ok.room,await get(1))
  const end=await send(1,ok.room,'resign')
  assert.equal(end.room.status,'ended')
  await send(0,await get(0),'again')
  const again=await send(1,await get(1),'again')
  assert.equal(again.room.status,'waiting');assert.notEqual(again.room.game,a.game)
  same(again.room,await get(1))
 })
}
test('四人军棋按接收人隐藏阵型和暗子，观战者增量与完整视图相同',async t=>{
 const {send,get}=await table(t,'army',4)
 const starts=await Promise.all([0,1,2,3,4].map(get))
 const {s}=starts[0]
 const from=s.b.findIndex((v,i)=>v===1&&pathsArmy(s,i).size)
 const to=pathsArmy(s,from).keys().next().value
 const a=await send(0,starts[0],'move',{move:{from,to}})
 for(const [p,r] of starts.entries()){
  const packet=p?await send(p,r,'wait'):a
  assert.ok(!JSON.stringify(packet).includes('layouts'))
  const q=await settle(r,packet,get,p)
  assert.equal(q.cfg.layouts,undefined)
  assert.ok(q.s.ranks.every((v,i)=>!v||q.s.b[i]===p+1||v===hidden))
  if(p>0)for(const [,value] of packet.delta.state.arrays?.ranks||[])assert.ok(!value||value===hidden)
 }
})
function step(s,i){
 const choices=[]
 s.b.forEach((v,from)=>{
  if(v===s.turn+1)for(const to of paths(s,from).keys())choices.push({from,to})
 })
 return choices[(i*113+17)%choices.length]
}
test('六人跳棋第 1000 手与第 1 手的增量大小接近，跨版本及重启恢复完整棋谱',async t=>{
 const {f,get,send,code}=await table(t,'star',6)
 const first=await get(0),small=await send(0,first,'move',{move:step(first.s,1)})
 await f.stop()
 const db=new DatabaseSync(join(f.data,'xiangqi.db'))
 const r=JSON.parse(db.prepare('SELECT body FROM club_rooms WHERE code=?').get(code).body)
 for(let i=2;i<=999;i++){
  const next=play(r.s,step(r.s,i),r.keys)
  assert.ok(!next.result)
  r.moves.push({...next.m,at:r.since+i,left:r.left})
  r.s=next.s;r.keys.push(key(r.s));r.rev++
 }
 db.prepare('UPDATE club_rooms SET body=? WHERE code=?').run(JSON.stringify(r),code)
 db.close()
 await f.start()
 const p=r.s.turn,base=await get(p)
 const result=await send(p,base,'move',{move:step(base.s,1000)})
 const merged=await settle(base,result,get,p)
 assert.equal(merged.moves.length,1000)
 const full=await send(p,base,'sync')
 const raw=x=>Buffer.byteLength(JSON.stringify(x))
 const sizes=[small,result,full].map(x=>[raw(x),gzipSync(JSON.stringify(x)).length])
 t.diagnostic('原始字节与 gzip，首手增量、千手增量、千手完整 '+JSON.stringify(sizes))
 assert.ok(raw(result)<raw(small)+240)
 assert.ok(raw(result)<raw(full)*.02)
 assert.equal((await send(0,first,'wait')).room.moves.length,1000)
 await f.stop();await f.start()
 const restored=await send(p,base,'wait')
 assert.equal(restored.room.moves.length,1000)
 same(restored.room,await get(p))
})
