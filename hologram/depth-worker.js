// 사진 한 장에서 가운데 물체를 오려 내고 깊이를 잰다. 화면과 손 인식이 끊기지 않게 별도 작업자에서 돈다.
import * as ort from './lib/depth/ort.webgpu.min.mjs';
const LIB = new URL('./lib/depth/', import.meta.url).href;
ort.env.wasm.wasmPaths = LIB; ort.env.wasm.numThreads = self.crossOriginIsolated ? 4 : 1; ort.env.logLevel = 'error';
const CUT = 512;
let net, cutter, size;
const MEAN = [.485, .456, .406], STD = [.229, .224, .225];

async function open() {
  const load = async by => { const o = { executionProviders: [by] }; net = await ort.InferenceSession.create(LIB + 'depth_anything_v2_small_fp16.onnx', o); cutter = await ort.InferenceSession.create(LIB + 'magic_touch_512.onnx', o); };
  const gpu = await navigator.gpu?.requestAdapter({ powerPreference: 'high-performance' }).catch(() => null);
  if (gpu?.features.has('shader-f16')) {
    try { await load('webgpu'); size = 308; await depthOf(new Uint8ClampedArray(size * size * 4)); await maskOf(new Uint8ClampedArray(CUT * CUT * 4)); return 'GPU'; }
    catch (e) { console.warn('GPU 깊이 계산 실패, CPU로 바꿈', e); }
  }
  await load('wasm'); size = 196; return 'CPU';
}
async function infer(s, data, dims) {
  const out = await s.run({ [s.inputNames[0]]: new ort.Tensor('float32', data, dims) }), t = out[s.outputNames[0]], d = Float32Array.from(await t.getData()); t.dispose?.(); return d;
}
function maskOf(rgba) { // 네 번째 칸에 '여기'라고 찍은 점을 넣으면 그 점이 속한 물체의 확률을 돌려준다
  const x = new Float32Array(CUT * CUT * 4);
  for (let i = 0; i < CUT * CUT; i++) { for (let k = 0; k < 3; k++) x[i * 4 + k] = rgba[i * 4 + k] / 255; x[i * 4 + 3] = +(Math.hypot(i % CUT - CUT / 2, ((i / CUT) | 0) - CUT / 2) < 8); }
  return infer(cutter, x, [1, CUT, CUT, 4]);
}
function depthOf(rgba) { // 14의 배수 크기 정사각형. 값이 클수록 가깝다
  const n = size * size, x = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) x[k * n + i] = (rgba[i * 4 + k] / 255 - MEAN[k]) / STD[k];
  return infer(net, x, [1, 3, size, size]);
}
onmessage = async ({ data }) => {
  try {
    if (data === 'open') { const by = await open(); postMessage({ ready: true, by, size }); }
    else { const mask = await maskOf(data.big), depth = await depthOf(data.small); postMessage({ depth, mask }, [depth.buffer, mask.buffer]); }
  } catch (e) { postMessage({ error: String(e?.message || e) }); }
};
