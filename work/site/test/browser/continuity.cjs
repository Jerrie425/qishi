// Deterministic request and reply races against a real temporary game server.
const assert=require('node:assert/strict')
const {join}=require('node:path')
const {DatabaseSync}=require('node:sqlite')
const {archiveSeed,insertGame,user}=require('../fixtures.mjs')
const {parseMove}=require('../../src/rules.js')
const {defaults,actionOf,games}=require('../../src/club/rules.js')
const session=require('./session.cjs')
const {tap,see,token,number,hold}=require('./requests.cjs')
const archive=require('./branch-sample.cjs')
async function run(kind,checks){
 await session(async({make,url,dir})=>{
  const x=kind==='xiangqi',base=url+(x?'/xiangqi':'/'),pre=x?'':'club.'
  const lobby=x?'[data-a=create]':'.posters',waiting=x?'.roomCode':'.roomNumber'
  const playing=x?'.playcol .player':'#stage[data-status=playing]',review=x?'#analysis':'#reviewBoard'
  const form=x?'#intro':'#nameForm',failures=[]
  async function check(title,fn){
   const contexts=[]
   const fresh=async()=>{
    const p=await make()
    contexts.push(p.context())
    return p
   }
   try{await fn(await fresh(),fresh);console.log('PASS',kind,'·',title)}
   catch(e){failures.push(title);console.error('FAIL',kind,title,e.stack.slice(0,650))}
   finally{for(const c of contexts)await c.close()}
  }
  async function api(id,op,data={}){
   const response=await fetch(url+'/api',{method:'POST',headers:{'X-Player':id,'Content-Type':'application/json'},
    body:JSON.stringify({op:op==='who'||op.startsWith('pair')?op:pre+op,...data})})
   const result=await response.json()
   assert.equal(response.status,200,op+' '+(result.error||''))
   return result
  }
  async function name(p){
   await p.locator(form+' input').first().fill('云水')
   await p.locator(form+' [type=submit]').click()
  }
  async function home(p){
   await p.goto(base)
   if(!x)await tap(p,'profile')
   await name(p);await see(p,lobby)
   return token(p)
  }
  async function create(p,count=2){
   if(x)await tap(p,'create')
   else await p.locator('[data-a=choose][data-v="'+kind+'"]').click()
   if(count!==2)await p.locator('[data-key=count][data-v="'+count+'"]').click()
   await tap(p,x?'submitConfig':'make');await see(p,waiting)
   const code=number(p),id=await token(p),guest=user()
   const read=async()=>(await api(id,'sync',{code})).room
   const send=async(op,data={},who=guest)=>(await api(who,op,{code,rev:(await read()).rev,...data})).room
   return {code,id,guest,read,send}
  }
  async function start(p){
   const h=await create(p)
   await h.send('join',{name:'山泉'})
   await see(p,'[data-a=ready]:enabled')
   await tap(p,'ready')
   await p.waitForFunction(()=>document.querySelector('[data-a=ready]')?.innerText.includes('取消准备'))
   await h.send('ready');await see(p,playing)
   return h
  }
  async function end(p){
   const h=await start(p)
   const {game}=await h.send('resign')
   await see(p,'[data-a=again]')
   return {...h,game}
  }
  async function pair(p,id){
   const {pairCode}=await api(id,'pairIssue',{name:'听风',icon:1})
   await tap(p,x?'pairIn':'redeem')
   const selector=x?'#pairForm':'#redeemForm'
   await p.locator(selector+' input').fill(pairCode)
   await p.locator(selector+' [type=submit]').click()
  }
  if(checks){
   await checks({kind,x,base,pre,lobby,waiting,playing,review,dir,api,check,home,create,start,end,pair})
   assert.deepEqual(failures,[])
   return
  }
  await check('关闭接续弹窗后开局，迟到的身份不能切走实战',async p=>{
   const original=await home(p),held=await hold(p,'pairRedeem',false)
   try{
    await tap(p,'profile')
    await pair(p,user());await held.hit
    await tap(p,'close')
    const h=await start(p)
    await held.finish()
    await h.send('draw')
    await see(p,'[data-a=accept]',3000)
    assert.equal(await token(p),original)
    assert.equal(number(p),h.code)
    await tap(p,'accept');await see(p,'[data-a=again]')
   }finally{held.release()}
  })
  for(const watch of [false,true])await check('新设备接续保留原邀请 · '+(watch?'观战':'入座'),async p=>{
   const owner=user(),source=user(),clock={total:300,step:90,inc:0}
   const cfg=x?{red:clock,black:clock,remove:[],hostSide:'red',watch:true}:{...defaults(kind),watch:true}
   const {room:{code}}=await api(owner,'create',{name:'山',cfg})
   await p.goto(base+'?room='+code+(watch?'&watch=1':''))
   await pair(p,source);await see(p,waiting,3800)
   assert.equal(number(p),code)
   assert.equal(await p.evaluate(()=>localStorage.getItem('chess_name')),'听风')
   assert.equal((await api(source,'who')).active,watch?'':code)
   assert.equal((await api(source,'sync',{code})).room.me,watch?(x?'watch':-1):(x?'black':1))
  })
  await check('所有座位同时准备和再战，同版本的操作均生效',async(p,fresh)=>{
   await home(p)
   const count={star:6,army:4,flight:4,estate:6}[kind]||2
   const h=await create(p,count),players=[p]
   for(let i=1;i<count;i++){
    const other=await fresh()
    await other.goto(p.url());await name(other);await see(other,waiting)
    players.push(other)
   }
   const both=async action=>{
    const delays=await Promise.all(players.map(w=>hold(w,pre+action)))
    try{
     await Promise.all(players.map(w=>tap(w,action)))
     await Promise.all(delays.map(d=>d.hit))
     assert.equal(new Set(delays.map(d=>d.body.rev)).size,1)
     assert.equal(new Set(delays.map(d=>d.body.me)).size,count)
     assert.deepEqual(await Promise.all(delays.map(d=>d.finish())),Array(count).fill(200))
    }finally{delays.forEach(d=>d.release())}
   }
   await both('ready')
   for(const w of players)await see(w,playing)
   const {game}=await h.read()
   for(const w of kind==='army'?[players[1],players[3]]:players.slice(1))await h.send('resign',{},await token(w))
   for(const w of players)await see(w,'[data-a=again]')
   await both('again')
   for(const w of players)await see(w,waiting)
   assert.notEqual((await h.read()).game,game)
  })
  for(const before of [true,false])await check('再战后点一次返回即可 · '+(before?'请求迟到':'响应迟到'),async p=>{
   await home(p)
   const h=await end(p),held=await hold(p,pre+'again',before)
   try{
    await tap(p,'again');await held.hit
    await tap(p,x?'home':'leave');await see(p,lobby,3200)
    assert.equal(await held.finish(),before?409:200)
    const r=await h.send('again')
    assert.equal(r.game,h.game);assert.equal(r.status,'ended')
    assert.deepEqual(r.again,[x?'black':1])
    assert.equal(await p.locator('[data-a=resume]').count(),0)
   }finally{held.release()}
  })
  await check('结算页进复盘后返回，首条就是刚结束的对局',async p=>{
   const id=await home(p),db=new DatabaseSync(join(dir,'xiangqi.db'))
   try{archiveSeed(db,id,x?0:37,x?37:0)}finally{db.close()}
   await tap(p,'history');await see(p,'#historyRows [data-a=review]')
   await p.locator('#archiveNav [data-v="2"]').click()
   await p.locator('#archiveNav span').filter({hasText:'2 / 2'}).waitFor()
   await tap(p,'back')
   const h=await end(p)
   await tap(p,x?'review':'openReview');await see(p,review)
   await tap(p,'back');await see(p,'#historyRows [data-a=review]')
   assert.equal(await p.locator('#historyRows [data-a=review]').first().getAttribute('data-v'),h.game)
  })
  await check('再战经复盘回大厅，待确认与对方接受后均有入口',async p=>{
   await home(p)
   const h=await end(p)
   await tap(p,'again')
   await p.waitForFunction(()=>/已邀请对方|取消再战/.test(document.querySelector('[data-a=again]')?.innerText||''))
   await tap(p,x?'review':'openReview');await see(p,review)
   await tap(p,'back');await see(p,'#historyRows [data-a=review]')
   await tap(p,'back');await see(p,lobby)
   await see(p,'[data-a=resume]',2400)
   await h.send('again')
   await tap(p,'resume');await see(p,waiting)
   assert.equal(number(p),h.code)
   assert.notEqual((await h.read()).game,h.game)
  })

  for(const before of [true,false])await check('连续改名保留最后一次 · '+(before?'旧请求晚到':'旧响应晚到'),async p=>{
   const id=await home(p)
   let game,move
   if(x){
    const h=await start(p)
    await h.send('move',parseMove('h2e2'),id)
    game=(await h.send('resign')).game
    move=parseMove('b0c2')
   }else{
    const db=new DatabaseSync(join(dir,'xiangqi.db')),g=archive(kind)
    try{insertGame(db,g,id)}finally{db.close()}
    game=g.game;move=actionOf(g.moves[0])
    await tap(p,'history')
   }
   const {branch}=await api(id,'saveLine',{game,ply:0,label:'原名称',line:[move]})
   await tap(p,'review');await see(p,review)
   const list=()=>x?tap(p,'branchList'):p.locator('[data-a=reviewTab][data-v=branches]').click()
   const title=p.locator(x?'.branchItem h3':'.variation b').first()
   const rename=async label=>{
    await tap(p,x?'labelBranch':'rename')
    const f=p.locator(x?'#renameLineForm':'#renameForm')
    await f.locator('input').fill(label)
    await f.locator('[type=submit]').click()
   }
   await list()
   const held=await hold(p,pre+'renameLine',before)
   try{
    await rename('较早的修改');await held.hit
    await tap(p,'close')
    if(x)await list()
    await rename('最终名称')
    await title.filter({hasText:'最终名称'}).waitFor()
    await held.finish()
    assert.equal(await title.innerText(),'最终名称')
    const data=await api(id,'review',{game})
    assert.equal(data.branches[0].find(b=>b.id===branch)?.label,'最终名称')
    await p.reload();await list()
    assert.equal(await title.innerText(),'最终名称')
   }finally{held.release()}
  })
  if(x||kind==='gobang'){
   await check('另一窗口已开局，接续弹窗仍在也不能替换实战身份',async p=>{
    const id=await home(p),held=await hold(p,'pairRedeem',false)
    try{
     await tap(p,'profile');await pair(p,user());await held.hit
     const q=await p.context().newPage()
     q.setDefaultTimeout(8000)
     await q.goto(base);await see(q,lobby)
     const h=await start(q)
     await held.finish()
     await p.locator(x?'#notice':'#notices').filter({hasText:'未结束的房间'}).waitFor()
     assert.equal(await token(p),id)
     await h.send('draw');await see(q,'[data-a=accept]')
     assert.equal(number(q),h.code)
    }finally{held.release()}
   })
   await check('再战请求晚于复盘返回，仍可找到未确认邀请并撤回',async p=>{
    await home(p)
    const h=await end(p),held=await hold(p,pre+'again')
    try{
     await tap(p,'again');await held.hit
     await tap(p,x?'review':'openReview');await see(p,review)
     await tap(p,'back');await see(p,'#historyRows [data-a=review]')
     await tap(p,'back');await see(p,lobby)
     await held.finish();await tap(p,'resume');await see(p,'[data-a=again]')
     assert.equal(number(p),h.code)
     await tap(p,x?'home':'back');await see(p,lobby)
     assert.deepEqual((await h.read()).again,[])
    }finally{held.release()}
   })
   await check('再战响应被延迟时新棋局可直接准备，旧回包不撤销准备',async p=>{
    await home(p)
    const h=await end(p),held=await hold(p,pre+'again',false)
    try{
     await tap(p,'again');await held.hit
     const {game}=await h.send('again')
     await see(p,waiting);await tap(p,'ready')
     await p.waitForFunction(()=>document.querySelector('[data-a=ready]')?.innerText.includes('取消准备'),null,{timeout:2500})
     await held.finish()
     const state=await h.send('ready')
     assert.equal(state.game,game);assert.equal(state.status,'playing')
     await see(p,playing)
    }finally{held.release()}
   })
   await check('返回与他人接受同时发生，保留新局入口',async p=>{
    await home(p)
    const h=await end(p),held=await hold(p,pre+'leave')
    try{
     await tap(p,'again')
     await p.waitForFunction(()=>/已邀请对方|取消再战/.test(document.querySelector('[data-a=again]')?.innerText||''))
     await tap(p,x?'home':'back');await held.hit
     const {game}=await h.send('again')
     assert.equal(await held.finish(),409)
     await see(p,lobby);await tap(p,'resume');await see(p,waiting)
     assert.equal((await h.read()).game,game)
    }finally{held.release()}
   })
  }
  assert.deepEqual(failures,[])
 })
}
module.exports=run
if(require.main===module)(async()=>{
 const kinds=process.argv.slice(2)
 let failed=false
 for(const kind of kinds.length?kinds:games){
  try{await run(kind)}catch(e){failed=true;console.error(e)}
 }
 if(failed)process.exitCode=1
})()
