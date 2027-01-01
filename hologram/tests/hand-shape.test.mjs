import {test} from 'node:test';import assert from 'node:assert/strict';
import {drawHandShape,handShapePoints,drawPartialHand} from '../hand-shape.mjs';
import {drawBodyHands,snapshotPose} from '../pose-preview.mjs';
import {readPose,IDX} from '../body.js';
const point=(x,y,z=0)=>({x,y,z,v:1,visibility:1,presence:1});
function fixture(){
 const p=Array.from({length:21},()=>point(.5,.7));
 const roots=[.36,.43,.50,.57,.64];
 for(let k=0;k<5;k++)for(let f=0;f<4;f++)p[k*4+1+f]=point(roots[k]-(k===0?f*.025:0),.59-f*(k===0?.025:.08),-.01*f);
 return p;
}
const ctx=()=>{const log=[];const g=new Proxy({createLinearGradient(){return{addColorStop(){}}},moveTo(x,y){log.push(['m',x,y])},lineTo(x,y){log.push(['l',x,y])},stroke(){log.push(['s'])},fill(){log.push(['f'])}},{get:(o,k)=>o[k]||(()=>{})});return {g,log}};
test('full 21-landmark projection mirrors actual bent versus extended finger and preserves pinch anchor',()=>{
 let lm=fixture(),f=handShapePoints(lm,p=>({x:(1-p.x)*1000,y:p.y*800}),{fit:true,anchor:'pinch'});assert.equal(f.length,21);const center=(f[4].x+f[8].x)/2;assert.ok(Math.abs(center-(1-(lm[4].x+lm[8].x)/2)*1000)<1e-9);
 const a=ctx();assert.equal(drawHandShape(a.g,lm,p=>({x:p.x*1000,y:p.y*800})),true);const before=JSON.stringify(a.log);lm[8]={...lm[8],x:.48,y:.64};const b=ctx();assert.equal(drawHandShape(b.g,lm,p=>({x:p.x*1000,y:p.y*800})),true);assert.notEqual(JSON.stringify(b.log),before);lm[8].x=NaN;assert.equal(drawHandShape(b.g,lm,p=>({x:p.x,y:p.y})),false);
});
test('pose distal fingers are confidence-gated; only measured three tips appear, no invented fingers',()=>{
 const a=ctx();assert.equal(drawPartialHand(a.g,{wrist:{x:10,y:30},index:{x:15,y:5},pinky:{x:28,y:4}}),true);assert.equal(drawPartialHand(a.g,{wrist:{x:10,y:30},index:{x:15,y:5}}),false);
 const lm=Array.from({length:33},(_,i)=>point(.25+i*.012,.3+i*.006,.01*i)),w=lm.map((p,i)=>point(p.x-.4,p.y-.5,p.z));lm[19].visibility=0;
 const p=readPose(lm,w,1.7);assert.equal(p.flat.lindex.v,0);assert.equal(p.flat.rthumb.v,1);const count=drawBodyHands(a.g,p,m=>({x:m.x*800,y:m.y*600,z:m.z}));assert.equal(count,2);
 const shot=snapshotPose(p,{worldWidth:.36});assert.equal(shot.lindex,undefined);assert.ok(shot.rindex);
 lm[17].visibility=0;const q=readPose(lm,w,1.7);assert.equal(drawBodyHands(a.g,q,m=>({x:m.x*800,y:m.y*600,z:m.z})),1);
});

test('low-poly silhouettes use closed translucent polygon facets, never capsule gradients',()=>{
 const lm=fixture(),calls=[],g=new Proxy({createLinearGradient(){throw Error('capsule gradient forbidden')},createRadialGradient(){throw Error('sphere gradient forbidden')},arc(){throw Error('rounded joint forbidden')},closePath(){calls.push('face')},stroke(){calls.push('line')},fill(){calls.push(this.fillStyle)}},{get:(o,k)=>o[k]||(()=>{})});
 assert.equal(drawHandShape(g,lm,p=>({x:p.x*1000,y:p.y*800})),true);assert.ok(calls.filter(x=>x==='face').length>=15);assert.ok(calls.some(x=>typeof x==='string'&&x.includes('.095)')));
 assert.equal(drawPartialHand(g,{wrist:{x:100,y:100},index:{x:85,y:40},pinky:{x:130,y:45},thumb:{x:65,y:65}}),true);
});
