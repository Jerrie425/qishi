import {createHash,randomUUID,randomBytes} from 'node:crypto'
import {initial,play,key,defaults,rebuild,actionOf} from '../src/club/rules.js'
import {initial as classicStart} from '../src/rules.js'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {mkdtempSync,rmSync} from 'node:fs'
import {DatabaseSync} from 'node:sqlite'
import assert from 'node:assert/strict'

export const digest=text=>createHash('sha256').update(text).digest('hex')
export const user=()=>randomBytes(32).toString('hex')
export const elapsed=()=>Math.round(performance.now())

export function sample(kind='go',n=220){
 const cfg=defaults(kind),moves=[]
 let s=initial(cfg)
 const keys=[key(s)]
 for(let i=0;moves.length<n&&i<cfg.n*cfg.n;i++){
  let v
  try{v=play(s,{to:i*107%(cfg.n*cfg.n)},keys)}catch{continue}
  assert.ok(!v.result)
  moves.push(v.m);s=v.s;keys.push(key(s))
 }
 assert.equal(moves.length,n)
 return {game:randomUUID(),code:'122336',cfg,s,moves,started:100,ended:200,players:[{name:'松',icon:0},{name:'云',icon:1}],
  status:'ended',result:{winner:0,reason:'认输'},dead:[],left:[1000,2000]}
}
export function insertGame(db,g,who){
 db.prepare('INSERT INTO club_games VALUES(?,?,?,?)').run(g.game,g.ended,g.cfg.kind,JSON.stringify(g))
 g.players.forEach((_,seat)=>db.prepare('INSERT INTO club_players VALUES(?,?,?)').run(g.game,seat?user():digest(who),seat))
}
export function prefill(db,g,n=g.moves.length+1){
 const states=rebuild(g.cfg,g.moves)
 const insert=db.prepare('INSERT OR IGNORE INTO club_cache VALUES(?,?)')
 for(let i=0;i<n;i++){
  const hash=digest(JSON.stringify(['v3a',false,states[0],g.moves.slice(0,i).map(actionOf),states[i]]))
  insert.run(hash,JSON.stringify({source:'KataGo',mode:'quick',metric:'points',score:i/10,win:50,depth:9,pv:[]}))
 }
}
export async function fixture(t,env={}){
 const data=mkdtempSync(join(tmpdir(),'qishi-fixture-'))
 const who=user()
 let service,base,db
 async function stop(){
  db?.close();db=null
  if(service?.exitCode===null&&service.signalCode===null){
   service.kill('SIGTERM');await once(service,'exit')
  }
 }
 t.after(async()=>{await stop();rmSync(data,{recursive:true,force:true})})
 async function start(){
  service=spawn(process.execPath,['server.mjs'],{env:{...process.env,DATA_DIR:data,PORT:'0',HOST:'127.0.0.1',...env},stdio:['ignore','pipe','inherit']})
  const start=await Promise.race([once(service.stdout,'data'),once(service,'exit').then(()=>null)])
  if(!start)throw Error('测试服务器未启动')
  base='http://127.0.0.1:'+String(start[0]).trim().split(' ').at(-1)
  db=new DatabaseSync(join(data,'xiangqi.db'))
  return db
 }
 const rpc=async(op,p={},status=200,token=who)=>{
  const r=await fetch(base+'/api',{method:'POST',headers:{'Content-Type':'application/json','X-Player':token},body:JSON.stringify({op,...p})})
  const json=await r.json()
  if(status!==null||r.status!==429)assert.equal(r.status,status??200,op+' '+(json.error||''))
  if(r.status===429){
   assert.equal(+r.headers.get('Retry-After'),json.retryAfter)
   assert.ok(json.retryAfter>0&&json.retryAfter<=60)
  }
  return json
 }
 return {db:await start(),who,rpc,stop,start,data}
}

export function archiveSeed(db,who,n=401,legacy=0){
 const prototype=sample('go',4),start=Date.UTC(2026,1,3,4)
 const records=[]
 db.exec('BEGIN')
 for(let i=0;i<n;i++){
  const item={...prototype,game:'go-'+i,ended:start+Math.ceil(i/8)*86400000,code:String(710000+i),
   players:[{name:'棋主',icon:2},{name:i?'访客'+i:'南风_X%',icon:3}],result:{winner:[0,1,-1][i%3],reason:i%3===2?'和棋':'超时'}}
  insertGame(db,item,who)
  records.push(item)
 }
 const clock={total:900,step:60,inc:0}
 const write=db.prepare('INSERT INTO games VALUES(?,?,?,?,?)')
 for(let i=0;i<legacy;i++){
  const ended=start-i*10000
  const g={game:'xq-'+i,code:String(310000+i),ended,red:{name:'棋主',icon:1},black:{name:'好友'+i,icon:0},moves:[],
   cfg:{red:clock,black:clock,remove:[]},status:'ended',start:classicStart,
   result:{winner:'red',reason:'认输'}}
  write.run(g.game,digest(who),user(),ended,JSON.stringify(g))
 }
 db.exec('COMMIT')
 return records
}
