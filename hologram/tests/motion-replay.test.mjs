import {test} from 'node:test';import assert from 'node:assert/strict';
import {PoseReplayCapture,GuideGesture,sampleReplay,snapshotPose,renderReplay,renderLiveVolume} from '../pose-preview.mjs';
import {UpperTiming,UpperScan,upperPose} from '../upper-timing.mjs';
import {Body,saveUpper,loadUpper} from '../body.js';
import {leftFixture,leftProfile} from './left-fixtures.mjs';
const pt=(x,y,z=0,v=1)=>({x,y,z,v});
const profile={worldWidth:.36,width:.2,torso:.48,head:.75};
function bodyPose(wrist=[.8,.1,.1],left=[-.8,-.5,0],{scale=1,translation=[0,0,0],missing=false}={}){
 const xy=q=>pt(q[0]*.2*scale,q[1]*.2*scale,q[2]*.36/.75),w=q=>pt(q[0]*.36+translation[0],q[1]*.36+translation[1],q[2]*.36/.75+translation[2]);
 const qs={ls:[-.5,0,0],rs:[.5,0,0],le:[-.65,-.22,0],re:[.66,-.18,0],lw:left,rw:wrist,no:[0,.65,0]};
 const flat={unit:.2*scale},solid={};for(const [k,v] of Object.entries(qs)){flat[k]=xy(v);solid[k]=w(v)}
 if(missing){flat.rw.v=0;solid.rw.v=0}
 return {core:true,all:true,flat,solid,rawSolid:solid,profile};
}
test('5-second countdown before calibration and all upper-scan attempts, partial success does not replace saved profile',()=>{
 const b=new Body({}, {getContext:()=>({clearRect(){}})});b.setMode(true);b.beginCal(1000);assert.equal(b.guideState(1000).countdown,5);assert.equal(b.guideState(5900).countdown,1);
 b.cancelGuide();b.cal.profile=leftProfile;b.beginMotion('throw',1000);assert.equal(b.scan.startAt,6000);
 const s=b.scan,first=s.startAt;for(let t=first;t<=first+2820;t+=30){b.updateScan(leftFixture('pitch',(t-first-900)/240),t,.2)}
 assert.equal(s.lastResult.ok,true);assert.equal(s.startAt,first+2820+5000);assert.equal(s.attempt,2);assert.deepEqual(s.profile,{});
});
test('successful scan captures all three local motion clips, stage replay pauses game but leaves learned profile untouched',()=>{
 const b=new Body({}, {getContext:()=>({clearRect(){}})});b.setMode(true);b.cal.profile=leftProfile;b.beginMotion('throw',0);
 for(let i=1;i<=3;i++){const start=b.scan.startAt;for(let t=start;t<=start+2820;t+=30){b.updateScan(leftFixture('pitch',(t-start-900)/240),t,.2)}}
 assert.ok(b.guide.done&&b.guide.ok);assert.equal(b.replays.throw.length,3);assert.ok(b.replays.throw.every(c=>c.ok&&c.frames.length>50&&c.frames.length<=160));
 const v=JSON.stringify(b.scan.profile);b.cancelGuide();assert.equal(b.openReplay('throw'),true);assert.equal(JSON.stringify(b.scan.profile),v);assert.equal(b.paused,true);b.cancelGuide();assert.equal(b.paused,false);
 assert.ok(!JSON.stringify(b.scan.profile).includes('points'));assert.ok(b.replays.throw[0].frames[0].points.lw);assert.equal(b.replays.throw[0].frames[0].points.rw,undefined);assert.ok(!('lm' in b.replays.throw[0].frames[0]));
});
test('snapshots are camera-relative numeric only, missing joints omitted; gap cannot invent an intermediate pose',()=>{
 const cap=new PoseReplayCapture(),p=bodyPose([.8,.1,.1],[-.8,-.5,0]),m=bodyPose([.8,.1,.1],[-.8,-.5,0],{translation:[3,2,1]});
 const a=snapshotPose(p,profile),b=snapshotPose(m,profile);for(const k of Object.keys(a))assert.ok(a[k].every((v,i)=>Math.abs(v-b[k][i])<1e-8));
 assert.equal(snapshotPose(bodyPose([.8,.1,.1],[-.8,-.5,0],{missing:true}),profile).rw,undefined);
 cap.record(p,0,profile);cap.record(m,15,profile);cap.record(m,350,profile);const clip=cap.finish('throw',1,true);
 assert.equal(clip.frames.length,2);assert.equal(sampleReplay(clip,175),null);assert.ok(sampleReplay(clip,0));assert.ok(!JSON.stringify(clip).includes('rawSolid'));
});
test('navigation requires neutral then arms spread for 1s; one arm, tracking loss, and repeated held posture cannot auto-advance',()=>{
 const d=new GuideGesture(),neutral=bodyPose([.55,-.6,0],[-.55,-.6,0]),wide=bodyPose([1.35,.05,0],[-1.35,.05,0]),one=bodyPose([1.35,.05,0],[-.55,-.6,0]);
 for(let t=0;t<2000;t+=50)assert.equal(d.update(wide,t),false);assert.equal(d.armed,false);
 for(let t=2000;t<=2450;t+=50)assert.equal(d.update(neutral,t),false);assert.ok(d.armed);
 for(let t=2500;t<4000;t+=50)assert.equal(d.update(one,t),false);
 for(let t=4000;t<4500;t+=50)assert.equal(d.update(wide,t),false);
 d.update(null,4500);let n=0;for(let t=4550;t<=6500;t+=50)n+=Number(d.update(wide,t));assert.equal(n,1);
});
test('world depth-only gesture is truly recognized; camera translation and 2D-only fake movement do not fire',()=>{
 const d=new UpperTiming(),p=bodyPose([.9,.1,.8],[-.6,-.7,0]),before=upperPose(p,p.flat.unit,profile.worldWidth);assert.equal(before.space,'world-v2');assert.ok(before.r[2]>.7);
 let pitch=null;for(let t=0;t<1200;t+=40){const z=t<500?.8:Math.max(-.9,.8-(t-500)/150);const p=bodyPose([.9,.1,z],[-.6,-.7,0]);p.flat.rw=pt(.18,.02,0);pitch=d.update(p,'pitch',t,{throwHand:'r'})||pitch;}assert.equal(pitch?.kind,'pitch');
 d.reset();for(let t=0;t<800;t+=40){const p=bodyPose([.9,.1,0],[.7,.1,0],{translation:[t/400,0,t/500]});p.flat.lw.x-=t/1000;p.flat.rw.x-=t/1000;assert.equal(d.update(p,'swing',t),null)}
 d.reset();let swing=null;for(let t=0;t<450;t+=30){const z=.9-t/120,p=bodyPose([.8,.1,z],[.6,.1,z-.15]);p.flat.lw.z=0;p.flat.rw.z=0;swing=d.update(p,'swing',1000+t)||swing}assert.equal(swing?.kind,'swing');
});
test('depth view uses volumetric gradients and torso faces; rotation changes projected measured arm geometry',()=>{
 const events=[],g=new Proxy({createRadialGradient(){return{addColorStop(){}}},createLinearGradient(){return{addColorStop(){}}},moveTo(x,y){events.push([x,y])},lineTo(x,y){events.push([x,y])},arc(x,y,r){events.push([x,y,r])}},{get:(o,k)=>o[k]||(()=>{})});
 const c={width:900,height:460,getContext:()=>g};const p=snapshotPose(bodyPose([.85,.05,-.6],[-.85,-.4,.2]),profile);
 assert.equal(renderReplay(c,p,0),true);const a=JSON.stringify(events);events.length=0;assert.equal(renderReplay(c,p,Math.PI/2),true);assert.notEqual(JSON.stringify(events),a);assert.equal(renderReplay(c,null,0),false);
});
