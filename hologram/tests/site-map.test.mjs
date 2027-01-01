import test from 'node:test';import assert from 'node:assert/strict';import {normalizeMap, safeUrl, radialLayout,savePrivate,readPrivate,STORAGE_KEY} from '../site-map-data.mjs';
const raw={schemaVersion:1,source:{url:'https://example.com/'},projects:[{id:'one',title:'공부',category:'study',access:'owner-only',url:'https://example.com/private'},{id:'two',title:'public',category:'study',access:'public',url:'https://example.com/open'}]};
test('public manifest does not expose private item URL',()=>{assert.equal(normalizeMap(raw).projects[0].url,null);assert.ok(normalizeMap(raw).projects[1].url)});
test('owner file import persists only in supplied storage',()=>{const d=new Map(),storage={setItem:(k,v)=>d.set(k,v),getItem:k=>d.get(k)};const p=savePrivate(storage,raw);assert.ok(d.has(STORAGE_KEY));assert.equal(readPrivate(storage).projects[0].url,p.projects[0].url)});
test('unsafe protocols and embedded credentials refused',()=>{for(const x of ['javascript:alert(1)','data:text/html,x','http://example.com','https://user:pass@example.com','//example.com','file:///tmp/a'])assert.equal(safeUrl(x),null)});
test('dedupe and sanitize malformed project values',()=>{assert.equal(normalizeMap({...raw,projects:[...raw.projects,...raw.projects,null,{id:'x'}]}).projects.length,2);assert.throws(()=>normalizeMap({schemaVersion:1,projects:[]}))});
test('radial layout supplies genuine third dimension for every set',()=>{for(let i=1;i<=60;i++){const p=radialLayout(i);assert.equal(p.length,i);assert(p.flat().every(Number.isFinite));if(i>2)assert(new Set(p.map(x=>x[2])).size>1)}});

