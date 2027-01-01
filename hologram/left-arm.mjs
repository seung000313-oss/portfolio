// One-arm timing controls. Game phase disambiguates throwing from hitting;
// the native engine still owns animations, ball physics, and lower-body motion.
export const LEFT_KEYS=['ls','le','lw'];
const valid=(p,v=.4)=>p&&p.v>=v&&[p.x,p.y,p.z].every(Number.isFinite);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const vec=(a,b)=>[a.x-b.x,a.y-b.y,a.z-b.z];
const sub=(a,b)=>a.map((v,i)=>v-b[i]),mag=a=>Math.hypot(...a),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const median=a=>[...a].sort((a,b)=>a-b)[Math.floor(a.length/2)];
export function leftMeasure(p){
  const f=p?.flat||p,s=p?.rawSolid||p?.solid;
  if(!LEFT_KEYS.every(k=>valid(f?.[k])&&valid(s?.[k])))return null;
  const width=LEFT_KEYS.slice(1).reduce((n,k,i)=>n+Math.hypot(f[k].x-f[LEFT_KEYS[i]].x,f[k].y-f[LEFT_KEYS[i]].y),0);
  const worldWidth=mag(vec(s.le,s.ls))+mag(vec(s.lw,s.le));
  return width>=.035&&worldWidth>=.20&&worldWidth<=.9?{width,worldWidth}:null;
}
export function leftPose(p){
  const f=p?.flat||p,s=p?.rawSolid||p?.solid,m=leftMeasure(p);
  if(!m)return null;
  const scale=p?.profile?.worldWidth||m.worldWidth;
  // World coordinates are in meters, with shoulder as the moving origin.
  // Reject pathological bone estimates rather than extrapolate hidden limbs.
  if(!(scale>=.20&&scale<=.9)||m.worldWidth/scale<.55||m.worldWidth/scale>1.65)return null;
  const w=vec(s.lw,s.ls).map(n=>n/scale),e=vec(s.le,s.ls).map(n=>n/scale), fore=sub(w,e);
  const bend=dot(e,fore)/Math.max(.001,mag(e)*mag(fore));
  return {w,e,bend,space:'left-world-v1'};
}
const raised=q=>q.w[1]>-.28&&q.e[1]>-.43&&mag(q.w)>.12;
const batPose=q=>raised(q)&&q.w[1]<.8&&q.bend<.65;
export function safeLeftMotion(m){
  const o={};for(const [k,lo,hi] of [['throwSpeed',.95,4.2],['swingSpeed',.95,4.2],['swingSpan',.22,.75]])if(Number.isFinite(m?.[k])&&m[k]>=lo&&m[k]<=hi)o[k]=m[k];
  for(const k of ['throwCount','swingCount'])if(Number.isInteger(m?.[k])&&m[k]>=0&&m[k]<=3)o[k]=m[k];
  if(Array.isArray(m?.stance)&&m.stance.length===3&&m.stance.every(n=>Number.isFinite(n)&&Math.abs(n)<=1.5))o.stance=m.stance.slice();
  return o;
}
export class LeftArmScan{
  constructor(){this.reset()}
  reset(){this.active=false;this.mode=null;this.profile={};this.samples=[];this.frames=[];this.result=null;this.count=0;this.startAt=0;this.attempt=1;this.total=3;this.duration=2800;this.lastResult=null;}
  start(mode,t,countdown=5000){this.active=true;this.mode=mode;this.startAt=t+countdown;this.samples=[];this.frames=[];this.result=null;this.count=0;this.attempt=1;this.lastResult=null;}
  update(p,t){
    if(!this.active||t<this.startAt)return null;
    const q=leftPose(p);if(q)this.frames.push({...q,t});this.count=this.frames.length;
    if(t-this.startAt<this.duration)return null;
    const a=this.frames;this.frames=[];const speed=[];let span=0,stance=null,best=0;
    for(let i=1;i<a.length;i++){
      const u=a[i-1],v=a[i],dt=(v.t-u.t)/1000;if(dt<.015||dt>.18)continue;
      const d=sub(v.w,u.w),s=this.mode==='swing'?Math.hypot(d[0],d[2]):mag(d);
      if(this.mode==='swing'&&Math.abs(d[1])>s*1.6)continue;
      speed.push(s/dt);if(s/dt>best){best=s/dt;stance=u.w;}
      for(let j=i-1;j>=0&&v.t-a[j].t<=550;j--){if(a[j+1].t-a[j].t>180)break;const z=a[j],d0=sub(v.w,z.w);span=Math.max(span,this.mode==='swing'?Math.hypot(d0[0],d0[2]):mag(d0));}
    }
    const peak=median(speed.sort((a,b)=>b-a).slice(0,3));
    if(a.length<12||speed.length<8||!Number.isFinite(peak)||peak<1.1||span<.25){this.lastResult={ok:false,frames:a.length};this.startAt=t+5000;this.count=0;return null;}
    // Prefer a stable, bent preparation pose before the first burst over a
    // mid-swing frame; learned stance is only a readiness hint, not a lock.
    const firstBurst=a.findIndex((v,i)=>i>0&&v.t-a[i-1].t>0&&mag(sub(v.w,a[i-1].w))/((v.t-a[i-1].t)/1000)>1.1);
    const preparation=a.slice(0,firstBurst>0?firstBurst:a.length).filter(batPose).slice(-12);
    if(preparation.length)stance=[0,1,2].map(i=>median(preparation.map(v=>v.w[i])));
    this.samples.push({peak,span,stance,frames:a.length});this.lastResult={ok:true,frames:a.length};this.count=0;
    if(this.samples.length<this.total){this.attempt=this.samples.length+1;this.startAt=t+5000;return null;}
    this.active=false;const med=k=>median(this.samples.map(x=>x[k]));
    if(this.mode==='throw')this.profile={...this.profile,throwSpeed:clamp(med('peak')*.48,.95,4.2),throwCount:3};
    else {const st=this.samples.map(x=>x.stance).filter(Boolean);this.profile={...this.profile,swingSpeed:clamp(med('peak')*.50,.95,4.2),swingSpan:clamp(med('span')*.43,.22,.75),swingCount:3};if(st.length===3)this.profile.stance=[0,1,2].map(i=>median(st.map(v=>v[i])));}
    return this.result={ok:true,frames:this.samples.reduce((s,x)=>s+x.frames,0),attempts:3,...this.profile};
  }
}
export class LeftArmTiming{
  constructor(){this.reset()}
  reset(){this.prev=null;this.path=[];this.primedAt=null;this.prepSince=null;this.readySince=null;this.last=null;this.rest=0;this.progress=0;this.ready=false;this.speed=0;}
  update(p,phase,now,m={}){
    if(this.last!==null&&(now<=this.last||now-this.last>220))this.reset();this.last=now;
    const q=leftPose(p);if(!q){this.prev=null;this.path=[];this.primedAt=null;this.prepSince=null;this.readySince=null;this.progress=0;this.ready=false;return null;}
    const old=this.prev;this.prev={...q,t:now};
    if(phase==='bat-ready'){
      const trained=m.stance&&mag(sub(q.w,m.stance))<.20&&raised(q);
      const steady=!old||mag(sub(q.w,old.w))<.08;
      if(steady&&(batPose(q)||trained)){this.readySince??=now;this.progress=clamp((now-this.readySince)/350,0,1);if(this.progress===1)return{kind:'ready',at:now};}
      else {this.readySince=null;this.progress=0;}
      return null;
    }
    if(phase==='pitch'){
      const wasPrimed=this.primedAt!==null&&now-this.primedAt<1500;
      if(raised(q)){this.prepSince??=now;if(now-this.prepSince>=120)this.primedAt=now;}else this.prepSince=null;
      this.ready=this.primedAt!==null&&now-this.primedAt<1500;
      if(!old||!wasPrimed||now<this.rest||now-old.t<12||now-old.t>180)return null;
      const d=sub(q.w,old.w),dt=(now-old.t)/1000;this.speed=mag(d)/dt;
      const forward=d[2]<-.035,across=d[0]>.04,down=d[1]<-.04&&q.w[1]<.15;
      if(this.speed<(m.throwSpeed||1.4)||mag(d)<.034||!(forward||across||down))return null;
      // Require a real forearm/upper arm motion, reject impossible bone jumps.
      if(mag(q.w)>1.5||mag(sub(q.w,q.e))<.08)return null;
      this.rest=now+1000;this.primedAt=null;this.prepSince=null;this.ready=false;return{kind:'pitch',at:now-dt*500,speed:this.speed};
    }
    if(phase==='swing'){
      if(old&&now-old.t>180)this.path=[];
      this.path.push({...q,t:now});while(now-this.path[0].t>320)this.path.shift();
      if(this.path.length<2||now<this.rest)return null;
      const hit=this.path.slice(0,-1).map(a=>({a,d:sub(q.w,a.w),dt:(now-a.t)/1000})).find(v=>{
        const span=Math.hypot(v.d[0],v.d[2]);return v.dt>=.025&&v.dt<=.32&&raised(v.a)&&span>=(m.swingSpan||.30)&&span>Math.abs(v.d[1])*.85&&span/v.dt>=(m.swingSpeed||1.25);
      });
      if(!hit)return null;
      this.speed=Math.hypot(hit.d[0],hit.d[2])/hit.dt;this.rest=now+900;this.path=[];return{kind:'swing',at:hit.a.t+(now-hit.a.t)*.6,speed:this.speed};
    }
    return null;
  }
}
// Completed calibration stage: lower arm, then stretch left arm sideways for 1s.
export class LeftArmAdvance{
  constructor(){this.reset()}
  reset(){this.armed=false;this.neutralAt=null;this.holdAt=null;this.last=null;this.latched=false;this.progress=0}
  update(p,now){
    const q=leftPose(p);if(!q||!Number.isFinite(now)||this.last!==null&&(now<=this.last||now-this.last>220)){this.neutralAt=null;this.holdAt=null;this.progress=0;this.last=now;return false;}
    this.last=now;if(this.latched)return false;
    if(!this.armed){this.neutralAt=q.w[1]<-.35?(this.neutralAt??now):null;if(this.neutralAt!==null&&now-this.neutralAt>=350)this.armed=true;return false;}
    const stretch=Math.abs(q.w[0])>.62&&Math.abs(q.w[1])<.27&&q.bend>.45;
    if(!stretch){this.holdAt=null;this.progress=0;return false;}
    this.holdAt??=now;this.progress=clamp((now-this.holdAt)/1000,0,1);if(this.progress<1)return false;this.latched=true;return true;
  }
}
