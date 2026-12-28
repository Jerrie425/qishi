import {accessSync,constants,statSync} from 'node:fs'
import {dirname,join} from 'node:path'

// No absolute paths, local account names or stderr are sent to browsers.
export function engineStatus(name,file,required,load,capacity,folder){
 let failedUntil=0
 function state(){
  try{
   if(!statSync(file).isFile())throw Error()
   for(const item of required)accessSync(join(dirname(file),item),constants.R_OK)
  }catch{
   return {name,status:'missing',message:name+' 未安装或缺少模型。请房主使用完整运行包，或按「来源与构建」补齐 work/engine/'+folder+'。'}
  }
  let executable=true
  try{accessSync(file,constants.X_OK)}catch{executable=false}
  if(!executable||Date.now()<failedUntil)return {name,status:'failed',message:name+' 启动失败。请房主检查系统兼容性、执行权限和模型配置。'}
  if(load()>=capacity)return {name,status:'busy',message:name+' 任务繁忙，空闲后可继续分析。'}
  return {name,status:'ready'}
 }
 function error(engine){
  const busy=engine.status==='busy'
  return Object.assign(Error(engine.message),{engine,status:busy?429:503,...busy?{retryAfter:3}:{}})
 }
 function check(){
  const info=state()
  if(info.status!=='ready')throw error(info)
 }
 function failed(){
  failedUntil=Date.now()+30000
  return error(state())
 }
 return {state,check,failed}
}
