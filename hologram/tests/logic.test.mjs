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
import { relief, solid, largest, edgeDistance } from '../relief.mjs';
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
test('가장 큰 덩어리만 남긴다', () => assert.equal(largest(grid((x, y) => +(R(x, y) < 9 || x < 2 && y < 2)), W, W).inside[0], 0));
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
