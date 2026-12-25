"""공원 윤곽과 공원 시설(운동장, 놀이터, 의자)의 자리를 extra.json의 park, yard, seat에 넣는다. extra.py 다음에 돌린다.
사용: python parks.py <원자료 폴더> <seoul|pyeongtaek> <extra.json>
park [이름, x, z, 넓이 m², [[x,z,…] 고리, …]]   x,z는 산책로 위의 도착 자리
yard [종류, x, z, 긴 변, 짧은 변, 긴 변의 방향]   t 테니스 b 농구 m 배드민턴 s 축구 f 풋살 v 족구·배구 g 게이트볼 k 스케이트 d 야구 x 그 밖 p 놀이터
seat [종류, x, z, 방향]   0 의자 1 휴지통 2 음수대 3 분수. 지도에 있는 자리다
deco [종류, x, z, 방향, 공원 번호]   0 이름돌 1 정자 2 운동기구 3 꽃밭. 지도에 없어 산책로 옆 빈 자리에 놓은 것이다"""
import sys,os,json,math,collections
import numpy as np,pyarrow.parquet as pq,shapely,shapely.ops
G,R,OUT=sys.argv[1:4];BOX={"seoul":(126.86,37.470,127.26,37.615),"pyeongtaek":(127.035,36.965,127.145,37.075)}[R];LON,LAT=(BOX[0]+BOX[2])/2,(BOX[1]+BOX[3])/2;KX,KY=111320*math.cos(math.radians(LAT)),110980
W,H=(BOX[2]-BOX[0])*KX/2-60,(BOX[3]-BOX[1])*KY/2-60
pr=lambda g:shapely.transform(g,lambda a:(a-[LON,LAT])*[KX,-KY])
def rd(k,c): return [(d,pr(shapely.from_wkb(d["geometry"]))) for d in pq.read_table(f"{G}/{R}-{k}.parquet",columns=["geometry",*c]).to_pylist()]
nm=lambda d:((d.get("names") or {}).get("primary") or "").strip()
LU=rd("land_use",["class","names","source_tags"]);inn=lambda p:abs(p.x)<W and abs(p.y)<H
area=lambda g:g.geom_type in("Polygon","MultiPolygon")
# ── 공원: 이름이 같고 가까운 조각은 한 곳으로 묶는다
named,plain=collections.defaultdict(list),[]
for d,g in LU:
    if not area(g) or not inn(g.centroid): continue
    n=nm(d);k=d["class"]
    if n and (k in("park","nature_reserve","recreation_ground") or k in("garden","village_green") and any(w in n for w in("공원","정원","숲"))) and g.area>700: named[n].append(g.buffer(0))
    elif k in("park","village_green") and g.area>1500: plain.append(g.buffer(0))
P=[]
for n,l in named.items():
    while l:
        c=[l.pop()];go=1
        while go:
            go=0
            for g in l[:]:
                if min(g.distance(q) for q in c)<450: c.append(g);l.remove(g);go=1
        P.append((n,shapely.union_all(c)))
al=shapely.union_all([g for _,g in P]);P+=[("",g) for g in plain if g.intersection(al).area<g.area*.3]
F=[g for d,g in rd("segment",["class","subclass"]) if d["class"] in("footway","path","pedestrian","cycleway","living_street") and d["subclass"]!="crosswalk"];ft=shapely.STRtree(F)
B=[g for _,g in rd("building",[]) if area(g)];bt=shapely.STRtree(B);WA=[g for _,g in rd("water",[]) if area(g)];wt=shapely.STRtree(WA)
free=lambda p,r=1.5:not len(bt.query(p.buffer(r),predicate="intersects")) and not len(wt.query(p.buffer(r),predicate="intersects"))
ri=lambda c:[int(round(v)) for q in c for v in q]
park=[]
for n,g in P:
    big=max(getattr(g,"geoms",[g]),key=lambda q:q.area);c=shapely.maximum_inscribed_circle(big,2).centroid if big.area<4e5 else big.representative_point();best=None
    for i in ft.query(big,predicate="intersects"):
        l=F[i].intersection(big)
        if l.is_empty: continue
        q=shapely.ops.nearest_points(l,c)[0]
        if (best is None or q.distance(c)<best[0]) and free(q): best=(q.distance(c),q)
    q=best[1] if best else c
    if not best and not free(c):
        rng=np.random.default_rng(1);x0,y0,x1,y1=big.bounds;t=[shapely.Point(a,b) for a,b in zip(rng.uniform(x0,x1,300),rng.uniform(y0,y1,300))];t=[a for a in t if big.contains(a) and free(a)];q=min(t,key=c.distance) if t else c
    s=shapely.simplify(g,2.5 if g.area<2e5 else 5);rs=[ri(shapely.get_coordinates(q_.exterior)[:-1]) for q_ in getattr(s,"geoms",[s]) if q_.area>300]
    if rs: park.append([n,round(q.x),round(q.y),int(g.area),rs])
park.sort(key=lambda p:-p[3])
# ── 운동장과 놀이터
SP=dict(tennis="t",basketball="b",badminton="m",soccer="s",futsal="f",volleyball="v",gateball="g",skateboard="k",baseball="d",softball="d");Y=[]
from_skip=json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),"landmarks.json"))).get(R,[]);sk=[((a-LON)*KX,-(b-LAT)*KY,r) for a,b,r,*_ in from_skip]
for d,g in LU:
    if d["class"] not in("pitch","playground") or not area(g) or not inn(g.centroid) or g.area<25: continue
    o=shapely.oriented_envelope(g)
    if o.geom_type!="Polygon" or any(math.hypot(o.centroid.x-a,o.centroid.y-b)<r+20 for a,b,r in sk): continue
    c=shapely.get_coordinates(o)[:4];e,f=c[1]-c[0],c[2]-c[1]
    if np.hypot(*e)<np.hypot(*f): e,f=f,e
    w,h=np.hypot(*e),np.hypot(*f);a=math.atan2(-e[1],e[0]);fill=g.area/o.area;t="p"
    if d["class"]=="pitch":
        t=SP.get((dict(d["source_tags"] or []).get("sport") or "").split(";")[0])
        if not t: t="b" if 22<w<34 and 12<h<19 else "s" if w>50 and h>30 else "x"
        if fill<(.55 if t=="d" else .75): continue
    m=o.centroid
    if fill<.8 and t=="p":
        q=shapely.maximum_inscribed_circle(g,1);r=q.length;m=shapely.Point(q.coords[0]);w,h=min(w,r*1.7),min(h,r*1.4)
    if min(w,h)<4 or sum(B[i].intersection(o).area for i in bt.query(o))>o.area*.06 or sum(WA[i].intersection(o).area for i in wt.query(o))>o.area*.1: continue
    Y.append((o.area,t,m,w,h,a,o))
Y.sort(key=lambda y:y[0]);keep=[];yt=[]
for y in Y:   # 한 운동장 안에 겹쳐 그린 코트는 작은 쪽을 남긴다
    if any(q.intersects(y[6]) and q.intersection(y[6]).area>.25*q.area for q in yt): continue
    keep.append(y);yt.append(y[6])
r1=lambda v:round(float(v),1);yard=[[t,r1(m.x),r1(m.y),r1(w),r1(h),round(a,3)] for _,t,m,w,h,a,_ in keep]
KI=dict(bench=0,waste_basket=1,drinking_water=2,fountain=3)
WD=dict(motorway=14,trunk=14,primary=20,secondary=14,tertiary=9.5,residential=6,unclassified=6,service=4,living_street=5,pedestrian=6,cycleway=3);RD=[(g,WD.get(d["class"],2.4)/2) for d,g in rd("segment",["class","subtype"]) if d["subtype"]=="road"];rt=shapely.STRtree([g for g,_ in RD]);yq=shapely.STRtree(yt)
def look(p):   # 가까운 길 쪽을 본다
    i=ft.nearest(p);q=shapely.ops.nearest_points(F[i],p)[0];return round(math.atan2(q.x-p.x,q.y-p.y),2)
seat=[[KI[d["class"]],r1(g.centroid.x),r1(g.centroid.y),look(g.centroid)] for d,g in rd("infrastructure",["class"]) if d["class"] in KI and inn(g.centroid) and free(g.centroid,.3)]
deco=[];taken=[]
def spot(p,r): return free(p,r+1) and all(RD[i][0].distance(p)>RD[i][1]+r+.4 for i in rt.query(p.buffer(r+11))) and not len(yq.query(p.buffer(r+1),predicate="intersects")) and all(abs(p.x-a)+abs(p.y-b)>r+c+2 for a,b,c in taken[-60:])
for k,(n,x,z,ar,_) in enumerate(park):
    if ar<1800 or not n: continue
    g=next(q for m,q in P if m==n and int(q.area)==ar);rng=np.random.default_rng(k+7);LN=[F[i].intersection(g) for i in ft.query(g,predicate="intersects")];LN=[q for l in LN for q in getattr(l,"geoms",[l]) if q.geom_type=="LineString" and q.length>6]
    if not LN: continue
    ln=np.array([l.length for l in LN]);want=[(0,1,1.6),(1,min(6,1+int(ar/45000)),3.4),(2,min(4,1+int(ar/70000)),3),(3,min(10,1+int(ar/14000)),2.2)]
    ends=[shapely.Point(c) for l in LN for c in(l.coords[0],l.coords[-1]) if g.boundary.distance(shapely.Point(c))<1.5]
    for t,m,r in want:
        got=0
        for _ in range(26*m):
            if got>=m: break
            if t==0 and ends: q=ends[rng.integers(len(ends))];l=min(LN,key=q.distance);s0=l.project(q)
            else: l=LN[rng.choice(len(LN),p=ln/ln.sum())];s0=rng.uniform(0,l.length)
            a_,b_=l.interpolate(max(0,s0-1)),l.interpolate(min(l.length,s0+1));L=a_.distance(b_) or 1;sd=rng.choice([-1,1]);o=r+rng.uniform(1.9,4.5);p=shapely.Point((a_.x+b_.x)/2-(b_.y-a_.y)/L*sd*o,(a_.y+b_.y)/2+(b_.x-a_.x)/L*sd*o)
            if g.buffer(1).contains(p) and spot(p,r): deco.append([t,r1(p.x),r1(p.y),look(p),k]);taken.append((p.x,p.y,r));got+=1
E=json.load(open(OUT));E.update(park=park,yard=yard,seat=seat,deco=deco);json.dump(E,open(OUT,"w"),ensure_ascii=False,separators=(",",":"))
print(R,"공원",len(park),"이름 있는 곳",sum(1 for p in park if p[0]),"운동장·놀이터",len(yard),collections.Counter(y[0] for y in yard),"의자 등",len(seat),"꾸밈",collections.Counter(d[0] for d in deco),os.path.getsize(OUT)//1024,"KB",[p[0] for p in park[:8]])
