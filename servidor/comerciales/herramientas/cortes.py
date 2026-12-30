# Tabla de cortes de la música: para cada pista y cada duración, dónde brincar para que empiece en su arranque y acabe en su final verdadero sin que se note.
# uso: cortes.py data/estudio/musica.json pista=archivo:desde:hasta ...    La plataforma escoge el renglón que le queda a cada video.
import sys,json,subprocess,numpy as np
from scipy import signal as S
from scipy.ndimage import uniform_filter1d
SR=48000; h=480; out={}
for a in sys.argv[2:]:
    n,r=a.split('='); f,d0,d1=r.rsplit(':',2); M=np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',f,'-ac','2','-ar',str(SR),'-f','f32le','-'],capture_output=True).stdout,'f4').astype(float).reshape(-1,2); m=M.mean(1); u=np.where(np.abs(m)>.004)[0][-1]/SR
    q=np.stack([np.sqrt(np.maximum(0,uniform_filter1d(S.sosfilt(S.butter(2,b,'band',fs=SR,output='sos'),m)**2,h*2)))[::h] for b in((40,160),(200,900),(1500,7000))]); q=np.maximum(0,np.diff(np.log(q+1e-3),axis=1)); q=uniform_filter1d(q,3,axis=1); T=q.shape[1]; w=130; filas=[]
    # parecido de la musica consigo misma a cada distancia d, con ventana de 2.6 s
    def par(d):
        A=q[:,:T-abs(d)]; B=q[:,abs(d):]; z=np.zeros(1); cs=lambda v:np.concatenate([z,np.cumsum(v)]); xy,xx,yy=cs((A*B).sum(0)),cs((A*A).sum(0)),cs((B*B).sum(0)); k=2*w; s=np.arange(0,T-abs(d)-k); return s+w,(xy[s+k]-xy[s])/np.sqrt((xx[s+k]-xx[s])*(yy[s+k]-yy[s])+1e-9)
    D=int(u*100); mejor={}
    for d in range(-int((float(d1)-u)*100)-60 if float(d1)>u else 0,int((u-float(d0))*100)+60):
        if abs(d)<40 or T-abs(d)<3*w: 
            if d==0: mejor[0]=(1.0,0,0)
            continue
        s,c=par(d); lo=300; hi=T-300; # el corte no cae ni al arranque ni al final
        if d>0: ok=(s>=lo)&(s+d<=hi); ini=s; fin=s+d
        else: ok=(s+abs(d)<=hi)&(s>=lo); ini=s+abs(d); fin=s  # repite un pedazo: sale en s+|d| y vuelve a s
        if not ok.any(): continue
        i=np.argmax(np.where(ok,c,-9)); mejor[d]=(float(c[i]),int(ini[i]),int(fin[i]))
    for largo in np.arange(float(d0),float(d1)+.01,.5):
        L=[(v[0],d,v[1],v[2]) for d,v in mejor.items() if largo-.55<=u-d/100<=largo]
        if L: r,d,i,j=max(L); filas.append([round(u-d/100,2),i/100,j/100,round(r,2)])
    out[n]=dict(u=round(u,2),g=round(.135/np.sqrt((M[:int(u*SR)]**2).mean()),3),t=filas); print(n,'dura',round(u,2),'parecido peor',min(x[3] for x in filas),'mejor',max(x[3] for x in filas),len(filas),flush=True)
json.dump(out,open(sys.argv[1],'w'),separators=(',',':'))
