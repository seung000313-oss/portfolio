// Rendering only. The actual tracked 21 landmark hand is never stored; no
// interaction coordinates or camera permission changes are made here.
const finite=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y);
const D=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const FINGERS=[[1,2,3,4],[5,6,7,8],[9,10,11,12],[13,14,15,16],[17,18,19,20]];
function capsule(g,a,b,r,color){
  if(!finite(a)||!finite(b)||r<=0)return;
  g.lineCap='round';g.lineJoin='round';g.lineWidth=r*2+1.5;g.strokeStyle='rgba(152,237,251,.85)';g.beginPath();g.moveTo(a.x,a.y);g.lineTo(b.x,b.y);g.stroke();
  const d=D(a,b)||1,nx=(b.y-a.y)/d,ny=(a.x-b.x)/d,gr=g.createLinearGradient(a.x+nx*r,a.y+ny*r,a.x-nx*r,a.y-ny*r);
  gr.addColorStop(0,color);gr.addColorStop(1,'#173b4d');g.strokeStyle=gr;g.lineWidth=r*2;g.beginPath();g.moveTo(a.x,a.y);g.lineTo(b.x,b.y);g.stroke();
}
function palm(g,pts,color){
  g.beginPath();g.moveTo(pts[0].x,pts[0].y);for(const p of pts.slice(1))g.lineTo(p.x,p.y);g.closePath();
  g.fillStyle=color;g.fill();g.strokeStyle='rgba(154,235,246,.88)';g.lineWidth=1.5;g.stroke();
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
  const w=Math.max(D(p[0],p[9]),D(p[5],p[17]),1),base=clamp(w*.115,1.5,12),color=hot?'#ffc88c':'#99e9f9';
  g.save();g.globalAlpha=alpha;
  const parts=FINGERS.map((f,i)=>({f,i,z:f.reduce((s,k)=>s+p[k].z,0)/4}));
  palm(g,[p[0],p[1],p[5],p[9],p[13],p[17]],hot?'rgba(179,111,58,.72)':'rgba(43,123,152,.77)');
  parts.sort((a,b)=>b.z-a.z).forEach(({f,i})=>{for(let j=0;j<f.length-1;j++)capsule(g,p[f[j]],p[f[j+1]],base*(1-j*.15)*(i===0?1.08:i===4?.84:1),color)});
  g.restore();return true;
}
// Pose landmarker exposes only wrist + thumb/index/pinky tips. Draw only
// measured rays/contour and explicitly mark the shape as partial (not a
// synthetic five-finger hand or falsely precise reconstruction).
export function drawPartialHand(g,points,{alpha=.85}={}){
  const w=points?.wrist,tips=['thumb','index','pinky'].map(k=>points?.[k]).filter(finite);if(!finite(w)||tips.length<2)return false;
  const d=Math.max(...tips.map(p=>D(w,p)));if(d<2)return false;
  const palmR=clamp(d*.12,1.6,10),center={x:w.x+(tips.reduce((a,p)=>a+p.x,0)/tips.length-w.x)*.42,y:w.y+(tips.reduce((a,p)=>a+p.y,0)/tips.length-w.y)*.42};
  g.save();g.globalAlpha=alpha;
  palm(g,[w,...tips.map(p=>({x:w.x+(p.x-w.x)*.55,y:w.y+(p.y-w.y)*.55}))],'rgba(43,123,152,.78)');
  for(const p of tips.sort((a,b)=>(b.z||0)-(a.z||0)))capsule(g,center,p,palmR*.66,'#85dce9');
  g.restore();return true;
}
