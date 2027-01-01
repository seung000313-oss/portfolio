import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from '../world/lib/addons/environments/RoomEnvironment.js';
import { OBJECTS, TOKENS } from './models.js';
import { Hands } from './hands.js';
import { DragIntent } from './gesture.mjs';
import { Scan } from './scan.js';
import { fromGlb, toParts } from './glb.js';
import { Ring, Bar } from './ring.js';
import { ICONS, fromImage } from './icons.js';
import { Screen } from './screen.js';
import { MotionHud } from './motion-hud.mjs';
import { snapRadius, nearAnchor, pairTransform, drawAnchor } from './object-control.mjs';
import {renderReplay,sampleReplay} from './pose-preview.mjs';
import { plain } from './trace.mjs';
import { Voice } from './voice.js';
import { wake, parse, josa } from './command.mjs';

const $ = id => document.getElementById(id);
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const canvas = $('gl');
const motionHud = new MotionHud({camera:()=>camera()});

/* ── 화면 ── */
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
const BG = new THREE.Color('#04090d');
const scene = new THREE.Scene(); scene.background = BG;
const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), .04).texture; scene.environmentIntensity = .95;
const cam = new THREE.PerspectiveCamera(34, 1, 2.2, 30); cam.position.set(0, .15, 8); cam.lookAt(0, 0, 0);
const sun = new THREE.DirectionalLight('#fff3e2', 2.6); sun.position.set(3, 5, 4); sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0004; sun.shadow.normalBias = .02;
Object.assign(sun.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3, near: 1, far: 14 });
const rimLight = new THREE.DirectionalLight('#7fe6ff', 1.6); rimLight.position.set(-4, 2, -4);
scene.add(sun, rimLight);

const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }));
const bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), .32, .45, .55);
const view3d = new RenderPass(scene, cam); composer.addPass(view3d); composer.addPass(bloom); composer.addPass(new OutputPass());

/* 투사대: 물체 아래 빛나는 눈금 원판 */
const FLOOR = -1.95;
const base = new THREE.Mesh(new THREE.CircleGeometry(9, 96).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: { value: 0 } },
  vertexShader: 'varying vec2 p;void main(){p=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `varying vec2 p;uniform float t;
  float ln(float d,float w){return 1.-smoothstep(w,w+fwidth(d)*1.2,abs(d));}
  float arc(float a,float n,float cut,float sp,float seed){float k=(a/6.28318+.5+t*sp)*n;return step(cut,fract(sin(floor(mod(k,n))*12.9+seed)*437.5))*step(.03,fract(k))*step(fract(k),.97);}
  void main(){float r=length(p),a=atan(p.y,p.x);
    float k=ln(r-1.5,.006)+ln(r-2.35,.003)*.45+ln(r-.55,.003)*.4+ln(r-3.05,.002)*.3;
    k+=(step(1.58,r)*step(r,1.7))*arc(a,24.,.45,.012,1.)*.75+(step(2.42,r)*step(r,2.6))*arc(a,40.,.62,-.008,4.)*.4+(step(1.22,r)*step(r,1.3))*arc(a,12.,.5,-.03,9.)*.45;
    k+=step(.8,fract(a*180./6.28318))*step(1.42,r)*step(r,1.47)*.6+step(.9,fract(a*36./6.28318))*step(2.24,r)*step(r,2.33)*.6;
    vec2 g=abs(fract(p/.72-.5)-.5)/fwidth(p/.72),g2=abs(fract(p/.18-.5)-.5)/fwidth(p/.18),id=floor(p/.72+.5);
    float tile=fract(sin(dot(id,vec2(12.9,78.2)))*4375.5),far=smoothstep(8.,1.6,r)*smoothstep(1.3,1.9,r);
    k+=((1.-smoothstep(.4,1.5,min(g.x,g.y)))*.2+(1.-smoothstep(.4,1.4,min(g2.x,g2.y)))*.05*step(.6,tile)+step(.86,tile)*.035)*far;
    float sweep=pow(fract(a/6.28318-t*.06),9.)*step(r,1.5)*.2,glow=.16*exp(-r*r*.9)+.05*exp(-r*.7);
    gl_FragColor=vec4(mix(vec3(.05,.3,.75),vec3(.4,.9,1.),clamp(k,0.,1.))*(k*.85+sweep+glow)*smoothstep(9.,2.5,r),1.);}`,
}));
base.position.y = FLOOR; scene.add(base);
const shade = new THREE.Mesh(new THREE.CircleGeometry(4, 48).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: .55 }));
shade.position.y = FLOOR + .004; shade.receiveShadow = true; scene.add(shade);

/* 무대: 물체 뒤의 푸른 빛, 삼각 그물 돔, 떠다니는 빛점. 홀로그램일 때만 보인다 */
const stage = new THREE.Group(), DOME = 3.75; scene.add(stage);
const wall = new THREE.Mesh(new THREE.PlaneGeometry(30, 18), new THREE.ShaderMaterial({ transparent: true, depthWrite: false,
  vertexShader: 'varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: 'varying vec2 p;void main(){float d=length(p*vec2(.16,.24));gl_FragColor=vec4(mix(vec3(.012,.06,.13),vec3(.001,.005,.014),smoothstep(0.,1.,d)),1.);}' }));
wall.position.z = -7; wall.renderOrder = -9; stage.add(wall);
const dome = (() => {
  const g = new THREE.IcosahedronGeometry(1, 9), P = g.attributes.position, h = (x, y, z) => { const k = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5; return k - Math.floor(k) - .5; }, v = V(0, 0, 0), dots = new Map();
  for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); const a = v.toArray().map(k => Math.round(k * 1e4) / 1e4); v.x += h(...a) * .1; v.y += h(a[1], a[2], a[0]) * .1; v.z += h(a[2], a[0], a[1]) * .1; v.normalize(); P.setXYZ(i, v.x, v.y, v.z); dots.set(a.join(), v.toArray()); }
  const u = { t: { value: 0 }, px: { value: 1 } }, head = 'uniform float t,px;varying float k;varying vec3 P;void main(){P=position;vec4 m=modelViewMatrix*vec4(position,1.);vec3 n=normalize(normalMatrix*position);float f=1.-abs(dot(n,normalize(-m.xyz)));k=.03+.5*pow(f,3.5);gl_Position=projectionMatrix*m;';
  const mat = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: u };
  const patch = 'if(P.y<0.)discard;float n=sin(P.x*5.+t*.21)*sin(P.y*6.-t*.17)*sin(P.z*5.+t*.13),q=k*(.35+1.3*smoothstep(-.1,.6,n));';
  const o = new THREE.Group(); o.add(new THREE.LineSegments(new THREE.WireframeGeometry(g), new THREE.ShaderMaterial({ ...mat, vertexShader: head + '}', fragmentShader: `uniform float t;varying float k;varying vec3 P;void main(){${patch}gl_FragColor=vec4(vec3(.16,.55,1.)*q*.6,1.);}` })));
  const pg = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([...dots.values()].flat(), 3));
  o.add(new THREE.Points(pg, new THREE.ShaderMaterial({ ...mat, vertexShader: head + 'gl_PointSize=px*(1.6+2.2*step(.93,fract(sin(float(gl_VertexID)*7.1)*437.5)));}', fragmentShader: `uniform float t;varying float k;varying vec3 P;void main(){${patch}float d=length(gl_PointCoord-.5);gl_FragColor=vec4(vec3(.55,.9,1.)*(q+.03)*smoothstep(.5,.1,d),1.);}` })));
  o.scale.setScalar(DOME); o.position.y = FLOOR; o.userData.u = u; stage.add(o); return o;
})();
const motes = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(Array.from({ length: 260 * 3 }, () => Math.random()), 3)), new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: dome.userData.u,
  vertexShader: `uniform float t,px;varying float k;void main(){float a=position.x*6.283+t*.03,r=.3+3.2*sqrt(position.y),y=fract(position.z+t*(.008+.02*position.x));k=sin(y*3.1416)*(.25+.5*position.x);vec4 m=modelViewMatrix*vec4(cos(a)*r,${FLOOR.toFixed(2)}+y*4.,sin(a)*r,1.);gl_PointSize=px*(1.2+2.*position.y)*8./-m.z;gl_Position=projectionMatrix*m;}`,
  fragmentShader: 'varying float k;void main(){gl_FragColor=vec4(vec3(.4,.85,1.)*k*smoothstep(.5,.0,length(gl_PointCoord-.5)),1.);}' }));
motes.frustumCulled = false; stage.add(motes);

/* ── 재질: 홀로그램과 실제 재질 두 벌 ── */
const MAT = { // 홀로그램 색, 바탕 밝기 / 실제 색, 금속성, 거칠기
  white: ['#8fe6ff', .2, '#e4e8ea', .1, .38], dark: ['#4aa9cc', .06, '#20262b', .35, .5], metal: ['#6fd6f5', .13, '#8d979e', .95, .34],
  steel: ['#84e0ff', .17, '#c9d1d6', 1, .2], rubber: ['#3c8fb0', .05, '#15181a', 0, .85], gold: ['#ffb84d', .5, '#d9a64a', 1, .27],
  accent: ['#ff9340', .5, '#d8502a', .15, .4], navy: ['#58b6ff', .11, '#1f4277', .45, .34], board: ['#5cf0c0', .11, '#14583f', .1, .6],
  glow: ['#eafcff', .95, '#bff3ff', 0, .4], screen: ['#7fe6ff', .3, '#0b2b3a', .3, .12], glass: ['#bff4ff', .05, '#dff6ff', 0, .05], own: ['#8ce8ff', .13, '#c3ccd1', .2, .5],
};
// 영화 속 홀로그램처럼 속이 비치게 그린다. 면은 거의 비우고 격자선, 교차점, 테두리 빛만 더한다.
const fx = { grid: { value: 1 }, dots: { value: 1 }, rim: { value: 1 }, back: { value: .3 }, ink: { value: 1 }, lit: { value: 1 } };
const holoVert = `varying vec3 vN,vV,vW,vP,vL;varying vec2 vU;void main(){vU=uv;vP=position;vL=normal;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vec4 m=viewMatrix*w;
  vN=normalize(normalMatrix*normal);vV=-m.xyz;gl_Position=projectionMatrix*m;}`;
const holoFrag = `uniform vec3 c,hc;uniform float b,hi,reveal,t,pic,gap,grid,dots,rim,back,ink,lit;uniform sampler2D map;varying vec2 vU;varying vec3 vN,vV,vW,vP,vL;
  vec3 near(vec3 q,vec3 w,float k){return 1.-smoothstep(k*.5,k,abs(fract(q-.5)-.5)/w);}
  float lum(vec2 u){vec4 p=texture2D(map,u);return dot(p.rgb,vec3(.3,.59,.11));}
  void main(){ if(vW.y>reveal)discard; float line=0.;
    if(pic>.5){ float a=texture2D(map,vU).a; if(a<.5)discard; line=(1.-smoothstep(1.,2.5,(a-.5)/max(fwidth(a),.02)))*.8; // 물체 윤곽
      if(vL.z>.3){vec2 e=vec2(2.2/512.,0.);float gx=lum(vU+e)-lum(vU-e),gy=lum(vU+e.yx)-lum(vU-e.yx);line+=smoothstep(.1,.34,length(vec2(gx,gy)))*.75;} } // 사진에서 찾은 선
    vec3 n=normalize(vN),m=abs(normalize(vL));if(!gl_FrontFacing)n=-n;
    float f=pow(1.-abs(dot(n,normalize(vV))),2.6),l=max(dot(n,normalize(vec3(.45,.75,.5))),0.);
    vec3 q=vP/gap,w=max(fwidth(q),vec3(1e-4)),ok=(1.-smoothstep(.8,.96,m))*(1.-smoothstep(.22,.5,w)); // 면과 나란한 선과 너무 촘촘한 선은 뺀다
    vec3 g=near(q,w,1.05)*ok,p=near(q,w,1.9)*ok,q4=q*4.,w4=w*4.,g4=near(q4,w4,.95)*(1.-smoothstep(.8,.96,m))*(1.-smoothstep(.1,.24,w4)); // 굵은 눈금과 잔눈금
    vec3 x=vec3(q.y+q.z,q.x+q.z,q.x+q.y),wx=max(fwidth(x),vec3(1e-4)),gx=near(x,wx,.95)*smoothstep(.55,.85,m)*(1.-smoothstep(.22,.5,wx)); // 비스듬한 선을 더해 삼각 그물로 만든다
    float net=max(g.x,max(g.y,g.z)),fine=max(g4.x,max(g4.y,g4.z)),tri=max(gx.x,max(gx.y,gx.z)),dot3=max(p.x*p.y,max(p.y*p.z,p.z*p.x));
    float s=.92+.08*sin(vW.y*150.-t*2.),e=exp(-abs(reveal-vW.y)*18.),pulse=exp(-abs(fract(t*.13)*5.6-2.8-vW.y)*9.);
    float k=b*.06+.012+.05*l*l+(net*(.13+.14*l)+tri*(.06+.07*l)+fine*(.018+.03*l))*(1.+pulse*1.6)*grid+dot3*(.3+pulse*.5)*dots+f*.3*rim+line*.6*ink+hi*.08;
    float d=smoothstep(7.,9.3,vV.z); // 가까운 쪽은 밝은 청록, 먼 쪽은 짙은 파랑
    vec3 h=pow(c,vec3(1.5)),C=mix(mix(h,vec3(1.),.12*l),h*vec3(.2,.5,1.1),d);
    vec3 col=mix(C,hc,hi*.8)*k*s*lit*(1.15-.5*d)*(gl_FrontFacing?1.:back)+c*e*.8;
    float al=clamp(max(col.r,max(col.g,col.b)),.0001,1.);gl_FragColor=vec4(col/al,al); }`;
// 점구름: 표면에서 뽑은 점. 나타날 때는 흩어져 있다가 제자리로 모인다
const pointVert = `uniform float reveal,t,px,pic,live;uniform sampler2D map;varying float k;varying float d;
  vec3 hash(int i){uvec3 v=uvec3(uint(i),uint(i)*7919u+17u,uint(i)*104729u+5u);v=v*1664525u+1013904223u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;v^=v>>16u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;return vec3(v&65535u)/65535.;}
  void main(){vec3 h=hash(gl_VertexID);if(live>.5&&(h.x>.3||texture2D(map,uv).a<.5)){gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=0.;return;}
    vec4 w=modelMatrix*vec4(position,1.);float up=max(w.y-reveal,0.);w.xyz+=(h-.5)*vec3(1.6,.9,1.6)*up;
    vec4 m=viewMatrix*w;float f=dot(normalize(normalMatrix*normal),normalize(-m.xyz));
    k=(.3+.7*h.y*h.y)*(.75+.25*sin(t*(1.+2.*h.z)+h.x*40.))*(f>0.?1.:.35)*exp(-up*1.5)*(up>0.?1.6:1.);d=smoothstep(7.,9.3,-m.z);
    gl_PointSize=px*(1.1+1.5*h.z*h.z*h.z)*min(8./-m.z,1.6);gl_Position=projectionMatrix*m;}`;
const pointFrag = 'uniform vec3 c,hc;uniform float hi,lit,dots;varying float k,d;void main(){vec3 h=pow(c,vec3(1.5)),C=mix(mix(h,vec3(1.),.1),h*vec3(.2,.5,1.1),d);gl_FragColor=vec4(mix(C,hc,hi)*k*dots*(.35+.65*lit)*smoothstep(.5,.15,length(gl_PointCoord-.5)),1.);}';
function cloud(m, n) { // 면적에 비례해 고르게 뽑는다
  const P = m.geometry.attributes.position, N = m.geometry.attributes.normal, I = m.geometry.index, T = (I ? I.count : P.count) / 3, at = i => I ? I.getX(i) : i, sum = new Float32Array(T), A = V(0, 0, 0), B = V(0, 0, 0), C = V(0, 0, 0); let s = 0;
  for (let i = 0; i < T; i++) { A.fromBufferAttribute(P, at(i * 3)); B.fromBufferAttribute(P, at(i * 3 + 1)).sub(A); C.fromBufferAttribute(P, at(i * 3 + 2)).sub(A); s += B.cross(C).length(); sum[i] = s; }
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3);
  for (let k = 0; k < n; k++) {
    const r = Math.random() * s; let lo = 0, hi = T - 1; while (lo < hi) { const q = (lo + hi) >> 1; if (sum[q] < r) lo = q + 1; else hi = q; }
    let u = Math.random(), v = Math.random(); if (u + v > 1) { u = 1 - u; v = 1 - v; }
    for (const [src, out] of [[P, pos], [N, nor]]) { A.fromBufferAttribute(src, at(lo * 3)); B.fromBufferAttribute(src, at(lo * 3 + 1)); C.fromBufferAttribute(src, at(lo * 3 + 2)); A.multiplyScalar(1 - u - v).addScaledVector(B, u).addScaledVector(C, v).toArray(out, k * 3); }
  }
  return new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(pos, 3)).setAttribute('normal', new THREE.BufferAttribute(nor, 3));
}
const lineFrag = 'uniform vec3 c,hc;uniform float hi,reveal,lit,thin;varying vec3 vW;void main(){if(vW.y>reveal)discard;vec3 h=pow(c,vec3(1.6));float d=smoothstep(7.,9.3,cameraPosition.z-vW.z);gl_FragColor=vec4(mix(mix(h,h*vec3(.2,.5,1.1),d),hc,hi),(.6-.3*d+hi*.4)*lit*thin);}';
const reveal = { value: 99 }, time = { value: 0 }, HOT = new THREE.Color('#ffb454');

function dress(part) { // 부품 하나에 두 벌의 재질과 윤곽선을 입힌다
  part.gap = { value: 1 }; part.lit = { value: 1 }; const hi = part.hi = { value: 0 }, cache = {}; part.solids = [];
  const edges = [];
  part.node.traverse(m => {
    if (!m.isMesh) return;
    const key = m.userData.mat || 'own', [hc, b, sc, metal, rough] = MAT[key], glass = key === 'glass', own = m.userData.own, tint = m.userData.tint;
    const id = own ? own.uuid : key;
    const set = cache[id] ||= {
      holo: new THREE.ShaderMaterial({ vertexShader: holoVert, fragmentShader: holoFrag, side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        uniforms: { c: { value: new THREE.Color(tint?.[0] || hc) }, hc: { value: HOT }, b: { value: tint?.[1] ?? b }, hi, reveal, gap: part.gap, ...fx, lit: part.lit, t: time, pic: { value: +!!own?.map }, map: { value: own?.map || null } } }),
      solid: own || new THREE.MeshPhysicalMaterial({ side: glass ? THREE.FrontSide : THREE.DoubleSide, color: sc, metalness: metal, roughness: rough, transparent: glass, opacity: glass ? .28 : 1, depthWrite: !glass,
        clearcoat: key === 'white' || key === 'navy' || key === 'accent' ? .7 : 0, clearcoatRoughness: .2, emissive: key === 'glow' ? '#8fe9ff' : key === 'screen' ? '#0d5875' : '#000', emissiveIntensity: key === 'glow' ? 1.4 : 1 }),
    };
    if (!part.solids.includes(set.solid)) { set.solid.userData.e0 = set.solid.emissive?.clone(); part.solids.push(set.solid); }
    m.userData.set = set; m.castShadow = !glass; m.receiveShadow = true;
    if (!glass && !m.userData.smooth) edges.push(m);
  });
  for (const m of edges) { // 윤곽선은 부품 색을 따르고, 톱니처럼 촘촘한 것은 옅게 그린다
    const g = new THREE.EdgesGeometry(m.geometry, 34), n = g.attributes.position.count / 2;
    const l = new THREE.LineSegments(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fragmentShader: lineFrag,
      vertexShader: 'varying vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;gl_Position.z-=.0006*gl_Position.w;}',
      uniforms: { c: m.userData.set.holo.uniforms.c, hc: { value: HOT }, hi, reveal, lit: part.lit, thin: { value: Math.min(1, Math.max(.22, 90 / n)) } } }));
    l.userData.edge = true; l.raycast = () => {}; m.add(l);
  }
}

/* ── 물체 ── */
let now = 0, obj = null, looks = 'holo', exploded = false;
const world = new THREE.Group(); scene.add(world); // 사용자가 돌리고 키우는 축
const opt = { names: true, say: true, cam: false, mic: false, handShape: true, seen: 0 }; try { Object.assign(opt, JSON.parse(localStorage.getItem('hologram'))); } catch { /* 처음 값을 쓴다 */ }
const view = { q: new THREE.Quaternion(), zoom: 1, zoomTo: 1, spin: V(0, 0, 0), born: -9, touched: false, to: null, auto: 0, still: false };
const built = new Map();

function assemble(def) {
  const parts = def.build(), root = new THREE.Group();
  for (const p of parts) { root.add(p.node); dress(p); }
  const size = () => { root.updateMatrixWorld(true); return new THREE.Box3().setFromObject(root); };
  const net = []; root.traverse(m => { if (m.isMesh && m.userData.mat !== 'glass') net.push(m); }); root.updateMatrixWorld(true);
  const area = net.map(m => { if (def.id === 'live') return 1; const k = new THREE.Box3().setFromObject(m).getSize(V()); return k.x * k.y + k.y * k.z + k.z * k.x; }), all = area.reduce((a, k) => a + k, 0);
  net.forEach((m, i) => { // 부품 겉면에 점을 뿌린다. 비추는 중에는 장마다 바뀌는 꼭짓점을 그대로 쓴다
    const u = m.userData.set.holo.uniforms, g = def.id === 'live' ? new THREE.BufferGeometry() : cloud(m, Math.ceil((def.points ?? 13000) * area[i] / all)); if (def.id === 'live') for (const k of ['position', 'normal', 'uv']) g.setAttribute(k, m.geometry.attributes[k]);
    const p = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: pointVert, fragmentShader: pointFrag, uniforms: { ...u, px: dome.userData.u.px, live: { value: +(def.id === 'live') } } }));
    p.userData.edge = true; p.raycast = () => {}; p.frustumCulled = false; m.add(p);
  });
  const b0 = size(), mid = b0.getCenter(V()), k = def.spread ?? .9;
  for (const p of parts) { p.dir.multiplyScalar(k); p.node.position.copy(p.dir); }
  const b1 = size(), mid1 = b1.getCenter(V());
  const o = { def, root, parts, mid, mid1, r0: b0.getSize(V()).length() / 2, r1: b1.getSize(V()).length() / 2, t: 0 };
  for (const p of parts) {
    p.gap.value = o.r0 / (def.net || 8); p.node.position.set(0, 0, 0); p.pos = V(); p.vel = V(); p.moved = V(); p.out = false; p.at = 0;
    p.center = new THREE.Box3().setFromObject(p.node).getCenter(V()); p.hot = 0;
    p.rad = Math.max(new THREE.Box3().setFromObject(p.node).getSize(V()).length() / 2, o.r0 * .05); p.rot = new THREE.Quaternion(); p.spin = V(); p.size = p.sizeTo = 1; p.dim = 1;
  }
  return o;
}
function wear(o, force) { // 스캔한 물체는 사진을 입히지 않고 늘 홀로그램으로 보인다
  const look = force || (o.def.net ? 'holo' : looks);
  o.root.traverse(m => {
    if (m.isMesh) m.material = m.userData.set[look];
    if (m.userData.edge) m.visible = look === 'holo';
  });
  stage.visible = look === 'holo'; shade.visible = look === 'solid'; bloom.strength = look === 'holo' ? .34 : .12; bloom.threshold = look === 'holo' ? .3 : .9;
}
function pick(id, landed) { // landed: 고리에서 날아온 물체라 나타나는 효과를 건너뛴다
  const def = OBJECTS.find(o => o.id === id) || ICONS.find(o => o.id === id && o.build) || (custom?.id === id ? custom : id === 'live' ? LIVE : id === 'scan' && scanned || OBJECTS[0]);
  if (def !== LIVE) scan.stop();
  if (!built.has(def.id)) built.set(def.id, assemble(def));
  ring.clear(); if (obj) world.remove(obj.root); world.visible = true; fx.dots.value = 1; $('labels').hidden = false; document.body.classList.remove('menu');
  obj = built.get(def.id); world.add(obj.root);
  for (const p of obj.parts) { p.pos.set(0, 0, 0); p.vel.set(0, 0, 0); p.moved.set(0, 0, 0); p.out = false; still(p); p.rot.identity(); p.size = 1; }
  focus = selectedPart = null; over.clear(); obj.t = 0; exploded = false; wear(obj); home(); view.born = landed ? now - 9 : now; view.zoom = 1;
  for (const p of pointers.values()) if (p.mode !== 'ui') { p.mode='none';p.part=p.pair=null; }
  $('title').textContent = def.name; status();
  $('cam').classList.toggle('scan', def === LIVE); acts();
  $('labels').replaceChildren(...obj.parts.map(p => { const e = document.createElement('i'); e.textContent = p.name; p.tag = e; return e; }));
}
function home() {
  if (ring.on) return menu('root');
  view.q.setFromEuler(new THREE.Euler(obj.def.pitch ?? .12, obj.def.yaw ?? .4, 0)); view.zoomTo = 1; view.spin.set(0, 0, 0); view.auto = 0; view.touched = view.still = false; view.to = null;
  if (exploded) side(true);
  focus = selectedPart = null; for (const p of obj.parts) { p.moved.set(0, 0, 0); still(p); p.calm = true; }
}
let focus = null, selectedPart = null; // 앞으로 꺼내 살펴보는 부품 / 선택한 분해 부품
const still = p => { p.spin.set(0, 0, 0); p.sizeTo = 1; p.calm = false; };
function inspect(p) { if (focus) { still(focus); focus.calm = true; } focus = p && focus !== p ? p : null; if (focus) { focus.calm = false; focus.vel.set(0, 0, 0); } }
// 층층이 쌓인 물체는 옆에서 봐야 부품이 보인다. 사용자가 직접 돌린 뒤에는 시점을 건드리지 않는다
function side(on) {
  const d = obj.def; if (d.side === undefined || view.touched) return;
  view.to = new THREE.Quaternion().setFromEuler(new THREE.Euler(d.pitch ?? .12, on ? d.side : d.yaw, 0));
}
function explode(on) {
  if (obj.def === LIVE) { if (!on || !freeze()) return; } // 비추는 중에 분해하면 먼저 굳힌다
  exploded = on; side(on); focus = selectedPart = null; over.clear();
  for (const p of pointers.values()) if (p.part) { p.mode = 'none'; p.part = p.pair = null; }
  // 바깥 부품부터 떨어지고, 안쪽 부품부터 붙는다
  const far = Math.max(...obj.parts.map(p => p.dir.length())) || 1;
  for (const p of obj.parts) { p.out = on; p.at = now + (calm ? 0 : .28 * (on ? 1 - p.dir.length() / far : p.dir.length() / far)); if (!on) { p.moved.set(0, 0, 0); still(p); } }
  status();
}
function joinPart(q) {
  if (!q?.out) return false;
  q.out = false; q.moved.set(0,0,0); q.vel.set(0,0,0); still(q); q.at = 0;
  if(focus===q)focus=null; if(selectedPart===q)selectedPart=null;
  for(const p of pointers.values()) if(p.part===q){p.part=p.pair=null;p.mode='none';}
  if(obj.parts.every(k=>!k.out)){exploded=false;side(false);}
  status(); return true;
}
function status() {
  if (obj.def === LIVE) { const s = scan.found ? `실시간, 초당 ${scan.fps < 9.5 ? scan.fps.toFixed(1) : Math.round(scan.fps)}장` : scan.why === 'person' ? '사람은 스캔하지 않습니다. 물체를 네모 안에 들어 주세요' : '물체를 작은 화면의 가운데 네모에 비춰 주세요'; if ($('sub').textContent !== s) $('sub').textContent = s; return; }
  $('sub').textContent = '';
}

/* ── 조작: 손과 마우스를 같은 포인터로 다룬다 ── */
const pointers = new Map(), ray = new THREE.Raycaster(), plane = new THREE.Plane();
const ndc = (x, y) => new THREE.Vector2(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2);
const ACT = 'button';
function nearPart(x, y, reach) { // 가리킨 자리에 부품이 없으면 가장 가까운 부품에 붙는다
  ray.setFromCamera(ndc(x, y), cam); for(const hit of ray.intersectObject(obj.root,true)){if(!hit.object.isMesh)continue;const p=obj.parts.find(p=>{let n=hit.object;while(n&&n!==p.node)n=n.parent;return n;});if(p?.out)return {part:p,point:hit.point};}
  let best = null; for (const q of obj.parts) { if (!q.out) continue; const s = spotOf(q), d = Math.hypot(s.x - x, s.y - y) - s.r * .6; if (d < reach && (!best || d < best.d)) best = { part: q, d, point: s.v }; } return best;
}
function spotOf(p) { const v = p.center.clone().applyMatrix4(p.node.matrixWorld), n = v.clone().project(cam), r = p.rad * p.size * world.scale.x; return { v, x: (n.x + 1) / 2 * innerWidth, y: (1 - n.y) / 2 * innerHeight, r: r * innerHeight / 2 / Math.tan(cam.fov * Math.PI / 360) / Math.max(cam.position.z - v.z, 1) }; }
function projectPoint(v){const n=v.clone().project(cam);return {x:(n.x+1)*innerWidth/2,y:(1-n.y)*innerHeight/2};}
function anchorOf(p){const v=obj.root.localToWorld(p.center.clone());return {...projectPoint(v),r:snapRadius(p.rad*world.scale.x*innerHeight/(2*Math.tan(cam.fov*Math.PI/360)*Math.max(cam.position.z-v.z,1)),innerWidth,innerHeight)};}
function goalSpot(p,pos){return projectPoint(obj.root.localToWorld(p.center.clone().add(pos)));}
function isSnap(p,pos){return nearAnchor(goalSpot(p,pos),anchorOf(p));}
const over = new Map(); // 손마다 방금 가리키던 부품. 손을 오므리는 사이 표시가 밀려도 그 부품을 집는다
function aimed(id, x, y, reach) { const o = over.get(id); if (o?.part.out && performance.now() - o.t < 320) { const s = spotOf(o.part); if (Math.hypot(s.x - x, s.y - y) < s.r + 110) return { part: o.part, point: s.v }; } return nearPart(x, y, reach); }
const onPlane = (x, y) => { ray.setFromCamera(ndc(x, y), cam); return ray.ray.intersectPlane(plane, V()); };
const uiAt = (x, y) => document.elementFromPoint(x, y)?.closest?.(ACT);

function down(id, x, y, kind) {
  if (screen.on && kind !== 'mouse') { const p = { id, x, y, kind, mode: 'page' }; if (kind === 'point') { p.mode = 'none'; pointers.set(id, p); return; } const b = uiAt(x, y); if (b) { p.mode = 'page-ui'; p.button=b; p.x0=x; p.y0=y;p.intent=new DragIntent(x,y,performance.now()); pointers.set(id, p); return; } screen.down(x, y, id); pointers.set(id, p); return; }
  view.to = null; view.auto = 0;
  const p = { id, x, y, px: x, py: y, kind, mode: 'orbit' }; pointers.set(id, p);
  if (kind === 'hand') { const b = uiAt(x, y); if (b) {p.mode='page-ui';p.button=b;p.x0=x;p.y0=y;p.intent=new DragIntent(x,y,performance.now());return;} }
  if (!$('set').hidden || !$('photo').hidden) { p.mode = 'none'; return; }
  if (ring.on) { const hit=kind==='point'?null:ring.hit(x,y,kind==='hand'?26:4),hover=kind==='hand'?hoverItem.get(id):null; Object.assign(p,{mode:'ring',x0:x,y0:y,it:hover&&ring.items.includes(hover)?hover:hit,intent:kind==='hand'?new DragIntent(x,y,performance.now()):null}); return; }
  const act = kind !== 'point' && !(kind === 'hand' && exploded) && bar.k > .5 && bar.hit(x, y, kind === 'hand' ? 24 : 10); if (act) { p.mode = 'ui'; act.go(); return; }
  if (kind === 'point' && uiAt(x, y)) { p.mode = 'none'; return; }
  p.x0 = x; p.y0 = y; p.t0 = performance.now();
  const out = obj.parts.some(q => q.out), holder = [...pointers.values()].find(o => o !== p && o.mode === 'part'), hit = out ? (kind === 'mouse' || kind === 'turn' ? nearPart(x, y, 6) : aimed(id, x, y, kind === 'point' ? 24 : 70)) : null;
  if(holder && p.kind==='hand'&&holder.kind==='hand'&&!holder.pair) {
    p.mode='second';p.part=holder.part;selectedPart=p.part;
    holder.far=p.far=true; holder.part.vel.set(0,0,0); holder.goal.copy(holder.part.pos);
    const pair={a:holder,b:p,base:holder.part.sizeTo,rot:holder.part.rot.clone(),distance:Math.max(25,Math.hypot(p.x-holder.x,p.y-holder.y)),angle:Math.atan2(p.y-holder.y,p.x-holder.x)};
    holder.pair=p.pair=pair;return;
  } // 두 손으로 같은 부품의 크기와 회전만 조절
  if (hit?.part && ![...pointers.values()].some(o => o !== p && o.part === hit.part)) {
    p.part = hit.part; const currentSize=p.part.sizeTo; still(p.part);p.part.vel.set(0,0,0);p.part.sizeTo=currentSize;
    if(kind==='hand'||kind==='point'){selectedPart=p.part;if(focus)focus=null;}
    if (kind === 'point' || kind === 'turn' || (kind==='mouse'&&focus === p.part)) p.mode = 'twist';
    else { beginPart(p,hit.point);p.far=false; }
  } else view.spin.set(0, 0, 0);
  canvas.classList.add('hold');
}
const local = v => obj.root.worldToLocal(v.clone());
function beginPart(p,point=spotOf(p.part).v) {
  p.mode='part';p.depth=point.clone();plane.setFromNormalAndCoplanarPoint(cam.getWorldDirection(V()).negate(),p.depth);
  p.grab=p.part.pos.clone().sub(local(onPlane(p.x,p.y)||point));p.goal=p.part.pos.clone();
  p.x0=p.x;p.y0=p.y;p.s0=p.r0=p.r=undefined;p.twist=false;p.far=false;
}
function movePair(pair){
  const {a,b,base,distance,angle,rot}=pair, q=a.part;
  const result=pairTransform({x:b.x-a.x,y:b.y-a.y},distance,angle,base);
  if(!result)return;
  q.sizeTo=result.size;q.rot.copy(rot);spinPart(q,V(0,0,result.angle));q.spin.set(0,0,0);
}
function spinPart(q, v) { // v: 화면 축으로 돌릴 각도
  const w = world.quaternion, r = new THREE.Quaternion().setFromEuler(new THREE.Euler(v.x, v.y, v.z)); q.rot.premultiply(w.clone().invert().multiply(r).multiply(w));
}
function move(id, x, y, roll, size) {
  const p = pointers.get(id); if (!p) return;
  p.px = p.x; p.py = p.y; p.x = x; p.y = y;
  if (p.mode === 'page') { screen.move(x, y, id); return; }
  if (p.mode === 'page-ui') { p.intent.update(x,y,performance.now());p.far=!!p.intent.axis;return; }
  if (p.mode === 'ring') { if(p.intent){const old=p.intent.axis,axis=p.intent.update(x,y,performance.now());p.far=!!axis;if(axis==='x')ring.drag(old?x-p.px:x-p.x0);}else if(p.far ||= Math.hypot(x-p.x0,y-p.y0)>8)ring.drag(x-p.px);return; }
  if(p.pair){movePair(p.pair);return;}
  if (p.mode === 'part') {
    plane.setFromNormalAndCoplanarPoint(cam.getWorldDirection(V()).negate(), p.depth);
    if (Math.hypot(x - p.x0, y - p.y0) > (p.kind === 'hand' ? 30 : 6)) p.far = true;
    const at = onPlane(x, y); if (at) { if (size) { p.s0 ??= size; const d = Math.log(size / p.s0); p.push = THREE.MathUtils.clamp(Math.abs(d) < .1 ? 0 : (d - Math.sign(d) * .1) * 3.2, -1.6, 2); at.addScaledVector(plane.normal, p.push); } p.goal.copy(local(at)).add(p.grab); } // 손을 카메라 쪽으로 내밀면 부품도 앞으로 온다
    if (roll !== undefined) { p.r0 ??= p.r = roll; const d = Math.atan2(Math.sin(roll - p.r), Math.cos(roll - p.r)); if (p.twist ||= Math.abs(Math.atan2(Math.sin(roll - p.r0), Math.cos(roll - p.r0))) > .2) spinPart(p.part, V(0, 0, d * 1.3)); p.r = roll; }
    return;
  }
  if (p.mode === 'twist') {
    if (Math.hypot(x - p.x0, y - p.y0) > (p.kind === 'hand' ? 30 : 6)) p.far = true; const s = 7 / Math.min(innerWidth, 1300), v = V((y - p.py) * s, (x - p.px) * s, 0), dt = Math.max((performance.now() - (p.last || 0)) / 1000, .008); p.last = performance.now();
    spinPart(p.part, v); p.part.spin.lerp(v.divideScalar(dt).clampLength(0, 6), .35); return;
  }
  if(p.mode==='second')return;
  if (p.mode !== 'orbit') return;
  view.touched = true;
  const other = [...pointers.values()].find(o => o !== p && o.mode === 'orbit' && o.kind !== 'point' && p.kind !== 'point');
  if (other) { // 두 손: 벌린 만큼 키우고, 비튼 만큼 기울인다
    const a0 = Math.atan2(p.py - other.y, p.px - other.x), a1 = Math.atan2(y - other.y, x - other.x);
    const d0 = Math.hypot(p.px - other.x, p.py - other.y), d1 = Math.hypot(x - other.x, y - other.y);
    let da = a1 - a0; if (da > Math.PI) da -= 2 * Math.PI; if (da < -Math.PI) da += 2 * Math.PI;
    if (d0 > 20) { zoom(d1 / d0); turn(0, 0, -da); }
    return;
  }
  if (roll !== undefined) { // 집은 채 손목을 비틀면 기울인다. 조금 흔들린 것은 넘긴다
    p.r0 ??= p.r = roll; const d = Math.atan2(Math.sin(roll - p.r), Math.cos(roll - p.r)); if (p.twist ||= Math.abs(roll - p.r0) > .22) turn(0, 0, d * 1.4); p.r = roll;
  }
  const s = 5.4 / Math.min(innerWidth, 1300); turn((y - p.py) * s, (x - p.px) * s, 0);
  const dt = Math.max((performance.now() - (p.last || 0)) / 1000, .008); p.last = performance.now();
  view.spin.lerp(V((y - p.py) * s / dt, (x - p.px) * s / dt, 0).clampLength(0, 5), .35);
}
function up(id, cancel=false) {
  const p = pointers.get(id); if (!p) return; pointers.delete(id);
  if (p.mode==='page'){screen.up(id,cancel);return;} if(p.mode==='page-ui'){if(!cancel&&p.intent.click(performance.now())&&p.button.isConnected&&!p.button.disabled&&uiAt(p.x0,p.y0)===p.button)p.button.click();return;} if(p.mode==='ring'){if(cancel&&p.intent)ring.vel=0;ring.release();const click=p.intent?p.intent.click(performance.now()):!p.far;if(!cancel&&click&&p.it&&ring.on&&ring.items.includes(p.it)){if(p.kind==='hand'&&!moving&&!ring.gone)motionHud.flash('클릭 완료',p.it.name);choose(p.it);}else if(p.kind==='hand'&&!cancel&&p.intent?.axis==='x')motionHud.flash('가로 스크롤 완료','다음 항목을 가리키세요.');else if(p.kind==='hand'&&!cancel&&!click)motionHud.flash('클릭 취소','가리킨 뒤 다시 집어 주세요.'); }
  if(p.pair){
    const pair=p.pair, other=pair.a===p?pair.b:pair.a, q=p.part;
    p.pair=other.pair=null;q.vel.set(0,0,0);q.moved.copy(q.pos).sub(q.dir);
    if(pointers.has(other.id)&&q.out){beginPart(other);other.t0=-Infinity;} // 남은 손으로 계속 이동, 놓을 때만 결합
    if(!pointers.size)canvas.classList.remove('hold');return;
  }
  const tap = !cancel && (p.mode === 'part' || p.mode === 'twist') && p.kind !== 'point' && !p.far && performance.now() - p.t0 < 420; if(tap){if(p.kind==='hand'){selectedPart=p.part;p.part.vel.set(0,0,0);p.part.moved.copy(p.part.pos).sub(p.part.dir);motionHud.flash('부품 선택',p.part.name+' / 브이로 결합');}else inspect(p.part);if(!pointers.size)canvas.classList.remove('hold');return;} // 살짝 집었다 놓으면 앞으로 꺼낸다
  if (p.mode === 'twist' && (cancel || performance.now() - (p.last || 0) > 90)) p.part.spin.set(0, 0, 0);
  if(p.mode==='part'){
    const q=p.part;
    if(!q?.out){if(!pointers.size)canvas.classList.remove('hold');return;}
    const near=!cancel&&p.far&&isSnap(q,p.goal);
    if(near){joinPart(q);if(p.kind==='hand')motionHud.flash('부품 결합',q.name);}
    else {q.moved.copy(cancel?q.pos:p.goal).sub(q.dir);q.vel.set(0,0,0);}
    if(q.moved.length()>obj.r1*1.5)q.moved.setLength(obj.r1*1.5);
  }
  if (p.mode === 'orbit' && (cancel || performance.now() - (p.last || 0) > 90)) view.spin.set(0, 0, 0);
  if (!pointers.size) canvas.classList.remove('hold');
}
const turn = (x, y, z) => view.q.premultiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z)));
const zoom = k => view.zoomTo = Math.min(3, Math.max(.4, view.zoomTo * k));

canvas.addEventListener('pointerdown', e => { if (nine) { nine.hover(e.clientX, e.clientY); nine.press(); return; } canvas.setPointerCapture(e.pointerId); down('m' + e.pointerId, e.clientX, e.clientY, e.button === 2 ? 'turn' : 'mouse'); });
canvas.addEventListener('contextmenu', e => e.preventDefault());
canvas.addEventListener('pointermove', e => { if (nine) { nine.hover(e.clientX, e.clientY); return; } mouse = { x: e.clientX, y: e.clientY }; move('m' + e.pointerId, e.clientX, e.clientY); });
for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, e => up('m' + e.pointerId,n==='pointercancel'));
canvas.addEventListener('pointerleave', () => mouse = null);
canvas.addEventListener('wheel', e => { e.preventDefault(); if (!ring.on) { const q = exploded && nearPart(e.clientX, e.clientY, 0)?.part, k = Math.exp(-e.deltaY * .0012); return q ? q.sizeTo = THREE.MathUtils.clamp(q.sizeTo * k, .5, 3.5) : zoom(k); } const d = e.deltaY || e.deltaX, t = performance.now(); if (Math.abs(d) > 4 && t - wheelAt > 140) { wheelAt = t; ring.turn(Math.sign(d)); } }, { passive: false });
let mouse = null, wheelAt = 0;
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
  const k = e.key.toLowerCase(), plain = e.target.tagName !== 'BUTTON';
  if (k === 'escape' || k === 'backspace') back();
  else if (k === 'arrowright' || k === 'arrowleft') { const d = k === 'arrowright' ? 1 : -1; ring.on ? ring.turn(d) : spinTo(0, d); }
  else if (ring.on) { if ((k === 'enter' || e.code === 'Space') && plain) { e.preventDefault(); choose(); } }
  else if (e.code === 'Space' && e.target.tagName !== 'BUTTON') { e.preventDefault(); explode(!exploded); }
  else if (k === 'r') home(); else if (k === 'm') look();
  else return;
});
function look() { if (obj.def.net || ring.on) return; looks = looks === 'holo' ? 'solid' : 'holo'; wear(obj); }

/* ── 손 ── */
const hoverItem = new Map();
const hands = new Hands({
  shapeVisible:()=>opt.handShape!==false, menu:()=>ring.on, page: () => screen.on, skip: lm => !screen.on&&scan.holds(lm), video: $('video'), bones: $('bones'), overlay: $('hands'), ar: () => ar,
  down: (id, x, y, by) => down(id, x, y, by === 'point' ? 'point' : 'hand'), move, up,
  grab: id => !screen.on && ring.on && !!hoverItem.get(id),
  wait: g => g==='v'&&!ring.on&&exploded?850:g !== 'fist' ? 0 : ring.on ? 500 : obj.parts.some(p => p.out) ? 1000 : 900, // 결합된 물체 앞에서 쥔 주먹은 메뉴로 나가므로 오래 쥐게 한다
  gesture: (g, d) => {
    if (screen.on) return;
    if (ring.on) {
      if (g === 'swipe' && Math.abs(d.x) > Math.abs(d.y)) {ring.turn(-d.x);motionHud.flash('메뉴 회전','옆 항목으로 이동');}
      if (g === 'fist' || (g === 'swipe' && d.y > 0)) {if(ring.name!=='root')motionHud.flash('이전 메뉴','주먹 / 뒤로');back();}
      if (g === 'v') {ring.turn(1);motionHud.flash('다음 항목','브이 인식');}
      if (g === 'thumb') {menu('root');motionHud.flash('첫 메뉴','엄지 세움');}return;
    }
    if (g === 'open' && !exploded) {explode(true);if(exploded)motionHud.flash('물체 분해','부품을 집어서 움직이세요.');}
    if(g==='fist'){if(obj.parts.some(p=>p.out)){explode(false);motionHud.flash('전체 결합');}else if(focus){inspect(null);motionHud.flash('자세히 보기 닫음');}else{back();motionHud.flash('이전 메뉴');}}
    if (g === 'swipe') { view.to = null; view.auto = 0; view.touched = true; view.spin.set(d.y * 5, d.x * 6.5, 0);motionHud.flash('물체 회전'); }
    if (g === 'thumb') {home();motionHud.flash('처음 위치');} if (obj.def === LIVE) return;
    if(g==='v'){if(exploded){const q=selectedPart;if(joinPart(q))motionHud.flash('부품 결합',q.name);else motionHud.flash('부품 먼저 선택','엄지와 검지로 집었다 놓기');}else{step(1);motionHud.flash('다음 물체');}} if (g === 'three') {const before=looks;look();if(looks!==before)motionHud.flash('재질 변경',looks==='holo'?'홀로그램':'실제 재질');}
  },
  state: (text,active) => { motionHud.recognition(text,active); if ($('state').textContent !== text) $('state').textContent = text; },
});
let ar = false, videoTex = null, mediaEpoch=0;
function handShapeLabels(){
  const on=opt.handShape!==false;document.body.classList.toggle('hand-shape-on',on);
  for(const id of ['b-hand-shape','sc-hand-shape','g-hand-shape']){const b=$(id);if(!b)continue;b.setAttribute('aria-pressed',String(on));b.title=on?'손 모양 표시 끄기':'손 모양 표시 켜기';if(id!=='b-hand-shape')b.textContent=on?'손 표시 켜짐':'손 표시 꺼짐';}
}
for(const id of ['b-hand-shape','sc-hand-shape','g-hand-shape'])$(id).onclick=()=>{setOpt('handShape',opt.handShape===false);handShapeLabels();if(nine)body?.draw(null);else hands.draw(0);};
handShapeLabels();
function cameraLabels(){for(const id of ['sc-cam','g-cam']){const b=$(id);if(b){b.textContent=hands.on?'카메라 끄기':'카메라 켜기';b.setAttribute('aria-pressed',String(hands.on))}}}
$('b-cam').onclick = camera;
async function camera(poseOnly = false) {
  if (hands.on) { if (obj.def === LIVE && !ring.on && !freeze()) menu('root', 'live'); hands.stop(); if(nine){body?.reset();showTrackingGuide();} $('cam').classList.remove('tracking-on'); setAr(false); $('b-cam').hidden = false; cameraLabels(); return; }
  if (document.hidden||$('b-cam').disabled) return; handModelFailed=false; const epoch=mediaEpoch; $('b-cam').disabled = true; toast('카메라와 손 인식을 준비하는 중입니다.', 60000);
  try { await hands.start(poseOnly === true || !!nine); if(document.hidden||epoch!==mediaEpoch){hands.stop();return;} if(nine){hands.rest=true;await body.open();if(document.hidden||epoch!==mediaEpoch){hands.stop();return;}body.reset();$('cam').classList.add('tracking-on');} $('b-cam').hidden = true; $('toast').hidden = true; }
  catch (e) { hands.stop(); toast(e.say || '손 인식을 시작하지 못했습니다. 페이지를 새로고침해 주세요.'); console.error(e); }
  finally { $('b-cam').disabled = false; cameraLabels(); }
}
function setAr(on) {
  ar = on;
  videoTex?.dispose(); videoTex = null;
  if (on) { videoTex = new THREE.VideoTexture($('video')); videoTex.colorSpace = THREE.SRGBColorSpace; videoTex.wrapS = THREE.RepeatWrapping; fitVideo(); }
  wall.visible = !videoTex; scene.background = videoTex || BG; scene.backgroundIntensity = on ? .3 : 1;
}
function fitVideo() { // 화면을 꽉 채우고 거울처럼 뒤집는다
  const v = $('video'), k = (innerWidth / innerHeight) / (v.videoWidth / v.videoHeight), w = Math.min(1, k), h = Math.min(1, 1 / k);
  videoTex.repeat.set(-w, h); videoTex.offset.set((1 + w) / 2, (1 - h) / 2);
}

let toastT; function toast(s, ms = 6000) { $('toast').textContent = s; $('toast').hidden = false; clearTimeout(toastT); toastT = setTimeout(() => $('toast').hidden = true, ms); }

/* ── 실시간 스캔 ── */
const scan = new Scan($('video')), LIVE = { id: 'live', name: '실시간 스캔', net: 11, yaw: .32, pitch: .08, build: () => scan.build() };
let scanned = null, opening = false;
const step = by => { const l = obj.def.icon ? ICONS : OBJECTS, i = l.findIndex(d => d.id === obj.def.id); return show(l[i < 0 ? 0 : (i + by + l.length) % l.length].id); };
async function live() {
  if (opening) return; opening = true;
  try {
    if (!hands.on) await camera(); if (!hands.on) return;
    if (!scan.net) { toast('깊이를 재는 모델을 여는 중입니다. 처음에는 100MB쯤 내려받습니다.', 600000); await scan.open(); $('toast').hidden = true; if (scan.by === 'CPU') toast('그래픽카드를 쓰지 못해 CPU로 계산합니다. 움직임이 느릴 수 있습니다.'); }
    if (hands.on) { scan.start(); pick('live'); }
  } catch (e) { console.error(e); toast('실시간 스캔을 시작하지 못했습니다. 페이지를 새로고침해 주세요.'); }
  finally { opening = false; }
}
function freeze() {
  const shape = scan.freeze(); if (!shape) { toast('굳힐 물체가 없습니다. 물체를 가운데 네모에 비춰 주세요.'); return false; }
  const q = view.q.clone(), old = built.get('scan'), { parts } = toParts([shape]); built.delete('scan');
  scanned = { id: 'scan', name: '스캔한 물체', net: 11, yaw: LIVE.yaw, pitch: LIVE.pitch, build: () => parts };
  pick('scan'); view.q.copy(q); old?.root.traverse(m => m.geometry?.dispose()); return true;
}

/* ── 내 3D 파일 ── */
let custom = null;
const dataUrl = f => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(f); });
async function openFile(f, drawn) {
  if (!f) return; $('photo').hidden = true;
  const flat = /\.(png|svg|jpe?g|webp)$/i.test(f.name); if (!flat && !/\.glb$/i.test(f.name)) return toast('GLB, PNG, SVG, JPG, WebP 파일만 열 수 있습니다.');
  if (flat && !drawn) { // 사진이면 물체를 짚게 하고, 단색 그림이면 바로 세운다
    const im = new Image(); im.src = await dataUrl(f); try { await im.decode(); } catch { return toast('이 사진을 읽지 못했습니다. PNG나 JPG로 다시 저장해 주세요.'); }
    const k = Math.min(1, 1280 / Math.max(im.naturalWidth || 512, im.naturalHeight || 512)), c = $('ph-pic'); c.width = Math.round((im.naturalWidth || 512) * k); c.height = Math.round((im.naturalHeight || 512) * k);
    const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0, c.width, c.height); if (plain(g.getImageData(0, 0, c.width, c.height).data) < .72) return askPhoto(f);
  }
  toast(flat ? '그림을 입체로 세우는 중입니다.' : '3D 파일을 부품으로 나누는 중입니다.');
  try {
    let parts, note, more = {};
    if (flat) { parts = await fromImage(await dataUrl(f)); note = `색 조각 ${parts.length}개로 나눴습니다.`; const { yaw, pitch, side, spread } = ICONS[0]; more = { yaw, pitch, side, spread }; }
    else ({ parts, note } = await fromGlb(await f.arrayBuffer()));
    const old = built.get('mine'); built.delete('mine');
    custom = { id: 'mine', name: f.name.replace(/\.[a-z]+$/i, ''), build: () => parts, ...more };
    pick('mine'); toast(note);
    old?.root.traverse(m => m.geometry?.dispose());
  } catch (e) { console.error(e); toast(flat ? '이 그림에서 모양을 찾지 못했습니다. 색 경계가 뚜렷한 그림으로 다시 시도해 주세요.' : '이 파일을 읽지 못했습니다. 압축하지 않은 GLB로 다시 저장해 주세요.'); }
}
// 사진: 물체를 짚으면 오려 내고 깊이를 재어 입체로 세운다
let photo = null, shaping = false;
function askPhoto(f) { photo = f; $('photo').hidden = false; $('ph-pic').hidden = $('ph-flat').hidden = !f; $('ph-msg').textContent = f ? '사진에서 3D로 만들 물체를 눌러 주세요' : '사진을 여기에 끌어다 놓거나 붙여 넣어 주세요'; $('ph-file').textContent = f ? '다른 사진' : '사진 고르기'; }
async function shape(u, v) {
  if (shaping || !photo) return; shaping = true; $('photo').classList.add('busy');
  try {
    $('ph-msg').textContent = scan.net ? '입체로 만드는 중입니다.' : '깊이를 재는 모델을 여는 중입니다. 처음에는 100MB쯤 내려받습니다.'; const name = photo.name.replace(/\.[a-z]+$/i, '') || '사진 속 물체', s = await scan.still($('ph-pic'), u, v);
    if (!s) { $('ph-msg').textContent = '그 자리에서 물체를 찾지 못했습니다. 물체의 가운데를 눌러 주세요.'; return; }
    const old = built.get('mine'), { parts } = toParts([s]); built.delete('mine'); custom = { id: 'mine', name, net: 11, yaw: .32, pitch: .08, build: () => parts };
    $('photo').hidden = true; pick('mine'); old?.root.traverse(m => m.geometry?.dispose());
  } catch (e) { console.error(e); $('ph-msg').textContent = '입체로 만들지 못했습니다. 페이지를 새로고침해 주세요.'; }
  finally { shaping = false; $('photo').classList.remove('busy'); }
}
$('ph-pic').onclick = e => { const r = $('ph-pic').getBoundingClientRect(); shape((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height); };
$('ph-file').onclick = () => $('file').click(); $('ph-x').onclick = () => $('photo').hidden = true; $('ph-flat').onclick = () => openFile(photo, true);
addEventListener('paste', e => { const f = [...e.clipboardData.files].find(f => f.type.startsWith('image/')); if (f) openFile(f); });
async function pickIcon(def) { // 처음 고를 때 한 번만 입체로 바꾼다
  try { if (!def.build) { const parts = await fromImage(def.src); def.build = () => parts; } pick(def.id); }
  catch (e) { console.error(e); toast('아이콘을 불러오지 못했습니다. 페이지를 새로고침해 주세요.'); }
}
$('file').onchange = e => { openFile(e.target.files[0]); e.target.value = ''; };
addEventListener('dragover', e => e.preventDefault());
addEventListener('drop', e => { e.preventDefault(); openFile(e.dataTransfer.files[0]); });

/* ── 3D 메뉴 ── */
const ring = new Ring(scene, cam), bar = new Bar(scene, cam, $('acts')), make = def => { if (!built.has(def.id)) built.set(def.id, assemble(def)); return built.get(def.id); };
const tokenOf = (id, t, name, go, more) => ({ id, name, go, obj: make(TOKENS[t]), ...more });
const own = async def => { if (!def.build) { const parts = await fromImage(def.src); def.build = () => parts; def.points = 4500; } return make(def); };
const MENU = {
  root: async () => {
    const map=ICONS.find(d=>d.id==='i-site-map');
    const icon=map&&await own(map).catch(()=>null);
    const atlas=icon?{id:'i-site-map',name:'사이트 서랍',obj:icon,go:()=>enter('i-site-map')}:tokenOf('i-site-map','apps','사이트 서랍',()=>enter('i-site-map'));
    return [tokenOf('things','things','물체',()=>menu('things')),tokenOf('apps','apps','내 프로그램',()=>menu('apps')),atlas,tokenOf('set','set','설정',()=>menu('set'))];
  },
  things: () => [...OBJECTS.map(d => ({ id:d.id,name:d.name,obj:make(d),go:()=>pick(d.id,true),spin:true,land:true })),
    tokenOf('live','scan','실시간 스캔',live),tokenOf('photo','photo','사진을 3D로',()=>askPhoto(null),{stay:true})],
  apps: async () => (await Promise.all(ICONS.filter(d=>d.id!=='i-site-map').map(async d => ({ id: d.id, name: d.name, obj: await own(d).catch(e => { console.error(e); return null; }), go: () => enter(d.id) })))).filter(i => i.obj),
  set: () => [
    tokenOf('camera', 'camera', '카메라', camera, { stay: true, on: () => hands.on }), tokenOf('mic', 'mic', '음성', mic, { stay: true, on: () => voice.on }),
    tokenOf('names', 'names', '부품 이름', () => setOpt('names', !opt.names), { stay: true, on: () => opt.names }), tokenOf('say', 'say', '소리로 대답', () => {setOpt('say',!opt.say);if(!opt.say)voice.cancelReply();else voice.prepareReply()}, { stay: true, on: () => opt.say }),
    tokenOf('voice-test','say','음성 출력 테스트', testVoice, {stay:true}),
    tokenOf('auto', 'auto', '켤 때 카메라와 음성 시작', () => { const v = !(opt.cam && opt.mic); setOpt('cam', v); setOpt('mic', v); }, { stay: true, on: () => opt.cam && opt.mic }),
    tokenOf('backdrop', 'backdrop', '카메라 배경', () => hands.on ? setAr(!ar) : toast('카메라를 먼저 켜 주세요.'), { stay: true, on: () => ar }),
    tokenOf('full', 'full', '전체 화면', full, { stay: true, on: () => !!document.fullscreenElement }), tokenOf('help', 'help', '손동작 안내', () => $('set').hidden = false, { stay: true }),
    ...(ask ? [tokenOf('install', 'install', '앱으로 설치', install, { stay: true })] : []),
  ],
};
let moving = false, lastGame = null;
async function menu(name, at) { // 고리를 바꾼다. at은 앞에 둘 항목
  if (moving) return; moving = true;
  try {
    $('set').hidden = $('photo').hidden = true; if (ring.on) await ring.leave(null); scan.stop(); const items = await MENU[name](); for (const p of pointers.values()) {p.mode='none';p.part=p.pair=null;}
    world.visible = false; for (const it of items) wear(it.obj, 'holo'); fx.dots.value = .55; reveal.value = 99; ring.open(name, items, Math.max(0, items.findIndex(i => i.id === at))); document.body.classList.add('menu'); $('cam').classList.remove('scan'); $('labels').hidden = true; $('leads').getContext('2d').clearRect(0, 0, $('leads').width, $('leads').height); awake();
  } catch (e) { console.error(e); toast('메뉴를 열지 못했습니다. 페이지를 새로고침해 주세요.'); } finally { moving = false; }
}
async function choose(it = ring.front) { // 고른 것이 앞으로 날아와 열린다
  if (!it || moving || ring.gone) return; ring.face(it); if (opt.seen < 2) setOpt('seen', opt.seen + 1); if (it.stay) return it.go();
  const d = it.obj.def, name = ring.name; moving = true;
  await ring.leave(it, it.land ? { p: V(0, innerWidth < 821 ? .3 : .06, 0), q: new THREE.Quaternion().setFromEuler(new THREE.Euler(d.pitch ?? .12, d.yaw ?? .4, 0)), s: 1.62 * Math.min(1, cam.aspect / .85) } : { p: V(0, .1, 6), s: 1.1, fade: true });
  moving = false; document.body.classList.remove('menu'); await it.go(); if (!ring.on && !playing() && !world.visible) await menu(name, it.id); // 열지 못했으면 제자리로
}
function back() {
  if (!$('set').hidden || !$('photo').hidden) { $('set').hidden = $('photo').hidden = true; return; }
  if (playing()) { leave(); return lastGame==='i-site-map'?menu('root','i-site-map'):menu('apps', lastGame); }
  if (!ring.on && focus) return inspect(null);
  if (ring.on) return ring.name === 'root' ? undefined : menu('root', ring.name);
  return obj.def.icon ? (obj.def.id==='i-site-map'?menu('root','i-site-map'):menu('apps', obj.def.id)) : OBJECTS.includes(obj.def) ? menu('things', obj.def.id) : menu('things', obj.def.id === 'mine' ? 'photo' : 'live');
}
function acts() { // 물체 발치에 뜨는 동작
  const d = obj.def, l = [tokenOf('back', 'back', '뒤로', back)];
  if (d.icon) l.push(tokenOf('go', 'go', '들어가기', () => enter(d.id)));
  if (d === LIVE) l.push(tokenOf('freeze', 'scan', '굳히기', freeze)); else l.push(tokenOf('split', 'split', () => exploded ? '결합' : '분해', () => explode(!exploded)));
  if (d.id === 'scan') l.push(tokenOf('again', 'scan', '다시 비추기', live)); if (!d.net) l.push(tokenOf('look', 'look', () => looks === 'holo' ? '실제 재질' : '홀로그램', look));
  for (const it of l) wear(it.obj, 'holo'); bar.fill(l);
}
let stir = 0; const awake = () => { stir = performance.now(); }; // 움직임이 없으면 물체만 남긴다
for (const n of ['pointermove', 'pointerdown', 'keydown']) addEventListener(n, awake, true);

/* ── 반복 ── */
function resize() {
  const d = Math.min(devicePixelRatio, 2); renderer.setPixelRatio(d); renderer.setSize(innerWidth, innerHeight, false);
  dome.userData.u.px.value = d * Math.max(.8, innerHeight / 800); composer.setPixelRatio(d); composer.setSize(innerWidth, innerHeight);
  cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); hands.resize(); $('leads').width = innerWidth * d; $('leads').height = innerHeight * d; if (videoTex) fitVideo();
}
addEventListener('resize', resize);

const ease = x => 1 - (1 - x) ** 3, tmp = V(), goal = V(), ONE = new THREE.Quaternion();
function frame(dt) {
  now += dt; time.value = now; base.material.uniforms.t.value = dome.userData.u.t.value = calm ? 0 : now; dome.rotation.y = calm ? 0 : now * .02;
  const still = performance.now() - stir > 4500 && !hands.seen && !pointers.size, spots = [mouse && { ...mouse, r: 4 }, ...hands.cursors().map(c => ({ ...c, r: 26 }))].filter(Boolean); document.body.classList.toggle('still', still);
  bar.frame(dt, now, !ring.on && !still && world.visible && !calm || (calm && !ring.on && world.visible), new Set(spots.map(s => bar.hit(s.x, s.y, s.r + 6)).filter(Boolean)));
  if (ring.on) {
    const hot = new Set(); hoverItem.clear(); for (const s of spots) { const h = ring.hit(s.x, s.y, s.r); if (h) { hot.add(h); if (s.id) hoverItem.set(s.id, h); } } ring.frame(dt, now, hot); canvas.style.cursor = hot.size ? 'pointer' : ''; const f = ring.front; if (!f) return;
    if ($('title').textContent !== f.name) $('title').textContent = f.name; const s = f.on ? (f.on() ? '켜짐' : '꺼짐') : ''; if ($('sub').textContent !== s) $('sub').textContent = s;
    const h = opt.seen < 2 && ring.name === 'root' ? (hands.on ? '편 손을 옆으로 휘둘러 넘기고, 엄지와 검지로 집어 엽니다' : '끌어서 넘기고, 눌러서 엽니다') : ''; if ($('hint').textContent !== h) $('hint').textContent = h; return;
  }
  canvas.style.cursor = ''; const held = new Set([...pointers.values()].filter(p => p.mode === 'part').map(p => p.part));
  // 부품: 임계 감쇠에 가까운 용수철로 움직인다
  const grip = [...pointers.values()].filter(p => p.mode === 'part'), swift = calm ? 1 : 1 - Math.exp(-20 * dt), kw = world.scale.x || 1;
  for (const g of grip) { const q = g.part; tmp.copy(q.pos); q.pos.lerp(g.goal, swift); if (dt > 0) q.vel.lerp(tmp.subVectors(q.pos, tmp).divideScalar(dt).clampLength(0, obj.r1 * 4), .4); }
  for (const p of obj.parts) {
    if (p.calm || !p.out) { p.rot.slerp(ONE, calm ? 1 : 1 - Math.exp(-7 * dt)); if (!p.out) p.sizeTo = 1; }
    else if (p.spin.lengthSq() > 1e-4 && ![...pointers.values()].some(o => o.part === p)) { spinPart(p, p.spin.clone().multiplyScalar(dt)); p.spin.multiplyScalar(Math.exp(-2.2 * dt)); }
    p.size += ((p === focus ? Math.max(p.sizeTo, Math.min(6, .85 / (p.rad * kw)) * p.sizeTo) : p.sizeTo) - p.size) * (calm ? 1 : 1 - Math.exp(-9 * dt)); p.dim += ((focus && p !== focus ? .28 : 1) - p.dim) * (1 - Math.exp(-7 * dt));
    if (!held.has(p) && now >= p.at) {
      if (p === focus) goal.copy(local(tmp.set(0, .1, 3))).sub(p.center);
      else {
        goal.copy(p.out ? p.dir : tmp.set(0, 0, 0)).add(p.moved);
        if (p.out) for (const g of grip) { tmp.copy(p.pos).add(p.center).sub(g.part.pos).sub(g.part.center); const need = (p.rad + g.part.rad * g.part.size) * .62, l = tmp.length(); if (l < need) goal.addScaledVector(tmp.divideScalar(l || 1), need - l); } // 쥔 부품으로 밀면 옆 부품이 비켜난다
      }
      if (calm) { p.pos.copy(goal); p.vel.set(0, 0, 0); }
      else for (let i = 0; i < 2; i++) { const h = dt / 2; p.vel.addScaledVector(tmp.copy(goal).sub(p.pos), 62 * h).multiplyScalar(Math.exp(-12.5 * h)); p.pos.addScaledVector(p.vel, h); }
    }
    p.node.quaternion.copy(p.rot); p.node.scale.setScalar(p.size); p.node.position.copy(p.pos).add(p.center).sub(tmp.copy(p.center).multiplyScalar(p.size).applyQuaternion(p.rot)); // 부품의 가운데를 축으로 돌리고 키운다
  }
  const outN = obj.parts.filter(p => p.out).length / obj.parts.length;
  obj.t += (outN - obj.t) * (1 - Math.exp(-5 * dt));
  // 회전: 놓은 뒤 관성, 가만히 두면 천천히 돈다
  const busy = [...pointers.values()].some(p => p.mode === 'orbit' || p.part);
  if (!busy) { turn(view.spin.x * dt, view.spin.y * dt, 0); view.spin.multiplyScalar(Math.exp(-2.6 * dt)); if (view.auto) turn(0, view.auto * dt, 0); else if (!exploded && !focus && !calm && !view.still && !hands.seen && obj.def !== LIVE) turn(0, .12 * dt, 0); }
  if (view.to) { view.q.slerp(view.to, calm ? 1 : 1 - Math.exp(-4 * dt)); if (view.q.angleTo(view.to) < .004) view.to = null; }
  view.zoom += (view.zoomTo - view.zoom) * (1 - Math.exp(-12 * dt));
  const wide = Math.min(1, cam.aspect / .85), a = calm ? 1 : Math.min(1, (now - view.born) / 1.7);
  const k = THREE.MathUtils.lerp(1.62 / obj.r0, 2.05 / obj.r1, obj.t) * wide * view.zoom;
  world.quaternion.copy(view.q); world.scale.setScalar(k * (.86 + .14 * ease(a)));
  world.position.y = innerWidth < 821 ? .3 : .06;
  obj.root.position.copy(obj.mid).lerp(obj.mid1, obj.t).negate();
  reveal.value = a < 1 ? THREE.MathUtils.lerp(-2.2, 2.6, a) : 99;
  fx.lit.value = THREE.MathUtils.lerp(obj.parts.length > 10 ? .5 : obj.parts.length > 1 && !obj.def.net ? .6 : 1, 1, obj.t); // 부품이 겹쳐 있을 때는 빛이 쌓이므로 낮춘다
  for (const p of obj.parts) p.lit.value = fx.lit.value * p.dim;
  world.updateMatrixWorld(true);

  // 가리킨 부품 강조
  const hot = new Set([...held, ...[...pointers.values()].map(p => p.part).filter(Boolean)]); if (focus) hot.add(focus);if(selectedPart?.out)hot.add(selectedPart);
  if (obj.parts.some(p => p.out)) for (const q of [mouse && !mouse.touch ? { ...mouse, r: 6 } : null, ...hands.cursors().map(c => ({ ...c, r: 70 }))]) if (q && !uiAtSafe(q) && !(q.id && pointers.get(q.id)?.part)) { const h = nearPart(q.x, q.y, q.r); if (h) { hot.add(h.part); if (q.id) over.set(q.id, { part: h.part, t: performance.now() }); } }
  for (const p of obj.parts) {
    p.hot += ((hot.has(p) ? 1 : 0) - p.hot) * (1 - Math.exp(-14 * dt)); p.hi.value = p.hot;
    if (looks === 'solid' && !obj.def.net) for (const m of p.solids) if (m.userData.e0) m.emissive.copy(m.userData.e0).lerp(HOT, p.hot * .3);
  }
  const aim = new Set(hands.cursors().map(c => uiAt(c.x, c.y)).filter(Boolean));
  for (const b of document.querySelectorAll(ACT)) b.classList.toggle('aim', aim.has(b));
  labels(hot); pointed = [...hot];
}
const uiAtSafe = q => q.x === undefined || uiAt(q.x, q.y);
function labels(hot) { // 이름은 물체 양옆에 세우고 선으로 잇는다. 좁은 화면에서는 가리킨 부품만 보인다
  const few = innerWidth < 821, list = [], g = $('leads').getContext('2d'), d = Math.min(devicePixelRatio, 2);
  g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, innerWidth, innerHeight);
  for (const p of obj.parts) {
    const show = opt.names && hot.has(p) || (opt.names && !few && p.out && obj.t > .6);
    p.tag.style.opacity = show ? 1 : 0; if (!show) { p.side = 0; continue; }
    tmp.copy(p.center).applyMatrix4(p.node.matrixWorld).project(cam);
    const x = (tmp.x + 1) / 2 * innerWidth, y = (1 - tmp.y) / 2 * innerHeight;
    list.push({ p, x, y, ly: y });
  }
  const active=selectedPart?.out?selectedPart:null;
  if(active){const hold=[...pointers.values()].find(p=>p.mode==='part'&&p.part===active);drawAnchor(g,anchorOf(active),spotOf(active),hold&&!hold.pair&&hold.far&&isSnap(active,hold.goal));}
  if (!list.length) return;
  const midX = list.reduce((a, l) => a + l.x, 0) / list.length, lo = Math.min(...list.map(l => l.x)), hi = Math.max(...list.map(l => l.x));
  for (const l of list) { const off = l.x - midX; if (!l.p.side || Math.abs(off) > 46) l.p.side = off < 0 ? -1 : 1; } // 가운데 부근에서는 편을 바꾸지 않아 깜박이지 않는다
  let L = list.filter(l => l.p.side < 0), R = list.filter(l => l.p.side > 0);
  while (L.length > R.length + 2) { const k = L.reduce((a, b) => a.x > b.x ? a : b); L = L.filter(l => l !== k); R.push(k); }
  while (R.length > L.length + 2) { const k = R.reduce((a, b) => a.x < b.x ? a : b); R = R.filter(l => l !== k); L.push(k); }
  const gap = 24, top = 120, bottom = innerHeight - (few ? 190 : 110);
  for (const [col, s] of [[L, -1], [R, 1]]) {
    col.sort((a, b) => a.y - b.y);
    for (let i = 1; i < col.length; i++) col[i].ly = Math.max(col[i].ly, col[i - 1].ly + gap);
    const last = col.at(-1); if (last) { const drift = (last.ly - last.y) / 2; for (const l of col) l.ly -= drift; if (last.ly > bottom) { last.ly = bottom; for (let i = col.length - 2; i >= 0; i--) col[i].ly = Math.min(col[i].ly, col[i + 1].ly - gap); } }
    if (col[0] && col[0].ly < top) { col[0].ly = top; for (let i = 1; i < col.length; i++) col[i].ly = Math.max(col[i].ly, col[i - 1].ly + gap); }
    for (const l of col) {
      const w = l.p.tag.offsetWidth, x = s < 0 ? Math.max(lo - 74, (few ? 10 : 160) + w) : Math.min(hi + 74, innerWidth - 16 - w), on = hot.has(l.p);
      l.p.ly = l.p.ly === undefined || calm ? l.ly : l.p.ly + (l.ly - l.p.ly) * .3;
      l.p.tag.style.transform = `translate(${(s < 0 ? x - w : x).toFixed(1)}px,${(l.p.ly - 10).toFixed(1)}px)`; l.p.tag.classList.toggle('hot', on);
      g.strokeStyle = on ? '#ffb454' : '#7fe6ff'; g.globalAlpha = on ? .95 : .32; g.lineWidth = on ? 1.6 : 1;
      g.beginPath(); g.moveTo(x - s * 6, l.p.ly); g.lineTo(x - s * 26, l.p.ly); g.lineTo(l.x, l.y); g.stroke();
      g.fillStyle = g.strokeStyle; g.beginPath(); g.arc(l.x, l.y, 2.2, 0, 7); g.fill();
    }
  }
  g.globalAlpha = 1;
}

/* ── 음성 ── */
let pointed = [], openUntil = 0, askT; // openUntil: 이름을 다시 부르지 않아도 되는 시각
const ALSO = { suit: ['강아복', '슈트', '수트', '아이언맨'], watch: ['시계'], camera: ['사진기'], engine: ['모터'], 'i-jarvis': ['작업실'], 'i-nine': ['시그니처나인'], 'i-safety': ['산업안전'], 'i-crochet': ['뜨개마을'], 'i-history': ['한국사'], 'i-chem': ['오락실'], 'i-stock': ['복기실'], 'i-alias': ['배포판'], 'i-eleven': ['일레븐'] };
const THINGS = [...OBJECTS, ...ICONS].map(d => ({ id: d.id, names: [d.name, ...(ALSO[d.id] || [])] })), nameOf = id => [...OBJECTS, ...ICONS].find(d => d.id === id).name;
const voice = new Voice({
  level: v => $('ear').style.setProperty('--v', v.toFixed(2)),
  talking: () => $('talk').classList.add('hear'),
  heard: (text, ms) => { voice.ms = ms; $('talk').classList.remove('hear'); listen(text); },
  fail: e => { voiceOff(); toast(e.say); },
  replyStatus: showVoiceStatus,
});
function showVoiceStatus(s){
  const el=$('tts-state');if(!el)return;
  el.dataset.state=s.state;el.textContent=s.message||'';el.hidden=!s.message;
  const test=$('b-voice-test');if(test){test.dataset.state=s.state;test.setAttribute('aria-busy',String(s.state==='checking'||s.state==='speaking'));test.title=s.message||'음성 출력 테스트'}
}
const tell = (heard, reply) => { $('heard').textContent = heard; $('reply').textContent = reply; $('reply').hidden = !reply; $('talk').classList.toggle('quiet', !heard && !reply); };
function idle() { clearTimeout(askT); askT = setTimeout(() => voice.on && tell('', ''), 7000); }
async function listen(text) { // 이름을 불렀거나 방금 대화했을 때만 반응한다
  const w = wake(text), follow = performance.now() < openUntil, cmd = parse(w.rest, THINGS);
  if (!(w.called || ((follow || w.loose) && cmd?.sure))) {if(voice.on&&text?.trim()){tell(text,'자비스를 먼저 부르고 명령해 주세요.');idle();}return;}
  let reply; if (!w.rest) reply = '네, 말씀하세요.'; else if (!cmd) reply = '알아듣지 못했습니다. 다시 말씀해 주세요.'; else { tell(text, ''); try { reply = await obey(cmd); } catch (e) { console.error(e); reply = '그 명령을 실행하지 못했습니다.'; } }
  tell(text, reply); if (!voice.on) return; if (opt.say && reply) await voice.speak(reply); else if(reply)showVoiceStatus({state:'muted',message:'소리로 대답 설정이 꺼져 있습니다.'}); if(!voice.on)return;openUntil = performance.now() + 8000; idle();
}
const show = async id => { const d = ICONS.find(o => o.id === id); if (d) await pickIcon(d); else pick(id); return obj.def.id === id; };
const spinTo = (x, y) => { const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(x * .7, y * .785, 0)); view.auto = 0; view.spin.set(0, 0, 0); view.to = q.multiply(view.to || view.q); view.touched = view.still = true; };
async function obey(c) {
  if (playing() && !['exit', 'back', 'menu', 'ball', 'enter', 'deaf', 'help', 'thanks', 'hello'].includes(c.act)) return '게임 중입니다. 나가려면 나가기라고 말씀해 주세요.';
  if (c.act !== 'enter' && c.id && c.id !== obj.def.id) { if (!await show(c.id)) return `${josa(nameOf(c.id), '을', '를')} 열지 못했습니다.`; if (c.act === 'split') await new Promise(ok => setTimeout(ok, calm ? 0 : 1300)); }
  if (ring.on && !c.id) { // 메뉴에서는 같은 말이 고리를 움직인다
    if (c.act === 'step' || c.act === 'turn') { const by = c.act === 'step' ? c.by : c.y > 0 ? -1 : 1; ring.turn(by); return `${ring.front.name}입니다.`; }
    if (c.act === 'enter') { const n = ring.front.name; choose(); return `${josa(n, '을', '를')} 열겠습니다.`; }
    if (c.act === 'what') return `${ring.front.name}입니다.`;
    if (['split', 'join', 'spin', 'stop', 'zoom', 'look', 'count', 'part'].includes(c.act)) return '물체를 먼저 골라 주세요.';
  }
  const many = obj.parts.length > 1, out = obj.parts.some(p => p.out);
  switch (c.act) {
    case 'show': return `${josa(obj.def.name, '을', '를')} 띄웠습니다.`;
    case 'split': if (obj.def === LIVE) { explode(true); return exploded ? '굳혀서 분해했습니다.' : '먼저 물체를 비춰 주세요.'; } if (!many) return '나눌 부품이 없습니다.'; if (obj.parts.every(p => p.out)) return '이미 분해되어 있습니다.'; explode(true); return '분해했습니다.';
    case 'join': if (!out) return '이미 결합되어 있습니다.'; explode(false); return '결합했습니다.';
    case 'turn': spinTo(c.x, c.y); return '돌렸습니다.';
    case 'spin': view.to = null; view.still = false; view.touched = true; view.auto = .8; return '계속 돌리겠습니다.';
    case 'stop': view.to = null; view.auto = 0; view.spin.set(0, 0, 0); view.still = true; return '멈췄습니다.';
    case 'zoom': { const z = view.zoomTo; zoom(c.k); return view.zoomTo === z ? (c.k > 1 ? '더 키울 수 없습니다.' : '더 줄일 수 없습니다.') : c.k > 1 ? '키웠습니다.' : '줄였습니다.'; }
    case 'menu': if (playing()) leave(); await menu('root'); return '처음 화면입니다.';
    case 'back': back(); return '';
    case 'home': home(); return '처음 위치로 돌렸습니다.';
    case 'look': if (obj.def.net) return '스캔한 물체는 홀로그램으로만 볼 수 있습니다.'; if (looks !== c.on) look(); return c.on === 'solid' ? '실제 재질로 바꿨습니다.' : '홀로그램으로 바꿨습니다.';
    case 'apps': await menu('apps'); return '프로그램을 띄웠습니다.';
    case 'enter': { const id = c.id || (obj.def.icon && obj.def.id); return id && ICONS.some(d => d.id === id) ? enter(id) : '어떤 게임을 실행할까요?'; }
    case 'exit': if (!playing()) return '지금은 게임 중이 아닙니다.'; back(); return '나왔습니다.';
    case 'hand': if (!nine) return '야구 게임에서 쓸 수 있습니다.'; nine.stand(c.hand, true); return '';
    case 'ball': if (!nine) return '야구 게임에서 쓸 수 있습니다.'; nine.choose(c.kind); return '';
    case 'step': { await step(c.by); return `${josa(obj.def.name, '을', '를')} 띄웠습니다.`; }
    case 'camera': if (hands.on === c.on) return c.on ? '카메라가 이미 켜져 있습니다.' : '카메라가 이미 꺼져 있습니다.'; if (!$('b-cam').disabled) await camera(); return hands.on !== c.on ? '카메라를 켜지 못했습니다.' : c.on ? '카메라를 켰습니다. 손을 비춰 주세요.' : '카메라를 껐습니다.';
    case 'backdrop': if (!hands.on) return '카메라를 먼저 켜 주세요.'; setAr(c.on); return c.on ? '카메라 배경을 켰습니다.' : '카메라 배경을 껐습니다.';
    case 'scan': await live(); return obj.def === LIVE ? '스캔을 시작했습니다. 물체를 가운데에 비춰 주세요.' : '스캔을 시작하지 못했습니다.';
    case 'freeze': return obj.def !== LIVE ? '먼저 스캔을 시작해 주세요.' : freeze() ? '이 모습으로 굳혔습니다.' : '굳힐 물체가 없습니다.';
    case 'names': setOpt('names', c.on); return c.on ? '부품 이름을 켰습니다.' : '부품 이름을 껐습니다.';
    case 'photo': askPhoto(null); return '사진을 넣어 주세요.';
    case 'settings': await menu('set'); return '설정을 열었습니다.';
    case 'count': return `${josa(obj.def.name, '은', '는')} 부품 ${obj.parts.length}개로 되어 있습니다.`;
    case 'part': if (focus) return `${focus.name}입니다.`; return pointed.length ? `${pointed.map(p => p.name).join(', ')}입니다.` : '분해한 뒤 손이나 마우스로 부품을 가리켜 주세요.';
    case 'what': return `${obj.def.name}입니다.`;
    case 'help': return '물체 보여 주기, 분해, 결합, 회전, 크기 조절, 카메라와 스캔을 말로 시킬 수 있습니다.';
    case 'thanks': return '별말씀을요.';
    case 'hello': return '안녕하세요.';
    case 'deaf': setTimeout(voiceOff, 0); return '';
  }
}
let voiceTestTimer,voiceTestRun=0,voiceTestPanel=false;
function closeVoiceTestPanel(){
  voiceTestRun++;clearTimeout(voiceTestTimer);
  // 음성 자체와 마이크 세션은 그대로 둔다. 테스트 전용 표시만 닫는다.
  if(voiceTestPanel&&!voice.on)$('talk').hidden=true;
  voiceTestPanel=false;
}
function voiceOff() { voice.stop(); closeVoiceTestPanel(); clearTimeout(askT); openUntil = 0; $('talk').hidden = true; $('b-mic').hidden = false; }
async function testVoice(){
  if(document.hidden)return;
  // 음성 출력만 테스트하며 마이크/카메라를 켜지 않는다. 물리 버튼으로 음성 권한 문제도 확인한다.
  clearTimeout(voiceTestTimer);const run=++voiceTestRun;voiceTestPanel=!voice.on;
  voice.prepareReply();clearTimeout(askT);
  $('talk').hidden=false;const sample='안녕하세요. 자비스 음성 출력 테스트입니다.';
  tell('음성 출력 테스트',sample);await voice.speak(sample);
  if(run!==voiceTestRun)return;
  if(voice.on){voiceTestPanel=false;idle();}
  else if(voiceTestPanel)voiceTestTimer=setTimeout(()=>{if(run===voiceTestRun&&!voice.on&&voiceTestPanel)closeVoiceTestPanel();},5000);
}
$('b-voice-test').onclick=testVoice;
$('b-mic').onclick = mic;
async function mic() {
  if (voice.on) return voiceOff(); const b = $('b-mic'); if (document.hidden||b.disabled) return; closeVoiceTestPanel();voice.prepareReply();b.disabled = true;const epoch=mediaEpoch;
  try { if (!voice.net) toast('음성 인식 모델을 여는 중입니다. 처음에는 100MB쯤 내려받습니다.', 600000); await voice.start(); if(document.hidden||epoch!==mediaEpoch){voiceOff();return;} $('toast').hidden = true; b.hidden = true; $('talk').hidden = false; $('talk').classList.remove('hear'); tell("'자비스'라고 부르고 말씀해 주세요", ''); idle(); }
  catch (e) { voiceOff(); toast(e.say || '음성 인식을 시작하지 못했습니다. 페이지를 새로고침해 주세요.'); console.error(e); }
  finally {b.disabled = false;}
}

/* ── 게임 ── */
const screen = new Screen(); screen.onCamera=()=>camera(); let nine = null, body = null, entering = false, handMenu=false, loadingHand=null, handModelFailed=false;
const playing = () => !!nine || screen.on;
async function enter(id) { // 아이콘에서 게임으로 들어간다
  const d = ICONS.find(i => i.id === id); if (!d || entering) return ''; entering = true;
  try {
    if(!voice.on)closeVoiceTestPanel(); if (playing()) leave(); lastGame = id; ring.clear(); world.visible = false; document.body.classList.remove('menu'); for (const p of pointers.values()) {p.mode='none';p.part=p.pair=null;}
    if (d.link) { open(d.link, '_blank', 'noopener'); menu('apps', id); return `${d.name}은 새 창에서 열립니다.`; }
    if (id === 'i-nine') { await playNine(d); return '시그니처 나인을 시작합니다.'; }
    openGame(d); return `${josa(d.name, '을', '를')} 실행했습니다.`;
  } catch (e) { console.error(e); leave(); menu('apps', id); toast('게임을 시작하지 못했습니다. 페이지를 새로고침해 주세요.'); return '게임을 시작하지 못했습니다.'; }
  finally { entering = false; }
}
function openGame(d) { document.body.classList.add('play'); $('sc-name').textContent = d.name; frame(0); composer.render(); screen.open(d); if (!hands.on) toast('카메라를 켜면 엄지와 검지로 집어서 누르고, 집은 채 움직여 넘길 수 있습니다.'); }
async function playNine(d){
  handModelFailed=false;
  const [{Major},{Body}]=await Promise.all([import('./major.js'),import('./body.js')]);body ||= new Body($('video'),$('bones'));body.handShape=()=>opt.handShape!==false;body.handOverlay=()=>$('hands');body.setMode(true);
  document.body.classList.add('play','nine','major-nine');$('game').hidden=true;scan.stop();
  $('sc-name').textContent='시그니처 나인';$('sc-holo-controls').hidden=false;$('sc-status').hidden=false;
  // Same origin (also works on a localhost review server), not a copied game.
  screen.open({...d,url:new URL('/Bb/?hologram=1&engine=three&pc=1',location.origin).href});
  if(hands.on){try{await body.open()}catch(e){console.warn(e);toast('몸 인식을 열지 못했습니다. 기존 마우스 조작은 가능합니다.')}hands.rest=true}
  body.reset();$('cam').classList.toggle('tracking-on',hands.on);nine=new Major(screen,body);
  cameraLabels();if(hands.on&&body.model&&!body.cal.profile)beginCal();
}
async function playMiniNine(d) {
  const [{ Nine }, { Body }] = await Promise.all([import('./nine.js'), import('./body.js')]); body ||= new Body($('video'), $('bones')); body.handShape=()=>opt.handShape!==false;body.handOverlay=()=>$('hands'); body.setMode(false); document.body.classList.add('play', 'nine'); $('game').hidden = false; scan.stop();
  if (hands.on) { toast('몸 인식을 준비하는 중입니다.', 60000); try { await body.open(); $('toast').hidden = true; } catch (e) { console.error(e); toast('몸 인식을 열지 못해 마우스로 진행합니다.'); } hands.rest = true; }
  else $('toast').hidden = true;
  body.reset(); $('cam').classList.toggle('tracking-on', hands.on); nine = new Nine({ body }); view3d.scene = nine.scene; view3d.camera = nine.cam; bloom.strength = .3; bloom.threshold = .62; $('state').textContent = hands.on ? '머리부터 발끝까지 화면에 넣어 주세요' : ''; cameraLabels();if (!hands.on) $('g-tip').textContent = '마우스로 겨누고 눌러 던지고, 타격은 눌러서 휘두릅니다';
}
function leave() {
  handMenu=false;document.body.classList.remove('hand-menu');hands.suspend();
  document.body.classList.remove('play', 'nine','major-nine'); $('game').hidden = true; $('sc-holo-controls').hidden=true;$('sc-status').hidden=true; hands.rest = false; if (nine) { body?.reset(); showTrackingGuide(); $('cam').classList.remove('tracking-on'); if(hands.on&&!hands.model)hands.ensureModel().catch(e=>{console.warn(e);hands.stop();$('b-cam').hidden=false;}); nine.close(); nine = null; view3d.scene = scene; view3d.camera = cam; wear(obj); } screen.close();
}
let replayView={key:null,kind:null,clip:0,elapsed:0,last:0,lastDraw:0,playing:true};
function replayControls(g,t){
  const el=$('tg-review'),canvas=$('tg-replay-canvas'),st=$('tg-stage'),sel=$('tg-clip');
  const visible=!!(g?.done&&(g.replays?.length||body?.hasReplay()));
  el.hidden=!visible;document.body.classList.toggle('replaying',visible);
  $('sc-replay').disabled=!body?.hasReplay();
  if(!visible){replayView.key=null;return}
  const key=g.kind+'|'+g.finishAt+'|'+Boolean(g.replayOnly);
  if(replayView.key!==key){
    replayView={key,kind:g.kind,clip:0,elapsed:0,last:t,lastDraw:0,playing:true};
    for(const o of st.options)o.disabled=!body.replays[o.value]?.length;
    st.value=body.replays[g.kind]?.length?g.kind:[...st.options].find(o=>!o.disabled).value;
    st.disabled=!g.replayOnly;replayView.kind=st.value;fillReplayClips();
  }
  const a=body.replays[replayView.kind]||[],clip=a[replayView.clip];
  if(!clip)return;
  const dt=Math.min(100,Math.max(0,t-replayView.last));replayView.last=t;
  if(replayView.playing)replayView.elapsed=(replayView.elapsed+dt*Number($('tg-speed').value))%(clip.duration+650);
  if(t-replayView.lastDraw>=32||!replayView.lastDraw){
    renderReplay(canvas,sampleReplay(clip,Math.min(clip.duration,replayView.elapsed)),Number($('tg-view').value)*Math.PI/180,opt.handShape!==false);replayView.lastDraw=t;
  }
  $('tg-play').textContent=replayView.playing?'일시정지':'재생';$('tg-play').setAttribute('aria-pressed',String(!replayView.playing));
  const progress=Math.floor((g.gesture?.progress||0)*10)*10;
  const hint=g.ok&&!g.replayOnly?(g.gesture?.armed?(progress?'다음 단계 이동 '+progress+'%':(body.upperOnly?'왼팔을 옆으로 곧게 펴고 1초 유지':'양팔을 어깨 높이에서 좌우로 넓게 펴고 1초 유지')):(body.upperOnly?'왼팔을 내리면 다음 단계 동작이 활성화됩니다.':'두 손을 내려 놓으면 다음 단계 동작이 활성화됩니다.')):'이 탭을 닫으면 기록은 삭제됩니다.';
  if($('tg-gesture').textContent!==hint)$('tg-gesture').textContent=hint;
}
function fillReplayClips(){const a=body.replays[replayView.kind]||[],sel=$('tg-clip');sel.replaceChildren(...a.map((c,i)=>{const o=document.createElement('option');o.value=i;o.textContent=(c.attempt||1)+'회'+(c.ok?'':' (인식 실패)');return o}));replayView.clip=0;replayView.elapsed=0;replayView.lastDraw=0;sel.value='0';sel.disabled=a.length<2}
$('tg-stage').onchange=e=>{replayView.kind=e.target.value;fillReplayClips()};
$('tg-clip').onchange=e=>{replayView.clip=Number(e.target.value);replayView.elapsed=0;replayView.lastDraw=0};
$('tg-play').onclick=()=>{replayView.playing=!replayView.playing};
$('tg-view').oninput=()=>{replayView.lastDraw=0};
function advanceGuide(){
  const g=body?.guide;if(!g)return;
  if(body.upperOnly&&g.done&&g.ok&&!g.replayOnly&&g.kind!=='swing'){
    beginScan(g.kind==='cal'?'throw':'swing');return;
  }
  body.cancelGuide();nine?.clearMotion();showTrackingGuide();
}
function showTrackingGuide(t=performance.now()){
  const g=body?.guideState(t),el=$('tracking-guide');
  el.hidden=!g;document.body.classList.toggle('calibrating',!!g);replayControls(g,t);if(!g)return;
  if(body.guideAdvance){body.guideAdvance=false;advanceGuide();return;}
  const q=g.q,n=g.kind==='cal',pitch=g.kind==='throw',done=g.done,upper=body.upperOnly;
  const names={no:'머리',ls:'왼 어깨',rs:'오른 어깨',le:'왼 팔꿈치',re:'오른 팔꿈치',lw:'왼 손',rw:'오른 손',lh:'왼 골반',rh:'오른 골반',lk:'왼 무릎',rk:'오른 무릎',la:'왼 발목',ra:'오른 발목',lf:'왼 발끝',rf:'오른 발끝'};
  const pose=n?(upper?'왼쪽 어깨부터 손목까지 화면에 보여 주세요.\n왼팔을 옆으로 조금 벌리고 1.5초 멈추세요.':'카메라를 정면으로 보고 발을 어깨너비로 벌립니다.\n두 팔을 옆으로 조금 벌리고 1.5초 멈추세요.'):pitch?(upper?'왼팔을 뒤로 들고 앞으로 던지세요.\n끝까지 자연스럽게 따라갑니다.':'맨손으로 한 번 투구하세요.\n팔을 뒤로 들고 앞으로 크게 던진 뒤 끝까지 따라갑니다.'):(upper?'왼팔을 구부려 어깨 가까이 준비하세요.\n몸 앞으로 가로질러 크게 휘두르세요.':'두 손을 모아 한쪽 어깨 가까이 준비 자세를 0.5초 유지하세요.\n몸통을 돌리면서 몸 앞으로 끝까지 휘두르세요.');
  el.dataset.result=done?(g.ok?'ok':'bad'):'';
  $('tg-title').textContent=done?(g.replayOnly?'학습 모션 확인':g.ok?(n?(upper?'왼팔 보정 완료':'전신 보정 완료'):'동작 스캔 완료'):'스캔 실패'):(n?(upper?'왼팔 보정':'전신 보정'):pitch?'투구 동작 스캔':'타격 동작 스캔');
  $('tg-pose').textContent=done?(g.replayOnly?'현재 탭에서 인식한 움직임만 확인할 수 있습니다.':g.ok?(n?(upper?'다음 단계는 투구 학습입니다.':'현재 거리에서 보이는 관절을 추적합니다.'):'인식한 모션을 확인하고 다음 단계로 넘어가세요.'):'손이 가려지거나 동작이 충분하지 않았습니다. 다시 시도하세요.'):pose;
  let count='',detail='',progress=done&&g.ok?1:g.progress||0;
  if(done){
    count=g.replayOnly?'세션 기록':g.ok?'완료':'재시도 필요';
    const d=g.data||{};
    detail=g.replayOnly?'영상 저장 없음 / 관절 좌표만 재생':g.ok?(n?(upper?'왼팔 ':'전신 ')+q.total+'/'+q.total+' 관절 기준 / '+d.frames+' 프레임':pitch?'유효 '+d.frames+' 프레임 / 투구 감도 '+d.throwSpeed?.toFixed(2)+'':'유효 '+d.frames+' 프레임 / 타격 이동 기준 '+d.swingSpan?.toFixed(2)+''):'유효 '+(d.frames||0)+' 프레임';
  }else if(n){count=g.countdown>0?'준비 '+g.countdown+'초':q.all?'그대로 유지 '+Math.round(progress*100)+'%':upper?'왼쪽 어깨부터 손목까지 화면에':'전신이 보이게 이동하세요';detail=q.all?('유효 '+(g.frames||0)+' 프레임'):'확인 필요: '+(q.missing||[]).map(k=>names[k]).filter(Boolean).slice(0,5).join(', ');}
  else {const prefix=upper?(''+g.attempt+'/'+g.total+'회  '):'';count=prefix+(g.countdown>0?'준비 '+g.countdown+'초':'동작 시작! '+Math.max(0,Math.ceil((1-progress)*(body.scan.duration||3200)/1000))+'초');detail=(upper&&g.lastResult?(g.lastResult.ok?'직전 동작 인식 완료 / ':'직전 동작 부족, 다시 시도 / '):'')+'유효 '+(g.frames||0)+' 프레임 / '+(upper?'왼팔을 화면 안에 두세요':'손과 어깨를 화면 안에 두세요');}
  $('tg-count').textContent=count;$('tg-quality').textContent='실시간 관절 '+q.visible+'/'+q.total+(q.all?(upper?' / 왼팔 인식':' / 전신 인식'):q.upper?' / 왼팔 인식':' / 자세 확인');
  $('tg-detail').textContent=detail;$('tg-bar').setAttribute('aria-valuenow',String(Math.round(progress*100)));$('tg-bar').firstElementChild.style.width=(progress*100)+'%';
  $('tg-throw').hidden=!done||!body.cal.profile;$('tg-swing').hidden=!done||!body.cal.profile;$('tg-retry').hidden=!done;$('tg-next').textContent=done?(upper&&g.ok&&!g.replayOnly&&g.kind!=='swing'?(g.kind==='cal'?'다음: 투구 학습':'다음: 타격 학습'):'경기 계속'):'취소';
}
async function prepareTracking(){
  if(!nine)return false;
  if(!hands.on){await camera(true);if(!hands.on)return false;}
  if(!body.model){try{await body.open()}catch(e){toast('몸 인식 모델을 시작하지 못했습니다');return false;}}
  return true;
}
function beginCal(){body.beginCal();nine.clearMotion();showTrackingGuide();}
function beginScan(mode){if(!body.cal.profile){beginCal();return;}body.beginMotion(mode);nine.clearMotion();showTrackingGuide();}
$('g-cal').onclick=async()=>{if(await prepareTracking())beginCal()};
for(const id of ['g-cam','sc-cam'])$(id).onclick=async()=>{if(hands.on){await camera(true)}else if(await prepareTracking()&&!body.cal.profile)beginCal();cameraLabels()};
$('g-scan').onclick=async()=>{if(await prepareTracking())beginScan(nine.r.half===1?'swing':'throw')};$('sc-cal').onclick=()=> $('g-cal').click();$('sc-scan').onclick=async()=>{if(await prepareTracking())beginScan('throw')};$('sc-swing-scan').onclick=async()=>{if(await prepareTracking())beginScan('swing')};$('sc-mini').onclick=async()=>{const d=ICONS.find(i=>i.id==='i-nine');leave();await playMiniNine(d);};
$('tg-throw').onclick=()=>beginScan('throw');$('tg-swing').onclick=()=>beginScan('swing');
$('tg-retry').onclick=()=>{const k=body.guide?.kind;if(k==='cal')beginCal();else beginScan(k)};
$('tg-next').onclick=advanceGuide;
$('sc-replay').onclick=()=>{if(body?.openReplay()){nine?.clearMotion();showTrackingGuide()}};
$('g-exit').onclick = $('sc-exit').onclick = back; $('g-again').onclick = () => nine?.reset(); $('g-full').onclick = () => { const d = ICONS.find(i => i.id === 'i-nine'); leave(); playNine(d); };
for (const b of $('g-kind').children) b.onclick = () => nine?.choose(b.dataset.k); for (const b of $('g-hand').children) b.onclick = () => nine?.stand(b.dataset.h, true);
addEventListener('keydown', e => { if (!playing()) return; if(nine&&body?.guide&&e.key==='Escape'){body.cancelGuide();nine?.clearMotion();showTrackingGuide()}else if(nine&&body?.guide&&e.key==='Enter'){$('tg-next').click();} else if (e.key === 'Escape') back(); else if (nine && e.code === 'Space' && e.target.tagName !== 'BUTTON') nine.press(); else if (nine && /^Arrow(Left|Right)$/.test(e.key)) nine.step(e.key === 'ArrowRight' ? 1 : -1); e.stopImmediatePropagation(); }, true);

/* ── 설정: 이 브라우저에만 저장한다 ── */
function setOpt(k, v) { opt[k] = v; try { localStorage.setItem('hologram', JSON.stringify(opt)); } catch { /* 저장이 막혀도 이번에는 쓴다 */ } }
$('set-x').onclick = () => $('set').hidden = true;
const full = () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().catch(() => toast('전체 화면으로 바꾸지 못했습니다. F11을 눌러 주세요.'));
let ask = null; addEventListener('beforeinstallprompt', e => { e.preventDefault(); ask = e; }); // 앱으로 설치하면 윈도우를 켤 때 자동으로 띄울 수 있다
const install = async () => { ask.prompt(); await ask.userChoice; ask = null; menu('set'); };

const want = new URLSearchParams(location.search).get('obj'), app = ICONS.find(d => d.id === want); resize(); pick(want || 'suit'); if (app) pickIcon(app); else if (!want) menu('root');
const later = [...OBJECTS.map(d => () => make(d)), ...ICONS.map(d => () => own(d))], warm = () => { const f = later.shift(); if (f) setTimeout(async () => { try { await f(); } catch (e) { console.error(e); } warm(); }, 120); }; setTimeout(warm, 1500); // 다음 고리를 미리 만들어 둔다
function stopHiddenMedia(){
  screen.cancel();screen.setHandEnabled(false,!nine);handMenu=false;document.body.classList.remove('hand-menu');
  mediaEpoch++;if(hands.on||hands.stream){hands.stop();scan.stop();body?.reset();showTrackingGuide();$('cam').classList.remove('tracking-on');setAr(false);$('b-cam').hidden=false;nine?.clearMotion();cameraLabels()}
  if(voice.on||voice.stream)voiceOff();else if(voice.tts.busy){voice.cancelReply();$('talk').hidden=true;}
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopHiddenMedia()});addEventListener('pagehide',stopHiddenMedia);
(async () => { if (opt.cam) await camera(); if (opt.mic&&!document.hidden) await mic(); })();
let last = performance.now(), upAt = 0; // upAt: 두 손을 머리 위로 든 때. 그대로 두면 게임에서 나간다
function updateMotionHud(){
  if(nine){motionHud.hide();return;}
  if(screen.on){motionHud.app(screen,hands.on);return;}
  const handPointers=[...pointers.values()].filter(p=>p.kind==='hand'||p.kind==='point').filter(p=>p.mode!=='none');
  const p=handPointers.find(p=>p.part)||handPointers[0], cursor=hands.cursors().find(c=>!p||c.id===p.id);
  const hovered=cursor&&over.get(cursor.id), target=ring.on?hoverItem.get(cursor?.id)?.name:focus?.name||(hovered?.part?.out&&performance.now()-hovered.t<320?hovered.part.name:'');
  const selected=selectedPart?.out?selectedPart:null, snap=!!(selected&&p?.mode==='part'&&!p.pair&&p.far&&isSnap(selected,p.goal));
  motionHud.render({selected:selected?.name,snap,hidden:!$('set').hidden||!$('photo').hidden,mode:ring.on?'ring':obj.def===LIVE?'scan':focus?'focus':exploded?'split':'object',camera:hands.on,loading:$('b-cam').disabled,seen:hands.seen>0,target,two:handPointers.length>1,pointer:p&&{mode:p.mode,far:p.far,axis:p.intent?.axis,progress:p.intent?.progress,target:p.it?.name,part:p.part?.name},pinchProgress:cursor?.pending?cursor.pressProgress:null});
}
renderer.setAnimationLoop(t => {
  if(nine){motionHud.hide();}
  if(nine?.major){
    const want=hands.on&&!body.paused&&nine.current()?.phase==='setup';
    if(want&&!hands.model&&!loadingHand&&!handModelFailed)loadingHand=hands.ensureModel().catch(e=>{handModelFailed=true;console.warn('메뉴 손 인식 실패',e);toast('메뉴 손 인식을 시작하지 못했습니다. 카메라를 다시 켜거나 마우스를 사용하세요.');}).finally(()=>{loadingHand=null;});
    const menuHands=!!(want&&hands.model);
    if(menuHands!==handMenu){hands.suspend();screen.cancel();handMenu=menuHands;document.body.classList.toggle('hand-menu',handMenu);}
    hands.rest=!handMenu;screen.setHandEnabled(handMenu,false);
    if(handMenu){hands.tick(t);screen.hover(hands.cursors());nine.frame(Math.min(Math.max((t-last)/1000,0),.05),innerWidth/innerHeight);last=t;return;}
  }
  if (nine) { const b = hands.on && body.tick(t); if(body.guide)showTrackingGuide(t); if (hands.on) $('state').textContent = body.status; if (b) { nine.see(b, b.time); const f = b.flat; if (!nine.major && !b.calibrating && f.no.v > .5 && f.lw.v > .5 && f.rw.v > .5 && Math.min(f.lw.y, f.rw.y) > f.no.y + .08) { upAt ||= t; if (t - upAt > 1800) { upAt = 0; last = t; return back(); } } else upAt = 0; } else if (t - body.seen > 180) { upAt = 0; nine.clearMotion(); } nine.frame(Math.min(Math.max((t - last) / 1000, 0), .05), innerWidth / innerHeight); last = t; if(!nine.major)composer.render(); return; }
  hands.tick(t); if (hands.seen) awake(); if (screen.on) { screen.setHandEnabled(hands.on,true);screen.hover(hands.cursors()); updateMotionHud();last = t; return; } scan.tick(t); if (obj.def === LIVE) status(); frame(Math.min(Math.max((t - last) / 1000, 0), .05)); updateMotionHud();last = t; composer.render();
});
window.holo = { spot: spotOf, enter, leave, screen, ring, bar, menu, choose, back, camera, mic, look, freeze, setAr, get nine() { return nine; }, get body() { return body; }, opt, shape, voice, listen, explode, pick, openFile, pointers, view, hands, scan, live, fx, bloom, stage, renderer, draw: dt => { frame(dt); composer.render(); }, get obj() { return obj; }, get exploded() { return exploded; } }; // 검사와 음성 명령 연결용
