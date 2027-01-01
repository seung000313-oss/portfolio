// 깊이와 물체 가림판을 입체로 바꾸는 계산. 화면과 무관해 node로 검사할 수 있다.
const quant = (a, q) => a[Math.min(a.length - 1, Math.floor(a.length * q))];

// 가림판에서 가장 큰 덩어리만 남긴다
export function largest(mask, w, h, cut = .5) {
  const id = new Int32Array(w * h), stack = []; let best = 0, bestN = 0, n = 0;
  for (let s = 0; s < w * h; s++) {
    if (id[s] || mask[s] <= cut) continue;
    n++; let c = 0; id[s] = n; stack.push(s);
    while (stack.length) {
      const i = stack.pop(), x = i % w; c++;
      for (const j of [x ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < w * h && !id[j] && mask[j] > cut) { id[j] = n; stack.push(j); }
    }
    if (c > bestN) { bestN = c; best = n; }
  }
  return { inside: Uint8Array.from(id, v => +(best > 0 && v === best)), count: bestN };
}

// depth: 클수록 가까움. 돌려주는 z는 사진 한 변을 1로 본 높이(가까울수록 큼)
export function relief(depth, mask, w, h, gain = .55) {
  const { inside, count } = largest(mask, w, h), part = count / (w * h);
  if (part < .012 || part > .8) return null; // 물체가 없거나 배경 전체를 잡음
  const all = Float32Array.from(depth).sort(), range = Math.max(quant(all, .98) - quant(all, .02), 1e-6);
  // 윤곽 가까이의 깊이는 배경과 섞여 있으므로 안쪽 값으로 채운다
  const far = edgeDistance(inside, w, h), core = Math.min(Math.max(2, w * .012), Math.max(...far) * .5);
  const z = new Float32Array(w * h), ok = new Uint8Array(w * h), vals = [];
  for (let i = 0; i < w * h; i++) if (inside[i] && far[i] > core) { z[i] = depth[i]; ok[i] = 1; vals.push(depth[i]); }
  vals.sort((a, b) => a - b); const mid = quant(vals, .5);
  for (let r = 0, left = true; left && r < w; r++) {
    left = false; const add = [];
    for (let i = 0; i < w * h; i++) {
      if (ok[i]) continue; const x = i % w; let s = 0, c = 0;
      for (const j of [x ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < w * h && ok[j]) { s += z[j]; c++; }
      if (c) add.push(i, s / c);
    }
    for (let k = 0; k < add.length; k += 2) { z[add[k]] = add[k + 1]; ok[add[k]] = 1; }
    left = add.length > 0 && r < core * 2 + 6;
  }
  let x0 = w, x1 = 0, y0 = h, y1 = 0;
  for (let i = 0; i < w * h; i++) if (inside[i]) { const x = i % w, y = (i / w) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const lim = .36 * Math.max(x1 - x0, y1 - y0) / w;
  for (let i = 0; i < w * h; i++) { const v = ok[i] ? (z[i] - mid) / range * gain : 0; z[i] = lim * Math.tanh(v / lim); }
  return { z: blur(z, w, h), inside, far, box: { x0: x0 / w, x1: (x1 + 1) / w, y0: y0 / h, y1: (y1 + 1) / h } };
}

function blur(a, w, h) {
  const b = new Float32Array(a.length);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let s = 0, c = 0; for (let dy = -1; dy < 2; dy++) for (let dx = -1; dx < 2; dx++) { const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= w || Y >= h) continue; const k = (2 - Math.abs(dx)) * (2 - Math.abs(dy)); s += a[Y * w + X] * k; c += k; }
    b[y * w + x] = s / c;
  }
  return b;
}

// 안쪽 점마다 윤곽까지의 거리(칸)
export function edgeDistance(inside, w, h) {
  const d = Float32Array.from(inside, v => v ? 1e6 : 0), at = (x, y) => x < 0 || y < 0 || x >= w || y >= h ? 0 : d[y * w + x];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; if (d[i]) d[i] = Math.min(d[i], at(x - 1, y) + 1, at(x, y - 1) + 1, at(x - 1, y - 1) + 1.414, at(x + 1, y - 1) + 1.414); }
  for (let y = h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--) { const i = y * w + x; if (d[i]) d[i] = Math.min(d[i], at(x + 1, y) + 1, at(x, y + 1) + 1, at(x + 1, y + 1) + 1.414, at(x - 1, y + 1) + 1.414); }
  return d;
}

// 앞면 높이로 닫힌 덩어리를 만든다. 뒷면은 카메라에 보이지 않아 둥글게 채운 짐작이다.
// 돌려주는 pos와 uv는 삼각형마다 꼭짓점 3개가 이어진 배열이다.
export function solid({ z, inside, far }, w, h, step = 2) {
  const gw = Math.floor((w - 1) / step) + 1, gh = Math.floor((h - 1) / step) + 1, src = (x, y) => y * step * w + x * step, N = gw * gh;
  const X = new Float32Array(N), Y = new Float32Array(N), F = new Float32Array(N), B = new Float32Array(N), cell = new Uint8Array(N), deg = new Uint8Array(N);
  let low = Infinity, deep = 0;
  for (let i = 0; i < w * h; i++) if (inside[i]) { low = Math.min(low, z[i]); deep = Math.max(deep, far[i]); }
  for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) {
    const i = y * gw + x, s = src(x, y); X[i] = x * step; Y[i] = y * step; F[i] = z[s];
    const t = Math.min(1, far[s] / deep); B[i] = Math.min(z[s], low) - .012 - Math.sqrt(1 - (1 - t) ** 2) * deep / w * .7;
    if (x < gw - 1 && y < gh - 1 && inside[s] && inside[src(x + 1, y)] && inside[src(x, y + 1)] && inside[src(x + 1, y + 1)]) { cell[i] = 1; deg[i]++; deg[i + 1]++; deg[i + gw]++; deg[i + gw + 1]++; }
  }
  const has = (x, y) => x >= 0 && y >= 0 && x < gw - 1 && y < gh - 1 && cell[y * gw + x], rim = [], near = new Map();
  const link = (a, b) => { rim.push([a, b]); for (const [p, q] of [[a, b], [b, a]]) near.set(p, [...(near.get(p) || []), q]); };
  for (let y = 0; y < gh - 1; y++) for (let x = 0; x < gw - 1; x++) if (has(x, y)) {
    const a = y * gw + x, b = a + 1, c = a + gw, d = c + 1;
    if (!has(x, y - 1)) link(a, b); if (!has(x + 1, y)) link(b, d); if (!has(x, y + 1)) link(d, c); if (!has(x - 1, y)) link(c, a);
  }
  for (let r = 0; r < 4; r++) { // 계단진 윤곽을 편다
    const nx = new Map(); for (const [i, l] of near) nx.set(i, [X[i] * .4 + .6 * l.reduce((s, j) => s + X[j], 0) / l.length, Y[i] * .4 + .6 * l.reduce((s, j) => s + Y[j], 0) / l.length]);
    for (const [i, p] of nx) [X[i], Y[i]] = p;
  }
  const pos = [], uv = [], put = (i, Z) => { pos.push(X[i] / w - .5, .5 - Y[i] / h, Z[i]); uv.push((X[i] + .5) / w, (Y[i] + .5) / h); };
  for (let i = 0; i < N; i++) if (cell[i]) {
    const a = i, b = i + 1, c = i + gw, d = c + 1;
    for (const k of [a, c, b, b, c, d]) put(k, F); for (const k of [a, b, c, b, d, c]) put(k, B);
  }
  for (const [a, b] of rim) { put(a, F); put(b, F); put(b, B); put(a, F); put(b, B); put(a, B); }
  return { pos: Float32Array.from(pos), uv: Float32Array.from(uv) };
}
