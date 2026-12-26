import {Xiangqi} from 'elephantops/xiangqi'
import {parseFen,makeFen,INITIAL_FEN} from 'elephantops/fen'
import {roleToChar} from 'elephantops/util'
import {between} from 'elephantops/attacks'
export const initial=INITIAL_FEN
export const pos=fen=>Xiangqi.fromSetup(parseFen(fen).unwrap()).unwrap()
export const fen=b=>makeFen(b.toSetup())
export const opp=c=>c==='red'?'black':'red'
export const color=c=>c==='red'?'红方':c==='black'?'黑方':'和棋'
export const file=i=>i%9, rank=i=>Math.floor(i/9)
export const coord=i=>'abcdefghi'[file(i)]+rank(i)
export const uci=m=>coord(m.from)+coord(m.to)
export const parseMove=s=>{const f=i=>s.charCodeAt(i)-97+9*Number(s[i+1]);return {from:f(0),to:f(2)}}
export function token(p){if(!p)return '';let s=roleToChar(p.role);return p.color==='red'?s.toUpperCase():s}
export const names={K:'帅',A:'仕',B:'相',N:'马',R:'车',C:'炮',P:'兵',k:'将',a:'士',b:'象',n:'马',r:'车',c:'炮',p:'卒'}
export function notation(b,{from:a,to:d}){
 const p=b.board.get(a);if(!p)return ''
 const red=p.color==='red',num=i=>red?'零一二三四五六七八九'[i]:String(i),col=i=>num(red?9-file(i):file(i)+1)
 const group=[...b.board.pieces(p.color,p.role)].filter(i=>file(i)===file(a)).sort((x,y)=>red?y-x:x-y)
 const name=names[token(p)],fwd=(rank(d)-rank(a))*(red?1:-1)
 let who=name+col(a)
 if(group.length>1&&!['advisor','elephant'].includes(p.role)){
  const order=group.indexOf(a)
  who=(order===0?'前':order===group.length-1?'后':group.length===3?'中':num(order+1))+name
  if(p.role==='pawn'){const others=[...b.board.pieces(p.color,p.role)].filter(i=>file(i)!==file(a)).map(file);if(new Set(others).size<others.length)who=who[0]+col(a)}
 }
 return who+(fwd===0?'平':fwd>0?'进':'退')+(file(d)!==file(a)?col(d):num(Math.abs(fwd)))
}
export function setup(remove=[]){
 const b=Xiangqi.default()
 for(const i of remove){if(!Number.isInteger(i)||i<0||i>89||!b.board.get(i)||b.board.get(i).role==='king')throw Error('请保留将帅，只能移除开局棋子');b.board.take(i)}
 const f=fen(b);let q;try{q=pos(f)}catch{throw Error('让子后将帅照面或已被将军，请调整让子')}
 if(q.isCheck()||!q.hasDests()||bare(q))throw Error('请保留双方可以正常开局的阵形')
 return f
}
function bare(b){const t=b.board;return t.pawn.isEmpty()&&t.horse.isEmpty()&&t.cannon.isEmpty()&&t.chariot.isEmpty()}
export function mapDests(b,c=b.turn){let p=b.clone();p.turn=c;let m={};for(const [a,ds]of p.allDests())m[a]=[...ds].filter(i=>p.board.get(i)?.role!=='king');return m}
export function threats(b,side){
 const p=b.clone();p.turn=side
 const set=new Set()
 for(const from of p.board[side])for(const to of p.dests(from))if(p.board.get(to)&&p.board.get(to).role!=='king')set.add(to)
 return [...set]
}
const major={chariot:9,horse:4,cannon:4}
function attacks(b,player,i){
 const p=b.clone();p.turn=player
 return [...p.dests(i)].filter(n=>major[p.board.get(n)?.role]).sort((a,d)=>major[p.board.get(d).role]-major[p.board.get(a).role])
}
function stillCaught(b,attacker,t){
 for(const [from,ds]of b.allDests())for(const to of ds){
  let q=b.clone();q.play({from,to})
  if(!q.isLegal({from:attacker,to:t===from?to:t}))return false
 }
 return true
}
function finisher(b,m){
 const board=b.board,side=opp(b.turn),k=board.kingOf(b.turn),x=file(k),y=rank(k)
 const by=role=>[...board.pieces(side,role)], all=[...b.ctx().checkers],has=(i,role)=>board.get(i)?.role===role
 const mount=c=>[...between(k,c)].find(t=>board.get(t)!=null)
 const screenDistance=s=>Math.abs(file(s)-x)+Math.abs(rank(s)-y)
 const horses=by('horse'),cannons=by('cannon'),rooks=by('chariot')
 const cannon=all.find(i=>has(i,'cannon')),rook=all.find(i=>has(i,'chariot')),horse=all.find(i=>has(i,'horse'))
 const rank0=b.turn==='red'?0:9,depth=s=>Math.abs(rank(s)-rank0)
 const index=s=>Math.abs(4-file(s)),sameFile=i=>file(i)===x, sameRank=i=>rank(i)===y
 if(cannon!=null){
  const front=mount(cannon)
  if(board.get(front)?.color===side&&has(front,'cannon'))return '重炮'
  if(board.get(front)?.color===side&&has(front,'horse')&&screenDistance(front)===2)return '马后炮'
 }
 if(all.length>=2)return '双将'
 if(horse!=null){
  if(index(horse)===2&&depth(horse)===1&&depth(k)===0)return '卧槽马'
  if(index(horse)===1&&depth(horse)===2&&depth(k)===0)return '挂角马'
 }
 if(rook!=null){
  if(cannons.some(c=>sameFile(c)&&file(c)===4)&&cannons.some(c=>depth(c)===0&&file(c)!==4))return '天地炮'
  if(cannons.length===2&&((file(cannons[0])===file(rook)&&file(cannons[1])===file(rook))||(rank(cannons[0])===rank(rook)&&rank(cannons[1])===rank(rook)))&&between(cannons[0],cannons[1]).has(rook))return '夹车炮'
  if(cannons.some(c=>file(c)===4&&sameFile(c)&&[...between(k,c)].filter(j=>board.get(j)).length===2)&&sameRank(rook))return '铁门栓'
  if(rooks.some(r=>r!==rook&&((sameFile(rook)&&Math.abs(file(r)-x)===1)||(sameRank(rook)&&Math.abs(rank(r)-y)===1))))return '双车错'
  if(horses.some(h=>index(h)===2&&depth(h)===2&&depth(k)===0&&index(k)===0&&!board.get(h+Math.sign(4-file(h)))&&!board.get(h+(rank0?9:-9))))return '钓鱼马'
  if(horses.some(h=>index(h)===1&&Math.abs(depth(h)-depth(k))===2&&index(k)===1&&Math.sign(file(h)-4)!==Math.sign(x-4)))return '八角马'
  if(horses.some(h=>index(h)===2&&depth(h)===3&&index(k)===1&&Math.sign(file(h)-4)===Math.sign(x-4)))return '侧面虎'
  if(horses.some(h=>index(h)===1&&depth(h)===1&&depth(rook)===1&&file(h)!==file(rook)))return '列马车'
  if(cannons.length&&depth(k)===0&&sameFile(rook)&&index(k)===1&&cannons.some(c=>depth(c)===0)&&board.kingOf(side)%9===4)return '海底捞月'
 }
 if(cannon!=null){
  if(by('cannon').some(i=>i!==cannon&&((sameFile(i)&&sameRank(cannon))||(sameRank(i)&&sameFile(cannon)))))return '天地炮'
  const homeAdvisors=[k-1,k+1,k+(rank0?-9:9)].filter(i=>has(i,'advisor')&&board.get(i).color===b.turn)
  if(board.get(mount(cannon))?.color===b.turn&&depth(k)===0&&index(k)===0&&homeAdvisors.length===2)return '闷宫'
 }
 const ownKing=board.kingOf(side)
 if(Math.abs(file(ownKing)-x)===1&&[...between(ownKing,k+file(ownKing)-x)].every(n=>!board.get(n)))return '对面笑'
 const escapes=[k+1,k-1,k-9,k+9].filter(n=>n>=0&&n<90&&index(n)<=1&&depth(n)<3)
 if(escapes.length&&escapes.every(n=>board.get(n)?.color===b.turn))return '闷杀'
 return '绝杀'
}
const openings={c3c4:'仙人指路',g3g4:'仙人指路',b0c2:'起马局',h0g2:'起马局',c0e2:'飞相局',g0e2:'飞相局',h2e2:'当头炮',b2e2:'当头炮'}
export function play(f,m,ply=0){
 const b=pos(f),side=b.turn,valid=x=>Number.isInteger(x)&&x>=0&&x<90
 if(!valid(m.from)||!valid(m.to)||!b.isLegal(m)||b.board.get(m.to)?.role==='king')throw Error('这一步不符合象棋规则')
 const capture=token(b.board.get(m.to)),note=notation(b,m),piece=token(b.board.get(m.from))
 const prior=attacks(b,side,m.from)
 b.play(m)
 const check=b.isCheck(),end=!b.hasDests(),targets=attacks(b,side,m.to)
 let call='',result=null
 if(end){call=check?finisher(b,m):'困毙';result={winner:side,reason:check?'将死':'困毙',call}}
 else if(bare(b))result={winner:'',reason:'双方无进攻子力'}
 else if(check){
  const t=targets.find(s=>stillCaught(b,m.to,s))
  call=t!==undefined?'将军抽'+names[token(b.board.get(t))]:b.ctx().checkers.has(m.to)?'将军':'闪将'
 }else if(targets.some(t=>b.board.get(t).role==='chariot'&&stillCaught(b,m.to,t)))call='打死车'
 else if(targets.length>=2&&targets.some(n=>!prior.includes(n)))call='捉双'
 else if(capture)call='吃'
 else if(!ply)call=openings[uci(m)]||''
 else if(piece.toLowerCase()==='r'&&targets.some(i=>{let dx=file(i)-file(m.to),dy=rank(i)-rank(m.to),j=i+Math.sign(dx)+9*Math.sign(dy)
  while(j>=0&&j<90&&(!dx||rank(j)===rank(i))){const p=b.board.get(j);if(p)return p.color===b.turn&&major[p.role];j+=Math.sign(dx)+9*Math.sign(dy)}return false}))call='串打'
 else if(!targets.length){const before=pos(f);for(const i of b.board[side]){if(i===m.to||!['cannon','chariot','horse'].includes(b.board.get(i).role))continue
  if(attacks(b,side,i).some(n=>!attacks(before,side,i).includes(n))){call='闪击';break}
 }}
 return {from:m.from,to:m.to,piece,side,capture,note,call,check,targets,fen:fen(b),result}
}
export const key=f=>f.split(' ').slice(0,2).join(' ')
export function adjudicate(start,moves){
 const h=moves.at(-1)
 if(h.result)return h.result
 const matches=[start,...moves.map(m=>m.fen)].flatMap((f,i)=>key(f)===key(h.fen)?[i]:[])
 if(matches.length>=3){
  const loop=moves.slice(matches.at(-3))
  const all=(c,fn)=>loop.filter(m=>m.side===c).every(fn)
  for(const kind of ['长将','长捉']){
   const rule=(c)=>kind==='长将'?all(c,m=>m.check):all(c,m=>!m.check&&m.targets.length>0&&m.piece.toLowerCase()!=='p'&&m.piece.toLowerCase()!=='k')&&loop.every((m,i)=>m.side!==c||m.targets.includes(loop[(i+1)%loop.length].from))
   const a=rule('red'),d=rule('black')
   if(a!==d)return {winner:a?'black':'red',reason:kind+'判负'}
  }
  return {winner:'',reason:'同一局面三次重复'}
 }
 if(moves.length>=120&&moves.slice(-120).every(m=>!m.capture))return {winner:'',reason:'连续 60 回合未吃子'}
 return null
}
