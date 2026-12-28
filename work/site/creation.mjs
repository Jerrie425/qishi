// One identifier per press of Create. This is not a credential: the caller
// must also own the active seat. Keep it out of public views and game history.
export function creationId(value){
 if(value==null)return
 if(typeof value!=='string'||!/^[a-f0-9]{32}$/.test(value)){
  throw Object.assign(Error('开房请求编号无效'),{status:400})
 }
 return value
}

export function sameCreation(r,id,key){
 return !!key&&r?.owner===id&&r.creation===key&&r.status!=='ended'
}
