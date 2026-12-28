/* 9301 트램의 셈. 9301번 버스가 다니는 길과 정류장을 선로로 옮겼다. a는 서울역 쪽, b는 상산곡동 쪽으로 간다. */
export const LEN=32.4,SEC=[[-12.75,6.9],[-6.45,5.3],[0,6.6],[6.45,5.3],[12.75,6.9]]; // 다섯 칸의 가운데 자리와 길이
export const ENDS={a:'서울역',b:'상산곡동'},CAR=1.38,VMAX=14,GAP=1600;
// 자료의 0.1m 반올림이 차체의 떨림이 되지 않도록 점을 고르게 펴고, 점마다 접선을 구해 둔다. 거리는 원래 점으로 잰다
export function line(q,soft=6){const s=[0],n=q.length/3;for(let i=3;i<q.length;i+=3)s.push(s.at(-1)+Math.hypot(q[i]-q[i-3],q[i+2]-q[i-1]));q=Float64Array.from(q);for(let k=0;k<soft;k++){const o=q.slice();for(let i=3;i<q.length-3;i++)q[i]=(o[i-3]+o[i]*2+o[i+3])/4}
 const m=new Float64Array(n*3);for(let i=0;i<n;i++){const a=Math.max(0,i-1),b=Math.min(n-1,i+1),g=s[b]-s[a]||1;for(let k=0;k<3;k++)m[i*3+k]=(q[b*3+k]-q[a*3+k])/g}return{q,s,m,L:s.at(-1)}}
// 선로 위 거리 p의 [x,y,z,dx,dz,기울기]
export function at(l,p){p=Math.max(0,Math.min(l.L-.01,p));let a=0,b=l.s.length-1;while(b-a>1){const m=a+b>>1;l.s[m]<=p?a=m:b=m}const q=l.q,m=l.m,i=a*3,j=b*3,g=l.s[b]-l.s[a]||1,f=(p-l.s[a])/g,f2=f*f,f3=f2*f,h0=2*f3-3*f2+1,h1=(f3-2*f2+f)*g,h2=3*f2-2*f3,h3=(f3-f2)*g,P=k=>q[i+k]*h0+m[i+k]*h1+q[j+k]*h2+m[j+k]*h3,D=k=>m[i+k]+(m[j+k]-m[i+k])*f,dx=D(0),dz=D(2),h=Math.hypot(dx,dz)||1;return[P(0),P(1),P(2),dx/h,dz/h,D(1)/h]}
// ── 실제 호 길이. 자료의 거리 s는 펴기 전 점으로 잰 값이라 굽은 곳에서 실제 길이와 어긋난다. 토막마다 네 번 재어 표로 두고 s와 오간다
const SUB=4,seg=(l,p)=>{let a=0,b=l.s.length-1;while(b-a>1){const m=a+b>>1;l.s[m]<=p?a=m:b=m}return a};
const tab=l=>{if(l.u)return l.u;const n=l.s.length-1,u=l.u=new Float64Array(n*SUB+1);let o=at(l,0);for(let i=0;i<n;i++)for(let j=1;j<=SUB;j++){const k=i*SUB+j,p=at(l,l.s[i]+(l.s[i+1]-l.s[i])*j/SUB);u[k]=u[k-1]+Math.max(1e-6,Math.hypot(p[0]-o[0],p[2]-o[2]));o=p}return u};
// s에서 실제 길이로 d만큼 나아간 자리. 선로 끝을 넘으면 넘은 만큼 더한다
export function adv(l,s,d){if(!l.q)return s+d;const u=tab(l),N=u.length-1;if(s<0||s>l.L){const e=s<0?0:l.L,r=s-e+d;return s<0===r<0?e+r:adv(l,e,r)}const a=seg(l,s),f=(s-l.s[a])/(l.s[a+1]-l.s[a]||1)*SUB,j=Math.min(SUB-1,f|0);let k=a*SUB+j;const U=u[k]+(u[k+1]-u[k])*(f-j)+d;if(U<0)return U;if(U>u[N])return l.L+U-u[N];while(k>0&&u[k]>U)k--;while(k<N-1&&u[k+1]<U)k++;const i=k/SUB|0;return l.s[i]+(l.s[i+1]-l.s[i])*(k%SUB+(U-u[k])/(u[k+1]-u[k]))/SUB}
// s에서 d만큼 떨어진 자리의 점. 선로 밖은 끝의 방향으로 곧게 잇는다
export function on(l,s,d=0){const p=adv(l,s,d),r=at(l,p),e=p<0?p:p>l.L?p-l.L:0;if(e){r[0]+=r[3]*e;r[2]+=r[4]*e}return r}
// 굽은 정도에 맞춘 빠르기. 차 길이만큼 앞뒤를 함께 보고, 굽이에 닿기 전에 미리 줄인다
export const bend=l=>{if(l.w)return l.w;const u=tab(l),n=l.s.length,m=l.m,H=l.H??6,U=i=>u[i*SUB],v=new Float64Array(n).fill(99);for(let i=1;i<n-1;i++){const a=(i-1)*3,b=(i+1)*3,k=Math.abs(Math.atan2(m[a]*m[b+2]-m[a+2]*m[b],m[a]*m[b]+m[a+2]*m[b+2]))/Math.max(1,U(i+1)-U(i-1));if(k>.002)v[i]=Math.max(2.4,Math.min(Math.sqrt(1.4/k),.5/k))}
 const w=l.w=v.slice();for(let i=0;i<n;i++)if(v[i]<99){for(let j=i;j>=0&&U(i)-U(j)<=H;j--)w[j]=Math.min(w[j],v[i]);for(let j=i;j<n&&U(j)-U(i)<=H;j++)w[j]=Math.min(w[j],v[i])}for(let i=n-2;i>=0;i--)w[i]=Math.min(w[i],Math.sqrt(w[i+1]**2+1.8*(U(i+1)-U(i))));return w};
const slow=(l,s)=>{if(!l.q)return 99;const w=bend(l),a=seg(l,s),f=(s-l.s[a])/(l.s[a+1]-l.s[a]||1);return w[a]+(w[a+1]-w[a])*Math.max(0,Math.min(1,f))};
// ── 시간. 차의 셈은 1/60초씩만 나아가고, 화면은 남은 시간만큼 앞뒤 두 자리의 사이를 그린다. 오래 멈췄다 돌아와도 한 번에 0.1초 넘게 가지 않는다
export const TICK=1/60;
export class Clock{constructor(){this.r=0}push(dt,f){this.r+=Math.max(0,Math.min(.1,dt));while(this.r>=TICK-1e-9){f(TICK);this.r-=TICK}this.r=Math.max(0,this.r);return this.r/TICK}}
// 프레임 수와 상관없이 같은 빠르기로 다가간다. k는 클수록 빠르다. swing은 각도
export const damp=(a,b,k,dt)=>b+(a-b)*Math.exp(-k*dt);
export const swing=(a,b,k,dt)=>b-Math.atan2(Math.sin(b-a),Math.cos(b-a))*Math.exp(-k*dt);
// 한 걸음 전과 지금 사이의 거리. 부르거나 건너뛴 차는 잇지 않는다
export const mix=(c,a)=>c.s0==null||Math.abs(c.s-c.s0)>2?c.s:c.s0+(c.s-c.s0)*a;
// 방향마다 정류장을 지나는 차례로 늘어놓는다
export const stopsOf=(t,k)=>t.stops.map(([n,a,b])=>({n,d:k==='a'?a:b})).filter(s=>s.d>=0).sort((x,y)=>x.d-y.d).map((s,i)=>({...s,i}));
export function fleet(L,seed=.3,gap=GAP){const n=Math.max(1,Math.floor(L/gap));return Array.from({length:n},(_,i)=>({s:(i+seed)/n*L,v:0,w:0}))}
// 한 대를 dt초 움직인다. lim은 앞이 막혔을 때의 빠르기. 정류장에 서면 w에 남은 정차 시간을 넣고 'stop'을 돌려준다
export const DWELL=9;
export const RUN={v:VMAX,a:1.1,b:1.9,w:DWELL};
export function step(c,l,S,dt,lim=VMAX,o=RUN){if(c.w>0){c.s0=c.s;c.w-=dt;c.v=0;if(c.w<=0){c.w=0;c.last=c.at;c.at=null;return'go'}return null}const nx=S.find(q=>q.d>c.s-1.5&&q.n!==c.last);c.s0=c.s;let v=Math.min(o.v,lim,slow(l,c.s));if(nx){const r=nx.d-c.s;v=Math.min(v,Math.sqrt(Math.max(0,r)*o.b),Math.max(0,r)*1.2+.12);if(r<.03){c.v=0;c.w=o.w;c.at=nx.n;return'stop'}}
 c.v+=Math.max(-2.6*dt,Math.min(o.a*dt,v-c.v));c.v=Math.max(0,c.v);c.s=adv(l,c.s,c.v*dt);if(c.s>l.L-1){c.s=1;c.v=0;c.last=null;return'turn'}return null}
export const nextStop=(c,S)=>c.at?S.find(q=>q.n===c.at):S.find(q=>q.d>c.s-1.5&&q.n!==c.last);
