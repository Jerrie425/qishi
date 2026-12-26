import {arrive} from './src/club/arrival.js'
import {createHash} from 'node:crypto'
import {games,names} from './src/club/rules.js'

const hash=(bytes,enc='base64')=>createHash('sha256').update(bytes).digest(enc)
// This manifest contains static, public application code only. Content IDs
// are independent of room, URL parameters, user and transport compression.
export function clubDelivery(read,policy){
 const script=read('club.js'),style=read('club.css')
 const raw=Buffer.from(style+script),cssBytes=Buffer.byteLength(style)
 const assets=new Map(),parts=[],prefix='/client/'
 for(let i=0;i<raw.length;i+=30720){
  const bytes=raw.subarray(i,i+30720)
  const id=hash(bytes,'hex').slice(0,32)
  assets.set(prefix+id,bytes)
  parts.push([id,bytes.length])
 }
 const boot='('+arrive.toString()+')('+JSON.stringify(prefix)+','+JSON.stringify(parts)+','+cssBytes+')'
 const first=`<div id="arrival"><section>
  <span class="chop" aria-hidden="true">棋</span><h1>棋室</h1>
  <span id="entryTarget">选择棋种</span>
  <div id="entryChoices">${games.map(k=>'<button type="button" value="'+k+'">'+names[k]+'</button>').join('')}</div>
  <progress id="entryMeter" max="1" value="0" aria-label="载入进度"></progress>
  <p id="entryNote" role="status">正在连接棋室</p>
  <button type="button" id="entryRetry" hidden>重新连接</button>
 </section></div>`
 const html=read('club.html')
  .replace('<link rel="stylesheet" href="/club.css">',()=>'<style id="arrivalStyle">'+read('arrival.css')+'</style>')
  .replace('<script type="module" src="/club.js"></script>',()=>'<script type="module" data-src="/club.js">'+boot+'</script>')
  .replace('<div class="loading">正在打开棋室…</div>',()=>first)
 if(!html.includes('id="arrival"')||!html.includes('id="arrivalStyle"')||!html.includes(boot))throw Error('棋室入口模板需要同步更新')
 const trusted="script-src 'self' 'sha256-"+hash(boot)+"' 'sha256-"+hash(script)+"'"
 return {assets,page:{body:Buffer.from(html),policy:policy.replace("script-src 'self'",trusted)}}
}
