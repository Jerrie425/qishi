const session=require('./session.cjs')
const assert=require('node:assert/strict')
const visible=(p,s,timeout)=>p.locator(s).first().waitFor({state:'visible',timeout})
const act=(p,a)=>p.locator('[data-a="'+a+'"]').first().click()
const op=r=>r.request().postDataJSON()?.op
const hold=()=>{let release;const barrier=new Promise(ok=>release=ok);return {barrier,release}}
session(async({make,url})=>{
 const h=await make(),g=await make(true)
 async function join(p,addr,name){
  await p.goto(addr)
  if(!await p.evaluate(()=>localStorage.getItem('chess_name'))){
   await p.locator('#nameForm input').fill(name)
   await p.locator('#nameForm [type=submit]').click()
  }
 }
 async function setup(){
  await join(h,url+'/?game=gobang','松')
  await act(h,'make')
  await visible(h,'.roomNumber')
  await join(g,h.url(),'云')
  await visible(h,'[data-a=ready]:enabled')
  await visible(g,'[data-a=ready]:enabled')
 }
 for(const start of [false,true]){
  await setup()
  if(start){
   await act(g,'ready')
   await h.locator('.player[data-p="1"] .seatLabel small').filter({hasText:'已准备'}).waitFor({state:'attached'})
  }
  let count=0
  const sent=hold(),pending=hold()
  await h.route('**/api',async r=>{
   if(op(r)==='club.ready'){sent.release();await pending.barrier}
   if(op(r)==='club.leave')count++
   await r.continue()
  })
  await act(h,'ready');await sent.barrier
  await act(h,'leave')
  await act(h,'ok')
  const status=await h.locator('[role=dialog]').textContent({timeout:450}).catch(()=>'')
  pending.release()
  if(!start){
   await visible(h,'.posters')
   assert.equal(count,1,'等待准备时确认解散被忽略')
   assert.match(status,/正在|等待/)
   await visible(g,'.posters')
  }else{
   for(const page of [h,g])await visible(page,'#stage[data-status=playing]')
   assert.equal(count,0)
   assert.match(await h.locator('#notices').innerText(),/开局|开始/)
  }
  await h.unrouteAll()
 }
 console.log('PASS 七款共享房间在准备时确认离房，已开局时继续对局')
 const click=(p,i)=>p.locator('#liveBoard button.cell[data-i="'+i+'"]').click()
 // Corrupt the first intercepted delta. The guest must request the complete board.
 let repaired=0,damaged=0
 await g.route('**/api',async r=>{
  if(op(r)==='club.sync')repaired++
  if(op(r)!=='club.wait'||damaged)return r.continue()
  const response=await r.fetch()
  const json=await response.json()
  if(json.delta?.move?.p===0){damaged++;json.delta.length+=3}
  await r.fulfill({response,json}).catch(()=>{})
 })
 await click(h,112);await visible(g,'#liveBoard .recent[data-i="112"]')
 await click(g,111);await visible(h,'#liveBoard .recent[data-i="111"]')
 await click(h,113);await visible(g,'#liveBoard .recent[data-i="113"]')
 assert.equal(damaged,1);assert.ok(repaired>=1)
 await g.context().setOffline(true)
 await visible(g,'#offline:not(:empty)')
 await g.context().setOffline(false)
 await g.locator('#offline:empty').waitFor({state:'attached'})
 await click(g,110);await visible(h,'#liveBoard .recent[data-i="110"]')
 await g.reload();await visible(g,'#liveBoard .recent[data-i="110"]')
 await act(g,'undo');await act(h,'accept')
 await visible(h,'#liveBoard .recent[data-i="113"]');await visible(g,'#liveBoard .recent[data-i="113"]')
 console.log('PASS 错版增量、断网恢复、刷新、双方悔棋')
}).catch(e=>{console.error(e);process.exitCode=1})
