import test from 'node:test'
import assert from 'node:assert/strict'
import {Chess} from 'chess.js'
import {defaults,validate,initial,play,rebuild,rotate,key,markDead,scored,timeout} from '../src/club/rules.js'
import {runs,area,cluster,handicap} from '../src/club/grid.js'
import {locations,camps,paths,validRoute,retire,jumps,arrive} from '../src/club/star.js'
import {sq,westMoves,westState,intendedClaim} from '../src/club/west.js'
const fresh=k=>initial(validate(defaults(k)))
function seq(k,line){
 const d=validate(defaults(k)),moves=[],s0=initial(d),keys=[key(s0)]
 let s=s0,result
 for(const x of line){
  const move=typeof x==='string'?{from:sq(x.slice(0,2)),to:sq(x.slice(2,4)),promo:x[4]}:typeof x==='number'?{to:x}:x
  const y=play(s,move,keys)
  moves.push(y.m);keys.push(key(y.s));s=y.s;result=y.result
  assert.deepEqual(rebuild(d,moves).at(-1),s)
 }
 return {s,result,m:moves.at(-1),moves}
}
for(const [dx,d] of [[1,'横'],[15,'竖'],[16,'斜'],[14,'反斜']])test('五子棋 · '+d+'向连珠与界外处理',()=>{
 const first=95,steps=[first,1,first+dx,4,first+dx*2,9,first+dx*3,11,first+dx*4]
 const game=seq('gobang',steps)
 assert.equal(game.result.winner,0)
 assert.equal(game.result.lines[0].length,5)
 assert.throws(()=>play(game.s,{to:1}))
 assert.throws(()=>play(game.s,{to:225}))
})
test('五子棋 · 长连、正好五子、双线与跨行假连',()=>{
 const s=fresh('gobang')
 for(const i of [60,61,62,64,65])s.b[i]=1
 assert.equal(play(s,{to:63}).result.call,'长连')
 assert.equal(play({...s,exact:true},{to:63}).result,null)
 s.b.fill(0);for(const t of [12,13,14,15])s.b[t]=1
 assert.equal(play(s,{to:16}).result,null)
 s.b.fill(0);for(const t of [110,111,113,114,82,97,127,142])s.b[t]=1
 assert.equal(play(s,{to:112}).result.call,'双线连五')
})
test('围棋 · 提子、禁止自填、提子后有气、全局同形',()=>{
 const d=validate({...defaults('go'),n:9}),s=initial(d)
 s.b[0]=2;s.b[1]=1
 const a=play(s,{to:9})
 assert.deepEqual(a.m.cap,[0]);assert.equal(a.s.taken[0],1)
 assert.throws(()=>play(a.s,{to:0}),/无气/)
 assert.throws(()=>play(s,{to:9},[key(a.s)]),/重复/)
 s.b.fill(0);for(const i of [1,9,11,19])s.b[i]=2
 for(const i of [0,2,18,20,12,28])s.b[i]=1
 assert.equal(play(s,{to:10}).m.cap.length,4)
})
test('围棋 · 真劫禁入与停着、死子、数子、贴目',()=>{
 const s=initial(validate({...defaults('go'),n:9}))
 for(const i of [1,9,19])s.b[i]=1
 for(const i of [10,2,12,20])s.b[i]=2
 const taken=play(s,{to:11})
 assert.equal(taken.m.cap.length,1)
 assert.throws(()=>play(taken.s,{to:10},[key(s),key(taken.s)]),/重复/)
 const one=play(taken.s,{op:'pass'}),two=play(one.s,{op:'pass'})
 assert.equal(two.s.scoring,true)
 assert.throws(()=>play(two.s,{to:40}),/数子/)
 const dead=markDead(two.s,[],12)
 assert.deepEqual(markDead(two.s,dead,12),[])
 const a=area(two.s,dead)
 assert.equal(a.total[0]+a.total[1]+a.neutral,81+s.komi)
 assert.ok(scored(two.s,dead).reason)
 for(const n of [9,13,19])for(let i=0;i<10;i++)assert.equal(new Set(handicap(n,i)).size,i)
})
test('国际象棋 · 开局 20 步、王车易位与吃过路兵',()=>{
 assert.equal(westMoves(fresh('chess')).length,20)
 const castle=seq('chess',['e2e4','e7e5','g1f3','b8c6','f1c4','g8f6','e1g1'])
 assert.equal(castle.s.pc[sq('f1')],'R')
 assert.equal(castle.s.pc[sq('g1')],'K')
 assert.equal(castle.m.call,'王车易位')
 const ep=seq('chess',['e2e4','a7a5','e4e5','d7d5','e5d6'])
 assert.equal(ep.m.call,'吃过路兵')
 assert.equal(ep.s.pc[sq('d5')],'')
 assert.throws(()=>play(fresh('chess'),{from:sq('e1'),to:sq('g1')}))
})
test('国际象棋 · 升变四选、无子力、将死',()=>{
 const s=westState(new Chess('4k3/P7/8/8/8/8/8/4K3 w - - 0 1'))
 assert.throws(()=>play(s,{from:8,to:0}))
 for(const promo of 'qrbn')assert.equal(play(s,{from:8,to:0,promo}).s.pc[0],promo.toUpperCase())
 assert.equal(timeout(s).winner,-1)
 const g=seq('chess',['f2f3','e7e5','g2g4','d8h4'])
 assert.equal(g.result.winner,1);assert.equal(g.m.note,'Qh4#')
})
test('国际象棋 · 三次重复可申请、第五次自动和棋',()=>{
 const line=['g1f3','g8f6','f3g1','f6g8']
 assert.equal(seq('chess',[...line,...line]).s.claim,'三次重复')
 assert.equal(seq('chess',[...line,...line,...line,...line]).result.winner,-1)
})
test('国际象棋 · 落子前检查让子开局重复、50 回合与自动终局',()=>{
 const cfg=validate({...defaults('chess'),remove:[sq('a1')]})
 const r={cfg,s:initial(cfg),moves:[]}
 const keys=[key(r.s)]
 for(const [i,uci] of ['g1f3','g8f6','f3g1','f6g8','g1f3','g8f6','f3g1','f6g8'].entries()){
  const move={from:sq(uci.slice(0,2)),to:sq(uci.slice(2))}
  assert.equal(intendedClaim(r,move),i===7?'三次重复':undefined)
  const step=play(r.s,move,keys)
  r.moves.push(step.m);r.s=step.s;keys.push(key(r.s))
 }
 const position=half=>({cfg:defaults('chess'),moves:[],s:westState(new Chess('4k3/8/8/8/8/8/P7/4K2R w - - '+half+' 51'))})
 const rook={from:sq('h1'),to:sq('h2')}
 assert.equal(intendedClaim(position(99),rook),'50 回合规则')
 assert.equal(intendedClaim(position(99),{from:sq('a2'),to:sq('a3')}),undefined)
 assert.equal(intendedClaim(position(149),rook),undefined)
})
test('跳棋 · 121 孔、六座、走一步、连续跳且中间棋子保留',()=>{
 assert.equal(locations.length,121)
 for(const a of camps)assert.equal(a.length,10)
 for(const count of [2,3,4,6]){
  const s=initial(validate({...defaults('star'),count}))
  assert.equal(s.b.filter(Boolean).length,count*10)
  const moves=s.b.flatMap((v,i)=>v===1?[...paths(s,i).values()]:[])
  assert.ok(moves.length>=6)
 }
 const s=fresh('star');s.b.fill(0)
 const ix=q=>locations.findIndex(a=>a.q===q&&a.r===0)
 for(const i of [-4,-3,-1,1,3])s.b[ix(i)]=1
 const m={from:ix(-4),to:ix(4)}
 const y=play(s,m)
 assert.equal(y.m.path.length,5);assert.equal(y.s.b.filter(Boolean).length,5)
 assert.throws(()=>play(s,{...m,path:[ix(-4),ix(4)]}))
 assert.throws(()=>play(s,{...m,path:[ix(-4),ix(-2),ix(-4),ix(4)]}))
})
test('跳棋 · 等距跳、先到终点、多人退出与跳过已退出席位',()=>{
 const s=fresh('star'),ix=q=>locations.findIndex(a=>a.q===q&&a.r===0)
 s.b.fill(0);s.b[ix(-2)]=1;s.b[ix(0)]=2
 assert.equal(paths(s,ix(-2)).has(ix(2)),false);s.bridge=true
 assert.equal(paths(s,ix(-2)).has(ix(2)),true)
 s.b.fill(0);for(const j of camps[3])s.b[j]=1
 const t=camps[3].at(-1);s.b[t]=0
 const f=locations.find(x=>x.camp===-1&&Math.hypot(x.x-locations[t].x,x.y-locations[t].y)<1.001)
 s.b[f.id]=1;assert.equal(play(s,{from:f.id,to:t}).result.winner,0)
 const three=initial(validate({...defaults('star'),count:3}))
 const a=retire(three,0,'认输');assert.equal(a.s.turn,1);assert.equal(a.result,null)
 assert.equal(retire(a.s,2,'认输').result.winner,1)
})
test('棋室 · 让子配置与换边',()=>{
 const cfg=defaults('chess');cfg.remove=[63];cfg.separate=true;cfg.clocks[0].total=120
 const d=validate(cfg)
 assert.equal(initial(d).pc[63],'')
 assert.deepEqual(rotate(d).cfg.remove,[7])
 assert.equal(rotate(d).cfg.clocks[1].total,120)
 assert.throws(()=>validate({...d,remove:[60]}))
 assert.throws(()=>validate({...d,clocks:[{total:-1}]}))
 assert.throws(()=>validate({...defaults('star'),count:5}))
})
