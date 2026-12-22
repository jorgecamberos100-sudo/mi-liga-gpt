// Trazador de rayos propio para la cancha de Mi Liga.
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <vector>
#include <thread>
#include <atomic>
#include <algorithm>
#include <string>
#include <map>
using namespace std;
typedef float F;
struct V{F x,y,z;V(F a=0):x(a),y(a),z(a){}V(F a,F b,F c):x(a),y(b),z(c){}
 V operator+(V o)const{return V(x+o.x,y+o.y,z+o.z);}V operator-(V o)const{return V(x-o.x,y-o.y,z-o.z);}V operator*(V o)const{return V(x*o.x,y*o.y,z*o.z);}V operator*(F s)const{return V(x*s,y*s,z*s);}V operator-()const{return V(-x,-y,-z);}
 F&operator[](int i){return (&x)[i];}F operator[](int i)const{return (&x)[i];}};
static inline F dot(V a,V b){return a.x*b.x+a.y*b.y+a.z*b.z;}
static inline V cross(V a,V b){return V(a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x);}
static inline F len(V a){return sqrtf(dot(a,a));}static inline V norm(V a){return a*(1/len(a));}
static inline V mix(V a,V b,F t){return a*(1-t)+b*t;}static inline F clampf(F x,F a,F b){return x<a?a:x>b?b:x;}
static inline F ss(F a,F b,F x){x=clampf((x-a)/(b-a),0,1);return x*x*(3-2*x);}
static const F PI=3.14159265f;
struct R{uint64_t s;R(uint64_t a){s=a*0x9E3779B97F4A7C15ull+0x1234567;for(int i=0;i<3;i++)n();}uint32_t n(){uint64_t o=s;s=o*6364136223846793005ull+1442695040888963407ull;uint32_t x=((o>>18)^o)>>27;int r=o>>59;return (x>>r)|(x<<((-r)&31));}F f(){return (n()>>8)*(1.f/16777216.f);}};
static inline uint32_t H2(int x,int y,int k=0){uint32_t h=x*374761393u+y*668265263u+k*2147483647u*3u;h=(h^(h>>13))*1274126177u;h^=h>>16;h*=2654435761u;return h^(h>>15);}
static inline F h01(int x,int y,int k=0){return (H2(x,y,k)>>8)*(1.f/16777216.f);}
static F vn(F x,F y,int k){int a=(int)floorf(x),b=(int)floorf(y);F u=x-a,v=y-b;u=u*u*(3-2*u);v=v*v*(3-2*v);return (h01(a,b,k)*(1-u)+h01(a+1,b,k)*u)*(1-v)+(h01(a,b+1,k)*(1-u)+h01(a+1,b+1,k)*u)*v;}
static F fbm(F x,F y,int k,int o=4){F s=0,a=.5,t=0;for(int i=0;i<o;i++){s+=a*vn(x,y,k+i);t+=a;a*=.5;F nx=x*1.6f-y*1.2f,ny=x*1.2f+y*1.6f;x=nx+3.1f;y=ny+1.7f;}return s/t;}
static F vn3(V p,int k){F z=floorf(p.z),w=p.z-z;w=w*w*(3-2*w);return vn(p.x,p.y,k+(int)z*17)*(1-w)+vn(p.x,p.y,k+(int)z*17+17)*w;}
// ---------- BVH generico ----------
struct Prim{V a,b,c;int id;F r;V n0;/*tri*/ };
struct Node{V lo,hi;int l,n;};
struct BVH{vector<Prim>p;vector<Node>nd;bool cap=false;
 void bb(const Prim&q,V&lo,V&hi){for(int k=0;k<3;k++){if(cap){lo[k]=min(q.a[k],q.b[k])-q.r;hi[k]=max(q.a[k],q.b[k])+q.r;}else{lo[k]=min(q.a[k],min(q.b[k],q.c[k]));hi[k]=max(q.a[k],max(q.b[k],q.c[k]));}}}
 void build(){nd.clear();nd.reserve(p.size()*2+2);nd.push_back(Node());rec(0,0,p.size());}
 void rec(int i,int s,int e){V lo(1e9f),hi(-1e9f),cl(1e9f),ch(-1e9f);for(int j=s;j<e;j++){V a,b;bb(p[j],a,b);for(int k=0;k<3;k++){lo[k]=min(lo[k],a[k]);hi[k]=max(hi[k],b[k]);F c=(a[k]+b[k])*.5f;cl[k]=min(cl[k],c);ch[k]=max(ch[k],c);}}
  nd[i].lo=lo;nd[i].hi=hi;if(e-s<=3){nd[i].l=s;nd[i].n=e-s;return;}
  F best=1e30;int ba=-1,bs=0;const int B=12;for(int k=0;k<3;k++){if(ch[k]-cl[k]<1e-7f)continue;int cn[B]={0};V bl[B],bh[B];for(int q=0;q<B;q++){bl[q]=V(1e9f);bh[q]=V(-1e9f);}
   for(int j=s;j<e;j++){V a,b;bb(p[j],a,b);int q=min(B-1,(int)(((a[k]+b[k])*.5f-cl[k])/(ch[k]-cl[k])*B));cn[q]++;for(int m=0;m<3;m++){bl[q][m]=min(bl[q][m],a[m]);bh[q][m]=max(bh[q][m],b[m]);}}
   for(int c=1;c<B;c++){V l1(1e9f),h1(-1e9f),l2(1e9f),h2(-1e9f);int n1=0,n2=0;for(int q=0;q<B;q++){V&L=q<c?l1:l2,&Hh=q<c?h1:h2;(q<c?n1:n2)+=cn[q];for(int m=0;m<3;m++){L[m]=min(L[m],bl[q][m]);Hh[m]=max(Hh[m],bh[q][m]);}}if(!n1||!n2)continue;V d1=h1-l1,d2=h2-l2;F co=n1*(d1.x*d1.y+d1.y*d1.z+d1.z*d1.x)+n2*(d2.x*d2.y+d2.y*d2.z+d2.z*d2.x);if(co<best){best=co;ba=k;bs=c;}}}
  int mid;if(ba<0)mid=(s+e)/2;else{F lk=cl[ba],hk=ch[ba];auto it=partition(p.begin()+s,p.begin()+e,[&](const Prim&q){V a,b;bb(q,a,b);return min(B-1,(int)(((a[ba]+b[ba])*.5f-lk)/(hk-lk)*B))<bs;});mid=it-p.begin();if(mid==s||mid==e)mid=(s+e)/2;}
  int L=nd.size();nd.push_back(Node());nd.push_back(Node());nd[i].l=L;nd[i].n=0;rec(L,s,mid);rec(L+1,mid,e);}
};
static inline bool box(const Node&n,V o,V id,F t0,F t1,F&te){F ax=(n.lo.x-o.x)*id.x,bx=(n.hi.x-o.x)*id.x,ay=(n.lo.y-o.y)*id.y,by=(n.hi.y-o.y)*id.y,az=(n.lo.z-o.z)*id.z,bz=(n.hi.z-o.z)*id.z;F a=max(max(min(ax,bx),min(ay,by)),max(min(az,bz),t0)),b=min(min(max(ax,bx),max(ay,by)),min(max(az,bz),t1));te=a;return a<=b;}
// ---------- pasto ----------
const F CS=.5f;const int NV=4;const F GH=.054f;
struct Blade{F rx,ry;F hue;int pal;F w;};
BVH patch[NV];vector<Blade> blades[NV];vector<V> pal;
const F PW=17.f,PL=33;// medio ancho y medio largo
static bool stripe(int cy){return (((cy+4000)/8)&1);}// franja de 4 m
static F wear(F x,F y){F w=0;F ay=fabsf(y);F g=expf(-(x*x)/(2.6f*2.6f)-(ay-PL+1.3f)*(ay-PL+1.3f)/(1.7f*1.7f))*1.15f+.5f*expf(-(x*x)/(.8f*.8f)-(ay-PL+7.f)*(ay-PL+7.f)/(.7f*.7f));F c=.16f*expf(-(x*x+y*y)/9.f);F n=fbm(x*.9f,y*.9f,11);w=(g+c)*ss(.28f,.62f,n)*1.2f+.42f*ss(.67f,.8f,fbm(x*.35f+9,y*.35f,23))*ss(.4f,.65f,fbm(x*3,y*3,29));return clampf(w,0,.93f);}
struct Malla{F x0,y0,p;int nx,ny;vector<F>d;F en(F x,F y)const{F u=clampf((x-x0)/p,0,nx-1.01f),v=clampf((y-y0)/p,0,ny-1.01f);int a=(int)u,b=(int)v;u-=a;v-=b;const F*q=&d[b*nx+a];return (q[0]*(1-u)+q[1]*u)*(1-v)+(q[nx]*(1-u)+q[nx+1]*u)*v;}
 template<class T>void llena(F X,F Y,F P,T f){x0=-X;y0=-Y;p=P;nx=(int)(2*X/P)+2;ny=(int)(2*Y/P)+2;d.resize(nx*ny);atomic<int>k(0);vector<thread>t;for(int i=0;i<4;i++)t.emplace_back([&]{int j;while((j=k++)<ny)for(int a=0;a<nx;a++)d[j*nx+a]=f(x0+a*p,y0+j*p);});for(auto&q:t)q.join();}};
static Malla MW,MA,MB,MO;static F wearR(F x,F y){return MW.en(x,y);}
static F lineMask(F x,F y){const F h=.055f;F ax=fabsf(x),ay=fabsf(y);F d=1e9;F in=1e9;
 if(ay<=PL+h)d=min(d,fabsf(ax-PW));if(ax<=PW+h)d=min(d,fabsf(ay-PL));if(ax<=PW)d=min(d,ay);
 F r=sqrtf(x*x+y*y);d=min(d,fabsf(r-6.6f));
 F bx=9.f,by=PL-9.f;if(ay>=by-h&&ay<=PL)d=min(d,fabsf(ax-bx));if(ax<=bx+h)d=min(d,fabsf(ay-by));
 F sx=5.f,sy=PL-4.f;if(ay>=sy-h&&ay<=PL)d=min(d,fabsf(ax-sx));if(ax<=sx+h)d=min(d,fabsf(ay-sy));
 F py=ay-(PL-7.f);F rp=sqrtf(x*x+py*py);if(ay<by)d=min(d,fabsf(rp-4.f));
 F rc=sqrtf((ax-PW)*(ax-PW)+(ay-PL)*(ay-PL));if(ax<PW&&ay<PL)d=min(d,fabsf(rc-.8f));
 F s=d-h;s=min(s,min(r,rp)-.13f);return -s;}
struct Hit{F t;int kind;/*1 hoja 2 suelo 3 balon 4 capsula 5 red*/V n;V p;F u,v;int var;int id;F wx,wy;bool strp;};
static bool cellHit(int cx,int cy,V o,V d,F t0,F t1,Hit&h,bool any){int v=H2(cx,cy,5)%NV;bool st=stripe(cy);F sx=st?-1:1,sy=(H2(cx,cy,6)&1)?-1:1;F ox=(cx+.5f)*CS,oy=(cy+.5f)*CS;
 V lo((o.x-ox)*sx,(o.y-oy)*sy,o.z),ld(d.x*sx,d.y*sy,d.z);V id(1/ld.x,1/ld.y,1/ld.z);BVH&B=patch[v];int stk[64],sp=0;stk[sp++]=0;bool f=false;
 while(sp){Node&n=B.nd[stk[--sp]];F te;if(!box(n,lo,id,t0,h.t<t1?h.t:t1,te))continue;
  if(n.n){for(int i=n.l;i<n.l+n.n;i++){Prim&q=B.p[i];V e1=q.b-q.a,e2=q.c-q.a,pv=cross(ld,e2);F det=dot(e1,pv);if(fabsf(det)<1e-14f)continue;F inv=1/det;V tv=lo-q.a;F u=dot(tv,pv)*inv;if(u<0||u>1)continue;V qv=cross(tv,e1);F w=dot(ld,qv)*inv;if(w<0||u+w>1)continue;F t=dot(e2,qv)*inv;if(t<=t0||t>=t1||t>=h.t)continue;
    Blade&b=blades[v][q.id];F wx=ox+b.rx*sx,wy=oy+b.ry*sy;F we=wearR(wx,wy);if(we>.02f&&h01(q.id,cx*31+cy,77)<we)continue;
    h.t=t;f=true;if(any)return true;V n=cross(e1,e2);h.n=norm(V(n.x*sx,n.y*sy,n.z));h.kind=1;h.u=u;h.v=q.r+ (q.n0.x)*u+(q.n0.y)*w;h.var=v;h.id=q.id;h.wx=wx;h.wy=wy;h.strp=st;}}
  else{F a,b;bool A=box(B.nd[n.l],lo,id,t0,h.t<t1?h.t:t1,a),C=box(B.nd[n.l+1],lo,id,t0,h.t<t1?h.t:t1,b);if(A&&C){if(a<b){stk[sp++]=n.l+1;stk[sp++]=n.l;}else{stk[sp++]=n.l;stk[sp++]=n.l+1;}}else if(A)stk[sp++]=n.l;else if(C)stk[sp++]=n.l+1;}}
 return f;}
static bool grassHit(V o,V d,F tmin,Hit&h,bool any){F t0=tmin,t1=h.t;if(fabsf(d.z)<1e-6f)d.z=d.z<0?-1e-6f:1e-6f;F a=(0-o.z)/d.z,b=(GH-o.z)/d.z;t0=max(t0,min(a,b));t1=min(t1,max(a,b));if(t0>=t1)return false;
 if(fabsf(d.x)<1e-7f)d.x=1e-7f;if(fabsf(d.y)<1e-7f)d.y=1e-7f;
 V s=o+d*(t0+1e-5f);if(fabsf(s.x)>140||s.y>160||s.y<-160)return false;int cx=(int)floorf(s.x/CS),cy=(int)floorf(s.y/CS);int ix=d.x>0?1:-1,iy=d.y>0?1:-1;F dx=fabsf(CS/d.x),dy=fabsf(CS/d.y);F nx=((cx+(ix>0))*CS-o.x)/d.x,ny=((cy+(iy>0))*CS-o.y)/d.y;F t=t0;int g=0;
 while(t<t1&&g++<700){F te=min(nx,ny);if(cellHit(cx,cy,o,d,max(t-1e-5f,tmin),min(te+1e-5f,t1),h,any))return true;if(nx<ny){cx+=ix;nx+=dx;}else{cy+=iy;ny+=dy;}t=te;}
 return false;}
void makeGrass(){for(int v=0;v<NV;v++){R r(100+v);int N=9000;for(int i=0;i<N;i++){Blade b;b.rx=(r.f()-.5f)*CS;b.ry=(r.f()-.5f)*CS;b.hue=r.f();b.pal=r.n()&4095;F cl=vn(b.rx*28+50,b.ry*28+50,v*7);b.w=.0011f+.0011f*r.f();bool dead=r.f()<.028f;F h=(.026f+.016f*r.f())*(.78f+.44f*cl);if(dead)h*=.7f;F an=r.f()*2*PI;V side(cosf(an),sinf(an),0);F ln=.35f+.55f*r.f();F la=(r.f()+r.f()-1.f)*3.0f;V lean(cosf(la)*ln,sinf(la)*ln,0);F cur=.3f+.8f*r.f();
   int id=blades[v].size();if(dead)b.hue=2;
   for(int ox=-1;ox<=1;ox++)for(int oy=-1;oy<=1;oy++){F X=b.rx+ox*CS,Y=b.ry+oy*CS;if(fabsf(X)>CS*.5f+.035f||fabsf(Y)>CS*.5f+.035f)continue;const int S=4;V pr[S+1];F wd[S+1];for(int s=0;s<=S;s++){F k=s/(F)S;F bend=k*(.45f+cur*k);V q=V(X,Y,-.002f)+lean*(h*bend)+V(0,0,h*(k-.28f*ln*k*k));pr[s]=q;wd[s]=b.w*(k<.5f?1:1-powf((k-.5f)*2,1.7f)*.93f);}
    Blade bb=b;bb.rx=X;bb.ry=Y;int bid=blades[v].size();blades[v].push_back(bb);
    for(int s=0;s<S;s++){F k0=s/(F)S,k1=(s+1)/(F)S;V a=pr[s]-side*wd[s],c=pr[s]+side*wd[s],e=pr[s+1]-side*wd[s+1],g=pr[s+1]+side*wd[s+1];Prim p;p.id=bid;p.a=a;p.b=c;p.c=e;p.r=k0;p.n0=V(0,k1-k0,0);patch[v].p.push_back(p);p.a=c;p.b=g;p.c=e;p.r=k0;p.n0=V(k1-k0,k1-k0,0);patch[v].p.push_back(p);}}
  }patch[v].build();}}
// ---------- porteria ----------
BVH goal;const F GW=2.5f,GZ=2.08f;
static void capa(V a,V b,F r,int id){Prim p;p.a=a;p.b=b;p.r=r;p.id=id;p.c=V(0);p.n0=V(0);goal.p.push_back(p);}
void cloth(int m,int n,vector<V>&P,vector<char>&pin,F ru,F rv,F slack){// verlet
 vector<V>Q=P;auto I=[&](int i,int j){return j*(m+1)+i;};for(int it=0;it<900;it++){for(size_t k=0;k<P.size();k++)if(!pin[k]){V t=P[k];P[k]=P[k]+(P[k]-Q[k])*.985f+V(0,.00001f*sinf(k*1.7f),-.000028f);Q[k]=t;if(P[k].z<.012f)P[k].z=.012f;}
  for(int s=0;s<7;s++)for(int j=0;j<=n;j++)for(int i=0;i<=m;i++){auto c=[&](int a,int b,F L){V d=P[b]-P[a];F l=len(d);if(l<=L)return;F e=(l-L)/l*.5f;if(pin[a]&&pin[b])return;if(pin[a])P[b]=P[b]-d*(2*e);else if(pin[b])P[a]=P[a]+d*(2*e);else{P[a]=P[a]+d*e;P[b]=P[b]-d*e;}};if(i<m)c(I(i,j),I(i+1,j),ru*slack);if(j<n)c(I(i,j),I(i,j+1),rv*slack);}}
 for(int j=0;j<=n;j++)for(int i=0;i<=m;i++){if(i<m)capa(P[I(i,j)],P[I(i+1,j)],.0021f,5);if(j<n)capa(P[I(i,j)],P[I(i,j+1)],.0021f,5);}}
void makeGoal(){goal.cap=true;const F r=.055f;capa(V(-GW,0,0),V(-GW,0,GZ),r,4);capa(V(GW,0,0),V(GW,0,GZ),r,4);capa(V(-GW,0,GZ),V(GW,0,GZ),r,4);const F dt=.75f,db=1.55f,rb=.021f;F z=GZ+.01f;
 for(int s=-1;s<=1;s+=2){F x=s*GW;capa(V(x,0,z),V(x,dt,z-.03f),rb,4);capa(V(x,dt,z-.03f),V(x,db,.03f),rb,4);capa(V(x,0,.03f),V(x,db,.03f),rb,4);}capa(V(-GW,db,.03f),V(GW,db,.03f),rb,4);
 {F g=.105f;int m=48;F bl=sqrtf((db-dt)*(db-dt)+(z)*(z));int n1=7,n2=20,n=n1+n2;vector<V>P((m+1)*(n+1));vector<char>pin(P.size(),0);for(int j=0;j<=n;j++)for(int i=0;i<=m;i++){F x=-GW+2*GW*i/m;V p;if(j<=n1){F k=j/(F)n1;p=V(x,dt*k+.03f,z+.045f-.05f*k);}else{F k=(j-n1)/(F)n2;p=V(x,dt+(db-dt)*k,(z-.03f)*(1-k)+.03f*k);}int q=j*(m+1)+i;P[q]=p;if(j==0||(j==n&&i%4==0)||((i==0||i==m)))pin[q]=1;}cloth(m,n,P,pin,2*GW/m,bl/n2,1.022f);}
 for(int s=-1;s<=1;s+=2){int m=13,n=20;vector<V>P((m+1)*(n+1));vector<char>pin(P.size(),0);for(int j=0;j<=n;j++)for(int i=0;i<=m;i++){F k=j/(F)n;F zt=(z-.02f)*(1-k)+.03f*k;F yb=dt+(db-dt)*k;int q=j*(m+1)+i;P[q]=V(s*GW,.03f+(yb-.03f)*i/m,zt);if(j==0||i==0||i==m||(j==n&&i%3==0))pin[q]=1;}cloth(m,n,P,pin,.09f,.105f,1.03f);}
 goal.build();}
static bool capsule(V o,V d,V a,V b,F r,F&t,V&n){V ba=b-a,oa=o-a;F bb=dot(ba,ba),bd=dot(ba,d),bo=dot(ba,oa),rd=dot(d,oa),oo=dot(oa,oa);F A=bb-bd*bd,B=bb*rd-bo*bd,C=bb*oo-bo*bo-r*r*bb;F h=B*B-A*C;if(h<0)return false;F tt=(-B-sqrtf(h))/A;F y=bo+tt*bd;if(y>0&&y<bb){t=tt;V p=oa+d*tt;n=(p-ba*(y/bb))*(1/r);return tt>0;}V oc=y<=0?oa:o-b;B=dot(d,oc);C=dot(oc,oc)-r*r;h=B*B-C;if(h<0)return false;t=-B-sqrtf(h);n=(oc+d*t)*(1/r);return t>0;}
static bool goalHit(V o,V d,F tmin,Hit&h,bool any,int side){V lo(o.x,(o.y*side-PL),o.z),ld(d.x,d.y*side,d.z);V id(1/ld.x,1/ld.y,1/ld.z);int stk[64],sp=0;stk[sp++]=0;bool f=false;while(sp){Node&n=goal.nd[stk[--sp]];F te;if(!box(n,lo,id,tmin,h.t,te))continue;if(n.n){for(int i=n.l;i<n.l+n.n;i++){Prim&q=goal.p[i];F t;V nn;V o2=lo+ld*max(0.f,te-.5f);F ad=max(0.f,te-.5f);if(capsule(o2,ld,q.a,q.b,q.r,t,nn)){t+=ad;if(t>tmin&&t<h.t){h.t=t;h.n=V(nn.x,nn.y*side,nn.z);h.kind=q.id;h.id=i;f=true;if(any)return true;}}}}else{stk[sp++]=n.l;stk[sp++]=n.l+1;}}return f;}
// ---------- balon ----------
V BC(-1.63f,14.12f,.1235f);const F BR=.11f;V fn[32];F fd[32];V bx,by,bz;
void makeBall(){F g=(1+sqrtf(5.f))/2;int k=0;for(int a=-1;a<=1;a+=2)for(int b=-1;b<=1;b+=2){fn[k++]=norm(V(0,a,b*g));fn[k++]=norm(V(a,b*g,0));fn[k++]=norm(V(b*g,0,a));}
 for(int a=-1;a<=1;a+=2)for(int b=-1;b<=1;b+=2)for(int c=-1;c<=1;c+=2)fn[k++]=norm(V(a,b,c));for(int a=-1;a<=1;a+=2)for(int b=-1;b<=1;b+=2){fn[k++]=norm(V(0,a*g,b/g));fn[k++]=norm(V(a/g,0,b*g));fn[k++]=norm(V(a*g,b/g,0));}
 for(int i=0;i<32;i++)fd[i]=i<12?2.32744f/2.478f:2.26728f/2.478f;bz=norm(V(.25f,-.62f,.74f));bx=norm(cross(V(.3f,1,.2f),bz));by=cross(bz,bx);}
static F ballH(V n,int&face){F a=-1,b=-1;int fi=0;for(int i=0;i<32;i++){F s=dot(n,fn[i])/fd[i];if(s>a){b=a;a=s;fi=i;}else if(s>b)b=s;}face=fi;F e=(a-b);// distancia a costura
 F groove=-.0016f*expf(-e*e/(.011f*.011f));F puff=.0011f*(1-expf(-e*13));return groove+puff;}
// ---------- cielo ----------
vector<F> env;const int EW=4096,EH=2048;F envU=.41f;
static V sky(V d){F u=atan2f(d.x,d.y)/(2*PI)+envU;u-=floorf(u);F v=acosf(clampf(d.z,-1,1))/PI;F x=u*EW-.5f,y=clampf(v*EH-.5f,0,EH-1.001f);if(x<0)x+=EW;int a=(int)x,b=(int)y;F p=x-a,q=y-b;int a1=(a+1)%EW;a%=EW;F*e=&env[0];V s;for(int c=0;c<3;c++)s[c]=(e[(b*EW+a)*3+c]*(1-p)+e[(b*EW+a1)*3+c]*p)*(1-q)+(e[((b+1)*EW+a)*3+c]*(1-p)+e[((b+1)*EW+a1)*3+c]*p)*q;return s;}
V SD,SC(6.4f,5.3f,3.75f);F SA=.011f;
BVH arbol[2];struct Inst{V p;F s,c,q;int k;V lo,hi;};vector<Inst>inst;
static void plantar(){for(int k=0;k<2;k++){R r(501+k);BVH&B=arbol[k];vector<pair<V,F>>bo;for(int i=0;i<15;i++){F a=r.f()*6.283f,q=sqrtf(r.f())*.30f;F z=.42f+.50f*r.f();F R0=(.13f+.09f*r.f())*(z>.8f?.8f:1);bo.push_back({V(cosf(a)*q*(1.25f-z*.45f),sinf(a)*q*(1.25f-z*.45f),z),R0});}
  int id=0;for(auto&b:bo)for(int i=0;i<1150;i++){F z=2*r.f()-1,a=r.f()*6.283f,q=sqrtf(1-z*z);V n(q*cosf(a),q*sinf(a),z);F rr=b.second*(.80f+.26f*r.f());F lump=vn3(n*3.f+b.first*7.f,900+k);rr*=.80f+.38f*lump;V c=b.first+n*rr;V u=norm(V(r.f()-.5f,r.f()-.5f,(r.f()-.5f)*.7f)),w=norm(cross(u,norm(n+V(r.f()-.5f,r.f()-.5f,r.f()+.3f))));F L=.0085f+.0065f*r.f();Prim p;p.id=id++;p.r=0;p.n0=V(0);p.a=c-u*L;p.b=c+w*(L*.55f);p.c=c+u*L;B.p.push_back(p);p.b=c-w*(L*.55f);B.p.push_back(p);}
  B.build();}
 const F T[][4]={{20.6f,23.f,7.2f,0},{20.9f,-13.5f,7.8f,1},{20.2f,-30.f,7.f,0},{-28,8,9,0},{-29,-24,10,1}};int i=0;for(auto&t:T){Inst q;q.p=V(t[0],t[1],-.1f);q.s=t[2];F a=i*2.1f+.4f;q.c=cosf(a);q.q=sinf(a);q.k=(int)t[3];F R0=t[2]*.60f;q.lo=q.p-V(R0,R0,0);q.hi=q.p+V(R0,R0,t[2]*1.15f);inst.push_back(q);i++;}}
static bool treeHit(V o,V d,F tmin,Hit&h,bool any){bool f=false;V iv(1/d.x,1/d.y,1/d.z);for(size_t m=0;m<inst.size();m++){Inst&I=inst[m];Node bx;bx.lo=I.lo;bx.hi=I.hi;F te;if(!box(bx,o,iv,tmin,h.t,te))continue;
  {F t;V nn;if(capsule(o,d,I.p,I.p+V(0,0,I.s*.62f),I.s*.021f,t,nn)&&t>tmin&&t<h.t){h.t=t;h.n=nn;h.kind=7;f=true;if(any)return true;}}
  F is=1/I.s;V q=(o-I.p)*is;V lo(q.x*I.c+q.y*I.q,-q.x*I.q+q.y*I.c,q.z),ld((d.x*I.c+d.y*I.q)*is,(-d.x*I.q+d.y*I.c)*is,d.z*is);V id(1/ld.x,1/ld.y,1/ld.z);BVH&B=arbol[I.k];int stk[64],sp=0;stk[sp++]=0;while(sp){Node&n=B.nd[stk[--sp]];if(!box(n,lo,id,tmin,h.t,te))continue;if(n.n){for(int i=n.l;i<n.l+n.n;i++){Prim&p=B.p[i];V e1=p.b-p.a,e2=p.c-p.a,pv=cross(ld,e2);F det=dot(e1,pv);if(fabsf(det)<1e-16f)continue;F inv=1/det;V tv=lo-p.a;F u=dot(tv,pv)*inv;if(u<0||u>1)continue;V qv=cross(tv,e1);F w=dot(ld,qv)*inv;if(w<0||u+w>1)continue;F t=dot(e2,qv)*inv;if(t<=tmin||t>=h.t)continue;h.t=t;f=true;if(any)return true;V nn=norm(cross(e1,e2));h.n=V(nn.x*I.c-nn.y*I.q,nn.x*I.q+nn.y*I.c,nn.z);h.kind=6;h.id=p.id+(int)m*7919;}}else{stk[sp++]=n.l;stk[sp++]=n.l+1;}}}return f;}
static bool trace(V o,V d,F tmin,Hit&h,bool any){bool f=false;if(treeHit(o,d,tmin,h,any)){f=true;if(any)return true;}
 {V oc=o-BC;F B=dot(oc,d),C=dot(oc,oc)-BR*BR,D=B*B-C;if(D>0){F t=-B-sqrtf(D);if(t>tmin&&t<h.t){h.t=t;h.kind=3;h.n=(oc+d*t)*(1/BR);f=true;if(any)return true;}}}
 for(int s=-1;s<=1;s+=2)if(goalHit(o,d,tmin,h,any,s)){f=true;if(any)return true;}
 if(grassHit(o,d,tmin,h,any)){f=true;if(any)return true;}
 if(d.z<0){F t=-o.z/d.z;if(t>tmin&&t<h.t){V p=o+d*t;if(p.x*p.x+p.y*p.y<2500.f*2500.f){h.t=t;h.kind=2;h.n=V(0,0,1);f=true;}}}
 return f;}
static void basis(V n,V&t,V&b){F s=n.z>=0?1:-1,a=-1/(s+n.z),c=n.x*n.y*a;t=V(1+s*n.x*n.x*a,s*c,-s*n.x);b=V(c,s+n.y*n.y*a,-n.y);}
static V cosd(V n,R&r){F a=2*PI*r.f(),u=r.f(),s=sqrtf(u);V t,b;basis(n,t,b);return norm(t*(cosf(a)*s)+b*(sinf(a)*s)+n*sqrtf(max(0.f,1-u)));}
struct Copa{V c;F r;};vector<Copa> copas;
static void arboles(){R r(77);const F tx[7]={25.5f,27,24.5f,29,25,27.5f,-1e3f},ty[7]={31,19.5f,-3,-13,-27,-38,0},th[7]={8.5f,10,7.5f,11,9,10,0};for(int i=0;i<6;i++){for(int k=0;k<9;k++){F a=r.f()*6.28f,q=sqrtf(r.f());F R0=th[i]*.30f;copas.push_back({V(tx[i]+cosf(a)*q*R0,ty[i]+sinf(a)*q*R0,th[i]*(.55f+.40f*r.f())),R0*(.38f+.34f*r.f())});}}}
static F sombra(V p,V l){F t=1;for(auto&c:copas){V oc=c.c-p;F b=dot(oc,l);if(b<0)continue;V q=oc-l*b;F d=len(q)/c.r;if(d>1.15f)continue;V w=p+l*b;F n=fbm(w.y*1.7f+w.z*.6f,w.z*1.9f+w.x*.4f,131,4);F o=ss(.40f,.56f,n+(1-d)*.42f-.10f);t*=1-o*.96f;if(t<.02f)return 0;}return t;}
struct Mat{V kd,kt;F f0,rough;};
static F ggx(V n,V l,V v,F al,F f0){V h=norm(l+v);F nh=max(dot(n,h),0.f),nl=max(dot(n,l),1e-3f),nv=max(dot(n,v),1e-3f),vh=max(dot(v,h),0.f);F a2=al*al,dd=nh*nh*(a2-1)+1;F D=a2/(PI*dd*dd);F k=al*.5f;F G=1/((nl*(1-k)+k)*(nv*(1-k)+k)*4);F Fr=f0+(1-f0)*powf(1-vh,5);return D*G*Fr*nl;}
static V macro(F x,F y){F a=MA.en(x,y),b=MB.en(x,y);F l=1.f+.50f*(a-.5f)+.50f*(b-.5f);F w=(a-.5f)*.70f+(b-.5f)*.30f;return V(l*(1+w*.75f),l,l*(1-w*.5f));}
static int REB=6;static V radiance(V o,V d,R&r,F*depth){V L(0),T(1);F tmin=1e-4f;bool spec=true;for(int k=0;k<REB;k++){Hit h;h.t=1e9;h.kind=0;if(!trace(o,d,tmin,h,false)){V s=sky(d);if(k>0){F m=max(s.x,max(s.y,s.z));if(m>3)s=s*(3/m);}L=L+T*s;if(k==0&&depth)*depth=1e4;break;}
  if(k==0&&depth)*depth=h.t;V p=o+d*h.t;V n=h.n;if(dot(n,d)>0)n=-n;V gn=n;Mat m;m.kt=V(0);m.f0=.04f;m.rough=.4f;
  if(h.kind==1){Blade&b=blades[h.var][h.id];V c=pal[b.pal];c=mix(c,V(.52f,1,.20f),.58f)*.158f;c=c*macro(h.wx,h.wy);{F w1=MO.en(h.wx,h.wy);F yy=h.wy+(w1-.5f)*.55f,xx=h.wx+(w1-.5f)*1.6f;F fr=yy/4.f;int k=(int)floorf(fr);F u=fr-k,bd=min(u,1-u)*4;bool par=((k+1000)&1);F am=.088f*ss(.02f,.16f,bd)*(.7f+.6f*h01(k,3,33));F dentro=(1-ss(PW+1.f,PW+1.9f,fabsf(xx)))*(1-ss(PL+3.3f,PL+4.3f,fabsf(yy)));F base=1+(h01(k,7,34)-.5f)*.05f;V fu=V(1.0f,.965f,.90f)*.97f;c=c*mix(fu,V(base*(1+(par?am:-am))),dentro);F roz=expf(-h.wx*h.wx/40.f)*.10f*w1;c=c*V(1+roz*1.4f,1+roz*.2f,1-roz*.4f);}c=mix(c*V(1.25f,1.05f,.9f),c,ss(0,.45f,h.v));if(b.hue>1.5f)c=V(.26f,.20f,.09f)*(.6f+.6f*h01(h.id,3));
   F lm=lineMask(h.wx+(b.hue-.5f)*.012f,h.wy);if(lm>-.004f&&h01(h.id,h.var,9)<.93f){F cv=ss(.12f,.4f,h.v)*(.80f+.2f*fbm(h.wx*6,h.wy*6,61));c=mix(c,V(.80f,.80f,.77f),cv);m.kt=c*.22f;m.kd=c*.78f;}else{m.kd=c*.60f;m.kt=c*V(.62f,.60f,.34f)*1.05f;}m.f0=.035f;m.rough=.36f;
   V sd=cross(V(0,0,1),n);n=norm(n+sd*((h.u-.5f)*.7f));if(dot(n,d)>0)n=gn;}
  else if(h.kind==2){F q=fbm(p.x*22,p.y*22,71);F we=wearR(p.x,p.y);V c=mix(V(.050f,.042f,.022f),V(.21f,.155f,.095f),clampf(we*1.2f,0,1))*(.6f+.8f*q);F lm=lineMask(p.x,p.y);if(lm>0)c=mix(c,V(.6f,.59f,.55f),.5f*ss(.3f,.6f,q));F fr=ss(105,135,sqrtf(p.x*p.x+p.y*p.y));c=mix(c,V(.050f,.076f,.021f)*macro(p.x*.4f,p.y*.4f),fr);m.kd=c;m.f0=0;n=norm(V((fbm(p.x*60,p.y*60,81)-.5f)*.9f,(fbm(p.x*60+9,p.y*60,82)-.5f)*.9f,1));}
  else if(h.kind==3){V q(dot(h.n,bx),dot(h.n,by),dot(h.n,bz));int f0,f1;F e=.004f;F H0=ballH(q,f0);V g;for(int a=0;a<3;a++){V z=q;z[a]+=e;g[a]=(ballH(norm(z),f1)-H0)/e;}F mb=0;V qq=q*95;F m0=vn3(qq,5);V mg(vn3(qq+V(.4f,0,0),5)-m0,vn3(qq+V(0,.4f,0),5)-m0,vn3(qq+V(0,0,.4f),5)-m0);g=g*8.5f+mg*.10f;g=g-q*dot(g,q);V nq=norm(q-g);n=norm(bx*nq.x+by*nq.y+bz*nq.z);if(dot(n,d)>0)n=gn;bool blk=f0<12;F seam=ss(-.0010f,-.0002f,H0);F di=fbm(q.x*5+q.z*3,q.y*5-q.z*2,91,5);F sc=ss(.60f,.74f,di)*.55f;V c=blk?V(.018f,.018f,.020f):V(.80f,.79f,.765f);c=mix(c,V(.30f,.26f,.15f),sc*(blk?.10f:.42f));F low=ss(-.35f,-.95f,h.n.z);c=mix(c,V(.20f,.22f,.08f),low*.35f);c=c*(.35f+.65f*seam);m.kd=c;m.f0=.045f;m.rough=.24f+.22f*sc+.05f*m0;}
  else if(h.kind==4){F q=fbm(p.x*9+p.z*7,p.y*9+p.z*11,95);m.kd=mix(V(.80f,.80f,.79f),V(.42f,.36f,.28f),ss(.66f,.8f,q)*.5f+.35f*ss(.35f,.0f,p.z)*q);m.f0=.05f;m.rough=.26f;}
  else if(h.kind==6){F q=h01(h.id,1),w=h01(h.id,2);V c=mix(V(.045f,.095f,.018f),V(.085f,.135f,.028f),q)*(.75f+.5f*w);m.kd=c*.62f;m.kt=c*V(.75f,.7f,.4f);m.f0=.04f;m.rough=.42f;}
  else if(h.kind==7){m.kd=V(.11f,.085f,.06f);m.f0=0;}
  else{m.kd=V(.74f,.74f,.72f);m.kt=V(.08f);m.f0=.03f;m.rough=.5f;}
  V v=-d;// sol
  {F a=2*PI*r.f(),s=SA*sqrtf(r.f());V t,b;basis(SD,t,b);V l=norm(SD+t*(cosf(a)*s)+b*(sinf(a)*s));F nl=dot(n,l);bool fr=dot(gn,l)>0;V f(0);if(fr&&nl>0){f=m.kd*(nl/PI);if(m.f0>0&&(k==0||spec))f=f+V(ggx(n,l,v,m.rough*m.rough,m.f0));}else if(!fr)f=m.kt*(max(-nl,0.f)/PI);
   if(f.x+f.y+f.z>1e-6f){Hit s2;s2.t=400;s2.kind=0;V so=p+gn*(fr?2e-4f:-2e-4f);if(!trace(so,l,1e-4f,s2,true)){V c=T*f*SC*PI;if(k>0){F mx=max(c.x,max(c.y,c.z));if(mx>2.5f)c=c*(2.5f/mx);}L=L+c;}}}
  // rebote
  F fr=m.f0>0?m.f0+(max(1-m.rough,m.f0)-m.f0)*powf(1-clampf(dot(n,v),0,1),5):0;F lkd=(m.kd.x+m.kd.y+m.kd.z)/3,lkt=(m.kt.x+m.kt.y+m.kt.z)/3;F ps=fr>0?clampf(fr/(fr+lkd+lkt+1e-4f),.08f,.8f):0;F x=r.f();V nd;if(x<ps){F al=m.rough*m.rough;F u=r.f(),a=2*PI*r.f();F ct=sqrtf((1-u)/(1+(al*al-1)*u)),st=sqrtf(max(0.f,1-ct*ct));V t,b;basis(n,t,b);V hh=t*(st*cosf(a))+b*(st*sinf(a))+n*ct;nd=d-hh*(2*dot(d,hh));if(dot(nd,gn)<=0)break;T=T*(fr/ps);spec=true;o=p+gn*2e-4f;}
  else{F pt=lkt/(lkd+lkt+1e-6f);if(r.f()<pt){nd=cosd(-n,r);if(dot(nd,gn)>0)nd=nd-gn*(2*dot(nd,gn));T=T*m.kt*(1/(pt*(1-ps)));o=p-gn*2e-4f;}else{nd=cosd(n,r);if(dot(nd,gn)<0)nd=nd-gn*(2*dot(nd,gn));T=T*m.kd*((1-fr)/((1-pt)*(1-ps)));o=p+gn*2e-4f;}spec=false;}
  d=norm(nd);if(k>1){F q=clampf(max(T.x,max(T.y,T.z)),.05f,1);if(r.f()>q)break;T=T*(1/q);}}
 return L;}
struct Cam{V p,f;V up;F fov;F ap,foc;};
static F ease(F t){return t*t*t*(t*(6*t-15)+10);}
bool ANCHO=false;
static V dirOf(F az,F el){return V(sinf(az)*cosf(el),cosf(az)*cosf(el),sinf(el));}
static vector<F> LIBRE;static Cam camara(F t){Cam c;if(LIBRE.size()==6){c.p=V(LIBRE[0],LIBRE[1],LIBRE[2]);c.f=dirOf(LIBRE[3]*PI/180,LIBRE[4]*PI/180);c.up=norm(cross(cross(c.f,V(0,0,1)),c.f));c.fov=LIBRE[5]*PI/180;c.ap=0;c.foc=1;return c;}F e=ease(clampf(t,0,1));bool w=ANCHO;
 V p0=w?V(0,-7.f,56):V(0,-12.5f,103);V p1=w?V(-2.0f,12.9f,.215f):V(-1.52f,12.88f,.245f);F el0=(w?-82.5f:-83.f)*PI/180,el1=(w?3.5f:8.2f)*PI/180;F az1=(w?1.5f:.6f)*PI/180;
 F q=1-e;F z=p1.z+(p0.z-p1.z)*powf(q,1.55f);F y=p0.y+(p1.y-p0.y)*(1-powf(q,1.15f))-7.f*sinf(PI*e)*q;F x=p0.x+(p1.x-p0.x)*e;c.p=V(x,y,z);F k=ss(.12f,1,e);k=k*.55f+.45f*powf(e,2.2f);F el=el0+(el1-el0)*k;V f=dirOf(az1*k,el);c.f=f;c.up=norm(cross(cross(f,V(0,0,1)),f));F f0=(w?47.f:43.f),f1=(w?40.f:56.f);c.fov=(f0+(f1-f0)*e)*PI/180;c.ap=.0026f*ss(.80f,1,e);F db=len(BC-c.p);c.foc=db-.06f;if(w&&t<.001f){c.p=V(-7.5f,0,62);c.f=dirOf(PI/2,-83.f*PI/180);c.up=norm(cross(cross(c.f,V(0,0,1)),c.f));c.fov=43.f*PI/180;}return c;}
int main(int n,char**a){map<string,string>g;for(int i=1;i+1<n;i+=2)g[a[i]]=a[i+1];auto G=[&](const char*k,F d){return g.count(k)?(F)atof(g[k].c_str()):d;};int W=G("w",270),Hh=G("h",584),S=G("s",16);F t=G("t",0),dt=G("dt",0);ANCHO=G("ancho",0)>0;REB=(int)G("reb",6);if(g.count("cam")){F q[6];if(sscanf(g["cam"].c_str(),"%f,%f,%f,%f,%f,%f",q,q+1,q+2,q+3,q+4,q+5)==6)LIBRE.assign(q,q+6);}
 FILE*f=fopen("env.bin","rb");env.resize(EW*EH*3);if(!f||fread(&env[0],4,env.size(),f)!=env.size())return 1;fclose(f);f=fopen("pal.bin","rb");vector<F>q(4096*3);if(fread(&q[0],4,q.size(),f)!=q.size())return 1;fclose(f);for(int i=0;i<4096;i++)pal.push_back(V(q[i*3],q[i*3+1],q[i*3+2]));
 envU=G("envu",.345f);F saz=G("saz",66)*PI/180,sel=G("sel",27)*PI/180;SD=dirOf(saz,sel);makeGrass();makeGoal();makeBall();plantar();MW.llena(70,90,.1f,wear);MA.llena(150,170,.4f,[](F x,F y){F a=fbm(x*.07f+3,y*.07f,41,5),b=fbm(x*.07f,y*.07f+8,46,5);return fbm(x*.11f+a*3.2f,y*.11f+b*3.2f,41,6);});MO.llena(70,90,.12f,[](F x,F y){return fbm(x*.55f,y*.55f,171,4);});MB.llena(150,170,.15f,[](F x,F y){F a=fbm(x*.5f,y*.5f+5,53,3);return fbm(x*.9f+4+a*2.f,y*.9f+a*1.5f,51,5);});
 if(ANCHO)BC=V(-2.36f,14.0f,.1235f);
 int n0=(int)G("de",0),n1=(int)G("a",0),nT=(int)G("n",1);for(int kf=n0;kf<=n1;kf++){if(g.count("n"))t=kf/(F)(nT-1);vector<F>im(W*Hh*4,0);atomic<int>row(0);int NT=G("th",4);vector<thread>th;for(int k=0;k<NT;k++)th.emplace_back([&]{int y;while((y=row++)<Hh){for(int x=0;x<W;x++){V c(0);F dep=0;R r((uint64_t)(y*W+x)*7919+(uint64_t)(t*10007)*104729+17);int sq=(int)sqrtf((F)S);for(int s=0;s<S;s++){F jx=r.f(),jy=r.f();if(s<sq*sq){jx=(s%sq+jx)/sq;jy=(s/sq+jy)/sq;}
     // filtro suave
     F fx=(x+.5f+(jx-.5f)*1.35f)/W*2-1,fy=1-(y+.5f+(jy-.5f)*1.35f)/Hh*2;Cam C=camara(t+(r.f()-.5f)*dt);F th2=tanf(C.fov/2);V rt=norm(cross(C.f,C.up));V u=C.up;V d=norm(C.f+rt*(fx*th2*W/Hh)+u*(fy*th2));V o=C.p;if(C.ap>1e-5f){F ft=C.foc/dot(d,C.f);V fp=o+d*ft;F A=2*PI*r.f(),rr=sqrtf(r.f())*C.ap;o=o+rt*(cosf(A)*rr)+u*(sinf(A)*rr);d=norm(fp-o);}
     F dd;V L=radiance(o,d,r,&dd);F mx=max(L.x,max(L.y,L.z));if(!(mx<1e6f))continue;if(mx>5)L=L*(5/mx);c=c+L;dep+=min(dd,300.f);}
    F*p=&im[(y*W+x)*4];p[0]=c.x/S;p[1]=c.y/S;p[2]=c.z/S;p[3]=dep/S;}}});for(auto&x:th)x.join();
 string out=g.count("o")?g["o"]:"out.bin";if(g.count("n"))out=g["o"]+to_string(kf)+".bin";f=fopen(out.c_str(),"wb");fwrite(&im[0],4,im.size(),f);fclose(f);Cam C=camara(t);FILE*jf=fopen((out.substr(0,out.size()-4)+".json").c_str(),"w");fprintf(jf,"{\"t\":%g,\"p\":[%g,%g,%g],\"f\":[%g,%g,%g],\"up\":[%g,%g,%g],\"fov\":%g}\n",t,C.p.x,C.p.y,C.p.z,C.f.x,C.f.y,C.f.z,C.up.x,C.up.y,C.up.z,C.fov);fclose(jf);}}
