export const STORAGE_KEY='hologram.siteMap.private.v1';
const safeText=(v,max=140)=>typeof v==='string'?v.trim().slice(0,max):'';
export function safeUrl(raw){
  if(typeof raw!=='string'||raw.length>2048)return null;
  try{const u=new URL(raw);return u.protocol==='https:'&&!u.username&&!u.password?u.href:null}catch{return null}
}
export function normalizeMap(raw,{privateImport=false}={}){
  if(!raw||raw.schemaVersion!==1||!Array.isArray(raw.projects)||raw.projects.length>250||!raw.projects.length)throw Error('지원하는 사이트 지도 파일이 아닙니다.');
  const categories=new Set(), projects=[], ids=new Set();
  for(const p of raw.projects){
    if(!p||typeof p!=='object')continue;
    const id=safeText(p.id),title=safeText(p.title),category=safeText(p.category,50)||'미분류';
    if(!id||!title||ids.has(id))continue;
    const url=(privateImport||p.access==='public')?safeUrl(p.url):null;
    projects.push({id,title,category,url,summary:safeText(p.summary,400),access:p.access==='public'?'public':'owner-only'});
    ids.add(id);categories.add(category);
  }
  if(!projects.length)throw Error('사이트 항목이 없습니다.');
  return {schemaVersion:1,snapshotDateKst:safeText(raw.snapshotDateKst,30),catalogRevision:Number.isInteger(raw.catalogRevision)?raw.catalogRevision:null,source:{url:safeUrl(raw.source?.url),title:safeText(raw.source?.title)},categories:[...categories],projects};
}
export function readPrivate(storage){
  try{const raw=storage.getItem(STORAGE_KEY);return raw?normalizeMap(JSON.parse(raw),{privateImport:true}):null}catch{return null}
}
export function savePrivate(storage,raw){
  const map=normalizeMap(raw,{privateImport:true});storage.setItem(STORAGE_KEY,JSON.stringify(map));return map
}
export function radialLayout(n,radius=2.7){
  if(!Number.isInteger(n)||n<0||n>250)throw RangeError('invalid node count');
  return Array.from({length:n},(_,i)=>{
    const a=2*Math.PI*i/Math.max(1,n)+Math.PI/2;
    const wave=.28*Math.sin(a*2);
    return [Math.cos(a)*radius,Math.sin(a)*radius*.67,wave+.43*Math.cos(a)];
  });
}

