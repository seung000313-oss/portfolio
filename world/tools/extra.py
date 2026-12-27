"""직접 세우는 것의 자리(궁궐 전각, 성벽, 대학 건물, 역, 가게)를 뽑아 extra.json을 만든다.
사용: python extra.py <원자료 폴더> <seoul|pyeongtaek> <출력 폴더> [가게 목록.json]
가게 목록은 [{n 이름, r 지역, g 구, d 동, c 종류, id 카카오맵 번호, k "cafe"|"food", p [x,y] 동 지도의 자리}] 꼴이다."""
import sys,os,json,math,re,collections
import numpy as np,pyarrow.parquet as pq,shapely,shapely.ops
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)));import zones
G,R,OUT=sys.argv[1:4]
BOX={"seoul":(126.86,37.470,127.26,37.615),"pyeongtaek":(127.035,36.965,127.145,37.075)}[R];LON,LAT=(BOX[0]+BOX[2])/2,(BOX[1]+BOX[3])/2;KX,KY=111320*math.cos(math.radians(LAT)),110980
def rd(k):
    t=pq.read_table(f"{G}/{R}-{k}.parquet").to_pylist()
    for x in t: x["g"]=shapely.from_wkb(x["geometry"]);x["n"]=((x.get("names") or {}).get("primary") or "")
    return t
pr=lambda g:shapely.transform(g,lambda a:(a-[LON,LAT])*[KX,KY])   # x 동쪽, y 북쪽
r1=lambda v:round(float(v),1)
def rects(g):
    """꺾인 평면을 직사각형 채로 나눈다"""
    o=shapely.oriented_envelope(g);c=shapely.get_coordinates(o)[:4];e=c[1]-c[0];f=c[2]-c[1];w,d=np.hypot(*e),np.hypot(*f);a=math.atan2(e[1],e[0]);m=c.mean(0)
    if g.area/o.area>.8 or min(w,d)<3: return [(m[0],m[1],w,d,a)]
    q=.5;nx,ny=int(w/q)+1,int(d/q)+1;u=np.array([math.cos(a),math.sin(a)]);v=np.array([-u[1],u[0]]);v=v if np.dot(v,f)>0 else -v
    X,Y=np.meshgrid((np.arange(nx)+.5)*q,(np.arange(ny)+.5)*q);P=c[0]+X[...,None]*u+Y[...,None]*v;M=shapely.contains_xy(g,P[...,0],P[...,1]);tot=M.sum();out=[]
    while M.sum()>tot*.07 and len(out)<14:
        h=np.zeros(nx,int);best=(0,)
        for y in range(ny):
            h=np.where(M[y],h+1,0);st=[]
            for x in range(nx+1):
                t=h[x] if x<nx else 0;s=x
                while st and st[-1][1]>=t:
                    s,b=st.pop();ar=b*(x-s)
                    if ar>best[0]: best=(ar,s,x,y-b+1,y+1)
                st.append((s,t))
        if best[0]*q*q<14: break
        _,x0,x1,y0,y1=best;M[y0:y1,x0:x1]=False;p=c[0]+u*(x0+x1)/2*q+v*(y0+y1)/2*q
        if min(x1-x0,y1-y0)*q>=2.2: out.append((p[0],p[1],(x1-x0)*q,(y1-y0)*q,a))
    return out
E={}
if R=="seoul":
    B=rd("building");H=[];K=[]
    for x in B:
        c=x["g"].centroid;z=zones.zone(c,x["n"])
        if z:
            for px,py,w,d,a in rects(pr(x["g"])):
                if w<d: w,d,a=d,w,a+math.pi/2
                a=(a+math.pi/2)%math.pi-math.pi/2;H.append([z,r1(px),r1(-py),r1(w),r1(d),round(a,3),x["n"]])
        elif zones.ku(c,x["n"]):
            g=shapely.simplify(pr(x["g"]),.4);g=max(getattr(g,"geoms",[g]),key=lambda q:q.area)
            q=shapely.get_coordinates(g.exterior)[:-1]
            if g.exterior.is_ccw: q=q[::-1]
            if "중앙광장지하" in x["n"]: continue
            K.append([x["n"],x.get("num_floors") or 4,[r1(v*s) for p in q for v,s in zip(p,(1,-1))]])
    K+=[["중앙광장",0,[r1(v*s) for p in shapely.get_coordinates(shapely.simplify(pr(x["g"]),1).exterior)[:-1] for v,s in zip(p,(1,-1))]] for x in B if x["n"]=="중앙광장지하"]
    I=rd("infrastructure");near={k:g.buffer(.0006) for k,g in zones.PALACE.items()};W=[]
    big=[(h[1],h[2]) for h in H if re.search("^(근정전|인정전|중화전|명정전|숭정전)$",h[6])]
    for x in I:
        if x["class"] not in("city_wall","wall") or x["g"].geom_type not in("LineString","Polygon"): continue
        z=next((k for k,g in near.items() if g.contains(x["g"].centroid)),None)
        if x["class"]=="wall" and not z: continue
        g=pr(x["g"]);q=shapely.get_coordinates(shapely.simplify(g,.5));c=g.centroid
        if x["class"]=="wall" and any(math.hypot(c.x-a,-c.y-b)<48 for a,b in big): continue
        if g.length>9: W.append([z or "",[r1(v*s) for p in q for v,s in zip(p,(1,-1))]])
    E.update(hanok=H,wall=W,campus=K)
    print("전각",collections.Counter(h[0] for h in H),"성벽",len(W),"캠퍼스",[k[0] for k in K])
else: I=rd("infrastructure")
# 역: 같은 이름은 한 점으로 모으고, 출구는 '○번 출구' 건물이나 큰길 양쪽에 둔다
S=collections.defaultdict(list)
for x in I:
    if x["class"] in("subway_station","railway_station") and x["n"]:
        n=re.sub(r"\(.*?\)|역$","",x["n"]).strip()
        n={"서울":"서울역"}.get(n,n);c=pr(x["g"].centroid);S[n].append((c.x,c.y))
BL=[(pr(x["g"]),x["n"]) for x in (B if R=="seoul" else rd("building"))];ex=[(g,n) for g,n in BL if re.search(r"\d+번? ?(출구|출입구)",n)]
tree=shapely.STRtree([g for g,_ in BL]);road=[(pr(x["g"]),x) for x in rd("segment") if x["subtype"]=="road" and x["class"] in("primary","secondary","tertiary","trunk","residential")];rt=shapely.STRtree([g for g,_ in road]);WD=dict(primary=20,trunk=14,secondary=14,tertiary=9.5,residential=6)
st=[]
for n,ps in sorted(S.items()):
    ps=np.array(ps);c=np.median(ps,0);p=shapely.Point(*c);en=[]
    for g,m in ex:
        if g.distance(p)<260 and len(en)<6: o=rects(g)[0];en.append([r1(o[0]),r1(-o[1]),round((o[4] if o[2]>=o[3] else o[4]+math.pi/2),2)])
    if not en:
        ids=sorted(rt.query(p.buffer(160)),key=lambda i:road[i][0].distance(p)+{"primary":0,"trunk":10,"secondary":0,"tertiary":15}.get(road[i][1]["class"],50))
        for i in ids[:6]:
            l,x=road[i];t=l.project(p);w=((x["width_rules"] or [{}])[0].get("value") or WD[x["class"]])/2+3.2
            for dt in(-26,26):
                a,b=l.interpolate(max(0,t+dt-1)),l.interpolate(min(l.length,t+dt+1));L=a.distance(b)
                if L<.5: continue
                ux,uy=(b.x-a.x)/L,(b.y-a.y)/L
                for s in(-1,1):
                    for k in(0,3,6):
                        q=shapely.Point(a.x-uy*s*(w+k),a.y+ux*s*(w+k));bx=q.buffer(2.6)
                        if not any(BL[j][0].intersects(bx) for j in tree.query(bx)) and all(math.hypot(q.x-e[0],-q.y-e[1])>18 for e in en): en.append([r1(q.x),r1(-q.y),round(math.atan2(uy,ux),2)]);break
            if len(en)>1: break
    st.append([n,r1(c[0]),r1(-c[1]),en[:4]])
E["station"]=st;print("역",len(st),"출구 없음",[s[0] for s in st if not s[3]])
# 가게: 상호가 지도 자료와 같으면 그 자리, 아니면 동 안의 대략 위치
own=lambda L:[[k,n,c,d,r1((lo-LON)*KX),r1(-(la-LAT)*KY),0,i] for k,n,c,d,lo,la,i in L]
if R=="pyeongtaek": E["shop"]=own([("f","센뽀","이자카야","합정동",127.091604,36.9927458,"")])
if len(sys.argv)>4 and R=="seoul":
    L=json.load(open(sys.argv[4]));P=rd("place");nz=lambda s:re.sub(r"[\s·\-&'.,()]|본점|점$","",s).lower();by=collections.defaultdict(list)
    for x in P: by[nz(x["n"])].append(pr(x["g"]))
    L=[s for s in L if s["r"] in("서울","하남")];hit=[];A=[];b=[]
    for s in L:
        c=by.get(nz(s["n"]),[])
        if len(c)==1: A.append([s["p"][0],s["p"][1],1]);b.append([c[0].x,c[0].y])
    A=np.array(A,float);b=np.array(b);ok=np.ones(len(A),bool)
    for _ in range(5): X=np.linalg.lstsq(A[ok],b[ok],rcond=None)[0];e=np.hypot(*(A@X-b).T);ok=e<max(700,np.median(e)*2.5)
    print("가게",len(L),"상호 하나로 맞음",len(A),"맞춤 오차 중앙값",round(np.median(e[ok])))
    for s in L:
        g=np.array([*s["p"],1])@X;c=sorted((math.hypot(q.x-g[0],q.y-g[1]),q.x,q.y) for q in by.get(nz(s["n"]),[]));ap=0
        if c and c[0][0]<1500: x,y=c[0][1:]
        else: x,y=g;ap=1
        if abs(x)<KX*.2-300 and abs(y)<KY*.0725-300: hit.append([s["k"][0],s["n"],s["c"],s["d"],r1(x),r1(-y),ap,s.get("id") or ""])
    # 목록에 없던 가게. 자리는 장소 자료의 경위도
    # 마지막 칸은 카카오맵 장소 번호다. 모르면 비운다(다른 지도의 번호를 넣지 않는다)
    hit+=own([("c","갤러리 카페 모짜르트","갤러리","동숭동",127.003491,37.580699,""),("f","스트링빈","브런치·양식","송파동",127.1118872,37.5089333,"")])
    E["shop"]=hit;print("실은 가게",len(hit),"정확한 자리",sum(not h[6] for h in hit))
# 지상 철길: 굴이 아닌 구간을 이어 붙여 긴 것만 남긴다
P=[]
for x in rd("segment"):
    if x["subtype"]!="rail" or x["class"] not in("standard_gauge","subway") or re.search("기지|인상|지선|삼각|입고|회송",x["n"]): continue
    g=pr(x["g"]);cut=[]
    for f in x.get("rail_flags") or []:
        if "is_tunnel" in f["values"]: b=f.get("between") or [0,1];cut.append((b[0] or 0,b[1] if b[1] is not None else 1))
    a=0
    for lo,hi in sorted(cut)+[(1,1)]:
        if lo>a: P.append(shapely.ops.substring(g,a,lo,normalized=True))
        a=max(a,hi)
CL=shapely.box(-(BOX[2]-BOX[0])/2*KX+30,-(BOX[3]-BOX[1])/2*KY+30,(BOX[2]-BOX[0])/2*KX-30,(BOX[3]-BOX[1])/2*KY-30)
M=shapely.line_merge(shapely.union_all([p for p in P if p.geom_type=="LineString"]).intersection(CL));L=sorted(getattr(M,"geoms",[M]),key=lambda g:-g.length);keep=[]
for g in L:
    if g.length<900 or len(keep)>=26: break
    m=g.interpolate(.5,normalized=True)
    if any(k.distance(m)<14 for k in keep): continue
    keep.append(g)
E["rail"]=[[r1(v*s) for p in shapely.get_coordinates(shapely.simplify(g,.8)) for v,s in zip(p,(1,-1))] for g in keep];print("철길",[round(g.length) for g in keep])
# 호수공원
LK={"seoul":[("미사호수공원",127.18802,37.56339,"lake"),("위례호수공원",127.14424,37.48278,"lake")],"pyeongtaek":[("함박산 호수공원",127.03923,37.03721,"lake")]}[R];E["lake"]=[]
W=[(x,pr(x["g"])) for x in rd("water")]
for n,lo,la,c in LK:
    q=shapely.Point((lo-LON)*KX,(la-LAT)*KY);g=min((g for x,g in W if x["class"]==c and g.area>9000),key=lambda g:g.distance(q))
    g=max(getattr(g,"geoms",[g]),key=lambda a:a.area);g=shapely.simplify(shapely.Polygon(g.exterior).buffer(3).buffer(-3),1.2);E["lake"].append([n,[r1(v*s) for p in shapely.get_coordinates(g.exterior)[:-1] for v,s in zip(p,(1,-1))]]);print(n,round(g.area),g.distance(q))
json.dump(E,open(f"{OUT}/extra.json","w"),ensure_ascii=False,separators=(",",":"));print(os.path.getsize(f"{OUT}/extra.json")//1024,"KB")
