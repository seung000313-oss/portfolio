import test from 'node:test'; import assert from 'node:assert/strict'; import {LocalSpeech,koreanLocalVoices,Voice} from '../voice.js';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
class U {constructor(text){this.text=text}}
class S extends EventTarget {
 constructor(voices=[],modes=[]){super();this.voices=voices;this.modes=modes;this.sent=[];this.cancels=0}
 getVoices(){return this.voices} setVoices(v){this.voices=v;this.dispatchEvent(new Event('voiceschanged'))} resume(){} cancel(){this.cancels++}
 speak(u){this.sent.push(u);const mode=this.modes.shift()||'ok';if(mode==='hang')return;queueMicrotask(()=>{if(mode==='ok'){u.onstart?.();u.onend?.()}else if(mode==='silent-end')u.onend?.();else u.onerror?.({error:mode})})}
}
const ko=(name='Korean',local=true)=>({name,lang:'ko-KR',localService:local,default:false});
const make=(syn,opt={})=>{const events=[];const t=new LocalSpeech({syn,Utterance:U,voiceWait:15,startWait:12,status:s=>events.push(s),...opt});return{t,events}};
test('remote Korean and local non-Korean excluded',()=>{const s=new S([ko('remote',false),{name:'English',lang:'en-US',localService:true},ko('local')]);assert.deepEqual(koreanLocalVoices(s).map(x=>x.name),['local'])});
test('late voiceschanged, real start/end',async()=>{const s=new S(),{t,events}=make(s,{voiceWait:100});const pending=t.speak('테스트');setTimeout(()=>s.setVoices([ko()]),5);assert.equal(await pending,true);assert.deepEqual(events.slice(-3).map(x=>x.state),['checking','speaking','done'])});
test('next local voice after error',async()=>{const s=new S([ko('Korean A'),ko('Korean B')],['voice-unavailable','ok']),{t,events}=make(s);assert.equal(await t.speak('테스트'),true);assert.equal(s.sent.length,2);assert.equal(events.at(-1).voice,'Korean B')});
test('absent local voice: no remote data',async()=>{const s=new S([ko('remote',false)]),{t,events}=make(s);assert.equal(await t.speak('테스트'),false);assert.equal(s.sent.length,0);assert.equal(events.at(-1).state,'unavailable')});
test('permission error observable, no retry',async()=>{const s=new S([ko('Korean A'),ko('Korean B')],['not-allowed','ok']),{t,events}=make(s);assert.equal(await t.speak('테스트'),false);assert.equal(s.sent.length,1);assert.equal(events.at(-1).error,'not-allowed')});
test('timeout no fake success',async()=>{const s=new S([ko()],['hang']),{t,events}=make(s);assert.equal(await t.speak('테스트'),false);assert.equal(events.at(-1).state,'error');assert.equal(events.at(-1).error,'timeout')});
test('onend without start not counted as playback',async()=>{const s=new S([ko()],['silent-end']),{t,events}=make(s);assert.equal(await t.speak('테스트'),false);assert.equal(events.at(-1).state,'error')});
test('cancel while voice loading resolves, sends nothing',async()=>{const s=new S(),{t}=make(s,{voiceWait:1000});const p=t.speak('테스트');t.cancel();s.setVoices([ko()]);assert.equal(await p,false);assert.equal(s.sent.length,0)});
test('cancel in-flight; next speak not overwritten',async()=>{const s=new S([ko()],['hang','ok']),{t,events}=make(s);const p=t.speak('첫번째');await sleep(1);const q=t.speak('두번째');assert.equal(await p,false);assert.equal(await q,true);assert.equal(events.at(-1).state,'done');assert.equal(s.sent.at(-1).text,'두번째')});
test('unsupported browser text fallback',async()=>{const events=[];const t=new LocalSpeech({syn:null,Utterance:null,status:s=>events.push(s)});assert.equal(await t.speak('테스트'),false);assert.equal(events.at(-1).state,'unavailable')});
test('Voice wrapper keeps mic off, mutes worker then restores',async()=>{const statuses=[];const v=new Voice({replyStatus:s=>statuses.push(s)});const s=new S([ko()]);v.tts=new LocalSpeech({syn:s,Utterance:U,status:x=>statuses.push(x)});const sent=[];v.net={postMessage:m=>sent.push(m)};const p=v.speak('출력 테스트');assert.equal(v.on,false);assert.equal(v.mute,true);assert.equal(await p,true);assert.equal(v.mute,false);assert.equal(v.on,false);assert.deepEqual(sent,['reset','reset']);assert.equal(statuses.at(-1).state,'done')});
