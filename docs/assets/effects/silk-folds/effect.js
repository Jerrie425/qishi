import{shader as k,color as a}from"../fx.js";const p={tone:{default:0,min:0,max:2,step:1},scale:{default:1,min:.4,max:2.5,step:.01},folds:{default:.6,min:0,max:1,step:.01},sheen:{default:.6,min:0,max:1,step:.01},speed:{default:.05,min:0,max:.4,step:.005},grain:{default:.02,min:0,max:.1,step:.005},angle:{default:25,min:-90,max:90,step:1},calm:{default:.5,min:0,max:1,step:.01},calmX:{default:.25,min:0,max:1,step:.01},calmY:{default:.7,min:0,max:1,step:.01}},z=`
// gradient noise with its analytic derivative: (value, d/dx, d/dy)
vec3 nd(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  vec2 du = 30.0 * f * f * (f * (f - 2.0) + 1.0);
  vec2 ga = fx_grad(i), gb = fx_grad(i + vec2(1.0, 0.0)), gc = fx_grad(i + vec2(0.0, 1.0)), gd = fx_grad(i + vec2(1.0, 1.0));
  float va = dot(ga, f), vb = dot(gb, f - vec2(1.0, 0.0)), vc = dot(gc, f - vec2(0.0, 1.0)), vd = dot(gd, f - vec2(1.0, 1.0));
  float k4 = va - vb - vc + vd;
  float v = va + u.x * (vb - va) + u.y * (vc - va) + u.x * u.y * k4;
  vec2 d = ga + u.x * (gb - ga) + u.y * (gc - ga) + u.x * u.y * (ga - gb - gc + gd) + du * (u.yx * k4 + vec2(vb, vc) - va);
  return vec3(v, d);
}

// OKLab -> linear sRGB
vec3 labLin(vec3 lab) {
  vec3 lms = vec3(lab.x + 0.3963377774 * lab.y + 0.2158037573 * lab.z,
                  lab.x - 0.1055613458 * lab.y - 0.0638541728 * lab.z,
                  lab.x - 0.0894841775 * lab.y - 1.2914855480 * lab.z);
  lms = lms * lms * lms;
  return vec3(dot(lms, vec3(4.0767416621, -3.3077115913, 0.2309699292)),
              dot(lms, vec3(-1.2684380046, 2.6097574011, -0.3413193965)),
              dot(lms, vec3(-0.0041960863, -0.7034186147, 1.7076147010)));
}
bool inside(vec3 c) { return all(greaterThanEqual(c, vec3(-0.001))) && all(lessThanEqual(c, vec3(1.001))); }
// OKLab -> sRGB, keeping lightness and hue: chroma is reduced until the colour fits
vec3 toRGB(vec3 lab) {
  lab.x = clamp(lab.x, 0.0, 1.0);
  vec3 c = labLin(lab);
  if (!inside(c)) {
    float lo = 0.0, hi = 1.0;
    for (int i = 0; i < 7; i++) {
      float k = 0.5 * (lo + hi);
      if (inside(labLin(vec3(lab.x, lab.yz * k)))) lo = k; else hi = k;
    }
    c = labLin(vec3(lab.x, lab.yz * lo));
  }
  return fx_srgb(c);
}

void main() {
  vec2 uv = fx_uv();
  vec2 p = fx_p() / u_scale;
  float t = u_time * u_speed + u_seed * 0.0173;

  // fold frame: a runs across the folds, b along them
  float ang = radians(u_angle);
  vec2 T = vec2(sin(ang), cos(ang));
  vec2 A = vec2(T.y, -T.x);
  float a = dot(p, A), b = dot(p, T);

  // calm area: flatter cloth, no sheen, a lightness the page text reads on
  float m = fx_calm(uv, vec2(u_calmX, u_calmY), 0.45 + 0.45 * u_calm) * u_calm;
  float mm = smoothstep(0.0, 0.5, m);
  float depth = (0.12 + 0.32 * u_folds) * (1.0 - 0.8 * mm);

  // uneven spacing: the across coordinate is stretched and squeezed by slow noise
  vec3 wv = nd(vec2(a * 0.9 + 5.0, b * 0.35 - t * 0.6));
  float aw = a + 0.2 * wv.x;
  float dawA = 1.0 + 0.2 * 0.9 * wv.y, dawB = 0.2 * 0.35 * wv.z;

  // folds gather a little toward one end, like hanging cloth
  float fan = 1.0 + 0.36 * b;
  float af = aw * fan;
  vec2 dAF = vec2(fan * dawA, fan * dawB + 0.36 * aw);   // (d/da, d/db)

  // slow bends of each fold, from noise along the fold and time
  vec3 w1 = nd(vec2(b * 0.75 + 3.1, a * 0.3 + t * 2.0));
  vec3 w2 = nd(vec2(b * 1.1 - 7.3, a * 0.45 - t * 1.6 + 5.0));
  float ph1 = 2.1 * w1.x, ph2 = 2.4 * w2.x;
  vec2 dph1 = 2.1 * vec2(0.3 * w1.z, 0.75 * w1.y);
  vec2 dph2 = 2.4 * vec2(0.45 * w2.z, 1.1 * w2.y);

  float f1 = 7.4, f2 = 12.9, f3 = 3.9;
  float s1 = f1 * af + ph1 + t * 1.7;
  float s2 = f2 * af + ph2 - t * 1.2 + 1.3;
  float s3 = f3 * af + 0.8 * ph2 + 2.2;
  // the second fold set comes and goes along the cloth, so the folds are not a row of equal stripes
  float k2 = 0.22 + 0.3 * (0.5 + 0.5 * w1.x);
  float h = sin(s1) + k2 * sin(s2) + 0.6 * sin(s3);
  vec2 dh = cos(s1) * (f1 * dAF + dph1) + k2 * cos(s2) * (f2 * dAF + dph2) + 0.6 * cos(s3) * (f3 * dAF + 0.8 * dph2);
  float hs = h - 0.12 * h * h;
  dh *= 1.0 - 0.24 * h;

  vec2 g = (A * dh.x + T * dh.y) * depth / 4.6;
  vec3 n = normalize(vec3(-g, 1.0));

  // light from the upper left, the viewer straight ahead
  vec3 L = normalize(vec3(-0.5, 0.62, 0.6));
  vec3 V = vec3(0.0, 0.0, 1.0);
  vec3 H = normalize(L + V);
  float diff = clamp((dot(n, L) + 0.25) / 1.25, 0.0, 1.0);
  diff = diff * diff * (3.0 - 2.0 * diff);

  // anisotropic sheen, broad: wider across the folds than a thin line, long along them
  vec3 X = normalize(vec3(A, 0.0) - n * dot(vec3(A, 0.0), n));
  vec3 Y = normalize(cross(n, X));
  float hx = dot(H, X), hy = dot(H, Y), hn = max(dot(H, n), 0.05);
  float spec = exp(-(hx * hx / 0.034 + hy * hy / 0.9) / (hn * hn));
  float broad = exp(-(hx * hx / 0.14 + hy * hy / 1.8) / (hn * hn));
  float sk = u_sheen * (1.0 - mm);

  float ao = 0.84 + 0.16 * smoothstep(-1.4, 0.8, hs);

  // shading in OKLab: lightness follows the light, chroma a little; the sheen lifts lightness and
  // gives up chroma at the same hue
  float I = mix(u_shadowK, 1.0, diff) * ao;
  float Lc = u_base.x * mix(0.62, 1.08, I);
  vec2 ab = u_base.yz * mix(0.82, 1.0, I);
  float sh = clamp(spec * 0.62 + broad * 0.28, 0.0, 1.0) * sk;
  Lc += (u_sheenL - Lc) * sh;
  ab *= 1.0 - 0.55 * sh;
  // a violet-leaning blue turns toward azure as the sheen lightens it (0 for every other hue)
  float tu = u_turn * sh;
  ab = mat2(cos(tu), sin(tu), -sin(tu), cos(tu)) * ab;
  // calm: lightness moves to the readable tone, keeping a trace of the shading
  Lc = mix(Lc, u_calmL + (Lc - u_base.x) * 0.15, mm);
  ab = mix(ab, u_calmAB, mm);
  vec3 col = toRGB(vec3(Lc, ab));
  col += fx_grain(gl_FragCoord.xy, floor(u_time * 24.0)) * u_grain * 0.3;
  fxColor = vec4(fx_dither(col), 1.0);
}
`;function _(o){const[l,t,e]=a.lch(o);return t<.03||l<.55?o:e>255&&e<300?a.fromLch([l,t,Math.max(238,e-26)]):e>=300&&e<340?a.fromLch([l,t,Math.min(352,e+20)]):o}function A(o){const[,l,t]=a.lch(o);return l<.03||t<=250||t>=340?0:t<300?-(Math.min(18,t-238)*Math.PI/180):Math.min(16,352-t)*Math.PI/180}function L(o,l,t){const{bg:e,ink:f,muted:i,accent:s}=o,c=a.lab(s)[0],r=a.lab(f)[0]<a.lab(e)[0],h=l.tone>=1.5||l.tone<.5&&a.chroma(e)>.04&&(c>.82||t==="colour"&&r);let n=h?e:s;if(t==="light"&&!h){const m=a.lab(a.mix(e,s,.42))[0],x=a.chroma(s);n=_(a.fromLch([Math.min(.8,Math.max(.68,m)),Math.min(.11,Math.max(x*.55,Math.min(x,.05))),a.lch(s)[2]]))}const[v]=a.lab(n),b=t==="dark"?.5:.8;v>b&&(n=a.withLightness(n,b)),v<.3&&(n=a.withLightness(n,.3));const g=a.lab(n)[0],w=a.lab(f)[0]>g?-1:1;let d=n;const y=Math.min(4.5,a.contrast(e,i)*.95);for(let m=0;m<40&&(a.contrast(d,f)<5.5||a.contrast(d,i)<y);m++)d=a.lighten(d,w*.012);const u=a.lab(_(d));return{base:n,turn:A(n),calmL:u[0],calmAB:[u[1],u[2]],shadowK:t==="dark"?.26:.34,sheenL:Math.min(.96,g+(t==="dark"?.32:.24))}}function M({palette:o,params:l,kind:t}){const e=L(o,l,t);return{u_base:a.labVec(e.base),u_calmL:e.calmL,u_calmAB:e.calmAB,u_shadowK:e.shadowK,u_sheenL:e.sheenL,u_turn:e.turn}}var T={id:"silk-folds",name:"Silk folds",family:"material",params:p,mount(o,{palette:l,params:t,seed:e}){return k(o,{frag:z,schema:p,params:t,palette:l,seed:e,uniforms:M,still:6,fallback:({palette:f,params:i,kind:s})=>{const c=L(f,i,s).base,r=a.darken(c,.1),h=a.adjust(c,{l:.1,c:.7});return`linear-gradient(${115+i.angle}deg, ${r} 0%, ${c} 24%, ${h} 36%, ${c} 50%, ${r} 64%, ${c} 80%, ${h} 92%, ${c} 100%)`}})}};export{T as default};
