// Both replay pages use the same protocol. Never request analysis for a live game.
export const blocked=engine=>['missing','failed'].includes(engine?.status)
export function analysisError(body,response){
 return Object.assign(Error(body.error||'请求失败'),{status:response.status,engine:body.engine,
  values:body.values,retryAfter:Number(body.retryAfter||response.headers.get('Retry-After'))})
}
function pause(ms,signal){
 return new Promise(resolve=>{
  function wake(){clearTimeout(timer);signal.removeEventListener('abort',wake);resolve()}
  const timer=setTimeout(wake,ms)
  if(signal.aborted)wake()
  else signal.addEventListener('abort',wake,{once:true})
 })
}
export async function withProgress(send,signal,notice,partial){
 while(!signal.aborted){
  try{return await send()}
  catch(e){
   if(signal.aborted)return
   if(e.values)partial?.(e.values)
   if(e.status!==429||!Number.isFinite(e.retryAfter)||e.retryAfter<=0)throw e
   const until=Date.now()+Math.ceil(e.retryAfter*1000)
   while(!signal.aborted&&Date.now()<until){
    const ms=until-Date.now()
    notice('进度已保留，'+Math.max(1,Math.ceil(ms/1000))+' 秒后自动继续')
    await pause(Math.min(ms,1000),signal)
   }
   if(!signal.aborted)notice('')
  }
 }
}

// A cache sweep restores completed plies after closing/reopening a long review.
// Missing positions are sent in small batches to keep cancellation responsive.
export async function runAnalysis({api,game,mode,plan,budget,signal,notice,accept,cacheOnly=false,sweep=true}){
 const pending=new Set(plan)
 const save=values=>{
  if(signal.aborted||!values)return
  for(const key of Object.keys(values))pending.delete(+key)
  if(Object.keys(values).length)accept(values)
 }
 const request=async([ply,...more],only)=>{
  const answer=await withProgress(()=>api('analysis',{game,mode,ply,more,cacheOnly:only},signal),signal,notice,save)
  save(answer?.values)
 }
 if(cacheOnly||sweep&&pending.size>budget){
  const all=[...pending]
  for(let i=0;i<all.length&&!signal.aborted;i+=64)await request(all.slice(i,i+64),true)
 }
 while(!cacheOnly&&!signal.aborted&&pending.size){
  const n=pending.size
  await request([...pending].slice(0,budget),false)
  if(!signal.aborted&&n===pending.size)throw Error('未收到新的分析结果，已保留进度。')
 }
}
