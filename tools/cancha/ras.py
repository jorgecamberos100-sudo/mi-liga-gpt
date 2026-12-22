import re,sys,math
from PIL import Image,ImageDraw
W,H,K=800,960,3
def flat(d):
    t=re.findall(r'[A-Za-z]|-?\d*\.?\d+(?:e-?\d+)?',d); i=0;P=[];c=None;x=y=0
    def n():
        nonlocal i; v=float(t[i]); i+=1; return v
    while i<len(t):
        if t[i].isalpha(): c=t[i]; i+=1
        if c in 'zZ': continue
        if c=='M': x,y=n(),n(); P.append((x,y)); c='L'
        elif c in 'vV': y=(y if c=='v' else 0)+n(); P.append((x,y))
        elif c in 'hH': x=(x if c=='h' else 0)+n(); P.append((x,y))
        elif c in 'lL': a,b=n(),n(); x,y=(x+a,y+b) if c=='l' else (a,b); P.append((x,y))
        elif c in 'cC':
            q=[n() for _ in range(6)]
            if c=='c': q=[q[k]+(x if k%2==0 else y) for k in range(6)]
            for s in range(1,25):
                u=s/24;v=1-u; P.append((v**3*x+3*v*v*u*q[0]+3*v*u*u*q[2]+u**3*q[4],v**3*y+3*v*v*u*q[1]+3*v*u*u*q[3]+u**3*q[5]))
            x,y=q[4],q[5]
    return P
def tr(s,p):
    for f,a in reversed(re.findall(r'(\w+)\(([^)]*)\)',s or '')):
        a=[float(k) for k in re.split(r'[ ,]+',a.strip())]
        if f=='translate': p=[(x+a[0],y+a[1]) for x,y in p]
        elif f=='scale': k=a[1] if len(a)>1 else a[0]; p=[(x*a[0],y*k) for x,y in p]
        elif f=='rotate': c,s2=math.cos(math.radians(a[0])),math.sin(math.radians(a[0])); p=[(x*c-y*s2,x*s2+y*c) for x,y in p]
    return p
s=open(sys.argv[1]).read(); im=Image.new('L',(W*K,H*K),0); D=ImageDraw.Draw(im)
for m in re.findall(r'<path [^>]*>',s):
    d=re.search(r' d="([^"]*)"',m).group(1); t=re.search(r'transform="([^"]*)"',m); p=tr(t.group(1) if t else '',flat(d)); D.polygon([(x*W*K/100,y*H*K/120) for x,y in p],fill=255)
sys.stdout.buffer.write(im.resize((W,H),Image.BOX).tobytes())
