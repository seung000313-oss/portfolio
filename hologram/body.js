// 웹캠에서 어깨, 팔, 다리의 자리를 찾는다. 영상은 이 페이지 안에서만 처리한다.
const LIB = new URL('./lib/hand/', import.meta.url).href;
export const IDX = { no: 0, lx: 7, rx: 8, ls: 11, rs: 12, le: 13, re: 14, lw: 15, rw: 16, lh: 23, rh: 24, lk: 25, rk: 26, la: 27, ra: 28 };
export class Body {
  constructor(video, bones) { this.video = video; this.bones = bones; this.seen = 0; }
  async open() {
    if (this.model) return; const { PoseLandmarker } = await import('./lib/hand/vision_bundle.mjs'), files = { wasmLoaderPath: LIB + 'vision_wasm_internal.js', wasmBinaryPath: LIB + 'vision_wasm_internal.wasm' };
    const make = delegate => PoseLandmarker.createFromOptions(files, { baseOptions: { modelAssetPath: LIB + 'pose_landmarker_lite.task', delegate }, runningMode: 'VIDEO', numPoses: 1 });
    try { this.model = await make('GPU'); } catch (e) { console.warn('GPU 몸 인식 실패, CPU로 바꿈', e); this.model = await make('CPU'); }
  }
  tick(now) { // 새 장이 있을 때만 { flat: 거울 좌표, solid: 미터 좌표 }를 돌려준다
    const v = this.video; if (!this.model || v.readyState < 2 || v.currentTime === this.lastT) return null; this.lastT = v.currentTime;
    const r = this.model.detectForVideo(v, now), lm = r.landmarks[0], w = r.worldLandmarks[0], a = v.videoWidth / v.videoHeight; this.draw(lm); if (!lm) return null;
    this.seen = now; const flat = {}, solid = {}; for (const [k, i] of Object.entries(IDX)) { const s = lm[i].visibility ?? 1; flat[k] = { x: -lm[i].x * a, y: -lm[i].y, z: w[i].z, v: s }; solid[k] = { x: -w[i].x, y: -w[i].y, z: w[i].z, v: s }; } return { flat, solid };
  }
  draw(lm) {
    const b = this.bones, g = b.getContext('2d'); b.width = this.video.videoWidth || 4; b.height = this.video.videoHeight || 3; if (!lm) return; g.strokeStyle = '#7fe6ff'; g.lineWidth = b.width / 90; g.lineJoin = 'round';
    for (const l of [['lw', 'le', 'ls', 'rs', 're', 'rw'], ['ls', 'lh', 'rh', 'rs']]) { g.beginPath(); for (const k of l) { const p = lm[IDX[k]]; g.lineTo(p.x * b.width, p.y * b.height); } g.stroke(); }
  }
}
