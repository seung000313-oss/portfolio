/* 하늘, 해, 안개, 환경광. 시각을 바꾸면 모두 함께 바뀐다. */
import * as T from 'three';import{Sky}from'three/addons/objects/Sky.js';
const C=T.ShaderChunk;
// 거리 안개: 해 쪽은 밝고 반대쪽은 푸르다. near=해 방위각, far=밀도(고도 정보 포함)
C.fog_pars_vertex='#ifdef USE_FOG\nvarying vec3 vFogP;\n#endif';C.fog_vertex='#ifdef USE_FOG\nvFogP=mvPosition.xyz;\n#endif';
C.fog_pars_fragment='#ifdef USE_FOG\nuniform vec3 fogColor;varying vec3 vFogP;uniform float fogNear;uniform float fogFar;\n#endif';
C.fog_fragment=`#ifdef USE_FOG
{float d=length(vFogP);vec3 wd=normalize((vec4(vFogP,0.)*viewMatrix).xyz);float wy=cameraPosition.y+wd.y*d;float el=floor(fogFar)*.01,dn=fract(fogFar)*.01;
float hf=exp(-max(0.,(cameraPosition.y+max(wy,0.))*.5)*.0011);float f=1.-exp(-pow(d*dn*hf,1.25));vec3 sd=vec3(cos(el)*sin(fogNear),sin(el),-cos(el)*cos(fogNear));
float s=pow(max(dot(wd,sd),0.),6.);vec3 fc=mix(fogColor,fogColor*vec3(1.55,1.22,.9)+vec3(.02,.01,0.),s*.75);gl_FragColor.rgb=mix(gl_FragColor.rgb,fc,clamp(f,0.,1.));}
#endif`;
const lerp=(a,b,t)=>a+(b-a)*t,sm=(a,b,x)=>{x=Math.min(1,Math.max(0,(x-a)/(b-a)));return x*x*(3-2*x)};
export class SkyRig{
 constructor(R,scene,q){this.R=R;this.scene=scene;this.sky=new Sky;this.sky.scale.setScalar(30000);this.sky.frustumCulled=false;this.sky.renderOrder=50/* 건물에 가린 자리는 구름을 계산하지 않도록 맨 뒤에 칠한다 */;scene.add(this.sky);
  this.sun=new T.DirectionalLight(0xffffff,3);this.sun.castShadow=q.shadow>0;if(q.shadow){this.sun.shadow.mapSize.setScalar(q.shadow);const c=this.sun.shadow.camera,r=q.shadowR;c.left=c.bottom=-r;c.right=c.top=r;c.near=10;c.far=900;this.sun.shadow.bias=-.0004;this.sun.shadow.normalBias=.09;this.sun.shadow.radius=2.2}
  scene.add(this.sun,this.sun.target);this.hemi=new T.HemisphereLight(0xbfd4ee,0x6b665c,1);scene.add(this.hemi);scene.fog=new T.Fog(0xb8c8d8,0,.01);
  this.pm=new T.PMREMGenerator(R);this.envScene=new T.Scene;this.envSky=new Sky;this.envSky.scale.setScalar(1000);this.envScene.add(this.envSky);this.gnd=new T.Mesh(new T.CircleGeometry(900,24).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:0x55534e}));this.gnd.position.y=-14;this.envScene.add(this.gnd);
  const n=1400,p=new Float32Array(n*3);for(let i=0;i<n;i++){const a=Math.random()*6.283,y=Math.random()*.95+.05,r=Math.sqrt(1-y*y);p.set([Math.cos(a)*r*26000,y*26000,Math.sin(a)*r*26000],i*3)}const g=new T.BufferGeometry;g.setAttribute('position',new T.BufferAttribute(p,3));this.stars=new T.Points(g,new T.PointsMaterial({color:0xffffff,size:1.6,sizeAttenuation:false,transparent:true,opacity:0,fog:false,depthWrite:false}));this.stars.frustumCulled=false;scene.add(this.stars);
  // 도시의 밤하늘: 지평선 쪽이 불빛에 물든다
  this.glow=new T.Mesh(new T.SphereGeometry(27000,24,16),new T.ShaderMaterial({side:T.BackSide,transparent:true,depthWrite:false,uniforms:{n:{value:0},c:{value:0},g:{value:new T.Color}},vertexShader:'varying float h;void main(){h=normalize(position).y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);\n#ifdef USE_REVERSED_DEPTH_BUFFER\ngl_Position.z=0.;\n#else\ngl_Position.z=gl_Position.w;\n#endif\n}',fragmentShader:'varying float h;uniform float n,c;uniform vec3 g;void main(){float t=pow(1.-clamp(h,0.,1.),3.2);gl_FragColor=vec4(mix(g*(1.25-.45*t),mix(vec3(.010,.015,.034),vec3(.085,.068,.070),t)+c*vec3(.030,.026,.028),n),max(n,c));\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}'}));this.glow.frustumCulled=false;this.glow.renderOrder=51;this.stars.renderOrder=52;scene.add(this.glow);const eg=this.glow.clone();eg.scale.setScalar(.035);this.envScene.add(eg);this.eg=eg;
  this.dir=new T.Vector3;this.night=0;this.haze=1;this.wx={cloud:0,haze:0}}
 // 해의 방향만 옮긴다. 시간이 흐를 때 그림자가 끊기지 않고 움직인다
 path(h){const lat=37.54*Math.PI/180,dec=-5.6*Math.PI/180,H=(h-12.3)*15*Math.PI/180,sinE=Math.sin(lat)*Math.sin(dec)+Math.cos(lat)*Math.cos(dec)*Math.cos(H),el=Math.asin(sinE),az=Math.atan2(-Math.sin(H)*Math.cos(dec),(Math.sin(dec)-sinE*Math.sin(lat))/Math.cos(lat));
  this.dir.set(Math.cos(el)*Math.sin(az),Math.sin(el),-Math.cos(el)*Math.cos(az));return[el,az]}
 turn(h){const[el]=this.path(h);if(this.night<.6)this.lightDir.copy(this.dir),this.lightDir.y=Math.max(this.lightDir.y,.06)}
 set(h){this.hour=h;const[el,az]=this.path(h),wc=this.wx.cloud,E=el*180/Math.PI,day=sm(-5,10,E),gold=sm(-4,3,E)*(1-sm(8,26,E)),night=1-sm(-8,2,E);this.night=night;
  for(const s of[this.sky,this.envSky]){const u=s.material.uniforms;u.rayleigh.value=lerp(1.1,2.2,gold);u.mieCoefficient.value=lerp(.0065,.017,gold);u.mieDirectionalG.value=.8;u.sunPosition.value.copy(this.dir);u.cloudCoverage.value=.36+.5*wc;u.cloudDensity.value=.36+.4*wc;u.showSunDisc.value=s===this.sky?1:0}
  const moon=night>.6;const d=moon?new T.Vector3(-.45,.7,-.55).normalize():this.dir;this.lightDir=d.clone();if(!moon&&d.y<.06)this.lightDir.y=.06;
  this.sun.color.setRGB(1,lerp(.95,.62,gold),lerp(.88,.34,gold));this.sun.intensity=moon?.9:lerp(0,5.2,sm(-1,14,E))+gold*.9*sm(-3,2,E);if(moon)this.sun.color.setRGB(.6,.72,1);this.sun.intensity*=1-.86*wc;
  this.hemi.intensity=lerp(2.7,lerp(1.25,.50,sm(8,32,E)),day)*(1+wc*1.1*day);this.hemi.color.setRGB(lerp(.24,.84,day)+gold*.1,lerp(.27,.88,day),lerp(.42,1,day));this.hemi.groundColor.setRGB(lerp(.42,.46,day),lerp(.30,.42,day),lerp(.20,.36,day));
  const f=this.scene.fog;f.color.setRGB(lerp(.055,.50,day)+gold*.18,lerp(.048,.61,day)-gold*.05,lerp(.062,.76,day)-gold*.27);f.color.lerp(new T.Color().setScalar(f.color.r*.3+f.color.g*.5+f.color.b*.2),wc*.7).multiplyScalar(1-.25*wc);f.near=az;f.far=Math.max(0,Math.floor(Math.max(0,el)*100))+Math.min(.95,(lerp(.0034,.0060,gold)+night*.0034)*this.haze+this.wx.haze);
  this.stars.material.opacity=sm(.5,1,night)*.7*(1-wc);this.stars.visible=night>.5;this.glow.visible=this.eg.visible=night>.02||wc>.2;const gu=this.glow.material.uniforms;gu.g.value.copy(this.scene.fog.color).multiplyScalar(1.15);gu.n.value=night;gu.c.value=wc>.2?wc:0;this.R.toneMappingExposure=lerp(1.42,lerp(.70,.48,sm(8,32,E)),day)*(1+gold*.12)*(1+.28*wc*day);
  this.gnd.material.color.setRGB(lerp(.02,.20,day),lerp(.02,.19,day),lerp(.025,.17,day));
  const old=this.env;this.env=this.pm.fromScene(this.envScene,0,.1,2000);this.scene.environment=this.env.texture;this.scene.environmentIntensity=lerp(1.4,.5,day);old&&old.dispose()}
 // 그림자 크기와 범위를 바꾼다. 0이면 끈다
 shade(px,r){const s=this.sun,h=s.shadow,c=h.camera;s.castShadow=px>0;if(!px)return;if(h.mapSize.x!==px){h.map?.dispose();h.map=null;h.mapSize.setScalar(px)}c.left=c.bottom=-r;c.right=c.top=r;c.updateProjectionMatrix()}
 follow(p,cam){this.sky.position.copy(cam.position);this.stars.position.copy(cam.position);this.glow.position.copy(cam.position);const s=this.sun,r=2*s.shadow.camera.right/s.shadow.mapSize.x;const x=Math.round(p.x/r/8)*r*8,z=Math.round(p.z/r/8)*r*8;s.target.position.set(x,p.y,z);s.position.copy(s.target.position).addScaledVector(this.lightDir,420);s.target.updateMatrixWorld()}
}
