// 손 관절 21개로 손동작을 판별한다. 화면과 무관한 계산이라 node로 검사할 수 있다.
const dist = (a, b, k) => Math.hypot((a.x - b.x) * k, a.y - b.y);

// lm: 0~1로 정규화한 관절, aspect: 영상 가로/세로, prev: 직전 결과(집기 떨림 방지용)
export function readHand(lm, aspect = 4 / 3, prev = null) {
  const d = (i, j) => dist(lm[i], lm[j], aspect);
  const palm = Math.max(d(0, 9), d(5, 17) * 1.15, 1e-4);
  // 손끝이 가운데 마디보다 손목에서 멀면 편 손가락, 가까우면 접은 손가락
  const ratio = [[8, 6], [12, 10], [16, 14], [20, 18]].map(([t, p]) => d(t, 0) / Math.max(d(p, 0), 1e-4));
  const up = ratio.filter(r => r > 1.12).length, down = ratio.filter(r => r < 0.98).length;
  const gap = d(4, 8) / palm;
  const fist = down === 4;
  const pinch = !fist && gap < (prev?.pinch ? 0.5 : 0.3);
  const open = !pinch && up === 4 && gap > 0.55;
  return { pinch, fist, open, gap, palm, x: (lm[4].x + lm[8].x) / 2, y: (lm[4].y + lm[8].y) / 2 };
}

// 같은 동작이 ms 동안 이어질 때 한 번만 알린다
export class Hold {
  constructor(ms) { this.ms = ms; this.name = null; this.since = 0; this.fired = false; }
  update(name, now) {
    if (name !== this.name) { this.name = name; this.since = now; this.fired = false; }
    if (!name || this.fired || now - this.since < this.ms) return null;
    this.fired = true; return name;
  }
  progress(now) { return this.name ? Math.min(1, (now - this.since) / this.ms) : 0; }
}

// 1유로 필터: 천천히 움직이면 떨림을 잡고, 빨리 움직이면 지연을 줄인다
export class Smooth {
  constructor(min = 1.6, beta = 6) { this.min = min; this.beta = beta; this.v = null; this.dv = 0; this.t = 0; }
  next(v, now) {
    if (this.v === null) { this.v = v; this.t = now; return v; }
    const dt = Math.max((now - this.t) / 1000, 1e-3); this.t = now;
    const a = c => 1 / (1 + 1 / (2 * Math.PI * c * dt));
    this.dv += a(1) * ((v - this.v) / dt - this.dv);
    return this.v += a(this.min + this.beta * Math.abs(this.dv)) * (v - this.v);
  }
}

// 이번 영상의 손들을 직전 손과 이어 준다. 가까운 손목끼리 짝짓고, 잠깐 놓친 손은 grace 동안 유지한다.
export function matchHands(tracks, wrists, now, { reach = 0.3, grace = 250 } = {}) {
  const pairs = [];
  tracks.forEach((t, i) => wrists.forEach((w, j) => pairs.push([Math.hypot(t.wrist.x - w.x, t.wrist.y - w.y), i, j])));
  pairs.sort((a, b) => a[0] - b[0]);
  const out = new Array(wrists.length).fill(null), used = new Set();
  for (const [q, i, j] of pairs) if (q < reach && !used.has(i) && !out[j]) { out[j] = tracks[i]; used.add(i); }
  const lost = tracks.filter((t, i) => !used.has(i) && now - t.seen > grace);
  return { out, lost };
}
