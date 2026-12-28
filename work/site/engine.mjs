import {engineStatus} from './engine-status.mjs'
import {spawn} from 'node:child_process'
import {createInterface} from 'node:readline'
import {fileURLToPath} from 'node:url'
import {dirname,resolve} from 'node:path'
import {pos,parseMove,notation,uci} from './src/rules.js'
const exe=process.env.PIKAFISH||fileURLToPath(new URL('../engine/Pikafish-MacOS-universal',import.meta.url))
const jobs=new Map()
export const pikafish=engineStatus('皮卡鱼 Pikafish',exe,process.env.PIKAFISH?[]:['pikafish.nnue'],()=>jobs.size,40,'Pikafish-MacOS-universal 和 pikafish.nnue')
let child,job,ready=false
function ensure(){
 if(child)return
 const p=spawn(resolve(exe),[],{cwd:dirname(resolve(exe)),stdio:['pipe','pipe','ignore']})
 child=p
 function fail(){
  if(child!==p)return
  ready=false; child=null
  try{p.kill()}catch{}
  if(jobs.size){
   const error=pikafish.failed()
   for(const entry of jobs.values())entry.reject(error)
  }
  jobs.clear();if(job)clearTimeout(job.timeout);job=null
 }
 p.on('error',fail);p.on('exit',fail);p.stdin.on('error',fail)
 const timer=setTimeout(()=>{if(!ready)fail()},18000);timer.unref()
 createInterface({input:p.stdout}).on('line',line=>{
  if(child!==p)return
  if(line==='uciok')p.stdin.write('setoption name Threads value 1\nsetoption name Hash value 64\nisready\n')
  if(line==='readyok'){clearTimeout(timer);ready=true;pump()}
  if(!job)return
  if(line.startsWith('info depth ')&&line.includes(' score ')&&line.includes(' pv ')){
   const sc=line.match(/score (cp|mate) (-?\d+)/)
   if(sc)job.out={depth:Number(line.split(' ')[2]),type:sc[1],v:Number(sc[2]),pv:line.split(' pv ')[1].trim().split(' ').filter(Boolean).slice(0,job.deep?10:6)}
  }
  if(line.startsWith('bestmove ')){
   const task=job;job=null;clearTimeout(task.timeout);jobs.delete(task.id)
   try{
    const b=pos(task.f),o=task.out
    if(!o)throw Error()
    const sign=b.turn==='red'?1:-1
    const moves=[]
    for(const text of o.pv){
     const m=parseMove(text)
     if(!b.isLegal(m))break
     moves.push({...m,note:notation(b,m)});b.play(m)
    }
    if(!moves.length)throw Error()
    task.resolve({score:sign*(o.type==='mate'?Math.sign(o.v)*(9990-Math.abs(o.v)):o.v),mate:o.type==='mate'?o.v*sign:null,depth:o.depth,pv:moves})
   }catch{task.reject(Error('此步未完成分析，请重试'))}
   pump()
  }
 })
 p.stdin.write('uci\n')
}
function pump(){
 if(!ready||job||!jobs.size)return
 job=jobs.values().next().value
 const p=child
 job.timeout=setTimeout(()=>p.kill(),9000)
 p.stdin.write('position fen '+job.f+'\ngo movetime '+(job.deep?1050:165)+'\n')
}
export function evaluate(f,deep=false,charge){
 const id=(deep?'deep:':'quick:')+f
 const b=pos(f)
 if(!b.hasDests())return Promise.resolve({score:b.turn==='red'?-10000:10000,depth:0,pv:[],terminal:true})
 if(jobs.has(id))return jobs.get(id).promise
 pikafish.check();charge?.()
 const entry={id,f,deep}
 entry.promise=new Promise((res,rej)=>{entry.resolve=res;entry.reject=rej})
 jobs.set(id,entry)
 try{ensure();pump()}catch{jobs.delete(id);entry.reject(pikafish.failed())}
 return entry.promise
}
export function closeEngine(){if(child)child.kill()}
process.on('exit',closeEngine)
