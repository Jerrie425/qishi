import {media,paced} from './traffic.js'
import {prefs,save} from './audio.js'
const sets=[
 ['月下松亭','','青玉盘 · 象牙白子','#092821'],
 ['宣纸墨竹','ink','宣纸盘 · 朱墨漆子','#27332b'],
 ['朱墙瑞雪','snow','朱漆盘 · 雪瓷子','#471e1b'],
 ['敦煌流金','dunes','砂金盘 · 孔雀釉子','#432b20'],
 ['星夜苍龙','stars','星河盘 · 琉璃子','#122445']
]
export const themes=sets.map(([name,id,description,chrome],i)=>{
 const prefix='/assets/'+(id?id+'-':'')
 return {name,description,chrome,scene:'/assets/scene'+i+'.webp',board:prefix+'board.webp',reverse:prefix+'reverse.webp',pieces:prefix+'pieces.webp'}
})
const loaded=new Map()
function loadImage(url,priority=1,delay=500){
 if(!loaded.has(url)){
  const img=new Image()
  img.decoding='async'
  const ready=media(()=>new Promise(resolve=>{
   img.onload=async()=>{try{await img.decode()}catch{}resolve(img.naturalWidth>0)}
   img.onerror=()=>{loaded.delete(url);resolve(false)}
   if(paced)img.fetchPriority='low'
   img.src=url
  }),priority,delay)
  loaded.set(url,{img,ready})
 }
 return loaded.get(url)
}
let version=0
export function currentSprites(){return loadImage(themes[prefs.theme].pieces).img}
export function stageBoard(el,reverse){
 const id=prefs.theme,s=themes[id]
 const ready=[loadImage(reverse?s.reverse:s.board),loadImage(s.pieces)]
 const token=el.dataset.set=id+(reverse?'b':'r')
 if(ready.every(v=>v.img.naturalWidth)){
  el.dataset.painted=token
  return
 }
 delete el.dataset.painted
 Promise.all(ready.map(v=>v.ready)).then(ok=>{
  if(ok.every(Boolean)&&el.dataset.set===token&&prefs.theme===id)el.dataset.painted=token
 })
}
export function prepareTheme(id){
 const s=themes[id]
 return Promise.all([s.scene,s.pieces,s.board,s.reverse].map(src=>loadImage(src).ready)).then(done=>done.every(Boolean))
}
export function applyTheme(id){
 const s=themes[id],body=document.body
 prefs.theme=id
 body.dataset.theme=id
 body.dataset.fx=prefs.fx
 for(const key of ['board','reverse','pieces'])body.style.setProperty('--'+key,'url("'+s[key]+'")')
 document.querySelectorAll('.board').forEach(el=>stageBoard(el,el.classList.contains('reverse')))
 const sky=document.getElementById('sky')
 const show=()=>{if(prefs.theme===id){sky.style.backgroundImage='url("'+s.scene+'")';sky.classList.add('landscape')}}
 if(!paced||loaded.get(s.scene)?.img.naturalWidth)show()
 else loadImage(s.scene,4,2100).ready.then(ok=>{if(ok)show()})
 document.querySelector('meta[name=theme-color]').content=s.chrome
 save()
}
export async function selectTheme(id){
 const request=++version
 if(id===prefs.theme)return true
 const ready=await prepareTheme(id)
 if(request!==version)return false
 if(!ready)throw Error('主题加载失败，请检查网络再试')
 applyTheme(id)
 return true
}
export function preview(id){
 const s=themes[id]
 return '<span class="sample" aria-hidden="true" style="--sample:url('+s.pieces+');--sample-board:url('+s.board+')"><img src="'+s.scene+'" alt=""><i></i><b></b></span>'
}

