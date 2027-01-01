// 프로그램 아이콘을 입체 부품으로 바꾼다. 색이 다른 조각마다 부품이 되고 안쪽 조각일수록 앞으로 나온다.
import * as THREE from 'three';
import { trace } from './trace.mjs';
import { toCreasedNormals } from '../world/lib/addons/utils/BufferGeometryUtils.js';

const own = f => new URL(`./icons/${f}`, import.meta.url).href, shared = f => new URL(`../games/assets/icon/${f}`, import.meta.url).href;
const SITE = new URL('/', /github\.io$/.test(location.hostname) ? location.href : 'https://seung000313-oss.github.io/').href; // 게임들이 올라간 곳
// 새 아이콘은 그림을 icons/에 넣고 한 줄을 더한다. url은 안에서 띄울 게임 주소, link는 새 창으로 여는 주소, card는 선택 카드에 쓰는 짧은 이름이다
export const ICONS = [
  { id: 'i-nine', url: SITE + 'Bb/', card: '나인', name: '시그니처 나인', src: own('bb.svg') },
  { id: 'i-eleven', url: SITE + 'Bb/sports/eleven/', card: '일레븐', name: '시그니처 일레븐', src: own('eleven.svg') },
  { id: 'i-sports', url: SITE + 'Bb/sports/', card: '스포츠', name: '시그니처 스포츠', src: own('sports.svg') },
  { id: 'i-alias', url: SITE + 'Bb/alias/', card: '배포판', name: '시그니처 나인 배포판', src: own('alias.svg') },
  { id: 'i-history', url: SITE + 'history-sim/', card: '한국사', name: '한국사 복구반', src: own('history.png') },
  { id: 'i-stock', url: SITE + 'stock-sim/', card: '투자', name: '투자 복기실', src: own('stock.png') },
  { id: 'i-safety', url: SITE + 'safety-sim/', card: '안전', name: '산업안전시뮬레이터', src: own('safety.svg') },
  { id: 'i-chem', link: 'https://claude.ai/artifact/68Rr41SbRhDG2JCeZizw6j', card: '화학', name: '화학 골목 오락실', src: shared('chem.svg') },
  { id: 'i-crochet', url: SITE + 'crochet/', card: '한코', name: '한코 뜨개마을', src: own('crochet.png') },
  { id: 'i-jarvis', url: SITE + 'aiedu/', card: '자비스', name: '자비스 작업실', src: shared('jarvis-192.png') },
].map(d => ({ ...d, yaw: -.5, pitch: .14, side: -.95, spread: 1, icon: true }));

export async function fromImage(src) {
  const im = new Image(); im.src = src; await im.decode();
  const vec = /\.svg$|^data:image\/svg/i.test(src), W = im.naturalWidth || 512, H = im.naturalHeight || 512, big = Math.max(W, H);
  const k = vec || big > 512 ? 512 / big : Math.max(1, Math.floor(512 / big)), w = Math.round(W * k), h = Math.round(H * k); // 도트 그림은 정수 배로만 키워 계단을 지킨다
  const c = Object.assign(document.createElement('canvas'), { width: w, height: h }), g = c.getContext('2d', { willReadFrequently: true });
  g.imageSmoothingEnabled = !!vec || k < 1; if (Math.abs(w - h) < 3) { g.beginPath(); g.roundRect(0, 0, w, h, w * .18); g.clip(); } g.drawImage(im, 0, 0, w, h); // 네모난 아이콘은 휴대폰 화면처럼 모서리를 둥글린다
  return build(trace(g.getImageData(0, 0, w, h).data, w, h), w, h);
}

// 아이콘 모두를 둥글게 휜 벽에 걸어 둔다. 아이콘 하나가 부품 하나다
export const WALL = { id: 'apps', name: '내 프로그램', menu: true, yaw: 0, pitch: .04, spread: 1 };
export async function buildWall() {
  const all = await Promise.all(ICONS.map(d => fromImage(d.src))), tall = innerHeight > innerWidth, C = tall ? 3 : 5, rows = Math.ceil(ICONS.length / C);
  return all.map((parts, i) => {
    const node = new THREE.Group(), a = ((i % C) - (C - 1) / 2) * .4, R = 6.6; for (const p of parts) node.add(p.node);
    const box = new THREE.Group(); box.add(node); box.position.set(Math.sin(a) * R, ((rows - 1) / 2 - (i / C | 0)) * 3.1, R - Math.cos(a) * R); box.rotation.y = -a; const hold = new THREE.Group(); hold.add(box);
    return { name: ICONS[i].card, dir: new THREE.Vector3(), node: hold, go: ICONS[i].id };
  });
}

const T0 = .16, T = .15, GAP = .012;
function build(list, w, h) {
  if (!list.length) throw new Error('모양을 찾지 못함');
  const S = 2 / Math.max(w, h), to = ([x, y]) => new THREE.Vector2((x - w / 2) * S, (h / 2 - y) * S), plate = list.filter(p => !p.level).reduce((a, b) => b.area > a.area ? b : a), many = list.length > 14, set = new Map();
  for (const p of list) { const key = many ? `${p.level}|${p.color}` : set.size, e = set.get(key) || set.set(key, []).get(key); e.push(p); }
  const names = new Map(), sets = [...set.values()].sort((a, b) => a[0].level - b[0].level);
  const label = e => e.includes(plate) ? '바탕판' : `${hue(e[0].color).name} 조각`; for (const e of sets) names.set(label(e), (names.get(label(e)) || 0) + 1);
  const used = new Map(), parts = sets.map(e => {
    const node = new THREE.Group(), lv = e[0].level, base = e.includes(plate), deep = lv ? T : T0, tone = hue(e[0].color), box = new THREE.Box3();
    const mat = new THREE.MeshPhysicalMaterial({ color: new THREE.Color().setRGB(...e[0].color.map(v => v / 255), THREE.SRGBColorSpace).multiplyScalar(.72), roughness: .5, envMapIntensity: .55, clearcoat: .25, clearcoatRoughness: .3, side: THREE.DoubleSide });
    for (const p of e) {
      const s = new THREE.Shape(p.outline.map(to)); s.holes = p.holes.filter(q => q.length > 2).map(q => new THREE.Path(q.map(to)));
      const g = toCreasedNormals(new THREE.ExtrudeGeometry(s, { depth: deep - .024, bevelEnabled: true, bevelThickness: .012, bevelSize: .01, bevelOffset: -.01, bevelSegments: 1 }), .6), m = new THREE.Mesh(g);
      m.position.z = lv ? T0 + GAP + (lv - 1) * (T + GAP) : 0; m.userData.own = mat; m.userData.tint = [tone.holo, base ? .12 : 1.5]; node.add(m); g.computeBoundingBox(); box.union(g.boundingBox);
    }
    const c = box.getCenter(new THREE.Vector3()), n = label(e); used.set(n, (used.get(n) || 0) + 1);
    return { name: names.get(n) > 1 ? `${n} ${used.get(n)}` : n, dir: new THREE.Vector3(lv ? c.x * .5 : 0, lv ? c.y * .5 : 0, lv * .62 - .35), node };
  });
  return parts;
}

// 색 이름과 홀로그램 색. 흰색과 회색은 청록으로, 나머지는 제 색을 밝게 살린다
function hue(rgb) {
  const o = {}; new THREE.Color().setRGB(...rgb.map(v => v / 255), THREE.SRGBColorSpace).getHSL(o, THREE.SRGBColorSpace); const a = o.h * 360, grey = o.s < .22 || o.l < .07 || o.l > .93 || (o.l > .85 && o.s < .7);
  if (grey) return { name: o.l > .8 ? '흰색' : o.l < .22 ? '검은색' : '회색', holo: o.l > .5 ? '#9aecff' : '#3f9fe0' };
  const name = a < 14 || a >= 335 ? (o.l > .72 ? '분홍색' : '빨간색') : a < 42 ? (o.l < .45 ? '갈색' : '주황색') : a < 70 ? '노란색' : a < 170 ? '초록색' : a < 200 ? '청록색' : a < 255 ? (o.l < .2 ? '남색' : '파란색') : '보라색';
  return { name, holo: '#' + new THREE.Color().setHSL(o.h, Math.max(.75, o.s), .62, THREE.SRGBColorSpace).lerp(new THREE.Color('#7fe6ff'), .12).getHexString() };
}
