// Local launcher helper. It only owns the exact, dedicated chess listener.
import {execFileSync} from 'node:child_process'
import {existsSync,readFileSync,writeFileSync,mkdirSync,renameSync,unlinkSync} from 'node:fs'
import {resolve} from 'node:path'
import {fileURLToPath} from 'node:url'

const port='8443',target='http://127.0.0.1:8319'
const run=fileURLToPath(new URL('../run/',import.meta.url))
const pinned=resolve(run,'xiangqi-pin'),ready=resolve(run,'xiangqi-origin')
const binary='/Applications/Tailscale.app/Contents/MacOS/Tailscale'
function ts(...args){
 return execFileSync(binary,args,{encoding:'utf8',timeout:14500,stdio:['ignore','pipe','pipe']})
}
function replace(name,text){
 const tmp=name+'.tmp-'+process.pid
 writeFileSync(tmp,text+'\n',{mode:0o600})
 renameSync(tmp,name)
}
function optional(name){return existsSync(name)?readFileSync(name,'utf8').trim():''}
function unset(){if(existsSync(ready))unlinkSync(ready)}
export function publicName(node){
 const host=(node.Self?.DNSName||'').replace(/\.$/,'').toLowerCase()
 if(node.BackendState!=='Running'||!/^[a-z0-9-]+\.[a-z0-9-]+\.ts\.net$/.test(host))throw Error('请先连接本机的 Tailscale。')
 return host+':'+port
}
export function authorized(node){
 const caps=Object.keys(node.Self.CapMap||{}).concat(node.Self.Capabilities||[])
 return caps.includes('https')&&caps.includes('funnel')&&caps.some(x=>x.startsWith('https://tailscale.com/cap/funnel-ports?')&&new URL(x).searchParams.get('ports')?.split(',').includes(port))
}
export function route(cfg,host){
 const keys=Object.keys(cfg.Web||{}).filter(k=>k.endsWith(':'+port))
 const allowed=Object.keys(cfg.AllowFunnel||{}).filter(k=>k.endsWith(':'+port)&&cfg.AllowFunnel[k])
 const tcp=cfg.TCP?.[port],entry=cfg.Web?.[host],paths=entry?.Handlers,root=paths?.['/']
 if(!tcp&&!keys.length&&!allowed.length)return 'free'
 const own=tcp?.HTTPS===true&&Object.keys(tcp).length===1&&keys.length===1&&allowed.length===1&&allowed[0]===host
  &&entry&&Object.keys(entry).length===1&&root?.Proxy===target&&Object.keys(root).length===1&&Object.keys(paths).length===1
 return own?'chess':'occupied'
}
const status=()=>JSON.parse(ts('funnel','status','--json')||'{}')
const version=JSON.parse(readFileSync(new URL('./package.json',import.meta.url),'utf8')).version
export function chessHealth(h){
 return h?.ok===true&&h.service==='xiangqi'&&(h.version===version||['4.0.0','4.1.0','4.1.1','4.1.2'].includes(h.version)||/^(?:2|3)\.\d+\.\d+$/.test(h.version))
}
export async function isChess(url){
 try{
  // The host's system curl checks the server certificate with macOS trust.
  const text=execFileSync('/usr/bin/curl',['-q','--noproxy','*','--max-time','11','--connect-timeout','7','--fail','--silent','--show-error',url+'/health'],{timeout:12500,encoding:'utf8',stdio:['ignore','pipe','pipe']})
  return chessHealth(JSON.parse(text))
 }catch{return false}
}
async function main(mode){
 if(!['bind','start','stop','check'].includes(mode))throw Error('用法为 node site/funnel.mjs bind | start | check | stop')
 mkdirSync(run,{recursive:true})
 const pin=optional(pinned)
 if(!pin&&mode!=='bind'){
  if(mode==='start')console.log('此副本尚未绑定固定入口，只启动本机和局域网棋室。')
  return
 }
 const machine=JSON.parse(ts('status','--json')),host=publicName(machine),url='https://'+host
 if(pin&&pin!==url)throw Error('本机名称或网络已更换，未改动原有绑定。')
 const kind=route(status(),host)
 if(kind==='occupied')throw Error('8443 已有其他转发或附加路由，保留原状。')
 if(mode==='stop'){
  if(kind==='chess'){
   ts('funnel','--https='+port,'off')
   if(route(status(),host)!=='free')throw Error('请检查 Tailscale 的 8443 转发状态。')
  }
  unset()
  return
 }
 if(!await isChess(target))throw Error('请先启动本机棋室，再连接公网。')
 if(kind==='free'){
  if(mode==='check')throw Error('固定入口尚未连接。')
  if(!authorized(machine))throw Error('本机没有现成的 HTTPS 与 Funnel 使用权限，未修改账户。')
  ts('funnel','--bg','--https='+port,target)
  if(route(status(),host)!=='chess')throw Error('未能确认 8443 指向当前棋室。')
 }
 if(mode!=='check'){
  if(!pin)replace(pinned,url)
  replace(ready,url)
 }
 console.log('固定公网入口  '+url+'/')
 if(!await isChess(url))throw Error('已保留固定地址，当前 Mac 的 HTTPS 回访尚未成功，请检查网络。')
 console.log('本机 HTTPS 回访通过，房内可复制固定邀请链接。')
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 main(process.argv[2]||'check').catch(err=>{
  console.error(err.code!==undefined?'Tailscale 未就绪，请检查本机连接及端口。':err.message)
  process.exitCode=1
 })
}

