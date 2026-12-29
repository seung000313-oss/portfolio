// 학습 게임 포털: games.json의 게임마다 지도에 건물 한 채를 세운다.
// 그림 규칙은 게임들의 스테이지 지도를 따른다: 등각 SVG를 작은 캔버스에 옮겨 픽셀로 보이게 하고, 이름표는 또렷한 글씨로 위에 얹는다.

// 미리보기 틀 안에서는 새 탭으로, 실제 주소에서는 같은 창으로 연다(홈 화면 앱 안에 머물게)
const framed = (() => { try { return window.top !== window; } catch { return true; } })(), TGT = framed ? ' target="_blank" rel="noopener"' : '';

// ---------- 등각 그리기 도구 ----------
const U = 7, V = 4.1, G = 11.6, COLS = 3;
const pt = (x, y, z = 0) => [Math.round((x - y) * U * 10) / 10, Math.round(((x + y) * V - z * U) * 10) / 10];
const poly = (p, f, o = '') => `<polygon points="${p.map((q) => q.join(',')).join(' ')}" fill="${f}" ${o}/>`;
const mixc = (c, t, k) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(c.slice(i, i + 2), 16) * (1 - k) + t * k).toString(16).padStart(2, '0')).join('');
const lit = (c, k = 0.35) => mixc(c, 255, k), dim = (c, k = 0.28) => mixc(c, 20, k);
const edge = (c) => `stroke="${dim(c, 0.5)}" stroke-width="1.2" stroke-linejoin="round"`;
const bar = (a, b, c, w = 1) => `<path d="M${pt(...a).join(' ')}L${pt(...b).join(' ')}" stroke="${c}" stroke-width="${w}" stroke-linecap="round"/>`;
const face = (x0, x1, y, z0, z1, f, o = '') => poly([pt(x0, y, z0), pt(x1, y, z0), pt(x1, y, z1), pt(x0, y, z1)], f, o); // 앞면(y 고정) 위의 사각형

function box(x, y, z, w, d, h, c, win = 0) {
  const s = edge(c);
  let o = poly([pt(x, y + d, z), pt(x + w, y + d, z), pt(x + w, y + d, z + h), pt(x, y + d, z + h)], c, s)
    + poly([pt(x + w, y, z), pt(x + w, y + d, z), pt(x + w, y + d, z + h), pt(x + w, y, z + h)], dim(c), s)
    + poly([pt(x, y, z + h), pt(x + w, y, z + h), pt(x + w, y + d, z + h), pt(x, y + d, z + h)], lit(c), s);
  for (let i = 0; i < win; i++) {
    const a = z + (i + 0.35) * h / win, b = a + h / win * 0.42;
    for (let k = 0; k < Math.floor(w / 1.3); k++) { const m = x + 0.4 + k * 1.3; o += face(m, m + 0.8, y + d, a, b, '#dff3f7'); }
    for (let k = 0; k < Math.floor(d / 1.3); k++) { const m = y + 0.4 + k * 1.3; o += poly([pt(x + w, m, a), pt(x + w, m + 0.8, a), pt(x + w, m + 0.8, b), pt(x + w, m, b)], '#a9cdd8'); }
  }
  return o;
}
function tank(x, y, r, h, c) {
  const [cx, cy] = pt(x, y), rx = r * U * 1.35, ry = r * V * 1.35, H = h * U;
  return `<path d="M${cx - rx} ${cy}v${-H}h${rx * 2}v${H}a${rx} ${ry} 0 0 1 ${-rx * 2} 0z" fill="${c}" stroke="${dim(c, 0.5)}" stroke-width="1.2"/><path d="M${cx + rx * 0.35} ${cy + ry * 0.93}v${-H}h${rx * 0.65}v${H}q0 ${ry * 0.7} ${-rx * 0.65} ${ry * 0.93}z" fill="${dim(c)}" opacity=".7"/><ellipse cx="${cx}" cy="${cy - H}" rx="${rx}" ry="${ry}" fill="${lit(c)}" stroke="${dim(c, 0.5)}" stroke-width="1.2"/>`;
}
function dome(x, y, r, h, c) { const [a, b] = pt(x, y, h), R = r * U * 1.35; return tank(x, y, r, h, c) + `<path d="M${a - R} ${b}a${R} ${R * 0.95} 0 0 1 ${R * 2} 0a${R} ${R * 0.58} 0 0 1 ${-R * 2} 0z" fill="${lit(c, 0.35)}" stroke="${dim(c, 0.5)}" stroke-width="1.2"/>`; }
const lattice = (x, y, h, c) => { let o = bar([x, y, 0], [x, y, h], c, 1.6) + bar([x + 0.8, y, 0], [x + 0.8, y, h], c, 1.6); for (let i = 0; i < h; i++) o += bar([x, y, i], [x + 0.8, y, i + 1], c, 0.8); return o; };
const glow = (x, y, z, c = '#ffd86b', r = 1.6) => { const [a, b] = pt(x, y, z); return `<circle cx="${a}" cy="${b}" r="${r * 2.4}" fill="${c}" opacity=".28"/><circle cx="${a}" cy="${b}" r="${r}" fill="${c}"/>`; };
const puff = (x, y, z) => { const [a, b] = pt(x, y, z); return [0, 1, 2].map((i) => `<circle cx="${a + i * 3}" cy="${b - i * 6}" r="${3 + i}" fill="#fff" opacity="${0.75 - i * 0.2}"/>`).join(''); };
const tree = (x, y, c = '#6f9a5a') => { const [a, b] = pt(x, y); return `<path d="M${a} ${b}v-5" stroke="#7a5b3e" stroke-width="1.6"/><circle cx="${a}" cy="${b - 9}" r="5" fill="${c}"/><circle cx="${a - 1.5}" cy="${b - 10.5}" r="2.6" fill="${lit(c, 0.3)}"/>`; };
function gable(x, y, w, d, h, r, c, roofc = c) {
  const s = edge(roofc);
  return box(x, y, 0, w, d, h, c, 1)
    + poly([pt(x, y, h), pt(x + w, y, h), pt(x + w, y + d / 2, h + r), pt(x, y + d / 2, h + r)], lit(roofc, 0.5), s)
    + poly([pt(x + w, y, h), pt(x + w, y + d, h), pt(x + w, y + d / 2, h + r)], dim(c), edge(c))
    + poly([pt(x, y + d, h), pt(x + w, y + d, h), pt(x + w, y + d / 2, h + r), pt(x, y + d / 2, h + r)], lit(roofc, 0.22), s);
}
function saw(x, y, w, d, h, k, c) {
  let o = box(x, y, 0, w, d, h, c, 1); const p = w / k;
  for (let i = 0; i < k; i++) { const a = x + i * p; o += poly([pt(a, y + d, h), pt(a + p, y + d, h), pt(a, y + d, h + 1.6)], lit(c, 0.1), edge(c)) + poly([pt(a, y, h + 1.6), pt(a, y + d, h + 1.6), pt(a + p, y + d, h), pt(a + p, y, h)], lit(c, 0.45), edge(c)); }
  return o;
}
function stack(x, y, h, c = '#d8d3c8') { let o = box(x, y, 0, 1, 1, h, c); for (let z = h - 1; z > h - 4 && z > 0; z -= 2) o += box(x, y, z, 1, 1, 0.9, '#d9695a'); return o; }
function hip(x, y, w, d, z, r, c) { // 기와 우진각 지붕: 뒤, 왼쪽, 오른쪽, 앞 순서로 겹친다
  const q = Math.min(w, d) * 0.32, A = pt(x, y, z), B = pt(x + w, y, z), C = pt(x + w, y + d, z), D = pt(x, y + d, z), R1 = pt(x + q, y + d / 2, z + r), R2 = pt(x + w - q, y + d / 2, z + r), s = edge(c);
  return poly([A, B, R2, R1], lit(c, 0.3), s) + poly([A, D, R1], lit(c, 0.15), s) + poly([B, C, R2], dim(c, 0.2), s) + poly([D, C, R2, R1], c, s)
    + `<path d="M${R1.join(' ')}L${R2.join(' ')}" stroke="${lit(c, 0.55)}" stroke-width="2.2" stroke-linecap="round"/>`
    + [[x, y + d, -0.6, 0.6], [x + w, y + d, 0.6, 0.6], [x + w, y, 0.6, -0.6]].map(([a, b, dx, dy]) => bar([a, b, z], [a + dx, b + dy, z + 0.7], c, 2)).join('');
}

// ---------- 건물 모양: 게임 내용을 상징한다. 땅 한 칸은 10x10 ----------
const BUILD = {
  factory: (c) => { // 산업 현장: 톱니 지붕 공장, 굴뚝, 타워크레인, 녹십자 표지, 노랑·검정 띠
    let o = stack(1.4, 1.6, 9) + puff(1.9, 2.1, 10.2) + saw(1, 3, 6.4, 5, 2.8, 3, c);
    for (let i = 0; i < 8; i++) o += face(1 + i * 0.8, 1.8 + i * 0.8, 8, 0, 0.45, i % 2 ? '#1b1a3a' : '#ffd400');
    o += face(4.6, 6.4, 8, 1, 2.4, '#ffffff', edge('#3c7a4a')) + face(5.3, 5.7, 8.01, 1.2, 2.2, '#2f9e52') + face(4.9, 6.1, 8.01, 1.55, 1.85, '#2f9e52');
    o += lattice(8.3, 2.2, 11, '#f1c84c') + bar([5.2, 2.2, 11], [10.4, 2.2, 11], '#f1c84c', 2.2) + bar([6.6, 2.2, 11], [6.6, 2.2, 7], '#5b5148', 1) + box(6.1, 1.8, 6.2, 1, 0.8, 0.7, '#5f93b5') + box(9.4, 1.9, 10.2, 0.9, 0.7, 0.8, '#5b5148');
    return o + box(8.2, 7.6, 0, 1.3, 1.3, 0.9, '#c06a5a') + box(8.2, 7.6, 0.9, 1.3, 1.3, 0.9, '#8aa86c');
  },
  palace: (c) => { // 한국사: 돌 기단 위 전각, 붉은 기둥, 기와지붕, 석탑
    let o = box(0.8, 1.6, 0, 8.4, 6.2, 0.9, '#c9c3b2') + box(3.8, 7.8, 0, 2.4, 0.9, 0.45, '#dcd6c6') + box(1.6, 2.3, 0.9, 6.8, 4.4, 2, '#e9dcbc');
    o += [1.8, 3.4, 5, 6.6, 8.2].map((x) => bar([x, 6.75, 0.9], [x, 6.75, 2.9], c, 2.2)).join('') + face(1.6, 8.4, 6.72, 2.55, 2.9, '#3f7f6a');
    o += hip(1, 1.7, 8, 5.6, 2.9, 2, '#4a5160');
    const t = (z, s, h) => box(0.9 + (1.6 - s) / 2, 8 + (1.6 - s) / 2, z, s, s, h, '#cfc9ba');
    return o + t(0, 1.6, 0.8) + t(0.8, 1.9, 0.25) + t(1.05, 1.2, 0.8) + t(1.85, 1.5, 0.25) + t(2.1, 1, 0.7) + t(2.8, 1.3, 0.25) + bar([1.7, 8.8, 3.05], [1.7, 8.8, 4.2], '#9a9384', 1.4);
  },
  exchange: (c) => { // 주식: 유리 타워, 캔들 차트 전광판, 꼭대기 표시등
    let o = box(4.8, 1.4, 0, 3.8, 3.8, 10, '#a9dbe6', 7) + box(5.2, 1.8, 10, 3, 3, 0.8, c) + bar([6.7, 3.3, 10.8], [6.7, 3.3, 13], '#c8cede', 1.4) + glow(6.7, 3.3, 13, '#d3121f', 1.3);
    o += box(1, 5.6, 0, 7.6, 2.8, 2.2, c, 1) + box(2.4, 8.4, 0, 3, 0.8, 0.4, '#dcd6c6');
    o += bar([1.6, 5.2, 0], [1.6, 5.2, 3.2], '#52606d', 1.4) + bar([4.4, 5.2, 0], [4.4, 5.2, 3.2], '#52606d', 1.4) + face(1, 4.9, 5.2, 3, 6.6, '#1b1a3a', edge('#52606d'));
    const k = [[1.4, 3.6, 4.4, '#d3121f'], [1.95, 4, 4.9, '#d3121f'], [2.5, 4.3, 4.9, '#0b46d8'], [3.05, 4.4, 5.6, '#d3121f'], [3.6, 5, 5.9, '#d3121f'], [4.15, 5.4, 6.2, '#d3121f']];
    return o + k.map(([x, a, b, col]) => face(x, x + 0.35, 5.19, a, b, col) + bar([x + 0.17, 5.18, a - 0.25], [x + 0.17, 5.18, b + 0.25], col, 0.8)).join('');
  },
  arcade: (c) => { // 화학 골목 오락실: 2층 가게, 초록 간판, 줄무늬 차양, 옥상의 빨간 플라스크
    let o = box(1.2, 2.4, 0, 7.4, 5.4, 4.2, '#e9efed') + face(1.6, 8.2, 7.8, 2.6, 4, c, edge(c)) + face(2.2, 7.6, 7.81, 3.05, 3.55, '#ffffff');
    for (let i = 0; i < 8; i++) o += poly([pt(1.2 + i * 0.925, 7.8, 2.3), pt(2.125 + i * 0.925, 7.8, 2.3), pt(2.125 + i * 0.925, 8.6, 1.9), pt(1.2 + i * 0.925, 8.6, 1.9)], i % 2 ? '#ffcf33' : '#d4281f', edge('#8a6a00'));
    o += face(2, 3.6, 7.8, 0, 1.7, '#5d7f8f') + face(4.4, 7.8, 7.8, 0.3, 1.6, '#bfe6ff', edge('#3d6a7c'));
    const [fx, fy] = pt(4.9, 5.1, 4.2); // 옥상 플라스크: 목, 둥근 몸통, 흰 거품
    o += `<path d="M${fx - 3} ${fy - 30}h6v9l9 14q2 7 -6 7h-12q-8 0 -6 -7l9 -14z" fill="#ffffff" stroke="#1a1a1a" stroke-width="1.6" stroke-linejoin="round"/><path d="M${fx - 9.5} ${fy - 13}h19l3.5 5q1.5 6 -5.5 6h-15q-7 0 -5.5 -6z" fill="#d4281f"/><circle cx="${fx - 3}" cy="${fy - 9}" r="1.6" fill="#fff"/><circle cx="${fx + 3}" cy="${fy - 9}" r="1.6" fill="#fff"/>`;
    return o + glow(8.9, 8.2, 3.2, '#66d99a', 1.2) + glow(1, 8.2, 3.2, '#ffcf33', 1.2);
  },
  lab: (c) => dome(4.4, 4.6, 2, 2.4, '#d5dbe8') + box(7, 5.2, 0, 2.4, 2.6, 1.8, c, 1) + bar([8.2, 2, 0], [8.2, 2, 7], '#e8eef2', 2) + glow(8.2, 2, 7, '#66d99a', 1.4) + tree(1, 8.6) + tree(9, 9.2),
  library: (c) => gable(1.2, 1.8, 7.4, 6, 3.4, 2, c, '#6b5a50') + `<g transform="translate(${pt(4.9, 7.8, 4.2).join(' ')})"><circle r="5" fill="#fdfbf4" stroke="#3b1c18" stroke-width="1.2"/><path d="M0 0V-3.2M0 0H2.4" stroke="#3b1c18" stroke-width="1.2"/></g>` + bar([9.2, 2, 0], [9.2, 2, 7], '#52606d', 1.4) + poly([pt(9.2, 2, 7), pt(11.4, 2, 6.6), pt(9.2, 2, 5.8)], '#0b46d8') + tree(1, 9),
  tower: (c) => box(2.4, 2.4, 0, 5, 5, 8, c, 5) + box(3.2, 3.2, 8, 3.4, 3.4, 1.4, lit(c, 0.2)) + glow(4.9, 4.9, 10, '#ffd86b', 1.2) + tree(1, 8.8) + tree(8.8, 9),
  house: (c) => gable(1.6, 2, 6.8, 5.6, 2.6, 1.8, c, '#8a4335') + tree(1, 9) + tree(9, 8.6),
};
const LOT = box(3, 3, 0, 4, 4, 0.5, '#a8b2ad') + [[1, 9], [4, 9], [7, 9]].map(([x, y]) => bar([x, y, 0], [x, y, 1.6], '#c98a54', 1.6)).join('') + bar([1, 9, 1.2], [9, 9, 1.2], '#c98a54', 1.6) + bar([9, 1, 1.2], [9, 9, 1.2], '#c98a54', 1.6) + bar([9, 1, 0], [9, 1, 1.6], '#c98a54', 1.6) + face(4, 6.4, 6.2, 1.2, 2.6, '#ffd400', edge('#8a6a00')) + bar([4.4, 6.2, 0], [4.4, 6.2, 1.2], '#5b5148', 1.2) + bar([6, 6.2, 0], [6, 6.2, 1.2], '#5b5148', 1.2);

const PARK = [[2, 2.4], [7.6, 1.8], [1.6, 7.6], [5, 5.2, '#5f9a5a'], [8.4, 8], [4, 8.8, '#86b06a']].map(([x, y, c]) => tree(x, y, c)).join('') + box(6, 6.2, 0, 2, 0.5, 0.45, '#b98a5a');

// ---------- 땅 ----------
function ground(cols, rows) {
  const W = cols * G - 1.2, H = rows * G - 1.2, slab = (x, y, w, d, z, h, top, side) => poly([pt(x, y + d, z - h), pt(x + w, y + d, z - h), pt(x + w, y + d, z), pt(x, y + d, z)], side, edge(side)) + poly([pt(x + w, y, z - h), pt(x + w, y + d, z - h), pt(x + w, y + d, z), pt(x + w, y, z)], dim(side), edge(side)) + poly([pt(x, y, z), pt(x + w, y, z), pt(x + w, y + d, z), pt(x, y + d, z)], top, edge(side));
  const road = (x, y, w, d) => poly([pt(x, y), pt(x + w, y), pt(x + w, y + d), pt(x, y + d)], '#cfd8d3');
  let o = slab(-4, -4, W + 9, H + 9, -0.8, 1, '#5f9fc4', '#3f7fa6') + [[W + 2, 6], [W + 2.5, H - 4], [6, H + 2.4], [H, H + 2.6]].map(([x, y]) => bar([x, y, -0.8], [x + 1.6, y, -0.8], '#d7ecf6', 1.4)).join('');
  o += slab(-1.2, -1.2, W + 2.4, H + 2.4, 0, 1.6, '#93b3a4', '#7b9a8b');
  for (let k = 1; k < cols; k++) o += road(k * G - 1.2, -1.2, 1.2, H + 2.4);
  for (let k = 1; k < rows; k++) o += road(-1.2, k * G - 1.2, W + 2.4, 1.2);
  return o + road(-1.2, H, W + 2.4, 1.2);
}

// ---------- 지도 조립 ----------
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const COLOR_OK = /^#[0-9a-f]{6}$/i;
function mapSvg(games) {
  const cols = COLS, rows = Math.ceil((games.length + 1) / cols), plots = Array.from({ length: rows * cols }, (_, i) => (i < games.length ? games[i] : i === games.length ? null : 'park'));
  const W = cols * G, H = rows * G, minX = -(H + 9.5) * U, maxX = (W + 9.5) * U, minY = -15 * U, maxY = (W + H + 10) * V + 2.5 * U;
  const vb = `${minX} ${minY} ${maxX - minX} ${maxY - minY}`;
  const at = plots.map((g, i) => ({ g, i, x: (i % cols) * G, y: Math.floor(i / cols) * G }));
  const F = [pt(0, 0), pt(10, 0), pt(10, 10), pt(0, 10)], T = (p) => `translate(${pt(p.x, p.y).join(' ')})`;
  const art = ground(cols, rows) + [...at].sort((a, b) => a.x + a.y - b.x - b.y).map((p) => {
    if (p.g === 'park') return `<g transform="${T(p)}">${PARK}</g>`;
    const c = p.g && COLOR_OK.test(p.g.color || '') ? p.g.color : '#7d93ad', draw = p.g ? (BUILD[p.g.building] || BUILD.house) : null;
    return `<g transform="${T(p)}">${poly(F, p.g ? lit(c, 0.72) : '#b9c6bf')}${draw ? draw(c) : LOT}</g>`;
  }).join('');
  const hit = [pt(0, 10), pt(10, 10), pt(10, 0), pt(10, 0, 13), pt(0, 0, 13), pt(0, 10, 13)];
  const live = at.filter((p) => p.g !== 'park'), [tx, ty] = pt(5, 10.4);
  const hits = live.filter((p) => p.g).map((p) => `<a href="${esc(p.g.url)}"${TGT} class="plot" data-i="${p.i}" aria-hidden="true" tabindex="-1" transform="${T(p)}">${poly(hit, 'transparent', 'class="hit"')}${poly(F, 'transparent', 'class="floor"')}</a>`).join('');
  const tags = live.map((p) => { // 이름표는 모든 건물 위에 따로 얹어, 뒤 건물에 가려 눌리지 않는 일이 없게 한다
    const label = p.g ? (p.g.tag || p.g.name) : '건설 예정', w = Math.max(54, [...label].length * 13 + 18);
    const tag = `<g class="tag" transform="translate(${tx} ${ty}) scale(1.25)"><rect x="${-w / 2}" y="-13" width="${w}" height="24"/><text y="4" text-anchor="middle">${esc(label)}</text></g>`;
    return p.g ? `<a href="${esc(p.g.url)}"${TGT} class="plot tagged" data-i="${p.i}" aria-label="${esc(p.g.name)} 열기" transform="${T(p)}">${tag}</a>` : `<g class="plot soon" aria-hidden="true" transform="${T(p)}">${tag}</g>`;
  }).join('');
  return { vb, art: `<svg viewBox="${vb}">${art}</svg>`, over: `<svg class="over" viewBox="${vb}" role="group" aria-label="게임 지도">${hits}${tags}</svg>`, ratio: (maxX - minX) / (maxY - minY) };
}

// SVG를 작은 캔버스에 그린 뒤 CSS로 키워 픽셀처럼 보이게 한다. 실패하면 SVG를 그대로 쓴다
function pixelate(canvas, svg) {
  const s = svg.replace('<svg', `<svg xmlns="http://www.w3.org/2000/svg" shape-rendering="crispEdges" width="${canvas.width}" height="${canvas.height}"`), im = new Image();
  im.onload = () => { const g = canvas.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(im, 0, 0, canvas.width, canvas.height); };
  im.onerror = () => { canvas.outerHTML = svg.replace('<svg', '<svg class="map"'); };
  im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s);
}

// ---------- 화면 ----------
const going = (el) => { el?.classList.add('going'); setTimeout(() => el?.classList.remove('going'), 1500); };
const iconOf = (g) => g.icon || new URL('assets/icon/icon-192.png', g.url).href;

function render(games) {
  const m = mapSvg(games), cw = 420, ch = Math.round(cw / m.ratio);
  document.querySelector('#count').textContent = `게임 ${games.length}개`;
  const box = document.querySelector('#map');
  box.style.aspectRatio = `${m.ratio}`; box.style.setProperty('--r', m.ratio);
  box.innerHTML = `<canvas class="map px" width="${cw}" height="${ch}" aria-hidden="true"></canvas>${m.over}`;
  pixelate(box.querySelector('canvas'), m.art);
  box.querySelectorAll('.plot[data-i]').forEach((el) => {
    const tag = () => box.querySelector(`.tagged[data-i="${el.dataset.i}"]`);
    el.addEventListener('click', () => going(tag()));
    el.addEventListener('pointerenter', () => tag()?.classList.add('hov'));
    el.addEventListener('pointerleave', () => tag()?.classList.remove('hov'));
  });
  document.querySelector('#list').innerHTML = games.map((g) => `<li><a class="card" href="${esc(g.url)}"${TGT}><img src="${esc(iconOf(g))}" alt="" width="48" height="48" loading="lazy" onerror="this.style.visibility='hidden'"><span><b>${esc(g.name)}</b><small>${esc(g.desc || '')}</small></span><i aria-hidden="true">›</i></a></li>`).join('');
  document.querySelectorAll('.card').forEach((el) => el.addEventListener('click', () => going(el)));
}

function installTip() {
  const ios = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const standalone = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
  const tip = document.querySelector('#tip');
  if (!ios || standalone || framed || localStorage.getItem('portal-tip') === 'off') return;
  tip.hidden = false;
  tip.querySelector('button').addEventListener('click', () => { tip.hidden = true; localStorage.setItem('portal-tip', 'off'); });
}

fetch('games.json', { cache: 'no-cache' }).then((r) => r.json()).then((d) => render((d.games || []).filter((g) => g && g.url && g.name)))
  .catch(() => { document.querySelector('#map').innerHTML = '<p class="err">게임 목록(games.json)을 읽지 못했어요.</p>'; });
installTip();
