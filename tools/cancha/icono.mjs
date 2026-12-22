import {piezas,sombrear} from "/root/mi-liga-gpt/app/fase1/relieve.js"; import {writeFileSync,readFileSync} from "fs"; import {execFileSync as X} from "child_process";
const W=800,H=960,N=W*H,M={}; for(const [k,s] of Object.entries(piezas())){writeFileSync(`/tmp/esc/${k}.svg`,s); M[k]=Float32Array.from(X("python3",["/tmp/esc/ras.py",`/tmp/esc/${k}.svg`],{maxBuffer:1e8}),v=>v/255);}
X("python3",["-c",`
from PIL import Image,ImageDraw
K=3;i=Image.new('L',(800*K,960*K),0);d=ImageDraw.Draw(i);g=15*K
c=(400*K,480*K);R=205*K
d.line([(0,c[1]),(800*K,c[1])],fill=255,width=g);d.ellipse([c[0]-R,c[1]-R,c[0]+R,c[1]+R],outline=255,width=g)
d.rectangle([250*K,40*K,550*K,215*K],outline=255,width=g);d.rectangle([250*K,790*K,550*K,1000*K],outline=255,width=g)
open('/tmp/esc/ln.bin','wb').write(i.resize((800,960),Image.BOX).tobytes())`]);
const ln=Float32Array.from(readFileSync("/tmp/esc/ln.bin"),v=>v/255), l=new Float32Array(N), campo=new Float32Array(N*3); const L=v=>Math.pow(v/255,2.2);
for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=y*W+x;l[i]=ln[i]*M.campo[i];const f=Math.floor((y-480)/96)&1;const r=Math.hypot(x-330,y-300)/900,k=(1.25-r)*(f?1.12:.86);campo.set([L(28)*k,L(128)*k,L(58)*k],i*3);}
const oro=[.80,.50,.13],resta=(a,b)=>a.map((v,i)=>Math.max(0,v-b[i]));
const o=sombrear({W,H,silueta:M.silueta,balon:{x:400,y:480,r:128},capas:[{m:M.silueta,h:0,alto:6,bisel:6,tipo:"metal",c:oro},{m:resta(M.silueta,M.interior),h:0,alto:17,bisel:21,redondo:true,tipo:"metal",c:oro},{m:M.interior,h:5,alto:1,bisel:3,tipo:"esmalte",c:[.004,.022,.01]},{m:resta(M.filete,M.campo),h:5,alto:7,bisel:6,redondo:true,tipo:"metal",c:oro},{m:M.campo,h:4,alto:2,bisel:4,tipo:"esmalte",c:campo},{m:l,h:5,alto:5,bisel:5,redondo:true,tipo:"tinta",c:[.92,.93,.90]}]});
writeFileSync("/tmp/esc/i.rgba",o);
