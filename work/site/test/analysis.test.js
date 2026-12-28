import test from 'node:test'
import assert from 'node:assert/strict'
import {accessSync,mkdtempSync,rmSync,chmodSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fixture,sample,insertGame,prefill,elapsed,user} from './fixtures.mjs'
import {engineStatus} from '../engine-status.mjs'
import {runAnalysis} from '../src/analysis-progress.js'
import {batchAnalysis} from '../analysis-batch.mjs'

test('围棋 220 手预填 v3a 缓存，兼容原 111 批，新版 4 批读完且未触发新计算',async t=>{
 const {db,who,rpc}=await fixture(t)
 const g=sample(),game=g.game
 insertGame(db,g,who);prefill(db,g)
 await rpc('club.analysis',{game,ply:0},403,user())
 let received=0
 for(let ply=0;ply<=220;ply+=2){
  const {values}=await rpc('club.analysis',{game,ply,more:ply<220?[ply+1]:[]})
  received+=Object.keys(values).length
 }
 assert.equal(received,221)
 const result={},requests=[],begin=elapsed()
 await runAnalysis({api:async(op,p)=>{
  requests.push(p)
  return rpc('club.'+op,p)
 },game,mode:'quick',plan:Array.from({length:221},(_,i)=>i),budget:2,
  signal:new AbortController().signal,notice:()=>{},accept:values=>Object.assign(result,values)})
 const duration=elapsed()-begin
 assert.equal(requests.length,4)
 assert.ok(requests.every(p=>p.cacheOnly))
 for(let i=0;i<=220;i++)assert.equal(result[i].score,i/10)
 assert.equal(db.prepare('select count(*) AS n from club_cache').get().n,221)
 t.diagnostic('221 局面，4 次批量缓存请求，耗时 '+duration+' ms')
 const wrongMode=await rpc('club.analysis',{game,ply:100,mode:'deep',cacheOnly:true})
 assert.deepEqual(wrongMode.values,{})
 await rpc('club.analysis',{game,ply:0,more:[221]},400)
})
test('速率限制同时提供 Retry-After 和秒数，通用限流继续生效',async t=>{
 const {rpc}=await fixture(t)
 for(let i=0;i<60;i++)await rpc('club.home')
 await rpc('club.home',{},429)
})
test('429 保留本批进度、按期续跑，停止等待后不会再发请求',async()=>{
 const ready=new Map(),before=performance.now(),plans=[],charges=[],notices=[]
 let throttle=true
 const api=async(op,p)=>{
  const entries=[p.ply,...p.more].map(ply=>({ply,key:ply}))
  plans.push(entries.map(e=>e.ply))
  return batchAnalysis({entries,budget:2,read:()=>[...ready].map(([key,v])=>({key,body:JSON.stringify(v)})),compute:async e=>{
   if(e.ply===1&&throttle){throttle=false;throw Object.assign(Error(),{status:429,retryAfter:1})}
   charges.push(e.ply);const val={score:e.ply};ready.set(e.ply,val);return val
  }})
 }
 const data={}
 await runAnalysis({api,game:'test',mode:'quick',plan:[0,1],signal:new AbortController().signal,budget:2,
  notice:t=>{if(t)assert.equal(data[0].score,0);notices.push(t)},accept:v=>Object.assign(data,v)})
 assert.ok(performance.now()-before>=980)
 assert.ok(notices[0].includes('自动继续'))
 assert.deepEqual(charges,[0,1]);assert.equal(data[1].score,1)
 const c=new AbortController()
 let calls=0
 await runAnalysis({api:async()=>{calls++;throw Object.assign(Error(),{status:429,retryAfter:50})},
  game:'test',plan:[0],mode:'quick',signal:c.signal,budget:1,notice:()=>c.abort(),accept:()=>assert.fail()})
 assert.equal(calls,1)
})
test('引擎状态区分缺少模型、不可执行、繁忙及启动失败，不泄露目录',t=>{
 const dir=mkdtempSync(join(tmpdir(),'qishi-engine-')),file=join(dir,'engine')
 t.after(()=>rmSync(dir,{recursive:true,force:true}))
 let load=0
 const h=engineStatus('Rapfi',file,['model'],()=>load,1,'rapfiles/')
 assert.equal(h.state().status,'missing')
 assert.ok(!JSON.stringify(h.state()).includes(dir))
 writeFileSync(file,'');chmodSync(file,0o600)
 assert.equal(h.state().status,'missing')
 writeFileSync(join(dir,'model'),'')
 assert.equal(h.state().status,'failed')
 chmodSync(file,0o700);accessSync(file)
 assert.equal(h.state().status,'ready')
 load=1
 assert.throws(h.check,e=>e.status===429&&e.retryAfter===3&&e.engine.status==='busy')
 load=0
 assert.equal(h.failed().engine.status,'failed')
 assert.throws(h.check,e=>e.status===503)
})
