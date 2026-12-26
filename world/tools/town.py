"""아파트 단지의 윤곽, 울타리, 출입구를 town.json에 넣는다.
사용: python town.py <원자료 폴더> <seoul|pyeongtaek> <town.json>
apt [이름, x, z, 넓이 m², [고리, …], [울타리 선, …], [[문 종류, x, z, 방향, 너비], …]]
고리는 m, 울타리 선은 0.1m 단위이고 둘째 점부터는 앞 점과의 차이로 적는다. x,z는 도착 자리
문 종류 0 길 위의 문주, 1 울타리에 붙은 이름벽. 방향은 문이 바깥을 보는 쪽
shop [상호, x, z, 방향, 너비, 땅에서 간판까지 높이]: 벽 간판을 구울 때 빠진 이름난 가게(core/town.mjs의 BRAND). 가까운 길가 벽에 단다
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
A=[(nm(d),g.buffer(0)) for d,g in rd("land_use",["class","names"]) if d["class"]=="residential" and area(g) and nm(d) and not re.search("현장|공사|예정|철거|부지|재건축|[<>{}]",nm(d)) and 900<g.area<9e5 and abs(g.centroid.x)<W and abs(g.centroid.y)<H];A.sort(key=lambda a:a[1].area)
def enc(c,k): c=np.round(np.asarray(c)*k).astype(int);return [int(v) for v in np.concatenate([c[:1],np.diff(c,axis=0)]).ravel()]
near=lambda p,r:[RD[i] for i in rt.query(p.buffer(r)) if RD[i][0].distance(p)<r]
def work(part):
    used=[];out=[]
    for n,g in part:
        g=big(g);bs=[B[i] for i in bt.query(g,predicate="intersects") if B[i][0].centroid.within(g)]
        tall=[b for b in bs if (b[1]["height"] or (b[1]["num_floors"] or 0)*2.9)>=12 or b[1]["class"]=="apartments"]
        if not tall: continue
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
        if g.area>5000 and gs: G_=[[0,round(x,1),round(z,1),round(a,2),round(w,1)] for _,x,z,a,w in gs]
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
        for s,x,z,a in best:
            if len(G_)>=(1 if g.area<5000 else 5): break
            if all(math.hypot(x-h[1],z-h[2])>(28 if h[0]==0 else 90) for h in G_): G_.append([1,round(x,1),round(z,1),round(a,2),4.6 if g.area>4000 else 3.4])
        c=G_[0][1:4] if G_ else None;pt=(c[0]+math.sin(c[2])*4,c[1]+math.cos(c[2])*4) if c else tuple(g.representative_point().coords[0])
        if not G_:
            r=min(rs,key=lambda r:r[0].distance(g.centroid),default=None)
            if r: v=shapely.ops.nearest_points(r[0],g.centroid)[0];pt=(v.x,v.y)
        # 이름벽 자리의 울타리는 비운다
        hole=shapely.union_all([shapely.Point(h[1],h[2]).buffer(h[4]/2+.15) for h in G_ if h[0]==1] or [shapely.Point(1e9,0)]);F=[]
        for l in L:
            d=l.difference(hole);F+=[enc(k.simplify(.25).coords,10) for k in getattr(d,"geoms",[d]) if k.length>1.5]
        used.append(ring.buffer(2.2));out.append([n,round(pt[0]),round(pt[1]),int(g.area),[enc(g.simplify(2).exterior.coords[:-1],1)],F,G_])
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
json.dump(dict(apt=out,shop=shop),open(OUT,"w"),ensure_ascii=False,separators=(",",":"))
print(R,"단지",len(out),"문주",sum(1 for a in out for h in a[6] if h[0]==0),"이름벽",sum(1 for a in out for h in a[6] if h[0]==1),"문 없는 곳",sum(1 for a in out if not a[6]),"울타리 km",round(sum(np.abs(np.hypot(*np.array(f[2:]).reshape(-1,2).T)).sum() for a in out for f in a[5])/1e4,1),os.path.getsize(OUT)//1024,"KB")
