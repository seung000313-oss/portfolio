// 통짜 메시를 부품으로 나눈다. pos: 삼각형마다 9개 숫자가 이어진 Float32Array.
// 돌려주는 label[i]는 i번째 삼각형이 속한 부품 번호다.

// 꼭짓점을 공유하는 삼각형끼리 묶는다(서로 떨어진 덩어리 찾기)
export function byConnection(pos) {
  const n = pos.length / 9, root = Int32Array.from({ length: n }, (_, i) => i), seen = new Map();
  const find = i => { while (root[i] !== i) i = root[i] = root[root[i]]; return i; };
  let size = 0; for (const v of pos) size = Math.max(size, Math.abs(v));
  const q = 1e5 / (size || 1);
  for (let i = 0; i < n * 3; i++) {
    const k = `${Math.round(pos[i * 3] * q)},${Math.round(pos[i * 3 + 1] * q)},${Math.round(pos[i * 3 + 2] * q)}`, t = (i / 3) | 0, s = seen.get(k);
    if (s === undefined) seen.set(k, t); else root[find(t)] = find(s);
  }
  return relabel(Int32Array.from({ length: n }, (_, i) => find(i)));
}

function relabel(label) {
  const count = new Map(); for (const l of label) count.set(l, (count.get(l) || 0) + 1);
  const order = [...count].sort((a, b) => b[1] - a[1]).map(e => e[0]), id = new Map(order.map((l, i) => [l, i]));
  return { label: label.map(l => id.get(l)), count: order.length };
}

const centers = pos => {
  const c = new Float32Array(pos.length / 3);
  for (let t = 0; t < pos.length / 9; t++) for (let k = 0; k < 3; k++) c[t * 3 + k] = (pos[t * 9 + k] + pos[t * 9 + 3 + k] + pos[t * 9 + 6 + k]) / 3;
  return c;
};

// 위치가 가까운 삼각형끼리 k개로 나눈다(붙어 있는 한 덩어리용)
export function byPlace(pos, k = 8) {
  const c = centers(pos), n = c.length / 3; k = Math.min(k, n);
  const d2 = (i, m, j) => (c[i * 3] - m[j * 3]) ** 2 + (c[i * 3 + 1] - m[j * 3 + 1]) ** 2 + (c[i * 3 + 2] - m[j * 3 + 2]) ** 2;
  const m = new Float32Array(k * 3), near = new Float32Array(n).fill(Infinity), label = new Int32Array(n);
  let pick = 0; // 첫 중심에서 가장 먼 곳을 차례로 골라 시작점으로 쓴다
  for (let j = 0; j < k; j++) {
    m.set(c.subarray(pick * 3, pick * 3 + 3), j * 3);
    let far = -1; for (let i = 0; i < n; i++) { near[i] = Math.min(near[i], d2(i, m, j)); if (near[i] > far) { far = near[i]; pick = i; } }
  }
  for (let r = 0; r < 12; r++) {
    const sum = new Float64Array(k * 4);
    for (let i = 0; i < n; i++) {
      let b = 0, bd = Infinity; for (let j = 0; j < k; j++) { const d = d2(i, m, j); if (d < bd) { bd = d; b = j; } }
      label[i] = b; for (let a = 0; a < 3; a++) sum[b * 4 + a] += c[i * 3 + a]; sum[b * 4 + 3]++;
    }
    for (let j = 0; j < k; j++) if (sum[j * 4 + 3]) for (let a = 0; a < 3; a++) m[j * 3 + a] = sum[j * 4 + a] / sum[j * 4 + 3];
  }
  return relabel(label);
}

// 덩어리가 나뉘어 있으면 그대로 쓰고 작은 조각은 가까운 큰 덩어리에 붙인다. 한 덩어리면 위치로 나눈다.
export function splitMesh(pos, max = 16, pieces = 8) {
  const con = byConnection(pos), n = con.label.length;
  const size = new Int32Array(con.count); for (const l of con.label) size[l]++;
  const keep = [...size].filter((s, i) => i < max && s >= n * 0.008).length;
  if (keep < 2) return { ...byPlace(pos, pieces), how: '위치' };
  if (keep < con.count) {
    const c = centers(pos), mid = new Float64Array(con.count * 3);
    con.label.forEach((l, i) => { for (let a = 0; a < 3; a++) mid[l * 3 + a] += c[i * 3 + a] / size[l]; });
    const to = Array.from({ length: con.count }, (_, l) => {
      if (l < keep) return l;
      let b = 0, bd = Infinity; for (let j = 0; j < keep; j++) { const d = Math.hypot(mid[l * 3] - mid[j * 3], mid[l * 3 + 1] - mid[j * 3 + 1], mid[l * 3 + 2] - mid[j * 3 + 2]); if (d < bd) { bd = d; b = j; } }
      return b;
    });
    return { label: con.label.map(l => to[l]), count: keep, how: '덩어리' };
  }
  return { ...con, how: '덩어리' };
}
