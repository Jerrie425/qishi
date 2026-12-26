// Original race evaluator. Match each marble to a distinct finishing hole.
// All values are distances or relative track progress, never win probabilities.
import {locations,camps,paths,distance,arrive,target,playStar} from './src/club/star.js'
const distances=locations.map(({id})=>locations.map(({id:j})=>distance(id,j)))
// Rectangular minimum-cost assignment, up to 10 x 10.
function remaining(men,goals){
 const n=men.length,k=goals.length
 const u=Array(n+1).fill(0),v=Array(k+1).fill(0),p=Array(k+1).fill(0),back=p.slice()
 for(let i=1;i<=n;i++){
  p[0]=i
  let j=0
  const best=Array(k+1).fill(Infinity),used=Array(k+1).fill(false)
  do{
   used[j]=true
   const x=p[j]
   let step=Infinity,next=0
   for(let h=1;h<=k;h++)if(!used[h]){
    const cost=distances[men[x-1]][goals[h-1]]-u[x]-v[h]
    if(cost<best[h]){best[h]=cost;back[h]=j}
    if(best[h]<step){step=best[h];next=h}
   }
   for(let h=0;h<=k;h++)if(used[h]){u[p[h]]+=step;v[h]-=step}else best[h]-=step
   j=next
  }while(p[j])
  do{const l=back[j];p[j]=p[l];j=l}while(j!==0)
 }
 return -v[0]
}
const marbles=(s,p)=>s.b.flatMap((v,i)=>v===p+1?[i]:[])
function race(s,p){
 if(s.out.includes(p))return null
 const men=marbles(s,p),goals=camps[target(s,p)],home=camps[s.arms[p]].slice(-s.goal[p])
 const left=remaining(men,goals),initial=remaining(home,goals)
 const laggard=men.sort((a,b)=>distances[b][goals[0]]-distances[a][goals[0]])[0]
 return {left,entered:arrive(s,p),progress:Math.round(1000*(1-left/initial))/10,laggard}
}
function choices(s){
 const p=s.turn,goals=camps[target(s,p)],men=marbles(s,p),options=[]
 const d=distances[goals[0]]
 const baseline=remaining(men,goals),last=Math.max(...men.map(i=>d[i]))
 for(const from of men)for(const [to,path] of paths(s,from)){
  const after=men.map(i=>i===from?to:i)
  const left=remaining(after,goals)
  const pushed=d[from]-d[to],tail=last-Math.max(...after.map(i=>d[i]))
  const into=Number(goals.includes(to))-Number(goals.includes(from))
  const score=!left?10000:4*(baseline-left)+1.08*tail+.64*pushed+.83*into+(d[from]===last?.33:0)
  options.push({from,to,path,score,gain:baseline-left})
 }
 return options.sort((a,b)=>b.score-a.score||b.path.length-a.path.length)
}
function top(s,deep){
 const options=choices(s)
 if(!deep||options.length<2||options[0].score>1000)return options[0]
 const ranked=options.slice(0,7)
 for(const q of ranked){
  let t=playStar(s,q).s
  for(let i=1;i<s.players&&t.turn!==s.turn;i++){
   const other=choices(t)[0]
   if(!other)break
   const step=playStar(t,other)
   if(step.result){q.score-=500;break}
   q.score-=.35*other.score/(s.players-1)
   t=step.s
  }
  if(t.turn===s.turn)q.score+=.66*Math.min(90,choices(t)[0]?.score??-15)
 }
 return ranked.sort((a,b)=>b.score-a.score)[0]
}
export function raceAnalysis(s,deep){
 const raceData=s.arms.map((_,p)=>race(s,p)),pv=[]
 let t=s,gain=0
 for(let i=0;i<(deep?Math.max(6,s.players+1):3);i++){
  const m=top(t,deep&&!i)
  if(!m)break
  if(!i)gain=m.gain
  const a=playStar(t,m)
  t=a.s;pv.push(a.m)
  if(a.result)break
 }
 return {source:'星阵路线评估',metric:'race',race:raceData,gain,pv,mode:deep?'deep':'quick'}
}
