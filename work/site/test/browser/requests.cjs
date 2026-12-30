// Pause one real HTTP request or reply while the other browser keeps playing.
const tap=(p,a)=>p.locator('[data-a="'+a+'"]').first().click()
const see=(p,s,timeout)=>p.locator(s).first().waitFor({state:'visible',timeout})
const token=p=>p.evaluate(()=>localStorage.getItem('chess_token'))
const frame=p=>p.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>ok()))))
const number=p=>new URL(p.url()).searchParams.get('room')
function gate(){
 let open
 const wait=new Promise((yes,no)=>{
  const timer=setTimeout(()=>no(Error('等待网络事件超时')),18000).unref()
  open=()=>{clearTimeout(timer);yes()}
 })
 wait.catch(()=>{})
 return {open,wait}
}
async function hold(p,op,before=true){
 const hit=gate(),release=gate(),done=gate()
 let body,status
 await p.route('**/api',async r=>{
  if(body||r.request().postDataJSON()?.op!==op)return r.fallback()
  body=r.request().postDataJSON()
  const early=before?null:await r.fetch()
  hit.open();await release.wait
  const res=early||await r.fetch()
  status=res.status();await r.fulfill({response:res}).catch(()=>{})
  done.open()
 })
 return {hit:hit.wait,sent:hit.wait,get body(){return body},release:release.open,
  finish:async()=>{release.open();await done.wait;await frame(p);return status}}
}
module.exports={tap,see,token,frame,number,hold}
