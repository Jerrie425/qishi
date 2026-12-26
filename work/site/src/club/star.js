// Cube coordinates for a hexagonal centre (61 holes) and six camps (10 each).
export const locations=[],camps=Array.from({length:6},()=>[])
const loc=new Map()
function add(q,r,camp=-1){
 const id=locations.length
 if(loc.has(q+','+r))throw Error('重复棋位')
 locations.push({id,q,r,x:q+r/2,y:r*Math.sqrt(3)/2,camp})
 loc.set(q+','+r,id)
 if(camp>=0)camps[camp].push(id)
}
for(let r=-4;r<=4;r++)for(let q=-4;q<=4;q++)if(Math.abs(q+r)<=4)add(q,r)
for(let r=8;r>4;r--)for(let q=-4;q<=4-r;q++){
 let x=q,y=r
 for(let c=0;c<6;c++){add(x,y,c);[x,y]=[-y,x+y]}
}
const dirs=[[1,0],[1,-1],[0,-1],[-1,0],[-1,1],[0,1]]
export const lines=locations.map(({q,r})=>dirs.map(([x,y])=>{
 const l=[]
 for(let i=1;i<=16;i++){
  const t=loc.get((q+x*i)+','+(r+y*i))
  if(t==null)break
  l.push(t)
 }
 return l
}))
export const branches={2:[0,3],3:[0,2,4],4:[0,1,3,4],6:[0,1,2,3,4,5]}
export const shade=['#fc614a','#ec9e13','#6db638','#1497ee','#03bdb5','#ed4b99']
export const target=(s,p)=>(s.arms[p]+3)%6
export const arrive=(s,p)=>camps[target(s,p)].filter(t=>s.b[t]===p+1).length
export function starStart(cfg){
 const b=Array(121).fill(0),arms=branches[cfg.count]
 arms.forEach((c,p)=>{
  const keep=10-cfg.adv[p]
  for(const i of camps[c].slice(-keep))b[i]=p+1
 })
 return {b,arms:arms.slice(),players:cfg.count,bridge:cfg.bridge,goal:cfg.adv.map(a=>10-a),out:[],turn:0,kind:'star'}
}
export function nextActive(s,p){
 for(let d=1;d<=s.players;d++){
  const j=(p+d)%s.players
  if(!s.out.includes(j))return j
 }
 return p
}
export function jumps(s,origin,at=origin){
 const ret=[]
 for(const l of lines[at]){
  for(let i=0;i<l.length;i++){
   const k=l[i]
   if(k===origin||!s.b[k]){if(!s.bridge)break;continue}
   const end=l[2*i+1]
   if(end!=null&&l.slice(i+1,2*i+2).every(t=>t===origin||!s.b[t]))ret.push(end)
   break
  }
 }
 return ret
}
export const steps=(s,i)=>lines[i].map(l=>l[0]).filter(t=>t!=null&&!s.b[t])
export function paths(s,from){
 if(!s.b[from])return new Map()
 const q=[[from]],seen=new Set([from]),all=new Map()
 for(const path of q)for(const to of jumps(s,from,path.at(-1))){
  if(seen.has(to))continue
  seen.add(to)
  const route=path.concat(to)
  q.push(route)
  all.set(to,route)
 }
 for(const i of steps(s,from))all.set(i,[from,i])
 return all
}
export function validRoute(s,m){
 const {from,to}=m
 if(!Number.isInteger(from)||!Number.isInteger(to)||s.b[from]!==s.turn+1||s.b[to]!==0)return
 if(m.path==null)return paths(s,from).get(to)
 const a=m.path
 if(!Array.isArray(a)||a.length<2||a.length>121||a[0]!==from||a.at(-1)!==to||new Set(a).size!==a.length)return
 if(a.length===2&&steps(s,from).includes(to))return [from,to]
 if(!a.slice(1).every((t,i)=>jumps(s,from,a[i]).includes(t)))return
 return [...a]
}
export const labelStar=i=>{
 const {q,r}=locations[i]
 return String.fromCharCode(65+r+8)+(q+9)
}
export function playStar(s,m){
 const {from,to}=m,path=validRoute(s,m)
 if(!path)throw Error('请选择可到达的空位')
 const next={...s,b:s.b.slice(),turn:nextActive(s,s.turn)},p=s.turn
 next.b[to]=p+1;next.b[from]=0
 const entered=locations[to].camp===target(s,p)&&locations[from].camp!==target(s,p)
 const count=path.length-1,leap=count>1||!steps(s,from).includes(to)
 const call=entered?'入营':count>=2?count+' 连跳':''
 const note=labelStar(from)+'–'+labelStar(to)
 const win=arrive(next,p)===s.goal[p]
 const result=win?{winner:p,reason:'全部入营',call:count>=3?'飞星入营':'星阵归位',lines:[path]}:null
 return {s:next,m:{p,from,to,path,call,note,leap},result}
}
export function retire(s,p,reason){
 const next={...s,b:s.b.map(v=>v===p+1?0:v),out:[...s.out,p]}
 if(p===s.turn)next.turn=nextActive(next,p)
 const alive=s.arms.map((_,i)=>i).filter(i=>!next.out.includes(i))
 return {s:next,m:{op:'retire',p,note:reason},result:alive.length===1?{winner:alive[0],reason:'其余棋手已退出'}:null}
}
export function distance(i,j){
 const a=locations[i],b=locations[j]
 return Math.max(Math.abs(a.q-b.q),Math.abs(a.r-b.r),Math.abs(a.q+a.r-b.q-b.r))
}
