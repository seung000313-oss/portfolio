// 시그니처 나인 몸동작 판의 계산: 투구·타격 동작 찾기, 공의 길, 타구 판정, 경기 규칙. 화면과 무관해 node로 검사할 수 있다.
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), hyp = Math.hypot;
export const PITCH = { // 구속(km/h)과 꺾임(m). x는 오른손 투수가 본 오른쪽
  fast: { name: '포심', kmh: 148, x: .08, y: .12 }, slider: { name: '슬라이더', kmh: 135, x: -.42, y: -.14 }, curve: { name: '커브', kmh: 118, x: -.2, y: -.75 }, change: { name: '체인지업', kmh: 127, x: .28, y: -.38 },
};
export const ZONE = { x: .25, lo: .5, hi: 1.1 }, SLOW = 2.5; // 실제 공은 0.45초 만에 와서 카메라로 맞히기 어렵다. 시간을 2.5배로 늘린다
export const inZone = (x, y) => Math.abs(x) <= ZONE.x && y >= ZONE.lo && y <= ZONE.hi;
export const flight = kmh => 18.44 / (kmh / 3.6) * SLOW * 1000; // ms
// u(0~1)일 때 공의 자리. 꺾임은 홈플레이트 가까이에서 크게 나타난다
export function ballAt(from, to, kind, u, side = 1) { const k = PITCH[kind], b = u * (1 - u ** 2) * 1.5; return { x: from.x + (to.x - from.x) * u - k.x * side * b, y: from.y + (to.y - from.y) * u - k.y * b + .35 * u * (1 - u), z: from.z + (to.z - from.z) * u }; }

/* 몸 좌표: 영상 높이를 1로 본 값. x는 거울처럼 뒤집고 y는 위가 크다. { ls, rs, le, re, lw, rw } 마다 { x, y, v(보이는 정도) } */
class Motion {
  constructor() { this.unit = 0; this.path = []; this.rest = 0; }
  scale(b) { const w = hyp(b.ls.x - b.rs.x, b.ls.y - b.rs.y); this.unit = Math.max(w, this.unit * .996, .05); return this.unit; } // 몸을 틀면 어깨가 좁아 보이므로 최근의 가장 넓은 값을 쓴다
  keep(p, now, ms) { this.path.push({ ...p, t: now }); while (now - this.path[0].t > ms) this.path.shift(); return this.path; }
  speed(pts) { let m = 0; for (let i = 2; i < pts.length; i++) { const a = pts[i - 2], b = pts[i]; m = Math.max(m, hyp(b.x - a.x, b.y - a.y) / Math.max(b.t - a.t, 1) * 1000); } return m; } // 어깨너비/초
}
// 투구: 손목을 어깨 위로 올렸다가 짧은 시간에 아래로 뿌린다
export class Throw {
  constructor() { this.arm = { l: new Motion(), r: new Motion() }; this.rest = 0; this.ready = false; }
  update(b, now) {
    let hit = null; this.ready = false;
    for (const s of ['l', 'r']) {
      const m = this.arm[s], u = m.scale(b), w = b[s + 'w'], h = b[s + 's']; if (w.v < .3) { if (m.path.length && now - m.path.at(-1).t > 250) m.path = []; continue; } // 빠른 손은 잠깐 흐려지므로 조금 기다린다
      const p = m.keep({ x: (w.x - h.x) / u, y: (w.y - h.y) / u }, now, 520), top = p.reduce((a, q) => q.y > a.y ? q : a), q = p.at(-1); if (q.y > .25) this.ready = true;
      if (now < this.rest || top.y < .25 || q.y > -.3 || top.y - q.y < .9) continue;
      const v = m.speed(p); if (v < 4) continue;
      hit = { arm: s, kmh: clamp(92 + v * .38 * 3.6 * 2.2, 95, 160), slot: clamp(Math.abs(top.x) / Math.max(top.y, .1), 0, 2) }; this.rest = now + 1200; this.arm.l.path = []; this.arm.r.path = []; break;
    }
    return hit;
  }
}
// 타격: 두 손이 몸을 가로질러 빠르게 지나간다
export class Swing extends Motion {
  update(b, now) {
    const u = this.scale(b), c = { x: (b.ls.x + b.rs.x) / 2, y: (b.ls.y + b.rs.y) / 2 }, L = b.lw, R = b.rw, both = L.v > .3 && R.v > .3; if (!both && L.v < .3 && R.v < .3) { if (this.path.length && now - this.path.at(-1).t > 250) this.path = []; return null; }
    const w = both ? { x: (L.x + R.x) / 2, y: (L.y + R.y) / 2 } : L.v > R.v ? L : R, p = this.keep({ x: (w.x - c.x) / u, y: (w.y - c.y) / u }, now, 300), q = p.at(-1);
    const a = p.reduce((m, k) => Math.abs(q.x - k.x) > Math.abs(q.x - m.x) ? k : m), dx = q.x - a.x, dy = q.y - a.y;
    if (now < this.rest || Math.abs(dx) < .95 || Math.abs(dx) < Math.abs(dy) * 1.1) return null;
    this.rest = now + 900; this.path = []; return { speed: Math.abs(dx) / Math.max(q.t - a.t, 30) * 1000, y: (q.y + a.y) / 2, dir: Math.sign(dx), at: (a.t + q.t) / 2 }; // at: 손이 몸 앞을 지난 시각
  }
}

/* 타구. err: 늦으면 양수(ms), dh: 공 높이 - 방망이 높이(m) */
const FIELD = [['1루수', 20, 24], ['2루수', 9, 37], ['유격수', -9, 37], ['3루수', -20, 24], ['좌익수', -32, 78], ['중견수', 0, 88], ['우익수', 32, 78]];
export const fielders = FIELD.map(([name, x, r]) => ({ name, x, z: -Math.sqrt(r * r - x * x) }));
export const FENCE = a => 98 + 20 * Math.cos(a * 2) ** 2 * +(Math.abs(a) < .79); // 좌우 98m, 가운데 118m
export function strike(err, dh, power, rng = Math.random) {
  const late = Math.abs(err) / 190, off = Math.abs(dh) / .6; if (late > 1 || off > 1) return { kind: 'miss' };
  const q = (1 - late ** 1.6) * (1 - .55 * off ** 1.5), v = (62 + 108 * q) * clamp(power, .8, 1.12) / 3.6, up = 10 + dh * 46 + (rng() - .5) * 30, side = (err / 190 * 62 + (rng() - .5) * 16) * Math.PI / 180;
  return { q, ...land(v, up * Math.PI / 180, side) };
}
export function land(v, up, side) { // 공기 저항을 넣어 떨어질 자리를 구한다
  const path = [], dt = .02; let x = 0, y = .8, h = v * Math.cos(up), w = v * Math.sin(up), t = 0, over = false; const wall = FENCE(side);
  while (y > 0 && t < 9) { const s = hyp(h, w); h -= .0052 * s * h * dt; w -= (9.8 + .0052 * s * w - .0022 * s * h) * dt; x += h * dt; y += w * dt; t += dt; if (x >= wall && !over) { if (y > 2.5) over = true; else { h = 0; } } path.push([x, Math.max(y, 0)]); }
  const at = { x: Math.sin(side) * x, z: -Math.cos(side) * x }, near = fielders.reduce((a, f) => { const d = hyp(f.x - at.x, f.z - at.z); return d < a.d ? { d, f } : a; }, { d: 1e9 }), out = { path, side, far: x, hang: t, kmh: v * 3.6, near: near.f.name };
  if (Math.abs(side) > .785) return { kind: 'foul', ...out };
  if (over) return { kind: 'homer', ...out };
  if (t < .95) { const gap = Math.min(...fielders.slice(0, 4).map(f => Math.abs(Math.atan2(f.x, -f.z) - side))), who = fielders.slice(0, 4).reduce((a, f) => Math.abs(Math.atan2(f.x, -f.z) - side) < Math.abs(Math.atan2(a.x, -a.z) - side) ? f : a).name; return { ...out, kind: gap * 30 > 5.2 + Math.max(0, 36 - v) * .16 ? 'single' : 'ground', near: who }; } // 내야수 사이로 빠지면 안타
  if (near.d < 2 + t * 6.9) return { kind: 'fly', ...out };
  return { kind: x > 92 && Math.abs(side) > .45 ? 'triple' : x > 72 ? 'double' : 'single', ...out };
}

/* 컴퓨터 타자: 구속, 꺾임, 코스, 같은 공을 되풀이했는지에 따라 반응한다 */
export function batter({ x, y, kind, kmh, same = 0, strikes = 0 }, rng = Math.random) {
  const zone = inZone(x, y), edge = Math.max(Math.abs(x) / ZONE.x, Math.abs(y - .8) / .3), close = edge < 1.5, k = PITCH[kind];
  if (rng() > (zone ? .68 + strikes * .1 : close ? .36 + strikes * .09 : .08)) return { kind: 'take', zone };
  const miss = .17 + (kmh - 130) * .006 + hyp(k.x, k.y) * .2 + Math.max(0, edge - .6) * .28 - same * .07; if (rng() < miss) return { kind: 'miss' };
  const z = () => (rng() + rng() + rng() - 1.5) / 1.5; return strike(z() * 215 * (1 + Math.max(0, edge - .7) * .3), z() * .5, 1, rng);
}

/* 경기 규칙. half 0은 초(내가 투구), 1은 말(내가 타격) */
export class Rules {
  constructor(innings = 3) { Object.assign(this, { innings, inning: 1, half: 0, outs: 0, balls: 0, strikes: 0, bases: [0, 0, 0], score: [0, 0], over: false }); }
  next() { this.balls = this.strikes = 0; }
  run(n) { this.score[this.half] += n; if (this.half && this.inning >= this.innings && this.score[1] > this.score[0]) this.over = true; }
  out() {
    this.next(); if (++this.outs < 3) return; this.outs = 0; this.bases = [0, 0, 0];
    if (this.half || (this.inning >= this.innings && this.score[1] > this.score[0])) { if (this.inning >= this.innings) { this.over = true; return; } this.inning++; this.half = 0; } else this.half = 1;
  }
  hit(n) { const all = [1, ...this.bases]; let r = 0; const b = [0, 0, 0]; all.forEach((on, i) => { if (on) { if (i + n > 3) r++; else b[i + n - 1] = 1; } }); this.bases = b; this.next(); this.run(r); return r; }
  walk() { let r = 0; const b = this.bases; if (b[0] && b[1] && b[2]) r = 1; else if (b[0] && b[1]) b[2] = 1; else if (b[0]) b[1] = 1; b[0] = 1; this.next(); this.run(r); return r; }
  apply(kind) { // 돌려주는 값은 화면에 띄울 말
    if (kind === 'strike' || kind === 'miss') { if (++this.strikes > 2) { this.out(); return '삼진'; } return kind === 'miss' ? '헛스윙' : '스트라이크'; }
    if (kind === 'ball') { if (++this.balls > 3) return this.walk() ? '밀어내기 볼넷' : '볼넷'; return '볼'; }
    if (kind === 'foul') { if (this.strikes < 2) this.strikes++; return '파울'; }
    if (kind === 'fly' || kind === 'ground') { this.out(); return kind === 'fly' ? '뜬공 아웃' : '땅볼 아웃'; }
    const n = { single: 1, double: 2, triple: 3, homer: 4 }[kind], r = this.hit(n), t = ['안타', '2루타', '3루타', '홈런'][n - 1]; return r ? `${t}, ${r}점` : t;
  }
}
