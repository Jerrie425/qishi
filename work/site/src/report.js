// An estimate for this application. Each move belongs to the player who made it.
// Differences in an already decided endgame count less than a swing near equality.
const sideName=c=>c==='red'?'红方':'黑方'
const strength=v=>v.terminal||v.mate?Math.sign(v.score):Math.tanh(v.score/560)
export function rankMove(m,a,b){
 if(!m||!a||!b||!a.pv?.length)return null
 const first=a.pv[0],sign=m.side==='red'?1:-1
 const same=first.from===m.from&&first.to===m.to
 const lost=same?0:Math.max(0,sign*(strength(a)-strength(b)))
 const cp=sign*(a.score-b.score)
 const forced=a.mate*sign>0
 const found=b.mate*sign>0||b.terminal&&b.score*sign>0
 const threat=b.mate*sign<0&&!(a.mate*sign<0)
 const tactical=/抽|打死车|捉双|串打|闪击|闪将/.test(m.call)
 let label='',priority=0
 if(b.terminal&&found){label='妙手';priority=1.6}
 else if(!same&&forced&&!found){label='漏杀';priority=3.9}
 else if(!same&&(threat||lost>.73&&strength(b)*sign<-.35)){label='败着';priority=3.5}
 else if(!same&&lost>=.32&&cp>140){label='失误';priority=2.6}
 else if(!same&&lost>.12&&cp>75){label='疑问手';priority=1}
 else if(same&&(tactical||!forced&&found||forced&&m.check)){label='妙手';priority=1.4}
 else if(same)label='首选'
 const penalty=label==='漏杀'?Math.max(.5,lost):label==='败着'?Math.max(.62,lost):lost
 return {label,accuracy:100*Math.exp(-2.2*penalty),priority:priority+Math.min(1,lost)+.01*(m.check?2:m.capture?1:0),same,side:m.side,note:m.note,alternative:first.note}
}
export function reportFor(game,values){
 const data=game.moves.map((m,i)=>{const entry=rankMove(m,values[i],values[i+1]);return entry&&{...entry,ply:i+1}}).filter(Boolean)
 const stats={}
 for(const side of ['red','black']){
  const rows=data.filter(x=>x.side===side)
  const accuracy=rows.length?Math.round(rows.reduce((v,x)=>v+x.accuracy,0)/rows.length):null
  stats[side]={accuracy,count:rows.length,best:rows.filter(x=>x.same).length,good:rows.filter(x=>x.label==='妙手').length,bad:rows.filter(x=>['败着','失误','漏杀'].includes(x.label)).length}
 }
 const top=data.slice().sort((x,y)=>y.priority-x.priority||y.ply-x.ply).slice(0,3)
 const accuracy=s=>stats[s].accuracy==null?'—':stats[s].accuracy+'%'
 const key=top[0],end=game.result||{}
 const issue=key&&['败着','失误','漏杀','疑问手'].includes(key.label)
 const conclusion=end.winner?sideName(end.winner)+'以'+(end.call||end.reason)+'取胜。':'双方和棋。'
 let text=game.moves.length?'全局 '+game.moves.length+' 手。'+conclusion:'本局没有落子，无可评估着法。'
 if(end.reason==='认输'||end.reason==='超时')text='全局 '+game.moves.length+' 手，'+sideName(end.winner==='red'?'black':'red')+end.reason+'。'
 if(key&&issue)text+='第 '+key.ply+' 手，'+sideName(key.side)+'走出「'+key.note+'」'+(key.label==='漏杀'?'错过杀机':'，局势转差')+'。建议回看「'+key.alternative+'」的变化。'
 else if(key&&key.label==='妙手')text+='第 '+key.ply+' 手，'+sideName(key.side)+'的「'+key.note+'」是本局亮点。'
 else if(key)text+='按当前搜索结果，双方没有明显的漏杀或大幅失分。'
 return {stats,top,text,red:accuracy('red'),black:accuracy('black')}
}

