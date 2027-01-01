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
