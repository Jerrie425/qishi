import {travelControls} from './travel-controls.js'
import {isDice} from './dice.js'
import {$,ui,api,esc,btn,tool,val,dialog,close,toast,resetSelection,icon,disabled,active,sound,verdict,now,duration} from './shared.js'
import {play,key,rebuild,actionOf,side} from './rules.js'
import {hidden,flag,isHQ,mine,ranks,coordArmy} from './army.js'
import {board,keepView} from './board.js'
import {routeTools,roomBoard,scoring} from './room.js'
import {area} from './grid.js'
import {moveFx} from './motion.js'
export function closeSand(){
 if(!ui.sand)return
 ui.sand=null;ui.manual=false;resetSelection()
 $('#sandbox').replaceChildren();document.body.classList.remove('sanding')
 $('#workspace').inert=false;roomBoard()
}
export function sandNow(){
 const q=ui.sand
 return q.states[q.i]
}
export function openSand(line=[],name=''){
 const v=ui.review,r=v?.game||ui.r
 if(!r)return
 const i=v?.i??r.moves.length
 const src=v?v.states[i]:r.s
 if(src.scoring||v&&v.i===r.moves.length&&(isDice(src.kind)||r.result.lines||r.result.winners||['逼和','五次重复','75 回合规则','满盘和棋','子力不足'].includes(r.result.reason)))throw Error('已进入终局，请回到前一步推演')
 const mystery=src.ranks?.flatMap((t,j)=>t===hidden?[j]:[])||[]
 const origin=structuredClone(src)
 for(const j of mystery)origin.ranks[j]=isHQ(j)?flag:4
 const keys=v?v.states.slice(0,i+1).map(key):r.s.kind==='army'||r.s.kind==='star'||isDice(r.s.kind)?[key(src)]:rebuild(r.cfg,r.moves).map(key)
 close();resetSelection();ui.manual=false
 ui.sand={base:i,i:0,r,keys,states:[origin],list:[],outcomes:[],name,flip:ui.flip,mystery,assume:false}
 document.body.classList.add('sanding');$('#workspace').inert=true
 for(const m of line){
  try{tryMove(m,false)}catch(e){toast(e.message);break}
 }
 renderSand()
}
export function tryMove(m,visible=true){
 const q=ui.sand,old=sandNow()
 if(q.outcomes[q.i-1]||old.scoring)throw Error('推演已结束，可以退回上一步')
 if(q.i>=120)throw Error('单次推演最多 120 手')
 const keys=[...q.keys,...q.states.slice(1,q.i+1).map(key)]
 const change=play(old,m,keys)
 q.list.splice(q.i);q.states.splice(q.i+1);q.outcomes.splice(q.i)
 q.list.push(change.m);q.states.push(change.s);q.outcomes.push(change.result);q.i++
 resetSelection()
 if(visible){renderSand();moveFx($('#sandBoard .board'),change.s,old,change.m,{seat:q.r.me,flip:q.flip,quiet:true})}
}
export function sandNotice(){
 const q=ui.sand,r=ui.r
 if(!q||!r||ui.review||!$('#sandSession'))return
 const before=now()-r.since,p=r.s.turn
 const step=Math.min(r.left[p]??Infinity,r.cfg.clocks[p].step*1000||Infinity)
 const time=Number.isFinite(step)&&!r.s.scoring?' · '+duration(Math.max(0,step-before)):''
 $('#sandSession').textContent=(r.s.scoring?'实战已进入数子':r.s.turn===r.me?'实战轮到你':'实战 '+side(r.cfg,r.s.turn)+'行棋')+time+(r.moves.length!==q.base?' · 实战已更新':'')
}
export function renderSand(){
 const q=ui.sand
 if(!q)return
 const s=sandNow(),r=q.r,last=q.list[q.i-1],result=q.outcomes[q.i-1]
 const isReview=!!ui.review
 const over=!!result||s.scoring
 const showAssumptions=q.mystery.length>0&&q.i===0
 const restore=keepView('sandBoard',q.zoom,q.flip)
 const first=!$('#sandbox .sandPanel')
 $('#sandbox').innerHTML=`<div class="sandCurtain${first?'':' kept'}"><section class="sandPanel panel" role="dialog" aria-modal="true" aria-label="沙盘">
 <div class="sandTitle"><h2>沙盘</h2><span id="sandSession">${isReview?'从第 '+q.base+' 手推演':'实战计时继续'}</span>${(s.kind==='army'&&s.players===4||isDice(s.kind))?tool('sandZoom',q.zoom?'reset':'search',q.zoom?'还原棋盘':'放大棋盘'):''}${tool('sandFlip','flip','翻转沙盘')}${tool('sandClose','close','退出沙盘')}</div>
 ${q.mystery.length?`<div class="guessNote"><span>暗子按营长推演，暗本营按军旗推演。${q.i?'':'可点“设暗子”调整。'}</span>${showAssumptions?btn('assume','设暗子','compact'+active(q.assume)):''}</div>`:''}
 <div id="sandBoard" class="boardPortal ${q.zoom?'zoom':''}">${board(s,{cfg:r.cfg,sandbox:true,seat:r.me,flip:q.flip,selected:ui.selected,route:ui.route,manual:ui.manual,last,assumed:q.i?[]:q.mystery,score:s.scoring?area(s):null,lines:result?.lines})}</div>
 <div class="sandInfo">
  <b>${result?verdict({cfg:r.cfg,result})+' · '+result.reason:s.scoring?'推演至数子':side(r.cfg,s.turn)+'走棋'}</b>
  <span>${q.i} / ${q.list.length} 手${last?'　'+esc(last.note):''}</span>
  ${s.kind==='go'&&!over?btn('pass','停一手','compact','pass'):s.kind==='star'&&!over?btn('manual','逐跳','compact'+active(ui.manual),'route'):''}
 </div>
 ${!over?travelControls(s,r.cfg,s.turn,last,true):''}
 ${routeTools()}
 <div class="sandTools">
  ${tool('sandReset','reset','重置沙盘',disabled(!q.list.length))}
  ${tool('sandUndo','undo','退一步',disabled(!q.i))}
  ${tool('sandRedo','redo','进一步',disabled(q.i===q.list.length))}
  ${isReview?btn('saveVariation','保存分支','primary compact','save',disabled(!q.i)):btn('sandClose','返回实战','primary compact','back')}
 </div>
 </section></div>`
 restore();sandNotice()
}
export function pickAssumption(i){
 const q=ui.sand
 if(!q?.assume)return false
 if(q.i!==0||!q.mystery.includes(i))throw Error('请点一个带虚线的暗子')
 ui.guessCell=i
 dialog('guess','假设 '+coordArmy(i)+' 的棋子',`<p class="hint">只影响这次本地推演，实际身份仍由服务器保密。</p><div class="guesses">${ranks.slice(1,13).map((t,j)=>btn('assumeRank',t,active(q.states[0].ranks[i]===j+1),'',val(j+1)+disabled(j+1===flag&&!isHQ(i)||j+1===mine&&(i>=120||i%30<20||Math.floor(i/30)!==q.states[0].b[i]-1)))).join('')}</div>`)
 return true
}
export function saveVariation(){
 const q=ui.sand
 if(!q.i)return
 dialog('saveBranch','保存私人分支',`<form id="lineForm"><p class="hint">第 ${q.base} 手之后的 ${q.i} 手推演，仅你可见。</p><label class="field">分支名<input name="label" placeholder="${esc(q.list[0].note)} · ${q.i} 手" value="${esc(q.name)}" maxlength="18" autofocus></label><button class="btn primary wide" type="submit">保存</button></form>`)
}
export async function saveBranch(name){
 const q=ui.sand,v=ui.review
 const resp=await api('saveLine',{game:v.game.game,ply:q.base,line:q.list.slice(0,q.i).map(actionOf),label:name})
 if(!q||q!==ui.sand||!v||v!==ui.review)return
 v.branches[q.base]=resp.branches
 close();closeSand();toast('已保存私人分支')
}
export function sandAction(a,v){
 const q=ui.sand
 if(!q)return
 if(a==='sandClose')return closeSand()
 if(a==='saveVariation')return saveVariation()
 if(a==='sandZoom'){q.zoom=!q.zoom;return renderSand()}
 if(a==='sandFlip')q.flip=!q.flip
 if(a==='sandReset'){q.list=[];q.states.length=1;q.outcomes=[];q.i=0}
 if(a==='assume')q.assume=!q.assume
 if(a==='assumeRank'){
  q.states[0].ranks[ui.guessCell]=+v
  q.states.length=1;q.list=[];q.outcomes=[];q.assume=false;close()
 }
 if(a==='sandUndo'&&q.i>0)q.i--
 if(a==='sandRedo'&&q.i<q.list.length)q.i++
 resetSelection();renderSand()
}
