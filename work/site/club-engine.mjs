import {engineStatus} from './engine-status.mjs'
import {armyAnalysis} from './club-army.mjs'
import {spawn} from 'node:child_process'
import {createInterface} from 'node:readline'
import {fileURLToPath} from 'node:url'
import {join} from 'node:path'
import {randomUUID} from 'node:crypto'
import {play,key} from './src/club/rules.js'
import {sq} from './src/club/west.js'
import {coord,runs} from './src/club/grid.js'
import {raceAnalysis} from './club-star.mjs'
const folder=fileURLToPath(new URL('../engine/',import.meta.url))
// Each protocol owns one child process. Requests are serialized and a timed
// out process is discarded so late best moves never leak into a new review.
class BoardEngine{
 constructor(name,path,exe,args=[]){
  this.name=name;this.dir=join(folder,path);this.file=join(this.dir,exe);this.args=args
  this.queue=Promise.resolve();this.calls=0
  const required=path==='go'?['model.bin.gz','analysis.cfg']:path==='rapfiles'?['config.toml','mix9svqfreestyle_bsmix.bin.lz4','mix9svqstandard_bs15.bin.lz4']:[]
  this.health=engineStatus(name,this.file,required,()=>this.calls,16,path+'/')
 }
 close(){
  clearTimeout(this.idle)
  if(this.child){this.child.kill('SIGKILL');this.child=null}
  this.callback?.(null)
 }
 open(){
  if(this.child)return this.child
  const p=this.child=spawn(this.file,this.args,{cwd:this.dir,stdio:['pipe','pipe','ignore']})
  const exit=()=>{if(p===this.child){this.child=null;this.callback?.(null)}}
  p.once('exit',exit);p.once('error',exit);p.stdin.on('error',exit)
  createInterface({input:p.stdout,crlfDelay:Infinity}).on('line',l=>{if(p===this.child)this.callback?.(l.trim())})
  return p
 }
 run(command,parse){
  this.health.check()
  this.calls++
  const work=()=>new Promise((resolve,reject)=>{
   clearTimeout(this.idle)
   const fresh=!this.child
   let p
   try{p=this.open()}catch{return reject(this.health.failed())}
   const timer=setTimeout(()=>this.close(),14000)
   this.callback=line=>{
    try{
     if(line===null)throw Error()
     const data=parse(line)
     if(!data)return
     clearTimeout(timer);this.callback=null
     this.idle=setTimeout(()=>this.close(),60000);this.idle.unref()
     resolve(data)
    }catch{
     clearTimeout(timer);this.callback=null;this.close()
     reject(line===null||fresh?this.health.failed():Object.assign(Error(this.name+' 未能分析这个局面'),{status:503}))
    }
   }
   p.stdin.write((typeof command==='function'?command(fresh):command)+'\n')
  })
  const task=this.queue.then(work,work).finally(()=>{this.calls--})
  this.queue=task.catch(()=>{})
  return task
 }
}
const west=new BoardEngine('Stockfish','stockfish','stockfish-macos-universal')
const five=new BoardEngine('Rapfi','rapfiles','rapfi')
const go=new BoardEngine('KataGo','go','katago',['analysis','-config','analysis.cfg','-model','model.bin.gz'])
const engines={go,chess:west,gobang:five}
export const clubEngine=kind=>engines[kind]?.health
export function closeClubEngines(){for(const e of [west,five,go])e.close()}
function linePV(s,history,actions){
 const pv=[],keys=history.map(key)
 for(const a of actions.slice(0,8)){
  try{
   const next=play(s,a,keys)
   s=next.s;pv.push(next.m);keys.push(key(s))
   if(next.result||s.scoring)break
  }catch{break}
 }
 return pv
}
const chessAction=m=>({from:sq(m.slice(0,2)),to:sq(m.slice(2,4)),promo:m[4]})
async function analyzeWest(s,history,deep){
 let score=0,mate=null,tokens=[],depth=0
 const position=history[0].fen,uci=history.slice(1).map(t=>t.uci).filter(Boolean)
 // FEN includes both the castling flags and halfmove clock. Include the
 // move sequence to retain repetitions when starting from handicap setups.
 const cmd=(uci.length===history.length-1?'position fen '+position+(uci.length?' moves '+uci.join(' '):''):'position fen '+s.fen)
 const result=await west.run(fresh=>(fresh?'uci\nsetoption name Threads value 1\nsetoption name Hash value 32\nisready\n':'')+cmd+'\ngo movetime '+(deep?850:110),l=>{
  if(l.startsWith('info depth ')&&l.includes(' pv ')){
   const evalInfo=l.match(/score (cp|mate) (-?\d+)/)
   if(!evalInfo)return
   depth=Number(l.split(' ')[2])
   const val=Number(evalInfo[2])*(s.turn?-1:1)
   mate=evalInfo[1]==='mate'?val:null
   score=mate==null?val:Math.sign(val)*10000
   tokens=l.split(' pv ')[1].split(' ')
  }
  if(l.startsWith('bestmove ')){
   const best=l.split(' ')[1]
   if(!/^[a-h]\d[a-h]\d/.test(best))return {score:0,pv:[],depth}
   if(tokens[0]!==best)tokens=[best]
   return {score,mate,depth,pv:linePV(s,history,tokens.map(chessAction))}
  }
 })
 return {source:'Stockfish 19',metric:'cp',...result}
}
async function analyzeFive(s,history,deep){
 const {n,turn}=s,stones=s.b.flatMap((v,i)=>v?[i%n+','+Math.floor(i/n)+','+(v===turn+1?1:2)]:[])
 const cmd=['START '+n,'INFO rule '+(s.exact?1:0),'INFO thread_num 1','INFO time_left 60000','INFO timeout_turn '+(deep?950:185),...(stones.length?['BOARD',...stones,'DONE']:['BEGIN'])].join('\n')
 let score=null,tokens=[],depth=0,mate=null
 const val=await five.run(cmd,l=>{
  if(/^ERROR/.test(l))throw Error(l)
  if(l.includes('Eval ')){
   const ev=l.match(/Eval\s+([^ |]+)/)?.[1]||''
   if(/^[+-]?\d+(\.\d+)?$/.test(ev)){score=Number(ev);mate=null}
   if(/[mM]/.test(ev)){mate=(ev.startsWith('-')?-1:1)*(Number(ev.match(/\d+/)?.[0])||1);score=Math.sign(mate)*10000}
   depth=Number(l.match(/Depth (\d+)/)?.[1])||depth
   if(l.startsWith('MESSAGE Depth '))tokens=l.split('|').at(-1).trim().split(/\s+/).filter(t=>/^[A-S]\d+$/.test(t))
  }
  if(/^\d+,\d+$/.test(l)){
   const [x,y]=l.split(',').map(Number),to=y*n+x
   const line=tokens.map(t=>({to:(Number(t.slice(1))-1)*n+t.charCodeAt(0)-65}))
   const pv=linePV(s,history,line[0]?.to===to?line:[{to}])
   if(!pv.length)throw Error()
   if(runs(s.b,n,to,turn+1).some(g=>g.n===5||g.n>5&&!s.exact)){score=10000;mate=1}
   return {depth,pv,score:score==null?null:score*(turn?-1:1),mate:mate==null?null:mate*(turn?-1:1)}
  }
 })
 return {source:'Rapfi',metric:'five',...val}
}
function gaction(t,n){
 if(t.toLowerCase()==='pass')return {op:'pass'}
 const x='ABCDEFGHJKLMNOPQRST'.indexOf(t[0]),y=n-Number(t.slice(1))
 return {to:y*n+x}
}
async function analyzeGo(s,history,moves,deep){
 const {n,komi}=s,id=randomUUID(),start=history[0]
 const initialStones=start.b.flatMap((v,i)=>v?[[v===1?'B':'W',coord(i,n,true)]]:[])
 const data=JSON.stringify({id,boardXSize:n,boardYSize:n,initialStones,initialPlayer:start.turn?'W':'B',komi,
  rules:{ko:'POSITIONAL',scoring:'AREA',suicide:false,tax:'NONE',whiteHandicapBonus:'0'},
  moves:moves.map(m=>[m.p?'W':'B',m.op==='pass'?'pass':coord(m.to,n,true)]),maxVisits:deep?52:9,analysisPVLen:8})
 const result=await go.run(data,l=>{
  if(!l.startsWith('{'))return
  const d=JSON.parse(l)
  if(d.id!==id)return
  if(d.error)throw Error(d.error)
  if(d.isDuringSearch||!d.rootInfo)return
  const q=d.rootInfo,variation=d.moveInfos[0]?.pv||[]
  return {score:Math.round(q.scoreLead*10)/10,win:Math.round(q.winrate*1000)/10,depth:q.visits,pv:linePV(s,history,variation.map(m=>gaction(m,n)))}
 })
 return {source:'KataGo',metric:'points',...result}
}
import {isDice} from './src/club/dice.js'
import {analyzeTravel} from './club-dice.mjs'
export async function inspectPosition(history,moves,deep=false){
 const s=history.at(-1),mode=deep?'deep':'quick'
 if(isDice(s.kind))return analyzeTravel(s,deep)
 if(s.kind==='army')return armyAnalysis(s,deep)
 if(s.kind==='star')return raceAnalysis(s,deep)
 if(s.kind==='chess'){
  const withMoves=history.map((t,i)=>{
   if(!i)return t
   const m=moves[i-1],str=j=>'abcdefgh'[j%8]+(8-Math.floor(j/8))
   return {...t,uci:str(m.from)+str(m.to)+(m.promo||'')}
  })
  return {mode,...await analyzeWest(s,withMoves,deep)}
 }
 if(s.kind==='go')return {mode,...await analyzeGo(s,history,moves,deep)}
 return {mode,...await analyzeFive(s,history,deep)}
}
