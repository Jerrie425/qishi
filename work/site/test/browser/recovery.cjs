// Real rooms in an isolated server. Only the timing/delivery of selected HTTP responses is changed.
const assert=require('node:assert/strict')
const session=require('./session.cjs')
const act=(p,a)=>p.locator('[data-a="'+a+'"]').first().click()
const show=(p,css,timeout)=>p.locator(css).first().waitFor({state:'visible',timeout})
const op=r=>r.request().postDataJSON()?.op
function gate(){
 let open
 const wait=new Promise((ok,bad)=>{
  const timer=setTimeout(()=>bad(Error('未收到预期的请求或回包')),18000).unref()
  open=()=>{clearTimeout(timer);ok()}
 })
 wait.catch(()=>{}) // the test may exit before the queued request is sent
 return {wait,open}
}
const code=p=>new URL(p.url()).searchParams.get('room')
const classic={kind:'xiangqi',create:'create',make:'submitConfig',room:'.roomCode',hall:'[data-a=create]'}
const club={kind:'gobang',create:'club.create',make:'make',room:'.roomNumber',hall:'.posters'}

session(async({make,url})=>{
 const failed=[]
 async function check(title,fn){
  const pages=[]
  try{
   await fn(async()=>{const p=await make();pages.push(p);return p})
   console.log('PASS',title)
  }catch(e){failed.push(title);console.error('FAIL',title,e.message.slice(0,260))}
  finally{for(const p of pages)await p.context().close()}
 }
 async function setup(p,k){
  if(k===classic){
   await p.goto(url+'/xiangqi')
   await p.locator('#nickname').fill('松')
   await p.locator('#intro .gold').click()
   await act(p,'create')
  }else{
   await p.goto(url+'/?game='+k.kind)
   await p.locator('#nameForm input').fill('云')
   await p.locator('#nameForm button[type=submit]').click()
  }
  await show(p,'[data-a='+k.make+']')
 }
 async function lobby(p,k,expected){
  await show(p,k.hall)
  await show(p,'[data-a=resume]',3500)
  assert.equal(new URL(p.url()).search,'')
  const text=await p.locator('[data-a=resume]').innerText()
  assert.ok(text.replace(/\s/g,'').includes(expected))
 }
 async function joinOriginal(p,k,original){
  await act(p,'resume')
  await show(p,k.room)
  assert.equal(code(p),original)
 }
 async function createOwn(p,k,watch=false){
  await setup(p,k)
  if(watch){
   if(k===classic){
    await act(p,'roomOptions')
    await p.locator('#allowWatch').check()
    await p.locator('#extraForm button[type=submit]').click()
   }else{
    await p.locator('[data-a=configTab][data-v=more]').click()
    await p.locator('[data-field=watch]').check()
   }
  }
  await act(p,k.make);await show(p,k.room)
  return code(p)
 }
 for(const k of [classic,club]){
  await check(k.kind+' · 已落库的创建响应丢失后找回同一间房',async open=>{
   const p=await open()
   await setup(p,k)
   let original,count=0
   await p.route('**/api',async r=>{
    if(op(r)!==k.create)return r.continue()
    count++
    const reply=await r.fetch()
    original=(await reply.json()).room.code
    await r.abort('failed')
   })
   await act(p,k.make)
   await show(p,k.room,4000)
   assert.equal(code(p),original)
   assert.equal(count,1)
   await p.reload();await show(p,k.room)
   assert.equal(code(p),original)
  })
  await check(k.kind+' · 创建期间已返回，迟到的成功响应只恢复大厅入口',async open=>{
   const p=await open(),sent=gate(),release=gate(),returned=gate()
   await setup(p,k)
   let original
   await p.route('**/api',async r=>{
    if(op(r)!==k.create)return r.continue()
    sent.open();await release.wait
    const reply=await r.fetch()
    original=(await reply.json()).room.code
    await r.fulfill({response:reply}).catch(()=>{})
    returned.open()
   })
   try{
    await act(p,k.make);await sent.wait
    if(p.viewportSize().width<650){
     await p.evaluate(()=>window.scrollTo(0,document.documentElement.scrollHeight))
     const back=p.locator('#head [data-a=back]')
     const box=await back.boundingBox()
     assert.ok(box&&box.y>=0&&box.y+box.height<=p.viewportSize().height,'创建中滚动到底部仍可返回')
     await back.click({trial:true,timeout:1800})
    }
    await act(p,'back');await show(p,k.hall)
   }finally{release.open()}
   await returned.wait
   await lobby(p,k,original)
   assert.equal(await p.locator(k.room).count(),0)
   await joinOriginal(p,k,original)
  })
  await check(k.kind+' · 退出观战后恢复自己的房间入口',async open=>{
   const p=await open(),other=await open()
   const own=await createOwn(p,k),viewed=await createOwn(other,k,true)
   await p.goto(other.url()+'&watch=1')
   await show(p,k.room);assert.equal(code(p),viewed)
   await act(p,k===classic?'back':'leave')
   await lobby(p,k,own)
   await joinOriginal(p,k,own)
   assert.equal(code(other),viewed)
  })
 }
 for(const k of [classic,club]){
  await check(k.kind+' · 开房和首次查房回包都丢失，重新联网后仅恢复入口',async open=>{
   const p=await open()
   await setup(p,k)
   let original,offline=false,writes=0
   await p.route('**/api',async r=>{
    if(op(r)===k.create){
     writes++
     original=(await (await r.fetch()).json()).room.code
     offline=true
     return r.abort('failed')
    }
    if(offline&&['who','club.home'].includes(op(r)))return r.abort('failed')
    await r.continue()
   })
   await act(p,k.make)
   await show(p,'[data-a=checkRoom]')
   assert.equal(new URL(p.url()).search,'')
   await p.context().setOffline(true)
   offline=false
   await p.context().setOffline(false)
   await lobby(p,k,original);await joinOriginal(p,k,original)
   assert.equal(writes,1)
  })
  await check(k.kind+' · 离开创建页后又打开新设置，旧回包不覆盖新界面',async open=>{
   const p=await open(),sent=gate(),release=gate(),returned=gate()
   await setup(p,k)
   let original
   await p.route('**/api',async r=>{
    if(op(r)!==k.create)return r.continue()
    sent.open();await release.wait
    const reply=await r.fetch()
    original=(await reply.json()).room.code
    await r.fulfill({response:reply}).catch(()=>{})
    returned.open()
   })
   try{
    await act(p,k.make);await sent.wait;await act(p,'back')
    await show(p,k.hall)
    if(k===classic)await act(p,'create')
    else await p.locator('[data-a=choose][data-v=chess]').click()
    await show(p,'[data-a='+k.make+']')
   }finally{release.open()}
   await returned.wait
   await p.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))))
   assert.equal(await p.locator(k.room).count(),0)
   await show(p,'[data-a='+k.make+']')
   if(k===club)assert.equal(new URL(p.url()).searchParams.get('game'),'chess')
   await act(p,'back')
   await lobby(p,k,original)
   await joinOriginal(p,k,original)
  })
  await check(k.kind+' · 观战房被解散时找回跨棋种的原房，恢复后可正常解散',async open=>{
   const p=await open(),other=await open(),home=k===classic?club:classic
   const own=await createOwn(p,home)
   await createOwn(other,k,true)
   await p.goto(other.url()+'&watch=1')
   await show(p,k.room)
   if(home===classic)assert.equal(await p.evaluate(()=>sessionStorage.getItem('room')),own)
   await act(other,k===classic?'back':'leave');await act(other,'ok')
   await lobby(p,k,own)
   await joinOriginal(p,home,own)
   await act(p,home===classic?'back':'leave');await act(p,'ok')
   await show(p,home.hall)
   assert.equal(await p.locator('[data-a=resume]').count(),0)
  })
 }
 for(const k of [classic,club]){
  await check(k.kind+' · 另一标签页先开房，冲突时只显示已存在的入口',async open=>{
   const p=await open()
   await setup(p,k)
   const twin=await p.context().newPage()
   twin.setDefaultTimeout(7000)
   await twin.goto(url+(k===classic?'/xiangqi?setup=1':'/?game='+k.kind))
   await act(twin,k.make);await show(twin,k.room)
   const original=code(twin)
   await act(p,k.make)
   await lobby(p,k,original)
   assert.equal(await p.locator(k.room).count(),0)
   await joinOriginal(p,k,original)
  })
 }
 await check('象棋 · 暂离实战后从大厅观战，退出仍可继续本局',async open=>{
  const h=await open(),p=await open(),other=await open()
  const own=await createOwn(h,classic),target=await createOwn(other,classic,true)
  await p.goto(h.url())
  await p.locator('#nickname').fill('客')
  await p.locator('#intro .gold').click()
  await show(p,'[data-a=ready]:enabled')
  await act(p,'ready')
  await show(h,'.rdy.ok')
  await act(h,'ready')
  await show(p,'.playcol .player')
  await act(p,'back');await act(p,'ok')
  await lobby(p,classic,own)
  await act(p,'join')
  await p.locator('#inviteCode').fill(target)
  await p.locator('#joinForm button[type=submit]').click()
  await show(p,'.roomCode')
  assert.equal(code(p),target)
  assert.equal(await p.evaluate(()=>sessionStorage.getItem('room')),own)
  await act(p,'back')
  await lobby(p,classic,own);await joinOriginal(p,classic,own)
  await show(p,'.playcol .player')
  await act(h,'draw');await act(p,'accept')
  await show(h,'.result')
 })
 await check('象棋 · 观战时自己的房间已解散，不留过期入口',async open=>{
  const h=await open(),p=await open(),other=await open()
  await createOwn(h,classic);await createOwn(other,classic,true)
  await p.goto(h.url())
  await p.locator('#nickname').fill('客')
  await p.locator('#intro .gold').click()
  await show(p,'.roomCode')
  await p.goto(other.url()+'&watch=1')
  await show(p,'.roomCode')
  await act(h,'back');await act(h,'ok');await show(h,classic.hall)
  const checked=p.waitForResponse(r=>r.url()===url+'/api'&&r.request().postDataJSON()?.op==='who')
  await act(p,'back');await show(p,classic.hall)
  assert.equal((await (await checked).json()).active,'')
  await p.waitForFunction(()=>!sessionStorage.getItem('room'))
  assert.equal(await p.locator('[data-a=resume]').count(),0)
 })
 assert.deepEqual(failed,[])
}).catch(e=>{console.error(e);process.exitCode=1})
