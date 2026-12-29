// Real players and fresh rooms on a temporary server. Delay only selected replies.
const assert=require('node:assert/strict')
const {randomBytes}=require('node:crypto')
const session=require('./session.cjs')
const see=(p,s,timeout)=>p.locator(s).first().waitFor({state:'visible',timeout})
const tap=(p,k)=>p.locator('[data-a="'+k+'"]').first().click()
const op=r=>r.request().postDataJSON()?.op
const code=p=>new URL(p.url()).searchParams.get('room')
const frame=p=>p.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>ok()))))
const keys=p=>p.evaluate(()=>localStorage.getItem('chess_token'))
function gate(){
 let open
 const wait=new Promise((yes,no)=>{
  const timer=setTimeout(()=>no(Error('等待网络事件超时')),22000).unref()
  open=()=>{clearTimeout(timer);yes()}
 })
 wait.catch(()=>{})
 return {open,wait}
}
const kinds=process.argv.slice(2)
async function run(kind){
 await session(async({make,url})=>{
  const failed=[]
  const x=kind==='xiangqi',base=url+(x?'/xiangqi':'/'),pre=x?'':'club.'
  const lobby=x?'[data-a=create]':'.posters',waiting=x?'.roomCode':'.roomNumber',save=x?'submitConfig':'make'
  const playing=x?'.playcol .player':'#stage[data-status=playing]',leave=x?'back':'leave'
  async function check(label,fn){
   const contexts=[]
   const newPage=async()=>{
    const p=await make()
    contexts.push(p.context())
    return p
   }
   try{await fn(newPage);console.log('PASS',kind,'·',label)}
   catch(e){failed.push([kind,label]);console.error('FAIL',kind,label,e.stack.slice(0,450))}
   finally{for(const c of contexts)await c.close()}
  }
  async function call(id,op,data={},status=200){
   const result=await fetch(url+'/api',{method:'POST',headers:{'X-Player':id,'Content-Type':'application/json'},body:JSON.stringify({op:pre+op,...data})})
   const json=await result.json()
   assert.equal(result.status,status,op+' '+(json.error||''))
   return json
  }
  async function settings(p,open){
   if(x){
    await tap(p,'roomOptions')
    await p.locator('#allowWatch').setChecked(open)
    await p.locator('#extraForm button[type=submit]').click()
   }else{
    await p.locator('[data-a=configTab][data-v=more]').click()
    await p.locator('[data-field=watch]').setChecked(open)
   }
  }
  async function host(p,open=false){
   await p.goto(x?base:base+'?game='+kind)
   if(x){
    await p.locator('#nickname').fill('青山');await p.locator('#intro .gold').click();await tap(p,'create')
   }else{
    await p.locator('#nameForm input').fill('青山');await p.locator('#nameForm [type=submit]').click()
   }
   if(open)await settings(p,true)
   await tap(p,save);await see(p,waiting)
   const id=await keys(p),number=code(p)
   return {id,number,read:async()=>(await call(id,'sync',{code:number})).room}
  }
  async function guest(p,link){
   await p.goto(link)
   if(!await p.evaluate(()=>localStorage.getItem('chess_name'))){
    await p.locator(x?'#nickname':'#nameForm input').fill('同名')
    await p.locator(x?'#intro .gold':'#nameForm [type=submit]').click()
   }
   await see(p,waiting)
   return keys(p)
  }
  async function quit(p){
   await tap(p,leave)
   if(x)await tap(p,'ok')
  }
  async function begin(h,read,other){
   await tap(h,'ready')
   const state=r=>x?r.red.ready:r.players[0].ready
   let r=await read()
   for(let i=0;i<40&&!state(r);i++){await frame(h);r=await read()}
   assert.ok(state(r))
   await call(other,'ready',{code:r.code,rev:r.rev})
   await see(h,playing)
  }
  await check('修改房间时另一窗口关闭了观战，旧设置不能重新打开',async fresh=>{
   const h=await fresh(),{number,read}=await host(h,true)
   const second=await h.context().newPage()
   second.setDefaultTimeout(9000)
   await second.goto(h.url());await see(second,waiting);await tap(h,'edit');await tap(second,'edit')
   const changed=h.waitForResponse(async r=>r.url()===url+'/api'&&op(r)===pre+'wait'&&(await r.json().catch(()=>null))?.room?.cfg.watch===false)
   await settings(second,false);await tap(second,save);await see(second,waiting)
   await changed;await frame(h)
   if(await h.locator('[data-a='+save+']').isVisible())await tap(h,save)
   await h.locator('[data-a='+save+']:disabled').waitFor({state:'detached'})
   await frame(h)
   assert.equal((await read()).cfg.watch,false)
   await call(randomBytes(32).toString('hex'),x?'spectate':'join',{code:number,name:'客',watch:true},403)
   if(await h.locator('[data-a=edit]').isVisible())await tap(h,'edit')
   await tap(h,save);await see(h,waiting)
   assert.equal((await read()).cfg.watch,false)
  })
  await check('确认移出前换成同名棋友，不误踢、不封禁',async fresh=>{
   const h=await fresh(),g=await fresh(),{number,read}=await host(h)
   await guest(g,h.url());await see(h,'[data-a=kick]');await tap(h,'kick')
   await quit(g);await see(g,lobby)
   await h.locator('[data-a=kick]').first().waitFor({state:'detached'})
   const n=await fresh(),id=await guest(n,h.url())
   await see(h,'[data-a=kick]')
   if(await h.locator('[data-a=ok]').first().isVisible())await tap(h,'ok')
   await frame(h)
   assert.ok(x?(await read()).black:(await read()).players[1])
   await quit(n);await see(n,lobby)
   await guest(n,h.url())
   assert.equal(code(n),number)
   assert.equal(await keys(n),id)
  })
  await check('退出已写入但回复和长轮询都未到，刷新不会重新入座',async fresh=>{
   const h=await fresh(),g=await fresh(),{number,read}=await host(h)
   const committed=gate(),release=gate()
   let leaving=false,writes=0
   await g.route('**/api',async route=>{
    const name=op(route)
    if(name===pre+'join'){writes++;return route.continue()}
    if(![pre+'leave',pre+'wait'].includes(name))return route.continue()
    const res=await route.fetch().catch(()=>null)
    if(name===pre+'leave'&&res&&(await res.json()).left){leaving=true;committed.open()}
    if(name===pre+'leave'||res&&(await res.json()).closed)await release.wait
    if(res)await route.fulfill({response:res}).catch(()=>{})
   })
   await guest(g,h.url())
   try{
    await quit(g);await committed.wait
    assert.ok(leaving)
    await g.reload({waitUntil:'domcontentloaded'})
    await see(g,lobby+','+waiting)
    assert.equal(writes,1)
    assert.equal(code(g),null)
    assert.equal((await g.locator('[data-a=resume]').count()),0)
    assert.equal(x?(await read()).black:(await read()).players[1],null)
   }finally{release.open()}
   await guest(g,base+'?room='+number)
   assert.equal(writes,2)
  })
  await check('同一棋友在另一页退出再入座，较早的退出请求到达后不能踢掉新座位',async fresh=>{
   const h=await fresh(),g=await fresh(),{number,read}=await host(h)
   const hold=gate(),release=gate(),done=gate()
   let status
   await g.route('**/api',async r=>{
    if(op(r)!==pre+'leave')return r.continue()
    hold.open();await release.wait
    const resp=await r.fetch()
    status=resp.status();done.open()
    await r.fulfill({response:resp}).catch(()=>{})
   })
   await guest(g,h.url())
   const t=await g.context().newPage();t.setDefaultTimeout(7500)
   try{
    await guest(t,h.url());await quit(g);await hold.wait
    await quit(t);await see(t,lobby)
    await guest(t,h.url())
   }finally{release.open()}
   await done.wait
   assert.equal(status,409)
   assert.equal(code(t),number)
   assert.ok(x?(await read()).black:(await read()).players[1])
  })
  await check('迟到的复盘不能切走再战中的棋局，仍能正常收发对局操作',async fresh=>{
   const h=await fresh(),{number,read}=await host(h)
   const other=randomBytes(32).toString('hex')
   await call(other,'join',{code:number,name:'水'})
   await see(h,'[data-a=ready]:enabled')
   await begin(h,read,other)
   const send=async op=>call(other,op,{code:number,rev:(await read()).rev})
   await send('resign');await see(h,'[data-a=again]')
   const hold=gate(),release=gate(),done=gate()
   await h.route('**/api',async r=>{
    if(op(r)!==pre+'review')return r.continue()
    const res=await r.fetch()
    hold.open();await release.wait
    await r.fulfill({response:res}).catch(()=>{})
    done.open()
   })
   try{
    await tap(h,x?'review':'openReview')
    await hold.wait
    await tap(h,'again')
    await h.waitForFunction(()=>/已邀请对方|取消再战/.test(document.querySelector('[data-a=again]')?.innerText||''))
    await send('again')
    await see(h,waiting)
    await tap(h,'ready')
    await h.waitForFunction(()=>/取消准备/.test(document.querySelector('[data-a=ready]')?.innerText||''))
    await send('ready');await see(h,playing)
   }finally{release.open()}
   await done.wait;await frame(h)
   await send('draw')
   await see(h,'[data-a=accept]',3700)
   assert.equal(code(h),number)
   assert.equal(await h.locator('#analysis,#reviewBoard').count(),0)
   await tap(h,'accept')
   await see(h,'[data-a=again]')
   await tap(h,x?'review':'openReview')
   await see(h,x?'#analysis':'#reviewBoard')
  })
  if(x)await check('换边邀请后回大厅不会被对方单方面开启新局',async fresh=>{
   const h=await fresh(),{number,read}=await host(h)
   const other=randomBytes(32).toString('hex')
   await call(other,'join',{code:number,name:'水'})
   await see(h,'[data-a=ready]:enabled')
   await begin(h,read,other)
   await call(other,'resign',{code:number,rev:(await read()).rev})
   await tap(h,'again')
   await h.waitForFunction(()=>document.querySelector('[data-a=again]')?.innerText==='已邀请对方')
   await tap(h,'home');await see(h,lobby)
   const {room}=await call(other,'again',{code:number,rev:(await read()).rev})
   assert.equal(room.status,'ended')
   assert.deepEqual(room.again,['black'])
   assert.equal(await h.locator('[data-a=resume]').count(),0)
   await tap(h,'create');await see(h,'[data-a=submitConfig]')
  })
  if(x)for(const first of ['again','leave']){
   await check(first==='again'?'对方抢先接受再战时，返回大厅显示新局入口':'返回先到，迟到的换边请求不能恢复已撤销的邀请',async fresh=>{
    const h=await fresh(),{number,read}=await host(h),other=randomBytes(32).toString('hex')
    const send=async op=>call(other,op,{code:number,rev:(await read()).rev})
    await call(other,'join',{code:number,name:'云'})
    await see(h,'[data-a=ready]:enabled');await begin(h,read,other)
    const end=(await send('resign')).room
    await see(h,'[data-a=again]')
    const held=gate(),release=gate(),done=gate()
    let status
    await h.route('**/api',async route=>{
     if(op(route)!==(first==='again'?'leave':'again'))return route.continue()
     held.open();await release.wait
     const r=await route.fetch()
     status=r.status();await route.fulfill({response:r}).catch(()=>{});done.open()
    })
    try{
     await tap(h,'again')
     if(first==='again'){
      await h.waitForFunction(()=>document.querySelector('[data-a=again]')?.innerText==='已邀请对方')
      await tap(h,'home');await held.wait
      const {room}=await send('again')
      assert.notEqual(end.game,room.game)
     }else{
      await held.wait
      await tap(h,'home');await see(h,lobby)
     }
    }finally{release.open()}
    await done.wait;await see(h,lobby)
    assert.equal(status,409)
    if(first==='again'){
     await tap(h,'resume');await see(h,waiting)
     assert.equal(code(h),number)
     assert.equal((await read()).me,'black')
    }else{
     const {room}=await send('again')
     assert.equal(room.game,end.game)
     assert.equal(room.status,'ended')
     assert.deepEqual(room.again,['black'])
    }
   })
  }
  await check('离开历史记录恢复实战后，旧复盘回包不跳转，连续点两局只打开后选的一局',async fresh=>{
   const h=await fresh(),{number,read}=await host(h),other=randomBytes(32).toString('hex')
   const send=async op=>call(other,op,{code:number,rev:(await read()).rev})
   await call(other,'join',{code:number,name:'云'});await see(h,'[data-a=ready]:enabled')
   await begin(h,read,other)
   const old=(await send('resign')).room
   await tap(h,'again')
   await h.waitForFunction(()=>/已邀请对方|取消再战/.test(document.querySelector('[data-a=again]')?.innerText||''))
   const second=(await send('again')).room
   await see(h,waiting)
   await tap(h,'ready');await h.waitForFunction(()=>/取消准备/.test(document.querySelector('[data-a=ready]')?.innerText||''))
   await send('ready');await see(h,playing)
   const t=await h.context().newPage();t.setDefaultTimeout(9000)
   await t.goto(base);await see(t,'[data-a=resume]')
   async function delayOld(action){
    const entered=gate(),release=gate(),done=gate()
    const hold=async route=>{
     if(op(route)!==pre+'review'||route.request().postDataJSON().game!==old.game)return route.continue()
     const response=await route.fetch()
     entered.open();await release.wait
     await route.fulfill({response}).catch(()=>{});done.open()
    }
    await t.route('**/api',hold)
    try{
     await tap(t,'history')
     await t.locator('[data-a=review][data-v="'+old.game+'"]').click()
     await entered.wait
     await action()
    }finally{release.open()}
    await done.wait;await frame(t)
    await t.unroute('**/api',hold)
   }
   await delayOld(async()=>{
    await tap(t,'back');await tap(t,'resume');await see(t,playing)
   })
   await send('draw');await see(t,'[data-a=accept]')
   assert.equal(code(t),number)
   await tap(t,'accept');await see(t,'[data-a=again]')
   await tap(t,x?'home':'leave');await see(t,lobby)
   await delayOld(async()=>{
    await t.locator('[data-a=review][data-v="'+second.game+'"]').click()
    await see(t,x?'#analysis':'#reviewBoard')
   })
   assert.equal(new URL(t.url()).searchParams.get('review'),second.game)
  })
  if(['army','star'].includes(kind))await check('协议和棋后分析只给结果，不展示参考走法或终局试走',async fresh=>{
   const h=await fresh(),{number,read}=await host(h),other=randomBytes(32).toString('hex')
   await call(other,'join',{code:number,name:'静'})
   await see(h,'[data-a=ready]:enabled');await begin(h,read,other)
   await call(other,'draw',{code:number,rev:(await read()).rev})
   await tap(h,'accept');await tap(h,'openReview')
   await see(h,'.evaluation')
   await tap(h,'quick')
   await see(h,'.evaluation')
   assert.match(await h.locator('.evaluation').innerText(),/终局/)
   assert.equal(await h.locator('.pv,[data-a=tryPV],[data-a=sand]:enabled').count(),0)
  })
  assert.deepEqual(failed,[])
 })
}
;(async()=>{
 for(const kind of kinds.length?kinds:['xiangqi','gobang'])await run(kind)
})().catch(e=>{console.error(e);process.exitCode=1})
