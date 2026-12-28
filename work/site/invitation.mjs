import {networkInterfaces} from 'node:os'
import {readFileSync} from 'node:fs'

const loopback=/^(?:127(?:\.\d{1,3}){3}|localhost|\[::1\]|0\.0\.0\.0)(?::\d+)?$/i
const privateIP=/^(?:192\.168\.|10\.|172\.(?:1[6-9]|2\d|3[01])\.)/
function pinned(){
 try{return readFileSync(new URL('../run/xiangqi-origin',import.meta.url),'utf8').trim()}
 catch{return ''}
}

// An invitation is optional metadata. A missing interface or stale route must
// never turn a successful write or a poll wake-up into a failed request.
export function invitation(req,listener,interfaces=networkInterfaces,origin=pinned){
 try{
  const bind=listener.address()
  if(!bind||!bind.port)return ''
  if(bind.port===8319){
   const fixed=origin()
   if(/^https:\/\/[a-z\d-]+\.[a-z\d-]+\.ts\.net:8443$/i.test(fixed))return fixed
  }
  const addr=req.socket.remoteAddress?.replace(/^::ffff:/,'')
  if(!(addr==='::1'||addr?.startsWith('127.'))||!loopback.test(req.headers.host||'')||
     req.headers['cf-connecting-ip']||req.headers['x-forwarded-for'])return ''
  if(!['0.0.0.0','::'].includes(bind.address))return ''
  const list=interfaces()
  const ip=[...(list.en0||[]),...Object.values(list).flat()].find(a=>a?.family==='IPv4'&&!a.internal&&privateIP.test(a.address))
  return ip?'http://'+ip.address+':'+bind.port:''
 }catch{return ''}
}
