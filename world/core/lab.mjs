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
// 배출량 산정표: 배출 범위(0 직접, 1 간접, 2 조직경계 밖)와 단위 환산을 고른다. 발열량과 계수는 연습용으로 정한 값이다
export const DIV=[1e3,1e6,1e9];
export function inventory(seed){const r=rng(seed),n=(a,b,s)=>Math.round((a+r()*(b-a))/s)*s;return[{n:'보일러 도시가스',v:n(40000,190000,500),u:'Nm³',h:38.9,f:56100,sc:0,dv:2,w:'회사 보일러에서 직접 태운 연료입니다. MJ를 TJ로, kg을 t으로 바꿉니다.'},{n:'회사 차량 경유',v:n(4000,26000,100),u:'L',h:35.2,f:74100,sc:0,dv:2,w:'회사가 운행하는 차량의 연료라 직접배출입니다.'},{n:'사무동 전력',v:n(210000,880000,1000),u:'kWh',h:1,f:.46,sc:1,dv:0,w:'사서 쓴 전기는 간접배출입니다. 계수가 kg/kWh이므로 1,000으로 나눕니다.'},{n:'외부 택배사 차량 경유',v:n(3000,15000,100),u:'L',h:35.2,f:74100,sc:2,dv:2,w:'다른 회사가 운행하는 차량이라 조직경계 밖입니다.'}]}
export const emit=(x,dv)=>x.v*x.h*x.f/DIV[dv];
export function audit(rows,p){const bad=rows.map((x,i)=>p[i].sc!==x.sc?'sc':x.sc<2&&p[i].dv!==x.dv?'dv':'').map((e,i)=>e&&[i,e]).filter(Boolean),t=[0,0];rows.forEach(x=>{if(x.sc<2)t[x.sc]+=emit(x,x.dv)});return{ok:!bad.length,bad,direct:t[0],indirect:t[1]}}
// 비교 전 점검: 0 일치, 1 조정 필요, 2 비교 유보. 자료는 [기준연도, 범위, 값]
export const CARDS=[[['2025년','사업장 전체','812 tCO₂eq'],['2025년','사업장 전체','790 tCO₂eq'],0,'연도, 범위, 단위가 모두 같습니다.'],[['2025년','사업장 전체','640 tCO₂eq'],['2025년','사업장 전체','655,000 kgCO₂eq'],1,'kg을 t으로 바꾸면 비교할 수 있습니다.'],[['2025년','사업장 전체','1,204 tCO₂eq'],['2025년','표시 없음','1,180 tCO₂eq'],2,'한쪽 자료에 조직경계가 적혀 있지 않습니다.'],[['2025년','사업장 전체, 생산량 5,000t','900 tCO₂eq'],['2025년','사업장 전체','제품 1t당 0.21 tCO₂eq'],1,'생산량이 있으므로 총량을 원단위로 바꿀 수 있습니다.'],[['표시 없음','사업장 전체','430 tCO₂eq'],['2025년','사업장 전체','512 tCO₂eq'],2,'한쪽 자료에 기준연도가 적혀 있지 않습니다.'],[['2024년','법인 전체','3,310 tCO₂eq'],['2024년','법인 전체','3,275 tCO₂eq'],0,'연도, 범위, 단위가 모두 같습니다.']];
// 순서 맞추기
export const ORDERS={sewage:{t:'하수 처리 순서',l:['침사지','1차 침전지','생물반응조','2차 침전지','소독조'],w:['모래와 큰 찌꺼기를 거른다','가라앉는 고형물을 뺀다','미생물이 유기물을 분해한다','미생물 덩어리를 가라앉힌다','세균을 줄여 내보낸다']},strata:{t:'미사리 유적의 시대 순서',l:['빗살무늬토기','민무늬토기','한성백제 집터'],w:['신석기 시대','청동기 시대','백제 한성기']}};
export function shuffle(n,seed){const r=rng(seed),a=Array.from({length:n},(_,i)=>i);do for(let i=n-1;i>0;i--){const j=r()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]]}while(a.every((v,i)=>v===i));return a}
// 온라인 판매글 감시: 1 신고, 0 통과
export const POSTS=[['공업용 염산 소분해서 보냅니다. 신분 확인은 안 합니다.',1,'구매자를 확인하지 않고 판다고 적었습니다.'],['식물 영양제 1L 새 제품입니다. 성분표 사진을 올립니다.',0,'성분을 밝힌 일반 제품입니다.'],['수입 살충 원액. 표시는 떼고 보냅니다. 문의는 메신저로만 받습니다.',1,'표시를 없애고 거래 기록을 남기지 않으려 합니다.'],['주방용 베이킹소다 5kg 나눔합니다.',0,'유해화학물질이 아닌 생활용품입니다.'],['메탄올 말통 직거래. 용도는 묻지 않습니다.',1,'용도와 구매자를 확인하지 않는 거래입니다.'],['미술용 수채 물감 24색, 거의 새것입니다.',0,'일반 문구류입니다.']];
