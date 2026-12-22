// Mi Liga — escena de la entrada: una cancha de fútbol hecha por completo con código.
// Dos tomas unidas por un solo movimiento de cámara:
//   0 = aérea, con el logo de la liga pintado en el círculo central
//   1 = al ras del pasto, balón cerca a la izquierda, portería al fondo a la
//       derecha y el escudo con el nombre de la liga en el cielo.
// No usa fotos ni modelos: pasto, balón, red, árboles, nubes y luz salen de aquí.
import * as THREE from "../../vendor/three.module.min.js";

/* ---------- medidas de la cancha (metros) ---------- */
const W = 32, L = 58, R = 6.2, CREST = 10.4;
const GOAL_W = 6, GOAL_H = 2.1, BALL_R = 0.11;
const BALL = new THREE.Vector3(-1.9, BALL_R - 0.004, -8.4);
const SUN = new THREE.Vector3(-0.62, 0.52, -0.42).normalize();
const DEG = Math.PI / 180;

/* ---------- azar repetible ---------- */
function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/* Ruido que se repite sin costuras: R y G nubes suaves, B grano medio, A grano fino. */
function noiseTexture(size, aniso) {
  const data = new Uint8Array(size * size * 4), rand = rng(7);
  const layer = (base, octaves, gain) => {
    const out = new Float32Array(size * size);
    let amp = 1, sum = 0;
    for (let o = 0; o < octaves; o++) {
      const n = base << o; if (n > size) break;
      const g = new Float32Array(n * n); for (let i = 0; i < g.length; i++) g[i] = rand();
      const k = n / size;
      for (let y = 0; y < size; y++) {
        const fy = y * k, y0 = fy | 0, y1 = (y0 + 1) % n; let ty = fy - y0; ty = ty * ty * (3 - 2 * ty);
        for (let x = 0; x < size; x++) {
          const fx = x * k, x0 = fx | 0, x1 = (x0 + 1) % n; let tx = fx - x0; tx = tx * tx * (3 - 2 * tx);
          const a = g[y0 * n + x0], b = g[y0 * n + x1], c = g[y1 * n + x0], d = g[y1 * n + x1];
          out[y * size + x] += amp * (a + (b - a) * tx + (c - a) * ty + (a - b - c + d) * tx * ty);
        }
      }
      sum += amp; amp *= gain;
    }
    let lo = 1e9, hi = -1e9;
    for (let i = 0; i < out.length; i++) { out[i] /= sum; if (out[i] < lo) lo = out[i]; if (out[i] > hi) hi = out[i]; }
    for (let i = 0; i < out.length; i++) out[i] = (out[i] - lo) / (hi - lo);
    return out;
  };
  const r = layer(4, 6, 0.52), g = layer(4, 6, 0.55), b = layer(32, 3, 0.6), a = layer(128, 2, 0.8);
  for (let i = 0; i < size * size; i++) { data[i * 4] = r[i] * 255; data[i * 4 + 1] = g[i] * 255; data[i * 4 + 2] = b[i] * 255; data[i * 4 + 3] = a[i] * 255; }
  const t = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = aniso; t.needsUpdate = true;
  return t;
}
function canvasTexture(cv, aniso) {
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.NoColorSpace; t.anisotropy = aniso; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.premultiplyAlpha = true;
  return t;
}
/* Racimo de hojas para los árboles. */
function leafTexture() {
  const c = document.createElement("canvas"); c.width = c.height = 256;
  const x = c.getContext("2d"), rand = rng(21);
  for (let i = 0; i < 520; i++) {
    const a = rand() * 6.283, d = Math.pow(rand(), 0.6) * 108, v = 0.35 + rand() * 0.65;
    x.save(); x.translate(128 + Math.cos(a) * d, 128 + Math.sin(a) * d); x.rotate(rand() * 6.283);
    x.fillStyle = `rgb(${v * 255 | 0},${v * 255 | 0},${v * 255 | 0})`;
    x.beginPath(); x.ellipse(0, 0, 4 + rand() * 6, 2 + rand() * 2.6, 0, 0, 6.283); x.fill(); x.restore();
  }
  return canvasTexture(c, 1);
}

/* ---------- luz y color compartidos ---------- */
const COMMON = /* glsl */`
precision highp float;
uniform sampler2D uNoise; uniform vec3 uSun; uniform float uTime; uniform float uDof; uniform vec3 uHaze;
#define SUNC vec3(3.35,3.02,2.5)
#define SKYC vec3(.40,.55,.80)
#define BOUNCE vec3(.075,.11,.035)
vec3 tone(vec3 c){ c*=.92; c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14); return pow(clamp(c,0.,1.),vec3(.4545)); }
float coc(float d){ return uDof*clamp(max((1.15-d)/.95, max(.10*smoothstep(8.,24.,d),.50*smoothstep(30.,46.,d))),0.,1.); }
vec3 haze(vec3 c,float d){ return mix(c,uHaze,(1.-exp(-max(d-34.,0.)*.0040))/(1.+max(cameraPosition.y-2.,0.)*.25)); }
float cloudShade(vec2 p){ float n=texture2D(uNoise,p/210.+vec2(uTime*.0011,uTime*.0006)).r; return mix(.58,1.,smoothstep(.36,.52,n)); }
`;

const SHADOW = /* glsl */`
uniform vec3 uBall;
const vec2 HALF=vec2(${(W / 2).toFixed(1)},${(L / 2).toFixed(1)});
float raySeg(vec3 p,vec3 a,vec3 b){ /* distancia entre el rayo al sol y un poste */
  vec3 u=uSun, v=b-a, w=p-a; float B=dot(u,v), C=dot(v,v), D=dot(u,w), E=dot(v,w), den=C-B*B;
  float t=clamp((E-B*D)/max(den,1e-4),0.,1.), s=max(B*t-D,0.); return length(w+u*s-v*t)-.0*s;
}
float shadowAt(vec3 p){
  float s=1.;
  vec3 c=uBall-p; float t=dot(c,uSun);
  if(dot(c,c)<4.){ float d=length(c-uSun*t); s*=mix(1.,smoothstep(.086,.128,d),step(-.03,t)); }
  float z=abs(p.z);
  if(z>20.&&z<46.){
    float sg=sign(p.z), gz=sg*HALF.y; float d=1e3;
    vec3 A=vec3(-${(GOAL_W / 2).toFixed(1)},0.,gz),B=vec3(-${(GOAL_W / 2).toFixed(1)},${GOAL_H.toFixed(2)},gz),C=vec3(${(GOAL_W / 2).toFixed(1)},${GOAL_H.toFixed(2)},gz),D=vec3(${(GOAL_W / 2).toFixed(1)},0.,gz);
    d=min(raySeg(p,A,B),min(raySeg(p,B,C),raySeg(p,C,D)));
    s*=mix(.34,1.,smoothstep(.035,.105,d));
    /* sombra tenue de la red */
    float tt=(gz-p.z)/uSun.z; vec3 h=p+uSun*tt;
    float dz=(gz+sg*1.5-p.z)/uSun.z; vec3 h2=p+uSun*dz;
    float n=step(0.,dz)*step(abs(h2.x),${(GOAL_W / 2).toFixed(1)})*step(h2.y,1.5);
    s*=1.-.16*n;
  }
  /* torres de luz */
  vec2 q=abs(p.xz);
  if(q.x>6.){ float sx=sign(p.x);
    for(int i=0;i<2;i++){ float zz=i==0?-17.:17.;
      float d=raySeg(p,vec3(sx*21.5,0.,zz),vec3(sx*21.5,11.,zz)); s*=mix(.45,1.,smoothstep(.06,.24,d));
      d=raySeg(p,vec3(-21.5,0.,zz),vec3(-21.5,11.,zz)); s*=mix(.45,1.,smoothstep(.06,.24,d)); }
  }
  return s;
}
`;

const PITCH = /* glsl */`
uniform sampler2D uCrest; uniform float uCrestOn; uniform vec2 uCrestRot;
float seg(float a,float w,float f){ return 1.-smoothstep(w-f*.6,w+f*.6,abs(a)); }
float box(vec2 p,vec2 c,vec2 h,float w,float f){ vec2 d=abs(p-c)-h; float o=max(d.x,d.y); return seg(o,w,f); }
float lines(vec2 p,float f){
  float w=.055, m=0.;
  m=max(m,box(p,vec2(0.),HALF,w,f));
  float inside=step(max(abs(p.x)-HALF.x,abs(p.y)-HALF.y),0.);
  m=max(m,seg(p.y,w,f)*inside);
  float r=length(p);
  m=max(m,seg(r-${R.toFixed(2)},w,f));
  vec2 q=vec2(p.x,abs(p.y));
  m=max(m,box(q,vec2(0.,HALF.y-4.5),vec2(9.5,4.5),w,f));
  m=max(m,box(q,vec2(0.,HALF.y-1.8),vec2(4.8,1.8),w,f));
  float sp=length(q-vec2(0.,HALF.y-7.2));
  m=max(m,1.-smoothstep(.13-f*.5,.13+f*.5,sp));
  m=max(m,seg(sp-4.4,w,f)*step(q.y,HALF.y-9.));
  vec2 k=abs(p)-HALF; m=max(m,seg(length(k)-.8,w,f)*inside);
  return m;
}
/* Color del pasto en un punto: franjas de poda, manchas, desgaste, cal y logo pintado. */
vec3 turf(vec2 p,float f,out float paint){
  vec4 a=texture2D(uNoise,p/61.), b=texture2D(uNoise,p/17.3+.37), c=texture2D(uNoise,p/4.1+.11), d=texture2D(uNoise,p/1.13);
  vec2 o=abs(p)-HALF; float out_=max(o.x,o.y);
  float field=1.-smoothstep(1.4,2.2,out_+(c.r-.5)*.5);
  float band=sin(p.y*3.14159/4.8333); band=smoothstep(-.16,.16,band+(c.g-.5)*.16);
  vec3 lo=vec3(.058,.122,.024), hi=vec3(.104,.190,.041);
  vec3 g=mix(lo,hi,mix(.45,band,field*.92));
  vec4 e=texture2D(uNoise,mat2(.8,.6,-.6,.8)*p/37.7+.53), k=texture2D(uNoise,mat2(.6,-.8,.8,.6)*p/9.1);
  float pass=smoothstep(.0,.35,abs(fract(p.y/.8055)-.5)); /* huella de la podadora */
  g*=mix(.86,1.12,a.r)*mix(.90,1.10,e.g)*mix(.86,1.13,k.b)*mix(.80,1.2,c.b)*mix(.55,1.45,d.a)*mix(.74,1.26,d.b)*mix(.955,1.,pass);
  g.r*=mix(.90,1.14,e.r);
  g=mix(g,vec3(.205,.205,.062)*mix(.7,1.2,d.b),smoothstep(.55,1.,e.r*.5+k.r*.3+c.b*.2)*.42*mix(.4,1.,d.b));
  float wear=exp(-dot(vec2(p.x/3.,(abs(p.y)-HALF.y+1.1)/1.7),vec2(p.x/3.,(abs(p.y)-HALF.y+1.1)/1.7)))*.95;
  wear=smoothstep(.34,.95,wear+(b.b-.5)*.5+(c.r-.5)*.5)*.72;
  vec3 dirt=vec3(.255,.185,.105)*mix(.75,1.2,d.b)*mix(.8,1.15,c.b);
  g=mix(g,dirt,wear*field);
  /* afuera de la cancha: pasto sin podar, andador de tierra y monte seco */
  vec3 rough=vec3(.105,.150,.042)*mix(.62,1.4,b.g)*mix(.6,1.4,c.b)*mix(.7,1.3,d.a);
  rough=mix(rough,vec3(.24,.205,.105)*mix(.7,1.25,c.b),smoothstep(.45,.8,b.r+.12));
  float path=smoothstep(3.6,4.,out_+(b.b-.5)*.5)*(1.-smoothstep(6.3,6.9,out_+(b.r-.5)*.7));
  rough=mix(rough,vec3(.335,.27,.185)*mix(.82,1.12,c.b)*mix(.86,1.1,d.a),path*.92);
  g=mix(rough,g,field);
  paint=lines(p,f)*mix(.72,.97,smoothstep(.2,.65,d.a+c.b*.4));
  g=mix(g,vec3(.66,.69,.63)*mix(.80,1.1,d.a),paint*.86);
  if(uCrestOn>.5){
    vec2 uv=vec2(p.x*uCrestRot.x+p.y*uCrestRot.y,-(p.y*uCrestRot.x-p.x*uCrestRot.y))/${CREST.toFixed(1)}+.5;
    vec2 gx=dFdx(uv), gy=dFdy(uv);
    if(uv.x>0.&&uv.x<1.&&uv.y>0.&&uv.y<1.){
      vec4 t=textureGrad(uCrest,uv,gx,gy); float al=t.a*mix(.84,1.,smoothstep(.12,.5,d.a));
      vec3 col=pow(t.rgb/max(t.a,.001),vec3(2.2))*.72*mix(.62,1.24,d.a)*mix(.78,1.16,d.b)*mix(.86,1.1,c.b)+.012;
      g=mix(g,col,al*mix(.80,.96,c.b)); paint=max(paint,al);
    }
  }
  return g;
}
`;

const GROUND_VS = /* glsl */`varying vec3 vP; varying float vD; void main(){ vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; vec4 v=viewMatrix*w; vD=-v.z; gl_Position=projectionMatrix*v; }`;
const GROUND_FS = COMMON + SHADOW + PITCH + /* glsl */`
uniform float uBlades; uniform vec3 uTree[16];
varying vec3 vP; varying float vD;
void main(){
  float f=length(fwidth(vP.xz)); float paint; vec3 a=turf(vP.xz,f,paint);
  float d=length(vP-cameraPosition); vec3 V=(cameraPosition-vP)/d;
  float s=shadowAt(vP)*cloudShade(vP.xz);
  for(int i=0;i<16;i++){ vec3 T=uTree[i]; vec3 c=vec3(T.x,T.z*1.15,T.y)-vP; float t=dot(c,uSun); float q=length(c-uSun*t)/T.z; q+=(texture2D(uNoise,vP.xz/3.1).b-.5)*.55; s*=mix(1.,smoothstep(.72,1.02,q),.72*step(0.,t)); }
  float ao=1.; float bd=length(vP.xz-uBall.xz); ao=mix(.30,1.,smoothstep(.02,.17,bd));
  /* a ras de suelo se ven las puntas encendidas a contraluz */
  float graze=pow(1.-clamp(V.y,0.,1.),5.); float back=pow(max(dot(-V,uSun),0.),2.);
  vec4 n1=texture2D(uNoise,vP.xz/2.3), n2=texture2D(uNoise,vP.xz/.61);
  float tuft=mix(1.,mix(.52,1.42,n1.b*.5+n2.a*.5),graze*.9); float close=1.-smoothstep(1.5,7.,d); vec4 n3=texture2D(uNoise,vP.xz/.19); tuft*=mix(1.,mix(.45,1.5,n3.b*.4+n3.a*.6),close);
  vec3 col=a*(SUNC*uSun.y*s*(1.+graze*.55)+SKYC*.78*ao)*tuft;
  col+=a*vec3(1.4,1.6,.6)*back*graze*s*1.1*(1.-paint);
  float near=1.-smoothstep(5.,12.,d); col*=mix(1.,.52,near*uBlades);
  gl_FragColor=vec4(tone(haze(col,d)),coc(d));
}`;

/* ---------- hojas de pasto, una por una ---------- */
const BLADE_VS = COMMON + SHADOW + /* glsl */`
attribute vec4 aA; attribute vec4 aB; uniform float uGrow; varying vec3 vC; varying float vCoc;
void main(){
  float h=position.y; vec3 root=vec3(aA.x,0.,aA.y); float r=distance(root,cameraPosition);
  float hgt=aA.w*uGrow, wd=aB.x*mix(1.,.10,h*h);
  float ca=cos(aA.z), sa=sin(aA.z); vec3 side=vec3(ca,0.,sa), fwd=vec3(-sa,0.,ca);
  float gust=texture2D(uNoise,root.xz/9.+vec2(uTime*.035,uTime*.02)).r-.5;
  float bend=aB.y+gust*.75+sin(uTime*2.1+aA.x*9.+aA.y*7.)*.045;
  vec3 p=root+side*position.x*wd+fwd*bend*h*h*hgt+vec3(gust*.4,0.,gust*.2)*h*h*hgt;
  p.y+=h*hgt*(1.-.28*bend*bend*h);
  /* el balón aplasta el pasto que toca */
  vec3 bc=p-uBall; float bl=length(bc); if(bl<.114){ p=uBall+bc/bl*.114; }
  vec3 N=normalize(cross(side,vec3(0.,1.,0.)*(1.-.5*bend*h)+fwd*2.*bend*h));
  vec3 V=normalize(cameraPosition-p); if(dot(N,V)<0.) N=-N; N=normalize(N+side*position.x*.7);
  float paint; 
  vec4 b=texture2D(uNoise,root.xz/17.3+.37), c=texture2D(uNoise,root.xz/2.7);
  float band=smoothstep(-.16,.16,sin(root.z*3.14159/4.8333));
  vec3 g=mix(vec3(.050,.116,.021),vec3(.082,.166,.034),band*.6+.2);
  g*=mix(.80,1.22,b.g)*mix(.72,1.3,c.b)*mix(.70,1.34,aB.z);
  g=mix(g,vec3(.27,.255,.085),step(.93,aB.w)*.75+smoothstep(.6,.9,b.r)*.18);
  float lam=max(dot(N,uSun),0.), tr=max(dot(-N,uSun),0.);
  float sh=shadowAt(p+vec3(0.,.004,0.))*cloudShade(root.xz);
  float ao=mix(.16,1.,smoothstep(0.,.85,h)); float bd=length(root.xz-uBall.xz); ao*=mix(.42,1.,smoothstep(.05,.2,bd));
  vec3 H=normalize(V+uSun); float sp=pow(max(dot(N,H),0.),26.)*.20*h;
  vec3 col=g*(SUNC*(lam*.80+.24)*sh*ao+SKYC*.80*ao+BOUNCE);
  col+=g*vec3(1.55,1.7,.62)*tr*SUNC*.30*sh*mix(.35,1.,h);
  col+=SUNC*sp*sh*.5;
  vC=tone(haze(col,r)); vCoc=coc(r);
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}`;
const BLADE_FS = /* glsl */`precision highp float; varying vec3 vC; varying float vCoc; void main(){ gl_FragColor=vec4(vC,vCoc); }`;

function bladeGeometry(count, spread) {
  const g = new THREE.InstancedBufferGeometry(), pos = [], idx = [], S = 4;
  for (let i = 0; i < S; i++) { const h = i / S; pos.push(-1, h, 0, 1, h, 0); }
  pos.push(0, 1, 0);
  for (let i = 0; i < S - 1; i++) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
  idx.push((S - 1) * 2, (S - 1) * 2 + 1, S * 2);
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  const a = new Float32Array(count * 4), b = new Float32Array(count * 4), rand = rng(99);
  const ox = BALL.x + 0.17, oz = BALL.z + 1.75, r0 = 0.34, r1 = 17;
  for (let i = 0; i < count; i++) {
    const r = r0 * Math.pow(r1 / r0, Math.pow(rand(), 0.94)), th = (rand() * 2 - 1) * spread;
    const lod = Math.max(1, r / 2.1), edge = (1 - ss(spread * 0.72, spread, Math.abs(th))) * (1 - ss(r1 * 0.6, r1, r));
    a[i * 4] = ox + Math.sin(th) * r; a[i * 4 + 1] = oz - Math.cos(th) * r; a[i * 4 + 2] = rand() * 6.283;
    a[i * 4 + 3] = (0.019 + rand() * 0.021) * (rand() > 0.965 ? 1.4 : 1) * (0.05 + 0.95 * edge);
    b[i * 4] = (0.0012 + rand() * 0.0013) * lod; b[i * 4 + 1] = (rand() - 0.3) * 1.1; b[i * 4 + 2] = rand(); b[i * 4 + 3] = rand();
  }
  g.setAttribute("aA", new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute("aB", new THREE.InstancedBufferAttribute(b, 4));
  g.instanceCount = count;
  return g;
}

/* ---------- balón: 12 pentágonos y 20 hexágonos con costura hundida ---------- */
const BALL_VS = /* glsl */`varying vec3 vO; varying vec3 vN; varying vec3 vP; varying float vD; void main(){ vO=normalize(position); vN=normalize(mat3(modelMatrix)*normal); vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; vec4 v=viewMatrix*w; vD=length(v.xyz); gl_Position=projectionMatrix*v; }`;
const BALL_FS = COMMON + /* glsl */`
uniform vec3 uPenta; uniform mat3 uRot; varying vec3 vO; varying vec3 vN; varying vec3 vP; varying float vD;
const float P=1.618034;
/* devuelve: distancia a la costura y si es pentágono */
vec2 panel(vec3 d){
  vec3 a=abs(d); float inv=1./sqrt(1.+P*P);
  float b1=-1.,b2=-1.,kind=0.;
  #define T(v,k) { float s=(v); if(s>b1){b2=b1;b1=s;kind=k;} else if(s>b2) b2=s; }
  float wp=1.0, wh=1.0263;
  vec3 I[12];
  I[0]=vec3(0.,1.,P);I[1]=vec3(0.,1.,-P);I[2]=vec3(0.,-1.,P);I[3]=vec3(0.,-1.,-P);
  I[4]=vec3(1.,P,0.);I[5]=vec3(1.,-P,0.);I[6]=vec3(-1.,P,0.);I[7]=vec3(-1.,-P,0.);
  I[8]=vec3(P,0.,1.);I[9]=vec3(P,0.,-1.);I[10]=vec3(-P,0.,1.);I[11]=vec3(-P,0.,-1.);
  for(int i=0;i<12;i++) T(dot(d,I[i])*inv*wp,1.)
  float c=1./sqrt(3.);
  for(int i=0;i<8;i++){ vec3 s=vec3((i&1)==0?1.:-1.,(i&2)==0?1.:-1.,(i&4)==0?1.:-1.); T(dot(d,s)*c*wh,0.) }
  float q=1./P; float n=1./sqrt(q*q+P*P);
  for(int i=0;i<4;i++){ float u=(i&1)==0?1.:-1., v=(i&2)==0?1.:-1.;
    T(dot(d,vec3(u*q,0.,v*P))*n*wh,0.) T(dot(d,vec3(u*P,v*q,0.))*n*wh,0.) T(dot(d,vec3(0.,u*P,v*q))*n*wh,0.) }
  return vec2(b1-b2,kind);
}
float hgt(vec3 d){ return smoothstep(0.,.034,panel(d).x); }
void main(){
  vec3 o=normalize(vO); vec2 p=panel(o);
  vec3 t=normalize(cross(o,abs(o.y)<.9?vec3(0.,1.,0.):vec3(1.,0.,0.))), b=cross(o,t); float e=.006;
  float h0=hgt(o); vec3 gr=t*(hgt(normalize(o+t*e))-h0)+b*(hgt(normalize(o+b*e))-h0);
  vec3 N=normalize(uRot*normalize(o-gr*.62));
  vec4 n=texture2D(uNoise,o.xy*1.7+o.z*.8), n2=texture2D(uNoise,o.yz*6.+o.x*3.);
  vec3 a=mix(vec3(.80,.80,.775),uPenta,p.y); a*=mix(.94,1.04,n2.a);
  a=mix(a,a*vec3(.70,.66,.50),smoothstep(.55,.95,n.r)*.42*(1.-p.y)+smoothstep(-.45,-.95,(uRot*o).y)*.45);
  float seam=smoothstep(.002,.017,p.x); a*=mix(.16,1.,seam);
  vec3 V=normalize(cameraPosition-vP), H=normalize(V+uSun);
  float cl=cloudShade(vP.xz); float lam=max(dot(N,uSun),0.); float up=N.y*.5+.5;
  vec3 col=a*(SUNC*lam*.62*cl+mix(vec3(.05,.085,.022)*2.,SKYC*1.05,smoothstep(.12,.95,up)));
  float occ=smoothstep(-1.,-.15,(vP.y-uBallY)/${BALL_R}); col*=mix(.22,1.,occ);
  float fr=pow(1.-max(dot(N,V),0.),5.); vec3 Rf=reflect(-V,N);
  col+=mix(vec3(.05,.09,.02),vec3(.62,.76,.95),smoothstep(-.1,.3,Rf.y))*(.035+.42*fr)*occ;
  col+=SUNC*(pow(max(dot(N,H),0.),70.)*.42+pow(max(dot(N,H),0.),12.)*.045)*cl*seam;
  gl_FragColor=vec4(tone(col),coc(vD));
}`.replace("varying vec3 vO;", "uniform float uBallY; varying vec3 vO;");

/* ---------- objetos sólidos: postes, torres, vallas ---------- */
const SOLID_VS = /* glsl */`
attribute vec3 color; varying vec3 vN; varying vec3 vP; varying vec3 vC; varying vec2 vUv; varying float vD;
void main(){ vC=color; vUv=uv; vN=normalize(mat3(modelMatrix)*normal); vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; vec4 v=viewMatrix*w; vD=length(v.xyz); gl_Position=projectionMatrix*v; }`;
const SOLID_FS = COMMON + /* glsl */`
uniform sampler2D uMap; uniform float uUseMap; varying vec3 vN; varying vec3 vP; varying vec3 vC; varying vec2 vUv; varying float vD;
void main(){
  vec3 N=normalize(vN); vec3 a=vC;
  if(uUseMap>.5&&abs(N.z)>.5){ vec4 t=texture2D(uMap,vUv); a=mix(a,pow(t.rgb/max(t.a,.001),vec3(2.2)),t.a); }
  a*=mix(.86,1.06,texture2D(uNoise,vP.xy*.7+vP.z*.3).b);
  vec3 V=normalize(cameraPosition-vP),H=normalize(V+uSun); float cl=cloudShade(vP.xz);
  vec3 col=a*(SUNC*max(dot(N,uSun),0.)*.72*cl+mix(vec3(.34,.38,.26),vec3(.66,.74,.86),N.y*.5+.5));
  col*=mix(.55,1.,smoothstep(0.,.35,vP.y)); col+=SUNC*pow(max(dot(N,H),0.),60.)*.16*cl;
  gl_FragColor=vec4(tone(haze(col,vD)),coc(vD));
}`;

/* ---------- red ---------- */
const NET_FS = COMMON + /* glsl */`
varying vec3 vP; varying vec2 vUv; varying float vD; 
float th(float u){ float f=fwidth(u), d=abs(fract(u)-.5); float w=.055; float s=1.-smoothstep(w,w+f,.5-d); return mix(s,w*2.6,clamp(f*1.3-.25,0.,1.)); }
void main(){ vec2 c=vUv/.13; float a=max(th(c.x+c.y),th(c.x-c.y)); a*=.55;
  vec3 col=vec3(.80)*(SUNC*.36*cloudShade(vP.xz)+SKYC*.9); gl_FragColor=vec4(tone(haze(col,vD)),a); }`;
const NET_VS = /* glsl */`varying vec3 vP; varying vec2 vUv; varying float vD; uniform float uTime; uniform sampler2D uNoise;
void main(){ vUv=uv; vec4 w=modelMatrix*vec4(position,1.); float n=texture2D(uNoise,uv*.11+vec2(uTime*.02,0.)).r-.5; w.z+=n*.22*color2(uv); vP=w.xyz; vec4 v=viewMatrix*w; vD=length(v.xyz); gl_Position=projectionMatrix*v; }`
  .replace("void main(){", "float color2(vec2 u){return 1.;} void main(){");

/* ---------- árboles ---------- */
const TREE_VS = /* glsl */`attribute vec3 aO; attribute vec4 aQ; attribute vec3 aN; varying vec2 vUv; varying vec3 vN; varying float vD; varying float vV; varying vec3 vP;
uniform float uTime; vec3 rot(vec4 q,vec3 v){ return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v); }
void main(){ vUv=uv; vN=aN; vV=fract(aO.x*7.13+aO.z*3.7); float s=.42+vV*.34; vec3 p=aO+rot(aQ,position*s); p.x+=sin(uTime*.9+aO.x+aO.y)*.03; vP=p; vec4 v=viewMatrix*vec4(p,1.); vD=length(v.xyz); gl_Position=projectionMatrix*v; }`;
const TREE_FS = COMMON + /* glsl */`uniform sampler2D uLeaf; varying vec2 vUv; varying vec3 vN; varying float vD; varying float vV; varying vec3 vP;
void main(){ vec4 t=texture2D(uLeaf,vUv); if(t.a<.5) discard; float v=t.r/t.a;
  vec3 a=mix(vec3(.026,.056,.018),vec3(.070,.104,.032),vV*.7+.05)*mix(.45,1.45,v);
  float l=dot(vN,uSun); vec3 col=a*(SUNC*(max(l,0.)*.95+.05)+SKYC*mix(.25,.95,vN.y*.5+.5)); col+=a*vec3(1.4,1.5,.4)*max(-l,0.)*.35;
  gl_FragColor=vec4(tone(haze(col,vD)),coc(vD)); }`;

/* ---------- cielo, cerros y nubes ---------- */
const SKY_VS = /* glsl */`varying vec3 vR; void main(){ vR=position; vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.); gl_Position=p.xyww; }`;
const SKY_FS = COMMON + /* glsl */`
varying vec3 vR; uniform vec3 uClear;
float fb(vec2 p){ return texture2D(uNoise,p).r*.62+texture2D(uNoise,p*2.7+.3).g*.26+texture2D(uNoise,p*7.1+.7).r*.12; }
void main(){
  vec3 d=normalize(vR); float y=max(d.y,0.);
  vec3 c=mix(vec3(.60,.745,.90),vec3(.115,.285,.66),pow(smoothstep(0.,.62,y),.62)); c=mix(c,vec3(.045,.14,.42),smoothstep(.45,1.,y));
  float sd=max(dot(d,uSun),0.); c+=vec3(1.,.82,.52)*(pow(sd,7.)*.24+pow(sd,60.)*.4);
  c=mix(c,vec3(.86,.86,.84),exp(-y*17.)*.55);
  /* cúmulos: base plana, copa iluminada */
  vec2 p=d.xz/(y+.16)*.105+vec2(uTime*.00075,uTime*.0003);
  float n=fb(p), ns=fb(p+normalize(uSun.xz)*.012);
  float keep=1.-.62*smoothstep(.90,.99,dot(d,uClear));
  float cov=smoothstep(.49,.63,n-.20*(1.-keep)/.62), dens=smoothstep(.52,.82,n);
  float lit=clamp(.80+(n-ns)*4.2-dens*.30,0.,1.25);
  vec3 cc=mix(vec3(.50,.565,.67),vec3(1.05,1.02,.97),lit); cc+=vec3(.5,.38,.2)*pow(sd,5.)*.6;
  float wisps=smoothstep(.42,.9,texture2D(uNoise,p*vec2(.55,1.9)+.21).g)*.20;
  c=mix(c,vec3(.93,.95,.98),wisps*smoothstep(.05,.3,y)*keep);
  c=mix(c,cc,cov*smoothstep(.015,.12,y)*.95);
  /* cerros a lo lejos */
  float az=atan(d.x,-d.z); float h1=.052+.055*(texture2D(uNoise,vec2(az*.21,.13)).r)+.010*texture2D(uNoise,vec2(az*1.7,.6)).g;
  float h2=.022+.042*texture2D(uNoise,vec2(az*.33+.4,.71)).g+.006*texture2D(uNoise,vec2(az*2.9,.2)).r;
  float w=fwidth(d.y)*1.2;
  vec3 m1=mix(vec3(.40,.50,.62),vec3(.55,.62,.70),smoothstep(h1,0.,d.y)); c=mix(c,m1,smoothstep(h1+w,h1-w,d.y));
  float rg=texture2D(uNoise,vec2(az*2.2,d.y*9.)).b; vec3 m2=mix(vec3(.27,.34,.30),vec3(.42,.46,.40),rg*.7+smoothstep(h2,0.,d.y)*.4); c=mix(c,m2,smoothstep(h2+w,h2-w,d.y));
  c=mix(c,uHaze,smoothstep(.012,-.02,d.y));
  gl_FragColor=vec4(tone(c),0.);
}`;

/* ---------- escudo y nombre en el cielo ---------- */
const LOCK_FS = COMMON + /* glsl */`uniform sampler2D uMap; uniform float uA; varying vec2 vUv; varying vec3 vP; varying float vD;
void main(){ vec4 t=texture2D(uMap,vUv); vec3 c=t.rgb/max(t.a,.001); c=mix(c,vec3(.80,.88,.97),.05); gl_FragColor=vec4(c,t.a*uA); }`;
const PLAIN_VS = /* glsl */`varying vec2 vUv; varying vec3 vP; varying float vD; void main(){ vUv=uv; vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; vec4 v=viewMatrix*w; vD=length(v.xyz); gl_Position=projectionMatrix*v; }`;

/* ---------- acabado de lente ---------- */
const POST_FS = /* glsl */`precision highp float; uniform sampler2D uTex; uniform vec2 uRes; uniform float uTime; uniform float uDof; uniform float uMaxR; varying vec2 vUv;
float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
void main(){
  vec4 c=texture2D(uTex,vUv); vec3 s=c.rgb; float w=1.;
  if(uDof>.01){ float a=h(gl_FragCoord.xy)*6.283; float mx=c.a;
    for(int i=0;i<4;i++){ float t=float(i)*1.5708; mx=max(mx,texture2D(uTex,vUv+vec2(cos(t),sin(t))*uMaxR*.6/uRes).a); }
    if(mx>.02) for(int i=0;i<20;i++){ float r=sqrt((float(i)+.5)/20.)*mx*uMaxR; a+=2.39996; vec4 q=texture2D(uTex,vUv+vec2(cos(a),sin(a))*r/uRes); float k=smoothstep(r-1.5,r+1.5,max(q.a,min(c.a,q.a+.1))*uMaxR); s+=q.rgb*k; w+=k; } }
  s/=w; vec2 v=vUv-.5; s*=1.-dot(v,v)*.34; s+=(h(gl_FragCoord.xy+fract(uTime))-.5)*.016;
  s=mix(vec3(dot(s,vec3(.3,.59,.11))),s,1.06); gl_FragColor=vec4(s,1.);
}`;

/* ---------- geometrías auxiliares ---------- */
function merge(parts) {
  const pos = [], nor = [], uv = [], col = [], idx = []; let base = 0;
  for (const [g, c] of parts) {
    const p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv;
    for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i)); uv.push(u.getX(i), u.getY(i)); col.push(c[0], c[1], c[2]); }
    for (let i = 0; i < g.index.count; i++) idx.push(g.index.getX(i) + base);
    base += p.count; g.dispose();
  }
  const o = new THREE.BufferGeometry();
  o.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); o.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  o.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); o.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); o.setIndex(idx);
  return o;
}
function tube(a, b, r, sides = 14) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), len = d.length();
  const g = new THREE.CylinderGeometry(r, r, len, sides, 1);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
  g.translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2);
  return g;
}
function box(w, h, d, x, y, z) { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); return g; }
function netPatch(a, b, c, d, nu, nv) { // esquinas: a-b arriba, d-c abajo
  const pos = [], uv = [], idx = [], P = (u, v) => [0, 1, 2].map((k) => (a[k] * (1 - u) + b[k] * u) * (1 - v) + (d[k] * (1 - u) + c[k] * u) * v);
  const lu = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), lv = Math.hypot(d[0] - a[0], d[1] - a[1], d[2] - a[2]);
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu, v = j / nv; pos.push(...P(u, v)); uv.push(u * lu, v * lv); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const k = j * (nu + 1) + i; idx.push(k, k + 1, k + nu + 1, k + 1, k + nu + 2, k + nu + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g;
}

const lin = (hex) => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;

/* ============================================================
   crearEscena(contenedor, { crest, lockup, board, colors, quality })
   crest  : canvas cuadrado con el escudo (se pinta en el círculo central)
   lockup : canvas con escudo y nombre (se ve en el cielo)
   board  : canvas largo con el nombre (vallas detrás de la portería)
   ============================================================ */
export function crearEscena(host, opt) {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const cores = navigator.hardwareConcurrency || 4, mem = navigator.deviceMemory || 4;
  let q = opt.quality || (cores >= 8 && mem >= 6 ? 2 : cores >= 6 ? 1.5 : 1);
  const renderer = new THREE.WebGLRenderer({ antialias: false, alpha: false, powerPreference: "high-performance", preserveDrawingBuffer: false });
  if (!renderer.capabilities.isWebGL2) { renderer.dispose(); throw new Error("sin WebGL2"); }
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.toneMapping = THREE.NoToneMapping; renderer.autoClear = true;
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const cv = renderer.domElement; cv.className = "escena-lienzo"; cv.setAttribute("aria-hidden", "true"); host.appendChild(cv);

  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(40, 1, 0.08, 900);
  camera.rotation.order = "YXZ";
  const noise = noiseTexture(512, aniso);
  const rand = rng(5);
  const trees = Array.from({ length: 16 }, (_, i) => {
    const back = i < 10; const r = (2.1 + rand() * 1.5) * (i > 3 && i < 8 ? 0.8 : 1);
    if (i > 13) return new THREE.Vector3(i === 14 ? -11 : 12.2, L / 2 + (i === 14 ? 13 : 9.8), 2.5);
    return back ? new THREE.Vector3(-29 + i * 6.3 + rand() * 2.4, -(L / 2) - 15 - rand() * 7, r) : new THREE.Vector3((i % 2 ? 1 : -1) * (27.5 + rand() * 6), -14 + (i - 10) * 10 + rand() * 5, r);
  });
  const U = {
    uNoise: { value: noise }, uSun: { value: SUN }, uTime: { value: 0 }, uDof: { value: 0 }, uHaze: { value: new THREE.Vector3(0.66, 0.76, 0.86) },
    uCrest: { value: canvasTexture(opt.crest, aniso) }, uCrestOn: { value: 1 }, uCrestRot: { value: new THREE.Vector2(1, 0) }, uBall: { value: BALL }, uBallY: { value: BALL.y }, uBlades: { value: 0 }, uGrow: { value: 0 },
    uTree: { value: trees },
  };
  const mat = (vs, fs, extra = {}, props = {}) => new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: fs, uniforms: { ...U, ...extra }, ...props });
  const keepA = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400).rotateX(-Math.PI / 2), mat(GROUND_VS, GROUND_FS)); scene.add(ground);
  const sky = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 20), mat(SKY_VS, SKY_FS, { uClear: { value: new THREE.Vector3(0, 0.3, -1).normalize() } }, { side: THREE.BackSide, depthWrite: false }));
  sky.frustumCulled = false; sky.renderOrder = -1; scene.add(sky);

  /* balón */
  const ballRot = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0.55, 0.5, -0.3));
  const penta = new THREE.Color(opt.colors.primary).multiplyScalar(0.32).lerp(new THREE.Color(0.012, 0.013, 0.014), 0.55);
  const ball = new THREE.Mesh(new THREE.SphereGeometry(BALL_R, 64, 48), mat(BALL_VS, BALL_FS, { uPenta: { value: new THREE.Vector3(penta.r, penta.g, penta.b) }, uRot: { value: new THREE.Matrix3().setFromMatrix4(ballRot) } }));
  ball.setRotationFromMatrix(ballRot); ball.position.copy(BALL); scene.add(ball);

  /* porterías, torres y vallas */
  const white = [0.80, 0.81, 0.80], steel = [0.30, 0.32, 0.33], parts = [], x = GOAL_W / 2;
  const nets = [];
  for (const s of [-1, 1]) {
    const z = s * L / 2, b = z + s * 1.7, t = z + s * 0.75;
    parts.push([tube([-x, 0, z], [-x, GOAL_H, z], 0.055), white], [tube([x, 0, z], [x, GOAL_H, z], 0.055), white], [tube([-x - 0.055, GOAL_H, z], [x + 0.055, GOAL_H, z], 0.055), white]);
    for (const k of [-x, x]) parts.push([tube([k, GOAL_H, z], [k, GOAL_H - 0.04, t], 0.022, 8), white], [tube([k, GOAL_H - 0.04, t], [k, 0.03, b], 0.022, 8), white], [tube([k, 0.03, z], [k, 0.03, b], 0.022, 8), white]);
    parts.push([tube([-x, 0.03, b], [x, 0.03, b], 0.022, 8), white]);
    const T = GOAL_H - 0.03;
    nets.push(netPatch([-x, T, t], [x, T, t], [x, 0.02, b], [-x, 0.02, b], 28, 12), netPatch([-x, GOAL_H, z], [x, GOAL_H, z], [x, T, t], [-x, T, t], 20, 4));
    for (const k of [-x, x]) nets.push(netPatch([k, GOAL_H, z], [k, T, t], [k, 0.02, b], [k, 0.02, z], 5, 10));
  }
  for (const sx of [-1, 1]) for (const z of [-17, 17]) {
    parts.push([tube([sx * 21.5, 0, z], [sx * 21.5, 11, z], 0.11, 10), steel]);
    parts.push([box(0.3, 1.2, 2.6, sx * 21.4, 11.3, z), [0.16, 0.17, 0.18]]);
    for (let i = 0; i < 6; i++) parts.push([box(0.12, 0.42, 0.62, sx * 21.18, 11.02 + (i % 2) * 0.56, z - 0.8 + Math.floor(i / 2) * 0.8), [0.92, 0.92, 0.86]]);
  }
  /* gradas y bancas a los costados */
  for (let r = 0; r < 4; r++) for (const z of [-7, 7]) parts.push([box(0.55, 0.12, 11, 20.2 + r * 0.7, 0.45 + r * 0.38, z), [0.30, 0.31, 0.31]], [box(0.08, 0.4 + r * 0.38, 11, 20.45 + r * 0.7, (0.4 + r * 0.38) / 2, z), [0.18, 0.2, 0.21]]);
  for (const z of [-7.5, 7.5]) parts.push([box(0.5, 0.08, 5, -19.2, 0.46, z), [0.55, 0.57, 0.58]], [box(1.5, 0.07, 5.6, -19.5, 2.15, z), lin(opt.colors.primary).map((v) => v * 0.5 + 0.01)], [box(0.07, 2.1, 5.6, -20.2, 1.05, z), [0.4, 0.43, 0.45]]);
  const solid = new THREE.Mesh(merge(parts), mat(SOLID_VS, SOLID_FS, { uMap: { value: null }, uUseMap: { value: 0 } })); scene.add(solid);
  const bp = [], prim = lin(opt.colors.primary).map((v) => v * 0.55 + 0.004);
  for (const s of [-1, 1]) for (let i = -2; i <= 2; i++) bp.push([box(5.9, 0.86, 0.1, i * 6, 0.47, s * (L / 2 + 3)), prim]);
  const boardTex = canvasTexture(opt.board, aniso);
  const boards = new THREE.Mesh(merge(bp), mat(SOLID_VS, SOLID_FS, { uMap: { value: boardTex }, uUseMap: { value: 1 } })); scene.add(boards);
  const netMat = mat(NET_VS, NET_FS, {}, { ...keepA, side: THREE.DoubleSide });
  nets.forEach((g) => { const m = new THREE.Mesh(g, netMat); m.renderOrder = 5; scene.add(m); });

  /* árboles */
  {
    const per = 620, n = trees.length * per, g = new THREE.InstancedBufferGeometry(), base = new THREE.PlaneGeometry(1, 1);
    g.setAttribute("position", base.attributes.position); g.setAttribute("uv", base.attributes.uv); g.setIndex(base.index);
    const o = new Float32Array(n * 3), qn = new Float32Array(n * 4), nn = new Float32Array(n * 3), v = new THREE.Vector3(), qt = new THREE.Quaternion(), e = new THREE.Euler();
    trees.forEach((t, k) => { for (let i = 0; i < per; i++) {
      const j = k * per + i; v.set(rand() * 2 - 1, rand() * 2 - 1, rand() * 2 - 1).normalize(); const lump = 0.80 + 0.20 * Math.sin(v.x * 4 + k) * Math.cos(v.z * 5 + k * 2);
      const rr = t.z * (0.45 + 0.55 * Math.sqrt(rand())) * lump; o[j * 3] = t.x + v.x * rr; o[j * 3 + 1] = t.z * 1.2 + v.y * rr * 1.02 + 0.3; o[j * 3 + 2] = t.y + v.z * rr;
      nn[j * 3] = v.x; nn[j * 3 + 1] = v.y; nn[j * 3 + 2] = v.z;
      e.set(rand() * 6.28, rand() * 6.28, rand() * 6.28); qt.setFromEuler(e); qn[j * 4] = qt.x; qn[j * 4 + 1] = qt.y; qn[j * 4 + 2] = qt.z; qn[j * 4 + 3] = qt.w; } });
    g.setAttribute("aO", new THREE.InstancedBufferAttribute(o, 3)); g.setAttribute("aQ", new THREE.InstancedBufferAttribute(qn, 4)); g.setAttribute("aN", new THREE.InstancedBufferAttribute(nn, 3)); g.instanceCount = n;
    const m = new THREE.Mesh(g, mat(TREE_VS, TREE_FS, { uLeaf: { value: leafTexture() } }, { side: THREE.DoubleSide })); m.frustumCulled = false; scene.add(m);
    const tr = trees.map((t) => [tube([t.x, 0, t.y], [t.x, t.z * 1.1, t.y], 0.16, 7), [0.12, 0.09, 0.06]]);
    scene.add(new THREE.Mesh(merge(tr), solid.material));
  }

  /* escudo y nombre en el cielo */
  const lockTex = canvasTexture(opt.lockup, aniso), lockMat = mat(PLAIN_VS, LOCK_FS, { uMap: { value: lockTex }, uA: { value: 0 } }, { ...keepA });
  const lock = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), lockMat); lock.renderOrder = 4; scene.add(lock);

  /* pasto */
  let grass = null;
  const grassMat = mat(BLADE_VS, BLADE_FS, {}, { side: THREE.DoubleSide });
  function buildGrass() {
    if (grass) { scene.remove(grass); grass.geometry.dispose(); }
    const wide = camera.aspect > 0.8; const n = Math.round((q >= 2 ? 74000 : q >= 1.5 ? 52000 : 34000) * (wide ? 1.45 : 1));
    grass = new THREE.Mesh(bladeGeometry(n, wide ? 0.92 : 0.56), grassMat); grass.frustumCulled = false; scene.add(grass);
  }

  /* lente */
  const pScene = new THREE.Scene(), pCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const pMat = new THREE.ShaderMaterial({ vertexShader: "varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }", fragmentShader: POST_FS, depthTest: false, depthWrite: false,
    uniforms: { uTex: { value: null }, uRes: { value: new THREE.Vector2(1, 1) }, uTime: U.uTime, uDof: U.uDof, uMaxR: { value: 14 } } });
  pScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), pMat));
  let rt = null;

  /* ---------- tomas ---------- */
  const A = { pos: new THREE.Vector3(), yaw: 0, pitch: 0, fov: 32 }, G = { pos: new THREE.Vector3(), yaw: 0, pitch: 0, fov: 50 };
  let dpr = Math.min(window.devicePixelRatio || 1, q >= 2 ? 2 : q >= 1.5 ? 1.6 : 1.25), wide = null, w = 0, h = 0;
  function frame() {
    const asp = camera.aspect, land = asp > 1.05;
    // aérea: la cancha cabe a lo ancho en el celular; acostada en computadora
    const tan = Math.tan(A.fov / 2 * DEG), tilt = 11 * DEG;
    const H = land ? Math.max((L + 5) / (2 * tan * asp), (W + 8) / (2 * tan)) : Math.max((W + 2.6) / (2 * tan * asp), (L * 0.72) / (2 * tan));
    A.yaw = land ? -Math.PI / 2 : 0; U.uCrestRot.value.set(land ? 0 : 1, land ? 1 : 0); A.pitch = -Math.PI / 2 + tilt;
    const shift = land ? 0.02 : opt.aerialShift ?? 0.055; // sube el centro para dejar lugar al texto
    const back = Math.tan(tilt) * H + shift * 2 * tan * H;
    A.pos.set(land ? -back : 0, H, land ? 0 : back);
    // al ras: balón a la izquierda, portería a la derecha, según el ancho de pantalla
    G.fov = land ? 40 : 50; const tv = Math.tan(G.fov / 2 * DEG), th = tv * asp;
    const bx = land ? -0.46 : -0.44, gx = land ? 0.40 : 0.31, dist = land ? 1.55 : 1.62, hC = land ? 0.27 : 0.285;
    const ab = Math.atan(bx * th), ag = Math.atan(gx * th); let cx = BALL.x + 0.3; const cz = BALL.z + dist;
    for (let i = 0; i < 24; i++) { const wb = Math.atan2(BALL.x - cx, dist), wg = Math.atan2(0 - cx, cz + L / 2); cx += ((ag - ab) - (wg - wb)) * dist * 0.8; }
    const wg = Math.atan2(-cx, cz + L / 2); G.yaw = -(wg - ag);
    G.pos.set(cx, hC, cz); G.pitch = (land ? 6.2 : 7.6) * DEG;
    // escudo arriba y detrás de la portería
    const D = 120, up = land ? 0.44 : 0.40, sx = land ? 0.40 : 0.0, size = land ? 0.45 : Math.min(0.62, 0.86 * asp);
    const e = new THREE.Euler(G.pitch, G.yaw, 0, "YXZ"), dir = new THREE.Vector3(sx * th, up * tv, -1).applyEuler(e);
    lock.position.copy(G.pos).addScaledVector(dir, D); lock.quaternion.setFromEuler(e); lock.scale.setScalar(size * 2 * tv * D);
    sky.material.uniforms.uClear.value.copy(dir).normalize();
  }
  function resize() {
    const nw = host.clientWidth, nh = host.clientHeight; if (!nw || !nh) return;
    w = nw; h = nh; renderer.setPixelRatio(dpr); renderer.setSize(w, h, false);
    camera.aspect = w / h; const pw = Math.round(w * dpr), ph = Math.round(h * dpr);
    if (rt) rt.dispose();
    rt = new THREE.WebGLRenderTarget(pw, ph, { samples: q >= 1.5 ? 4 : 2, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: true });
    pMat.uniforms.uTex.value = rt.texture; pMat.uniforms.uRes.value.set(pw, ph); pMat.uniforms.uMaxR.value = ph * 0.017;
    const wd = camera.aspect > 0.8; if (wd !== wide || !grass) { wide = wd; buildGrass(); }
    frame(); need = true;
  }

  /* ---------- cámara ---------- */
  let t = opt.start || 0, need = true, par = { x: 0, y: 0, tx: 0, ty: 0 };
  function place(time) {
    const e = t, low = ss(0.3, 1, e), y = A.pos.y * Math.pow(G.pos.y / A.pos.y, e);
    const k = ss(0.02, 0.60, e); const sway = reduced ? 0 : 1;
    camera.position.set(mix(A.pos.x, G.pos.x, k), y, mix(A.pos.z * (1 - ss(0, 0.6, e)), G.pos.z + 1.7 * (1 - ss(0.62, 1, e)), k));
    camera.rotation.set(mix(A.pitch, G.pitch, ss(0.42, 1, e)), mix(A.yaw, G.yaw, ss(0.08, 0.86, e)), 0);
    if (sway) {
      const a = 1 - low; camera.position.x += Math.sin(time * 0.17) * 0.9 * a + Math.sin(time * 0.4) * 0.004 * low; camera.position.z += Math.cos(time * 0.13) * 0.7 * a;
      camera.rotation.z = Math.sin(time * 0.11) * 0.008 * a;
    }
    camera.position.x += par.x * mix(2.2, 0.05, low); camera.position.y += -par.y * mix(0, 0.03, low); camera.rotation.y -= par.x * mix(0.004, 0.02, low); camera.rotation.x -= par.y * mix(0.006, 0.012, low);
    camera.fov = mix(A.fov, G.fov, ss(0.25, 0.95, e)); camera.updateProjectionMatrix();
    U.uGrow.value = ss(0.76, 0.96, e); U.uBlades.value = U.uGrow.value; grass.visible = U.uGrow.value > 0.01;
    U.uDof.value = ss(0.72, 1, e); lockMat.uniforms.uA.value = ss(0.66, 0.96, e); lock.visible = lockMat.uniforms.uA.value > 0.01;
  }
  function draw(time) {
    U.uTime.value = time; place(time);
    renderer.setRenderTarget(rt); renderer.render(scene, camera);
    renderer.setRenderTarget(null); renderer.render(pScene, pCam);
  }

  /* ---------- reloj, con ajuste a la potencia del celular ---------- */
  let raf = 0, on = false, last = 0, clock = 3, anim = null, slow = 0, seen = 0, still = reduced;
  function tick(now) {
    raf = 0; if (!on) return; const dt = Math.min(0.1, (now - last) / 1000);
    if (!anim && last && now - last < 30) { raf = requestAnimationFrame(tick); return; } // 30 cuadros en reposo
    if (last && !opt.quality) { seen++; const ms = now - last; if (seen > 6) slow = slow * 0.9 + ms * 0.1;
      if (seen > 26 && slow > (anim ? 42 : 60)) { seen = 0; slow = 0;
        if (dpr > 0.95) { dpr = Math.max(0.9, dpr * 0.76); if (q > 1) q = 1; resize(); if (!anim) buildGrass(); }
        else if (!anim) still = true; } }
    last = now; clock += dt; par.x += (par.tx - par.x) * 0.06; par.y += (par.ty - par.y) * 0.06;
    if (anim) { anim.p = Math.min(1, anim.p + dt / anim.dur); const p = anim.p, e = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2; t = mix(anim.from, anim.to, e); }
    draw(clock);
    if (anim && anim.p >= 1) { const a = anim; anim = null; a.done(); }
    if (still && !anim) { on = false; return; }
    raf = requestAnimationFrame(tick);
  }
  function run() { if (on || document.hidden || paused) return; on = true; last = 0; raf = requestAnimationFrame(tick); }
  function stop() { on = false; if (raf) cancelAnimationFrame(raf); raf = 0; }
  let paused = false;
  const onVis = () => (document.hidden ? stop() : run()); document.addEventListener("visibilitychange", onVis);
  const ro = new ResizeObserver(() => { const nw = host.clientWidth, nh = host.clientHeight; if (Math.abs(nw - w) < 2 && Math.abs(nh - h) < 2) return; resize(); draw(clock); }); ro.observe(host);
  const onMove = (e) => { const p = e.touches ? e.touches[0] : e; par.tx = (p.clientX / innerWidth - 0.5) * 2; par.ty = (p.clientY / innerHeight - 0.5) * 2; };
  if (!reduced) { addEventListener("pointermove", onMove, { passive: true }); addEventListener("touchmove", onMove, { passive: true }); }

  resize(); draw(clock); run();
  return {
    canvas: cv,
    get toma() { return t; },
    ir(to, animado = true) {
      if (anim) { const a = anim; anim = null; a.done(); }
      if (Math.abs(t - to) < 1e-3) return Promise.resolve();
      if (!animado || reduced || (still && dpr <= 0.95)) { // sin movimiento: cambio con fundido
        cv.style.opacity = "0"; return new Promise((ok) => setTimeout(() => { t = to; draw(clock); cv.style.opacity = "1"; run(); ok(); }, 260));
      }
      return new Promise((done) => { anim = { from: t, to, p: 0, dur: to > t ? 3.4 : 2.2, done }; paused = false; run(); });
    },
    pausar(v) { paused = v; v ? stop() : run(); },
    marca(o) { // cambia escudo, nombre y colores sin rehacer la escena
      U.uCrest.value.image = o.crest; U.uCrest.value.needsUpdate = true; lockTex.image = o.lockup; lockTex.needsUpdate = true; boardTex.image = o.board; boardTex.needsUpdate = true;
      draw(clock);
    },
    cerrar() {
      stop(); ro.disconnect(); document.removeEventListener("visibilitychange", onVis); removeEventListener("pointermove", onMove); removeEventListener("touchmove", onMove);
      scene.traverse((o) => { o.geometry?.dispose?.(); o.material?.dispose?.(); }); noise.dispose(); rt?.dispose(); renderer.dispose(); cv.remove();
    },
  };
}
