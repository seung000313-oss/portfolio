import {UPPER_KEYS,UpperScan,safeUpperMotion} from './upper-timing.mjs';
// 웹캠 영상은 저장하거나 전송하지 않는다. 입력용 실측 관절과 표시용 보간 관절을 분리한다.
const LIB = new URL('./lib/hand/', import.meta.url).href;
export const IDX = { no:0, lx:7, rx:8, ls:11, rs:12, le:13, re:14, lw:15, rw:16, lh:23, rh:24, lk:25, rk:26, la:27, ra:28, lf:31, rf:32, lheel:29, rheel:30 };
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
    if(!p||(this.upper?!UPPER_KEYS.every(k=>p.flat[k]?.v>=.40):!p.all)){this.frames=[];this.started=null;this.progress=0;this.message=this.upper?'어깨와 양팔이 보여야 합니다':'전신이 보여야 합니다';return null;}
    this.started??=t;
    const f=p.flat,s=p.rawSolid||p.solid, width=Math.hypot(f.ls.x-f.rs.x,f.ls.y-f.rs.y), worldWidth=dist(s.ls,s.rs);
    if(width<.04||worldWidth<.1||worldWidth>.9){this.frames=[];this.started=null;this.progress=0;return null}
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
const trackingStore=()=>{try{return globalThis.localStorage}catch{return null}};
export class Body {
  constructor(video,bones){this.upperOnly=false;this.video=video;this.bones=bones;this.seen=0;this.filter=new PoseFilter();this.cal=new Calibration();this.scan=new MotionScan();this.status='전신을 화면 안에 넣어 주세요';this.lastT=-1;this.guide=null;this.quality=null;this.unit=null;this.restoreTracking()}
  setMode(upper){if(this.upperOnly===upper)return;this.cancelGuide();this.upperOnly=upper;this.cal=new Calibration(upper);this.scan=upper?new UpperScan():new MotionScan();this.restoreTracking();this.filter.reset();this.unit=null;}
  restoreTracking(){const v=(this.upperOnly?loadUpper:loadTracking)(trackingStore());this.cal.profile=v.profile;this.scan.profile=v.motion}
  keepTracking(){(this.upperOnly?saveUpper:saveTracking)(trackingStore(),this.cal.profile,this.scan.profile)}
  async open(){
    if(this.model)return;
    const {PoseLandmarker}=await import('./lib/hand/vision_bundle.mjs'),files={wasmLoaderPath:LIB+'vision_wasm_internal.js',wasmBinaryPath:LIB+'vision_wasm_internal.wasm'};
    const make=delegate=>PoseLandmarker.createFromOptions(files,{baseOptions:{modelAssetPath:LIB+'pose_landmarker_lite.task',delegate},runningMode:'VIDEO',numPoses:1,minPoseDetectionConfidence:.4,minPosePresenceConfidence:.4,minTrackingConfidence:.4});
    try{this.model=await make('GPU');this.delegate='GPU'}catch(e){console.warn('GPU 몸 인식 실패, CPU로 바꿈',e);this.model=await make('CPU');this.delegate='CPU'}
  }
  reset(){const p=this.cal.profile,m=this.scan.profile;this.seen=0;this.lastT=-1;this.filter.reset();this.cal.reset();this.scan.reset();this.restoreTracking();if(p)this.cal.profile=p;if(p)this.scan.profile=m;this.guide=null;this.quality=null;this.unit=null;this.status=this.cal.profile?'기존 보정 사용 가능':this.upperOnly?'어깨와 손을 화면 안에 넣어 주세요':'전신을 화면 안에 넣어 주세요';this.draw(null)}
  get paused(){return this.cal.active||this.scan.active||!!this.guide}
  beginCal(){const previous=this.cal.profile,previousMotion=this.scan.profile;this.cal.start();this.guide={kind:'cal',done:false,previous,previousMotion};}
  beginMotion(mode,t=performance.now()){if(!this.cal.profile)return false;this.scan.start(mode,t,3000);this.guide={kind:mode,done:false};return true}
  cancelGuide(){if(this.cal.active){const previous=this.guide?.previous;this.cal.reset();this.cal.profile=previous||null;this.scan.profile=this.guide?.previousMotion||this.scan.profile}this.scan.active=false;this.scan.frames=[];this.guide=null}
  finishGuide(ok,data,t){if(this.guide){this.guide={...this.guide,done:true,ok,data,finishAt:t};}}
  guideState(t=performance.now()){
    if(!this.guide)return null;
    const g=this.guide,q=this.quality||{visible:0,total:this.upperOnly?UPPER_KEYS.length:full.length,upper:false,all:false};
    if(g.done)return {...g,q};
    if(g.kind==='cal')return {...g,q,progress:this.cal.progress||0,frames:this.cal.frames.length};
    const remain=Math.max(0,this.scan.startAt-t),record=Math.max(0,t-this.scan.startAt);
    return {...g,q,countdown:Math.ceil(remain/1000),progress:Math.min(1,record/(this.scan.duration||3200)),frames:this.scan.count||0,attempt:this.scan.attempt,total:this.scan.total,lastResult:this.scan.lastResult};
  }
  tick(now){
    const v=this.video;
    if(!this.model||v.readyState<2||!v.videoWidth||v.currentTime===this.lastT)return null;
    this.lastT=v.currentTime; const t=performance.now();let p;
    try {const r=this.model.detectForVideo(v,Math.max(now,(this.lastStamp??0)+.01));this.lastStamp=Math.max(now,(this.lastStamp??0)+.01);p=readPose(r.landmarks?.[0],r.worldLandmarks?.[0],v.videoWidth/v.videoHeight);}
    catch(e){this.status='몸 인식 일시 오류';this.seen=0;this.filter.reset();this.draw(null);return null}
    this.draw(p);const elapsed=performance.now()-t;this.ms=this.ms==null?elapsed:this.ms*.85+elapsed*.15;
    const required=this.upperOnly?UPPER_KEYS:full;if(p&&this.upperOnly){p.core=['ls','rs'].every(k=>p.flat[k].v>=.34);p.all=required.every(k=>p.flat[k].v>=.4);p.visible=required.filter(k=>p.flat[k].v>=.4).length;p.total=required.length;}
    this.quality=p?{visible:p.visible,total:p.total,upper:p.upper,all:p.all,core:p.core,missing:required.filter(k=>p.flat[k].v<.4)}:{visible:0,total:required.length,upper:false,all:false,core:false,missing:required};
    if(!p||!p.core){
      this.status=p?'양쪽 어깨가 보이게 서 주세요':'몸을 찾는 중';
      this.cal.update(null,t);const done=this.scan.update(null,t,0);if(done)this.finishGuide(false,done,t);return null
    }
    p.time=t;p.rawSolid=p.solid;p.solid=this.filter.update(p.solid,t);this.seen=t;
    const profile=this.cal.update(p,t);
    const unit=projectedUnit(p,this.cal.profile,this.upperOnly);
    if(unit){this.unit=this.unit==null||Math.abs(unit/this.unit-1)>.12?unit:this.unit+(unit-this.unit)*.75;p.flat.unit=this.unit;}
    else if(this.unit!=null&&p.core)p.flat.unit=this.unit;
    p.profile=this.cal.profile;const scanned=this.scan.update(p,t,p.flat.unit||0);
    if(profile){this.keepTracking();this.finishGuide(true,{...profile,frames:this.cal.sampleCount},t);}
    if(scanned){if(scanned.ok)this.keepTracking();this.finishGuide(scanned.ok,scanned,t);}
    if(this.guide?.done)this.status=this.guide.ok?(this.guide.kind==='cal'?(this.upperOnly?'상체 보정 완료':'전신 보정 완료'):'동작 스캔 완료'):'동작 스캔 실패';
    else if(this.scan.active)this.status=t<this.scan.startAt?'준비하세요':'동작을 보여 주세요';
    else if(this.cal.active)this.status=p.all?'정면에서 잠시 멈춰 주세요':this.upperOnly?'어깨부터 손끝까지 화면에 넣어 주세요':'발끝과 손까지 화면에 넣어 주세요';
    else this.status=(p.all?(this.upperOnly?'상체 인식':'전신 인식'):p.upper?'상체 인식':'손과 어깨를 화면 안에')+' '+p.visible+'/'+p.total;
    p.profile=this.cal.profile;p.motion=this.scan.profile;p.calibrating=this.paused;return p;
  }
  draw(p){
    const b=this.bones,g=b.getContext('2d'),w=this.video.videoWidth||4,h=this.video.videoHeight||3;
    if(b.width!==w||b.height!==h){b.width=w;b.height=h}else g.clearRect(0,0,w,h);
    if(!p)return;
    g.lineWidth=Math.max(2,w/220);g.lineCap='round';
    for(const [a,c] of links){if(Math.min(p.flat[a].v,p.flat[c].v)<.35)continue;const x=p.lm[IDX[a]],y=p.lm[IDX[c]];g.strokeStyle='#7fe6ff';g.beginPath();g.moveTo(x.x*w,x.y*h);g.lineTo(y.x*w,y.y*h);g.stroke()}
    for(const k of keys){if(p.flat[k].v<.35)continue;const q=p.lm[IDX[k]];g.fillStyle=p.flat[k].v>=.65?'#90ffbf':'#ffd27a';g.beginPath();g.arc(q.x*w,q.y*h,Math.max(2,w/200),0,Math.PI*2);g.fill()}
  }
}
