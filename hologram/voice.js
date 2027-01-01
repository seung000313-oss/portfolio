// 마이크를 켜고, 알아들은 말을 넘겨주고, 대답을 소리로 읽는다. 목소리는 이 컴퓨터 안에서만 처리하고 저장하거나 보내지 않는다.
const SAY = {
  NotAllowedError: '마이크 사용이 막혀 있습니다. 주소창 왼쪽 아이콘에서 마이크를 허용한 뒤 다시 눌러 주세요.',
  NotFoundError: '연결된 마이크를 찾지 못했습니다.',
  NotReadableError: '다른 프로그램이 마이크를 쓰고 있습니다. 그 프로그램을 끄고 다시 눌러 주세요.',
};
// 로컬 음성만 사용한다. 브라우저가 음성 목록을 비동기로 채우거나 첫 음성에 오류가 나도 응답을 놓치지 않는다.
export function koreanLocalVoices(syn) {
  try {
    return [...(syn?.getVoices() || [])].filter(v=>v.localService===true && (/^ko(?:[-_]|$)/i.test(v.lang||'') || /한국어|Korean|Heami|Sun[- ]?Hi|Yuna/i.test(v.name||''))).sort((a,b)=>
      Number(/natural|자연/i.test(b.name||''))-Number(/natural|자연/i.test(a.name||'')) || Number(b.default)-Number(a.default));
  }catch{return []}
}
const failureMessage=e=>e==='not-allowed'?'음성 출력이 차단되었습니다. 음성 테스트 버튼을 직접 눌러 주세요.':e==='audio-busy'||e==='audio-hardware'?'스피커 연결 또는 브라우저 음소거를 확인해 주세요.':e==='timeout'?'음성 출력이 시작되지 않았습니다. 음성 테스트를 다시 눌러 주세요.':'한국어 로컬 음성을 재생하지 못했습니다. 글자 답변을 확인해 주세요.';
export class LocalSpeech {
  constructor({status=()=>{},syn=globalThis.speechSynthesis,Utterance=globalThis.SpeechSynthesisUtterance,voiceWait=1500,startWait=3200}={}){
    Object.assign(this,{status,syn,Utterance,voiceWait,startWait});this.generation=0;this.busy=false;this.pending=null;this.state='idle';
    const changed=()=>{if(!this.busy)this.refresh();};
    this.syn?.addEventListener?.('voiceschanged',changed);
    this.refresh();
  }
  publish(state,message,extra={}){
    this.state=state;this.status({state,message,...extra});
  }
  refresh(){
    if(!this.syn||!this.Utterance){this.publish('unavailable','이 브라우저는 로컬 음성 출력을 지원하지 않습니다. 글자로 답변합니다.');return []}
    const voices=koreanLocalVoices(this.syn);
    this.publish(voices.length?'ready':'checking',voices.length?'한국어 음성 준비됨':'한국어 로컬 음성 확인 중',{voices:voices.length});return voices;
  }
  // 사용자가 누른 버튼에서 미리 음성 목록을 불러 둔다. 이 동작은 마이크를 시작하지 않는다.
  prepare(){try{this.syn?.resume?.();}catch{}if(!this.busy)this.refresh()}
  list(me){
    const immediate=koreanLocalVoices(this.syn);
    if(immediate.length||this.voiceWait<=0)return Promise.resolve(immediate);
    return new Promise(resolve=>{
      let done=false,interval,timer;
      const finish=(v=[])=>{if(done)return;done=true;clearTimeout(timer);clearInterval(interval);this.syn?.removeEventListener?.('voiceschanged',check);if(this.pending===finish)this.pending=null;resolve(v);};
      const check=()=>{if(me!==this.generation)return finish();const v=koreanLocalVoices(this.syn);if(v.length)finish(v)};
      this.pending=finish;this.syn?.addEventListener?.('voiceschanged',check);interval=setInterval(check,100);timer=setTimeout(()=>finish(koreanLocalVoices(this.syn)),this.voiceWait);check();
    })
  }
  cancel(silent=false){
    this.generation++;const finish=this.pending;this.pending=null;finish?.();this.busy=false;this.u=null;
    try{this.syn?.cancel?.();}catch{}
    if(!silent)this.publish('cancelled','음성 출력 중지');
  }
  one(text,voice,me){
    return new Promise(resolve=>{
      let ended=false,started=false,startTimer,endTimer,u;
      const finish=(result={ok:false,error:'cancelled'})=>{
        if(ended)return;ended=true;clearTimeout(startTimer);clearTimeout(endTimer);
        if(this.pending===finish)this.pending=null;if(this.u===u)this.u=null;
        if(u){u.onstart=u.onend=u.onerror=u.onboundary=null;}resolve(result);
      };
      const begin=()=>{if(me!==this.generation||ended)return;started=true;clearTimeout(startTimer);this.publish('speaking','자비스 응답을 읽는 중',{voice:voice.name});};
      this.pending=finish;
      try{
        u=this.u=new this.Utterance(text);
        Object.assign(u,{voice,lang:voice.lang||'ko-KR',rate:1,volume:1,pitch:1,onstart:begin,onboundary:()=>{if(!started)begin()},onend:()=>finish(started?{ok:true}:{ok:false,error:'timeout'}),onerror:e=>finish({ok:false,error:e.error||'unknown'})});
        startTimer=setTimeout(()=>finish({ok:false,error:'timeout'}),this.startWait);
        endTimer=setTimeout(()=>finish({ok:false,error:'timeout'}),Math.max(8000,4000+text.length*240));
        this.syn.resume?.();this.syn.speak(u);
      }catch{finish({ok:false,error:'unknown'})}
    })
  }
  async speak(text){
    const clean=String(text||'').trim();if(!clean)return false;
    // 취소와 새 요청 사이에서 이전 세션의 완료 이벤트가 새 음성을 덮어쓰지 못하도록 세대값으로 구분한다.
    this.cancel(true);const me=this.generation;this.busy=true;
    if(!this.syn||!this.Utterance){this.busy=false;this.publish('unavailable','이 브라우저는 로컬 음성 출력을 지원하지 않습니다. 글자로 답변합니다.');return false}
    this.publish('checking','한국어 로컬 음성 준비 중');
    let voices=await this.list(me);
    if(me!==this.generation)return false;
    if(!voices.length){
      this.busy=false;this.publish('unavailable','한국어 로컬 음성이 없습니다. 기기 음성 설정에서 한국어 음성을 추가한 뒤 브라우저를 다시 열어 주세요.');return false;
    }
    let error='unknown';
    for(const voice of voices){
      if(me!==this.generation)return false;
      // 실패한 음성은 정리하고 다른 로컬 한국어 음성으로 한 번씩만 시도한다.
      const result=await this.one(clean,voice,me);
      if(me!==this.generation)return false;
      if(result.ok){this.busy=false;this.publish('done','음성 읽기 완료',{voice:voice.name});return true}
      error=result.error;try{this.syn.cancel()}catch{}
      if(error==='not-allowed'||error==='audio-busy'||error==='audio-hardware')break;
    }
    this.busy=false;this.publish('error',failureMessage(error),{error});return false;
  }
}

export class Voice {
  constructor(o) { Object.assign(this, o); this.on = this.mute = false; this.turn = 0; this.tts=new LocalSpeech({status:s=>{this.replyState=s;this.replyStatus?.(s)}}); } // o: heard(글자, ms), talking(), level(0~1), fail(오류)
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
    this.net = net; net.onmessage = ({ data }) => { if (data.error) {console.error(data.error);if(this.on)this.fail(Object.assign(new Error(data.error),{say:'음성 인식 오류가 발생했습니다. 음성을 다시 켜 주세요.'}));} else if (!this.on || this.mute) return; else if (data.talking) this.talking(); else this.heard(data.text, data.ms); };
  }
  stop() { this.on = this.mute = false; this.cancelReply(); this.stream?.getTracks().forEach(t => { t.onended = null; t.stop(); }); this.stream = null; this.audio?.close(); this.audio = null; }
  prepareReply(){this.tts.prepare()}
  cancelReply(){this.turn++;this.tts.cancel(true);this.mute=false;this.net?.postMessage('reset')}
  // 제 목소리를 명령으로 듣지 않도록 읽는 동안 귀를 닫는다.
  async speak(text) {
    const me=++this.turn;this.mute=true;this.net?.postMessage('reset');
    let ok=false;try{ok=await this.tts.speak(text);}finally{
      if(me===this.turn){if(ok)await new Promise(r=>setTimeout(r,250));if(me===this.turn){this.net?.postMessage('reset');this.mute=false;}}
    }
    return ok;
  }
}
