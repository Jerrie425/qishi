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
const credentials=Array.from({length:32},()=>randomBytes(32).toString('hex'))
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
test('密码不出现在邀请或棋谱里，只有房主能移出等待中的棋友',async()=>{
 const password='04011923'
 await call(0,'create',{name:'云',cfg,password:'1'},400)
 let {room:r}=await call(0,'create',{name:'云',icon:2,cfg:{...cfg,watch:true},password})
 assert.equal(r.red.icon,2);assert.equal(r.locked,true)
 assert.doesNotMatch(JSON.stringify(r),/04011923|salt|hash|excluded/)
 await req(1,r,'join',{name:'雨'},401)
 await req(1,r,'join',{name:'雨',password:'0099'},401)
 await req(2,r,'spectate',{name:'北'},401)
 r=await req(1,r,'join',{name:'雨',password,icon:5})
 assert.equal(r.black.icon,5)
 await req(1,r,'kick',{},400)
 r=await req(0,r,'kick')
 assert.equal(r.black,null)
 await req(1,r,'join',{name:'雨',password},403)
 await req(1,r,'sync',{},403)
 const p=await req(3,r,'spectate',{name:'星',password})
 assert.equal(p.me,'watch');assert.equal(p.guests,undefined)
 const host=await req(0,r,'sync')
 assert.equal(host.guests[0].name,'星');assert.equal(host.watchers,1);assert.equal(host.guests[0].id,undefined)
 await req(0,r,'kickWatch',{key:host.guests[0].key})
 await req(3,r,'spectate',{name:'星',password},403)
 r=await req(0,r,'config',{cfg,password:''})
 assert.equal(r.locked,false)
 await req(2,r,'spectate',{name:'北'},403)
 await req(0,r,'leave')
})
test('观战者收到双方落子和终局，不能插手对局或查看私人复盘',async()=>{
 let r=await match(4,5,{...cfg,watch:true})
 const v=await req(6,r,'spectate',{name:'旁观'})
 const wait=req(6,v,'wait')
 for(const op of ['ready','move','undo','draw','reply','resign','again','config','kick','kickWatch'])await req(6,r,op,{},403)
 await req(4,r,'kick',{},400)
 r=await req(4,r,'move',parseMove('h2e2'))
 const after=await wait
 assert.equal(after.me,'watch');assert.equal(after.moves[0].note,'炮二平五')
 await req(5,r,'disconnectDraw',{},400)
 r=await req(5,r,'resign')
 assert.equal((await req(6,r,'sync')).result.winner,'red')
 await call(6,'review',{game:r.game},403)
 await req(6,r,'leave')
 assert.equal((await req(4,r,'sync')).watchers,0)
})
test('换边时，计时和让子可以分别按人或按红黑方保留',async()=>{
 for(const [i,byTime,byPiece]of [[7,true,false],[9,false,true],[11,true,true],[13,false,false]]){
  let r=await match(i,i+1,{...cfg,byTime,byPiece,remove:[7]})
  r=await req(i,r,'resign')
  r=await req(i,r,'again')
  r=await req(i+1,r,'again')
  assert.equal(r.me,'red');assert.equal(r.cfg.hostSide,'black')
  assert.deepEqual(r.cfg.remove,byPiece?[82]:[7])
  assert.equal(r.cfg.red.total,byTime?300:120)
  r=await req(i,r,'ready');r=await req(i+1,r,'ready')
  assert.equal(r.left.black,byTime?120000:300000)
  await req(i,r,'resign')
 }
})
test('接续码一次有效，接入后保留身份、实战、棋谱和战绩，重启可用',async()=>{
 let r=await match(15,16)
 r=await req(15,r,'move',parseMove('b0c2'))
 const issue=()=>call(15,'pairIssue',{name:'花间',icon:7})
 const c1=await issue()
 await call(15,'pairRevoke');await call(17,'pairRedeem',c1,400)
 const c2=await issue(),c3=await issue()
 await call(17,'pairRedeem',c2,400)
 const v=await call(17,'pairRedeem',c3)
 assert.equal(v.icon,7);assert.equal(v.name,'花间');assert.equal(v.active,r.code)
 await call(17,'pairRedeem',c3,400)
 credentials[17]=v.device
 assert.equal((await req(17,r,'sync')).moves[0].note,'马八进七')
 await stop();await start()
 assert.equal((await call(17,'who')).active,r.code)
 await req(16,r,'resign')
 for(const i of [15,17]){
  assert.equal((await call(i,'stats')).stats.wins,1)
  assert.equal((await call(i,'history')).games[0].game,r.game)
 }
 assert.equal((await call(16,'stats')).stats.losses,1)
})
test('复盘同局面多分支去重、改名、删除，快速与深度分析分开缓存',async()=>{
 let r=await match(18,19)
 r=await req(18,r,'move',parseMove('h2e2'))
 r=await req(19,r,'resign')
 const game=r.game,ply=0
 const save=(str)=>call(18,'saveLine',{game,ply,line:[parseMove(str)]})
 const v1=await save('b0c2'),v2=await save('h2e2')
 assert.notEqual(v1.branch,v2.branch);assert.equal(v2.branches.length,2)
 assert.equal((await save('b0c2')).branches.length,2)
 const p={game,ply,branch:v1.branch}
 await call(19,'deleteLine',p,400)
 await call(18,'renameLine',{...p,label:'起马变化'})
 const rv=await call(18,'review',{game})
 assert.ok(rv.branches[0].some(o=>o.label==='起马变化'))
 assert.deepEqual((await call(19,'review',{game})).branches,{})
 if(existsSync(engine)){
  const quick=(await call(18,'analysis',p)).evaluation
  const deep=(await call(18,'analysis',{...p,mode:'deep'})).evaluation
  assert.ok(deep.pv.length&&quick.pv.length)
  assert.equal(quick.mode,'quick');assert.equal(deep.mode,'deep')
  assert.deepEqual((await call(18,'analysis',p)).evaluation,quick)
 }
 assert.equal((await call(18,'deleteLine',p)).branches.length,1)
 await call(18,'analysis',p,400)
})
test('首页资源按浏览器能力压缩并支持缓存验证',async()=>{
 const r=await fetch(url+'/app.js',{headers:{'accept-encoding':'br'}})
 assert.equal(r.headers.get('content-encoding'),'br')
 assert.ok((await r.text()).length>100)
 assert.equal((await fetch(url+'/app.js',{headers:{'accept-encoding':'br','if-none-match':r.headers.get('etag')}})).status,304)
})

test('公共入口把首屏代码随页面返回，保留严格脚本校验和压缩协商',async()=>{
 const {createHash}=await import('node:crypto')
 const page=async encoding=>{
  const r=await fetch(url+'/xiangqi?room=100001',{headers:{'accept-encoding':encoding}})
  assert.equal(r.status,200)
  const html=await r.text()
  assert.match(html,/<style>[\s\S]+?<\/style>/)
  const js=html.match(/<script type="module" data-src="\/app.js">([\s\S]+?)<\/script>/)?.[1]
  assert.ok(js?.length>1000)
  const hash=createHash('sha256').update(js).digest('base64')
  assert.ok(r.headers.get('content-security-policy').includes("'sha256-"+hash+"'"))
  return [r.headers.get('content-encoding'),r.headers.get('etag'),html,Number(r.headers.get('content-length'))]
 }
 const br=await page('gzip, br'),gzip=await page('gzip'),raw=await page('identity')
 assert.equal(br[0],'br');assert.equal(gzip[0],'gzip');assert.equal(raw[0],null)
 assert.notEqual(br[1],gzip[1]);assert.equal(br[2],raw[2]);assert.equal(gzip[2],raw[2])
 assert.ok(br[3]<raw[3]*.5);assert.ok(gzip[3]<raw[3]*.6)
})
