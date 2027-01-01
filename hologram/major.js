// Use the real Nine game in an iframe. Only high-level intent goes through the
// opt-in same-origin bridge; video, pose coordinates and personal calibration stay here.
import {Throw,Swing,Nod,BatNod} from './ball.mjs';
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
export class Major {
  constructor(screen,body){this.screen=screen;this.body=body;this.major=true;this.throw=new Throw();this.swing=new Swing();this.nod=new Nod();this.batNod=new BatNod();this.role=null;this.phase='setup';this.last=0;this.readySent=false;this.info={};}
  get api(){try{const w=this.screen.frame?.contentWindow;if(!w||w.location.origin!==location.origin)return null;const a=w.N9Hologram;return a?.version===1?a:null}catch{return null}}
  get r(){return {half:this.role==='bat'?1:0}}
  clearMotion(){this.throw.arm.l.path=[];this.throw.arm.r.path=[];this.throw.ready=false;this.swing.path=[];this.nod.raw=[];this.nod.base=null;this.nod.since=0;this.batNod.reset();}
  syncPhase(s){if(s.role!==this.role||s.phase!==this.phase){this.clearMotion();this.role=s.role;this.phase=s.phase;this.readySent=false;}}
  ready(a){if(this.readySent)return false;const sent=a.act('ready')===true;this.readySent=sent;this.clearMotion();return sent;}
  current(){try{return this.api?.state()||{phase:'setup',role:null}}catch{return {phase:'setup',role:null}}}
  frame(){
    const a=this.api;if(this.body.paused){a?.pause(true);this.clearMotion();}else a?.pause(false);
    const s=this.current();this.info=s;
    this.syncPhase(s);
    const stat=document.getElementById('sc-status');
    if(stat){
      const word={setup:a?'메이저 모드에서 경기 선택':'메이저 경기 연결 대기',pitch:'투구 준비', 'bat-ready':'타격 준비: 고개를 끄덕이면 투구 시작',swing:'스윙 타이밍',busy:'경기 진행 중'}[s.phase]||'경기';
      const hint=(s.phase==='pitch'||s.phase==='bat-ready'||s.phase==='swing')&&!this.body.video?.srcObject?'카메라 꺼짐 / 마우스로 조작':word;
      const msg=s.name?hint+' / '+s.name+(s.phase==='pitch'&&s.selected?' / '+s.selected:''):hint;
      if(stat.textContent!==msg)stat.textContent=msg;
    }
  }
  see(p,now){
    const a=this.api,s=this.current();if(!a||p.calibrating||this.body.paused||(this.body.video&&!this.body.video.srcObject)||!this.body.cal.profile){this.clearMotion();return;}
    if(now-this.last>200)this.clearMotion();this.syncPhase(s);this.last=now;
    const f=p.flat;if(!p.core||!f.unit){this.batNod.reset();return;}
    this.throw.threshold=p.motion?.throwSpeed;this.swing.span=p.motion?.swingSpan;
    const u=f.unit,c=(f.ls.x+f.rs.x)/2;
    if(s.phase==='pitch'){
      const side=this.throw.main||'r',g=side==='r'?'l':'r',w=f[g+'w'],sh=f[g+'s'];
      if(w.v>.45&&(!this.throw.ready||f[side+'w'].y>f[side+'s'].y))a.aim(clamp((w.x-c)/u*.66,-1,1),clamp((w.y-sh.y)/u+.25,-1,1));
      const t=this.throw.update(f,now),n=this.nod.update(f,now);
      if(t){a.act('pitch');this.clearMotion();}else if(n&&!this.throw.ready&&now>this.throw.rest)a.cycle(n);
    }else if(s.phase==='bat-ready'&&s.role==='bat'){
      if(!this.readySent&&this.batNod.update(f,now))this.ready(a);
    }else if(s.phase==='swing'){
      const swing=this.swing.update(f,now);
      // Selected player's contact/power and actual game's time window still decide.
      if(swing){a.act('swing',clamp(now-swing.at+65,0,180));this.clearMotion();}
    }else this.clearMotion();
  }
  press(){const a=this.api,s=this.current();if(this.body.paused||!a)return false;this.syncPhase(s);return s.phase==='bat-ready'&&s.role==='bat'?this.ready(a):s.phase==='pitch'?a.act('pitch'):s.phase==='swing'?a.act('swing'):false}
  step(d){return this.api?.cycle(d)}
  choose(k){const labels={fast:'포심',slide:'슬라이더',slider:'슬라이더',curve:'커브',change:'체인지업'};return this.api?.select(labels[k]||k)}
  stand(){return false}
  reset(){this.clearMotion()}
  close(){this.api?.pause(false);this.clearMotion()}
}
