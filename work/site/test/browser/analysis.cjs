const assert=require('node:assert/strict')
const {DatabaseSync}=require('node:sqlite')
const {join}=require('node:path')
const session=require('./session.cjs')
const {insertGame,sample,prefill}=require('../fixtures.mjs')
const act=(p,a)=>p.locator('[data-a="'+a+'"]').first().click()
const visible=(p,sel)=>p.locator(sel).first().waitFor({state:'visible'})

async function exercise(bare){
 await session(async({make,url,dir})=>{
  const p=await make(),db=new DatabaseSync(join(dir,'xiangqi.db'))
  await p.goto(url)
  await visible(p,'[data-a=choose]')
  const who=await p.evaluate(()=>localStorage.getItem('chess_token'))
  const g=bare?sample('gobang',3):sample()
  insertGame(db,g,who)
  if(!bare)prefill(db,g)
  db.close()
  await p.goto(url+'/?review='+g.game)
  await visible(p,'#reviewBoard .board')
  if(bare){
   await visible(p,'.engineInfo')
   const msg=await p.locator('.engineInfo').innerText()
   assert.match(msg,/Rapfi.*未安装/)
   assert.doesNotMatch(msg,/重试/)
   assert.equal(await p.locator('[data-a=quick]').isVisible(),false)
   await act(p,'next')
   await act(p,'sand')
   await visible(p,'#sandBoard .board')
   await p.keyboard.press('Escape')
   const download=p.waitForEvent('download')
   await act(p,'export')
   assert.ok((await download).suggestedFilename().endsWith('.txt'))
   console.log('PASS 源码未装 Rapfi，回放、沙盘、导出正常')
   return
  }
  if(await p.locator('.engineInfo').count()){
   await visible(p,'.evaluation')
   return console.log('PASS 缺少 KataGo 仍展示缓存')
  }
  let count=0
  await p.route('**/api',async r=>{
   if(r.request().postDataJSON()?.op==='club.analysis'&&++count===2){
    return r.fulfill({status:429,headers:{'Retry-After':'2'},json:{error:'任务繁忙',retryAfter:2}})
   }
   return r.continue()
  })
  await act(p,'allAnalysis')
  await visible(p,'.analysisWait:not(:empty)')
  assert.match(await p.locator('[data-a=stopAnalysis]').innerText(),/64\/221/)
  await visible(p,'[data-a=allAnalysis]:disabled')
  assert.match(await p.locator('[data-a=allAnalysis]').innerText(),/221\/221/)
  assert.equal(count,5)
  console.log('PASS 浏览器模拟 429，保留 64 个局面，自动跑完 221 个局面')
 },{bare})
}
exercise(true).then(()=>exercise(false)).catch(e=>{console.error(e);process.exitCode=1})
