// On a slow first connection, send room operations before optional artwork.
// Keep the lightweight vector set visible until both themed files are ready.
const nav=performance.getEntriesByType('navigation')[0]
export const paced=Boolean(navigator.connection?.saveData||/^(2g|slow-2g)$/.test(navigator.connection?.effectiveType||'')||
 (location.protocol==='https:'&&Math.max(performance.now(),nav?.responseEnd||0)>1350))
let busy=0,after=0,running=false,timer
const queue=[]
export function actionStart(){
 busy++
 return ()=>{busy--;after=performance.now()+420;pump()}
}
function pump(){
 if(!paced||busy||running||!queue.length)return
 clearTimeout(timer)
 const delay=Math.max(after-performance.now(),queue[0].at-performance.now())
 if(delay>5){timer=setTimeout(pump,delay+3);return}
 const ready=queue.filter(q=>q.at<=performance.now()+5).sort((a,b)=>a.priority-b.priority)[0]
 if(!ready){timer=setTimeout(pump,55);return}
 queue.splice(queue.indexOf(ready),1)
 running=true
 const finish=()=>{running=false;after=Math.max(after,performance.now()+200);pump()}
 Promise.resolve().then(ready.work).then(ready.resolve,ready.reject).finally(finish)
}
export function media(work,priority=4,delay=0){
 if(!paced)return work()
 return new Promise((resolve,reject)=>{
  queue.push({work,priority,at:performance.now()+delay,resolve,reject})
  queue.sort((a,b)=>a.at-b.at)
  pump()
 })
}

