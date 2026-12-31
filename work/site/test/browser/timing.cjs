// node test/browser/timing.cjs [xiangqi gobang go chess star army flight estate]
// Exercise the real browser and temporary server with one response withheld.
const assert=require('node:assert/strict')
const {join}=require('node:path')
const {DatabaseSync}=require('node:sqlite')
const {user,insertGame}=require('../fixtures.mjs')
const {parseMove}=require('../../src/rules.js')
const {games,actionOf}=require('../../src/club/rules.js')
const {sq}=require('../../src/club/west.js')
const {tap,see,token,number,hold}=require('./requests.cjs')
const archive=require('./branch-sample.cjs')
const run=require('./continuity.cjs')

async function checks({kind,x,base,pre,lobby,waiting,playing,review,dir,api,check,home,create,start,end,pair}){
 if(kind==='go')await check('数子期间认输，复盘终点显示认输而非等待数子',async p=>{
  await home(p)
  const h=await start(p)
  for(const who of [h.id,h.guest])await h.send('move',{move:{op:'pass'}},who)
  const {game}=await h.send('resign',{},h.id)
  await p.goto(base+'?review='+game)
  await tap(p,'end')
  await p.locator('#reviewCenter .turnText').filter({hasText:'白方胜'}).waitFor()
  await p.locator('.evaluation').filter({hasText:'认输'}).waitFor()
 })
 if(kind==='chess')for(const choice of ['claim','move'])await check('三次重复前选择 '+choice,async (p,fresh)=>{
  await home(p)
  const h=await start(p)
  for(const [i,m] of ['g1f3','g8f6','f3g1','f6g8','g1f3','g8f6','f3g1'].entries()){
   await h.send('move',{move:{from:sq(m.slice(0,2)),to:sq(m.slice(2))}},i%2?h.guest:h.id)
  }
  const guest=await fresh()
  await guest.goto(base);await see(guest,lobby)
  await guest.evaluate(id=>{
   localStorage.setItem('chess_name','山泉');localStorage.setItem('chess_token',id)
  },h.guest)
  await guest.goto(base+'?resume='+h.code)
  const click=name=>guest.locator('#liveBoard [data-i="'+sq(name)+'"]').click()
  await click('f6');await click('g8')
  await guest.getByRole('dialog').filter({hasText:'三次重复'}).waitFor()
  await guest.keyboard.press('Escape')
  assert.equal((await h.read()).moves.length,7)
  await click('g8')
  await guest.locator('#over [data-v="'+choice+'"]').click()
  if(choice==='claim'){
   await see(p,'[data-a=again]')
   const r=await h.read()
   assert.deepEqual(r.result,{winner:-1,reason:'三次重复'})
   assert.equal(r.moves.length,7)
  }else{
   await see(p,'[data-a=claim]')
   assert.equal((await h.read()).moves.length,8)
   await tap(p,'claim');await see(guest,'[data-a=again]')
  }
 })
 await check('接续后的空闲查询晚于另一窗口开局，原棋手仍能行棋',async p=>{
  const id=await home(p),exchange=await hold(p,'pairRedeem',false)
  let last
  try{
   await tap(p,'profile');await pair(p,user());await exchange.hit
   last=await hold(p,'who',false)
   await exchange.finish();await last.hit
   const q=await p.context().newPage()
   q.setDefaultTimeout(8000)
   await q.goto(base);await see(q,lobby)
   const h=await start(q)
   await last.finish()
   await p.locator(x?'#notice':'#notices').filter({hasText:'未结束的房间'}).waitFor()
   assert.equal(await token(q),id);assert.equal(number(q),h.code)
   await h.send('draw');await see(q,'[data-a=accept]')
   await tap(q,'accept');await see(q,'[data-a=again]')
  }finally{exchange.release();last?.release()}
 })
 for(const op of x?['ready']:['ready','again'])await check('同步先到即可取消 '+op,async p=>{
  await home(p)
  const h=op==='ready'?await create(p):await end(p)
  if(op==='ready')await h.send('join',{name:'山泉'})
  const held=await hold(p,pre+op,false)
  const button=p.locator('[data-a='+op+']:enabled')
  try{
   await tap(p,op);await held.hit
   await button.filter({hasText:'取消'}).click()
   await button.filter({hasNotText:'取消'}).waitFor()
   await held.finish()
   const r=await h.send(op)
   assert.equal(r.status,op==='ready'?'waiting':'ended')
   if(op==='ready')assert.equal((x?r.red:r.players[0]).ready,false)
   else assert.deepEqual(r.again,[1])
  }finally{held.release()}
 })
 if(x||kind==='gobang')await check('前一手回复迟到，双方同步后可以走第三手，旧回包不回退棋盘',async p=>{
  await home(p)
  const h=await start(p),held=await hold(p,pre+'move',false)
  const move=async text=>{
   const a=x?parseMove(text):null
   for(const i of x?[a.from,a.to]:[text]){
    const selector=x?'#board [data-sq="'+i+'"]':'#liveBoard button.cell[data-i="'+i+'"]'
    await p.locator(selector).click()
   }
  }
  try{
   await move(x?'h2e2':112);await held.hit
   await h.send('move',x?parseMove('b9c7'):{move:{to:111}})
   if(x)await p.locator('.mine .pname small').filter({hasText:'行棋中'}).waitFor()
   else await see(p,'#liveBoard .recent[data-i="111"]')
   const next=await hold(p,pre+'move',false)
   try{
    await move(x?'b0c2':113);await next.hit
    assert.equal((await h.read()).moves.length,3)
    await held.finish();await next.finish()
    await h.send('draw');await see(p,'[data-a=accept]')
    assert.equal((await h.read()).moves.length,3)
   }finally{next.release()}
  }finally{held.release()}
 })
 if(x||kind==='gobang')await check('退出尚未送达时新局已准备并开走，保留新棋盘',async p=>{
  await home(p)
  const h=await end(p),held=await hold(p,pre+'leave')
  try{
   await tap(p,'again')
   await p.locator('[data-a=again]').filter({hasText:/已邀请对方|取消再战/}).waitFor()
   await tap(p,x?'home':'leave');await held.hit
   await h.send('again')
   await see(p,waiting);await tap(p,'ready')
   await p.locator('[data-a=ready]').filter({hasText:'取消准备'}).waitFor({timeout:3000})
   await h.send('ready');await see(p,playing)
   await h.send('move',x?parseMove('h2e2'):{move:{to:112}})
   assert.equal(await held.finish(),409)
   await h.send('draw');await see(p,'[data-a=accept]')
   assert.equal(number(p),h.code)
   assert.notEqual((await h.read()).game,h.game)
  }finally{held.release()}
 })
 async function branches(p,two){
  const id=await home(p)
  let game,line,second
  if(x){
   const h=await start(p)
   await h.send('move',parseMove('h2e2'),id)
   game=(await h.send('resign')).game
   line=[parseMove('b0c2')];second=[parseMove('h2e2')]
  }else{
   const db=new DatabaseSync(join(dir,'xiangqi.db')),g=archive(kind)
   try{insertGame(db,g,id)}finally{db.close()}
   game=g.game;second=g.moves.map(actionOf);line=second.slice(0,1)
   await tap(p,'history')
  }
  const {branch}=await api(id,'saveLine',{game,ply:0,line,label:'初稿'})
  if(two)await api(id,'saveLine',{game,ply:0,line:second,label:'待删除'})
  await tap(p,'review');await see(p,review)
  const list=()=>x?tap(p,'branchList'):p.locator('[data-a=reviewTab][data-v=branches]').click()
  const row=name=>p.locator(x?'.branchItem':'.variation').filter({hasText:name})
  const name=async()=>(await api(id,'review',{game})).branches[0].find(b=>b.id===branch)?.label
  await list()
  const rename=async()=>{
   await row('初稿').locator(x?'[data-a=labelBranch]':'[data-a=rename]').click()
   const form=p.locator(x?'#renameLineForm':'#renameForm')
   await form.locator('input').fill('新名称');await form.locator('[type=submit]').click()
   await row('新名称').waitFor()
   assert.equal(await name(),'新名称')
  }
  return {list,row,rename,name}
 }
 if(!x)await check('重复保存和改名交错，保留新名称，也允许在保存时主动更名',async p=>{
  const h=await branches(p,false),held=await hold(p,pre+'saveLine')
  try{
   await tap(p,'loadLine');await tap(p,'saveVariation')
   await p.locator('#lineForm [type=submit]').click();await held.hit
   await tap(p,'close');await tap(p,'sandClose')
   await h.rename();await held.finish()
   assert.equal(await h.name(),'新名称')
   await p.reload();await h.list();await h.row('新名称').waitFor()
   await tap(p,'loadLine');await tap(p,'saveVariation')
   await p.locator('#lineForm input').fill('再次编辑')
   await p.locator('#lineForm [type=submit]').click()
   await h.row('再次编辑').waitFor()
   assert.equal(await h.name(),'再次编辑')
  }finally{held.release()}
 })
 await check('删除回复只移除目标分支，不回退另一条分支的名称',async p=>{
  const h=await branches(p,true),held=await hold(p,pre+'deleteLine',false)
  try{
   await h.row('待删除').locator(x?'[data-a=dropBranch]':'[data-a=remove]').click()
   await tap(p,'ok');await held.hit
   if(x)await h.list()
   await h.rename();await held.finish()
   await h.row('待删除').waitFor({state:'detached'})
   await h.row('新名称').waitFor()
   assert.equal(await h.name(),'新名称')
  }finally{held.release()}
 })
}
;(async()=>{
 const kinds=process.argv.slice(2)
 for(const kind of kinds.length?kinds:games)await run(kind,checks)
})().catch(e=>{console.error(e);process.exitCode=1})
