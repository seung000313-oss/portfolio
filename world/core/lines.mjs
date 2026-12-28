/* 9303 모노레일, 한강 수상 열차, 일반 버스의 셈. 자료는 geo/<지역>/lines.json(tools/lines.mjs). 선로 셈은 트램과 같은 식을 쓴다. */
import{line}from'./tram.mjs';
// v 최고 빠르기, a 가속, b 정차 때 줄이는 정도, w 정차 시간, gap 차 사이, sec 칸마다 [가운데 자리, 길이], fl 바닥 높이, hw 폭의 절반, side 두 선로 사이의 절반
export const KIND={
 bus:{n:'버스',v:13,a:1.3,b:1.9,w:7,gap:1500,sec:[[0,10.9]],fl:.95,hw:1.2,side:0,c:'#2458a8'},
 mono:{n:'9303 모노레일',v:19,a:1,b:1.6,w:11,gap:3400,sec:[[-17.55,12],[-5.75,11.2],[5.75,11.2],[17.55,12]],fl:.95,hw:1.36,side:1.95,plat:[-23,23,3.5,6.7],c:'#e06a00'},
 water:{n:'한강 수상 열차',v:12,a:.6,b:1.2,w:14,gap:5200,sec:[[-7.7,14.6],[7.7,14.6]],fl:.95,hw:1.3,side:2.1,plat:[-17,17,3.65,6.6],c:'#1c6b66'}};
export const COLOR={'간선':0x2458a8,'하남':0x3f8f45,'평택':0x3f8f45};
export const unpack=a=>{const q=new Float64Array(a.length);let x=0,y=0,z=0;for(let i=0;i<a.length;i+=3){q[i]=(x+=a[i])/10;q[i+1]=(y+=a[i+1])/10;q[i+2]=(z+=a[i+2])/10}return q};
export const back=q=>{const o=new Float64Array(q.length),n=q.length/3;for(let i=0;i<n;i++)for(let k=0;k<3;k++)o[i*3+k]=q[(n-1-i)*3+k];return o};
// 진행 방향 오른쪽으로 d만큼 옮긴 선
export const shift=(q,d)=>{const o=new Float64Array(q.length),n=q.length/3;for(let i=0;i<n;i++){const a=Math.max(0,i-1)*3,b=Math.min(n-1,i+1)*3,dx=q[b]-q[a],dz=q[b+2]-q[a+2],l=Math.hypot(dx,dz)||1;o[i*3]=q[i*3]-dz/l*d;o[i*3+1]=q[i*3+1];o[i*3+2]=q[i*3+2]+dx/l*d}return o};
// 한 지역의 노선을 방향마다 한 줄씩 편다. 두 줄 선로는 가운데 선에서 오른쪽으로 비켜 놓는다
export function build(d){const o=[];const put=(kind,id,k,q,S,n,end,x={})=>{const l=line(q,3);o.push(Object.assign(l,{H:span(kind),kind,id,k,n,end,S:S.map((s,i)=>({...s,i})).filter(s=>s.d<l.L-6),...x}))};
 for(const b of d.bus||[])for(const k of['a','b'])put('bus',b.n,k,unpack(b[k]),b['s'+k].map(([n,s,r])=>({n,d:s,r})),`${b.n}번`,b.e[k==='a'?0:1],{t:b.t,col:COLOR[b.t]});
 for(const kind of['mono','water']){const t=d[kind];if(!t)continue;const c=line(unpack(t.a),3),m=KIND[kind],pack=t.stops.map(s=>({n:s[0],d:s[1],ex:s.slice(2)}));const f=line(shift(c.q,m.side),0),r=line(shift(back(c.q),m.side),0),N=c.s.length-1,w=(l,i)=>l.s[Math.max(0,Math.min(N,i))];
  const id=kind;put0(o,kind,id,'a',f,pack.map(s=>({n:s.n,d:w(f,Math.round(s.d/t.step)),ex:s.ex})),m.n,pack.at(-1).n,c,t);put0(o,kind,id,'b',r,pack.map(s=>({n:s.n,d:w(r,N-Math.round(s.d/t.step)),ex:[s.ex[1],s.ex[0]]})).reverse(),m.n,pack[0].n,c,t)}
 return o}
const put0=(o,kind,id,k,l,S,n,end,mid,t)=>o.push(Object.assign(l,{H:span(kind),kind,id,k,n,end,S:S.map((s,i)=>({...s,i})),mid,t}));
export const span=k=>{const s=KIND[k].sec;return s.at(-1)[0]+s.at(-1)[1]/2};
