import test from 'node:test';import assert from 'node:assert/strict';import {categoryKind,makeAtlasIcon,makeCore} from '../site-map-models.js';
const categories=['공부','공모전·데이터','AI·웹개발','게임','음악','환경·취업','생활·여행'];
test('seven distinct semantic models',()=>assert.equal(new Set(categories.map(categoryKind)).size,7));
test('category and project variants are non-empty real 3D meshes',()=>{for(const c of categories){const a=makeAtlasIcon(c,true),b=makeAtlasIcon(c,false);const count=g=>{let n=0;g.traverse(o=>{if(o.isMesh){assert(o.geometry.attributes.position.count>0);n++}});return n};assert(count(a)>4);assert(count(b)>count(a));}});
test('central drawer model has stacked 3D geometry',()=>assert(makeCore().children.filter(o=>o.isMesh).length>=7));
