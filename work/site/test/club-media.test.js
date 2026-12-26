import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
import {mini} from '../src/club/mini.js'
import {atlas as classic} from '../src/club/atlas.js'
import {atlas as travel} from '../src/club/travel-atlas.js'
const atlas={...classic,...travel}
import {games,defaults,initial,validate} from '../src/club/rules.js'
import {maskArmy,hidden} from '../src/club/army.js'
const home=new URL('../public/club/',import.meta.url)
function assertWebP(name){
 const x=readFileSync(new URL(name+'.webp',home))
 assert.equal(x.toString('ascii',0,4),'RIFF',name)
 assert.equal(x.toString('ascii',8,12),'WEBP',name)
 assert.equal(x.readUInt32LE(4),x.length-8,name)
 return x
}
test('棋室 · 八款入口、35 套新场景及全部缩略图',()=>{
 const expected=[]
 for(const k of games){
  expected.push('cover-'+k,'banner-'+k)
  if(k!=='xiangqi')for(const v of ['',1,2,3,4])expected.push(k+v,k+v+'-sm')
 }
 assert.equal(expected.length,86)
 expected.forEach(assertWebP)
 const small=[...expected.filter(n=>/^(banner|cover)-/.test(n)),...Object.keys(atlas)]
 for(const name of small)assert.ok(assertWebP('lite/'+name).length<assertWebP(name).length,name)
 assert.deepEqual(readdirSync(home).filter(n=>n.endsWith('.webp')).sort(),[...expected,...Object.keys(atlas)].map(x=>x+'.webp').sort())
})
test('棋室 · 每种棋子使用独立且完整的透明图块，五套国际象棋共 60 枚',()=>{
 for(const name of ['ivory','ebony']){
  const buf=Buffer.from(mini[name].split(',').pop(),'base64')
  assert.equal(buf.toString('ascii',8,12),'WEBP')
  assert.ok(buf[20]&16)
  assert.ok(buf.length<12000)
  assert.equal((buf.readUIntLE(24,3)+1)/(buf.readUIntLE(27,3)+1),atlas[name].w/atlas[name].h)
 }
 const expected={military:4,stones:4,marbles:6,racers:4,motors:6}
 for(const side of ['ebony','ivory'])for(const i of ['',1,2,3,4])expected[side+i]=6
 assert.deepEqual(Object.keys(atlas).sort(),Object.keys(expected).sort())
 for(const [id,count] of Object.entries(expected)){
  const img=assertWebP(id),{w,h,boxes}=atlas[id]
  assert.equal(img.toString('ascii',12,16),'VP8X')
  assert.ok(img[20]&16)
  const width=img.readUIntLE(24,3)+1,height=img.readUIntLE(27,3)+1
  assert.ok(width>=840&&Math.abs(width/height-w/h)<.01)
  assert.equal(boxes.length,count)
  const cols=count/2
  boxes.forEach(([x,y,a,b],i)=>{
   const left=i%cols*w/cols,top=Math.floor(i/cols)*h/2
   assert.ok(x>=left&&y>top&&x+a<=left+w/cols&&y+b<top+h/2,id+' '+i)
   assert.ok(a>w/cols*.46&&b>h/2*.65,id+' '+i)
  })
 }
})
test('军棋 · 四人明暗可切换，观战及自己的视角不泄露他方未亮身份',()=>{
 const cfg=validate({...defaults('army'),count:4})
 const s=initial(cfg)
 for(const p of [-1,0,1,2,3]){
  const masked=maskArmy(s,p)
  assert.equal(masked.ranks.filter(v=>v===hidden).length,p===-1?100:75)
  assert.equal(masked.ranks.findIndex((v,i)=>s.b[i]!==p+1&&v!==hidden&&v!==0),-1)
  assert.equal(maskArmy(s,p,true).ranks.filter(Boolean).length,100)
 }
})
