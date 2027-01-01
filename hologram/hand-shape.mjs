// Rendering only. The actual tracked 21 landmark hand is never stored; no
// interaction coordinates or camera permission changes are made here.
const finite=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y);
const D=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const FINGERS=[[1,2,3,4],[5,6,7,8],[9,10,11,12],[13,14,15,16],[17,18,19,20]];
// Thin faceted hologram mesh, with a genuinely transparent interior. No
// skin-like shading, spheres, rounded capsules, or decorative floating faces.
const V=(x,y)=>({x,y}),mix=(a,b,t)=>V(a.x+(b.x-a.x)*t,a.y+(b.y-a.y)*t);
const off=(p,n,k)=>V(p.x+n.x*k,p.y+n.y*k);
const unit=(x,y,f=V(1,0))=>{const d=Math.hypot(x,y);return d>.0001?V(x/d,y/d):f};
const side=(a,b,f=V(1,0))=>unit(b.y-a.y,a.x-b.x,f);
function path(g,pts,close=false){
  if(pts.length<2||!pts.every(finite))return false;
  g.beginPath();g.moveTo(pts[0].x,pts[0].y);for(const q of pts.slice(1))g.lineTo(q.x,q.y);if(close)g.closePath();return true;
}
function facet(g,pts,paint){if(!path(g,pts,true))return;g.fillStyle=paint.fill;g.fill();g.strokeStyle=paint.edge;g.lineWidth=1.05;g.stroke();}
function seam(g,a,b,paint){if(!path(g,[a,b]))return;g.strokeStyle=paint.inner;g.lineWidth=.65;g.stroke();}
const paintFor=hot=>hot?{fill:'rgba(181,125,69,.105)',edge:'rgba(255,202,126,.80)',inner:'rgba(255,199,117,.30)'}:{fill:'rgba(43,148,198,.095)',edge:'rgba(110,224,248,.80)',inner:'rgba(110,224,248,.31)'};
function palmMesh(g,pts,paint){
  if(pts.length<3)return;
  facet(g,pts,paint);
  const c=V(pts.reduce((a,q)=>a+q.x,0)/pts.length,pts.reduce((a,q)=>a+q.y,0)/pts.length);
  for(const q of pts)seam(g,c,q,paint);
}
function fingerMesh(g,pts,r,paint){
  if(pts.length<2||!pts.every(finite))return;const sides=[];
  for(let i=0;i<pts.length-1;i++){
    const prior=pts[Math.max(0,i-1)],next=pts[i+1],p=pts[i];
    const normal=side(prior,next,side(p,next)),width=r*(1-i/(pts.length-1)*.42);
    sides.push([off(p,normal,width),off(p,normal,-width)]);
  }
  for(let i=0;i<sides.length;i++){
    const [a,b]=sides[i],n=sides[i+1];
    if(n){const [c,d]=n;facet(g,[a,b,d,c],paint);seam(g,a,d,paint)}
    else facet(g,[a,b,pts.at(-1)],paint);
  }
}
// All 21 observed landmarks, including the bent/folded fingers. Keep actual
// proportions; only visual scale is clamped on the non-camera background.
export function handShapePoints(lm,project,{fit=false,anchor='wrist'}={}){
  if(!Array.isArray(lm)||lm.length!==21||!lm.every(finite))return null;
  const p=lm.map((q,i)=>({...project(q),z:Number.isFinite(q.z)?q.z:0,i}));
  if(!p.every(finite))return null;const w=Math.max(D(p[0],p[9]),D(p[5],p[17]),1);
  if(fit){const k=clamp(w,24,94)/w,c=anchor==='index'?{...p[8]}:anchor==='pinch'?{x:(p[4].x+p[8].x)*.5,y:(p[4].y+p[8].y)*.5}:{...p[0]};for(const q of p){q.x=c.x+(q.x-c.x)*k;q.y=c.y+(q.y-c.y)*k}}
  return p;
}
export function drawHandShape(g,lm,project,{fit=false,anchor='wrist',hot=false,alpha=.78}={}){
  const p=handShapePoints(lm,project,{fit,anchor});if(!p)return false;
  const w=Math.max(D(p[0],p[9]),D(p[5],p[17]),1),base=clamp(w*.067,1.1,7.5),paint=paintFor(hot);
  g.save();g.globalAlpha=alpha;g.lineJoin='miter';g.lineCap='butt';
  const parts=FINGERS.map((f,i)=>({f,i,z:f.reduce((s,k)=>s+p[k].z,0)/4}));
  const lateral=unit(p[5].x-p[17].x,p[5].y-p[17].y,side(p[0],p[9])),wrist=clamp(w*.15,2,17);
  palmMesh(g,[off(p[0],lateral,wrist),p[1],p[5],p[9],p[13],p[17],off(p[0],lateral,-wrist)],paint);
  parts.sort((a,b)=>b.z-a.z).forEach(({f,i})=>fingerMesh(g,f.map(k=>p[k]),base*(i===0?1.1:i===4?.82:1),paint));
  g.restore();return true;
}
// Pose landmarker exposes only wrist + thumb/index/pinky tips. Draw only
// measured rays/contour and explicitly mark the shape as partial (not a
// synthetic five-finger hand or falsely precise reconstruction).
export function drawPartialHand(g,points,{alpha=.85}={}){
  const w=points?.wrist,tips=['thumb','index','pinky'].map(k=>points?.[k]).filter(finite);if(!finite(w)||tips.length<2)return false;
  const d=Math.max(...tips.map(p=>D(w,p)));if(d<2)return false;
  const paint=paintFor(false),center=V(tips.reduce((a,p)=>a+p.x,0)/tips.length,tips.reduce((a,p)=>a+p.y,0)/tips.length),lateral=side(w,center);
  const r=clamp(d*.072,1.2,6),ordered=[...tips].sort((a,b)=>(a.x-w.x)*lateral.x+(a.y-w.y)*lateral.y-((b.x-w.x)*lateral.x+(b.y-w.y)*lateral.y));
  const bases=ordered.map(t=>mix(w,t,.52));
  g.save();g.globalAlpha=alpha;g.lineJoin='miter';g.lineCap='butt';
  // A single connected partial contour: no inferred second/middle/ring
  // landmarks, only the wrist and the visible thumb/index/pinky tips.
  palmMesh(g,[off(w,lateral,-r),...bases,off(w,lateral,r)],paint);
  for(let i=0;i<ordered.length;i++)fingerMesh(g,[bases[i],ordered[i]],r*.72,paint);
  g.restore();return true;
}
