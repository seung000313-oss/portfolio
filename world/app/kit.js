/* 직접 모델링할 때 쓰는 조립 도구. 상자·원기둥·면을 한 덩어리로 모아 그리기 횟수를 줄인다. */
import * as T from 'three';import{patch,facade,tex}from'./mats.js';
const C=new T.Color,V=(x,y,z)=>new T.Vector3(x,y,z);
export class Kit{
 constructor(){this.p=[];this.n=[];this.c=[];this.i=[]}
 poly(vs,col,flip){const k=this.p.length/3,a=vs[0],n=new T.Vector3().crossVectors(V().subVectors(vs[1],a),V().subVectors(vs[2],a)).normalize();if(flip)n.negate();C.set(col);for(const v of vs){this.p.push(v.x,v.y,v.z);this.n.push(n.x,n.y,n.z);this.c.push(C.r,C.g,C.b)}for(let j=2;j<vs.length;j++)flip?this.i.push(k,k+j,k+j-1):this.i.push(k,k+j-1,k+j);return this}
 geo(g,col,m){if(m)g.applyMatrix4(m);const k=this.p.length/3,P=g.attributes.position,N=g.attributes.normal;C.set(col);for(let i=0;i<P.count;i++){this.p.push(P.getX(i),P.getY(i),P.getZ(i));this.n.push(N.getX(i),N.getY(i),N.getZ(i));this.c.push(C.r,C.g,C.b)}if(g.index)for(const v of g.index.array)this.i.push(k+v);else for(let i=0;i<P.count;i++)this.i.push(k+i);g.dispose();return this}
 box(x,y,z,w,h,d,col,ry=0){const g=new T.BoxGeometry(w,h,d);if(ry)g.rotateY(ry);return this.geo(g.translate(x,y,z),col)}
 cyl(x,y,z,r0,r1,h,col,seg=12){return this.geo(new T.CylinderGeometry(r1,r0,h,seg).translate(x,y+h/2,z),col)}
 rod(a,b,r,col,seg=6){const d=V().subVectors(b,a),l=d.length(),g=new T.CylinderGeometry(r,r,l,seg,1,true);return this.geo(g.applyMatrix4(new T.Matrix4().compose(V().addVectors(a,b).multiplyScalar(.5),new T.Quaternion().setFromUnitVectors(V(0,1,0),d.normalize()),V(1,1,1))),col)}
 mesh(o={}){const g=new T.BufferGeometry;g.setAttribute('position',new T.Float32BufferAttribute(this.p,3));g.setAttribute('normal',new T.Float32BufferAttribute(this.n,3));g.setAttribute('color',new T.Float32BufferAttribute(this.c,3));g.setIndex(this.i);const m=new T.Mesh(g,o.mat||stone(o));m.castShadow=o.cast!==false;m.receiveShadow=true;return m}
}
export const stone=(o={})=>patch(new T.MeshStandardMaterial({vertexColors:true,roughness:o.rough??.85,metalness:o.metal??0,side:o.side??T.FrontSide}),{key:'kit',vh:'varying vec3 vW;',vp:'vW=(modelMatrix*vec4(position,1.)).xyz;',fh:'varying vec3 vW;',map:'diffuseColor.rgb*=.86+.2*vn(vec2(vW.x+vW.z,vW.y)*.5)+.08*vn(vec2(vW.x-vW.z,vW.y*3.)*2.);'});
// 외벽 재질을 입힌 고리 모양 건물. rings=[[높이,[[x,z]...]]...]
export class Wall{constructor(){this.p=[];this.n=[];this.u=[];this.l=[];this.i=[]}
 loft(rings,o){const{layer,cell,fh,tint=0,seed=7,close=true}=o;const m=rings[0][1].length,len=[0];const base=rings[o.ref??0][1];for(let j=0;j<m;j++){const a=base[j],b=base[(j+1)%m];len.push(len[j]+Math.hypot(b[0]-a[0],b[1]-a[1]))}const nU=Math.round(len[m]/cell),top=rings[rings.length-1][0];
  for(let r=0;r<rings.length-1;r++)for(let j=0;j<(close?m:m-1);j++){const[a0,A]=rings[r],[b0,B]=rings[r+1],q=[[A[j],a0,j],[A[(j+1)%m],a0,j+1],[B[(j+1)%m],b0,j+1],[B[j],b0,j]].map(([v,y,k])=>[v[0],y,v[1],len[k]/len[m]*nU,(top-y)/fh]);const k=this.p.length/3,e=V(q[1][0]-q[0][0],0,q[1][2]-q[0][2]),up=V(q[3][0]-q[0][0],q[3][1]-q[0][1],q[3][2]-q[0][2]),n=V().crossVectors(e,up).normalize();
   for(const v of q){this.p.push(v[0],v[1],v[2]);this.n.push(n.x,n.y,n.z);this.u.push(v[3],v[4]);this.l.push(layer,seed,tint)}this.i.push(k,k+1,k+2,k,k+2,k+3)}return this}
 mesh(){const g=new T.BufferGeometry;g.setAttribute('position',new T.Float32BufferAttribute(this.p,3));g.setAttribute('normal',new T.Float32BufferAttribute(this.n,3));g.setAttribute('uv',new T.Float32BufferAttribute(this.u,2));g.setAttribute('lay',new T.Uint8BufferAttribute(this.l,3));g.setIndex(this.i);const m=new T.Mesh(g,facade());m.castShadow=m.receiveShadow=true;return m}}
export function canvasTex(w,h,f,srgb=true){const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d');f(x,w,h);const t=new T.CanvasTexture(c);if(srgb)t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;t.redraw=g=>{g(x,w,h);t.needsUpdate=true};return t}
export function segCollide(S,p,r){for(const[a,b,c,d]of S){const dx=c-a,dz=d-b,u=Math.max(0,Math.min(1,((p.x-a)*dx+(p.z-b)*dz)/(dx*dx+dz*dz||1))),nx=p.x-a-dx*u,nz=p.z-b-dz*u,l=Math.hypot(nx,nz);if(l<r&&l>1e-6){p.x+=nx/l*(r-l);p.z+=nz/l*(r-l);p.hit=true}}}
export const rect=(w,d,cx=0,cz=0)=>[[cx-w/2,cz+d/2],[cx+w/2,cz+d/2],[cx+w/2,cz-d/2],[cx-w/2,cz-d/2]];
