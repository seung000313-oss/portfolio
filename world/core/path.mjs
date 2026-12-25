/* 길 찾기. 올라온 타일의 길을 이어 그래프로 만들고 가장 짧은 길을 돌려준다. 먼 곳은 갈 수 있는 데까지 이어 준다. */
const key=(x,z)=>Math.round(x)+','+Math.round(z);
// 길 등급(0 고속도로 ~ 13 계단)마다 1m를 걷는 부담. 0이면 다니지 않는다
const FOOT=[0,2.4,1.35,1.2,1.1,1,1,1,1.05,.9,.88,.95,1,1.15],CAR=[.5,.6,.75,.85,1,1.6,1.8,1.7];
class Heap{constructor(){this.a=[]}get size(){return this.a.length}
 push(f,n){const a=this.a;let i=a.length;a.push([f,n]);while(i){const p=(i-1)>>1;if(a[p][0]<=a[i][0])break;[a[p],a[i]]=[a[i],a[p]];i=p}}
 pop(){const a=this.a,t=a[0],e=a.pop();if(a.length){a[0]=e;for(let i=0;;){let l=i*2+1;if(l>=a.length)break;if(l+1<a.length&&a[l+1][0]<a[l][0])l++;if(a[i][0]<=a[l][0])break;[a[l],a[i]]=[a[i],a[l]];i=l}}return t}}
// tiles=[{x,z,paths:[{c,o,b,w,q}]}]
// 같은 자리라도 높이가 1.5m 넘게 다르면 다른 점이다(다리와 그 아랫길). 길의 끝점만은 높이가 달라도 잇는다
export function net(tiles,car=false){const N=new Map,A=[],C=car?CAR:FOOT,at=(x,y,z,end)=>{const k=key(x,z);let l=N.get(k);if(!l)N.set(k,l=[]);let n=null;for(const m of l)if(!n||Math.abs(m.y-y)<Math.abs(n.y-y))n=m;if(!n||!end&&Math.abs(n.y-y)>1.5){l.push(n={x,y,z,e:[]});A.push(n)}return n},P=[];
 for(const t of tiles)for(const p of t.paths){const w=C[p.c];if(w)P.push([t,p,w,new Array(p.q.length/3)])}
 for(const[t,p,,O]of P)for(let i=1;i<O.length-1;i++)O[i]=at(p.q[i*3]+t.x,p.q[i*3+1],p.q[i*3+2]+t.z);
 for(const[t,p,w,O]of P){for(const i of[0,O.length-1])O[i]=at(p.q[i*3]+t.x,p.q[i*3+1],p.q[i*3+2]+t.z,true);for(let i=1;i<O.length;i++){const a=O[i-1],b=O[i];if(a===b)continue;const l=Math.hypot(a.x-b.x,a.z-b.z);a.e.push([b,l*w,p,1]);if(!car||!p.o)b.e.push([a,l*w,p,-1])}}
 return A}
// 가까운 점 여럿에서 한꺼번에 출발하고, 도착점까지 남은 거리를 더한 값이 가장 작은 점에서 멈춘다
export function route(nodes,A,B,{off=1.7,near=45}={}){const d=(n,p)=>Math.hypot(n.x-p.x,n.z-p.z),st=[];let m=1e9;for(const n of nodes){n.g=1e18;n.p=null;const l=d(n,A);if(l<m)m=l}if(!nodes.length||m>400)return null;
 for(const n of nodes){const l=d(n,A);if(l<=Math.max(near,m+1))st.push([n,l])}const H=new Heap,direct=d({x:A.x,z:A.z},B);let best=direct*off,end=null;for(const[n,l]of st){n.g=l*1.4;H.push(n.g+d(n,B)*.5,n)}
 while(H.size){const[f,n]=H.pop();if(f>=best)break;if(f>n.g+d(n,B)*.5+1e-6)continue;const t=n.g+d(n,B)*off;if(t<best){best=t;end=n}for(const[b,l,p,s]of n.e){const g=n.g+l;if(g<b.g-1e-6){b.g=g;b.p=[n,p,s];H.push(g+d(b,B)*.5,b)}}}
 if(!end)return{pts:[],left:direct};const o=[];for(let n=end;n;n=n.p?.[0])o.push({x:n.x,y:n.y,z:n.z,w:n.p?.[1].w||0,c:n.p?.[1].c??9,b:n.p?.[1].b||0});return{pts:o.reverse(),left:d(end,B)}}
// 걸을 때 큰길에서는 오른쪽 보도로 옮긴다. 꺾인 데는 둥글게 하고 step(m)마다 점을 놓는다
export function trail(pts,{step=2,car=false,max=1e9}={}){if(pts.length<2)return pts.map(p=>({...p,s:0}));const n=pts.length,q=pts.map((p,i)=>{const a=pts[Math.max(0,i-1)],b=pts[Math.min(n-1,i+1)],dx=b.x-a.x,dz=b.z-a.z,l=Math.hypot(dx,dz)||1,e=pts[i].w?pts[i]:pts[Math.min(n-1,i+1)],k=car?Math.min(e.w/4,2.2):e.c<=4?e.w/2+(e.b?-1:1.8):0;return{x:p.x-dz/l*k,y:p.y,z:p.z+dx/l*k,b:e.b}});
 const o=[{...q[0],s:0}];let S=0,rest=step;for(let i=1;i<n;i++){const a=q[i-1],b=q[i],l=Math.hypot(b.x-a.x,b.z-a.z);let u=rest;for(;u<=l;u+=step){S+=step;const f=u/l;o.push({x:a.x+(b.x-a.x)*f,y:a.y+(b.y-a.y)*f,z:a.z+(b.z-a.z)*f,b:b.b,s:S});if(S>=max)return round(o)}rest=u-l}return round(o)}
function round(o){for(let k=0;k<2;k++){const c=o.map(p=>[p.x,p.z]);for(let i=1;i<o.length-1;i++){o[i].x=(c[i-1][0]+c[i][0]*2+c[i+1][0])/4;o[i].z=(c[i-1][1]+c[i][1]*2+c[i+1][1])/4}}return o}
// 지금 자리에서 가장 가까운 점과 떨어진 거리. from부터 앞쪽 span개를 본다
export function along(o,p,from=0,span=60){let b=1e9,j=from;for(let i=Math.max(0,from-8);i<Math.min(o.length,from+span);i++){const l=Math.hypot(o[i].x-p.x,o[i].z-p.z);if(l<b){b=l;j=i}}return[j,b]}
export const len=o=>o.length?o.at(-1).s:0;
