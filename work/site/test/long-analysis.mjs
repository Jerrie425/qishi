// Optional, real engine runs. From work/site: node --test test/long-analysis.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import {sample,insertGame,fixture} from './fixtures.mjs'
import {initial,play} from '../src/club/rules.js'
import {runAnalysis} from '../src/analysis-progress.js'

function gomoku(){
 const g=sample('gobang',0)
 g.cfg.n=19
 g.s=initial(g.cfg)
 let x=31415926
 while(g.moves.length<106){
  x=(Math.imul(x,1664525)+1013904223)>>>0
  const to=x%361
  if(g.s.b[to])continue
  const v=play(g.s,{to})
  if(v.result)continue
  g.s=v.s;g.moves.push(v.m)
 }
 return g
}

for(const [name,create,budget] of [['Rapfi',gomoku,5],['KataGo',sample,2]]){
 test(name+' · 真实长局、限流接续及服务重启后的批量缓存',async t=>{
  const handle=await fixture(t),{db,who,rpc}=handle,g=create()
  insertGame(db,g,who)
  const {engine}=await rpc('club.review',{game:g.game})
  assert.equal(engine.status,'ready',engine.message)
  const plan=Array.from({length:g.moves.length+1},(_,i)=>i)
  let seen={},calls=0,waits=0
  const api=async(op,data)=>{
   calls++
   const response=await rpc('club.'+op,data,null)
   if(response.error){
    assert.ok(response.retryAfter>0)
    waits++
    t.diagnostic(Object.keys(seen).length+' 个局面已完成，等待 '+response.retryAfter+' 秒')
    throw Object.assign(Error(response.error),{status:429,...response})
   }
   return response
  }
  const accept=values=>{
   for(const [n,value] of Object.entries(values)){
    assert.equal(value.source,name)
    if(seen[n])assert.deepEqual(seen[n],value)
    seen[n]=value
   }
  }
  const run=()=>runAnalysis({api,game:g.game,mode:'quick',plan,signal:new AbortController().signal,budget,notice:()=>{},accept})
  await run()
  assert.equal(Object.keys(seen).length,plan.length)
  assert.equal(db.prepare('SELECT count(*) AS n FROM club_cache').get().n,plan.length)
  t.diagnostic(plan.length+' 个局面，自动接续 '+waits+' 次')
  await handle.stop();await handle.start()
  const original=seen
  seen={};calls=0
  await run()
  assert.deepEqual(seen,original)
  assert.equal(calls,Math.ceil(plan.length/64))
 })
}
