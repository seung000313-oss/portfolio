/* 횡단보도와 신호의 셈. 자료는 geo/<지역>/cross.json(tools/cross.py). 교차로마다 두 방향이 번갈아 초록을 받고, 사람은 건널 길의 차가 멈춘 동안 건넌다. */
export const GREEN=30,YEL=3,HALF=36,CYC=72,JAY=.04;
// 갈래 t: 0 신호 없는 횡단보도, 1 신호 있는 횡단보도, 2 차 신호만
export function parse(a){const o=[],g=new Map;for(let i=0;i<a.length;i+=8){const x0=a[i]/10,z0=a[i+1]/10,x1=a[i+2]/10,z1=a[i+3]/10,L=Math.hypot(x1-x0,z1-z0)||1,w={x0,z0,x1,z1,L,x:(x0+x1)/2,z:(z0+z1)/2,ux:(x1-x0)/L,uz:(z1-z0)/L,t:a[i+4],c:a[i+5],k:a[i+6]};o.push(w);if(w.c){const m=g.get(w.c)||[0,0,0];m[0]+=w.x;m[1]+=w.z;m[2]++;g.set(w.c,m)}}
 // 교차로 가운데. 횡단보도가 하나뿐이면 두지 않는다
 for(const w of o){const m=g.get(w.c);if(m&&m[2]>1)w.m=[m[0]/m[2],m[1]/m[2]]}return new Net(o)}
const S=50;
export class Net{constructor(l){this.l=l;this.g=new Map;for(const w of l){const k=Math.floor(w.x/S)+'_'+Math.floor(w.z/S);this.g.has(k)?this.g.get(k).push(w):this.g.set(k,[w])}}
 near(x,z,r){const o=[],a=Math.floor((x-r)/S),b=Math.floor((x+r)/S),c=Math.floor((z-r)/S),d=Math.floor((z+r)/S);for(let i=a;i<=b;i++)for(let j=c;j<=d;j++)for(const w of this.g.get(i+'_'+j)||[])if(Math.hypot(w.x-x,w.z-z)<r)o.push(w);return o}
 // 꺾은선 q(x,y,z…)가 지나는 횡단보도를 [거리, 횡단보도]로. ok(x,y,z)가 거짓이면 다리 위로 지나가는 것으로 보고 뺀다
 along(q,s,ox=0,oz=0,ok){const o=[];for(let i=3;i<q.length;i+=3){const ax=q[i-3]+ox,az=q[i-1]+oz,bx=q[i]+ox,bz=q[i+2]+oz,l=Math.hypot(bx-ax,bz-az);if(!l)continue;for(const w of this.near((ax+bx)/2,(az+bz)/2,l/2+36)){const f=meet(ax,az,bx,bz,w);if(f==null||ok&&!ok(ax+(bx-ax)*f,q[i-2]+(q[i+1]-q[i-2])*f,az+(bz-az)*f))continue;const d=s[i/3-1]+(s[i/3]-s[i/3-1])*f;if(!o.some(e=>e[1]===w&&Math.abs(e[0]-d)<3))o.push([d,w])}}return o.sort((a,b)=>a[0]-b[0])}}
export function meet(ax,az,bx,bz,w){const rx=bx-ax,rz=bz-az,sx=w.x1-w.x0,sz=w.z1-w.z0,D=rx*sz-rz*sx;if(Math.abs(D)<1e-9)return null;const u=((w.x0-ax)*sz-(w.z0-az)*sx)/D,v=((w.x0-ax)*rz-(w.z0-az)*rx)/D;return u>=0&&u<=1&&v>=0&&v<=1?u:null}
const off=c=>(Math.imul(c,2654435761)>>>0)%CYC;
// 차 신호 2 초록, 1 노랑, 0 빨강
export function car(w,t){const u=(t+off(w.c)+(w.k?HALF:0))%CYC;return u<GREEN?2:u<GREEN+YEL?1:0}
// 보행 신호 [1 초록, 2 깜박임, 0 빨강 / 남은 시간]
export function walk(w,t){if(w.t!==1)return[0,0];const u=(t+off(w.c)+(w.k?0:HALF))%CYC,left=GREEN-1-u;return left<=0?[0,0]:[u<9?1:2,left]}
// 남은 시간 안에 건널 수 있을 때만 나선다
export const may=(w,t)=>{const[s,l]=walk(w,t);return s>0&&l*(s===1?2:1.35)>=w.L};
// 진행 방향(hx,hz)으로 교차로에 들어가는 횡단보도인지. 나가는 쪽은 신호가 아니라 사람만 살핀다
export const entry=(w,hx,hz)=>!w.m||(w.m[0]-w.x)*hx+(w.m[1]-w.z)*hz>0;
// 정지선까지 r미터, 빠르기 v일 때의 빠르기 상한
export function limit(w,r,v,t,hx,hz,busy,B=4.5){if(r<-1.2)return 99;const s=w.t?car(w,t):2,stop=w.t&&entry(w,hx,hz)&&(s===0||s===1&&r>v*v/11);return stop||busy?Math.sqrt(2*B*Math.max(0,r-.1)):99}
