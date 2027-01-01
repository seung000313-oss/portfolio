import {test} from 'node:test';
import assert from 'node:assert/strict';
import {UpperScan,UpperTiming,safeUpperMotion} from '../upper-timing.mjs';
import {Calibration,loadUpper,saveUpper,saveTracking,loadTracking} from '../body.js';
const point=(x,y,z=0,v=1)=>({x,y,z,v});
function upper(scale=1,l=[-.8,-.8,0],r=[.8,-.8,0]){
 const unit=.2*scale,pt=(q)=>point(q[0]*unit,q[1]*unit,q[2]*.36/.75);
 return {core:true,all:false,profile:{worldWidth:.36},flat:{unit,ls:point(-unit*.5,0),rs:point(unit*.5,0),le:pt([-.7,-.45,0]),re:pt([.7,-.45,0]),lw:pt(l),rw:pt(r)},solid:{ls:point(-.18,0),rs:point(.18,0)}};
}
test('upper-only static calibration uses no lower-body landmarks',()=>{
 const c=new Calibration(true);c.start();let result;
 for(let t=0;t<1800;t+=33)result=c.update(upper(),t)||result;
 assert.ok(result);assert.equal(result.worldWidth,.36);assert.equal(c.active,false);
});
test('three independent throws learn personal dominant hand, only commit when complete',()=>{
 for(const hand of ['l','r']){
  const s=new UpperScan();s.start('throw',0,0);let r;
  for(let attempt=0;attempt<3;attempt++){
   const start=s.startAt;
   for(let t=0;t<=2820;t+=30){
    let x=t<900?1.1:t<1140?1.1-(t-900)/240*1.7:-.6;
    const f=hand==='r'?upper(1,[-.7,-.7,0],[x,.45-t/15000,0]):upper(1,[-x,.45-t/15000,0],[.7,-.7,0]);
    r=s.update(f,start+t,.2)||r;
   }
   if(attempt<2)assert.deepEqual(s.profile,{});
  }
  assert.ok(r?.ok);assert.equal(s.profile.throwHand,hand);assert.equal(s.profile.throwCount,3);
 }
});
test('failed stationary attempt cannot overwrite learned profile',()=>{
 const s=new UpperScan();s.profile={throwSpeed:3,throwCount:3};s.start('throw',0,0);
 for(let t=0;t<=2850;t+=30)s.update(upper(),t,.2);
 assert.equal(s.lastResult.ok,false);assert.equal(s.attempt,1);assert.equal(s.profile.throwSpeed,3);
});
test('swing learning commits three independent samples',()=>{
 const s=new UpperScan();s.start('swing',0,0);let r;
 for(let trial=0;trial<3;trial++){const start=s.startAt;for(let t=0;t<=2820;t+=30){const x=t<900?1:t<1200?1-(t-900)/300*2:-1; r=s.update(upper(1,[x-.12,.15,0],[x+.12,.15,0]),start+t,.2)||r;}}
 assert.ok(r?.ok);assert.equal(s.profile.swingCount,3);assert.ok(s.profile.swingSpan>=.35);
});
test('distance and frame-rate variations: ready, release, swing, no joint or lower data',()=>{
 for(const scale of [.5,1,1.7])for(const dt of [25,50,80]){
  let d=new UpperTiming(),hits=[];
  for(let t=0;t<1400;t+=dt){const r=d.update(upper(scale),'bat-ready',t);if(r)hits.push(r)}
  assert.equal(hits.length,0);
  for(let t=1400;t<2000;t+=dt){const r=d.update(upper(scale,[.8,.1,.1],[1,.1,.1]),'bat-ready',t);if(r)hits.push(r)}
  assert.ok(hits.some(h=>h.kind==='ready'));
  d.reset();hits=[];
  for(let t=0;t<1000;t+=dt){const r=d.update(upper(scale,[-.8,-.8,0],[1,-.8+t/1000*1.3,0]),'pitch',t);if(r)hits.push(r)}
  assert.equal(hits.length,0);
  for(let t=1000;t<=1400;t+=dt){const x=1-(t-1000)/250;const r=d.update(upper(scale,[-.8,-.8,0],[x,.45-(t-1000)/750,-(t-1000)/450]),'pitch',t);if(r)hits.push(r)}
  assert.equal(hits.length,1);
  d.reset();hits=[];
  for(let t=0;t<350;t+=dt){const f=upper(scale,[.9-t/150,.1,0],[1.05-t/150,.1,0]);const r=d.update(f,'swing',1000+t);if(r)hits.push(r)}
  assert.equal(hits.length,1);
 }
});
test('translating camera-relative upper body and vertical gesture are not swings',()=>{
 const d=new UpperTiming();
 for(let t=0;t<600;t+=30){const f=upper(1,[.7,t/1000,0],[.9,t/1000,0]);for(const k of Object.keys(f.flat))if(k!=='unit')f.flat[k].x+=t*.002;assert.equal(d.update(f,'swing',t),null);}
});
test('short grip occlusion can retain swing, long gap resets and will not false fire',()=>{
 const d=new UpperTiming();let hit;
 for(let t=0;t<=250;t+=25){const f=upper(1,[1-t/130,.1,0],[1.2-t/130,.1,0]);if(t>=50)f.flat.lw.v=0;hit=d.update(f,'swing',t)||hit;}
 assert.equal(hit?.kind,'swing');
 const f=upper(1,[-1,.1,0],[-.8,.1,0]);f.flat.lw.v=0;assert.equal(d.update(f,'swing',2000),null);
});
test('upper storage preserves legacy full calibration and rejects raw pose fields',()=>{
 const data=new Map(),store={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)},p={width:.22,worldWidth:.4,torso:.5,head:.75};
 saveTracking(store,p,{throwSpeed:4});saveUpper(store,p,{throwSpeed:2.8,throwCount:3,raw:['private']});
 assert.equal(loadTracking(store).motion.throwSpeed,4);assert.equal(loadUpper(store).motion.throwSpeed,2.8);assert.equal(loadUpper(store).motion.throwCount,3);
 assert.ok(![...data.values()].join().includes('private'));assert.deepEqual(safeUpperMotion({throwSpeed:99,stance:[0,0,99]}),{});
});
