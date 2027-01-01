// Session-only pose replay. Store body-relative numeric landmarks, never frames,
// pictures, audio, calibration records, or absolute camera locations.
import {drawPartialHand} from './hand-shape.mjs';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const PKEYS=['no','ls','rs','le','re','lw','rw','lh','rh','lk','rk','la','ra','lf','rf','lpinky','rpinky','lindex','rindex','lthumb','rthumb'];
const links=[['ls','le',.115],['le','lw',.083],['rs','re',.115],['re','rw',.083],['lh','lk',.155],['lk','la',.1],['rh','rk',.155],['rk','ra',.1],['la','lf',.09],['ra','rf',.09]];
const valid=(p,v=.4)=>p&&p.v>=v&&[p.x,p.y,p.z].every(Number.isFinite);
const mid=(a,b)=>a.map((v,i)=>(v+b[i])*.5);
const sub=(a,b)=>a.map((v,i)=>v-b[i]), add=(a,b)=>a.map((v,i)=>v+b[i]),mul=(a,k)=>a.map(v=>v*k);
const norm=a=>Math.hypot(...a),unit=(v,f)=>norm(v)>.0001?mul(v,1/norm(v)):f;
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
export function snapshotPose(p,profile){
  const f=p?.flat,s=p?.rawSolid||p?.solid;
  if(p?.leftOnly){
    if(!s||!f||!['ls','le','lw'].every(k=>valid(s[k])&&valid(f[k])))return null;
    const a=s.ls,b=s.le,c=s.lw,w=profile?.worldWidth||Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)+Math.hypot(b.x-c.x,b.y-c.y,b.z-c.z);
    if(!(w>=.20&&w<=.9))return null;
    const points={};for(const k of ['ls','le','lw','lpinky','lindex','lthumb']){const q=s[k];if(valid(q)&&valid(f[k]))points[k]=[clamp((q.x-a.x)/w,-3,3),clamp((q.y-a.y)/w,-4,3),clamp((q.z-a.z)/w,-3,3)]}
    return points;
  }
  if(!s||!f||!valid(s.ls)||!valid(s.rs)||!valid(f.ls)||!valid(f.rs))return null;
  const a=s.ls,b=s.rs,center=[(a.x+b.x)*.5,(a.y+b.y)*.5,(a.z+b.z)*.5];
  const w=profile?.worldWidth||Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);
  if(!(w>=.1&&w<=.9))return null;
  const points={};for(const k of PKEYS){const q=s[k];if(valid(q)&&valid(f[k]))points[k]=[clamp((q.x-center[0])/w,-3,3),clamp((q.y-center[1])/w,-4,3),clamp((q.z-center[2])/w,-3,3)]}
  return Object.keys(points).length>=4?points:null;
}
export class PoseReplayCapture{
  constructor(){this.reset()}
  reset(){this.frames=[];this.start=null;this.last=null}
  record(p,t,profile){
    if(!Number.isFinite(t)||this.frames.length>=160||this.last!==null&&(t<=this.last||t-this.last<30))return;
    const points=snapshotPose(p,profile);if(!points)return;
    this.start??=t;this.last=t;this.frames.push({t:Math.min(5000,t-this.start),points});
  }
  finish(kind,attempt,ok){
    const frames=this.frames;this.reset();if(!frames.length)return null;
    return {kind,attempt,ok,frames,duration:Math.max(500,frames.at(-1).t)};
  }
}
export function sampleReplay(clip,t){
  const frames=clip?.frames;if(!frames?.length)return null;
  t=clamp(t,0,clip.duration||0);let lo=0,hi=frames.length-1;
  while(hi-lo>1){const m=(hi+lo)>>1;if(frames[m].t<=t)lo=m;else hi=m}
  if(t>=frames[hi].t)return frames[hi].points;
  const a=frames[lo],b=frames[hi],span=b.t-a.t;if(span<=0||span>180)return t-a.t<60?a.points:null;
  const r=clamp((t-a.t)/span,0,1),out={};
  for(const k of PKEYS){const x=a.points[k],y=b.points[k];if(x&&y)out[k]=x.map((v,i)=>v+(y[i]-v)*r);else if(x&&r<.2)out[k]=x;else if(y&&r>.8)out[k]=y}
  return out;
}
export class GuideGesture{
  constructor(){this.reset()}
  reset(){this.armed=false;this.neutralAt=null;this.holdAt=null;this.last=null;this.latched=false;this.progress=0}
  update(p,now){
    const s=p?.rawSolid||p?.solid,f=p?.flat,req=['ls','rs','lw','rw'];
    if(!s||!f||!req.every(k=>valid(s[k],.45)&&valid(f[k],.45))||!Number.isFinite(now)){this.holdAt=null;this.neutralAt=null;this.progress=0;return false}
    if(this.last!==null&&(now<=this.last||now-this.last>220)){this.holdAt=null;this.neutralAt=null;this.progress=0}
    this.last=now;if(this.latched)return false;
    const a=s.ls,b=s.rs,w=Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);if(w<.1||w>.9)return false;
    // Require both hands to first fall below the shoulders, then spread two
    // opposite arms at shoulder height. Normal throw/swing never advances.
    const l=s.lw,r=s.rw,v=unit([a.x-b.x,0,a.z-b.z],[1,0,0]),dot=(q,z)=>q[0]*z[0]+q[1]*z[1]+q[2]*z[2];
    const la=[l.x-a.x,l.y-a.y,l.z-a.z],ra=[r.x-b.x,r.y-b.y,r.z-b.z];
    const neutral=la[1]<-.32*w&&ra[1]<-.32*w;
    if(!this.armed){this.neutralAt=neutral?(this.neutralAt??now):null;if(this.neutralAt!==null&&now-this.neutralAt>=350)this.armed=true;return false}
    const wide=dot(la,v)>.7*w&&dot(ra,v)<-.7*w&&Math.abs(la[1])<.5*w&&Math.abs(ra[1])<.5*w;
    if(!wide){this.holdAt=null;this.progress=0;return false}
    this.holdAt??=now;this.progress=clamp((now-this.holdAt)/1000,0,1);
    if(this.progress<1)return false;this.latched=true;return true;
  }
}
const line=(g,a,b,r,color)=>{g.strokeStyle=color;g.lineWidth=Math.max(1,r*2);g.lineCap='round';g.beginPath();g.moveTo(a.x,a.y);g.lineTo(b.x,b.y);g.stroke()};
function joint(g,a,r,color){
  r=Math.max(2,r);const grd=g.createRadialGradient(a.x-r*.28,a.y-r*.32,0,a.x,a.y,r);grd.addColorStop(0,'#dcfaff');grd.addColorStop(.42,color);grd.addColorStop(1,'#143e51');g.fillStyle=grd;g.beginPath();g.arc(a.x,a.y,r,0,Math.PI*2);g.fill();
}
function capsule(g,a,b,r,depth){
  const d=Math.hypot(b.x-a.x,b.y-a.y)||1,nx=(b.y-a.y)/d,ny=-(b.x-a.x)/d;const c=depth>.25?'#77d2df':depth<-.25?'#2d8ca8':'#4dbbdb';
  const grd=g.createLinearGradient(a.x+nx*r,a.y+ny*r,a.x-nx*r,a.y-ny*r);grd.addColorStop(0,'#a9f4f3');grd.addColorStop(.34,c);grd.addColorStop(.74,'#286783');grd.addColorStop(1,'#103e59');
  line(g,a,b,r+1,'#90e7f4');line(g,a,b,r,grd);joint(g,b,r*.86,c);
}
function torsoFaces(points){
  const a=points.ls,b=points.rs;if(!a||!b)return [];
  const top=mid(a,b),axis=unit(sub(a,b),[1,0,0]),hip=points.lh&&points.rh?mid(points.lh,points.rh):add(top,[0,-.68,0]),up=unit(sub(top,hip),[0,1,0]),front=unit(cross(axis,up),[0,0,1]);
  // Beveled elliptical chest/waist rings rather than a flat quad. Thickness
  // only illustrates the tracked torso orientation, not a measured surface.
  const rings=[[add(top,mul(up,.075)),.33,.12],[add(top,mul(up,-.14)),.50,.20],[add(hip,mul(up,.14)),.34,.15],[hip,.32,.12]];
  const n=12,verts=rings.map(([c,w,d])=>Array.from({length:n},(_,i)=>{const t=i*2*Math.PI/n;return add(c,add(mul(axis,Math.cos(t)*w),mul(front,Math.sin(t)*d)))}));
  const faces=[],colors=['#4c8da8','#41819c','#2d6484','#265771','#24536c','#2a5d7c','#397997','#4f91ae','#62a5bc','#65b2c4','#5ca5b9','#508eac'];
  faces.push([verts[0],'#589db3'],[verts.at(-1),'#295870']);
  for(let j=0;j<verts.length-1;j++)for(let i=0;i<n;i++){const k=(i+1)%n;faces.push([[verts[j][i],verts[j][k],verts[j+1][k],verts[j+1][i]],colors[i]])}
  return faces;
}
function poly(g,p,color){
  g.beginPath();g.moveTo(p[0].x,p[0].y);for(const q of p.slice(1))g.lineTo(q.x,q.y);g.closePath();g.fillStyle=color;g.fill();g.strokeStyle='#6caec1';g.lineWidth=.5;g.stroke();
}
// Project the measured 3D joints from an arbitrary side angle. Surface
// capsules/torso are illustrative volumes, not a reconstructed body mesh.
export function renderReplay(canvas,points,yaw=0,showHands=true){
  const g=canvas.getContext('2d'),w=canvas.width,h=canvas.height;g.clearRect(0,0,w,h);
  g.fillStyle='#06121e';g.fillRect(0,0,w,h);
  if(!points)return false;
  const all=Object.values(points),hasLegs=!!(points.la&&points.ra),minY=Math.min(...all.map(p=>p[1])),maxY=Math.max(...all.map(p=>p[1])),cY=hasLegs?(minY+maxY)*.5:-.2,scale=Math.min(w/(hasLegs?5:3.7),h/(hasLegs?5.2:2.65)),c=Math.cos(yaw),s=Math.sin(yaw);
  const project=p=>{const x=c*p[0]-s*p[2],z=s*p[0]+c*p[2],pers=1/(1+clamp(z,-3,3)*.055);return{x:w*.5+x*scale*pers,y:h*.49-(p[1]-cY)*scale*pers,z,r:scale*pers}};
  const shapes=[];
  for(const [face,color] of torsoFaces(points)){const q=face.map(project);shapes.push({z:q.reduce((a,b)=>a+b.z,0)/q.length,draw:()=>poly(g,q,color)})}
  for(const [a,b,r] of links){if(!points[a]||!points[b])continue;const u=project(points[a]),v=project(points[b]);shapes.push({z:(u.z+v.z)*.5,draw:()=>capsule(g,u,v,r*(u.r+v.r)*.5,-(u.z+v.z)*.5)})}
  if(points.no&&points.ls&&points.rs){
    const chest=mid(points.ls,points.rs),dir=unit(sub(points.no,chest),[0,1,0]),center=add(points.no,mul(dir,.025)),neck=add(chest,mul(dir,.025)),jaw=sub(center,mul(dir,.115)),a=project(neck),b=project(jaw),p=project(center);
    shapes.push({z:(a.z+b.z)*.5,draw:()=>capsule(g,a,b,a.r*.105,-a.z)});
    shapes.push({z:p.z,draw:()=>joint(g,p,p.r*.19,'#75d8e7')})
  }
  if(showHands)for(const h of ['l','r']){
    const q={};for(const [name,key] of [['wrist',h+'w'],['thumb',h+'thumb'],['index',h+'index'],['pinky',h+'pinky']])if(points[key])q[name]=project(points[key]);
    if(q.wrist)shapes.push({z:q.wrist.z,draw:()=>drawPartialHand(g,q)})
  }
  shapes.sort((a,b)=>b.z-a.z).forEach(s=>s.draw());
  return true;
}
// The live video overlay uses the actual image-plane landmark coordinates,
// relative 3D depth for occlusion order, and volumetric capsule shading.
export function renderLiveVolume(g,p,w,h){
  if(!p?.lm)return;
  const points=snapshotPose(p,p.profile),idx={no:0,ls:11,rs:12,le:13,re:14,lw:15,rw:16,lh:23,rh:24,lk:25,rk:26,la:27,ra:28,lf:31,rf:32};
  if(!points)return;
  const pos={};for(const k of Object.keys(points)){const q=p.lm[idx[k]];if(q&&Number.isFinite(q.x)&&Number.isFinite(q.y))pos[k]={x:q.x*w,y:q.y*h,z:points[k][2]}}
  if(p.leftOnly){
    if(!pos.ls||!pos.le||!pos.lw)return;
    const arm=Math.hypot(pos.ls.x-pos.le.x,pos.ls.y-pos.le.y)+Math.hypot(pos.le.x-pos.lw.x,pos.le.y-pos.lw.y);
    const rad=Math.max(3,arm*.075);
    capsule(g,pos.ls,pos.le,rad,-pos.le.z);capsule(g,pos.le,pos.lw,rad*.72,-pos.lw.z);joint(g,pos.ls,rad,'#75d8e7');return;
  }
  if(!pos.ls||!pos.rs)return;
  const width=Math.max(w*.045,Math.hypot(pos.ls.x-pos.rs.x,pos.ls.y-pos.rs.y)),rad=width*.095,shapes=[];
  const a=pos.ls,b=pos.rs,cy=(a.y+b.y)*.5,midX=(a.x+b.x)*.5;
  const l=pos.lh||{x:midX+(a.x-midX)*.67,y:cy+width*.65,z:a.z},r=pos.rh||{x:midX+(b.x-midX)*.67,y:cy+width*.65,z:b.z};
  shapes.push({z:(a.z+b.z)*.5+.04,draw:()=>{g.save();g.globalAlpha=.8;poly(g,[a,b,r,l],'#2d7791');g.restore()}});
  for(const [a,b,size] of links){const u=pos[a],v=pos[b];if(!u||!v)continue;shapes.push({z:(u.z+v.z)*.5,draw:()=>{const r=width*size*.78;capsule(g,u,v,r,-(u.z+v.z)*.5)}})}
  if(pos.no){const c={x:midX,y:cy,z:(a.z+b.z)*.5},head=pos.no,d=Math.hypot(head.x-c.x,head.y-c.y)||1,jaw={x:head.x-(head.x-c.x)/d*rad*1.0,y:head.y-(head.y-c.y)/d*rad*1.0,z:head.z};shapes.push({z:(c.z+head.z)*.5,draw:()=>capsule(g,c,jaw,rad*.78,-c.z)});shapes.push({z:pos.no.z,draw:()=>joint(g,pos.no,rad*1.7,'#75d8e7')});}
  shapes.sort((a,b)=>b.z-a.z).forEach(s=>s.draw());
}

// Use pose model's observed finger tips at their own confidence, without running
// another expensive hand model during upper-body play. Video and point data stay local.
export function drawBodyHands(g,p,project,alpha=.8){
  if(!p?.lm||!p?.flat)return 0;let n=0;
  for(const h of (p.leftOnly?['l']:['l','r'])){const left=h==='l',ids={wrist:left?15:16,pinky:left?17:18,index:left?19:20,thumb:left?21:22},q={};
    for(const [name,i] of Object.entries(ids)){const k=h+(name==='wrist'?'w':name),m=p.lm[i];if(p.flat[k]?.v>=.4&&m&&Number.isFinite(m.x)&&Number.isFinite(m.y))q[name]=project(m)}
    if(drawPartialHand(g,q,{alpha}))n++;
  }return n;
}
