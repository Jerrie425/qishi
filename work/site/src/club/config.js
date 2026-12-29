import {isDice} from './dice.js'
import {$,$$,ui,btn,tool,val,icon,esc,db,api,me,active,disabled,saveURL,pip,label,brief,title,setPage,names,toast} from './shared.js'
import {apply,themeName} from './themes.js'
import {defaults,validate,initial,side,summary,clockDefaults} from './rules.js'
import {board} from './board.js'
import {header,refreshHall} from './lobby.js'
import {createRoom,saveRoomEdit,settingsChanged} from '../room-creation.js'
import {man,westStart,alg} from './west.js'
const valid=(s,d)=>{try{return {...defaults(s),...validate(d)}}catch{return defaults(s)}}
const start=westStart()
const seg=(key,values,selected)=>`<div class="seg">${values.map(([k,t])=>btn('selectOption',t,active(k===selected),'',val(k)+' data-key="'+key+'" aria-pressed="'+(k===selected)+'"')).join('')}</div>`
const pick=(key,values,selected)=>`<select aria-label="${key==='hostSeat'?'执棋方':'让子数'}" data-field="${key}">${values.map(([n,v])=>`<option value="${n}" ${Number(selected)===n?'selected':''}>${v}</option>`).join('')}</select>`
const tick=(key,label,value)=>`<label class="tick"><input type="checkbox" data-field="${key}" ${value?'checked':''}>${label}</label>`
const row=(name,body,cl='')=>`<div class="formRow ${cl}"><span>${name}</span>${body}</div>`
const options=(n,unit=' 子')=>Array.from({length:n+1},(_,i)=>[i,i?i+unit:'不让子'])
const numeric=(key,value,max,step=1)=>`<input type="number" aria-label="${{komi:'贴目',total:'局时（分）',step:'步时（秒）',inc:'每手加秒'}[key.split('.').at(-1)]||'数值'}" data-field="${key}" min="0" max="${max}" step="${step}" value="${value}" inputmode="${step===1?'numeric':'decimal'}" required>`
function ruleOptions(c){
 const k=c.kind,army=k==='army',star=k==='star',go=k==='go',west=k==='chess'
 const sides=c.clocks.slice(0,c.count).map((_,p)=>[p,side(c,p)])
 let panel=''
 if(isDice(k)){
  const flight=k==='flight'
  panel+=row('人数',seg('count',(flight?[2,3,4]:[2,3,4,5,6]).map(x=>[x,x+' 人']),c.count))
  panel+=row(flight?'机队':'座驾',pick('hostSeat',[[-1,'随机分配'],...sides],c.hostSeat))
  if(flight){
   panel+=row('起飞',seg('launch',[[6,'6 点'],[5,'5–6 点'],[4,'4–6 点']],c.launch))
   panel+='<small>掷出 6 点可再掷。同色跳 4 格，沿虚线飞跃。先将四架飞机送达终点获胜。</small>'
  }else{
   panel+=row('资金',seg('cash',[1000,1500,2000].map(x=>[x,x]),c.cash))
   panel+=row('结算',seg('rounds',[[0,'不限轮'],[20,'20 轮'],[40,'40 轮']],c.rounds))
   panel+='<small>双骰前进，购买或拍卖地块，收齐同色街区即可均衡建造。'+(c.rounds?'到期比较净资产，提前只剩一人也会结束。':'经营到最后一人获胜。')+'</small>'
  }
  panel+=`<h3 class="fieldTitle">${flight?'预先抵达':'额外资金'}</h3><div class="advantages">${sides.map(([p])=>`<label>${label(c,p)}${pick('adv.'+p,flight?[[0,'无'],[1,'1 架'],[2,'2 架'],[3,'3 架']]:[0,100,200,300,400,500].map(v=>[v,v?'+'+v:'无']),c.adv[p])}</label>`).join('')}</div>`
  return panel
 }
 if(army)panel+=row('人数',seg('count',[[2,'二人军棋'],[4,'四人军棋']],c.count))+row('棋面',seg('openArmy',[[false,'暗棋'],[true,'明棋']],c.openArmy))
 if(star)panel+=row('人数',seg('count',[2,3,4,6].map(x=>[x,x+' 人']),c.count))+row('跳法',seg('bridge',[[false,'相邻跳'],[true,'等距跳']],c.bridge))
 if(go||k==='gobang')panel+=row('棋盘',seg('n',(go?[9,13,19]:[13,15,19]).map(n=>[n,n+' 路']),c.n))
 if(k==='gobang')panel+=row('胜负',seg('exact',[[false,'自由连五'],[true,'正好五子']],c.exact))
 panel+=row('执棋',star||army?pick('hostSeat',[[-1,'随机分配'],...sides],c.hostSeat):seg('hostSeat',[...sides,[-1,'随机']],c.hostSeat))
 if(go)panel+=row('白贴目',numeric('komi',c.komi,15.5,.5))
 if(west){
  const odds=[['标准',[]],['白让马',[62]],['黑让马',[6]],['白让车',[63]],['黑让车',[7]],['白让后',[59]],['黑让后',[3]]]
  panel+=`<div class="quota"><span>让子</span>${btn('clearOdds','清空','flat compact','reset',disabled(!c.remove.length))}</div>
    <div class="odds">${odds.map(([txt,list])=>btn('odds',txt,'compact'+active(JSON.stringify(list)===JSON.stringify(c.remove)),'',val(list[0]??-1))).join('')}</div>
    <small>点棋盘上的棋子移除或放回，王必须保留。</small>`
  if(c.remove.length)panel+=`<div class="removedList">${c.remove.map(i=>btn('oddsBack',side(c,start.b[i]-1)[0]+man[start.pc[i].toLowerCase()]+alg(i)+' ×','compact','',val(i))).join('')}</div>`
 }else if(star||army){
  panel+=`<h3 class="fieldTitle">让子</h3><div class="advantages">${sides.map(([p])=>`<label>${label(c,p)}${pick('adv.'+p,options(army?3:5,' 枚'),c.adv[p])}</label>`).join('')}</div>
   <small>${army?(c.count===4?'红黄、蓝绿各为一队。':'')+'开房后各自布阵。让子将减少己方排长。':'每人原有 10 枚，减少出发弹珠即可获得优势。'}</small>`
 }else{
  panel+=row('黑先放',pick('hc',options(go?9:4),c.hc))
  panel+=`<small>${c.hc?'黑方预放 '+c.hc+' 子，白方先走。':'黑方先行。'}${go?'双方连续停一手后，确认死子并数子。':c.exact?'长连不算胜，无禁手。':'五子或更多同色棋子连线获胜。'}</small>`
 }
 return panel
}
function clocks(c){
 const first=c.clocks[0],all=c.separate?c.count:1
 const list=Array.from({length:all},(_,p)=>{
  const t=c.clocks[p]
  return `<div class="timeInputs">${c.separate?`<span>${label(c,p)}</span>`:''}${numeric('clocks.'+p+'.total',t.total/60,1440)}${numeric('clocks.'+p+'.step',t.step,3600)}${numeric('clocks.'+p+'.inc',t.inc,600)}</div>`
 }).join('')
 return `<div class="presets">${[3,5,10,15,30,0].map(min=>btn('preset',min?min+' 分':'不限时','compact'+active(first.total===min*60&&!c.separate),'',val(min))).join('')}</div>
 ${tick('separate','每位棋手单独设置',c.separate)}
 <div class="clockEditor ${c.separate?'each':''}">
 <div class="timeInputs">${c.separate?'<span>棋手</span>':''}<span>局时 / 分</span><span>步时 / 秒</span><span>加秒</span></div>${list}</div>
 <small>局时和步时以先到者为准。填 0 取消对应限制。${isDice(c.kind)?'仅掷骰加秒，步时按每次操作计算。':'每手加秒只在有限局时生效。'}</small>`
}
function more(c){
 return `<h3>邀请与隐私</h3>
 ${tick('watch','允许持链接或房间号的棋友观战',c.watch)}
 ${tick('password','启用房间密码',ui.locked)}
 ${ui.locked?`<input data-field="passwordValue" type="password" placeholder="${ui.keepPassword?'留空保留现有密码':'4 至 8 位数字，不含在分享链接里'}" inputmode="numeric" autocomplete="off" value="${esc(ui.pass)}" maxlength="8" aria-label="房间密码">`:''}
 <div class="separate"></div><h3>再来一局</h3>
 ${tick('byTime','换边时，计时跟随棋手',c.byTime)}
 ${tick('byPiece',isDice(c.kind)?'换座时，初始优势跟随玩家':'换边时，让子跟随棋手',c.byPiece)}
 <small>${['go','gobang'].includes(c.kind)?'有预放子的对局中，若让子跟随棋手，将保留双方执色。':['star','army','flight','estate'].includes(c.kind)?'所有棋手同意后，每人顺移一席。':'双方同意后互换黑白，再次准备。'}</small>`
}
export function configure(k,editing=false){
 let d
 if(editing)d=ui.r.cfg
 else try{d=JSON.parse(db.getItem('last_'+k))}catch{}
 const c=ui.draft=d?.kind===k?valid(k,d):defaults(k)
 while(c.clocks.length<6)c.clocks.push({...clockDefaults(k)})
 while(c.adv.length<6)c.adv.push(0)
 ui.ruleStep='base';ui.edit=editing?ui.r:null;ui.keepPassword=ui.locked=editing&&ui.r.locked;ui.pass=''
 setPage('config');apply(k);title(names[k]+' · '+(editing?'房间设置':'创建房间'))
 if(!editing)saveURL('game='+k)
 header()
 $('#stage').innerHTML=`<div class="configBoard"><div class="setupMeta"><b id="configText"></b>${btn('settings',themeName(k),'flat compact','image','id="themeShortcut"')}</div>
  <div id="previewBoard"></div></div><section class="configPanel panel"></section>`
 renderConfig()
}
export function renderConfig(){
 const c=ui.draft,step=ui.ruleStep
 const panel=$('.configPanel')
 if(!panel)return
 let state,reason=''
 try{state=initial(c)}
 catch(e){reason=e.message;state={...start,b:start.b.map((v,i)=>c.remove.includes(i)?0:v),pc:start.pc.map((v,i)=>c.remove.includes(i)?'':v)}}
 const seat=Math.max(0,c.hostSeat)
 $('#previewBoard').innerHTML=board(state,{seat,flip:c.kind==='chess'&&seat===1,edit:true,read:c.kind!=='chess',cfg:c})
 $('#configText').textContent=summary(c)
 const sc=panel.querySelector('.formScroll')?.scrollTop||0
 panel.innerHTML=`<div class="formHead"><h2>${ui.edit?'房间设置':'创建房间'}</h2>${btn('resetCfg','重置','flat compact','reset')}</div>
 <div class="seg ruleTabs">${[['base','规则'],['time','用时'],['more','房间']].map(([i,t])=>btn('configTab',t,active(step===i),'',val(i))).join('')}</div>
 <div class="formScroll">${step==='base'?ruleOptions(c):step==='time'?clocks(c):more(c)}</div>
 <div class="formFoot"><div id="configSummary">${reason?`<small class="error">${esc(reason)}</small>`:`<span>${icon('clock',15)}${c.separate?'分别计时':brief(c.clocks[0])}</span>${ui.locked?icon('lock',15):''}${c.watch?icon('eye',15):''}`}</div>
 ${btn('make',ui.edit?'保存房间设置':'创建房间','primary wide',ui.edit?'save':'plus',disabled(!!reason))}</div>`
 panel.querySelector('.formScroll').scrollTop=sc
}
export function configField(el){
 const k=el.dataset.field,t=el.type==='checkbox',c=ui.draft
 if(k==='passwordValue'){ui.pass=el.value;return}
 if(k==='password'){ui.locked=el.checked;renderConfig();return}
 if(el.type==='number'&&!el.checkValidity())return
 const fields=k.split('.'),target=fields.slice(0,-1).reduce((a,p)=>a[p],c)
 target[fields.at(-1)]=t?el.checked:Number(el.value)*(k.endsWith('.total')?60:1)
 if(el.type==='number'){
  $('#configText').textContent=summary(c)
  if(!c.separate&&k.startsWith('clocks'))$('#configSummary span').textContent=brief(c.clocks[0])
 }else renderConfig()
}
export function checkConfig(){
 const input=$('.configPanel input:invalid')
 if(input){input.reportValidity();return false}
 return true
}
export function configButton(a,v,el){
 const c=ui.draft
 if(a==='resetCfg'){ui.draft=defaults(c.kind);ui.pass='';ui.locked=ui.keepPassword=false}
 else if(!checkConfig())return
 else if(a==='configTab')ui.ruleStep=v
 else if(a==='selectOption'){
  const k=el.dataset.key;c[k]=['true','false'].includes(v)?v==='true':Number(v)
  if(c.hostSeat>=c.count)c.hostSeat=0
 }else if(a==='preset'){
  c.separate=false;c.clocks=c.clocks.map(()=>({total:Number(v)*60,step:v==='0'?0:c.kind==='go'?90:60,inc:v==='0'||c.kind==='star'||isDice(c.kind)?0:3}))
 }else if(a==='clearOdds')c.remove=[]
 else if(a==='odds')c.remove=Number(v)<0?[]:[Number(v)]
 else if(a==='oddsBack'||a==='cell'){
  if(c.kind!=='chess')return
  const i=a==='cell'?Number(el.dataset.i):Number(v)
  if(!start.b[i])return
  if(start.pc[i].toLowerCase()==='k')return toast('王必须保留')
  if(c.remove.includes(i))c.remove=c.remove.filter(j=>j!==i)
  else c.remove.push(i)
  ui.ruleStep='base'
 }
 renderConfig()
}
export async function make(toLobby){
 if(!checkConfig())return
 const cfg=validate(ui.draft)
 const password=ui.locked?(ui.keepPassword&&!ui.pass?undefined:ui.pass):''
 if(ui.locked&&password!=null&&!/^\d{4,8}$/.test(password)){ui.ruleStep='more';renderConfig();throw Error('房间密码需要 4 至 8 位数字')}
 const form=$('.configPanel'),params={...me(),cfg,password}
 let room
 if(ui.edit){
  const result=await saveRoomEdit(api,ui.edit,form,params,()=>ui.r)
  if(!result)return
  if(result.conflict){ui.pass='';toast(settingsChanged,4500);return result.room}
  room=result.room
 }else{
  room=await createRoom({api,kind:cfg.kind,params,form,button:$('[data-a=make]'),refresh:refreshHall,toLobby})
 }
 if(!room||!form?.isConnected)return
 db.setItem('last_'+cfg.kind,JSON.stringify(cfg));ui.pass=''
 return room
}
