"""외벽·지면 재질을 그린다. 사용: python gen_tex.py <출력 폴더> [미리보기]
외벽 한 장은 '한 칸(폭) x 한 층(높이)'이며 이어 붙여도 이음매가 없다."""
import sys,numpy as np
from PIL import Image,ImageDraw,ImageFilter
from scipy import ndimage as nd
OUT=sys.argv[1]; S=1024; O=512; rng=np.random.default_rng(3)
def fnoise(n,beta=1.6,lo=1,seed=0):
    r=np.random.default_rng(seed); f=np.fft.fftfreq(n)*n; k=np.hypot(*np.meshgrid(f,f)); k[0,0]=1; a=np.where(k<lo,0,k**-beta); x=np.fft.ifft2(np.fft.fft2(r.standard_normal((n,n)))*a).real; return (x-x.mean())/x.std()
N1,N2,N3=fnoise(S,1.7,1,1),fnoise(S,1.0,8,2),fnoise(S,.3,60,4)
class L:
    def __init__(s,wall,rough=.88,n1=5,n2=3,n3=3):
        s.a=np.ones((S,S,3))*np.array(wall,float); s.a+=(N1*n1+N2*n2+N3*n3)[...,None]; s.g=np.zeros((S,S)); s.r=np.ones((S,S))*rough; s.e=np.zeros((S,S)); s.h=(N2*.06+N3*.05)
    def box(s,x0,y0,x1,y1): return slice(int(round(y0*S)),int(round(y1*S))),slice(int(round(x0*S)),int(round(x1*S)))
    def fill(s,b,c,rough=None,h=None,noise=.6,blend=1):
        q=s.box(*b); s.a[q]=s.a[q]*(1-blend)+blend*(np.array(c,float)+(N1[q]*3+N2[q]*2+N3[q]*2)[...,None]*noise); s.g[q]=0
        if rough is not None: s.r[q]=rough
        if h is not None: s.h[q]=h+N3[q]*.03
    def glass(s,b,c=(46,56,64),curt=0,lit=1):
        q=s.box(*b); H,W=s.a[q].shape[:2]; yy=np.linspace(0,1,H)[:,None]; g=np.array(c,float)*(1.12-.35*yy)[...,None]+(N1[q]*3)[...,None]
        s.a[q]=g; s.g[q]=1; s.r[q]=.08; s.h[q]=-1.2; s.e[q]=lit*(.75+.25*yy)
        if curt:
            x=np.linspace(0,1,W); m=(x<curt)|(x>1-curt*.8); f=.86+.14*np.sin(x*W*.32); s.a[q]=np.where(m[None,:,None],np.array([168,162,150])*f[None,:,None]*(1.05-.25*yy)[...,None],s.a[q])
    def frame(s,b,t,c,h=.5,rough=.45):
        x0,y0,x1,y1=b
        for bb in((x0,y0,x1,y0+t),(x0,y1-t,x1,y1),(x0,y0,x0+t,y1),(x1-t,y0,x1,y1)): s.fill(bb,c,rough,h,.3)
    def shade(s,b,k,soft=.02):  # 처마·턱 아래 그늘
        q=s.box(*b); n=s.a[q].shape[0]; s.a[q]*=(1-k*np.linspace(1,0,n))[:,None,None]
    def window(s,b,fr=(205,207,206),sash=2,curt=0,t=.010,c=(46,56,64),sill=True):
        x0,y0,x1,y1=b; s.glass(b,c,curt)
        for i in range(1,sash): x=x0+(x1-x0)*i/sash; s.fill((x-t*.7,y0,x+t*.7,y1),fr,.45,.1,.2)
        s.frame(b,t,fr); s.shade((x0,y0+t,x1,y0+t+.05),.55)
        if sill: s.fill((x0-.015,y1,x1+.015,y1+.018),(178,176,170),.8,1.2,.4); q=s.box(x0,y1+.018,x1,min(1,y1+.16)); s.a[q]*=(1-.16*np.clip(N2[q[0],q[1]]*0+np.linspace(1,0,s.a[q].shape[0])[:,None]*(.5+.5*(N1[[0],q[1]]>0)),0,1))[...,None]
    def bricks(s,c,mort,rows=22,cols=9,var=16,q=(0,0,1,1)):
        b=s.box(*q); yy,xx=np.mgrid[0:S,0:S]; r=(yy*rows//S); xo=(xx+(r%2)*(S/cols/2))%S; k=(xo*cols//S).astype(int); fy=(yy*rows/S)%1; fx=(xo*cols/S)%1; m=(fy<.10)|(fx<.045)
        t=np.random.default_rng(9).normal(0,1,(rows,cols))[r,k]; A=np.array(c)[None,None]+(t*var)[...,None]*np.array([1,.8,.7])+(N2*4+N3*5)[...,None]; A=np.where(m[...,None],np.array(mort)+(N3*5)[...,None],A); s.a[b]=A[b]; s.h[b]=np.where(m,-.35,.1+t*.05)[b]
    def panels(s,nx,ny,dark=.6,w=.004,h=-.5):
        for i in range(nx): x=i/nx; q=s.box(x,0,x+w,1); s.a[q]*=dark; s.h[q]=h
        for i in range(ny): y=i/ny; q=s.box(0,y,1,y+w); s.a[q]*=dark; s.h[q]=h
    def ac(s,x,y,w=.13,h=.17):
        s.fill((x,y,x+w,y+h),(200,200,194),.6,2.2,.6); q=s.box(x+.012,y+.02,x+w*.72,y+h-.02); H,W=s.a[q].shape[:2]; yy,xx=np.mgrid[-1:1:H*1j,-1:1:W*1j]; d=np.hypot(yy,xx); s.a[q]=np.where((d<.92)[...,None],70+30*(np.sin(d*40)>0)[...,None],s.a[q]); s.shade((x,y+h,x+w,min(1,y+h+.05)),.4)
    def out(s):
        def ds(a): return a.reshape(O,2,O,2,-1).mean((1,3))
        gy,gx=[(np.roll(s.h,-1,a)-np.roll(s.h,1,a))*1.3 for a in(0,1)]; n=np.stack([-gx,gy,np.ones_like(gx)],-1); n/=np.linalg.norm(n,axis=-1,keepdims=True)
        return ds(np.clip(s.a,0,255)),ds(np.stack([s.g*255,s.r*255,s.e*255],-1)),ds(n*127.5+127.5)
def apt():
    l=L((222,219,211),.85,4,2,2); l.fill((0,.80,1,1),(214,210,200),.85,.6); l.fill((0,.965,1,1),(160,157,150),.9,1.6); l.window((.02,.10,.98,.79),(226,228,227),4,.13,.008,(58,70,78),False); l.fill((.02,.455,.98,.463),(215,217,216),.4,.6)
    l.shade((0,0,1,.10),.35); l.fill((0,0,.022,1),(206,202,193),.85,1.4); l.fill((.978,0,1,1),(206,202,193),.85,1.4); return l
def aptside(): l=L((224,220,211),.9,7,3,2); q=l.box(0,.985,1,1); l.a[q]*=.93; return l
def villa1():
    l=L((0,0,0)); l.bricks((140,84,68),(160,150,138),36,17,13); l.fill((0,.95,1,1),(176,170,160),.85,.8); l.window((.14,.22,.60,.70),(222,222,218),2,.18)
    for i in range(1,9): x=.14+.46*i/9; l.fill((x-.0025,.42,x+.0025,.70),(188,188,184),.4,1.4,.1)
    l.fill((.14,.42,.60,.428),(188,188,184),.4,1.5,.1); l.window((.74,.28,.90,.52),(222,222,218),1); l.ac(.70,.68); l.fill((.655,0,.670,1),(150,140,130),.5,1.8,.3); return l
def villa2():
    l=L((196,186,170),.75,6,5,6); l.panels(3,5,.72); l.fill((0,.93,1,1),(142,136,126),.8,.8); l.window((.10,.20,.62,.72),(70,72,74),3,.12); l.window((.76,.26,.92,.50),(70,72,74),1); l.ac(.74,.66); return l
def house(): l=L((206,196,178),.92,8,5,5); l.window((.20,.26,.66,.72),(120,84,58),2,.2,.014); l.fill((0,.94,1,1),(150,142,130),.9,.6); l.window((.78,.32,.92,.56),(120,84,58),1); return l
def shop():
    l=L((188,186,180),.6,5,3,2); l.panels(4,4,.8,.003); l.window((.04,.24,.96,.88),(92,94,96),4,.05,.008,(52,64,70),False); l.fill((.04,.60,.96,.607),(92,94,96),.4,.4); l.shade((0,0,1,.06),.25); l.fill((0,.955,1,1),(160,158,152),.8,.8); return l
def glassy():
    l=L((60,72,82),.3,1,1,1); l.glass((0,0,1,1),(58,82,96)); l.glass((0,.76,1,1),(38,50,60),0,0); l.fill((0,.755,1,.765),(150,156,160),.3,1,.2); l.fill((0,0,1,.010),(150,156,160),.3,1,.2)
    for i in range(2): l.fill((i/2,0,i/2+.012,1),(158,164,168),.3,1.6,.2)
    return l
def stone(): 
    l=L((178,170,158),.7,5,5,7); l.panels(4,4,.75); l.window((.10,.18,.90,.80),(58,60,62),3,.04,.010,(44,54,60)); return l
def school(): l=L((226,212,184),.88,5,3,3); l.fill((0,.90,1,1),(178,116,84),.85,.3); l.window((.03,.22,.97,.74),(232,233,230),6,.05,.007); l.fill((.03,.40,.97,.408),(232,233,230),.4,.4); return l
def metal():
    l=L((176,186,192),.42,5,3,1); x=np.arange(S)/S; r=np.abs(((x*24)%1)-.5)*2; l.a*=(.88+.16*r)[None,:,None]; l.h+=r[None]*1.6; l.panels(1,1,.7); return l
def green(): l=L((214,222,218),.25,4,2,1); l.g[:]=.5; l.panels(6,2,.75,.008,.8); return l
def granite(): 
    l=L((176,168,154),.85,5,7,12); l.bricks((170,163,150),(140,134,122),8,4,9); l.window((.30,.14,.70,.80),(74,64,52),2,.06,.012); l.fill((.27,.08,.73,.14),(192,186,172),.8,1.6); return l
def store():
    l=L((120,120,118),.6,4,3,2); l.fill((0,0,1,.24),(96,98,100),.5,1); l.glass((.02,.26,.98,.985),(70,78,80)); q=l.box(.02,.26,.98,.985); 
    r=np.random.default_rng(5)
    for i in range(26):
        x,y=r.random()*.8+.05,.50+r.random()*.36; w,h=.03+r.random()*.09,.04+r.random()*.12; c=np.array([[170,120,80],[190,180,160],[110,130,120],[180,90,70],[90,90,110]][r.integers(5)])*(.45+.4*r.random()); b=l.box(x,y,min(.95,x+w),min(.96,y+h)); l.a[b]=l.a[b]*.45+c*.55
    for i in range(6): b=l.box(.08+i*.15,.30,.14+i*.15,.312); l.a[b]=(250,244,225)
    for x in(.02,.33,.62,.66,.97): l.fill((x-.006,.26,x+.006,1),(64,66,68),.4,1,.1)
    l.fill((.02,.255,.98,.268),(64,66,68),.4,1,.1); l.fill((.60,.66,.614,.80),(210,210,208),.25,2,.1); l.shade((0,.24,1,.34),.5); l.fill((0,.985,1,1),(120,118,114),.9,.5); return l
def pilo():
    l=L((190,182,168),.85,6,4,4); l.panels(4,4,.8); l.glass((.36,.10,.95,1),(30,31,32),0,0); q=l.box(.36,.10,.95,1); l.g[q]=0; l.r[q]=.9; l.h[q]=-2; l.shade((.36,.10,.95,.6),.6); l.fill((.08,.18,.28,.985),(108,112,116),.4,-.3); l.glass((.10,.22,.26,.7),(60,70,74)); l.e[l.box(.10,.22,.26,.7)]=.8; return l
def roofg(): l=L((92,132,104),.8,12,7,4); l.a*=(1-.10*np.clip(N1,0,2))[...,None]; l.panels(2,2,.88,.004); return l
def roofc(): l=L((150,148,142),.9,10,6,5); l.a*=(1-.10*np.clip(N1,0,2))[...,None]; l.panels(3,3,.85,.004); return l
LA=[apt,aptside,villa1,villa2,house,shop,glassy,stone,school,metal,green,granite,store,pilo,roofg,roofc]
R=[f().out() for f in LA]
for i,n in enumerate(("fa","fm","fn")): Image.fromarray(np.concatenate([r[i] for r in R]).astype(np.uint8)).save(f"{OUT}/{n}.webp",quality=84 if i<2 else 88)
# ── 지면: 아스팔트, 보도블록, 잔디, 숲바닥, 흙, 콘크리트
def grd():
    o=[]
    a=np.ones((S,S,3))*np.array([84,84,86])+(N1*5+N2*5+N3*13)[...,None]; o.append((a,N3*.5+N2*.2,.93))
    yy,xx=np.mgrid[0:S,0:S]; rows,cols=16,8; r=yy*rows//S; xo=(xx+(r%2)*S//(2*cols))%S; k=xo*cols//S; m=((yy*rows/S)%1<.07)|((xo*cols/S)%1<.035); t=np.random.default_rng(2).normal(0,1,(rows,cols))[r,k]; pal=np.array([[164,158,150],[150,146,142],[172,160,148]])[np.random.default_rng(4).integers(0,3,(rows,cols))[r,k]]
    o.append((np.where(m[...,None],96,pal+(t*7+N2*4+N3*6+N1*4)[...,None]),np.where(m,-.7,t*.12+N3*.1),.88))
    bl=np.abs(fnoise(S,.2,90,11)); g=np.array([86,98,56])+(N1*8+N2*11)[...,None]*np.array([1.1,1,.6])+(fnoise(S,.1,110,12)*20)[...,None]*np.array([.9,1,.6]); o.append((g,bl*.9,.95))
    f=np.array([88,72,48])+(N1*8+N2*16)[...,None]+(fnoise(S,.4,40,14)*17)[...,None]*np.array([1.15,1,.6]); o.append((f,N2*.6+N3*.5,.96))
    s=np.array([172,150,116])+(N1*8+N2*7+N3*9)[...,None]; o.append((s,N2*.4+N3*.35,.95))
    c=np.array([146,143,136])+(N1*9+N2*6+N3*6)[...,None]; q=(xx%(S//2)<5)|(yy%(S//2)<5); o.append((np.where(q[...,None],c*.72,c),np.where(q,-.6,N3*.15),.9)); return o
GA=[];GN=[]
for a,h,r in grd():
    ds=lambda a:a.reshape(O,2,O,2,-1).mean((1,3)); gy,gx=[(np.roll(h,-1,i)-np.roll(h,1,i))*1.1 for i in(0,1)]; n=np.stack([-gx,gy,np.ones_like(gx)],-1); n/=np.linalg.norm(n,axis=-1,keepdims=True); GA.append(ds(np.clip(a,0,255)));GN.append(ds(n*127.5+127.5))
Image.fromarray(np.concatenate(GA).astype(np.uint8)).save(f"{OUT}/ga.webp",quality=82); Image.fromarray(np.concatenate(GN).astype(np.uint8)).save(f"{OUT}/gn.webp",quality=84)
h=sum(np.sin(2*np.pi*(kx*np.arange(256)[None]/256+ky*np.arange(256)[:,None]/256)+p)*a for kx,ky,p,a in [(int(v[0]),int(v[1]),v[2],1/np.hypot(v[0],v[1])**.9) for v in np.c_[rng.integers(-14,15,60),rng.integers(-14,15,60)+.0,rng.random(60)*6.28] if abs(v[0])+abs(v[1])>2]); gy,gx=[(np.roll(h,-1,i)-np.roll(h,1,i))*1.4 for i in(0,1)]; n=np.stack([-gx,-gy,np.ones_like(gx)],-1); n/=np.linalg.norm(n,axis=-1,keepdims=True); Image.fromarray((n*127.5+127.5).astype(np.uint8)).save(f"{OUT}/wn.webp",quality=90)
if len(sys.argv)>2:
    W=Image.new("RGB",(8*256,3*256))
    for i,r in enumerate([r[0] for r in R]+GA): W.paste(Image.fromarray(r.astype(np.uint8)).resize((256,256)),(i%8*256,i//8*256))
    W.save(sys.argv[2])
