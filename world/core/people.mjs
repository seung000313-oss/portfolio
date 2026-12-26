/* 거리 사람들의 말과 반응. 화면을 모르고 상태만 바꾼다. */
export const MEN='도윤 준호 태오 시우 지후 현우 건우 재민 성훈 우진 동현 승민 정우 상민 규민 태현 민재 영호 찬영 진우 병철 정식 기현 윤호 도경 준서 이안 하람 선우 태강 주원 종현 석진 경민 무열 인호 현철 강토 상우 두현 원준 형석 광수 대영 시온 한결 용준 명수 수호 정훈 창민 서준'.split(' '),WOMEN='민서 하린 서아 유진 나연 가은 예린 소율 다은 지아 수빈 채은 아린 보람 혜원 은채 세아 지율 서윤 유나 하율 미경 순자 영숙 다온 해인 라온 슬기 소망 재희 연우 은비 리아 아름 나래 다인 효진 설아 봄이 지원 예나 미나 솔이 보미 채린 소희 여름 은서 지민 가온 린아 하늘 민지 도연'.split(' '),NAMES=[...MEN,...WOMEN];
// 인물 모델 가운데 여성은 p2, p3, p5다. 이름은 모델에 맞춰 고른다
export const FEM=['p2','p3','p5'],named=(model,r)=>pick(FEM.includes(model)?WOMEN:MEN,r);
export const DOGS='콩이 두부 보리 초코 감자 호두 구름 뭉치 하루 모카 탄이 별이 설탕 밤비 토리 쿠키 라떼 만두 달래 순돌 코코 까미 단추 누룽지'.split(' ');
const HI=['안녕하세요. 산책하기 좋은 날이네요.','어디까지 가세요?','이 길은 저녁에 걷기 좋아요.','천천히 둘러보세요. 볼 데가 많아요.','사진 찍기 좋은 자리를 찾는 중이에요.','버스를 놓쳐서 걷고 있어요.'];
export const pick=(a,r)=>a[Math.min(a.length-1,Math.floor(r*a.length))];
export const hello=r=>pick(HI,r);
const DIR=['북쪽','북동쪽','동쪽','남동쪽','남쪽','남서쪽','서쪽','북서쪽'];
// x는 동쪽, z는 남쪽
export const dir=(dx,dz)=>DIR[Math.round(((Math.atan2(dx,-dz)*180/Math.PI+360)%360)/45)%8];
export const far=m=>m<1000?`${Math.max(10,Math.round(m/10)*10)}m`:`${(m/1000).toFixed(1)}km`;
const jong=s=>{if(/[LMNR013678]$/i.test(s))return 1;const c=s.charCodeAt(s.length-1)-44032;return c>=0&&c<11172?c%28:0};
export const eun=s=>s+(jong(s)?'은':'는');
export const guide=(n,dx,dz)=>`${eun(n)} 여기서 ${dir(dx,dz)}으로 ${far(Math.hypot(dx,dz))}쯤 가면 나와요.`;
// 맞은 사람: 1 넘어짐, 2 일어남, 3 달아남, 4 기절, 5 차에 치여 못 일어남
export const HP={down:1.9,up:.7,flee:9,ko:10};
export const struck=()=>({s:1,t:0}),ko=()=>({s:4,t:0}),crashed=v=>({s:5,t:0,vy:Math.min(6,2+Math.abs(v)*.22)});
export function react(o,dt){if(!o)return null;o.t+=dt;if(o.s===1&&o.t>HP.down)o.s=2,o.t=0;else if(o.s===4&&o.t>HP.ko)o.s=2,o.t=0,o.calm=1;else if(o.s===2&&o.t>HP.up){if(o.calm)return null;o.s=3;o.t=0}else if(o.s===3&&o.t>HP.flee)return null;return o}
// 성격. fight는 쓰러질 때까지 맞서고, flee는 맞으면 달아나고, calm은 상대하지 않고, coward는 부딪히거나 주먹을 보기만 해도 달아난다
export const TEMPER=[['fight',.3],['flee',.27],['calm',.2],['coward',.23]];
export const temper=r=>{for(const[k,p]of TEMPER){if((r-=p)<0)return k}return'calm'};
export const LIFE={fight:6,flee:2,calm:4,coward:2};
// 어깨가 부딪혔을 때. hard는 뛰다가 세게 부딪힌 경우, r은 0~1 난수
// 부딪힌 뒤 싸움으로 번지는 비율은 1/20로 낮췄다. 나머지는 투덜대고 지나간다
export const RARE=1/20;
export function bumped(t,hard,r){if(t==='fight')return r<(hard?1:.22)*RARE?'fight':'grumble';if(t==='coward')return hard||r<.3?'run':'sorry';if(t==='flee')return'sorry';return'none'}
// 주먹에 맞았을 때. c={temper,hp}를 고치고 다음 행동을 돌려준다
export function punched(c){c.hp=(c.hp??LIFE[c.temper])-1;if(c.temper==='fight')return c.hp>0?'back':'ko';if(c.temper==='flee')return'fall';if(c.temper==='coward')return'run';if(c.hp<=0){c.hp=LIFE.calm;return'ko'}return'none'}
const SAY={fight:['지금 일부러 친 거예요?','앞을 보고 다녀야죠!','해보자는 겁니까?','사과하세요. 지금요.'],grumble:['아야, 조심 좀 하세요.','어깨 다 나가겠네.','길이 이렇게 넓은데요.'],sorry:['아, 죄송합니다.','앗, 미안해요.','괜찮으세요?'],run:['으악! 저 갈게요!','저리 가세요!','사람 살려요!'],none:['…'],back:['이 정도로는 안 넘어갑니다.','아직 안 끝났어요!','한 번 더 해 보시죠.'],watch:['저기 싸움 났다!','누가 좀 말려 봐요.','경찰 불러야 하는 거 아니에요?'],car:['차도로 그렇게 나오면 어떡해요!','보닛 찌그러진 것 좀 보세요!','갑자기 튀어나온 게 누군데요?','잠깐, 얘기 좀 합시다.'],steal:['내 차! 내 차예요!','도둑이야! 차 내놔요!','거기 서요!'],wait:['이번 열차는 사람이 좀 많네요.','노란 선 안쪽에서 기다려야 해요.','다음 열차까지 얼마 안 남았대요.','문 열리면 내리는 사람 먼저예요.'],hall:['몇 번 출구로 나가세요? 천장 표지를 보면 쉬워요.','교통카드 미리 꺼내 두세요.','출구를 잘못 나가면 길을 한참 돌아요.','약속 시간에 늦어서요. 먼저 갈게요.'],ride:['내릴 역을 지나칠 뻔했어요.','이 시간에는 앉을 자리가 있네요.','급정거하니까 손잡이 꼭 잡으세요.','저는 두 정거장 뒤에 내려요.','창밖 보다가 내릴 곳을 놓친 적이 있어요.'],give:['고맙습니다. 덕분에 편하게 가네요.','아이고, 고마워요.','정말 앉아도 돼요? 고맙습니다.'],tram:['트램은 버스보다 덜 흔들려요.','서울역까지 한 번에 가서 좋아요.','한강 건널 때 창밖을 꼭 보세요.','상산곡동 차고지에서부터 타고 왔어요.'],help:['여기 사람이 다쳤어요!','구급차 좀 불러 주세요!']};
export const line=(k,r)=>pick(SAY[k]||SAY.none,r);
// 차와 사람의 거리. 차의 앞뒤를 z로 놓고 사람이 차체에 닿았는지 본다
export function touch(car,x,z,r=.28){const hx=-Math.sin(car.a),hz=-Math.cos(car.a),dx=x-car.x,dz=z-car.z,f=dx*hx+dz*hz,s=dx*hz-dz*hx;return Math.abs(f)<car.L/2+r&&Math.abs(s)<.95+r?{f,s,hx,hz}:null}
export const hurtBy=v=>Math.min(5,Math.max(1,Math.round(Math.abs(v)/2.6))); // 차에 치였을 때 잃는 체력
export const FAST=2.6; // 이보다 빠른 차에 닿으면 크게 다친다(m/s)
// 신고: 때릴수록 오르고, 조용히 지내면 내려간다
export const heatNew=()=>({v:0,quiet:0});
export function hit(h){h.v=Math.min(3,h.v+1);h.quiet=0;return h.v}
export function cool(h,dt){if(!h.v)return 0;h.quiet+=dt;if(h.quiet>22){h.quiet=0;h.v--}return h.v}
