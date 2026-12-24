/* 거점 목록. items는 ../data.js의 활동 id, site는 실제 사이트. 안내판은 kiosk 자리에 선다. */
const P='https://seung000313-oss.github.io/';
export const STOPS=[
{id:'jamsil',r:'seoul',n:'잠실야구장',a:'서울 송파구 잠실동',at:[127.0719,37.5122],kiosk:[127.0737,37.51345],yaw:235,items:['game'],site:{t:'시그니처 나인',u:P+'Bb/',d:'직접 만든 3D 야구 게임'},d:'좌석을 골라 앉아 한 경기를 봅니다. 전광판에서 직접 만든 야구 게임도 할 수 있습니다.',go:'관중석으로 들어가기'},
{id:'sangam',r:'seoul',n:'서울월드컵경기장',a:'서울 마포구 상암동',at:[126.8973,37.5683],kiosk:[126.8990,37.56705],yaw:320,items:['game'],site:{t:'시그니처 스포츠',u:P+'Bb/sports/',d:'축구를 포함한 스포츠 게임'},d:'골대 뒤와 본부석을 오가며 축구 경기를 봅니다.',go:'관중석으로 들어가기'},
{id:'hall',r:'seoul',n:'YES24 LIVE HALL',a:'서울 광진구 광장동',at:[127.108,37.54575],kiosk:[127.10805,37.54547],yaw:355,items:['guitar'],site:null,d:'기타 합주를 지휘합니다. 악보를 재생하고 지판에서 음을 짚어 볼 수 있습니다.',go:'공연장으로 들어가기'},
{id:'korea',r:'seoul',n:'고려대학교',a:'서울 성북구 안암동',at:[127.0323,37.5895],kiosk:[127.0323,37.58885],yaw:0,items:['lab','cert','academy'],site:null,d:'실험대에서 하천수의 화학적 산소요구량을 적정합니다. 하남에서 뜬 시료가 있으면 그 물을 씁니다.',go:'실험실로 들어가기'},
{id:'union',r:'seoul',n:'하남유니온타워',a:'경기 하남시 신장동',at:[127.22088,37.547],kiosk:[127.22095,37.54675],yaw:350,items:['study'],site:{t:'산업안전시뮬레이터',u:P+'safety-sim/',d:'산업안전기사 작업형을 3D 현장에서 연습'},d:'전망층에 올라 한강과 미사를 내려다봅니다. 지하 하수처리장의 공정 순서를 맞춥니다.',go:'전망층으로 올라가기'},
{id:'misa',r:'seoul',n:'미사 한강변',a:'경기 하남시 미사동',at:[127.215,37.5636],kiosk:[127.215,37.56345],yaw:0,items:['forest'],site:{t:'한국사 복구반',u:P+'history-sim/',d:'한국사 사건을 복구하며 익히는 게임'},d:'한강 물을 시료병에 담고, 미사리 유적의 지층을 시대 순서로 맞춥니다.',go:'강가에서 살펴보기'},
{id:'ptstation',r:'pyeongtaek',n:'평택역',a:'경기 평택시 평택동',at:[127.0853,36.9908],kiosk:[127.0861,36.9912],yaw:240,items:['intern','keco','nia'],site:null,d:'사업장 다섯 곳의 전력 사용량 자료에서 잘못 적힌 줄을 찾습니다.',go:'자료 검토하기'},
{id:'baedari',r:'pyeongtaek',n:'배다리생태공원',a:'경기 평택시 죽백동',at:[127.1205,36.9985],kiosk:[127.1196,37.0015],yaw:150,items:['monitor','daegu'],site:null,d:'온라인 판매글을 읽고 유해화학물질 불법 거래로 보이는 글을 신고합니다.',go:'판매글 감시하기'}];
export const REG={seoul:{n:'서울·하남',lon:127.06,lat:37.5425,start:'jamsil'},pyeongtaek:{n:'평택',lon:127.09,lat:37.02,start:'ptstation'}};
