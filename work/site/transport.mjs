import {createServer,connect} from 'node:net'
import {resolve4} from 'node:dns/promises'
import {networkInterfaces} from 'node:os'
import {randomInt} from 'node:crypto'
import {once} from 'node:events'

export function physicalIP(interfaces=networkInterfaces()){
 const mac=Object.entries(interfaces).filter(([name])=>/^en\d+$/.test(name))
 const v4=mac.flatMap(([,a])=>a).filter(a=>!a.internal&&a.family==='IPv4'&&a.address&&!/^(169\.254\.|198\.1[89]\.)/.test(a.address))
 return v4[0]?.address||''
}
export function addresses(region,list){
 const start=region===1?'198.41.192.':'198.41.200.'
 return list.filter(a=>a.startsWith(start))
}
// Both listeners are loopback-only. They forward an opaque TLS stream exclusively
// to the two Cloudflare Tunnel regions. cloudflared handles TLS and authentication.
export async function makeTransport({localIP=physicalIP,lookup=resolve4,log=()=>{}}={}){
 const streams=new Set(),listeners=[],edges=[]
 let closed=false
 function drop(){for(const sock of streams)sock.destroy()}
 function close(){closed=true;drop();for(const server of listeners)server.close()}
 async function route(client,region){
  client.on('error',()=>client.destroy())
  streams.add(client)
  client.once('close',()=>streams.delete(client))
  try{
   const list=addresses(region,await lookup('region'+region+'.v2.argotunnel.com'))
   if(client.destroyed||closed)return
   if(!list.length)throw Error('未解析到可用的 Cloudflare 节点')
   const host=list[randomInt(list.length)],ip=localIP()
   log('正在连接线路 '+region+' '+(ip||'自动'))
   const target=connect({host,port:7844,family:4,...(ip?{localAddress:ip}:{})})
   const limit=setTimeout(()=>target.destroy(),8500)
   target.once('connect',()=>{
    clearTimeout(limit)
    client.setNoDelay(true);target.setNoDelay(true)
    target.setKeepAlive(true,12000)
    client.pipe(target);target.pipe(client)
   })
   client.once('close',()=>target.destroy())
   target.once('error',err=>{log('线路异常 '+(err.code||''));target.destroy()})
   target.once('close',()=>{clearTimeout(limit);client.destroy()})
  }catch(e){log('连接失败 '+e.message);client.destroy()}
 }
 try{
  for(const region of [1,2]){
   const listener=createServer(client=>route(client,region))
   listeners.push(listener)
   listener.listen(0,'127.0.0.1')
   await once(listener,'listening')
   edges.push('127.0.0.1:'+listener.address().port)
  }
  return {edges,drop,close,get connected(){return streams.size}}
 }catch(e){close();throw e}
}

