import {cancelReview} from '../history.js'
import {analysisError} from '../analysis-progress.js'
import {teamName} from './army.js'
import {icons} from '../icons.js'
import {prefs,arm,prepare,mute,sound,save,silence} from '../audio.js'
import {actionStart} from '../traffic.js'
import {clockSamples} from '../room-updates.js'
import {names,side,games,tint} from './rules.js'
export const $=(q,node=document)=>node.querySelector(q),$$=(q,node=document)=>Array.from(node.querySelectorAll(q))
export const ui={
 page:'hall',kind:'hall',r:null,review:null,sand:null,modal:'',busy:false,home:null,draft:null,edit:false,flip:false,
 clock:0,joinCode:'',origin:'',gameFilter:'all',nameFilter:'',outcome:'',date:'',selected:-1,route:[],manual:false,
 net:false,snap:0,match:null,preview:-1,ruleStep:'base',branchName:'',pollStop:null,joining:0,drawer:'',light:false
}
export const esc=t=>String(t??'').replace(/[<>"'&]/g,k=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[k]))
export const sealNames=['弈','山','云','松','竹','月','鹤','龙']
export const db=localStorage
export const getName=()=>db.getItem('chess_name')||''
export const myIcon=()=>Math.min(7,Math.max(0,Number(db.getItem('chess_seal'))||0))|0
export const setName=(name,icon)=>{
 db.setItem('chess_name',name);db.setItem('chess_seal',String(icon))
}
export function generate(){
 const pool=['观澜','听松','竹隐','照夜','怀川','星野','青岚','弈秋','闲云','墨白','长风','无涯','执墨','鹤归','江舟','溪月','南山','知弈','春山','长安','闻笛','霁青']
 return pool[Math.floor(Math.random()*pool.length)]
}
export const fresh=(bytes=32)=>Array.from(crypto.getRandomValues(new Uint8Array(bytes)),v=>v.toString(16).padStart(2,'0')).join('')
if(!/^[a-f0-9]{64}$/.test(db.getItem('chess_token')||''))db.setItem('chess_token',fresh())
export const me=()=>({name:getName(),icon:myIcon()})
const more={
 crown:'M3 7l5 4 4-7 4 7 5-4-2 11H5z M6 21h12',
 close:'M5 5L19 19M5 19L19 5',pause:'M8 5V19M16 5V19',user:'M5 21C5 12 19 12 19 21M16 8A4 4 0 1 1 8 8A4 4 0 0 1 16 8',swap:'M3 7H20L16 3M21 17H4L8 21',
 download:'M12 3V16M7 11L12 16L17 11M4 17V21H20V17',link:'M9 8L12 5C18 -1 26 7 19 13L16 16M8 9L5 12C-1 18 7 26 13 19L15 17M8 16L16 8',qr:'M3 3H10V10H3ZM14 3H21V10H14ZM3 14H10V21H3ZM14 14H17V17H14ZM20 14V21H15',image:'M3 4H21V20H3ZM3 16L9 10L15 16L18 13L21 16M15 8H16',
 muted:'M3 9H7L12 5V19L7 15H3ZM16 9L22 15M16 15L22 9',
 plus:'M4 12H20M12 4V20',users:'M2 20C2 12 15 12 15 20M12 8a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0ZM15 5a3 3 0 0 1 0 6M16 15q6 .5 6 5',
 eye:'M2 12Q12 -3 22 12Q12 27 2 12ZM15 12A3 3 0 1 1 9 12A3 3 0 1 1 15 12',
 door:'M12 21H4V3H12M9 12H22L17 7M22 12L17 17',join:'M12 3H20V21H12M2 12H15L10 7M15 12L10 17',
 clockBack:'M4.6 6.5A9 9 0 1 1 3.4 15M3.3 2.8V8H9M12 7V12L15.5 14',
 arrow:'M5 12h14M13 6l6 6-6 6',slant:'M5 19L19 5H8M19 5V16',save:'M5 3h12l4 4v14H3V3h2ZM7 3v6h9V3M7 21v-8h10v8',
 more:'M5 12h.2M12 12h.2M19 12h.2',search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0ZM15 15l6 6',
 trash:'M3 6H21M9 3H15M6 6L7 21H17L18 6M10 10V17M14 10V17',edit:'M15 5L19 9M4 16L17 3Q19 1 22 5L8 19L3 21Z',
 flip:'M3 9A9 9 0 0 1 19 6L21 9M21 4V9H16M21 15A9 9 0 0 1 5 18L3 15M3 20V15H8',
 route:'M4 18L8 7L15 16L21 4M15 6L21 4L22 10',grid:'M4 4H10V10H4ZM14 4H20V10H14ZM14 14H20V20H14ZM4 14H10V20H4Z',down:'M5 8L12 15L19 8',pass:'M4 5L14 12L4 19ZM18 5V19',
 disk:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM8 12H16M12 8V16',lock:'M6 10H18Q20 10 20 12V20H4V12Q4 10 6 10M8 10V7A4 4 0 1 1 16 7V10M12 14V16'
}
export const icon=(k,n=19)=>`<svg width="${n}" height="${n}" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${k==='more'?4:1.75}" stroke-linecap="round" stroke-linejoin="round"><path d="${more[k]||icons[k]||icons.go}"/></svg>`
export const btn=(act,text,cl='',k='',attrs='')=>`<button type="button" class="btn ${cl}" data-a="${act}" ${attrs}>${k?icon(k):''}${text}</button>`
export const tool=(act,k,title,extra='')=>btn(act,'','tool',k,`title="${esc(title)}" aria-label="${esc(title)}" ${extra}`)
export const val=x=>`data-v="${esc(x)}"`
export const seal=(i=0)=>`<span class="seal seal-${i}" aria-hidden="true">${sealNames[i]||'弈'}</span>`
export const pip=(cfg,p)=>`<i class="pip" style="--spot:${tint(cfg,p)}"></i>`
export const label=(cfg,p)=>pip(cfg,p)+side(cfg,p)
export const fm=n=>String(n).padStart(2,'0')
export const now=()=>Date.now()+ui.clock
export function date(t,time=false){
 const d=new Date(t)
 return d.getFullYear()+'-'+fm(d.getMonth()+1)+'-'+fm(d.getDate())+(time?' '+fm(d.getHours())+':'+fm(d.getMinutes()):'')
}
export const human=code=>code.slice(0,3)+' '+code.slice(3)
export function duration(ms){
 if(ms==null)return '不限'
 const sec=Math.max(0,Math.ceil(ms/1000))
 return (sec>=3600?fm(Math.floor(sec/3600))+':':'')+fm(Math.floor(sec/60)%60)+':'+fm(sec%60)
}
export const brief=t=>[t.total?(t.total%60?t.total+' 秒':t.total/60+' 分'):'不限时',t.step?'每步 '+t.step+' 秒':'',t.total&&t.inc?'加 '+t.inc+' 秒':''].filter(Boolean).join(' · ')
export const active=(ok)=>ok?' selected':''
export const disabled=(ok)=>ok?' disabled':''
export function toast(message,delay=3000){
 clearTimeout(ui.toast)
 const el=$('#notices');el.textContent=message;el.classList.add('show')
 ui.toast=setTimeout(()=>el.classList.remove('show'),delay)
}
export function close(){
 if(ui.modal==='pair')clearInterval(ui.pairTimer)
 ui.modal='';ui.accept=null
 $('#over').replaceChildren();document.body.classList.remove('modal-open')
 if(ui.returnFocus?.isConnected)ui.returnFocus.focus({preventScroll:true})
}
export function dialog(id,title,html,cl=''){
 if(!ui.modal)ui.returnFocus=document.activeElement
 ui.modal=id
 document.body.classList.add('modal-open')
 $('#over').innerHTML=`<div class="scrim"><section tabindex="-1" class="modal ${cl}" role="dialog" aria-modal="true" aria-labelledby="modalTitle"><header><h2 id="modalTitle">${title}</h2>${tool('close','close','关闭')}</header>${html}</section></div>`
 const box=$('#over .modal')
 ;(box.querySelector('[autofocus]')||box).focus({preventScroll:true})
}
export function confirmIt(title,desc,handler,button='确认',danger=false){
 ui.accept=handler
 dialog('ask',title,`<p class="hint">${desc}</p><div class="actions">${btn('close','取消')}${btn('ok',button,danger?'danger':'primary')}</div>`)
}
export async function copy(value){
 try{await navigator.clipboard.writeText(value)}
 catch{
  const area=document.createElement('textarea')
  area.value=value;document.body.append(area);area.select()
  const ok=document.execCommand('copy');area.remove()
  if(!ok){dialog('copy','长按选择并复制',`<input value="${esc(value)}" readonly autofocus>`);$('#over input').select();return}
 }
 toast('已复制')
}
const sampleClock=clockSamples()
export async function api(op,args={},signal,timeout){
 const wait=op==='wait',c=new AbortController(),t=Date.now(),timer=setTimeout(()=>c.abort(),timeout??(wait?23600:op==='sync'?7000:op==='leave'?9000:op==='ready'?10000:45000))
 const abort=()=>c.abort()
 if(signal?.aborted)abort()
 else signal?.addEventListener('abort',abort,{once:true})
 const end=wait?null:actionStart()
 try{
  const res=await fetch('/api',{method:'POST',headers:{'Content-Type':'application/json','X-Player':db.getItem('chess_token')},
   body:JSON.stringify({op:op.startsWith('pair')||op==='who'?op:'club.'+op,...args}),cache:'no-store',priority:'high',signal:c.signal})
  const v=await res.json()
  if(!res.ok)throw analysisError(v,res)
  if(signal?.aborted)return v
  if(sampleClock(v.now,wait)&&op!=='analysis'&&Date.now()-t<5000)ui.clock=v.now-(t+Date.now())/2
  if(typeof v.inviteOrigin==='string'&&v.now>=(ui.originAt||0)){
   ui.originAt=v.now
   const changed=ui.origin!==v.inviteOrigin
   ui.origin=v.inviteOrigin
   if(changed&&ui.modal==='invite')ui.refreshInvite?.()
  }
  return v
 }catch(e){if(signal?.aborted||e.status)throw e;throw Error('暂时连不上棋室，请检查网络')}
 finally{clearTimeout(timer);signal?.removeEventListener('abort',abort);end?.()}
}
export const saveURL=query=>history.replaceState(null,'','/'+(query?'?'+query:''))
export function title(page){
 const now=page||'棋室'
 document.title=now==='棋室'?'棋室':now+' · 棋室'
}
export function resetSelection(){ui.selected=-1;ui.route=[];ui.preview=-1;ui.promotion=null}
export const verdict=(r)=>r.result.winner<0?'和棋':(r.cfg.kind==='army'?teamName(r):side(r.cfg,r.result.winner))+'胜'
export function setPage(value){
 cancelReview()
 ui.page=value;document.body.dataset.page=value;document.body.dataset.fx=prefs.fx;ui.drawer=''
 $('#stage').className=value
 resetSelection()
}
export {names,games,prefs,arm,prepare,mute,sound,save,silence}
