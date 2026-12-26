/* 아파트 단지의 울타리와 이름 문주. 80m 칸마다 짓고, 가까운 칸은 기둥과 가로대까지, 먼 칸은 담과 살 무늬만 남긴다. */
import*as T from'three';import{Kit,canvasTex,segCollide}from'./kit.js';import{B}from'./sites.js';import{F}from'./parks.js';import{free}from'./actors.js';import*as C from'../core/town.mjs';
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),S=C.CELL,PI=Math.PI;
// 단면을 두 점 사이로 민다. 단면의 바깥쪽이 앞면이 된다
function bar(k,a,b,hw,y0,y1,c,bev=0){const dx=b.x-a.x,dz=b.z-a.z,l=Math.hypot(dx,dz)||1,nx=-dz/l,nz=dx/l,P=bev?[[-hw,y0],[-hw,y1-bev],[-hw+bev,y1],[hw-bev,y1],[hw,y1-bev],[hw,y0]]:[[-hw,y0],[-hw,y1],[hw,y1],[hw,y0]],q=(p,[u,h])=>V(p.x+nx*u,p.y+h,p.z+nz*u);for(let i=1;i<P.length;i++)k.poly([q(a,P[i-1]),q(b,P[i-1]),q(b,P[i]),q(a,P[i])],c,true);if(!bev&&y0>.3)k.poly([q(a,P[3]),q(b,P[3]),q(b,P[0]),q(a,P[0])],c,true)}
// 이름판. 짙은 바탕에 흰 글자, 밤에는 스스로 빛난다
function plate(b,name,w,h,p,ry,bg,o){let m=o?.material;if(!m){const t=canvasTex(512,Math.round(512*h/w),(x,W,H)=>{x.fillStyle=bg;x.fillRect(0,0,W,H);x.strokeStyle='rgba(255,255,255,.55)';x.lineWidth=3;x.strokeRect(5,5,W-10,H-10);x.fillStyle='#fff';x.textAlign='center';x.textBaseline='middle';let z=H*.74;do{x.font=`900 ${z}px Pretendard,sans-serif`;z*=.95}while(x.measureText(name).width>W*.92);x.fillText(name,W/2,H/2+z*.04)});m=new T.MeshStandardMaterial({map:t,emissiveMap:t,emissive:0xffffff,emissiveIntensity:.3,roughness:.5})}const s=new T.Mesh(new T.PlaneGeometry(w,h),m);s.position.copy(p);s.rotation.y=ry;b.G.add(s);b.glow.push(s);return s}
// 길 위의 문주: 돌을 쌓은 두 기둥과 이름을 건 지붕
function arch(f,o,D){const[fc,st,bg]=C.tone(o.p.n),b=f.b,h=o.w/2+.75,n=C.short(o.p.n);for(const s of[-1,1]){f.m('block',.8);f.box(s*h,2.45,0,1.3,5.3,1.5,st);if(D){f.m('concrete',.75);f.box(s*h,.2,0,1.6,.75,1.8,0x5f5b55);f.box(s*h,5.05,0,1.5,.16,1.7,0xe4e1d8);f.m('metal',.35,.6);f.box(s*(h-.67),2.7,0,.06,3.6,.5,0xd7b06a);b.pt(...f.p(s*(h-.8),3.6,0).toArray())}f.seg(s*h-.62,0,s*h+.62,0,.7)}
 f.m('metal',.4,.35);const w=Math.min(h*2+3.6,Math.max(6,[...n].length*1.35+1));f.box(0,6.05,0,Math.max(h*2+2.4,w+.7),1.85,1.9,0xe9e7e0);if(D){f.box(0,7.07,0,Math.max(h*2+2.9,w+1.2),.2,2.4,fc);f.m('wood',.6);f.box(0,5.13,0,h*2+1.9,.1,1.6,0xb98a56)}let one;for(const e of[0,PI]){const p=f.p(0,6.05,e?-.98:.98);one=plate(b,n,w,1.6,p,f.a+e,bg,one)}}
// 울타리에 붙은 이름벽
function wall(f,o,D){const[fc,st,bg]=C.tone(o.p.n),b=f.b,w=o.w,n=C.short(o.p.n);f.m('block',.8).box(0,.9,0,w,2.4,.46,st);f.m('concrete',.7);f.box(0,2.16,0,w+.24,.16,.66,0xe4e1d8);if(D){f.box(0,.1,.06,w+.3,.42,.8,0x5f5b55);f.m('leaf',.95);for(let i=0,m=Math.floor(w/.5);i<m;i++)f.geo(new T.IcosahedronGeometry(.24,1).scale(1.1,.8,.8),i%2?0x35521f:0x44652c,-w/2+.25+i*(w-.5)/(m-1),.38,.62)}
 const p=f.p(0,1.36,.245);plate(b,n,w-.36,1.2,p,f.a,bg);f.seg(-w/2,0,w/2,0,.25)}
export class Town{
 constructor(G){this.G=G;this.root=new T.Group;G.scene.add(this.root);const q=G.qn,t=G.touch;this.all=true;this.x=this.z=0;this.nr={low:28,mid:t?36:46,high:64}[q]||44;this.R={low:120,mid:t?180:220,high:300}[q]||190;this.on=new Map;this.t=.06;this.nt=0;
  const tx=canvasTex(128,64,(x,w,h)=>{x.clearRect(0,0,w,h);x.fillStyle='#fff';for(let i=0;i<8;i++)x.fillRect(i*16+5,0,5,h)});tx.wrapS=T.RepeatWrapping;this.pm=new T.MeshLambertMaterial({map:tx,vertexColors:true,transparent:true,side:T.DoubleSide,depthWrite:false,alphaTest:.02})}
 async data(id){this.H=null;this.P=[];this.G.world.shops=null;const d=await(await fetch(`geo/${id}/town.json`)).json();this.P=C.apts(d);this.H=C.grid(this.P);const M=this.G.world.shops=new Map;for(const[t,x,z,a,w,y]of d.shop||[]){const k=C.tile(x,z);M.has(k)||M.set(k,[]);M.get(k).push({t,x,z,a,w,y})}this.G.world.aptAt=(x,z)=>this.at(x,z)}
 load(){for(const k of[...this.on.keys()])this.drop(k);const W=this.G.world;this.no=(this.G.lm.lk?.l||[]).map(o=>[o.x,o.z,o.r+6]);if(!W.extra.includes(this))W.extra.push(this)}
 at(x,z){return this.H?C.at(this.H,x,z):null}
 // 문과 이름벽 앞 11m에는 나무를 두지 않는다
 inside(x,z){if(!this.H)return false;const i=Math.floor(x/S),j=Math.floor(z/S);for(let a=-1;a<2;a++)for(let b=-1;b<2;b++)for(const o of this.H.c.get(i+a+'_'+(j+b))||[]){if(o.k!=='g')continue;const X=x-o.x,Z=z-o.z,s=Math.sin(o.a),c=Math.cos(o.a),u=X*c-Z*s,v=X*s+Z*c;if(Math.abs(u)<o.w/2+(o.t?1.8:3.5)&&v>-3&&v<(o.t?11:18))return true}return false}
 floor(){return null}
 collide(p,r){const i=Math.floor(p.x/S),j=Math.floor(p.z/S);for(let a=-1;a<2;a++)for(let b=-1;b<2;b++){const c=this.on.get(i+a+'_'+(j+b));if(!c||!c.near&&a*b||!c.b.seg.length)continue;const q={x:p.x-c.x,z:p.z-c.z};for(const e of c.b.seg)if(Math.abs(q.x-e[0])<9&&Math.abs(q.z-e[1])<9)segCollide([e],q,r+(e[4]||0));if(q.hit){p.x=q.x+c.x;p.z=q.z+c.z;p.hit=true}}}
 drop(k){const c=this.on.get(k);this.on.delete(k);this.root.remove(c.b.G);c.fn?.geometry.dispose();c.fn?.removeFromParent();free(c.b.G)}
 night(n){this.nt=n;for(const c of this.on.values())this.lit(c.b)}
 lit(b){if(b.dot){b.dot.opacity=this.nt*.8;b.dot.visible=this.nt>.05}for(const s of b.glow)s.material.emissiveIntensity=.3+this.nt*.6}
 update(p,dt){this.t+=dt;if(this.t<.12||!this.H)return;this.t=0;const n=Math.ceil(this.R/S),I=Math.floor(p.x/S),J=Math.floor(p.z/S),W=this.G.world;let best=null;const D=(i,j)=>Math.hypot(Math.max(i*S-p.x,0,p.x-i*S-S),Math.max(j*S-p.z,0,p.z-j*S-S));
  for(const[k,c]of this.on)if(D(c.i,c.j)>this.R+50||!W.tiles.has(c.tk)){this.drop(k);return}
  for(let j=J-n;j<=J+n;j++)for(let i=I-n;i<=I+n;i++){const k=i+'_'+j,it=this.H.c.get(k);if(!it)continue;const d=D(i,j);if(d>this.R)continue;const c=this.on.get(k),near=d<this.nr||!!c?.near&&d<this.nr+14;if(c&&c.near===near)continue;if(!best||d<best[0])best=[d,i,j,near]}
  if(best)this.build(best[1],best[2],best[3])}
 build(i,j,D){const W=this.G.world,k=i+'_'+j,x=(i+.5)*S,z=(j+.5)*S,t=[...W.around(x,z,0)][0];if(!t)return;const b=new B(W,x,z,0),old=this.on.get(k),c={b,i,j,x,z,near:D,tk:t.d.k},pn={p:[],n:[],u:[],c:[],i:[]},Q=new T.Color,out=(X,Z)=>this.no.some(q=>Math.hypot(X-q[0],Z-q[1])<q[2]);
  try{for(const o of this.H.c.get(k)){if(o.k==='g'){if(out(o.x,o.z)||o.p.n.includes('미사강변푸르지오')&&o.t===0)continue;const f=new F(b,o.x-x,o.z-z,o.a,1);o.t===0?arch(f,o,D):wall(f,o,D);continue}
   const[fc,st]=C.tone(o.p.n);Q.set(fc);for(const e of C.split(o,i,j,D?2.4:7)){if(out(e[0],e[1]))continue;const a=V(e[0]-x,b.h(e[0]-x,e[1]-z),e[1]-z),d=V(e[2]-x,b.h(e[2]-x,e[3]-z),e[3]-z),L=Math.hypot(d.x-a.x,d.z-a.z);
    bar(b.m('block',.85),a,d,.16,-.3,.42,st,D?.04:0);b.seg.push([a.x,a.z,d.x,d.z,.14]);if(D){const m=b.m('metal',.45,.45);bar(m,a,d,.03,.55,.61,fc);bar(m,a,d,.035,1.74,1.82,fc);b.k.box(a.x,a.y+1.12,a.z,.1,1.62,.1,fc,Math.atan2(-(d.z-a.z),d.x-a.x));b.k.box(a.x,a.y+1.97,a.z,.15,.09,.15,fc,Math.atan2(-(d.z-a.z),d.x-a.x))}else bar(b.m('metal',.45,.45),a,d,.04,1.72,1.84,fc);
    const g=pn.p.length/3,u=L/1.15,nx=-(d.z-a.z)/L,nz=(d.x-a.x)/L;for(const[q,h,U,w]of[[a,.42,0,0],[d,.42,u,0],[a,1.8,0,1],[d,1.8,u,1]]){pn.p.push(q.x,q.y+h,q.z);pn.n.push(nx*.5,.8,nz*.5);pn.u.push(U,w);pn.c.push(Q.r,Q.g,Q.b)}pn.i.push(g,g+1,g+2,g+2,g+1,g+3)}}}catch(e){console.error('단지',k,e)}
  if(old)this.drop(k);if(b.k.p.length||b.G.children.length){b.done();if(!D)for(const m of b.G.children)if(m.isMesh)m.castShadow=false}
  if(pn.p.length){const g=new T.BufferGeometry;for(const[n,a,s]of[['position',pn.p,3],['normal',pn.n,3],['uv',pn.u,2],['color',pn.c,3]])g.setAttribute(n,new T.Float32BufferAttribute(a,s));g.setIndex(pn.i);c.fn=new T.Mesh(g,this.pm);c.fn.position.set(x,0,z);c.fn.renderOrder=2;this.root.add(c.fn)}this.root.add(b.G);this.lit(b);this.on.set(k,c)}
}
