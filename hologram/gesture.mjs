// 손 관절 21개로 손동작을 판별한다. 화면과 무관한 계산이라 node로 검사할 수 있다.
const dist = (a, b, k) => Math.hypot((a.x - b.x) * k, a.y - b.y);

// lm: 0~1로 정규화한 관절, aspect: 영상 가로/세로, prev: 직전 결과(집기 떨림 방지용), w: 미터 단위 입체 관절.
// 입체 관절이 있으면 손가락이 곧은 정도를 길이 비로 재므로 손을 기울이거나 카메라 쪽으로 뻗어도 판별이 흔들리지 않는다
export function readHand(lm, aspect = 4 / 3, prev = null, w = null, ui = false) {
  const d = (i, j) => dist(lm[i], lm[j], aspect);
  const palm = Math.max(d(0, 9), d(5, 17) * 1.15, 1e-4);
  // 손끝이 가운데 마디보다 손목에서 멀면 편 손가락, 가까우면 접은 손가락
  const ratio = [[8, 6], [12, 10], [16, 14], [20, 18]].map(([t, p]) => d(t, 0) / Math.max(d(p, 0), 1e-4));
  let gap = d(4, 8) / palm, ext = ratio.map(r => r > 1.12), bent = ratio.map(r => r < 1.02), down = ratio.filter(r => r < 0.98).length, size = palm;
  if (w) {
    const D = (i, j) => Math.hypot(w[i].x - w[j].x, w[i].y - w[j].y, w[i].z - w[j].z), flat = [5, 9, 13, 17].map(b => D(b, b + 3) / Math.max(D(b, b + 1) + D(b + 1, b + 2) + D(b + 2, b + 3), 1e-4));
    ext = flat.map((f, i) => f > (prev?.ext?.[i] ? .78 : .86)); bent = flat.map((f, i) => f < (prev?.bent?.[i] ? .8 : .72)); down = bent.filter(Boolean).length; // 경계에서 깜박이지 않게 들어갈 때와 나올 때 기준을 다르게 둔다
    const P = Math.max(D(0, 9), 1e-3); const wg=D(4,8)/P*.85; gap = ui ? Math.max(gap*.90,wg*.82) : Math.max(gap,wg); size = Math.hypot((lm[9].x - lm[0].x) * aspect, lm[9].y - lm[0].y) / Math.max(Math.hypot(w[9].x - w[0].x, w[9].y - w[0].y), P * .35); // size: 카메라에 가까울수록 크다
  }
  const up = ext.filter(Boolean).length;
  // 엄지만 위로 세운 손은 주먹과 구분한다
  const thumb = bent.every(Boolean) && lm[4].y < lm[3].y && lm[3].y < lm[2].y && lm[5].y - lm[4].y > palm * .45;
  const fist = down === 4 && !thumb;
  const pinch = !fist && !thumb && gap < (ui ? (prev?.pinch ? .58 : .40) : (prev?.pinch ? .5 : .3));
  const open = !pinch && up === 4 && gap > 0.55;
  const free = !pinch && !thumb, point = free && ext[0] && bent[1] && bent[2] && bent[3];
  const v = free && ext[0] && ext[1] && bent[2] && bent[3], three = free && ext[0] && ext[1] && ext[2] && bent[3];
  return { ext, bent, size, pinch, fist, open, thumb, point, v, three, roll: Math.atan2(lm[9].y - lm[0].y, (lm[9].x - lm[0].x) * aspect), gap, palm, x: (lm[4].x + lm[8].x) / 2, y: (lm[4].y + lm[8].y) / 2 };
}

// 같은 동작이 ms 동안 이어질 때 한 번만 알린다
export class Hold {
  constructor(ms, blink = 0) { this.ms = ms; this.blink = blink; this.odd = 0; this.name = null; this.since = 0; this.fired = false; }
  update(name, now) {
    if (name === this.name) this.odd = 0; else if (this.name && this.blink) { this.odd ||= now; if (now - this.odd < this.blink) return null; this.odd = 0; } // 한두 장 잘못 읽은 것은 넘긴다
    if (name !== this.name) { this.name = name; this.since = now; this.fired = false; }
    if (!name || this.fired || now - this.since < this.ms) return null;
    this.fired = true; return name;
  }
  progress(now) { return this.name ? Math.min(1, (now - this.since) / this.ms) : 0; }
}

// 편 손을 휙 넘기는 동작을 찾는다. 좌표는 영상 높이를 1로 본 값이고 x는 화면처럼 뒤집어 넣는다
export class Swipe {
  constructor() { this.path = []; this.rest = 0; }
  update(p, now) { // 돌려주는 값: { x, y } 방향 또는 null
    if (!p) { this.path = []; return null; }
    this.path.push({ ...p, t: now }); while (now - this.path[0].t > 280) this.path.shift();
    const a = this.path[0], dx = p.x - a.x, dy = p.y - a.y, X = Math.abs(dx), Y = Math.abs(dy);
    if (now < this.rest || Math.max(X, Y) < .24 || Math.max(X, Y) < 1.6 * Math.min(X, Y)) return null;
    const r = X > Y ? { x: Math.sign(dx), y: 0 } : { x: 0, y: Math.sign(dy) }; this.path = [];
    if (this.prev && now - this.prev.t < 1400 && r.x === -this.prev.x && r.y === -this.prev.y) { this.rest = now + 450; this.prev = null; return null; } // 휘두른 손을 제자리로 가져오는 동작
    this.rest = now + 380; this.prev = { ...r, t: now }; return r;
  }
  get moving() { const a = this.path[0], b = this.path.at(-1); return !!a && Math.hypot(b.x - a.x, b.y - a.y) > .07; }
}

// 1유로 필터: 천천히 움직이면 떨림을 잡고, 빨리 움직이면 지연을 줄인다
export class Smooth {
  constructor(min = 1.6, beta = 6) { this.min = min; this.beta = beta; this.v = null; this.dv = 0; this.t = 0; }
  next(v, now) {
    if (this.v === null) { this.v = v; this.t = now; return v; }
    const dt = Math.max((now - this.t) / 1000, 1e-3); this.t = now;
    const a = c => 1 / (1 + 1 / (2 * Math.PI * c * dt));
    this.dv += a(1) * ((v - this.v) / dt - this.dv);
    return this.v += a(this.min + this.beta * Math.abs(this.dv)) * (v - this.v);
  }
}

// 이번 영상의 손들을 직전 손과 이어 준다. 가까운 손목끼리 짝짓고, 잠깐 놓친 손은 grace 동안 유지한다.
export function matchHands(tracks, wrists, now, { reach = 0.3, grace = 250 } = {}) {
  const pairs = [];
  tracks.forEach((t, i) => wrists.forEach((w, j) => pairs.push([Math.hypot(t.wrist.x - w.x, t.wrist.y - w.y), i, j])));
  pairs.sort((a, b) => a[0] - b[0]);
  const out = new Array(wrists.length).fill(null), used = new Set();
  for (const [q, i, j] of pairs) if (q < reach && !used.has(i) && !out[j]) { out[j] = tracks[i]; used.add(i); }
  const lost = tracks.filter((t, i) => !used.has(i) && now - t.seen > grace);
  return { out, lost };
}

// A UI pinch is an intent, not a single noisy frame. Two closed observations
// spanning >=28ms activate; a deliberate open for >=55ms releases. A fist,
// lost hand or hidden input never produces a click.
export class ClickPinch {
  constructor(){this.reset()}
  reset(){this.ready=false;this.held=false;this.pressAt=null;this.releaseAt=null;this.pressFrames=0}
  update(g,now){
    if(g.busy){const edge=this.held?'cancel':null;this.reset();return{held:false,edge,progress:0};}
    if(this.held){
      if(g.pinch){this.releaseAt=null;return{held:true,edge:null,progress:1}}
      this.releaseAt??=now;
      if(now-this.releaseAt>=55){this.held=false;this.ready=!g.fist;this.pressAt=null;this.pressFrames=0;this.releaseAt=null;return{held:false,edge:g.fist?'cancel':'up',progress:0}}
      return{held:true,edge:null,progress:1}
    }
    if(!g.pinch){this.pressAt=null;this.pressFrames=0;this.ready=!g.fist;return{held:false,edge:null,progress:0}}
    if(!this.ready)return{held:false,edge:null,progress:0};
    this.pressAt??=now;this.pressFrames++;
    const progress=Math.min(1,(now-this.pressAt)/28);
    if(this.pressFrames>=2&&progress>=1){this.ready=false;this.held=true;this.releaseAt=null;return{held:true,edge:'down',progress:1}}
    return{held:false,edge:null,progress,pending:true};
  }
}

// One move is not a scroll: require sustained displacement in one direction.
// Distances are CSS screen pixels; callers may pass a smaller mouse threshold.
export class DragIntent {
  constructor(x,y,t,{threshold=30,slop=30,confirm=2,maxHold=2200,ratio=1.25}={}){
    Object.assign(this,{x,y,t,threshold,slop,confirm,maxHold,ratio});this.axis=null;this.candidate=null;this.count=0;this.distance=0;this.dx=0;this.dy=0;
  }
  update(x,y,t){
    this.dx=x-this.x;this.dy=y-this.y;const X=Math.abs(this.dx),Y=Math.abs(this.dy);this.distance=Math.hypot(X,Y);
    if(this.axis)return this.axis;
    let axis=null;
    if(X>=this.threshold&&X>=Y*this.ratio)axis='x';
    else if(Y>=this.threshold&&Y>=X*this.ratio)axis='y';
    else if(this.distance>=this.threshold*1.65)axis=X>=Y?'x':'y';
    if(!axis){this.candidate=null;this.count=0;return null}
    if(axis!==this.candidate){this.candidate=axis;this.count=1;}else this.count++;
    if(this.count>=this.confirm)this.axis=axis;
    return this.axis;
  }
  click(t){return !this.axis&&this.distance<=this.slop&&t-this.t<=this.maxHold}
  get progress(){return Math.min(1,this.distance/this.threshold)}
}
