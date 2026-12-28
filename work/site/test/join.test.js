import test from 'node:test'
import assert from 'node:assert/strict'
import {fixture,user} from './fixtures.mjs'
import {defaults} from '../src/club/rules.js'

const clock={total:600,step:60,inc:3}
const classic={red:clock,black:clock,remove:[],hostSide:'red',watch:true}
for(const kind of ['xiangqi','gobang','army']){
 test(kind+' · 返回只读取自己的有效棋位，观战、离房、移出和解散不会重新入座',async t=>{
  const f=await fixture(t),{rpc}=f,guest=user(),viewer=user(),absent=user()
  const cfg=kind==='xiangqi'?classic:{...defaults(kind),watch:true}
  const pre=kind==='xiangqi'?'':'club.',password='81572639'
  const {room:first}=await rpc(pre+'create',{name:'主',cfg,password})
  const code=first.code
  const read=token=>rpc('who',{resume:code},200,token)
  const join=()=>rpc(pre+'join',{code,password,name:'客'},200,guest).then(a=>a.room)
  const vacant=async token=>{
   const v=await read(token)
   assert.equal(v.active,'')
   assert.equal(v.room,undefined)
  }
  await vacant(absent)
  await rpc(pre+(pre?'join':'spectate'),{code,watch:true,password,name:'观'},200,viewer)
  await vacant(viewer)
  const seated=await join()
  const recovered=await read(guest)
  assert.equal(recovered.kind,kind)
  assert.equal(recovered.room.code,code)
  assert.equal(recovered.room.game,first.game)
  assert.equal(recovered.room.host,false)
  assert.equal(recovered.room.me,seated.me)
  assert.equal(recovered.room.rev,seated.rev)
  assert.equal(recovered.room.locked,true)
  assert.ok(!JSON.stringify(recovered.room).includes(password))
  assert.ok(!JSON.stringify(recovered.room).includes(guest))
  if(kind==='army')assert.deepEqual(recovered.room.s.ranks,seated.s.ranks)
  const other=await rpc('who',{resume:'000000'},200,guest)
  assert.equal(other.active,code)
  assert.equal(other.room,undefined)
  assert.equal((await rpc('who',{},200,guest)).room,undefined)
  await rpc(pre+'leave',{code,rev:seated.rev},200,guest)
  await vacant(guest)
  const again=await join()
  const {room:afterKick}=await rpc(pre+'kick',{code,seat:again.me,rev:again.rev})
  await vacant(guest)
  await rpc(pre+'join',{code,password,name:'客'},403,guest)
  assert.equal((await read()).room.rev,afterKick.rev)
  const newSeat=await rpc(pre+'create',{name:'客',cfg},200,guest)
  const previous=await read(guest)
  assert.equal(previous.active,newSeat.room.code)
  assert.equal(previous.room,undefined)
  await rpc(pre+'leave',{code,rev:afterKick.rev})
  await vacant()
  await vacant(viewer)
  assert.equal((await read(guest)).active,newSeat.room.code)
 })
}
