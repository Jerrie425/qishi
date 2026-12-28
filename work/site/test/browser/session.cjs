// Optional browser QA. Run against a temporary server and database only.
const {mkdtempSync,rmSync}=require('node:fs')
const {tmpdir}=require('node:os')
const {join,resolve}=require('node:path')
const {once}=require('node:events')
const {spawn}=require('node:child_process')
const {chromium,webkit}=require('playwright')
const assert=require('node:assert/strict')

module.exports=async function session(test,env={}){
 const dir=mkdtempSync(join(tmpdir(),'qishi-browser-'))
 const service=spawn(process.execPath,['server.mjs'],{cwd:resolve(__dirname,'../..'),env:{...process.env,HOST:'127.0.0.1',PORT:'0',DATA_DIR:dir,...env},stdio:['ignore','pipe','inherit']})
 let browser
 try{
  const [out]=await once(service.stdout,'data')
  const url='http://127.0.0.1:'+String(out).trim().split(' ').at(-1)
  const mobile=!!process.env.WK
  browser=await (mobile?webkit:chromium).launch(mobile?{}:{channel:'chrome'})
  const errors=[]
  const make=async (phone=mobile)=>{
   const p=await browser.newPage({locale:'zh-CN',viewport:phone?{width:390,height:844}:{width:1360,height:840},isMobile:phone,hasTouch:phone})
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
