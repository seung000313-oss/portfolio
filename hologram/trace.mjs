// 그림을 색 조각으로 나누고 윤곽을 따는 계산. 화면과 무관해 node로 검사할 수 있다.
const gap = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

// 단색 면으로 그린 그림일수록 1에 가깝다. 사진은 색이 잘게 흩어져 작다
export function plain(px) {
  const b = new Map(); let n = 0; for (let i = 0; i < px.length; i += 4) { if (px[i + 3] < 128) continue; n++; const k = (px[i] >> 4) << 8 | (px[i + 1] >> 4) << 4 | px[i + 2] >> 4; b.set(k, (b.get(k) || 0) + 1); }
  return n ? [...b.values()].sort((a, c) => c - a).slice(0, 12).reduce((a, c) => a + c, 0) / n : 1;
}

// 돌려주는 값: [{ color:[r,g,b], level, area, outline:[[x,y]…], holes:[[[x,y]…]…] }] 좌표는 그림 픽셀, level은 쌓이는 층
export function trace(px, w, h, { most = 8, speck = .0006, loose = .8 } = {}) {
  const N = w * h, at = i => [px[i * 4], px[i * 4 + 1], px[i * 4 + 2]], id = new Int16Array(N).fill(-2), flat = new Uint8Array(N), bins = new Map();
  for (let i = 0; i < N; i++) {
    if (px[i * 4 + 3] < 128) { id[i] = -1; continue; }
    const c = at(i), x = i % w; flat[i] = +[x ? i - 1 : i, x < w - 1 ? i + 1 : i, i >= w ? i - w : i, i < N - w ? i + w : i].every(j => px[j * 4 + 3] < 128 || gap(c, at(j)) < 24);
    if (!flat[i]) continue;
    const k = (c[0] >> 4) << 8 | (c[1] >> 4) << 4 | c[2] >> 4, b = bins.get(k) || bins.set(k, [0, 0, 0, 0]).get(k); b[0] += c[0]; b[1] += c[1]; b[2] += c[2]; b[3]++;
  }
  // 대표 색: 넓은 것부터, 서로 비슷한 것은 하나로
  const pal = [], list = [...bins.values()].sort((a, b) => b[3] - a[3]);
  for (const b of list) { const c = [b[0] / b[3], b[1] / b[3], b[2] / b[3]]; if (pal.length < most && b[3] > N * speck && pal.every(p => gap(p, c) > 56)) pal.push(c); }
  if (!pal.length) return [];
  const nearest = (c, from) => { let m = from[0]; for (const k of from) if (gap(pal[k], c) < gap(pal[m], c)) m = k; return m; }, every = pal.map((_, k) => k);
  for (let i = 0; i < N; i++) if (flat[i]) id[i] = nearest(at(i), every);
  // 경계의 섞인 색은 바로 곁에 있는 색 가운데서 고른다
  const mixed = []; for (let i = 0; i < N; i++) if (id[i] === -2) mixed.push(i);
  const put = mixed.map(i => { const x = i % w, y = (i / w) | 0, near = new Set(); for (let Y = Math.max(0, y - 2); Y <= Math.min(h - 1, y + 2); Y++) for (let X = Math.max(0, x - 2); X <= Math.min(w - 1, x + 2); X++) if (flat[Y * w + X]) near.add(id[Y * w + X]); return nearest(at(i), near.size ? [...near] : every); });
  mixed.forEach((i, k) => id[i] = put[k]);

  let R = regions(id, w, h);
  for (let r = 0; r < 3; r++) { // 티끌은 둘레에서 가장 많이 닿은 색에 합친다
    const small = R.list.filter(c => c.color >= 0 && c.area < N * speck); if (!small.length) break;
    for (const c of small) { const to = [...c.near].filter(([k]) => k >= 0 && R.list[k].color >= 0).sort((a, b) => b[1] - a[1])[0]; if (to) c.to = R.list[to[0]].color; }
    for (let i = 0; i < N; i++) { const c = R.list[R.of[i]]; if (c.to !== undefined) id[i] = c.to; }
    R = regions(id, w, h);
  }
  // 바깥에서 안으로 한 층씩 올린다. 두 층 아래와 같은 색이면 튀어나온 조각이 아니라 뚫린 구멍으로 본다
  const line = R.list.filter(c => c.color >= 0 && (c.edge || [...c.near.keys()].some(k => R.list[k].color < 0))); for (const c of line) c.level = 0;
  for (let q = 0; q < line.length; q++) {
    const p = line[q];
    for (const k of p.near.keys()) {
      const c = R.list[k]; if (c.color < 0 || c.level !== undefined) continue;
      c.hole = [...p.near.keys()].some(j => R.list[j] !== c && R.list[j].color === c.color && R.list[j].level === p.level - 1);
      c.level = c.hole ? p.level - 1 : p.level + 1; line.push(c);
    }
  }
  return line.filter(c => !c.hole).map(c => {
    const loops = contours(R, c, w, h, loose), outline = loops.reduce((a, b) => b.size > a.size ? b : a);
    return { color: pal[c.color].map(Math.round), level: c.level, area: c.area, outline: outline.pts, holes: loops.filter(l => l !== outline && l.open).map(l => l.pts) };
  }).filter(c => c.outline.length > 2);
}

function regions(id, w, h) {
  const of = new Int32Array(w * h).fill(-1), list = [], stack = [];
  for (let s = 0; s < w * h; s++) {
    if (of[s] >= 0) continue; const k = list.length, c = { k, color: id[s], area: 0, near: new Map(), edge: false }; list.push(c); of[s] = k; stack.push(s);
    while (stack.length) { const i = stack.pop(), x = i % w; c.area++; if (!x || x === w - 1 || i < w || i >= w * (h - 1)) c.edge = true; for (const j of [x ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < w * h && of[j] < 0 && id[j] === c.color) { of[j] = k; stack.push(j); } }
  }
  const touch = (a, b) => { if (a !== b) { list[a].near.set(b, (list[a].near.get(b) || 0) + 1); list[b].near.set(a, (list[b].near.get(a) || 0) + 1); } };
  for (let i = 0; i < w * h; i++) { if (i % w < w - 1) touch(of[i], of[i + 1]); if (i + w < w * h) touch(of[i], of[i + w]); }
  return { of, list };
}

// 조각의 테두리를 고리로 잇는다. 안쪽을 늘 오른쪽에 두고 돈다
function contours({ of, list }, c, w, h, loose) {
  const inn = (x, y) => x >= 0 && y >= 0 && x < w && y < h && of[y * w + x] === c.k, next = new Map(), W = w + 1;
  const add = (x0, y0, x1, y1, ox, oy) => { const k = y0 * W + x0, e = { k, to: y1 * W + x1, x0, y0, x1, y1, out: ox < 0 || oy < 0 || ox >= w || oy >= h ? -1 : of[oy * w + ox] }; next.has(k) ? next.get(k).push(e) : next.set(k, [e]); };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (of[y * w + x] === c.k) {
    if (!inn(x, y - 1)) add(x, y, x + 1, y, x, y - 1); if (!inn(x + 1, y)) add(x + 1, y, x + 1, y + 1, x + 1, y);
    if (!inn(x, y + 1)) add(x + 1, y + 1, x, y + 1, x, y + 1); if (!inn(x - 1, y)) add(x, y + 1, x, y, x - 1, y);
  }
  const loops = [];
  for (const first of next.values()) while (first.length) {
    let e = first.pop(); const start = e.k, pts = [], out = []; let area = 0;
    for (;;) {
      pts.push([(e.x0 + e.x1) / 2, (e.y0 + e.y1) / 2]); out.push(e.out); area += e.x0 * e.y1 - e.x1 * e.y0;
      if (e.to === start) break; const l = next.get(e.to); if (!l?.length) break;
      const dx = e.x1 - e.x0, dy = e.y1 - e.y0, k = l.length > 1 ? l.findIndex(n => (n.x1 - n.x0) === -dy && (n.y1 - n.y0) === dx) : 0; e = l.splice(Math.max(0, k), 1)[0]; // 대각선으로 만나는 곳은 떼어 놓는다
    }
    const bare = out.filter(k => k < 0 || list[k].color < 0 || list[k].hole).length;
    loops.push({ pts: simplify(pts, loose), size: Math.abs(area) / 2, open: bare > out.length / 2 });
  }
  return loops;
}

// 닫힌 선에서 모양에 필요한 점만 남긴다
export function simplify(p, eps) {
  if (p.length < 5) return p; let far = 0; for (let i = 1; i < p.length; i++) if (Math.hypot(p[i][0] - p[0][0], p[i][1] - p[0][1]) > Math.hypot(p[far][0] - p[0][0], p[far][1] - p[0][1])) far = i;
  const half = q => { const keep = new Uint8Array(q.length); keep[0] = keep[q.length - 1] = 1; const st = [[0, q.length - 1]];
    while (st.length) { const [a, b] = st.pop(), [x, y] = q[a], dx = q[b][0] - x, dy = q[b][1] - y, l = Math.hypot(dx, dy) || 1; let m = 0, k = -1; for (let i = a + 1; i < b; i++) { const d = Math.abs((q[i][0] - x) * dy - (q[i][1] - y) * dx) / l; if (d > m) { m = d; k = i; } } if (m > eps) { keep[k] = 1; st.push([a, k], [k, b]); } }
    return q.filter((_, i) => keep[i]); };
  return [...half(p.slice(0, far + 1)).slice(0, -1), ...half([...p.slice(far), p[0]]).slice(0, -1)];
}
