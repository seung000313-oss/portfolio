"""원자료(parquet, 고도, 위성사진)를 1km 타일로 가공한다.
사용: python bake.py <원자료 폴더> <seoul|pyeongtaek> <출력 폴더>
좌표: x=동쪽, y=북쪽(미터, 지역 중심 기준). 화면에서는 z=-y."""
import sys,os,json,gzip,re,time,math
import numpy as np, pyarrow.parquet as pq, shapely
from shapely import STRtree
from scipy import ndimage as nd, sparse as sp
from scipy.sparse.linalg import spsolve
from rasterio.features import rasterize
from rasterio.transform import from_origin
from PIL import Image
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); import zones
G,R,OUT=sys.argv[1:4]
BOX={"seoul":(126.86,37.470,127.26,37.615),"pyeongtaek":(127.035,36.965,127.145,37.075)}[R]
NX,NY={"seoul":(36,17),"pyeongtaek":(10,13)}[R]
LON,LAT=(BOX[0]+BOX[2])/2,(BOX[1]+BOX[3])/2
KX,KY=111320*math.cos(math.radians(LAT)),110980
W,H=NX*1000,NY*1000
rng=np.random.default_rng(7); t0=time.time()
log=lambda *a:print(f"[{R} {time.time()-t0:5.0f}s]",*a,flush=True)
def proj(g): return shapely.transform(g,lambda a:(a-[LON,LAT])*[KX,KY])
def load(ty,cols): 
    t=pq.read_table(f"{G}/{R}-{ty}.parquet",columns=cols+["geometry"]); d=t.drop(["geometry"]).to_pylist()
    return d,proj(shapely.from_wkb(np.array(t["geometry"].to_pylist(),dtype=object)))
name=lambda d:(d.get("names") or {}).get("primary")
# ── 2m 래스터 도우미
C=2.0; RW,RH=int(W/C),int(H/C); TF=from_origin(-W/2,H/2,C,C)
def ras(gs,val=1,out=None,touched=False):
    gs=[(g,val) if not isinstance(g,tuple) else g for g in gs]
    gs=[g for g in gs if g[0] is not None and not g[0].is_empty]
    if out is None: out=np.zeros((RH,RW),np.uint8)
    if gs: rasterize(gs,out=out,transform=TF,all_touched=touched)
    return out
def samp(A,x,y):
    i=np.clip(((H/2-np.asarray(y))/C).astype(int),0,RH-1); j=np.clip(((np.asarray(x)+W/2)/C).astype(int),0,RW-1); return A[i,j]

# ── 지면 종류
CLS=dict(grass=1,park=1,garden=1,village_green=1,meadow=1,recreation_ground=1,golf_course=1,cemetery=1,flowerbed=1,grassland=1,heath=1,scrub=2,wetland=1,shrubbery=1,greenfield=1,
 wood=2,forest=2,orchard=2,farmland=3,farmyard=3,sand=4,bunker=4,brownfield=4,construction=4,bare_rock=4,plaza=6,pedestrian=6,pitch=7,track=8,playground=11,railway=10)
lu,lug=load("land_use",["class","names"]); la,lag=load("land",["class","names"]); wa,wag=load("water",["class","subtype","names","is_salt","is_intermittent"])
ground=np.zeros((RH,RW),np.uint8)
order=["cemetery","park","farmland","farmyard","construction","brownfield","greenfield","golf_course","recreation_ground","meadow","village_green","garden","grass","grassland","heath","wetland","scrub","shrubbery","orchard","forest","wood","sand","bare_rock","bunker","railway","plaza","pedestrian","flowerbed","playground","track","pitch"]
poly=lambda g:g.geom_type in("Polygon","MultiPolygon")
gs=[]
for k in order:
    gs+=[(g,CLS[k]) for d,g in zip(lu+la,list(lug)+list(lag)) if d["class"]==k and poly(g)]
ras(gs,out=ground)
infra,infg=load("infrastructure",["class","names"])
ras([(g,9) for d,g in zip(infra,infg) if d["class"]=="parking" and poly(g)],out=ground)
sat=np.asarray(Image.open(f"{G}/{R}-sat.png")).astype(float)
def satat(x,y):
    j=(np.asarray(x)/KX+LON-BOX[0])/(BOX[2]-BOX[0])*sat.shape[1]; i=(BOX[3]-(np.asarray(y)/KY+LAT))/(BOX[3]-BOX[1])*sat.shape[0]
    return np.stack([nd.map_coordinates(sat[...,c],[np.clip(i,0,sat.shape[0]-1),np.clip(j,0,sat.shape[1]-1)],order=1) for c in range(3)],-1)
# 지도에 없는 곳은 위성사진의 녹지로 채운다
xs=np.arange(NX*100)*10-W/2+5; ys=H/2-np.arange(NY*100)*10-5
S=satat(*np.meshgrid(xs,ys)); green=(S[...,1]>S[...,0]*1.04)&(S[...,1]>S[...,2]*1.02)
dark=green&(S.sum(-1)<150); g10=np.where(nd.binary_opening(dark,iterations=2),2,np.where(green&(S.sum(-1)<235),1,0)).astype(np.uint8)
g2=g10.repeat(5,0).repeat(5,1); ground=np.where(ground==0,g2,ground)
wpoly=[g for d,g in zip(wa,wag) if poly(g) and not d.get("is_intermittent") and d["class"] not in("swimming_pool","fountain")]
water=ras(wpoly); ground[water>0]=5; log("ground",np.bincount(ground.ravel()).tolist())

# ── 고도: 건물 높이가 섞인 원자료를 눌러 지면만 남긴다
dem=np.load(f"{G}/{R}-dem.npy"); D=20.0; gx,gy=NX*50+1,NY*50+1
X,Y=np.meshgrid(np.arange(gx)*D-W/2,H/2-np.arange(gy)*D)
fj=(X/KX+LON-BOX[0])/(BOX[2]-BOX[0])*(dem.shape[1]-1); fi=(BOX[3]-(Y/KY+LAT))/(BOX[3]-BOX[1])*(dem.shape[0]-1)
z=nd.map_coordinates(nd.median_filter(dem,3),[fi,fj],order=1,mode="nearest")
wood=nd.gaussian_filter((ground[::10,::10]==2).astype(float),2); wood=np.pad(wood,((0,1),(0,1)),"edge")
low=nd.gaussian_filter(nd.percentile_filter(z,22,size=9),3.2); hi=nd.gaussian_filter(z,.9)
w=np.clip((wood-.35)/.4,0,1); w=w*w*(3-2*w); hgt=low*(1-w)+np.maximum(hi,low)*w
wd=water[::2,::2]>0; sd=(nd.distance_transform_edt(~wd)-nd.distance_transform_edt(wd))*4
gi=lambda A,o=1:nd.map_coordinates(A.astype(float),[np.clip(np.arange(gy)*5,0,A.shape[0]-1)[:,None].repeat(gx,1),np.clip(np.arange(gx)*5,0,A.shape[1]-1)[None].repeat(gy,0)],order=o)
sd=gi(sd); inw=(sd<6).astype(float); lo2=nd.minimum_filter(low,5)
lev=nd.gaussian_filter(lo2*inw,14)/np.maximum(nd.gaussian_filter(inw,14),1e-6)
near=sd<90
hgt=np.where(sd<=0,lev-np.minimum(3.5,-sd*.22+.15),np.where(near,np.maximum(hgt,lev+np.minimum(2.2,sd*.16)),hgt))
wl=np.where(sd<60,lev,-999.)
def zat(x,y):  # 화면의 삼각형 분할과 같은 보간
    u=np.clip((np.asarray(x)+W/2)/D,0,gx-1.001);v=np.clip((H/2-np.asarray(y))/D,0,gy-1.001);i=v.astype(int);j=u.astype(int);a=u-j;b=v-i
    h00,h10,h01,h11=hgt[i,j],hgt[i,j+1],hgt[i+1,j],hgt[i+1,j+1]
    return np.where(a+b<1,h00+(h10-h00)*a+(h01-h00)*b,h11+(h01-h11)*(1-a)+(h10-h11)*(1-b))
os.makedirs(f"{OUT}/t",exist_ok=True)
q=lambda A:np.clip(np.round((A+50)*50),0,65535).astype("<u2")
dz=lambda a:np.diff(a.astype(np.int32),axis=1,prepend=0).astype("<i2")   # 차분 저장(압축용)
open(f"{OUT}/h.bin","wb").write(gzip.compress(dz(q(hgt)).tobytes()+dz(q(np.where(wl<-900,-50,wl))).tobytes(),9)); log("height",hgt.min(),hgt.max())

# ── 건물
bl,bg=load("building",["id","names","height","min_height","num_floors","class","subtype","has_parts","is_underground"])
SKIP=json.load(open(os.path.join(os.path.dirname(__file__),"landmarks.json"))).get(R,[])
cx=shapely.get_x(shapely.centroid(bg));cy=shapely.get_y(shapely.centroid(bg)); keep=np.ones(len(bl),bool)
for lo,la_,r,_ in SKIP: keep&=np.hypot(cx-(lo-LON)*KX,cy-(la_-LAT)*KY)>r
hand=lambda ds,x,y:np.array([zones.drop(shapely.Point(a/KX+LON,b/KY+LAT),name(d) or "") for d,a,b in zip(ds,x,y)],bool)
keep&=np.array([not(d["is_underground"] or d["has_parts"]) for d in bl])&(shapely.area(bg)>9)
keep&=(abs(cx)<W/2-1)&(abs(cy)<H/2-1)
bl=[d for d,k in zip(bl,keep) if k]; bg=bg[keep]
pl,pg=load("building_part",["names","height","min_height","num_floors","class" if False else "roof_shape","is_underground"])
pcx=shapely.get_x(shapely.centroid(pg));pcy=shapely.get_y(shapely.centroid(pg)); pk=np.array([not d["is_underground"] for d in pl])&(abs(pcx)<W/2-1)&(abs(pcy)<H/2-1)
for lo,la_,r,_ in SKIP: pk&=np.hypot(pcx-(lo-LON)*KX,pcy-(la_-LAT)*KY)>r
for d in pl: d["part"]=1
bl+=[d for d,k in zip(pl,pk) if k]; bg=np.concatenate([bg,pg[pk]])
bmask=ras(list(bg)); bdist=nd.distance_transform_edt(bmask==0).astype(np.float32)*C; log("buildings",len(bl))
# 직접 세우는 자리는 여기서 뺀다. 앞에서 빼면 난수 순서와 가로수가 모두 바뀐다
N0=len(bl); HK=~hand(bl,shapely.get_x(shapely.centroid(bg)),shapely.get_y(shapely.centroid(bg))); bl=[d for d,k in zip(bl,HK) if k]; bg=bg[HK]; bmask=ras(list(bg)); log("hand",N0-len(bl))

# ── 도로
WD=dict(motorway=14,trunk=13,primary=20,secondary=14,tertiary=9.5,residential=6,living_street=5,unclassified=6,service=4,pedestrian=6,footway=2.4,cycleway=3,path=1.4,steps=2.4,track=3,bridleway=1.5,unknown=4)
KL=["motorway","trunk","primary","secondary","tertiary","residential","living_street","unclassified","service","pedestrian","footway","cycleway","path","steps","track","rail","subway"]
rl,rg=load("segment",["id","names","subtype","class","subclass","road_flags","rail_flags","width_rules","level_rules","access_restrictions"])
def ranges(rules,test):
    o=[]
    for r in rules or []:
        if test(r): o.append(tuple(r.get("between") or (0,1)))
    return o
inr=lambda R_,t:any(a<=t<=b for a,b in R_)
segs=[] # (cls,width,flags,name,pts,isbridge[],level[])
for d,g in zip(rl,rg):
    if g.geom_type!="LineString" or d["subtype"]=="water": continue
    k=d["class"]
    if d["subtype"]=="rail": k="rail" if k!="subway" else "subway"
    if k=="bridleway": k="path"
    if k=="unknown": k="service"
    L=g.length
    if L<1: continue
    fl=d["road_flags"] if d["subtype"]=="road" else d["rail_flags"]
    br=ranges(fl,lambda r:"is_bridge" in (r["values"] or [])); tn=ranges(fl,lambda r:"is_tunnel" in (r["values"] or []) or "is_covered" in (r["values"] or []) and False)
    lv=[(r["value"],tuple(r.get("between") or(0,1))) for r in d["level_rules"] or []]
    if k=="subway" and not br: continue
    one=any(a["access_type"]=="denied" and (a.get("when") or {}).get("heading")=="backward" for a in d["access_restrictions"] or [])
    wr=(d["width_rules"] or [{}])[0].get("value"); w=wr or WD.get(k,3.2)
    if k in("rail","subway"): w=3.4
    elif one and not wr: w=dict(motorway=14,trunk=13,primary=13,secondary=10,tertiary=7).get(k,min(w,5))
    if d["subclass"] in("sidewalk","crosswalk"): 
        if d["subclass"]=="crosswalk": continue
        w=2.4
    if (d["subclass"] or"")=="link": w=min(w,6.5)
    cuts=sorted({t for a in br+tn for t in a}|{0,1}); n=max(1,int(L//12)); ts=np.unique(np.concatenate([np.linspace(0,1,n+1),cuts,shapely.line_locate_point(g,shapely.points(shapely.get_coordinates(g)),normalized=True)]))
    ts=ts[np.r_[True,np.diff(ts)*L>.4]]
    if len(ts)<2: continue
    p=shapely.get_coordinates(shapely.line_interpolate_point(g,ts,normalized=True))
    if abs(p[:,0]).max()>W/2-2 or abs(p[:,1]).max()>H/2-2: continue
    mid=(ts[1:]+ts[:-1])/2; B=np.array([inr(br,t) for t in mid]); T=np.array([inr(tn,t) for t in mid]); V=np.array([max([v for v,q_ in lv if q_[0]<=t<=q_[1]]+[1]) for t in mid])
    if not wr and k not in("rail","subway") and not B.any():
        m=np.percentile(samp(bdist,p[:,0],p[:,1]),25); w=max(2.2 if KL.index(k)>7 else 3.2,min(w,2*m-.4))
    segs.append((KL.index(k),w,int(one),name(d),p,B,T,V))
log("segments",len(segs))
# 교량 높이: 양 끝은 지면에 묶고 가운데는 여유 높이를 향해 매끄럽게 푼다
key=lambda p:(round(p[0]*2),round(p[1]*2)); nodes={}; E=[];tg={};gnd=set()
for s in segs:
    for i,(b,t) in enumerate(zip(s[5],s[6])):
        a,c=key(s[4][i]),key(s[4][i+1])
        if b:
            for u,pt in((a,s[4][i]),(c,s[4][i+1])):
                if u not in nodes: nodes[u]=len(nodes)
                j=nodes[u]; gz=float(zat(*pt)); wet=samp(water,*pt)>0; tgt=gz+5.8*min(s[7][i],3)+(9 if wet else 0); tg[j]=max(tg.get(j,-99),tgt)
            E.append((nodes[a],nodes[c],max(.5,np.hypot(*(s[4][i]-s[4][i+1])))))
        elif not t: gnd|={a,c}
N=len(nodes)
if N:
    e=np.array(E);i,j=e[:,0].astype(int),e[:,1].astype(int);l=e[:,2]; k=1/l
    A=sp.coo_matrix((np.r_[-k,-k,k,k],(np.r_[i,j,i,j],np.r_[j,i,i,j])),(N,N)).tocsr()
    m=np.zeros(N);np.add.at(m,i,l/2);np.add.at(m,j,l/2); T=np.array([tg[n] for n in range(N)])
    fix=np.zeros(N,bool);gz=np.zeros(N)
    for u,n in nodes.items():
        if u in gnd: fix[n]=True;gz[n]=float(zat(u[0]/2,u[1]/2))
    wgt=m/45**2; wgt[fix]=1e5; T[fix]=gz[fix]
    ZB=spsolve((A+sp.diags(wgt)).tocsc(),wgt*T)
log("bridges",N)
tiles={}
def tile(x,y): 
    k=(int((x+W/2)//1000),int((H/2-y)//1000)); return tiles.setdefault(k,dict(b=[],r=[],t=[],p=[],s=[],bn={}))
org=lambda k:(k[0]*1000-W/2+500,H/2-k[1]*1000-500)
rmask=np.zeros((RH,RW),np.uint8); buf=[]
for s in segs:
    if s[0]<=8 and not (s[5]|s[6]).all():
        run=[i for i in range(len(s[5])) if not(s[5][i] or s[6][i])]
        if len(run)==len(s[5]): buf.append(shapely.LineString(s[4]).buffer(s[1]/2,cap_style="flat"))
        else: buf+=[shapely.LineString(s[4][i:i+2]).buffer(s[1]/2) for i in run]
ras(buf,out=rmask); rdist=nd.distance_transform_edt(rmask==0).astype(np.float32)*C
far=[]
for s in segs:
    c,w,one,nm,p,B,T,V=s; i=0
    while i<len(B):
        if T[i]: i+=1; continue
        k=(int(((p[i,0]+p[i+1,0])/2+W/2)//1000),int((H/2-(p[i,1]+p[i+1,1])/2)//1000)); j=i
        while j+1<len(B) and B[j+1]==B[i] and not T[j+1] and k==(int(((p[j+1,0]+p[j+2,0])/2+W/2)//1000),int((H/2-(p[j+1,1]+p[j+2,1])/2)//1000)): j+=1
        q_=p[i:j+2]; zz=np.array([ZB[nodes[key(a)]] for a in q_]) if B[i] else None
        tile(*((p[i]+p[i+1])/2))["r"].append((c,w,one|(2 if B[i] else 0),nm,q_,zz))
        if B[i] and (c<=3 or c>=15): far.append((c,w,q_,zz))
        i=j+1
log("roads tiled")

# ── 건물 높이와 겉모습
area=shapely.area(bg); cx=shapely.get_x(shapely.centroid(bg));cy=shapely.get_y(shapely.centroid(bg)); cen=np.c_[cx,cy]
big=ras([shapely.LineString(s[4]).buffer(s[1]/2+4) for s in segs if s[0]<=4 and not s[5].any()]); bd=nd.distance_transform_edt(big==0)*C
road=samp(bd,cx,cy)-np.sqrt(area)/2
resid=ras([g for d,g in zip(lu,lug) if d["class"] in("residential",) and poly(g)]); schl=ras([g for d,g in zip(lu,lug) if d["class"] in("school","kindergarten") and poly(g)]); uni=ras([g for d,g in zip(lu,lug) if d["class"] in("university","college") and poly(g)]); ind=ras([g for d,g in zip(lu,lug) if d["class"] in("industrial","works") and poly(g)])
inR,inS,inU,inI=[samp(a,cx,cy)>0 for a in(resid,schl,uni,ind)]
fl=np.array([d.get("num_floors") or 0 for d in bl],float); ht=np.array([d.get("height") or 0 for d in bl],float); rnd=rng.random(N0)[HK]
AP=re.compile(r"^(제?\d{2,4})동?$|아파트|자이|래미안|푸르지오|힐스테이트|e편한|롯데캐슬|아이파크|더샵"); SQ=np.sqrt(area)
st=np.full(len(bl),1,np.uint8)
for n,d in enumerate(bl):
    k=d.get("class");nm=name(d) or "";a=area[n];f=fl[n];h=ht[n];r=road[n]
    if k=="apartments" and (f>=8 or h>=24 or(not f and not h and a>330)) or(k in(None,"residential") and AP.search(nm) and a>250): s=0
    elif inU[n] or k in("university","college"): s=11
    elif inS[n] and a>250 or k in("school","kindergarten"): s=6
    elif k in("greenhouse","glasshouse"): s=8
    elif k in("church","temple","cathedral","religious","chapel","mosque","shrine"): s=9
    elif k in("roof","carport","canopy"): s=10
    elif inI[n] and a>300 or k in("industrial","warehouse","factory","hangar","manufacture"): s=7
    elif k in("office",) or h>45 or f>12: s=0 if (inR[n] and r>25 and a<1500) else (4 if rnd[n]<.6 else 5)
    elif k in("commercial","retail","supermarket","hotel","hospital","civic","government","public") : s=5 if a>1500 else 3
    elif h>26 and r>20 and a<1600: s=0
    elif r<12 and a>90: s=(4 if rnd[n]<.35 else 5) if a>700 else 3
    elif a<95 or k in("house","detached","bungalow"): s=2
    elif a>900: s=5
    elif k in("apartments","residential","terrace","dormitory"): s=1
    else: s=3 if rnd[n]<.18 else 1
    st[n]=s
apk=(st==0)&((ht>0)|(fl>0)); hh=np.where(ht>0,ht,fl*np.where(st==0,2.85,3.4)+np.where(st==0,1.5,.8))
tree=STRtree(shapely.points(cen[apk])) if apk.any() else None; aph=hh[apk]
need=(hh<=0.9)
est={1:lambda n:2.9*(3+int(rnd[n]*2.6))+.8,2:lambda n:3.0*(1+int(rnd[n]*2.2))+.6,3:lambda n:3.5*min(9,2+int(rnd[n]*3)+int(area[n]/170))+.8,4:lambda n:3.9*min(20,5+int(rnd[n]*6)+int(area[n]/300)),5:lambda n:3.7*min(14,3+int(rnd[n]*5)+int(area[n]/600)),6:lambda n:3.5*(4+int(rnd[n]*1.8)),7:lambda n:7+rnd[n]*5,8:lambda n:3.2,9:lambda n:12+rnd[n]*6,10:lambda n:4.5,11:lambda n:3.7*(4+int(rnd[n]*3))}
if tree is not None:
    ni=np.where(need&(st==0))[0]
    for n in ni:
        c_=tree.query(shapely.Point(*cen[n]).buffer(350)); hh[n]=np.median(aph[c_])*(1+.0*rnd[n]) if len(c_)>2 else 43
for n in np.where(need&(st!=0))[0]: hh[n]=est[int(st[n])](n)
if (st==10).any(): hh[st==10]=np.minimum(hh[st==10],7)
log("styles",np.bincount(st).tolist(),"known",round(1-need.mean(),3))
sb=shapely.simplify(bg,.35); FB=[]
recs=[None]*len(bl)
for n,g in enumerate(sb):
    d=bl[n]; k=tile(cx[n],cy[n]); o=org((int((cx[n]+W/2)//1000),int((H/2-cy[n])//1000)))
    for g1 in getattr(g,"geoms",[g]):
        if g1.geom_type!="Polygon" or g1.area<8: continue
        g1=shapely.orient_polygons(g1) if hasattr(shapely,"orient_polygons") else shapely.geometry.polygon.orient(g1)
        rs=[np.asarray(g1.exterior.coords)[:-1]]+[np.asarray(i.coords)[:-1] for i in g1.interiors if shapely.Polygon(i).area>60]
        if len(rs[0])>400: continue
        zz=zat(rs[0][:,0],rs[0][:,1]); base=float(zz.min()); top=float(zz.mean())+hh[n]
        mn=d.get("min_height") or 0
        rec=(int(st[n]),int(rnd[n]*255),top-base,base,mn,[(r-o) for r in rs])
        if name(d): k["bn"][len(k["b"])]=name(d)
        k["b"].append(rec); recs[n]=(rs[0],base)
    if hh[n]>=24 or area[n]>1300:
        q_=shapely.oriented_envelope(g); c4=np.asarray(q_.exterior.coords) if q_.geom_type=="Polygon" else None
        if c4 is not None:
            e1,e2=c4[1]-c4[0],c4[2]-c4[1]; f_=min(1,math.sqrt(area[n]/max(q_.area,1))); cc=c4[:4].mean(0)
            FB.append((cc[0],cc[1],np.hypot(*e1)*f_,np.hypot(*e2)*f_,math.atan2(e1[1],e1[0]),hh[n],float(zat(*cc)),st[n],rnd[n]))
log("buildings tiled, far",len(FB))

# ── 간판: 실제 상호를 길가 쪽 벽에 층별로 단다
pl_,pp=load("place",["names","basic_category","confidence","operating_status"])
BAD=re.compile(r"[<>{}]|Double|Room|룸 |퀸|숙소|에어비|http|☆|★",re.I); btree=STRtree(bg); px=shapely.get_x(pp);py=shapely.get_y(pp)
okp=[n for n,d in enumerate(pl_) if d["confidence"]>.45 and name(d) and 1<len(name(d))<17 and not BAD.search(name(d)) and d["basic_category"] not in("park","historic_site","corporate_or_business_office","event_or_party_service","topic_concert_venue") and abs(px[n])<W/2-20 and abs(py[n])<H/2-20]
okp.sort(key=lambda n:-pl_[n]["confidence"]); used={}; seen=set(); ns=0
CAT=lambda c:0 if c is None else 1 if re.search("restaurant|eatery|food",c) else 2 if re.search("cafe|coffee|bakery|dessert",c) else 3 if re.search("bar|pub|night|karaoke",c) else 4 if re.search("health|hospital|clinic|dent|pharm|doctor",c) else 5 if re.search("school|education|academy",c) else 6 if re.search("bank|estate|service",c) else 7 if re.search("conven|store|shop|market",c) else 0
near=btree.query_nearest(pp[okp],max_distance=18,all_matches=False)
for a,b in zip(*near):
    n=okp[a]; d=pl_[n]; r=recs[b]; nm=name(d).strip()
    if r is None or st[b] in(0,8,10,6,11) or (nm,b) in seen: continue
    seen.add((nm,b)); ring,base=r; v=np.roll(ring,-1,0)-ring; L=np.hypot(v[:,0],v[:,1]); nx_,ny_=v[:,1]/np.maximum(L,.01),-v[:,0]/np.maximum(L,.01); m=ring+v/2
    rd=samp(rdist,m[:,0]+nx_*3,m[:,1]+ny_*3); od=samp(bmask,m[:,0]+nx_*2.5,m[:,1]+ny_*2.5)
    sc=rd+np.hypot(m[:,0]-px[n],m[:,1]-py[n])*.25+(od>0)*60+(L<3.2)*100
    for e in np.argsort(sc)[:3]:
        if sc[e]>40 or L[e]<3.2: break
        slots=max(1,int(L[e]//5.2)); flo=int(max(1,min(4,(hh[b]-1)//3.4))); u=used.setdefault((b,int(e)),0)
        if u>=slots*flo: continue
        used[(b,int(e))]=u+1; s_,f_=u%slots,u//slots; w_=min(L[e]/slots-.4,min(4.8,1+len(nm)*.52)); t_=(s_+.5)/slots; pt=ring[e]+v[e]*t_
        g0=float(zat(*pt)); k=tile(cx[b],cy[b]); o=org((int((cx[b]+W/2)//1000),int((H/2-cy[b])//1000)))
        k["s"].append((pt[0]-o[0],pt[1]-o[1],g0+3.05+f_*3.4,math.atan2(ny_[e],nx_[e]),w_,CAT(d["basic_category"]),nm)); ns+=1; break
log("signs",ns)

# ── 나무와 가로 시설
bridge=np.zeros((RH,RW),np.uint8); ras([shapely.LineString(s[4]).buffer(s[1]/2+1) for s in segs if s[5].any() and s[0]<16],out=bridge)
def addt(x,y,ty,sz): 
    k=(int((x+W/2)//1000),int((H/2-y)//1000))
    if 0<=k[0]<NX and 0<=k[1]<NY: o=org(k); tile(x,y)["t"].append((x-o[0],y-o[1],ty,sz))
nt=0
for s in segs:
    c,w,one,nm,p,B,T,V=s
    if c>4 or c==0 or B.any() or T.any(): continue
    g=shapely.LineString(p);L=g.length;sp_=9 if c<4 else 11
    ty=abs(hash(nm or ""))%3 if nm else 0; ty=[1,2,1][sum(map(ord,nm or "a"))%3]
    for sd_ in(1,-1):
        ds=np.arange(sp_*.6,L-4,sp_)
        if not len(ds): continue
        a=shapely.get_coordinates(shapely.line_interpolate_point(g,ds));b=shapely.get_coordinates(shapely.line_interpolate_point(g,np.minimum(ds+1,L))); v=b-a; v/=np.maximum(np.hypot(v[:,0],v[:,1])[:,None],.01)
        off=a+np.c_[v[:,1],-v[:,0]]*sd_*(w/2+1.1); lp=a+np.c_[v[:,1],-v[:,0]]*sd_*(w/2+.6)
        ok=(samp(bdist,off[:,0],off[:,1])>1.8)&(samp(rdist,off[:,0],off[:,1])>.1)&(samp(bridge,off[:,0],off[:,1])==0)&(samp(water,off[:,0],off[:,1])==0)
        for i in np.where(ok)[0]:
            if i%4==2: 
                k=(int((lp[i,0]+W/2)//1000),int((H/2-lp[i,1])//1000))
                if 0<=k[0]<NX and 0<=k[1]<NY: o=org(k);tile(*lp[i])["p"].append((3,lp[i,0]-o[0],lp[i,1]-o[1],math.atan2(-v[i,0]*sd_ if 0 else -(np.array([v[i,1],-v[i,0]])*sd_)[1],-(np.array([v[i,1],-v[i,0]])*sd_)[0]),0))
            else: addt(*off[i],ty,.75+rng.random()*.5); nt+=1
for d,g in zip(la,lag):
    if d["class"]=="tree" and g.geom_type=="Point": addt(g.x,g.y,int(rng.integers(0,3)),.7+rng.random()*.7); nt+=1
    if d["class"]=="tree_row" and g.geom_type=="LineString":
        for t in np.arange(0,g.length,7): q_=g.interpolate(t); addt(q_.x,q_.y,1,.8+rng.random()*.4); nt+=1
# 횡단보도·신호등·정류장
main=[s for s in segs if s[0]<=8 and not s[5].any()]; mt=STRtree([shapely.LineString(s[4]) for s in main]); PT=dict(crossing=0,traffic_signals=1,bus_stop=2)
cand=[(PT[d["class"]],g) for d,g in zip(infra,infg) if d["class"] in PT and g.geom_type=="Point"]
idx,di=mt.query_nearest([g for _,g in cand],max_distance=25,return_distance=True,all_matches=False)
for a,b in zip(*idx):
    ty,g=cand[a]; s=main[b]; ls=mt.geometries[b]; t=ls.project(g); q0,q1=ls.interpolate(max(0,t-1)),ls.interpolate(min(ls.length,t+1)); an=math.atan2(q1.y-q0.y,q1.x-q0.x); c_=ls.interpolate(t); x,y=(c_.x,c_.y) if ty==0 else (g.x,g.y)
    if ty==0 and s[0]>7: continue
    if ty==1: x,y=c_.x+math.sin(an)*(s[1]/2+.8),c_.y-math.cos(an)*(s[1]/2+.8)
    k=(int((x+W/2)//1000),int((H/2-y)//1000))
    if 0<=k[0]<NX and 0<=k[1]<NY: o=org(k); tile(x,y)["p"].append((ty,x-o[0],y-o[1],an,s[1]))
log("trees",nt)

# ── 저장
i16=lambda a,s:np.clip(np.round(np.asarray(a,float)*s),-32768,32767).astype("<i2")
tot=0; idxs=[]
for (tx,ty),t in sorted(tiles.items()):
    if not(0<=tx<NX and 0<=ty<NY): continue
    o=org((tx,ty)); A={}; b=t["b"]
    A["bS"]=np.array([r[0] for r in b],"u1");A["bR"]=np.array([r[1] for r in b],"u1");A["bH"]=np.array([min(65535,r[2]*10) for r in b],"<u2");A["bB"]=i16([r[3] for r in b],10);A["bM"]=np.array([r[4]*10 for r in b],"<u2")
    A["bN"]=np.array([len(r[5]) for r in b],"u1"); A["bL"]=np.array([len(q_) for r in b for q_ in r[5]],"<u2")
    v=np.concatenate([q_ for r in b for q_ in r[5]]) if b else np.zeros((0,2)); A["bX"]=i16(v[:,0],20);A["bY"]=i16(v[:,1],20)
    r_=t["r"]; r_.sort(key=lambda r:-r[0]); nms=sorted({r[3] for r in r_ if r[3]}); ni={n:i+1 for i,n in enumerate(nms)}
    A["rC"]=np.array([r[0] for r in r_],"u1");A["rF"]=np.array([r[2] for r in r_],"u1");A["rW"]=np.array([min(255,r[1]*5) for r in r_],"u1");A["rL"]=np.array([len(r[4]) for r in r_],"<u2");A["rN"]=np.array([ni.get(r[3],0) for r in r_],"<u2")
    v=np.concatenate([r[4]-o for r in r_]) if r_ else np.zeros((0,2)); A["rX"]=i16(v[:,0],20);A["rY"]=i16(v[:,1],20); A["rZ"]=np.concatenate([i16(r[5],20) if r[5] is not None else np.full(len(r[4]),-32768,"<i2") for r in r_]) if r_ else np.zeros(0,"<i2")
    q_=t["t"]; A["tX"]=i16([a[0] for a in q_],20);A["tY"]=i16([a[1] for a in q_],20);A["tT"]=np.array([a[2] for a in q_],"u1");A["tS"]=np.array([min(255,a[3]*100) for a in q_],"u1")
    q_=t["p"]; A["pT"]=np.array([a[0] for a in q_],"u1");A["pX"]=i16([a[1] for a in q_],20);A["pY"]=i16([a[2] for a in q_],20);A["pA"]=i16([a[3] for a in q_],1000);A["pW"]=np.array([min(255,a[4]*5) for a in q_],"u1")
    q_=t["s"]; A["sX"]=i16([a[0] for a in q_],20);A["sY"]=i16([a[1] for a in q_],20);A["sZ"]=i16([a[2] for a in q_],20);A["sA"]=i16([a[3] for a in q_],1000);A["sW"]=np.array([a[4]*20 for a in q_],"u1");A["sC"]=np.array([a[5] for a in q_],"u1")
    A["g"]=ground[ty*500:ty*500+500,tx*500:tx*500+500].copy()
    pad=b"";dirs={}
    for k,a in A.items():
        if len(pad)%4: pad+=b"\0"*(4-len(pad)%4)
        dirs[k]=[a.dtype.str[1:],len(pad),int(a.size)]; pad+=a.tobytes()
    j=json.dumps(dict(d=dirs,names=nms,signs=[a[6] for a in q_],bn=t["bn"]),ensure_ascii=False,separators=(",",":")).encode(); j+=b" "*(-(len(j)+4)%4)
    z_=gzip.compress(len(j).to_bytes(4,"little")+j+pad,9); open(f"{OUT}/t/{tx}_{ty}.bin","wb").write(z_); tot+=len(z_); idxs.append(f"{tx}_{ty}")
F=np.array(FB,float); F=F[np.argsort(-(F[:,5]+np.sqrt(F[:,2]*F[:,3])*.3))]
fb=np.stack([F[:,0]*1.6,F[:,1]*1.6,F[:,2]*10,F[:,3]*10,F[:,4]*1000,F[:,5]*20,F[:,6]*20,F[:,7]+16*np.floor(F[:,8]*16)],1); fb=np.clip(np.round(fb),-32768,32767).astype("<i2")
rb=[];rl_=[]
for c,w,p,zz in far: rl_.append((len(p),int(w*5)|(1<<12 if c>=15 else 0))); rb.append(np.c_[p[:,0]*1.6,p[:,1]*1.6,zz*20])
hd=np.array([len(fb),len(rl_)],"<u4").tobytes()
open(f"{OUT}/far.bin","wb").write(gzip.compress(hd+fb.T.astype("<i2").tobytes()+np.array(rl_,"<u2").tobytes()+(np.round(np.concatenate(rb)).astype("<i2").T.tobytes() if rb else b""),9))
im=Image.open(f"{G}/{R}-sat.png"); bx=[(-W/2/KX+LON-BOX[0])/(BOX[2]-BOX[0])*im.width,(BOX[3]-(H/2/KY+LAT))/(BOX[3]-BOX[1])*im.height,(W/2/KX+LON-BOX[0])/(BOX[2]-BOX[0])*im.width,(BOX[3]-(-H/2/KY+LAT))/(BOX[3]-BOX[1])*im.height]
arr=np.asarray(im); pad=400; arr=np.pad(arr,((pad,pad),(pad,pad),(0,0)),"reflect"); im=Image.fromarray(arr).transform((min(4096,NX*100),NY*100),Image.EXTENT,[v+pad for v in bx],Image.BICUBIC); im.save(f"{OUT}/sat.webp",quality=82)
json.dump(dict(id=R,lon=LON,lat=LAT,kx=KX,ky=KY,nx=NX,ny=NY,box=BOX,tiles=idxs,release="2026-12-16.0"),open(f"{OUT}/meta.json","w"))
log("done",len(idxs),"tiles",tot//1000,"KB")
