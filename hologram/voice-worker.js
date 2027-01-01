// 마이크 소리에서 말하는 구간을 찾아 한국어 글자로 바꾼다. 소리는 이 작업자 밖으로 나가지 않는다.
import * as ort from './lib/depth/ort.webgpu.min.mjs';
import { fbank } from './sound.mjs';
const LIB = new URL('./lib/voice/', import.meta.url).href;
ort.env.wasm.wasmPaths = new URL('./lib/depth/', import.meta.url).href; ort.env.wasm.numThreads = self.crossOriginIsolated ? 4 : 1; ort.env.logLevel = 'error';
const F = (d, s) => new ort.Tensor('float32', d, s), I = (d, s) => new ort.Tensor('int64', BigInt64Array.from(d, BigInt), s);
const HOP = 512, LEAD = 12, QUIET = 16, MOST = 250; // 한 칸은 32ms. 말 앞 0.4초를 함께 담고, 0.5초 조용하면 끝난 것으로 본다
let enc, dec, join, vad, words, state, ctx, lead = [], said = null, loud = 0, quiet = 0;

async function open() {
  const o = { executionProviders: ['wasm'] }, load = n => ort.InferenceSession.create(LIB + n + '.onnx', o);
  const get = async n => { const r = await fetch(LIB + n); if (!r.ok) throw new Error(n); return r.text(); };
  words = (await get('tokens.txt')).split('\n').map(l => l.slice(0, l.lastIndexOf(' ')));
  vad = await load('vad'); dec = await load('decoder'); join = await load('joiner'); enc = await load('encoder'); reset();
  await read(new Float32Array(16000)); // 첫 계산은 느리므로 미리 한 번 돌린다
}
function reset() { state = F(new Float32Array(256), [2, 1, 128]); ctx = new Float32Array(64); lead = []; said = null; loud = quiet = 0; }

async function read(wav) {
  const x = fbank(wav), e = await enc.run({ x: F(x.data, [1, x.frames, 80]), x_lens: I([x.frames], [1]) }), D = 512, T = Number(e.encoder_out_lens.data[0]), all = e.encoder_out.data, out = [0, 0];
  const look = async () => (await dec.run({ y: I(out.slice(-2), [1, 2]) })).decoder_out; let d = await look();
  for (let t = 0; t < T; t++) {
    const { logit } = await join.run({ encoder_out: F(all.slice(t * D, t * D + D), [1, D]), decoder_out: d }), l = logit.data; let m = 0; for (let i = 1; i < l.length; i++) if (l[i] > l[m]) m = i;
    if (m && m !== 2) { out.push(m); d = await look(); }
  }
  return out.slice(2).map(i => words[i]).join('').replace(/▁/g, ' ').trim();
}
async function hear(chunk) {
  const x = new Float32Array(64 + HOP); x.set(ctx); x.set(chunk, 64); ctx = chunk.slice(-64);
  const r = await vad.run({ input: F(x, [1, 64 + HOP]), state, sr: new ort.Tensor('int64', BigInt64Array.of(16000n), []) }); state = r.stateN; const p = r.output.data[0];
  if (!said) { lead.push(chunk); if (lead.length > LEAD) lead.shift(); loud = p > .5 ? loud + 1 : 0; if (loud >= 3) { said = lead; lead = []; quiet = 0; postMessage({ talking: true }); } return; }
  said.push(chunk); quiet = p < .35 ? quiet + 1 : 0; if (quiet < QUIET && said.length < MOST) return;
  const wav = new Float32Array(said.length * HOP + 4800); said.forEach((c, i) => wav.set(c, i * HOP)); said = null; loud = 0; // 끝에 0.3초를 비워 마지막 글자가 잘리지 않게 한다
  const t = performance.now(), text = await read(wav); postMessage({ text, ms: Math.round(performance.now() - t) });
}
let line = Promise.resolve();
onmessage = ({ data }) => { line = line.then(async () => {
  try { if (data === 'open') { await open(); postMessage({ ready: true }); } else if (data === 'reset') reset(); else if (data.wav) { const t = performance.now(); postMessage({ text: await read(data.wav), ms: Math.round(performance.now() - t) }); } else await hear(data); }
  catch (e) { postMessage({ error: String(e?.message || e) }); }
}); };
