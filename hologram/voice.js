// 마이크를 켜고, 알아들은 말을 넘겨주고, 대답을 소리로 읽는다. 목소리는 이 컴퓨터 안에서만 처리하고 저장하거나 보내지 않는다.
const SAY = {
  NotAllowedError: '마이크 사용이 막혀 있습니다. 주소창 왼쪽 아이콘에서 마이크를 허용한 뒤 다시 눌러 주세요.',
  NotFoundError: '연결된 마이크를 찾지 못했습니다.',
  NotReadableError: '다른 프로그램이 마이크를 쓰고 있습니다. 그 프로그램을 끄고 다시 눌러 주세요.',
};
export class Voice {
  constructor(o) { Object.assign(this, o); this.on = this.mute = false; this.turn = 0; } // o: heard(글자, ms), talking(), level(0~1), fail(오류)
  async start() {
    if (!navigator.mediaDevices?.getUserMedia) throw Object.assign(new Error('no mic api'), { say: '이 주소에서는 마이크를 쓸 수 없습니다. https 주소나 localhost로 열어 주세요.' });
    // 브라우저의 잡음 제거는 말소리까지 깎아 인식률을 떨어뜨려서 끈다
    try { this.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: false, autoGainControl: true, channelCount: 1 } }); }
    catch (e) { throw Object.assign(e, { say: SAY[e.name] }); }
    if (!this.net) await this.open(); else this.net.postMessage('reset');
    const a = this.audio = new AudioContext({ sampleRate: 16000 }); await a.audioWorklet.addModule(new URL('./mic-worklet.js', import.meta.url)); a.resume(); // 자동으로 켰을 때 브라우저가 막으면 화면을 한 번 누른 뒤 열린다
    if (a.state !== 'running') for (const n of ['pointerdown', 'keydown']) addEventListener(n, () => a.state === 'suspended' && a.resume(), { once: true });
    this.src = a.createMediaStreamSource(this.stream); const node = this.node = new AudioWorkletNode(a, 'mic', { numberOfOutputs: 0 }); this.src.connect(node);
    node.port.onmessage = ({ data }) => { if (!this.on || this.mute) return; let e = 0; for (const v of data) e += v * v; this.level(Math.min(1, Math.sqrt(e / 512) * 9)); this.net.postMessage(data, [data.buffer]); };
    this.stream.getAudioTracks()[0].onended = () => this.on && this.fail(Object.assign(new Error('mic ended'), { say: '마이크 연결이 끊겼습니다. 다시 연결한 뒤 음성을 켜 주세요.' }));
    this.on = true;
  }
  async open() {
    const net = new Worker(new URL('./voice-worker.js', import.meta.url), { type: 'module' });
    const ready = new Promise((ok, no) => { net.onmessage = e => e.data.ready ? ok() : no(new Error(e.data.error)); net.onerror = e => no(new Error(e.message || '작업자 오류')); });
    net.postMessage('open'); try { await ready; } catch (e) { net.terminate(); throw e; }
    this.net = net; net.onmessage = ({ data }) => { if (data.error) console.error(data.error); else if (!this.on || this.mute) return; else if (data.talking) this.talking(); else this.heard(data.text, data.ms); };
  }
  stop() { this.on = this.mute = false; this.turn++; globalThis.speechSynthesis?.cancel(); this.stream?.getTracks().forEach(t => { t.onended = null; t.stop(); }); this.stream = null; this.audio?.close(); this.audio = null; }
  // 제 목소리를 명령으로 듣지 않도록 말하는 동안에는 귀를 닫는다. 컴퓨터에 설치된 한국어 목소리만 쓴다
  async speak(text) {
    const syn = globalThis.speechSynthesis, v = syn?.getVoices().filter(v => v.localService && /^ko/i.test(v.lang)).sort((a, b) => /natural|자연/i.test(b.name) - /natural|자연/i.test(a.name))[0]; if (!v) return false;
    const me = ++this.turn; this.mute = true; this.net?.postMessage('reset'); syn.cancel();
    await new Promise(ok => { const u = this.u = new SpeechSynthesisUtterance(text); Object.assign(u, { voice: v, lang: v.lang, rate: 1.1, onend: ok, onerror: ok }); setTimeout(ok, 2500 + text.length * 220); syn.speak(u); });
    await new Promise(ok => setTimeout(ok, 250)); if (me === this.turn) this.mute = false; return true;
  }
}
globalThis.speechSynthesis?.getVoices(); // 목소리 목록은 한 번 불러야 채워진다
