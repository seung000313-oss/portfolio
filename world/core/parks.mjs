/* 공원 자료를 다루는 계산. 화면을 모른다. */
export const CELL=80;
// extra.json의 park 한 줄: [이름, x, z, 넓이, 고리들]
export const parks=ex=>(ex.park||[]).map(([n,x,z,a,rs])=>{let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;for(const r of rs)for(let i=0;i<r.length;i+=2){x0=Math.min(x0,r[i]);x1=Math.max(x1,r[i]);z0=Math.min(z0,r[i+1]);z1=Math.max(z1,r[i+1])}return{n,x,z,a,rs,box:[x0,x1,z0,z1]}});
export const inRing=(r,x,z)=>{let c=false;for(let i=0,j=r.length-2;i<r.length;j=i,i+=2)if(r[i+1]>z!==r[j+1]>z&&x<(r[j]-r[i])*(z-r[i+1])/(r[j+1]-r[i+1])+r[i])c=!c;return c};
export const inPark=(P,x,z)=>{for(const p of P){const b=p.box;if(x<b[0]||x>b[1]||z<b[2]||z>b[3])continue;for(const r of p.rs)if(inRing(r,x,z))return p}return null};
export const size=a=>a>=1e6?`${(a/1e6).toFixed(1)}km²`:a>=1e4?`${(a/1e4).toFixed(a<1e5?1:0)}만㎡`:`${Math.round(a/100)*100}㎡`;
const key=(x,z)=>Math.floor(x/CELL)+'_'+Math.floor(z/CELL);
// 칸마다 지을 것과, 운동장 바닥이 덮는 칸
export function grid(ex,ok=()=>true){const c=new Map,y=new Map,put=(m,k,o)=>{let l=m.get(k);if(!l)m.set(k,l=[]);l.push(o)};
 (ex.yard||[]).forEach(([t,x,z,w,d,a],id)=>{if(t==='p'){w=Math.min(w,25);d=Math.min(d,17)}const o={k:'yard',t,x,z,w,d,a,id,c:Math.cos(a),s:Math.sin(a)},r=Math.hypot(w,d)/2+1;put(c,key(x,z),o);for(let i=Math.floor((x-r)/CELL);i<=Math.floor((x+r)/CELL);i++)for(let j=Math.floor((z-r)/CELL);j<=Math.floor((z+r)/CELL);j++)put(y,i+'_'+j,o)});
 (ex.seat||[]).forEach(([t,x,z,a],id)=>{if(ok(x,z))put(c,key(x,z),{k:'seat',t,x,z,a,id})});(ex.deco||[]).forEach(([t,x,z,a,p],id)=>{if(!ok(x,z))return;const o={k:'deco',t,x,z,a,p,id};put(c,key(x,z),o);if(t===1||t===2){const[w,d,up]=t===1?[4.6,4.6,.5]:[6.8,3.6,.05],q={...o,w,d,up,c:Math.cos(a),s:Math.sin(a)};for(let i=Math.floor((x-5)/CELL);i<=Math.floor((x+5)/CELL);i++)for(let j=Math.floor((z-5)/CELL);j<=Math.floor((z+5)/CELL);j++)put(y,i+'_'+j,q)}});return{c,y}}
export function onYard(H,x,z,m=0){for(const o of H.y.get(key(x,z))||[]){const X=x-o.x,Z=z-o.z,u=X*o.c-Z*o.s,v=X*o.s+Z*o.c;if(Math.abs(u)<o.w/2+m&&Math.abs(v)<o.d/2+m)return o}return null}
// 한 구획에 들어가는 코트 자리. [x, z, 돌림, 칸의 길이, 칸의 너비]
export function slots(w,d,L,W,max=12){const f=(a,b)=>[Math.max(1,Math.floor(a/L+.12)),Math.max(1,Math.floor(b/W+.12))],A=f(w,d),B=f(d,w),r=d>=L*.8&&B[0]*B[1]>A[0]*A[1],[n,m]=r?B:A,o=[];const sl=(r?d:w)/n,sw=(r?w:d)/m;for(let i=0;i<n;i++)for(let j=0;j<m&&o.length<max;j++){const u=-(r?d:w)/2+sl*(i+.5),v=-(r?w:d)/2+sw*(j+.5);o.push(r?[v,u,Math.PI/2,sl,sw]:[u,v,0,sl,sw])}return o}
// 길 가장자리 점. 꺾이는 곳은 양쪽 방향의 가운데로 밀어 길 폭과 어긋나지 않는다. m은 미는 배율
export function edge(P,st){const D=[],o=[];P=P.filter((p,i)=>!i||Math.hypot(p[0]-P[i-1][0],p[1]-P[i-1][1])>.05);for(let i=1;i<P.length;i++){const x=P[i][0]-P[i-1][0],z=P[i][1]-P[i-1][1],l=Math.hypot(x,z);D.push([x/l,z/l,l])}for(let i=0;i<P.length&&D.length;i++){const a=D[Math.max(0,i-1)],b=D[Math.min(D.length-1,i)];let x=a[0]+b[0],z=a[1]+b[1],l=Math.hypot(x,z);if(l<.4){x=b[0];z=b[1];l=1}x/=l;z/=l;o.push({x:P[i][0],z:P[i][1],dx:x,dz:z,m:Math.min(1.8,1/Math.max(.3,x*b[0]+z*b[1]))});if(i<D.length){const n=Math.ceil(b[2]/st);for(let k=1;k<n;k++)o.push({x:P[i][0]+b[0]*b[2]*k/n,z:P[i][1]+b[1]*b[2]*k/n,dx:b[0],dz:b[1],m:1})}}return o}
// 꺾은선을 일정한 간격으로 나눈 점과 방향, 처음부터 잰 길이
export function steps(P,st){const o=[];let s=0,nx=0;for(let i=1;i<P.length;i++){const[a,b]=P[i-1],[c,d]=P[i],l=Math.hypot(c-a,d-b);if(l<.01)continue;const dx=(c-a)/l,dz=(d-b)/l;while(nx<=s+l){const u=nx-s;o.push({x:a+dx*u,z:b+dz*u,dx,dz,s:nx});nx+=st}s+=l}if(o.length&&s-o.at(-1).s>.3){const e=P.at(-1),q=o.at(-1);o.push({x:e[0],z:e[1],dx:q.dx,dz:q.dz,s})}return o}
