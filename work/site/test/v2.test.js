import test from 'node:test'
import assert from 'node:assert/strict'
import {rankMove,reportFor} from '../src/report.js'
import {route,authorized,publicName} from '../funnel.mjs'

const node={BackendState:'Running',Self:{DNSName:'Chess.Example.ts.net.',CapMap:{funnel:[],https:[],'https://tailscale.com/cap/funnel-ports?ports=443,8443,10000':[]}}}
test('固定网址只能使用已登录节点的 8443，权限必须已开通',()=>{
 assert.equal(publicName(node),'chess.example.ts.net:8443')
 assert.ok(authorized(node))
 assert.throws(()=>publicName({...node,BackendState:'Stopped'}))
 assert.throws(()=>publicName({...node,Self:{DNSName:'example.test'}}))
 assert.ok(!authorized({Self:{Capabilities:['https','funnel']}}))
})
test('不允许覆写别的网站、内网服务或混用路径',()=>{
 const host=publicName(node)
 const cfg={TCP:{443:{HTTPS:true}},Web:{'chess.example.ts.net:443':{Handlers:{'/':{Proxy:'http://127.0.0.1:13000'}}}},AllowFunnel:{'chess.example.ts.net:443':true}}
 assert.equal(route(cfg,host),'free')
 cfg.TCP[8443]={HTTPS:true}
 assert.equal(route(cfg,host),'occupied')
 const paths={'/':{Proxy:'http://127.0.0.1:8319'}}
 cfg.Web[host]={Handlers:paths}
 assert.equal(route(cfg,host),'occupied')
 cfg.AllowFunnel[host]=true
 assert.equal(route(cfg,host),'chess')
 paths['/other']={Proxy:'http://127.0.0.1:13000'}
 assert.equal(route(cfg,host),'occupied')
 delete paths['/other'];paths['/'].Proxy='http://127.0.0.1:13000'
 assert.equal(route(cfg,host),'occupied')
})
const move={side:'red',from:25,to:22,note:'炮二平五'}
const score=(score,mate=null)=>({score,mate,pv:[{from:1,to:20,note:'马八进七'}]})
test('分析按行棋方计算，首选不因相邻搜索的噪声扣分',()=>{
 const red=rankMove(move,score(0),score(-250))
 const blk=rankMove({...move,side:'black'},score(0),score(250))
 assert.equal(red.label,'失误')
 assert.equal(blk.accuracy,red.accuracy)
 assert.equal(blk.label,red.label)
 const same=rankMove({...move,from:1,to:20},score(0),score(-800))
 assert.equal(same.label,'首选');assert.equal(same.accuracy,100)
 assert.equal(rankMove(move,score(0),score(220)).accuracy,100)
 assert.equal(rankMove(move,null,score(0)),null)
})
test('区分漏杀、被杀、完成绝杀和妙手',()=>{
 assert.equal(rankMove(move,score(9981,3),score(225)).label,'漏杀')
 assert.equal(rankMove(move,score(112),score(-9980,-3)).label,'败着')
 assert.equal(rankMove({...move,side:'black'},score(-112),score(9980,3)).label,'败着')
 assert.equal(rankMove(move,score(9989,1),{score:10000,terminal:true}).label,'妙手')
 assert.equal(rankMove({...move,from:1,to:20,call:'捉双'},score(0),score(0)).label,'妙手')
})
test('关键着跳转、分方统计、零手局不产生虚构准确率',()=>{
 const g={moves:Array.from({length:4},(_,i)=>({...move,side:i%2?'black':'red'})),result:{winner:'red',reason:'将死',call:'重炮'}}
 const v=reportFor(g,[score(0),score(0),score(220),score(221),{terminal:true,score:10000}])
 assert.equal(v.stats.red.count,2);assert.equal(v.stats.black.count,2)
 assert.equal(v.top.length,3);assert.equal(v.top[0].ply,4)
 assert.match(v.text,/重炮/);assert.match(v.text,/第 4 手/)
 const w=reportFor({moves:[],result:{reason:'双方同意和棋'}},[])
 assert.equal(w.red,'—');assert.equal(w.black,'—');assert.deepEqual(w.top,[])
})
