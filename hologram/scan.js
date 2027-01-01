// 웹캠 한가운데의 물체를 오려 내고 깊이를 재어 실시간 입체로 만든다.
import * as THREE from 'three';
import { relief, solid } from './relief.mjs';

const TEX = 512; // 오려 내는 모델의 입력 크기이기도 하다
export class Scan {
  constructor(video) {
    this.video = video; this.on = this.busy = false; this.found = null; this.fps = 0; this.miss = 0;
    this.shot = Object.assign(document.createElement('canvas'), { width: TEX, height: TEX }); this.sg = this.shot.getContext('2d', { willReadFrequently: true });
    this.small = document.createElement('canvas'); this.mg = this.small.getContext('2d', { willReadFrequently: true });
  }
  async open() {
    if (this.net) return;
    const net = new Worker(new URL('./depth-worker.js', import.meta.url), { type: 'module' });
    const ready = new Promise((ok, no) => { net.onmessage = e => e.data.ready ? ok(e.data) : no(new Error(e.data.error)); net.onerror = e => no(new Error(e.message || '작업자 오류')); });
    net.postMessage('open');
    try { const info = await ready; this.by = info.by; this.n = info.size; } catch (e) { net.terminate(); throw e; }
    this.small.width = this.small.height = this.n; this.net = net;
    net.onmessage = e => this.result(e.data); this.mesh();
  }
  mesh() { // 물체 한 개짜리 모델. 꼭짓점 높이와 사진을 장마다 바꾼다
    const n = this.n, step = this.step = n > 250 ? 2 : 1, g = this.g = Math.floor((n - 1) / step) + 1, geo = this.geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(g * g * 3), 3)); geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(g * g * 3), 3));
    const uv = new Float32Array(g * g * 2); for (let i = 0; i < g * g; i++) { uv[i * 2] = ((i % g) * step + .5) / n; uv[i * 2 + 1] = (((i / g) | 0) * step + .5) / n; }
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setIndex(new THREE.BufferAttribute(new Uint32Array((g - 1) * (g - 1) * 6), 1)); geo.setDrawRange(0, 0);
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1); geo.boundingBox = new THREE.Box3(new THREE.Vector3(-.5, -.5, -.3), new THREE.Vector3(.5, .5, .3));
    this.tex = new THREE.DataTexture(new Uint8Array(TEX * TEX * 4), TEX, TEX); Object.assign(this.tex, { colorSpace: THREE.SRGBColorSpace, magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter });
    this.look = new THREE.MeshStandardMaterial({ map: this.tex, color: '#8c8c8c', alphaTest: .5, roughness: .7, side: THREE.DoubleSide });
  }
  build() { const m = new THREE.Mesh(this.geo), node = new THREE.Group(); m.userData.own = this.look; m.userData.smooth = true; node.add(m); return [{ name: '비춘 물체', dir: new THREE.Vector3(), node }]; }

  start() { this.on = true; this.found = null; this.view = null; this.z = null; this.miss = 0; this.geo.setDrawRange(0, 0); }
  stop() { this.on = false; }
  tick(now) { // 앞 장의 계산이 끝났을 때만 새 장을 찍는다
    const v = this.video; if (!this.on || this.busy || v.readyState < 2 || v.currentTime === this.lastT) return;
    this.lastT = v.currentTime; this.busy = true; this.t0 = now;
    const s = Math.min(v.videoWidth, v.videoHeight), sx = (v.videoWidth - s) / 2, sy = (v.videoHeight - s) / 2;
    for (const [g, n] of [[this.sg, TEX], [this.mg, this.n]]) { g.setTransform(-1, 0, 0, 1, n, 0); g.drawImage(v, sx, sy, s, s, 0, 0, n, n); } // 거울처럼 뒤집는다
    const small = this.mg.getImageData(0, 0, this.n, this.n).data, big = this.sg.getImageData(0, 0, TEX, TEX).data; this.net.postMessage({ small, big }, [small.buffer, big.buffer]);
  }
  result({ depth, mask, error }) {
    this.busy = false; if (error) { console.error(error); this.fail = (this.fail || 0) + 1; return; }
    if (!this.on) return; this.mask = mask;
    const ms = performance.now() - this.t0; this.fps = this.fps ? this.fps * .8 + 200 / ms : 1000 / ms;
    const n = this.n, k = new Float32Array(n * n);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) k[y * n + x] = this.mask[Math.floor((y + .5) / n * TEX) * TEX + Math.floor((x + .5) / n * TEX)];
    const r = relief(depth, k, n, n);
    if (!r) { if (++this.miss > 4) { this.found = null; this.geo.setDrawRange(0, 0); } return; }
    this.miss = 0;
    if (this.z) for (let i = 0; i < r.z.length; i++) r.z[i] += (this.z[i] - r.z[i]) * (this.found.inside[i] && r.inside[i] ? .45 : 0); // 깊이 떨림 줄이기
    this.z = r.z; this.found = r; this.paint(r);
  }
  paint(r) {
    const n = this.n, g = this.g, st = this.step, P = this.geo.attributes.position.array, N = this.geo.attributes.normal.array, I = this.geo.index.array;
    // 화면 가운데에 두되 천천히 따라가서, 물체를 움직이면 홀로그램도 움직인다
    const b = r.box, to = { x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2, s: 1 / Math.max(b.x1 - b.x0, b.y1 - b.y0, .15) };
    if (!this.view) this.view = to; else for (const a in to) this.view[a] += (to[a] - this.view[a]) * .06;
    const { x: cx, y: cy, s } = this.view; let c = 0;
    for (let y = 0; y < g; y++) for (let x = 0; x < g; x++) {
      const i = y * g + x, q = y * st * n + x * st; P[i * 3] = (x * st / n - cx) * s; P[i * 3 + 1] = (cy - y * st / n) * s; P[i * 3 + 2] = r.z[q] * s;
      const X = x * st, Y = y * st, L = r.z[Y * n + Math.max(0, X - 1)], R = r.z[Y * n + Math.min(n - 1, X + 1)], U = r.z[Math.max(0, Y - 1) * n + X], D = r.z[Math.min(n - 1, Y + 1) * n + X];
      const nx = (L - R) * n / 2, ny = (D - U) * n / 2, l = Math.hypot(nx, ny, 1); N[i * 3] = nx / l; N[i * 3 + 1] = ny / l; N[i * 3 + 2] = 1 / l;
      if (x < g - 1 && y < g - 1 && (r.inside[q] || r.inside[q + st] || r.inside[q + st * n] || r.inside[q + st * n + st])) { I[c++] = i; I[c++] = i + g; I[c++] = i + 1; I[c++] = i + 1; I[c++] = i + g; I[c++] = i + g + 1; }
    }
    this.geo.setDrawRange(0, c); this.geo.index.needsUpdate = this.geo.attributes.position.needsUpdate = this.geo.attributes.normal.needsUpdate = true;
    const im = this.sg.getImageData(0, 0, TEX, TEX).data;
    for (let i = 0; i < TEX * TEX; i++) im[i * 4 + 3] = 255 * this.mask[i];
    this.tex.image.data.set(im); this.tex.needsUpdate = true;
  }
  freeze() { // 지금 모습을 닫힌 덩어리로 굳힌다
    if (!this.found) return null;
    const { pos, uv } = solid(this.found, this.n, this.n, this.step), g = new THREE.BufferGeometry(), px = this.tex.image.data.slice();
    for (let i = 3; i < px.length; i += 4) px[i] = 255;
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    const map = new THREE.DataTexture(px, TEX, TEX); Object.assign(map, { colorSpace: THREE.SRGBColorSpace, magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter, needsUpdate: true });
    return { g, mat: new THREE.MeshStandardMaterial({ map, color: '#8c8c8c', roughness: .7 }), name: '', smooth: true };
  }
  holds(lm) { // 물체를 쥔 손인지. 물체 상자 가까이에 손끝이 있으면 조작으로 보지 않는다
    if (!this.on || !this.found) return false;
    const v = this.video, s = Math.min(v.videoWidth, v.videoHeight), b = this.found.box, m = .05;
    return [4, 8, 12].some(i => { const x = .5 + (.5 - lm[i].x) * v.videoWidth / s, y = .5 + (lm[i].y - .5) * v.videoHeight / s; return x > b.x0 - m && x < b.x1 + m && y > b.y0 - m && y < b.y1 + m; });
  }
}
