/* 거점마다 하는 짧은 실무 과제의 규칙. 수치와 게시글은 모두 연습용으로 지어낸 값이다. */
import {rng} from './rng.mjs';
// 화학적 산소요구량(과망간산칼륨법): COD(mg/L) = (b-a) × f × 1000/V × 0.2
export const cod=(b,a,f,V)=>(b-a)*f*1000/V*.2;
export function sample(seed){const r=rng(seed),V=r.pick([25,50,100]),a=+(.1+r()*.1).toFixed(2),f=+(.98+r()*.04).toFixed(3),b=+(a+2.2+r()*3.4).toFixed(2);return{V,a,f,b,cod:cod(b,a,f,V)}}
export const color=(ml,b)=>{const d=ml-b;return d<-.05?0:d<=.12?1:2}; // 0 무색, 1 엷은 홍색(종말점), 2 지나침
export const judgeCod=(s,read,ans)=>({read:Math.abs(read-s.b)<=.15,calc:Math.abs(ans-cod(read,s.a,s.f,s.V))<=Math.max(.1,s.cod*.02)});
// 배출량 원자료 검토
const SITE=['1공장','2공장','물류창고','연구동','기숙사'];
export function ledger(seed){const r=rng(seed),rows=SITE.map(s=>{const v=Math.round((120+r()*700)*10)/10;return{site:s,src:'전력',v,u:'MWh',prev:Math.round(v*(.93+r()*.14)*10)/10,year:2026,doc:'고지서'}});const bad=[],free=[0,1,2,3,4];const take=()=>free.splice(r()*free.length|0,1)[0];let i=take();rows[i].u='kWh';bad.push([i,'단위가 다릅니다. 전년과 값은 비슷한데 kWh로 적혀 있습니다.']);i=take();rows[i].v=+(rows[i].v*10).toFixed(1);bad.push([i,'전년보다 열 배 큽니다. 소수점 위치를 확인해야 합니다.']);i=take();r()<.5?(rows[i].doc='없음',bad.push([i,'증빙 문서가 없습니다.'])):(rows[i].year=2025,bad.push([i,'산정 연도와 자료 연도가 다릅니다.']));return{rows,bad}}
export function review(l,pick){const B=new Set(l.bad.map(b=>b[0])),P=new Set(pick),hit=[...P].filter(i=>B.has(i)).length;return{hit,miss:B.size-hit,wrong:P.size-hit,ok:hit===B.size&&P.size===B.size}}
// 순서 맞추기
export const ORDERS={sewage:{t:'하수 처리 순서',l:['침사지','1차 침전지','생물반응조','2차 침전지','소독조'],w:['모래와 큰 찌꺼기를 거른다','가라앉는 고형물을 뺀다','미생물이 유기물을 분해한다','미생물 덩어리를 가라앉힌다','세균을 줄여 내보낸다']},strata:{t:'미사리 유적의 시대 순서',l:['빗살무늬토기','민무늬토기','한성백제 집터'],w:['신석기 시대','청동기 시대','백제 한성기']}};
export function shuffle(n,seed){const r=rng(seed),a=Array.from({length:n},(_,i)=>i);do for(let i=n-1;i>0;i--){const j=r()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]]}while(a.every((v,i)=>v===i));return a}
// 온라인 판매글 감시: 1 신고, 0 통과
export const POSTS=[['공업용 염산 소분해서 보냅니다. 신분 확인은 안 합니다.',1,'구매자를 확인하지 않고 판다고 적었습니다.'],['식물 영양제 1L 새 제품입니다. 성분표 사진을 올립니다.',0,'성분을 밝힌 일반 제품입니다.'],['수입 살충 원액. 표시는 떼고 보냅니다. 문의는 메신저로만 받습니다.',1,'표시를 없애고 거래 기록을 남기지 않으려 합니다.'],['주방용 베이킹소다 5kg 나눔합니다.',0,'유해화학물질이 아닌 생활용품입니다.'],['메탄올 말통 직거래. 용도는 묻지 않습니다.',1,'용도와 구매자를 확인하지 않는 거래입니다.'],['미술용 수채 물감 24색, 거의 새것입니다.',0,'일반 문구류입니다.']];
