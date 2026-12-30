import {$,$$,ui,btn,tool,val,icon,esc,api,active,disabled,saveURL,pip,label,brief,title,setPage,names,toast,close,dialog,human,now,duration,date,seal,resetSelection,verdict,confirmIt,sound,prefs} from './shared.js'
import {loadReview,cancelReview} from '../history.js'
import {blocked,runAnalysis,withProgress} from '../analysis-progress.js'
import {apply} from './themes.js'
import {side,summary,rebuild,actionOf,shorthand,finalPosition} from './rules.js'
import {coord,area} from './grid.js'
import {labelStar} from './star.js'
import {teamName,maskArmy,ranks} from './army.js'
import {board,keepView} from './board.js'
import {header} from './lobby.js'
import {stopRoom,scoring} from './room.js'
import {moveFx,finale,clearEnd,atmosphere} from './motion.js'
import {openSand,closeSand} from './sandbox.js'
const titlePV=t=>t?.pv?.map(m=>m.note).join(' → ')||''
const engineNames={flight:'航线评估',estate:'云湾资产评估',gobang:'Rapfi',go:'KataGo',chess:'Stockfish 19',star:'星阵路线评估',army:'军棋战术评估'}
const acyclic=()=>ui.review
const num=x=>Math.round(x*10)/10
function current(v){return {...v.data.quick,...v.data.deep}}
function value(v,i){return v.data.deep[i]||v.data.quick[i]}
function stopAuto(v=ui.review){
 if(!v)return
 clearInterval(v.timer);v.timer=null
}
export function quitReview(){
 cancelReview()
 const v=ui.review
 if(!v)return
 stopAuto(v);v.ctrl?.abort();ui.review=null
}
export async function review(game,kind){
 if(kind==='xiangqi'){location.assign('/xiangqi?review='+encodeURIComponent(game));return}
 const a=await loadReview(api,game)
 if(!a)return
 const g=a.game,k=g.cfg.kind
 close();clearEnd();closeSand();stopRoom();ui.r=null;quitReview()
 setPage('review');apply(k);atmosphere()
 ui.review={game:g,engine:a.engine,notice:'',states:rebuild(g.cfg,g.moves),branches:a.branches,branchEval:{},i:0,timer:null,data:{quick:{},deep:{}},analyzing:false,progress:0,tab:'score',dark:false}
 if(k==='army'||k==='star')ui.review.data.quick[g.moves.length]={source:'终局',metric:'result',result:g.result,pv:[]}
 ui.flip=k==='chess'&&g.me===1
 title(names[k]+'复盘');saveURL('review='+encodeURIComponent(game));header()
 showReview()
 if(blocked(a.engine))await analyze('restore')
}
function runMove(v,i,auto){
 const before=v.states[v.i],next=v.states[i],m=v.game.moves[i-1]
 const forward=i===v.i+1
 v.i=i;renderBoard()
 highlightMoves()
 showScores()
 if(forward&&m){
  const final=i===v.game.moves.length&&v.game.result.call
  const ms=moveFx($('#reviewBoard .board'),v.dark?maskArmy(next,v.game.me):next,v.dark?maskArmy(before,v.game.me):before,m,{flip:ui.flip,seat:v.game.me,quiet:true,ending:!!final})
  if(final&&auto)finale(ui.kind,v.game.result,verdict(v.game),false,ms)
 }
}
export function jump(i,auto=false){
 const v=ui.review
 if(!v)return
 if(!auto||i>=v.states.length-1)stopAuto(v)
 runMove(v,Math.min(v.states.length-1,Math.max(0,i)),auto)
}
function autoplay(){
 const v=ui.review
 if(v.timer){stopAuto(v);renderBoard();return}
 if(v.i===v.states.length-1)jump(0)
 v.timer=setInterval(()=>{if(!ui.modal&&!ui.sand)jump(v.i+1,true)},1080)
 renderBoard()
}
function navigation(v){
 const n=v.states.length-1
 return `<div class="scrub"><input type="range" min="0" max="${Math.max(n,1)}" value="${v.i}" id="ply" aria-label="复盘步数" ${disabled(!n)}><span>${v.i} / ${n}</span></div>
 <div class="transport">
 ${tool('start','start','开局',disabled(!v.i))}${tool('prev','prev','上一步',disabled(!v.i))}
 ${tool('play',v.timer?'pause':'play',v.timer?'暂停':'自动播放',disabled(!n))}
 ${tool('next','go','下一步',disabled(v.i===n))}${tool('end','end','终局',disabled(v.i===n))}
 ${btn('sand','沙盘','compact','sand',disabled(isFinal(v)))} </div>`
}
import {isDice} from './dice.js'
const isFinal=v=>v.states[v.i].scoring||finalPosition(v.game,v.i)
function renderBoard(){
 const v=ui.review,g=v.game,s=v.states[v.i],final=v.i===g.moves.length
 const state=v.dark?maskArmy(s,g.me):s
 const restore=keepView('reviewBoard',v.zoom,ui.flip)
 const last=g.moves[v.i-1]
 $('#reviewCenter').innerHTML=`<div class="boardTop">
 <b class="turnText">${!v.i&&!final?'开局':final?verdict(g)+' · '+g.result.reason:side(g.cfg,last.p)+'　'+esc(last.note)+' '+esc(last.call||'')}</b>
 <div>${s.kind==='estate'?btn('tripAssets','资产','compact flat','',val(g.me)):''}${g.cfg.kind==='army'?btn('dark',v.dark?'看明棋':'看暗棋','flat compact','eye'):''}${(s.kind==='army'&&s.players===4||isDice(s.kind))?tool('reviewZoom',v.zoom?'reset':'search',v.zoom?'还原棋盘':'放大棋盘'):''}${g.result.call?tool('showEnd','crown','重播终局'):''}${tool('flip','flip','翻转棋盘')}</div></div>
 <div id="reviewBoard" class="boardPortal ${v.zoom?'zoom':''}">${board(state,{last,flip:ui.flip,cfg:g.cfg,seat:g.me,read:true,lines:final?g.result.lines:null,score:s.scoring?g.result.details||area(s):null})}</div>
 ${navigation(v)}`
 restore()
}
function highlightMoves(scroll=true){
 const v=ui.review
 $$('.moveRows .chosen').forEach(e=>e.classList.remove('chosen'))
 const selected=$(`.moveRows [data-v="${v.i}"]`)
 if(selected){
  selected.classList.add('chosen')
  if(scroll){
   const el=$('.moveRows')
   const pos=selected.getBoundingClientRect().top-el.getBoundingClientRect().top
   if(pos<0||pos+selected.offsetHeight>el.clientHeight)el.scrollTop+=pos-el.clientHeight*.42
  }
 }
}
function seatLegend(v){
 const g=v.game
 return `<div class="playerLegend">${g.players.map((u,p)=>`<div>${pip(g.cfg,p)}<span>${esc(u.name)}</span>${p===g.me?'<small>我</small>':''}</div>`).join('')}</div>`
}
function moveIndex(){
 const v=ui.review,g=v.game,cl=v.branches
 const label=(idx,item)=>`<button type="button" class="moveIdx" data-a="jump" data-v="${idx}">
 <small>${idx||''}</small>${item?pip(g.cfg,item.p):''}<b>${esc(item?.note||'开局')}</b>
 ${cl[idx]?.length?icon('route',14):''}<small data-rate="${idx}">${esc(item?.call||'')}</small></button>`
 return `<div class="reviewMeta">${seatLegend(v)}<small>${esc(date(g.ended,true))}</small><div class="summaryEnd">${verdict(g)} · ${esc(g.result.reason)}</div><small>${summary(g.cfg)}</small></div>
 <div class="moveRows">${label(0,null)+g.moves.map((m,i)=>label(i+1,m)).join('')}</div>
 ${btn('export','导出棋谱','flat wide','download')}`
}
export function showReview(){
 const v=ui.review
 $('#stage').innerHTML=`<div class="book panel">${moveIndex()}</div><div class="arena" id="reviewCenter"></div><aside class="analysisPane panel" id="evaluation"></aside>`
 renderBoard();highlightMoves();showScores()
}
function metric(q,p=0){
 if(!q||q.metric==='result')return null
 if(q.metric==='travel')return q.series[p]?.progress??null
 if(q.metric==='race')return q.race[p]?.progress??null
 if(q.score==null)return null
 const scale={cp:460,five:950,points:15,army:24}[q.metric]
 return (p%2?-1:1)*Math.tanh(q.score/scale)*50+50
}
function scoreLabel(q,v){
 const sides=v.game.cfg
 if(!q)return '尚未分析'
 if(q.metric==='result')return q.result.reason
 if(q.metric==='travel')return q.headline
 if(q.metric==='race')return '入营进度'
 if(q.metric==='army'&&sides.count===4)return !q.score?'双方子力接近':(q.score>0?'红黄':'蓝绿')+'多 '+num(Math.abs(q.score))+' 子力分'
 const strong=side(sides,q.score>0?0:1)
 if(q.mate)return strong+' · '+Math.abs(q.mate)+' 步杀'
 if(q.score==null)return q.pv.length?'首选 '+q.pv[0].note:'暂无评分'
 if(q.score===0)return '均势'
 if(q.metric==='points')return strong+'领先约 '+Math.abs(q.score)+' 目'
 if(q.metric==='army')return strong+'多 '+num(Math.abs(q.score))+' 子力分'
 if(q.metric==='five')return Math.abs(q.score)<45?'局面接近':strong+'占优 · '+Math.abs(q.score)
 return strong+' +'+(Math.abs(q.score)/100).toFixed(2)
}
function annotate(v,i){
 const m=v.game.moves[i-1],prev=value(v,i-1),q=value(v,i)
 if(!i||!m||m.op==='retire'||!prev)return
 const matched=prev.pv?.length&&shorthand(m)===shorthand(prev.pv[0])
 if(prev.metric==='travel'){
  const plane=v.game.cfg.kind==='flight',change=plane?m.hits?.length||0:m.rent||0
  if(m.op==='roll')return {drop:change?Math.max(8,change*.19):0,label:change?'付租':m.deck?'事件':'掷骰',cl:change?'risk':'',text:'记录实际点数和落点，随机结果不评好坏。'}
  if(plane&&m.op==='fly'){
   const diff=prev.scores?.find(a=>a.plane===m.plane&&a.group===!!m.group)?.diff
   if(change)return {drop:change*16,label:'撞机',cl:'good',text:'这一步击回 '+change+' 架对手机，改变了机队进度。'}
   if(diff!=null)return {drop:diff,label:diff===0?'优选':diff>8?'有差距':'接近',cl:diff>8?'risk':'good',text:diff?'参考路线综合推进、抵达与撞机得分高 '+diff+'，可在前一手对比。':'按当时已知点数，这条路线的综合得分最高。'}
  }
  if(m.op==='bankrupt')return {drop:60,label:'破产',cl:'bad',text:'现金不足清偿欠款，本席退出。'}
  if(matched)return {drop:0,label:'参考',cl:'good',text:'与当前的预算及路线估算一致。'}
  if(m.call==='集齐街区'||m.call==='酒店落成')return {drop:18,label:m.call,cl:'good',text:'此后街区租金结构发生变化。'}
  return
 }
 if(matched)return {drop:0,label:'首选',cl:'good',text:'与当前分析的首选一致。'}
 let loss
 if(prev.metric==='race'){
  const a=prev.race[m.p],b=q?.race?.[m.p]
  if(!a||!b)return
  const gain=a.left-b.left
  loss=Math.max(0,prev.gain-gain)*6
  return {drop:loss,label:loss>=18?'绕远':loss>0?'可改进':'同样推进',cl:loss>=18?'bad':'',text:'本手缩短 '+gain+' 格，参考走法缩短 '+prev.gain+' 格。'}
 }
 if(q?.metric==='result'){
  if(v.game.result.winner<0)return
  if(v.game.result.winners?.includes(m.p)||v.game.result.winner===m.p)return {drop:0,label:'制胜',cl:'good',text:'这一手结束了对局。'}
 }
 const x=metric(prev,m.p),y=metric(q,m.p)
 if(x==null||y==null)return
 loss=x-y
 return {drop:Math.max(0,loss),cl:loss>=20?'bad':loss>=8?'risk':'',label:loss>=20?'失误':loss>=8?'疑问':loss<=-8?'好手':'平稳',
  text:loss>=8?'局势向对方倾斜。可回到前一手，用沙盘比较其他走法。':loss<=-8?'走后对己方更有利。':'走前走后的评分接近。'}
}
function graph(v){
 const n=v.states.length-1,len=Object.keys(current(v)).length
 if(len<2||n<1)return ''
 const k=ui.kind
 let curves=''
 const colors=['#ec914c','#478cde','#a2c94c','#5ec8c2','#da85c2','#e1bf58']
 for(let p=0;p<(k==='star'||isDice(k)?v.game.cfg.count:1);p++){
  let chain='',prev=false,dots=''
  for(let i=0;i<=n;i++){
   const q=value(v,i),score=metric(q,p)
   if(score==null){prev=false;continue}
   const x=(i*288/n+6).toFixed(2),y=(80-score*.72).toFixed(2)
   chain+=(prev?'L':'M')+x+' '+y
   if(!prev)dots+=`<circle cx="${x}" cy="${y}" r="2.4"/>`
   prev=true
  }
  curves+=`<g style="color:${k==='star'||isDice(k)?pipColor(v,p):'var(--accent)'}"><path d="${chain}" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"/><g fill="currentColor">${dots}</g></g>`
 }
 return `<div class="trend"><small>${k==='flight'?'各机队完成进度':k==='estate'?'各席净资产占比':k==='star'?'各席入营进度':k==='army'&&v.game.cfg.count===4?'上方红黄 · 下方蓝绿 · 子力':'上方'+side(v.game.cfg,0)+' · 下方'+side(v.game.cfg,1)+' · 形势'}</small><svg role="img" aria-label="分析趋势" id="trend" viewBox="0 0 300 88"><path d="M6 44H294" opacity=".27" stroke="currentColor" stroke-dasharray="4 4"/>${curves}<path d="M${6+v.i*288/n} 4V84" stroke="currentColor" opacity=".7" stroke-width="1.5"/></svg></div>`
}
import {tint as pipShade} from './rules.js'
const pipColor=(v,p)=>pipShade(v.game.cfg,p)
function details(q,v,branch=''){
 if(!q)return ''
 const cfg=v.game.cfg
 const partial=q.metric==='travel'?q.series.map((p,i)=>p?`<div class="progressLine">${label(cfg,i)}<span>${p.caption}</span></div>`:'').join(''):q.metric==='race'?q.race.map((p,i)=>p?`<div class="progressLine">${label(cfg,i)}<span>${p.entered} 入营 · 余 ${p.left} 格</span></div>`:'').join(''):''
 const note=q.metric==='travel'?esc(q.explanation):q.metric==='race'?'按不同目标孔配对估计余程，连跳可跨越多格。':q.metric==='army'?'全明棋复盘，按子力、工兵、营地防守和反击路线估算。':q.metric==='points'?'黑方胜率约 '+q.win+'% · '+q.depth+' 次访问':q.depth?'搜索深度 '+q.depth:''
 return `<div class="evaluation">
  <small>${esc(q.source)}${q.mode?' · '+(q.mode==='deep'?'深入':'快速'):''}</small>
  <h3>${esc(scoreLabel(q,v))}</h3>
  ${partial}${note?`<small>${note}</small>`:''}
  ${q.pv?.length?`<div class="pv"><b>参考走法</b><p>${esc(titlePV(q))}</p></div>
    ${!branch?btn('tryPV','沙盘试走','compact wide','sand'):''}`:''}
 </div>`
}
function keyMoments(v){
 let rated=[]
 for(const m of v.game.moves.keys()){
  const a=annotate(v,m+1)
  if(a&&a.drop>=8)rated.push({...a,i:m+1})
  const el=$(`[data-rate="${m+1}"]`)
  if(el&&a){el.textContent=a.label;el.className=a.cl}
 }
 if(!rated.length)return ''
 return `<div class="critical"><b>关键转折</b>${rated.sort((a,b)=>b.drop-a.drop).slice(0,3).map(a=>btn('jump','第 '+a.i+' 手　'+a.label,'compact flat','go',val(a.i))).join('')}</div>`
}
function analysisView(v){
 const g=v.game,q=value(v,v.i),rated=annotate(v,v.i),notes=keyMoments(v),done=Object.keys(current(v)).length,n=v.states.length
 const running=v.analyzing,off=blocked(v.engine)
 const labelText=running?'停止分析':done>=n?'全局已分析':done?'继续全局分析':'全局分析'
 return `<div class="analysisContent">
  ${g.result.details&&v.i===n-1?scoring(g.s,g.result.details):''}
  ${v.engine?.message?'<p class="engineInfo">'+esc(v.engine.message)+(off?' 仍可回放、推演和导出棋谱。':'')+'</p>':''}
  <p class="analysisWait" role="status">${esc(v.notice)}</p>
  ${q?details(q,v):off?'':`<div class="unknown"><strong>${engineNames[g.cfg.kind]}</strong>
    <p>${running?'正在评估棋局…':g.cfg.kind==='flight'?'按已知点数比较起飞、推进、击回与反击风险。':g.cfg.kind==='estate'?'比较每席净资产、租金风险和地块预算。':g.cfg.kind==='army'?'结束后按完整布阵分析，比较子力与攻守路线。':g.cfg.kind==='star'?'比较连跳路线、落后弹珠与各席剩余距离。':'评估本手局势，查看参考走法和全局转折。'}</p></div>`}
  ${rated?`<div class="rating"><b class="${rated.cl}">${rated.label}</b>${rated.text}${rated.drop>=8?btn('jump','回看前一手','flat compact','prev',val(v.i-1)):''}</div>`:''}
  <div class="evalTools" ${off?'hidden':''}>
  ${btn('quick','分析当前','primary compact','bars',disabled(running))}${btn('deep','深入分析','compact','search',disabled(running))}
  ${btn(running?'stopAnalysis':'allAnalysis',labelText+(done?'　'+done+'/'+n:''),'compact wide',running?'pause':'route',disabled(!running&&done>=n))}
  </div>
  ${graph(v)}${notes}
  ${done?'<small>局势分与着法标签为估算，会随分析深度变化。</small>':''}
 </div>`
}
function branchList(v){
 const list=v.branches[v.i]||[]
 const other=Object.keys(v.branches).filter(n=>+n!==v.i&&v.branches[n].length)
 return `<div class="branchContent"><p class="analysisWait" role="status">${esc(v.notice)}</p>${btn('sand','推演新分支','primary wide','sand',disabled(isFinal(v)))}
 ${list.map(b=>`<article class="variation">
 <div><b>${esc(b.label)}</b>${tool('rename','edit','重命名',val(b.id))}${tool('remove','trash','删除',val(b.id))}</div><small>从第 ${v.i} 手推演 · ${b.line.length} 手</small>
 <div class="actions">${btn('loadLine','打开','compact','sand',val(b.id)+disabled(isFinal(v)))}${blocked(v.engine)?'':btn('lineEval','分析末局','compact','bars',val(b.id)+disabled(v.analyzing||isFinal(v)))}</div>
 ${details(v.branchEval[b.id],v,b.id)}</article>`).join('')||'<small>推演后保存，分支只有你可见。</small>'}
 ${other.length?`<div class="critical"><b>其他分支</b>${other.map(i=>btn('jump','第 '+i+' 手 · '+v.branches[i].length+' 条','flat compact','route',val(i))).join('')}</div>`:''}</div>`
}
function showScores(){
 const v=ui.review
 if(!v||!$('#evaluation'))return
 const b=v.branches[v.i]?.length||0
 $('#evaluation').innerHTML=`<div class="seg">${btn('reviewTab','分析',active(v.tab==='score'),'',val('score'))}${btn('reviewTab','分支'+(b?' '+b:''),active(v.tab==='branches'),'',val('branches'))}</div>
 ${v.tab==='branches'?branchList(v):analysisView(v)}`
}
async function analyze(mode,branch=null){
 const v=ui.review,restore=mode==='restore'
 if(!v||v.analyzing||!restore&&blocked(v.engine))return
 stopAuto(v);renderBoard()
 const deep=mode==='deep',all=mode==='allAnalysis'||restore
 const ctrl=v.ctrl=new AbortController(),{signal}=ctrl
 const active=()=>v===ui.review&&ctrl===v.ctrl&&!signal.aborted
 const notice=text=>{
  if(!active())return
  v.notice=text
  const el=$('#evaluation .analysisWait')
  if(el)el.textContent=text
 }
 v.notice='';v.analyzing=true;showScores()
 try{
  if(branch){
   const args={game:v.game.game,branch,ply:v.i,mode:'deep'}
   const a=await withProgress(()=>api('analysis',args,signal),signal,notice)
   if(active())v.branchEval[branch]=a.evaluation
   return
  }
  const plan=all?[v.i,...v.states.map((_,j)=>j)]:[v.i,...(v.i?[v.i-1]:[])]
  const level=deep?'deep':'quick',data=v.data[level],kind=v.game.cfg.kind
  const q=plan.filter(i=>deep?!data[i]:!value(v,i))
  await runAnalysis({api,game:v.game.game,mode:level,plan:q,signal,notice,cacheOnly:restore,
   budget:isDice(kind)?60:deep||kind==='go'?2:5,sweep:!isDice(kind),
   accept:values=>{
    if(!active())return
    Object.assign(data,values)
    if(v.engine?.status==='busy')v.engine=null
    showScores()
   }})
 }catch(e){
  if(!active())return
  if(e.engine)v.engine=e.engine
  else if(!restore){v.notice='分析中断，进度已保留。';throw e}
 }finally{
  if(v===ui.review&&ctrl===v.ctrl){
   v.analyzing=false
   if(!v.notice.startsWith('分析中断'))v.notice=''
   showScores()
  }
 }
}
const renaming=new WeakMap()
export async function renameLine(form){
 const v=ui.review,ply=Number(form.dataset.ply),branch=form.dataset.branch
 const line=v?.branches[ply]?.find(b=>b.id===branch)
 if(!form.isConnected||!line)return
 renaming.set(line,form)
 try{
  const a=await api('renameLine',{game:v.game.game,ply,branch,label:form.label.value})
  if(v!==ui.review||renaming.get(line)!==form)return
  // Merge just this label. A later edit may have changed the list or modal.
  line.label=a.branches.find(b=>b.id===branch).label
  if(form.isConnected)close()
  if(v.i===ply)showScores()
 }finally{if(renaming.get(line)===form)renaming.delete(line)}
}
function asFile(g){
 const clean=s=>String(s).replace(/[\\\r\n"\[\]]/g,' ')
 const k=g.cfg.kind
 if(k==='chess'){
  const result=g.result.winner===0?'1-0':g.result.winner===1?'0-1':'1/2-1/2'
  const start=rebuild(g.cfg,[])[0].fen
  const tags={Event:'棋室',Site:'好友房',Date:date(g.ended).replaceAll('-','.'),Round:'1',White:clean(g.players[0].name),Black:clean(g.players[1].name),Result:result,...g.cfg.remove.length?{SetUp:'1',FEN:start}:{}}
  return ['pgn',Object.entries(tags).map(([k,v])=>'['+k+' "'+v+'"]').join('\n')+'\n\n'+g.moves.map((m,i)=>(i%2===0?(i/2+1)+'. ':'')+m.note).join(' ')+' '+result+'\n']
 }
 if(k==='go'){
  const {n,komi,hc}=g.cfg,s=rebuild(g.cfg,[])[0]
  const pt=i=>String.fromCharCode(i%n+97,Math.floor(i/n)+97)
  const won=g.result.winner,why=g.result.reason
  const end=won<0?'0':(won?'W+':'B+')+(g.result.details?Math.abs(g.result.details.diff):why==='超时'?'T':'R')
  const placed=hc?'HA['+hc+']AB'+s.b.map((v,i)=>v?'['+pt(i)+']':'').join('')+'PL[W]':''
  const body=g.moves.map(m=>';'+(m.p?'W':'B')+'['+(m.to==null?'':pt(m.to))+']').join('')
  return ['sgf','(;GM[1]FF[4]CA[UTF-8]RU[Chinese]SZ['+n+']KM['+komi+']PB['+clean(g.players[0].name)+']PW['+clean(g.players[1].name)+']DT['+date(g.ended)+']RE['+end+']'+placed+body+')']
 }
 const lines=[names[k]+'　'+date(g.ended,true),summary(g.cfg),...g.players.map((p,i)=>side(g.cfg,i)+' '+p.name),verdict(g)+' '+g.result.reason,'']
 if(k==='flight')for(let p=0;p<g.cfg.count;p++)lines.push(side(g.cfg,p)+' · 已抵达 '+g.s.b.slice(p*4,p*4+4).filter(i=>i===56).length+' 架')
 if(k==='estate')for(let p=0;p<g.cfg.count;p++)lines.push(side(g.cfg,p)+' · 现金 '+g.s.cash[p]+' · '+(g.s.out.includes(p)?'出局':'地契 '+g.s.owner.filter(i=>i===p).length+' 份'))
 if(k==='army')for(const [p,arr] of g.cfg.layouts.entries())lines.push(side(g.cfg,p)+' · 从前线开始的六排',...Array.from({length:6},(_,i)=>arr.slice(i*5,i*5+5).map(t=>ranks[t]||'空位').join('　')))
 if(k==='gobang'&&g.cfg.hc)lines.push('预放黑子 '+rebuild(g.cfg,[])[0].b.flatMap((v,i)=>v?[coord(i,g.cfg.n)]:[]).join(' '))
 lines.push(...g.moves.map((m,j)=>(j+1)+'　'+side(g.cfg,m.p)+'　'+(k==='star'&&m.path?m.path.map(labelStar).join(' → '):m.note)+'　'+(m.call||'')))
 return ['txt','\uFEFF'+lines.join('\n')]
}
function exportGame(g){
 const [ext,body]=asFile(g),el=document.createElement('a')
 el.href=URL.createObjectURL(new Blob([body],{type:'text/plain;charset=utf-8'}))
 el.download=names[g.cfg.kind]+'-'+g.code+'-'+date(g.ended)+'.'+ext;el.click()
 setTimeout(()=>URL.revokeObjectURL(el.href),2500)
}
export function reviewAction(a,x){
 const v=ui.review
 if(!v)return
 const g=v.game,i=v.i,b=v.branches[i]?.find(t=>t.id===x)
 switch(a){
  case 'start':return jump(0)
  case 'prev':return jump(i-1)
  case 'play':return autoplay()
  case 'next':return jump(i+1)
  case 'end':return jump(v.states.length-1)
  case 'jump':return jump(+x)
  case 'reviewZoom':v.zoom=!v.zoom;return renderBoard()
  case 'dark':v.dark=!v.dark;return renderBoard()
  case 'showEnd':return finale(ui.kind,g.result,verdict(g),true)
  case 'reviewTab':v.tab=x;return showScores()
  case 'sand':stopAuto(v);renderBoard();return openSand()
  case 'quick':case 'deep':case 'allAnalysis':return analyze(a)
  case 'stopAnalysis':v.ctrl?.abort();return
  case 'export':return exportGame(g)
  case 'tryPV':stopAuto();return openSand(value(v,i)?.pv||[],'参考走法')
  case 'loadLine':stopAuto();return openSand(b.line,b.label)
  case 'lineEval':return analyze('deep',x)
  case 'rename':stopAuto();return dialog('rename','重命名分支',`<form id="renameForm" data-ply="${i}" data-branch="${esc(x)}"><input name="label" maxlength="18" autofocus value="${esc(b.label)}" required><button class="btn primary wide" type="submit">保存</button></form>`)
  case 'remove':stopAuto();return confirmIt('删除分支','删除私人分支「'+esc(b.label)+'」？',async()=>{
   v.branches[i]=(await api('deleteLine',{game:g.game,ply:i,branch:x})).branches
   showReview()
  },'删除',true)
 }
}
