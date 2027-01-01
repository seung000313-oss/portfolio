import {test} from 'node:test';import assert from 'node:assert/strict';
import {LivePose,BatReady,LiveThrow,LiveSwing} from '../retarget.mjs';
import {safeProfile,safeMotion,loadTracking,saveTracking,Body} from '../body.js';
import {Major} from '../major.js';
const point=(x,y,z=0,v=1)=>({x,y,z,v});
function frame(scale=1,kind='bat',delta=0){
 const f={unit:.2*scale,ls:point(-.1*scale,0),rs:point(.1*scale,0),le:point(.11*scale,-.09*scale),re:point(.22*scale,-.08*scale),lw:point((.17+delta)*scale,.02*scale),rw:point((.22+delta)*scale,.04*scale),no:point(0,.17*scale),lx:point(-.03*scale,.15*scale),rx:point(.03*scale,.15*scale)};
 if(kind==='idle'){f.lw=point(-.1*scale,-.4*scale);f.rw=point(.1*scale,-.4*scale)}
 return f;
}
test('camera-scale independent stable batting readiness; no idle/nod/moving/missing hand false trigger',()=>{
 for(const scale of [.45,1,1.8]){const d=new BatReady();for(let i=0;i<15;i++)assert.equal(d.update(frame(scale),i*33),false);assert.equal(d.update(frame(scale),528),true);assert.equal(d.progress,1)}
 const d=new BatReady();for(let i=0;i<40;i++){const f=frame(1,'idle');f.no.y+=Math.sin(i);assert.equal(d.update(f,i*33),false)}
 for(let i=0;i<40;i++){const f=frame(1,'bat',i%2?.06:-.06);assert.equal(d.update(f,2000+i*33),false)}
 for(let i=0;i<40;i++){const f=frame();f.rw.v=.2;assert.equal(d.update(f,4000+i*33),false)}
});
test('pitch begins only after a primed arm moves quickly forward, not during raising or idle',()=>{
 const d=new LiveThrow();let n=0;
 for(let i=0;i<12;i++){const f=frame();f.rw=point(.10+i*.015,-.4+i*.04,.25);f.re=point(.2,0);if(d.update(f,i*33,4.2,'R'))n++}
 assert.equal(n,0);
 let hit=null;for(let i=0;i<9;i++){const f=frame();f.rw=point(.3-i*.04,.09-i*.025,.25-i*.08);f.re=point(.2,0);hit=d.update(f,400+i*33,4.2,'R')||hit}
 assert.ok(hit);assert.equal(hit.arm,'r');assert.ok(hit.speed>2.5);
});
test('swing requires rapid horizontal/depth travel rather than slow vertical gesture',()=>{
 const d=new LiveSwing();let h=null;
 for(let i=0;i<14;i++){const f=frame(1,'bat',-.03*i);h=d.update(f,1000+i*33,.95)||h}
 assert.ok(h);assert.equal(h.dir,-1);
 const v=new LiveSwing();for(let i=0;i<20;i++){const f=frame();f.rw.y+=i*.04;f.lw.y+=i*.04;assert.equal(v.update(f,i*33,.95),null)}
});
test('normalized solid joints track wrists and lower body, with missing landmarks omitted',()=>{
 const s={ls:point(-.21,.48,.01),rs:point(.21,.48,.01),le:point(-.27,.34,.04),re:point(.35,.56,.22),lw:point(-.30,.20,.09),rw:point(.39,.77,.13),no:point(0,.72,0),lh:point(-.14,0,0),rh:point(.14,0,0),lk:point(-.19,-.4,0),rk:point(.17,-.39,.1),la:point(-.19,-.8,0),ra:point(.19,-.8,.15),lf:point(-.19,-.81,-.12),rf:point(.19,-.81,.04)};
 const p={core:true,profile:{worldWidth:.42,torso:.48},solid:s,flat:{...s}},r=new LivePose();
 const a=r.update(p,'pitch','R',1000);assert.ok(a.legs);assert.ok(a.points.rw[1]>a.points.rs[1]);assert.ok(a.points.ls[0]>a.points.rs[0]);
 const b=r.update({...p,solid:{...s,rw:point(.15,.23,-.3)}},'pitch','R',1033);assert.ok(b.points.rw[1]<a.points.rw[1]);assert.ok(b.points.rw[2]>a.points.rw[2]);
 const c=r.update({...p,flat:{...s,ra:point(0,0,0,0),lw:point(0,0,0,0)}},'pitch','R',1066);assert.equal(c.legs,false);assert.equal(c.points.lw,undefined);
});
test('calibration storage retains only bounded numeric values and restores across reset',()=>{
 const data=new Map(),store={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)},p={width:.22,worldWidth:.4,torso:.5,head:.75};
 assert.equal(safeProfile({...p,worldWidth:3}),null);assert.deepEqual(safeMotion({throwSpeed:4,swingSpan:1.1,raw:'secret'}),{throwSpeed:4,swingSpan:1.1});
 saveTracking(store,p,{throwSpeed:4,swingSpan:1.1,raw:'secret'});assert.deepEqual(loadTracking(store),{profile:p,motion:{throwSpeed:4,swingSpan:1.1}});assert.ok(![...data.values()][0].includes('secret'));
 const old=globalThis.localStorage;Object.defineProperty(globalThis,'localStorage',{configurable:true,value:store});
 try{const body=new Body({}, {getContext:()=>({clearRect(){}})});assert.deepEqual(body.cal.profile,p);body.beginCal();body.cancelGuide();assert.equal(body.scan.profile.throwSpeed,4);body.reset();assert.equal(body.cal.profile.worldWidth,.4);assert.equal(body.scan.profile.swingSpan,1.1)}finally{Object.defineProperty(globalThis,'localStorage',{configurable:true,value:old})}
});
test('Major uses native engine timing without joint packets and stable readiness once, suppresses nod and stops when camera is off',()=>{
 const oldL=globalThis.location,oldD=globalThis.document;globalThis.location={origin:'http://localhost'};globalThis.document={getElementById:()=>null};
 try{const calls=[],state={phase:'bat-ready',role:'bat',hand:'R'},body={paused:false,cal:{profile:{width:.2,worldWidth:.4,torso:.5,head:.8}},video:{srcObject:{}}},api={version:1,state:()=>state,act:(...a)=>{calls.push(a);return true},pose:p=>calls.push(['pose',p]),clearPose:()=>calls.push(['clear']),aim:()=>true,cycle:()=>true,pause:()=>true};
 const m=new Major({frame:{contentWindow:{location:{origin:'http://localhost'},N9Hologram:api}}},body);
 const see=(f,t)=>m.see({core:true,flat:f,solid:{...f,lh:point(-.1,-.4),rh:point(.1,-.4)},profile:body.cal.profile},t),count=()=>calls.filter(a=>a[0]==='ready').length;
 for(let i=0;i<30;i++)see(frame(1,'idle'),1000+i*33);assert.equal(count(),0);
 for(let i=0;i<30;i++)see(frame(),2200+i*33);assert.equal(count(),1);assert.ok(!calls.some(a=>a[0]==='pose'));
 state.phase='swing';m.frame();for(let i=0;i<14;i++)see(frame(1,'bat',-.03*i),3500+i*33);assert.equal(calls.filter(a=>a[0]==='swing').length,1);
 state.phase='bat-ready';m.frame();body.video.srcObject=null;for(let i=0;i<30;i++)see(frame(),4500+i*33);assert.equal(count(),1);
 }finally{globalThis.location=oldL;globalThis.document=oldD}
});
