import test from 'node:test'
import assert from 'node:assert/strict'
import {invitation} from '../invitation.mjs'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {randomBytes} from 'node:crypto'
import {defaults} from '../src/club/rules.js'
const req={headers:{host:'localhost:8400'},socket:{remoteAddress:'127.0.0.1'}}
const listen=(address,port=8400)=>({address:()=>({address,port})})
const interfaces=()=>({lo:[{internal:true,family:'IPv4',address:'127.0.0.1'}],en0:[{family:'IPv4',internal:false,address:'192.168.20.2'}]})
const broken=()=>{throw Error('unavailable')}

test('仅本机、无网卡、网卡异常、局域网、已检查的公网地址与反向代理',()=>{
 const lan=listen('0.0.0.0')
 for(const addr of ['127.0.0.1','::1'])assert.equal(invitation(req,listen(addr),interfaces),'')
 for(const get of [()=>({}),broken])assert.equal(invitation(req,lan,get),'')
 assert.equal(invitation(req,lan,interfaces),'http://192.168.20.2:8400')
 assert.equal(invitation({...req,headers:{...req.headers,'x-forwarded-for':'example'}},lan,interfaces),'')
 assert.equal(invitation(req,listen('0.0.0.0',8319),broken,()=>'https://chess.example.ts.net:8443'),'https://chess.example.ts.net:8443')
 assert.equal(invitation(req,listen('0.0.0.0',8319),broken,()=>'https://chess.example.ts.net:443'),'')
})
test('网卡查询抛错也能开房、同步、解散并重新开房',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'qishi-invite-'))
 // Isolate the failing OS API in this child only. Listen on loopback while
 // simulating a wildcard listener to exercise the network lookup.
 const preload=`import os from 'node:os';import {Server} from 'node:net';import {syncBuiltinESMExports} from 'node:module'
 os.networkInterfaces=()=>{throw Error('interface unavailable')};syncBuiltinESMExports()
 const address=Server.prototype.address
 Server.prototype.address=function(){return {...address.call(this),address:'0.0.0.0'}}`
 const child=spawn(process.execPath,['--import','data:text/javascript,'+encodeURIComponent(preload),'server.mjs'],{env:{...process.env,HOST:'127.0.0.1',PORT:'0',DATA_DIR:dir},stdio:['ignore','pipe','inherit']})
 try{
  const [out]=await once(child.stdout,'data')
  const base='http://127.0.0.1:'+String(out).trim().split(' ').at(-1)
  const headers={'Content-Type':'application/json','X-Player':randomBytes(32).toString('hex')}
  const call=async(op,args={})=>{
   const res=await fetch(base+'/api',{method:'POST',headers,body:JSON.stringify({op,...args})})
   assert.equal(res.status,200,op)
   return res.json()
  }
  const clock={total:100,inc:0,step:10}
  for(const prefix of ['','club.','']){
   const cfg=prefix?defaults('gobang'):{remove:[],red:clock,black:clock}
   const {room,inviteOrigin}=await call(prefix+'create',{name:'松',cfg})
   assert.equal(inviteOrigin,'')
   const {code}=room
   assert.equal((await call(prefix+'sync',{code})).room.game,room.game)
   assert.equal((await call(prefix+'leave',{code})).left,true)
   assert.equal((await call('who')).active,'')
  }
 }finally{
  if(child.exitCode===null){child.kill('SIGTERM');await once(child,'exit')}
  rmSync(dir,{recursive:true,force:true})
 }
})
