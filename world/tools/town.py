"""아파트 단지의 윤곽, 울타리, 출입구를 town.json에 넣는다.
사용: python town.py <원자료 폴더> <seoul|pyeongtaek> <town.json>
apt [이름, x, z, 넓이 m², [고리, …], [울타리 선, …], [[문 종류, x, z, 방향, 너비], …]]
고리는 m, 울타리 선은 0.1m 단위이고 둘째 점부터는 앞 점과의 차이로 적는다. x,z는 도착 자리
문 종류 0 길 위의 문주, 1 울타리에 붙은 이름벽. 방향은 문이 바깥을 보는 쪽
shop [상호, x, z, 방향, 너비, 땅에서 간판까지 높이]: 벽 간판을 구울 때 빠진 이름난 가게(core/town.mjs의 BRAND). 가까운 길가 벽에 단다
sch 학교. 줄의 꼴은 apt와 같다. yard [e 흙|a 인조잔디, x, z, 긴 변, 짧은 변, 방향] 학교 운동장. extra.json의 yard와 같은 꼴이고 뒤쪽(-z)이 교사를 본다
운동장은 지도에 있으면 그 자리에, 없으면 교내의 가장 넓은 빈터에 놓는다. extra.py, parks.py 다음에 돌린다
단지의 이름과 윤곽은 지도 자료이고, 울타리와 문의 자리는 윤곽과 길이 만나는 곳으로 추정했다."""
import sys,os,json,math,re,multiprocessing as mp
import numpy as np,pyarrow.parquet as pq,shapely,shapely.ops
G,R,OUT=sys.argv[1:4];BOX={"seoul":(126.86,37.470,127.26,37.615),"pyeongtaek":(127.035,36.965,127.145,37.075)}[R];LON,LAT=(BOX[0]+BOX[2])/2,(BOX[1]+BOX[3])/2;KX,KY=111320*math.cos(math.radians(LAT)),110980
W,H=(BOX[2]-BOX[0])*KX/2-60,(BOX[3]-BOX[1])*KY/2-60
pr=lambda g:shapely.transform(g,lambda a:(a-[LON,LAT])*[KX,-KY])
def rd(k,c): return [(d,pr(shapely.from_wkb(d["geometry"]))) for d in pq.read_table(f"{G}/{R}-{k}.parquet",columns=["geometry",*c]).to_pylist()]
nm=lambda d:re.sub(r"\s+"," ",((d.get("names") or {}).get("primary") or "")).strip()
area=lambda g:g.geom_type in("Polygon","MultiPolygon");big=lambda g:max(getattr(g,"geoms",[g]),key=lambda q:q.area)
WD=dict(motorway=14,trunk=14,primary=20,secondary=14,tertiary=9.5,residential=6,unclassified=6,service=4,living_street=5,pedestrian=6,cycleway=3)
RD=[(g,WD.get(d["class"],2.4)/2,d["class"]) for d,g in rd("segment",["class","subtype"]) if d["subtype"] in("road","rail") and g.geom_type=="LineString"];rt=shapely.STRtree([r[0] for r in RD])
B=[(g,d) for d,g in rd("building",["class","height","num_floors"]) if area(g)];bt=shapely.STRtree([b[0] for b in B]);WA=[g for _,g in rd("water",[]) if area(g)];wt=shapely.STRtree(WA)
CAR={"trunk","primary","secondary","tertiary","residential","unclassified","service","living_street"};BIGR={"trunk","primary","secondary","tertiary","residential","unclassified","living_street"}
LU=[(d,g.buffer(0)) for d,g in rd("land_use",["class","names","surface","source_tags"]) if area(g)];EDU={"school","university","college","kindergarten"}
A=[(nm(d),g,0) for d,g in LU if d["class"]=="residential" and area(g) and nm(d) and not re.search("현장|공사|예정|철거|부지|재건축|[<>{}]",nm(d)) and 900<g.area<9e5 and abs(g.centroid.x)<W and abs(g.centroid.y)<H];
# 이름 없는 학교는 안에 있는 장소 자료에서 이름을 찾는다
PL=[(nm(d),g) for d,g in rd("place",["names","confidence"]) if re.search("(학교|유치원)$",nm(d)) and d["confidence"]>.4];pt_=shapely.STRtree([p[1] for p in PL])
for d,g in LU:
    if d["class"] not in EDU or not 500<g.area<5e6 or abs(g.centroid.x)>W or abs(g.centroid.y)>H: continue
    n=nm(d) or next((PL[i][0] for i in pt_.query(g,predicate="contains")),"")
    if n and len(n)<24 and not re.search("현장|공사|예정|철거|부지|[<>{}]",n) and not any(a[2] and a[0]==n and a[1].intersection(g).area>.5*min(a[1].area,g.area) for a in A): A.append((n,g,2 if d["class"] in("university","college") else 3 if d["class"]=="kindergarten" else 1))
A.sort(key=lambda a:a[1].area)
FD=[(d["class"],g,d.get("surface") or dict(d["source_tags"] or []).get("surface") or "",dict(d["source_tags"] or []).get("sport") or "") for d,g in LU if d["class"] in("pitch","track")];ft=shapely.STRtree([f[1] for f in FD])
YO=[y for y in json.load(open(os.path.join(os.path.dirname(os.path.abspath(OUT)),"extra.json")))["yard"]]
def box(x,z,w,h,a): c,s=math.cos(a),math.sin(a);return shapely.Polygon([(x+u*w/2*c+v*h/2*s,z-u*w/2*s+v*h/2*c) for u,v in((-1,-1),(1,-1),(1,1),(-1,1))])
YB=[(y[0],box(*y[1:6])) for y in YO];yt=shapely.STRtree([y[1] for y in YB])
def env(g):
    c=shapely.get_coordinates(shapely.oriented_envelope(g))[:4];e,f=c[1]-c[0],c[2]-c[1]
    if np.hypot(*e)<np.hypot(*f): e,f=f,e
    m=c.mean(0);return m[0],m[1],np.hypot(*e),np.hypot(*f),math.atan2(-e[1],e[0])
def ground(g,k):
    bs=[big(B[i][0]) for i in bt.query(g,predicate="intersects") if B[i][0].area>40];f=[FD[i] for i in ft.query(g,predicate="intersects") if FD[i][1].centroid.within(g)];best=None;turf=0
    f=[q for q in f if q[1].area>700 and env(q[1])[3]>17 and (q[0]=="track" or not re.search("tennis|basket|badmin|baseball|volley|gateball",q[3])) and q[1].area/max(1,env(q[1])[2]*env(q[1])[3])>.6]
    if f: q=max(f,key=lambda q:q[1].area);best=env(q[1]);turf=int(any(re.search("artificial|turf|grass",v[2]) for v in f))
    elif k==1:
        no=[b.buffer(4) for b in bs]+[RD[i][0].buffer(RD[i][1]+1) for i in rt.query(g,predicate="intersects")]+[YB[i][1].buffer(1.5) for i in yt.query(g) if YB[i][0] not in "sxf"]+[WA[i].buffer(2) for i in wt.query(g,predicate="intersects")]
        fr=g.buffer(-3).difference(shapely.union_all(no)).buffer(0)
        if fr.is_empty: return None
        for a in {round(env(o)[4]%(math.pi/2),2) for o in [g]+sorted(bs,key=lambda b:-b.area)[:2]}:
            c,s=math.cos(a),math.sin(a);R_=shapely.transform(fr,lambda p:np.c_[p[:,0]*c-p[:,1]*s,p[:,0]*s+p[:,1]*c]);x0,z0,x1,z1=R_.bounds;st=2.5 if g.area<6e4 else 4;X=np.arange(x0+st/2,x1,st);Z=np.arange(z0+st/2,z1,st)
            if len(X)<6 or len(Z)<6: continue
            shapely.prepare(R_);M=shapely.contains_xy(R_,*np.meshgrid(X,Z));hh=np.zeros(len(X),int)
            for j in range(len(Z)):
                hh=np.where(M[j],hh+1,0);S=[]
                for i in range(len(X)+1):
                    v=hh[i] if i<len(X) else 0;b=i
                    while S and S[-1][1]>=v:
                        b,q=S.pop();w,d=(i-b)*st,q*st;W2,D2=min(w,110),min(d,110);W2,D2=min(W2,D2*2.1),min(D2,W2*2.1)
                        if min(W2,D2)>=18 and (best is None or W2*D2>best[5]):
                            u,t=x0+(b+i)/2*st,z0+(j+1-q/2)*st;px,pz=u*c+t*s,-u*s+t*c;best=(px,pz,W2,D2,a,W2*D2) if W2>=D2 else (px,pz,D2,W2,a+math.pi/2,W2*D2)
                    S.append((b,v))
        if best is None or best[5]<600: return None
        best=(best[0],best[1],best[2]-1,best[3]-1,best[4])
    if best is None: return None
    x,z,w,h,a=best
    if sum(b.intersection(box(x,z,w,h,a)).area for b in bs)>w*h*.05: return None
    d=lambda q:min((b.distance(shapely.Point(x-math.sin(q)*h*.5,z-math.cos(q)*h*.5)) for b in bs),default=0)
    if d(a+math.pi)<d(a): a+=math.pi
    return ["a" if turf else "e",round(x,1),round(z,1),round(w,1),round(h,1),round(math.atan2(math.sin(a),math.cos(a)),3)]

def enc(c,k): c=np.round(np.asarray(c)*k).astype(int);return [int(v) for v in np.concatenate([c[:1],np.diff(c,axis=0)]).ravel()]
near=lambda p,r:[RD[i] for i in rt.query(p.buffer(r)) if RD[i][0].distance(p)<r]
def work(part):
    used=[];out=[]
    for n,g,kd in part:
        g=big(g);bs=[B[i] for i in bt.query(g,predicate="intersects") if B[i][0].centroid.within(g)]
        tall=[b for b in bs if (b[1]["height"] or (b[1]["num_floors"] or 0)*2.9)>=12 or b[1]["class"]=="apartments"]
        if not kd and not tall: continue
        # 둘레를 따라 달리는 길은 단지에서 덜어 내고, 가로지르는 길은 문이 된다
        shapely.prepare(g);band=g.boundary.buffer(9);rs=[RD[i] for i in rt.query(g.buffer(24),predicate="intersects")]
        pub=shapely.union_all([r.buffer(w+1.6,cap_style="flat") for r,w,c in rs if c in BIGR] or [shapely.Point(1e9,0)]).intersection(band)
        q=big(g.difference(pub).buffer(-.6)) if not g.difference(pub).buffer(-.6).is_empty else None
        if q is None or q.area<500: continue
        q=q.simplify(.6);shapely.prepare(q);ring=q.exterior;cut=[r.buffer(w+(1.3 if c in CAR else .9)) for r,w,c in rs]+[B[i][0].buffer(.9) for i in bt.query(ring.buffer(2),predicate="intersects")]+[WA[i].buffer(1) for i in wt.query(ring,predicate="intersects")]
        ln=ring.difference(shapely.union_all(cut));rb=ring.bounds;nb=[u for u in used if (o:=u.bounds)[0]<rb[2] and o[2]>rb[0] and o[1]<rb[3] and o[3]>rb[1] and u.intersects(ring)]
        if nb: ln=ln.difference(shapely.union_all(nb))
        ln=shapely.line_merge(ln) if ln.geom_type=="MultiLineString" else ln
        L=[l for l in getattr(ln,"geoms",[ln]) if l.geom_type=="LineString" and l.length>3]
        # 차가 드나드는 길이 울타리와 만나는 곳. 바깥 큰길에 가까운 순서
        gates=[]
        for r,w,c in rs:
            if c not in CAR: continue
            x=r.intersection(ring)
            for p in getattr(x,"geoms",[x]):
                if p.is_empty or p.geom_type!="Point": continue
                s=r.project(p);a,b=r.interpolate(max(0,s-2)),r.interpolate(min(r.length,s+2));dx,dz=b.x-a.x,b.y-a.y;l=math.hypot(dx,dz) or 1;dx/=l;dz/=l
                if q.contains(shapely.Point(p.x+dx*2.5,p.y+dz*2.5)): dx,dz=-dx,-dz
                e=shapely.Point(p.x+dx*3,p.y+dz*3)
                if q.contains(e) or q.boundary.distance(e)<1.6: continue
                o=[(-WD.get(k,2),d) for d,k in((RR[0].distance(p),RR[2]) for RR in near(p,45) if RR[0] is not r) if k in BIGR];sc=min((v*1.2+d*.5 for v,d in o),default=0)
                wd=w*2+3.2
                if any(B[i][0].distance(p)<wd/2+.6 for i in bt.query(p.buffer(wd))): continue
                gates.append((sc,p.x,p.y,math.atan2(dx,dz),wd))
        gates.sort();gs=[]
        for s in gates:
            if len(gs)<(1 if g.area<9000 else 2 if g.area<60000 else 3) and all(math.hypot(s[1]-h[1],s[2]-h[2])>45 for h in gs): gs.append(s)
        G_=[]
        if g.area>(1500 if kd in(1,2) else 5000) and gs: G_=[[0,round(x,1),round(z,1),round(a,2),round(w,1)] for _,x,z,a,w in gs]
        # 이름벽: 큰길을 마주 보는 울타리 가운데
        best=[];bl=np.array([r for r,w,c in rs if c in BIGR],dtype=object);bw=np.array([w*3 for r,w,c in rs if c in BIGR])
        for l in L:
            if l.length<5 or not len(bl): continue
            t=np.arange(2.5,l.length-2.4,6)
            if not len(t): continue
            p,a,b=(shapely.get_coordinates(shapely.line_interpolate_point(l,t+o)) for o in(0,-1.5,1.5));v=b-a;m=np.hypot(v[:,0],v[:,1]);N=np.c_[v[:,1],-v[:,0]]/np.maximum(m,.01)[:,None];N[shapely.contains_xy(q,p[:,0]+N[:,0],p[:,1]+N[:,1])]*=-1
            P=shapely.points(p);D=shapely.distance(P[:,None],bl[None,:]);sc=np.where(D<24,D-bw,1e9);k=sc.argmin(1);f=shapely.get_coordinates(shapely.line_interpolate_point(bl[k],shapely.line_locate_point(bl[k],P)))-p;co=(f*N).sum(1)/np.maximum(np.hypot(f[:,0],f[:,1]),.01);s=sc[np.arange(len(t)),k]
            for e in np.where((m>2.9)&(s<1e8)&(co>.7))[0]: best.append((s[e],p[e,0],p[e,1],math.atan2(*N[e])))
        best.sort()
        # 들어오는 찻길이 없으면 큰길을 마주 보는 울타리를 열어 문을 낸다
        op=[]
        if best and not G_ and (kd or g.area>2000): _,x,z,a=best[0];w=4 if kd==3 or g.area<3000 else 6.4;op=[(x,z,w/2+1.2)];G_.append([0,round(x,1),round(z,1),round(a,2),w])
        for s,x,z,a in best:
            if len(G_)>=(1 if g.area<5000 else 5): break
            if all(math.hypot(x-h[1],z-h[2])>(28 if h[0]==0 else 90) for h in G_): G_.append([1,round(x,1),round(z,1),round(a,2),4.6 if g.area>4000 else 3.4])
        c=G_[0][1:4] if G_ else None;pt=(c[0]+math.sin(c[2])*4,c[1]+math.cos(c[2])*4) if c else tuple(g.representative_point().coords[0])
        if not G_:
            r=min(rs,key=lambda r:r[0].distance(g.centroid),default=None)
            if r: v=shapely.ops.nearest_points(r[0],g.centroid)[0];pt=(v.x,v.y)
        # 이름벽 자리의 울타리는 비운다
        hole=shapely.union_all([shapely.Point(h[1],h[2]).buffer(h[4]/2+.15) for h in G_ if h[0]==1]+[shapely.Point(x,z).buffer(r) for x,z,r in op] or [shapely.Point(1e9,0)]);F=[]
        for l in L:
            d=l.difference(hole);F+=[enc(k.simplify(.25).coords,10) for k in getattr(d,"geoms",[d]) if k.length>1.5]
        used.append(ring.buffer(2.2));out.append([n,round(pt[0]),round(pt[1]),int(g.area),[enc(g.simplify(2).exterior.coords[:-1],1)],F,G_]+([kd,ground(g,kd)] if kd else []))
    return out
xs=np.quantile([a[1].centroid.x for a in A],[.25,.5,.75])
with mp.get_context('fork').Pool(4) as pool: out=sum(pool.map(work,[[a for a in A if np.searchsorted(xs,a[1].centroid.x)==k] for k in range(4)]),[])
out.sort(key=lambda a:-a[3])
# 이름난 가게 가운데 구운 간판이 없는 곳
import glob,gzip
D=os.path.dirname(os.path.abspath(OUT));NB=[re.compile(a,re.I if f else 0) for a,f in re.findall(r"\[/(.+?)/(i?),'#",open(os.path.join(os.path.dirname(__file__),"../core/town.mjs")).read())]
key=lambda n:next((i for i,r in enumerate(NB) if r.search(n)),None) if not re.search(r"앞$|정류장|출구|ATM|365|자동화|주차|기숙|[<>{}]",n) else None
M=json.load(open(D+"/meta.json"));TW,TH=M["nx"]*1000,M["ny"]*1000;SX=[];SK=[]
for f in glob.glob(D+"/t/*.bin"):
    b=gzip.decompress(open(f,"rb").read());n=int.from_bytes(b[:4],"little");j=json.loads(b[4:4+n]);i_,j_=map(int,os.path.basename(f)[:-4].split("_"));g=lambda k:np.frombuffer(b,{"i2":"<i2","u2":"<u2","u1":"u1"}[j["d"][k][0]],j["d"][k][2],4+n+j["d"][k][1]).astype(float)/20
    if j["signs"]: SX.append(np.c_[g("sX")+i_*1000-TW/2+500,-(g("sY")+TH/2-j_*1000-500)]);SK+=[key(t) for t in j["signs"]]
SX=np.concatenate(SX);SK=np.array([-1 if k is None else k for k in SK]);shop=[]
QT=shapely.STRtree(WALL:=[b[0] for b in B]);place=[(d,g) for d,g in rd("place",["names","confidence","operating_status"]) if d["confidence"]>.45 and d["operating_status"]!="permanently_closed" and key(nm(d)) is not None and len(nm(d))<26 and abs(g.x)<W and abs(g.y)<H]
place.sort(key=lambda p:-p[0]["confidence"]);pts=SX;ks=SK;miss=0
for d,g in place:
    k=key(nm(d));m=np.hypot(pts[:,0]-g.x,pts[:,1]-g.y)
    if (m[ks==k]<45).any(): continue
    best=None
    for i in QT.query(g.buffer(24)):
        b=big(B[i][0]);h=B[i][1]["height"] or (B[i][1]["num_floors"] or 2)*3
        if b.distance(g)>22 or h<3.6: continue
        c=np.asarray(shapely.orient_polygons(b).exterior.coords)
        for (x0,z0),(x1,z1) in zip(c[:-1],c[1:]):
            l=math.hypot(x1-x0,z1-z0)
            if l<3.2: continue
            nx,nz=(z1-z0)/l,-(x1-x0)/l;w=min(l-.4,4.6);t=min(max(((g.x-x0)*(x1-x0)+(g.y-z0)*(z1-z0))/l/l,(w/2+.2)/l),1-(w/2+.2)/l);x,z=x0+(x1-x0)*t,z0+(z1-z0)*t;o=shapely.Point(x+nx*2.6,z+nz*2.6)
            r=min((RD[q][0].distance(o)-RD[q][1] for q in rt.query(o.buffer(26))),default=40);s=max(r,0)+math.hypot(x-g.x,z-g.y)*.6
            if best and s>=best[0] or s>36 or any(B[q][0].contains(o) for q in QT.query(o)): continue
            best=(s,x,z,math.atan2(-nz,nx),w,h)
    if not best: miss+=1;continue
    _,x,z,a,w,h=best;fl=int((np.hypot(pts[:,0]-x,pts[:,1]-z)<w*.95).sum())
    if fl>2 or 3.05+fl*3.4>h-.5: miss+=1;continue
    pts=np.r_[pts,[[x,z]]];ks=np.r_[ks,k];shop.append([nm(d),round(x,1),round(z,1),round(a,2),round(w,1),round(3.05+fl*3.4,1)])
print(R,"이름난 가게 자료",len(place),"구운 간판",int((SK>=0).sum()),"더한 간판",len(shop),"벽을 못 찾음",miss)
json.dump(dict(apt=[a for a in out if len(a)==7],sch=[a[:7]+[a[7]] for a in out if len(a)>7],yard=[a[8] for a in out if len(a)>7 and a[8]],shop=shop),open(OUT,"w"),ensure_ascii=False,separators=(",",":"))
print(R,"학교",sum(len(a)>7 for a in out),"운동장",sum(len(a)>7 and a[8] is not None for a in out));print(R,"단지와 학교",len(out),"문주",sum(1 for a in out for h in a[6] if h[0]==0),"이름벽",sum(1 for a in out for h in a[6] if h[0]==1),"문 없는 곳",sum(1 for a in out if not a[6]),"울타리 km",round(sum(np.abs(np.hypot(*np.array(f[2:]).reshape(-1,2).T)).sum() for a in out for f in a[5])/1e4,1),os.path.getsize(OUT)//1024,"KB")
