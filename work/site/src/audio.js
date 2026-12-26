import {media} from './traffic.js'
import {tracks,pack} from './tracks.js'
let prior
try{prior=JSON.parse(localStorage.getItem('prefs')||'{}')||{}}catch{prior={}}
const volume=(n,d)=>Number.isFinite(n)?Math.max(0,Math.min(100,n)):d
export const prefs={
 haptic:prior.haptic!==false,muted:prior.muted===true,board:volume(prior.board,78),finish:volume(prior.finish,85),
 fx:['full','lite','off'].includes(prior.fx)?prior.fx:'full',
 theme:Number.isInteger(prior.theme)&&prior.theme>=0&&prior.theme<5?prior.theme:0
}
export function save(){localStorage.setItem('prefs',JSON.stringify(prefs))}
const buffers=new Map(),playing=new Set()
let ctx,master,download
function request(){
 if(!download)download=media(async()=>{
  const ctrl=new AbortController(),t=setTimeout(()=>ctrl.abort(),30000)
  try{
   const r=await fetch(pack,{priority:'low',signal:ctrl.signal})
   return r.ok?await r.arrayBuffer():null
  }finally{clearTimeout(t)}
 },2,1400).catch(()=>null)
 return download
}

async function bytes(k){
 const [offset,len]=tracks[k],bin=await request()
 if(bin&&bin.byteLength>=offset+len)return bin.slice(offset,offset+len)
 const r=await media(()=>fetch('/audio/'+k+'.mp3',{priority:'low'}),3)
 if(!r.ok)throw Error('音效暂不可用')
 return r.arrayBuffer()
}
export async function primedFor(keys){
 if(prefs.muted)return
 arm()
 if(!ctx)return
 await Promise.all(keys.map(load))
}
function load(k){
 if(!ctx||!Object.hasOwn(tracks,k))return
 if(!buffers.has(k)){
  buffers.set(k,bytes(k).then(b=>ctx.decodeAudioData(b)).catch(()=>{buffers.delete(k);return null}))
 }
 return buffers.get(k)
}
export function arm(){
 if(!ctx){
  const AC=window.AudioContext||window.webkitAudioContext
  if(!AC)return
  ctx=new AC();master=ctx.createDynamicsCompressor();master.threshold.value=-8;master.knee.value=5;master.ratio.value=7;master.attack.value=.003;master.release.value=.13
  const body=ctx.createBiquadFilter();body.type='lowshelf';body.frequency.value=146;body.gain.value=2.6
  const ceiling=ctx.createGain();ceiling.gain.value=.89
  body.connect(master);master.connect(ceiling);ceiling.connect(ctx.destination)
  ctx._soundInput=body
 }
 if(ctx.state!=='running')ctx.resume().catch(()=>{})
}
let primed=false
export function prepare(){
 if(!ctx||primed||prefs.muted)return
 primed=true
 Object.keys(tracks).forEach(load)
}
document.addEventListener('pointerdown',()=>{arm();prepare()},{passive:true})
document.addEventListener('keydown',()=>{arm();prepare()},{passive:true})
let generation=0
export function silence(){
 generation++
 for(const x of playing){try{x.stop()}catch{}}
 playing.clear()
}
export function mute(){prefs.muted=!prefs.muted;save();silence();if(!prefs.muted){arm();prepare();sound('clack',.6)}}
export async function sound(k,g=1,delay=0,group='board',pitch=1){
 if(!ctx||prefs.muted||!prefs[group])return
 const when=ctx.currentTime+delay,gen=generation
 const buf=await load(k)
 if(!buf||gen!==generation||prefs.muted||ctx.currentTime>when+(group==='finish'?.92:.46))return
 const src=ctx.createBufferSource(),gain=ctx.createGain(),start=Math.max(when,ctx.currentTime+.003)
 src.buffer=buf;src.playbackRate.value=pitch;gain.gain.value=g*prefs[group]/100
 src.connect(gain);gain.connect(ctx._soundInput||master);src.onended=()=>playing.delete(src);playing.add(src);src.start(start)
}
// All layers play previously recorded, non-verbal game material.
const colorSounds=['water','swing','sword','gate','dart']
export function movement(m,sandbox=false,contact=.18,force=.5,finish=false){
 if(!m)return
 const take=!!m.capture,rate=m.side==='red'?1:.945
 const forceful=take||m.check||finish
 const click=Math.max(.85,1.05-.135*force)*rate
 if(contact>0)sound('swing',take?.36:.105+.13*force,Math.max(0,contact-.207),'board',finish?.71:.97+force*.16)
 if(finish)sound('gate',.28,.025,'board',.86)
 sound(take?'hit':'clack',take?1.18:.7+.21*force,contact,'board',click)
 if(take){
  sound('clack',.46,contact+.014,'board',1.14)
  sound('stamp',.36+.14*force,contact+.035,'board',.87)
 }else if(!forceful&&force>.47)sound('hit',.21,contact+.023,'board',.81)
 if(sandbox)return
 if(forceful)sound(colorSounds[prefs.theme],prefs.theme===0?.19:.25,contact+.057,'board',finish?.81:.98)
 if(m.check||m.call==='打死车')sound('shock',.72,contact+.073,'board',.94)
 if(m.call==='捉双'||m.call?.includes('抽'))sound('dart',.47,contact+.13)
 if(finish)sound('shot',.62,contact+.136,'board',.83)
}
export const endSounds=['finish','stamp','horse','sword','gate','shot','water','dart','swing','clack','hit','shock']
export function finSound(call,kind){
 if(!call)return
 const fx=(key,level,offset,rate=1)=>sound(key,level,offset,'finish',rate)
 const thump=call==='绝杀'||call==='困毙'?.66:1.43
 fx('swing',.32,0,.78);fx(kind,.75,.046)
 fx('finish',.64,.21,.97)
 fx('stamp',.86,thump,.89);fx('clack',.43,thump+.02,1.12)
 fx('shock',.42,thump+.076,.87)
 if(call==='重炮'||call==='双将'||call==='双车错')fx(kind,.58,.49,.79)
 else if(/马|虎/.test(call))fx('horse',.32,.56,1.17)
 else fx(colorSounds[prefs.theme],.24,.57,.91)
}
