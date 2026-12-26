import test from 'node:test'
import assert from 'node:assert/strict'
import {connect} from 'node:net'
import {once} from 'node:events'
import {makeTransport,addresses} from '../transport.mjs'
import {argumentsFor,checkEndpoint} from '../tunnel.mjs'

const url='https://chess-room-test.trycloudflare.com'
const resolved=async()=>['104.16.230.132']
const page='<title>象棋</title><script src="/app.js"></script>'
const ok='{"ok":true,"service":"xiangqi"}'
test('新的邀请在域名、服务名称和首页都正确后才开放',async()=>{
 const good=async path=>path.endsWith('/health')?ok:page
 assert.equal(await checkEndpoint(url,'',true,good,resolved),true)
 assert.equal(await checkEndpoint(url,'',true,good,async()=>[]),false)
 assert.equal(await checkEndpoint(url,'',true,good,async()=>{throw Error('NXDOMAIN')}),false)
 for(const bad of ['<title>Cloudflare Tunnel error</title>', '{"ok":false}', '{"ok":true,"service":"other"}']){
  assert.equal(await checkEndpoint(url,'',true,async()=>bad,resolved),false)
 }
 assert.equal(await checkEndpoint(url,'',true,async p=>p.endsWith('/health')?ok:'<title>象棋</title>',resolved),false)
})
test('公网回访只访问合法域名，默认线路故障时还可在本地接口验证',async()=>{
 let count=0
 const good=async(path,ip)=>{count++;if(!ip)throw Error('连接中断');return path.endsWith('/health')?ok:page}
 for(const s of ['http://127.0.0.1:8319',url+'.invalid',url+'/admin',url+'?room=456789']){
  assert.equal(await checkEndpoint(s,'10.0.0.2',true,good,resolved),false)
 }
 assert.equal(count,0)
 assert.equal(await checkEndpoint(url,'10.0.0.2',true,good,resolved),true)
 assert.equal(count,3)
})
test('公网进程连接回环地址，切换网络不把旧的 Wi-Fi IP 传给它',()=>{
 const edges=['127.0.0.1:43813','127.0.0.1:43814']
 const args=argumentsFor('10.0.0.2',8319,edges)
 assert.ok(!args.includes('10.0.0.2'))
 assert.deepEqual(args.slice(-6),['--edge',edges[0],'--edge',edges[1],'--url','http://127.0.0.1:8319'])
 const samples=['198.41.192.17','198.41.200.5','127.0.0.1','10.2.3.4','192.168.10.1']
 assert.deepEqual(addresses(1,samples),samples.slice(0,1))
 assert.deepEqual(addresses(2,samples),samples.slice(1,2))
})
test('断开底层连接后仍保留两个本机端点，能再次接入',async()=>{
 let accepted
 const bridge=await makeTransport({lookup:()=>{accepted();return new Promise(()=>{})}})
 try{
  assert.equal(bridge.edges.length,2)
  for(const name of [...bridge.edges,bridge.edges[0]]){
   const [host,port]=name.split(':')
   assert.equal(host,'127.0.0.1')
   const ready=new Promise(resolve=>{accepted=resolve})
   const client=connect({host,port:Number(port)})
   await Promise.all([once(client,'connect'),ready])
   assert.ok(bridge.connected)
   const done=once(client,'close')
   bridge.drop()
   await done
  }
 }finally{bridge.close()}
})

