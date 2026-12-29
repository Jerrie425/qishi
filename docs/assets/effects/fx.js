const ze="1.0.0",B=typeof window<"u"&&typeof document<"u",y={maxDpr:1.75,maxLive:14,forceFallback:!1,forceWebGL1:!1,clock:null,adaptive:!0,base:null},D=(e,t,n)=>Math.min(n,Math.max(t,e)),Me=e=>e<=.04045?e/12.92:Math.pow((e+.055)/1.055,2.4),Ne=e=>e<=.0031308?e*12.92:1.055*Math.pow(e,1/2.4)-.055;function He(e){let t=String(e).trim().replace(/^#/,"");(t.length===3||t.length===4)&&(t=t.split("").map(r=>r+r).join(""));const n=parseInt(t.slice(0,6),16);if(!Number.isFinite(n))throw new Error(`fx: not a hex colour: ${e}`);return[(n>>16&255)/255,(n>>8&255)/255,(n&255)/255]}function re(e){return"#"+e.slice(0,3).map(t=>Math.round(D(t,0,1)*255).toString(16).padStart(2,"0")).join("")}function X(e){return Array.isArray(e)||ArrayBuffer.isView(e)?[e[0],e[1],e[2]]:He(e)}function Ue(e){const[t,n,r]=e.map(Me),a=Math.cbrt(.4122214708*t+.5363325363*n+.0514459929*r),i=Math.cbrt(.2119034982*t+.6806995451*n+.1073969566*r),l=Math.cbrt(.0883024619*t+.2817188376*n+.6299787005*r);return[.2104542553*a+.793617785*i-.0040720468*l,1.9779984951*a-2.428592205*i+.4505937099*l,.0259040371*a+.7827717662*i-.808675766*l]}function ae([e,t,n]){const r=(e+.3963377774*t+.2158037573*n)**3,a=(e-.1055613458*t-.0638541728*n)**3,i=(e-.0894841775*t-1.291485548*n)**3;return[4.0767416621*r-3.3077115913*a+.2309699292*i,-1.2684380046*r+2.6097574011*a-.3413193965*i,-.0041960863*r-.7034186147*a+1.707614701*i]}const Le=e=>e.every(t=>t>=-1e-4&&t<=1+1e-4);function je(e){let t=ae(e);if(!Le(t)){const[n,r,a]=[D(e[0],0,1),e[1],e[2]];let i=0,l=1;for(let p=0;p<18;p++){const u=(i+l)/2;Le(ae([n,r*u,a*u]))?i=u:l=u}t=ae([n,r*i,a*i])}return t.map(n=>Ne(D(n,0,1)))}const N=e=>Ue(X(e)),Z=e=>re(je(e));function G(e){const[t,n,r]=N(e);return[t,Math.hypot(n,r),(Math.atan2(r,n)*180/Math.PI+360)%360]}function ee([e,t,n]){const r=n*Math.PI/180;return Z([e,t*Math.cos(r),t*Math.sin(r)])}function oe(e){const[t,n,r]=X(e).map(Me);return .2126*t+.7152*n+.0722*r}const h={rgb:X,hex:e=>re(X(e)),lab:N,fromLab:Z,lch:G,fromLch:ee,mix(e,t,n=.5){const r=N(e),a=N(t);return Z(r.map((i,l)=>i+(a[l]-i)*n))},lighten(e,t=.08){const[n,r,a]=N(e);return Z([D(n+t,0,1),r,a])},darken(e,t=.08){return h.lighten(e,-t)},saturate(e,t=1.2){const[n,r,a]=G(e);return ee([n,r*t,a])},adjust(e,{l:t=0,c:n=1,h:r=0}={}){const[a,i,l]=G(e);return ee([D(a+t,0,1),i*n,(l+r+360)%360])},withLightness(e,t){const[,n,r]=G(e);return ee([D(t,0,1),n,r])},luminance:oe,contrast(e,t){const n=oe(e),r=oe(t);return(Math.max(n,r)+.05)/(Math.min(n,r)+.05)},isDark:e=>N(e)[0]<.6,chroma:e=>G(e)[1],hueDistance(e,t){const n=G(e),r=G(t);if(n[1]<.03||r[1]<.03)return 0;const a=Math.abs(n[2]-r[2])%360;return a>180?360-a:a},readable(e,...t){return t.reduce((n,r)=>h.contrast(e,r)>h.contrast(e,n)?r:n)},vec3:e=>X(e),labVec:e=>N(e)},Ve={bg:"#ffffff",surface:"#f4f4f4",ink:"#111111",muted:"#6b6b6b",accent:"#1a4be0",accentInk:"#ffffff"};function L(e){e=e||{};const t=h.hex(e.bg||e.paper||Ve.bg),n=h.hex(e.ink||e.text||(h.isDark(t)?"#f2f2f2":"#111111"));return{bg:t,surface:h.hex(e.surface||h.mix(t,n,.05)),ink:n,muted:h.hex(e.muted||h.mix(n,t,.45)),accent:h.hex(e.accent||n),accentInk:h.hex(e.accentInk||e["accent-ink"]||t)}}function Se(e){const[t,n]=G(L(e).bg);return n>.07?"colour":t<.55?"dark":"light"}let F=null;function Ye(e){if(e=(e||"").trim(),!e)return null;if(/^#[0-9a-f]{3,8}$/i.test(e))return h.hex(e);if(!B)return null;F=F||document.createElement("canvas").getContext("2d",{willReadFrequently:!0}),F.canvas.width=F.canvas.height=1,F.clearRect(0,0,1,1),F.fillStyle="#000",F.fillStyle=e,F.fillRect(0,0,1,1);const t=F.getImageData(0,0,1,1).data;return re([t[0]/255,t[1]/255,t[2]/255])}function ie(e){if(!B)return L();const t=getComputedStyle(e||document.documentElement),n=(...r)=>{for(const a of r){const i=Ye(t.getPropertyValue(a));if(i)return i}};return L({bg:n("--fx-bg","--bg","--paper"),surface:n("--fx-surface","--surface"),ink:n("--fx-ink","--ink","--text"),muted:n("--fx-muted","--muted"),accent:n("--fx-accent","--accent"),accentInk:n("--fx-accent-ink","--accent-ink")})}function se(e){if(typeof e=="number"&&Number.isFinite(e))return Math.abs(Math.floor(e))%1e4;let t=2166136261;for(const n of String(e??""))t^=n.charCodeAt(0),t=Math.imul(t,16777619);return(t>>>0)%1e4}function ce(e){let t=se(e)*2654435761>>>0||1;return()=>{t=t+1831565813>>>0;let n=t;return n=Math.imul(n^n>>>15,n|1),n^=n+Math.imul(n^n>>>7,n|61),((n^n>>>14)>>>0)/4294967296}}function V(e,t){const n={};for(const[r,a]of Object.entries(e||{})){let i=t&&t[r]!=null&&t[r]!==""?Number(t[r]):a.default;Number.isFinite(i)||(i=a.default),a.min!=null&&(i=Math.max(a.min,i)),a.max!=null&&(i=Math.min(a.max,i)),a.step&&(i=Math.round((i-(a.min||0))/a.step)*a.step+(a.min||0)),n[r]=+i.toFixed(6)}return n}const Ee=[[.18,.78],[.82,.78],[.18,.22],[.82,.22],[.5,.85],[.5,.15],[.12,.5],[.88,.5],[.5,.5]],We={orbX:[.3,.7],orbY:[.35,.65],originX:[.05,.95],x:[.25,.75],splitX:[.25,.75],splitY:[.3,.7]},Xe={ridgeline:{focus:[.4,.6]},"gradient-mesh":{angle:[-60,60]},"silk-folds":{angle:[-60,60]},"line-engraving":{angle:[0,180]},"halftone-screen":{angle:[15,75]},"painterly-landscape":{horizon:[.4,.5],hillY:[.04,.22]}};function Ae(e,t,n){const r=e.params||{},a={...t||{}},i=u=>a[u]!=null&&a[u]!=="",l=ce(`compose:${e.id}:${n}`);if(r.calmX&&r.calmY&&!i("calmX")&&!i("calmY")){const[u,s]=Ee[Math.floor(l()*Ee.length)];a.calmX=Math.min(1,Math.max(0,u+(l()-.5)*.08)),a.calmY=Math.min(1,Math.max(0,s+(l()-.5)*.08))}const p={...We,...Xe[e.id]||{}};for(const[u,[s,o]]of Object.entries(p))r[u]&&!i(u)&&(a[u]=s+l()*(o-s));return a}function Ce(e=.08,t=.85){return`url("data:image/svg+xml,${`<svg xmlns='http://www.w3.org/2000/svg' width='180' height='180'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='${t}' numOctaves='2' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 0.5  0 0 0 0 0.5  0 0 0 0 0.5  0 0 0 ${e*2.2} 0'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>`.replace(/"/g,"'").replace(/</g,"%3C").replace(/>/g,"%3E").replace(/ /g,"%20")}")`}function Fe(e,{at:t="78% 18%",tint:n=.32}={}){const r=L(e),a=h.mix(r.bg,r.accent,n),i=h.mix(r.bg,r.ink,h.isDark(r.bg)?.1:.06);return`${Ce(h.isDark(r.bg)?.05:.07)}, radial-gradient(70% 90% at ${t}, ${a}, transparent 72%), radial-gradient(80% 100% at 12% 96%, ${i}, transparent 70%), ${r.bg}`}const fe=new Set,Y=B&&window.matchMedia?window.matchMedia("(prefers-reduced-motion: reduce)"):null;function Pe(e,{draw:t,still:n=3,fps:r=60,rootMargin:a="12% 0px",onShow:i,onHide:l,idle:p}={}){if(!B)throw new Error("fx.lifecycle needs a browser");let u=!1,s=!1,o=!1,x=0,d=0,k=1e9,$=0;const q=()=>!!(Y&&Y.matches),S=()=>y.clock!=null?+y.clock:q()?n:$,R=()=>!o&&!u&&s&&!document.hidden&&y.clock==null&&!q()&&!(p&&p()),H=1/Math.max(1,r)-.004;function A(M){if(x=0,!R())return;const _=d?Math.min((M-d)/1e3,.1):0;d=M,$+=_,k+=_,(_===0||r>=60||k>=H)&&(t($,k>1e8?0:k),k=0),x=requestAnimationFrame(A)}function v(){o||(R()?x||(d=0,x=requestAnimationFrame(A)):(x&&(cancelAnimationFrame(x),x=0),s&&!document.hidden&&t(S(),0)))}const T=new IntersectionObserver(M=>{const _=M[M.length-1],E=s;s=_.isIntersecting,s&&!E&&i&&i(),!s&&E&&l&&l(),v()},{rootMargin:a});T.observe(e);const O=()=>v();document.addEventListener("visibilitychange",O),Y&&Y.addEventListener?.("change",O);const b={sync:v,pause(){u=!0,v()},resume(){u=!1,v()},redraw(){s&&!o&&t(S(),0)},destroy(){o=!0,x&&cancelAnimationFrame(x),T.disconnect(),document.removeEventListener("visibilitychange",O),Y&&Y.removeEventListener?.("change",O),fe.delete(b)},get time(){return S()},get visible(){return s},get running(){return R()}};return fe.add(b),b}function Ke(e){y.clock=e==null||e===""?null:+e;for(const t of fe)t.sync()}const Re=`
#if __VERSION__ >= 300
out vec4 fxColor;
uint fx_u32(uint x) { x ^= x >> 16; x *= 0x7feb352du; x ^= x >> 15; x *= 0x846ca68bu; x ^= x >> 16; return x; }
// integer hash of a lattice point (p is floored), 0..1
float fx_hash(vec2 p) {
  uvec2 q = uvec2(ivec2(floor(p)) + ivec2(8192));
  return float(fx_u32(q.x + fx_u32(q.y + fx_u32(uint(u_seed) + 1u)))) * (1.0 / 4294967295.0);
}
#else
#define fxColor gl_FragColor
#define texture texture2D
// float-only scramble (no sine, so no streaks on GPUs with coarse sin); repeats every 1024 cells
float fx_hash(vec2 p) {
  p = mod(floor(p), 1024.0);
  vec3 q = fract(vec3(p.x, p.y, p.x + p.y) * vec3(0.1031, 0.11369, 0.13787) + fract(u_seed * 0.00731));
  q += dot(q, q.yzx + 31.32);
  return fract((q.x + q.y) * q.z);
}
#endif
const float FX_TAU = 6.28318530718;
vec2 fx_hash2(vec2 p) { return vec2(fx_hash(p), fx_hash(p + vec2(37.0, 91.0))); }
// value noise, 0..1
float fx_vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = fx_hash(i), b = fx_hash(i + vec2(1.0, 0.0)), c = fx_hash(i + vec2(0.0, 1.0)), d = fx_hash(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}
// gradient noise, about -0.7..0.7, smooth (quintic)
vec2 fx_grad(vec2 i) { float a = fx_hash(i) * FX_TAU; return vec2(cos(a), sin(a)); }
float fx_noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  float a = dot(fx_grad(i), f);
  float b = dot(fx_grad(i + vec2(1.0, 0.0)), f - vec2(1.0, 0.0));
  float c = dot(fx_grad(i + vec2(0.0, 1.0)), f - vec2(0.0, 1.0));
  float d = dot(fx_grad(i + vec2(1.0, 1.0)), f - vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}
// three octaves of gradient noise, about -0.8..0.8
float fx_fbm(vec2 p) {
  float s = fx_noise(p);
  p = mat2(1.6, 1.2, -1.2, 1.6) * p + 11.3;
  s += 0.5 * fx_noise(p);
  p = mat2(1.6, 1.2, -1.2, 1.6) * p + 7.7;
  s += 0.25 * fx_noise(p);
  return s / 1.2;
}
// interleaved gradient noise of a pixel, 0..1 (cheap, blue-ish)
float fx_ign(vec2 px) { return fract(52.9829189 * fract(dot(px, vec2(0.06711056, 0.00583715)))); }
// film grain for this pixel, triangular -1..1; frame changes the pattern
float fx_grain(vec2 px, float frame) {
  vec2 o = vec2(frame * 41.0, frame * 73.0);
  return fx_hash(px + o) + fx_hash(px + o + vec2(1913.0, 2741.0)) - 1.0;
}
// ordered dither threshold of an 8x8 Bayer matrix, 0..1 (px in cells)
float fx_bayer2(vec2 a) { a = floor(a); return fract(a.x * 0.5 + a.y * a.y * 0.75); }
float fx_bayer4(vec2 a) { return fx_bayer2(0.5 * a) * 0.25 + fx_bayer2(a); }
float fx_bayer(vec2 a) { return fx_bayer4(0.5 * a) * 0.25 + fx_bayer2(a); }
// colour spaces: sRGB <-> linear <-> OKLab
vec3 fx_lin(vec3 c) { return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c)); }
vec3 fx_srgb(vec3 c) { c = clamp(c, 0.0, 1.0); return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
vec3 fx_oklab(vec3 srgb) {
  vec3 c = fx_lin(srgb);
  vec3 lms = vec3(dot(c, vec3(0.4122214708, 0.5363325363, 0.0514459929)),
                  dot(c, vec3(0.2119034982, 0.6806995451, 0.1073969566)),
                  dot(c, vec3(0.0883024619, 0.2817188376, 0.6299787005)));
  lms = pow(max(lms, vec3(0.0)), vec3(1.0 / 3.0));
  return vec3(dot(lms, vec3(0.2104542553, 0.7936177850, -0.0040720468)),
              dot(lms, vec3(1.9779984951, -2.4285922050, 0.4505937099)),
              dot(lms, vec3(0.0259040371, 0.7827717662, -0.8086757660)));
}
vec3 fx_rgb(vec3 lab) {
  vec3 lms = vec3(lab.x + 0.3963377774 * lab.y + 0.2158037573 * lab.z,
                  lab.x - 0.1055613458 * lab.y - 0.0638541728 * lab.z,
                  lab.x - 0.0894841775 * lab.y - 1.2914855480 * lab.z);
  lms = lms * lms * lms;
  vec3 c = vec3(dot(lms, vec3(4.0767416621, -3.3077115913, 0.2309699292)),
                dot(lms, vec3(-1.2684380046, 2.6097574011, -0.3413193965)),
                dot(lms, vec3(-0.0041960863, -0.7034186147, 1.7076147010)));
  return fx_srgb(c);
}
// perceptual mix of two sRGB colours
vec3 fx_mix(vec3 a, vec3 b, float t) { return fx_rgb(mix(fx_oklab(a), fx_oklab(b), t)); }
// add triangular dither of one 8-bit step: removes banding from smooth gradients
vec3 fx_dither(vec3 c) {
  float n = fx_hash(gl_FragCoord.xy + vec2(3.0, 7.0)) + fx_ign(gl_FragCoord.xy) - 1.0;
  return c + n / 255.0;
}
// 0..1 coordinates, y down (CSS-like), and centred coordinates scaled by height
vec2 fx_uv() { return vec2(gl_FragCoord.x / u_res.x, 1.0 - gl_FragCoord.y / u_res.y); }
vec2 fx_p() { return (gl_FragCoord.xy - 0.5 * u_res) / u_res.y; }
// soft calm area: 1 at 'at' (uv, y down), 0 beyond radius r (in height units)
float fx_calm(vec2 uv, vec2 at, float r) {
  vec2 d = (uv - at) * vec2(u_res.x / u_res.y, 1.0);
  return 1.0 - smoothstep(r * 0.35, r, length(d));
}
`;function Je(e){if(typeof e=="number"||typeof e=="boolean")return"float";const t=e&&e.length;if(t>=1&&t<=4)return["float","vec2","vec3","vec4"][t-1];throw new Error("fx: uniform values must be numbers or arrays of 2 to 4 numbers")}const Qe=`#version 300 es
in vec2 a_pos;
void main() { gl_Position = vec4(a_pos, 0.0, 1.0); }`,Ze=`attribute vec2 a_pos;
void main() { gl_Position = vec4(a_pos, 0.0, 1.0); }`,et=["u_time","u_res","u_seed","u_dpr","u_mouse","u_c0","u_c1","u_c2","u_c3","u_c4","u_c5"],tt=["bg","surface","ink","muted","accent","accentInk"];function nt(e,t,n){let r=e?`#version 300 es
`:"";r+=`#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
`,r+=`uniform float u_time;
uniform vec2 u_res;
uniform float u_seed;
uniform float u_dpr;
uniform vec3 u_mouse;
`,r+=`uniform vec3 u_c0, u_c1, u_c2, u_c3, u_c4, u_c5;
`;for(const a of t)r+=`uniform float u_${a};
`;for(const[a,i]of Object.entries(n))r+=`uniform ${Je(i)} ${a};
`;return r}function Te(e,t,n,r){const a=e.createShader(t);if(e.shaderSource(a,n),e.compileShader(a),!e.getShaderParameter(a,e.COMPILE_STATUS)&&!e.isContextLost()){const i=e.getShaderInfoLog(a);throw e.deleteShader(a),new Error(`fx: ${r} shader did not compile
${i}`)}return a}let te=null;function rt(){if(te==null){te=!1;try{const e=window.WebGLRenderingContext&&(document.createElement("canvas").getContext("webgl2")||document.createElement("canvas").getContext("webgl"));e&&(te=!0,e.getExtension("WEBGL_lose_context")?.loseContext())}catch{}}return te}const Oe=()=>typeof window<"u"&&window.__tpGl||0,at=()=>typeof window<"u"&&window.__tpGlMax||4,le=e=>{typeof window<"u"&&(window.__tpGl=Math.max(0,Oe()+e))};class ot extends Set{add(t){return this.has(t)||le(1),super.add(t)}delete(t){const n=super.delete(t);return n&&le(-1),n}clear(){le(-this.size),super.clear()}}const P=new ot,ue=()=>Math.min(y.maxLive,at()-Math.max(0,Oe()-P.size));function de(e,t=0){if(P.size+t<=ue())return;const n=[...P].filter(r=>r!==e&&!r.visible).sort((r,a)=>r.seen-a.seen);for(const r of n){if(P.size+t<=ue())break;r.release()}}function it(e){return de(e,1),P.add(e),()=>P.delete(e)}function st(e,t){const n=getComputedStyle(e);n.position==="static"&&(e.style.position="relative"),n.isolation!=="isolate"&&(e.style.isolation="isolate");const r=n.backgroundColor;return e.dataset.fxOwnBg||!r||r==="transparent"||/rgba\(.*,\s*0\)$/.test(r)?(e.style.backgroundColor=t.bg,e.dataset.fxOwnBg="1",!0):!1}function ct(e,t){if(!B)throw new Error("fx.shader needs a browser");const n=t.schema||{},r=Object.keys(n);let a=V(n,t.params),i=L(t.palette);const l=se(t.seed??1),p=!!t.crisp,u=t.maxDpr??y.maxDpr;let s=null,o=null,x=!1,d=null,k=null,$={},q=!1,S=!0,R=0,H=0,A=1,v=1,T=!0,O=!1,b=!1,M={};const _=[0,0,0],E=[0,0,0],C={n:0,sum:0,warm:0},he=st(e,i),pe=()=>({params:a,palette:i,seed:l,rng:ce(l),dpr:A*(p?1:v),width:R,height:H,kind:Se(i),color:h}),K=()=>{M=t.uniforms?t.uniforms(pe())||{}:{},T=!0};K();const ge=Object.keys(M);function z(m){b=!0;const c=t.fallback?t.fallback(pe()):Fe(i);e.style.background=c,e.dataset.fxFallback=m,w.sync()}function J(){if(P.delete(j),o&&!o.isContextLost())try{d&&o.deleteProgram(d),k&&o.deleteBuffer(k),o.getExtension("WEBGL_lose_context")?.loseContext()}catch{}s&&s.remove(),s=o=d=k=null,$={},O=!1}function Q(){if(b)return;if(y.forceFallback)return z("forced");if(de(j,1),P.size+1>ue())return z("gl-budget");s=document.createElement("canvas"),s.className="fx-canvas",s.setAttribute("aria-hidden","true"),Object.assign(s.style,{position:"absolute",inset:"0",width:"100%",height:"100%",display:"block",zIndex:"-1",pointerEvents:"none",opacity:"0",transition:"opacity .5s ease",borderRadius:"inherit",imageRendering:p?"pixelated":"auto"});const m={alpha:!!t.alpha,antialias:!1,depth:!1,stencil:!1,premultipliedAlpha:!0,preserveDrawingBuffer:!1,powerPreference:"default"};if(o=y.forceWebGL1?null:s.getContext("webgl2",m),x=!!o,o||(o=s.getContext("webgl",m)||s.getContext("experimental-webgl",m)),!o)return s=null,z("no-webgl");try{const f=nt(x,r,M)+Re+`
#line 1
`+t.frag,g=Te(o,o.VERTEX_SHADER,x?Qe:Ze,"vertex"),W=Te(o,o.FRAGMENT_SHADER,f,"fragment");if(d=o.createProgram(),o.attachShader(d,g),o.attachShader(d,W),o.bindAttribLocation(d,0,"a_pos"),o.linkProgram(d),o.deleteShader(g),o.deleteShader(W),!o.getProgramParameter(d,o.LINK_STATUS)&&!o.isContextLost())throw new Error(`fx: link failed
`+o.getProgramInfoLog(d))}catch(f){return console.error(f.message),J(),z("shader-error")}k=o.createBuffer(),o.bindBuffer(o.ARRAY_BUFFER,k),o.bufferData(o.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),o.STATIC_DRAW),o.enableVertexAttribArray(0),o.vertexAttribPointer(0,2,o.FLOAT,!1,0,0);for(const f of[...et,...r.map(g=>"u_"+g),...ge])$[f]=o.getUniformLocation(d,f);const c=s;s.addEventListener("webglcontextlost",f=>{f.preventDefault(),s===c&&(q=!0,setTimeout(()=>{s===c&&(J(),S=!0,q=!1,w.visible&&(Q(),U(!0)))},60))}),e.insertBefore(s,e.firstChild),q=!1,S=!1,T=!0,P.add(j),de(j)}function I(m,c){const f=$[m];f&&(typeof c=="number"||typeof c=="boolean"?o.uniform1f(f,+c):c.length===2?o.uniform2f(f,c[0],c[1]):c.length===3?o.uniform3f(f,c[0],c[1],c[2]):c.length===4&&o.uniform4f(f,c[0],c[1],c[2],c[3]))}function $e(m,c){if(!b){if(S){if(!w.visible)return;Q(),U(!1)}if(!(!o||q||!d)){if(j.seen=performance.now(),t.pointer&&c>0){const f=1-Math.exp(-c*7);for(let g=0;g<3;g++)_[g]+=(E[g]-_[g])*f}if(o.viewport(0,0,s.width,s.height),o.useProgram(d),T){tt.forEach((f,g)=>I("u_c"+g,h.vec3(i[f])));for(const f of r)I("u_"+f,a[f]);for(const f of ge)M[f]!=null&&I(f,M[f]);I("u_seed",l),T=!1}I("u_time",m),I("u_res",[s.width,s.height]),I("u_dpr",A*(p?1:v)),I("u_mouse",[_[0]*s.width,(1-_[1])*s.height,_[2]]),o.drawArrays(o.TRIANGLES,0,3),O||(O=!0,s.style.opacity="1"),y.adaptive&&!p&&c>0&&w.running&&qe(c)}}}function qe(m){if(C.warm<60){C.warm++;return}if(C.n++,C.sum+=m,C.n<90)return;const c=C.sum/C.n;C.n=C.sum=0;const f=Math.max(1/42,1.4/Math.min(60,Math.max(1,t.fps??60)));c>f&&v>.55&&(v=Math.max(.5,v*.82),U(!1))}function U(m){if(b){const ye=e.clientWidth,ke=e.clientHeight;(ye!==R||ke!==H)&&(R=ye,H=ke,z(e.dataset.fxFallback||"fallback"));return}if(!s)return;const c=e.clientWidth,f=e.clientHeight;R=c,H=f,A=Math.min(window.devicePixelRatio||1,u);const g=p?1:v,W=Math.max(1,Math.round(c*A*g)),we=Math.max(1,Math.round(f*A*g));(s.width!==W||s.height!==we)&&(s.width=W,s.height=we,t.uniforms&&K(),T=!0),m!==!1&&w.redraw()}const be=m=>{const c=e.getBoundingClientRect();E[0]=D((m.clientX-c.left)/c.width,0,1),E[1]=D((m.clientY-c.top)/c.height,0,1),E[2]=1,_[2]===0&&(_[0]=E[0],_[1]=E[1])},_e=()=>{E[2]=0},j={seen:0,get visible(){return w.visible},release(){s&&!S&&(J(),S=!0)}},w=Pe(e,{draw:$e,still:t.still??3,fps:t.fps??60,idle:()=>b,onShow(){j.seen=performance.now(),S&&!b&&(Q(),U(!1))}});(y.forceFallback||!rt())&&Q();const ve=new ResizeObserver(()=>U(!0));return ve.observe(e),U(!1),t.pointer&&(e.addEventListener("pointermove",be,{passive:!0}),e.addEventListener("pointerleave",_e,{passive:!0})),{pause:()=>w.pause(),resume:()=>w.resume(),redraw:()=>w.redraw(),set(m){return a=V(n,{...a,...m}),K(),b&&z(e.dataset.fxFallback||"fallback"),w.redraw(),a},setPalette(m){i=L(m),he&&(e.style.backgroundColor=i.bg),K(),b&&z(e.dataset.fxFallback||"fallback"),w.redraw()},destroy(){w.destroy(),ve.disconnect(),e.removeEventListener("pointermove",be),e.removeEventListener("pointerleave",_e),J(),b&&(e.style.background="",delete e.dataset.fxFallback),he&&(e.style.backgroundColor=i.bg)},get canvas(){return s},get info(){return{webgl:o?x?2:1:0,fallback:b?e.dataset.fxFallback:null,scale:v,dpr:A,size:s?[s.width,s.height]:null,running:w.running}}}}const me=new Map,xe=new Map;function Ie(e){if(!e||!e.id||typeof e.mount!="function")throw new Error("fx: an effect needs id and mount()");return me.set(e.id,e),e}function Be(e){if(me.has(e))return Promise.resolve(me.get(e));if(!/^[a-z0-9][a-z0-9-]*$/.test(e))return Promise.reject(new Error(`fx: bad effect id "${e}"`));if(!xe.has(e)){const t=y.base||new URL("./",import.meta.url).href;xe.set(e,import(new URL(`${e}/effect.js`,t).href).then(n=>Ie(n.default)))}return xe.get(e)}async function ne(e,t,{palette:n,params:r,seed:a}={}){const i=typeof t=="string"?await Be(t):t;e.__fx&&e.__fx.destroy();const l=L(n||ie(e)),p=a==null||a===""?Math.floor(Math.random()*1e4):a,u=V(i.params,Ae(i,r,p)),s=i.mount(e,{palette:l,params:u,seed:p}),o={id:i.id,effect:i,el:e,seed:p,params:u,palette:l,pause:()=>s.pause(),resume:()=>s.resume(),destroy(){s.destroy(),e.__fx===o&&delete e.__fx,e.removeAttribute("data-fx-mounted")},set(x){return s.set?(o.params=s.set(V(i.params,{...o.params,...x}))||V(i.params,{...o.params,...x}),o):ne(e,i,{palette:o.palette,params:{...o.params,...x},seed:p})},setPalette(x){const d=L({...o.palette,...x});return s.setPalette?(s.setPalette(d),o.palette=d,o):ne(e,i,{palette:d,params:o.params,seed:p})},get info(){return s.info||null}};return e.__fx=o,e.setAttribute("data-fx-mounted",i.id),o}function De(e){if(!e)return null;try{return JSON.parse(e)}catch{return console.warn("fx: bad JSON in data attribute",e),null}}async function Ge(e,t){if(!B)return[];e=e||document;const n=[...e.querySelectorAll("[data-fx]")];return e.matches&&e.matches("[data-fx]")&&n.unshift(e),Promise.all(n.filter(r=>!r.__fx).map(r=>{let a=t?L(t):ie(r);const i=De(r.dataset.fxPalette);return i&&(a=L({...a,...i})),ne(r,r.dataset.fx,{palette:a,params:De(r.dataset.fxParams),seed:r.dataset.fxSeed}).catch(l=>(console.warn(`fx: ${r.dataset.fx}:`,l),null))}))}function ft(e){if(B)for(const t of(e||document).querySelectorAll("[data-fx-mounted]"))t.__fx?.destroy()}const lt=e=>e.__fx||null;if(B&&document.querySelector("script[data-fx-auto]")){const e=()=>Ge(document);document.readyState==="loading"?document.addEventListener("DOMContentLoaded",e,{once:!0}):e()}const ut={VERSION:ze,config:y,color:h,normalizePalette:L,paletteKind:Se,readPalette:ie,hashSeed:se,rng:ce,resolveParams:V,compose:Ae,grainCSS:Ce,fallbackCSS:Fe,lifecycle:Pe,setClock:Ke,GLSL_LIB:Re,shader:ct,glBudget:it,register:Ie,load:Be,mount:ne,mountAll:Ge,unmountAll:ft,get:lt};var dt=ut;export{Re as GLSL_LIB,ze as VERSION,h as color,Ae as compose,y as config,dt as default,Fe as fallbackCSS,lt as get,it as glBudget,Ce as grainCSS,se as hashSeed,Pe as lifecycle,Be as load,ne as mount,Ge as mountAll,L as normalizePalette,Se as paletteKind,ie as readPalette,Ie as register,V as resolveParams,ce as rng,Ke as setClock,ct as shader,ft as unmountAll};
