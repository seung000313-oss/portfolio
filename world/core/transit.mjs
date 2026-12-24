/* 전철 노선과 길 찾기. 역 이름은 geo의 extra.json과 같다. 지도 밖으로 나가는 구간은 LONG에 걸리는 시간을 적는다. */
const w=s=>s.split(' ');
export const LINES=[
{id:'1',n:'1호선',c:'#0052a4',s:[w('석계 신이문 외대앞 회기 청량리 제기동 신설동 동묘앞 동대문 종로5가 종로3가 종각 시청 서울역 남영 용산 노량진 대방 신길 영등포 신도림 구로 가산디지털단지 서정리 평택지제 평택'),w('신도림 구로 구일')]},
{id:'2',n:'2호선',c:'#00a84d',s:[w('시청 을지로입구 을지로3가 을지로4가 동대문역사문화공원 신당 상왕십리 왕십리 한양대 뚝섬 성수 건대입구 구의 강변 잠실나루 잠실 잠실새내 종합운동장 삼성 선릉 역삼 강남 교대 서초 방배 사당 낙성대 서울대입구 봉천 신림 신대방 구로디지털단지 대림 신도림 문래 영등포구청 당산 합정 홍대입구 신촌 이대 아현 충정로 시청'),w('성수 용답 신답 용두 신설동'),w('신도림 도림천 양천구청')]},
{id:'3',n:'3호선',c:'#ef7c1c',s:[w('불광 녹번 홍제 무악재 독립문 경복궁 안국 종로3가 을지로3가 충무로 동대입구 약수 금호 옥수 압구정 신사 잠원 고속터미널 교대 남부터미널 양재 매봉 도곡 대치 학여울 대청 일원 수서 가락시장 경찰병원 오금')]},
{id:'4',n:'4호선',c:'#00a5de',s:[w('미아사거리 길음 성신여대입구 한성대입구 혜화 동대문 동대문역사문화공원 충무로 명동 회현 서울역 숙대입구 삼각지 신용산 이촌 동작 총신대입구 사당')]},
{id:'5',n:'5호선',c:'#996cac',s:[w('목동 오목교 양평 영등포구청 영등포시장 신길 여의도 여의나루 마포 공덕 애오개 충정로 서대문 광화문 종로3가 을지로4가 동대문역사문화공원 청구 신금호 행당 왕십리 마장 답십리 장한평 군자 아차산 광나루 천호 강동 길동 굽은다리 명일 고덕 상일동 강일 미사 하남풍산 하남시청 하남검단산'),w('강동 둔촌동 올림픽공원 방이 오금 개롱 거여 마천')]},
{id:'6',n:'6호선',c:'#cd7c2f',s:[w('응암 새절 증산 디지털미디어시티 월드컵경기장 마포구청 망원 합정 상수 광흥창 대흥 공덕 효창공원앞 삼각지 녹사평 이태원 한강진 버티고개 약수 청구 신당 동묘앞 창신 보문 안암 고려대 월곡 상월곡 돌곶이 석계')]},
{id:'7',n:'7호선',c:'#747f00',s:[w('먹골 중화 상봉 면목 사가정 용마산 중곡 군자 어린이대공원 건대입구 자양 청담 강남구청 학동 논현 반포 고속터미널 내방 총신대입구 남성 숭실대입구 상도 장승배기 신대방삼거리 보라매 신풍 대림 남구로 가산디지털단지 철산')]},
{id:'8',n:'8호선',c:'#e6186c',s:[w('동구릉 구리 장자호수공원 암사역사공원 암사 천호 강동구청 몽촌토성 잠실 석촌 송파 가락시장 문정 장지 복정')]},
{id:'9',n:'9호선',c:'#a89a72',s:[w('증미 등촌 염창 신목동 선유도 당산 국회의사당 여의도 샛강 노량진 노들 흑석 동작 구반포 신반포 고속터미널 사평 신논현 언주 선정릉 삼성중앙 봉은사 종합운동장 삼전 석촌고분 석촌 송파나루 한성백제 올림픽공원 둔촌오륜 중앙보훈병원')]},
{id:'SB',n:'수인분당선',c:'#d9a400',s:[w('청량리 왕십리 서울숲 압구정로데오 강남구청 선정릉 선릉 한티 도곡 구룡 개포동 대모산입구 수서 복정')]},
{id:'DX',n:'신분당선',c:'#d4003b',s:[w('신사 논현 신논현 강남 양재')]},
{id:'GJ',n:'경의중앙선',c:'#4aa487',s:[w('한국항공대 수색 디지털미디어시티 가좌 홍대입구 서강대 공덕 효창공원앞 용산 이촌 서빙고 한남 옥수 응봉 왕십리 청량리 회기 중랑 상봉 망우 양원 구리 도농 양정 덕소 도심 팔당')]},
{id:'GC',n:'경춘선',c:'#0c8e72',s:[w('상봉 망우 신내')]},
{id:'AR',n:'공항철도',c:'#0090d2',s:[w('디지털미디어시티 홍대입구 공덕 서울역')]},
{id:'UI',n:'우이신설선',c:'#8d9a2b',s:[w('북한산보국문 정릉 성신여대입구 보문 신설동')]},
{id:'SL',n:'신림선',c:'#6789ca',s:[w('샛강 대방 서울지방병무청 보라매 보라매공원 보라매병원 당곡 신림 서원 서울대벤처타운')]},
{id:'SRT',n:'SRT',c:'#5b2346',t:1,s:[w('수서 평택지제')]},
{id:'KR',n:'일반열차',c:'#c8402f',t:1,s:[w('서울역 용산 영등포 평택')]}];
export const LONG={'가산디지털단지|서정리':58,'서정리|평택지제':5,'평택지제|평택':4,'수서|평택지제':20,'영등포|평택':48,'서울역|용산':4,'용산|영등포':6};
export const PT=new Set(['서정리','평택지제','평택']);
const hop=(a,b)=>LONG[a+'|'+b]||LONG[b+'|'+a]||2;
export const linesOf=n=>LINES.filter(l=>l.s.some(s=>s.includes(n)));
let G=null;
function graph(){if(G)return G;G=new Map;const add=(a,b,c)=>{if(!G.has(a))G.set(a,[]);G.get(a).push([b,c])};for(const l of LINES)for(const s of l.s)for(let i=1;i<s.length;i++){const a=l.id+':'+s[i-1],b=l.id+':'+s[i],c=hop(s[i-1],s[i]);add(a,b,c);add(b,a,c)}return G}
// 가장 빨리 가는 길. 갈아타는 데 4분(기차는 9분)으로 셈한다
export function route(a,b){if(a===b||!linesOf(a).length||!linesOf(b).length)return null;const g=graph(),D=new Map,P=new Map,q=linesOf(a).map(l=>[l.t?5:0,l.id+':'+a]);q.forEach(([d,k])=>D.set(k,d));const done=new Set;let end=null;
 while(q.length){q.sort((x,y)=>x[0]-y[0]);const[d,k]=q.shift();if(done.has(k))continue;done.add(k);const[li,n]=k.split(':');if(n===b){end=k;break}const nx=[...(g.get(k)||[])];for(const l of linesOf(n))if(l.id!==li)nx.push([l.id+':'+n,l.t||LINES.find(x=>x.id===li).t?9:4]);for(const[m,c]of nx){const e=d+c;if(e<(D.get(m)??1e9)){D.set(m,e);P.set(m,k);q.push([e,m])}}}
 if(!end)return null;const seq=[];for(let k=end;k;k=P.get(k))seq.unshift(k.split(':'));const legs=[];for(const[l,n]of seq){const t=legs.at(-1);if(t&&t.line.id===l)t.st.push(n);else legs.push({line:LINES.find(x=>x.id===l),st:[n]})}return{min:Math.round(D.get(end)),legs:legs.filter(l=>l.st.length>1),hops:legs.reduce((s,l)=>s+l.st.length-1,0)}}
// 타고 가는 동안 전광판에 띄울 순서. 긴 여정은 갈아타는 역과 마지막 역 위주로 줄인다
export function board(r,max=9){const o=[];r.legs.forEach((l,i)=>l.st.slice(1).forEach((n,j,a)=>o.push({n,line:l.line,x:j===a.length-1&&i<r.legs.length-1?r.legs[i+1].line:null,end:j===a.length-1})));if(o.length<=max)return o;const keep=new Set(o.map((e,i)=>e.end?i:-1).filter(i=>i>=0));for(let i=0;keep.size<max&&i<o.length;i++)keep.add(Math.floor(i*2.6)%o.length);return o.filter((_,i)=>keep.has(i))}
