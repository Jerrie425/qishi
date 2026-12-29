import test,{before,after} from 'node:test'
import assert from 'node:assert/strict'
import {randomBytes} from 'node:crypto'
import {tmpdir} from 'node:os'
import {mkdtempSync,rmSync,existsSync} from 'node:fs'
import {join} from 'node:path'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {setTimeout as delay} from 'node:timers/promises'
import {defaults} from '../src/club/rules.js'
import {sq} from '../src/club/west.js'
import {paths} from '../src/club/star.js'
const data=mkdtempSync(join(tmpdir(),'club-test-')),users=Array.from({length:64},()=>randomBytes(32).toString('hex'))
let node,url
async function start(){
 node=spawn(process.execPath,['server.mjs'],{env:{...process.env,PORT:'0',HOST:'127.0.0.1',DATA_DIR:data},stdio:['ignore','pipe','inherit']})
 const [s]=await once(node.stdout,'data')
 url='http://127.0.0.1:'+String(s).trim().split(' ').at(-1)
}
async function stop(){if(node.exitCode===null){node.kill('SIGTERM');await once(node,'exit')}}
before(start)
after(async()=>{await stop();rmSync(data,{recursive:true,force:true})})
async function request(n,op,p={},status=200){
 const raw=op.startsWith('_')
 const r=await fetch(url+'/api',{method:'POST',headers:{'Content-Type':'application/json','x-player':users[n]},body:JSON.stringify({op:raw?op.slice(1):'club.'+op,...p})})
 const v=await r.json()
 assert.equal(r.status,status,op+' '+(v.error||''))
 assert.ok(!JSON.stringify(v).includes(users[n]))
 assert.ok(!JSON.stringify(v).includes('"excluded"'))
 assert.ok(!JSON.stringify(v).includes('"hash"'))
 return v
}
const act=(n,r,op,param={},status)=>request(n,op,{code:r.code,rev:r.rev,...param},status).then(v=>v.room)
const move=(n,r,...a)=>act(n,r,'move',{move:a[0]?.from!=null?a[0]:a.length===1?(a[0]==='pass'?{op:'pass'}:{to:a[0]}):{from:sq(a[0]),to:sq(a[1])}})
const user=n=>({name:'测试'+n,icon:n%8})
async function room(n,kind,config={}){
 const cfg={...defaults(kind),...config}
 let {room:r}=await request(n,'create',{...user(n),cfg})
 for(let p=1;p<cfg.count;p++)r=await act(n+p,r,'join',user(n+p))
 for(let p=0;p<cfg.count;p++)r=await act(n+p,r,'ready')
 assert.equal(r.status,'playing')
 return r
}
const engine=n=>existsSync('../engine/'+n)
const xcfg={remove:[],red:{total:120,step:60,inc:2},black:{total:120,step:60,inc:2},hostSide:'red'}
test('八款共享房号与身份 · 互斥、接续、密码、观战席、移出与解散',async()=>{
 const password='35819823'
 const cfg={...defaults('chess'),watch:true}
 let {room:r}=await request(0,'create',{cfg,...user(0),password})
 const {code}=r
 assert.ok(!JSON.stringify(r).includes(password))
 assert.equal((await request(0,'_who')).active,code)
 assert.equal((await request(1,'find',{code})).locked,true)
 await request(0,'_create',{cfg:xcfg,...user(0)},400)
 await act(1,r,'join',user(1),401)
 await act(1,r,'join',{...user(1),password:'1244'},401)
 const view=await act(2,r,'join',{...user(2),watch:true,password})
 assert.equal(view.me,-1)
 await act(2,r,'ready',{},403)
 const {pairCode}=await request(0,'_pairIssue',user(0))
 const d=await request(8,'_pairRedeem',{pairCode})
 assert.equal(d.active,code);users[8]=d.device
 assert.equal((await act(8,r,'sync')).host,true)
 r=await act(1,r,'join',{...user(1),password})
 r=await act(0,r,'sync')
 assert.equal(r.guests.length,1)
 r=await act(0,r,'kickWatch',{key:r.guests[0].key})
 await act(2,r,'join',{...user(2),password,watch:true},403)
 r=await act(0,r,'kick',{seat:1})
 r=await act(0,r,'config',{cfg:{...cfg,hostSeat:1},password:''})
 assert.equal(r.me,1);assert.equal(r.locked,false)
 await act(0,r,'leave')
 await request(2,'find',{code},404)
 let old=(await request(3,'_create',{...user(3),cfg:xcfg})).room
 assert.equal((await request(2,'find',{code:old.code})).kind,'xiangqi')
 await request(3,'create',{cfg,...user(3)},400)
 old=await act(4,old,'_join',user(4))
 old=await act(4,old,'_ready')
 old=await act(3,old,'_ready')
 old=await act(3,old,'_resign')
 const h=await request(3,'home')
 assert.equal(h.history,undefined);assert.equal(h.stats.xiangqi.losses,1)
 const {games}=await request(3,'history')
 assert.equal(games[0].game,old.game);assert.equal(games[0].result.winner,1)
})
test('五子棋 · 客户端过期保护、长轮询、重启恢复、悔棋、终局、私有分支与换边',async()=>{
 let r=await room(10,'gobang',{clocks:[{total:300,step:45,inc:10}]})
 const {game}=r
 await request(11,'analysis',{game,ply:0},403)
 await act(11,r,'move',{move:{to:1}},400)
 const waiting=act(11,r,'wait')
 const old=r
 r=await move(10,r,0)
 assert.equal((await waiting).s.b[0],1)
 assert.ok(r.left[0]>300000)
 await act(11,old,'move',{move:{to:3}},409)
 await act(11,r,'move',{move:{to:0}},400)
 r=await move(11,r,22)
 r=await act(10,r,'undo');assert.equal(r.offer.count,2)
 r=await act(11,r,'reply',{accept:true})
 assert.deepEqual(r.left,[300000,300000]);assert.equal(r.moves.length,0)
 r=await move(10,r,0)
 await stop();await start()
 r=await act(11,r,'sync')
 assert.equal(r.s.b[0],1);assert.equal(r.me,1)
 for(const i of [35,1,16,2,47,3,18,4])r=await move(10+r.s.turn,r,i)
 assert.equal(r.result.winner,0)
 assert.deepEqual(r.result.lines[0],[0,1,2,3,4])
 assert.equal((await request(10,'home')).stats.gobang.wins,1)
 await request(12,'review',{game},403)
 const saved=await request(10,'saveLine',{game,ply:1,line:[{to:6}]})
 assert.equal(saved.branches.length,1)
 assert.equal((await request(11,'review',{game})).branches[1],undefined)
 const branch=saved.branch
 await request(11,'analysis',{game,ply:1,branch},400)
 const updated=await request(10,'renameLine',{game,ply:1,branch,label:'改线'})
 assert.equal(updated.branches[0].label,'改线')
 if(engine('rapfiles/rapfi')){
  const {values}=await request(10,'analysis',{game,ply:8,more:[9]})
  assert.equal(values[8].source,'Rapfi');assert.equal(values[8].pv[0].to,4)
  assert.equal(values[9].metric,'result')
  const b=await request(10,'analysis',{game,ply:1,branch})
  assert.ok(b.evaluation.pv[0])
 }
 await request(10,'deleteLine',{game,ply:1,branch})
 r=await act(10,r,'again')
 r=await act(11,r,'again')
 assert.equal(r.me,0);assert.equal(r.status,'waiting')
 assert.notEqual(game,r.game)
})
test('围棋 · 提子、数子确认作废、续弈、贴目及终局分析',async()=>{
 let r=await room(12,'go',{n:9,komi:6.5})
 for(const i of [1,0,9,38,'pass','pass'])r=await move(12+r.s.turn,r,i)
 assert.equal(r.s.taken[0],1)
 assert.equal(r.s.scoring,true)
 r=await act(12,r,'confirm')
 r=await act(13,r,'mark',{to:38});assert.deepEqual(r.confirmed,[]);assert.deepEqual(r.dead,[38])
 r=await act(12,r,'resume');assert.equal(r.s.scoring,false)
 for(const i of [40,41,'pass','pass'])r=await move(12+r.s.turn,r,i)
 r=await act(12,r,'confirm')
 await act(12,r,'confirm',{},400)
 r=await act(13,r,'confirm')
 assert.equal(r.result.details.komi,6.5)
 assert.equal(r.status,'ended')
 const {game}=r
 if(engine('go/katago')){
  const qs=await request(12,'analysis',{game,ply:2,more:[6]})
  assert.equal(qs.values[2].source,'KataGo')
  assert.ok(qs.values[2].pv.length)
  assert.ok(qs.values[6].pv.length)
 }
})
test('国际象棋 · 让子轮换、将死与引擎解法',async()=>{
 let r=await room(14,'chess')
 for(const [a,b] of [['f2','f3'],['e7','e5'],['g2','g4'],['d8','h4']])r=await move(14+r.s.turn,r,a,b)
 assert.equal(r.result.reason,'将死');assert.equal(r.result.winner,1)
 if(engine('stockfish/stockfish-macos-universal')){
  const v=await request(14,'analysis',{game:r.game,ply:3})
  assert.equal(v.values[3].source,'Stockfish 19')
  assert.equal(v.values[3].pv[0].note,'Qh4#')
 }
 const qr=await room(16,'chess',{remove:[sq('a1')],byPiece:true})
 r=await act(16,qr,'resign')
 r=await act(17,r,'again');r=await act(16,r,'again')
 assert.deepEqual(r.cfg.remove,[sq('a8')])
 assert.equal(r.me,1)
})
test('六人跳棋 · 座位、跨席撤回、退赛、续战和多人同意',async()=>{
 let r=await room(20,'star',{count:6,bridge:true,adv:[1,0,2,0,4,0]})
 const first=r.s.b
 const from=first.findIndex((v,i)=>v===1&&paths(r.s,i).size)
 const to=paths(r.s,from).keys().next().value
 r=await move(20,r,{from,to})
 r=await act(20,r,'undo')
 for(let i=1;i<6;i++)r=await act(20+i,r,'reply',{accept:true})
 assert.deepEqual(r.s.b,first)
 r=await move(20,r,{from,to})
 r=await act(22,r,'resign')
 assert.equal(r.s.turn,1)
 assert.ok(!r.s.b.includes(3))
 await act(22,r,'undo',{},403)
 await act(20,r,'undo',{},400)
 r=await act(21,r,'draw')
 for(const i of [0,3,4,5])r=await act(20+i,r,'reply',{accept:true})
 assert.equal(r.result.winner,-1)
 const {values}=await request(20,'analysis',{game:r.game,ply:0,mode:'deep'})
 assert.equal(values[0].race.length,6);assert.ok(values[0].pv.length>=3)
})
test('限步超时与三人跳棋淘汰续战',async()=>{
 const clocks=[{total:0,step:1,inc:0}]
 const match=await room(32,'star',{count:3,clocks})
 const duel=await room(35,'gobang',{clocks})
 await delay(1080)
 const r=await act(33,match,'sync')
 assert.equal(r.status,'playing');assert.deepEqual(r.s.out,[0]);assert.equal(r.s.turn,1)
 assert.equal((await act(35,duel,'sync')).result.winner,1)
})
test('四人军棋 · 服务器裁判、阵型保密、公开信息、退赛续战、双方战绩',async()=>{
 const {preset,mine,pathsArmy,hidden}=await import('../src/club/army.js')
 const cfg={...defaults('army'),count:4,watch:true}
 let {room:r}=await request(40,'create',{...user(40),cfg})
 assert.ok(!r.cfg.layouts)
 for(let p=1;p<4;p++)r=await act(40+p,r,'join',user(40+p))
 const w=await act(44,r,'join',{...user(44),watch:true})
 assert.ok(w.s.ranks.every(v=>!v||v===hidden));assert.ok(!w.cfg.layouts)
 const wrong=preset();[wrong[0],wrong[21]]=[wrong[21],wrong[0]]
 assert.equal(wrong[0],mine)
 await act(40,r,'layout',{layout:wrong},400)
 r=await act(40,r,'layout',{layout:preset()})
 assert.deepEqual(r.s.ranks.slice(0,30),preset())
 assert.ok(r.s.ranks.slice(30).every(v=>!v||v===hidden))
 for(let i=0;i<4;i++)r=await act(40+i,r,'ready')
 r=await act(40,r,'sync')
 assert.equal(r.status,'playing')
 const from=r.s.b.findIndex((v,i)=>v===1&&pathsArmy(r.s,i).size)
 const to=pathsArmy(r.s,from).keys().next().value
 r=await move(40,r,{from,to})
 const other=await act(41,r,'sync')
 assert.ok(!other.cfg.layouts)
 assert.ok(other.s.ranks.every((v,i)=>other.s.b[i]===2||!v||v===hidden))
 r=await act(41,r,'resign')
 assert.equal(r.s.turn,2)
 r=await act(43,r,'resign')
 assert.deepEqual(r.result.winners,[0,2])
 const {game}=r
 assert.equal((await request(42,'home')).stats.army.wins,1)
 assert.equal((await request(41,'home')).stats.army.losses,1)
 await request(44,'review',{game},403)
 const {game:full}=await request(40,'review',{game})
 assert.deepEqual(full.cfg.layouts[0],preset())
 assert.equal((await request(40,'analysis',{game,ply:0})).values[0].metric,'army')
})

test('固定公网入口 · 校验实际服务健康状态、打包版本及游戏数量',async()=>{
 const {chessHealth,isChess}=await import('../funnel.mjs')
 const {readFileSync}=await import('node:fs')
 const meta=JSON.parse(readFileSync(new URL('../package.json',import.meta.url),'utf8'))
 const health=await (await fetch(url+'/health')).json()
 assert.equal(health.version,meta.version);assert.equal(health.games,8)
 assert.equal(chessHealth(health),true)
 if(process.platform==='darwin')assert.equal(await isChess(url),true)
 for(const v of ['2.0.0','3.0.2','4.0.0','4.1.0','4.1.1','4.1.2'])assert.equal(chessHealth({...health,version:v}),true)
 for(const change of [{ok:false},{service:'other'},{version:'1.0.0'},{version:null}])assert.equal(chessHealth({...health,...change}),false)
})
test('棋室入口 · 压缩首屏、分段缓存及脚本与本地发布文件一致',async()=>{
 const {createHash}=await import('node:crypto')
 const {readFileSync}=await import('node:fs')
 const hash=(b,encoding='base64')=>createHash('sha256').update(b).digest(encoding)
 const headers={'Accept-Encoding':'br'}
 const response=await fetch(url+'/',{headers})
 assert.equal(response.status,200)
 assert.equal(response.headers.get('content-encoding'),'br')
 assert.ok(Number(response.headers.get('content-length'))<7000)
 const page=await response.text(),policy=response.headers.get('content-security-policy')
 const boot=page.match(/<script type="module" data-src="\/club.js">([\s\S]+?)<\/script>/)[1]
 const [,manifest,count]=boot.match(/\("\/client\/",(\[\["[a-f0-9]+".*?\]\]),(\d+)\)$/)
 assert.ok(policy.includes("'sha256-"+hash(boot)+"'"))
 assert.equal((page.match(/<button type="button" value="/g)||[]).length,8)
 const chunks=[]
 for(const [id,length] of JSON.parse(manifest)){
  const r=await fetch(url+'/client/'+id,{headers})
  assert.equal(r.status,200)
  assert.match(r.headers.get('cache-control'),/\bimmutable\b/)
  assert.equal(r.headers.get('content-encoding'),'br')
  const bytes=Buffer.from(await r.arrayBuffer())
  assert.equal(bytes.length,length)
  assert.equal(hash(bytes,'hex').slice(0,32),id)
  chunks.push(bytes)
 }
 const out=Buffer.concat(chunks),split=Number(count)
 const canonical=name=>readFileSync(new URL('../public/'+name,import.meta.url),'utf8').replace(/\r\n?/g,'\n')
 assert.equal(out.subarray(0,split).toString(),canonical('club.css'))
 assert.equal(out.subarray(split).toString(),canonical('club.js'))
 assert.ok(policy.includes("'sha256-"+hash(out.subarray(split))+"'"))
})


test('飞行棋 · 房间独立掷骰、刷新与重启不重掷、私有推演与再战',async()=>{
 let r=await room(46,'flight',{count:3,launch:4,adv:[1,0,0],clocks:[{total:300,step:60,inc:4}]})
 const game=r.game,code=r.code
 const diceMove=(n,a,status=200)=>act(n,r,'move',{move:a},status)
 await diceMove(46,{op:'roll',dice:[6]},400)
 await diceMove(46,{op:'roll',card:1},400)
 await diceMove(47,{op:'roll'},400)
 await diceMove(46,{op:'fly',plane:2},400)
 await request(46,'analysis',{game,ply:0},403)
 const prev=r
 r=await diceMove(46,{op:'roll'})
 assert.ok(r.left[0]>302000&&r.left[0]<=304000)
 assert.ok(r.s.dice[0]>=1&&r.s.dice[0]<=6)
 await act(46,prev,'move',{move:{op:'roll'}},409)
 await act(46,r,'undo',{},400)
 await stop();await start()
 const rest=await request(46,'join',{code})
 assert.deepEqual(rest.room.s,r.s)
 if(r.s.phase==='fly'){
  r=await diceMove(46,{op:'fly',plane:1})
  assert.ok(r.left[0]<=304000)
  r=await act(46,r,'undo');r=await act(48,r,'reply',{accept:true})
  r=await act(47,r,'reply',{accept:true});assert.deepEqual(r.s,rest.room.s)
 }
 r=await act(47,r,'resign')
 assert.equal(r.status,'playing')
 r=await act(48,r,'resign')
 assert.equal(r.status,'ended');assert.equal(r.result.winner,0)
 const {game:record}=await request(46,'review',{game})
 assert.deepEqual(record.s,r.s)
 const line=[{op:'roll',dice:[6]},{op:'fly',plane:1}]
 const {branch}=await request(46,'saveLine',{game,ply:0,line})
 assert.deepEqual((await request(47,'review',{game})).branches,{})
 const {evaluation}=await request(46,'analysis',{game,ply:0,branch,mode:'deep'})
 assert.equal(evaluation.metric,'travel')
 await request(46,'saveLine',{game,ply:r.moves.length,line},400)
 for(const i of [46,47,48])r=await act(i,r,'again')
 assert.equal(r.status,'waiting');assert.equal(r.cfg.adv[1],1);assert.equal(r.s.rolls,0)
 await act(46,r,'leave')
})
test('大富翁 · 五人实战、重载一致、竞拍退出、资产与终局复盘',async()=>{
 let r=await room(50,'estate',{count:5,cash:2000,rounds:20})
 const game=r.game
 const diceMove=(m,status)=>act(50+r.s.turn,r,'move',{move:m},status)
 await diceMove({op:'roll',dice:[5,5]},400)
 await diceMove({op:'roll',card:0},400)
 await diceMove({op:'propose',other:1,give:2,want:-1,amount:-100},400)
 await diceMove({op:'buy'},400)
 for(let i=0;i<8;i++){
  const p=50+r.s.turn
  r=await diceMove({op:'roll'})
  await act(p,r,'undo',{},400)
  const reload=await request(p,'sync',{code:r.code})
  assert.deepEqual(reload.room.s,r.s)
  if(r.s.phase==='buy'){
   r=await diceMove({op:'auction'})
   const high=r.s.turn
   r=await diceMove({op:'bid',price:1})
   await diceMove({op:'bid',price:1},400)
   while(r.s.phase==='auction')r=await diceMove({op:'fold'})
   assert.ok(r.s.owner.includes(high))
   break
  }
 }
 for(const i of [51,52,53,54])r=await act(i,r,'resign')
 assert.equal(r.status,'ended');assert.equal(r.result.winner,0)
 const {game:record}=await request(52,'review',{game})
 assert.deepEqual(record.moves,r.moves)
 const {values}=await request(50,'analysis',{game,ply:0,more:r.moves.map((_,j)=>j+1)})
 assert.equal(values[0].metric,'travel')
 assert.equal(values[r.moves.length].metric,'result')
 await request(59,'review',{game},403)
 const line=[{op:'roll',dice:[2,3]},{op:'buy'}]
 const v=await request(50,'saveLine',{game,ply:0,line})
 assert.deepEqual(v.branches[0].line,line)
})
test('飞行棋与大富翁 · 限步超时仅淘汰当事人',async()=>{
 const clocks=[{total:0,step:1,inc:0}]
 const first=await room(56,'flight',{count:3,clocks})
 const second=await room(59,'estate',{count:3,clocks})
 await delay(1230)
 for(const [p,source] of [[56,first],[59,second]]){
  const {room:r}=await request(p+1,'sync',{code:source.code})
  assert.deepEqual(r.s.out,[0]);assert.equal(r.status,'playing');assert.equal(r.s.turn,1)
  assert.equal((await act(p+2,r,'resign')).result.winner,1)
 }
})

