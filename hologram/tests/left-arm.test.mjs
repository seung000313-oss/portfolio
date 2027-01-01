import {test} from 'node:test';import assert from 'node:assert/strict';
import {LeftArmTiming,LeftArmScan,LeftArmAdvance,leftPose,safeLeftMotion} from '../left-arm.mjs';
import {Calibration,loadLeft,saveLeft,loadUpper,saveUpper,loadTracking,saveTracking} from '../body.js';
import {leftFixture,leftProfile} from './left-fixtures.mjs';
import {snapshotPose} from '../pose-preview.mjs';
test('calibration measures three left joints even with all other body parts missing',()=>{
 const c=new Calibration('left');c.start();let result;
 for(let t=0;t<1800;t+=33)result=c.update(leftFixture('wide'),t)||result;
 assert.ok(result);assert.ok(Math.abs(result.worldWidth-.56)<1e-8);
 const q=leftFixture('wide');assert.deepEqual(Object.keys(snapshotPose(q,leftProfile)),['ls','le','lw']);
});
test('left arm alone: each phase dispatches once at varied distances and frame rates',()=>{
 for(const zoom of [.5,1,1.8])for(const dt of [20,33,66]){
  const d=new LeftArmTiming();let hits=[];
  for(let t=0;t<800;t+=dt){const r=d.update(leftFixture('idle',0,{zoom,right:true}),'bat-ready',t);if(r)hits.push(r);}
  assert.equal(hits.length,0);
  for(let t=800;t<1500;t+=dt){const r=d.update(leftFixture('ready',0,{zoom}),'bat-ready',t);if(r)hits.push(r);}
  assert.ok(hits.some(r=>r.kind==='ready'));
  d.reset();hits=[];
  for(let t=0;t<1100;t+=dt){const r=d.update(leftFixture('pitch',(t-600)/240,{zoom}),'pitch',t);if(r)hits.push(r);}
  assert.equal(hits.filter(r=>r.kind==='pitch').length,1);
  d.reset();hits=[];
  for(let t=0;t<900;t+=dt){const r=d.update(leftFixture('swing',(t-350)/260,{zoom}),'swing',t);if(r)hits.push(r);}
  assert.equal(hits.filter(r=>r.kind==='swing').length,1);
 }
});
test('right arm movement, camera translation, untracked left wrist, and vertical idle do not trigger a gesture',()=>{
 for(const phase of ['pitch','swing','bat-ready']){
  const d=new LeftArmTiming();for(let t=0;t<1400;t+=33){const q=leftFixture('idle',t/1000,{zoom:1.2,right:true,shift:[t/500,0,t/600]});assert.equal(d.update(q,phase,t),null);}
  d.reset();for(let t=0;t<1200;t+=33)assert.equal(d.update(leftFixture('pitch',(t-350)/200,{missing:true,right:true}),phase,t),null);
 }
});
test('left timing does not interpolate across missing samples',()=>{
 const d=new LeftArmTiming();for(let t=0;t<300;t+=30)d.update(leftFixture('pitch'),'pitch',t);
 d.update(null,'pitch',310);assert.equal(d.update(leftFixture('pitch',1),'pitch',360),null);
 d.reset();d.update(leftFixture('swing',0),'swing',10);d.update(null,'swing',50);assert.equal(d.update(leftFixture('swing',1),'swing',100),null);
});
test('throw and swing require three successful left-arm scans; old profile survives failed repeat',()=>{
 const s=new LeftArmScan();for(const mode of ['throw','swing']){
  const kind=mode==='throw'?'pitch':'swing';s.start(mode,0,5000);let result;
  for(let t=0;t<5000;t+=50)s.update(leftFixture(kind,t/200),t);
  assert.equal(s.frames.length,0);
  for(let trial=0;trial<3;trial++){const start=s.startAt;for(let t=0;t<=2820;t+=30)result=s.update(leftFixture(kind,(t-900)/260),start+t)||result;if(trial<2)assert.equal(s.profile[mode==='throw'?'throwCount':'swingCount'],undefined);}
  assert.equal(result?.ok,true);
 }
 const before=JSON.stringify(s.profile);s.start('throw',100000,0);for(let t=100000;t<103000;t+=30)s.update(leftFixture('idle'),t);
 assert.equal(s.lastResult.ok,false);assert.equal(JSON.stringify(s.profile),before);
});
test('guide advances only after left arm lowered then extended, once',()=>{
 const d=new LeftArmAdvance();let hits=0;
 for(let t=0;t<1300;t+=50)hits+=Number(d.update(leftFixture('wide'),t));assert.equal(hits,0);
 for(let t=1300;t<1850;t+=50)hits+=Number(d.update(leftFixture('idle'),t));assert.ok(d.armed);
 for(let t=1850;t<3900;t+=50)hits+=Number(d.update(leftFixture('wide'),t));assert.equal(hits,1);
});
test('single arm data never changes either previous calibration key or stores raw frames',()=>{
 const map=new Map(),store={setItem:(k,v)=>map.set(k,v),getItem:k=>map.get(k)};
 saveTracking(store,leftProfile,{throwSpeed:4});saveUpper(store,leftProfile,{throwSpeed:2.8,throwHand:'r'});
 const before=[...map.entries()];saveLeft(store,leftProfile,{throwSpeed:1.3,swingSpan:.34,throwCount:3,raw:['private']});
 for(const [k,v] of before)assert.equal(map.get(k),v);
 assert.equal(loadUpper(store).motion.throwHand,'r');assert.equal(loadTracking(store).motion.throwSpeed,4);
 assert.deepEqual(loadLeft(store).motion,{throwSpeed:1.3,swingSpan:.34,throwCount:3});
 assert.deepEqual(safeLeftMotion({throwSpeed:99,stance:[0,0,99]}),{});assert.ok(![...map.values()].join().includes('private'));
});
