import test from 'node:test';
import assert from 'node:assert/strict';
import { readHand, Hold, Smooth, matchHands } from '../gesture.mjs';
import { splitMesh, byConnection } from '../split.mjs';

// 손가락 길이 비율로 만든 가상 손. curl: 접은 정도(0 폄, 1 쥠), gap: 엄지와 검지 사이
function hand(curl, gap = .2) {
  const lm = Array.from({ length: 21 }, () => ({ x: .5, y: .8 }));
  [5, 9, 13, 17].forEach((b, i) => {
    const x = .44 + i * .04; lm[b] = { x, y: .6 }; lm[b + 1] = { x, y: .52 };
    lm[b + 2] = { x, y: .46 + curl * .14 }; lm[b + 3] = { x, y: .41 + curl * .22 };
  });
  lm[4] = { x: lm[8].x - gap, y: lm[8].y }; return lm;
}
test('편 손, 주먹, 집기를 구분한다', () => {
  const o = readHand(hand(0), 1); assert.deepEqual([o.open, o.fist, o.pinch], [true, false, false]);
  const f = readHand(hand(1, .02), 1); assert.deepEqual([f.open, f.fist, f.pinch], [false, true, false]);
  const p = readHand(hand(0, .03), 1); assert.deepEqual([p.open, p.fist, p.pinch], [false, false, true]);
});
test('집은 뒤에는 손가락이 조금 벌어져도 놓지 않는다', () => {
  const lm = hand(0, .08); assert.equal(readHand(lm, 1).pinch, false); assert.equal(readHand(lm, 1, { pinch: true }).pinch, true);
});
test('동작은 정한 시간을 채웠을 때 한 번만 알린다', () => {
  const h = new Hold(300); assert.equal(h.update('open', 0), null); assert.equal(h.update('open', 200), null);
  assert.equal(h.update('open', 310), 'open'); assert.equal(h.update('open', 900), null);
  h.update(null, 950); h.update('open', 1000); assert.equal(h.update('open', 1301), 'open');
});
test('떨림은 줄이고 최종 위치는 따라간다', () => {
  const s = new Smooth(); let lo = 1, hi = 0;
  for (let i = 0; i < 60; i++) { const v = s.next(.5 + (i % 2 ? .004 : -.004), i * 33); if (i > 20) { lo = Math.min(lo, v); hi = Math.max(hi, v); } }
  assert.ok(hi - lo < .006); for (let i = 60; i < 100; i++) s.next(.9, i * 33); assert.ok(Math.abs(s.v - .9) < .01);
});
test('두 손의 순서가 바뀌어도 같은 손으로 잇는다', () => {
  const a = { id: 'a', wrist: { x: .2, y: .5 }, seen: 0 }, b = { id: 'b', wrist: { x: .8, y: .5 }, seen: 0 };
  const r = matchHands([a, b], [{ x: .78, y: .5 }, { x: .22, y: .5 }], 30); assert.deepEqual(r.out.map(t => t.id), ['b', 'a']);
  assert.equal(matchHands([a], [], 100).lost.length, 0); assert.equal(matchHands([a], [], 400).lost.length, 1);
});
function cube(x, n = 4) { // 면을 n×n으로 나눈 정육면체
  const t = [], q = (f) => { for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const p = (a, b) => f(a / n - .5, b / n - .5); t.push(...p(i, j), ...p(i + 1, j), ...p(i + 1, j + 1), ...p(i, j), ...p(i + 1, j + 1), ...p(i, j + 1)); } };
  for (const s of [-.5, .5]) { q((a, b) => [x + a, b, s]); q((a, b) => [x + a, s, b]); q((a, b) => [x + s, a, b]); } return t;
}
test('떨어진 덩어리는 덩어리대로, 한 덩어리는 위치로 나눈다', () => {
  const two = Float32Array.from([...cube(0), ...cube(3)]); assert.equal(byConnection(two).count, 2);
  const r = splitMesh(two); assert.equal(r.count, 2); assert.equal(r.how, '덩어리');
  const one = splitMesh(Float32Array.from(cube(0, 8)), 16, 8); assert.equal(one.how, '위치'); assert.equal(one.count, 8); assert.equal(one.label.length, 768);
});
import { relief, solid, single, edgeDistance } from '../relief.mjs';
const W = 64, grid = f => Float32Array.from({ length: W * W }, (_, i) => f(i % W, (i / W) | 0)), R = (x, y) => Math.hypot(x - 31.5, y - 31.5);
test('공 모양 깊이는 가운데가 솟은 입체가 된다', () => {
  const r = relief(grid((x, y) => R(x, y) < 20 ? 5 + Math.sqrt(400 - R(x, y) ** 2) / 10 : 1), grid((x, y) => +(R(x, y) < 20)), W, W);
  assert.ok(r.z[32 * W + 32] > r.z[32 * W + 16] + .03); assert.ok(Math.abs(r.box.x1 - r.box.x0 - .625) < .04);
});
test('윤곽에 섞인 배경 깊이를 안쪽 값으로 바꾼다', () => {
  const r = relief(grid((x, y) => R(x, y) < 18 ? 5 : 1), grid((x, y) => +(R(x, y) < 19)), W, W);
  const z = [...r.z].filter((_, i) => r.inside[i]); assert.ok(Math.max(...z) - Math.min(...z) < .02);
});
test('물체가 없거나 화면 전체를 잡으면 쓰지 않는다', () => {
  assert.equal(relief(grid(x => x), grid(() => 0), W, W), null); assert.equal(relief(grid(x => x), grid(() => 1), W, W), null);
});
test('가운데 물체 하나만 남기고 사람과 먼 배경은 뺀다', () => {
  const at = (r, x, y) => r.inside[y * W + x], c = W / 2 | 0, mask = grid((x, y) => +(R(x, y) < 9 || y > W - 14)); // 아래의 넓은 띠가 더 크다
  const a = single(mask, W, W); assert.equal(at(a, c, c), 1); assert.equal(at(a, c, W - 3), 0);
  const all = grid(() => 1), b = single(all, W, W, { person: grid((x, y) => +(R(x, y) > 10)) }); assert.equal(at(b, c, c), 1); assert.equal(at(b, 2, 2), 0);
  const d = single(all, W, W, { depth: grid((x, y) => R(x, y) < 10 ? 5 : 1), range: 4 }); assert.equal(at(d, c, c), 1); assert.equal(at(d, 2, 2), 0);
  assert.equal(single(all, W, W, { person: all }).why, 'person');
});
test('손동작을 구분하고 휘두르기를 찾는다', async () => {
  const { readHand, Swipe } = await import('../gesture.mjs');
  // 손목 아래, 손가락 위. up은 검지부터 새끼까지 편 손가락
  const hand = (up, thumbUp) => { const l = Array.from({ length: 21 }, () => ({ x: .5, y: .8 })); [5, 9, 13, 17].forEach((b, i) => [0, .07, .12, .17].forEach((d, k) => l[b + k] = { x: .44 + i * .04, y: .6 - (up[i] ? d : [0, .05, .02, -.03][k]) })); [[1, .44, .74], [2, .41, .68], [3, .40, .62], [4, .39, .57]].forEach(([i, x, y]) => l[i] = { x, y }); if (thumbUp) [[2, .42, .62], [3, .42, .54], [4, .42, .46]].forEach(([i, x, y]) => l[i] = { x, y }); return readHand(l); };
  const name = g => ['pinch', 'fist', 'open', 'thumb', 'point', 'v', 'three'].filter(k => g[k]).join();
  assert.equal(name(hand([1, 0, 0, 0])), 'point'); assert.equal(name(hand([1, 1, 0, 0])), 'v'); assert.equal(name(hand([1, 1, 1, 0])), 'three'); assert.equal(name(hand([1, 1, 1, 1])), 'open'); assert.equal(name(hand([0, 0, 0, 0], true)), 'thumb');
  const s = new Swipe(); let hit = null; for (let t = 0; t <= 250; t += 33) hit ||= s.update({ x: t / 600, y: .5 }, 1000 + t); assert.deepEqual(hit, { x: 1, y: 0 });
  const q = new Swipe(); let slow = null; for (let t = 0; t <= 2000; t += 33) slow ||= q.update({ x: t / 4000, y: .5 }, 1000 + t); assert.equal(slow, null);
});
test('굳힌 덩어리는 빈틈없이 닫혀 있고 겉면이 바깥을 향한다', () => {
  const inside = Uint8Array.from(grid((x, y) => +(R(x, y) < 20))), { pos, uv } = solid({ z: grid(() => .1), inside, far: edgeDistance(inside, W, W) }, W, W);
  const key = i => [0, 1, 2].map(k => pos[i * 3 + k].toFixed(6)).join(), edge = new Map(); let vol = 0;
  for (let t = 0; t < pos.length / 9; t++) {
    for (let k = 0; k < 3; k++) { const a = key(t * 3 + k), b = key(t * 3 + (k + 1) % 3); edge.set(a + '|' + b, (edge.get(a + '|' + b) || 0) + 1); }
    const [a, b, c, d, e, f, g, h, i] = pos.subarray(t * 9, t * 9 + 9); vol += (a * (e * i - f * h) - b * (d * i - f * g) + c * (d * h - e * g)) / 6;
  }
  for (const k of edge.keys()) assert.ok(edge.has(k.split('|').reverse().join('|'))); assert.ok(vol > 0); assert.equal(uv.length / 2, pos.length / 3);
});
test('아이콘 그림을 층과 구멍으로 나눈다', async () => {
  const { trace } = await import('../trace.mjs'), w = 80, px = new Uint8ClampedArray(w * w * 4);
  const rect = (x0, y0, x1, y1, c) => { for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) px.set([...c, 255], (y * w + x) * 4); };
  rect(4, 4, 76, 76, [20, 30, 90]); rect(20, 20, 60, 60, [255, 255, 255]); rect(26, 26, 34, 34, [20, 30, 90]); rect(40, 40, 52, 52, [230, 40, 30]); rect(70, 70, 71, 71, [0, 255, 0]);
  const r = trace(px, w, w); assert.deepEqual(r.map(p => p.level).sort(), [0, 1, 2]); // 바탕색과 같은 안쪽 네모는 구멍, 한 점짜리는 무시
  assert.deepEqual(r.map(p => p.holes.length), [0, 1, 0]); assert.equal(r[0].outline.length <= 8, true); assert.deepEqual(r[2].color, [230, 40, 30]);
  assert.deepEqual(trace(new Uint8ClampedArray(w * w * 4), w, w), []);
});
test('들은 말을 명령으로 바꾼다', async () => {
  const { wake, parse, josa } = await import('../command.mjs');
  const things = [['suit', '강화복', '강아복'], ['drone', '드론'], ['camera', '카메라'], ['engine', '엔진'], ['i-eleven', '시그니처 일레븐'], ['i-nine', '시그니처 나인'], ['i-alias', '시그니처 나인 배포판'], ['i-stock', '투자 복기실'], ['i-crochet', '한코 뜨개마을', '뜨개마을']].map(([id, ...names]) => ({ id, names }));
  const go = t => { const w = wake(t), c = parse(w.rest, things); return w.called || (w.loose && c?.sure) ? [c?.act, c?.id].filter(Boolean).join(' ') : '무시'; };
  // 왼쪽은 인식 모델이 실제로 내놓은 글자다
  for (const [t, want] of Object.entries({
    '자비스 분해.': 'split', '자비스 분액': 'split', '자비스분에': 'split', '자비스 보내줘.': 'split', '자비스 결합격': 'join', '자비스? 다시 합쳐져.': 'join', '잡 다시 합쳐져.': 'join', '자비스 엔진 분해해 줘.': 'split engine',
    '자비스 강아복 보여줘.': 'show suit', '자비스 카메라 모양 보여줘.': 'show camera', '자비스 카메라 켜져.': 'camera', '자비스 카메라 거?': 'camera', '자기 시그니처 나인 보여줘.': 'show i-nine', '자비스 시그니처 나인 배포판 보여줘': 'show i-alias',
    '자비스 시그니처 일 랩은 띠어.': 'show i-eleven', '자비스 투잡 벗기실 띄워줘.': 'show i-stock', '자비스 코 뜨개 맛을 보여줘.': 'show i-crochet', '자비스 스킨 시작해.': 'scan', '자비스 내 프로그램 보여줘.': 'apps', '자비스 홀로그램으로 바꿔': 'look',
    '자비스 오른쪽으로 돌려줘.': 'turn', '자비스 처음 위치를.': 'home', '자비스 멈추.': 'stop', '자비스 그만 들어.': 'deaf', '자비스 부품 몇 개야?': 'count', '자비스 이 부품은 뭐야?': 'part',
    '오늘 점심은 뭐 먹을까?': '무시', '엔진 5일 갈아야 되는데.': '무시', '서비스 좋더라': '무시', '분해해 봤어?': '무시', '': '무시',
  })) assert.equal(go(t), want, t);
  assert.equal(wake('자비스').rest, ''); assert.equal(josa('엔진', '을', '를'), '엔진을'); assert.equal(josa('카메라', '을', '를'), '카메라를');
});
test('투구와 타격 동작을 찾는다', async () => {
  const { Throw, Swing } = await import('../ball.mjs'), body = (rw, lw = [-.1, -.3]) => ({ ls: { x: -.1, y: 0, v: 1 }, rs: { x: .1, y: 0, v: 1 }, le: { x: -.1, y: -.1, v: 1 }, re: { x: .1, y: -.1, v: 1 }, lw: { x: lw[0], y: lw[1], v: 1 }, rw: { x: rw[0], y: rw[1], v: 1 } });
  const play = (d, ms, f) => { let hit = null; for (let t = 0; t <= ms; t += 33) hit ||= d.update(f(t / ms), 1000 + t); return hit; };
  const fast = play(new Throw(), 300, u => body([.15, .2 - .5 * u])), slow = play(new Throw(), 3000, u => body([.15, .2 - .5 * u])); assert.equal(fast.arm, 'r'); assert.ok(fast.kmh > 110); assert.equal(slow, null);
  const sw = play(new Swing(), 250, u => body([.25 - .5 * u, -.1], [.2 - .5 * u, -.1])); assert.equal(sw.dir, -1); assert.equal(play(new Swing(), 2500, u => body([.25 - .5 * u, -.1], [.2 - .5 * u, -.1])), null);
  assert.equal(play(new Swing(), 300, u => body([.15, .2 - .5 * u])), null); // 던지는 동작은 스윙이 아니다
});
test('타구와 경기 규칙', async () => {
  const { strike, batter, Rules, ballAt, land } = await import('../ball.mjs'), mid = () => .5;
  assert.equal(strike(300, 0, 1, mid).kind, 'miss'); assert.equal(strike(0, .9, 1, mid).kind, 'miss'); assert.equal(strike(170, 0, 1, mid).kind, 'foul'); assert.equal(land(50, .5, 0).kind, 'homer'); assert.ok(strike(0, .3, 1.1, mid).far > 100);
  const e = ballAt({ x: 0, y: 2, z: -18 }, { x: .1, y: .7, z: 0 }, 'curve', 1); assert.ok(Math.abs(e.x - .1) < 1e-9 && Math.abs(e.y - .7) < 1e-9);
  const r = new Rules(); for (const k of ['ball', 'ball', 'ball', 'ball']) r.apply(k); assert.deepEqual(r.bases, [1, 0, 0]); r.apply('double'); assert.deepEqual(r.bases, [0, 1, 1]); assert.equal(r.apply('homer'), '홈런, 3점'); assert.deepEqual(r.score, [3, 0]);
  r.apply('foul'); r.apply('foul'); r.apply('foul'); assert.equal(r.strikes, 2); assert.equal(r.apply('miss'), '삼진'); r.apply('fly'); r.apply('ground'); assert.equal(r.half, 1);
  // 많이 던져 보면 아웃이 안타보다 많고, 한가운데보다 구석이 덜 맞는다
  let s = 7; const rng = () => (s = s * 16807 % 2147483647) / 2147483647, hits = (x, y) => { let h = 0; for (let i = 0; i < 3000; i++) h += +/single|double|triple|homer/.test(batter({ x, y, kind: 'slider', kmh: 135 }, rng).kind); return h / 3000; }; const a = hits(0, .8), b = hits(.24, .52); assert.ok(a < .3 && a > .08 && b < a, `${a} ${b}`);
});
test('게임으로 들어가고 나오는 말', async () => {
  const { parse } = await import('../command.mjs'), T = [{ id: 'i-nine', names: ['시그니처 나인'] }, { id: 'drone', names: ['드론'] }];
  assert.deepEqual(parse('시그니처 나인 시작', T), { act: 'enter', id: 'i-nine', sure: true }); assert.equal(parse('시그니처 나인 실행해 줘', T).act, 'enter'); assert.equal(parse('나가기', T).act, 'exit'); assert.equal(parse('커브', T).kind, 'curve'); assert.notEqual(parse('드론 보여줘', T).act, 'enter');
});
test('팔 각도, 고개 까딱임, 좌우 타석', async () => {
  const { Throw, Nod, strike, slotOf, ARM, ballAt } = await import('../ball.mjs'), P = (x, y, z = 0) => ({ x, y, z, v: 1 }), body = (x, y, z, o = {}) => ({ no: P(0, .15), lx: P(-.05, .16), rx: P(.05, .16), ls: P(-.1, 0), rs: P(.1, 0), lw: P(-.1, -.3), rw: P(.1 + x * .2, y * .2, z * .36), ...o });
  const play = (k, ms = 260) => { const t = new Throw(); let h = null, n = 0; for (let i = -6; i < 0; i++) t.update(body(...k[0]), 1000 + i * 33); for (let s = 0; s <= ms; s += 33) { const u = s / ms * (k.length - 1), i = Math.min(k.length - 2, u | 0), q = u - i; h ||= t.update(body(...k[i].map((v, j) => v + (k[i + 1][j] - v) * q)), 1000 + s); } return h?.slot; };
  assert.equal(play([[.5, 1.1, .5], [.35, 1.2, -.6], [-.5, -.9, -1]]), 'over'); assert.equal(play([[1, .6, .6], [1, .6, -.6], [-.6, -.8, -1]]), 'three'); assert.equal(play([[1.5, .05, .6], [1.1, 0, -.9], [-.7, -.2, -1]]), 'side'); assert.equal(play([[.9, -1.1, .8], [.7, -1.2, -.6], [-.4, -.1, -1.2]]), 'under');
  assert.equal(play([[.15, -1.5, 0], [.3, -.4, -.8], [.3, 1, 0]]), undefined); assert.equal(play([[.3, -.4, 0], [1, 0, 0], [1.6, .1, .3]]), undefined); assert.equal(play([[.15, -1.5, 0], [.2, -1.4, -.2], [.15, -1.5, 0]]), undefined); // 손을 들거나 팔을 벌리는 준비 동작은 던지기가 아니다
  assert.deepEqual([70, 35, 0, -45].map(slotOf), Object.keys(ARM));
  const nod = f => { const n = new Nod(); let s = 0; for (let t = 0; t < 2600; t += 33) s += n.update(f(t > 1000 && t < 1400 ? Math.sin((t - 1000) / 400 * Math.PI) : 0, t), 5000 + t); return s; }, N = (d, a = 0) => body(0, -1.5, 0, { no: P(0, .15 + d), lx: P(-.05, .16 + a), rx: P(.05, .16 - a) });
  assert.equal(nod(k => N(-.03 * k)), 1); assert.equal(nod(k => N(.03 * k)), -1); assert.equal(nod(k => N(0, .02 * k)), 1); assert.equal(nod((k, t) => N(.004 * Math.sin(t))), 0); assert.equal(nod((k, t) => N(t > 1000 ? -.03 : 0)), 0);
  const mid = () => .5; assert.ok(strike(120, 0, 1, mid, 'R').side > 0 && strike(120, 0, 1, mid, 'L').side < 0);
  const a = { x: 0, y: 2, z: -18 }, e = ballAt(a, { x: .1, y: .7, z: 0 }, 'slider', 1, -1, 'side'); assert.ok(Math.abs(e.x - .1) < 1e-9);
});

import { readPose, PoseFilter, Calibration, MotionScan, IDX, projectedUnit } from '../body.js';
const poseFixture=(dx=0)=>{
  const p=Array.from({length:33},()=>({x:.5,y:.5,z:0,visibility:.95}));
  for(const [k,x,y] of [['no',.50,.12],['lx',.46,.15],['rx',.54,.15],['ls',.40,.25],['rs',.60,.25],['le',.35,.40],['re',.65,.40],['lw',.32+dx,.50],['rw',.68+dx,.50],['lh',.44,.55],['rh',.56,.55],['lk',.43,.72],['rk',.57,.72],['la',.43,.90],['ra',.57,.90],['lf',.43,.94],['rf',.57,.94]])p[IDX[k]]={x,y,z:0,visibility:.95};
  const w=p.map(q=>({...q,x:(q.x-.5)*2,y:(q.y-.5)*2}));return {p,w};
};
test('전신 포즈와 누락된 관절을 분리하고 경계 밖 관절은 신뢰하지 않는다',()=>{
  const {p,w}=poseFixture();let b=readPose(p,w,16/9);assert.equal(b.all,true);assert.equal(b.visible,b.total);
  p[IDX.ra].y=1.2;w[IDX.lw].x=NaN;b=readPose(p,w,16/9);assert.equal(b.all,false);assert.equal(b.upper,true);assert.equal(b.flat.ra.v,0);assert.equal(b.solid.lw.v,0);assert.ok(Number.isFinite(b.solid.lw.x));
  assert.equal(readPose(null,w,1),null);assert.equal(readPose(p,null,1),null);
});
test('관절 필터는 짧은 가림만 표시용으로 유지하고 빠른 모션을 따라간다',()=>{
 const {p,w}=poseFixture();const f=new PoseFilter(),a=readPose(p,w,1);f.update(a.solid,1000);
 w[IDX.rw].x+=.7;const b=readPose(p,w,1);const c=f.update(b.solid,1033);assert.ok(Math.abs(c.rw.x-a.solid.rw.x)>.4);
 w[IDX.rw].visibility=0;const miss=readPose(p,w,1);assert.equal(miss.solid.rw.v,0);assert.equal(f.update(miss.solid,1099).rw.v,.36);assert.equal(f.update(miss.solid,1299).rw.v,0);f.reset();assert.equal(f.update(miss.solid,1300).rw.v,0);
});
test('개인 전신 보정은 완전한 프레임 1.5초를 요구하고 자세 이탈 시 초기화한다',()=>{
 const c=new Calibration();c.start();const {p,w}=poseFixture();const b=readPose(p,w,1.5);
 for(let t=0;t<1000;t+=33)assert.equal(c.update(b,t),null);
 c.update(null,1000);assert.equal(c.frames.length,0);let profile;
 for(let t=1033;t<2700;t+=33)profile=c.update(b,t)||profile;
 assert.ok(profile.width>.29&&profile.width<.31);assert.ok(profile.worldWidth>.39&&profile.worldWidth<.41);assert.equal(c.frames.length,0);
});
test('개인 동작 스캔은 제자리 자세나 부족한 프레임으로 보정을 만들지 않는다',()=>{
 const scan=new MotionScan();scan.start('throw',0);let result;
 for(let t=0;t<=3300;t+=33){const {p,w}=poseFixture();result=scan.update(readPose(p,w,1),t,.2)||result;}
 assert.equal(result.ok,false);assert.deepEqual(scan.profile,{});
 scan.start('swing',4000);for(let t=4000;t<=7300;t+=33){const {p,w}=poseFixture(Math.sin((t-4000)/140)*.22);result=scan.update(readPose(p,w,1),t,.2)||result}
 assert.equal(result.ok,true);assert.ok(result.swingSpan>=.7&&result.swingSpan<=1.25);assert.equal(scan.frames.length,0);
});

test('거리 0.5배와 1.8배에서 동일 동작의 정규화 좌표 유지, 하체가 잘려도 상체 사용',()=>{
 const profile={worldWidth:.4}; const q=poseFixture(.1);const base=readPose(q.p,q.w,1);const u=projectedUnit(base,profile);
 for(const k of [.5,1.8]){
  const scaled=q.p.map(v=>({...v,x:.5+(v.x-.5)*k,y:.5+(v.y-.5)*k}));
  for(const i of [IDX.lh,IDX.rh,IDX.lk,IDX.rk,IDX.la,IDX.ra])scaled[i].visibility=0;
  const v=readPose(scaled,q.w,1);const d=projectedUnit(v,profile);assert.ok(Math.abs(d/u-k)<.03);assert.equal(v.all,false);
  assert.ok(Math.abs((v.flat.lw.x-v.flat.ls.x)/d-(base.flat.lw.x-base.flat.ls.x)/u)<.03)
 }
});
test('동작 스캔 준비 3초에는 기록하지 않는다',()=>{const s=new MotionScan();s.start('throw',1000,3000);const {p,w}=poseFixture();for(let t=1000;t<4000;t+=33)s.update(readPose(p,w,1),t,.2);assert.equal(s.frames.length,0);assert.equal(s.active,true)});
import {releaseOrigin} from '../ball.mjs';
test('공 방출 위치는 좌우 실제 손목을 기준으로 손바닥과 공 반지름 안에 위치',()=>{
 for(const side of [-1,1]){const wrist={x:.5*side,y:1.8,z:-9},elbow={x:.3*side,y:1.5,z:-9.3},target={x:0,y:.8,z:.2};const p=releaseOrigin(wrist,elbow,target);assert.ok(Math.hypot(p.x-wrist.x,p.y-wrist.y,p.z-wrist.z)<.09);assert.ok(p.z>wrist.z)}
});

import {Major} from '../major.js';
import {leftFixture,leftProfile} from './left-fixtures.mjs';
test('Major wrapper sends only native actions after calibration and refuses activity outside active phase',()=>{
 globalThis.location={origin:'http://localhost'};
 globalThis.document={getElementById:()=>null};
 const calls=[],state={phase:'pitch',role:'pitch'},api={version:1,state:()=>state,aim:(x,y)=>calls.push(['aim',x,y]),act:(k)=>{calls.push(['act',k]);return true},cycle:d=>calls.push(['cycle',d]),pause:on=>calls.push(['pause',on])};
 const screen={frame:{contentWindow:{location:{origin:'http://localhost'},N9Hologram:api}}},body={paused:false,cal:{profile:null}},m=new Major(screen,body);
 const {p,w}=poseFixture();const f=readPose(p,w,1);f.flat.unit=.2;
 m.see(f,1000);assert.equal(calls.length,0);
 body.cal.profile=leftProfile;m.frame();for(let t=1033;t<1700;t+=33)m.see(leftFixture('pitch',(t-1400)/240),t);assert.ok(calls.some(c=>c[0]==='act'&&c[1]==='pitch'));assert.ok(!calls.some(c=>c[0]==='aim'||c[0]==='cycle'));
 body.paused=true;m.frame();assert.ok(calls.some(c=>c[0]==='pause'&&c[1]));assert.equal(m.press(),false);
 body.paused=false;state.phase='setup';m.frame();const n=calls.length;m.see(f,1100);assert.equal(calls.length,n);
 m.close();delete globalThis.location;delete globalThis.document;
});
