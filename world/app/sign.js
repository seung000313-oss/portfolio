/* 간판과 아파트 동 번호. 가까운 것부터 글자를 그려 한 장의 배열 텍스처에 올린다. */
import * as T from 'three';import{patch,U}from'./mats.js';
const CW=256,CH=64,S=1024,PER=64;
const PAL=[['#f4f3ee','#1d2a44'],['#b8291f','#fff6dd'],['#4b2f20','#f6e7c8'],['#17181c','#ff8a5c'],['#ffffff','#12805c'],['#ffd53d','#1c2a6b'],['#12479c','#ffffff'],['#0f7a4c','#ffffff'],['#24262b','#f1f1ee'],['#e9e4d8','#7a2418'],['#1f5fa8','#ffe36b'],['#ffffff','#c02222']];
export class Signs{
 constructor(scene,q){this.scene=scene;const L=this.L=q.signs,n=this.n=L*PER;this.data=new Uint8Array(S*S*4*L);const t=this.tex=new T.DataArrayTexture(this.data,S,S,L);t.colorSpace=T.SRGBColorSpace;t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.anisotropy=8;t.needsUpdate=true;
  const c=document.createElement('canvas');c.width=CW;c.height=CH;this.cx=c.getContext('2d',{willReadFrequently:true});this.tiles=new Set;this.slot=new Map;this.free=Array.from({length:n},(_,i)=>n-1-i);this.acc=1;
  const g=new T.BoxGeometry(1,1,1);this.cell=new T.InstancedBufferAttribute(new Float32Array(n),1);g.setAttribute('cell',this.cell);
  const m=patch(new T.MeshStandardMaterial({roughness:.45,alphaTest:.45}),{key:'sign',u:{sg:{value:t},uNight:U.uNight},vh:'attribute float cell;varying vec3 vS;varying float vF;',vp:'{float c=mod(cell,64.),l=floor(cell/64.);vec2 q=normal.x>.5?vec2(clamp(uv.x,.01,.99),clamp(1.-uv.y,.03,.97)):vec2(.015,.06);vS=vec3((vec2(mod(c,4.),floor(c/4.))+q)*vec2(.25,.0625),l);vF=normal.x;}',fh:'uniform sampler2DArray sg;uniform float uNight;varying vec3 vS;varying float vF;',map:'diffuseColor*=texture(sg,vS);',emi:'totalEmissiveRadiance+=diffuseColor.rgb*uNight*(vF>.5?.95:.25);'});
  this.mesh=new T.InstancedMesh(g,m,n);this.mesh.frustumCulled=false;this.mesh.castShadow=false;this.mesh.receiveShadow=true;const z=new T.Matrix4().makeScale(0,0,0);for(let i=0;i<n;i++)this.mesh.setMatrixAt(i,z);this.zero=z;scene.add(this.mesh)}
 add(t){this.tiles.add(t);t.sg=[...t.d.signs.map(s=>({...s,X:s.x+t.x,Z:s.z+t.z})),...t.d.labels.map(s=>({...s,X:s.x+t.x,Z:s.z+t.z,lab:1}))];this.acc=1}
 remove(t){this.tiles.delete(t);for(const s of t.sg)this.release(s)}
 release(s){const i=this.slot.get(s);if(i==null)return;this.slot.delete(s);this.free.push(i);this.mesh.setMatrixAt(i,this.zero);this.mesh.instanceMatrix.needsUpdate=true}
 draw(s,i){const x=this.cx,h=[...s.t].reduce((a,c)=>(a*31+c.charCodeAt(0))>>>0,7);x.clearRect(0,0,CW,CH);x.textAlign='center';x.textBaseline='middle';
  if(s.lab){x.fillStyle='#4a5866';x.font='900 58px Pretendard,sans-serif';x.fillText(s.t,CW/2,CH/2+4,CW-8)}
  else{const p=PAL[s.c&&h%3?(s.c+(h>>>4)%2*6)%12:h%12];x.fillStyle=p[0];x.fillRect(0,0,CW,CH);x.fillStyle=p[1];if(h%4===0)x.fillRect(0,CH-7,CW,7);x.font=`${h%2?'':'900 '}${s.t.length>9?34:42}px ${h%2?'"Black Han Sans"':'Pretendard'},sans-serif`;x.fillText(s.t,CW/2,CH/2+2,CW-22)}
  const d=x.getImageData(0,0,CW,CH).data,l=i/PER|0,c=i%PER,ox=(c%4)*CW,oy=(c>>2)*CH;for(let y=0;y<CH;y++)this.data.set(d.subarray(y*CW*4,(y+1)*CW*4),l*S*S*4+((oy+y)*S+ox)*4);this.tex.addLayerUpdate(l)}
 update(p,dt){this.acc+=dt;if(this.acc<.3)return;this.acc=0;const a=[];for(const t of this.tiles){if(Math.abs(p.x-t.x)>680||Math.abs(p.z-t.z)>680)continue;for(const s of t.sg){const d=Math.hypot(s.X-p.x,s.Z-p.z,s.lab?0:(s.y-p.y)*2);if(d<(s.lab?450:130))a.push([s.lab?d*.33:d,s])}}
  a.sort((x,y)=>x[0]-y[0]);a.length=Math.min(a.length,this.n);const keep=new Set(a.map(e=>e[1]));for(const s of[...this.slot.keys()])if(!keep.has(s))this.release(s);let k=0;const m=new T.Matrix4,q=new T.Quaternion,y=new T.Vector3(0,1,0);
  for(const[,s]of a){if(this.slot.has(s))continue;if(k++>=48||!this.free.length){this.acc=.2;break}const i=this.free.pop();this.slot.set(s,i);this.draw(s,i);q.setFromAxisAngle(y,s.a);const o=s.lab?.06:.14;m.compose(new T.Vector3(s.X+Math.cos(s.a)*o,s.y+(s.lab?0:.35),s.Z-Math.sin(s.a)*o),q,new T.Vector3(s.lab?.02:.2,s.lab?s.h*.6:Math.min(1,s.w*.27),s.w));this.mesh.setMatrixAt(i,m);this.cell.setX(i,i)}
  if(k){this.mesh.instanceMatrix.needsUpdate=true;this.cell.needsUpdate=true;this.tex.needsUpdate=true}}
 dispose(){this.scene.remove(this.mesh);this.mesh.geometry.dispose();this.mesh.material.dispose();this.tex.dispose()}
}
