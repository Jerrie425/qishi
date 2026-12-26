// Public access for the local chess service. Keep the same cloudflared process
// through Wi-Fi changes so its temporary hostname can survive a reconnect.
import {spawn,execFile} from 'node:child_process'
import {resolve4} from 'node:dns/promises'
import {promisify} from 'node:util'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {join} from 'node:path'
import {mkdirSync,writeFileSync,readFileSync,renameSync} from 'node:fs'
import {createInterface} from 'node:readline'
import {makeTransport,physicalIP} from './transport.mjs'
export {physicalIP}
const exec=promisify(execFile)
const originPattern=/^https:\/\/[a-z0-9-]+\.trycloudflare\.com$/
export function findURL(line){return line.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com\b/)?.[0]||''}
export function argumentsFor(ip,port,edges=[]){
 return ['tunnel','--no-autoupdate','--protocol','http2','--edge-ip-version','4','--retries','30',
  ...(edges.length?edges.flatMap(address=>['--edge',address]):ip?['--edge-bind-address',ip]:[]),
  '--url','http://127.0.0.1:'+port]
}
async function request(url,ip){
 const {stdout}=await exec('/usr/bin/curl',['-q','--noproxy','*','--ipv4','-fsS','--connect-timeout','4',
  '--max-time','9','--max-filesize','24576',...(ip?['--interface',ip]:[]),url],{timeout:10500,maxBuffer:32768})
 return stdout
}
export async function checkEndpoint(origin,ip,first=true,get=request,resolve=resolve4){
 if(!originPattern.test(origin))return false
 try{
  if(first&&!((await resolve(new URL(origin).hostname)).length))return false
  async function check(route){
   const health=JSON.parse(await get(origin+'/health',route))
   if(health?.ok!==true||health.service!=='xiangqi')throw Error('棋室未就绪')
   if(first){
    const page=await get(origin+'/',route)
    if(!(page.includes('<title>象棋</title>')&&page.includes('src="/app.js"')||page.includes('<title>棋室</title>')&&page.includes('src="/club.js"')))throw Error('站点尚未更新')
   }
   return true
  }
  return await Promise.any((ip?['',ip]:['']).map(check))
 }catch{return false}
}
const log=(...s)=>console.error(new Date().toISOString(),...s)
async function serve(){
 const run=fileURLToPath(new URL('../run/',import.meta.url)),exe=process.argv[2]||'/opt/homebrew/bin/cloudflared'
 mkdirSync(run,{recursive:true})
 const state=join(run,'public-url')
 let current,activeIP,closing=false,pending,stable=0,retry,backoff=2500
 let epoch=0,timer,published='',connected=false,endpoint='',fallback=false,failures=0
 let provisionedAt=0,validated=false
 const bridge=await makeTransport({log})
 function publish(url){
  if(url===published){
   if(!url)return
   try{if(readFileSync(state,'utf8').trim()===url)return}catch{}
  }
  const tmp=state+'.'+process.pid
  writeFileSync(tmp,url?url+'\n':'')
  renameSync(tmp,state)
  if(url&&url!==published)log('已验证公网棋室',url)
  published=url
 }
 function offline(){
  ++epoch;connected=false;clearTimeout(timer);publish('')
 }
 function stopChild(){
  if(!current)return
  const p=current
  p.kill('SIGTERM')
  const limit=setTimeout(()=>{if(current===p)p.kill('SIGKILL')},4500)
  limit.unref()
 }
 function health(ms){
  clearTimeout(timer)
  const generation=epoch
  timer=setTimeout(async()=>{
   if(!connected||closing||generation!==epoch)return
   const ok=await checkEndpoint(endpoint,physicalIP(),!validated)
   if(closing||!connected||generation!==epoch)return
   if(ok){
    validated=true;failures=0;backoff=2500;publish(endpoint)
   }else{
    if(++failures===1)log('等待域名解析或公网回访')
    if(failures>=2)publish('')
    // If macOS is still showing an old TCP stream as connected after sleep,
    // re-open only the stream. Never replace a live hostname on a health timeout.
    if(validated&&failures>=4&&!fallback){
     failures=0
     bridge.drop()
    }
   }
   health(ok?45000:Math.min(15000,3000+1200*failures))
  },ms)
 }
 function connect(){
  if(closing||current)return
  offline()
  activeIP=physicalIP();stable=0;endpoint='';provisionedAt=0;validated=false;failures=0
  log('正在连接棋室',activeIP||'默认网络')
  const p=spawn(exe,argumentsFor(activeIP,8319,fallback?[]:bridge.edges),{stdio:['ignore','pipe','pipe']})
  current=p
  function report(line){
   if(current!==p||closing||p.killed)return
   const url=findURL(line)
   if(url&&!endpoint){endpoint=url;provisionedAt=Date.now()}
   if(line.includes('Registered tunnel connection')&&endpoint){
    connected=true;++epoch;failures=0
    log('公网通道已连接，正在检查棋室')
    health(validated?700:Math.max(900,15000-(Date.now()-provisionedAt)))
   }else if(/Connection terminated|Serve tunnel error|Unable to establish connection|connection closed with error|Lost connection with the edge/i.test(line)){
    if(connected){offline();log('连接中断，正在用同一域名重连')}
   }else if(/flag provided but not defined: -+edge\b/.test(line)&&!fallback){
    fallback=true;log('本机客户端版本不支持线路切换，使用普通连接')
   }else if(line.includes(' ERR ')&&!line.includes('context canceled'))log(line.slice(0,320))
  }
  for(const s of [p.stdout,p.stderr])createInterface({input:s}).on('line',report)
  p.once('error',e=>log(e.message))
  p.once('close',()=>{
   if(current!==p)return
   current=null;offline()
   if(closing)return
   log('公网进程已退出，稍后重新连接')
   retry=setTimeout(connect,backoff)
   backoff=Math.min(backoff*2,60000)
  })
 }
 const watch=setInterval(()=>{
  if(!current||closing||current.killed)return
  if(published)publish(published)
  const next=physicalIP()
  if(next===activeIP){pending=next;stable=0;return}
  if(next!==pending){pending=next;stable=0}
  if(++stable>=(next?2:5)){
   activeIP=next;stable=0
   log('网络已切换，重新连接棋室',next||'等待网络')
   if(fallback){offline();stopChild()}
   else if(bridge.connected){offline();bridge.drop()}
  }
 },2200)
 function close(){
  if(closing)return
  closing=true;clearInterval(watch);clearTimeout(retry)
  offline();stopChild();bridge.close()
 }
 for(const s of ['SIGINT','SIGTERM','SIGHUP'])process.on(s,close)
 connect()
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)await serve()

