// Exercise both entry points against an isolated service. Real room writes
// run on the service; interception below only controls network delivery.
const assert=require('node:assert/strict')
const session=require('./session.cjs')
const classic={kind:'xiangqi',path:'/xiangqi',make:'submitConfig',join:'join',hall:'[data-a=create]',room:'.roomCode',close:'back'}
const club={kind:'gobang',path:'/',make:'make',join:'club.join',hall:'.posters',room:'.roomNumber',close:'leave'}
const visible=(p,css,timeout)=>p.locator(css).first().waitFor({state:'visible',timeout})
const act=(p,a)=>p.locator('[data-a="'+a+'"]').first().click()
const choose=(p,k)=>k===classic?act(p,'create'):p.locator('[data-a=choose][data-v="'+k.kind+'"]').click()
const code=p=>new URL(p.url()).searchParams.get('room')
const op=r=>r.request().postDataJSON()?.op
const submit=p=>p.locator('#joinForm button[type=submit]').click()
function gate(){
 let open
 const wait=new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>reject(Error('未收到预期请求')),20000).unref()
  open=()=>{clearTimeout(timer);resolve()}
 })
 wait.catch(()=>{})
 return {wait,open}
}
session(async({make,url})=>{
 const failed=[]
 async function check(k,name,fn){
  const pages=[]
  async function fresh(){
   const p=await make()
   pages.push(p)
   return p
  }
  try{
   await fn(fresh)
   console.log('PASS',k.kind,'·',name)
  }catch(e){failed.push(k.kind+' '+name);console.error('FAIL',k.kind,name,e.message.slice(0,240))}
  finally{for(const p of pages)await p.context().close()}
 }
 async function host(p,k,locked=false){
  await p.goto(url+(k===classic?k.path:'/?game='+k.kind))
  if(k===classic){
   await p.locator('#nickname').fill('山')
   await p.locator('#intro .gold').click()
   await choose(p,k)
  }else{
   await p.locator('#nameForm input').fill('山')
   await p.locator('#nameForm button[type=submit]').click()
  }
  if(locked){
   if(k===classic){
    await act(p,'roomOptions')
    await p.locator('#lockOpt').check()
    await p.locator('#roomPass').fill('831695')
    await p.locator('#extraForm button[type=submit]').click()
   }else{
    await p.locator('[data-a=configTab][data-v=more]').click()
    await p.locator('[data-field=password]').check()
    await p.locator('[data-field=passwordValue]').fill('831695')
   }
  }
  await act(p,k.make)
  await visible(p,k.room)
  return code(p)
 }
 async function joinForm(p,k,number){
  await p.goto(url+k.path)
  if(k===classic){
   await p.locator('#nickname').fill('云')
   await p.locator('#intro .gold').click()
  }
  await act(p,'join')
  if(k!==classic){
   await p.locator('#nameForm input').fill('云')
   await p.locator('#nameForm button[type=submit]').click()
  }
  await p.locator('#joinForm input').first().fill(number)
 }
 async function lobby(p,k,number){
  await visible(p,k.hall,4500)
  await visible(p,'[data-a=resume]',4500)
  assert.ok((await p.locator('[data-a=resume]').innerText()).replace(/\s/g,'').includes(number))
  assert.equal(new URL(p.url()).search,'')
  assert.equal(await p.locator(k.room).count(),0)
 }
 async function returnTo(p,k,number){
  await act(p,'resume')
  await visible(p,k.room)
  assert.equal(code(p),number)
  await visible(p,'[data-a=ready]')
 }
 async function remove(h,k,kick){
  if(kick){
   await act(h,'kick');await act(h,'ok')
   await h.locator('[data-a=kick]').first().waitFor({state:'detached'})
  }else{
   await act(h,k.close);await act(h,'ok')
   await visible(h,k.hall)
  }
 }
 for(const k of [classic,club]){
  for(const kick of [false,true]){
   await check(k,(kick?'被移出':'房间解散')+'后在另一个大厅直接开房',async fresh=>{
    const h=await fresh(),p=await fresh(),number=await host(h,k)
    await joinForm(p,k,number);await submit(p);await visible(p,k.room)
    const t=await p.context().newPage()
    t.setDefaultTimeout(7500)
    await t.goto(url+k.path);await lobby(t,k,number)
    await remove(h,k,kick)
    await choose(t,k)
    await visible(t,'[data-a='+k.make+']',4000)
    assert.equal(await t.locator('[data-a=resume]').count(),0)
    await act(t,k.make);await visible(t,k.room)
    assert.notEqual(code(t),number)
   })
  }
  await check(k,'关闭弹窗后不跳转，已入座时只更新大厅入口',async fresh=>{
   const h=await fresh(),p=await fresh(),number=await host(h,k)
   await joinForm(p,k,number)
   const saved=gate(),release=gate(),returned=gate()
   await p.route('**/api',async r=>{
    if(op(r)!==k.join)return r.continue()
    const reply=await r.fetch()
    saved.open();await release.wait
    await r.fulfill({response:reply}).catch(()=>{});returned.open()
   })
   try{
    await submit(p);await saved.wait;await act(p,'close')
    await p.locator('#joinForm').waitFor({state:'detached'})
   }finally{release.open()}
   await returned.wait
   await lobby(p,k,number)
   await returnTo(p,k,number)
  })
  await check(k,'实际入座但回复丢失，仅查房一次即可继续',async fresh=>{
   const h=await fresh(),p=await fresh(),number=await host(h,k)
   await joinForm(p,k,number)
   let writes=0
   await p.route('**/api',async r=>{
    if(op(r)!==k.join)return r.continue()
    writes++
    await r.fetch()
    await r.abort('failed')
   })
   await submit(p)
   await visible(p,k.room,4500)
   assert.equal(code(p),number)
   assert.equal(writes,1)
   await visible(p,'[data-a=ready]')
  })
 }
 for(const k of [classic,club]){
  await check(k,'入座与首次核实都断网，恢复联网后回到原棋位',async fresh=>{
   const h=await fresh(),p=await fresh(),number=await host(h,k)
   await joinForm(p,k,number)
   let lost=false,writes=0
   await p.route('**/api',async r=>{
    if(op(r)===k.join){
     writes++
     await r.fetch()
     lost=true
     return r.abort('failed')
    }
    if(lost)return r.abort('failed')
    return r.continue()
   })
   await submit(p)
   await visible(p,'[data-a=checkRoom]',4500)
   assert.equal(await p.locator('#joinForm').count(),0)
   await p.context().setOffline(true);lost=false;await p.context().setOffline(false)
   await lobby(p,k,number);await returnTo(p,k,number)
   assert.equal(writes,1)
   assert.equal(await p.evaluate(()=>sessionStorage.getItem('chess_creating')),null)
  })
  await check(k,'另一页已经退座，旧入口只查状态、不重新入座',async fresh=>{
   const h=await fresh(),p=await fresh(),number=await host(h,k)
   await joinForm(p,k,number);await submit(p);await visible(p,k.room)
   const t=await p.context().newPage()
   t.setDefaultTimeout(7500)
   await t.goto(url+k.path);await lobby(t,k,number)
   let joins=0
   t.on('request',req=>{if(req.url()===url+'/api'&&req.postDataJSON()?.op===k.join)joins++})
   await act(p,k.close)
   if(k===classic)await act(p,'ok')
   await visible(p,k.hall)
   await act(t,'resume')
   await t.locator('[data-a=resume]').waitFor({state:'detached'})
   assert.equal(joins,0)
   await choose(t,k);await visible(t,'[data-a='+k.make+']')
   assert.equal(code(h),number)
  })
  await check(k,'密码错误时关闭并重新输入，旧错误不重新打开密码弹窗',async fresh=>{
   const h=await fresh(),p=await fresh(),number=await host(h,k,true)
   await joinForm(p,k,number)
   if(k!==classic){await submit(p);await visible(p,'#joinForm input[type=password]')}
   const bad=gate(),release=gate(),returned=gate()
   let status
   await p.route('**/api',async r=>{
    if(op(r)!==k.join)return r.continue()
    const reply=await r.fetch()
    status=reply.status()
    bad.open();await release.wait
    await r.fulfill({response:reply}).catch(()=>{});returned.open()
   })
   try{
    await p.locator('#joinForm input[type=password]').fill('1111')
    await submit(p);await bad.wait
    await p.keyboard.press('Escape')
    await p.locator('#joinForm').waitFor({state:'detached'})
    await act(p,'join')
    await p.locator('#joinForm input').first().fill('990077')
   }finally{release.open()}
   await returned.wait
   await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
   assert.equal(status,401)
   assert.equal(await p.locator('#joinForm input').first().inputValue(),'990077')
   assert.equal(await p.locator('[data-a=resume]').count(),0)
   assert.equal(await p.locator(k.room).count(),0)
  })
  await check(k,'关闭后旧请求不得跨棋种跳转',async fresh=>{
   const h=await fresh(),p=await fresh(),number=await host(h,k===classic?club:classic)
   await joinForm(p,k,number)
   const held=gate(),release=gate(),delivered=gate()
   await p.route('**/api',async r=>{
    if(op(r)!==(k===classic?'join':'club.find'))return r.continue()
    const reply=await r.fetch()
    held.open();await release.wait
    await r.fulfill({response:reply}).catch(()=>{});delivered.open()
   })
   try{
    await submit(p);await held.wait
    await p.locator(k===classic?'.shade':'.scrim').click({position:{x:5,y:5}})
    await p.locator('#joinForm').waitFor({state:'detached'})
    await choose(p,k);await visible(p,'[data-a='+k.make+']')
   }finally{release.open()}
   await delivered.wait
   await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
   assert.equal(await p.locator('[data-a='+k.make+']').count(),1)
   assert.equal(code(p),null)
   assert.equal(new URL(p.url()).pathname,k.path)
  })
 }
 await check(club,'查房期间关闭弹窗不再发入座请求',async fresh=>{
  const h=await fresh(),p=await fresh(),number=await host(h,club)
  await joinForm(p,club,number)
  let writes=0
  const lookup=gate(),release=gate(),returned=gate()
  await p.route('**/api',async r=>{
   if(op(r)===club.join)writes++
   if(op(r)!=='club.find')return r.continue()
   const reply=await r.fetch()
   lookup.open();await release.wait
   await r.fulfill({response:reply}).catch(()=>{});returned.open()
  })
  try{
   await submit(p);await lookup.wait;await act(p,'close')
   await p.locator('#joinForm').waitFor({state:'detached'})
  }finally{release.open()}
  await returned.wait
  await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
  await visible(p,club.hall)
  assert.equal(writes,0)
  assert.equal(await h.locator('[data-a=kick]').count(),0)
 })
 await check(club,'返回原房间的确认框出现后被移出，继续打开刚选的设置',async fresh=>{
  const h=await fresh(),p=await fresh(),number=await host(h,club)
  await joinForm(p,club,number);await submit(p);await visible(p,club.room)
  const t=await p.context().newPage()
  t.setDefaultTimeout(7500)
  await t.goto(url+'/');await lobby(t,club,number)
  await t.locator('[data-a=choose][data-v=chess]').click()
  await visible(t,'[data-a=ok]')
  await remove(h,club,true)
  await act(t,'ok')
  await visible(t,'[data-a=make]')
  assert.equal(new URL(t.url()).searchParams.get('game'),'chess')
 })
 for(const k of [classic,club]){
  await check(k,'上一次返回的查询迟到，新房入座入口仍然有效',async fresh=>{
   const h=await fresh(),next=await fresh(),p=await fresh()
   const old=await host(h,k),number=await host(next,k)
   await joinForm(p,k,old);await submit(p);await visible(p,k.room)
   const t=await p.context().newPage()
   t.setDefaultTimeout(7500)
   await t.goto(url+k.path);await lobby(t,k,old)
   await remove(h,k,true)
   const oldRead=gate(),oldRelease=gate(),joined=gate(),reply=gate()
   await t.route('**/api',async r=>{
    if(op(r)==='who'&&r.request().postDataJSON().resume===old){
     const res=await r.fetch()
     oldRead.open();await oldRelease.wait
     return r.fulfill({response:res}).catch(()=>{})
    }
    if(op(r)===k.join){
     const res=await r.fetch()
     joined.open();await reply.wait
     return r.fulfill({response:res}).catch(()=>{})
    }
    return r.continue()
   })
   try{
    await act(t,'resume');await oldRead.wait
    await act(t,'join')
    if(k===classic)await t.locator('[data-a=joinMode][data-v="0"]').click()
    await t.locator('#joinForm input').first().fill(number)
    await submit(t);await joined.wait;await act(t,'close')
    reply.open()
    await t.waitForFunction(()=>!sessionStorage.getItem('chess_creating'))
   }finally{oldRelease.open();reply.open()}
   await t.waitForFunction(n=>document.querySelector('[data-a=resume]')?.textContent.replace(/\s/g,'').includes(n),number,{timeout:4000})
   await lobby(t,k,number)
   await returnTo(t,k,number)
  })
 }
 assert.deepEqual(failed,[])
}).catch(e=>{console.error(e);process.exitCode=1})
