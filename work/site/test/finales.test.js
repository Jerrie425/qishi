import test from 'node:test'
import assert from 'node:assert/strict'
import {parseMove,play} from '../src/rules.js'

// Each composition specifies one legal mating move, also checked with colours reversed.
const cases=[
 ['重炮','ke9 rd9 rf9 Ce5 Cb2 Ke0','b2e2'],
 ['卧槽马','ke9 ad9 af9 Ri8 Nb6 Pe4 Ke0','b6c8'],
 ['闷杀','kd9 nd8 re9 Na6 Pe4 Ke0','a6b8'],
 ['闷宫','ke9 ad9 ae8 Cc7 Ke0','c7c9'],
 ['双车错','ke9 Ra8 Rb7 Pe4 Ke0','b7b9'],
 ['铁门栓','ke9 af9 ae8 be7 Ce2 Rb7 Ke0','b7b9'],
 ['马后炮','ke9 Ne7 Cb3 Ke0','b3e3'],
 ['天地炮','ke9 ad9 ae8 be7 nb9 Ca9 Ce2 Ri8 Ke0','i8i9'],
 ['夹车炮','ke9 rd9 rf9 ne8 Ca8 Ci8 Rb8 Ke0','b8e8'],
 ['钓鱼马','ke9 Ng7 Ri8 Kd0','i8e8'],
 ['列马车','ke9 rd9 rf9 ne8 Nd8 Ri8 Ke0','i8e8'],
 ['双将','ke9 ad9 af9 Ne7 Re5 Ke0','e7g8'],
 ['对面笑','kf9 Rh7 Ke0','h7f7'],
 ['侧面虎','kf7 Ng6 Rh9 Kd0','h9f9'],
 ['八角马','kf9 Nd7 Ri8 Kd0','i8i9'],
 ['挂角马','ke9 ad9 af9 Ra8 Nb6 Pe4 Ke0','b6d7'],
 ['海底捞月','kf9 Ca9 Rh7 Ke0','h7f7'],
 ['困毙','ke9 Ra8 Ri7 Kd0','i7f7'],
 ['绝杀','ke9 rd9 rf9 Ra7 Pe4 Ke0','a7e7']
]
function position(pieces,reverse){
 const rows=Array.from({length:10},()=>Array(9).fill('1'))
 for(const [ch,col,num] of pieces.split(' ')){
  const x=col.charCodeAt(0)-97,y=9-Number(num)
  rows[reverse?9-y:y][reverse?8-x:x]=!reverse?ch:ch.toLowerCase()===ch?ch.toUpperCase():ch.toLowerCase()
 }
 return rows.map(a=>a.join('').replace(/1+/g,s=>s.length)).join('/')+(reverse?' b':' w')+' - - 0 1'
}
for(const [name,pieces,move] of cases){
 test(name+' · 红黑换向',()=>{
  for(const reverse of [false,true]){
   const f=position(pieces,reverse),{from,to}=parseMove(move)
   const result=play(f,reverse?{from:89-from,to:89-to}:{from,to},23)
   assert.equal(result.call,name,f+' '+result.call)
   assert.equal(result.result?.winner,reverse?'black':'red')
  }
 })
}
