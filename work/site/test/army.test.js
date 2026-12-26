import test from 'node:test'
import assert from 'node:assert/strict'
import {armyStart,playArmy,retireArmy,layoutFor,preset,validateLayout,pathsArmy,maskArmy,fight,field,hidden,flag,mine,bomb,engineer,general,canAct} from '../src/club/army.js'
import {validate,defaults,play,rebuild,rotate} from '../src/club/rules.js'
import {armyAnalysis} from '../club-army.mjs'
const cfg=(n=2)=>validate({...defaults('army'),count:n})
const bare=(n=2)=>{
 const s=armyStart(cfg(n));s.b.fill(0);s.ranks.fill(0)
 for(let p=0;p<n;p++)add(s,p*30+6,p,4)
 return s
}
function add(s,i,p,rank){s.b[i]=p+1;s.ranks[i]=rank;return s}
function drop(s,i){s.b[i]=0;s.ranks[i]=0}
test('军棋 · 每人 25 子及 2/4 人棋盘图，军旗大本营、炸弹、地雷布阵检查',()=>{
 for(const n of [2,4]){
  const c=cfg(n),s=armyStart(c)
  assert.equal(s.b.filter(Boolean).length,25*n)
  assert.equal(field(s).nodes.length,n===2?60:129)
  for(const [idx,arr] of field(s).rail.entries())for(const j of arr)assert.ok(field(s).rail[j].includes(idx))
 }
 for(let i=0;i<450;i++)assert.equal(layoutFor(i%4).filter(Boolean).length,25-i%4)
 for(const [i,t] of [[0,mine],[19,mine],[24,flag],[3,bomb]]){
  const a=preset(),from=a.indexOf(t)
  ;[a[i],a[from]]=[a[from],a[i]]
  assert.throws(()=>validateLayout(a))
 }
 const a=preset()
 ;[a[21],a[28]]=[a[28],a[21]]
 assert.equal(validateLayout(a)[28],mine)
 assert.throws(()=>cfg(3))
})
test('军棋 · 工兵排雷存活，炸弹排雷同归于尽，从排长至司令遇雷全灭，地雷不动',()=>{
 for(let rank=1;rank<=10;rank++){
  const s=bare();add(s,2,0,rank);add(s,32,1,mine)
  const {s:t}=play(s,{from:2,to:32})
  assert.equal(t.ranks[32],rank===engineer?engineer:rank===bomb?0:mine)
  assert.equal(t.b[32],rank===engineer?1:rank===bomb?0:2)
  assert.equal(t.ranks[2],0)
  assert.equal(pathsArmy(s,32).size,0)
 }
 assert.equal(fight(8,7),1);assert.equal(fight(7,7),0);assert.equal(fight(5,6),-1)
})
test('军棋 · 任一大本营不能出，吃掉非旗守军同样立即出局，撞雷未破营则继续',()=>{
 for(const hq of [56,58])for(const t of [3,flag,bomb,mine]){
  const s=bare(),from=hq-5
  add(s,from,0,t===mine?engineer:general);add(s,hq,1,t)
  assert.equal(pathsArmy(s,hq).size,0)
  assert.throws(()=>playArmy({...s,turn:1},{from:hq,to:hq-1}),/大本营/)
  const q=playArmy(s,{from,to:hq})
  assert.equal(q.result.winner,0)
  assert.equal(q.result.reason,'大本营失守')
  assert.deepEqual(q.s.out,[1]);assert.ok(!q.s.b.includes(2))
  if(t===mine){
   s.ranks[from]=general
   const keep=playArmy(s,{from,to:hq})
   assert.equal(keep.result,undefined);assert.equal(keep.s.ranks[hq],mine)
  }
 }
})
test('军棋 · 棋子尚在但全部不能移动立即判负，行营有子时不能进攻',()=>{
 const s=bare()
 add(s,31,0,5)
 assert.throws(()=>playArmy(s,{from:31,to:36}),/行营/)
 drop(s,36);add(s,51,1,mine);add(s,56,1,7);add(s,58,1,flag)
 assert.equal(canAct(s,1),false)
 const q=playArmy(s,{from:31,to:30})
 assert.equal(q.result.winner,0);assert.equal(q.result.reason,'无子可动')
})
test('军棋 · 铁路直行、障碍、工兵转弯、四国弧线、同盟不能攻击',()=>{
 const s=bare()
 add(s,20,0,5)
 assert.ok(pathsArmy(s,20).has(54));assert.ok(!pathsArmy(s,20).has(32))
 add(s,0,0,3);assert.ok(!pathsArmy(s,20).has(54));drop(s,0)
 s.ranks[20]=engineer;assert.ok(pathsArmy(s,20).has(32))
 const t=bare(4)
 add(t,20,0,4)
 assert.ok(pathsArmy(t,20).has(54))
 add(t,64,2,5);assert.ok(!pathsArmy(t,20).has(64))
 add(t,56,1,3);add(t,51,0,7)
 const q=playArmy(t,{from:51,to:56})
 assert.equal(q.result,undefined);assert.equal(q.s.turn,2);assert.ok(q.s.out.includes(1))
 const f=retireArmy(q.s,3,'认输')
 assert.deepEqual(f.result.winners,[0,2])
})
test('军棋 · 非己方以及观战遮蔽、司令阵亡亮军旗，复盘与完整路线可重建',()=>{
 const s=bare()
 add(s,2,0,general);add(s,32,1,mine);add(s,26,0,flag)
 const a=playArmy(s,{from:2,to:32})
 assert.equal(maskArmy(s,-1).ranks[26],hidden)
 assert.equal(maskArmy(a.s,1).ranks[26],flag)
 assert.equal(maskArmy(a.s,0).ranks[32],hidden)
 const d=cfg(4)
 const t=armyStart(d),q=armyAnalysis(t,true)
 assert.ok(q.pv.length>=2)
 let cur=t
 for(const m of q.pv)cur=playArmy(cur,m).s
 assert.deepEqual(rebuild(d,q.pv).at(-1),cur)
})
