import {piezas,escudoEnRelieve,letrasEnRelieve} from "/root/mi-liga-gpt/app/fase1/relieve.js"; import {writeFileSync,readFileSync} from "fs"; import {execFileSync as X} from "child_process";
const W=800,H=960,M={}; for(const [k,s] of Object.entries(piezas())){writeFileSync(`/tmp/esc/${k}.svg`,s); const b=X("python3",["/tmp/esc/ras.py",`/tmp/esc/${k}.svg`],{maxBuffer:1e8}); M[k]=Float32Array.from(b,v=>v/255);}
X("python3",["-c",`
from PIL import Image,ImageDraw,ImageFont
f=ImageFont.truetype('/tmp/esc/archivo.woff2',130); f.set_variation_by_axes([900,112])
i=Image.new('L',(800,960),0);d=ImageDraw.Draw(i);w=sum(d.textlength(c,font=f) for c in 'LC')+16;x=400-w/2
for c in 'LC': d.text((x,960*.236),c,font=f,fill=255,anchor='ls'); x+=d.textlength(c,font=f)+16
open('/tmp/esc/l.bin','wb').write(i.tobytes())
s=196;f=ImageFont.truetype('/tmp/esc/archivo.woff2',s); f.set_variation_by_axes([900,112]); i=Image.new('L',(1000,380),0);d=ImageDraw.Draw(i)
d.text((500,s*.82),'Liga La',font=f,fill=255,anchor='ms');d.text((500,s*.82+s*.92),'Central',font=f,fill=255,anchor='ms');open('/tmp/esc/n.bin','wb').write(i.tobytes())`]);
const f32=p=>Float32Array.from(readFileSync(p),v=>v/255);
writeFileSync("/tmp/esc/o.rgba",escudoEnRelieve(M,f32("/tmp/esc/l.bin"),{primary:"#14532d",accent:"#c9a227"},W,H)); writeFileSync("/tmp/esc/n.rgba",letrasEnRelieve(f32("/tmp/esc/n.bin"),1000,380));
X("python3",["-c",`
from PIL import Image
o=Image.frombytes('RGBA',(800,960),open('/tmp/esc/o.rgba','rb').read());n=Image.frombytes('RGBA',(1000,380),open('/tmp/esc/n.rgba','rb').read())
o.save('/tmp/esc/o.png'); D='/root/mi-liga-gpt/img/'; o.resize((640,768),1).save(D+'escudo-ejemplo.webp',quality=92,method=6)
g=Image.new('RGBA',(1000,1240)); c=o.resize((680,816),1); g.alpha_composite(c,(160,0)); from PIL import ImageFilter as F; sh=Image.new('RGBA',(1000,1240)); sh.paste((10,34,66,107),(0,856),n.getchannel('A').point(lambda v:v*107//255)); g=Image.alpha_composite(sh.filter(F.GaussianBlur(13)),g); g.alpha_composite(n,(0,850)); g.save('/tmp/esc/g.png'); g.save(D+'cielo-ejemplo.webp',quality=92,method=6)
a=Image.open('/tmp/rt/P1.png').convert('RGBA'); w=int(1080*.47); k=g.resize((w,int(w*1.24)),1); a.alpha_composite(k,(int(1080*.60-w/2),int(2340*.285-w*.62))); a.convert('RGB').resize((720,1560),1).save('/tmp/esc/h.png')`]);
