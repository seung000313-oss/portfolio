// Use the real Nine game in an iframe. Only high-level intent goes through the
// opt-in same-origin bridge; video, pose coordinates and personal calibration stay here.
import {Throw,Swing,Nod} from './ball.mjs';
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
export class Major {
  constructor(screen,body){this.screen=screen;this.body=body;this.major=true;this.throw=new Throw();this.swing=new Swing();this.nod=new Nod();this.role=null;this.phase='setup';this.last=0;this.heldAt=0;this.info={};}
  get api(){try{const w=this.screen.frame?.contentWindow;if(!w||w.location.origin!==location.origin)return null;const a=w.N9Hologram;return a?.version===1?a:null}catch{return null}}
  get r(){return {half:this.role==='bat'?1:0}}
  clearMotion(){this.throw.arm.l.path=[];this.throw.arm.r.path=[];this.throw.ready=false;this.swing.path=[];this.nod.raw=[];this.nod.base=null;this.nod.since=0;this.heldAt=0;}
  current(){try{return this.api?.state()||{phase:'setup',role:null}}catch{return {phase:'setup',role:null}}}
  frame(){
    const a=this.api;if(this.body.paused){a?.pause(true);this.clearMotion();}else a?.pause(false);
    const s=this.current();this.info=s;
    if(s.role!==this.role||s.phase!==this.phase){this.clearMotion();this.role=s.role;this.phase=s.phase;}
    const stat=document.getElementById('sc-status');
    if(stat){
      const word={setup:a?'메이저 모드에서 경기 선택':'메이저 경기 연결 대기',pitch:'투구 준비', 'bat-ready':'타격 준비: 손을 어깨에 모으세요',swing:'스윙 타이밍',busy:'경기 진행 중'}[s.phase]||'경기';
      const hint=(s.phase==='pitch'||s.phase==='bat-ready'||s.phase==='swing')&&!this.body.video?.srcObject?'카메라 꺼짐 / 마우스로 조작':word;
      const msg=s.name?hint+' / '+s.name+(s.phase==='pitch'&&s.selected?' / '+s.selected:''):hint;
      if(stat.textContent!==msg)stat.textContent=msg;
    }
  }
  see(p,now){
    const a=this.api,s=this.current();if(!a||p.calibrating||this.body.paused||!this.body.cal.profile){this.clearMotion();return;}
    if(now-this.last>200||s.role!==this.role||s.phase!==this.phase){this.clearMotion();this.role=s.role;this.phase=s.phase;}this.last=now;
    const f=p.flat;if(!p.core||!f.unit)return;
    this.throw.threshold=p.motion?.throwSpeed;this.swing.span=p.motion?.swingSpan;
    const u=f.unit,c=(f.ls.x+f.rs.x)/2;
    if(s.phase==='pitch'){
      const side=this.throw.main||'r',g=side==='r'?'l':'r',w=f[g+'w'],sh=f[g+'s'];
      if(w.v>.45&&(!this.throw.ready||f[side+'w'].y>f[side+'s'].y))a.aim(clamp((w.x-c)/u*.66,-1,1),clamp((w.y-sh.y)/u+.25,-1,1));
      const t=this.throw.update(f,now),n=this.nod.update(f,now);
      if(t){a.act('pitch');this.clearMotion();}else if(n&&!this.throw.ready&&now>this.throw.rest)a.cycle(n);
    }else if(s.phase==='bat-ready'){
      const w=(f.lw.x+f.rw.x)/2,dy=Math.min(f.lw.y-f.ls.y,f.rw.y-f.rs.y)/u,spread=Math.hypot(f.lw.x-f.rw.x,f.lw.y-f.rw.y)/u;
      const stance=f.lw.v>.4&&f.rw.v>.4&&Math.abs(w-c)/u>.30&&dy>-.55&&spread<.85;
      if(stance){this.heldAt||=now;if(now-this.heldAt>550){a.act('ready');this.clearMotion();}}else this.heldAt=0;
    }else if(s.phase==='swing'){
      const swing=this.swing.update(f,now);
      // Selected player's contact/power and actual game's time window still decide.
      if(swing){a.act('swing',clamp(now-swing.at+65,0,180));this.clearMotion();}
    }else this.clearMotion();
  }
  press(){const a=this.api,s=this.current();if(this.body.paused||!a)return false;return a.act(s.phase==='pitch'?'pitch':s.phase==='bat-ready'?'ready':'swing')}
  step(d){return this.api?.cycle(d)}
  choose(k){const labels={fast:'포심',slide:'슬라이더',slider:'슬라이더',curve:'커브',change:'체인지업'};return this.api?.select(labels[k]||k)}
  stand(){return false}
  reset(){this.clearMotion()}
  close(){this.api?.pause(false);this.clearMotion()}
}
