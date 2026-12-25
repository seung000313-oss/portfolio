/* 길 안내. 핑까지 가는 길을 바닥에 빛나는 띠로 깔고, 도착할 자리에 빛기둥을 세운다. */
import*as T from'three';import{U}from'./mats.js';import{canvasTex}from'./kit.js';import*as R from'../core/path.mjs';
const MAX=170,STEP=2;
export class Route{
 constructor(G){this.G=G;this.line=[];this.left=0;const n=MAX*2,g=this.g=new T.BufferGeometry,ix=[];g.setAttribute('position',new T.BufferAttribute(new Float32Array(n*3),3));g.setAttribute('uv',new T.BufferAttribute(new Float32Array(n*2),2));for(let i=0;i<MAX-1;i++){const a=i*2;ix.push(a,a+1,a+2,a+1,a+3,a+2)}g.setIndex(ix);
  const m=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,uniforms:{t:U.uTime,n:U.uNight,s0:{value:0},s1:{value:1}},vertexShader:'varying vec2 q;varying float d;void main(){q=uv;vec4 p=modelViewMatrix*vec4(position,1.);d=-p.z;gl_Position=projectionMatrix*p;}',
   // q.x는 가로(-1~1), q.y는 출발점에서 잰 거리(m)
   fragmentShader:`uniform float t,n,s0,s1;varying vec2 q;varying float d;void main(){float x=abs(q.x),s=q.y,f=smoothstep(s0+.6,s0+3.,s)*(1.-smoothstep(s1-8.,s1,s))*(1.-smoothstep(120.,230.,d));
   float w=fwidth(q.x)+.02,core=1.-smoothstep(.16,.16+w*2.,x),glow=exp(-x*x*5.),v=fract((s-t*3.6-x*1.15)/4.2),ch=smoothstep(.0,.05,v)*(1.-smoothstep(.20,.30,v))*(1.-smoothstep(.78,.86,x));
   float run=pow(fract((s-t*9.)/36.),6.);float e=smoothstep(.70,.74,x)*(1.-smoothstep(.93,.97,x));vec3 c=mix(vec3(.0,.34,.86),vec3(.25,.80,1.),core*.6+run*.4);c=mix(c,vec3(1.9,1.75,1.1),clamp(ch,0.,1.));c=mix(c,vec3(.55,1.15,1.5),e);float a=(step(x,.95)*.50+core*.12+ch*.9+e*.7+run*.2)*f;if(a<.004)discard;gl_FragColor=vec4(c*(1.+n*.2),min(a,.94));
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
   }`});this.m=new T.Mesh(g,m);this.m.frustumCulled=false;this.m.renderOrder=5;this.m.visible=false;G.scene.add(this.m);
  // 도착할 자리: 빛기둥, 바닥 고리, 떠 있는 핑
  const P=this.pin=new T.Group,add=T.AdditiveBlending;const beam=new T.Mesh(new T.CylinderGeometry(.7,.7,90,20,1,true).translate(0,45,0),new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,blending:add,uniforms:{t:U.uTime,n:U.uNight},vertexShader:'varying vec2 q;varying vec3 nn,v;void main(){q=uv;vec4 p=modelViewMatrix*vec4(position,1.);nn=normalMatrix*normal;v=-p.xyz;gl_Position=projectionMatrix*p;}',fragmentShader:'uniform float t,n;varying vec2 q;varying vec3 nn,v;void main(){float e=pow(abs(dot(normalize(nn),normalize(v))),1.6);gl_FragColor=vec4(vec3(1.,.42,.66)*e*pow(1.-q.y,1.8)*(.62-n*.2)*(.85+.15*sin(q.y*60.-t*5.)),1.);}'}));
  const ring=new T.Mesh(new T.PlaneGeometry(7,7).rotateX(-Math.PI/2).translate(0,.12,0),new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{t:U.uTime},vertexShader:'varying vec2 q;void main(){q=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'uniform float t;varying vec2 q;void main(){float r=length(q),a=0.;for(float i=0.;i<2.;i++){float k=fract(t*.45+i*.5);a+=(1.-smoothstep(.0,.05,abs(r-k)))*(1.-k);}a+=1.-smoothstep(.10,.13,r);if(a<.01)discard;gl_FragColor=vec4(1.,.36,.62,min(1.,a)*.85);}'}));
  const tx=canvasTex(128,168,x=>{x.fillStyle='#e23b7a';x.beginPath();x.arc(64,62,54,0,7);x.fill();x.beginPath();x.moveTo(28,102);x.lineTo(64,164);x.lineTo(100,102);x.fill();x.fillStyle='#fff';x.beginPath();x.arc(64,62,22,0,7);x.fill()}),sp=this.sp=new T.Sprite(new T.SpriteMaterial({map:tx,transparent:true,depthTest:false,depthWrite:false,sizeAttenuation:false}));sp.scale.set(.042,.055,1);sp.center.set(.5,0);sp.renderOrder=9;for(const o of[beam,ring])o.renderOrder=4;P.add(beam,ring,sp);P.visible=false;P.traverse(o=>{o.frustumCulled=false});G.scene.add(P)}
 set(w){this.w=w;this.line=[];this.i=0;this.cool=0;this.sig='';this.m.visible=false;this.pin.visible=!!w;if(w)this.find()}
 // 타일이 바뀌면 그래프를 다시 짓는다
 graph(car){const W=this.G.world,s=[...W.tiles.keys()].join()+(car?'c':'');if(s!==this.gs){this.gs=s;this.nodes=R.net([...W.tiles.values()].map(t=>({x:t.x,z:t.z,paths:t.d.paths})),car)}return this.nodes}
 find(){const G=this.G,p=G.pl.p,car=G.pl.mode==='car',w=this.w;this.sig=[...G.world.tiles.keys()].join()+car;const r=R.route(this.graph(car),p,w);let q=r?.pts||[];q=q.map(a=>({...a}));if(!q.length||r.left<150)q.push({x:w.x,y:G.world.at(w.x,w.z),z:w.z,w:0,c:9,b:0});q.unshift({x:p.x,y:p.y,z:p.z,w:0,c:9,b:0});const o=R.trail(q,{step:STEP,car});
  // 출발점이 길 옆이면 뒤로 돌아가는 꼬리를 자른다
  const[i]=R.along(o,p,0,40);this.line=o.slice(i).map((a,k)=>({...a,s:k*STEP}));this.whole=!r||r.left<150;this.left=R.len(this.line)+(this.whole?0:r.left*1.25);this.i=0;this.lay();this.cool=1.2}
 // 지금 자리부터 앞쪽 340m를 바닥 높이에 맞춰 깐다
 lay(){const L=this.line,W=this.G.world,P=this.g.attributes.position,Q=this.g.attributes.uv,car=this.G.pl.mode==='car',h=car?1.25:.62,a=this.from=Math.max(0,this.i-2),n=Math.min(MAX,L.length-a);if(n<2){this.m.visible=false;return}let y0=this.G.pl.p.y;
  for(let k=0;k<n;k++){const i=a+k,p=L[i],b=L[Math.max(0,i-1)],c=L[Math.min(L.length-1,i+1)],dx=c.x-b.x,dz=c.z-b.z,l=Math.hypot(dx,dz)||1;for(const s of[0,1]){const e=s?h:-h,x=p.x-dz/l*e,z=p.z+dx/l*e;y0=W.floor(x,z,p.b?p.y+1:Math.max(y0,W.at(x,z))+1);P.setXYZ(k*2+s,x,y0+.13,z);Q.setXY(k*2+s,s?1:-1,p.s)}}
  P.needsUpdate=Q.needsUpdate=true;this.g.setDrawRange(0,(n-1)*6);this.m.material.uniforms.s1.value=L[a+n-1].s+(a+n===L.length?9:0);this.m.visible=this.G.pl.mode!=='drone'}
 update(dt){const w=this.w;if(!w)return;const G=this.G,p=G.pl.p,W=G.world;this.cool-=dt;this.pin.position.set(w.x,W.floor(w.x,w.z,1e4),w.z);const d=Math.hypot(w.x-p.x,w.z-p.z);this.sp.position.y=2.6+Math.min(26,d*.03)+Math.sin(U.uTime.value*2.4)*.12;
  const[i,off]=R.along(this.line,p,this.i);if(off<14&&i!==this.i){this.i=i;if(i-this.from>4||i<this.from)this.lay()}this.m.material.uniforms.s0.value=(this.line[this.i]?.s||0)-(off>4?3:0);this.m.visible=G.pl.mode!=='drone'&&this.line.length>1;
  const s=[...W.tiles.keys()].join()+(G.pl.mode==='car');if(this.cool<0&&(off>(G.pl.mode==='car'?26:15)||s!==this.sig&&(!this.whole||s.endsWith('true')!==this.sig.endsWith('true')||this.line.length-this.i<60)))this.find()}
 get rest(){const L=this.line;return this.w?Math.max(0,this.left-(L[this.i]?.s||0)):0}
}
