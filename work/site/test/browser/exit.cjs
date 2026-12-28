// node test/browser/exit.cjs  |  WK=1 node test/browser/exit.cjs
const assert=require('node:assert/strict')
const session=require('./session.cjs')
const visible=(p,s,timeout)=>p.locator(s).first().waitFor({state:'visible',timeout})
const act=(p,a)=>p.locator('[data-a="'+a+'"]').first().click()
const op=r=>r.postDataJSON()?.op
const hold=()=>{let release;const barrier=new Promise(ok=>release=ok);return {barrier,release}}

session(async({make,url})=>{
 const h=await make(),g=await make(true),w=await make()
 let leaves=0
 h.on('request',r=>{if(r.url()===url+'/api'&&op(r)==='leave')leaves++})
 async function open(p,name,query=''){
  await p.goto(url+'/xiangqi'+query,{waitUntil:'domcontentloaded'})
  if(!await p.evaluate(()=>localStorage.getItem('chess_name'))){
   await p.locator('#nickname').fill(name)
   await p.locator('#intro .gold').click()
  }
  await visible(p,query?'.roomCode':'[data-a=create]')
 }
 const hall=async p=>{
  await visible(p,'body[data-page=lobby] [data-a=create]',3300)
  assert.equal(new URL(p.url()).search,'')
  assert.equal(await p.evaluate(()=>sessionStorage.getItem('room')),null)
  assert.equal(await p.locator('[data-a=resume]').count(),0)
 }
 async function create(side='red',watch=false){
  await act(h,'create')
  await h.locator('[data-v="hostSide.'+side+'"]').click()
  if(watch){
   await act(h,'roomOptions')
   await h.locator('#allowWatch').check()
   await h.locator('#extraForm [type=submit]').click()
  }
  await act(h,'submitConfig')
  await visible(h,'.roomCode')
  return new URL(h.url()).search
 }
 async function exit(p){
  await act(p,'back')
  await p.getByRole('button',{name:'确定',exact:true}).click()
 }
 await open(h,'松')
 const first=await create('red',true)
 assert.ok(await h.locator('.roomExit').evaluate(el=>parseFloat(getComputedStyle(el).fontSize)>11))
 if(process.env.QA_CAPTURE)await h.screenshot({path:process.env.QA_CAPTURE+(process.env.WK?'/wk':'/chrome')+'-exit.jpg',scale:'css',quality:91})
 assert.equal(await h.locator('.qrcode').isVisible(),false)
 assert.equal(await h.locator('[data-a=copyLink]').isVisible(),false)
 await visible(h,'.localOnly')
 await open(g,'竹',first)
 await visible(h,'[data-a=ready]:enabled')
 const ready=hold(),sent=hold()
 await h.route('**/api',async r=>{
  if(op(r.request())==='ready'){sent.release();await ready.barrier}
  await r.continue()
 })
 await act(h,'ready');await sent.barrier
 await exit(h)
 const status=await h.locator('[role=dialog]').textContent({timeout:350}).catch(()=>'')
 ready.release()
 await hall(h)
 console.log('准备请求延迟后，确认时有进度',/正在|等待/.test(status),'退出请求数',leaves)
 assert.equal(leaves,1,'准备请求进行中确认退出被忽略')
 assert.match(status,/正在|等待/)
 await hall(g);await h.unrouteAll()
 console.log('PASS 准备中确认退出')
 for(const side of ['black','random','red']){
  const query=await create(side)
  assert.equal(await h.locator('[data-a=back]').innerText(),'解散房间')
  await act(h,'back');await h.getByRole('button',{name:'取消'}).click()
  assert.equal(new URL(h.url()).search,query)
  await exit(h);await hall(h)
  await h.reload();await hall(h)
  await g.goto(url+'/xiangqi'+query)
  await hall(g)
  assert.match(await g.locator('#notice').innerText(),/不存在|过期/)
 }
 console.log('PASS 三种执方、取消、解散、刷新、失效邀请和重开')
 const query=await create()
 await open(g,'竹',query)
 await open(w,'梅',query+'&watch=1')
 await visible(h,'[data-a=ready]:enabled')
 await exit(g);await hall(g);await visible(h,'[data-a=ready]:disabled')
 await open(g,'竹',query)
 await exit(h);await Promise.all([h,g,w].map(hall))
 console.log('PASS 棋友退出后再次入座，房主解散同步棋友与观战者')
 // Race long-poll closure against the leave reply in both orders. A delayed reply
 // must not clear a newly created game's URL or session storage.
 for(const first of ['wait','leave','lost']){
  const delayed=hold(),blocked=hold(),returned=hold()
  let intercepted=false
  await h.route('**/api',async r=>{
   const kind=op(r.request())
   if(kind!=='leave'&&kind!=='wait')return r.continue()
   const response=await r.fetch()
   if(first==='lost'&&kind==='leave')return r.abort()
   if(!intercepted&&((first==='wait'&&kind==='leave')||
      (first!=='wait'&&kind==='wait'&&(await response.json()).closed))){
    intercepted=true;blocked.release()
    await delayed.barrier
    await r.fulfill({response}).catch(()=>{})
    returned.release();return
   }
   await r.fulfill({response}).catch(()=>{})
  })
  const old=await create()
  const count=leaves
  await exit(h);await hall(h)
  assert.equal(leaves,count+1)
  const query=await create()
  assert.notEqual(query,old)
  await Promise.race([blocked.barrier,new Promise((_,err)=>setTimeout(()=>err(Error('未覆盖目标响应顺序 '+first)),3000).unref())])
  delayed.release()
  await returned.barrier
  assert.equal(new URL(h.url()).search,query)
  assert.equal(await h.evaluate(()=>sessionStorage.getItem('room')),query.slice(6))
  await h.unrouteAll();await exit(h);await hall(h)
  console.log('PASS 响应顺序及新房隔离',first)
 }
 const slow=hold()
 await h.route('**/api',async r=>{
  if(op(r.request())==='leave')await slow.barrier
  await r.continue()
 })
 await create()
 const count=leaves
 await act(h,'back')
 await h.locator('[data-a=ok]').dblclick()
 await visible(h,'[data-a=ok]:disabled')
 await h.keyboard.press('Escape')
 await h.getByText('正在核实房间状态…',{exact:true}).waitFor()
 if(process.env.QA_CAPTURE)await h.screenshot({path:process.env.QA_CAPTURE+(process.env.WK?'/wk':'/chrome')+'-exit-progress.jpg',scale:'css',quality:91})
 assert.equal(leaves,count+1)
 slow.release()
 await hall(h);await h.unrouteAll()
 console.log('PASS 慢网、重复确认、三秒核实')
 const saved=await create()
 await h.route('**/api',async r=>['sync','leave','wait'].includes(op(r.request()))?r.abort():r.continue())
 await exit(h)
 await h.getByText(/暂时无法确认是否退出/).waitFor()
 assert.equal(new URL(h.url()).search,saved)
 await h.unrouteAll()
 await h.getByRole('button',{name:'重试'}).click()
 await hall(h)
 console.log('PASS 网络异常保留房号，网络恢复后重试')
 const live=await create()
 await open(g,'竹',live)
 await act(g,'ready');await visible(h,'.rdy.ok')
 const start=hold(),signal=hold()
 await h.route('**/api',async r=>{
  if(op(r.request())==='ready'){signal.release();await start.barrier}
  await r.continue()
 })
 const before=leaves
 await act(h,'ready');await signal.barrier;await exit(h)
 start.release()
 await visible(h,'.playcol .player')
 await visible(g,'.playcol .player')
 assert.equal(leaves,before)
 assert.match(await h.locator('#notice').innerText(),/对局已开始/)
 await act(h,'back');await h.getByText('暂离棋盘',{exact:true}).waitFor()
 await h.getByRole('button',{name:'暂离',exact:true}).click()
 await visible(h,'[data-a=resume]')
 await act(h,'resume');await visible(h,'.playcol .player')
 await act(h,'draw');await visible(g,'[data-a=accept]');await act(g,'accept');await visible(h,'.result')
 console.log('PASS 确认后已经开局，停止退出，可暂离返回及正常和棋')
 await h.goto(url+'/xiangqi');await visible(h,'[data-a=create]')
 await h.locator('.clubBack').click()
 await visible(h,'[data-a=choose]')
 assert.equal(await h.locator('[data-a=choose]').count(),8)
}).catch(e=>{console.error(e);process.exitCode=1})
