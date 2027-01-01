import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from '../world/lib/addons/environments/RoomEnvironment.js';
import { OBJECTS } from './models.js';
import { Hands } from './hands.js';
import { Scan } from './scan.js';
import { fromGlb, toParts } from './glb.js';
import { ICONS, WALL, buildWall, fromImage } from './icons.js';
import { Screen } from './screen.js';
import { plain } from './trace.mjs';
import { Voice } from './voice.js';
import { wake, parse, josa } from './command.mjs';

const $ = id => document.getElementById(id);
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const canvas = $('gl');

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
const back = new THREE.Mesh(new THREE.PlaneGeometry(30, 18), new THREE.ShaderMaterial({ transparent: true, depthWrite: false,
  vertexShader: 'varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: 'varying vec2 p;void main(){float d=length(p*vec2(.16,.24));gl_FragColor=vec4(mix(vec3(.012,.06,.13),vec3(.001,.005,.014),smoothstep(0.,1.,d)),1.);}' }));
back.position.z = -7; back.renderOrder = -9; stage.add(back);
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
  part.gap = { value: 1 }; const hi = part.hi = { value: 0 }, cache = {}; part.solids = [];
  const edges = [];
  part.node.traverse(m => {
    if (!m.isMesh) return;
    const key = m.userData.mat || 'own', [hc, b, sc, metal, rough] = MAT[key], glass = key === 'glass', own = m.userData.own, tint = m.userData.tint;
    const id = own ? own.uuid : key;
    const set = cache[id] ||= {
      holo: new THREE.ShaderMaterial({ vertexShader: holoVert, fragmentShader: holoFrag, side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        uniforms: { c: { value: new THREE.Color(tint?.[0] || hc) }, hc: { value: HOT }, b: { value: tint?.[1] ?? b }, hi, reveal, gap: part.gap, ...fx, t: time, pic: { value: +!!own?.map }, map: { value: own?.map || null } } }),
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
      uniforms: { c: m.userData.set.holo.uniforms.c, hc: { value: HOT }, hi, reveal, lit: fx.lit, thin: { value: Math.min(1, Math.max(.22, 90 / n)) } } }));
    l.userData.edge = true; l.raycast = () => {}; m.add(l);
  }
}

/* ── 물체 ── */
let now = 0, obj = null, looks = 'holo', exploded = false;
const world = new THREE.Group(); scene.add(world); // 사용자가 돌리고 키우는 축
const opt = { names: true, say: true, cam: false, mic: false }; try { Object.assign(opt, JSON.parse(localStorage.getItem('hologram'))); } catch { /* 처음 값을 쓴다 */ }
const view = { q: new THREE.Quaternion(), zoom: 1, zoomTo: 1, spin: V(0, 0, 0), born: -9, touched: false, to: null, auto: 0, still: false };
const built = new Map();

function assemble(def) {
  const parts = def.build(), root = new THREE.Group();
  for (const p of parts) { root.add(p.node); dress(p); }
  const size = () => { root.updateMatrixWorld(true); return new THREE.Box3().setFromObject(root); };
  const net = []; root.traverse(m => { if (m.isMesh && m.userData.mat !== 'glass') net.push(m); }); root.updateMatrixWorld(true);
  const area = net.map(m => { if (def.id === 'live') return 1; const k = new THREE.Box3().setFromObject(m).getSize(V()); return k.x * k.y + k.y * k.z + k.z * k.x; }), all = area.reduce((a, k) => a + k, 0);
  net.forEach((m, i) => { // 부품 겉면에 점을 뿌린다. 비추는 중에는 장마다 바뀌는 꼭짓점을 그대로 쓴다
    const u = m.userData.set.holo.uniforms, g = def.id === 'live' ? new THREE.BufferGeometry() : cloud(m, Math.ceil(13000 * area[i] / all)); if (def.id === 'live') for (const k of ['position', 'normal', 'uv']) g.setAttribute(k, m.geometry.attributes[k]);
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
  }
  return o;
}
function wear(o) { // 스캔한 물체는 사진을 입히지 않고 늘 홀로그램으로 보인다
  const look = o.def.net ? 'holo' : looks;
  o.root.traverse(m => {
    if (m.isMesh) m.material = m.userData.set[look];
    if (m.userData.edge) m.visible = look === 'holo';
  });
  stage.visible = look === 'holo'; shade.visible = look === 'solid'; bloom.strength = look === 'holo' ? .34 : .12; bloom.threshold = look === 'holo' ? .3 : .9;
}
function pick(id) {
  const def = OBJECTS.find(o => o.id === id) || ICONS.find(o => o.id === id && o.build) || (id === 'apps' && WALL.build ? WALL : custom?.id === id ? custom : id === 'live' ? LIVE : id === 'scan' && scanned || OBJECTS[0]);
  if (def !== LIVE) scan.stop();
  if (!built.has(def.id)) built.set(def.id, assemble(def));
  if (obj) world.remove(obj.root);
  obj = built.get(def.id); world.add(obj.root);
  for (const p of obj.parts) { p.pos.set(0, 0, 0); p.vel.set(0, 0, 0); p.moved.set(0, 0, 0); p.out = false; }
  obj.t = 0; exploded = false; wear(obj); home(); view.born = now;
  for (const p of pointers.values()) if (p.mode !== 'ui') p.mode = 'none';
  $('title').textContent = def.name; status();
  for (const b of [...$('dock').children, ...$('apps').children]) { const on = b.dataset.id === (def.id === 'scan' ? 'live' : def.id) || (!!def.icon && b.dataset.id === 'apps'); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }
  $('b-look').hidden = !!def.net || !!def.menu; $('b-explode').hidden = !!def.menu; $('b-go').hidden = !def.icon; document.body.classList.toggle('wall', !!def.menu); $('b-scan').hidden = def.id !== 'live' && def.id !== 'scan'; $('b-scan').textContent = def.id === 'live' ? '이 모습으로 굳히기' : '다시 비추기'; $('cam').classList.toggle('scan', def === LIVE);
  $('labels').replaceChildren(...obj.parts.map(p => { const e = document.createElement('i'); e.textContent = p.name; p.tag = e; return e; }));
}
function home() {
  view.q.setFromEuler(new THREE.Euler(obj.def.pitch ?? .12, obj.def.yaw ?? .4, 0)); view.zoomTo = 1; view.spin.set(0, 0, 0); view.auto = 0; view.touched = view.still = false; view.to = null;
  if (exploded) side(true);
  for (const p of obj.parts) p.moved.set(0, 0, 0);
}
// 층층이 쌓인 물체는 옆에서 봐야 부품이 보인다. 사용자가 직접 돌린 뒤에는 시점을 건드리지 않는다
function side(on) {
  const d = obj.def; if (d.side === undefined || view.touched) return;
  view.to = new THREE.Quaternion().setFromEuler(new THREE.Euler(d.pitch ?? .12, on ? d.side : d.yaw, 0));
}
function explode(on) {
  if (obj.def.menu) return;
  if (obj.def === LIVE) { if (!on || !freeze()) return; } // 비추는 중에 분해하면 먼저 굳힌다
  exploded = on; side(on);
  // 바깥 부품부터 떨어지고, 안쪽 부품부터 붙는다
  const far = Math.max(...obj.parts.map(p => p.dir.length())) || 1;
  for (const p of obj.parts) { p.out = on; p.at = now + (calm ? 0 : .28 * (on ? 1 - p.dir.length() / far : p.dir.length() / far)); if (!on) p.moved.set(0, 0, 0); }
  status();
}
function status() {
  if (obj.def === LIVE) { const s = scan.found ? `실시간, 초당 ${scan.fps < 9.5 ? scan.fps.toFixed(1) : Math.round(scan.fps)}장` : scan.why === 'person' ? '사람은 스캔하지 않습니다. 물체를 네모 안에 들어 주세요' : '물체를 작은 화면의 가운데 네모에 비춰 주세요'; if ($('sub').textContent !== s) $('sub').textContent = s; $('b-explode').textContent = '분해'; $('b-explode').classList.remove('on'); return; }
  if (obj.def.menu) { $('sub').textContent = '아이콘을 집거나 눌러 게임으로 들어갑니다'; return; }
  const n = obj.parts.length, out = obj.parts.filter(p => p.out).length;
  $('sub').textContent = out === 0 ? `부품 ${n}개` : out === n ? `부품 ${n}개로 분해됨` : `부품 ${n}개 중 ${n - out}개 결합됨`;
  $('b-explode').textContent = exploded ? '결합' : '분해'; $('b-explode').classList.toggle('on', exploded);
}

/* ── 조작: 손과 마우스를 같은 포인터로 다룬다 ── */
const pointers = new Map(), ray = new THREE.Raycaster(), plane = new THREE.Plane();
const ndc = (x, y) => new THREE.Vector2(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2);
const ACT = 'button';
function partAt(x, y, reach) { // 손끝은 마우스보다 부정확해서 둘레까지 살핀다
  const tries = [[0, 0]]; if (reach) for (const r of [reach * .5, reach]) for (let i = 0; i < 8; i++) tries.push([Math.cos(i * .785) * r, Math.sin(i * .785) * r]);
  for (const [dx, dy] of tries) {
    ray.setFromCamera(ndc(x + dx, y + dy), cam);
    const hit = ray.intersectObject(obj.root, true)[0];
    if (hit) return { part: obj.parts.find(p => { let n = hit.object; while (n && n !== p.node) n = n.parent; return n; }), point: hit.point };
  }
  return null;
}
const onPlane = (x, y) => { ray.setFromCamera(ndc(x, y), cam); return ray.ray.intersectPlane(plane, V()); };
const uiAt = (x, y) => document.elementFromPoint(x, y)?.closest?.(ACT);

function down(id, x, y, kind) {
  if (screen.on && kind !== 'mouse') { const p = { id, x, y, kind, mode: 'page' }; if (kind === 'point') { p.mode = 'none'; pointers.set(id, p); return; } const b = uiAt(x, y); if (b) { p.mode = 'ui'; pointers.set(id, p); b.click(); return; } if (!screen.down(x, y)) toast('이 게임은 마우스로 눌러 주세요.'); pointers.set(id, p); return; }
  view.to = null; view.auto = 0;
  const p = { id, x, y, px: x, py: y, kind, mode: 'orbit' }; pointers.set(id, p);
  if (kind === 'point') { if (uiAt(x, y) || ((obj.def.menu || obj.parts.some(q => q.out)) && partAt(x, y, 20)?.part)) { p.mode = 'none'; return; } } // 부품이나 단추를 가리킬 때는 돌리지 않는다
  if (kind === 'hand') { const b = uiAt(x, y); if (b && !/^b-(cam|mic)$/.test(b.id)) { p.mode = 'ui'; b.click(); return; } }
  if (obj.def.menu) { const h = partAt(x, y, kind === 'hand' ? 34 : 4)?.part; if (h && kind === 'hand') { p.mode = 'ui'; enter(h.go); return; } p.tap = h; p.x0 = x; p.y0 = y; }
  const hit = kind !== 'point' && obj.parts.some(q => q.out) ? partAt(x, y, kind === 'hand' ? 34 : 6) : null;
  if (hit?.part?.out && ![...pointers.values()].some(o => o.part === hit.part)) {
    p.mode = 'part'; p.part = hit.part; p.depth = hit.point.clone(); p.grab = hit.part.pos.clone().sub(local(hit.point)); hit.part.vel.set(0, 0, 0);
  } else view.spin.set(0, 0, 0);
  canvas.classList.add('hold');
}
const local = v => obj.root.worldToLocal(v.clone());
function move(id, x, y, roll) {
  const p = pointers.get(id); if (!p) return;
  p.px = p.x; p.py = p.y; p.x = x; p.y = y;
  if (p.mode === 'page') { screen.move(x, y); return; }
  if (p.mode === 'part') {
    plane.setFromNormalAndCoplanarPoint(cam.getWorldDirection(V()).negate(), p.depth);
    const at = onPlane(x, y); if (at) { p.part.pos.copy(local(at)).add(p.grab); p.part.moved.copy(p.part.pos).sub(p.part.dir); }
    return;
  }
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
function up(id) {
  const p = pointers.get(id); if (!p) return; pointers.delete(id);
  if (p.mode === 'page') screen.up(); if (p.tap && Math.hypot(p.x - p.x0, p.y - p.y0) < 8) enter(p.tap.go);
  if (p.mode === 'part') { // 제자리 가까이 놓으면 그 부품만 결합한다
    const q = p.part, near = q.pos.length() < Math.max(.16 * obj.r0, q.dir.length() * .3);
    if (near) { q.out = false; q.moved.set(0, 0, 0); q.at = 0; if (obj.parts.every(k => !k.out)) exploded = false; status(); }
  }
  if (p.mode === 'orbit' && performance.now() - (p.last || 0) > 90) view.spin.set(0, 0, 0);
  if (!pointers.size) canvas.classList.remove('hold');
}
const turn = (x, y, z) => view.q.premultiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z)));
const zoom = k => view.zoomTo = Math.min(3, Math.max(.4, view.zoomTo * k));

canvas.addEventListener('pointerdown', e => { if (nine) { nine.hover(e.clientX, e.clientY); nine.press(); return; } canvas.setPointerCapture(e.pointerId); down('m' + e.pointerId, e.clientX, e.clientY, 'mouse'); });
canvas.addEventListener('pointermove', e => { if (nine) { nine.hover(e.clientX, e.clientY); return; } mouse = { x: e.clientX, y: e.clientY }; move('m' + e.pointerId, e.clientX, e.clientY); });
for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, e => up('m' + e.pointerId));
canvas.addEventListener('pointerleave', () => mouse = null);
canvas.addEventListener('wheel', e => { e.preventDefault(); zoom(Math.exp(-e.deltaY * .0012)); }, { passive: false });
let mouse = null;
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
  const n = +e.key, k = e.key.toLowerCase();
  if (n >= 1 && n <= $('dock').children.length && !$('dock').hidden) $('dock').children[n - 1].click();
  else if (e.code === 'Space' && e.target.tagName !== 'BUTTON') { e.preventDefault(); explode(!exploded); }
  else if (k === 'r') $('b-reset').click(); else if (k === 'm') $('b-look').click();
  else return;
});
$('b-explode').onclick = () => explode(!exploded);
$('b-reset').onclick = home;
$('b-look').onclick = () => { looks = looks === 'holo' ? 'solid' : 'holo'; wear(obj); $('b-look').textContent = looks === 'holo' ? '실제 재질' : '홀로그램'; };

/* ── 손 ── */
const hands = new Hands({
  skip: lm => scan.holds(lm), video: $('video'), bones: $('bones'), overlay: $('hands'), ar: () => ar,
  down: (id, x, y, by) => down(id, x, y, by === 'point' ? 'point' : 'hand'), move, up,
  gesture: (g, d) => {
    if (screen.on) return;
    if (g === 'open' && !exploded) explode(true); if (g === 'fist' && obj.parts.some(p => p.out)) explode(false);
    if (g === 'swipe' && !obj.def.menu) { view.to = null; view.auto = 0; view.touched = true; view.spin.set(d.y * 5, d.x * 6.5, 0); }
    if (g === 'thumb') home(); if (obj.def === LIVE) return;
    if (g === 'v') step(1); if (g === 'three') $('b-look').hidden || $('b-look').click();
  },
  state: (text, active) => { if ($('state').textContent !== text) $('state').textContent = text; for (const li of $('guide').children) li.classList.toggle('on', active.has(li.dataset.g)); },
});
let ar = false, videoTex = null;
$('b-cam').onclick = async () => {
  if (hands.on) { if (obj.def === LIVE && !freeze()) pick('suit'); hands.stop(); setAr(false); $('cam').hidden = $('b-ar').hidden = true; $('b-cam').textContent = '카메라 켜기'; $('b-cam').classList.remove('on'); return; }
  $('b-cam').disabled = true; $('b-cam').textContent = '준비하는 중'; $('cam').hidden = false;
  try { await hands.start(); $('b-cam').textContent = '카메라 끄기'; $('b-cam').classList.add('on'); $('b-ar').hidden = false; }
  catch (e) { hands.stop(); $('cam').hidden = true; $('b-cam').textContent = '카메라 켜기'; toast(e.say || '손 인식을 시작하지 못했습니다. 페이지를 새로고침해 주세요.'); console.error(e); }
  $('b-cam').disabled = false;
};
function setAr(on) {
  ar = on; $('b-ar').classList.toggle('on', on);
  videoTex?.dispose(); videoTex = null;
  if (on) { videoTex = new THREE.VideoTexture($('video')); videoTex.colorSpace = THREE.SRGBColorSpace; videoTex.wrapS = THREE.RepeatWrapping; fitVideo(); }
  back.visible = !videoTex; scene.background = videoTex || BG; scene.backgroundIntensity = on ? .3 : 1;
}
function fitVideo() { // 화면을 꽉 채우고 거울처럼 뒤집는다
  const v = $('video'), k = (innerWidth / innerHeight) / (v.videoWidth / v.videoHeight), w = Math.min(1, k), h = Math.min(1, 1 / k);
  videoTex.repeat.set(-w, h); videoTex.offset.set((1 + w) / 2, (1 - h) / 2);
}
$('b-ar').onclick = () => setAr(!ar);

let toastT; function toast(s, ms = 6000) { $('toast').textContent = s; $('toast').hidden = false; clearTimeout(toastT); toastT = setTimeout(() => $('toast').hidden = true, ms); }

/* ── 실시간 스캔 ── */
const scan = new Scan($('video')), LIVE = { id: 'live', name: '실시간 스캔', net: 11, yaw: .32, pitch: .08, build: () => scan.build() };
let scanned = null, opening = false;
const step = by => { const l = obj.def.icon ? ICONS : OBJECTS, i = l.findIndex(d => d.id === obj.def.id); return show(l[i < 0 ? 0 : (i + by + l.length) % l.length].id); };
async function live() {
  if (opening) return; opening = true;
  try {
    if (!hands.on) await $('b-cam').onclick(); if (!hands.on) return;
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
$('b-scan').onclick = () => obj.def === LIVE ? freeze() : live();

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
const tray = on => { $('apps').hidden = !on; $('dock').hidden = on; };
$('file').onchange = e => { openFile(e.target.files[0]); e.target.value = ''; };
addEventListener('dragover', e => e.preventDefault());
addEventListener('drop', e => { e.preventDefault(); openFile(e.dataTransfer.files[0]); });

/* ── 선택 카드: 실제 모델을 작게 그려 그림으로 쓴다 ── */
function thumbs() {
  const W = 200, H = 150, rt = new THREE.WebGLRenderTarget(W, H, { samples: 4 }), c = new THREE.PerspectiveCamera(30, W / H, .1, 50), s = new THREE.Scene();
  rt.texture.colorSpace = THREE.SRGBColorSpace;
  const px = new Uint8Array(W * H * 4), cv = Object.assign(document.createElement('canvas'), { width: W, height: H }), g = cv.getContext('2d');
  return OBJECTS.map(def => {
    const o = assemble(def); built.set(def.id, o); const w = new THREE.Group(); w.add(o.root); s.add(w);
    looks = 'holo'; wear(o); o.root.position.copy(o.mid).negate(); w.rotation.set(def.pitch ?? .12, def.yaw ?? .4, 0);
    c.position.z = o.r0 * 3.75; renderer.setRenderTarget(rt); renderer.setClearColor(0, 0); renderer.clear(); renderer.render(s, c);
    renderer.readRenderTargetPixels(rt, 0, 0, W, H, px); renderer.setRenderTarget(null); w.remove(o.root); s.remove(w);
    const im = g.createImageData(W, H);
    for (let y = 0; y < H; y++) im.data.set(px.subarray((H - 1 - y) * W * 4, (H - y) * W * 4), y * W * 4);
    for (let i = 0; i < im.data.length; i += 4) for (let k = 0; k < 3; k++) im.data[i + k] = 255 * Math.pow(im.data[i + k] / 255, .72);
    g.putImageData(im, 0, 0); return cv.toDataURL();
  });
}
function dock() {
  const pics = thumbs();
  OBJECTS.forEach((def, i) => {
    const b = document.createElement('button'), im = new Image(), s = document.createElement('span');
    b.dataset.id = def.id; im.src = pics[i]; im.alt = ''; s.textContent = def.name; b.append(im, s); b.onclick = () => pick(def.id); $('dock').append(b);
  });
  const a = document.createElement('button'); a.dataset.id = 'apps';
  a.innerHTML = '<svg viewBox="0 0 24 24"><path d="M4 6a2 2 0 0 1 2-2h4v6H4zM14 4h4a2 2 0 0 1 2 2v4h-6zM4 14h6v6H6a2 2 0 0 1-2-2zM14 14h6v4a2 2 0 0 1-2 2h-4z"/></svg><span>내 프로그램</span>';
  a.onclick = openWall; $('dock').append(a);
  const back = document.createElement('button'); back.className = 'back'; back.textContent = '이전'; back.onclick = () => { tray(false); if (obj.def.menu) pick('suit'); }; $('apps').append(back);
  for (const def of ICONS) {
    const b = document.createElement('button'), im = new Image(), s = document.createElement('span'); b.dataset.id = def.id; im.src = def.src; im.alt = ''; s.textContent = def.card; b.append(im, s); b.onclick = () => pickIcon(def); $('apps').append(b);
  }
  const l = document.createElement('button'); l.dataset.id = 'live';
  l.innerHTML = '<svg viewBox="0 0 24 24"><path d="M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M12 7l4.5 2.5v5L12 17l-4.5-2.5v-5zM7.5 9.5L12 12l4.5-2.5M12 12v5"/></svg><span>실시간 스캔</span>';
  l.onclick = live; $('dock').append(l);
  const b = document.createElement('button'); b.dataset.id = 'mine';
  b.innerHTML = '<svg viewBox="0 0 24 24"><path d="M12 16V4M7 9l5-5 5 5M4 15v5h16v-5"/></svg><span>사진·파일 열기</span>';
  b.onclick = () => $('file').click(); $('dock').append(b);
}

/* ── 반복 ── */
function resize() {
  const d = Math.min(devicePixelRatio, 2); renderer.setPixelRatio(d); renderer.setSize(innerWidth, innerHeight, false);
  dome.userData.u.px.value = d * Math.max(.8, innerHeight / 800); composer.setPixelRatio(d); composer.setSize(innerWidth, innerHeight);
  cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); hands.resize(); $('leads').width = innerWidth * d; $('leads').height = innerHeight * d; if (videoTex) fitVideo();
}
addEventListener('resize', resize);

const ease = x => 1 - (1 - x) ** 3, tmp = V(), goal = V();
function frame(dt) {
  now += dt; time.value = now; base.material.uniforms.t.value = dome.userData.u.t.value = calm ? 0 : now; dome.rotation.y = calm ? 0 : now * .02;
  const held = new Set([...pointers.values()].filter(p => p.mode === 'part').map(p => p.part));
  // 부품: 임계 감쇠에 가까운 용수철로 움직인다
  for (const p of obj.parts) {
    if (!held.has(p) && now >= p.at) {
      goal.copy(p.out ? p.dir : tmp.set(0, 0, 0)).add(p.moved);
      if (calm) { p.pos.copy(goal); p.vel.set(0, 0, 0); }
      else for (let i = 0; i < 2; i++) { const h = dt / 2; p.vel.addScaledVector(tmp.copy(goal).sub(p.pos), 62 * h).multiplyScalar(Math.exp(-12.5 * h)); p.pos.addScaledVector(p.vel, h); }
    }
    p.node.position.copy(p.pos);
  }
  const outN = obj.parts.filter(p => p.out).length / obj.parts.length;
  obj.t += (outN - obj.t) * (1 - Math.exp(-5 * dt));
  // 회전: 놓은 뒤 관성, 가만히 두면 천천히 돈다
  const busy = [...pointers.values()].some(p => p.mode === 'orbit' || p.mode === 'part');
  if (!busy) { turn(view.spin.x * dt, view.spin.y * dt, 0); view.spin.multiplyScalar(Math.exp(-2.6 * dt)); if (view.auto) turn(0, view.auto * dt, 0); else if (!exploded && !calm && !view.still && !obj.def.menu && !hands.seen && obj.def !== LIVE) turn(0, .12 * dt, 0); }
  if (view.to) { view.q.slerp(view.to, calm ? 1 : 1 - Math.exp(-4 * dt)); if (view.q.angleTo(view.to) < .004) view.to = null; }
  view.zoom += (view.zoomTo - view.zoom) * (1 - Math.exp(-12 * dt));
  const wide = Math.min(1, cam.aspect / .85), a = calm ? 1 : Math.min(1, (now - view.born) / 1.7);
  const k = THREE.MathUtils.lerp(1.62 / obj.r0, 2.05 / obj.r1, obj.t) * wide * view.zoom * (obj.def.menu ? (innerWidth < innerHeight ? 1.45 : 1.85) : 1);
  world.quaternion.copy(view.q); world.scale.setScalar(k * (.86 + .14 * ease(a)));
  world.position.y = innerWidth < 821 ? .3 : .06;
  obj.root.position.copy(obj.mid).lerp(obj.mid1, obj.t).negate();
  reveal.value = a < 1 ? THREE.MathUtils.lerp(-2.2, 2.6, a) : 99;
  fx.lit.value = THREE.MathUtils.lerp(obj.parts.length > 10 ? .5 : obj.parts.length > 1 && !obj.def.net ? .6 : 1, 1, obj.t); // 부품이 겹쳐 있을 때는 빛이 쌓이므로 낮춘다
  world.updateMatrixWorld(true);

  // 가리킨 부품 강조
  const hot = new Set(held);
  if (obj.def.menu || obj.parts.some(p => p.out)) for (const q of [mouse && !mouse.touch ? { ...mouse, r: 6 } : null, ...hands.cursors().map(c => ({ ...c, r: 34 }))]) if (q && !uiAtSafe(q)) { const h = partAt(q.x, q.y, q.r); if (h?.part && (h.part.out || obj.def.menu)) hot.add(h.part); }
  for (const p of obj.parts) {
    p.hot += ((hot.has(p) ? 1 : 0) - p.hot) * (1 - Math.exp(-14 * dt)); p.hi.value = p.hot;
    if (looks === 'solid' && !obj.def.net) for (const m of p.solids) if (m.userData.e0) m.emissive.copy(m.userData.e0).lerp(HOT, p.hot * .3);
  }
  const aim = new Set(hands.cursors().map(c => uiAt(c.x, c.y)).filter(Boolean));
  for (const b of document.querySelectorAll(ACT)) b.classList.toggle('aim', aim.has(b));
  if (obj.def.menu) plates(hot); else labels(hot); pointed = [...hot];
}
const uiAtSafe = q => q.x === undefined || uiAt(q.x, q.y);
function plates(hot) { // 목록에서는 이름을 아이콘 바로 아래에 둔다
  leads.getContext('2d').clearRect(0, 0, leads.width, leads.height);
  for (const p of obj.parts) { const v = p.center.clone(); v.y -= 1.3; v.applyMatrix4(p.node.matrixWorld).project(cam); const e = p.tag, w = e.offsetWidth; e.style.opacity = 1; e.style.transform = `translate(${((v.x + 1) / 2 * innerWidth - w / 2).toFixed(1)}px,${((1 - v.y) / 2 * innerHeight - 10).toFixed(1)}px)`; e.classList.toggle('hot', hot.has(p)); }
}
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
});
const tell = (heard, reply) => { $('heard').textContent = heard; $('reply').textContent = reply; $('reply').hidden = !reply; };
function idle() { clearTimeout(askT); askT = setTimeout(() => voice.on && tell("'자비스'라고 부르고 말씀해 주세요", ''), 9000); }
async function listen(text) { // 이름을 불렀거나 방금 대화했을 때만 반응한다
  const w = wake(text), follow = performance.now() < openUntil, cmd = parse(w.rest, THINGS);
  if (!(w.called || ((follow || w.loose) && cmd?.sure))) return;
  let reply; if (!w.rest) reply = '네, 말씀하세요.'; else if (!cmd) reply = '알아듣지 못했습니다. 다시 말씀해 주세요.'; else { tell(text, ''); try { reply = await obey(cmd); } catch (e) { console.error(e); reply = '그 명령을 실행하지 못했습니다.'; } }
  tell(text, reply); if (!voice.on) return; if (opt.say && reply) await voice.speak(reply); openUntil = performance.now() + 8000; idle();
}
const show = async id => { const d = ICONS.find(o => o.id === id); tray(!!d); if (d) await pickIcon(d); else pick(id); return obj.def.id === id; };
const spinTo = (x, y) => { const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(x * .7, y * .785, 0)); view.auto = 0; view.spin.set(0, 0, 0); view.to = q.multiply(view.to || view.q); view.touched = view.still = true; };
async function obey(c) {
  if (playing() && !['exit', 'ball', 'enter', 'deaf', 'help', 'thanks', 'hello'].includes(c.act)) return '게임 중입니다. 나가려면 나가기라고 말씀해 주세요.';
  if (c.act !== 'enter' && c.id && c.id !== obj.def.id) { if (!await show(c.id)) return `${josa(nameOf(c.id), '을', '를')} 열지 못했습니다.`; if (c.act === 'split') await new Promise(ok => setTimeout(ok, calm ? 0 : 1300)); }
  const many = obj.parts.length > 1, out = obj.parts.some(p => p.out);
  switch (c.act) {
    case 'show': return `${josa(obj.def.name, '을', '를')} 띄웠습니다.`;
    case 'split': if (obj.def === LIVE) { explode(true); return exploded ? '굳혀서 분해했습니다.' : '먼저 물체를 비춰 주세요.'; } if (!many) return '나눌 부품이 없습니다.'; if (obj.parts.every(p => p.out)) return '이미 분해되어 있습니다.'; explode(true); return '분해했습니다.';
    case 'join': if (!out) return '이미 결합되어 있습니다.'; explode(false); return '결합했습니다.';
    case 'turn': spinTo(c.x, c.y); return '돌렸습니다.';
    case 'spin': view.to = null; view.still = false; view.touched = true; view.auto = .8; return '계속 돌리겠습니다.';
    case 'stop': view.to = null; view.auto = 0; view.spin.set(0, 0, 0); view.still = true; return '멈췄습니다.';
    case 'zoom': { const z = view.zoomTo; zoom(c.k); return view.zoomTo === z ? (c.k > 1 ? '더 키울 수 없습니다.' : '더 줄일 수 없습니다.') : c.k > 1 ? '키웠습니다.' : '줄였습니다.'; }
    case 'home': home(); return '처음 위치로 돌렸습니다.';
    case 'look': if (obj.def.net) return '스캔한 물체는 홀로그램으로만 볼 수 있습니다.'; if (looks !== c.on) $('b-look').click(); return c.on === 'solid' ? '실제 재질로 바꿨습니다.' : '홀로그램으로 바꿨습니다.';
    case 'apps': await openWall(); return '프로그램을 띄웠습니다.';
    case 'enter': { const id = c.id || (obj.def.icon && obj.def.id); return id && ICONS.some(d => d.id === id) ? enter(id) : '어떤 게임을 실행할까요?'; }
    case 'exit': if (!playing()) return '지금은 게임 중이 아닙니다.'; leave(); return '나왔습니다.';
    case 'ball': if (!nine) return '야구 게임에서 쓸 수 있습니다.'; nine.choose(c.kind); return '';
    case 'step': { await step(c.by); return `${josa(obj.def.name, '을', '를')} 띄웠습니다.`; }
    case 'camera': if (hands.on === c.on) return c.on ? '카메라가 이미 켜져 있습니다.' : '카메라가 이미 꺼져 있습니다.'; if (!$('b-cam').disabled) await $('b-cam').onclick(); return hands.on !== c.on ? '카메라를 켜지 못했습니다.' : c.on ? '카메라를 켰습니다. 손을 비춰 주세요.' : '카메라를 껐습니다.';
    case 'backdrop': if (!hands.on) return '카메라를 먼저 켜 주세요.'; setAr(c.on); return c.on ? '카메라 배경을 켰습니다.' : '카메라 배경을 껐습니다.';
    case 'scan': await live(); return obj.def === LIVE ? '스캔을 시작했습니다. 물체를 가운데에 비춰 주세요.' : '스캔을 시작하지 못했습니다.';
    case 'freeze': return obj.def !== LIVE ? '먼저 스캔을 시작해 주세요.' : freeze() ? '이 모습으로 굳혔습니다.' : '굳힐 물체가 없습니다.';
    case 'names': setOpt('names', c.on); return c.on ? '부품 이름을 켰습니다.' : '부품 이름을 껐습니다.';
    case 'photo': askPhoto(null); return '사진을 넣어 주세요.';
    case 'settings': $('set').hidden = false; return '설정을 열었습니다.';
    case 'count': return `${josa(obj.def.name, '은', '는')} 부품 ${obj.parts.length}개로 되어 있습니다.`;
    case 'part': return pointed.length ? `${pointed.map(p => p.name).join(', ')}입니다.` : '분해한 뒤 손이나 마우스로 부품을 가리켜 주세요.';
    case 'what': return `${obj.def.name}입니다.`;
    case 'help': return '물체 보여 주기, 분해, 결합, 회전, 크기 조절, 카메라와 스캔을 말로 시킬 수 있습니다.';
    case 'thanks': return '별말씀을요.';
    case 'hello': return '안녕하세요.';
    case 'deaf': setTimeout(voiceOff, 0); return '';
  }
}
function voiceOff() { voice.stop(); clearTimeout(askT); openUntil = 0; $('talk').hidden = true; $('b-mic').textContent = '음성 켜기'; $('b-mic').classList.remove('on'); }
$('b-mic').onclick = async () => {
  if (voice.on) return voiceOff(); const b = $('b-mic'); b.disabled = true; b.textContent = '준비하는 중';
  try { if (!voice.net) toast('음성 인식 모델을 여는 중입니다. 처음에는 100MB쯤 내려받습니다.', 600000); await voice.start(); $('toast').hidden = true; b.textContent = '음성 끄기'; b.classList.add('on'); $('talk').hidden = false; $('talk').classList.remove('hear'); tell("'자비스'라고 부르고 말씀해 주세요", ''); }
  catch (e) { voiceOff(); toast(e.say || '음성 인식을 시작하지 못했습니다. 페이지를 새로고침해 주세요.'); console.error(e); }
  b.disabled = false;
};

/* ── 게임 ── */
const screen = new Screen(); let nine = null, body = null, entering = false;
const playing = () => !!nine || screen.on;
async function openWall() {
  tray(true); if (!WALL.build) { toast('아이콘을 띄우는 중입니다.', 60000); try { const parts = await buildWall(); WALL.build = () => parts; } catch (e) { console.error(e); return toast('아이콘을 불러오지 못했습니다. 페이지를 새로고침해 주세요.'); } $('toast').hidden = true; } pick('apps');
}
async function enter(id) { // 아이콘에서 게임으로 들어간다
  const d = ICONS.find(i => i.id === id); if (!d || entering) return ''; entering = true;
  try {
    if (playing()) leave(); for (const p of pointers.values()) p.mode = 'none';
    if (d.link) { open(d.link, '_blank', 'noopener'); return `${d.name}은 새 창에서 열립니다.`; }
    if (id === 'i-nine') { await playNine(d); return '시그니처 나인을 시작합니다.'; }
    openGame(d); return `${josa(d.name, '을', '를')} 실행했습니다.`;
  } catch (e) { console.error(e); leave(); toast('게임을 시작하지 못했습니다. 페이지를 새로고침해 주세요.'); return '게임을 시작하지 못했습니다.'; }
  finally { entering = false; }
}
function openGame(d) { document.body.classList.add('play'); $('sc-name').textContent = d.name; screen.open(d); if (!hands.on) toast('카메라를 켜면 엄지와 검지로 집어서 누르고, 집은 채 움직여 넘길 수 있습니다.'); }
async function playNine(d) {
  const [{ Nine }, { Body }] = await Promise.all([import('./nine.js'), import('./body.js')]); body ||= new Body($('video'), $('bones')); document.body.classList.add('play', 'nine'); $('game').hidden = false; scan.stop();
  if (!hands.on) await $('b-cam').onclick(); // 카메라가 없으면 마우스로 한다
  if (hands.on) { toast('몸 인식을 준비하는 중입니다.', 60000); try { await body.open(); $('toast').hidden = true; } catch (e) { console.error(e); toast('몸 인식을 열지 못해 마우스로 진행합니다.'); } hands.rest = true; }
  else $('toast').hidden = true;
  body.seen = 0; nine = new Nine({ body }); view3d.scene = nine.scene; view3d.camera = nine.cam; bloom.strength = .42; bloom.threshold = .25; $('state').textContent = hands.on ? '어깨와 두 손이 보이게 서 주세요' : ''; if (!hands.on) $('g-tip').textContent = '마우스로 겨누고 눌러 던지고, 타격은 눌러서 휘두릅니다';
}
function leave() {
  document.body.classList.remove('play', 'nine'); $('game').hidden = true; screen.close(); hands.rest = false; if (nine) { nine.close(); nine = null; view3d.scene = scene; view3d.camera = cam; wear(obj); }
}
$('g-exit').onclick = $('sc-exit').onclick = leave; $('g-again').onclick = () => nine?.reset(); $('g-full').onclick = () => { const d = ICONS.find(i => i.id === 'i-nine'); leave(); openGame(d); };
for (const b of $('g-kind').children) b.onclick = () => nine?.choose(b.dataset.k); $('b-go').onclick = () => enter(obj.def.id);
addEventListener('keydown', e => { if (!playing()) return; if (e.key === 'Escape') leave(); else if (nine && e.code === 'Space' && e.target.tagName !== 'BUTTON') nine.press(); e.stopImmediatePropagation(); }, true);

/* ── 설정: 이 브라우저에만 저장한다 ── */
function setOpt(k, v) { opt[k] = v; try { localStorage.setItem('hologram', JSON.stringify(opt)); } catch { /* 저장이 막혀도 이번에는 쓴다 */ } const e = document.querySelector(`#set [name=${k}]`); if (e) e.checked = v; }
for (const e of document.querySelectorAll('#set input')) { e.checked = opt[e.name]; e.onchange = () => setOpt(e.name, e.checked); }
$('b-set').onclick = () => $('set').hidden = !$('set').hidden; $('set-x').onclick = () => $('set').hidden = true;
$('b-full').onclick = () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().catch(() => toast('전체 화면으로 바꾸지 못했습니다. F11을 눌러 주세요.'));
addEventListener('fullscreenchange', () => $('b-full').textContent = document.fullscreenElement ? '전체 화면 끄기' : '전체 화면');
let ask = null; addEventListener('beforeinstallprompt', e => { e.preventDefault(); ask = e; $('b-app').hidden = false; }); // 앱으로 설치하면 윈도우를 켤 때 자동으로 띄울 수 있다
$('b-app').onclick = async () => { ask.prompt(); await ask.userChoice; $('b-app').hidden = true; };

dock(); const want = new URLSearchParams(location.search).get('obj') || 'suit', app = ICONS.find(d => d.id === want); pick(want); resize(); if (app) { tray(true); pickIcon(app); }
(async () => { if (opt.cam) await $('b-cam').onclick(); if (opt.mic) await $('b-mic').onclick(); })();
let last = performance.now();
renderer.setAnimationLoop(t => {
  if (nine) { const b = hands.on && body.tick(t); if (b) { nine.see(b, performance.now()); $('state').textContent = ''; } nine.frame(Math.min(Math.max((t - last) / 1000, 0), .05), innerWidth / innerHeight); last = t; composer.render(); return; }
  hands.tick(t); if (screen.on) { screen.hover(hands.cursors()); last = t; return; } scan.tick(t); if (obj.def === LIVE) status(); frame(Math.min(Math.max((t - last) / 1000, 0), .05)); last = t; composer.render();
});
window.holo = { enter, leave, screen, openWall, get nine() { return nine; }, get body() { return body; }, opt, shape, voice, listen, explode, pick, openFile, pointers, view, hands, scan, live, fx, bloom, stage, renderer, draw: dt => { frame(dt); composer.render(); }, get obj() { return obj; }, get exploded() { return exploded; } }; // 검사와 음성 명령 연결용
