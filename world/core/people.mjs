/* 거리 사람들의 말과 반응. 화면을 모르고 상태만 바꾼다. */
export const NAMES=['민서','도윤','하린','준호','서아','지후','유진','태오','나연','시우','가은','현우'];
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
// 맞은 사람: 0 평소, 1 넘어짐, 2 일어남, 3 달아남
export const HP={down:1.9,up:.7,flee:9};
export const struck=()=>({s:1,t:0});
export function react(o,dt){if(!o)return null;o.t+=dt;if(o.s===1&&o.t>HP.down)o.s=2,o.t=0;else if(o.s===2&&o.t>HP.up)o.s=3,o.t=0;else if(o.s===3&&o.t>HP.flee)return null;return o}
// 신고: 때릴수록 오르고, 조용히 지내면 내려간다
export const heatNew=()=>({v:0,quiet:0});
export function hit(h){h.v=Math.min(3,h.v+1);h.quiet=0;return h.v}
export function cool(h,dt){if(!h.v)return 0;h.quiet+=dt;if(h.quiet>22){h.quiet=0;h.v--}return h.v}
