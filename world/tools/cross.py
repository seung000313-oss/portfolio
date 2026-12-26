"""횡단보도와 신호등 자리를 뽑는다. 사용: python tools/cross.py <원자료 폴더> <seoul|pyeongtaek>
원자료는 Overture infrastructure(crossing, traffic_signals)와 segment(crosswalk), 도로는 geo/<지역>/t의 타일을 쓴다.
신호 여부: 자료에 신호가 적혀 있으면 신호, '신호 없음'이면 신호 없음, 적혀 있지 않으면 35m 안에 신호등이 있거나 건너는 폭이 15m를 넘을 때 신호로 본다(추정).
결과 geo/<지역>/cross.json: [x0,z0,x1,z1(0.1m), 갈래(0 신호 없음, 1 신호, 2 차 신호만), 교차로 번호, 방향 무리, 줄무늬를 새로 그릴지]를 이어 붙인 수"""
import sys,os,json,gzip,math
import numpy as np,pyarrow.parquet as pq,shapely
from shapely import STRtree
G,R=sys.argv[1:3]; D=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','geo',R)
M=json.load(open(f'{D}/meta.json')); W,H=M['nx']*1000,M['ny']*1000
P=lambda g:shapely.transform(g,lambda a:(a-[M['lon'],M['lat']])*[M['kx'],M['ky']])
T={'u1':'u1','u2':'<u2','i2':'<i2'}; roads=[]; wid=[]; ntile=[]
for k in M['tiles']:
    b=gzip.decompress(open(f'{D}/t/{k}.bin','rb').read()); n=int.from_bytes(b[:4],'little'); j=json.loads(b[4:4+n]); A={q:np.frombuffer(b,T[t],c,4+n+p) for q,(t,p,c) in j['d'].items()}
    tx,ty=map(int,k.split('_')); ox,oy=tx*1000-W/2+500,H/2-ty*1000-500; o=0
    for c,f,w,l in zip(A['rC'],A['rF'],A['rW'],A['rL']):
        q=np.c_[A['rX'][o:o+l]/20+ox,A['rY'][o:o+l]/20+oy]; o+=l
        if c<8 and not f&2 and l>1: roads.append(shapely.LineString(q)); wid.append(max(1.4,w/5))
    ntile+=[(A['pX'][i]/20+ox,A['pY'][i]/20+oy) for i in np.where(A['pT']==0)[0]]
wid=np.array(wid); RT=STRtree(roads); NT=STRtree(shapely.points(ntile)) if ntile else None; print(R,'길',len(roads),'타일 횡단보도',len(ntile))
t=pq.read_table(f'{G}/{R}-infrastructure.parquet',columns=['class','geometry','source_tags']); C=np.array(t['class'].to_pylist()); use=np.isin(C,['crossing','traffic_signals'])
g=P(shapely.from_wkb(np.array(t['geometry'].to_pylist(),dtype=object)[use])); tag=[dict(a or []) for a,u in zip(t['source_tags'].to_pylist(),use) if u]; C=C[use]
s=pq.read_table(f'{G}/{R}-segment.parquet',columns=['subclass','geometry']); w=np.array([x=='crosswalk' for x in s['subclass'].to_pylist()]); cw=P(shapely.from_wkb(np.array(s['geometry'].to_pylist(),dtype=object)[w]))
def sig(d): 
    c,z=d.get('crossing'),d.get('crossing:signals')
    return 1 if c=='traffic_signals' or z=='yes' else 0 if c in('uncontrolled','unmarked') or z=='no' else None
def tang(l,p): 
    a=l.project(p); q0,q1=l.interpolate(max(0,a-1.5)),l.interpolate(min(l.length,a+1.5)); return math.atan2(q1.y-q0.y,q1.x-q0.x),l.interpolate(a)
cand=[(p,sig(d)) for p,c,d in zip(g,C,tag) if c=='crossing' and p.geom_type=='Point']; XT=STRtree([p for p,_ in cand])
for l in cw:
    if len(XT.query_nearest(l,max_distance=7,all_matches=False))==0:
        for i in RT.query(l,predicate='intersects'):
            q=roads[i].intersection(l)
            if q.geom_type=='Point': cand.append((q,None)); break
# 길을 가로질러 양쪽 보도까지 잇는다. 나란한 길(중앙분리대가 있는 큰길)은 한 번에 건넌다
X=[]
for p,k in cand:
    if abs(p.x)>W/2-30 or abs(p.y)>H/2-30: continue
    i=RT.query_nearest(p,max_distance=12,all_matches=False)
    if not len(i): continue
    i=int(i[0]); an,c=tang(roads[i],p); nx,ny=-math.sin(an),math.cos(an); ray=shapely.LineString([(c.x-nx*40,c.y-ny*40),(c.x+nx*40,c.y+ny*40)]); iv=[(-wid[i]/2,wid[i]/2)]; oth=[]
    for h in RT.query(ray,predicate='intersects'):
        if h==i: continue
        q=roads[h].intersection(ray); q=q if q.geom_type=='Point' else None
        if q is None: continue
        a2,_=tang(roads[h],q); d=abs((a2-an+math.pi/2)%math.pi-math.pi/2)
        if d<.42: v=(q.x-c.x)*nx+(q.y-c.y)*ny; oth.append((v-wid[h]/2,v+wid[h]/2))
    lo,hi=iv[0]; go=True
    while go:
        go=False
        for a,b in oth:
            if a<hi+8 and b>hi+.5: hi=b;go=True
            if b>lo-8 and a<lo-.5: lo=a;go=True
    if hi-lo>62: continue
    X.append([c.x+nx*(lo-1),c.y+ny*(lo-1),c.x+nx*(hi+1),c.y+ny*(hi+1),k,an,c.x,c.y,hi-lo])
# 같은 자리를 두 번 건너는 것은 하나로 합친다
mid=np.array([[(a[0]+a[2])/2,(a[1]+a[3])/2] for a in X]); tr=STRtree(shapely.points(mid)); dead=set()
for i,a in enumerate(X):
    if i in dead: continue
    for j in tr.query(shapely.Point(mid[i]).buffer(6)):
        if j>i and j not in dead and abs((X[j][5]-a[5]+math.pi/2)%math.pi-math.pi/2)<.5:
            dead.add(int(j)); a[4]=max([v for v in(a[4],X[j][4]) if v is not None],default=None)
X=[a for i,a in enumerate(X) if i not in dead]
S=[(p,d) for p,c,d in zip(g,C,tag) if c=='traffic_signals' and p.geom_type=='Point' and d.get('traffic_signals') not in('blinker','blink_mode')]; ST=STRtree([p for p,_ in S])
seg=[shapely.LineString([a[:2],a[2:4]]) for a in X]; est=0
for a,l in zip(X,seg):
    if a[4] is None: a[4]=1 if a[8]>15 or a[8]>6 and len(ST.query(l,predicate='dwithin',distance=35)) else 0; est+=a[4]
on=[i for i,a in enumerate(X) if a[4]]; OT=STRtree([seg[i] for i in on]); extra=[]
for p,_ in S:
    if len(OT.query(p,predicate='dwithin',distance=45)): continue
    i=RT.query_nearest(p,max_distance=12,all_matches=False)
    if len(i): i=int(i[0]); an,c=tang(roads[i],p); nx,ny=-math.sin(an),math.cos(an); h=wid[i]/2+1; extra.append([c.x-nx*h,c.y-ny*h,c.x+nx*h,c.y+ny*h,2,an,c.x,c.y,wid[i]])
X+=extra; seg+=[shapely.LineString([a[:2],a[2:4]]) for a in extra]; on+=range(len(X)-len(extra),len(X))
par=list(range(len(X)))
def f(i):
    while par[i]!=i: par[i]=par[par[i]]; i=par[i]
    return i
OT=STRtree([seg[i] for i in on])
for n,i in enumerate(on):
    for m in OT.query(seg[i],predicate='dwithin',distance=30): par[f(i)]=f(on[m])
gr={}
for i in on: gr.setdefault(f(i),[]).append(i)
ids={}; big=0
for n,(r,l) in enumerate(sorted(gr.items())):
    t0=X[max(l,key=lambda i:X[i][8])][5]; big=max(big,len(l))
    for i in l: ids[i]=(n+1,0 if abs((X[i][5]-t0+math.pi/2)%math.pi-math.pi/2)<math.pi/4 else 1)
near=NT.query_nearest(shapely.points([[a[6],a[7]] for a in X]),max_distance=6,all_matches=False)[0] if NT else []; has=set(map(int,near)); o=[]
for i,a in enumerate(X): c,k=ids.get(i,(0,0)); o+=[round(a[0]*10),round(-a[1]*10),round(a[2]*10),round(-a[3]*10),a[4],c,k,0 if i in has or a[4]==2 else 1]
json.dump(o,open(f'{D}/cross.json','w'),separators=(',',':'))
print('횡단보도',len(X)-len(extra),'신호',sum(1 for a in X if a[4]==1),'그중 추정',est,'신호등만',len(extra),'교차로',len(gr),'가장 큰 교차로',big,'줄무늬 추가',sum(o[7::8]),os.path.getsize(f'{D}/cross.json')//1000,'KB')
