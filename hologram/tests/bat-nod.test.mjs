import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BatNod} from '../ball.mjs';
import {Major} from '../major.js';
const pose=(d=0,tilt=0,scale=1,visible=1)=>{
 const point=(x,y,v=1)=>({x:x*scale,y:y*scale,z:0,v});
 return {unit:.2*scale,no:point(0,.15+d,visible),lx:point(-.05,.16+tilt),rx:point(.05,.16-tilt),ls:point(-.1,0),rs:point(.1,0),lw:point(-.1,-.3),rw:point(.1,-.3),le:point(-.1,-.15),re:point(.1,-.15)};
};
const cycle=(run,offset,signal=(a)=>-.03*a,scale=1)=>{for(let i=0;i<36;i++){const t=i*33,a=t>300&&t<700?Math.sin((t-300)/400*Math.PI):0;run(pose(signal(a,t),0,scale),offset+t);}};
test('one complete downward nod triggers once at near/far camera distances, upward nod and jitter do not',()=>{
 for(const scale of [.5,1,1.8]){
  const detector=new BatNod();let n=0;cycle((f,now)=>n+=Number(detector.update(f,now)),1000,undefined,scale);assert.equal(n,1);
 }
 for(const signal of [a=>.03*a,(_,t)=>.004*Math.sin(t),(_,t)=>t>300?-.03:0]){
   const d=new BatNod();let n=0;cycle((f,now)=>n+=Number(d.update(f,now)),1000,signal);assert.equal(n,0);
 }
 const d=new BatNod();let n=0;for(let i=0;i<36;i++){const t=i*33;n+=Number(d.update(pose(0,t>300&&t<700?.025*Math.sin((t-300)/400*Math.PI):0),1000+t));}assert.equal(n,0);
});
test('native ready dispatch is once per bat-ready phase; new pitch can start after swing/busy; pitch nod still cycles',()=>{
 const orig={location:globalThis.location,document:globalThis.document};globalThis.location={origin:'http://localhost'};globalThis.document={getElementById:()=>null};
 try{
 const state={phase:'bat-ready',role:'bat'},calls=[];
 const body={paused:false,cal:{profile:{width:.2}},video:{srcObject:{}}};
 const api={version:1,state:()=>state,act:k=>{calls.push(['action',k]);return true},cycle:n=>{calls.push(['cycle',n]);return true},aim:()=>true,pause:()=>true};
 const m=new Major({frame:{contentWindow:{location:{origin:'http://localhost'},N9Hologram:api}}},body);
 const see=(p,t)=>m.see({core:true,flat:p},t);
 const actions=()=>calls.filter(x=>x[0]==='action'&&x[1]==='ready').length;
 const stance=(t)=>{for(let i=0;i<30;i++){const f=pose();f.lw={x:.17,y:.02,z:0,v:1};f.rw={x:.22,y:.04,z:0,v:1};f.le={x:.11,y:-.09,z:0,v:1};f.re={x:.22,y:-.08,z:0,v:1};see(f,t+i*33)}};
 cycle(see,1000);assert.equal(actions(),0);stance(2400);assert.equal(actions(),1);assert.equal(m.press(),false);
 state.phase='swing';m.frame();cycle(see,3800);assert.equal(actions(),1);
 state.phase='busy';m.frame();cycle(see,5200);assert.equal(actions(),1);
 state.phase='bat-ready';m.frame();stance(6600);assert.equal(actions(),2);
 state.phase='pitch';state.role='pitch';m.frame();cycle(see,8000);assert.equal(actions(),2);assert.ok(calls.some(x=>x[0]==='cycle'&&x[1]===1));
 state.phase='bat-ready';state.role='bat';m.frame();body.video.srcObject=null;cycle(see,9400);assert.equal(actions(),2);
 body.video.srcObject={};body.paused=true;cycle(see,10800);assert.equal(actions(),2);
 body.paused=false;body.cal.profile=null;cycle(see,12200);assert.equal(actions(),2);
 body.cal.profile={width:.2};stance(13600);assert.equal(actions(),3);
 }finally{if(orig.location===undefined)delete globalThis.location;else globalThis.location=orig.location;if(orig.document===undefined)delete globalThis.document;else globalThis.document=orig.document;}
});
test('head tracking interruption does not complete half a nod',()=>{
 const d=new BatNod();for(let i=0;i<10;i++)assert.equal(d.update(pose(),1000+i*33),false);
 for(let i=10;i<16;i++)assert.equal(d.update(pose(-.03),1000+i*33),false);
 assert.equal(d.update(pose(-.03,0,1,0),1600),false);
 for(let i=0;i<10;i++)assert.equal(d.update(pose(),1633+i*33),false);
});
