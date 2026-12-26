// Standalone bootstrap. The server embeds this single function and a map of
// public, immutable byte ranges. It never requests room or identity data.
export function arrive(prefix,parts,cssBytes){
 const by=id=>document.getElementById(id)
 const root=by('arrival'),meter=by('entryMeter'),note=by('entryNote'),retry=by('entryRetry')
 const query=new URLSearchParams(location.search)
 const start=document.querySelectorAll('#entryChoices button')
 if(query.has('room')||query.has('review')||query.has('history')){
  by('entryChoices').hidden=true
  by('entryTarget').textContent=query.has('room')?'正在连接房间':query.has('review')?'正在打开棋谱':'正在打开历史记录'
 }else{
  for(const button of start){
   button.setAttribute('aria-pressed',String(query.get('game')===button.value))
   button.onclick=()=>{
    for(const choice of start)choice.setAttribute('aria-pressed',String(choice===button))
    history.replaceState(null,'','/?game='+button.value)
    by('entryTarget').textContent='即将打开'+button.textContent
   }
  }
 }
 const size=parts.reduce((sum,p)=>sum+p[1],0)
 const body=new Uint8Array(size)
 const received=new Set()
 let busy=false,finished=false,refresh=false
 let receivedSize=0,local
 function openFiles(){
  return new Promise((resolve,reject)=>{
   const q=indexedDB.open('qishi-public-files',1)
   q.onupgradeneeded=()=>q.result.createObjectStore('client')
   q.onerror=q.onblocked=()=>reject(Error())
   q.onsuccess=()=>{q.result.onversionchange=()=>q.result.close();resolve(q.result)}
  })
 }
 function files(op,...args){
  return new Promise((resolve,reject)=>{
   const read=op==='get'||op==='getAllKeys'
   const tx=local.transaction('client',read?'readonly':'readwrite')
   const req=tx.objectStore('client')[op](...args)
   req.onsuccess=()=>resolve(req.result)
   tx.onabort=req.onerror=()=>reject(Error())
  })
 }
 function paint(text){
  meter.value=receivedSize/size
  note.textContent=text||'棋桌载入中　'+Math.round(meter.value*100)+'%'
 }
 const sleep=ms=>new Promise(r=>setTimeout(r,ms))
 async function read(i){
  const [name,length]=parts[i]
  const url=prefix+name
  const keep=data=>{
   body.set(data,parts.slice(0,i).reduce((s,p)=>s+p[1],0))
   received.add(i)
   receivedSize+=length
   paint()
  }
  // A damaged persistent entry must not make every subsequent visit fail.
  // Local http:// LAN contexts may lack subtle, so use the browser cache
  // there and let the existing content policy validate the assembled code.
  const valid=async data=>{
   if(!(data instanceof Uint8Array)||data.length!==length)return false
   if(!window.crypto?.subtle)return true
   const digest=await crypto.subtle.digest('SHA-256',data)
   return Array.from(new Uint8Array(digest,0,16),v=>v.toString(16).padStart(2,'0')).join('')===name
  }
  if(local){
   try{
    const hit=await files('get',name)
    if(await valid(hit)){keep(hit);return}
    if(hit)await files('delete',name)
   }catch{}
  }
  let attempts=0
  while(!received.has(i)){
   const controller=new AbortController()
   let timeout
   function deadline(){
    clearTimeout(timeout)
    timeout=setTimeout(()=>controller.abort(),27000)
   }
   try{
    deadline()
    const res=await fetch(url,{signal:controller.signal,priority:'high',cache:attempts?'reload':'force-cache'})
    if(res.status===404){refresh=true;throw Error()}
    if(!res.ok)throw Error()
    const data=new Uint8Array(length)
    let offset=0
    if(res.body?.getReader){
     const reader=res.body.getReader()
     for(;;){
      const part=await reader.read()
      if(part.done)break
      deadline()
      data.set(part.value,offset)
      offset+=part.value.length
     }
    }else{
     const bytes=new Uint8Array(await res.arrayBuffer())
     data.set(bytes);offset=bytes.length
    }
    if(offset!==length||!await valid(data))throw Error()
    keep(data)
    if(local)files('put',data,name).catch(()=>{})
   }catch{
    if(refresh||++attempts>2||!navigator.onLine)throw Error()
    paint('网络较慢，正在重试　'+Math.round(receivedSize*100/size)+'%')
    await sleep(attempts*420)
   }finally{clearTimeout(timeout)}
  }
 }
 function failed(){
  if(!root.isConnected)return
  busy=false
  retry.hidden=false
  paint(refresh?'棋室已更新，请重新载入':'网络连接中断，已保留载入进度')
 }
 async function load(){
  if(busy||finished)return
  if(refresh){location.reload();return}
  busy=true
  retry.hidden=true
  paint()
  if(local===undefined){
   local=null
   try{
    // Private browsing may disable persistent storage. The HTTP cache and
    // this page's completed parts are sufficient in that case.
    if(window.indexedDB&&window.crypto?.subtle)local=await Promise.race([openFiles(),sleep(750).then(()=>null)])
   }catch{}
  }
  const pending=parts.map((_,i)=>i).filter(i=>!received.has(i))
  async function lane(){
   while(pending.length&&!refresh)await read(pending.shift())
  }
  await Promise.allSettled(Array.from({length:Math.min(6,pending.length)},lane))
  if(receivedSize!==size){failed();return}
  try{
   const decoder=new TextDecoder('utf-8',{fatal:true})
   const style=document.createElement('style'),script=document.createElement('script')
   style.textContent=decoder.decode(body.subarray(0,cssBytes))
   script.type='module'
   script.textContent=decoder.decode(body.subarray(cssBytes))
   script.onerror=()=>{finished=false;refresh=true;failed()}
   document.head.append(style,script)
   finished=true
   paint('棋桌已就绪')
   if(local){
    const live=new Set(parts.map(([id])=>id))
    files('getAllKeys').then(keys=>Promise.all(keys.filter(id=>!live.has(id)).map(id=>files('delete',id)))).catch(()=>{}).finally(()=>local.close())
   }
  }catch{refresh=true;failed()}
 }
 retry.onclick=load
 window.addEventListener('online',()=>{if(!finished&&root.isConnected)load()})
 load().catch(failed)
}
