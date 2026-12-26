// Orthogonal Go groups and liberties. Square indices run from upper left.
export const coord=(i,n,go=false)=>(go?'ABCDEFGHJKLMNOPQRST':'ABCDEFGHIJKLMNOPQRS')[i%n]+(n-Math.floor(i/n))
const tables=new Map()
export function adjacent(n){
 if(!tables.has(n))tables.set(n,Array.from({length:n*n},(_,i)=>[i>=n?i-n:-1,i+n<n*n?i+n:-1,i%n?i-1:-1,i%n<n-1?i+1:-1].filter(j=>j>=0)))
 return tables.get(n)
}
export function cluster(b,n,i){
 const color=b[i],items=[i],seen=new Set(items),air=new Set(),edge=new Set(),nb=adjacent(n)
 for(const j of items)for(const k of nb[j]){
  if(b[k]===color){if(!seen.has(k)){seen.add(k);items.push(k)}}
  else if(b[k]===0)air.add(k)
  else edge.add(b[k])
 }
 return {items,air,edge}
}
export const directions=[[1,0],[0,1],[1,1],[1,-1]]
export function runs(b,n,i,v){
 const x=i%n,y=Math.floor(i/n)
 return directions.map(([dx,dy])=>{
  const indices=[i]
  let opens=0
  for(const z of [-1,1]){
   let a=x+z*dx,c=y+z*dy
   while(a>=0&&c>=0&&a<n&&c<n){
    const j=c*n+a
    if(b[j]!==v){if(b[j]===0)opens++;break}
    if(z<0)indices.unshift(j);else indices.push(j)
    a+=z*dx;c+=z*dy
   }
  }
  return {indices,n:indices.length,opens}
 })
}
export function gomove(s,to,keys){
 const n=s.n,b=[...s.b],side=s.turn+1,cap=[]
 b[to]=side
 const nb=adjacent(n)
 for(const j of nb[to])if(b[j]&&b[j]!==side){
  const q=cluster(b,n,j)
  if(!q.air.size)for(const k of q.items){b[k]=0;cap.push(k)}
 }
 if(!cap.length&&!cluster(b,n,to).air.size)throw Error('此处无气，不能自填')
 const key=b.join('')
 if(keys?.has(key))throw Error('此手会重复先前局面，请先在别处行棋')
 const taken=[...s.taken];taken[s.turn]+=cap.length
 return {b,taken,cap,key}
}
export function area(s,dead=[]){
 const b=s.b.slice(),n=s.n,owner=b.slice(),seen=new Set(),total=[0,0],territory=[0,0],stones=[0,0]
 for(const i of dead)b[i]=owner[i]=0
 let neutral=0
 for(let i=0;i<b.length;i++){
  if(b[i]){stones[b[i]-1]++;total[b[i]-1]++;continue}
  if(seen.has(i))continue
  const g=cluster(b,n,i)
  const c=g.edge.size===1?[...g.edge][0]:0
  if(c){territory[c-1]+=g.items.length;total[c-1]+=g.items.length}
  else neutral+=g.items.length
  for(const j of g.items){seen.add(j);owner[j]=c}
 }
 total[1]+=s.komi
 return {owner,total,stones,territory,neutral,dead:dead.slice(),komi:s.komi,diff:total[0]-total[1]}
}
export function handicap(n,count){
 if(!count)return []
 const a=n===9?2:3,b=n-1-a,c=(n-1)/2
 const order=[[b,a],[a,b],[b,b],[a,a],[a,c],[b,c],[c,a],[c,b]]
 const spots=count===1?[]:order.slice(0,count>=5&&count%2===1?count-1:count)
 if(count===1||count>=5&&count%2===1)spots.push([c,c])
 return spots.map(([x,y])=>y*n+x)
}
export function playGrid(s,m,keys){
 const p=s.turn,n=s.n,to=m.to
 const next={...s,turn:1-p,passes:0}
 if(s.kind==='go'&&m.op==='pass'){
  next.passes=s.passes+1
  next.scoring=next.passes>=2
  return {s:next,m:{p,op:'pass',note:'停一手'}}
 }
 if(!Number.isInteger(to)||to<0||to>=s.b.length||s.b[to])throw Error('请在空交叉点落子')
 if(s.kind==='go'){
  const {b,cap,taken}=gomove(s,to,keys)
  next.b=b;next.taken=taken
  const pressure=adjacent(n)[to].some(i=>b[i]===2-p&&cluster(b,n,i).air.size===1)
  const call=cap.length>=5?'提龙':cap.length>1?'提子':cap.length?'提':''
  return {s:next,m:{p,to,cap,note:coord(to,n,true)+(cap.length?' 提'+cap.length:''),call:call||(pressure?'打吃':'')}}
 }
 const b=next.b=s.b.slice()
 b[to]=p+1
 const lines=runs(b,n,to,p+1)
 const wins=lines.filter(x=>x.n===5||x.n>5&&!s.exact)
 const fours=lines.filter(x=>x.n===4&&x.opens)
 const threes=lines.filter(x=>x.n===3&&x.opens===2)
 const call=wins.length>1?'双线连五':wins.length?wins[0].n>5?'长连':'五子连珠':
  fours.length>1?'双四':fours.length&&threes.length?'四三':fours.some(x=>x.opens===2)?'活四':threes.length>1?'双三':fours.length?'冲四':threes.length?'活三':''
 const result=wins.length?{winner:p,reason:call,call,lines:wins.map(x=>x.indices)}:b.every(Boolean)?{winner:-1,reason:'满盘和棋'}:null
 return {s:next,m:{p,to,note:coord(to,n),call},result}
}
