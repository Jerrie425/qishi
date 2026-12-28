import {games} from './src/club/rules.js'

// One small immutable summary per participant, shared by the two history UIs.
// Both old and new writers use the original tables. Triggers insert the summaries
// in the same transaction. Full records remain the authority for replay.
const club=`SELECT p.player,g.game,g.kind,g.stamp,p.seat AS me,json_extract(g.body,'$.code') AS code,
 json_array_length(g.body,'$.moves') AS count,json_extract(g.body,'$.players') AS players,
 json_object('winner',json_extract(g.body,'$.result.winner'),'winners',json_extract(g.body,'$.result.winners'),
  'call',json_extract(g.body,'$.result.call'),'reason',json_extract(g.body,'$.result.reason')) AS result
 FROM club_games g JOIN club_players p ON p.game=g.game`
const classic=`SELECT CASE seat WHEN 0 THEN red ELSE black END AS player,id AS game,'xiangqi' AS kind,stamp,seat AS me,
 json_extract(body,'$.code') AS code,json_array_length(body,'$.moves') AS count,
 json_array(json_object('name',json_extract(body,'$.red.name'),'icon',json_extract(body,'$.red.icon')),
  json_object('name',json_extract(body,'$.black.name'),'icon',json_extract(body,'$.black.icon'))) AS players,
 json_object('winner',CASE json_extract(body,'$.result.winner') WHEN 'red' THEN 0 WHEN 'black' THEN 1 ELSE -1 END,
  'call',json_extract(body,'$.result.call'),'reason',json_extract(body,'$.result.reason')) AS result
 FROM games CROSS JOIN (SELECT 0 AS seat UNION ALL SELECT 1)`
const summarize=source=>`INSERT OR IGNORE INTO game_summaries
 SELECT player,game,kind,stamp,me,code,count,players,result,
 CASE WHEN json_extract(result,'$.winner')=me OR EXISTS(
  SELECT 1 FROM json_each(result,'$.winners') w WHERE w.value=me
 ) THEN '胜' WHEN json_extract(result,'$.winner')<0 THEN '和' ELSE '负' END,
 (SELECT group_concat(json_extract(u.value,'$.name'),char(31)) FROM json_each(players) u WHERE u.key<>me)
 FROM (${source});`

export function openArchives(db,sql){
 if(!sql("SELECT 1 FROM meta WHERE k='game-summaries-v1'").get()){
  db.exec(`BEGIN IMMEDIATE;
   CREATE TABLE IF NOT EXISTS game_summaries(
    player TEXT NOT NULL,game TEXT NOT NULL,kind TEXT NOT NULL,stamp INTEGER NOT NULL,
    me INTEGER NOT NULL,code TEXT,count INTEGER,players TEXT NOT NULL,result TEXT NOT NULL,
    outcome TEXT NOT NULL,opponents TEXT,PRIMARY KEY(player,game)) WITHOUT ROWID;
   ${summarize(classic)}
   ${summarize(club)}
   CREATE INDEX IF NOT EXISTS recent_games ON game_summaries(player,stamp DESC,game DESC,outcome);
   CREATE INDEX IF NOT EXISTS recent_kind ON game_summaries(player,kind,stamp DESC,game DESC,outcome);
   CREATE TRIGGER IF NOT EXISTS archive_xiangqi AFTER INSERT ON games BEGIN
    ${summarize(classic+' WHERE id=NEW.id')}
   END;
   CREATE TRIGGER IF NOT EXISTS archive_club AFTER INSERT ON club_players BEGIN
    ${summarize(club+' WHERE p.game=NEW.game AND p.player=NEW.player')}
   END;
   CREATE TRIGGER IF NOT EXISTS remove_xiangqi AFTER DELETE ON games BEGIN
    DELETE FROM game_summaries WHERE game=OLD.id AND player IN(OLD.red,OLD.black);
   END;
   CREATE TRIGGER IF NOT EXISTS remove_club AFTER DELETE ON club_players BEGIN
    DELETE FROM game_summaries WHERE game=OLD.game AND player=OLD.player;
   END;
   INSERT INTO meta VALUES('game-summaries-v1','1');
   COMMIT;`)
 }
 const order='stamp DESC,game DESC'
 const aggregate=all=>`SELECT kind,count(*) AS total,sum(outcome='胜') AS wins,sum(outcome='负') AS losses,
  sum(outcome='和') AS draws,coalesce(min(CASE WHEN outcome<>'胜' THEN n-1 END),count(*)) AS streak
  FROM (SELECT ${all?"'all'":'kind'} AS kind,outcome,row_number() OVER
   (${all?'':'PARTITION BY kind '}ORDER BY ${order}) AS n FROM game_summaries WHERE player=?) GROUP BY kind`
 const totals=sql(aggregate(false)+' UNION ALL '+aggregate(true))
 function stats(id){
  const result={}
  for(const {kind,...row} of totals.all(id,id))result[kind]=row
  return result
 }
 const pageSize=30
 function page(id,a,onlyClassic=false){
  const params=[id],where=['player=?']
  const kind=onlyClassic?'xiangqi':a.kind||'all',outcome=a.outcome||''
  const check=ok=>{if(!ok)throw Object.assign(Error('请检查历史筛选条件'),{status:400})}
  check(kind==='all'||games.includes(kind))
  check(['','胜','负','和'].includes(outcome))
  check(a.q==null||typeof a.q==='string'&&a.q.length<=80)
  if(kind!=='all'){where.push('kind=?');params.push(kind)}
  if(outcome){where.push('outcome=?');params.push(outcome)}
  if(a.from!=null||a.to!=null){
   check(Number.isSafeInteger(a.from)&&Number.isSafeInteger(a.to)&&a.from<a.to)
   where.push('stamp>=? AND stamp<?');params.push(a.from,a.to)
  }
  const q=a.q?.trim()
  if(q){
   where.push('(instr(lower(opponents),lower(?))>0 OR instr(code,?)>0)')
   params.push(q,q.replace(/\s+/g,'')||q)
  }
  // Hold the upper bound across page changes so new results do not shift rows.
  if(a.anchor){
   check(Number.isSafeInteger(a.anchor.stamp)&&typeof a.anchor.game==='string'&&a.anchor.game.length<=80)
   where.push('(stamp,game)<=(?,?)');params.push(a.anchor.stamp,a.anchor.game)
  }
  const source=' FROM game_summaries WHERE '+where.join(' AND ')
  const {total}=sql('SELECT count(*) AS total'+source).get(...params)
  const pages=Math.max(1,Math.ceil(total/pageSize))
  check(a.page==null||Number.isSafeInteger(a.page)&&a.page>=1)
  const page=Math.min(a.page||1,pages)
  const rows=sql('SELECT game,kind,stamp AS ended,me,code,count,players,result,outcome'+source+
    ' ORDER BY '+order+' LIMIT ? OFFSET ?').all(...params,pageSize,(page-1)*pageSize)
  const items=rows.map(row=>{
   const players=JSON.parse(row.players),result=JSON.parse(row.result)
   if(!onlyClassic)return {...row,players,result}
   return {...row,players:undefined,me:row.me?'black':'red',red:players[0].name,black:players[1].name,
    result:{...result,winner:['red','black'][result.winner]||''}}
  })
  const anchor=a.anchor?{stamp:a.anchor.stamp,game:a.anchor.game}:page===1&&total?{stamp:rows[0].ended,game:rows[0].game}:null
  return {games:items,total,page,pages,pageSize,anchor}
 }
 return {page,stats}
}
