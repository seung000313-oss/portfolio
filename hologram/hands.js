// 웹캠 영상에서 손을 찾아 포인터와 손동작으로 바꾼다. 영상은 이 페이지 안에서만 처리하고 저장하거나 보내지 않는다.
import { readHand, Swipe, Hold, Smooth, matchHands, ClickPinch } from './gesture.mjs';
import {drawHandShape} from './hand-shape.mjs';

const LIB = new URL('./lib/hand/', import.meta.url).href;
const BONES = [[0, 1, 2, 3, 4], [0, 5, 6, 7, 8], [5, 9, 10, 11, 12], [9, 13, 14, 15, 16], [13, 17, 18, 19, 20], [0, 17]];
const SAY = {
  NotAllowedError: '카메라 사용이 막혀 있습니다. 주소창 왼쪽 아이콘에서 카메라를 허용한 뒤 다시 눌러 주세요.',
  NotFoundError: '연결된 카메라를 찾지 못했습니다.',
  NotReadableError: '다른 프로그램이 카메라를 쓰고 있습니다. 그 프로그램을 끄고 다시 눌러 주세요.',
};

const NAME = { fist: '주먹', open: '손 폄', point: '검지로 돌리기', v: '브이', three: '세 손가락', thumb: '엄지 세움' }, NONE = { pinch: false, fist: false, open: false, point: false, v: false, three: false, thumb: false };
export class Hands {
  constructor(o) { Object.assign(this, o); this.on = false; this.tracks = []; this.seen = 0; this.n = 0; this.lastT = -1; this.hold = new Hold(320, 110); }

  async start(poseOnly = false) {
    if (!navigator.mediaDevices?.getUserMedia) throw Object.assign(new Error('no camera api'), { say: '이 주소에서는 카메라를 쓸 수 없습니다. https 주소나 localhost로 열어 주세요.' });
    try { this.stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 }, facingMode: 'user' } }); }
    catch (e) { throw Object.assign(e, { say: SAY[e.name] }); }
    this.video.srcObject = this.stream; await this.video.play();
    if (!poseOnly) await this.ensureModel();
    this.on = true;
  }
  async ensureModel() {
    if (!this.model) {
      const { HandLandmarker } = await import('./lib/hand/vision_bundle.mjs');
      const files = { wasmLoaderPath: LIB + 'vision_wasm_internal.js', wasmBinaryPath: LIB + 'vision_wasm_internal.wasm' };
      const make = delegate => HandLandmarker.createFromOptions(files, { baseOptions: { modelAssetPath: LIB + 'hand_landmarker.task', delegate }, runningMode: 'VIDEO', numHands: 2, minHandDetectionConfidence: .55, minTrackingConfidence: .5 });
      try { this.model = await make('GPU'); } catch (e) { console.warn('GPU 손 인식 실패, CPU로 바꿈', e); this.model = await make('CPU'); }
    }
  }
  stop() {
    this.on = false; this.stream?.getTracks().forEach(t => t.stop()); this.stream = null; this.video.srcObject = null;
    this.suspend(); this.state('', new Set());
  }
  drop(t, cancel = false) { if (t.held) { t.held = false; t.by = null; this.up(t.id, cancel); } }
  suspend() { for (const t of this.tracks) this.drop(t, true); this.tracks = []; this.seen = 0; this.lastT = -1; this.hold=new Hold(320,110); this.clock=0;this.draw(); }
  resize() { const d = Math.min(devicePixelRatio, 2), c = this.overlay; c.width = innerWidth * d; c.height = innerHeight * d; }

  // 영상 좌표를 거울처럼 뒤집어 화면 좌표로. 카메라 배경일 때는 영상과 겹치게, 아닐 때는 손을 조금만 움직여도 화면 끝에 닿게 한다.
  place(p) {
    const W = innerWidth, H = innerHeight;
    if (this.ar()) { const vw = this.video.videoWidth, vh = this.video.videoHeight, s = Math.max(W / vw, H / vh); return { x: W / 2 + (.5 - p.x) * vw * s, y: H / 2 + (p.y - .5) * vh * s }; }
    return { x: W / 2 + (.5 - p.x) * W * 1.35, y: H / 2 + (p.y - .5) * H * 1.35 };
  }
  cursors() { return this.tracks.filter(t => t.x !== undefined && !t.busy && (!Number.isFinite(this.clock)||this.clock-t.seen<=140)).map(t => ({ id: t.id, x: t.x, y: t.y, pressProgress:t.intentState?.progress??0, pressed:!!t.held, pending:!!t.intentState?.pending })); }

  tick(now) {
    if (!this.on || !this.model || this.rest || this.video.readyState < 2 || this.video.currentTime === this.lastT) return;
    this.lastT = this.video.currentTime;this.clock=now;
    const page=!!this.page?.(), menu=!!this.menu?.(), precise=page||menu;
    const seen = this.model.detectForVideo(this.video, now), found = seen.landmarks, aspect = this.video.videoWidth / this.video.videoHeight;
    const { out, lost } = matchHands(this.tracks, found.map(l => l[0]), now, { grace: precise?240:380, reach: found.length === 1 && this.tracks.length === 1 ? .6 : .3 }); // 손이 하나뿐이면 빨리 움직여도 같은 손으로 본다
    for (const t of lost) { this.drop(t, true); this.tracks.splice(this.tracks.indexOf(t), 1); }
    found.forEach((lm, i) => {
      let t = out[i]; if (!t) { t = { id: 'h' + this.n++, sx: new Smooth(), sy: new Smooth(), px: new Smooth(), py: new Smooth(), swipe: new Swipe(), pointAt: 0 }; this.tracks.push(t); }
      if(precise&&t.held&&now-t.seen>180){this.drop(t,true);t.intent?.reset();t.intentAnchor=null;}
      t.seen = now; t.wrist = lm[0]; t.lm = lm; t.g = readHand(lm, aspect, t.g, seen.worldLandmarks?.[i],precise);
      t.busy = !t.held && this.skip(lm); if (t.busy) t.g = { ...t.g, ...NONE };
      const mid = { x: t.sx.next(t.g.x, now), y: t.sy.next(t.g.y, now) }, tip = { x: t.px.next(lm[8].x, now), y: t.py.next(lm[8].y, now) };
      if (!t.g.point) t.pointAt = 0; else { t.pointAt ||= now; t.pointed = now; }
      const pointing = t.g.point || (t.by === 'point' && !t.g.pinch && now - t.pointed < 130), s = this.place(pointing ? tip : mid);
      // 집는 순간 손끝이 모이면서 표시가 흔들린다. 집은 동안에는 손끝 대신 손바닥 마디를 따라가고, 집은 자리는 그대로 둔다
      const k = this.place({ x: (lm[5].x + lm[9].x + lm[0].x) / 3, y: (lm[5].y + lm[9].y + lm[0].y) / 3 }); k.x = (t.kx ||= new Smooth()).next(k.x / innerWidth, now) * innerWidth; k.y = (t.ky ||= new Smooth()).next(k.y / innerWidth, now) * innerWidth;
      let gripped, by, lostRelease=false;
      if(precise){
        t.intent ||= new ClickPinch();
        if(t.precise!==true){t.intent.reset();t.intentAnchor=null;if(t.held)this.drop(t,true);}
        const result=t.intentState=t.intent.update({...t.g,busy:t.busy},now);
        // Keep the pre-pinch cursor even while the thumb/index position collapses.
        // Palm movement is independent; a closure itself cannot become a drag.
        if((result.pending||result.edge==='down')&&!t.intentAnchor)t.intentAnchor={x:t.x??s.x,y:t.y??s.y,palmX:k.x,palmY:k.y};
        if(result.pending){t.x=t.intentAnchor.x;t.y=t.intentAnchor.y;}
        else if(result.held){
          const a=t.intentAnchor||{x:t.x??s.x,y:t.y??s.y,palmX:k.x,palmY:k.y};
          t.intentAnchor=a;
          // At confirmed closure the palm baseline begins here, not during closing.
          if(result.edge==='down'){a.palmX=k.x;a.palmY=k.y;}
          t.x=a.x+k.x-a.palmX;t.y=a.y+k.y-a.palmY;
        }else{
          if(!result.edge){t.x=s.x;t.y=s.y;}
          t.intentAnchor=null;
        }
        gripped=result.held;by=gripped?'pinch':null;lostRelease=result.edge==='cancel';
      }else{
        if(t.precise===true){if(t.held)this.drop(t,true);t.intent?.reset();t.intentState=null;t.intentAnchor=null;}
        const shut=t.g.pinch||(t.g.fist&&(t.by==='pinch'||(!t.held&&!t.busy&&this.grab?.(t.id))));if(shut)t.shutAt=now;
        gripped=shut||(t.by==='pinch'&&now-t.shutAt<90);
        if(gripped&&t.by==='pinch'){t.x=k.x+t.off.x;t.y=k.y+t.off.y;}else{if(gripped)t.off={x:(t.x??s.x)-k.x,y:(t.y??s.y)-k.y};else{t.x=s.x;t.y=s.y;}t.x??=s.x;t.y??=s.y;}
        by=gripped?'pinch':pointing&&(t.by==='point'||now-t.pointAt>180)?'point':null;
      }
      t.precise=precise;t.size=(t.sz ||= new Smooth(1,1)).next(t.g.size,now);
      if(t.held&&by!==t.by)this.drop(t,lostRelease);
      if(by&&!t.held){t.held=true;t.by=by;this.down(t.id,t.x,t.y,by);}else if(by)this.move(t.id,t.x,t.y,by==='pinch'?t.g.roll:undefined,t.size);else t.by=null;
      const sw = t.swipe.update(t.g.open && !t.busy && !(precise&&(t.intentState?.pending||t.intentState?.held)) ? { x: -lm[9].x * aspect, y: lm[9].y } : null, now); if (sw) { t.swept = true; this.gesture('swipe', sw); } else if (!t.g.open) t.swept = false; // 휘두른 손은 다시 쥐었다 펴야 분해로 본다
    });
    this.seen = found.length;
    // 집는 손이 하나라도 있으면 펴기와 쥐기는 무시한다
    const live = this.tracks.filter(t => t.seen === now), pinch = live.filter(t => t.by === 'pinch').length;
    const pose = pinch ? null : ['fist', 'thumb', 'v', 'three'].find(k => live.some(t => t.g[k])) || (live.some(t => t.g.open && !t.swept && !t.swipe.moving) ? 'open' : null), turning = live.some(t => t.by === 'point');
    this.hold.ms = this.wait?.(pose) || { fist: 320, open: 420 }[pose] || 650; const fired = this.hold.update(pose, now); if (fired) this.gesture(fired);
    const active = new Set(pinch > 1 ? ['two'] : pinch ? ['pinch'] : pose ? [pose] : turning ? ['point'] : []);
    this.state(!live.length ? '손을 비춰 주세요' : pinch > 1 ? '두 손으로 집음' : pinch ? '집음' : pose ? NAME[pose] : turning ? NAME.point : '손 인식됨', active);
    this.draw(now);
  }

  draw(now = 0) {
    const c = this.overlay, g = c.getContext('2d'), d = Math.min(devicePixelRatio, 2), b = this.bones, h = b.getContext('2d');
    g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, innerWidth, innerHeight);
    b.width = this.video.videoWidth || 4; b.height = this.video.videoHeight || 3;
    for (const t of this.tracks) {
      if (!t.lm) continue; const hot = t.held, col = hot ? '#ffb454' : '#7fe6ff';
      h.strokeStyle = col; h.lineWidth = b.width / 130; h.lineJoin = 'round';
      for (const line of BONES) { h.beginPath(); line.forEach(i => h.lineTo(t.lm[i].x * b.width, t.lm[i].y * b.height)); h.stroke(); }
      if(this.on&&this.video.srcObject&&this.shapeVisible?.()!==false&&t.seen===now){
        drawHandShape(h,t.lm,q=>({x:q.x*b.width,y:q.y*b.height}),{hot});
        drawHandShape(g,t.lm,q=>this.place(q),{fit:!this.ar(),anchor:t.g?.point?'index':'pinch',hot,alpha:.68});
      }
      if (this.ar()) { // 카메라 배경에서는 손 위에 뼈대를 겹쳐 그린다
        g.strokeStyle = col; g.globalAlpha = .55; g.lineWidth = 2; for (const line of BONES) { g.beginPath(); line.forEach(i => { const p = this.place(t.lm[i]); g.lineTo(p.x, p.y); }); g.stroke(); } g.globalAlpha = 1;
      }
      if (t.busy) continue;
      // 손끝 표시: 엄지와 검지가 가까워질수록 원이 조여든다
      const r = hot ? 9 : 12 + Math.min(1, Math.max(0, t.g.gap - .3)) * 26;
      g.strokeStyle = col; g.lineWidth = hot ? 4 : 2; g.beginPath(); g.arc(t.x, t.y, r, 0, 7); g.stroke();
      g.fillStyle = col; g.beginPath(); g.arc(t.x, t.y, 3, 0, 7); g.fill();
      if(t.intentState?.pending){g.strokeStyle='#ffb454';g.lineWidth=4;g.beginPath();g.arc(t.x,t.y,r+8,-Math.PI/2,-Math.PI/2+Math.PI*2*Math.max(.12,t.intentState.progress));g.stroke();}
      const k = this.hold.fired ? 0 : this.hold.progress(now);
      if (k && (t.g.open || t.g.fist || t.g.v || t.g.three || t.g.thumb)) { g.strokeStyle = '#ffb454'; g.lineWidth = 4; g.beginPath(); g.arc(t.x, t.y, r + 9, -1.57, -1.57 + k * 6.283); g.stroke(); }
    }
  }
}
