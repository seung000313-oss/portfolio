/* 발 고정과 무게중심. 걸을 때 디딘 발은 땅에 묶고, 서 있을 때는 몸이 돌거나 밀려도 발을 떼어 옮겨 디딘다.
   골반을 디딘 발 쪽으로 옮긴 뒤 두 다리를 다시 접어 발에 맞춘다. */
import*as T from'three';
const V=()=>new T.Vector3,cl=(v,a,b)=>v<a?a:v>b?b:v,ang=a=>Math.atan2(Math.sin(a),Math.cos(a)),UP=new T.Vector3(0,1,0),N=32;
const h=V(),k=V(),a=V(),t=V(),d=V(),pl=V(),q0=new T.Quaternion,q1=new T.Quaternion,q2=new T.Quaternion,qg=new T.Quaternion;
const TAKE=['','Spine','Spine1','Spine2','Neck','Head'].concat(...['L','R'].map(s=>['Thigh','Calf','Foot','Toe0','UpperArm','Forearm','Hand'].map(b=>s+'_'+b)));
// 덧움직인 뼈를 다음 화면에서 녹화된 자세로 되돌린다. 값이 그대로인 뼈는 재생기가 다시 쓰지 않아 자세가 쌓이기 때문이다
export function guard(e){const L=TAKE.map(n=>e.b[n]).filter(Boolean),P=L.map(b=>b.position.clone()),Q=L.map(b=>b.quaternion.clone()),mx=e.mx,up=mx.update;e.keep=b=>{L.push(b);P.push(b.position.clone());Q.push(b.quaternion.clone())};mx.update=dt=>{L.forEach((b,i)=>{b.position.copy(P[i]);b.quaternion.copy(Q[i])});up.call(mx,dt);L.forEach((b,i)=>{P[i].copy(b.position);Q[i].copy(b.quaternion)});return mx}}
// 걸음 자료에서 발이 땅에 닿아 있는 구간과, 발이 미끄러지지 않는 빠르기를 잰다
export function gait(e,clip){const D=clip.duration,mx=new T.AnimationMixer(e.s),B=['L','R'].map(s=>[]);mx.clipAction(clip).play();for(let i=0;i<N;i++){mx.setTime(D*i/N+1e-4);e.G.updateMatrixWorld(true);['L','R'].forEach((s,j)=>{const p=e.G.worldToLocal(e.b[s+'_Toe0'].getWorldPosition(V()));B[j].push([p.y,p.z])})}mx.stopAllAction();mx.uncacheRoot(e.s);let v=0,n=0;
 const on=B.map(b=>{const lo=Math.min(...b.map(p=>p[0]));return b.map((p,i)=>{const w=(b[(i+N-1)%N][1]-b[(i+1)%N][1])/(D*2/N),c=p[0]<lo+.03&&w>.5;if(c){v+=w;n++}return c})});return{L:on[0],R:on[1],v:v/n}}
const leg=(e,s,to,qf)=>{const b=e.b,th=b[s+'_Thigh'],ca=b[s+'_Calf'],fo=b[s+'_Foot'];th.getWorldPosition(h);ca.getWorldPosition(k);fo.getWorldPosition(a);const l1=h.distanceTo(k),l2=k.distanceTo(a);t.copy(to).sub(h);const L=cl(t.length(),Math.abs(l1-l2)+.02,(l1+l2)*.9995);t.normalize();
 // 무릎이 향할 쪽: 지금 무릎과 몸 앞쪽을 섞는다
 pl.copy(k).sub(h);d.set(0,0,.12).applyQuaternion(qg);pl.add(d);pl.addScaledVector(t,-pl.dot(t)).normalize();const c=cl((l1*l1+L*L-l2*l2)/(2*l1*L),-1,1);d.copy(t).multiplyScalar(c*l1).addScaledVector(pl,Math.sqrt(1-c*c)*l1);
 swing(th,k.sub(h),d);const kx=h.add(d);a.copy(fo.getWorldPosition(a)).sub(ca.getWorldPosition(k));d.copy(t).multiplyScalar(L).add(th.getWorldPosition(h)).sub(k);swing(ca,a,d);fo.parent.getWorldQuaternion(q0).invert();fo.quaternion.copy(q0.multiply(qf));fo.updateMatrixWorld(true)};
const swing=(b,from,to)=>{q1.setFromUnitVectors(from.normalize(),to.normalize());b.getWorldQuaternion(q2).premultiply(q1);b.parent.getWorldQuaternion(q0).invert();b.quaternion.copy(q0.multiply(q2));b.updateMatrixWorld(true)};
const foot=()=>({A:V(),B:V(),Q:new T.Quaternion,p:V(),y:0,c:0,g:0,l:V(),r:V(),t:1,f:V(),fy:0,out:V()});
export function plant(e,v,dt,G,W){const b=e.b,g=e.G;if(!b.L_Toe0)return;const F=e.ft||(e.ft={L:foot(),R:foot(),x:0,z:0,y:0,on:0,mv:0,tm:Math.random()*20});if(e.loose){F.on=0;return}
 g.updateMatrixWorld(true);g.getWorldQuaternion(qg);const yaw=g.rotation.y,cs=Math.cos(yaw),sn=Math.sin(yaw),sc=e.s.scale.x,still=v<.15,gy=g.position.y;
 if(F.on&&Math.hypot(g.position.x-F.gx,g.position.z-F.gz)>.9)F.on=0;F.gx=g.position.x;F.gz=g.position.z;F.tm+=dt;
 const ph=still?0:(e.act[e.cur].time/lib_dur(e)%1+1)%1*N|0;let sup=0;
 for(const s of['L','R']){const f=F[s];b[s+'_Foot'].getWorldPosition(f.A);b[s+'_Toe0'].getWorldPosition(f.B);b[s+'_Foot'].getWorldQuaternion(f.Q);const c=!still&&G?.[s][ph];
  if(!F.on){f.p.copy(f.A);f.y=yaw;f.r.set(0,0,0);f.t=1;f.c=0;f.g=0}
  if(still){if(F.mv){// 멈추는 순간: 디딘 발은 그 자리에 두고, 든 발은 제자리로 내려놓는다
    f.p.copy(f.A).add(f.r);f.y=yaw;if(f.c)f.t=1;else{f.t=0;f.f.copy(f.p);f.fy=yaw;f.d=.24}f.c=0}}
  else{if(!F.mv&&F.on)f.r.copy(f.p).sub(f.A).setY(0).clampLength(0,.3);
   if(c){if(!f.c){f.c=1;f.l.copy(f.B).add(f.r)}f.r.copy(f.l).sub(f.B).setY(0);if(f.r.lengthSq()>.09){f.r.setLength(.3);f.l.copy(f.B).add(f.r)}}else{f.c=0;f.r.multiplyScalar(Math.exp(-dt*11))}sup+=c?(s==='L'?1:-1):0;f.out.copy(f.A).add(f.r)}}
 if(still){// 한 번에 한 발씩, 멀어진 발부터 옮긴다
  let bs=null,be=0;for(const s of['L','R']){const f=F[s],er=Math.max(Math.hypot(f.A.x-f.p.x,f.A.z-f.p.z)/.13,Math.abs(ang(yaw-f.y))/.42);if(er>1&&er>be){be=er;bs=s}}
  if(bs&&F.L.t>=1&&F.R.t>=1){const f=F[bs];f.t=0;f.f.copy(f.p);f.fy=f.y;f.d=be>3?.2:.28}
  for(const s of['L','R']){const f=F[s];let lift=0;if(f.t<1){f.t=Math.min(1,f.t+dt/f.d);const u=f.t*f.t*(3-2*f.t);lift=Math.sin(f.t*Math.PI)*(.035+.1*Math.min(.6,f.f.distanceTo(f.A)));f.p.lerpVectors(f.f,f.A,u);f.y=f.fy+ang(yaw-f.fy)*u;sup+=s==='L'?-1.6:1.6}
   const o=e.fo[s];f.out.set(f.p.x,f.A.y+lift,f.p.z);if(o){f.out.x+=cs*o[0]+sn*o[2];f.out.z+=-sn*o[0]+cs*o[2];f.out.y+=o[1];if(o[3])f.Q.premultiply(q0.setFromAxisAngle(d.set(cs,0,-sn),o[3]))}f.Q.premultiply(q0.setFromAxisAngle(UP,ang(f.y-yaw)))}}
 // 비탈과 턱: 발마다 제 자리의 땅 높이에 맞춘다
 let low=0;for(const s of['L','R']){const f=F[s],y=e.ground&&!(e.lod>1)?cl(e.ground(f.out.x,f.out.z,gy)-gy+.02,-.28,.28):0;f.g+=(y-f.g)*(1-Math.exp(-dt*14));f.out.y+=f.g;low=Math.min(low,f.g)}
 // 골반: 디딘 발 쪽으로, 두 발이 모두 닿을 만큼 낮게
 const K=1-Math.exp(-dt*(still?6:9)),H=e.hp,wx=sup*(still?.022:.02)+(still?Math.sin(F.tm*.55)*.011:0);F.x+=(wx-F.x)*K;const ox=F.x+H[0],oz=H[2];let oy=low+H[1];
 g.updateMatrixWorld(true);let need=0;for(const s of['L','R']){const f=F[s];b[s+'_Thigh'].getWorldPosition(h);h.x+=cs*ox+sn*oz;h.z+=-sn*ox+cs*oz;h.y+=oy;const L=(39.9+39.7)*sc*.998,r=Math.hypot(h.x-f.out.x,h.z-f.out.z),m=Math.sqrt(Math.max(.05,L*L-r*r));need=Math.max(need,h.y-f.out.y-m)}
 F.y+=(Math.min(.22,need)-F.y)*(need>F.y?1:K);oy-=F.y;const rt=b[''];rt.position.x+=ox/sc;rt.position.y+=oy/sc;rt.position.z+=oz/sc;rt.updateMatrixWorld(true);
 for(const s of['L','R'])leg(e,s,F[s].out,F[s].Q);F.on=1;F.mv=!still}
const lib_dur=e=>e.act[e.cur].getClip().duration;
