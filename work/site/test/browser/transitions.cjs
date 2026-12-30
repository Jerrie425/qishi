// node test/browser/transitions.cjs [gobang go chess star army flight estate]
// Keep real server writes and delay either network direction, one request at a time.
const assert=require('node:assert/strict')
const {DatabaseSync}=require('node:sqlite')
const {join}=require('node:path')
const session=require('./session.cjs')
const {insertGame,sample,user}=require('../fixtures.mjs')
const {defaults,initial,play,actionOf}=require('../../src/club/rules.js')
const {paths}=require('../../src/club/star.js')
const {pathsArmy,preset}=require('../../src/club/army.js')
const {sq}=require('../../src/club/west.js')
const tap=(p,a)=>p.locator('[data-a="'+a+'"]').first().click()
const see=(p,s)=>p.locator(s).first().waitFor({state:'visible'})
const token=p=>p.evaluate(()=>localStorage.getItem('chess_token'))
const frame=p=>p.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>ok()))))
function gate(){
 let open
 const wait=new Promise((yes,no)=>{
  const timer=setTimeout(()=>no(Error('等待请求超时')),12000).unref()
  open=()=>{clearTimeout(timer);yes()}
 })
 wait.catch(()=>{})
 return {open,wait}
}
async function hold(p,op,before=false){
 const hit=gate(),release=gate(),done=gate()
 let intercepted=false
 await p.route('**/api',async route=>{
  if(intercepted||route.request().postDataJSON()?.op!=='club.'+op)return route.continue()
  intercepted=true
  const response=before?null:await route.fetch()
  hit.open()
  await release.wait
  const result=response||await route.fetch()
  await route.fulfill({response:result})
  done.open()
 })
 return {sent:hit.wait,finish:async()=>{release.open();await done.wait;await frame(p)}}
}
function archive(kind){
 const cfg=defaults(kind)
 if(kind==='army')cfg.layouts=[preset(0),preset(0)]
 let s=initial(cfg)
 const moves=[]
 for(let i=0;i<2;i++){
  let m
  if(kind==='army'||kind==='star'){
   const options=kind==='star'?paths:pathsArmy
   const from=s.b.findIndex((p,j)=>p===s.turn+1&&options(s,j).size)
   m={from,to:options(s,from).keys().next().value}
  }else if(kind==='chess')m=i?{from:sq('e7'),to:sq('e5')}:{from:sq('e2'),to:sq('e4')}
  else if(kind==='flight')m={op:'roll',dice:[2]}
  else if(kind==='estate')m=i?{op:'buy'}:{op:'roll',dice:[1,3]}
  else m={to:11+i}
  const step=play(s,m)
  moves.push(step.m);s=step.s
 }
 return {...sample('go',2),cfg,s,moves}
}
async function run(kind){
 await session(async({make,url,dir})=>{
  const failures=[]
  async function check(label,fn){
   const p=await make()
   try{await fn(p);console.log('PASS',kind,'·',label)}
   catch(e){failures.push(label);console.error('FAIL',kind,label,e.stack.slice(0,540))}
   finally{await p.context().close()}
  }
  async function api(id,op,data={}){
   const result=await fetch(url+'/api',{method:'POST',headers:{'X-Player':id,'Content-Type':'application/json'},body:JSON.stringify({op:'club.'+op,...data})})
   const json=await result.json()
   assert.equal(result.status,200,op+' '+(json.error||''))
   return json
  }
  async function create(password=''){
   const owner=user(),cfg={...defaults(kind),watch:true}
   const {room:{code,rev}}=await api(owner,'create',{name:'房主',cfg,password})
   return {link:url+'/?room='+code+'&watch=1',code,
    close:()=>api(owner,'config',{code,rev,cfg:{...cfg,watch:false}}),
    read:async()=>(await api(owner,'sync',{code})).room}
  }
  async function open(p,link){
   await p.goto(link,{waitUntil:'domcontentloaded'})
   await p.locator('#nameForm input').fill('棋友')
   await p.locator('#nameForm [type=submit]').click()
  }
  await check('关闭观战后旧链接不能转为密码入座',async p=>{
   const h=await create('4321')
   await h.close()
   await open(p,h.link)
   await see(p,'#joinForm, #notices.show')
   if(await p.locator('#joinForm input[name=password]').count()){
    await p.locator('#joinForm input[name=password]').fill('4321')
    await p.locator('#joinForm [type=submit]').click()
    await see(p,'.roomNumber, #notices.show')
   }
   assert.equal((await h.read()).players[1],null)
   assert.equal((await api(await token(p),'home')).active,'')
   assert.match(await p.locator('#notices').textContent(),/未开放观战/)
   assert.equal(await p.locator('#joinForm').count(),0)
  })
  await check('输入观战密码时房主关闭观战',async p=>{
   const h=await create('5231')
   await open(p,h.link)
   await see(p,'#joinForm input[name=password]')
   assert.ok(await p.locator('#joinForm input[name=watch]').isChecked())
   await p.locator('#joinForm input[name=password]').fill('5231')
   await h.close()
   await p.locator('#joinForm [type=submit]').click()
   await see(p,'#notices.show')
   assert.equal((await h.read()).players[1],null)
   assert.equal(await p.locator('#joinForm').count(),0)
  })
  await check('查房后、确认观战前被关闭，页面不回退到入座',async p=>{
   const h=await create()
   const delayed=await hold(p,'join',true)
   await open(p,h.link)
   await delayed.sent
   await h.close()
   await delayed.finish()
   await see(p,'.posters')
   assert.match(await p.locator('#notices').textContent(),/未开放观战/)
   assert.equal(await p.locator('#joinForm').count(),0)
   assert.equal((await h.read()).players[1],null)
  })
  for(const before of [true,false])await check(before?'入座请求尚未抵达时离开':'已入座但回执滞后时返回',async p=>{
   const h=await create()
   await open(p,h.link)
   await see(p,'.roomNumber')
   const delayed=await hold(p,'join',before)
   await tap(p,'takeSeat')
   await delayed.sent
   await tap(p,before?'leave':'back')
   await see(p,'.posters')
   await delayed.finish()
   const r=await h.read()
   assert.equal(r.players[1],null)
   assert.equal(r.watchers,0)
   assert.equal((await api(await token(p),'home')).active,'')
   assert.equal(new URL(p.url()).search,'')
   await p.reload()
   await see(p,'.posters')
   assert.equal(await p.locator('[data-a=resume]').count(),0)
  })
  await check('退出回执丢失且入座回复晚到，不恢复空座',async p=>{
   const h=await create()
   await open(p,h.link)
   await see(p,'.roomNumber')
   const delayed=await hold(p,'join')
   let exits=0
   await p.route('**/api',async route=>{
    if(route.request().postDataJSON()?.op!=='club.leave')return route.fallback()
    const result=await route.fetch()
    if((await result.json()).left)exits++
    await route.abort('failed')
   })
   await tap(p,'takeSeat')
   await delayed.sent
   await tap(p,'leave')
   await see(p,'.posters')
   await delayed.finish()
   assert.equal(exits,1)
   assert.equal((await h.read()).players[1],null)
   assert.equal((await api(await token(p),'home')).active,'')
   assert.equal(await p.locator('.roomNumber').count(),0)
  })
  await check('观战者手动入座、离开仍正常',async p=>{
   const h=await create('3298')
   await open(p,h.link)
   await p.locator('#joinForm input[name=password]').fill('3298')
   await p.locator('#joinForm [type=submit]').click()
   await see(p,'.roomNumber')
   assert.equal((await h.read()).watchers,1)
   await p.locator('.waitCmd [data-a=takeSeat]').click()
   await see(p,'.waitCmd [data-a=ready]')
   assert.equal((await h.read()).players[1].name,'棋友')
   await tap(p,'leave')
   await see(p,'.posters')
   assert.equal((await h.read()).players[1],null)
  })
  await check('改名响应在切换手数后到达，保留当前分支与新弹窗',async p=>{
   await p.goto(url)
   await see(p,'.posters')
   const id=await token(p),g=archive(kind),db=new DatabaseSync(join(dir,'xiangqi.db'))
   try{insertGame(db,g,id)}finally{db.close()}
   for(const ply of [0,1])await api(id,'saveLine',{game:g.game,ply,label:'方案'+ply,line:[actionOf(g.moves[ply])]})
   await p.goto(url+'/?review='+g.game)
   await p.locator('[data-a=reviewTab][data-v=branches]').click()
   const title=p.locator('.variation b').first()
   assert.equal(await title.innerText(),'方案0')
   const delayed=await hold(p,'renameLine')
   await tap(p,'rename')
   await p.locator('#renameForm input').fill('新开局')
   await p.locator('#renameForm [type=submit]').click()
   await delayed.sent
   await tap(p,'close')
   await tap(p,'next')
   assert.equal(await title.innerText(),'方案1')
   await tap(p,'rename')
   await p.locator('#renameForm input').fill('保留草稿')
   await delayed.finish()
   assert.equal(await title.innerText(),'方案1')
   assert.equal(await p.locator('#renameForm input').inputValue(),'保留草稿')
   await tap(p,'close')
   await tap(p,'prev')
   assert.equal(await title.innerText(),'新开局')
   await p.reload()
   await p.locator('[data-a=reviewTab][data-v=branches]').click()
   assert.equal(await title.innerText(),'新开局')
   await tap(p,'next')
   assert.equal(await title.innerText(),'方案1')
  })
  assert.deepEqual(failures,[])
 })
}
const kinds=process.argv.slice(2)
;(async()=>{
 for(const kind of kinds.length?kinds:['gobang','go','chess','star','army','flight','estate'])await run(kind)
})().catch(e=>{console.error(e);process.exitCode=1})
