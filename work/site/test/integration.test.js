import test,{before,after} from 'node:test'
import assert from 'node:assert/strict'
import {randomBytes} from 'node:crypto'
import {mkdtempSync,rmSync,existsSync} from 'node:fs'
import {spawn} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {once} from 'node:events'
import {setTimeout as delay} from 'node:timers/promises'
import {parseMove} from '../src/rules.js'

const data=mkdtempSync(fileURLToPath(new URL('../test/tmp-',import.meta.url)))
const engine=process.env.PIKAFISH||fileURLToPath(new URL('../../engine/Pikafish-MacOS-universal',import.meta.url))
const credentials=Array.from({length:10},()=>randomBytes(32).toString('hex'))
let server,url
async function start(){
 server=spawn(process.execPath,['server.mjs'],{env:{...process.env,PORT:'0',HOST:'127.0.0.1',DATA_DIR:data},stdio:['ignore','pipe','inherit']})
 const [s]=await once(server.stdout,'data')
 url='http://127.0.0.1:'+String(s).trim().split(' ').at(-1)
}
async function stop(){if(!server||server.exitCode!==null)return;server.kill('SIGTERM');await once(server,'exit')}
before(start)
after(async()=>{await stop();rmSync(data,{recursive:true,force:true})})
const cfg={remove:[],red:{total:120,step:50,inc:4},black:{total:300,step:90,inc:3},hostSide:'red'}
async function call(n,op,p={},status=200){
 const result=await fetch(url+'/api',{method:'POST',headers:{'Content-Type':'application/json','X-Player':credentials[n]},body:JSON.stringify({op,...p})})
 const v=await result.json()
 assert.equal(result.status,status,op+' '+(v.error||''))
 assert.ok(!JSON.stringify(v).includes(credentials[n]))
 return v
}
const req=(n,r,op,p={},st=200)=>call(n,op,{code:r.code,rev:r.rev,...p},st).then(a=>a.room)
async function match(a,b,c=cfg){
 let {room:r}=await call(a,'create',{name:'云',cfg:c})
 r=await req(b,r,'join',{name:'松'})
 r=await req(a,r,'ready')
 return req(b,r,'ready')
}
test('仅提供游戏资源，身份、房间号与玩家权限校验',async()=>{
 for(const path of ['/server.mjs','/state/xiangqi.db','/xiangqi.db','/test/core.test.js','/engine.mjs','/src/main.js'])assert.equal((await fetch(url+path)).status,404)
 assert.equal((await fetch(url+'/api',{method:'POST',headers:{'content-type':'application/json'},body:'{}'})).status,401)
 await call(0,'create',{name:' ',cfg},400)
 await call(0,'create',{name:'云',cfg:{...cfg,remove:[4]}},400)
 await call(0,'create',{name:'云',cfg:{...cfg,red:{...cfg.red,inc:-6}}},400)
 let {room:r}=await call(0,'create',{name:'云',cfg})
 assert.match(r.code,/^\d{6}$/);assert.equal(r.owner,undefined);assert.equal(r.red.id,undefined)
 await req(0,r,'ready',{},400)
 r=await req(1,r,'join',{name:'松'})
 await req(2,r,'join',{name:'陌生人'},409)
 await req(2,r,'sync',{},403)
 await req(1,r,'config',{cfg},400)
 r=await req(1,r,'ready')
 r=await req(0,r,'config',{cfg:{...cfg,hostSide:'black',remove:[1]}})
 assert.equal(r.red.ready,false);assert.equal(r.red.name,'松');assert.equal(r.black.name,'云')
 await req(1,r,'leave')
 assert.equal((await req(0,r,'sync')).red,null)
 await req(0,r,'leave')
 await req(0,r,'sync',{},404)
})
test('对局同步、重复提交、加秒、悔棋审批、恢复时钟、禁用局中分析',async()=>{
 let r=await match(0,1)
 assert.equal(r.turn,'red');assert.equal(r.status,'playing')
 await call(0,'analysis',{game:r.game,ply:0},403)
 await req(1,r,'move',parseMove('a9a8'),400)
 await req(0,r,'move',parseMove('a0a9'),400)
 const last=r,waiting=req(1,r,'wait')
 r=await req(0,r,'move',parseMove('h2e2'))
 assert.equal((await waiting).moves[0].call,'当头炮')
 assert.ok(r.left.red>120000&&r.left.red<=124000)
 await req(0,last,'move',parseMove('h2e2'),409)
 r=await req(1,r,'move',parseMove('i9i8'))
 r=await req(0,r,'undo');assert.equal(r.offer.count,2)
 await req(0,r,'reply',{accept:true},400)
 r=await req(1,r,'reply',{accept:true})
 assert.deepEqual(r.left,r.initial);assert.equal(r.moves.length,0);assert.equal(r.turn,'red')
 r=await req(0,r,'move',parseMove('b2e2'))
 r=await req(0,r,'undo');assert.equal(r.offer.count,1)
 r=await req(1,r,'reply',{accept:false});assert.equal(r.moves.length,1)
 r=await req(1,r,'draw');r=await req(0,r,'reply',{accept:true});assert.equal(r.result.winner,'')
 const first=r.game
 r=await req(0,r,'again')
 r=await req(1,r,'again')
 assert.notEqual(first,r.game);assert.equal(r.status,'waiting');assert.equal(r.me,'red');assert.equal(r.red.ready,false)
 r=await req(0,r,'ready');r=await req(1,r,'ready')
 r=await req(0,r,'resign')
 assert.equal(r.result.winner,'red')
 assert.equal((await call(1,'history')).games.length,2)
 assert.equal((await call(2,'history')).games.length,0)
 await call(2,'review',{game:first},403)
 await call(2,'analysis',{game:first,ply:0},403)
 await call(0,'saveLine',{game:first,ply:0,line:[parseMove('a0i9')]},400)
 await call(0,'saveLine',{game:first,ply:0,line:[parseMove('b0c2')]})
 assert.deepEqual((await call(1,'review',{game:first})).lines,{})
 assert.equal((await call(0,'review',{game:first})).lines[0].length,1)
})
test('两方局时与步时取先到者，无人请求也会超时',async()=>{
 const step=await match(2,3,{...cfg,red:{total:0,step:1,inc:0}})
 const total=await match(4,5,{...cfg,red:{total:1,step:6,inc:0}})
 const unlimited=await match(6,7,{...cfg,red:{total:0,step:0,inc:0}})
 await delay(1450)
 assert.equal((await call(2,'history')).games[0].result.reason,'超时')
 for(const r of [await req(3,step,'sync'),await req(4,total,'sync')])assert.deepEqual(r.result,{winner:'black',reason:'超时'})
 assert.equal((await req(6,unlimited,'sync')).status,'playing')
 await req(7,unlimited,'resign')
})
test('服务器重启恢复棋谱、行棋方和棋钟',async()=>{
 let r=await match(8,9)
 r=await req(8,r,'move',parseMove('b0c2'))
 await stop();await start()
 const sync=await req(9,r,'sync')
 assert.equal(sync.since,r.since);assert.equal(sync.moves[0].note,'马八进七')
 assert.deepEqual(sync.left,r.left);assert.equal(sync.turn,'black')
 await req(9,sync,'resign')
 assert.equal((await call(0,'history')).games.length,2)
})
test('皮卡鱼实际计算第 14 手后的一步绝杀与独立分支',{skip:!existsSync(engine)},async()=>{
 let r=await match(0,1,{...cfg,remove:[7]})
 for(const m of 'h2e2 i9i8 b0c2 b9a7 a0b0 a9b9 c3c4 g6g5 i0h0 h9i7 b2b5 h7h4 e2e6 i8f8 b5e5'.split(' '))r=await req(r.turn==='red'?0:1,r,'move',parseMove(m))
 assert.equal(r.result.call,'重炮')
 const payload={game:r.game,ply:14}
 const {values}=await call(0,'analysis',{...payload,more:[15]})
 assert.equal(values[14].pv[0].note,'炮八平五');assert.equal(values[14].mate,1)
 assert.ok(values[15].terminal)
 await call(0,'saveLine',{...payload,line:[parseMove('b5e5')]})
 assert.ok((await call(0,'analysis',{...payload,branch:true})).evaluation.terminal)
 await call(1,'analysis',{...payload,branch:true},400)
})

test('空房解散后旧邀请失效，同一棋手立即重开，换色和随机均有效',async()=>{
 for(const hostSide of ['red','black','random']){
  const {room:r}=await call(0,'create',{name:'云',cfg:{...cfg,hostSide}})
  assert.equal(r.host,true)
  if(hostSide!=='random')assert.equal(r.me,hostSide)
  await req(0,r,'leave',{game:'earlier'},409)
  await req(0,r,'leave',{game:r.game,me:'watch'},409)
  const waiting=call(0,'wait',{code:r.code,rev:r.rev})
  await delay(35)
  assert.equal((await call(0,'leave',{code:r.code,game:r.game})).left,true)
  assert.ok((await waiting).closed)
  assert.equal((await call(0,'who')).active,'')
  await req(0,r,'sync',{},404)
  await req(1,r,'join',{name:'松'},404)
 }
 const {room:r}=await call(0,'create',{name:'云',cfg})
 await req(0,r,'leave')
})
