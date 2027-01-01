// 3D 메뉴. Ring은 투사대 둘레를 도는 고리, Bar는 물체를 볼 때 발치에 잠깐 뜨는 동작 몇 개다.
import * as THREE from 'three';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), out3 = x => 1 - (1 - x) ** 3, wrap = (v, n) => ((v % n) + n) % n;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

class Shelf {
  constructor(scene, cam) { this.cam = cam; this.group = new THREE.Group(); scene.add(this.group); this.items = []; }
  fill(items) { // item: { id, name, obj: assemble 결과, go, on, stay }
    this.group.clear(); this.items = items;
    for (const it of items) { const o = it.obj; it.g = new THREE.Group(); it.g.add(o.root); o.root.position.copy(o.mid).negate(); for (const p of o.parts) { p.node.position.set(0, 0, 0); p.node.quaternion.identity(); p.node.scale.setScalar(1); p.hot = 0; } it.hot = 0; it.size = 0; this.group.add(it.g); }
  }
  spot(it) { // 화면에서의 자리와 반지름
    const p = it.g.position.clone(), d = this.cam.position.z - p.z, k = innerHeight / 2 / Math.tan(this.cam.fov * Math.PI / 360) / d; p.project(this.cam); return { x: (p.x + 1) / 2 * innerWidth, y: (1 - p.y) / 2 * innerHeight, r: it.size * k, d };
  }
  hit(x, y, reach = 0) { let best = null; for (const it of this.items) { if (it.size < .05) continue; const s = this.spot(it); if (Math.hypot(x - s.x, y - s.y) < s.r * .8 + reach && (!best || s.d < best.d)) best = { it, d: s.d }; } return best?.it || null; }
  heat(it, want, dt) { it.hot += (want - it.hot) * (1 - Math.exp(-12 * dt)); for (const p of it.obj.parts) { p.hi.value = it.hot; p.lit.value = (it.obj.parts.length > 8 ? .38 : it.obj.parts.length > 1 ? .6 : .8) * (1 + it.hot * .5); } }
  put(it, size) { it.size = size; it.g.visible = size > .01; it.g.scale.setScalar(Math.max(size, .001) / it.obj.r0); }
}

export class Ring extends Shelf {
  constructor(scene, cam) { super(scene, cam); this.at = this.goal = 0; this.on = false; this.vel = 0; this.t = 0; }
  open(name, items, at = 0) { this.fill(items); this.name = name; this.on = true; this.at = at - (calm ? 0 : 1.2); this.goal = at; this.t = 0; this.gone = null; this.held = false; this.vel = 0; }
  clear() { this.group.clear(); this.items = []; this.on = false; this.gone = null; }
  get front() { return this.items[wrap(Math.round(this.goal), this.items.length)]; }
  turn(by) { if (!this.gone) this.goal = Math.round(this.goal) + by; }
  face(it) { const n = this.items.length, i = this.items.indexOf(it); let d = wrap(i - this.goal, n); if (d > n / 2) d -= n; this.goal = Math.round(this.goal + d); }
  drag(dx) { if (this.gone) return; this.held = true; const d = -dx / (innerWidth * .2) * (innerWidth < innerHeight ? .8 : 1); this.at += d; this.goal = this.at; const now = performance.now(), dt = Math.max((now - (this.last || 0)) / 1000, .008); this.last = now; this.vel += (clamp(d / dt, -9, 9) - this.vel) * .35; }
  release() { if (!this.held) return; this.held = false; if (performance.now() - this.last > 90) this.vel = 0; this.goal = Math.round(this.at + this.vel * .28); this.vel = 0; }
  leave(it, pose) { return new Promise(ok => { this.gone = { it, pose, t: 0, ok, from: null }; }); } // it이 있으면 앞으로 날아오고, 나머지는 바닥으로 가라앉는다
  frame(dt, now, hot) {
    const n = this.items.length, slim = clamp(this.cam.aspect / 1.35, .5, 1), Rx = (n > 7 ? 3.5 : 3.1) * slim, big = .95 * Math.min(1, slim * 1.2); this.t += dt;
    if (!this.held) this.at += (this.goal - this.at) * (calm ? 1 : 1 - Math.exp(-8 * dt));
    const G = this.gone; if (G) G.t = Math.min(1, G.t + dt / (calm ? .01 : G.it ? .55 : .32));
    this.items.forEach((it, i) => {
      let d = wrap(i - this.at, n); if (d > n / 2) d -= n; const a = d / n * Math.PI * 2, c = Math.cos(a), near = Math.max(0, c) ** 5, rise = calm ? 1 : out3(clamp((this.t - Math.abs(d) * .07) / .8, 0, 1));
      const pos = V(Math.sin(a) * Rx, .18 + (1 - c) * .34 + Math.sin(now * 1.1 + i * 2) * .025 * +!calm, -.4 + c * 2.4), small = .5 * slim ** .7, size = small + (big - small) * near, { yaw = 0, pitch = 0 } = it.obj.def, q = new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch, yaw * .8 + Math.sin(a) * .35 + (it.spin ? now * .35 : Math.sin(now * .7 + i) * .22) * +!calm, 0));
      let k = rise; if (!G) { pos.y += (rise - 1) * 1.9; if (it.g.position.lengthSq() === 0) it.g.position.copy(pos); }
      if (G && G.it !== it) { const u = out3(G.t); pos.y -= u * 1.6; pos.x *= 1 + u * .3; k *= 1 - u; }
      if (G && G.it === it) { G.from ||= { p: it.g.position.clone(), q: it.g.quaternion.clone(), s: it.size }; const u = G.t * G.t * (3 - 2 * G.t), f = G.from, P = G.pose; it.g.position.lerpVectors(f.p, P.p, u); it.g.quaternion.slerpQuaternions(f.q, P.q || f.q, u); this.put(it, (f.s + (P.s - f.s) * u) * (P.fade ? 1 - u ** 4 : 1)); }
      else { it.g.position.copy(pos); it.g.quaternion.copy(q); this.put(it, size * k * (1 + it.hot * .05)); }
      this.heat(it, it.on?.() ? 1 : hot.has(it) ? .55 : 0, dt);
    });
    if (G && G.t >= 1) { this.clear(); G.ok(); }
  }
}

export class Bar extends Shelf {
  constructor(scene, cam, tags) { super(scene, cam); this.tags = tags; this.k = 0; }
  fill(items) { super.fill(items); this.tags.replaceChildren(...items.map(it => it.tag = document.createElement('i'))); this.k = 0; }
  frame(dt, now, show, hot) {
    this.k += (+show - this.k) * (1 - Math.exp(-9 * dt)); const n = this.items.length, slim = this.cam.aspect < 1 ? .58 : 1;
    this.items.forEach((it, i) => {
      const x = (i - (n - 1) / 2) * .82 * slim; it.g.position.set(x, -1.32 - (1 - this.k) * .5, 2.3 - Math.abs(x) * .12); it.g.rotation.set(.12, -x * .2 + Math.sin(now * .9 + i) * .2 * +!calm, 0); this.put(it, .17 * this.k * (1 + it.hot * .15)); this.heat(it, hot.has(it) ? 1 : 0, dt);
      const s = this.spot(it), t = typeof it.name === 'function' ? it.name() : it.name; if (it.tag.textContent !== t) it.tag.textContent = t; it.tag.style.opacity = this.k > .5 ? this.k : 0; it.tag.style.transform = `translate(${(s.x - it.tag.offsetWidth / 2).toFixed(1)}px,${(s.y + s.r + 6).toFixed(1)}px)`;
    });
  }
}
