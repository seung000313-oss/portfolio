import test from'node:test';import assert from'node:assert/strict';import fs from'node:fs';
import*as T from'../core/tram.mjs';import{CN}from'../core/sites.mjs';
const D=JSON.parse(fs.readFileSync(new URL('../geo/seoul/tram.json',import.meta.url)));
test('트램 선로: 끊기거나 급히 솟지 않는다',()=>{for(const k of['a','b']){const q=D[k];assert.equal(q.length%3,0);assert.ok(q.every(Number.isFinite));for(let i=3;i<q.length;i+=3){const h=Math.hypot(q[i]-q[i-3],q[i+2]-q[i-1]);assert.ok(h>0&&h<30,`${k} ${i} ${h}`);assert.ok(Math.abs(q[i+1]-q[i-2])/h<.2,`${k} ${i} 기울기`)}}});
test('트램 정류장: 방향마다 차례대로 있고 선로 안에 있다',()=>{for(const k of['a','b']){const l=T.line(D[k]),S=T.stopsOf(D,k);assert.ok(S.length>20);S.forEach((s,i)=>{assert.ok(s.d<=l.L+1,s.n);if(i)assert.ok(s.d-S[i-1].d>T.LEN,`${S[i-1].n} ${s.n}`)})}});
test('트램 운행: 모든 정류장에 서고 끝에서 돌아온다',()=>{for(const k of['a','b']){const l=T.line(D[k]),S=T.stopsOf(D,k),c={s:1,v:0,w:0},seen=new Set;let e;for(let i=0;i<2e5&&e!=='turn';i++){e=T.step(c,l,S,.1);assert.ok(c.v>=0&&c.v<=T.VMAX+.01);if(e==='stop')seen.add(c.at)}assert.equal(e,'turn',k);assert.equal(seen.size,new Set(S.filter(s=>s.d<l.L-1).map(s=>s.n)).size,k)}});
test('트램: 앞이 막히면 선다',()=>{const l=T.line(D.a),c={s:300,v:14,w:0};for(let i=0;i<100;i++)T.step(c,l,[],.1,0);assert.equal(c.v,0)});
test('청량리 탑: 바닥 꼴이 닫힌 도형이고 높이가 있다',()=>{assert.ok(CN.tw.length>9);for(const[h,k,q]of CN.tw){assert.ok(h>=140&&h<260&&k>=0&&k<4);assert.ok(q.length>=8&&q.length%2===0)}});
