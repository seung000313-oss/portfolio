// Upper-body-only timing recognizer. Numeric profiles stay in the browser;
// actual player animation, lower body and game physics stay in the native engine.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const median=a=>[...a].sort((a,b)=>a-b)[Math.floor(a.length/2)];
const valid=(p,v=.34)=>p&&p.v>=v&&[p.x,p.y,p.z].every(Number.isFinite);
const diff=(a,b)=>a.map((v,i)=>v-b[i]), mag=a=>Math.hypot(...a);
export const UPPER_KEYS=['ls','rs','le','re','lw','rw'];
export function upperPose(p,width=(p?.flat||p)?.unit,world=.36){
  const f=p?.flat||p,solid=p?.rawSolid||p?.solid;
  if(!(width>.025)||!valid(f?.ls)||!valid(f?.rs))return null;
  const c=[(f.ls.x+f.rs.x)/2,(f.ls.y+f.rs.y)/2,(f.ls.z+f.rs.z)/2];
  const useWorld=!!(solid?.lw||solid?.rw)&&valid(solid?.ls)&&valid(solid?.rs)&&Math.hypot(solid.ls.x-solid.rs.x,solid.ls.y-solid.rs.y,solid.ls.z-solid.rs.z)>.08;
  const wc=useWorld?[(solid.ls.x+solid.rs.x)*.5,(solid.ls.y+solid.rs.y)*.5,(solid.ls.z+solid.rs.z)*.5]:null;
  const pt=k=>{const p=f[k],s=solid?.[k];if(!valid(p))return null;
    if(useWorld){if(!valid(s))return null;const w=Math.max(.18,world);return [(s.x-wc[0])/w,(s.y-wc[1])/w,(s.z-wc[2])/w*.75]}
    return [(p.x-c[0])/width,(p.y-c[1])/width,(p.z-c[2])/Math.max(.18,world)*.75];
  };
  return {l:pt('lw'),r:pt('rw'),le:pt('le'),re:pt('re'),space:useWorld?'world-v2':'screen-v1'};
}
const midpoint=(l,r)=>l.map((v,i)=>(v+r[i])/2);
const ranges={throwSpeed:[1.6,5.6],swingSpeed:[1.5,5.6],swingSpan:[.35,1.25]};
export function safeUpperMotion(m){
  const o={};for(const [k,[lo,hi]] of Object.entries(ranges))if(Number.isFinite(m?.[k])&&m[k]>=lo&&m[k]<=hi)o[k]=m[k];
  if(['l','r'].includes(m?.throwHand))o.throwHand=m.throwHand;
  for(const k of ['throwCount','swingCount'])if(Number.isInteger(m?.[k])&&m[k]>=0&&m[k]<=3)o[k]=m[k];
  if(['world-v2','screen-v1'].includes(m?.stanceSpace))o.stanceSpace=m.stanceSpace;
  if(Array.isArray(m?.stance)&&m.stance.length===3&&m.stance.every(n=>Number.isFinite(n)&&Math.abs(n)<=3))o.stance=m.stance.slice();
  return o;
}
// Each attempt is independent; aborts and failed samples never replace saved data.
export class UpperScan{
  constructor(){this.reset()}
  reset(){this.active=false;this.mode=null;this.profile={};this.samples=[];this.frames=[];this.result=null;this.count=0;this.startAt=0;this.attempt=1;this.total=3;this.duration=2800;this.lastResult=null;}
  start(mode,t,countdown=5000){this.active=true;this.mode=mode;this.startAt=t+countdown;this.samples=[];this.frames=[];this.result=null;this.count=0;this.attempt=1;this.lastResult=null;}
  update(p,t,width){
    if(!this.active||t<this.startAt)return null;
    const q=upperPose(p,width,p?.profile?.worldWidth||.36);
    if(q&&(this.mode==='throw'?(q.l||q.r):q.l&&q.r))this.frames.push({...q,t});
    this.count=this.frames.length;
    if(t-this.startAt<this.duration)return null;
    const a=this.frames;this.frames=[];const candidates=[];
    for(const k of this.mode==='throw'?['l','r']:['both']){
      const positions=a.map(x=>({t:x.t,q:k==='both'?(x.l&&x.r?midpoint(x.l,x.r):null):x[k]}));
      let peak=0,span=0,best=null,stance=null;const velocities=[];
      for(let i=1;i<positions.length;i++){
        const u=positions[i-1],v=positions[i],dt=(v.t-u.t)/1000;if(!u.q||!v.q||dt<.015||dt>.18)continue;
        const d=diff(v.q,u.q),s=k==='both'?Math.hypot(d[0],d[2]):mag(d);
        if(k==='both'&&Math.abs(d[1])>s*1.6)continue;
        velocities.push(s/dt);if(s/dt>peak){peak=s/dt;best=i;stance=u.q;}
        for(let j=i-1;j>=0&&v.t-positions[j].t<=600;j--){const z=positions[j];if(!z.q)continue;const d0=diff(v.q,z.q);span=Math.max(span,k==='both'?Math.hypot(d0[0],d0[2]):mag(d0))}
      }
      if(velocities.length>=8&&best!==null){const top=velocities.sort((a,b)=>b-a).slice(0,Math.min(3,velocities.length));candidates.push({hand:k,peak:median(top),span,stance,space:a.find(x=>x.space)?.space||'screen-v1',frames:a.length});}
    }
    const best=candidates.sort((a,b)=>b.peak*b.span-a.peak*a.span)[0];
    if(!best||a.length<12||best.peak<1.6||best.span<(this.mode==='swing'?.45:.38)){
      this.lastResult={ok:false,frames:a.length};this.startAt=t+5000;this.count=0;return null;
    }
    this.samples.push(best);this.lastResult={ok:true,frames:a.length};this.count=0;
    if(this.samples.length<this.total){this.attempt=this.samples.length+1;this.startAt=t+5000;return null;}
    this.active=false;const avg=k=>median(this.samples.map(x=>x[k]));
    if(this.mode==='throw'){
      const hands=this.samples.map(x=>x.hand);this.profile={...this.profile,throwSpeed:clamp(avg('peak')*.48,1.6,5.6),throwHand:hands.filter(h=>h==='r').length>=2?'r':'l',throwCount:3};
    }else{
      const st=this.samples.map(x=>x.stance).filter(Boolean);
      this.profile={...this.profile,swingSpeed:clamp(avg('peak')*.50,1.5,5.6),swingSpan:clamp(avg('span')*.43,.35,1.25),swingCount:3};
      if(st.length===3){this.profile.stance=[0,1,2].map(i=>median(st.map(s=>s[i])));this.profile.stanceSpace=this.samples.every(x=>x.space==='world-v2')?'world-v2':'screen-v1';}
    }
    return this.result={ok:true,frames:this.samples.reduce((s,x)=>s+x.frames,0),attempts:3,...this.profile};
  }
}
// Ball release/swing timing: require a preparation and a directional burst;
// maintain independent history per wrist so single-frame occlusion doesn't jump.
export class UpperTiming{
  constructor(){this.reset()}
  reset(){this.prev={};this.path=[];this.primed={};this.readySince=null;this.last=0;this.rest=0;this.progress=0;this.ready=false;this.speed=0;this.grip=null;this.offset=null;}
  update(p,phase,now,m={},hand='R'){
    if(this.last&&now-this.last>220)this.reset();this.last=now;
    const q=upperPose(p,p?.flat?.unit,p?.profile?.worldWidth||.36);
    if(!q){this.readySince=null;this.progress=0;this.prev={};this.path=[];this.primed={};return null;}
    if(phase==='bat-ready'){
      const both=q.l&&q.r,c=both?midpoint(q.l,q.r):null,sep=both?mag(diff(q.l,q.r)):99;
      const trained=m.stance&&c&&mag(diff(c,m.stance))<.65;
      const anatomical=c&&Math.hypot(c[0],c[2])>.25&&c[1]>-.68&&c[1]<1.5;
      const steady=c&&(!this.grip||mag(diff(c,this.grip))<.16);
      this.grip=c;
      if(c&&sep<.85&&steady&&(trained||anatomical)){this.readySince??=now;this.progress=clamp((now-this.readySince)/350,0,1);if(this.progress===1)return {kind:'ready',at:now}}
      else{this.readySince=null;this.progress=0;}
      return null;
    }
    if(phase==='pitch'){
      const k=m.throwHand||(hand==='L'?'l':'r'),w=q[k],e=q[k+'e'],out=k==='r'?1:-1;
      if(!w){if(this.prev[k]&&now-this.prev[k].at>180){delete this.prev[k];delete this.primed[k];}return null;}
      const old=this.prev[k];this.prev[k]={at:now,q:w};
      const lifted=w[1]>-.23||(w[0]*out)>.77||w[2]>.27;
      const wasPrimed=Number.isFinite(this.primed[k])&&now-this.primed[k]<1500;
      if(lifted)this.primed[k]=now;
      this.ready=Number.isFinite(this.primed[k])&&now-this.primed[k]<1500;
      if(!old||now<=old.at||now-old.at>180||now<this.rest||!wasPrimed)return null;
      const d=diff(w,old.q),dt=(now-old.at)/1000;if(dt<.012)return null;
      this.speed=mag(d)/dt;
      const into=d[0]*out<-.075,down=d[1]<-.06,forward=d[2]<-.07;
      // Fast arm extension, not upward preparation or idle body translation.
      if(this.speed<(m.throwSpeed||2.25)||!(forward||into||down&&w[1]<.25)||mag(d)<.065)return null;
      if(e&&mag(diff(w,e))<.12)return null;
      this.rest=now+1000;this.primed={};this.ready=false;return {kind:'pitch',at:now-dt*500,speed:this.speed};
    }
    if(phase==='swing'){
      // Estimate the two-hand grip even when one hand is briefly hidden.
      let grip=null;
      if(q.l&&q.r){this.offset=diff(q.l,q.r);grip=midpoint(q.l,q.r);}
      else if(this.offset&&this.path.length&&(q.l||q.r)){const k=q.l?'l':'r';grip=q[k].map((v,i)=>v+(k==='l'?-1:1)*this.offset[i]*.5);}
      if(!grip){this.path=[];return null;}
      const old=this.path.at(-1);if(old&&now-old.t>180)this.path=[];
      this.path.push({q:grip,t:now});while(now-this.path[0].t>320)this.path.shift();
      if(this.path.length<2||now<this.rest)return null;
      const candidates=this.path.slice(0,-1).map(a=>({a,d:diff(grip,a.q),dt:(now-a.t)/1000})).filter(v=>v.dt>=.025&&v.dt<=.32);
      const hit=candidates.find(v=>{const span=Math.hypot(v.d[0],v.d[2]);return span>=(m.swingSpan||.52)&&span>Math.abs(v.d[1])*.85&&span/v.dt>=(m.swingSpeed||2.0)&&Math.hypot(v.a.q[0],v.a.q[2])>.18;});
      if(!hit)return null;
      this.speed=Math.hypot(hit.d[0],hit.d[2])/hit.dt;this.rest=now+900;this.path=[];return {kind:'swing',at:hit.a.t+(now-hit.a.t)*.6,speed:this.speed};
    }
    return null;
  }
}
