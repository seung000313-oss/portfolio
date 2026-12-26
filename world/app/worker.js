/* 타일 하나를 화면용 형상으로 바꾼다. 화면(main)과 따로 돌아서 걷는 동안 끊기지 않는다. */
import earcut from '../lib/earcut.js';
import {grid,gunzip} from './geo.js';
import {CIVIC} from '../core/civic.mjs';
const HP=[...Object.values(CIVIC).flat().map(c=>[...c.at,Math.min(c.w/2+1,13)]),[11344,-1710,27]]; // 병원과 경찰서 정면, 실제 간판을 단 상아프라자2에는 무늬 간판을 달지 않는다
let M,H,base,cross=null,rail=[],skip=[],zone=[],FZ=false;
const cwOf=st=>ST[st][1],APT=0,SIDE=1,ROOFG=14,ROOFC=15;
// 겉모습별 [외벽 후보, 한 칸 폭, 층고, 1층 재질(-1 없음)]
const ST=[[[0],4.4,2.85,-1],[[2,3,2],4.0,2.9,13],[[4,3,4,2],4.2,3.0,-1],[[5,7,5,3],4.4,3.45,12],[[6],3.2,3.9,12],[[7,5],4.2,3.7,12],[[8],7.2,3.5,-1],[[9],7,6,-1],[[10],6,3.2,-1],[[3,11],4.2,3.6,-1],[[9],7,6,-1],[[11],3.8,3.8,-1]];
self.onmessage=async e=>{const m=e.data;
 if(m.init){base=m.base;cross=m.cross;rail=[];if(m.rail){let x=0,z=0;for(let i=0;i<m.rail.length;i+=3){x+=m.rail[i];z+=m.rail[i+2];rail.push([x/10,z/10])}}M=m.meta;skip=m.skip||[];zone=m.fine||[];H=grid(M,m.h,m.w);return}
 try{const buf=await gunzip(await(await fetch(`${base}t/${m.k}.bin`)).arrayBuffer());const o=build(m.k,buf,m.wood);self.postMessage(o.msg,o.tr)}catch(err){self.postMessage({k:m.k,err:String(err)})}
};
function read(buf){const n=new DataView(buf).getUint32(0,true),j=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,4,n))),o=4+n,T={u1:Uint8Array,u2:Uint16Array,i2:Int16Array},A={};
 for(const k in j.d){const[t,p,c]=j.d[k];A[k]=new T[t](buf,o+p,c)}return[j,A]}
class Buf{constructor(n,T=Float32Array){this.a=new T(n);this.n=0}
 push(...v){if(this.n+v.length>this.a.length){const b=new this.a.constructor(this.a.length*2);b.set(this.a);this.a=b}for(let i=0;i<v.length;i++)this.a[this.n++]=v[i]}
 get out(){return this.a.slice(0,this.n)}}
function build(k,buf,woodDensity){
 const[j,A]=read(buf),[tx,ty]=k.split('_').map(Number),ox=tx*1000-M.nx*500+500,oy=M.ny*500-ty*1000-500;
 const Z=zone.filter(s=>Math.abs(s[0]-ox)<500+s[2]&&Math.abs(s[1]+oy)<500+s[2]);// 더 세밀하게 짓는 구역
 const hz=(x,y)=>H.at(x+ox,-(y+oy)),tr=[],msg={k,ox,oz:-oy,names:j.names,bn:j.bn};
 const add=(n,o)=>{const r={};for(const a in o){const v=o[a] instanceof Buf?o[a].out:o[a];r[a]=v;tr.push(v.buffer)}msg[n]=r};
 // ── 지면
 {const n=51,P=new Float32Array(n*n*3),Q=new Float32Array(n*n*3),I=new Uint16Array(2500*6);let q=0,c=0;const WP=new Buf(300),WI=new Buf(300,Uint16Array);const idx=new Map;
  for(let i=0;i<n;i++)for(let g=0;g<n;g++){const x=g*20-500,y=500-i*20,gx=tx*50+g,gy=ty*50+i,s=H.g(gx,gy);P[q]=x;P[q+1]=s;P[q+2]=-y;const nx=H.g(gx-1,gy)-H.g(gx+1,gy),nz=H.g(gx,gy-1)-H.g(gx,gy+1),l=Math.hypot(nx,40,nz);Q[q]=nx/l;Q[q+1]=40/l;Q[q+2]=nz/l;q+=3}
  for(let i=0;i<50;i++)for(let g=0;g<50;g++){const a=i*n+g,b=a+1,d=a+n,f=d+1;I.set([a,d,b,b,d,f],c);c+=6;const gx=tx*50+g,gy=ty*50+i,w=[[0,0],[1,0],[0,1],[1,1]].map(([p,r])=>H.w(gx+p,gy+r));
   if(w.every(v=>v>-49)&&Math.min(...[[0,0],[1,0],[0,1],[1,1]].map(([p,r])=>H.g(gx+p,gy+r)-H.w(gx+p,gy+r)))<0){const id=[[0,0],[1,0],[0,1],[1,1]].map(([p,r],z)=>{const kk=(i+r)*n+g+p;if(!idx.has(kk)){idx.set(kk,WP.n/3);WP.push((g+p)*20-500,w[z],(i+r)*20-500)}return idx.get(kk)});WI.push(id[0],id[2],id[1],id[1],id[2],id[3])}}
  add('ter',{p:P,n:Q,i:I});if(WI.n)add('wat',{p:WP,i:WI});const G=A.g.slice();msg.g=G;tr.push(G.buffer)}
 // ── 건물
 const P=new Buf(90000),N=new Buf(90000,Int8Array),U=new Buf(60000),L=new Buf(90000,Uint8Array),I=new Buf(90000,Uint32Array),seg=new Buf(40000);
 const quad=(x0,y0,x1,y1,b,t,nx,ny,u0,u1,v0,v1,la,sd,ti)=>{const n=P.n/3;P.push(x0,b,-y0,x1,b,-y1,x1,t,-y1,x0,t,-y0);for(let i=0;i<4;i++){N.push(nx*127,0,-ny*127);L.push(la,sd,ti)}U.push(u0,v0,u1,v0,u1,v1,u0,v1);I.push(n,n+1,n+2,n,n+2,n+3)};
 const box=(cx,cy,w,d,a,b,t,la,sd,ti,rl=ROOFC)=>{const c=Math.cos(a),s=Math.sin(a),q=[[-w,-d],[w,-d],[w,d],[-w,d]].map(([p,r])=>[cx+(p*c-r*s)/2,cy+(p*s+r*c)/2]);for(let i=0;i<4;i++){const A0=q[i],B=q[(i+1)%4],l=Math.hypot(B[0]-A0[0],B[1]-A0[1]);quad(...A0,...B,b,t,(B[1]-A0[1])/l,-(B[0]-A0[0])/l,0,.12,(t-b)/3,0,la,sd,ti)}const n=P.n/3;q.forEach(v=>{P.push(v[0],t,-v[1]);N.push(0,127,0);U.push(v[0]/6,v[1]/6);L.push(rl,sd,ti)});I.push(n,n+1,n+2,n,n+2,n+3)};
 // 가까이서만 그리는 입체 부재: 난간 턱, 층 띠, 창살, 실외기, 배관. 125m 칸마다 모은다
 const DT=Array.from({length:64},()=>[]),det=(x,y,z,a,L,h,d,k)=>{const q=v=>Math.max(0,Math.min(7,Math.floor((v+500)/125)));DT[q(z)*8+q(x)].push(x,y,z,a,L,h,d,k)};
 let ri=0,vi=0;const nb=A.bS.length,labels=[];
 for(let b=0;b<nb;b++){const st=A.bS[b],sd=A.bR[b],bs=A.bB[b]/10,mn=A.bM[b]/10,S=ST[st];const rings=[];for(let r=0;r<A.bN[b];r++){const n=A.bL[ri++],q=[];for(let i=0;i<n;i++,vi++)q.push(A.bX[vi]/20,A.bY[vi]/20);rings.push(q)}
  // 강에 떠 있는 건물은 높이 자료가 없으면 고층으로 잡히므로 두 층까지만 세운다
  let h=A.bH[b]/10;const wq=rings[0],wn=wq.length/2,wet=i=>{const x=wq[i*2]+ox,z=-(wq[i*2+1]+oy);return H.water(x,z)-H.at(x,z)>1};if(h>7.5&&wet(0)&&wet(wn>>1))h=7.2;
  const R=rings[0],n=R.length/2;let ar=0,mx=0,my=0;for(let i=0;i<n;i++){const a=i*2,c=(i*2+2)%(n*2);ar+=R[a]*R[c+1]-R[c]*R[a+1];mx+=R[a];my+=R[a+1]}ar=Math.abs(ar/2);mx/=n;my/=n;
  const cut=skip.find(s=>Math.hypot(mx+ox-s[0],-(my+oy)-s[1])<s[2]);if(cut?.[3])h=cut[3];const top=bs+h;
  const la=S[0][sd%S[0].length],cw=S[1],fh=S[2],ti=(sd*7)&255,gfl=S[3],low=mn>0?bs+mn:bs-2.5;let longest=0,ld=0;
  for(let i=0;i<n;i++){const a=i*2,c=(i*2+2)%(n*2),l=Math.hypot(R[c]-R[a],R[c+1]-R[a+1]);if(l>longest){longest=l;ld=Math.atan2(R[c+1]-R[a+1],R[c]-R[a])}}
  if(cut&&!cut[3])continue;
  FZ=Z.some(s=>Math.hypot(mx+ox-s[0],-(my+oy)-s[1])<s[2]);
  if(st===10){roof(R,rings,top,ROOFC,sd,ti,ar);roof(R,rings,top-.4,ROOFC,sd,ti,ar);for(let i=0;i<n;i+=Math.max(1,n>>2))box(R[i*2]*.94+mx*.06,R[i*2+1]*.94+my*.06,.25,.25,0,bs-1,top-.3,SIDE,sd,ti);continue}
  const hip=n===4&&st===2&&sd<120&&ar<260,par=(st===7||st===8||hip||mn>0)?0:st===0?1.2:.95;
  for(const q of rings){const m=q.length/2;for(let i=0;i<m;i++){const x0=q[i*2],y0=q[i*2+1],x1=q[(i*2+2)%(m*2)],y1=q[(i*2+3)%(m*2)],dx=x1-x0,dy=y1-y0,l=Math.hypot(dx,dy);if(l<.05)continue;const nx=dy/l,ny=-dx/l;if(mn<3)seg.push(x0,y0,x1,y1);
    let w=la,rows=Math.max(1,Math.round((top-bs-par)/fh)),f=(top-par-bs)/rows;
    if(st===0){let an=Math.abs(Math.atan2(dy,dx)-ld)%Math.PI;an=Math.min(an,Math.PI-an);if(an>.5||l<9)w=SIDE;else if(ny>.35&&sd>90)w=5}
    const small=l<cw*.5,u=w===SIDE?l/6:small?Math.min(.12,l/cw):Math.max(1,Math.round(l/cw)),vv=w===SIDE?(top-bs)/6:0;
    const g=gfl>=0&&mn===0&&rows>1&&!small&&(st!==1||(l>7&&sd%3!==0)),gt=g?bs+Math.min(f,3.9):low;
    if(par)quad(x0,y0,x1,y1,top-par,top,nx,ny,0,small?.02:.1,.15,0,SIDE,sd,w===2?200:ti);
    if(g){quad(x0,y0,x1,y1,gt,top-par,nx,ny,0,u,rows-(gt-bs)/f,0,w,sd,ti);quad(x0,y0,x1,y1,low,gt,nx,ny,0,Math.max(1,Math.round(l/4.6)),(gt-low)/(gt-bs),0,gfl,sd,ti)}
    else quad(x0,y0,x1,y1,low,top-par,nx,ny,0,u,w===SIDE?vv:(top-par-low)/f,0,w,sd,ti);
    if(mn===0&&q===R&&l>.9)trim(st,w,(x0+x1)/2,(y0+y1)/2,dx/l,dy/l,l,bs,top,par,rows,f,g?gt:0,u,sd+i*7)}}
  if(hip){hipRoof(R,top,sd,ti)}
  else roof(R,rings,top-par,st===7?9:st===8?10:(st===1||st===3||st===2)&&sd%5<3?ROOFG:ROOFC,sd,ti,ar);
  if(!hip&&mn===0&&ar>60&&[0,1,3,4,5,11].includes(st)&&inside(R,mx,my)){const z=Math.sqrt(ar),w=Math.min(z*.35,7);box(mx,my,w,Math.min(z*.3,5),ld,top-par-.1,top+(st===0?3.2:2.1),SIDE,sd,ti);
   if(z>14){const c=Math.cos(ld),s=Math.sin(ld),d=z*.3;if(inside(R,mx+c*d,my+s*d))box(mx+c*d,my+s*d,2.4,2.2,ld,top-par,top+.9,SIDE,sd,st===1?7:ti)}
   if(FZ&&mn===0)tops(R,mx,my,z,ld,top-par,sd,ti,st)}
  if(st===0&&mn===0&&h>=14){const E=[];for(let i=0;i<n;i++){const a=i*2,c=(i*2+2)%(n*2),dx=R[c]-R[a],dy=R[c+1]-R[a+1],l=Math.hypot(dx,dy);let an=Math.abs(Math.atan2(dy,dx)-ld)%Math.PI;an=Math.min(an,Math.PI-an);if(l>6.5&&an>.6)E.push([l,(R[a]+R[c])/2,-(R[a+1]+R[c+1])/2,Math.atan2(-dx,dy)])}E.sort((p,q)=>q[0]-p[0]);const F=[];for(const e of E)if(F.length<2&&F.every(q=>Math.cos(q[3]-e[3])<.3)){F.push(e);const w=Math.min(e[0]*.86,13);labels.push({x:e[1],y:top-10,z:e[2],a:e[3],w,h:w*.42,t:'',apt:1})}}
  const nm=j.bn[b];if(nm&&st===0){const t=/(\d{2,4})\s*동?$/.exec(nm);if(t)for(let i=0;i<n;i++){const a=i*2,c=(i*2+2)%(n*2),dx=R[c]-R[a],dy=R[c+1]-R[a+1],l=Math.hypot(dx,dy);let an=Math.abs(Math.atan2(dy,dx)-ld)%Math.PI;an=Math.min(an,Math.PI-an);if(l>7&&l<22&&an>.6)labels.push({x:(R[a]+R[c])/2,y:top-6.5,z:-(R[a+1]+R[c+1])/2,a:Math.atan2(-dx,dy),w:5,h:2.6,t:t[1]})}}}
 function trim(st,w,x,y,c,s,l,b,t,par,rows,f,gt,u,sd){const a=Math.atan2(s,c),y1=t-par,h=y1-b,put=(o,yy,L,hh,d,k)=>k===9&&HP.some(q=>Math.hypot(x+c*o+ox-q[0],-(y+s*o+oy)-q[1])<q[2])||det(x+c*o,yy,-(y+s*o),a,L,hh,d,k),R=j=>((sd*37+j*101+j*j*7)%97)/97;
  if(FZ&&gt&&l>3){const n=Math.max(1,Math.round(l/4.6));put(0,gt-.42,l-.12,.13,.95,7);put(0,gt+.02,l+.1,.2,.3,1);for(let i=0;i<=n;i++)put(-l/2+l*i/n,b-.2,.36,gt-b+.2,.26,1);if(l>6)for(let i=0;i<Math.min(3,l/7);i++)if(R(i+3)<.7)put(-l/2+.5+i*(l-1)/Math.max(1,Math.min(3,l/7)-1||1),gt+.7+R(i)*1.2,.17,1.5+R(i+7)*1.6,.85,9)}
  // 주택과 빌라: 처마 달린 현관문, 디딤판, 우편함, 창 아래 물끊기
  if(FZ&&!gt&&(st===1||st===2)&&l>4.5&&R(1)<.62){const o=(R(2)-.5)*(l-2.6);put(o,b-.1,1.36,2.5,.12,1);put(o,b+.12,1.06,2.12,.17,6);put(o+.38,b+1.05,.05,.3,.22,7);put(o,b+2.52,1.9,.13,1.05,0);put(o,b-.12,1.7,.24,.9,2);put(o,b-.2,2,.2,1.25,1);put(o+(R(4)<.5?1.02:-1.02),b+1.2,.42,.46,.16,8)}
  if(par)put(0,t-.1,l+.34,.2,.36,1);if(!gt)put(0,b-2,l+.12,2.65,.10,2);if(l<2)return;
  if(st===0){if(w===SIDE)return;for(let j=1;j<rows;j++)put(0,y1-j*f-.09,l-.06,.18,.52,0);const n=Math.max(1,Math.round(u/2));for(let i=0;i<=n;i++)put(-l/2+l*i/n,b,.2,h,.5,0);return}
  const lo=gt?gt+1.1:b+f*.6,fl=(k,hh,d)=>{for(let j=1;j<rows;j++){const yy=y1-j*f;if(yy>lo)put(0,yy-hh/2,l+.02,hh,d,k)}},up=(k,L,d,e=1)=>{for(let i=0;i<=u;i+=e)put(-l/2+l*i/u,gt||b,L,y1-(gt||b),d,k)};
  if(FZ&&(st===1||st===2||st===9)&&w!==SIDE)for(let j=0;j<Math.min(rows,4);j++){const yy=y1-(j+1)*f;if(yy>lo-.4)put(0,yy+f*.27,l-.3,.07,.17,1)}
  if(st===4){fl(6,.14,.10);up(6,.09,.20)}else if(st===3||st===5){fl(st===3?7:0,.24,.16);up(st===3?7:0,st===3?.12:.3,.24,2)}
  else if(st===1||st===2||st===9||st===11){fl(0,.16,.11);if(FZ&&l>cwOf(st)*.9)for(let i=0;i<=u;i++)put(-l/2+l*i/u,lo-.6,.2,y1-lo+.6,.13,i%2?0:1);put(l/2-.22,b,.11,h+par*.5,.13,8);for(let j=0;j<rows;j++){const yy=y1-(j+1)*f;if(yy<lo-.3)break;for(let i=0;i<u;i++){const o=-l/2+l*(i+.5)/u;if(R(j*9+i)<(FZ?.26:.16))put(o+l/u*.26,yy+.28,.86,.66,.36,4)}}}}
 // 옥상 윤곽: 물탱크, 실외기 줄, 안테나. 멀리서도 남도록 외벽과 같은 덩어리에 넣는다
 function tops(R,mx,my,z,ld,y,sd,ti,st){const c=Math.cos(ld),s=Math.sin(ld),at=(u,v)=>[mx+c*u-s*v,my+s*u+c*v],r=j=>((sd*53+j*89)%101)/101,put=(u,v,w,d,b,t)=>{const p=at(u,v);if([[-w/2,-d/2],[w/2,-d/2],[w/2,d/2],[-w/2,d/2]].every(([a,e])=>inside(R,...at(u+a,v+e)))){box(...p,w,d,ld,b,t,SIDE,sd,ti);return true}return false};
  if(st!==0){const w=Math.min(z*.35,7);put(-w*.1,0,Math.min(2.2,w*.5),Math.min(2,w*.45),y+2,y+3.7);for(let i=0;i<3;i++)if(r(i)<.75)put(-z*.3+i*1.7,-z*.27,1.3,1,y,y+1.25);if(z>11)put(z*.27,z*.24,2.1,1.6,y,y+1.9);if(sd%3===0)put(w*.3,w*.2,.14,.14,y+2,y+6.5+r(5)*2.5)}
  else{const w=Math.min(z*.5,11);put(0,0,w,Math.min(z*.22,4.6),y+3.1,y+5.6);for(const e of[-1,1])put(e*z*.42,0,3.2,3,y,y+2.9);put(0,0,.2,.2,y+5.5,y+11)}}
 function inside(q,x,y){let c=false;for(let i=0,n=q.length,k=n-2;i<n;k=i,i+=2)if((q[i+1]>y)!==(q[k+1]>y)&&x<(q[k]-q[i])*(y-q[i+1])/(q[k+1]-q[i+1])+q[i])c=!c;return c}
 function roof(R,rings,y,la,sd,ti){const f=[],hl=[];rings.forEach((r,i)=>{if(i)hl.push(f.length/2);f.push(...r)});const t=earcut(f,hl.length?hl:null,2),n=P.n/3;for(let i=0;i<f.length;i+=2){P.push(f[i],y,-f[i+1]);N.push(0,127,0);U.push(f[i]/6,f[i+1]/6);L.push(la,sd,ti)}for(let i=0;i<t.length;i+=3){const a=t[i]*2,b=t[i+1]*2,c=t[i+2]*2,o=(f[b]-f[a])*(f[c+1]-f[a+1])-(f[c]-f[a])*(f[b+1]-f[a+1]);o>0?I.push(n+t[i],n+t[i+1],n+t[i+2]):I.push(n+t[i],n+t[i+2],n+t[i+1])}}
 function hipRoof(R,y,sd,ti){let q=[0,1,2,3].map(i=>[R[i*2],R[i*2+1]]);const d=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);if(d(q[0],q[1])<d(q[1],q[2]))q=[q[1],q[2],q[3],q[0]];const w=d(q[1],q[2]),l=d(q[0],q[1]),mid=(a,b)=>[(a[0]+b[0])/2,(a[1]+b[1])/2],a=mid(q[0],q[3]),b=mid(q[1],q[2]),t=Math.min(.45,w*.5/l),r0=[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t],r1=[b[0]+(a[0]-b[0])*t,b[1]+(a[1]-b[1])*t],hh=w*.28,c=sd%4;
  const face=(...v)=>{const n=P.n/3,[A0,B,C]=v,ux=B[0]-A0[0],uy=B[2]-A0[2],uz=-(B[1]-A0[1]),vx=C[0]-A0[0],vy=C[2]-A0[2],vz=-(C[1]-A0[1]);let nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx,ll=Math.hypot(nx,ny,nz)||1;v.forEach(p=>{P.push(p[0],p[2],-p[1]);N.push(nx/ll*127,ny/ll*127,nz/ll*127);U.push(p[0]/3,p[1]/3);L.push(9,sd,[1,2,3,4][c])});for(let i=2;i<v.length;i++)I.push(n,n+i-1,n+i)};
  const z=p=>[...p,y],t0=[...r0,y+hh],t1=[...r1,y+hh];face(z(q[0]),z(q[1]),t1,t0);face(z(q[2]),z(q[3]),t0,t1);face(z(q[1]),z(q[2]),t1);face(z(q[3]),z(q[0]),t0)}
 if(I.n){const B=Array.from({length:16},()=>new Buf(6000,Uint32Array)),q=v=>Math.max(0,Math.min(3,Math.floor((v+500)/250)));for(let i=0;i<I.n;i+=3){const a=I.a[i]*3;B[q(P.a[a+2])*4+q(P.a[a])].push(I.a[i],I.a[i+1],I.a[i+2])}add('bld',{p:P,n:N,u:U,l:L});msg.bld.parts=B.filter(b=>b.n).map(b=>{const o=b.out;tr.push(o.buffer);return o})}
 {const o=[];DT.forEach((a,i)=>{if(!a.length)return;const f=new Float32Array(a);tr.push(f.buffer);o.push([i,f])});msg.det=o}
 {const ao=new Uint8Array(250000),s=seg.a;for(let e=0;e<seg.n;e+=4){const dx=s[e+2]-s[e],dy=s[e+3]-s[e+1],l=Math.hypot(dx,dy),n=Math.max(1,l/1.8|0);for(let i=0;i<=n;i++){const x=(s[e]+dx*i/n+500)/2,y=(500-s[e+1]-dy*i/n)/2,xi=x|0,yi=y|0;for(let g=-2;g<=2;g++)for(let h=-2;h<=2;h++){const X=xi+h,Y=yi+g;if(X<0||Y<0||X>499||Y>499)continue;const v=255*(1-Math.hypot(X+.5-x,Y+.5-y)/2.7),k=Y*500+X;if(v>ao[k])ao[k]=v}}}msg.ao=ao;tr.push(ao.buffer)}msg.labels=labels;
 // ── 도로: 아래 등급부터 차례로 덧그린다
 const rp=new Buf(60000),ru=new Buf(40000),rk=new Buf(40000,Uint8Array),rx=new Buf(60000,Uint32Array),dp=new Buf(9000),du=new Buf(6000),dk=new Buf(6000,Uint8Array),dx_=new Buf(9000,Uint32Array),sp=new Buf(9000),sn=new Buf(9000,Int8Array),sx=new Buf(9000,Uint32Array),dseg=new Buf(3000),paths=[];
 const roads=[];let ro=0;for(let r=0;r<A.rC.length;r++){const n=A.rL[r],q=[];for(let i=0;i<n;i++)q.push([A.rX[ro+i]/20,A.rY[ro+i]/20,A.rZ[ro+i]/20]);ro+=n;roads.push({c:A.rC[r],f:A.rF[r],w:Math.max(1.4,A.rW[r]/5),n:A.rN[r],q})}
 const dirs=q=>q.map((p,i)=>{const a=q[Math.max(0,i-1)],b=q[Math.min(q.length-1,i+1)];let x=b[0]-a[0],y=b[1]-a[1],l=Math.hypot(x,y)||1;return[x/l,y/l]});
 const ribbon=(q,w,kind,fl,ext,deck,jd)=>{const D=dirs(q),[p,u,kk,ix]=deck?[dp,du,dk,dx_]:[rp,ru,rk,rx];let v=0;q=q.map(a=>a.slice());if(ext){const m=q.length-1;q[0][0]-=D[0][0]*ext;q[0][1]-=D[0][1]*ext;q[m][0]+=D[m][0]*ext;q[m][1]+=D[m][1]*ext}
  for(let i=0;i<q.length;i++){if(i)v+=Math.hypot(q[i][0]-q[i-1][0],q[i][1]-q[i-1][1]);const n=p.n/3;for(const s of[-1,0,1]){const x=q[i][0]+D[i][1]*s*w/2,y=q[i][1]-D[i][0]*s*w/2;p.push(x,deck?q[i][2]+(16-kind)*.012:hz(x,y)+.03,-y);u.push(s*w/2,v);kk.push(kind,fl,Math.min(255,w*5),jd?Math.max(0,Math.min(255,jd[i]*8)):255)}if(i)ix.push(n-3,n-2,n+1,n-3,n+1,n, n-2,n-1,n+2,n-2,n+2,n+1)}};
 const flat=roads.filter(r=>!(r.f&2));
 // 교차로에서는 차선을 지운다: 다른 길과 만나는 점까지의 거리를 정점에 넣는다
 {const key=p=>Math.round(p[0]*2)*4001+Math.round(p[1]*2),nd=new Map;roads.forEach((r,i)=>{if(r.c<9)for(const p of r.q){const k=key(p);let a=nd.get(k);if(!a)nd.set(k,a=[]);a.push(i)}});
 roads.forEach((r,i)=>{if(r.c>8)return;const v=[0];for(let j=1;j<r.q.length;j++)v.push(v[j-1]+Math.hypot(r.q[j][0]-r.q[j-1][0],r.q[j][1]-r.q[j-1][1]));const J=[];r.q.forEach((p,j)=>{const a=nd.get(key(p));let w=0;for(const o of a)if(o!==i&&roads[o].c<=r.c+(r.c<5?1:3)&&!(j===0&&roads[o].c===r.c&&a.length===2)&&!(j===r.q.length-1&&roads[o].c===r.c&&a.length===2))w=Math.max(w,roads[o].w/2+(r.c<5?3:1));if(w)J.push([v[j],w])});r.jd=v.map(x=>J.reduce((m,[y,w])=>Math.min(m,Math.abs(x-y)-w),32))})}
 for(const r of flat)if(r.c>=2&&r.c<=4||r.c===5&&r.w>8)ribbon(r.q,r.w+(r.c<4?7:5),20,0,1);
 for(const r of flat){ribbon(r.q,r.w,r.c,r.f&1,r.c<=8?Math.min(3,r.w*.3):.3,false,r.jd)}
 for(let i=0;i<A.pT.length;i++)if(A.pT[i]===0){const x=A.pX[i]/20,y=A.pY[i]/20,a=A.pA[i]/1000,w=A.pW[i]/5,c=Math.cos(a),s=Math.sin(a);ribbon([[x+s*w/2,y-c*w/2],[x,y],[x-s*w/2,y+c*w/2]],4,21,0,0)}
 if(cross)for(let i=0;i<cross.length;i+=8){if(!cross[i+7])continue;const x0=cross[i]/10-ox,y0=-cross[i+1]/10-oy,x1=cross[i+2]/10-ox,y1=-cross[i+3]/10-oy,mx=(x0+x1)/2,my=(y0+y1)/2;if(mx<-500||mx>=500||my<-500||my>=500)continue;const l=Math.hypot(x1-x0,y1-y0)||1,e=1/l;ribbon([[x0+(x1-x0)*e,y0+(y1-y0)*e],[mx,my],[x1-(x1-x0)*e,y1-(y1-y0)*e]],4,21,0,0)}
 // 수상 열차가 지나는 자리에는 교각을 세우지 않는다
 const lane=rail.filter(p=>Math.abs(p[0]-ox)<540&&Math.abs(p[1]+oy)<540);
 for(const r of roads)if(r.f&2){ribbon(r.q,r.w,r.c,r.f&1,0,true,r.jd);side(r)}
 function side(r){const D=dirs(r.q),th=r.c<=5||r.c>14?1.5:.6;const face=(a,b,z0,z1,D0,D1,s,o0,o1,nx,ny)=>{const n=sp.n/3;sp.push(a[0]+D0[1]*o0*s,a[2]+z0,-(a[1]-D0[0]*o0*s),b[0]+D1[1]*o0*s,b[2]+z0,-(b[1]-D1[0]*o0*s),b[0]+D1[1]*o1*s,b[2]+z1,-(b[1]-D1[0]*o1*s),a[0]+D0[1]*o1*s,a[2]+z1,-(a[1]-D0[0]*o1*s));for(let i=0;i<4;i++)sn.push(nx*127,ny?127*ny:0,0);const q=(D0[0]);for(let i=0;i<4;i++){const k=n*3+i*3;if(!ny){sn.a[k]=D0[1]*s*127*nx;sn.a[k+2]=D0[0]*s*127*nx}}sx.push(n,n+1,n+2,n,n+2,n+3)};
  let run=18;for(let i=1;i<r.q.length;i++){const a=r.q[i-1],b=r.q[i],w=r.w/2;dseg.push(a[0],a[1],a[2],b[0],b[1],b[2],w);for(const s of[-1,1]){face(a,b,-th,.75,D[i-1],D[i],s,w+.25,w+.25,1,0);face(a,b,0,.75,D[i-1],D[i],s,w,w,-1,0);face(a,b,.75,.75,D[i-1],D[i],s,w,w+.25,0,1)}
   {const n=sp.n/3,D0=D[i-1],D1=D[i];for(const[p,d]of[[a,D0],[b,D1]])for(const s of[-1,1])sp.push(p[0]+d[1]*w*s,p[2]-th,-(p[1]-d[0]*w*s));for(let z=0;z<4;z++)sn.push(0,-127,0);sx.push(n,n+2,n+1,n+1,n+2,n+3)}
   const l=Math.hypot(b[0]-a[0],b[1]-a[1]);run+=l;if(run>34&&r.c<17&&!lane.some(p=>Math.hypot(p[0]-ox-b[0],p[1]+oy+b[1])<w*.9+8)){const g=hz(b[0],b[1]);if(b[2]-g>4){run=0;const c=D[i][0],s=D[i][1],pw=Math.min(w*1.3,7),y1=b[2]-th,y0=g-4;for(const[ww,dd,q0,q1]of[[1.6,pw,y0,y1-1.3],[2,w*1.9,y1-1.3,y1]]){const q=[[-ww/2,-dd/2],[ww/2,-dd/2],[ww/2,dd/2],[-ww/2,dd/2]].map(([p,e])=>[b[0]+p*c-e*s,b[1]+p*s+e*c]);for(let z=0;z<4;z++){const A0=q[z],B=q[(z+1)%4],L2=Math.hypot(B[0]-A0[0],B[1]-A0[1]),n=sp.n/3;sp.push(A0[0],q0,-A0[1],B[0],q0,-B[1],B[0],q1,-B[1],A0[0],q1,-A0[1]);for(let y=0;y<4;y++)sn.push((B[1]-A0[1])/L2*127,0,(B[0]-A0[0])/L2*127);sx.push(n,n+1,n+2,n,n+2,n+3)}}}}}}
 if(rx.n)add('road',{p:rp,u:ru,k:rk,i:rx});if(dx_.n){add('deck',{p:dp,u:du,k:dk,i:dx_});add('dside',{p:sp,n:sn,i:sx})}
 // 이동 경로(차, 보행자)와 도로명
 for(const r of roads){if(r.c>12&&r.c<15||r.c>14)continue;const q=new Float32Array(r.q.length*3);r.q.forEach((p,i)=>{q[i*3]=p[0];q[i*3+1]=r.f&2?p[2]:hz(p[0],p[1]);q[i*3+2]=-p[1]});paths.push({c:r.c,o:r.f&1,b:r.f&2,w:r.w,n:r.n,q})}msg.paths=paths;msg.rails=roads.filter(r=>r.c===15).map(r=>{const q=new Float32Array(r.q.length*3);r.q.forEach((p,i)=>{q[i*3]=p[0];q[i*3+1]=r.f&2?p[2]:hz(p[0],p[1]);q[i*3+2]=-p[1]});return q});
 // ── 충돌 격자(20m)
 const csr=(buf,step,ex)=>{const s=buf.out,m=s.length/step,cells=Array.from({length:2704},()=>[]);for(let i=0;i<m;i++){const a=i*step,x0=Math.min(s[a],s[a+ex])-(step===7?s[a+6]:0),x1=Math.max(s[a],s[a+ex])+(step===7?s[a+6]:0),y0=Math.min(s[a+1],s[a+ex+1])-(step===7?s[a+6]:0),y1=Math.max(s[a+1],s[a+ex+1])+(step===7?s[a+6]:0);const c=v=>Math.max(0,Math.min(51,Math.floor((v+520)/20)));for(let g=c(x0);g<=c(x1);g++)for(let h=c(y0);h<=c(y1);h++)cells[h*52+g].push(i)}const st=new Uint32Array(2705),id=[];cells.forEach((c,i)=>{st[i]=id.length;id.push(...c)});st[2704]=id.length;return{s,st,id:new Uint32Array(id)}};
 msg.col=csr(seg,4,2);msg.dcol=csr(dseg,7,3);
 // ── 나무: 지도에 있는 나무 + 숲은 지면 종류를 따라 채운다
 const T=new Buf(4000);for(let i=0;i<A.tX.length;i++){const x=A.tX[i]/20,y=A.tY[i]/20;T.push(x,hz(x,y)-.1,-y,A.tT[i],A.tS[i]/100)}
 {let s=(tx*7919+ty*104729)>>>0;const rnd=()=>((s=Math.imul(s^s>>>15,2246822519)+0x9e3779b9>>>0)/4294967296),st=woodDensity;for(let y=0;y<1000;y+=st)for(let x=0;x<1000;x+=st){const X=x+rnd()*st,Y=y+rnd()*st,g=A.g[Math.min(499,Y>>1)*500+Math.min(499,X>>1)],r=rnd();if(g===2||g===1&&r<.05){const h=hz(X-500,500-Y);T.push(X-500,h-.3,Y-500,g===2?(r<.42?2:r<.85?0:1):r<.02?2:0,g===2?.8+rnd()*.7:.6+rnd()*.6)}}}
 // 찻길과 다리 위에 걸리는 나무는 뺀다. 줄기가 길 가장자리에서 0.5m 안이면 걸린 것으로 본다
 {const g=new Map,cl=(x,y)=>(Math.floor(x/20)+40)*200+Math.floor(y/20)+40;for(const r of roads){if(r.c>8)continue;for(let i=1;i<r.q.length;i++){const a=r.q[i-1],b=r.q[i],l=Math.hypot(b[0]-a[0],b[1]-a[1]),s=[a,b,r.w/2+.5,r.f&2],R=Math.ceil((r.w/2+.5)/20);let was=-1;for(let u=0;u<=l+9;u+=9){const f=Math.min(1,u/(l||1)),x=a[0]+(b[0]-a[0])*f,y=a[1]+(b[1]-a[1])*f,k0=cl(x,y);if(k0===was)continue;was=k0;for(let p=-R;p<=R;p++)for(let q=-R;q<=R;q++){const k=cl(x+p*20,y+q*20);let o=g.get(k);if(!o)g.set(k,o=[]);if(o.at(-1)!==s)o.push(s)}}}}
 const o=T.out;let n=0;for(let i=0;i<o.length;i+=5){const x=o[i],y=-o[i+2];let hit=false;for(const[a,b,w,br]of g.get(cl(x,y))||[]){const dx=b[0]-a[0],dy=b[1]-a[1],u=Math.max(0,Math.min(1,((x-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy||1)));if(Math.hypot(x-a[0]-dx*u,y-a[1]-dy*u)<w+(br?1.5:0)&&(!br||a[2]+(b[2]-a[2])*u-o[i+1]<14)){hit=true;break}}if(hit)continue;if(n<i)o.copyWithin(n,i,i+5);n+=5}msg.trees=o.slice(0,n);msg.cutTrees=(o.length-n)/5}tr.push(msg.trees.buffer);
 const F=[];for(let i=0;i<A.pT.length;i++)if(A.pT[i]){const x=A.pX[i]/20,y=A.pY[i]/20;F.push([A.pT[i],x,hz(x,y),-y,A.pA[i]/1000])}msg.furn=F;
 msg.signs=j.signs.map((t,i)=>({t,x:A.sX[i]/20,z:-A.sY[i]/20,y:A.sZ[i]/20,a:A.sA[i]/1000,w:A.sW[i]/20,c:A.sC[i]}));
 return{msg,tr}}
