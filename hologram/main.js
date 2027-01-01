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
composer.addPass(new RenderPass(scene, cam)); composer.addPass(bloom); composer.addPass(new OutputPass());

/* 투사대: 물체 아래 빛나는 눈금 원판 */
const FLOOR = -1.95;
const base = new THREE.Mesh(new THREE.CircleGeometry(3.2, 96).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, uniforms: { t: { value: 0 } },
  vertexShader: 'varying vec2 p;void main(){p=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `varying vec2 p;uniform float t;
  float ln(float d,float w){return 1.-smoothstep(0.,w+fwidth(d),abs(d));}
  void main(){float r=length(p),a=atan(p.y,p.x);
    float k=ln(r-1.5,.008)*.9+ln(r-2.35,.005)*.5+ln(r-.55,.004)*.35;
    float tick=step(.86,fract(a*72./6.28318))*step(1.52,r)*step(r,1.6);
    float sweep=pow(fract(a/6.28318-t*.06),9.)*step(r,1.5)*.28;
    gl_FragColor=vec4(vec3(.3,.82,1.)*(k+tick*.5+sweep+.05*exp(-r*r)),(k+tick*.5+sweep+.1)*smoothstep(3.1,1.2,r)*.75);}`,
}));
base.position.y = FLOOR; scene.add(base);
const shade = new THREE.Mesh(new THREE.CircleGeometry(4, 48).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: .55 }));
shade.position.y = FLOOR + .004; shade.receiveShadow = true; scene.add(shade);

/* ── 재질: 홀로그램과 실제 재질 두 벌 ── */
const MAT = { // 홀로그램 색, 바탕 밝기 / 실제 색, 금속성, 거칠기
  white: ['#a9efff', .2, '#e4e8ea', .1, .38], dark: ['#4aa9cc', .06, '#20262b', .35, .5], metal: ['#6fd6f5', .13, '#8d979e', .95, .34],
  steel: ['#96ebff', .17, '#c9d1d6', 1, .2], rubber: ['#3c8fb0', .05, '#15181a', 0, .85], gold: ['#ffc069', .17, '#d9a64a', 1, .27],
  accent: ['#ff9d4d', .2, '#d8502a', .15, .4], navy: ['#58b6ff', .11, '#1f4277', .45, .34], board: ['#5cf0c0', .11, '#14583f', .1, .6],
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
    vec3 g=near(q,w,1.15)*ok,p=near(q,w,2.3)*ok;
    float net=max(g.x,max(g.y,g.z)),dot3=max(p.x*p.y,max(p.y*p.z,p.z*p.x));
    float s=.9+.1*sin(vW.y*150.-t*2.),e=exp(-abs(reveal-vW.y)*18.),pulse=exp(-abs(fract(t*.16)*5.-2.5-vW.y)*5.);
    float k=b*.05+.006+.012*l+net*(.07+.1*l+pulse*.16)*grid+dot3*(.38+pulse*.4)*dots+f*.22*rim+line*.55*ink+hi*.08;
    vec3 col=mix(c,hc,hi*.8)*k*s*lit*(gl_FrontFacing?1.:back)+c*e*.8;
    float a=clamp(max(col.r,max(col.g,col.b)),.0001,1.);gl_FragColor=vec4(col/a,a); }`;
const lineFrag = 'uniform vec3 c,hc;uniform float hi,reveal,lit;varying vec3 vW;void main(){if(vW.y>reveal)discard;gl_FragColor=vec4(mix(c,hc,hi),(.3+hi*.5)*lit);}';
const reveal = { value: 99 }, time = { value: 0 }, HOT = new THREE.Color('#ffb454');

function dress(part) { // 부품 하나에 두 벌의 재질과 윤곽선을 입힌다
  part.gap = { value: 1 }; const hi = part.hi = { value: 0 }, cache = {}; part.solids = [];
  const edges = [];
  part.node.traverse(m => {
    if (!m.isMesh) return;
    const key = m.userData.mat || 'own', [hc, b, sc, metal, rough] = MAT[key], glass = key === 'glass', own = m.userData.own;
    const id = own ? own.uuid : key;
    const set = cache[id] ||= {
      holo: new THREE.ShaderMaterial({ vertexShader: holoVert, fragmentShader: holoFrag, side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        uniforms: { c: { value: new THREE.Color(hc) }, hc: { value: HOT }, b: { value: b }, hi, reveal, gap: part.gap, ...fx, t: time, pic: { value: +!!own?.map }, map: { value: own?.map || null } } }),
      solid: own || new THREE.MeshPhysicalMaterial({ side: glass ? THREE.FrontSide : THREE.DoubleSide, color: sc, metalness: metal, roughness: rough, transparent: glass, opacity: glass ? .28 : 1, depthWrite: !glass,
        clearcoat: key === 'white' || key === 'navy' || key === 'accent' ? .7 : 0, clearcoatRoughness: .2, emissive: key === 'glow' ? '#8fe9ff' : key === 'screen' ? '#0d5875' : '#000', emissiveIntensity: key === 'glow' ? 1.4 : 1 }),
    };
    if (!part.solids.includes(set.solid)) { set.solid.userData.e0 = set.solid.emissive?.clone(); part.solids.push(set.solid); }
    m.userData.set = set; m.castShadow = !glass; m.receiveShadow = true;
    if (!glass && !m.userData.smooth) edges.push(m);
  });
  const lineMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fragmentShader: lineFrag,
    vertexShader: 'varying vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;gl_Position.z-=.0006*gl_Position.w;}',
    uniforms: { c: { value: new THREE.Color('#3fa9c9') }, hc: { value: HOT }, hi, reveal, lit: fx.lit } });
  for (const m of edges) { const l = new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry, 34), lineMat); l.userData.edge = true; l.raycast = () => {}; m.add(l); }
}

/* ── 물체 ── */
let now = 0, obj = null, looks = 'holo', exploded = false;
const world = new THREE.Group(); scene.add(world); // 사용자가 돌리고 키우는 축
const view = { q: new THREE.Quaternion(), zoom: 1, zoomTo: 1, spin: V(0, 0, 0), born: -9, touched: false, to: null };
const built = new Map();

function assemble(def) {
  const parts = def.build(), root = new THREE.Group();
  for (const p of parts) { root.add(p.node); dress(p); }
  const size = () => { root.updateMatrixWorld(true); return new THREE.Box3().setFromObject(root); };
  const b0 = size(), mid = b0.getCenter(V()), k = def.spread ?? .9;
  for (const p of parts) { p.dir.multiplyScalar(k); p.node.position.copy(p.dir); }
  const b1 = size(), mid1 = b1.getCenter(V());
  const o = { def, root, parts, mid, mid1, r0: b0.getSize(V()).length() / 2, r1: b1.getSize(V()).length() / 2, t: 0 };
  for (const p of parts) {
    p.gap.value = o.r0 / (def.net || 9); p.node.position.set(0, 0, 0); p.pos = V(); p.vel = V(); p.moved = V(); p.out = false; p.at = 0;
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
  shade.visible = look === 'solid'; bloom.strength = look === 'holo' ? .26 : .12; bloom.threshold = look === 'holo' ? .3 : .9;
}
function pick(id) {
  const def = OBJECTS.find(o => o.id === id) || (custom?.id === id ? custom : id === 'live' ? LIVE : id === 'scan' && scanned || OBJECTS[0]);
  if (def !== LIVE) scan.stop();
  if (!built.has(def.id)) built.set(def.id, assemble(def));
  if (obj) world.remove(obj.root);
  obj = built.get(def.id); world.add(obj.root);
  for (const p of obj.parts) { p.pos.set(0, 0, 0); p.vel.set(0, 0, 0); p.moved.set(0, 0, 0); p.out = false; }
  obj.t = 0; exploded = false; wear(obj); home(); view.born = now;
  for (const p of pointers.values()) if (p.mode !== 'ui') p.mode = 'none';
  $('title').textContent = def.name; status();
  for (const b of $('dock').children) { const on = b.dataset.id === (def.id === 'scan' ? 'live' : def.id); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }
  $('b-look').hidden = !!def.net; $('b-scan').hidden = def.id !== 'live' && def.id !== 'scan'; $('b-scan').textContent = def.id === 'live' ? '이 모습으로 굳히기' : '다시 비추기'; $('cam').classList.toggle('scan', def === LIVE);
  $('labels').replaceChildren(...obj.parts.map(p => { const e = document.createElement('i'); e.textContent = p.name; p.tag = e; return e; }));
}
function home() {
  view.q.setFromEuler(new THREE.Euler(obj.def.pitch ?? .12, obj.def.yaw ?? .4, 0)); view.zoomTo = 1; view.spin.set(0, 0, 0); view.touched = false; view.to = null;
  if (exploded) side(true);
  for (const p of obj.parts) p.moved.set(0, 0, 0);
}
// 층층이 쌓인 물체는 옆에서 봐야 부품이 보인다. 사용자가 직접 돌린 뒤에는 시점을 건드리지 않는다
function side(on) {
  const d = obj.def; if (d.side === undefined || view.touched) return;
  view.to = new THREE.Quaternion().setFromEuler(new THREE.Euler(d.pitch ?? .12, on ? d.side : d.yaw, 0));
}
function explode(on) {
  if (obj.def === LIVE) { if (!on || !freeze()) return; } // 비추는 중에 분해하면 먼저 굳힌다
  exploded = on; side(on);
  // 바깥 부품부터 떨어지고, 안쪽 부품부터 붙는다
  const far = Math.max(...obj.parts.map(p => p.dir.length())) || 1;
  for (const p of obj.parts) { p.out = on; p.at = now + (calm ? 0 : .28 * (on ? 1 - p.dir.length() / far : p.dir.length() / far)); if (!on) p.moved.set(0, 0, 0); }
  status();
}
function status() {
  if (obj.def === LIVE) { const s = scan.found ? `실시간, 초당 ${scan.fps < 9.5 ? scan.fps.toFixed(1) : Math.round(scan.fps)}장` : '물체를 작은 화면의 가운데 네모에 비춰 주세요'; if ($('sub').textContent !== s) $('sub').textContent = s; $('b-explode').textContent = '분해'; $('b-explode').classList.remove('on'); return; }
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
  view.to = null;
  const p = { id, x, y, px: x, py: y, kind, mode: 'orbit' }; pointers.set(id, p);
  if (kind === 'hand') { const b = uiAt(x, y); if (b && b.id !== 'b-cam') { p.mode = 'ui'; b.click(); return; } }
  const hit = obj.parts.some(q => q.out) ? partAt(x, y, kind === 'hand' ? 34 : 6) : null;
  if (hit?.part?.out && ![...pointers.values()].some(o => o.part === hit.part)) {
    p.mode = 'part'; p.part = hit.part; p.depth = hit.point.clone(); p.grab = hit.part.pos.clone().sub(local(hit.point)); hit.part.vel.set(0, 0, 0);
  } else view.spin.set(0, 0, 0);
  canvas.classList.add('hold');
}
const local = v => obj.root.worldToLocal(v.clone());
function move(id, x, y) {
  const p = pointers.get(id); if (!p) return;
  p.px = p.x; p.py = p.y; p.x = x; p.y = y;
  if (p.mode === 'part') {
    plane.setFromNormalAndCoplanarPoint(cam.getWorldDirection(V()).negate(), p.depth);
    const at = onPlane(x, y); if (at) { p.part.pos.copy(local(at)).add(p.grab); p.part.moved.copy(p.part.pos).sub(p.part.dir); }
    return;
  }
  if (p.mode !== 'orbit') return;
  view.touched = true;
  const other = [...pointers.values()].find(o => o !== p && o.mode === 'orbit');
  if (other) { // 두 손: 벌린 만큼 키우고, 비튼 만큼 기울인다
    const a0 = Math.atan2(p.py - other.y, p.px - other.x), a1 = Math.atan2(y - other.y, x - other.x);
    const d0 = Math.hypot(p.px - other.x, p.py - other.y), d1 = Math.hypot(x - other.x, y - other.y);
    let da = a1 - a0; if (da > Math.PI) da -= 2 * Math.PI; if (da < -Math.PI) da += 2 * Math.PI;
    if (d0 > 20) { zoom(d1 / d0); turn(0, 0, -da); }
    return;
  }
  const s = 5.4 / Math.min(innerWidth, 1300); turn((y - p.py) * s, (x - p.px) * s, 0);
  const dt = Math.max((performance.now() - (p.last || 0)) / 1000, .008); p.last = performance.now();
  view.spin.lerp(V((y - p.py) * s / dt, (x - p.px) * s / dt, 0).clampLength(0, 5), .35);
}
function up(id) {
  const p = pointers.get(id); if (!p) return; pointers.delete(id);
  if (p.mode === 'part') { // 제자리 가까이 놓으면 그 부품만 결합한다
    const q = p.part, near = q.pos.length() < Math.max(.16 * obj.r0, q.dir.length() * .3);
    if (near) { q.out = false; q.moved.set(0, 0, 0); q.at = 0; if (obj.parts.every(k => !k.out)) exploded = false; status(); }
  }
  if (p.mode === 'orbit' && performance.now() - (p.last || 0) > 90) view.spin.set(0, 0, 0);
  if (!pointers.size) canvas.classList.remove('hold');
}
const turn = (x, y, z) => view.q.premultiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z)));
const zoom = k => view.zoomTo = Math.min(3, Math.max(.4, view.zoomTo * k));

canvas.addEventListener('pointerdown', e => { canvas.setPointerCapture(e.pointerId); down('m' + e.pointerId, e.clientX, e.clientY, 'mouse'); });
canvas.addEventListener('pointermove', e => { mouse = { x: e.clientX, y: e.clientY }; move('m' + e.pointerId, e.clientX, e.clientY); });
for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, e => up('m' + e.pointerId));
canvas.addEventListener('pointerleave', () => mouse = null);
canvas.addEventListener('wheel', e => { e.preventDefault(); zoom(Math.exp(-e.deltaY * .0012)); }, { passive: false });
let mouse = null;
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
  const n = +e.key, k = e.key.toLowerCase();
  if (n >= 1 && n <= $('dock').children.length) $('dock').children[n - 1].click();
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
  down: (id, x, y) => down(id, x, y, 'hand'), move, up,
  gesture: g => { if (g === 'open' && !exploded) explode(true); if (g === 'fist' && obj.parts.some(p => p.out)) explode(false); },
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
  scene.background = videoTex || BG; scene.backgroundIntensity = on ? .3 : 1;
}
function fitVideo() { // 화면을 꽉 채우고 거울처럼 뒤집는다
  const v = $('video'), k = (innerWidth / innerHeight) / (v.videoWidth / v.videoHeight), w = Math.min(1, k), h = Math.min(1, 1 / k);
  videoTex.repeat.set(-w, h); videoTex.offset.set((1 + w) / 2, (1 - h) / 2);
}
$('b-ar').onclick = () => setAr(!ar);

let toastT; function toast(s, ms = 6000) { $('toast').textContent = s; $('toast').hidden = false; clearTimeout(toastT); toastT = setTimeout(() => $('toast').hidden = true, ms); }

/* ── 실시간 스캔 ── */
const scan = new Scan($('video')), LIVE = { id: 'live', name: '실시간 스캔', net: 13, yaw: .32, pitch: .08, build: () => scan.build() };
let scanned = null, opening = false;
async function live() {
  if (opening) return; opening = true;
  try {
    if (!hands.on) await $('b-cam').onclick(); if (!hands.on) return;
    if (!scan.net) { toast('깊이를 재는 모델을 여는 중입니다. 처음에는 90MB쯤 내려받습니다.', 600000); await scan.open(); $('toast').hidden = true; if (scan.by === 'CPU') toast('그래픽카드를 쓰지 못해 CPU로 계산합니다. 움직임이 느릴 수 있습니다.'); }
    if (hands.on) { scan.start(); pick('live'); }
  } catch (e) { console.error(e); toast('실시간 스캔을 시작하지 못했습니다. 페이지를 새로고침해 주세요.'); }
  finally { opening = false; }
}
function freeze() {
  const shape = scan.freeze(); if (!shape) { toast('굳힐 물체가 없습니다. 물체를 가운데 네모에 비춰 주세요.'); return false; }
  const q = view.q.clone(), old = built.get('scan'), { parts } = toParts([shape]); built.delete('scan');
  scanned = { id: 'scan', name: '스캔한 물체', net: 13, yaw: LIVE.yaw, pitch: LIVE.pitch, build: () => parts };
  pick('scan'); view.q.copy(q); old?.root.traverse(m => m.geometry?.dispose()); return true;
}
$('b-scan').onclick = () => obj.def === LIVE ? freeze() : live();

/* ── 내 3D 파일 ── */
let custom = null;
async function openFile(f) {
  if (!f) return;
  if (!/\.glb$/i.test(f.name)) return toast('GLB 파일만 열 수 있습니다.');
  toast('3D 파일을 부품으로 나누는 중입니다.');
  try {
    const { parts, note } = await fromGlb(await f.arrayBuffer());
    const old = built.get('mine'); built.delete('mine');
    custom = { id: 'mine', name: f.name.replace(/\.glb$/i, ''), build: () => parts };
    pick('mine'); toast(note);
    old?.root.traverse(m => m.geometry?.dispose());
  } catch (e) { console.error(e); toast('이 파일을 읽지 못했습니다. 압축하지 않은 GLB로 다시 저장해 주세요.'); }
}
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
  const l = document.createElement('button'); l.dataset.id = 'live';
  l.innerHTML = '<svg viewBox="0 0 24 24"><path d="M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M12 7l4.5 2.5v5L12 17l-4.5-2.5v-5zM7.5 9.5L12 12l4.5-2.5M12 12v5"/></svg><span>실시간 스캔</span>';
  l.onclick = live; $('dock').append(l);
  const b = document.createElement('button'); b.dataset.id = 'mine';
  b.innerHTML = '<svg viewBox="0 0 24 24"><path d="M12 16V4M7 9l5-5 5 5M4 15v5h16v-5"/></svg><span>내 3D 파일</span>';
  b.onclick = () => $('file').click(); $('dock').append(b);
}

/* ── 반복 ── */
function resize() {
  const d = Math.min(devicePixelRatio, 2); renderer.setPixelRatio(d); renderer.setSize(innerWidth, innerHeight, false);
  composer.setPixelRatio(d); composer.setSize(innerWidth, innerHeight);
  cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); hands.resize(); $('leads').width = innerWidth * d; $('leads').height = innerHeight * d; if (videoTex) fitVideo();
}
addEventListener('resize', resize);

const ease = x => 1 - (1 - x) ** 3, tmp = V(), goal = V();
function frame(dt) {
  now += dt; time.value = now; base.material.uniforms.t.value = calm ? 0 : now;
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
  if (!busy) { turn(view.spin.x * dt, view.spin.y * dt, 0); view.spin.multiplyScalar(Math.exp(-2.6 * dt)); if (!exploded && !calm && !hands.seen && obj.def !== LIVE) turn(0, .12 * dt, 0); }
  if (view.to) { view.q.slerp(view.to, calm ? 1 : 1 - Math.exp(-4 * dt)); if (view.q.angleTo(view.to) < .004) view.to = null; }
  view.zoom += (view.zoomTo - view.zoom) * (1 - Math.exp(-12 * dt));
  const wide = Math.min(1, cam.aspect / .85), a = calm ? 1 : Math.min(1, (now - view.born) / .9);
  const k = THREE.MathUtils.lerp(1.62 / obj.r0, 2.05 / obj.r1, obj.t) * wide * view.zoom;
  world.quaternion.copy(view.q); world.scale.setScalar(k * (.86 + .14 * ease(a)));
  world.position.y = innerWidth < 821 ? .3 : .06;
  obj.root.position.copy(obj.mid).lerp(obj.mid1, obj.t).negate();
  reveal.value = a < 1 ? THREE.MathUtils.lerp(-2.2, 2.6, ease(a)) : 99;
  fx.lit.value = THREE.MathUtils.lerp(obj.parts.length > 10 ? .42 : obj.parts.length > 1 && !obj.def.net ? .6 : 1, 1, obj.t); // 부품이 겹쳐 있을 때는 빛이 쌓이므로 낮춘다
  world.updateMatrixWorld(true);

  // 가리킨 부품 강조
  const hot = new Set(held);
  if (obj.parts.some(p => p.out)) for (const q of [mouse && !mouse.touch ? { ...mouse, r: 6 } : null, ...hands.cursors().map(c => ({ ...c, r: 34 }))]) if (q && !uiAtSafe(q)) { const h = partAt(q.x, q.y, q.r); if (h?.part?.out) hot.add(h.part); }
  for (const p of obj.parts) {
    p.hot += ((hot.has(p) ? 1 : 0) - p.hot) * (1 - Math.exp(-14 * dt)); p.hi.value = p.hot;
    if (looks === 'solid' && !obj.def.net) for (const m of p.solids) if (m.userData.e0) m.emissive.copy(m.userData.e0).lerp(HOT, p.hot * .3);
  }
  const aim = new Set(hands.cursors().map(c => uiAt(c.x, c.y)).filter(Boolean));
  for (const b of document.querySelectorAll(ACT)) b.classList.toggle('aim', aim.has(b));
  labels(hot);
}
const uiAtSafe = q => q.x === undefined || uiAt(q.x, q.y);
function labels(hot) { // 이름은 물체 양옆에 세우고 선으로 잇는다. 좁은 화면에서는 가리킨 부품만 보인다
  const few = innerWidth < 821, list = [], g = $('leads').getContext('2d'), d = Math.min(devicePixelRatio, 2);
  g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, innerWidth, innerHeight);
  for (const p of obj.parts) {
    const show = hot.has(p) || (!few && p.out && obj.t > .6);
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

dock(); pick(new URLSearchParams(location.search).get('obj') || 'suit'); resize();
let last = performance.now();
renderer.setAnimationLoop(t => {
  hands.tick(t); scan.tick(t); if (obj.def === LIVE) status(); frame(Math.min(Math.max((t - last) / 1000, 0), .05)); last = t; composer.render();
});
window.holo = { explode, pick, openFile, pointers, view, hands, scan, live, fx, bloom, renderer, draw: dt => { frame(dt); composer.render(); }, get obj() { return obj; }, get exploded() { return exploded; } }; // 검사와 음성 명령 연결용
