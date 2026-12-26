import {$,ui,db,prefs} from './shared.js'
import {primeFigures} from './figures.js'
import {paced,media} from '../traffic.js'
// page, panel, text, secondary, highlight, button ink, rim, board A & B,
// grid, pale piece, dark piece, secondary piece ring / effects.
const themes={
 flight:[
  ['晴空巡航','c3e4ff f6fbff 143759 41617d 105bb1 ffffff 407db5 effbff a6d3f4 467ba8 ffffff 082c54 fc843a','晴空蓝 · 银翼'],
  ['橙霞之旅','f9ddc9 fff7ed 512c28 805349 9e3724 ffffff b76649 fff4da f4b58a a85c44 fffdf9 582822 e25227','夕阳橙 · 暖金翼'],
  ['星河远航','101a37 162448 f2f8ff b2cbed 97dcff 001d3d 466c9b 253d70 101e3c 8fb5de efedff 192e57 afa2ff','深蓝星河 · 荧光翼'],
  ['翡翠群岛','bfedf0 f0fefd 103e41 376969 036d68 ffffff 4d9395 e3fff7 8acccc 267b80 ffffed 053636 f78a38','水绿海岛 · 珠光翼'],
  ['北境极光','081c2e 0b2a3a eaffff a9d5db 85f6d2 07312a 35868c 184b64 092839 89cfda e3fff9 052432 d5a1ff','极光青 · 冰晶翼']
 ],
 estate:[
  ['翡翠金湾','062b2a 0c3432 fff4d8 bbd6ca f8cf82 322008 9e8858 176056 062f30 eccd85 fff1cf 162e2c fe934d','翡翠绿 · 黄铜复古车'],
  ['白帆假日','e1f2f6 f9fdfc 1a3b54 4e6a80 106885 ffffff 648ea3 4d97b9 125883 e4d3a9 fffaf1 263345 f07c4a','地中海蓝 · 亮银车'],
  ['霓虹之城','140d28 261e3b fff7ff cebfde ebc6ff 35124e 816099 583774 21183f f3cafe fdf4ff 231b37 89e4ff','夜紫 · 镀铬车'],
  ['鎏金水岸','301710 41251a fff1cf eac5a5 f7cb79 371701 a97945 94452a 4a1f13 ffe4a9 fce9c7 462519 f27d42','琥珀棕 · 红铜车'],
  ['雪湾冬宫','dcebed f5fcff 112f43 3e6173 275e72 ffffff 6b97a4 437087 14384c bce7ff f0fbff 122941 327a93','冰川蓝 · 霜银车']
 ],
 army:[
  ['长风战旗','151b14 1c2319 f6eed4 c0c6a9 f4c372 2a1c07 95713b 566142 313d2e d8c9a0 ffe6ac 182117 fd6147','铸铜 · 玄铁军牌'],
  ['大漠前哨','2e1f12 362619 fff1d2 e4c699 f7cb7f 38230a 8f5930 aa8758 64452b ffdd9e ffeabb 3a2513 f49c47','沙砾 · 黄铜军牌'],
  ['极地防线','e1edf6 f3faff 1b3044 4b6884 225684 ffffff 658299 d2e2e8 89a7b3 233d5b ffffff 26394d e95333','冰川 · 银钢军牌'],
  ['深蓝舰队','071725 0c1f32 effaff b1c4d2 9fdbfc 081f35 4e7291 284962 112b45 8fc4e5 fde9c4 0c1a28 ff7b45','深海 · 钛蓝军牌'],
  ['密林哨塔','12281a 173420 f1f4dd b4c7a6 cce889 14240a 6e8552 536e49 284029 c2d8a3 f4e5b3 152114 ffc74f','苔林 · 橡木军牌']
 ],
 hall:[['棋室','14191a 1b2224 f8f4e7 b9bfbb f2d599 241906 977444 263133 1a1f22 c7b889 fff7dc 172636 d9c08f']],
 gobang:[
  ['雨夜脉冲','041221 08192a f4faff 9fbcd0 71eaff 001b2a 397c98 102941 061627 4286a2 fff5e7 071627 ff7144','冰蓝 · 琉璃'],
  ['日冕熔核','1c0c07 291207 fff7df efbf9e ffba60 2d1401 995c32 381705 160905 b7702e fff6dd 361106 ff4536','金焰 · 琥珀'],
  ['极光冰线','041722 062630 ecfffa a6d0cc 76ffce 00271f 3f907f 0a4148 081f35 4a9d97 dcfffa 061c31 a194ff','薄荷冰晶'],
  ['荒漠竞速','181327 231c30 fff4de e7bfa9 ffb569 281804 865461 412839 1b182e b37978 ffe0c6 291932 ff587f','砂岩霓虹'],
  ['深海回声','060e25 091634 ecf4ff 95afd5 86c8ff 0b1745 4669a0 0b2844 070c32 567cc3 ebfaff 0e1144 71ffe0','深海蓝晶']
 ],
 go:[
  ['松鹤朝阳','efe4ce fff9ed 332718 75644c 984222 fff8eb 915029 edc182 d9a566 573514 fff9ec 211e1a bc4d24','榧木 · 蛤碁石'],
  ['竹影听雨','d8e6d9 edf5e9 193629 466052 276447 ffffee 47644b d5d8a6 a3b98d 2b4934 f4ffe6 122e26 268764','竹板 · 青玉子'],
  ['白川初雪','e7eff5 f6fbff 1e3244 566979 345472 f6fcff 596e86 e7e1d6 b4c9d2 354452 ffffff 12273c c15338','桦木 · 霜瓷子'],
  ['青绿千山','d2e7db ecf4e8 163738 486966 1f696e fff5ce 23645b d8cf91 a0bea2 214839 fff9dc 1a3030 b85218','青檀 · 金砂子'],
  ['桂月江潮','081c31 0e293a ffedca b1c6c9 f7c782 1a3043 b28652 9aa5a0 73868e 112b42 ffe8c3 122331 f9bc72','月桂 · 夜光子']
 ],
 chess:[
  ['暮金书阁','1c0c0f 2b1617 fff2dc d4b7a0 ecc484 31170b 885135 dfbd8b 804532 46251b fbf0d4 271510 f44336','胡桃木 · 象牙金'],
  ['凛冬银堡','0c1a28 142634 f3fbff b1c7d7 b3dfff 142b45 5b7c98 cddbe2 516a83 284258 f6fcff 132d47 7ce7ff','蓝钢 · 霜银'],
  ['翡翠穹庭','0a211d 14382e fbf6dc b5cfb6 dfc684 152d22 6f8765 e9dcaf 366859 193b2e fff4ce 11372f 6de6a8','孔雀石 · 绿金'],
  ['象牙回廊','eadaca fff8ed 382319 715748 804325 fff3da 936343 fce8c3 9f7756 5a3223 fffff1 432419 9f361a','大理石 · 红铜'],
  ['黑曜星仪','100e22 1e1b31 fbf1db bcb7cf e3ba78 271834 63527d beb4cc 403864 282140 ffedd2 1c143e 9394ff','黑曜岩 · 星钻']
 ],
 star:[
  ['云端风车','caeafa f7fcff 133857 456683 1365c5 ffffff 418ecd fffffa b9dfed 6299b9 ffffff 153c74 f5922b','晴空 · 水晶球'],
  ['珊瑚海湾','c1eef0 efffff 133c54 316776 087680 ffffff 12999c fffff5 8dd8d8 248d99 fffae9 0b5967 fa7166','浪花 · 珍珠球'],
  ['蜜糖雪镇','f6e1de fff9f4 6a3635 925954 b54448 ffffff d88886 fffbee f2c8c0 bf8589 fffde1 984446 f5b330','雪绒 · 糖霜球'],
  ['萤火森谷','082326 113636 f6ffdd bce4cc 8af9cf 092d24 4a9984 72a997 1c6059 9ee9ce fcffe8 193435 fbcf53','荧草 · 萤石球'],
  ['糖果星环','1d163f 302457 fdf2ff cdb8e6 fbc5f3 42132f a479d0 8e7cc7 423883 e2d1f6 fffeef 322766 f9ad62','银河 · 星云球']
 ]
}
const light={flight:[0,1,3],estate:[1,4],army:[2],go:[0,1,2,3],chess:[3],star:[0,1,2]}
const vars='base panel ink soft accent on rim top bottom grid ivory ebony alt'.split(' ')
const store=k=>'club_theme_'+k
export const index=k=>Math.min(4,Math.max(0,Number(db.getItem(store(k)))||0))|0
export const themeName=k=>themes[k][index(k)][0]
export const palette=(k,i)=>themes[k][i][1].split(' ').map(v=>'#'+v)
export const themeList=k=>themes[k].map(([title,values,text],i)=>({title,text,img:src(k,i,true),acc:palette(k,i)[4]}))
export const src=(k,i,small=false)=>'/club/'+k+(i||'')+(small?'-sm':'')+'.webp'
let revision=0
export function apply(k,i=index(k)){
 if(k==='hall')i=0
 const prev=ui.kind
 ui.kind=k;ui.theme=i
 primeFigures(k,i)
 if(k!=='hall')db.setItem(store(k),i)
 const colors=palette(k,i),root=document.documentElement
 vars.forEach((v,n)=>root.style.setProperty('--'+v,colors[n]))
 const rgb=v=>parseInt(v.slice(1,3),16)+' '+parseInt(v.slice(3,5),16)+' '+parseInt(v.slice(5,7),16)
 root.style.setProperty('--glass',rgb(colors[1]))
 root.style.setProperty('--light',rgb(colors[4]))
 ui.light=light[k]?.includes(i)||false
 document.body.dataset.color=ui.light?'light':'dark'
 document.body.dataset.game=k;document.body.dataset.theme=i;document.body.dataset.fx=prefs.fx
 $('meta[name=theme-color]').setAttribute('content',colors[0])
 const land=$('#land'),low=$('#preview'),rev=++revision
 land.classList.remove('loaded');land.style.backgroundImage='none'
 if(k==='hall'){low.style.backgroundImage='none';return}
 low.style.backgroundImage=`url("${src(k,i,true)}")`
 if(paced&&navigator.connection?.saveData)return
 media(async()=>{
  if(rev!==revision)return
  const img=new Image()
  img.fetchPriority=paced?'low':'auto'
  img.src=src(k,i)
  await img.decode()
  if(rev===revision){land.style.backgroundImage=`url("${img.src}")`;land.classList.add('loaded')}
 },4,prev===k?120:490).catch(()=>{})
}
