/* 식당 차림표와 주문 순서. 실제 가게의 메뉴가 아니고, 가게 종류에 맞춰 넣은 게임용 음식이다. OWN에 적은 가게만 실제 메뉴 이름을 쓴다. */
// 음식: [이름, 그릇 모양, 색1(국물·바탕), 색2(건더기·고명), 조리 도구, 소개]
const F=(n,k,a,b,t,d)=>({n,k,a,b,t,d});
export const MENU={
 noodle:[F('잔치국수','bowl',0xe8c98a,0xf6efdc,'pot','멸치 국물에 만 가는 국수'),F('비빔국수','bowl',0xc8402a,0xf0dcae,'pot','매콤하게 비빈 국수'),F('칼국수','bowl',0xefe0bd,0xf8f2df,'pot','굵게 썬 면과 애호박'),F('얼큰한 우육면','bowl',0x9c3a20,0xe9cf9a,'pot','오래 끓인 소고기 국물')],
 western:[F('토마토 파스타','plate',0xd2452c,0xf0cf7a,'pan','토마토 소스에 버무린 스파게티'),F('크림 파스타','plate',0xf4e8cf,0xf0d79a,'pan','버섯을 넣은 크림 소스'),F('스테이크','steak',0x5b2f1f,0x6f9a43,'pan','구운 채소를 곁들인 소고기'),F('수제 버거','burger',0xc98a43,0x7cab3f,'pan','두툼한 고기와 감자튀김')],
 korean:[F('김치찌개','pot',0xb83a22,0xf0e6d2,'pot','뚝배기에 끓인 김치와 돼지고기'),F('된장찌개','pot',0xa87a3c,0xf2ead6,'pot','두부와 애호박을 넣은 된장국'),F('비빔밥','bowl',0xf3eee2,0xd5562e,'pan','나물과 달걀을 얹은 밥'),F('제육볶음','plate',0xb8361f,0x7fa040,'pan','매운 양념에 볶은 돼지고기')],
 japanese:[F('돈가스','steak',0xc48a3e,0x9cc070,'pan','바삭하게 튀긴 돼지고기'),F('연어덮밥','bowl',0xf2eee4,0xf0865a,'knife','밥 위에 올린 연어'),F('모둠초밥','sushi',0xf6f2e8,0xe8643f,'knife','한 접시에 여섯 점'),F('라멘','bowl',0xe0b984,0xf5e6bd,'pot','차슈와 반숙 달걀을 올린 면')],
 asian:[F('쌀국수','bowl',0xd9b884,0xf7f1e4,'pot','소고기 국물에 숙주와 고수'),F('팟타이','plate',0xc9793a,0xf0d9a6,'pan','새우와 땅콩을 넣어 볶은 면'),F('나시고렝','plate',0xb9743a,0xf5d25a,'pan','달걀을 얹은 볶음밥')],
 mexican:[F('소고기 타코','taco',0xe8c56a,0x8a4a28,'pan','옥수수 전병에 구운 소고기'),F('부리토 접시','plate',0xe6cf9f,0x6d9a3a,'pan','콩과 밥을 넣어 만 전병'),F('나초와 과카몰레','taco',0xe0a83c,0x86a83c,'knife','으깬 아보카도를 찍어 먹는 나초')],
 coffee:[F('아메리카노','cup',0x2f1a10,0x5a3a22,'brew','진하게 내린 커피에 물을 더함'),F('카페라떼','cup',0xb98a5e,0xf3e5d0,'brew','데운 우유를 넣은 커피'),F('필터커피','cup',0x4a2716,0x7a4a2c,'drip','한 잔씩 물을 부어 내린 커피'),F('치즈케이크','cake',0xf0dca8,0xb9763a,'knife','꾸덕하게 구운 케이크')],
 tea:[F('우전 녹차','tea',0xb8c46a,0xd8dca0,'kettle','이른 봄에 딴 찻잎'),F('쑥차','tea',0x8fa052,0xc3cd8a,'kettle','말린 쑥을 우린 차'),F('대추차','tea',0x8a3a20,0xc9834a,'kettle','오래 달인 대추'),F('인절미','cake',0xe6cf98,0xc9a765,'knife','콩고물을 묻힌 떡')]};
// 메뉴를 찾아 확인한 가게(2026년 12월). 값은 바뀔 수 있어 적지 않는다
export const OWN={'갤러리 카페 모짜르트':[F('타르트따땅','cake',0xc9853f,0xf7efdc,'pan','따뜻한 애플파이와 바닐라 아이스크림'),F('크로플','cake',0xd9a052,0xf7efdc,'pan','바닐라 아이스크림과 시럽을 얹은 크로플'),MENU.coffee[1],MENU.coffee[0]],
 '스트링빈':[F('라자냐 스프','bowl',0xb83a20,0xf0d08a,'pot','라구소스에 라자냐 면을 넣은 매콤한 스프'),F('치킨 크림 파스타','plate',0xf4e8cf,0xd9a25e,'pan','닭가슴살을 통으로 올린 크림 파스타'),F('부라타 토마토 오픈샌드위치','toast',0xd2452c,0xf8f3e6,'knife','부라타 치즈와 토마토, 생바질을 올린 빵'),F('스트링빈 오믈렛','omelet',0xf2c84b,0x5f9440,'pan','토마토 소스와 소시지, 스트링빈을 곁들인 오믈렛')],
 '센뽀':[F('토종닭 야키토리','skewer',0xb9743a,0xc98a4a,'grill','토종닭 부위별 꼬치 다섯 가지'),F('츠쿠네','skewer',0x9c5226,0xb0642f,'grill','다진 닭고기를 빚어 구운 꼬치'),F('표고버섯 꼬치','skewer',0x6b4326,0xf4ead0,'grill','고기 완자를 채운 표고버섯과 청양마요'),F('해장라면','bowl',0xc4452a,0xf0d48a,'pot','꼬들꼬들하게 끓인 라면')]};
// 두 지역에 넣은 맛집·카페 수
export const SHOPS=250;
const KIND=[[/찻집|차$|티/,'tea'],[/커피|카페|디저트|베이커리/,'coffee'],[/면|국수/,'noodle'],[/양식|버거|피자/,'western'],[/일식|이자카야/,'japanese'],[/아시안|태국|베트남|중식/,'asian'],[/멕시칸|남미/,'mexican'],[/한식/,'korean']];
export const kindOf=s=>{for(const[r,k]of KIND)if(r.test(s.c||''))return k;return s.k==='c'?'coffee':'korean'};
export const menuOf=s=>OWN[s.n]||MENU[kindOf(s)];
// 고를 수 있는 것: 음료는 온도, 음식은 양
export const extra=f=>f.k==='cup'?['따뜻하게','얼음을 넣어서']:f.k==='tea'?['따뜻하게','연하게']:f.k==='cake'?['한 조각','두 조각']:f.k==='skewer'?['한 접시','두 접시']:['보통','곱빼기'];
export const BITES=5;
// 주문 한 건. ask → more → cook → serve → eat → done 순서로만 넘어간다
export const COOK=4.2;
export class Order{
 constructor(s){this.s=s;this.menu=menuOf(s);this.at='ask';this.t=0;this.left=0}
 pick(i){if(this.at!=='ask'||!this.menu[i])return false;this.f=this.menu[i];this.at='more';return true}
 back(){if(this.at==='more'){this.f=null;this.at='ask'}}
 how(i){if(this.at!=='more')return false;this.x=extra(this.f)[i?1:0];this.big=i&&/곱빼기|두 접시/.test(this.x);this.at='cook';this.t=0;return true}
 tick(dt){if(this.at==='cook'&&(this.t+=dt)>=COOK){this.at='serve';this.t=0;return'serve'}return null}
 served(){if(this.at!=='serve')return false;this.at='eat';this.left=BITES;return true}
 bite(){if(this.at!=='eat')return false;if(--this.left<=0){this.left=0;this.at='done'}return true}
 again(){if(this.at==='done'){this.at='ask';this.f=null}}
}
