import test from 'node:test';import assert from 'node:assert/strict';
import {snapRadius,nearAnchor,pairTransform,drawAnchor} from '../object-control.mjs';
import {describeMotion} from '../motion-hud.mjs';
test('anchor snap scales within screen-relative limits and requires actual center overlap',()=>{
  for(const [w,h] of [[390,844],[1280,800],[1920,1080]]){const r=snapRadius(60,w,h);assert.ok(r>=Math.min(w,h)*.037&&r<=Math.min(w,h)*.09);assert.ok(nearAnchor({x:100+r*.95,y:100},{x:100,y:100,r}));assert.equal(nearAnchor({x:100+r*1.1,y:100},{x:100,y:100,r}),false);}
  assert.equal(nearAnchor({x:NaN,y:0},{x:0,y:0,r:10}),false);
});
test('both-hand ratio clamps scale and rotates either movement direction',()=>{
  assert.deepEqual(pairTransform({x:100,y:0},50,0,1),{size:2,angle:-0});
  assert.equal(pairTransform({x:0,y:50},50,0,1).angle,-Math.PI/2);
  assert.equal(pairTransform({x:1000,y:0},50,0,1).size,3.5);
  assert.equal(pairTransform({x:1,y:0},50,0,1).size,.5);
  assert.equal(pairTransform({x:20,y:10},0,0,1),null);
});
test('anchor drawing shows both idle and valid-drop feedback',()=>{const seen=[],g=new Proxy({},{get(_,k){return (...args)=>seen.push([k,...args]);}});drawAnchor(g,{x:80,y:90,r:25},{x:200,y:300},false);drawAnchor(g,{x:80,y:90,r:25},{x:80,y:90},true);assert.ok(seen.some(a=>a[0]==='fillText'&&a[1]==='결합 위치'));assert.ok(seen.some(a=>a[0]==='fillText'&&a[1]==='놓으면 결합'));});
test('selected part, deliberate one/all join and snap feedback are distinct',()=>{const s={mode:'split',camera:true,seen:true,selected:'바퀴'};assert.match(describeMotion(s).label,/바퀴/);assert.match(describeMotion({...s,pose:'v'}).detail,/이 부품 결합/);assert.match(describeMotion({...s,pose:'fist'}).detail,/전체 결합/);assert.equal(describeMotion({...s,snap:true,pointer:{mode:'part',part:'바퀴'}}).label,'결합 위치 도착');assert.match(describeMotion({...s,selected:null,pose:'v'}).detail,/먼저/);});
