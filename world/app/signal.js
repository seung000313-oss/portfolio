/* 신호등. 가까운 횡단보도에만 기둥을 세우고, 켜진 등은 교차로마다 따로 셈한 색으로 칠한다. */
import*as T from'three';import{Kit}from'./kit.js';import*as S from'../core/signal.mjs';
const V=(x,y,z)=>new T.Vector3(x,y,z),RGB=[0xff2a1a,0xffb020,0x20ff9a];
export class Signals{
 constructor(G){this.G=G;this.t=0;this.net=null;this.busy=new Map;this.l=[];this.at=V(1e9,0,0);this.n={low:60,mid:100,high:180}[G.qn]||100;this.R={low:130,mid:200,high:300}[G.qn]||200;const mk=(g,m,s)=>{const i=new T.InstancedMesh(g,m,this.n);i.castShadow=s;i.receiveShadow=s;i.frustumCulled=false;i.count=0;G.scene.add(i);return i},st={rough:.5,metal:.35};
  const p=new Kit;p.cyl(0,0,0,.13,.08,6.6,0x4c5254,10);p.cyl(0,-.1,0,.17,.15,.3,0x3a3f41,10);p.cyl(0,6.6,0,.09,.09,.06,0x3a3f41,10);p.box(0,1.15,-.13,.22,.34,.12,0xd9c13a);this.pole=mk(p.mesh(st).geometry,p.mesh(st).material,true);
  const a=new Kit;a.rod(V(0,6.05,0),V(1,6.2,0),.06,0x4c5254,8);this.arm=mk(a.mesh(st).geometry,this.pole.material,true);
  const h=new Kit;h.box(0,6.12,0,1.78,.48,.22,0x15181a);h.box(0,6.39,-.1,1.84,.05,.34,0x15181a);for(let i=0;i<4;i++)h.geo(new T.CylinderGeometry(.17,.17,.05,14).rotateX(Math.PI/2).translate(-.63+i*.42,6.12,-.12),0x2a2e30);this.head=mk(h.mesh(st).geometry,this.pole.material,true);
  const w=new Kit;w.box(.12,2.72,0,.2,.86,.36,0x15181a);for(const y of[2.92,2.52])w.box(.225,y,0,.02,.3,.28,0x24282a);w.box(.2,3.17,0,.34,.04,.4,0x15181a);this.wb=mk(w.mesh(st).geometry,this.pole.material,false);
  const lit=g=>{const m=mk(g,new T.MeshBasicMaterial({color:0xffffff}),false);m.setColorAt(0,new T.Color(1,1,1));return m};this.lens=lit(new T.SphereGeometry(.15,10,6).scale(1,1,.5));this.man=lit(new T.BoxGeometry(.03,.24,.2))}
 load(d){this.net=d?S.parse(d):null;this.at.x=1e9;this.busy.clear()}
 // 둘레의 기둥 자리를 정한다. 오른쪽 통행이라 진행 방향의 오른쪽 끝에 세운다
 place(P){this.at.copy(P);const W=this.G.world,o=[];for(const w of this.net.near(P.x,P.z,this.R))if(w.t)for(const e of[0,1]){const ux=e?-w.ux:w.ux,uz=e?-w.uz:w.uz,fx=-uz,fz=ux;if(w.way&&!w.way.some(v=>v[0]*fx+v[1]*fz>.3))continue;const x=(e?w.x1:w.x0)+fx*2.7,z=(e?w.z1:w.z0)+fz*2.7;o.push({w,x,z,ux,uz,fx,fz,d:Math.hypot(x-P.x,z-P.z),e})}
  o.sort((a,b)=>a.d-b.d);this.l=o.slice(0,this.n);const M=new T.Matrix4,Q=new T.Quaternion,Y=V(0,1,0),one=V(1,1,1);let n=0;this.l.forEach((s,i)=>{const a=Math.atan2(-s.uz,s.ux),L=s.L=Math.max(1.7,Math.min(6.6,s.w.L/2-1.2));s.y=W.at(s.x,s.z);Q.setFromAxisAngle(Y,a);M.compose(V(s.x,s.y,s.z),Q,one);this.pole.setMatrixAt(i,M);if(s.w.t===1)this.wb.setMatrixAt(n++,M);M.compose(V(s.x,s.y,s.z),Q,V(L,1,1));this.arm.setMatrixAt(i,M);M.compose(V(s.x+s.ux*(L-.8),s.y,s.z+s.uz*(L-.8)),Q,one);this.head.setMatrixAt(i,M);s.q=Q.clone()});
  for(const m of[this.pole,this.arm,this.head])m.count=this.l.length;this.wb.count=n;for(const m of[this.pole,this.arm,this.head,this.wb])m.instanceMatrix.needsUpdate=true;this.dt=1}
 update(P,dt){this.t+=dt;if(!this.net)return;if(Math.hypot(P.x-this.at.x,P.z-this.at.z)>25)this.place(P);this.dt=(this.dt||0)+dt;if(this.dt<.24)return;this.dt=0;const M=new T.Matrix4,one=V(1,1,1),C=new T.Color,blink=this.t%1<.5;let n=0;
  // 기둥 쪽에서 볼 때 빨강, 노랑, 화살표, 초록 차례가 되게 놓는다
  this.l.forEach((s,i)=>{const c=S.car(s.w,this.t),u=s.L-.8+[-.63,-.21,0,.63][c===2?3:c];M.compose(V(s.x+s.ux*u-s.fx*.15,s.y+6.12,s.z+s.uz*u-s.fz*.15),s.q,one);this.lens.setMatrixAt(i,M);this.lens.setColorAt(i,C.setHex(RGB[c]));if(s.w.t===1){const[k]=S.walk(s.w,this.t),g=k>0;M.compose(V(s.x+s.ux*.24,s.y+(g?2.52:2.92),s.z+s.uz*.24),s.q,one);this.man.setMatrixAt(n,M);this.man.setColorAt(n++,C.setHex(!g?RGB[0]:k===2&&!blink?0x0d3022:RGB[2]))}});this.lens.count=this.l.length;this.man.count=n;for(const m of[this.lens,this.man]){m.instanceMatrix.needsUpdate=true;m.instanceColor.needsUpdate=true}}
 // 앞쪽 횡단보도 앞에서 낼 수 있는 빠르기. X는 [거리, 횡단보도], at은 지금 자리, half는 차의 절반 길이
 ahead(X,at,d,half,v,hx,hz,base=0){let m=99;for(const[s,w]of X){const r=(s-at)*d+base-half-3.4;if(r<-1.2||r>70)continue;m=Math.min(m,S.limit(w,r,v,this.t,hx,hz,this.busy.has(w)))}return m}
}
