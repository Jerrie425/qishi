// Optional browser QA. Run against a temporary server and database only.
const {mkdtempSync,rmSync,symlinkSync,copyFileSync,mkdirSync,readdirSync}=require('node:fs')
const {tmpdir}=require('node:os')
const {join,resolve}=require('node:path')
const {once}=require('node:events')
const {spawn}=require('node:child_process')
const {chromium,webkit}=require('playwright')
const assert=require('node:assert/strict')

module.exports=async function session(test,{bare=false,env={}}={}){
 const dir=mkdtempSync(join(tmpdir(),'qishi-browser-'))
 const source=resolve(__dirname,'../..'),cwd=bare?join(dir,'site'):source
 if(bare){
  mkdirSync(cwd)
  for(const f of readdirSync(source).filter(f=>f.endsWith('.mjs')||f==='package.json'))copyFileSync(join(source,f),join(cwd,f))
  for(const f of ['node_modules','public','src'])symlinkSync(join(source,f),join(cwd,f),'dir')
 }
 const service=spawn(process.execPath,['server.mjs'],{cwd,env:{...process.env,HOST:'127.0.0.1',PORT:'0',DATA_DIR:dir,...env},stdio:['ignore','pipe','inherit']})
 let browser
 try{
  const running=await Promise.race([once(service.stdout,'data'),once(service,'exit').then(()=>null)])
  assert.ok(running,'临时服务启动失败')
  const [out]=running
  const url='http://127.0.0.1:'+String(out).trim().split(' ').at(-1)
  const mobile=!!process.env.WK
  browser=await (mobile?webkit:chromium).launch(mobile?{}:{channel:'chrome',args:['--mute-audio']})
  const errors=[]
  const make=async (phone=mobile)=>{
   const context=await browser.newContext({locale:'zh-CN',viewport:phone?{width:390,height:844}:{width:1360,height:840},isMobile:phone,hasTouch:phone})
   await context.addInitScript(()=>{
    if (!/^https?:$/.test(location.protocol))return
    const prefs=JSON.parse(localStorage.getItem('prefs')||'{}')
    localStorage.setItem('prefs',JSON.stringify({...prefs,muted:true}))
    if(window.AudioNode&&window.AudioDestinationNode){
     const connect=AudioNode.prototype.connect
     AudioNode.prototype.connect=function(t,...args){
      if(t instanceof AudioDestinationNode)return t
      return connect.call(this,t,...args)
     }
    }
   })
   const p=await context.newPage()
   p.setDefaultTimeout(7000)
   p.on('pageerror',e=>errors.push(e.message))
   return p
  }
  await test({make,url,dir})
  assert.deepEqual(errors,[])
 }finally{
  await browser?.close()
  if(service.exitCode===null&&service.signalCode===null){service.kill('SIGTERM');await once(service,'exit')}
  rmSync(dir,{recursive:true,force:true})
 }
}
