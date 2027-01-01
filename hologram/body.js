// 웹캠 영상은 저장하거나 전송하지 않는다. 입력용 실측 관절과 표시용 보간 관절을 분리한다.
const LIB = new URL('./lib/hand/', import.meta.url).href;
export const IDX = { no:0, lx:7, rx:8, ls:11, rs:12, le:13, re:14, lw:15, rw:16, lh:23, rh:24, lk:25, rk:26, la:27, ra:28, lf:31, rf:32, lheel:29, rheel:30 };
const keys = Object.keys(IDX), core = ['ls','rs','lh','rh'], full = [...core,'no','le','re','lw','rw','lk','rk','la','ra'];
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
  const upper=['ls','rs','le','re','lw','rw'].every(k=>flat[k].v>=.4);
  const all=full.every(k=>flat[k].v>=.45);
  return {flat,solid,visible,total:full.length,upper,all,core:['ls','rs'].every(k=>flat[k].v>=.4),lm};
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
  constructor(){this.reset()}
  reset(){this.frames=[];this.profile=null;this.started=null;this.active=false}
  start(){this.reset();this.active=true}
  update(p,t){
    if(!this.active)return null;
    if(!p?.all){this.frames=[];this.started=null;return null;}
    this.started??=t;
    const f=p.flat,s=p.solid, width=Math.hypot(f.ls.x-f.rs.x,f.ls.y-f.rs.y), worldWidth=dist(s.ls,s.rs);
    if(width<.04||worldWidth<.1||worldWidth>.9){this.frames=[];this.started=null;return null}
    this.frames.push({width,worldWidth,torso:dist(s.ls,s.lh)+dist(s.rs,s.rh),head:Math.max(f.no.y-Math.min(f.la.y,f.ra.y),.01)});
    if(t-this.started<1500||this.frames.length<15)return null;
    const med=k=>median(this.frames.map(a=>a[k])), spread=median(this.frames.map(a=>Math.abs(a.width-med('width'))));
    if(spread>med('width')*.08){this.frames=[];this.started=null;return null;}
    this.profile={width:med('width'),worldWidth:med('worldWidth'),torso:med('torso')/2,head:med('head')};
    this.active=false;this.frames=[];return this.profile;
  }
}
// 한 동작씩 3초간 수집한다. 끊어진 프레임을 연결하지 않고 실제 손 이동량만 측정한다.
export class MotionScan {
  constructor(){this.reset()}
  reset(){this.active=false;this.mode=null;this.frames=[];this.profile={}}
  start(mode,t){this.active=true;this.mode=mode;this.startAt=t;this.frames=[]}
  update(p,t,width){
    if(!this.active)return null;
    const f=p?.flat;
    if(f&&p.core&&f.lw.v>=.4&&f.rw.v>=.4&&width> .04){
      const c=(f.ls.x+f.rs.x)/2,cy=(f.ls.y+f.rs.y)/2;
      this.frames.push({t,lx:(f.lw.x-c)/width,ly:(f.lw.y-cy)/width,rx:(f.rw.x-c)/width,ry:(f.rw.y-cy)/width})
    }
    if(t-this.startAt<3200)return null;
    this.active=false;const a=this.frames;this.frames=[];
    const speeds=[], xs=[];
    for(let i=2;i<a.length;i++){
      const x=a[i-2],y=a[i],dt=(y.t-x.t)/1000;if(dt<.028||dt>.20)continue;
      if(this.mode==='throw')speeds.push(Math.max(Math.hypot(y.lx-x.lx,y.ly-x.ly),Math.hypot(y.rx-x.rx,y.ry-x.ry))/dt);
      else {speeds.push(Math.abs((y.lx+y.rx-x.lx-x.rx)/2)/dt);xs.push((y.lx+y.rx)/2)}
    }
    if(a.length<35||speeds.length<20)return {ok:false};
    const ranked=speeds.sort((x,y)=>x-y), peak=ranked[Math.floor(ranked.length*.95)];
    if(peak<2)return {ok:false};
    const span=xs.length?Math.max(...xs)-Math.min(...xs):0;
    if(this.mode==='swing'&&span<.65)return {ok:false};
    // 개인별 편차는 제한된 범위만 반영하고 고정된 기본 임계값으로 되돌릴 수 있다.
    if(this.mode==='throw')this.profile.throwSpeed=clamp(peak*.58,2.8,5.6);
    else this.profile.swingSpan=clamp(span*.60,.70,1.25);
    return {ok:true,...this.profile};
  }
}
export class Body {
  constructor(video,bones){this.video=video;this.bones=bones;this.seen=0;this.filter=new PoseFilter();this.cal=new Calibration();this.scan=new MotionScan();this.status='전신을 화면 안에 넣어 주세요';this.lastT=-1}
  async open(){
    if(this.model)return;
    const {PoseLandmarker}=await import('./lib/hand/vision_bundle.mjs'),files={wasmLoaderPath:LIB+'vision_wasm_internal.js',wasmBinaryPath:LIB+'vision_wasm_internal.wasm'};
    const make=delegate=>PoseLandmarker.createFromOptions(files,{baseOptions:{modelAssetPath:LIB+'pose_landmarker_lite.task',delegate},runningMode:'VIDEO',numPoses:1,minPoseDetectionConfidence:.4,minPosePresenceConfidence:.4,minTrackingConfidence:.4});
    try{this.model=await make('GPU');this.delegate='GPU'}catch(e){console.warn('GPU 몸 인식 실패, CPU로 바꿈',e);this.model=await make('CPU');this.delegate='CPU'}
  }
  reset(){this.seen=0;this.lastT=-1;this.filter.reset();this.cal.reset();this.scan.reset();this.status='전신을 화면 안에 넣어 주세요';this.draw(null)}
  tick(now){
    const v=this.video;
    if(!this.model||v.readyState<2||!v.videoWidth||v.currentTime===this.lastT)return null;
    this.lastT=v.currentTime; const t=performance.now();let p;
    try {const r=this.model.detectForVideo(v,Math.max(now,(this.lastStamp??0)+.01));this.lastStamp=Math.max(now,(this.lastStamp??0)+.01);p=readPose(r.landmarks?.[0],r.worldLandmarks?.[0],v.videoWidth/v.videoHeight);}
    catch(e){this.status='몸 인식 일시 오류';this.seen=0;this.filter.reset();this.draw(null);return null}
    this.draw(p);const elapsed=performance.now()-t;this.ms=this.ms==null?elapsed:this.ms*.85+elapsed*.15;
    if(!p){this.status=this.cal.active?'전신이 보일 때까지 기다립니다':'몸을 찾는 중';this.cal.update(null,t);const done=this.scan.update(null,t,0);if(done)this.status='동작이 부족하거나 가려졌습니다. 다시 시도해 주세요';return null}
    if(!p.core){this.status='양쪽 어깨가 보이게 서 주세요';this.cal.update(null,t);const done=this.scan.update(null,t,0);if(done)this.status='동작이 부족하거나 가려졌습니다. 다시 시도해 주세요';return null}
    p.time=t;p.rawSolid=p.solid;p.solid=this.filter.update(p.solid,t);this.seen=t;
    const profile=this.cal.update(p,t); const scanned=this.scan.update(p,t,this.cal.profile?.width||Math.hypot(p.flat.ls.x-p.flat.rs.x,p.flat.ls.y-p.flat.rs.y)); if(scanned)this.scanNote=scanned.ok?'동작 보정 완료':'동작이 부족하거나 가려졌습니다. 다시 시도해 주세요'; if(scanned)this.status=this.scanNote; else if(this.scan.active)this.status='동작을 한 번 천천히 반복해 주세요'; else if(profile)this.status='전신 보정 완료';
    else if(this.cal.active)this.status=p.all?'정면에서 잠시 멈춰 주세요':'발끝과 손까지 화면에 넣어 주세요';
    else this.status=(p.all?'전신 인식':p.upper?'상체 인식 · 발끝까지 나오게':'손과 어깨를 화면 안에')+' '+p.visible+'/'+p.total;
    p.profile=this.cal.profile; p.motion=this.scan.profile;p.calibrating=this.cal.active||!!profile||this.scan.active||!!scanned; return p;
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
