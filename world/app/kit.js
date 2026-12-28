/* 직접 모델링할 때 쓰는 조립 도구. 상자·원기둥·면을 한 덩어리로 모아 그리기 횟수를 줄인다. */
import * as T from 'three';import{patch,facade,tex,U}from'./mats.js';
const C=new T.Color,V=(x,y,z)=>new T.Vector3(x,y,z);
export class Kit{
 constructor(){this.p=[];this.n=[];this.c=[];this.i=[];this.m=[];this.mt=[0,-1,0]}
 // 다음 부재부터 쓸 겉감: 종류, 거칠기, 금속성
 mat(k=0,r=-1,m=0){this.mt=[k,r,m];return this}
 poly(vs,col,flip){const k=this.p.length/3,a=vs[0],n=new T.Vector3().crossVectors(V().subVectors(vs[1],a),V().subVectors(vs[2],a)).normalize();if(flip)n.negate();C.set(col);for(const v of vs){this.p.push(v.x,v.y,v.z);this.n.push(n.x,n.y,n.z);this.c.push(C.r,C.g,C.b);this.m.push(...this.mt)}for(let j=2;j<vs.length;j++)flip?this.i.push(k,k+j,k+j-1):this.i.push(k,k+j-1,k+j);return this}
 geo(g,col,m){if(m)g.applyMatrix4(m);const k=this.p.length/3,P=g.attributes.position,N=g.attributes.normal;C.set(col);for(let i=0;i<P.count;i++){this.p.push(P.getX(i),P.getY(i),P.getZ(i));this.n.push(N.getX(i),N.getY(i),N.getZ(i));this.c.push(C.r,C.g,C.b);this.m.push(...this.mt)}if(g.index)for(const v of g.index.array)this.i.push(k+v);else for(let i=0;i<P.count;i++)this.i.push(k+i);g.dispose();return this}
 box(x,y,z,w,h,d,col,ry=0){const g=Math.min(w,h,d)>.07?bevelBox(w,h,d):new T.BoxGeometry(w,h,d);if(ry)g.rotateY(ry);return this.geo(g.translate(x,y,z),col)}
 cyl(x,y,z,r0,r1,h,col,seg=12){return this.geo(new T.CylinderGeometry(r1,r0,h,seg).translate(x,y+h/2,z),col)}
 rod(a,b,r,col,seg=6){const d=V().subVectors(b,a),l=d.length(),g=new T.CylinderGeometry(r,r,l,seg,1,true);return this.geo(g.applyMatrix4(new T.Matrix4().compose(V().addVectors(a,b).multiplyScalar(.5),new T.Quaternion().setFromUnitVectors(V(0,1,0),d.normalize()),V(1,1,1))),col)}
 mesh(o={}){const g=new T.BufferGeometry;g.setAttribute('position',new T.Float32BufferAttribute(this.p,3));g.setAttribute('normal',new T.Float32BufferAttribute(this.n,3));g.setAttribute('color',new T.Float32BufferAttribute(this.c,3));g.setAttribute('mt',new T.Float32BufferAttribute(this.m,3));g.setIndex(this.i);const m=new T.Mesh(g,o.mat||stone(o));m.castShadow=o.cast!==false;m.receiveShadow=true;return m}
}
// 겉감 번호. 색만 다르던 면을 재료별 요철과 광택으로 나눈다
export const MK={plain:0,concrete:1,wood:2,brick:3,block:4,metal:5,leaf:6,cloth:7,tile:8};
const KH=`uniform sampler2D uWr,uWn;uniform float uRu;vec4 kW;float kR;varying vec3 vW;varying vec3 vMt;float kE(vec2 b,vec2 w){vec2 f=fract(b);vec2 e=smoothstep(vec2(0.),w,f)*(1.-smoothstep(1.-w,vec2(1.),f));return e.x*e.y;}
float kH(vec2 p,int k){if(k==1)return vn(p*11.)*.35+vn(p*43.)*.25+kE(p*vec2(.42,.55),vec2(.012))*.6;if(k==2)return vn(vec2(p.x*2.2,p.y*34.))*.7+vn(vec2(p.x*9.,p.y*90.))*.3;if(k==3){vec2 b=p*vec2(4.6,14.);b.x+=.5*mod(floor(b.y),2.);return kE(b,vec2(.05,.14))+vn(p*60.)*.18;}if(k==4){vec2 b=p*vec2(1.15,2.5);b.x+=.5*mod(floor(b.y),2.);return kE(b,vec2(.03,.06))*1.3+vn(p*13.)*.5+vn(p*47.)*.3;}
if(k==5)return vn(vec2(p.x*3.,p.y*160.))*.10;if(k==6)return vn(p*13.)*1.3+vn(p*37.)*.9;if(k==7)return sin(p.x*420.)*sin(p.y*420.)*.12+vn(p*8.)*.4;if(k==8)return kE(p*3.3,vec2(.03))*.9;return vn(p*24.)*.12;}
vec3 kN;vec2 kP;float kF;int kK;`;
export const stone=(o={})=>patch(new T.MeshStandardMaterial({vertexColors:true,roughness:o.rough??.85,metalness:o.metal??0,side:o.side??T.FrontSide}),{key:'kit',u:{uWr:U.uWr,uWn:U.uWn,uRu:{value:o.rust??0}},vh:'attribute vec3 mt;varying vec3 vW;varying vec3 vMt;',vp:'vec4 w_=vec4(position,1.);\n#ifdef USE_INSTANCING\nw_=instanceMatrix*w_;\n#endif\nvW=(modelMatrix*w_).xyz;vMt=mt;',fh:KH,
 map:`kK=int(vMt.x+.5);kN=normalize(cross(dFdx(vW),dFdy(vW)));{vec3 a=abs(kN);vec2 t=normalize(vec2(kN.z,-kN.x)+1e-5);kP=a.y>.75?vW.xz:vec2(dot(vW.xz,t),vW.y);kF=1.-smoothstep(.004,.05,max(fwidth(kP.x),fwidth(kP.y)));}
 diffuseColor.rgb*=.86+.2*vn(vec2(vW.x+vW.z,vW.y)*.5)+.08*vn(vec2(vW.x-vW.z,vW.y*3.)*2.);if(kK>0){float h=kH(kP,kK);vec2 b=kP*(kK==3?vec2(4.6,14.):vec2(1.15,2.5));b.x+=.5*mod(floor(b.y),2.);float v=kK==3||kK==4?h21(floor(b)):.5;diffuseColor.rgb*=mix(1.,.62+.5*clamp(h,0.,1.)+(v-.5)*.28,kK==5?.3:mix(.45,1.,kF));}
 kR=0.;kW=vec4(0.);if(uRu>0.){kW=texture2D(uWr,kP*vec2(.55,-.4));kR=kK==5?kW.r*uRu:0.;diffuseColor.rgb*=1.-(kK==5?.12:.30)*kW.b*uRu;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.27,.105,.04)*(.55+.9*kW.a),kR);}`,
 rough:'if(vMt.y>0.)roughnessFactor=vMt.y;if(kK==3||kK==4)roughnessFactor=max(roughnessFactor,.88);roughnessFactor=mix(roughnessFactor,.96,kR);',metal:'if(vMt.y>0.)metalnessFactor=vMt.z;metalnessFactor*=1.-kR;',
 nrm:`#include <normal_fragment_maps>
 if(kF>.01){vec3 sx=dFdx(vW),sy=dFdy(vW);float e=.006,h0=kH(kP,kK),hx=kH(kP+vec2(e,0.),kK)-h0,hy=kH(kP+vec2(0.,e),kK)-h0;vec3 a=abs(kN),tu=a.y>.75?vec3(1.,0.,0.):normalize(vec3(kN.z,0.,-kN.x)),tv=a.y>.75?vec3(0.,0.,1.):vec3(0.,1.,0.);normal=normalize(normal-(viewMatrix*vec4(tu*hx+tv*hy,0.)).xyz/e*.012*kF);if(kR>.02){vec2 n=(texture2D(uWn,kP*vec2(.55,-.4)).xy*2.-1.)*kR*.6;normal=normalize(normal+(viewMatrix*vec4(tu*n.x+tv*n.y,0.)).xyz);}}`});
// 모서리를 깎은 상자. 면의 법선을 모서리까지 이어 깎인 자리가 빛을 받아 둥글게 보인다
const BX=(()=>{const P=[],N=[],at={};for(let a=0;a<3;a++)for(const s of[1,-1])for(const u of[1,-1])for(const v of[1,-1]){const c=[0,0,0];c[a]=s;c[(a+1)%3]=u;c[(a+2)%3]=v;const n=[0,0,0];n[a]=s;at[a+':'+c]=P.length;P.push(c);N.push(n)}
 const F=[],E=[],tri=(o,...t)=>{const p=t.map(i=>P[i].map((v,k)=>v*(N[i][k]?1:.8))),e=[0,1,2].map(k=>p[1][k]-p[0][k]),f=[0,1,2].map(k=>p[2][k]-p[0][k]),n=[e[1]*f[2]-e[2]*f[1],e[2]*f[0]-e[0]*f[2],e[0]*f[1]-e[1]*f[0]];n[0]*p[0][0]+n[1]*p[0][1]+n[2]*p[0][2]>0?o.push(...t):o.push(t[0],t[2],t[1])},id=(a,c)=>at[a+':'+c];
 for(let a=0;a<3;a++)for(const s of[1,-1]){const c=(u,v)=>{const q=[0,0,0];q[a]=s;q[(a+1)%3]=u;q[(a+2)%3]=v;return id(a,q)};tri(F,c(1,1),c(-1,1),c(-1,-1));tri(F,c(1,1),c(-1,-1),c(1,-1))}
 for(let a=0;a<3;a++){const b=(a+1)%3,d=(a+2)%3;for(const s of[1,-1])for(const t of[1,-1]){const c=u=>{const q=[0,0,0];q[a]=s;q[b]=t;q[d]=u;return q},p=c(1),q=c(-1);tri(E,id(a,p),id(b,p),id(b,q));tri(E,id(a,p),id(b,q),id(a,q))}}
 for(const x of[1,-1])for(const y of[1,-1])for(const z of[1,-1])tri(E,id(0,[x,y,z]),id(1,[x,y,z]),id(2,[x,y,z]));return{P,N,F,E}})();
export{BX};
export function bevelBox(w,h,d,b=Math.min(.09,Math.min(w,h,d)*.2)){const H=[w/2,h/2,d/2],p=[],g=new T.BufferGeometry;BX.P.forEach((c,i)=>{for(let k=0;k<3;k++)p.push(c[k]*(H[k]-(BX.N[i][k]?0:b)))});g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('normal',new T.Float32BufferAttribute(BX.N.flat(),3));g.setIndex(BX.F.concat(BX.E));return g}
// 외벽 재질을 입힌 고리 모양 건물. rings=[[높이,[[x,z]...]]...]
export class Wall{constructor(){this.p=[];this.n=[];this.u=[];this.l=[];this.i=[]}
 loft(rings,o){const{layer,cell,fh,tint=0,seed=7,close=true}=o;const m=rings[0][1].length,len=[0];const base=rings[o.ref??0][1];for(let j=0;j<m;j++){const a=base[j],b=base[(j+1)%m];len.push(len[j]+Math.hypot(b[0]-a[0],b[1]-a[1]))}const nU=Math.round(len[m]/cell),top=rings[rings.length-1][0];
  for(let r=0;r<rings.length-1;r++)for(let j=0;j<(close?m:m-1);j++){const[a0,A]=rings[r],[b0,B]=rings[r+1],q=[[A[j],a0,j],[A[(j+1)%m],a0,j+1],[B[(j+1)%m],b0,j+1],[B[j],b0,j]].map(([v,y,k])=>[v[0],y,v[1],len[k]/len[m]*nU,(top-y)/fh]);const k=this.p.length/3,e=V(q[1][0]-q[0][0],0,q[1][2]-q[0][2]),up=V(q[3][0]-q[0][0],q[3][1]-q[0][1],q[3][2]-q[0][2]),n=V().crossVectors(e,up).normalize();
   for(const v of q){this.p.push(v[0],v[1],v[2]);this.n.push(n.x,n.y,n.z);this.u.push(v[3],v[4]);this.l.push(layer,seed,tint)}this.i.push(k,k+1,k+2,k,k+2,k+3)}return this}
 mesh(){const g=new T.BufferGeometry;g.setAttribute('position',new T.Float32BufferAttribute(this.p,3));g.setAttribute('normal',new T.Float32BufferAttribute(this.n,3));g.setAttribute('uv',new T.Float32BufferAttribute(this.u,2));g.setAttribute('lay',new T.Uint8BufferAttribute(this.l,3));g.setIndex(this.i);const m=new T.Mesh(g,facade());m.castShadow=m.receiveShadow=true;return m}}
export function canvasTex(w,h,f,srgb=true){const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d');f(x,w,h);const t=new T.CanvasTexture(c);if(srgb)t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;t.redraw=g=>{g(x,w,h);t.needsUpdate=true};return t}
export function segCollide(S,p,r){for(const[a,b,c,d]of S){const dx=c-a,dz=d-b,u=Math.max(0,Math.min(1,((p.x-a)*dx+(p.z-b)*dz)/(dx*dx+dz*dz||1))),nx=p.x-a-dx*u,nz=p.z-b-dz*u,l=Math.hypot(nx,nz);if(l<r&&l>1e-6){p.x+=nx/l*(r-l);p.z+=nz/l*(r-l);p.hit=true}}}
export const rect=(w,d,cx=0,cz=0)=>[[cx-w/2,cz+d/2],[cx+w/2,cz+d/2],[cx+w/2,cz-d/2],[cx-w/2,cz-d/2]];
