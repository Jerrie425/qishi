// Two legal plies in each non-classical game for private variation tests.
const {sample}=require('../fixtures.mjs')
const {defaults,initial,play}=require('../../src/club/rules.js')
const {paths}=require('../../src/club/star.js')
const {pathsArmy,preset}=require('../../src/club/army.js')
const {sq}=require('../../src/club/west.js')
module.exports=function archive(kind){
 const cfg=defaults(kind)
 if(kind==='army')cfg.layouts=[preset(0),preset(0)]
 let s=initial(cfg)
 const moves=[]
 for(let i=0;i<2;i++){
  let m
  if(kind==='army'||kind==='star'){
   const options=kind==='star'?paths:pathsArmy
   const from=s.b.findIndex((p,j)=>p===s.turn+1&&options(s,j).size)
   m={from,to:options(s,from).keys().next().value}
  }else if(kind==='chess')m=i?{from:sq('e7'),to:sq('e5')}:{from:sq('e2'),to:sq('e4')}
  else if(kind==='flight')m={op:'roll',dice:[2]}
  else if(kind==='estate')m=i?{op:'buy'}:{op:'roll',dice:[1,3]}
  else m={to:11+i}
  const step=play(s,m)
  moves.push(step.m);s=step.s
 }
 return {...sample('go',2),cfg,s,moves}
}
