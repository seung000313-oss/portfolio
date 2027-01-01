// 마이크 소리를 512개씩 모아 넘긴다
registerProcessor('mic', class extends AudioWorkletProcessor {
  constructor() { super(); this.b = new Float32Array(512); this.n = 0; }
  process([[c]]) { if (c) for (const v of c) { this.b[this.n++] = v; if (this.n === 512) { this.port.postMessage(this.b); this.b = new Float32Array(512); this.n = 0; } } return true; }
});
