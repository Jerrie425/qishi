import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,existsSync} from 'node:fs'
import {setup,play,initial,parseMove,mapDests,pos,threats,adjudicate,key} from '../src/rules.js'
const read=f=>JSON.parse(readFileSync(new URL(f,import.meta.url)))
const step=(f,m,i=0)=>play(f,parseMove(m),i)
const v=read('./openings.json')
function line(start,s){
 const result=[]
 for(const m of s.split(' '))result.push(step(result.at(-1)?.fen||start,m,result.length))
 return result
}
test('初始局面、炮架、兵卒、将帅、士相及红绿圈',()=>{
 assert.equal(setup(),initial)
 const legal=mapDests(pos(initial))
 assert.equal(Object.values(legal).flat().length,44)
 assert.deepEqual(threats(pos(initial),'red'),[82,88])
 assert.deepEqual(threats(pos(initial),'black'),[1,7])
 for(const move of ['b2b7','a0a3','c3b3','c3c2','e0d1','c0d1','d0c1','e9e8','i0i0'])assert.throws(()=>step(initial,move),/棋规/)
 assert.equal(step(initial,'b2b9').capture,'n')
 assert.equal(step(initial,'b2b9').call,'吃')
})
test('蹩马腿、塞象眼、将帅照面、被将必须应将',()=>{
 const f='4k4/9/9/9/9/4P4/9/9/1P7/1NB1K4 w - - 0 1'.replace('1P7','1R7')
 for(const m of ['b0c2','b0a2','c0a2'])assert.throws(()=>step(f,m))
 const p='4k4/9/9/9/4R4/9/9/9/9/3K5 w - - 0 1'
 const pin='4k4/9/9/9/4N4/9/9/9/9/4K4 w - - 0 1'
 assert.throws(()=>step(pin,'e5f7'),/棋规/)
 assert.throws(()=>step(p,'e5e9'))
 const check='4k4/9/9/9/4r4/9/9/9/9/R3K4 w - - 0 1'
 assert.throws(()=>step(check,'a0a1'),/棋规/)
 assert.equal(step(check,'e0f0').note,'帅五平四')
})
test('让子拒绝移除将帅、重复移除、空格或将帅照面',()=>{
 for(const a of [[4],[85],[7,7],[9],[31,58],[NaN],[-1],[90]])assert.throws(()=>setup(a))
 assert.equal(pos(setup([7])).board.get(7),undefined)
})
const openings=['仙人指路','起马局','飞相局','当头炮']
for(const [i,m]of 'c3c4 h0g2 g0e2 h2e2 g3g4 b0c2 c0e2 b2e2'.split(' ').entries()){
 test('开局 '+openings[i%4]+' '+m,()=>{
  const move=step(initial,m)
  assert.equal(move.call,openings[i%4])
  assert.equal(key(move.fen),key(v.openings[i]))
  assert.notEqual(step(initial,m,2).call,move.call)
 })
}
for(const t of read('./tactics.json')){
 test('战术 '+t.call,()=>{
  const sq=([x,y])=>x+(9-y)*9
  const m=play(t.fen,{from:sq(t.origin),to:sq(t.dest)})
  assert.equal(m.note,t.move)
  assert.equal(key(m.fen),key(t.after))
  assert.equal(m.call,t.call)
 })
}
test('实战 15 手重炮绝杀与完整复盘',()=>{
 const start=setup([7])
 const moves=line(start,'h2e2 i9i8 b0c2 b9a7 a0b0 a9b9 c3c4 g6g5 i0h0 h9i7 b2b5 h7h4 e2e6 i8f8 b5e5')
 assert.ok(moves.slice(0,-1).every(m=>!m.result))
 assert.equal(moves.at(-1).note,'炮八平五')
 assert.deepEqual(adjudicate(start,moves),{winner:'red',reason:'将死',call:'重炮'})
})
test('卧槽马绝杀与结束状态',()=>{
 const m=step(v.horse,'b6c8')
 assert.equal(m.fen,v.mate)
 assert.equal(m.call,'卧槽马')
 assert.equal(m.result.reason,'将死')
 assert.equal(pos(m.fen).hasDests(),false)
})
test('三次重复与 60 回合不吃子',()=>{
 const m=line(initial,'b0c2 b9c7 c2b0 c7b9 b0c2 b9c7 c2b0 c7b9')
 assert.equal(adjudicate(initial,m.slice(0,7)),null)
 assert.deepEqual(adjudicate(initial,m),{reason:'同一局面三次重复',winner:''})
 const a=Array.from({length:120},(_,i)=>({fen:'f'+i,capture:''}))
 assert.equal(adjudicate(initial,a).reason,'连续 60 回合未吃子')
 a[0].capture='n';assert.equal(adjudicate(initial,a),null)
})
test('单方长将判负',()=>{
 const f='4k4/9/3R5/9/9/4P4/9/9/9/4K4 w - - 0 1'
 const m=line(f,'d7e7 e9d9 e7d7 d9e9 d7e7 e9d9 e7d7 d9e9')
 assert.deepEqual(adjudicate(f,m),{winner:'black',reason:'长将判负'})
})
test('单方连续捉同一逃子判负',()=>{
 const f='4k4/9/2r6/9/9/4P4/9/1R7/9/4K4 w - - 0 1'
 const m=line(f,'b2c2 c7b7 c2b2 b7c7 b2c2 c7b7 c2b2 b7c7')
 assert.deepEqual(adjudicate(f,m),{winner:'black',reason:'长捉判负'})
})
test('全部 19 套终局与战术字样齐全',()=>{
 const finals='重炮 卧槽马 闷杀 闷宫 双车错 铁门栓 马后炮 天地炮 夹车炮 钓鱼马 列马车 双将 对面笑 侧面虎 八角马 挂角马 海底捞月 困毙 绝杀'.split(' ')
 assert.equal(new Set(finals).size,19)
 for(const n of finals)assert.ok(existsSync(new URL('../public/assets/字'+n+'.webp',import.meta.url)),n)
 for(const n of ['将','吃','打死车','捉双','串打','闪击','将军抽车','将军抽马','将军抽炮'])assert.ok(existsSync(new URL('../public/assets/字'+n+'.webp',import.meta.url)),n)
})
