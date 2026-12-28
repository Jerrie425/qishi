import test from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {openArchives} from '../archives.mjs'
import {dayBounds} from '../src/history.js'
import {fixture,user,digest,archiveSeed,insertGame} from './fixtures.mjs'

test('401 局按本人、棋种、胜负、日期和房号检索，重名、同毫秒结束与插入新棋局均不跳页',async t=>{
 const {db,who,rpc}=await fixture(t)
 const items=archiveSeed(db,who),first=items[0]
 const {stats,history}=await rpc('club.home')
 assert.equal(history,undefined)
 assert.deepEqual(stats.all,{total:401,wins:134,losses:134,draws:133,streak:0})
 assert.deepEqual(stats.go,stats.all)
 const get=(q,code,identity)=>rpc('club.history',q,code,identity)
 const start=await get({})
 assert.equal(start.pageSize,30);assert.equal(start.pages,14);assert.equal(start.total,401)
 assert.equal(start.games.length,30)
 assert.equal(start.games[0].outcome,start.games[0].result.winner===0?'胜':start.games[0].result.winner===1?'负':'和')
 const visible=start.games.map(g=>g.game)
 insertGame(db,{...first,game:'today',ended:Date.now()+86400000,code:'121234'},who)
 for(let page=2;page<=start.pages;page++){
  const r=await get({page,anchor:start.anchor})
  assert.equal(r.total,401)
  visible.push(...r.games.map(g=>g.game))
 }
 assert.deepEqual(visible,items.slice().sort((a,b)=>b.ended-a.ended||(b.game>a.game?1:-1)).map(g=>g.game))
 assert.equal(visible.at(-1),first.game)
 assert.equal((await get({})).total,402)
 const anchor=start.anchor
 for(const q of ['710 000','710000','南风_x%','X%','南风']){
  const r=await get({kind:'go',q,anchor,outcome:'胜',from:first.ended,to:first.ended+1})
  assert.equal(r.total,1);assert.equal(r.games[0].game,first.game)
 }
 assert.equal((await get({kind:'xiangqi'})).total,0)
 assert.equal((await get({q:'棋主'})).total,0)
 assert.equal((await get({q:'%',anchor})).total,1)
 assert.equal((await get({q:'710000',outcome:'和'})).total,0)
 assert.equal((await get({},200,user())).total,0)
 await get({kind:'*'},400);await get({q:['a']},400);await get({page:-1},400)
 await get({from:first.ended,to:first.ended},400)
 const {from,to}=dayBounds('2026-03-08')
 assert.equal(new Date(from).getHours(),0);assert.equal(new Date(to).getDate(),9)
})
test('原有两类棋谱在首次打开时建索引，不修改棋谱，不泄露身份并可再次启动',()=>{
 const db=new DatabaseSync(':memory:'),sql=s=>db.prepare(s)
 try{
  db.exec(`CREATE TABLE games(id TEXT PRIMARY KEY,red TEXT,black TEXT,stamp INTEGER,body TEXT);
   CREATE TABLE club_games(game TEXT PRIMARY KEY,stamp INTEGER,kind TEXT,body TEXT);
   CREATE TABLE club_players(game TEXT,player TEXT,seat INTEGER,PRIMARY KEY(game,player));
   CREATE TABLE meta(k TEXT PRIMARY KEY,v TEXT);`)
  const who=user(),player=digest(who)
  archiveSeed(db,who,401,302)
  const all=()=>sql("SELECT * FROM games UNION ALL SELECT game,'','',stamp,body FROM club_games").all()
  const before=all()
  for(let pass=0;pass<2;pass++){
   const a=openArchives(db,sql)
   const st=a.stats(player)
   assert.equal(st.all.total,703)
   assert.equal(st.xiangqi.streak,302)
   assert.equal(st.go.total,401)
   const old=a.page(player,{q:'310301'},true)
   assert.equal(old.total,1)
   assert.equal(old.games[0].black,'好友301')
   assert.equal(old.games[0].result.winner,'red')
   assert.equal(a.page(player,{kind:'xiangqi'}).games[0].me,0)
   assert.equal(a.page(player,{kind:'xiangqi',page:11}).games.length,2)
   assert.ok(!JSON.stringify(old).includes(player))
   assert.deepEqual(all(),before)
  }
  assert.equal(sql('PRAGMA integrity_check').get().integrity_check,'ok')
 }finally{db.close()}
})
