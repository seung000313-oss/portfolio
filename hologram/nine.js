// 시그니처 나인 홀로그램 판. 카메라 앞에서 던지고 휘둘러 3이닝을 치른다.
import * as THREE from 'three';
import { PITCH, ZONE, inZone, flight, ballAt, Throw, Swing, strike, batter, fielders, FENCE, Rules } from './ball.mjs';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), $ = id => document.getElementById(id), UP = V(0, 1, 0), LAG = 90; // LAG: 카메라 영상이 늦게 들어오는 시간(ms)
const glow = (color, k = 1) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { c: { value: new THREE.Color(color) }, k: { value: k } },
  vertexShader: 'varying vec3 n,v,w;void main(){vec4 m=modelViewMatrix*vec4(position,1.);n=normalize(normalMatrix*normal);v=normalize(-m.xyz);w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*m;}',
  fragmentShader: 'uniform vec3 c;uniform float k;varying vec3 n,v,w;void main(){float f=1.-abs(dot(normalize(n),normalize(v))),s=.8+.2*sin(w.y*190.);gl_FragColor=vec4(c*(.07+.75*f*f)*s*k,1.);}' });
const lines = (pts, color, o = 1, loop = false) => { const g = new THREE.BufferGeometry().setFromPoints(pts), m = new THREE.LineBasicMaterial({ color, transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false }); return loop ? new THREE.LineLoop(g, m) : new THREE.Line(g, m); };
const arc = (r, a0, a1, y, n = 64) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / n, q = typeof r === 'function' ? r(a) : r; return V(Math.sin(a) * q, y, -Math.cos(a) * q); });

/* 사람: 관절을 이은 마디. 앞(-z)을 보고 선 자세가 기본이다 */
const REST = { no: [0, 1.62, 0], ls: [-.19, 1.42, 0], rs: [.19, 1.42, 0], le: [-.27, 1.14, 0], re: [.27, 1.14, 0], lw: [-.25, .9, -.08], rw: [.25, .9, -.08], lh: [-.12, .92, 0], rh: [.12, .92, 0], lk: [-.16, .48, -.04], rk: [.16, .48, -.04], la: [-.19, .06, 0], ra: [.19, .06, 0] };
const LIMB = [['ls', 'le', .052], ['le', 'lw', .042], ['rs', 're', .052], ['re', 'rw', .042], ['lh', 'lk', .075], ['lk', 'la', .055], ['rh', 'rk', .075], ['rk', 'ra', .055]];
class Figure {
  constructor(color, k = 1) {
    this.root = new THREE.Group(); this.j = Object.fromEntries(Object.entries(REST).map(([n, p]) => [n, V(...p)])); const mat = this.mat = glow(color, k), add = g => { const m = new THREE.Mesh(g, mat); m.frustumCulled = false; this.root.add(m); return m; };
    this.head = add(new THREE.SphereGeometry(.115, 20, 14)); this.cap = add(new THREE.CylinderGeometry(.12, .125, .07, 20)); this.body = add(new THREE.CylinderGeometry(.2, .15, 1, 18, 4).scale(1, 1, .6)); this.hip = add(new THREE.SphereGeometry(.16, 18, 12).scale(1, .7, .7));
    this.limb = LIMB.map(([a, b, r]) => [a, b, add(new THREE.CapsuleGeometry(r, 1, 4, 12))]);
    this.bat = add(new THREE.CylinderGeometry(.036, .014, .86, 14).translate(0, .43, 0)); this.bat.material = glow('#ffcf7a', 1.6); this.bat.visible = false; this.batDir = V(0, 1, 0); this.show();
  }
  show() {
    const j = this.j, mid = (a, b) => a.clone().add(b).multiplyScalar(.5), s = mid(j.ls, j.rs), h = mid(j.lh, j.rh), side = j.rs.clone().sub(j.ls).normalize();
    for (const [a, b, m] of this.limb) { const d = j[b].clone().sub(j[a]), l = d.length() || .01; m.position.copy(j[a]).addScaledVector(d, .5); m.quaternion.setFromUnitVectors(UP, d.normalize()); m.scale.set(1, l, 1); }
    const up = s.clone().sub(h), l = up.length() || .01; up.normalize(); this.body.position.copy(h).addScaledVector(up, l / 2); this.body.scale.y = l; const z = side.clone().cross(up).normalize(), x = up.clone().cross(z); this.body.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, up, z));
    this.hip.position.copy(h); this.head.position.copy(s).addScaledVector(up, .24).lerp(j.no, .35); this.cap.position.copy(this.head.position).addScaledVector(UP, .08);
    if (this.bat.visible) { this.bat.position.copy(mid(j.lw, j.rw)); this.bat.quaternion.setFromUnitVectors(UP, this.batDir.clone().normalize()); }
  }
  pose(p, k = 1) { for (const n in REST) this.j[n].lerp(new THREE.Vector3(...(p[n] || REST[n])), k); this.show(); }
  follow(s, k = .55) { // 카메라 속 내 몸. 안 보이는 다리는 서 있는 자세로 둔다
    const hip = V((s.lh.x + s.rh.x) / 2, (s.lh.y + s.rh.y) / 2, (s.lh.z + s.rh.z) / 2);
    for (const n in REST) { const leg = /[ka]$/.test(n), q = s[n]; if (leg && q.v < .6) this.j[n].lerp(new THREE.Vector3(...REST[n]), .2); else if (q.v > .25 || !leg) this.j[n].lerp(V(q.x - hip.x, q.y - hip.y + .92, q.z - hip.z), k); } this.show();
  }
}
const mix = (a, b, t) => { const o = {}; for (const n in REST) { const p = a[n] || REST[n], q = b[n] || REST[n]; o[n] = p.map((v, i) => v + (q[i] - v) * t); } return o; };
const along = (keys, t) => { let i = 0; while (i < keys.length - 2 && t > keys[i + 1][0]) i++; const [a, p] = keys[i], [b, q] = keys[i + 1], u = Math.min(1, Math.max(0, (t - a) / (b - a))); return mix(p, q, u * u * (3 - 2 * u)); };
// 투수 동작(0~1, 0.72에서 공을 놓는다)과 타자 동작(0~1)
const WIND = [[0, { lw: [-.06, 1.2, -.24], rw: [.06, 1.2, -.24], le: [-.25, 1.15, -.1], re: [.25, 1.15, -.1] }], [.35, { lw: [-.05, 1.3, -.22], rw: [.07, 1.28, -.2], le: [-.27, 1.2, -.08], re: [.27, 1.2, -.05], lk: [-.12, 1.0, -.3], la: [-.13, .62, -.22] }],
  [.6, { lw: [-.35, 1.35, -.62], le: [-.3, 1.38, -.32], rw: [.5, 1.68, .28], re: [.5, 1.42, .16], lk: [-.15, .55, -.55], la: [-.16, .12, -.85], rk: [.17, .42, .15], ra: [.18, .06, .3] }], [.72, { lw: [-.3, 1.1, -.2], le: [-.33, 1.2, -.1], rw: [.32, 1.72, -.62], re: [.36, 1.5, -.28], ls: [-.2, 1.34, .02], rs: [.17, 1.4, -.14], lk: [-.15, .46, -.6], la: [-.16, .06, -.82], ra: [.18, .1, .4] }],
  [1, { lw: [-.35, .95, .1], le: [-.32, 1.15, .05], rw: [-.22, .66, -.72], re: [.1, .95, -.6], ls: [-.22, 1.22, -.12], rs: [.12, 1.16, -.4], no: [0, 1.42, -.4], lk: [-.15, .46, -.6], la: [-.16, .06, -.82], ra: [.2, .35, .35] }]];
const HIT = [[0, { ls: [-.1, 1.38, -.17], rs: [.1, 1.4, .17], lw: [.16, 1.46, .2], rw: [.18, 1.5, .26], le: [.1, 1.2, -.12], re: [.34, 1.3, .3], lk: [-.06, .48, -.26], la: [-.04, .06, -.34], rk: [.06, .48, .26], ra: [.04, .06, .34] }],
  [.5, { ls: [-.17, 1.38, .06], rs: [.18, 1.36, -.08], lw: [-.2, 1.0, -.5], rw: [-.16, .98, -.46], le: [-.3, 1.15, -.24], re: [.08, 1.08, -.34], lk: [-.1, .48, -.28], la: [-.06, .06, -.4], rk: [.08, .44, .2], ra: [.06, .1, .34] }], [1, { ls: [.05, 1.4, .18], rs: [.02, 1.38, -.2], lw: [-.34, 1.5, .1], rw: [-.3, 1.46, .04], le: [-.22, 1.35, .22], re: [-.2, 1.26, -.2], lk: [-.1, .48, -.28], la: [-.06, .06, -.4], ra: [.06, .12, .3] }]];

export class Nine {
  constructor({ body, exit, say }) {
    Object.assign(this, { body, exit, say }); this.scene = new THREE.Scene(); this.scene.background = new THREE.Color('#010712'); this.cam = new THREE.PerspectiveCamera(42, 1, .1, 400); this.build(); this.reset();
  }
  reset() { this.r = new Rules(); this.throw = new Throw(); this.swing = new Swing(); this.kind = 'fast'; this.last = []; this.aim = { x: 0, y: .8 }; this.state = null; this.side(); }
  build() {
    const S = this.scene, add = o => (S.add(o), o), ground = new THREE.Mesh(new THREE.PlaneGeometry(320, 320).rotateX(-Math.PI / 2).translate(0, -.01, -50), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: 'varying vec2 p;void main(){p=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'varying vec2 p;float g(vec2 q){vec2 f=abs(fract(q-.5)-.5)/fwidth(q);return 1.-smoothstep(.3,1.4,min(f.x,f.y));}void main(){float r=length(p),a=atan(p.x,-p.y),in1=step(abs(a),.786);float k=g(p/2.)*.1*smoothstep(34.,4.,r)+g(p/8.)*.13*smoothstep(150.,20.,r);vec3 c=mix(vec3(.03,.2,.5),vec3(.05,.42,.45),in1)*(.05*smoothstep(130.,10.,r)+k);gl_FragColor=vec4(c,1.);}' })); add(ground);
    const d = 27.43 * Math.SQRT1_2, B = [V(d, .02, -d), V(0, .02, -2 * d), V(-d, .02, -d)], c = '#7fe6ff';
    add(lines([V(), ...B], c, .7, true)); for (const s of [-1, 1]) add(lines([V(), V(s * 69.3, .02, -69.3)], c, .8)); add(lines(arc(29, -1.15, 1.15, .02).map(p => p.add(V(0, 0, -6))), c, .35)); // 내야 흙
    this.base = B.map(p => { const m = new THREE.Mesh(new THREE.BoxGeometry(.9, .12, .9).rotateY(Math.PI / 4), glow('#9aecff', 1.4)); m.position.copy(p); return add(m); });
    add(lines([[-.215, 0], [.215, 0], [.215, .22], [0, .43], [-.215, .22]].map(([x, z]) => V(x, .02, z)), '#eafcff', 1, true)); for (const s of [-1, 1]) add(lines([[.3, -.9], [1.5, -.9], [1.5, .9], [.3, .9]].map(([x, z]) => V(x * s, .02, z)), c, .45, true));
    this.mound = new THREE.Group(); this.mound.add(lines(arc(2.7, -Math.PI, Math.PI, .03), c, .5), lines([[-.3, 0], [.3, 0], [.3, .15], [-.3, .15]].map(([x, z]) => V(x, .1, z)), '#eafcff', 1, true)); add(this.mound);
    for (const y of [0, 1.2, 2.5]) add(lines(arc(FENCE, -.785, .785, y), c, y ? .5 : .8)); for (const a of [-.785, -.52, -.26, 0, .26, .52, .785]) add(lines([V(Math.sin(a) * FENCE(a), 0, -Math.cos(a) * FENCE(a)), V(Math.sin(a) * FENCE(a), 2.5, -Math.cos(a) * FENCE(a))], c, .6));
    for (let i = 0; i < 7; i++) add(lines(arc(a => FENCE(a) + 6 + i * 5, -1.9, 1.9, 4 + i * 3.1, 90), '#2f8fd8', .42 - i * .035)); // 관중석
    const n = 5200, P = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const near = i % 4 === 0, a = near ? 1.95 + Math.random() * 2.38 : (Math.random() - .5) * 3.8, k = Math.random() * 6.4, q = near ? 20 + k * 3 : FENCE(a) + 6 + k * 5; P.set([Math.sin(a) * q, near ? 2.5 + k * 1.6 : 4.6 + k * 3.1, -Math.cos(a) * q], i * 3); }
    this.crowd = add(new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(P, 3)), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: { value: 0 }, joy: { value: 0 } }, vertexShader: 'uniform float t,joy;varying float k;void main(){float h=fract(sin(float(gl_VertexID)*12.99)*437.5);k=.25+.5*h*(.6+.4*sin(t*(1.+h*3.)+h*40.))+joy*.5;vec3 p=position;p.y+=joy*abs(sin(t*9.+h*20.))*1.2;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);gl_PointSize=1.5+h*1.6;}', fragmentShader: 'varying float k;void main(){gl_FragColor=vec4(vec3(.35,.75,1.)*k*smoothstep(.5,.1,length(gl_PointCoord-.5)),1.);}' })));
    for (let i = 0; i < 7; i++) add(lines(arc(20 + i * 3, 1.95, 4.33, 2.2 + i * 1.6, 60), '#2f8fd8', .42 - i * .035)); // 홈 뒤 관중석
    for (const a of [-1.25, -.62, .62, 1.25]) { const q = FENCE(a) + 42, x = Math.sin(a) * q, z = -Math.cos(a) * q; add(lines([V(x, 0, z), V(x, 44, z)], c, .4)); const m = new THREE.Mesh(new THREE.BoxGeometry(9, 5, .4), glow('#dff8ff', 1.5)); m.position.set(x, 46, z); m.lookAt(0, 0, 0); add(m); } // 조명탑
    this.me = new Figure('#7fe6ff', 1.25); this.foe = new Figure('#ff9a5c', 1.5); this.catcher = new Figure('#58b6ff', .8); this.men = fielders.map(f => { const m = new Figure('#58b6ff', 1.2); m.root.position.set(f.x, 0, f.z); m.root.lookAt(0, 0, 0); m.root.rotateY(Math.PI); return m; }); this.runners = [0, 1, 2].map(i => { const m = new Figure('#ffd27a', 1.4); m.root.position.copy(B[i]).add(V(0, 0, .3)); return m; });
    for (const f of [this.me, this.foe, this.catcher, ...this.men, ...this.runners]) S.add(f.root); this.catcher.pose({ no: [0, 1.0, 0], ls: [-.19, .82, 0], rs: [.19, .82, 0], le: [-.25, .62, -.2], re: [.25, .62, -.1], lw: [-.1, .75, -.42], rw: [.2, .6, -.2], lh: [-.12, .36, .1], rh: [.12, .36, .1], lk: [-.32, .46, -.25], rk: [.32, .46, -.25], la: [-.26, .06, 0], ra: [.26, .06, 0] });
    this.ball = new THREE.Group(); const core = new THREE.Mesh(new THREE.SphereGeometry(.042, 16, 12), new THREE.MeshBasicMaterial({ color: '#ffffff' })), halo = new THREE.Mesh(new THREE.SphereGeometry(.085, 16, 12), glow('#ffcf7a', 2.4)); this.ball.add(core, halo); add(this.ball);
    this.trail = add(new THREE.Line(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(90 * 3), 3)), new THREE.LineBasicMaterial({ color: '#ffb454', transparent: true, opacity: .8, blending: THREE.AdditiveBlending, depthWrite: false }))); this.trail.frustumCulled = false; this.track = [];
    const { x, lo, hi } = ZONE, z = .22, f = (w, a, b, o) => lines([V(-w, a, z), V(w, a, z), V(w, b, z), V(-w, b, z)], c, o, true); this.zone = new THREE.Group(); this.zone.add(f(x, lo, hi, 1)); for (const k of [1, 2]) this.zone.add(lines([V(-x, lo + (hi - lo) * k / 3, z), V(x, lo + (hi - lo) * k / 3, z)], c, .3), lines([V(-x + 2 * x * k / 3, lo, z), V(-x + 2 * x * k / 3, hi, z)], c, .3)); add(this.zone);
    this.ring = add(new THREE.Mesh(new THREE.TorusGeometry(1, .03, 8, 48), new THREE.MeshBasicMaterial({ color: '#ffb454', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }))); this.ring.position.z = z;
  }
  side() { // 공수 교대: 시점과 사람의 자리를 바꾼다
    const bat = this.r.half === 1; this.zone.scale.x = 1; this.mound.position.z = bat ? -18.44 : -9.4;
    this.me.bat.visible = bat; this.foe.bat.visible = !bat; this.me.root.rotation.y = bat ? 0 : Math.PI; this.foe.root.rotation.y = bat ? Math.PI : 0;
    if (bat) { this.me.root.position.set(-.82, 0, .1); this.foe.root.position.set(0, .2, -18.44); this.at = V(.1, 1.72, 3.5); this.eye = V(0, 1.15, -12); this.fov = 40; } else { this.me.root.position.set(.95, .15, -9.3); this.foe.root.position.set(.78, 0, .1); this.at = V(-.15, 1.95, -12); this.eye = V(-.05, .85, 0); this.fov = 32; }
    this.catcher.root.position.set(0, 0, 1.35); this.catcher.root.visible = !bat; this.me.pose(REST_BAT(bat)); this.foe.pose(bat ? WIND[0][1] : HIT[0][1]); this.foe.batDir.set(.25, 1, .3);
    this.cam.position.copy(this.at); this.go('wait', 1400); this.talk(bat ? '공격' : '수비', bat ? '공이 네모에 닿을 때 두 손을 모아 옆으로 휘두르세요' : '한 손으로 겨누고, 다른 손을 어깨 위로 들었다가 아래로 뿌리세요');
  }
  go(s, ms = 0) { this.state = s; this.t0 = performance.now(); this.until = this.t0 + ms; }
  talk(big, small) { $('g-big').textContent = big; if (small !== undefined) $('g-tip').textContent = small; $('g-big').classList.remove('pop'); void $('g-big').offsetWidth; $('g-big').classList.add('pop'); this.board(); }
  board() {
    const r = this.r; $('g-score').textContent = `상대 ${r.score[0]} : ${r.score[1]} 나`; $('g-inn').textContent = r.over ? '경기 끝' : `${r.inning}회${r.half ? '말' : '초'}`; for (const [id, n, m] of [['g-b', r.balls, 3], ['g-s', r.strikes, 2], ['g-o', r.outs, 2]]) $(id).textContent = '●'.repeat(Math.min(n, m)) + '○'.repeat(Math.max(0, m - n));
    this.runners.forEach((m, i) => m.root.visible = !!r.bases[i]); document.querySelectorAll('#g-bases i').forEach((e, i) => e.classList.toggle('on', !!r.bases[i])); $('g-kind').hidden = r.half === 1 || r.over; for (const b of $('g-kind').children) b.classList.toggle('on', b.dataset.k === this.kind); $('g-again').hidden = !r.over;
  }
  choose(k) { if (PITCH[k]) { this.kind = k; this.board(); } }

  // 몸이나 마우스에서 들어온 동작
  see(b, now) {
    this.me.follow(b.solid); const bat = this.r.half === 1;
    if (bat) { const j = this.me.j, m = j.lw.clone().add(j.rw).multiplyScalar(.5), s = j.ls.clone().add(j.rs).multiplyScalar(.5), d = m.sub(s); d.y += .55; this.me.batDir.lerp(d.normalize(), .5); this.me.show(); const s2 = this.swing.update(b.flat, now); if (s2) this.hit({ at: s2.at - LAG, y: this.height(s2.y), power: .8 + Math.min(.32, s2.speed / 40) }); }
    else { const arm = this.throw.main || 'r', g = arm === 'r' ? 'l' : 'r', w = b.flat[g + 'w'], h = b.flat[g + 's'], u = this.throw.arm.l.unit || .2; if (w.v > .4 && !this.throw.ready || (w.v > .4 && b.flat[arm + 'w'].y > b.flat[arm + 's'].y)) this.point((w.x - (b.flat.ls.x + b.flat.rs.x) / 2) / u * .28, .8 + ((w.y - h.y) / u + .35) * .5); const t = this.throw.update(b.flat, now); if (t) { this.throw.main = t.arm; this.pitch(t); } }
  }
  height(y) { return Math.min(1.25, Math.max(.35, 1.2 + y * .42)); } // 어깨에서 잰 손 높이를 방망이 높이로
  point(x, y) { if (this.state !== 'aim') return; this.aim.x += (Math.max(-.5, Math.min(.5, x)) - this.aim.x) * .25; this.aim.y += (Math.max(.15, Math.min(1.45, y)) - this.aim.y) * .25; }
  pitch({ kmh, arm = 'r' }) {
    if (this.state !== 'aim') return; const k = PITCH[this.kind], v = kmh * k.kmh / 148, wild = .05 + Math.max(0, kmh - 145) * .006, j = this.me.j[arm + 'w'];
    $('g-big').textContent = ''; this.to = V(this.aim.x + (Math.random() + Math.random() - 1) * wild, this.aim.y + (Math.random() + Math.random() - 1) * wild, .22); this.from = V(.95 - j.x, 1.75, -9.0); this.side1 = -1; this.kmh = v; this.T = flight(v) * .9; this.same = this.last.at(-1) === this.kind ? (this.last.at(-2) === this.kind ? 2 : 1) : 0; this.last.push(this.kind);
    this.plan = batter({ x: this.to.x, y: this.to.y, kind: this.kind, kmh: v, same: this.same, strikes: this.r.strikes }); this.track = []; this.sound('throw'); this.go('fly'); $('g-tip').textContent = `${k.name} ${Math.round(v)}km/h`;
  }
  serve() { $('g-big').textContent = ''; const ks = Object.keys(PITCH), k = ks[Math.random() < .45 ? 0 : 1 + Math.random() * 3 | 0], zone = Math.random() < .68; this.kindAi = k; this.kmh = PITCH[k].kmh + (Math.random() - .5) * 8; this.to = V((Math.random() - .5) * (zone ? .44 : .95), zone ? .55 + Math.random() * .5 : Math.random() < .5 ? .3 : 1.28, .22); this.from = V(-.32, 1.95, -17.75); this.side1 = 1; this.T = flight(this.kmh); this.done = null; this.track = []; this.sound('throw'); this.go('fly'); $('g-tip').textContent = `${PITCH[k].name} ${Math.round(this.kmh)}km/h`; }
  hit(s) { if (this.r.half !== 1) return; this.sound('swing'); this.mark = performance.now(); if (this.state !== 'fly' || this.done) return; const err = s.at - (this.t0 + this.T); if (err < -420) { this.done = { kind: 'miss', early: true }; return; } this.done = strike(err, this.to.y - (s.y ?? this.to.y), s.power ?? 1); this.done.err = err; }

  settle(res) { // 공 하나의 결과를 규칙에 넣고 화면에 알린다
    const half = this.r.half, word = this.r.apply(res.kind), tip = res.kind === 'miss' && res.err !== undefined ? (res.err < 0 ? '조금 빨랐습니다' : '조금 늦었습니다') : res.kind === 'miss' && res.early ? '너무 빨랐습니다' : res.far ? `비거리 ${Math.round(res.far)}m, 타구 속도 ${Math.round(res.kmh)}km/h` : undefined;
    this.talk(this.r.over ? (this.r.score[1] > this.r.score[0] ? '승리' : this.r.score[1] < this.r.score[0] ? '패배' : '무승부') : word, tip); if (this.r.over) { this.go('over'); this.joy = 1; return; } this.turn = this.r.half !== half; if (/안타|루타|홈런/.test(word) && half) this.joy = 1; this.go('wait', this.turn ? 2200 : res.path ? 1700 : 1300);
  }
  frame(dt, aspect) {
    const now = performance.now(), t = now - this.t0, bat = this.r.half === 1, c = this.crowd.material.uniforms; c.t.value += dt; this.joy = Math.max(0, (this.joy || 0) - dt * .35); c.joy.value = this.joy; let eye = this.eye, at = this.at;
    this.zone.visible = this.state !== 'hit'; this.ring.visible = false; this.ball.visible = this.state === 'fly' || this.state === 'hit';
    if (this.state === 'wait' && now > this.until) { if (this.turn) { this.turn = false; this.side(); } else if (bat) { this.go('wind'); } else { this.go('aim'); this.foe.pose(HIT[0][1]); this.foe.batDir.set(.25, 1, .3); } }
    if (this.state === 'wind') { const u = t / 1500; this.foe.pose(along(WIND, Math.min(u, .72))); if (u >= .72) this.serve(); }
    if (this.state === 'aim') { this.ring.visible = true; this.ring.position.set(this.aim.x, this.aim.y, .22); this.ring.scale.setScalar(.09 + .012 * Math.sin(now / 130)); }
    if (this.state === 'fly') {
      const k = bat ? this.kindAi : this.kind, over = Math.max(0, t - this.T), u = Math.min(t, this.T) / this.T + Math.min(over, 260) / this.T * .16, p = ballAt(this.from, this.to, k, Math.min(u, 1), this.side1); if (u > 1) p.z += (u - 1) * 18; this.ball.position.set(p.x, p.y, p.z); // 카메라로 본 스윙은 늦게 들어오므로 홈플레이트에서 잠깐 늦춘다
      if (bat) { this.foe.pose(along(WIND, .72 + Math.min(.28, t / 1400))); this.ring.visible = t < this.T; this.ring.position.set(this.to.x, this.to.y, .22); this.ring.scale.setScalar(.07 + .55 * (1 - Math.min(1, t / this.T)) ** .8); }
      else if (this.plan.kind !== 'take') { const s = Math.max(0, (t - this.T + 190) / 380); this.foe.pose(along(HIT, Math.min(1, s))); const a = Math.min(1, s) * 3.6 - .4; this.foe.batDir.set(-Math.sin(a) * .9 + .2, .25 + .8 * Math.max(0, 1 - s * 2.4), -Math.cos(a - 1.9) * .9); }
      if (bat && this.done && t >= this.T) this.end(this.done); else if (!bat && t >= this.T) this.end(this.plan); else if (t > this.T + 270) this.end({ kind: 'take', zone: inZone(this.to.x, this.to.y) });
    }
    if (this.state === 'hit') {
      const i = Math.min(this.res.path.length - 1, t / 1000 / .02 * 1.25 | 0), [d, y] = this.res.path[i], a = this.res.side; this.ball.position.set(Math.sin(a) * d, y, -Math.cos(a) * d); this.ball.scale.setScalar(1 + d * .09); eye = this.ball.position.clone(); eye.y *= .45; eye.z -= 18; at = V(0, 6, 13); // 타구는 홈 뒤에서 따라 본다
      const f = this.men.reduce((m, q) => q.root.position.distanceTo(this.ball.position) < m.root.position.distanceTo(this.ball.position) ? q : m), to = this.spot; if (this.res.kind !== 'homer' && this.res.kind !== 'foul') { f.root.position.lerp(to, Math.min(1, dt * 1.6)); }
      if (i >= this.res.path.length - 1 && t > 900) { this.men.forEach((m, k) => m.root.position.set(fielders[k].x, 0, fielders[k].z)); this.ball.scale.setScalar(1); this.sound(this.res.kind === 'fly' ? 'mitt' : 'none'); this.settle(this.res); }
    } else this.ball.scale.setScalar(1);
    if (this.ball.visible) { this.track.push(this.ball.position.clone()); if (this.track.length > 90) this.track.shift(); } else if (this.track.length) this.track.splice(0, 3);
    const P = this.trail.geometry.attributes.position; this.track.forEach((p, i) => P.setXYZ(i, p.x, p.y, p.z)); P.needsUpdate = true; this.trail.geometry.setDrawRange(0, this.track.length);
    if (!this.body.seen || now - this.body.seen > 1500) { const s = (now - (this.mark || -9e9)) / 380; if (bat) { this.me.pose(along(HIT, Math.min(1, s < 2 ? s : 0)), .5); const a = s < 1 ? s * 3.6 - .4 : -.4; this.me.batDir.set(-Math.sin(a) * .9 + .2, s < 1 ? .3 : 1, -Math.cos(a - 1.9) * .9); this.me.show(); } else this.me.pose(this.state === 'fly' ? along(WIND, .72 + Math.min(.28, t / 1400)) : WIND[0][1], .25); } // 몸이 안 보이면 마우스로 하는 중이다
    const k = 1 - Math.exp(-4 * dt); this.cam.position.lerp(at, k); this.look ||= eye.clone(); this.look.lerp(eye, this.state === 'hit' ? 1 - Math.exp(-9 * dt) : k); this.cam.lookAt(this.look); const fov = this.fov * (aspect < 1 ? 1.5 : 1); if (this.cam.aspect !== aspect || Math.abs(this.cam.fov - fov) > .01) { this.cam.aspect = aspect; this.cam.fov = fov; this.cam.updateProjectionMatrix(); }
  }
  end(res) {
    if (res.kind === 'take') { this.sound('mitt'); return this.settle({ kind: res.zone ? 'strike' : 'ball' }); } if (res.kind === 'miss') { this.sound('mitt'); return this.settle(res); }
    this.sound('bat'); this.res = res; this.spot = V(Math.sin(res.side) * res.far, 0, -Math.cos(res.side) * res.far); this.track = []; this.go('hit');
  }
  press(x, y) { if (this.state === 'aim') this.pitch({ kmh: 140 + Math.random() * 12 }); else if (this.r.half === 1) this.hit({ at: performance.now(), y: this.to?.y }); } // 마우스와 스페이스
  hover(x, y) { const v = new THREE.Vector3(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2, .5).unproject(this.cam).sub(this.cam.position), k = (.22 - this.cam.position.z) / v.z, p = this.cam.position.clone().addScaledVector(v, k); if (k > 0 && this.state === 'aim') { this.aim.x = Math.max(-.5, Math.min(.5, p.x)); this.aim.y = Math.max(.15, Math.min(1.45, p.y)); } }
  sound(n) { // 짧은 효과음을 그 자리에서 만든다
    const a = this.ac ||= new AudioContext(), t = a.currentTime, S = { bat: [1900, .09, .5, 'bandpass'], mitt: [420, .12, .5, 'lowpass'], swing: [900, .16, .12, 'bandpass'], throw: [1400, .12, .08, 'highpass'] }[n]; if (!S || a.state !== 'running') return;
    const b = a.createBuffer(1, a.sampleRate * S[1], a.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 2; const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(); s.buffer = b; f.type = S[3]; f.frequency.value = S[0]; g.gain.value = S[2]; s.connect(f).connect(g).connect(a.destination); s.start(t);
  }
  close() { this.ac?.close(); this.scene.traverse(o => { o.geometry?.dispose(); o.material?.dispose?.(); }); }
}
const REST_BAT = bat => bat ? HIT[0][1] : WIND[0][1];
