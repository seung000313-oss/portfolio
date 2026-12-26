/* 9301 트램의 셈. 9301번 버스가 다니는 길과 정류장을 선로로 옮겼다. a는 서울역 쪽, b는 상산곡동 쪽으로 간다. */
export const LEN=32.4,SEC=[[-12.75,6.9],[-6.45,5.3],[0,6.6],[6.45,5.3],[12.75,6.9]]; // 다섯 칸의 가운데 자리와 길이
export const ENDS={a:'서울역',b:'상산곡동'},CAR=1.38,VMAX=14,GAP=1600;
// 자료의 0.1m 반올림이 차체의 떨림이 되지 않도록 점을 고르게 펴고, 점마다 접선을 구해 둔다. 거리는 원래 점으로 잰다
export function line(q,soft=6){const s=[0],n=q.length/3;for(let i=3;i<q.length;i+=3)s.push(s.at(-1)+Math.hypot(q[i]-q[i-3],q[i+2]-q[i-1]));q=Float64Array.from(q);for(let k=0;k<soft;k++){const o=q.slice();for(let i=3;i<q.length-3;i++)q[i]=(o[i-3]+o[i]*2+o[i+3])/4}
 const m=new Float64Array(n*3);for(let i=0;i<n;i++){const a=Math.max(0,i-1),b=Math.min(n-1,i+1),g=s[b]-s[a]||1;for(let k=0;k<3;k++)m[i*3+k]=(q[b*3+k]-q[a*3+k])/g}return{q,s,m,L:s.at(-1)}}
// 선로 위 거리 p의 [x,y,z,dx,dz,기울기]
export function at(l,p){p=Math.max(0,Math.min(l.L-.01,p));let a=0,b=l.s.length-1;while(b-a>1){const m=a+b>>1;l.s[m]<=p?a=m:b=m}const q=l.q,m=l.m,i=a*3,j=b*3,g=l.s[b]-l.s[a]||1,f=(p-l.s[a])/g,f2=f*f,f3=f2*f,h0=2*f3-3*f2+1,h1=(f3-2*f2+f)*g,h2=3*f2-2*f3,h3=(f3-f2)*g,P=k=>q[i+k]*h0+m[i+k]*h1+q[j+k]*h2+m[j+k]*h3,D=k=>m[i+k]+(m[j+k]-m[i+k])*f,dx=D(0),dz=D(2),h=Math.hypot(dx,dz)||1;return[P(0),P(1),P(2),dx/h,dz/h,D(1)/h]}
// 방향마다 정류장을 지나는 차례로 늘어놓는다
export const stopsOf=(t,k)=>t.stops.map(([n,a,b])=>({n,d:k==='a'?a:b})).filter(s=>s.d>=0).sort((x,y)=>x.d-y.d).map((s,i)=>({...s,i}));
export function fleet(L,seed=.3,gap=GAP){const n=Math.max(1,Math.floor(L/gap));return Array.from({length:n},(_,i)=>({s:(i+seed)/n*L,v:0,w:0}))}
// 한 대를 dt초 움직인다. lim은 앞이 막혔을 때의 빠르기. 정류장에 서면 w에 남은 정차 시간을 넣고 'stop'을 돌려준다
export const DWELL=9;
export const RUN={v:VMAX,a:1.1,b:1.9,w:DWELL};
export function step(c,l,S,dt,lim=VMAX,o=RUN){if(c.w>0){c.w-=dt;c.v=0;if(c.w<=0){c.w=0;c.last=c.at;c.at=null;return'go'}return null}const nx=S.find(q=>q.d>c.s-1.5&&q.n!==c.last);let v=Math.min(o.v,lim);if(nx){const r=nx.d-c.s;v=Math.min(v,Math.sqrt(Math.max(0,r)*o.b)+.35);if(r<.6){c.s=nx.d;c.v=0;c.w=o.w;c.at=nx.n;return'stop'}}
 c.v+=Math.max(-2.6*dt,Math.min(o.a*dt,v-c.v));c.v=Math.max(0,c.v);c.s+=c.v*dt;if(c.s>l.L-1){c.s=1;c.v=0;c.last=null;return'turn'}return null}
export const nextStop=(c,S)=>c.at?S.find(q=>q.n===c.at):S.find(q=>q.d>c.s-1.5&&q.n!==c.last);
