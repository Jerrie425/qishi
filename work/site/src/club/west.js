import {Chess} from 'chess.js'
export const alg=i=>'abcdefgh'[i%8]+(8-Math.floor(i/8))
export const sq=name=>(8-Number(name[1]))*8+name.charCodeAt(0)-97
export const man={k:'王',q:'后',r:'车',b:'象',n:'马',p:'兵'}
const load=s=>new Chess(s.fen,{skipValidation:true})
export function westState(g){
 const pc=g.board().flat().map(x=>x?(x.color==='w'?x.type.toUpperCase():x.type):'')
 const b=pc.map(t=>t?(t.toUpperCase()===t?1:2):0)
 const turn=g.turn()==='w'?0:1,check=g.isCheck()
 const king=pc.indexOf(turn?'k':'K')
 return {kind:'chess',n:8,players:2,b,pc,turn,check,king,attackers:check?g.attackers(alg(king),turn?'w':'b').map(sq):[],fen:g.fen()}
}
export function westStart(remove=[]){
 const g=new Chess()
 for(const i of remove){
  if(!Number.isInteger(i)||i<0||i>63||!g.get(alg(i))||g.get(alg(i)).type==='k')throw Error('只能让掉开局时的非王棋子')
  g.remove(alg(i))
 }
 const s=westState(g)
 if(g.isInsufficientMaterial()||s.check||g.isAttacked(alg(s.pc.indexOf('k')),'w')||!g.moves().length)throw Error('请保留可以正常开局的子力')
 return s
}
export function westMoves(s,from){
 const g=load(s)
 if(from!=null&&(!Number.isInteger(from)||from<0||from>63))return []
 return g.moves({verbose:true,...(from!=null?{square:alg(from)}:{})}).map(m=>({from:sq(m.from),to:sq(m.to),promo:m.promotion,note:m.san,hit:!!m.captured}))
}
export function matePotential(s,p){
 const side=s.pc.filter((_,i)=>s.b[i]===p+1).join('').toLowerCase().replace('k','')
 if(!side)return false
 if(/[rpq]/.test(side))return true
 if(load(s).isInsufficientMaterial())return false
 return side.length>=2||s.b.filter(x=>x===2-p).length>1
}
export const chessKey=fen=>fen.split(' ').slice(0,4).join(' ')
// Include the initial position, including any odds, in the repetition count.
export function intendedClaim({s,cfg,moves},move){
 if(s.claim)return // The current position already has its own claim button.
 const keys=[chessKey(westStart(cfg.remove).fen),...moves.map(m=>chessKey(m.fen))]
 return playWest(s,move,keys).s.claim
}
export function playWest(s,m,keys){
 const p=s.turn,{from,to}=m
 if(![from,to].every(i=>Number.isInteger(i)&&i>=0&&i<64)||s.b[from]!==1+p)throw Error('请选择己方棋子')
 const piece=s.pc[from].toLowerCase(),promote=piece==='p'&&(to<8||to>=56)
 if(promote&&!['q','n','r','b'].includes(m.promo))throw Error('请选择升变棋子')
 const game=load(s)
 let move
 try{move=game.move({from:alg(from),to:alg(to),...(promote?{promotion:m.promo}:{})})}
 catch{throw Error('这一步不符合国际象棋规则')}
 const next=westState(game)
 const key=chessKey(next.fen),reps=1+keys.filter(x=>x===key).length
 const half=Number(next.fen.split(' ')[4]),castle=move.isKingsideCastle()||move.isQueensideCastle(),ep=move.isEnPassant()
 const cap=move.captured?[ep?to+(p?-8:8):to]:[]
 let call=next.attackers.length>1?'双将':promote?'升变':ep?'吃过路兵':castle?'王车易位':next.check?'将军':cap.length?'吃子':''
 const event={p,from,to,note:move.san,cap,piece,fen:next.fen,call,...(promote?{promo:m.promo}:{}),...(castle?{rook:to>from?[from+3,from+1]:[from-4,from-1]}:{})}
 let result
 if(game.isCheckmate()){
  const by=next.pc[next.attackers[0]]?.toLowerCase()
  const label=promote?'升变将杀':next.attackers.length>1?'双将绝杀':({q:'王后将杀',r:'战车将杀',b:'主教将杀',n:'骑士将杀',p:'小兵将杀'})[by]||'将死'
  result={winner:p,reason:'将死',call:label,lines:next.attackers.map(i=>[i,next.king])}
 }else if(game.isStalemate())result={winner:-1,reason:'逼和'}
 else if(game.isInsufficientMaterial())result={winner:-1,reason:'子力不足'}
 else if(reps>=5)result={winner:-1,reason:'五次重复'}
 else if(half>=150)result={winner:-1,reason:'75 回合规则'}
 else if(reps>=3||half>=100)next.claim=reps>=3?'三次重复':'50 回合规则'
 if(next.claim)event.claim=next.claim
 return {s:next,m:event,result}
}
