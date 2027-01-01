// Local body landmarks are reduced to bounded, body-relative joint positions.
// No image, media stream, personal calibration, or storage is sent across the bridge.
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const len=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);
const mid=(a,b)=>({x:(a.x+b.x)/2,y:(a.y+b.y)/2,z:(a.z+b.z)/2});
const keys=['no','ls','rs','le','re','lw','rw','lh','rh','lk','rk','la','ra','lf','rf'];
const good=(p,v=.42)=>p&&p.v>=v&&[p.x,p.y,p.z].every(Number.isFinite);
const vector=p=>[-p.x,p.y,-p.z];
const axis=(a,b)=>Math.atan2(-(a.z-b.z),-(a.x-b.x));
export class LivePose {
  constructor(){this.reset()}
  reset(){this.floor=null;this.anchor=null;this.prev=null;this.role=null;this.last=0;}
  update(p,role,hand,now){
    if(!p?.core||!p.profile?.worldWidth||!p.solid)return null;
    if(role!==this.role||now-this.last>300){this.reset();this.role=role}
    this.last=now;
    const s=p.solid,f=p.flat,scale=clamp(.26/p.profile.worldWidth,.32,1.5),shoulders=mid(s.ls,s.rs);
    // The current absolute depth in a webcam feed is not reliable. Use the
    // calibrated shoulder width and relative body geometry instead.
    const pelvis=good(s.lh)&&good(s.rh)?mid(s.lh,s.rh):{x:shoulders.x,y:shoulders.y-(p.profile.torso||.47),z:shoulders.z};
    const legs=['lh','rh','lk','rk','la','ra'].every(k=>good(s[k])&&good(f[k]));
    const ground=legs?Math.min(s.la.y,s.ra.y):null;
    if(legs){
      this.floor=ground-pelvis.y;
      // Support foot midpoint is the anchor for transfer of weight; preserve
      // the original home-plate/mound position instead of moving with camera.
      this.anchor=mid(s.la,s.ra);
    }
    const baseY=clamp(-((this.floor??-.79)*scale)+.057,.26,.64);
    const anchor=legs?this.anchor:pelvis;
    const out={role,hand:hand==='L'?'L':'R',legs,points:{},yaw:axis(s.ls,s.rs)};
    for(const k of keys){
      const q=s[k];if(!good(q)||!good(f[k]))continue;
      const v=vector({x:q.x-anchor.x,y:q.y-pelvis.y,z:q.z-anchor.z});
      out.points[k]=[clamp(v[0]*scale,-.88,.88),clamp(v[1]*scale+baseY,.025,1.12),clamp(v[2]*scale,-.95,.95)];
    }
    if(!out.points.ls||!out.points.rs)return null;
    if(!out.points.lh||!out.points.rh){
      out.points.lh=[.09,baseY,0];out.points.rh=[-.09,baseY,0];
    }
    return out;
  }
}
// Require a stable two-handed, elevated, bent-arm stance. Camera scale is
// expressed in calibrated shoulder widths; nodding alone cannot start a pitch.
export class BatReady {
  constructor(){this.reset()}
  reset(){this.since=null;this.prev=null;this.last=null;this.progress=0;}
  update(f,now,span=.95){
    const u=f?.unit,ks=['ls','rs','le','re','lw','rw'];
    if(!Number.isFinite(u)||u<=.02||!ks.every(k=>good(f[k],.48))){this.reset();return false}
    if(this.last!==null&&(now-this.last>200||now<this.last))this.reset();
    const c=mid(f.ls,f.rs),w=mid(f.lw,f.rw),v=[(w.x-c.x)/u,(w.y-c.y)/u];
    const sep=Math.hypot(f.lw.x-f.rw.x,f.lw.y-f.rw.y,(f.lw.z-f.rw.z)*.45)/u;
    const bend= ['l','r'].every(k=>{const a=f[k+'s'],b=f[k+'e'],d=f[k+'w'];const x=[a.x-b.x,a.y-b.y],y=[d.x-b.x,d.y-b.y],dot=x[0]*y[0]+x[1]*y[1];return dot/(Math.hypot(...x)*Math.hypot(...y)||1)>-.88;});
    const shoulder=Math.abs(v[0])>clamp(span*.31,.23,.40), raised=v[1]>-.50&&v[1]<1.2;
    const steady=this.prev===null||Math.hypot(v[0]-this.prev[0],v[1]-this.prev[1])<.11;
    this.prev=v;this.last=now;
    if(!(shoulder&&raised&&sep<.72&&bend&&steady)){this.since=null;this.progress=0;return false}
    this.since??=now;this.progress=clamp((now-this.since)/500,0,1);
    return this.progress===1;
  }
}
// Arm motion is evaluated in calibrated shoulder-width units, with relative
// world depth and screen-plane motion so turning toward the camera is valid.
export class LiveThrow {
  constructor(){this.reset()}
  reset(){this.arm={l:null,r:null};this.rest=0;this.ready=false;this.main=null;}
  update(f,now,threshold=4.2,hand='R'){
    const u=f?.unit,k=hand==='L'?'l':'r',w=f?.[k+'w'],s=f?.[k+'s'],e=f?.[k+'e'];
    if(!(u>.02)||![w,s,e].every(p=>good(p,.45))){this.arm[k]=null;this.ready=false;return null}
    const out=k==='r'?1:-1,q=[(w.x-s.x)/u*out,(w.y-s.y)/u,(w.z-s.z)/.36],old=this.arm[k];
    if(!old||now-old.t>200||now<=old.t){this.arm[k]={t:now,q,primed:q[1]>.22||q[0]>.75||q[2]>.32};return null}
    const dt=(now-old.t)/1000,v=q.map((x,i)=>(x-old.q[i])/dt),speed=Math.hypot(v[0],v[1],v[2]*.9);
    const raised=q[1]>.22||q[0]>.75||q[2]>.32;
    const primed=old.primed||raised,forward=v[2]<-2.2,down=v[1]<-1.3,across=v[0]<-2.3;
    this.arm[k]={t:now,q,primed};
    this.ready=primed;this.main=k;
    if(now<this.rest||!old.primed||speed<clamp(threshold*.84,2.5,5.4)||!(forward||across&&down||across&&q[1]<.45))return null;
    const deg=Math.atan2(old.q[1],Math.abs(old.q[0])||.01)*180/Math.PI;
    const slot=deg>=50?'over':deg>=20?'three':deg>=-20?'side':'under';
    this.rest=now+1200;this.arm[k]={t:now,q,primed:false};this.ready=false;
    return {arm:k,slot,deg,speed,at:now};
  }
}
export class LiveSwing{
  constructor(){this.reset()}
  reset(){this.path=[];this.rest=0;}
  update(f,now,span=.95){
    const u=f?.unit;if(!(u>.02)||!['ls','rs','lw','rw'].every(k=>good(f[k],.42))){this.path=[];return null}
    const c=mid(f.ls,f.rs),w=mid(f.lw,f.rw),q={x:(w.x-c.x)/u,y:(w.y-c.y)/u,z:(w.z-c.z)/.36,t:now};
    if(this.path.length&&now-this.path.at(-1).t>200)this.path=[];
    this.path.push(q);while(now-this.path[0].t>350)this.path.shift();
    if(now<this.rest||this.path.length<3)return null;
    const a=this.path.reduce((m,k)=>Math.hypot(q.x-k.x,q.z-k.z) > Math.hypot(q.x-m.x,q.z-m.z)?k:m),dx=q.x-a.x,dz=q.z-a.z,dy=q.y-a.y,d=Math.hypot(dx,dz);
    if(d<clamp(span*.78,.63,1.12)||d<Math.abs(dy)*1.1||d/Math.max((q.t-a.t)/1000,.03)<2.6)return null;
    // Motion crosses the plate-facing half of the body, not merely raised hands.
    if(Math.abs(a.x)<.23&&Math.abs(a.z)<.3)return null;
    this.rest=now+900;this.path=[];return {at:(a.t+q.t)/2,dir:Math.sign(dx),speed:d/Math.max((q.t-a.t)/1000,.03),elevation:Math.atan2(dy,d),height:q.y};
  }
}
