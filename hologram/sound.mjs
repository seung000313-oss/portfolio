// 소리를 인식 모델이 읽는 값(80칸 로그 멜)으로 바꾼다. 학습에 쓴 kaldi 방식과 같다. 16kHz, 25ms 창, 10ms 간격
const N = 512, WIN = 400, HOP = 160, BINS = 80, mel = f => 1127 * Math.log(1 + f / 700);
const hann = Float64Array.from({ length: WIN }, (_, i) => (.5 - .5 * Math.cos(2 * Math.PI * i / (WIN - 1))) ** .85);
const cos = Float64Array.from({ length: N / 2 }, (_, i) => Math.cos(2 * Math.PI * i / N)), sin = Float64Array.from({ length: N / 2 }, (_, i) => -Math.sin(2 * Math.PI * i / N));
const bank = (() => { const lo = mel(20), d = (mel(7600) - lo) / (BINS + 1); return Array.from({ length: BINS }, (_, b) => { const l = lo + b * d, out = []; for (let k = 0; k < N / 2; k++) { const m = mel(k * 16000 / N), w = Math.min((m - l) / d, (l + 2 * d - m) / d); if (w > 0) out.push([k, w]); } return out; }); })();
const rev = Uint16Array.from({ length: N }, (_, i) => { let r = 0; for (let b = 0; b < 9; b++) r |= (i >> b & 1) << (8 - b); return r; });

export function fbank(wav) {
  const T = Math.floor((wav.length + HOP / 2) / HOP), out = new Float32Array(T * BINS), f = new Float64Array(WIN), re = new Float64Array(N), im = new Float64Array(N), L = wav.length;
  for (let t = 0; t < T; t++) {
    const s = t * HOP + HOP / 2 - WIN / 2; let mean = 0;
    for (let i = 0; i < WIN; i++) { let j = s + i; while (j < 0 || j >= L) j = j < 0 ? -j - 1 : 2 * L - 1 - j; f[i] = wav[j]; mean += f[i] / WIN; } // 양 끝은 거울처럼 되비춘다
    for (let i = WIN - 1; i >= 0; i--) f[i] = (f[i] - mean) - .97 * (f[Math.max(0, i - 1)] - mean);
    re.fill(0); im.fill(0); for (let i = 0; i < WIN; i++) re[rev[i]] = f[i] * hann[i];
    for (let n = 2; n <= N; n *= 2) for (let a = 0, q = N / n; a < N; a += n) for (let k = 0; k < n / 2; k++) {
      const i = a + k, j = i + n / 2, c = cos[k * q], d = sin[k * q], x = re[j] * c - im[j] * d, y = re[j] * d + im[j] * c; re[j] = re[i] - x; im[j] = im[i] - y; re[i] += x; im[i] += y;
    }
    for (let b = 0; b < BINS; b++) { let e = 0; for (const [k, w] of bank[b]) e += w * (re[k] * re[k] + im[k] * im[k]); out[t * BINS + b] = Math.log(Math.max(e, 1.1920929e-7)); }
  }
  return { data: out, frames: T };
}
