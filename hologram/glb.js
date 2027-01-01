// GLB 파일을 부품 목록으로 바꾼다. 부품이 나뉜 파일은 그대로 쓰고, 통짜 파일은 split.mjs로 나눈다.
import * as THREE from 'three';
import { GLTFLoader } from '../world/lib/addons/loaders/GLTFLoader.js';
import { splitMesh } from './split.mjs';

const MAX = 24;
export async function fromGlb(buf) {
  const { scene } = await new GLTFLoader().parseAsync(buf, '');
  scene.updateMatrixWorld(true);
  let list = [];
  scene.traverse(m => {
    if (!m.isMesh || !m.geometry.attributes.position) return;
    const g = (m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()).applyMatrix4(m.matrixWorld);
    if (!g.attributes.normal) g.computeVertexNormals();
    const near = m.name && !/^(mesh|node|geometry|object)?[_\-. \d]*$/i.test(m.name) ? m.name : '';
    list.push({ g, mat: Array.isArray(m.material) ? m.material[0] : m.material, name: near });
  });
  if (!list.length) throw new Error('메시 없음');
  return toParts(list);
}

// 메시 목록을 부품 목록으로. 하나뿐이면 나눈다
export function toParts(list) {
  let note = `부품 ${list.length}개를 찾았습니다.`;
  if (list.length === 1) {
    const { label, count, how } = splitMesh(list[0].g.attributes.position.array);
    list = cut(list[0], label, count);
    note = how === '덩어리' ? `떨어진 덩어리 ${list.length}개로 나눴습니다.` : `한 덩어리로 된 모델이라 위치에 따라 ${list.length}조각으로 나눴습니다.`;
  }
  const size = list.map(e => e.g.attributes.position.count), all = new THREE.Box3();
  for (const e of list) { e.g.computeBoundingBox(); all.union(e.g.boundingBox); e.c = e.g.boundingBox.getCenter(new THREE.Vector3()); }
  // 너무 많으면 큰 것만 남기고 나머지는 가장 가까운 부품에 붙인다
  const order = list.map((_, i) => i).sort((a, b) => size[b] - size[a]), main = order.slice(0, MAX).map(i => ({ ...list[i], rest: [] }));
  for (const i of order.slice(MAX)) main.reduce((a, b) => a.c.distanceTo(list[i].c) <= b.c.distanceTo(list[i].c) ? a : b).rest.push(list[i]);
  const mid = all.getCenter(new THREE.Vector3()), R = all.getSize(new THREE.Vector3()).length() / 2 || 1;
  const parts = main.map((e, i) => {
    const node = new THREE.Group();
    for (const q of [e, ...e.rest]) { const m = new THREE.Mesh(q.g); m.userData.own = own(q.mat); m.userData.smooth = q.smooth; node.add(m); }
    const dir = e.c.clone().sub(mid); if (dir.length() < R * .04) dir.set(0, R * .04, 0);
    dir.multiplyScalar(1.1).addScaledVector(dir.clone().normalize(), R * .35);
    return { name: e.name || `${i + 1}번 부품`, dir, node };
  });
  return { parts, note };
}
function own(mat) { // 부품마다 따로 강조할 수 있게 재질을 복제한다
  const m = mat.clone(); m.side = THREE.DoubleSide; return m;
}
function cut({ g, mat, smooth }, label, count) {
  const out = [];
  for (let k = 0; k < count; k++) {
    let n = 0; for (const l of label) if (l === k) n++;
    if (!n) continue; const q = new THREE.BufferGeometry();
    for (const [name, a] of Object.entries(g.attributes)) {
      if (!a.array || a.isInterleavedBufferAttribute) continue;
      const w = a.itemSize * 3, arr = new a.array.constructor(n * w); let o = 0;
      label.forEach((l, t) => { if (l === k) { arr.set(a.array.subarray(t * w, t * w + w), o); o += w; } });
      q.setAttribute(name, new THREE.BufferAttribute(arr, a.itemSize, a.normalized));
    }
    if (!q.attributes.normal) q.computeVertexNormals();
    out.push({ g: q, mat, name: '', smooth });
  }
  return out;
}
