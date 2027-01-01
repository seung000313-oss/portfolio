// 시그니처 나인 홀로그램 판. 카메라 앞에서 던지고 휘둘러 3이닝을 치른다.
import * as THREE from 'three';
import { PITCH, ARM, ZONE, inZone, flight, ballAt, releaseOrigin, Throw, Swing, Nod, strike, batter, fielders, FENCE, Rules } from './ball.mjs';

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
    this.root = new THREE.Group(); this.skin = new THREE.Group(); this.root.add(this.skin); this.look = V(0, 0, -1); this.j = Object.fromEntries(Object.entries(REST).map(([n, p]) => [n, V(...p)])); const mat = this.mat = glow(color, k), add = g => { const m = new THREE.Mesh(g, mat); m.frustumCulled = false; this.skin.add(m); return m; };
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
  // 카메라로 본 내 몸을 입힌다. 버추얼 캐릭터의 전신 추적처럼 관절의 자리 대신 뼈가 향한 방향만 가져와, 내 체격이 달라도 선수의 팔다리 길이가 유지된다
  follow(s, base, dt) {
    const R = n => new THREE.Vector3(...(base[n] || REST[n])), P = n => V(s[n].x, s[n].y, s[n].z * .85), dir = (a, b, d) => Math.min(s[a].v,s[b].v) >= .35 && P(b).distanceTo(P(a)) > .025 ? P(b).sub(P(a)).normalize() : R(b).sub(R(a)).normalize(), o = {}, mid = (a, b) => P(a).add(P(b)).multiplyScalar(.5);
    const hips = s.lh.v > .5 && s.rh.v > .5, trunk = hips ? mid('ls', 'rs').sub(mid('lh', 'rh')).normalize() : V(0, 1, 0), sh = P('rs').distanceTo(P('ls')) > .025 ? P('rs').sub(P('ls')).normalize() : V(1,0,0), hp = hips ? P('rh').sub(P('lh')).normalize() : sh.clone().setY(0).normalize(), c = V(0, .92, 0), t = c.clone().addScaledVector(trunk, .5);
    for (const [l, k] of [['l', -1], ['r', 1]]) {
      o[l + 'h'] = c.clone().addScaledVector(hp, .12 * k); o[l + 's'] = t.clone().addScaledVector(sh, .19 * k); o[l + 'e'] = o[l + 's'].clone().addScaledVector(dir(l + 's', l + 'e'), .29); o[l + 'w'] = o[l + 'e'].clone().addScaledVector(dir(l + 'e', l + 'w'), .26);
      const seen = s[l + 'k'].v > .6 && s[l + 'a'].v > .6; if (seen) { o[l + 'k'] = o[l + 'h'].clone().addScaledVector(dir(l + 'h', l + 'k'), .44); o[l + 'a'] = o[l + 'k'].clone().addScaledVector(dir(l + 'k', l + 'a'), .42); } else { o[l + 'k'] = o[l+'h'].clone().add(R(l+'k').sub(R(l+'h'))); o[l+'a'] = o[l+'k'].clone().add(R(l+'a').sub(R(l+'k'))); } // 다리가 화면 밖이면 투구·타격 준비 자세의 다리를 쓴다
    }
    const low = Math.min(o.la.y, o.ra.y) - .06; for (const n in o) if (s.la.v > .6 && s.ra.v > .6) o[n].y -= low; // 디딘 발을 땅에 붙인다
    o.no = t.clone().addScaledVector(trunk, .2); if(s.no.v>.4){const headDir=P('no').sub(mid('ls','rs'));if(headDir.length()>.03)o.no=t.clone().addScaledVector(headDir.normalize(),.22)}; if (Math.min(s.lx?.v||0,s.rx?.v||0,s.no?.v||0) > .5) { const f = P('no').sub(mid('lx', 'rx')); if (f.length() > .03) this.look.lerp(f.normalize(), .3); }
    const k = 1 - Math.exp(-24 * dt); for (const n in REST) this.j[n].lerp(o[n], k); this.show();
  }
}
const flip = p => Object.fromEntries(Object.entries(p).map(([n, v]) => [n === 'no' ? n : (n[0] === 'l' ? 'r' : 'l') + n[1], [-v[0], v[1], v[2]]])), turned = (p, left) => left ? flip({ ...REST, ...p }) : p;
const mix = (a, b, t) => { const o = {}; for (const n in REST) { const p = a[n] || REST[n], q = b[n] || REST[n]; o[n] = p.map((v, i) => v + (q[i] - v) * t); } return o; };
const along = (keys, t) => { let i = 0; while (i < keys.length - 2 && t > keys[i + 1][0]) i++; const [a, p] = keys[i], [b, q] = keys[i + 1], u = Math.min(1, Math.max(0, (t - a) / (b - a))); return mix(p, q, u * u * (3 - 2 * u)); };
// 투수 동작(0~1, 0.72에서 공을 놓는다)과 타자 동작(0~1)
const WIND = [[0, { lw: [-.06, 1.2, -.24], rw: [.06, 1.2, -.24], le: [-.25, 1.15, -.1], re: [.25, 1.15, -.1] }], [.35, { lw: [-.05, 1.3, -.22], rw: [.07, 1.28, -.2], le: [-.27, 1.2, -.08], re: [.27, 1.2, -.05], lk: [-.12, 1.0, -.3], la: [-.13, .62, -.22] }],
  [.6, { lw: [-.35, 1.35, -.62], le: [-.3, 1.38, -.32], rw: [.5, 1.68, .28], re: [.5, 1.42, .16], lk: [-.15, .55, -.55], la: [-.16, .12, -.85], rk: [.17, .42, .15], ra: [.18, .06, .3] }], [.72, { lw: [-.3, 1.1, -.2], le: [-.33, 1.2, -.1], rw: [.32, 1.72, -.62], re: [.36, 1.5, -.28], ls: [-.2, 1.34, .02], rs: [.17, 1.4, -.14], lk: [-.15, .46, -.6], la: [-.16, .06, -.82], ra: [.18, .1, .4] }],
  [1, { lw: [-.35, .95, .1], le: [-.32, 1.15, .05], rw: [-.22, .66, -.72], re: [.1, .95, -.6], ls: [-.22, 1.22, -.12], rs: [.12, 1.16, -.4], no: [0, 1.42, -.4], lk: [-.15, .46, -.6], la: [-.16, .06, -.82], ra: [.2, .35, .35] }]];
// 팔 각도마다 몸을 기울이는 정도와 손이 지나는 길이 다르다
const bend = (at, more) => WIND.map(([t, p]) => [t, at[t] ? { ...p, ...at[t] } : t === 1 ? { ...p, ...more } : p]);
const WINDS = { over: WIND,
  three: bend({ .6: { rw: [.64, 1.56, .28], re: [.52, 1.36, .18] }, .72: { rw: [.6, 1.58, -.56], re: [.47, 1.42, -.26] } }, { rw: [-.3, .74, -.66] }),
  side: bend({ .6: { rw: [.76, 1.24, .3], re: [.5, 1.24, .2], rs: [.19, 1.32, .04] }, .72: { rw: [.74, 1.2, -.5], re: [.47, 1.2, -.24], ls: [-.2, 1.36, 0], rs: [.17, 1.26, -.14] } }, { rw: [-.42, .98, -.6], re: [-.08, 1.05, -.6] }),
  under: bend({ .6: { rw: [.55, .66, .5], re: [.42, .92, .26], ls: [-.2, 1.24, -.3], rs: [.16, 1.12, -.2], no: [-.02, 1.42, -.42] }, .72: { rw: [.56, .52, -.5], re: [.4, .78, -.22], ls: [-.22, 1.2, -.3], rs: [.14, 1.02, -.34], no: [-.04, 1.36, -.52] } }, { rw: [-.1, 1.3, -.8], re: [.08, 1.06, -.66] }) };
const READY = { no: [0, 1.42, -.3], ls: [-.19, 1.24, -.2], rs: [.19, 1.24, -.2], le: [-.3, .98, -.26], re: [.3, .98, -.26], lw: [-.14, .84, -.46], rw: [.16, .84, -.44], lh: [-.12, .8, .06], rh: [.12, .8, .06], lk: [-.24, .44, -.16], rk: [.24, .44, -.16], la: [-.3, .06, 0], ra: [.3, .06, 0] }; // 수비 준비
const MINE = { jersey: '#cdd6e2', pants: '#cdd6e2', cap: '#12356f', trim: '#12356f', sleeve: '#12356f', sock: '#12356f' }, THEIR = { jersey: '#3a3f48', pants: '#b4b9c2', cap: '#8f2a1c', trim: '#8f2a1c', sleeve: '#8f2a1c', sock: '#8f2a1c' };
// 선수 모델과 유니폼, 장비는 같은 사이트에 있는 시그니처 나인의 것을 불러 쓴다. 열리지 않으면 선으로 그린 사람이 나온다
const stage = new THREE.Group(); let Real = null, asked = null; const wide = matchMedia('(pointer:fine)').matches;
const dress = () => asked ||= import('/Bb/engine/pc-players.js').then(P => { P.setLite(true); P.setQuality(wide ? 'high' : 'normal'); P.boot(stage); Real = P; }).catch(e => console.warn('선수 모델을 불러오지 못했습니다', e));
const HIT = [[0, { ls: [-.1, 1.38, -.17], rs: [.1, 1.4, .17], lw: [.16, 1.46, .2], rw: [.18, 1.5, .26], le: [.1, 1.2, -.12], re: [.34, 1.3, .3], lk: [-.06, .48, -.26], la: [-.04, .06, -.34], rk: [.06, .48, .26], ra: [.04, .06, .34] }],
  [.5, { ls: [-.17, 1.38, .06], rs: [.18, 1.36, -.08], lw: [-.2, 1.0, -.5], rw: [-.16, .98, -.46], le: [-.3, 1.15, -.24], re: [.08, 1.08, -.34], lk: [-.1, .48, -.28], la: [-.06, .06, -.4], rk: [.08, .44, .2], ra: [.06, .1, .34] }], [1, { ls: [.05, 1.4, .18], rs: [.02, 1.38, -.2], lw: [-.34, 1.5, .1], rw: [-.3, 1.46, .04], le: [-.22, 1.35, .22], re: [-.2, 1.26, -.2], lk: [-.1, .48, -.28], la: [-.06, .06, -.4], ra: [.06, .12, .3] }]];

export class Nine {
  constructor({ body, exit, say }) {
    Object.assign(this, { body, exit, say }); this.scene = new THREE.Scene(); this.scene.background = new THREE.Color('#010712'); this.cam = new THREE.PerspectiveCamera(42, 1, .1, 400); this.build(); this.reset();
  }
  reset() { this.r = new Rules(); this.throw = new Throw(); this.swing = new Swing(); this.nod = new Nod(); this.slot = 'over'; this.hand ||= 'R'; this.kind = 'fast'; this.last = []; this.aim = { x: 0, y: .8 }; this.state = null; this.side(); }
  build() {
    dress(); const S = this.scene, add = o => (S.add(o), o), key = new THREE.DirectionalLight('#eaf6ff', 1.35), rim = new THREE.DirectionalLight('#58c8ff', .9); key.position.set(4, 9, 6); rim.position.set(-5, 6, -8); S.add(stage, key, rim, new THREE.HemisphereLight('#bfe4ff', '#12305a', .7)); const ground = new THREE.Mesh(new THREE.PlaneGeometry(320, 320).rotateX(-Math.PI / 2).translate(0, -.01, -50), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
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
    this.me = new Figure('#7fe6ff', 1.25); this.foe = new Figure('#ff9a5c', 1.5); this.catcher = new Figure('#58b6ff', .8); this.men = fielders.map(f => { const m = new Figure('#58b6ff', 1.2); m.root.position.set(f.x, 0, f.z); m.root.lookAt(0, 0, 0); m.root.rotateY(Math.PI); m.pose(READY); return m; }); this.runners = [0, 1, 2].map(i => { const m = new Figure('#ffd27a', 1.4); m.root.position.copy(B[i]).add(V(0, 0, .3)); return m; });
    for (const f of [this.me, this.foe, this.catcher, ...this.men, ...this.runners]) S.add(f.root); this.catcher.pose({ no: [0, 1.0, 0], ls: [-.19, .82, 0], rs: [.19, .82, 0], le: [-.25, .62, -.2], re: [.25, .62, -.1], lw: [-.1, .75, -.42], rw: [.2, .6, -.2], lh: [-.12, .36, .1], rh: [.12, .36, .1], lk: [-.32, .46, -.25], rk: [.32, .46, -.25], la: [-.26, .06, 0], ra: [.26, .06, 0] });
    this.ball = new THREE.Group(); const core = new THREE.Mesh(new THREE.SphereGeometry(.042, 16, 12), new THREE.MeshBasicMaterial({ color: '#ffffff' })), halo = new THREE.Mesh(new THREE.SphereGeometry(.085, 16, 12), glow('#ffcf7a', 2.4)); this.ball.add(core, halo); add(this.ball);
    this.trail = add(new THREE.Line(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(90 * 3), 3)), new THREE.LineBasicMaterial({ color: '#ffb454', transparent: true, opacity: .8, blending: THREE.AdditiveBlending, depthWrite: false }))); this.trail.frustumCulled = false; this.track = [];
    const { x, lo, hi } = ZONE, z = .22, f = (w, a, b, o) => lines([V(-w, a, z), V(w, a, z), V(w, b, z), V(-w, b, z)], c, o, true); this.zone = new THREE.Group(); this.zone.add(f(x, lo, hi, 1)); for (const k of [1, 2]) this.zone.add(lines([V(-x, lo + (hi - lo) * k / 3, z), V(x, lo + (hi - lo) * k / 3, z)], c, .3), lines([V(-x + 2 * x * k / 3, lo, z), V(-x + 2 * x * k / 3, hi, z)], c, .3)); add(this.zone);
    this.ring = add(new THREE.Mesh(new THREE.TorusGeometry(1, .03, 8, 48), new THREE.MeshBasicMaterial({ color: '#ffb454', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }))); this.ring.position.z = z;
  }
  side() { // 공수 교대: 시점과 사람의 자리를 바꾼다
    this.clearMotion(); const bat = this.r.half === 1; this.zone.scale.x = 1; this.mound.position.z = bat ? -18.44 : -9.4;
    if (bat) { this.foeHand = Math.random() < .7 ? 'R' : 'L'; this.foeSlot = ['over', 'over', 'three', 'three', 'side', 'under'][Math.random() * 6 | 0]; } this.me.bat.visible = bat; this.foe.bat.visible = !bat; this.me.root.rotation.y = bat ? 0 : Math.PI; this.foe.root.rotation.y = bat ? Math.PI : 0;
    if (bat) this.foe.root.position.set(0, .2, -18.44); this.place();
    this.catcher.root.position.set(0, 0, 1.35); this.catcher.root.visible = !bat; this.me.pose(this.stance()); this.foe.pose(bat ? WIND[0][1] : turned(HIT[0][1], this.foeHand === 'L'));
    this.cam.position.copy(this.at); this.go('wait', 1400); this.talk(bat ? '공격' : '수비', bat ? '공이 네모에 닿을 때 두 손을 모아 옆으로 휘두르세요' : '한 손으로 겨누고 다른 손으로 던지세요. 고개를 까딱이면 구종이 바뀝니다');
  }
  stance() { return this.r.half === 1 ? turned(HIT[0][1], this.hand === 'L') : WIND[0][1]; }
  place() { // 타석에 맞춰 사람과 시점의 좌우를 옮긴다
    const bat = this.r.half === 1; if (!bat) this.foeHand = Math.random() < .62 ? 'R' : 'L'; const m = (bat ? this.hand : this.foeHand) === 'L' ? -1 : 1;
    if (bat) { this.me.root.position.set(-.82 * m, 0, .1); this.at = V(.1 * m, 1.72, 3.5); this.eye = V(0, .1, -12); this.fov = 40; } else { this.me.root.position.set(.72 * m, .15, -9.3); this.foe.root.position.set(-.78 * m, 0, .1); this.at = V(-.3 * m, 2.15, -14); this.eye = V(.05 * m, .75, 0); this.fov = 33; this.foe.batDir.set(.25 * m, 1, .3); }
  }
  stand(h, sure) { if (sure) this.fixed = true; if (this.hand === h) return this.board(); this.hand = h; if (this.r.half === 1) { this.place(); this.me.pose(this.stance()); } this.board(); } // sure: 단추나 말로 고른 것. 그 뒤로는 자세를 보고 바꾸지 않는다
  step(d) { if (this.r.half === 1) return this.stand(d < 0 ? 'L' : 'R', true); const k = Object.keys(PITCH); this.choose(k[(k.indexOf(this.kind) + d + k.length) % k.length]); }
  go(s, ms = 0) { this.state = s; this.t0 = performance.now(); this.until = this.t0 + ms; }
  talk(big, small) { $('g-big').textContent = big; if (small !== undefined) $('g-tip').textContent = small; $('g-big').classList.remove('pop'); void $('g-big').offsetWidth; $('g-big').classList.add('pop'); this.board(); }
  board() {
    const r = this.r; $('g-score').textContent = `상대 ${r.score[0]} : ${r.score[1]} 나`; $('g-inn').textContent = r.over ? '경기 끝' : `${r.inning}회${r.half ? '말' : '초'}`; for (const [id, n, m] of [['g-b', r.balls, 3], ['g-s', r.strikes, 2], ['g-o', r.outs, 2]]) $(id).textContent = '●'.repeat(Math.min(n, m)) + '○'.repeat(Math.max(0, m - n));
    this.runners.forEach((m, i) => m.root.visible = !!r.bases[i]); document.querySelectorAll('#g-bases i').forEach((e, i) => e.classList.toggle('on', !!r.bases[i])); $('g-kind').hidden = r.half === 1 || r.over; for (const b of $('g-kind').children) b.classList.toggle('on', b.dataset.k === this.kind); $('g-hand').hidden = r.half === 0 || r.over; for (const b of $('g-hand').children) b.classList.toggle('on', b.dataset.h === this.hand); $('g-again').hidden = !r.over;
  }
  choose(k) { if (PITCH[k]) { this.kind = k; this.board(); } }

  // 몸이나 마우스에서 들어온 동작
  clearMotion(){this.throw.arm.l.path=[];this.throw.arm.r.path=[];this.throw.ready=false;this.swing.path=[];this.nod.raw=[];this.nod.base=null;this.nod.since=0;this.held=0;}
  see(b, now) {
    this.seenBody = b.solid; const f = b.flat; // 몸은 frame에서 부드럽게 따라간다

    this.throw.threshold=b.motion?.throwSpeed; this.swing.span=b.motion?.swingSpan;
    if(b.calibrating){this.clearMotion();return;}
    if(this.lastInput!=null && now-this.lastInput>200)this.clearMotion();this.lastInput=now;
    if(Math.min(f.ls.v,f.rs.v)<.4)return;
    if (this.r.half === 1) {
      const u = this.swing.scale(f), c = (f.ls.x + f.rs.x) / 2, x = ((f.lw.x + f.rw.x) / 2 - c) / u, up = Math.min(f.lw.y - f.ls.y, f.rw.y - f.rs.y) / u, h = x < 0 ? 'L' : 'R', s = this.swing.update(f, now), quiet = now - (this.swung || 0) > 2500;
      if (!this.fixed && quiet && this.state !== 'fly' && up > -.55 && Math.abs(x) > .3 && f.lw.v > .4 && f.rw.v > .4 && h !== this.hand) { this.held ||= now; if (now - this.held > 800) { this.held = 0; this.stand(h); } } else this.held = 0; // 두 손을 한쪽 어깨에 모으고 서면 그쪽 타석으로 옮긴다
      if (s && (s.dir === (this.hand === 'R' ? -1 : 1) || (quiet && !this.fixed))) { this.swung = now; this.hit({ at: s.at - LAG, y: this.height(s.y), power: .8 + Math.min(.32, s.speed / 40) }); } // 방망이를 되돌리는 동작은 세지 않는다
    } else {
      const arm = this.throw.main || 'r', g = arm === 'r' ? 'l' : 'r', w = f[g + 'w'], h = f[g + 's'], u = f.unit||this.throw.arm.l.unit||.2; if (w.v > .4 && (!this.throw.ready || f[arm + 'w'].y > f[arm + 's'].y)) this.point((w.x - (f.ls.x + f.rs.x) / 2) / u * .28, .8 + ((w.y - h.y) / u + .35) * .5);
      const t = this.throw.update(f, now), n = this.nod.update(f, now); if (t) this.pitch({...t,tracked:Math.min(f[t.arm+'w'].v,f[t.arm+'e'].v)>.35}); else if (n && !this.throw.ready && now > this.throw.rest && /aim|wait/.test(this.state)) { this.step(n); $('g-tip').textContent = PITCH[this.kind].name; }
    }
  }
  height(y) { return Math.min(1.25, Math.max(.35, 1.2 + y * .42)); } // 어깨에서 잰 손 높이를 방망이 높이로
  point(x, y) { if (this.state !== 'aim') return; this.aim.x += (Math.max(-.5, Math.min(.5, x)) - this.aim.x) * .25; this.aim.y += (Math.max(.15, Math.min(1.45, y)) - this.aim.y) * .25; }
  handRelease(figure,arm,slot,tracked,target){
    if(!tracked)figure.pose(turned(along(WINDS[slot],.72),arm==='l'));
    figure.root.updateMatrixWorld(true);
    const wrist=figure.root.localToWorld(figure.j[arm+'w'].clone()),elbow=figure.root.localToWorld(figure.j[arm+'e'].clone());
    const p=releaseOrigin(wrist,elbow,target);
    return V(p.x,p.y,p.z);
  }
  pitch({ kmh, arm = 'r', slot = this.slot, tracked = false }) {
    if (this.state !== 'aim') return; const k = PITCH[this.kind], v = kmh * k.kmh / 148, wild = .05 + Math.max(0, kmh - 145) * .006, m = ARM[slot]; this.slot = slot; this.arm = arm;
    $('g-big').textContent = ''; this.to = V(this.aim.x + (Math.random() + Math.random() - 1) * wild, this.aim.y + (Math.random() + Math.random() - 1) * wild, .22); const s = arm === 'r' ? 1 : -1; if(tracked&&this.seenBody)this.me.follow(this.seenBody,this.stance(),.04);this.from=this.handRelease(this.me,arm,slot,tracked,this.to);this.ball.position.copy(this.from); this.side1 = -s; this.kmh = v; this.T = flight(v) * .9; this.same = this.last.at(-1) === this.kind ? (this.last.at(-2) === this.kind ? 2 : 1) : 0; this.last.push(this.kind);
    this.plan = batter({ x: this.to.x, y: this.to.y, kind: this.kind, kmh: v, same: this.same, strikes: this.r.strikes, slot, arm, hand: this.foeHand }); this.track = []; this.sound('throw'); this.go('fly'); $('g-tip').textContent = `${m.name} ${k.name} ${Math.round(v)}km/h`;
  }
  serve() { $('g-big').textContent = ''; const ks = Object.keys(PITCH), k = ks[Math.random() < .45 ? 0 : 1 + Math.random() * 3 | 0], zone = Math.random() < .68; this.kindAi = k; const m = ARM[this.foeSlot], s = this.foeHand === 'L' ? -1 : 1; this.kmh = PITCH[k].kmh * m.v + (Math.random() - .5) * 8; this.to = V((Math.random() - .5) * (zone ? .44 : .95), zone ? .55 + Math.random() * .5 : Math.random() < .5 ? .3 : 1.28, .22); this.from=this.handRelease(this.foe,this.foeHand==='L'?'l':'r',this.foeSlot,false,this.to);this.ball.position.copy(this.from); this.side1 = -s; this.T = flight(this.kmh); this.done = null; this.track = []; this.sound('throw'); this.go('fly'); $('g-tip').textContent = `${m.name} ${PITCH[k].name} ${Math.round(this.kmh)}km/h`; }
  hit(s) { if (this.r.half !== 1) return; this.sound('swing'); this.mark = performance.now(); if (this.state !== 'fly' || this.done) return; const err = s.at - (this.t0 + this.T); if (err < -420) { this.done = { kind: 'miss', early: true }; return; } this.done = strike(err, this.to.y - (s.y ?? this.to.y), s.power ?? 1, Math.random, this.hand); this.done.err = err; }

  settle(res) { // 공 하나의 결과를 규칙에 넣고 화면에 알린다
    const half = this.r.half, word = this.r.apply(res.kind), tip = res.kind === 'miss' && res.err !== undefined ? (res.err < 0 ? '조금 빨랐습니다' : '조금 늦었습니다') : res.kind === 'miss' && res.early ? '너무 빨랐습니다' : res.far ? `비거리 ${Math.round(res.far)}m, 타구 속도 ${Math.round(res.kmh)}km/h` : undefined;
    this.talk(this.r.over ? (this.r.score[1] > this.r.score[0] ? '승리' : this.r.score[1] < this.r.score[0] ? '패배' : '무승부') : word, tip); if (this.r.over) { this.go('over'); this.joy = 1; return; } this.turn = this.r.half !== half; if (/안타|루타|홈런/.test(word) && half) this.joy = 1; this.go('wait', this.turn ? 2200 : res.path ? 1700 : 1300);
  }
  frame(dt, aspect) {
    const now = performance.now();
    if(this.body.paused){this.pauseAt??=now;if(this.seenBody&&now-this.body.seen<300)this.me.follow(this.seenBody,this.stance(),dt);this.wear(dt);return;}
    if(this.pauseAt!=null){const held=now-this.pauseAt;this.t0+=held;this.until+=held;this.pauseAt=null;this.clearMotion();}
    const t = now - this.t0, bat = this.r.half === 1, c = this.crowd.material.uniforms; c.t.value += dt; this.joy = Math.max(0, (this.joy || 0) - dt * .35); c.joy.value = this.joy; let eye = this.eye, at = this.at;
    this.zone.visible = this.state !== 'hit'; this.ring.visible = false; this.ball.visible = this.state === 'fly' || this.state === 'hit';
    if (this.state === 'wait' && now > this.until) { if (this.turn) { this.turn = false; this.side(); } else if (bat) { this.go('wind'); } else { if (!this.r.balls && !this.r.strikes) this.place(); this.go('aim'); } }
    if (this.state === 'wind') { const u = t / 1500; this.foe.pose(turned(along(WINDS[this.foeSlot], Math.min(u, .72)), this.foeHand === 'L')); if (u >= .72) this.serve(); }
    if (this.state === 'aim') { this.ring.visible = true; this.ring.position.set(this.aim.x, this.aim.y, .22); this.ring.scale.setScalar(.09 + .012 * Math.sin(now / 130)); }
    if (this.state === 'fly') {
      const k = bat ? this.kindAi : this.kind, over = Math.max(0, t - this.T), u = Math.min(t, this.T) / this.T + Math.min(over, 260) / this.T * .16, p = ballAt(this.from, this.to, k, Math.min(u, 1), this.side1, bat ? this.foeSlot : this.slot); if (u > 1) p.z += (u - 1) * 18; this.ball.position.set(p.x, p.y, p.z); // 카메라로 본 스윙은 늦게 들어오므로 홈플레이트에서 잠깐 늦춘다
      if (bat) { this.foe.pose(turned(along(WINDS[this.foeSlot], .72 + Math.min(.28, t / 1400)), this.foeHand === 'L')); this.ring.visible = t < this.T; this.ring.position.set(this.to.x, this.to.y, .22); this.ring.scale.setScalar(.07 + .55 * (1 - Math.min(1, t / this.T)) ** .8); }
      else if (this.plan.kind !== 'take') { const s = Math.max(0, (t - this.T + 190) / 380); this.chop(this.foe, s, this.foeHand); }
      if (bat && this.done && t >= this.T) this.end(this.done); else if (!bat && t >= this.T) this.end(this.plan); else if (t > this.T + 270) this.end({ kind: 'take', zone: inZone(this.to.x, this.to.y) });
    }
    if (this.state === 'hit') {
      const i = Math.min(this.res.path.length - 1, t / 1000 / .02 * 1.25 | 0), [d, y] = this.res.path[i], a = this.res.side; this.ball.position.set(Math.sin(a) * d, y, -Math.cos(a) * d); this.ball.scale.setScalar(1 + d * .09); eye = this.ball.position.clone(); eye.y *= .45; eye.z -= 18; at = V(0, 6, 13); // 타구는 홈 뒤에서 따라 본다
      const f = this.men.reduce((m, q) => q.root.position.distanceTo(this.ball.position) < m.root.position.distanceTo(this.ball.position) ? q : m), to = this.spot; if (this.res.kind !== 'homer' && this.res.kind !== 'foul') { f.root.position.lerp(to, Math.min(1, dt * 1.6)); f.run = to.distanceTo(f.root.position) > .6 ? to.clone().sub(f.root.position).setY(0).normalize() : null; }
      if (i >= this.res.path.length - 1 && t > 900) { this.men.forEach((m, k) => { m.root.position.set(fielders[k].x, 0, fielders[k].z); m.run = null; }); this.ball.scale.setScalar(1); this.sound(this.res.kind === 'fly' ? 'mitt' : 'none'); this.settle(this.res); }
    } else this.ball.scale.setScalar(1);
    if (this.ball.visible) { this.track.push(this.ball.position.clone()); if (this.track.length > 90) this.track.shift(); } else if (this.track.length) this.track.splice(0, 3);
    const P = this.trail.geometry.attributes.position; this.track.forEach((p, i) => P.setXYZ(i, p.x, p.y, p.z)); P.needsUpdate = true; this.trail.geometry.setDrawRange(0, this.track.length);
    if (!bat && this.state === 'aim') this.foe.pose(turned(HIT[0][1], this.foeHand === 'L'), .2);
    if (this.seenBody && now - this.body.seen < 300) { // 내 몸을 따라 움직인다
      this.me.follow(this.seenBody, this.stance(), dt); if (bat) { const j = this.me.j, d = j.lw.clone().add(j.rw).multiplyScalar(.5).sub(j.ls.clone().add(j.rs).multiplyScalar(.5)), cock = Math.max(0, 1 - d.length() / .42), m = this.hand === 'L' ? -1 : 1; d.y += .12; d.normalize().lerp(V(.3 * m, 1, .35).normalize(), Math.min(1, cock * 1.6)); this.me.batDir.lerp(d.normalize(), 1 - Math.exp(-20 * dt)); this.me.show(); } // 손이 몸에 붙어 있으면 방망이를 세우고, 뻗으면 눕힌다
    } else if (bat) { const s = (now - (this.mark || -9e9)) / 380; this.chop(this.me, s < 2 ? s : 0, this.hand); this.me.look.set(0, 0, -1); } // 몸이 안 보이면 마우스로 하는 중이다
    else { const L = this.arm === 'l'; this.me.look.set(0, 0, -1); this.me.pose(turned(this.state === 'fly' ? along(WINDS[this.slot], .72 + Math.min(.28, t / 900)) : WIND[0][1], L), this.state === 'fly' ? .6 : .25); }
    const k = 1 - Math.exp(-4 * dt); this.cam.position.lerp(at, k); this.look ||= eye.clone(); this.look.lerp(eye, this.state === 'hit' ? 1 - Math.exp(-9 * dt) : k); this.cam.lookAt(this.look); const fov = this.fov * (aspect < 1 ? 1.5 : 1); if (this.cam.aspect !== aspect || Math.abs(this.cam.fov - fov) > .01) { this.cam.aspect = aspect; this.cam.fov = fov; this.cam.updateProjectionMatrix(); } this.cam.updateMatrixWorld(); this.wear(dt);
  }
  chop(f, s, hand) { // 방망이 휘두르기 0~1
    const u = Math.min(1, Math.max(0, s)), m = hand === 'L' ? -1 : 1, a = u * 3.6 - .4; f.pose(turned(along(HIT, u), m < 0), .5); if (u) f.batDir.set((-Math.sin(a) * .9 + .2) * m, .25 + .8 * Math.max(0, 1 - u * 2.4), -Math.cos(a - 1.9) * .9); else f.batDir.set(.25 * m, 1, .3); f.show();
  }
  wear() { // 관절을 선수 모델에 넘겨 입힌다
    if (!Real) return; Real.beginFrame(); const bat = this.r.half === 1, d = V(), R = V().setFromMatrixColumn(this.cam.matrixWorld, 0); this.cam.getWorldDirection(d); const on = Real.status() === 'ready';
    const put = (f, key, u, o = {}) => {
      const J = {}, q = f.root.quaternion, ok = on && f.root.visible; f.root.updateMatrixWorld(); if (ok) for (const n in REST) J[n] = f.root.localToWorld(f.j[n].clone());
      const done = ok && (() => {
        const mid = (a, b) => a.clone().add(b).multiplyScalar(.5), neck = mid(J.ls, J.rs), hip = mid(J.lh, J.rh), up = neck.clone().sub(hip).normalize(), fwd = V(0, 0, -1).applyQuaternion(q), look = f.look.clone().setY(0).applyQuaternion(q).normalize(), toe = a => a.clone().add(up.clone().cross(J.rh.clone().sub(J.lh)).setY(0).normalize().multiplyScalar(.19)).add(V(0, -.04, 0)), head = neck.clone().addScaledVector(up, .26);
        const c = { J: { shT: J.rs, shG: J.ls, hip, head }, u, o: o.o || {}, P: p => p ? p.clone() : f.root.position.clone(), camR: R, camD: d, base: f.root.position.clone(), fwd, dist: 5, scale: 1.8, who: { hand: o.hand || 'R', buildBand: o.build ?? 2 }, pose: o.pose, key };
        if (f.run) return Real.tryRig({ ...c, fwd: f.run, motion: { name: 'run_sprint', seg: 'loop', t: performance.now() / 620 % 1, glove: true } });
        if (o.runner) return Real.tryRig({ ...c, runSid: key, runner: true, J: { hip, neck: neck.clone().addScaledVector(up, .06), head, shT: J.rs, elT: J.re, haT: J.rw, shG: J.ls, elG: J.le, haG: J.lw, knT: J.rk, ftT: J.ra, knG: J.lk, ftG: J.la } });
        const Q = { hipL: J.lh, hipR: J.rh, shL: J.ls, shR: J.rs, elL: J.le, elR: J.re, haL: J.lw, haR: J.rw, knL: J.lk, knR: J.rk, anL: J.la, anR: J.ra, toeL: toe(J.la), toeR: toe(J.ra), neck, head }, pm = { J: Q, hand: o.hand || 'R', look, t: 0 };
        if (o.bat) { const D = f.batDir.clone().normalize().applyQuaternion(q), g = mid(J.lw, J.rw), L = pm.hand === 'L'; pm.batter = true; Q.batK = g.clone().addScaledVector(D, -.12); Q.batT = g.clone().addScaledVector(D, .7); Q[L ? 'haR' : 'haL'] = g.clone().addScaledVector(D, -.05); Q[L ? 'haL' : 'haR'] = g.clone().addScaledVector(D, .05); }
        return Real.tryRig({ ...c, pm });
      })(); f.skin.visible = !done;
    };
    const arm = this.seenBody ? this.throw.main : this.arm; put(this.me, 'me', MINE, { pose: bat ? 'bat' : 'pitch', bat, hand: bat ? this.hand : arm === 'l' ? 'L' : 'R' }); put(this.foe, 'foe', THEIR, { pose: bat ? 'pitch' : 'bat', bat: !bat, hand: this.foeHand }); put(this.catcher, 'C', bat ? THEIR : MINE, { pose: 'C', o: { mitt: true } });
    if (wide) { this.men.forEach((m, i) => put(m, 'F' + i, bat ? THEIR : MINE, { build: 1 })); this.runners.forEach((m, i) => put(m, 'R' + i, bat ? MINE : THEIR, { runner: true, build: 1 })); } Real.endFrame();
  }
  end(res) {
    if (res.kind === 'take') { this.sound('mitt'); return this.settle({ kind: res.zone ? 'strike' : 'ball' }); } if (res.kind === 'miss') { this.sound('mitt'); return this.settle(res); }
    this.sound('bat'); this.res = res; this.spot = V(Math.sin(res.side) * res.far, 0, -Math.cos(res.side) * res.far); this.track = []; this.go('hit');
  }
  press(x, y) { if(this.body.paused)return; if (this.state === 'aim') this.pitch({ kmh: 140 + Math.random() * 12 }); else if (this.r.half === 1) this.hit({ at: performance.now(), y: this.to?.y }); } // 마우스와 스페이스
  hover(x, y) { const v = new THREE.Vector3(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2, .5).unproject(this.cam).sub(this.cam.position), k = (.22 - this.cam.position.z) / v.z, p = this.cam.position.clone().addScaledVector(v, k); if (k > 0 && this.state === 'aim') { this.aim.x = Math.max(-.5, Math.min(.5, p.x)); this.aim.y = Math.max(.15, Math.min(1.45, p.y)); } }
  sound(n) { // 짧은 효과음을 그 자리에서 만든다
    const a = this.ac ||= new AudioContext(), t = a.currentTime, S = { bat: [1900, .09, .5, 'bandpass'], mitt: [420, .12, .5, 'lowpass'], swing: [900, .16, .12, 'bandpass'], throw: [1400, .12, .08, 'highpass'] }[n]; if (!S || a.state !== 'running') return;
    const b = a.createBuffer(1, a.sampleRate * S[1], a.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 2; const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(); s.buffer = b; f.type = S[3]; f.frequency.value = S[0]; g.gain.value = S[2]; s.connect(f).connect(g).connect(a.destination); s.start(t);
  }
  close() { this.ac?.close(); stage.removeFromParent(); this.scene.traverse(o => { o.geometry?.dispose(); o.material?.dispose?.(); }); }
}
