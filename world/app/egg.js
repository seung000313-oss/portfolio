/* 성곽 위에서 춤추는 두 친구. 사용자가 준 3D 파일(assets/dance.glb)의 춤을 그대로 재생한다. */
import*as T from'three';import{GLTFLoader}from'three/addons/loaders/GLTFLoader.js';import{Kit}from'./kit.js';import*as A from'./audio.js';import{toast}from'./ui.js';
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),S=Math.sin,C=Math.cos;let file=null;
const load=()=>file??=new GLTFLoader().loadAsync('assets/dance.glb').catch(e=>{file=null;throw e});
export class Egg{
 constructor(G,at){this.G=G;const W=G.world,[x,z]=W.local(...at);this.x=x;this.z=z;this.R=new T.Group;const k=new Kit;let y=0;for(let i=0;i<8;i++)y=Math.max(y,W.at(x+S(i)*2.4,z+C(i)*2.4));this.y=y+.05;this.R.position.set(x,this.y,z);k.cyl(0,-1.4,0,3.1,3.05,1.36,0x8f8a7e,40);for(let i=-9;i<=9;i++){const l=Math.sqrt(9.2-(i*.32)**2)*2;k.box(i*.32,.0,0,.30,.06,l,i%2?0xa9794c:0x9b6c42)}
  k.box(-1.9,.38,-1.35,.62,.72,.5,0x24282c,.5);for(const[a,r]of[[.22,.17],[.56,.09]])k.geo(new T.CylinderGeometry(r,r*.8,.05,20).rotateX(Math.PI/2).rotateY(.5).translate(-1.9+S(.5)*.26,a+.02,-1.35+C(.5)*.26),0x6a7278);k.box(-1.9,.78,-1.35,.4,.05,.12,0xc94f3d,.5);for(const s of[-1,1])k.rod(V(s*2.6,0,-1.7),V(s*2.6,2.6,-1.7),.035,0x3a4044,8);this.R.add(k.mesh({rough:.8}));
  this.b=[];const n=13;for(let i=0;i<n;i++){const u=i/(n-1),m=new T.Mesh(new T.SphereGeometry(.06,10,8),new T.MeshStandardMaterial({color:0x222222,emissive:[0xffc14a,0xff6a5a,0x5ac8ff,0x8be36a][i%4],emissiveIntensity:1}));m.position.set(-2.6+5.2*u,2.58-S(u*3.14)*.42,-1.7);this.R.add(m);this.b.push(m)}
  this.D=new T.Group;this.D.position.set(0,.03,.1);this.D.scale.setScalar(.62);this.R.add(this.D);G.scene.add(this.R);this.t=0;this.k=-1}
 // 박자에 맞춰 전구를 켜고 춤을 재생한다
 update(p,dt){const d=Math.hypot(p.x-this.x,p.z-this.z);this.R.visible=d<420;if(d>60)return;this.t+=dt;const bt=this.t*2.1,k=Math.floor(bt*2);if(k!==this.k){this.k=k;if(this.G.state==='walk')A.sfx.beat(k,Math.max(0,1-d/38)**1.6*.55)}
  if(!this.mx&&!this.ld){this.ld=true;load().then(g=>{if(!this.R.parent)return;const o=g.scene;o.traverse(m=>{if(m.isMesh){m.castShadow=m.receiveShadow=true;m.frustumCulled=false}});this.D.add(o);this.mx=new T.AnimationMixer(o);this.mx.clipAction(g.animations[0]).play()}).catch(e=>console.warn('춤추는 친구를 받지 못했습니다.',e))}this.mx?.update(dt*(this.up>0?1.5:1));this.D.position.y=.03+(this.up?this.up*Math.abs(S(this.t*9))*.22:0);this.up=Math.max(0,(this.up||0)-dt);this.b.forEach((m,i)=>{m.material.emissiveIntensity=(k+i)%4===0?2.6:.35})}
 pick(p){const d=Math.hypot(p.x-this.x,p.z-this.z);return d<5.5?{d:d/9,key:'egg',label:'두 친구와 같이 춤추기',act:()=>{const G=this.G;if(G.pl.mode!=='walk')G.ride('walk');G.pl.yaw=Math.atan2(-(this.x-p.x),-(this.z-p.z));G.life.dance((Math.random()*3)|0);this.up=2;if(G.mark('egg:성곽 위의 춤'))toast('성곽 위의 춤을 찾았습니다. 활동 기록에 남깁니다.',3600)}}:null}
 punch(p){if(Math.hypot(p.x-this.x,p.z-this.z)>3)return false;this.up=1.5;A.sfx.jump();toast('두 친구가 폴짝 피했습니다.');return true}
 floor(x,z){return Math.hypot(x-this.x,z-this.z)<3.3?this.y+.03:null}
}
