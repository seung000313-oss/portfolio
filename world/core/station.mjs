/* 역 안의 배치와 길 안내. 출구 자리와 번호는 실제 자료를 쓰고, 그 방향에 맞춰 대합실의 네 귀퉁이로 나눈다. x는 승강장이 뻗은 쪽이다. */
import{dir,far}from'./people.mjs';import{linesOf,lone}from'./transit.mjs';
export const GATE=11.5,LANES=[-3.45,-2.3,-1.15,0,1.15,2.3,3.45],WALL=9,DOWN=-6,STAIR=[-5.5,5.5,2.2],EDGE=4.6,END=46,DOORS=Array.from({length:18},(_,i)=>-42.5+i*5);
const label=(e,i)=>String(e[3]??i+1);
// 출구마다 대합실 벽의 한 칸을 준다: {n 번호, x, s 벽(-1 북쪽, 1 남쪽), e 바깥 자리}
export function layout(st){const E=st.e.length?st.e:[[st.x,st.z,0]],n=E.length,mx=E.reduce((a,e)=>a+e[0],0)/n,mz=E.reduce((a,e)=>a+e[1],0)/n;let xx=0,zz=0,xz=0;for(const e of E){const a=e[0]-mx,b=e[1]-mz;xx+=a*a;zz+=b*b;xz+=a*b}const t=.5*Math.atan2(2*xz,xx-zz),c=Math.cos(t),s=Math.sin(t);
 const Q={'1,1':[],'1,-1':[],'-1,1':[],'-1,-1':[]};E.map((e,i)=>{const a=e[0]-mx,b=e[1]-mz;return{n:label(e,i),e,u:a*c+b*s,v:-a*s+b*c}}).sort((a,b)=>Math.abs(b.u)-Math.abs(a.u)).forEach(o=>{let k=(o.u<0?-1:1)+','+(o.v<0?-1:1);if(Q[k].length>=4)k=Object.keys(Q).sort((a,b)=>Q[a].length-Q[b].length)[0];Q[k].push(o)});
 const m=Math.max(1,...Object.values(Q).map(q=>q.length)),out=[];for(const k in Q){const[sx,sz]=k.split(',').map(Number);Q[k].sort((a,b)=>Math.abs(a.u)-Math.abs(b.u)).forEach((o,i)=>out.push({n:o.n,e:o.e,x:sx*(16+i*5.4),s:sz}))}
 const key=q=>q.split('-').map(Number);out.sort((a,b)=>{const p=key(a.n),q=key(b.n);return p[0]-q[0]||(p[1]||0)-(q[1]||0)});return{exits:out,L:16+(m-1)*5.4+4.5,c,s}}
// 출구 밖의 방위와 가까이 있는 곳. near=[[이름,x,z],…]
export function about(st,e,near=[]){const d=dir(e[0]-st.x,e[1]-st.z);let b=null;for(const[n,x,z]of near){const l=Math.hypot(x-e[0],z-e[1]);if(l<600&&(!b||l<b[1]))b=[n,l]}return b?`${d} · ${b[0]} ${far(b[1])}`:d}
// 이웃 역. 승강장 양쪽의 방면을 정한다
export function sides(name,line){const s=line.s.find(s=>s.includes(name))||[],i=s.indexOf(name),o=line.s.find(q=>lone(line,q)&&q[0]===name);return[lone(line,s)?null:s[i-1]||o?.[1]||null,s[i+1]||null]}
// 층과 자리에서 목표까지 바닥 화살표를 놓을 점. to={x,z,up}. 걸으면서 다시 불러도 되돌아가지 않는다
export function path(p,to){const o=[[p.x,p.y,p.z]],[a,b,w]=STAIR,on=p.x>a&&p.x<b&&Math.abs(p.z)<w,deep=!on&&p.y<-3,sg=v=>v<0?-1:1,A=3.4,near=z=>LANES.reduce((m,q)=>Math.abs(q-z)<Math.abs(m-z)?q:m,0),add=(x,y,z)=>o.push([x,y,z]);let x=p.x,z=p.z;
 // 개찰구 한 줄을 골라 옆으로 맞춘 뒤 곧게 지난다. d는 지나가는 쪽(1 밖으로, -1 안으로)
 const gate=(s,d)=>{const l=near(z),e=GATE-d*1.6,q=d>0?Math.min(1e3,Math.max(Math.abs(x),e)):Math.min(Math.abs(x),e);if(d>0?Math.abs(x)<GATE+.8:Math.abs(x)>GATE-.8){if(Math.abs(z-l)>.12||d<0&&Math.abs(x)>e||d>0&&Math.abs(x)<e)add(s*q,0,l);add(s*(GATE+d*1.6),0,l)}x=s*(GATE+d*1.6);z=l},
  // 계단 구멍 옆 통로로 돌아간다
  aisle=t=>{if(sg(x-(a+b)/2)===sg(t-(a+b)/2)&&Math.abs(x)>=6.4)return;const s=sg(z);if(x>7.2||x<-6.9||Math.abs(z)<w+.4)add(x>0?7.4:-7.1,0,s*A);add(t,0,s*A);x=t;z=s*A};
 const f=sg(to.x);
 if(to.up){if(deep){if(p.x<6.4&&Math.abs(p.z)>=w)add(7,DOWN,sg(p.z)*3.2);if(Math.abs(p.z)>1.7)add(6.4,DOWN,0)}if(deep||on){add(-6.6,0,0);x=-6.6;z=to.z}if(sg(x)!==f&&Math.abs(x)>GATE-.8)gate(sg(x),-1);if(Math.abs(x)<GATE+.8){if(f>0&&x<7.4||f<0&&x>-7.1){z=z||to.z;aisle(f>0?7.4:-7.1)}z=Math.max(-A,Math.min(A,Math.abs(x)>GATE-1.7?z:to.z));gate(f,1)}const t=to.z*.72;if(Math.abs(p.z)<Math.abs(t)||Math.abs(p.x-to.x)>1)add(to.x,0,t);add(to.x,0,to.z)}
 else{const s=sg(to.z);if(!deep){if(!on){if(Math.abs(x)>GATE-.8)gate(sg(x),-1);if(x>a+.01)aisle(-7.1);if(x<-6.3||x>a||Math.abs(z)>1.7)add(-6.6,0,0)}add(6.4,DOWN,0);if(to.x<6)add(7,DOWN,s*3.3)}else if(sg(p.z)!==s&&p.x<6)add(7,DOWN,sg(p.z)*3.3),add(7,DOWN,s*3.3);else if(to.x<6&&p.x>=b&&s*p.z<w+.5)add(Math.max(6.4,p.x),DOWN,s*3.3);if(Math.abs(p.x-to.x)>1)add(to.x,DOWN,s*3.3);add(to.x,DOWN,to.z)}
 return o}
export const main=n=>linesOf(n)[0];
