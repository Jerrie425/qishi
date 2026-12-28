// Cached plies cost no search slots. Read the full requested window in one
// SQLite query, but start only a short batch of uncached searches per turn.
export async function batchAnalysis({entries,read,compute,budget,cacheOnly=false}){
 const values={},keys=entries.flatMap(e=>e.key!=null?[e.key]:[])
 const hits=new Map(keys.length?read(JSON.stringify(keys)).map(({key,body})=>[key,JSON.parse(body)]):[])
 const todo=[]
 for(const e of entries){
  if(e.value)values[e.ply]=e.value
  else if(hits.has(e.key))values[e.ply]=hits.get(e.key)
  else if(!cacheOnly)todo.push(e)
 }
 for(const entry of todo.slice(0,budget)){
  try{
   const result=await compute(entry)
   values[entry.ply]=result
  }catch(e){
   if(e.status&&Object.keys(values).length)e.values=values
   throw e
  }
 }
 return {values}
}
