// 물체 정의. 물체는 부품 목록이고, 부품마다 이름과 분해 방향(dir)이 있다.
// 새 물체는 OBJECTS 끝에 같은 꼴로 더하면 선택 카드까지 자동으로 생긴다.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { toCreasedNormals } from '../world/lib/addons/utils/BufferGeometryUtils.js';

const { PI, cos, sin } = Math;
const TAU = PI * 2;

/* 형상 도구: 모서리는 모두 베벨을 준다 */
const box = (w, h, d, r = 0.03) => new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.01, h / 2.01, d / 2.01));
const lathe = (pts, seg = 56) => toCreasedNormals(new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), seg), 0.55);
const cyl = (r, h, b = 0.02, r2 = r, seg = 56) => {
  b = Math.min(b, h / 2.1, r / 2, r2 / 2);
  return lathe([[0, -h / 2], [r - b, -h / 2], [r, -h / 2 + b], [r2, h / 2 - b], [r2 - b, h / 2], [0, h / 2]], seg);
};
const ring = (ro, ri, h, b = 0.015, seg = 64) => {
  b = Math.min(b, h / 2.1, (ro - ri) / 2.1);
  return lathe([[ri + b, -h / 2], [ro - b, -h / 2], [ro, -h / 2 + b], [ro, h / 2 - b], [ro - b, h / 2], [ri + b, h / 2], [ri, h / 2 - b], [ri, -h / 2 + b], [ri + b, -h / 2]], seg);
};
const ball = (r, sx = 1, sy = 1, sz = 1) => new THREE.SphereGeometry(r, 40, 24).scale(sx, sy, sz);
const torus = (r, t, arc = TAU) => new THREE.TorusGeometry(r, t, 14, 64, arc);
const pipe = (pts, r) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), 40, r, 12);
const plate = (shape, depth, b = 0.012) => new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 2, curveSegments: 20 }).translate(0, 0, -depth / 2);
const poly = pts => new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], p[1])));
const gearShape = (r, teeth, hole) => {
  const pts = [], t = TAU / teeth, d = r * 0.13;
  for (let i = 0; i < teeth; i++) for (const [f, k] of [[0, 0], [.22, 1], [.5, 1], [.72, 0]]) {
    const a = (i + f) * t, q = r - (k ? 0 : d); pts.push([cos(a) * q, sin(a) * q]);
  }
  const s = poly(pts), n = 4;
  s.holes.push(new THREE.Path().absarc(0, 0, hole, 0, TAU, true));
  if (r > 0.16) for (let i = 0; i < n; i++) {
    const a = i / n * TAU + .2; s.holes.push(new THREE.Path().absarc(cos(a) * r * .55, sin(a) * r * .55, r * .17, 0, TAU, true));
  }
  return s;
};
const gear = (r, teeth, d, hole = r * .14) => plate(gearShape(r, teeth, hole), d, 0.006);

/* 부품 만들기: add(형상, 재질, 위치, 회전) */
function part(name, dir, build) {
  const node = new THREE.Group();
  const add = (geo, mat, p = [0, 0, 0], r = [0, 0, 0]) => {
    const m = new THREE.Mesh(geo, null);
    m.userData.mat = mat; m.position.set(...p); m.rotation.set(...r);
    node.add(m); return m;
  };
  build(add);
  node.name = name;
  return { name, dir: new THREE.Vector3(...dir), node };
}
const X = [PI / 2, 0, 0], Z = [0, 0, PI / 2]; // 원기둥 축을 z, x로 눕히기

function drone() {
  const parts = [
    part('상부 덮개', [0, 1.15, 0], a => {
      a(box(.86, .16, 1.16, .075), 'white', [0, .17, 0]);
      a(box(.5, .05, .62, .024), 'dark', [0, .255, -.06]);
      a(box(.1, .02, .34, .008), 'glow', [0, .285, -.06]);
      for (const s of [-1, 1]) a(box(.03, .05, .7, .012), 'accent', [s * .425, .17, 0]);
    }),
    part('배터리', [0, .68, 0], a => {
      a(box(.46, .13, .74, .03), 'dark', [0, .035, .02]);
      a(box(.47, .05, .2, .012), 'accent', [0, .05, .16]);
      for (let i = 0; i < 4; i++) a(box(.035, .03, .02, .006), 'gold', [-.09 + i * .06, .03, -.36]);
    }),
    part('제어 기판', [0, .32, 0], a => {
      a(box(.62, .025, .88, .008), 'board', [0, -.06, 0]);
      a(box(.18, .04, .18, .008), 'dark', [0, -.03, 0]);
      for (const [x, z] of [[-.2, -.28], [.2, -.28], [-.2, .28], [.2, .28]]) a(box(.1, .035, .12, .006), 'metal', [x, -.03, z]);
      for (let i = 0; i < 6; i++) a(cyl(.018, .05, .004), 'gold', [-.25 + i * .1, -.03, .4]);
    }),
    part('하부 골격', [0, -.38, 0], a => {
      a(box(.8, .1, 1.1, .045), 'dark', [0, -.13, 0]);
      for (let i = 0; i < 5; i++) a(box(.5, .02, .045, .008), 'metal', [0, -.185, -.1 + i * .1]);
    }),
    part('짐벌 카메라', [0, -.8, .75], a => {
      a(box(.16, .08, .14, .02), 'metal', [0, -.2, .5]);
      a(box(.05, .2, .09, .018), 'metal', [.15, -.29, .5]);
      a(ball(.115), 'dark', [0, -.31, .5]);
      a(cyl(.07, .1, .01), 'metal', [0, -.31, .6], X);
      a(ball(.056, 1, 1, .5), 'glass', [0, -.31, .65]);
    }),
  ];
  for (const s of [-1, 1]) parts.push(part(s < 0 ? '왼쪽 착륙 다리' : '오른쪽 착륙 다리', [s * .45, -.85, -.15], a => {
    for (const z of [-.3, .3]) a(pipe([[s * .28, -.15, z], [s * .4, -.3, z], [s * .46, -.52, z]], .026), 'dark');
    a(pipe([[s * .46, -.52, -.5], [s * .46, -.535, 0], [s * .46, -.52, .5]], .032), 'rubber');
  }));
  const names = { '-1,1': '앞왼쪽', '1,1': '앞오른쪽', '-1,-1': '뒤왼쪽', '1,-1': '뒤오른쪽' };
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const n = names[`${sx},${sz}`], x = sx * 1.02, z = sz * 1.02;
    parts.push(part(`${n} 팔`, [sx * .6, 0, sz * .6], a => {
      const arm = a(box(.15, .1, .98, .04), 'white', [sx * .68, .0, sz * .72], [0, Math.atan2(sx * .72, sz * .72), 0]);
      arm.scale.set(1, 1, 1);
      a(cyl(.15, .17, .025), 'dark', [x, .03, z]);
      a(cyl(.125, .1, .02), 'metal', [x, .16, z]);
      a(cyl(.05, .03, .006), sz > 0 ? 'glow' : 'accent', [x, -.07, z]);
    }));
    parts.push(part(`${n} 프로펠러`, [sx * .78, .75, sz * .78], a => {
      a(cyl(.055, .07, .015), 'metal', [x, .25, z]);
      for (let k = 0; k < 3; k++) {
        const b = poly([[.03, -.03], [.2, -.065], [.44, -.05], [.54, -.012], [.5, .022], [.2, .04], [.03, .03]]);
        const ang = k * TAU / 3 + .6 * sx * sz;
        const g = plate(b, .012, .005).rotateX(-PI / 2 + .16).rotateY(ang);
        a(g, 'rubber', [x, .25, z]);
      }
    }));
  }
  return parts;
}

function watch() {
  // 눈금판이 +z를 본다. 부품은 z축을 따라 층층이 벌어진다.
  const strap = (s, a) => {
    const n = 7;
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1), w = .74 - t * .16, y = s * (1.04 + i * .185), z = -.03 - t * t * .42;
      a(box(w, .17, .09, .035), i % 2 ? 'metal' : 'steel', [0, y, z], [s * t * .55, 0, 0]);
      a(box(w * .36, .175, .1, .03), 'gold', [0, y, z + .008], [s * t * .55, 0, 0]);
    }
  };
  return [
    part('위쪽 시곗줄', [0, .62, -.1], a => strap(1, a)),
    part('아래쪽 시곗줄', [0, -.62, -.1], a => strap(-1, a)),
    part('유리', [0, 0, 1.75], a => { a(lathe([[0, .035], [.45, .03], [.66, .012], [.7, -.012], [.68, -.02], [0, -.02]]), 'glass', [0, 0, .2], X); }),
    part('베젤', [0, 0, 1.35], a => {
      a(ring(.86, .69, .09, .025), 'steel', [0, 0, .17], X);
      for (let i = 0; i < 60; i++) { const t = i / 60 * TAU; a(box(i % 5 ? .01 : .022, i % 5 ? .05 : .09, .012, .004), i % 5 ? 'metal' : 'gold', [sin(t) * .775, cos(t) * .775, .216], [0, 0, -t]); }
    }),
    part('시곗바늘', [0, 0, 1], a => {
      a(box(.05, .36, .018, .007), 'gold', [-.1, .135, .12], [0, 0, .95]);
      a(box(.034, .56, .016, .007), 'gold', [.17, .2, .14], [0, 0, -.75]);
      a(box(.012, .68, .01, .004), 'accent', [.03, -.2, .155], [0, 0, .15]);
      a(cyl(.04, .07, .01), 'gold', [0, 0, .135], X);
    }),
    part('눈금판', [0, 0, .62], a => {
      a(cyl(.685, .03, .008), 'navy', [0, 0, .08], X);
      for (let i = 0; i < 12; i++) { const t = i / 12 * TAU, L = i % 3 ? .1 : .16; a(box(.035, L, .02, .006), i % 3 ? 'steel' : 'gold', [sin(t) * (.62 - L / 2), cos(t) * (.62 - L / 2), .102], [0, 0, -t]); }
      a(ring(.15, .135, .014, .004), 'steel', [0, -.3, .1], X);
      a(box(.13, .1, .012, .01), 'white', [.37, 0, .1]);
    }),
    part('톱니 기어열', [0, 0, .22], a => {
      a(gear(.27, 36, .03), 'gold', [-.2, .24, .02]);
      a(gear(.19, 28, .03), 'steel', [.22, .3, .035]);
      a(gear(.15, 22, .03), 'gold', [.4, .03, .02]);
      a(gear(.21, 30, .03), 'steel', [-.35, -.15, .035]);
      for (const [x, y] of [[-.2, .24], [.22, .3], [.4, .03], [-.35, -.15]]) a(cyl(.022, .09, .005), 'accent', [x, y, .025], X);
    }),
    part('밸런스 휠', [.0, -.25, .42], a => {
      a(torus(.19, .018), 'gold', [.13, -.32, .03]);
      a(box(.37, .024, .018, .006), 'gold', [.13, -.32, .03]);
      a(torus(.07, .005), 'steel', [.13, -.32, .045]); a(torus(.045, .005), 'steel', [.13, -.32, .05]); a(torus(.1, .005), 'steel', [.13, -.32, .04]);
      a(cyl(.026, .08, .006), 'accent', [.13, -.32, .035], X);
    }),
    part('무브먼트 판', [0, 0, -.18], a => {
      a(cyl(.66, .05, .012), 'metal', [0, 0, -.035], X);
      for (let i = 0; i < 6; i++) { const t = i / 6 * TAU + .3; a(cyl(.032, .03, .006, .032, 20), 'gold', [cos(t) * .58, sin(t) * .58, 0], X); }
    }),
    part('케이스', [0, 0, -.55], a => {
      a(ring(.88, .69, .26, .045), 'steel', [0, 0, 0], X);
      for (const sx of [-1, 1]) for (const sy of [-1, 1]) a(box(.13, .34, .19, .04), 'steel', [sx * .44, sy * .87, -.02], [sy * .12, 0, 0]);
    }),
    part('용두', [.72, 0, -.3], a => {
      a(cyl(.045, .12, .008), 'metal', [.9, 0, 0], Z);
      a(cyl(.1, .11, .02, .1, 20), 'gold', [.99, 0, 0], Z);
    }),
    part('자동 태엽 추', [0, 0, -1], a => {
      const s = new THREE.Shape(); s.absarc(0, 0, .6, PI + .12, TAU - .12, false); s.absarc(0, 0, .36, TAU - .2, PI + .2, true);
      a(plate(s, .035, .01), 'gold', [0, 0, -.1]);
      a(box(.09, .42, .03, .01), 'steel', [0, -.2, -.095]); a(cyl(.085, .06, .012), 'steel', [0, 0, -.1], X);
    }),
    part('뒷면 덮개', [0, 0, -1.45], a => {
      a(ring(.8, .5, .05, .015), 'steel', [0, 0, -.16], X); a(cyl(.5, .02, .005), 'glass', [0, 0, -.16], X);
      for (let i = 0; i < 6; i++) { const t = i / 6 * TAU; a(box(.08, .05, .014, .006), 'dark', [cos(t) * .66, sin(t) * .66, -.184], [0, 0, t]); }
    }),
  ];
}

function camera() {
  return [
    part('본체', [0, 0, 0], a => {
      // 가운데가 뚫린 틀이라 센서가 보인다
      const s = poly([[-.98, -.58], [.98, -.58], [.98, .42], [.84, .52], [-.84, .52], [-.98, .42]]);
      s.holes.push(new THREE.Path().absarc(.1, -.03, .43, 0, TAU, true));
      a(plate(s, .42, .03), 'dark', [0, 0, 0]);
      a(ring(.5, .42, .06, .015), 'steel', [.1, -.03, .25], X);
      a(box(.3, .78, .03, .012), 'rubber', [-.72, -.06, .245]);
    }),
    part('손잡이', [-.75, 0, .25], a => { a(box(.3, .96, .3, .11), 'rubber', [-.83, -.06, .33]); a(box(.06, .28, .02, .008), 'accent', [-.83, .12, .485]); }),
    part('윗덮개', [0, .72, 0], a => {
      a(box(1.72, .12, .42, .04), 'steel', [0, .6, 0]);
      a(plate(poly([[-.3, 0], [.3, 0], [.2, .24], [-.2, .24]]), .36, .025), 'steel', [.1, .66, 0]);
      a(box(.24, .03, .2, .008), 'metal', [.1, .935, -.02]);
    }),
    part('셔터 단추와 다이얼', [-.15, 1.15, .05], a => {
      a(cyl(.1, .07, .015), 'metal', [-.74, .7, .08]); a(cyl(.055, .05, .012), 'accent', [-.74, .755, .08]);
      a(cyl(.14, .1, .015, .14, 24), 'dark', [.66, .71, -.02]); a(cyl(.1, .02, .006), 'steel', [.66, .77, -.02]);
      a(cyl(.11, .08, .015, .11, 24), 'dark', [-.44, .7, -.06]);
    }),
    part('렌즈 몸통', [0, 0, .95], a => {
      a(ring(.45, .34, .3, .02), 'dark', [.1, -.03, .44], X); a(ring(.47, .4, .035, .008), 'accent', [.1, -.03, .57], X);
      for (let i = 0; i < 9; i++) a(box(.012, .07, .008, .003), 'white', [.1 + sin(-.5 + i * .12) * .452, -.03 + cos(-.5 + i * .12) * .452, .44], [PI / 2, 0, 0]);
    }),
    part('조리개', [0, 0, 1.28], a => {
      a(ring(.33, .28, .05, .01), 'metal', [.1, -.03, .5], X);
      for (let i = 0; i < 7; i++) {
        const t = i / 7 * TAU, g = plate(poly([[-.02, .11], [.24, .09], [.2, .26], [.02, .28], [-.1, .24]]), .006, .002).rotateZ(t);
        a(g, 'steel', [.1, -.03, .5 + i * .002]);
      }
    }),
    part('초점 고리', [0, 0, 1.62], a => {
      a(ring(.47, .36, .28, .02), 'rubber', [.1, -.03, .74], X);
      for (let i = 0; i < 40; i++) { const t = i / 40 * TAU; a(box(.03, .018, .2, .006), 'dark', [.1 + cos(t) * .472, -.03 + sin(t) * .472, .74], [0, 0, t + PI / 2]); }
    }),
    part('중간 렌즈', [0, 0, 1.98], a => { a(ball(.31, 1, 1, .26), 'glass', [.1, -.03, .72]); a(ring(.345, .31, .07, .01), 'metal', [.1, -.03, .72], X); }),
    part('앞 렌즈', [0, 0, 2.42], a => { a(ball(.36, 1, 1, .24), 'glass', [.1, -.03, .9]); a(ring(.45, .36, .1, .02), 'dark', [.1, -.03, .93], X); a(ring(.4, .385, .012, .004), 'gold', [.1, -.03, .985], X); }),
    part('이미지 센서', [0, 0, -.62], a => { a(box(.8, .62, .04, .012), 'board', [.1, -.03, -.1]); a(box(.6, .4, .03, .006), 'glow', [.1, -.03, -.07]); a(ring(.03, .012, .05, .005), 'gold', [-.25, .22, -.08], X); a(ring(.03, .012, .05, .005), 'gold', [.45, -.28, -.08], X); }),
    part('메인 기판', [0, 0, -1.05], a => {
      a(box(1.5, .84, .025, .008), 'board', [.05, -.04, -.15]);
      a(box(.26, .26, .035, .008), 'dark', [-.15, .05, -.18]); a(box(.2, .14, .035, .008), 'dark', [.3, .12, -.18]);
      for (let i = 0; i < 7; i++) a(box(.05, .09, .03, .005), 'gold', [-.5 + i * .17, -.34, -.175]);
    }),
    part('뒤 화면', [.05, 0, -1.55], a => { a(box(1.24, .82, .06, .025), 'dark', [-.18, -.05, -.25]); a(box(1.08, .68, .014, .006), 'screen', [-.18, -.05, -.283]); a(cyl(.1, .04, .01), 'metal', [.64, -.1, -.25], X); a(cyl(.04, .05, .01), 'steel', [.64, -.1, -.255], X); }),
    part('배터리', [-.35, -.85, 0], a => { a(box(.3, .5, .24, .03), 'accent', [-.72, -.26, .0]); a(box(.2, .02, .08, .006), 'gold', [-.72, -.515, 0]); }),
  ];
}

function engine() {
  const cx = i => -.72 + i * .48;
  const parts = [
    part('실린더 블록', [0, 0, 0], a => {
      const s = poly([[-1.02, -.34], [1.02, -.34], [1.02, .34], [-1.02, .34]]);
      for (let i = 0; i < 4; i++) s.holes.push(new THREE.Path().absarc(cx(i), 0, .2, 0, TAU, true));
      a(plate(s, .62, .025).rotateX(PI / 2), 'metal', [0, .12, 0]);
      a(box(2.06, .22, .78, .04), 'metal', [0, -.28, 0]);
      for (let i = 0; i < 5; i++) a(box(.05, .5, .05, .015), 'steel', [-.96 + i * .48, .1, .38]);
      for (let i = 0; i < 4; i++) a(cyl(.07, .04, .01), 'accent', [cx(i), .06, .375], X);
    }),
    part('크랭크축', [0, -.72, 0], a => {
      a(cyl(.085, 2.5, .015), 'steel', [0, -.4, 0], Z);
      for (let i = 0; i < 4; i++) { const u = i === 0 || i === 3 ? 1 : -1; for (const d of [-.09, .09]) a(box(.055, .34, .2, .03), 'steel', [cx(i) + d, -.4 - u * .03, 0]); a(cyl(.06, .2, .01), 'gold', [cx(i), -.4 + u * .1, 0], Z); }
    }),
    part('오일 팬', [0, -1.25, 0], a => {
      a(box(2.1, .05, .8, .02), 'dark', [0, -.42, 0]);
      a(plate(poly([[-.92, 0], [.92, 0], [.8, -.16], [.1, -.17], [-.2, -.36], [-.78, -.36]]), .58, .03), 'dark', [0, -.46, 0]);
      a(cyl(.05, .05, .01, .05, 6), 'gold', [-.5, -.85, 0]);
    }),
    part('실린더 헤드', [0, 1.02, 0], a => {
      a(box(2.04, .24, .7, .03), 'steel', [0, .58, 0]);
      for (let i = 0; i < 4; i++) { a(cyl(.1, .16, .015), 'metal', [cx(i), .56, -.4], X); a(box(.2, .12, .05, .015), 'dark', [cx(i), .58, .36]); }
    }),
    part('캠축', [0, 1.45, 0], a => {
      for (const z of [-.18, .18]) { a(cyl(.045, 2.16, .01), 'steel', [0, .77, z], Z); for (let i = 0; i < 8; i++) a(ball(.085, .42, 1.25, .85), 'gold', [cx(i >> 1) + (i % 2 ? .1 : -.1), .775, z], [i * 1.1, 0, 0]); }
    }),
    part('헤드 덮개', [0, 1.98, 0], a => {
      a(box(2.02, .22, .68, .07), 'accent', [0, .86, 0]);
      for (const z of [-.18, .18]) a(box(1.7, .05, .1, .02), 'dark', [0, .975, z]);
      a(cyl(.1, .09, .02), 'dark', [.72, 1.0, 0]);
    }),
    part('점화 플러그', [0, 2.5, 0], a => { for (let i = 0; i < 4; i++) { a(cyl(.045, .2, .01), 'white', [cx(i), 1.05, 0]); a(cyl(.062, .06, .01, .062, 6), 'steel', [cx(i), .95, 0]); a(cyl(.02, .08, .005), 'gold', [cx(i), 1.18, 0]); } }),
    part('플라이휠', [.85, -.35, 0], a => { a(ring(.5, .16, .1, .02), 'steel', [1.2, -.4, 0], Z); a(gear(.53, 64, .04, .46).rotateY(PI / 2), 'metal', [1.2, -.4, 0]); a(cyl(.16, .08, .015), 'dark', [1.2, -.4, 0], Z); for (let i = 0; i < 6; i++) { const t = i / 6 * TAU; a(cyl(.03, .03, .006, .03, 6), 'gold', [1.26, -.4 + cos(t) * .26, sin(t) * .26], Z); } }),
    part('타이밍 벨트와 풀리', [-.95, .15, 0], a => {
      a(gear(.19, 24, .1).rotateY(PI / 2), 'metal', [-1.17, -.4, 0]);
      for (const z of [-.18, .18]) a(gear(.17, 24, .1).rotateY(PI / 2), 'metal', [-1.17, .77, z]);
      const c = new THREE.CatmullRomCurve3([[0, -.6, 0], [0, -.48, .18], [0, .2, .28], [0, .8, .36], [0, .97, .2], [0, .97, -.2], [0, .8, -.36], [0, .2, -.28], [0, -.48, -.18]].map(p => new THREE.Vector3(...p)), true);
      a(new THREE.TubeGeometry(c, 90, .026, 8, true).scale(2.2, 1, 1), 'rubber', [-1.17, 0, 0]);
    }),
    part('배기관', [0, .2, -.95], a => {
      for (let i = 0; i < 4; i++) a(pipe([[cx(i), .56, -.42], [cx(i) * .96, .5, -.62], [cx(i) * .7 + .1, .2, -.74], [.25, -.1, -.74]], .07), 'gold');
      a(pipe([[.25, -.02, -.74], [.3, -.3, -.72], [.55, -.5, -.66]], .11), 'steel');
    }),
  ];
  for (let i = 0; i < 4; i++) { const u = i === 0 || i === 3 ? 0 : 1; parts.push(part(`${i + 1}번 피스톤`, [0, .42 - u * .0, .0], a => {
    const y = .2 - u * .2;
    a(cyl(.19, .2, .02), 'steel', [cx(i), y, 0]);
    for (const d of [.03, .065]) a(torus(.19, .008).rotateX(PI / 2), 'dark', [cx(i), y + d, 0]);
    a(box(.07, .34, .09, .025), 'gold', [cx(i), y - .24, 0]); a(ring(.085, .05, .09, .012), 'gold', [cx(i), y - .44, 0], Z);
  })); }
  // 피스톤은 분해하면 블록 앞쪽으로 나와 보인다
  for (const p of parts.slice(-4)) p.dir.set(0, .1, 1.05);
  return parts;
}

function rocket() {
  const parts = [
    part('왼쪽 페어링', [-.55, 2.05, 0], a => fairing(a, -1)),
    part('오른쪽 페어링', [.55, 2.05, 0], a => fairing(a, 1)),
    part('인공위성', [0, 1.62, 0], a => {
      a(box(.2, .28, .2, .02), 'gold', [0, 1.42, 0]);
      for (const s of [-1, 1]) for (let k = 0; k < 2; k++) a(box(.012, .24, .09, .004), 'navy', [s * .125, 1.42, -.05 + k * .1]);
      a(lathe([[0, 0], [.07, .02], [.11, .07], [.1, .075], [.06, .035], [0, .018]]), 'white', [0, 1.57, 0]); a(cyl(.01, .1, .003), 'accent', [0, 1.62, 0]);
    }),
    part('2단 추진체', [0, 1.1, 0], a => { a(cyl(.295, .5, .025), 'white', [0, .96, 0]); a(ring(.302, .28, .05, .01), 'accent', [0, 1.13, 0]); a(box(.1, .14, .02, .008), 'navy', [0, .94, .292]); }),
    part('2단 엔진', [0, .78, 0], a => { a(cyl(.09, .1, .015), 'metal', [0, .67, 0]); a(lathe([[.05, .12], [.07, .06], [.14, -.05], [.19, -.14], [.18, -.14], [.13, -.05], [.06, .06], [.04, .12]]), 'gold', [0, .58, 0]); }),
    part('단 연결부', [0, .45, 0], a => { a(ring(.302, .27, .34, .012), 'dark', [0, .53, 0]); for (let i = 0; i < 8; i++) { const t = i / 8 * TAU; a(box(.03, .28, .02, .006), 'metal', [sin(t) * .304, .53, cos(t) * .304], [0, t, 0]); } }),
    part('산화제 탱크', [0, .12, 0], a => { a(cyl(.295, .74, .03), 'white', [0, -.02, 0]); a(ring(.303, .28, .035, .008), 'navy', [0, .28, 0]); for (let i = 0; i < 4; i++) a(box(.05, .08, .012, .004), 'accent', [0, .14 - i * .11, .294]); }),
    part('연료 탱크', [0, -.38, 0], a => { a(cyl(.295, .74, .03), 'steel', [0, -.77, 0]); for (const y of [-.52, -.77, -1.02]) a(ring(.302, .28, .02, .006), 'metal', [0, y, 0]); }),
    part('연료 배관', [0, -.1, .55], a => { a(pipe([[0, .22, .3], [0, .16, .34], [0, -.4, .34], [0, -1.05, .34], [0, -1.14, .29]], .026), 'gold'); for (const y of [-.1, -.55, -.95]) a(box(.08, .03, .07, .01), 'metal', [0, y, .32]); }),
    part('엔진부', [0, -.9, 0], a => { a(cyl(.31, .22, .02, .295), 'dark', [0, -1.25, 0]); for (let i = 0; i < 6; i++) { const t = i / 6 * TAU + .5; a(box(.07, .1, .02, .006), 'metal', [sin(t) * .302, -1.25, cos(t) * .302], [0, t, 0]); } }),
    part('주 엔진 노즐', [0, -1.38, 0], a => { for (let i = 0; i < 5; i++) { const t = i / 4 * TAU, q = i === 4 ? 0 : .18; a(lathe([[.025, .1], [.035, .04], [.07, -.05], [.085, -.13], [.078, -.13], [.06, -.05], [.025, .04], [.015, .1]]), 'gold', [cos(t) * q, -1.43, sin(t) * q]); } }),
  ];
  for (let i = 0; i < 4; i++) { const t = i / 4 * TAU + PI / 4; parts.push(part(`${i + 1}번 날개`, [cos(t) * .6, -.95, -sin(t) * .6], a => {
    const g = plate(poly([[0, .3], [.34, -.1], [.34, -.3], [.06, -.2], [0, -.2]]), .025, .012).translate(.28, -1.16, 0).rotateY(t);
    a(g, 'accent');
  })); }
  return parts;
}
function fairing(a, s) {
  const pts = [[.295, 1.22], [.3, 1.3], [.29, 1.5], [.24, 1.72], [.15, 1.9], [.05, 2.0], [0, 2.01]], inner = pts.map(p => [Math.max(0, p[0] - .018), p[1] - .01]).reverse();
  const g = new THREE.LatheGeometry([...pts, ...inner].map(p => new THREE.Vector2(...p)), 32, s > 0 ? 0 : PI, PI);
  a(toCreasedNormals(g, .6), 'white'); 
  const band = new THREE.LatheGeometry([[.302, 1.24], [.306, 1.28], [.302, 1.32]].map(p => new THREE.Vector2(...p)), 32, s > 0 ? 0 : PI, PI); a(band, 'accent');
}

function suit() {
  const R = '오른쪽', L = '왼쪽';
  const parts = [
    part('헬멧', [0, .95, -.2], a => {
      a(ball(.2, .9, 1.12, 1.02), 'navy', [0, 1.5, -.01]); a(box(.06, .1, .3, .025), 'steel', [0, 1.7, -.02]);
      for (const s of [-1, 1]) { a(cyl(.075, .05, .014), 'steel', [s * .178, 1.49, -.01], Z); a(cyl(.035, .06, .01), 'glow', [s * .185, 1.49, -.01], Z); }
    }),
    part('안면판', [0, .95, .6], a => {
      a(plate(poly([[-.14, .14], [.14, .14], [.155, .0], [.1, -.15], [.05, -.2], [-.05, -.2], [-.1, -.15], [-.155, .0]]), .05, .022), 'white', [0, 1.49, .175]);
      a(plate(poly([[-.12, .045], [0, .015], [.12, .045], [.11, -.01], [0, -.035], [-.11, -.01]]), .02, .006), 'glow', [0, 1.52, .21]);
      for (let i = 0; i < 3; i++) a(box(.07 - i * .012, .012, .02, .004), 'dark', [0, 1.385 - i * .028, .222]);
    }),
    part('목 보호대', [0, .6, 0], a => { a(cyl(.1, .14, .02), 'rubber', [0, 1.25, -.01]); a(ring(.14, .1, .04, .012), 'steel', [0, 1.22, -.01]); }),
    part('가슴 장갑', [0, .28, .75], a => {
      for (const s of [-1, 1]) {
        const g = plate(poly([[s * .015, .17], [s * .22, .2], [s * .33, .1], [s * .3, -.1], [s * .12, -.17], [s * .015, -.13]].sort(() => 0)), .1, .03);
        a(g, 'navy', [0, 1.0, .17], [0, s * .22, 0]);
      }
      a(plate(poly([[-.1, .1], [.1, .1], [.065, -.1], [0, -.16], [-.065, -.1]]), .05, .016), 'white', [0, 1.02, .255]);
    }),
    part('동력 코어', [0, .28, 1.25], a => { a(ring(.072, .048, .05, .01), 'steel', [0, 1.03, .29], X); a(cyl(.048, .04, .01, .048, 6), 'glow', [0, 1.03, .29], X); }),
    part('몸통 골격', [0, .2, 0], a => { a(box(.56, .4, .28, .1), 'dark', [0, 1.0, 0]); a(box(.36, .26, .25, .08), 'dark', [0, .72, 0]); }),
    part('등 추진기', [0, .32, -.8], a => {
      a(box(.36, .36, .12, .05), 'steel', [0, 1.02, -.2]);
      for (const s of [-1, 1]) { a(cyl(.07, .34, .02), 'white', [s * .14, 1.02, -.29]); a(lathe([[.03, .05], [.065, -.05], [.055, -.05], [.02, .05]]), 'dark', [s * .14, .81, -.29]); a(cyl(.035, .01, .003), 'glow', [s * .14, .8, -.29]); }
    }),
    part('복부 장갑', [0, -.02, .6], a => { for (let i = 0; i < 3; i++) a(box(.3 - i * .025, .065, .06, .022), i % 2 ? 'steel' : 'white', [0, .8 - i * .075, .135 - i * .006]); }),
    part('허리 장갑', [0, -.28, .1], a => {
      a(box(.4, .16, .27, .06), 'navy', [0, .53, 0]); a(box(.43, .045, .29, .018), 'steel', [0, .605, 0]); a(box(.1, .06, .03, .012), 'glow', [0, .605, .147]);
      a(plate(poly([[-.07, .05], [.07, .05], [.04, -.12], [-.04, -.12]]), .04, .014), 'white', [0, .5, .15]);
    }),
  ];
  for (const s of [-1, 1]) {
    const n = s < 0 ? R : L; // 마주 본 자세라 화면 왼쪽이 강화복의 오른쪽이다
    parts.push(
      part(`${n} 어깨`, [s * .55, .42, 0], a => { a(ball(.17, 1, .92, 1.02), 'navy', [s * .41, 1.13, 0]); a(ring(.175, .15, .03, .01), 'white', [s * .41, 1.06, 0]); a(box(.14, .05, .2, .02), 'steel', [s * .43, 1.29, 0], [0, 0, -s * .35]); }),
      part(`${n} 위팔`, [s * .75, .1, 0], a => { a(cyl(.075, .3, .02, .085), 'dark', [s * .45, .9, 0]); a(box(.11, .2, .17, .035), 'white', [s * .485, .92, 0]); a(ball(.08), 'steel', [s * .46, .73, 0]); }),
      part(`${n} 아래팔`, [s * .95, -.15, 0], a => { a(cyl(.075, .32, .02, .108), 'navy', [s * .47, .54, .02]); a(box(.07, .25, .13, .03), 'white', [s * .55, .55, .02]); a(box(.02, .14, .03, .006), 'glow', [s * .588, .55, .02]); a(ring(.085, .06, .035, .01), 'steel', [s * .47, .385, .02]); }),
      part(`${n} 장갑`, [s * 1.1, -.42, .1], a => {
        a(box(.1, .11, .12, .03), 'dark', [s * .475, .3, .03]); a(box(.03, .1, .12, .012), 'white', [s * .532, .3, .03]);
        for (let i = 0; i < 4; i++) a(box(.045, .1, .024, .01), 'steel', [s * .475, .2, -.013 + i * .03]);
        a(box(.035, .08, .03, .012), 'steel', [s * .43, .27, .1], [.5, 0, 0]);
      }),
      part(`${n} 허벅지`, [s * .42, -.48, 0], a => { a(cyl(.1, .42, .025, .13), 'dark', [s * .16, .27, 0]); a(box(.17, .32, .09, .035), 'navy', [s * .165, .29, .09]); a(box(.05, .28, .17, .02), 'white', [s * .275, .29, 0]); }),
      part(`${n} 무릎`, [s * .5, -.62, .42], a => { a(ball(.1, .95, 1, 1), 'steel', [s * .16, .01, .01]); a(plate(poly([[-.06, .07], [.06, .07], [.05, -.06], [0, -.1], [-.05, -.06]]), .03, .014), 'white', [s * .16, .01, .11]); }),
      part(`${n} 정강이`, [s * .55, -.95, 0], a => { a(cyl(.085, .44, .02, .115), 'navy', [s * .16, -.27, 0]); a(plate(poly([[-.07, .17], [.07, .17], [.05, -.18], [-.05, -.18]]), .04, .018), 'white', [s * .16, -.25, .1]); a(box(.1, .26, .07, .025), 'steel', [s * .16, -.24, -.1]); a(box(.02, .12, .012, .004), 'glow', [s * .16, -.24, -.14]); }),
      part(`${n} 부츠`, [s * .6, -1.28, .1], a => { a(cyl(.1, .12, .02, .09), 'dark', [s * .16, -.53, 0]); a(box(.19, .11, .36, .045), 'navy', [s * .165, -.62, .06]); a(box(.17, .07, .12, .028), 'white', [s * .165, -.62, .2]); a(box(.2, .035, .38, .012), 'rubber', [s * .165, -.685, .06]); }),
    );
  }
  return parts;
}

export const OBJECTS = [
  { id: 'suit', name: '강화복', build: suit, yaw: .35, spread: .85 },
  { id: 'drone', name: '드론', build: drone, yaw: .6, pitch: .35 },
  { id: 'watch', name: '손목시계', build: watch, yaw: -.55, pitch: .22, spread: 1.15, side: -1.12 },
  { id: 'camera', name: '카메라', build: camera, yaw: -.55, pitch: .2, spread: 1, side: -1.02 },
  { id: 'engine', name: '엔진', build: engine, yaw: -.5, pitch: .2 },
  { id: 'rocket', name: '로켓', build: rocket, yaw: .4, spread: .8 },
];

/* 메뉴에 쓰는 작은 입체 표식 */
const tok = (id, build, more) => [id, { id: 't-' + id, points: 2200, net: 5, yaw: -.3, pitch: .16, build: () => [part(id, [0, 0, 0], build)], ...more }];
const ring2 = (ro, ri) => { const s = new THREE.Shape().absarc(0, 0, ro, 0, TAU); s.holes.push(new THREE.Path().absarc(0, 0, ri, 0, TAU, true)); return s; };
const arrow = (w = 1) => poly([[-.9 * w, 0], [-.1, .75], [-.1, .32], [.9, .32], [.9, -.32], [-.1, -.32], [-.1, -.75]]);
const corners = a => { for (const x of [-1, 1]) for (const y of [-1, 1]) { a(box(.5, .12, .14, .03), 'glow', [x * .75, y * .94, 0]); a(box(.12, .5, .14, .03), 'glow', [x * .94, y * .75, 0]); } };
export const TOKENS = Object.fromEntries([
  tok('things', a => { a(box(.9, .9, .9, .08), 'steel', [0, 0, 0], [.5, .6, 0]); a(torus(1.15, .035), 'glow', [0, 0, 0], [1.25, .25, 0]); a(torus(1.15, .035), 'metal', [0, 0, 0], [1.25, -.9, 0]); }),
  tok('apps', a => { for (const x of [-1, 1]) for (const y of [-1, 1]) a(box(.82, .82, .3, .14), x * y > 0 ? 'steel' : 'glow', [x * .5, y * .5, 0]); }),
  tok('scan', a => { corners(a); a(box(.72, .72, .72, .05), 'steel', [0, 0, 0], [.5, .78, 0]); }),
  tok('photo', a => { for (const y of [-1, 1]) a(box(2, .12, .16, .03), 'steel', [0, y * .75, 0]); for (const x of [-1, 1]) a(box(.12, 1.6, .16, .03), 'steel', [x * .95, 0, 0]); a(plate(poly([[-.8, -.6], [-.25, .2], [.1, -.2], [.4, .1], [.8, -.6]]), .2), 'glow', [0, 0, .05]); a(ball(.17), 'accent', [.45, .38, .1]); }),
  tok('set', a => { a(gear(1, 10, .34, .36), 'steel'); a(ring(.5, .36, .44), 'glow', [0, 0, 0], X); }),
  tok('camera', a => { a(box(1.5, 1, .6, .12), 'steel', [-.2, 0, 0]); a(plate(poly([[.6, -.2], [1.15, -.45], [1.15, .45], [.6, .2]]), .3), 'metal'); a(cyl(.3, .2, .03), 'glow', [-.2, 0, .36], X); }),
  tok('mic', a => { a(new THREE.CapsuleGeometry(.36, .62, 8, 24), 'steel', [0, .4, 0]); a(torus(.62, .06, PI), 'glow', [0, .25, 0], [0, 0, PI]); a(cyl(.06, .5), 'metal', [0, -.6, 0]); a(cyl(.42, .1), 'metal', [0, -.88, 0]); }),
  tok('backdrop', a => { corners(a); a(ball(.3), 'steel', [0, .32, 0]); a(ball(.58, 1, .62, .6), 'steel', [0, -.4, 0]); }),
  tok('names', a => { a(plate(poly([[-1, -.45], [.55, -.45], [1, 0], [.55, .45], [-1, .45]]), .2), 'steel'); for (const y of [-.15, .15]) a(box(1.05, .07, .06, .02), 'glow', [-.3, y, .16]); }),
  tok('say', a => { a(plate(poly([[-.9, -.3], [-.5, -.3], [0, -.75], [0, .75], [-.5, .3], [-.9, .3]]), .36), 'steel'); for (const r of [.4, .75]) a(torus(r, .06, 1.6), 'glow', [.1, 0, 0], [0, 0, -.8]); }),
  tok('auto', a => { a(torus(.85, .09, 5), 'steel', [0, 0, 0], [0, 0, 2.2]); a(box(.16, .85, .16, .06), 'glow', [0, .65, 0]); }),
  tok('full', a => corners(a)),
  tok('help', a => { a(box(.85, .8, .3, .14), 'steel', [0, -.35, 0]); [-.32, -.11, .11, .32].forEach((x, i) => a(new THREE.CapsuleGeometry(.09, [.5, .68, .66, .46][i], 6, 14), 'steel', [x, [.32, .42, .4, .28][i], 0])); a(new THREE.CapsuleGeometry(.1, .42, 6, 14), 'glow', [-.58, -.2, 0], [0, 0, .7]); }),
  tok('install', a => { a(box(1.9, 1.15, .14, .06), 'steel', [0, .2, 0]); a(box(.9, .1, .4, .03), 'metal', [0, -.62, 0]); a(plate(poly([[-.1, .55], [.1, .55], [.1, .2], [.32, .2], [0, -.18], [-.32, .2], [-.1, .2]]), .12), 'glow', [0, 0, .12]); }),
  tok('back', a => a(plate(arrow(), .3), 'glow'), { yaw: 0 }),
  tok('split', a => { for (const x of [-1, 1]) for (const y of [-1, 1]) a(box(.6, .6, .6, .08), x * y > 0 ? 'glow' : 'steel', [x * .52, y * .52, 0]); }),
  tok('look', a => { a(ball(.85), 'steel'); a(torus(1, .05), 'glow', [0, 0, 0], X); }),
  tok('go', a => a(plate(poly([[-.6, -.8], [.9, 0], [-.6, .8]]), .35), 'glow'), { yaw: 0 }),
]);
