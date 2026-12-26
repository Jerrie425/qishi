import {styleAt,themeBurst} from './impact.js'
import {finSound,prefs,silence} from './audio.js'
import {currentSprites} from './themes.js'
const roster=[
["闷杀","四面合围，金锁扣住将位","lock","gate","#df884d"],
["闷宫","九宫亮起，炮光穿过宫心","palace","shot","#ff7042"],
["双车错","双车错身，平行金轨交替贯穿","cross","sword","#ffb447"],
["铁门栓","双门合拢后横闩落锁","bar","gate","#77cdf1"],
["马后炮","马落定作炮架，后炮沿线贯穿","screen","shot","#ed8653"],
["天地炮","天光直落，地火横扫，两炮交汇","axes","shot","#ff7831"],
["夹车炮","前后双炮亮起，中间的车破阵","sandwich","dart","#ffa23d"],
["钓鱼马","青色弧线从侧翼回钩，车随后封线","hook","horse","#43e8da"],
["列马车","马与车分列入场，双轨齐进","parallel","horse","#ff9659"],
["双将","两束不同方向的锋芒同时击中将位","twins","dart","#e5aa51"],
["对面笑","帅力封锁中路，金线贯穿九宫","gaze","sword","#f2c877"],
["侧面虎","马从侧翼突入，三道爪痕划过","tiger","horse","#fc7633"],
["八角马","马踏宫角，八道光芒向外展开","eight","horse","#5ddca6"],
["挂角马","马跃入九宫斜角，点亮斜向封线","corner","horse","#93d8ff"],
["海底捞月","水面破开，一轮金月从浪中升起","moon","water","#52bcff"],
["困毙","九宫逐格落锁，无棋可走","stuck","gate","#87b9b8"],
["绝杀","剑光破墨，一击定局","basic","sword","#ffb36b"]
]

const codes='KRNCBAPkrncbap'
const TAU=Math.PI*2
let c,scale
function piece(x,y,t,r){
 const n=codes.indexOf(t),s=r*100/36,sprites=currentSprites()
 if(n>=0&&sprites.naturalWidth)c.drawImage(sprites,n%7*200,Math.floor(n/7)*200,200,200,x-s/2,y-s/2,s,s)
}
let seed=33;
function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
const gold='#eccd93', pale='#ffe8b9', warm='#fcf1d8', frost='#e8f4e9', dim='#c0d0bf', accent='#82ffcb',coral='#ff9681',ink='#092322';
const ui='Hiragino Sans GB', num='Avenir Next', traditional='Songti SC', art='Xingkai SC',piecefont='Kaiti SC';
function paint(f,s,l){if(f){c.fillStyle=f;c.fill()}if(s){c.strokeStyle=s;c.lineWidth=l||1;c.stroke()}}
function rect(x,y,w,h,r,f,s,l){c.beginPath();if(r)c.roundRect(x,y,w,h,r);else c.rect(x,y,w,h);paint(f,s,l)}
function circle(x,y,r,f,s,l){c.beginPath();c.arc(x,y,r,0,TAU);paint(f,s,l)}
function line(x,y,u,v,s,l=1){c.beginPath();c.moveTo(x,y);c.lineTo(u,v);paint(null,s,l)}
function path(d,f,s,l=1){let p=new Path2D(d);if(f){c.fillStyle=f;c.fill(p)}if(s){c.lineWidth=l;c.strokeStyle=s;c.stroke(p)}}
function grad(z,list){list.forEach((v,i)=>Array.isArray(v)?z.addColorStop(v[0],v[1]):z.addColorStop(i/(list.length-1),v));return z}
function linear(x,y,u,v,...a){return grad(c.createLinearGradient(x,y,u,v),a)}
function radial(x,y,r,...a){return grad(c.createRadialGradient(x,y,0,x,y,r),a)}
function shadow(col,blur,dx=0,dy=0){c.shadowColor=col;c.shadowBlur=blur*scale;c.shadowOffsetX=dx*scale;c.shadowOffsetY=dy*scale}
function mark(x,y,size,col=gold){c.save();c.translate(x,y);c.rotate(Math.PI/4);rect(-size/2,-size/2,size,size,0,col);c.restore()}
function burst(t){
 let k=progress(.45,1.22,t);
 if(!k||k>=1)return;
 c.save();c.globalCompositeOperation='lighter';c.globalAlpha=(1-k)**1.7;
 const R=75+780*(1-(1-k)**2);
 circle(0,0,R,null,'#ffe2aa',7*(1-k));circle(0,0,R-16,null,'#e47820',16*(1-k));
 circle(0,0,R*1.25,radial(0,0,R*1.25,'#ffc46055','#ff821224','#feb45f90','#df740300'));
 c.save();c.scale(1,.042);circle(0,0,770,radial(0,0,770,'#ffe9b2','#f7a22755','#e07a0300'));c.restore()
 seed=309;for(let i=0;i<176;i++){let a=rand()*TAU,d=40+rand()*1.3*R;c.save();c.rotate(a);line(d,0,d+rand()**3*120*(1-k),0,i%3?'#ffc76e':'#ff9511',rand()*4+.4);c.restore()}c.restore()
}
function sparks(t){
 c.save();c.globalCompositeOperation='screen';seed=410;
 for(let j=0;j<245;j++){let d=rand()**2;let side=j%2?1:-1;let u=rand();let y=1060-((1000*u+t*(27+103*d))%1090);let x=800+side*(188+rand()*646)+Math.sin(t*2+u*5)*(12+d*34);c.save();c.translate(x,y);c.rotate(u*TAU+t*1.8);c.globalAlpha=(.4+.55*Math.cos(4*u+t*4)**2)*smooth(progress(0,.35,t));let fill=side==1&&j%3?'#abffe7':'#ffc04a';rect(-1,-1,1+2*d,1+5*d,0,fill);c.restore()}
 for(let [x,y] of [[374,300],[1273,301]]){let r=42+11*Math.cos(6*t);circle(x,y,r,radial(x,y,r,'#ffd976ed','#ff79494a','#ffbb3900'))}
 c.restore()
}
const clip=a=>Math.min(1,Math.max(0,a)),progress=(a,b,t)=>clip((t-a)/(b-a)),smooth=a=>a*a*(3-2*a);
function flare(x,y,T,n=75,L=1){
 if(T<0||T>.82)return;let r=progress(0,.82,T);c.save();c.translate(x,y);seed=170;
 c.globalCompositeOperation='lighter';c.globalAlpha*=1-r;
 if(r<.55){c.save();c.globalAlpha*=1-r/.55;
 circle(0,0,110,radial(0,0,110,'#ffbf57','#ffa82599','#ff550000'));circle(0,0,36+85*(1-(1-r)**3),null,'#ffe997',3.2);c.restore()}
 for(let j=0;j<n;j++){let a=rand()*TAU,d=33+Math.pow(rand(),2)*163*L*(1-(1-r)**3);c.save();c.translate(d*Math.cos(a),d*Math.sin(a)+50*r*r);c.rotate(a+r*rand());line(0,0,(1-r)*(rand()*15+2),-.4,'#ffb341',.3+rand()*2.2);c.restore()}c.restore()
}
function seg(x,y,u,v,col,w=4,h=1){if(h<=0)return;c.save();shadow(col,11);line(x,y,x+(u-x)*h,y+(v-y)*h,col,w);line(x,y,x+(u-x)*h,y+(v-y)*h,'#fffad3',w*.28);c.restore()}
function arcLight(x,y,r,from,span,col,w=4){if(r<1)return;c.save();shadow(col,7);c.beginPath();c.arc(x,y,r,from,from+span);paint(null,col,w);c.restore()}
function emblem(kind,t,col){
 const q=smooth(progress(0,.61,t)),u=smooth(progress(.5,1.1,t)),v=smooth(progress(.85,1.5,t)),s=1-q,L=1-u,th=TAU*t;
 let orb=(x,y,n,r=44)=>{c.save();shadow('#190c0588',14,3,8);piece(x,y,n,r);c.restore()}
 let core=(x,y,k=.64)=>flare(x,y,t-1,42,k)
 const A=(x1,y1,x2,y2,f=u,w=5)=>seg(x1,y1,x2,y2,col,w,f)
 const gl=(x,y,r,k=1)=>{c.save();c.globalCompositeOperation='screen';c.globalAlpha*=k;circle(x,y,r,radial(x,y,r,col+'b0',col+'36',col+'00'));c.restore()}
 function palace(){c.save();c.globalAlpha*=.73;
 for(let a of [-110,0,110]){A(a,-110,a,110,q,1.85);A(-110,a,110,a,q,1.85)}A(110,110,-110,-110,q,1.8);A(110,-110,-110,110,q,1.8);
 for(let a of [-1,1])for(let b of [-1,1])mark(a*110,b*110,9,col);c.restore()}
 c.save();c.translate(800,304);gl(0,0,280,.57+.2*Math.sin(t*5));
 if(kind==='double'){for(const dir of [-1,1]){A(0,104*dir,0,0,u,8);orb(0,dir*(71+100*s),'C',51);core(0,dir*68)}}
 if(kind==='gallop'){for(let j=0;j<3;j++)arcLight(-70,24,112+j*18,.73,3.8*q,col,5-j);orb(106-304*s,52-69*Math.sin(Math.PI*q),'N',66);core(99,55)}
 if(kind==='lock'){orb(0,0,'k',54);for(let n=0;n<4;n++){c.rotate(Math.PI/2);let d=60+145*L;A(-63,-d,63,-d,q,8);A(-37,-d-17,37,-d-17,q,4);mark(0,-d,17,pale)}core(0,0)}
 if(kind==='palace'){palace();A(-248,0,0,0);for(let j of [-1,1])orb(110*j,-104-80*s,'a',29);orb(-231,0,'C');orb(-111,0,'a',31);orb(0,0,'k',41);core(0,0)}
 if(kind==='cross'){for(let n of [-1,1]){let x=n*(260-394*q);A(n*304,n*48,x,n*48,1,6);orb(x,n*48,'R',46);core(-n*105,n*48)}}
 if(kind==='bar'){orb(0,0,'k',44);for(let z of [-1,1]){for(let j=0;j<4;j++){let x=z*(73+j*30+s*190);A(x,-116,x,116,q,j%2?3:7)}}
 A(-218,0,218,0,u,13);orb(-241+51*s,0,'R',41);orb(241-51*s,0,'C',41);core(166,0)}
 if(kind==='screen'){A(0,107,0,-94,u,8);orb(0,-103,'k',40);orb(0,-4-92*s,'N');orb(0,111+89*s,'C',44);core(0,-103)}
 if(kind==='axes'){A(-212,-66,66,-66,u,6);A(66,110,66,-66,u,6);orb(-205-140*s,-66,'C');orb(66,101+100*s,'C');orb(66,-66,'k');core(66,-66)}
 if(kind==='sandwich'){A(-249,0,249,0,u,6);for(let n of [-1,1]){orb(n*(154+142*s),0,'C');core(n*89,0)}orb(0,-158*L,'R',53)}
 if(kind==='hook'){arcLight(-36,-12,110,Math.PI*.79,1.82*Math.PI*u,col,5.6);A(55,-73,187,-112,q,2.4);orb(178,-100,'N',45);orb(-126,-65+140*L,'R');orb(-30,20,'k');core(-30,20)}
 if(kind==='parallel'){for(let j of [-1,1]){let y=148*s-8;A(j*74,112,j*74,-125,u,6);orb(j*74,y+(j===1?73*L:0),j===1?'R':'N');core(j*74,-100)}}
 if(kind==='twins'){for(let j of [-1,1]){A(179*j,92,0,-70,u,6);orb(j*(172+80*s),90+72*s,j===1?'C':'R')}orb(0,-70,'k');core(0,-70,1.2)}
 if(kind==='gaze'){A(0,108,0,-110,u,6);orb(0,101,'K');orb(0,-114,'k');orb(174*q,0,'R');core(0,-113)}
 if(kind==='tiger'){for(let k=-1;k<=1;k++){let a=progress(.09+.1*k,.69+.1*k,t);A(171+36*k,-124,-52+27*k,110,a,6-1.4*k)}orb(-166-153*s,11,'N',48);orb(110,2,'R',47);core(79,20)}
 if(kind==='eight'){for(let v=0;v<8;v++){c.save();c.rotate(v*Math.PI/4+.4*s);A(0,-48,0,-129,u,4);mark(0,-129-80*L,10,pale);c.restore()}orb(0,0,'N',57);core(0,0)}
 if(kind==='corner'){palace();A(-106,111,102,-101,u,5);orb(-111,106,'k',38);orb(100+85*s,-105+206*s,'N');core(110,-106)}
 if(kind==='moon'){let y=77-112*u;gl(0,y,166,.9);circle(0,y,62,linear(0,y-60,0,y+60,'#ffebc5','#ffc365','#e9a549'));for(let j=0;j<12;j++){c.beginPath();for(let x=-260;x<=260;x+=3)c.lineTo(x,42+j*7+Math.sin(.034*x+j*.42+6*t)*5+(1-v)*Math.cos(.018*x+j*.34)*10);c.save();c.globalAlpha*=1-j/14;paint(null,j%3===0?pale:col,1.8);c.restore()}orb(-151,36-105*q,'R',36);orb(141,67,'C',36)}
 if(kind==='stuck'){palace();for(let j=0;j<8;j++){let a=TAU*j/8,x=Math.round(Math.cos(a))*106,y=Math.round(Math.sin(a))*106;let z=smooth(progress(.17*j,.17*j+.3,t));c.save();c.globalAlpha=z;circle(x,y,16,ink,col,1.2);line(x-6,y-6,x+6,y+6,col,2);line(x-6,y+6,x+6,y-6,col,2);c.restore()}orb(0,0,'k',46)}
 if(kind==='basic'){for(let j=0;j<5;j++)arcLight(0,0,109+j*6,1.6*t+.25*j,5.97*q,col,4.1);orb(0,0,'k',46);A(-206,148,222,-148,u,7);core(0,0,1.2)}
 c.restore()
}
function wind(t,col,phase){
 const a=progress(.09,1.08,t),glow=Math.sin(a*Math.PI)**.45,second=progress(1.38,2.4,t),air=Math.sin(second*Math.PI)**1.4;
 const q=glow*.84+air*.89;
 if(q<.01)return;
 c.save();c.globalCompositeOperation='lighter';seed=410+phase;
 for(let side of [-1,1]){
  const tx=side===1?1165:442, sy=331,clr=side===1?col:'#ff9c3e';
  c.save();
  c.translate(tx,sy);c.scale(-side,1);
  c.globalAlpha=.6*q;
  circle(0,0,105,radial(0,0,105,clr+'cc',clr+'55',clr+'00'));
  const r=glow>.01?a:second,dd=glow>.01?355:385;
  for(let m=0;m<8;m++){
   let k0=rand()*4+phase*1.1,ht=(65+rand()*120)*Math.sin(phase*2+side*2),depth=rand()*32;
   let xi=0,yi=0,spread=rand()*1.28+.5;
   let begin=Math.max(0,1.75*r-.84),end=Math.min(1,1.53*r+.04);
   c.beginPath()
   for(let j=0;j<=63;j++){
    const u=begin+(end-begin)*j/63;
    xi=u*dd;yi=depth*Math.sin((u*8+k0-t*7))*Math.sin(Math.PI*u)+(glow>.01?-22:271)*u+4*u*(1-u)*ht
    if(!j)c.moveTo(xi,yi);else c.lineTo(xi,yi)
   }
   c.globalAlpha=q*(.36+.44*rand());paint(null,m===0?'#fff5b1':clr,spread*(1+r*1.15))
   c.globalAlpha=q*.45;circle(xi,yi,rand()*3+1,'#ffecbc')
  }
  c.restore()
 }
 c.restore()
}
let frame=0,timer,stage
export function clearFx(){
 cancelAnimationFrame(frame);clearTimeout(timer)
 if(stage){stage.innerHTML='';stage.className='';silence();stage=null}
}
export const shows=['重炮','卧槽马',...roster.map(r=>r[0])]
export function finale(call,done){
 clearFx()
 const full=prefs.fx==='full'&&!matchMedia('(prefers-reduced-motion: reduce)').matches,hero=call==='卧槽马'||call==='重炮'
 const row=roster.find(r=>r[0]===call)||[call,'',call==='重炮'?'double':'gallop',call==='重炮'?'shot':'horse','#ffb54d']
 const [,desc,kind,sfx,col]=row,hasStamp=!['绝杀','困毙'].includes(call)
 finSound(call,sfx)
 if(prefs.fx==='off'){done();return}
 stage=document.querySelector('#end')
 stage.innerHTML='<canvas aria-hidden="true"></canvas><div class="victory"><div class="inkTitle"><img alt="'+call+'" src="/assets/字'+call+'.webp">'+(hasStamp?'<span>绝<br>杀</span>':'')+'</div></div><button class="skip">跳过 ›</button>'
 stage.className='cinema'
 const label=stage.querySelector('.inkTitle img')
 const mark=document.createElement('b');mark.className='fallbackTitle';mark.textContent=call
 label.before(mark);label.hidden=true
 const reveal=()=>{if(label.naturalWidth){label.hidden=false;mark.remove()}}
 label.addEventListener('load',reveal);reveal()
 const colors=styleAt()
 stage.style.setProperty('--flash',colors[0]);stage.style.setProperty('--beam',colors[1])
 const cv=stage.querySelector('canvas'),offset=performance.now(),ratio=Math.min(1.6,window.devicePixelRatio||1)
 cv.width=innerWidth*ratio;cv.height=innerHeight*ratio;c=cv.getContext('2d')
 scale=Math.min(cv.width/1040,cv.height/940)
 const portrait=cv.width<cv.height*.93
 let prev=0
 function paintFrame(ts){
  if(!stage)return
  frame=requestAnimationFrame(paintFrame);if(ts-prev<(full?16:36))return;prev=ts
  const t=(ts-offset)*.001
  c.resetTransform();c.clearRect(0,0,cv.width,cv.height)
  c.translate(cv.width/2,cv.height*.5);c.scale(scale,scale);c.translate(-800,-500)
  c.save()
  const focus=full?1+.055*Math.exp(-((t-.97)**2)/.027)+.072*Math.exp(-((t-1.49)**2)/.024):1
  const z=(portrait?1.25:1)*focus
  c.translate(800,324);c.scale(z,z);c.translate(-800,-324)
  if(full){
   wind(t,col,shows.indexOf(call))
   themeBurst(c,800,308,(t-.29)/1.34,prefs.theme,1.58)
   themeBurst(c,800,305,(t-1.12)/1.46,prefs.theme,2.4)
  }
  emblem(kind,t,col)
  for(let n=0;n<3;n++)arcLight(800,304,170+n*9,t*.57+TAU*n/3,1.96,col+'88',1.8)
  c.restore()
  if(full){sparks(t);c.save();c.translate(800,613);burst(t-.98);c.restore()}
 }
 function complete(){if(!stage)return;cancelAnimationFrame(frame);clearTimeout(timer);stage.innerHTML='';stage.className='';stage=null;done()}
 stage.querySelector('button').onclick=()=>{silence();complete()}
 frame=requestAnimationFrame(paintFrame)
 timer=setTimeout(complete,full?3400:2130)
}
