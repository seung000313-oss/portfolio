import {UPPER_KEYS,safeUpperMotion} from './upper-timing.mjs';
import {LEFT_KEYS,leftMeasure,LeftArmScan,LeftArmAdvance,safeLeftMotion} from './left-arm.mjs';
import {PoseReplayCapture,GuideGesture,renderLiveVolume,drawBodyHands} from './pose-preview.mjs';
// 웹캠 영상은 저장하거나 전송하지 않는다. 입력용 실측 관절과 표시용 보간 관절을 분리한다.
const LIB = new URL('./lib/hand/', import.meta.url).href;
export const IDX = { no:0, lx:7, rx:8, ls:11, rs:12, le:13, re:14, lw:15, rw:16, lh:23, rh:24, lk:25, rk:26, la:27, ra:28, lf:31, rf:32, lheel:29, rheel:30, lpinky:17, rpinky:18, lindex:19, rindex:20, lthumb:21, rthumb:22 };
const keys = Object.keys(IDX), core = ['ls','rs','lh','rh'], full = [...core,'no','le','re','lw','rw','lk','rk','la','ra','lf','rf'];
const links = [['no','lx'],['no','rx'],['ls','rs'],['ls','le'],['le','lw'],['rs','re'],['re','rw'],['ls','lh'],['rs','rh'],['lh','rh'],['lh','lk'],['lk','la'],['la','lheel'],['la','lf'],['rh','rk'],['rk','ra'],['ra','rheel'],['ra','rf']];
const good = p => p && [p.x,p.y,p.z].every(Number.isFinite);
const clamp = (v,a,b) => Math.max(a, Math.min(b,v));
const median = a => [...a].sort((x,y)=>x-y)[Math.floor(a.length/2)];
const dist = (a,b) => Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);
const valid = (p,q) => good(p)&&good(q)&&p.x>=-.04&&p.x<=1.04&&p.y>=-.04&&p.y<=1.04;
const confidence = (p,q) => valid(p,q) ? clamp(Math.min(p.visibility??1,p.presence??1,q.visibility??1),0,1) : 0;
export function readPose(lm,w,aspect) {
  if (!lm || !w || !Number.isFinite(aspect) || aspect<=0) return null;
  const flat={}, solid={};
  for(const [k,i] of Object.entries(IDX)){
    const p=lm[i],q=w[i],v=confidence(p,q);
    flat[k]={x:good(p)?-p.x*aspect:0,y:good(p)?-p.y:0,z:good(q)?q.z:0,v};
    solid[k]={x:good(q)?-q.x:0,y:good(q)?-q.y:0,z:good(q)?q.z:0,v};
  }
  const visible=full.filter(k=>flat[k].v>=.45).length;
  const upper=['ls','rs'].every(k=>flat[k].v>=.4)&&[['le','lw'],['re','rw']].some(pair=>pair.every(k=>flat[k].v>=.4));
  const all=full.every(k=>flat[k].v>=.45);
  return {flat,solid,visible,total:full.length,upper,all,core:['ls','rs'].every(k=>flat[k].v>=.4),lm};
}
// 정면 보정의 실제 어깨폭을 기준으로 매 프레임 화면 축척을 계산한다.
// 몸을 돌리거나 가까워져 어깨가 좁거나 커져 보여도 여러 뼈를 사용한다.
export function projectedUnit(p,profile,upperOnly=false){
  const f=p.flat,w=p.rawSolid||p.solid,ref=profile?.worldWidth;
  if(upperOnly==='left'){const m=leftMeasure(p);return m?m.width:null;}
  if(!ref||!Number.isFinite(ref))return Math.max(.035,Math.hypot(f.ls.x-f.rs.x,f.ls.y-f.rs.y));
  const ratios=[];
  for(const [a,b] of (upperOnly?[['ls','rs'],['ls','le'],['rs','re'],['le','lw'],['re','rw']]:[['ls','rs'],['lh','rh'],['ls','lh'],['rs','rh'],['ls','le'],['rs','re'],['le','lw'],['re','rw']])){
    if(Math.min(f[a].v,f[b].v)<.45)continue;
    const plane=Math.hypot(w[a].x-w[b].x,w[a].y-w[b].y),screen=Math.hypot(f[a].x-f[b].x,f[a].y-f[b].y);
    if(plane<.075||screen<.012||!Number.isFinite(plane+screen))continue;
    const ratio=screen/plane;if(ratio>.035&&ratio<8)ratios.push(ratio)
  }
  // 모든 근거가 가려지면 판정에 쓸 새 축척도 만들지 않는다.
  return ratios.length?clamp(median(ratios)*ref,.025,1.5):null;
}
export class PoseFilter {
  constructor(){this.reset()}
  reset(){this.points={}}
  update(s,t){
    const out={};
    for(const k of keys){
      const p=s[k],prev=this.points[k];
      if(p.v>=.35){
        const dt=prev?clamp((t-prev.t)/1000,.008,.15):.033;
        const speed=prev?dist(p,prev)/dt:0;
        // 느린 움직임의 떨림을 줄이되 빠른 투구에서는 지연을 최소화한다.
        const alpha=prev&&t-prev.t<250?1-Math.exp(-dt*(12+Math.min(50,speed*14))):1;
        const v=prev?{x:prev.x+(p.x-prev.x)*alpha,y:prev.y+(p.y-prev.y)*alpha,z:prev.z+(p.z-prev.z)*alpha}:p;
        this.points[k]={...v,t,v:p.v};out[k]={...this.points[k]};
      }else if(prev&&t-prev.t<=220){out[k]={...prev,v:.36};}
      else out[k]={...p,v:0};
    }
    return out;
  }
}
// 1.5초 정면 스캔 후 실제 자세의 어깨 폭과 머리-발 비율을 보정한다.
// 영상/사진은 남기지 않고 측정된 숫자만 현재 세션에 유지한다.
export class Calibration {
  constructor(upper=false){this.upper=upper;this.reset()}
  reset(){this.frames=[];this.profile=null;this.started=null;this.active=false;this.progress=0;this.sampleCount=0;this.message=''}
  start(){this.reset();this.active=true}
  update(p,t){
    if(!this.active)return null;
    if(!p||(this.upper==='left'?!leftMeasure(p):this.upper?!UPPER_KEYS.every(k=>p.flat[k]?.v>=.40):!p.all)){this.frames=[];this.started=null;this.progress=0;this.message=this.upper==='left'?'왼쪽 어깨, 팔꿈치, 손목이 보여야 합니다':this.upper?'어깨와 양팔이 보여야 합니다':'전신이 보여야 합니다';return null;}
    this.started??=t;
    const f=p.flat,s=p.rawSolid||p.solid, measure=this.upper==='left'?leftMeasure(p):null,width=measure?.width??Math.hypot(f.ls.x-f.rs.x,f.ls.y-f.rs.y), worldWidth=measure?.worldWidth??dist(s.ls,s.rs);
    if(width<.035||worldWidth<(this.upper==='left'?.20:.1)||worldWidth>.9){this.frames=[];this.started=null;this.progress=0;return null}
    this.frames.push({width,worldWidth,torso:this.upper?.94:dist(s.ls,s.lh)+dist(s.rs,s.rh),head:this.upper?.75:Math.max(f.no.y-Math.min(f.la.y,f.ra.y),.01)});
    this.progress=Math.min(1,(t-this.started)/1500,this.frames.length/15);if(t-this.started<1500||this.frames.length<15)return null;
    const med=k=>median(this.frames.map(a=>a[k])), spread=median(this.frames.map(a=>Math.abs(a.width-med('width'))));
    if(spread>med('width')*.08){this.frames=[];this.started=null;this.progress=0;this.message='움직임이 감지되었습니다. 잠시 멈추세요';return null;}
    this.profile={width:med('width'),worldWidth:med('worldWidth'),torso:med('torso')/2,head:med('head')};
    this.active=false;this.sampleCount=this.frames.length;this.frames=[];this.progress=1;return this.profile;
  }
}
// 한 동작씩 3초간 수집한다. 끊어진 프레임을 연결하지 않고 실제 손 이동량만 측정한다.
export class MotionScan {
  constructor(){this.reset()}
  reset(){this.active=false;this.mode=null;this.frames=[];this.profile={};this.result=null;this.startAt=0;this.count=0}
  start(mode,t,countdown=0){this.active=true;this.mode=mode;this.startAt=t+countdown;this.frames=[];this.result=null;this.count=0}
  update(p,t,width){
    if(!this.active||t<this.startAt)return null;
    const f=p?.flat;
    if(f&&p.core&&width>.025&&((this.mode==='throw'&&(f.lw.v>=.4||f.rw.v>=.4))||(this.mode==='swing'&&f.lw.v>=.4&&f.rw.v>=.4))){
      const c=(f.ls.x+f.rs.x)/2,cy=(f.ls.y+f.rs.y)/2;
      this.frames.push({t,lv:f.lw.v>=.4,rv:f.rw.v>=.4,lx:(f.lw.x-c)/width,ly:(f.lw.y-cy)/width,rx:(f.rw.x-c)/width,ry:(f.rw.y-cy)/width})
    }
    this.count=this.frames.length;if(t-this.startAt<3200)return null;
    this.active=false;const a=this.frames;this.frames=[];
    const speeds=[], xs=[];
    for(let i=2;i<a.length;i++){
      const x=a[i-2],y=a[i],dt=(y.t-x.t)/1000;if(dt<.028||dt>.20)continue;
      if(this.mode==='throw'){const l=x.lv&&y.lv?Math.hypot(y.lx-x.lx,y.ly-x.ly)/dt:0,r=x.rv&&y.rv?Math.hypot(y.rx-x.rx,y.ry-x.ry)/dt:0;if(l||r)speeds.push(Math.max(l,r));}
      else {speeds.push(Math.abs((y.lx+y.rx-x.lx-x.rx)/2)/dt);xs.push((y.lx+y.rx)/2)}
    }
    if(a.length<35||speeds.length<20)return this.result={ok:false,frames:a.length,reason:'동작 또는 유효 프레임 부족'};
    const ranked=speeds.sort((x,y)=>x-y), peak=ranked[Math.floor(ranked.length*.95)];
    if(peak<2)return this.result={ok:false,frames:a.length,reason:'동작 또는 유효 프레임 부족'};
    const span=xs.length?Math.max(...xs)-Math.min(...xs):0;
    if(this.mode==='swing'&&span<.65)return this.result={ok:false,frames:a.length,reason:'동작 또는 유효 프레임 부족'};
    // 개인별 편차는 제한된 범위만 반영하고 고정된 기본 임계값으로 되돌릴 수 있다.
    if(this.mode==='throw')this.profile.throwSpeed=clamp(peak*.58,2.8,5.6);
    else this.profile.swingSpan=clamp(span*.60,.70,1.25);
    return this.result={ok:true,frames:a.length,peak,span,...this.profile};
  }
}
const PROFILE_KEY='n9-hologram-calibration-v1';
export function safeProfile(p){
  if(!p||![p.width,p.worldWidth,p.torso,p.head].every(Number.isFinite)||
    p.width<.025||p.width>1.5||p.worldWidth<.1||p.worldWidth>.9||
    p.torso<.15||p.torso>1||p.head<.1||p.head>1.2)return null;
  return {width:p.width,worldWidth:p.worldWidth,torso:p.torso,head:p.head};
}
export function safeMotion(p){const m={};if(Number.isFinite(p?.throwSpeed)&&p.throwSpeed>=2.8&&p.throwSpeed<=5.6)m.throwSpeed=p.throwSpeed;if(Number.isFinite(p?.swingSpan)&&p.swingSpan>=.70&&p.swingSpan<=1.25)m.swingSpan=p.swingSpan;return m}
export function loadTracking(store){try{const p=JSON.parse(store?.getItem(PROFILE_KEY)||'null');return p?.version===1?{profile:safeProfile(p.profile),motion:safeMotion(p.motion)}:{profile:null,motion:{}}}catch{return {profile:null,motion:{}}}}
export function saveTracking(store,profile,motion){try{if(safeProfile(profile))store?.setItem(PROFILE_KEY,JSON.stringify({version:1,profile:safeProfile(profile),motion:safeMotion(motion)}))}catch{}}
const UPPER_PROFILE_KEY='n9-hologram-upper-v1';
export function loadUpper(store){try{const p=JSON.parse(store?.getItem(UPPER_PROFILE_KEY)||'null');return p?.version===1?{profile:safeProfile(p.profile),motion:safeUpperMotion(p.motion)}:{profile:null,motion:{}}}catch{return {profile:null,motion:{}}}}
export function saveUpper(store,profile,motion){try{if(safeProfile(profile))store?.setItem(UPPER_PROFILE_KEY,JSON.stringify({version:1,profile:safeProfile(profile),motion:safeUpperMotion(motion)}))}catch{}}
// A separate key never overwrites the original full-body or upper-body data.
const LEFT_PROFILE_KEY='n9-hologram-left-v1';
export function loadLeft(store){try{const p=JSON.parse(store?.getItem(LEFT_PROFILE_KEY)||'null');return p?.version===1?{profile:safeProfile(p.profile),motion:safeLeftMotion(p.motion)}:{profile:null,motion:{}}}catch{return {profile:null,motion:{}}}}
export function saveLeft(store,profile,motion){try{if(safeProfile(profile))store?.setItem(LEFT_PROFILE_KEY,JSON.stringify({version:1,profile:safeProfile(profile),motion:safeLeftMotion(motion)}))}catch{}}
const trackingStore=()=>{try{return globalThis.localStorage}catch{return null}};
export class Body {
  constructor(video,bones){this.upperOnly=false;this.video=video;this.bones=bones;this.handShape=()=>true;this.handOverlay=null;this.seen=0;this.filter=new PoseFilter();this.cal=new Calibration();this.scan=new MotionScan();this.status='전신을 화면 안에 넣어 주세요';this.lastT=-1;this.guide=null;this.quality=null;this.unit=null;this.capture=new PoseReplayCapture();this.replays={cal:[],throw:[],swing:[]};this.navGesture=new GuideGesture();this.guideAdvance=false;this.restoreTracking()}
  setMode(upper){if(this.upperOnly===upper)return;this.cancelGuide();this.upperOnly=upper;this.cal=new Calibration(upper?'left':false);this.scan=upper?new LeftArmScan():new MotionScan();this.navGesture=upper?new LeftArmAdvance():new GuideGesture();this.restoreTracking();this.filter.reset();this.unit=null;this.resetReplay();}
  restoreTracking(){const v=(this.upperOnly?loadLeft:loadTracking)(trackingStore());this.cal.profile=v.profile;this.scan.profile=v.motion}
  keepTracking(){(this.upperOnly?saveLeft:saveTracking)(trackingStore(),this.cal.profile,this.scan.profile)}
  async open(){
    if(this.model)return;
    const {PoseLandmarker}=await import('./lib/hand/vision_bundle.mjs'),files={wasmLoaderPath:LIB+'vision_wasm_internal.js',wasmBinaryPath:LIB+'vision_wasm_internal.wasm'};
    const make=delegate=>PoseLandmarker.createFromOptions(files,{baseOptions:{modelAssetPath:LIB+'pose_landmarker_lite.task',delegate},runningMode:'VIDEO',numPoses:1,minPoseDetectionConfidence:.4,minPosePresenceConfidence:.4,minTrackingConfidence:.4});
    try{this.model=await make('GPU');this.delegate='GPU'}catch(e){console.warn('GPU 몸 인식 실패, CPU로 바꿈',e);this.model=await make('CPU');this.delegate='CPU'}
  }
  reset(){const p=this.cal.profile,m=this.scan.profile;this.seen=0;this.lastT=-1;this.filter.reset();this.cal.reset();this.scan.reset();this.restoreTracking();if(p)this.cal.profile=p;if(p)this.scan.profile=m;this.guide=null;this.quality=null;this.unit=null;this.capture.reset();this.navGesture.reset();this.guideAdvance=false;this.captureAt=null;this.status=this.cal.profile?'기존 보정 사용 가능':this.upperOnly?'왼팔 전체를 화면 안에 넣어 주세요':'전신을 화면 안에 넣어 주세요';this.draw(null)}
  resetReplay(){this.capture.reset();this.replays={cal:[],throw:[],swing:[]};this.navGesture.reset();this.guideAdvance=false;this.captureAt=null}
  hasReplay(){return Object.values(this.replays).some(a=>a.length)}
  openReplay(kind){if(!this.hasReplay())return false;this.cancelGuide();const k=this.replays[kind]?.length?kind:['swing','throw','cal'].find(k=>this.replays[k]?.length);this.guide={kind:k,done:true,ok:true,replayOnly:true,data:{},finishAt:performance.now()};this.navGesture.reset();this.guideAdvance=false;return true}
  saveReplay(kind,attempt,ok){const clip=this.capture.finish(kind,attempt,ok);if(!clip)return;const old=this.replays[kind]||[];this.replays[kind]=ok?[...old.filter(c=>c.ok&&c.attempt!==attempt),clip].sort((a,b)=>a.attempt-b.attempt).slice(-3):[...old.filter(c=>c.ok),clip].slice(-4)}
  get paused(){return this.cal.active||this.scan.active||!!this.guide}
  beginCal(t=performance.now()){const previous=this.cal.profile,previousMotion=this.scan.profile;this.cal.start();this.calStartAt=this.upperOnly?t+5000:t;this.capture.reset();this.captureAt=null;this.replays.cal=[];this.navGesture.reset();this.guideAdvance=false;this.guide={kind:'cal',done:false,previous,previousMotion};}
  beginMotion(mode,t=performance.now()){if(!this.cal.profile)return false;this.scan.start(mode,t,5000);this.capture.reset();this.captureAt=this.scan.startAt;this.replays[mode]=[];this.navGesture.reset();this.guideAdvance=false;this.guide={kind:mode,done:false};return true}
  cancelGuide(){if(this.cal.active){const previous=this.guide?.previous;this.cal.reset();this.cal.profile=previous||null;this.scan.profile=this.guide?.previousMotion||this.scan.profile}this.scan.active=false;this.scan.frames=[];this.capture.reset();this.navGesture.reset();this.guideAdvance=false;this.guide=null}
  finishGuide(ok,data,t){if(this.guide){this.guide={...this.guide,done:true,ok,data,finishAt:t};this.navGesture.reset();this.guideAdvance=false;}}
  guideState(t=performance.now()){
    if(!this.guide)return null;
    const g=this.guide,q=this.quality||{visible:0,total:this.upperOnly?LEFT_KEYS.length:full.length,upper:false,all:false};
    if(g.done)return {...g,q,replays:this.replays[g.kind]||[],gesture:{armed:this.navGesture.armed,progress:this.navGesture.progress}};
    if(g.kind==='cal')return {...g,q,progress:this.cal.progress||0,frames:this.cal.frames.length,countdown:Math.ceil(Math.max(0,(this.calStartAt||0)-t)/1000)};
    const remain=Math.max(0,this.scan.startAt-t),record=Math.max(0,t-this.scan.startAt);
    return {...g,q,countdown:Math.ceil(remain/1000),progress:Math.min(1,record/(this.scan.duration||3200)),frames:this.scan.count||0,attempt:this.scan.attempt,total:this.scan.total,lastResult:this.scan.lastResult};
  }
  tick(now){
    const v=this.video;
    if(!this.model||v.readyState<2||!v.videoWidth||v.currentTime===this.lastT)return null;
    this.lastT=v.currentTime; const t=performance.now();let p;
    try {const r=this.model.detectForVideo(v,Math.max(now,(this.lastStamp??0)+.01));this.lastStamp=Math.max(now,(this.lastStamp??0)+.01);p=readPose(r.landmarks?.[0],r.worldLandmarks?.[0],v.videoWidth/v.videoHeight);}
    catch(e){this.status='몸 인식 일시 오류';this.seen=0;this.filter.reset();this.draw(null);return null}
    const elapsed=performance.now()-t;this.ms=this.ms==null?elapsed:this.ms*.85+elapsed*.15;
    const required=this.upperOnly?LEFT_KEYS:full;if(p&&this.upperOnly){p.leftOnly=true;p.core=required.every(k=>p.flat[k].v>=.4);p.all=p.core;p.upper=p.core;p.visible=required.filter(k=>p.flat[k].v>=.4).length;p.total=required.length;}
    this.quality=p?{visible:p.visible,total:p.total,upper:p.upper,all:p.all,core:p.core,missing:required.filter(k=>p.flat[k].v<.4)}:{visible:0,total:required.length,upper:false,all:false,core:false,missing:required};
    if(!p||!p.core){
      this.status=p?(this.upperOnly?'왼쪽 어깨와 팔을 보여 주세요':'양쪽 어깨가 보이게 서 주세요'):'몸을 찾는 중';
      this.draw(null);this.cal.update(null,t);this.captureIfCal(null,t);
      this.updateScan(null,t,0);if(this.guide?.done)this.navGesture.update(null,t);return null
    }
    p.time=t;p.rawSolid=p.solid;p.solid=this.filter.update(p.solid,t);this.seen=t;
    const profile=t<(this.calStartAt||0)?null:this.cal.update(p,t);this.captureIfCal(p,t,profile);
    const unit=projectedUnit(p,this.cal.profile,this.upperOnly?'left':false);
    if(unit){this.unit=this.unit==null||Math.abs(unit/this.unit-1)>.12?unit:this.unit+(unit-this.unit)*.75;p.flat.unit=this.unit;}
    else if(this.unit!=null&&p.core)p.flat.unit=this.unit;
    p.profile=this.cal.profile;this.draw(p);this.updateScan(p,t,p.flat.unit||0);
    if(profile){this.keepTracking();this.finishGuide(true,{...profile,frames:this.cal.sampleCount},t);}
    if(this.guide?.done&&this.guide.ok&&this.navGesture.update(p,t))this.guideAdvance=true;
    if(this.guide?.done)this.status=this.guide.ok?(this.guide.kind==='cal'?(this.upperOnly?'왼팔 보정 완료':'전신 보정 완료'):'동작 스캔 완료'):'동작 스캔 실패';
    else if(this.scan.active)this.status=t<this.scan.startAt?'준비하세요':'동작을 보여 주세요';
    else if(this.cal.active)this.status=t<(this.calStartAt||0)?'보정 준비 중':p.all?'정면에서 잠시 멈춰 주세요':this.upperOnly?'왼쪽 어깨부터 손목까지 화면에 넣어 주세요':'발끝과 손까지 화면에 넣어 주세요';
    else this.status=(p.all?(this.upperOnly?'왼팔 인식':'전신 인식'):p.upper?'상체 인식':'손과 어깨를 화면 안에')+' '+p.visible+'/'+p.total;
    p.profile=this.cal.profile;p.motion=this.scan.profile;p.calibrating=this.paused;return p;
  }
  captureIfCal(p,t,profile=null){
    if(this.guide?.kind!=='cal'||this.guide.done)return;
    const at=this.cal.started;
    if(at===null){this.capture.reset();this.captureAt=null;return}
    if(this.captureAt!==at){this.capture.reset();this.captureAt=at}
    if(p)this.capture.record(p,t,profile||this.cal.profile);
    if(profile)this.saveReplay('cal',1,true);
  }
  updateScan(p,t,width){
    if(!this.scan.active)return;
    const kind=this.scan.mode,at=this.scan.startAt,attempt=this.scan.attempt||1;
    if(this.captureAt!==at){this.capture.reset();this.captureAt=at}
    if(t>=at&&p)this.capture.record(p,t,this.cal.profile);
    const result=this.scan.update(p,t,width),next=this.scan.startAt!==at;
    if(result||next){this.saveReplay(kind,attempt,!!(result?.ok||(!result&&this.scan.lastResult?.ok)));this.captureAt=this.scan.startAt}
    if(result){if(result.ok)this.keepTracking();this.finishGuide(result.ok,result,t);}
  }
  draw(p){
    const b=this.bones,g=b.getContext('2d'),w=this.video.videoWidth||4,h=this.video.videoHeight||3;
    if(b.width!==w||b.height!==h){b.width=w;b.height=h}else g.clearRect(0,0,w,h);
    const o=this.handOverlay?.(),og=o?.getContext('2d'),ow=o?.width||0,oh=o?.height||0;
    if(og){og.setTransform(1,0,0,1,0,0);og.clearRect(0,0,ow,oh)}
    if(!p)return;
    renderLiveVolume(g,p,w,h);
    if(this.video.srcObject&&this.handShape()){
      drawBodyHands(g,p,q=>({x:q.x*w,y:q.y*h,z:q.z}));
      if(og&&!this.guide)drawBodyHands(og,p,q=>({x:(1-q.x)*ow,y:q.y*oh,z:q.z}),.62);
    }
  }
}
