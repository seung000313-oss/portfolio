// 시그니처 나인 몸동작 판의 계산: 투구·타격 동작 찾기, 공의 길, 타구 판정, 경기 규칙. 화면과 무관해 node로 검사할 수 있다.
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), hyp = Math.hypot;
export const PITCH = { // 구속(km/h)과 꺾임(m). x는 오른손 투수가 본 오른쪽
  fast: { name: '포심', kmh: 148, x: .08, y: .12 }, slider: { name: '슬라이더', kmh: 135, x: -.42, y: -.14 }, curve: { name: '커브', kmh: 118, x: -.2, y: -.75 }, change: { name: '체인지업', kmh: 127, x: .28, y: -.38 },
};
// 팔 각도. from: 수평에서 잰 팔의 각도(도) 하한, v: 구속 배율, mx·my: 꺾임 배율, dx·dy: 더해지는 꺾임, h·w: 공을 놓는 높이와 옆 거리(m), odd: 타자가 낯설어하는 정도
export const ARM = {
  over: { name: '오버핸드', from: 50, v: 1, mx: 1, my: 1, dx: 0, dy: 0, h: 1.9, w: .3, odd: 0 }, three: { name: '스리쿼터', from: 20, v: .985, mx: 1.15, my: .9, dx: .05, dy: -.02, h: 1.7, w: .55, odd: .01 },
  side: { name: '사이드암', from: -20, v: .95, mx: 1.4, my: .6, dx: .14, dy: -.1, h: 1.25, w: .75, odd: .025 }, under: { name: '언더핸드', from: -99, v: .88, mx: 1.25, my: .35, dx: .12, dy: -.06, h: .65, w: .6, odd: .04 },
};
export const slotOf = deg => Object.keys(ARM).find(k => deg >= ARM[k].from);
export const ZONE = { x: .25, lo: .5, hi: 1.1 }, SLOW = 2.5; // 실제 공은 0.45초 만에 와서 카메라로 맞히기 어렵다. 시간을 2.5배로 늘린다
export const inZone = (x, y) => Math.abs(x) <= ZONE.x && y >= ZONE.lo && y <= ZONE.hi;
export const flight = kmh => 18.44 / (kmh / 3.6) * SLOW * 1000; // ms
// u(0~1)일 때 공의 자리. 꺾임은 홈플레이트 가까이에서 크게 나타난다
// 손목 기준으로 손바닥 중심을 짧게 연장하고 공 반지름만큼 투구 방향으로 띄운다.
export function releaseOrigin(wrist,elbow,target,radius=.042){
  const normalize=(x,y,z)=>{const n=Math.hypot(x,y,z);return n>1e-5?[x/n,y/n,z/n]:[0,0,0]};
  const arm=normalize(wrist.x-elbow.x,wrist.y-elbow.y,wrist.z-elbow.z), aim=normalize(target.x-wrist.x,target.y-wrist.y,target.z-wrist.z);
  return {x:wrist.x+arm[0]*.045+aim[0]*radius,y:wrist.y+arm[1]*.045+aim[1]*radius,z:wrist.z+arm[2]*.045+aim[2]*radius};
}
export function ballAt(from, to, kind, u, side = 1, slot = 'over') { const p = PITCH[kind], m = ARM[slot], k = { x: p.x * m.mx + m.dx, y: p.y * m.my + m.dy }, b = u * (1 - u ** 2) * 1.5; return { x: from.x + (to.x - from.x) * u - k.x * side * b, y: from.y + (to.y - from.y) * u - k.y * b + .35 * u * (1 - u), z: from.z + (to.z - from.z) * u }; }

/* 몸 좌표: 영상 높이를 1로 본 값. x는 거울처럼 뒤집고 y는 위가 크다. { ls, rs, le, re, lw, rw } 마다 { x, y, v(보이는 정도) } */
class Motion {
  constructor() { this.unit = 0; this.path = []; this.rest = 0; }
  scale(b) { if(Number.isFinite(b.unit)&&b.unit>.02){this.unit=b.unit;return this.unit;} const w = hyp(b.ls.x - b.rs.x, b.ls.y - b.rs.y); this.unit = Math.max(w, this.unit * .996, .035); return this.unit; } // 몸을 틀면 어깨가 좁아 보이므로 최근의 가장 넓은 값을 쓴다
  keep(p, now, ms) { this.path.push({ ...p, t: now }); while (now - this.path[0].t > ms) this.path.shift(); return this.path; }
  speed(pts) { let m = 0; for (let i = 2; i < pts.length; i++) { const a = pts[i - 2], b = pts[i]; m = Math.max(m, hyp(b.x - a.x, b.y - a.y) / Math.max(b.t - a.t, 1) * 1000); } return m; } // 어깨너비/초
}
// 투구: 손목이 가장 빠르게 움직이기 시작한 때의 팔 각도로 오버핸드, 스리쿼터, 사이드암, 언더핸드를 가른다.
// 팔을 드는 준비 동작은 위나 바깥으로 가고, 던지는 동작은 아래나 몸 안쪽으로 온다
export class Throw {
  constructor() { this.arm = { l: new Motion(), r: new Motion() }; this.rest = 0; this.ready = false; this.main = null; }
  update(b, now) {
    let hit = null; this.ready = false; if (Math.min(b.ls.v,b.rs.v)<.4) { this.arm.l.path=[]; this.arm.r.path=[]; return null; }
    for (const s of ['l', 'r']) {
      const m = this.arm[s], u = m.scale(b), w = b[s + 'w'], h = b[s + 's'], out = s === 'r' ? 1 : -1; if (Math.min(w.v,h.v,b[s+'e']?.v??1) < .3) { if (m.path.length && now - m.path.at(-1).t > 250) m.path = []; continue; } // 빠른 손은 잠깐 흐려지므로 조금 기다린다
      const p = m.keep({ x: (w.x - h.x) / u * out, y: (w.y - h.y) / u, z: ((w.z || 0) - (h.z || 0)) / .36 }, now, 520), q = p.at(-1); if (q.y > .25 || q.x > 1.1) this.ready = true; // x는 바깥쪽, z는 뒤쪽이 크다
      if (now < this.rest || p.length < 4) continue;
      const v = p.map((a, i) => i < 2 ? 0 : hyp(a.x - p[i - 2].x, a.y - p[i - 2].y, (a.z - p[i - 2].z) * .4) / Math.max(a.t - p[i - 2].t, 1) * 1000), top = v.indexOf(Math.max(...v)); if (v[top] < (this.main && this.main !== s ? Math.max(5.5,(this.threshold||4.2)*1.5) : (this.threshold||4.2))) continue;
      let i = top; while (i > 2 && v[i - 1] > v[top] * .5) i--; i = Math.max(i - 2, 0); const a = p[i], part = p.slice(i, i + Math.max(2, Math.ceil((p.length - i) * .45))), sum = part.reduce((n, k) => [n[0] + Math.abs(k.x), n[1] + k.y], [0, 0]), deg = Math.atan2(sum[1], sum[0]) * 180 / Math.PI, slot = slotOf(deg);
      const drop = Math.max(...part.map(k => k.y)) - q.y, across = a.x - q.x, push = a.z - q.z, back = a.x > .55 || a.z > .35;
      if (!(deg >= 20 ? drop > .9 && q.y < -.1 : slot === 'side' ? across > 1 && q.y < .5 : back && q.y < .35 && (across > .75 || push > 1))) continue;
      hit = { arm: s, kmh: clamp((92 + v[top] * 3) * ARM[slot].v, 88, 160), slot, deg }; this.rest = now + 1200; this.main = s; this.arm.l.path = []; this.arm.r.path = []; break;
    }
    return hit;
  }
}
// 고개 까딱임. 코와 두 귀의 높이 차이로 재므로 몸이 움직여도 흔들리지 않는다. 돌려주는 값: 1 다음, -1 이전, 0 없음
export class Nod extends Motion {
  constructor() { super(); this.raw = []; this.base = null; this.since = 0; this.dir = 0; }
  update(b, now) {
    const { no, lx, rx } = b; if (!lx || Math.min(no.v, lx.v, rx.v,b.ls.v,b.rs.v) < .5) { this.since = 0; return 0; }
    const u = this.scale(b), c = [(no.y - (lx.y + rx.y) / 2) / u, Math.atan2(rx.y - lx.y, Math.abs(rx.x - lx.x) || 1e-3)]; this.raw.push(c); if (this.raw.length > 3) this.raw.shift();
    const [n, t] = [0, 1].map(i => this.raw.map(r => r[i]).sort((a, b) => a - b)[this.raw.length >> 1]); if (!this.base || now - this.seen > 1500) this.base = [n, t]; this.seen = now;
    const dn = n - this.base[0], dt = t - this.base[1], far = Math.max(Math.abs(dn) / .075, Math.abs(dt) / .2);
    if (!this.since) { if (far > 1 && now > this.rest) { this.since = now; this.dir = Math.abs(dt) / .2 > Math.abs(dn) / .075 ? (dt < 0 ? 1 : -1) : dn < 0 ? 1 : -1; } else { this.base[0] += dn * .06; this.base[1] += dt * .06; } return 0; } // 아래로 끄덕이거나 오른쪽으로 기울이면 다음
    if (now - this.since > 900) { this.base = [n, t]; this.since = 0; return 0; } // 고개를 돌린 채 있으면 그 자세를 기준으로 삼는다
    if (far < .5) { const ok = now - this.since > 80; this.since = 0; if (ok) { this.rest = now + 350; return this.dir; } } return 0;
  }
}
// 타격 준비 전용: 아래로 끄덕였다 원위치로 돌아오는 동작만 한 번 인식한다.
export class BatNod {
  constructor(){this.reset();}
  reset(){this.raw=[];this.base=null;this.since=0;this.seen=0;}
  update(b,now){
    const {no,lx,rx,ls,rs}=b||{},u=b?.unit;
    if(![no,lx,rx,ls,rs].every(p=>p&&p.v>=.5&&Number.isFinite(p.x)&&Number.isFinite(p.y))||!Number.isFinite(u)||u<=.02){this.reset();return false;}
    if(this.seen&&now-this.seen>200)this.reset();this.seen=now;
    this.raw.push([(no.y-(lx.y+rx.y)/2)/u,Math.atan2(rx.y-lx.y,Math.max(1e-3,Math.abs(rx.x-lx.x)))]);
    if(this.raw.length>3)this.raw.shift();if(this.raw.length<3)return false;
    const [n,t]=[0,1].map(i=>this.raw.map(r=>r[i]).sort((a,b)=>a-b)[1]);
    if(!this.base){this.base=[n,t];return false;}
    const dn=n-this.base[0],dt=t-this.base[1];
    // Side tilt is the pitcher's previous/next-pitch gesture, not a batter-ready command.
    if(Math.abs(dt)>.18){this.since=0;return false;}
    if(!this.since){if(dn<-.075)this.since=now;else if(Math.abs(dn)<.075){this.base[0]+=dn*.06;this.base[1]+=dt*.06;}return false;}
    const elapsed=now-this.since;
    if(elapsed>900){this.base=[n,t];this.since=0;return false;}
    if(Math.abs(dn)<.0375){this.since=0;this.base=[n,t];return elapsed>=80;}
    if(dn>.0375)this.since=0;
    return false;
  }
}

// 타격: 두 손이 몸을 가로질러 빠르게 지나간다
export class Swing extends Motion {
  update(b, now) {
    if(Math.min(b.ls.v,b.rs.v)<.4){this.path=[];return null;} const u = this.scale(b), c = { x: (b.ls.x + b.rs.x) / 2, y: (b.ls.y + b.rs.y) / 2 }, L = b.lw, R = b.rw, both = L.v > .3 && R.v > .3; if (!both && L.v < .3 && R.v < .3) { if (this.path.length && now - this.path.at(-1).t > 250) this.path = []; return null; }
    const w = both ? { x: (L.x + R.x) / 2, y: (L.y + R.y) / 2 } : L.v > R.v ? L : R, p = this.keep({ x: (w.x - c.x) / u, y: (w.y - c.y) / u }, now, 300), q = p.at(-1);
    const a = p.reduce((m, k) => Math.abs(q.x - k.x) > Math.abs(q.x - m.x) ? k : m), dx = q.x - a.x, dy = q.y - a.y;
    if (now < this.rest || Math.abs(dx) < (this.span||.95) || Math.abs(dx) < Math.abs(dy) * 1.1) return null;
    this.rest = now + 900; this.path = []; return { speed: Math.abs(dx) / Math.max(q.t - a.t, 30) * 1000, y: (q.y + a.y) / 2, dir: Math.sign(dx), at: (a.t + q.t) / 2 }; // at: 손이 몸 앞을 지난 시각
  }
}

/* 타구. err: 늦으면 양수(ms), dh: 공 높이 - 방망이 높이(m) */
const FIELD = [['1루수', 20, 24], ['2루수', 9, 37], ['유격수', -9, 37], ['3루수', -20, 24], ['좌익수', -32, 78], ['중견수', 0, 88], ['우익수', 32, 78]];
export const fielders = FIELD.map(([name, x, r]) => ({ name, x, z: -Math.sqrt(r * r - x * x) }));
export const FENCE = a => 98 + 20 * Math.cos(a * 2) ** 2 * +(Math.abs(a) < .79); // 좌우 98m, 가운데 118m
export function strike(err, dh, power, rng = Math.random, hand = 'R') { // 왼손 타자는 늦으면 왼쪽으로 간다
  const late = Math.abs(err) / 190, off = Math.abs(dh) / .6; if (late > 1 || off > 1) return { kind: 'miss' };
  const q = (1 - late ** 1.6) * (1 - .55 * off ** 1.5), v = (62 + 108 * q) * clamp(power, .8, 1.12) / 3.6, up = 10 + dh * 46 + (rng() - .5) * 30, side = (err / 190 * 62 * (hand === 'L' ? -1 : 1) + (rng() - .5) * 16) * Math.PI / 180;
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
export function batter({ x, y, kind, kmh, same = 0, strikes = 0, slot = 'over', hand = 'R', arm = 'r' }, rng = Math.random) {
  const zone = inZone(x, y), edge = Math.max(Math.abs(x) / ZONE.x, Math.abs(y - .8) / .3), close = edge < 1.5, k = PITCH[kind];
  if (rng() > (zone ? .68 + strikes * .1 : close ? .36 + strikes * .09 : .08)) return { kind: 'take', zone };
  const miss = .17 + (kmh - 130) * .006 + hyp(k.x, k.y) * .2 + Math.max(0, edge - .6) * .28 - same * .07 + ARM[slot].odd * (hand === arm.toUpperCase() ? 1.5 : -.5); // 낮은 팔은 같은 손 타자에게 까다롭고 반대 손 타자에게는 잘 보인다 if (rng() < miss) return { kind: 'miss' };
  const z = () => (rng() + rng() + rng() - 1.5) / 1.5; return strike(z() * 215 * (1 + Math.max(0, edge - .7) * .3), z() * .5, 1, rng, hand);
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
