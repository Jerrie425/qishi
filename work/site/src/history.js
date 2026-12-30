// The client knows the user's calendar day, including DST transitions.
export function dayBounds(text){
 if(!text)return {}
 const [y,m,d]=text.split('-').map(Number)
 const from=new Date(y,m-1,d).getTime(),to=new Date(y,m-1,d+1).getTime()
 return Number.isFinite(from+to)?{from,to}:{}
}
export function pager({page,pages,total},classic=false){
 if(!total||classic&&pages===1)return ''
 const button=(n,label,off)=>`<button type="button" data-a="historyPage" class="${classic?'outline':'btn compact'}" data-v="${n}" ${off?'disabled':''}>${label}</button>`
 return `<nav class="pageNav" aria-label="历史记录分页">${pages>1?button(page-1,'上一页',page<=1):''}
  <span role="status">${classic?'':'共 '+total+' 局'}${pages>1?(classic?'':' · ')+page+' / '+pages+' 页':''}</span>
  ${pages>1?button(page+1,'下一页',page===pages):''}</nav>`
}

// Each screen gets its own pager. Discard stale results even when browsers
// cannot cancel a fetch that has already finished receiving its response.
export function recordsLoader(api,paint){
 let timer,request,page=1,anchor=null
 return function load({kind,q,date,outcome},target=1,delay=0){
  cancelReview()
  const rows=document.querySelector('#historyRows')
  if(!rows)return
  clearTimeout(timer);request?.abort()
  const c=request=new AbortController()
  const filters={kind,q,outcome,...dayBounds(date)}
  if(target==='keep'){target=page;if(page===1)anchor=null}
  else if(target==='reset'){anchor=null;target=1}
  rows.setAttribute('aria-busy','true')
  const execute=async()=>{
   if(c.signal.aborted||!rows.isConnected)return
   try{
    const data=await api('history',{...filters,page:target,anchor},c.signal)
    if(c.signal.aborted||!rows.isConnected)return
    anchor=data.anchor;page=data.page
    paint(rows,data)
    rows.scrollTop=0
   }catch{
    if(c.signal.aborted||!rows.isConnected)return
    rows.innerHTML=`<div class="empty"><p>暂时无法读取棋谱。</p><button type="button" class="btn outline" data-a="historyPage" data-v="${target}">重新读取</button></div>`
   }finally{
    if(request===c)rows.removeAttribute('aria-busy')
   }
  }
  if(delay)timer=setTimeout(execute,delay)
  else return execute()
 }
}

// A review may start from a result, a history row or a deep link. Navigation
// cancels it. Check ownership even if the transport cannot abort a late reply.
let opening
export function cancelReview(){
 opening?.abort()
 opening=null
}
export async function loadReview(api,game){
 cancelReview()
 const request=opening=new AbortController(),player=localStorage.getItem('chess_token')
 const current=()=>opening===request&&localStorage.getItem('chess_token')===player
 try{
  const data=await api('review',{game},request.signal)
  if(current())return data
 }catch(e){
  if(current())throw e
 }finally{
  if(opening===request)opening=null
 }
}

// Order edits at submission time, not network arrival time. The editor ID
// is local to this document and intentionally independent of the device key.
let editor,sequence=0
const edits=new WeakMap()
export function renameBranch(api,view,form,label){
 return editName(api,view,form,'renameLine',{ply:Number(form.dataset.ply),branch:form.dataset.branch,label})
}
async function editName(api,view,form,op,args){
 const {ply,branch}=args
 const line=()=>view?.branches[ply]?.find(b=>b.id===branch)
 if(!form.isConnected||!line())return
 editor??=Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('')
 const edit=editor+'.'+(++sequence),base=line().version||''
 if(!edits.has(view))edits.set(view,new Map())
 const orders=edits.get(view),key=ply+':'+branch
 orders.set(key,edit)
 const latest=()=>orders.get(key)===edit
 try{
  const data=await api(op,{game:view.game.game,...args,edit,base})
  if(!latest()||!line())return
  const saved=data.branches.find(b=>b.id===branch)
  // Never restore an older snapshot of the other branches or another ply.
  line().label=saved.label
  line().version=saved.version
  return true
 }catch(e){
  if(latest()&&form.isConnected)throw e
 }finally{if(latest())orders.delete(key)}
}

// Apply only the row touched by a response. Other branches may already
// have been added, renamed or removed while the request was in flight.
export async function savePrivateLine(api,view,ply,line,form,originalName){
 const list=()=>view.branches[ply]||[]
 const body=JSON.stringify(line),old=list().find(b=>JSON.stringify(b.line)===body)
 const label=form?.label.value
 const args={game:view.game.game,ply,line,label,existing:old?.id}
 if(old&&label?.trim()&&label!==originalName){
  return editName(api,view,form,'saveLine',{...args,branch:old.id})
 }
 const data=await api('saveLine',args)
 const saved=data.branches.find(b=>b.id===data.branch)
 if(!old&&saved&&!list().some(b=>b.id===saved.id))view.branches[ply]=[saved,...list()]
 return true
}
export async function removePrivateLine(api,view,ply,branch){
 await api('deleteLine',{game:view.game.game,ply,branch})
 view.branches[ply]=(view.branches[ply]||[]).filter(b=>b.id!==branch)
}
