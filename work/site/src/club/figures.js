import {atlas as classic} from './atlas.js'
import {atlas as travel} from './travel-atlas.js'
const atlas={...classic,...travel}
import {mini} from './mini.js'
import {media,paced} from '../traffic.js'

// Measured alpha bounds let the same sheet serve every square, replay,
// captured piece, drag target and promotion, including high-density displays.
// Use a right-sized sheet on narrow slow clients and on severely limited links.
export const artwork=paced&&(matchMedia('(max-width:760px)').matches||performance.now()>7000||navigator.connection?.saveData)?'/club/lite/':'/club/'
const order='kqbnrp'
const percent=value=>Number((value*100).toFixed(5))+'%'
const styles=[`.man.ivory{--initial:url("${mini.ivory}")}.man.ebony{--initial:url("${mini.ebony}")}`]
for(const [id,{w,h,boxes}] of Object.entries(atlas)){
 const material=id.replace(/\d+$/,''),theme=id.slice(material.length)||'0'
 const ready='html.art-'+id
 for(const [i,[x,y,bw,bh]] of boxes.entries()){
  let sel
  if(material==='racers'||material==='motors')sel=ready+' .'+material+'-'+i
  else if(material==='stones')sel=ready+' .'+(i<2?'gobang':'go')+' .disc-'+i%2
  else if(material==='marbles')sel=ready+' .star .ball-'+i
  else if(material==='military')sel=ready+' .army .troop.army-'+i
  else{
   const root=ready+' [data-theme="'+theme+'"] .man.'+material
   sel=root+'.type-'+order[i]+' .carved'
  }
  const fit=`background-repeat:no-repeat;background-size:${percent(w/bw)} ${percent(h/bh)};background-position:${percent(x/(w-bw))} ${percent(y/(h-bh))}`
  if(mini[id])styles.push(`.man.${material}.type-${order[i]} .carved{background-image:var(--initial);${fit}}`)
  styles.push(`${sel}{background-image:url("${artwork}${id}.webp");${fit}}`)
 }
}
export const symbols='<style>'+styles.join('\n')+'</style>'
export function figure(code){
 const type=code.toLowerCase(),tone=code===type?'ebony':'ivory'
 return `<span class="man ${tone} type-${type}" aria-hidden="true"><span class="carved"></span></span>`
}

const cached=new Map(),decoded=new Set()
let wanted=[]
function reveal(){
 // Always switch a complete set. Never display one loaded army and one
 // unfinished army when the network delivers the two images out of order.
 if(wanted.length&&wanted.every(id=>decoded.has(id)))document.documentElement.classList.add(...wanted.map(id=>'art-'+id))
}
function fetchSheet(id){
 if(!atlas[id]||cached.has(id))return
 const image=new Image()
 cached.set(id,image)
 media(async()=>{
  if(!wanted.includes(id)){cached.delete(id);return}
  image.decoding='async'
  image.fetchPriority='high'
  image.src=artwork+id+'.webp'
  await image.decode()
  decoded.add(id);reveal()
 },1).catch(()=>cached.delete(id))
}
export function primeFigures(kind,i){
 wanted=kind==='flight'?['racers']:kind==='estate'?['motors']:kind==='chess'?['ivory'+(i||''),'ebony'+(i||'')]:
  kind==='go'||kind==='gobang'?['stones']:kind==='star'?['marbles']:kind==='army'?['military']:[]
 wanted.forEach(fetchSheet);reveal()
}
window.addEventListener('online',()=>wanted.forEach(fetchSheet))

