import test from 'node:test'
import assert from 'node:assert/strict'
import {randomBytes} from 'node:crypto'
import {fixture,user} from './fixtures.mjs'
import {defaults} from '../src/club/rules.js'

const clock={total:600,step:60,inc:3}
const classic={red:clock,black:clock,remove:[],hostSide:'red',watch:true}
const id=()=>randomBytes(16).toString('hex')

for(const kind of ['xiangqi','gobang','army']){
 test(kind+' · 丢失创建回包可精确找回，重启后仍有效，其他身份无法取回',async t=>{
  const f=await fixture(t),{rpc}=f,visitor=user(),other=user(),creation=id()
  const cfg=kind==='xiangqi'?classic:{...defaults(kind),watch:true}
  const prefix=kind==='xiangqi'?'':'club.'
  const data={cfg,creation,name:'主',password:'67345601'}
  const {room:first}=await rpc(prefix+'create',data)
  const retry=await rpc(prefix+'create',data)
  assert.equal(retry.room.code,first.code)
  assert.equal(retry.room.game,first.game)
  const {room:watch}=await rpc(prefix+(prefix?'join':'spectate'),{code:first.code,watch:true,password:data.password,name:'客'},200,visitor)
  const guest=await rpc('who',{creation},200,visitor)
  assert.equal(guest.active,'');assert.equal(guest.room,undefined)
  const seated=await rpc(prefix+'join',{code:first.code,password:data.password,name:'友'},200,other)
  const opponent=await rpc('who',{creation},200,other)
  assert.equal(opponent.active,first.code);assert.equal(opponent.room,undefined)
  await rpc(prefix+'create',{...data,creation:id()},400)
  await rpc(prefix+'create',data,400,other)
  await rpc(prefix+'create',{...data,creation:undefined},400)
  const wrong=await rpc('who',{creation:id()})
  assert.equal(wrong.active,first.code)
  assert.equal(wrong.room,undefined)
  assert.equal((await rpc('who')).room,undefined)
  await f.stop();await f.start()
  const found=await rpc('who',{creation})
  assert.equal(found.active,first.code)
  assert.equal(found.kind,kind)
  assert.equal(found.room.host,true)
  assert.equal(found.room.game,first.game)
  assert.equal(found.room.locked,true)
  assert.equal(found.room.rev,seated.room.rev)
  for(const view of [first,retry,watch,seated,found]){
   const json=JSON.stringify(view)
   assert.ok(!json.includes(creation)&&!json.includes(data.password)&&!json.includes('"creation"'))
   if(kind==='army')assert.ok(!json.includes('"layouts"'))
  }
  await rpc(prefix+'leave',{code:first.code,rev:found.room.rev})
  assert.equal((await rpc('who',{creation})).active,'')
  const next=(await rpc(prefix+'create',{...data,creation:id()})).room
  const previous=await rpc('who',{creation})
  assert.equal(previous.active,next.code)
  assert.equal(previous.room,undefined)
 })
}
test('开房标记按棋种隔离，错误标记不写入数据，未带标记的旧客户端可正常使用',async t=>{
 const {rpc}=await fixture(t),creation=id()
 for(const malformed of [1,{},'','not-a-key','0'.repeat(200)]){
  await rpc('create',{name:'主',cfg:classic,creation:malformed},400)
  await rpc('club.create',{name:'主',cfg:defaults('go'),creation:malformed},400)
 }
 assert.equal((await rpc('who')).active,'')
 const room=(await rpc('club.create',{name:'主',cfg:defaults('go'),creation})).room
 await rpc('create',{name:'主',cfg:classic,creation},400)
 await rpc('club.create',{name:'主',cfg:defaults('gobang'),creation},400)
 await rpc('club.leave',{code:room.code,rev:room.rev})
 const old=(await rpc('create',{name:'主',cfg:classic})).room
 assert.equal((await rpc('who',{creation})).active,old.code)
 assert.equal((await rpc('who',{creation})).room,undefined)
})
