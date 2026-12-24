/* 던지기 두 가지의 계산. 자유투와 물수제비. 길이는 m, 시간은 초. */
export const HOOP={y:3.05,z:-4.19,r:.2286,b:.12,board:-4.57,bw:.915,b0:2.9,b1:3.95,from:[0,2.15,0],ang:52*Math.PI/180,v0:7.2};
const G=9.81;
// 힘 눈금 g(0~1)와 좌우 조준 a(라디안)를 처음 속도로 바꾼다. 눈금 .62가 딱 맞는 힘이다
export const BEST=.62;
export function launch(g,a=0){const v=HOOP.v0+(g-BEST)*2.3,h=Math.cos(HOOP.ang)*v;return{p:[...HOOP.from],v:[Math.sin(a)*h,Math.sin(HOOP.ang)*v,-Math.cos(a)*h],in:0,t:0,rim:0}}
// 공을 dt만큼 옮긴다. 림, 백보드, 바닥에 부딪힌 소리는 ev에 담는다
export function fly(b,dt){const n=Math.max(1,Math.ceil(dt/.004)),h=dt/n,H=HOOP;b.ev=[];for(let i=0;i<n;i++){const[p,v]=[b.p,b.v],y0=p[1];v[1]-=G*h;for(let k=0;k<3;k++)p[k]+=v[k]*h;b.t+=h;
  if(p[2]-H.b<H.board&&p[2]>H.board-.1&&v[2]<0&&Math.abs(p[0])<H.bw+.05&&p[1]>H.b0-.05&&p[1]<H.b1+.05){p[2]=H.board+H.b;v[2]*=-.78;v[0]*=.92;v[1]*=.96;b.ev.push('board')}
  const dx=p[0],dz=p[2]-H.z,d=Math.hypot(dx,dz)||1e-6,rx=dx/d*H.r,rz=dz/d*H.r+H.z,q=[p[0]-rx,p[1]-H.y,p[2]-rz],l=Math.hypot(...q);
  if(l<H.b+.009){const u=q.map(c=>c/l),s=v[0]*u[0]+v[1]*u[1]+v[2]*u[2];for(let k=0;k<3;k++)p[k]+=u[k]*(H.b+.009-l);if(s<0){for(let k=0;k<3;k++)v[k]-=1.5*s*u[k];b.ev.push('rim');b.rim++}}
  if(!b.in&&y0>=H.y&&p[1]<H.y&&d<H.r-.03&&v[1]<0){b.in=b.t;b.ev.push('net')}if(b.in&&p[1]<H.y&&p[1]>H.y-.42){const k=1-2.2*h;v[0]*=k*k;v[2]*=k*k}
  if(p[1]<H.b){p[1]=H.b;if(v[1]<-.6)b.ev.push('floor');v[1]*=-.72;v[0]*=.985;v[2]*=.985}}return b}
export const goes=(g,a=0)=>{const b=launch(g,a);while(b.t<4&&!b.in)fly(b,1/120);return!!b.in};
// ── 물수제비. deg는 물을 때리는 각도, pow는 0~1. 스무 도 언저리가 가장 멀리 간다
export function skip(deg,pow){const e=Math.abs(deg-20),o=[];let v=7+pow*12,x=0,vy=1.3+pow*1.3;const loss=.88+.6*Math.min(1,e/26)**1.4*-.62;if(deg>48||deg<4||pow<.12)return{n:0,hop:[{x:v*.45,t:.45,v,s:1}]};let t=0,h=.55;
 let f=Math.sqrt(2*h/G);x+=v*f;t+=f;o.push({x,t,v});while(v>2.6&&o.length<28){v*=loss;vy=Math.min(vy,v*.22);const d=2*vy/G;x+=v*d;t+=d;o.push({x,t,v,vy});vy*=.93}o.at(-1).s=1;return{n:o.length-1,hop:o}}
