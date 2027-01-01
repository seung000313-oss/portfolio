// Assembly targets follow the projected original part center, independent of explosion offset.
const clamp=(n,lo,hi)=>Math.min(hi,Math.max(lo,n));
export function snapRadius(projectedRadius,width,height){return clamp(projectedRadius*.42,Math.min(width,height)*.037,Math.min(width,height)*.09);}
export function nearAnchor(a,b){return !!a&&!!b&&Number.isFinite(a.x+a.y+b.x+b.y+b.r)&&Math.hypot(a.x-b.x,a.y-b.y)<=b.r;}
export function pairTransform(delta,distance,angle,scale){
  if(distance<25||!Number.isFinite(distance+angle+scale+delta.x+delta.y))return null;
  return {size:clamp(scale*Math.hypot(delta.x,delta.y)/distance,.5,3.5),angle:-Math.atan2(Math.sin(Math.atan2(delta.y,delta.x)-angle),Math.cos(Math.atan2(delta.y,delta.x)-angle))};
}
export function drawAnchor(g,anchor,part,inside){
  if(!Number.isFinite(anchor.x+anchor.y+anchor.r+part.x+part.y))return;
  g.save();g.globalAlpha=.9;g.strokeStyle=inside?'#8df5bc':'#76d6f4';g.fillStyle=inside?'#8df5bc':'#76d6f4';g.lineWidth=inside?2.2:1.4;
  g.setLineDash([5,7]);g.beginPath();g.moveTo(part.x,part.y);g.lineTo(anchor.x,anchor.y);g.stroke();
  g.setLineDash([9,5]);g.beginPath();for(let i=0;i<8;i++){let t=Math.PI*.25*i,x=anchor.x+anchor.r*Math.cos(t),y=anchor.y+anchor.r*Math.sin(t);i?g.lineTo(x,y):g.moveTo(x,y);}g.closePath();g.stroke();
  g.setLineDash([]);g.beginPath();g.moveTo(anchor.x-5,anchor.y);g.lineTo(anchor.x+5,anchor.y);g.moveTo(anchor.x,anchor.y-5);g.lineTo(anchor.x,anchor.y+5);g.stroke();
  g.font='600 15px sans-serif';g.textAlign='center';g.textBaseline='bottom';g.shadowColor='#04090d';g.shadowBlur=5;g.fillText(inside?'놓으면 결합':'결합 위치',anchor.x,anchor.y-anchor.r-6);g.restore();
}
