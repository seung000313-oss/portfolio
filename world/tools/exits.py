"""지하철 출구의 실제 자리와 번호를 extra.json의 station에 넣는다. extra.py 다음에 돌린다.
사용: python exits.py <원자료 폴더> <출구.json> <extra.json>
출구.json은 OpenStreetMap의 railway=subway_entrance 점이다(Overpass out 형식의 elements 목록, ODbL).
결과 한 줄: [역 이름, x, z, [[x, z, 나가는 방향, 번호, 건물 안이면 1], …]]"""
import sys,os,json,math,re,collections
import numpy as np,pyarrow.parquet as pq,shapely
G,EX,OUT=sys.argv[1:4];LON,LAT=127.06,37.5425;KX,KY=111320*math.cos(math.radians(LAT)),110980
pr=lambda g:shapely.transform(g,lambda a:(a-[LON,LAT])*[KX,-KY])   # x 동쪽, z 남쪽
def rd(k,c): return pq.read_table(f"{G}/seoul-{k}.parquet",columns=c).to_pylist()
E=json.load(open(OUT));S=E["station"];nm=lambda n:re.sub(r"\(.*?\)|역$","",n).strip();by={s[0]:s for s in S}
got=collections.defaultdict(dict);late=[]
for e in json.load(open(EX)):
    t=e["tags"];r=re.sub(r"번?\s*출(구|입구)$","",(t.get("ref") or "").strip())
    if not re.fullmatch(r"\d{1,2}(-\d)?",r): continue
    x,z=(e["lon"]-LON)*KX,-(e["lat"]-LAT)*KY;m=re.match(r"\s*(.+?)역?\s*(?:\(.*?\))?역?\s*\d+(?:-\d)?\s*번",t.get("description:ko") or t.get("description") or "")
    n=nm(m[1]) if m else None;n={"서울":"서울역"}.get(n,n);s=by.get(n)
    if s and math.hypot(s[1]-x,s[2]-z)<750:
        d=math.hypot(s[1]-x,s[2]-z);o=got[n].get(r)
        if not o or d<o[0]: got[n][r]=(d,x,z)
    else: late.append((r,x,z,n))
C=sorted((math.hypot(s[1]-x,s[2]-z),i,s[0]) for i,(r,x,z,n) in enumerate(late) for s in S if abs(s[1]-x)<430 and abs(s[2]-z)<430);done=set()
for d,i,n in C:
    r,x,z,m=late[i]
    if i in done or d>430 or r in got[n]: continue
    if got[n] and min(math.hypot(q[1]-x,q[2]-z) for q in got[n].values())>260: continue
    got[n][r]=(d,x,z);done.add(i)
# 계단 방향: 길과 나란히 두고 역에서 멀어지는 쪽으로 나간다. 건물이나 찻길에 덜 걸리는 자리를 고른다
B=[pr(shapely.from_wkb(b["geometry"])) for b in rd("building",["geometry"])];bt=shapely.STRtree(B)
WD=dict(motorway=14,trunk=14,primary=20,secondary=14,tertiary=9.5,residential=6,unclassified=6,service=4);R=[(pr(shapely.from_wkb(x["geometry"])),((x["width_rules"] or [{}])[0].get("value") or WD[x["class"]])) for x in rd("segment",["geometry","subtype","class","width_rules"]) if x["subtype"]=="road" and x["class"] in WD];rt=shapely.STRtree([g for g,_ in R])
key=lambda r:[int(v) for v in r.split("-")]+[0]
tot=ins=0
for s in S:
    q=got.get(s[0])
    if not q: print("그대로",s[0],len(s[3])); s[3]=[[*e[:3],str(i+1),0] for i,e in enumerate(s[3])];continue
    en=[]
    for r in sorted(q,key=key):
        _,x,z=q[r];p=shapely.Point(x,z);ids=[i for i in rt.query(p.buffer(45)) if R[i][1]>5] or list(rt.query(p.buffer(80)));ang=0
        if ids:
            i=min(ids,key=lambda i:R[i][0].distance(p)-R[i][1]/2);l=R[i][0];t=l.project(p);a,b=l.interpolate(max(0,t-2)),l.interpolate(min(l.length,t+2));ang=math.atan2(-(b.y-a.y),b.x-a.x)
        best=None
        for k,a in enumerate((ang,ang+math.pi)):
            ux,uz=math.cos(a),-math.sin(a)
            for along in(0,3,-3):
                for side in(0,1.5,-1.5,3,-3):
                    X,Z=x+ux*along-uz*side,z+uz*along+ux*side;c=lambda f,w:(X+ux*f-uz*w,Z+uz*f+ux*w);bx=shapely.Polygon([c(1.2,1.8),c(1.2,-1.8),c(-6.6,-1.8),c(-6.6,1.8)])
                    v=sum(B[j].intersection(bx).area for j in bt.query(bx))*1.6+sum(R[j][0].buffer(R[j][1]/2).intersection(bx).area for j in rt.query(bx.buffer(12)))+abs(along)*.35+abs(side)*.4+(2.5 if ux*(x-s[1])+uz*(z-s[2])<0 else 0)
                    if not best or v<best[0]: best=(v,X,Z,a)
        v,X,Z,a=best;inn=int(sum(B[j].intersection(p.buffer(2.4)).area for j in bt.query(p.buffer(2.4)))>4 and v>9)
        if inn: X,Z=x,z
        a=(a+math.pi)%(2*math.pi)-math.pi;en.append([round(X,1),round(Z,1),round(a,2),r,inn]);tot+=1;ins+=inn
    s[3]=en
json.dump(E,open(OUT,"w"),ensure_ascii=False,separators=(",",":"));print("역",len(S),"출구",tot,"건물 안",ins,"버린 점",len(late)-len(done),os.path.getsize(OUT)//1024,"KB")
for n in("청량리","잠실","광나루","동대문","서울역","종로3가"): print(n,[e[3] for e in by[n][3]])
