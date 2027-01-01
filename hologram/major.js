// Same-origin native Major bridge. Camera and numeric profile stay in this page.
import {Throw,Swing,Nod} from './ball.mjs'; // original detectors remain for older bridge builds
import {LivePose,BatReady,LiveThrow,LiveSwing} from './retarget.mjs';
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
export class Major {
  constructor(screen,body){this.screen=screen;this.body=body;this.major=true;this.throw=new Throw();this.swing=new Swing();this.liveThrow=new LiveThrow();this.liveSwing=new LiveSwing();this.livePose=new LivePose();this.nod=new Nod();this.batReady=new BatReady();this.role=null;this.phase='setup';this.last=0;this.readySent=false;this.info={};this.track={state:'lost',text:'전신 보정 필요',progress:0};this.actionUntil=0;}
  get api(){try{const w=this.screen.frame?.contentWindow;if(!w||w.location.origin!==location.origin)return null;const a=w.N9Hologram;return a?.version===1?a:null}catch{return null}}
  get r(){return {half:this.role==='bat'?1:0}}
  setTrack(state,text,progress=0){this.track={state,text,progress}}
  clearMotion(){this.throw.arm.l.path=[];this.throw.arm.r.path=[];this.throw.ready=false;this.swing.path=[];this.nod.raw=[];this.nod.base=null;this.nod.since=0;this.batReady.reset();this.liveThrow.reset();this.liveSwing.reset();this.livePose.reset();this.api?.clearPose?.();this.last=0;}
  resetDetectors(){this.batReady.reset();this.liveThrow.reset();this.liveSwing.reset();this.throw.arm.l.path=[];this.throw.arm.r.path=[];this.throw.ready=false;this.swing.path=[];}
  syncPhase(s){if(s.role!==this.role){this.clearMotion();this.role=s.role;this.actionUntil=0}if(s.phase!==this.phase){this.resetDetectors();this.phase=s.phase;this.readySent=false;}}
  ready(a){if(this.readySent)return false;const sent=a.act('ready')===true;this.readySent=sent;if(sent){this.actionUntil=performance.now()+650;this.setTrack('ready','타격 준비 완료 / 투구 시작',1)}return sent;}
  current(){try{return this.api?.state()||{phase:'setup',role:null}}catch{return {phase:'setup',role:null}}}
  frame(){
    const a=this.api,s=this.current();this.syncPhase(s);
    if(this.body.paused){a?.pause(true);this.clearMotion();this.setTrack('lost','보정 및 동작 스캔 중')}else a?.pause(false);
    if(!this.body.video?.srcObject){this.clearMotion();this.setTrack('lost','카메라 꺼짐 / 마우스로 조작')}
    else if(!this.body.cal.profile)this.setTrack('lost','전신 보정 필요');
    else if(!this.body.paused&&(!this.last||performance.now()-this.last>500)&&s.role)this.setTrack('lost','어깨와 손을 화면 안에 넣어 주세요');
    const stat=typeof document==='undefined'?null:document.getElementById('sc-status');
    const fallback={setup:a?'메이저 모드에서 경기 선택':'메이저 경기 연결 대기',pitch:'투구 준비','bat-ready':'타격 준비 자세를 0.5초 유지',swing:'공을 보고 휘두르세요',busy:'경기 진행 중'}[s.phase]||'경기';
    this.info={...s,track:{...this.track}};
    if(stat){const hint=s.phase==='setup'?fallback:this.track.text||fallback;
      const msg=s.name?hint+' / '+s.name+(s.phase==='pitch'&&s.selected?' / '+s.selected:''):hint;
      if(stat.textContent!==msg)stat.textContent=msg;
      if(stat.dataset)stat.dataset.track=this.track.state;
    }
  }
  see(p,now){
    const a=this.api,s=this.current();if(!a||p.calibrating||this.body.paused||(this.body.video&&!this.body.video.srcObject)||!this.body.cal.profile){this.clearMotion();return;}
    if(this.last&&now-this.last>250)this.clearMotion();
    this.syncPhase(s);this.last=now;
    const f=p.flat;if(!p.core||!f.unit||!s.role){this.setTrack('lost','어깨와 손을 화면 안에 넣어 주세요');return;}
    this.throw.threshold=p.motion?.throwSpeed;this.swing.span=p.motion?.swingSpan;
    const pose=this.livePose.update({...p,profile:p.profile||this.body.cal.profile},s.role,s.hand,now);
    if(pose&&a.pose)a.pose(pose);
    const hand=s.hand==='L'?'L':'R',u=f.unit,c=(f.ls.x+f.rs.x)/2;
    const holding=now<this.actionUntil;const hasArm=k=>f[k+'w']?.v>=.4&&f[k+'e']?.v>=.4;
    if(s.phase==='pitch'){
      const side=hand==='L'?'l':'r',g=side==='r'?'l':'r',w=f[g+'w'],sh=f[g+'s'];
      if(w?.v>.45&&!this.liveThrow.ready)a.aim(clamp((w.x-c)/u*.66,-1,1),clamp((w.y-sh.y)/u+.25,-1,1));
      const t=a.pose?this.liveThrow.update(f,now,p.motion?.throwSpeed,hand):this.throw.update(f,now),n=this.nod.update(f,now);
      if(t){const sent=a.act('pitch',a.pose?{slot:t.slot,at:Math.max(0,now-t.at)}:0);if(sent){this.actionUntil=now+750;this.setTrack('released','투구 릴리스 / 추적 중');}}
      else if(n&&!this.liveThrow.ready&&now>this.liveThrow.rest)a.cycle(n);
      else if(!holding)this.setTrack(pose&&hasArm(side)?'tracking':'lost',pose&&hasArm(side)?(this.liveThrow.ready?'투구 준비 자세 인식 / 던지세요':'투구 동작 추적 중'):'투구 팔을 화면 안에');
    }else if(s.phase==='bat-ready'&&s.role==='bat'){
      const ok=this.batReady.update(f,now,p.motion?.swingSpan);
      const progress=Math.floor(this.batReady.progress*10)/10;
      if(!this.readySent&&ok)this.ready(a);
      else if(!holding)this.setTrack(!hasArm('l')||!hasArm('r')?'lost':progress>0?'ready-hold':'tracking',progress>0?'타격 준비 자세 유지 '+Math.round(progress*100)+'%':!hasArm('l')||!hasArm('r')?'양손과 팔꿈치를 화면 안에':'두 손을 모아 어깨 쪽에서 준비하세요',progress);
    }else if(s.phase==='swing'){
      const sw=a.pose?this.liveSwing.update(f,now,p.motion?.swingSpan):this.swing.update(f,now);
      if(sw){const sent=a.act('swing',clamp(now-sw.at+35,0,180));if(sent){this.actionUntil=now+650;this.setTrack('swing','스윙 인식 / 판정 중');}}
      else if(!holding)this.setTrack(pose?'tracking':'lost',pose?'공을 보고 휘두르세요':'양손을 화면 안에');
    }else if(!holding)this.setTrack(pose?'tracking':'lost',pose?'동작 추적 중 / 경기 진행':'경기 진행 / 추적 대기');
  }
  press(){const a=this.api,s=this.current();if(this.body.paused||!a)return false;this.syncPhase(s);return s.phase==='bat-ready'&&s.role==='bat'?this.ready(a):s.phase==='pitch'?a.act('pitch'):s.phase==='swing'?a.act('swing'):false}
  step(d){return this.api?.cycle(d)}
  choose(k){const labels={fast:'포심',slide:'슬라이더',slider:'슬라이더',curve:'커브',change:'체인지업'};return this.api?.select(labels[k]||k)}
  stand(){return false}
  reset(){this.clearMotion()}
  close(){this.api?.pause(false);this.clearMotion()}
}
