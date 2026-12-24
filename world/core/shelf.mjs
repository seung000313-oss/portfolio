/* 사이트 서랍 목록(../site-shelf.json)을 이 도시의 구역과 전시대로 바꾼다. 규칙은 ../SITE-SHELF.md를 따른다. */
// 분류마다 어느 거점 옆에 둘지, 표지 색
export const ZONES={'zone-1':['korea','#8a1526'],'zone-2':['ddp','#4a3a86'],'zone-3':['union','#14509a'],'zone-4':['jamsil','#0c6b4a'],'zone-5':['hall','#a2521a'],'zone-6':['yeouido','#1d6f7a'],'zone-7':['lake','#6b6420']};
const str=(v,n)=>typeof v==='string'&&v.length>0&&v.length<=n;
// 공개된 https 주소만 실행할 수 있다. 나머지는 설명만 보여 준다
export const runnable=p=>p.access==='public'&&/^https:\/\/[a-z0-9.-]+\//.test(p.url||'')?p.url:null;
export function shelf(j){if(j?.schemaVersion!==1||!Array.isArray(j.categories)||!Array.isArray(j.projects))return[];const seen=new Set;return j.categories.filter(c=>ZONES[c.id]&&str(c.name,30)).map(c=>({id:c.id,n:c.name,stop:ZONES[c.id][0],c:ZONES[c.id][1],p:j.projects.filter(p=>p.suggestedForPortfolio===true&&p.category===c.name&&/^[a-z0-9-]{1,40}$/.test(p.id)&&str(p.title,60)&&str(p.summary,200)&&!seen.has(p.id)&&seen.add(p.id)).map(p=>({id:p.id,t:p.title,d:p.summary,u:runnable(p),z:c.id}))})).filter(z=>z.p.length)}
