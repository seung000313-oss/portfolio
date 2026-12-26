/* 수학학원 공부방. 문제를 내고, 글로 적은 답을 채점하고, 학생의 이해도를 바꾼다. 화면을 모른다. */
const I=(r,a,b)=>a+Math.floor(r()*(b-a+1)),P=(r,a)=>a[Math.min(a.length-1,Math.floor(r()*a.length))],nz=(r,a,b)=>I(r,a,b)||1;
const gcd=(a,b)=>b?gcd(b,a%b):Math.abs(a),fr=(a,b)=>{const g=gcd(a,b)||1;a/=g;b/=g;if(b<0)a=-a,b=-b;return b===1?String(a):`${a}/${b}`};
// 식에 넣을 항: 부호와 1을 정리한다
const J=(v,a)=>{const c=String(v).trim().at(-1),i='을를/은는/으로로'.split('/').findIndex(q=>q.startsWith(a));const b=/[013678]/.test(c);return v+(i===2?(b&&!/[178]/.test(c)?'으로':'로'):i?b?'은':'는':b?'을':'를')};
// 이름 뒤 조사. 받침이 있으면 앞의 것을 쓴다
export const jo=(n,p)=>{const[a,b]=p.split('/'),c=n.charCodeAt(n.length-1)-0xac00;return n+(c>=0&&c%28?a:b)};
const S=n=>n<0?`− ${-n}`:`+ ${n}`,X=(n,v,first)=>{if(!n)return'';const a=Math.abs(n),s=n<0?(first?'−':' − '):first?'':' + ';return s+(v?(a===1?'':a)+v:a)},poly=(...c)=>{const d=c.length-1;let o='';c.forEach((n,i)=>{const p=d-i;o+=X(n,p>1?'x'+'⁰¹²³⁴'[p]:p?'x':'',!o)});return o||'0'},sq=n=>{let k=1;for(let i=2;i*i<=n;i++)while(n%(i*i)===0)n/=i*i,k*=i;return n===1?String(k):(k===1?'':k)+'√'+n};
// ── 문제. q 물음, a 답(글자 배열), s [알아듣는 말, 풀이 한 줄, 빠졌을 때 되묻는 말], ok 답을 따로 가리는 식
const Q=[
{g:1,u:'나머지정리',f:r=>{const a=nz(r,-3,3),b=I(r,-4,4),c=I(r,-5,5),t=P(r,[-2,-1,1,2,3]);return{q:`다항식 ${J(poly(1,a,b,c),'을')} ${J('x '+S(-t),'으')} 나눈 나머지는?`,a:[t**3+a*t*t+b*t+c],s:[[/나머지 ?정리|대입|넣/,`x − a로 나눈 나머지는 a를 대입한 값이다`,'직접 나눠야 하는 거 아니에요?'],[/=? ?0|x ?= ?-?\d|f\(/,`나누는 식이 0이 되는 x = ${J(t,'을')} 넣는다`,'어떤 수를 넣는 건데요?']]}}},
{g:1,u:'이차방정식',f:r=>{let m=I(r,-5,6)||2,n=I(r,-5,6)||3;if(m===n)n++;if(!n)n=7;return{q:`이차방정식 ${poly(1,-m-n,m*n)} = 0의 두 근은?`,a:[m,n],s:[[/인수 ?분해|근의 ?공식|\( ?x|곱.*합|합.*곱/,`곱해서 ${m*n}, 더하면 ${-m-n}인 두 수로 인수분해한다`,'어떻게 두 식의 곱으로 나눠요?'],[/0이|=\s*0|둘 중|또는|각각/,'곱이 0이면 둘 가운데 하나가 0이다','그다음에 근은 왜 부호가 바뀌어요?']]}}},
{g:1,u:'근과 계수의 관계',f:r=>{const p=I(r,2,7),q=I(r,1,6);return{q:`x² − ${p}x + ${q} = 0의 두 근을 α, β라 할 때 α² + β²의 값은?`,a:[p*p-2*q],s:[[/합|근과 ?계수|α ?\+ ?β/,`두 근의 합은 ${p}, 곱은 ${q}이다`,'근을 안 구하고 어떻게 해요?'],[/제곱|2αβ|- ?2|빼/,'(α + β)²에서 2αβ를 뺀다','합의 제곱이랑 제곱의 합이 다른 거예요?']]}}},
{g:1,u:'판별식',f:r=>{const b=I(r,2,6)*2;return{q:`x² − ${b}x + k = 0이 중근을 가질 때 k의 값은?`,a:[b*b/4],s:[[/판별식|D|b²|b\^2/i,'중근이면 판별식이 0이다','중근이 정확히 무슨 뜻이에요?'],[/4|제곱|완전/,`${b}² − 4k = 0을 푼다`,'식을 어떻게 세워요?']]}}},
{g:1,u:'이차함수의 최솟값',f:r=>{const p=I(r,1,5),q=I(r,-6,8);return{q:`y = ${poly(1,-2*p,p*p+q)}의 최솟값은?`,a:[q],s:[[/완전 ?제곱|꼭짓점|\( ?x|제곱 ?꼴/,`${J(`(x − ${p})² ${S(q)}`,'으')} 고친다`,'그래프를 안 그리고 찾을 수 있어요?'],[/0|최소|작/,`제곱은 0보다 작아질 수 없으니 x = ${p}에서 가장 작다`,'왜 거기서 제일 작아요?']]}}},
{g:1,u:'이차부등식',f:r=>{const m=I(r,-3,3),n=m+I(r,2,5);return{q:`이차부등식 ${poly(1,-m-n,m*n)} < 0의 해는?`,a:[`${m} < x < ${n}`],ok:t=>new RegExp(`(^|[^\\d-])${m}<x<${n}(?!\\d)`).test(t)||new RegExp(`(^|[^\\d-])${m}(보다|초과).*(^|[^\\d-])${n}(보다|미만)`).test(t),s:[[/인수 ?분해|근|\( ?x/,`= 0의 근 ${m}, ${n}을 먼저 구한다`,'처음에 뭘 해야 해요?'],[/그래프|아래|사이|음수|곱/,'그래프가 x축 아래로 내려가는 두 근 사이가 답이다','바깥쪽인지 사이인지 어떻게 알아요?']]}}},
{g:1,u:'복소수',f:r=>{const a=I(r,1,4),b=I(r,1,4);return{q:`(${a} + ${b}i)(${a} − ${b}i)의 값은? (i는 허수단위)`,a:[a*a+b*b],s:[[/켤레|합차|제곱|전개|분배/,`합차 공식으로 ${a}² − (${b}i)²이 된다`,'그냥 전개하면 돼요?'],[/i²|i\^2|i제곱|-1|마이너스 ?1/,'i² = −1이라서 빼기가 더하기로 바뀐다','i²은 어떻게 처리해요?']]}}},
{g:1,u:'경우의 수',f:r=>{const n=I(r,5,8),k=I(r,2,3);let v=1;for(let i=0;i<k;i++)v*=n-i;const c=r()<.5;if(c)for(let i=2;i<=k;i++)v/=i;return{q:c?`학생 ${n}명 가운데 청소 당번 ${k}명을 뽑는 경우의 수는?`:`학생 ${n}명 가운데 ${k}명을 뽑아 한 줄로 세우는 경우의 수는?`,a:[v],s:[c?[/조합|C|순서.*(없|상관)|나누/i,'순서가 상관없으니 조합이다','순열이랑 조합 중에 뭘 써요?']:[/순열|P|순서|차례/i,'줄을 세우니 순서가 있는 순열이다','순열이랑 조합 중에 뭘 써요?'],[/[*×x곱]|\d+ ?C|\d+ ?P/i,`${Array.from({length:k},(_,i)=>n-i).join('×')}${c?` ÷ ${k===2?2:6}`:''}을 계산한다`,'식은 어떻게 써요?']]}}},
{g:1,u:'행렬의 곱셈',f:r=>{const m=[I(r,1,3),I(r,0,3),I(r,-2,3),I(r,1,3)],n=[I(r,0,3),I(r,-2,2)||1,I(r,1,3),I(r,0,3)];return{q:`A = (${m[0]} ${m[1]} ; ${m[2]} ${m[3]}), B = (${n[0]} ${n[1]} ; ${n[2]} ${n[3]})일 때 AB의 (1, 1) 성분은? (; 는 다음 행)`,a:[m[0]*n[0]+m[1]*n[2]],s:[[/행|가로|첫 ?줄/,'A의 1행을 고른다','어느 줄을 봐야 해요?'],[/열|세로/,'B의 1열과 차례로 곱해서 더한다','같은 자리끼리 곱하는 거 아니에요?']]}}},
{g:1,u:'두 점 사이의 거리',f:r=>{const[a,b]=P(r,[[3,4],[6,8],[5,12],[1,2],[2,4],[1,3]]),x=I(r,-3,3),y=I(r,-3,3),v=a*a+b*b;return{q:`두 점 A(${x}, ${y}), B(${x+a}, ${y+b}) 사이의 거리는?`,a:[sq(v)],s:[[/피타고라스|제곱|직각/,`가로 ${a}, 세로 ${b}인 직각삼각형의 빗변이다`,'공식을 까먹었어요. 왜 제곱을 해요?'],[/루트|√|제곱근/,`√(${a}² + ${b}²)`,'마지막에 뭘 씌워야 하지 않아요?']]}}},
{g:1,u:'직선의 방정식',f:r=>{const m=I(r,2,4),x=I(r,1,3),y=I(r,-3,5),k=y-m*x;return{q:`기울기가 ${m}이고 점 (${x}, ${y})을 지나는 직선의 y절편은?`,a:[k],s:[[/기울기|y ?= ?|식/,`y = ${m}x + b로 놓는다`,'식을 어떻게 시작해요?'],[/대입|넣|지나/,`x = ${x}, y = ${J(y,'을')} 넣어서 b를 구한다`,'점은 어디에 써요?']]}}},
{g:1,u:'원의 방정식',f:r=>{const a=nz(r,-4,4),b=nz(r,-4,4),R=I(r,2,5);return{q:`원 x² + y²${X(-2*a,'x')}${X(-2*b,'y')}${X(a*a+b*b-R*R,'')} = 0의 반지름은?`,a:[R],s:[[/완전 ?제곱|\( ?x|묶|고치|바꾸/,`(x ${S(-a)})² + (y ${S(-b)})² = ${R*R}으로 고친다`,'이 상태로는 원인지도 모르겠어요.'],[/루트|√|제곱근|r²|r\^2|반지름.*제곱/,'오른쪽이 반지름의 제곱이다','오른쪽 수가 그대로 반지름이에요?']]}}},
{g:1,u:'합성함수',f:r=>{const a=I(r,2,4),b=I(r,-5,5),c=I(r,1,3),d=I(r,1,4);return{q:`f(x) = ${poly(a,b)}, g(x) = x² ${S(c)}일 때 (f∘g)(${d})의 값은?`,a:[a*(d*d+c)+b],s:[[/g.*먼저|안쪽|g\(|안에/,`g(${d}) = ${d*d+c}, 이 값을 먼저 구한다`,'f랑 g 중에 뭐부터 해요?'],[/f\(|f에|대입|넣/,`그 값을 f에 넣는다`,'그다음에는요?']]}}},
{g:1,u:'집합의 원소 개수',f:r=>{const a=I(r,12,20),b=I(r,10,18),c=I(r,3,8);return{q:`n(A) = ${a}, n(B) = ${b}, n(A∩B) = ${c}일 때 n(A∪B)의 값은?`,a:[a+b-c],s:[[/교집합|겹|두 ?번|중복|∩/,'겹치는 원소를 두 번 세었다','그냥 더하면 왜 틀려요?'],[/빼|-|−/,`${a} + ${b} − ${c}`,'그럼 식은 어떻게 돼요?']]}}},
{g:2,u:'지수법칙',f:r=>{const b=P(r,[2,3]),n=I(r,2,3),k=P(r,[2,3]);return{q:`${b**k}의 ${n}/${k}제곱의 값은?`,a:[b**n],s:[[/거듭제곱|제곱|밑|\^|소인수/,`${J(b**k,'을')} ${b}의 ${k}제곱으로 바꾼다`,'지수가 분수면 어떻게 읽어요?'],[/지수.*곱|곱|약분/,`지수끼리 곱하면 ${n}만 남는다`,'지수가 두 개 겹치면 더해요, 곱해요?']]}}},
{g:2,u:'로그',f:r=>{const b=P(r,[2,3]),m=I(r,1,3),n=I(r,1,2);const k=b===2?3:2;return{q:`log${'₀₁₂₃'[b]} ${b**m*k} + log${'₀₁₂₃'[b]} ${b**n===1?1:fr(b**n,k)}의 값은?`,a:[m+n],s:[[/곱|합|합치|한 ?로그|하나로/,'밑이 같은 로그의 합은 진수의 곱이다','로그끼리 더할 때 안에 있는 수도 더해요?'],[/거듭제곱|제곱|\^|지수|몇 ?번/,`진수가 ${b}의 ${m+n}제곱이 된다`,'그 로그 값은 어떻게 구해요?']]}}},
{g:2,u:'로그방정식',f:r=>{const n=I(r,2,4),a=I(r,1,5);return{q:`방정식 log₂(x − ${a}) = ${n}의 해는?`,a:[2**n+a],s:[[/정의|지수|제곱|\^/,`로그의 뜻에서 x − ${a} = 2의 ${n}제곱`,'로그를 어떻게 없애요?'],[/진수|양수|0보다|이항|더하/,`${J(a,'을')} 옮기고 진수가 양수인지 확인한다`,'답을 구하면 끝이에요? 확인할 건 없어요?']]}}},
{g:2,u:'삼각함수의 값',f:r=>{const[t,v,h]=P(r,[['sin 150°','1/2','180° − 30°'],['cos 120°','-1/2','180° − 60°'],['cos 300°','1/2','360° − 60°'],['sin 210°','-1/2','180° + 30°'],['tan 225°','1','180° + 45°']]);return{q:`${t}의 값은?`,a:[v],s:[[/특수각|30|45|60|기준|단위 ?원/,`${h}로 보고 특수각을 쓴다`,'표에 없는 각도인데요?'],[/사분면|부호|양수|음수|마이너스|플러스/,'몇 사분면인지 보고 부호를 정한다','부호는 어떻게 정해요?']]}}},
{g:2,u:'코사인법칙',f:r=>{const[a,b]=P(r,[[3,8],[5,8],[7,8],[8,15],[5,21]]);return{q:`두 변이 ${a}, ${b}이고 끼인각이 60°인 삼각형의 나머지 한 변은?`,a:[sq(a*a+b*b-a*b)],s:[[/코사인|cos/i,'두 변과 끼인각을 알면 코사인법칙이다','사인법칙이랑 뭘 써야 할지 모르겠어요.'],[/제곱|루트|√|2ab|\^/,`${a}² + ${b}² − 2·${a}·${b}·1/2의 제곱근`,'식에 숫자를 어떻게 넣어요?']]}}},
{g:2,u:'등차수열',f:r=>{const a=I(r,-4,8),d=I(r,2,6),n=I(r,8,15);return{q:`첫째항이 ${a}, 공차가 ${d}인 등차수열의 제${n}항은?`,a:[a+(n-1)*d],s:[[/공차|일반항|더하/,'한 칸 갈 때마다 공차를 더한다','하나씩 다 더해야 해요?'],[/n ?- ?1|하나 ?적|칸|한 ?번 ?덜|1을? ?빼/,`공차를 더한 횟수는 ${n}보다 하나 적은 ${n-1}번이다`,`${n}번 더하면 안 돼요?`]]}}},
{g:2,u:'등비수열의 합',f:r=>{const a=I(r,1,3),q=P(r,[2,3]),n=q===2?I(r,4,6):I(r,3,4);return{q:`첫째항이 ${a}, 공비가 ${q}인 등비수열의 첫째항부터 제${n}항까지의 합은?`,a:[a*(q**n-1)/(q-1)],s:[[/공비|공식|합/,`합의 공식 a(rⁿ − 1)/(r − 1)을 쓴다`,'공식이 왜 필요해요?'],[/제곱|\^|- ?1|빼/,`${q}의 ${n}제곱에서 1을 뺀다`,'rⁿ은 어떻게 넣어요?']]}}},
{g:2,u:'시그마',f:r=>{const n=I(r,5,10),b=I(r,1,4);return{q:`k = 1부터 ${n}까지 2k ${J(S(b),'을')} 모두 더한 값은?`,a:[n*(n+1)+b*n],s:[[/나누|나눠|따로|분배|성질/,'2k의 합과 상수의 합으로 나눈다','한꺼번에 어떻게 더해요?'],[/n ?\( ?n|n\(n|공식|상수|번 ?더|개/,`k의 합은 n(n + 1)/2, 상수 ${J(b,'은')} ${n}번 더한다`,'상수는 한 번만 더하면 돼요?']]}}},
{g:2,u:'함수의 극한',f:r=>{const a=I(r,1,5),b=I(r,1,6)+a;return{q:`x가 ${a}에 한없이 가까워질 때 (${poly(1,b-2*a,-a*(b-a))}) / (x − ${a})의 극한값은?`,a:[b],s:[[/0 ?\/ ?0|분모|0이 ?되|바로/,'그대로 넣으면 0/0이 된다','그냥 대입하면 안 돼요?'],[/인수 ?분해|약분|\( ?x/,`분자를 인수분해해서 x − ${J(a,'을')} 약분한다`,'그럼 어떻게 바꿔요?']]}}},
{g:2,u:'함수의 연속',f:r=>{const a=I(r,1,4),b=I(r,-3,5),c=I(r,1,3);return{q:`x < ${a}일 때 f(x) = ${poly(c,b)}, x ≥ ${a}일 때 f(x) = x² + k이다. f(x)가 x = ${a}에서 연속일 때 k의 값은?`,a:[c*a+b-a*a],s:[[/좌극한|우극한|왼쪽|오른쪽|극한|이어/,'왼쪽에서 간 값과 오른쪽 값이 같아야 이어진다','연속이면 뭐가 같아야 해요?'],[/대입|넣|같|=/,`${c*a+b} = ${a*a} + k를 푼다`,'식은 어떻게 세워요?']]}}},
{g:2,u:'미분계수',f:r=>{const a=I(r,1,3),b=nz(r,-4,4),c=I(r,-5,5),t=I(r,1,3);return{q:`f(x) = ${poly(a,b,c,1)}일 때 f′(${t})의 값은?`,a:[3*a*t*t+2*b*t+c],s:[[/지수|내려|앞으로|하나 ?줄|도함수|미분/,`도함수는 ${poly(3*a,2*b,c)}이다`,'미분은 어떻게 하는 거예요?'],[/대입|넣|상수|0/,`x = ${J(t,'을')} 넣는다. 상수는 미분하면 0이다`,'뒤에 있는 상수는 어떻게 돼요?']]}}},
{g:2,u:'접선의 기울기',f:r=>{const a=I(r,1,4),t=nz(r,-2,3);return{q:`곡선 y = x³ − ${a}x 위의 x = ${t}인 점에서 그은 접선의 기울기는?`,a:[3*t*t-a],s:[[/미분|도함수|y['′]/,'접선의 기울기는 미분계수다','접선이랑 미분이랑 무슨 사이예요?'],[/대입|넣|3x/,`3x² − ${a}에 x = ${J(t,'을')} 넣는다`,'미분한 다음에 뭘 해요?']]}}},
{g:2,u:'극댓값',f:r=>{const p=I(r,1,2),c=I(r,-3,5);return{q:`f(x) = x³ − ${3*p*p}x ${S(c)}의 극댓값은?`,a:[2*p**3+c],s:[[/미분|도함수|f['′]|0이/,`f′(x) = 0에서 x = −${p}, ${p}`,'극값은 어디서 생겨요?'],[/증가|감소|부호|\+.*-|양.*음/,`x = −${p}의 앞뒤에서 증가하다 감소하므로 극대다`,'둘 중에 어느 쪽이 극대예요?']]}}},
{g:2,u:'정적분',f:r=>{const a=I(r,1,3),b=I(r,-3,4),t=I(r,1,3);return{q:`0부터 ${t}까지 ${J(poly(3*a,2*b,0),'을')} 적분한 값은?`,a:[a*t**3+b*t*t],s:[[/부정적분|지수.*(올|더|하나)|거꾸로|미분.*반대/,`부정적분은 ${poly(a,b,0,0)}이다`,'적분은 미분이랑 뭐가 달라요?'],[/빼|대입|넣|위끝|아래끝/,`${J(t,'을')} 넣은 값에서 0을 넣은 값을 뺀다`,'0부터라는 건 어디에 써요?']]}}},
{g:2,u:'조건부확률',f:r=>{const a=I(r,3,6),b=I(r,2,5);return{q:`흰 공 ${a}개, 검은 공 ${b}개가 든 주머니에서 공을 하나씩 두 번 꺼낸다. 첫 번째가 흰 공이었을 때 두 번째도 흰 공일 확률은? (꺼낸 공은 넣지 않는다)`,a:[fr(a-1,a+b-1)],s:[[/남|하나 ?(줄|빠|적)|한 ?개 ?(줄|빠)|넣지/,`흰 공이 ${a-1}개 남고 전체는 ${a+b-1}개다`,'첫 번째 공은 상관없는 거 아니에요?'],[/분의|\/|전체|조건/,'남은 공 전체에서 흰 공의 비율이다','분모는 뭐로 해요?']]}}}];
export const UNITS=Q.map(q=>[q.g,q.u]);
export function problem(r=Math.random,g=0,not=''){const l=Q.filter(q=>(!g||q.g===g)&&q.u!==not),k=P(r,l),o=k.f(r);return{g:k.g,u:k.u,q:o.q,a:o.a.map(String),ok:o.ok,s:o.s}}
// ── 글로 적은 답 읽기
const NUM={한:1,하나:1,두:2,둘:2,세:3,셋:3,네:4,넷:4,다섯:5,여섯:6};
export const norm=t=>String(t).toLowerCase().replace(/[−–—]/g,'-').replace(/마이너스 ?/g,'-').replace(/루트 ?/g,'√').replace(/(\d+) ?분의 ?(-?\d+)/g,'$2/$1').replace(/(하나|한|두|둘|세|셋|네|넷|다섯|여섯) ?(개|가지|번)/g,(m,a)=>NUM[a]+'개').replace(/≤|<=/g,'<').replace(/≥|>=/g,'>').replace(/\s*([<>=/+*√^])\s*/g,'$1').replace(/-\s+(?=[\d√])/g,'-').trim();
const val=s=>{const m=/^(-?)(\d+(?:\.\d+)?)?(?:√(\d+))?(?:\/(\d+))?$/.exec(s);if(!m||m[2]==null&&m[3]==null)return NaN;return(m[1]?-1:1)*(m[2]==null?1:+m[2])*(m[3]?Math.sqrt(+m[3]):1)/(m[4]?+m[4]:1)};
// 앞에 숫자나 글자가 붙은 빼기는 부호가 아니다
export const nums=t=>[...norm(t).matchAll(/(?<![\d)a-zα-ω])-?(?:\d+(?:\.\d+)?)?√\d+(?:\/\d+)?|(?<![\d)a-zα-ω])-?\d+(?:\.\d+)?(?:\/\d+)?|\d+(?:\.\d+)?(?:\/\d+)?/g)].map(m=>val(m[0])).filter(v=>!Number.isNaN(v));
export function right(p,t){const n=norm(t);if(p.ok)return p.ok(n.replace(/\s+/g,''));const w=p.a.map(val),hit=l=>w.every(v=>l.some(q=>Math.abs(q-v)<.006)),i=Math.max(n.lastIndexOf('답'),n.lastIndexOf('정답'));if(i>=0){const l=nums(n.slice(i));if(l.length)return l.length<=w.length+2&&hit(l)}const l=nums(n);if(!l.length)return false;return hit(l.slice(-w.length))||hit(l.slice(0,w.length))||n.length>12&&/[가-힣]/.test(n)&&l.length<=14&&hit(l)}
// ── 학생. lv 0 기초, 1 보통, 2 잘함
export const LV=['기초','보통','상위'],GAIN=[34,40,46],START=[[12,28],[28,48],[46,64]],GOAL=90,NEED=10,TT='떠윤';
const ASK=[['처음부터 모르겠어요. 어떻게 시작해요?','문제가 무슨 말인지 모르겠어요.','이거 배운 건 맞죠? 하나도 기억이 안 나요.'],['반쯤 풀었는데 여기서 막혔어요.','공식은 아는데 어디에 쓰는지 모르겠어요.','풀 때마다 답이 다르게 나와요.'],['답은 냈는데 맞는지 봐 주세요. 풀이도 알고 싶어요.','더 빠른 방법이 있을까요?','답지 풀이가 이해가 안 돼요.']];
const WIN=['아, 그래서 그렇게 되는 거네요. 이해했어요.','오, 이제 혼자 풀 수 있을 것 같아요.','이렇게 보니까 간단하네요. 감사합니다.'],BAD=['그대로 해 봤는데 답이 안 맞아요.','음, 답지랑 다른데요?','선생님, 계산 한 번만 다시 봐 주세요.'],HUH=['조금만 더 자세히 알려 주세요.','어느 부분을 봐야 하는지 모르겠어요.','풀이를 한 줄만 써 주시면 안 돼요?'];
export const student=(n,lv,r=Math.random)=>({n,lv,u:I(r,...START[lv]),p:null,got:false,st:[],hand:false,wait:I(r,0,9),kind:P(r,Object.keys(KIND)),mood:'',bond:0,bad:0,solo:0});
export function raise(s,r=Math.random){s.p=s.tt?null:problem(r,s.lv===0?1:s.lv===2&&r()<.6?2:0,s.p?.u);s.got=false;s.st=s.p?s.p.s.map(()=>false):[];s.hand=true;s.solo=0;s.push=0;s.said=s.tt?P(r,TQ):P(r,ASK[s.lv]);return s.said}
// 학생에게 글로 답한다. 답이 맞으면 40%, 풀이 두 줄이 30%씩 이해도에 더해진다
export function reply(s,t,r=Math.random){if(s.tt)return tease(s,t,r);const p=s.p,o={du:0,done:false,ok:false};if(!p)return{...o,say:'지금은 괜찮아요.'};const G=GAIN[s.lv],u0=s.u,n=norm(t).replace(/뺀|뺄|뺍|뺐|빼/g,'빼').replace(/나눈|나눌|나눕|나눴/g,'나누').replace(/더한|더할|더합|더해/g,'더하').replace(/줄인|줄었|줄어/g,'줄'),only=n.replace(/[\d\s.,/√=x<>:-]/g,'').length<2,ok=right(p,t),nw=[];
 p.s.forEach(([k],i)=>{if(!s.st[i]&&!only&&(k.test(t)||k.test(n))){s.st[i]=true;nw.push(i)}});let g=nw.length*.3;if(ok&&!s.got){s.got=true;g+=.4;o.ok=true}const miss=s.st.indexOf(false);
 if(!ok&&!s.got&&nums(t).length&&!nw.length){s.u=Math.max(3,s.u-3);o.du=s.u-u0;o.say=P(r,BAD);o.bad=true;return o}
 s.u=Math.min(100,Math.round(s.u+g*G));if(s.got&&miss<0){o.done=true;s.hand=false;s.p.done=true;s.wait=I(r,5,12);if(s.u>=GOAL-3)s.u=Math.max(s.u,GOAL+I(r,0,7));o.say=P(r,WIN)}else if(!g)o.say=P(r,HUH);else if(s.got)o.say=`답은 맞네요. 그런데 ${p.s[miss][2]}`;else if(miss>=0)o.say=`거기까지는 알겠어요. ${p.s[miss][2]}`;else o.say='방법은 알겠어요. 그럼 답은 얼마예요?';o.du=s.u-u0;return o}
export const solve=p=>[...p.s.map(q=>q[1]),`답 ${p.a.join(', ')}`];
// 형준도 근무한다. 한 문제를 다 풀어 주지만 90%는 넘기지 않는다
export function help(s,r=Math.random){if(s.tt||!s.p)return 0;const u=s.u;s.u=Math.max(u,Math.min(84,Math.round(u+GAIN[s.lv]*.55)));s.hand=false;s.p.done=true;s.wait=I(r,7,15);return s.u-u}
export const passed=l=>l.filter(s=>s.u>=GOAL).length,graded=l=>l.filter(s=>s.sheet?.done).length,free=l=>passed(l)>=NEED&&graded(l)>=NEED;
// ── 떠윤. 아무리 설명해도 이해도는 10%를 넘지 않는다
const TQ=['3 더하기 4는 왜 34가 아니에요?','분수에서 위에 있는 게 분모예요, 엄마예요?','0은 숫자예요, 글자예요?','삼각형은 각이 몇 개예요? 힌트 주세요.','2 곱하기 3이랑 3 곱하기 2 중에 뭐가 더 커요?','x가 뭔지 알면서 왜 자꾸 물어봐요?','짝수는 왜 짝이 있어요?','1.5는 1이에요, 5예요?','원주율은 누구 거예요?','마이너스 1은 어디로 갔어요?'],
 TA=['아하, 그러니까 답은 목요일이죠?','네! 그럼 7은 동그라미네요.','알겠어요. 분모가 더 오빠인 거네요.','이해했어요. 답은 떡볶이요.','그럼 루트는 집에 가는 길이에요?','저 방금 다 이해했어요. 그런데 질문이 뭐였죠?','와, 그럼 저는 3학년 2반이니까 6이네요.','아, 그래서 삼각형이 세모구나. 그럼 네모는 언제 와요?','계산기가 저를 싫어하나 봐요.','제 지우개는 다르게 말하던데요?'],
 TZ=['쿨… 네, 듣고 있어요… 쿨…','(눈을 뜬 채로 자고 있다)','음냐… 5번이요…'],TH=['그럼 이제 집에 가도 되죠?','엄마가 지금 오라고 한 것 같아요. 느낌이요.','저 가방 다 쌌어요. 안녕히 계세요.','오늘은 이만하면 많이 한 것 같아요.'];
export const tease=(s,t,r=Math.random)=>{const u=s.u,k=r();s.u=I(r,0,8);s.mood=k<.24?'sleep':k<.46?'home':'';s.hand=!s.mood;s.wait=I(r,6,14);const say=s.mood==='sleep'?P(r,TZ):s.mood==='home'?P(r,TH):`${P(r,TA)} ${s.said=P(r,TQ)}`;return{du:s.u-u,say,done:false,ok:false,tt:true}};
export const wake=(s,r=Math.random)=>{if(!s.tt){s.mood='';return'네, 앉을게요.'}const h=s.mood==='home';s.mood='';s.hand=true;s.said=P(r,TQ);return h?'화장실 가려던 거였어요. 가방은 그냥 멘 거예요.':'안 잤어요. 눈으로 문제를 외우고 있었어요.'};
export const drift=(s,r=Math.random)=>{if(s.kind==='chat'&&!s.tt){if(s.mood||s.hand||s.solo||r()>.6)return'';if(r()<.55){s.mood='talk';s.topic=I(r,0,CHAT.length-1);return CHAT[s.topic][0]}s.mood='home';s.why=I(r,0,OUT.length-1);return P(r,LEAVE)}if(!s.tt||s.mood||r()>.5)return'';s.mood=r()<.55?'sleep':'home';s.hand=false;return P(r,s.mood==='sleep'?TZ:TH)};
export const troll=(r=Math.random)=>({n:TT,tt:true,lv:0,u:I(r,1,6),kind:'',bond:0,bad:0,solo:0,p:null,got:false,st:[],hand:false,wait:2,mood:''});
// 한 반: 수준은 무작위로 섞고 떠윤은 늘 있다
export function room(names,r=Math.random){const K=Object.keys(KIND),l=names.map((n,i)=>{const s=student(n,P(r,[0,1,1,1,2,2]),r);s.kind=K[i%K.length];return s});l.slice().sort(()=>r()-.5).slice(0,NEED).forEach(s=>s.sheet=sheet(s,r));l.splice(I(r,0,l.length),0,troll(r));l.filter(s=>s.kind!=='shy').sort(()=>r()-.5).slice(0,5).forEach(s=>raise(s,r));return l}
// ── 학생마다 다른 버릇. 같은 도움이라도 버릇에 맞아야 이해도가 잘 오른다
export const KIND={all:'끝까지 풀어 달라는 편',self:'실마리만 주면 혼자 푸는 편',calc:'중간 계산을 물으면 답하는 편',shy:'말을 걸어야 묻는 편',chat:'딴 이야기를 하거나 나가려는 편'};
export const ACT={hint:'첫 줄만 알려 준다',ask:'중간 계산을 물어본다',full:'끝까지 풀어 준다',push:'혼자 해 보라고 한다'};
const WANT={all:{full:1,hint:.12,ask:0,push:0},self:{full:.55,hint:.35,ask:.35,push:.35},calc:{full:.55,hint:.15,ask:.5,push:.1},shy:{full:.85,hint:.35,ask:.12,push:0},chat:{full:.65,hint:.3,ask:.4,push:.1}};
const SAY={all:{hint:['거기까진 들었는데요, 그다음은요? 끝까지 풀어 주세요.','첫 줄은 알겠는데 두 번째 줄부터가 문제예요. 그냥 다 풀어 주시면 안 돼요?'],ask:['그걸 모르니까 여쭤보는 거잖아요. 풀어 주세요.','모르겠어요. 답까지 써 주세요.'],push:['아, 선생님 제발요. 한 번만 풀어 주세요.','혼자 하면 저 오늘 집에 못 가요.'],full:['오, 다 써 주시니까 알겠어요. 그대로 다시 써 볼게요.','이렇게 끝까지 봐야 이해가 돼요. 감사합니다.']},
self:{hint:['아, 이해됐어요! 잠깐만요, 제가 해 볼게요.','아 이해됐어요. 나머지는 제가 풀게요.'],ask:['음, 그러니까… 아, 이해됐어요! 제가 해 볼게요.'],push:['어디서 시작하는지만 알려 주시면 돼요.','시작만 알려 주세요. 그다음은 제가 할게요.'],full:['끝까지 안 알려 주셔도 됐는데. 다음 문제는 제가 해 볼게요.','아, 제가 풀려고 했는데요. 그래도 알겠어요.']},
calc:{hint:['말로 들으면 헷갈려요. 하나씩 물어봐 주시면 계산해 볼게요.','저한테 물어봐 주세요. 계산은 할 수 있어요.'],push:['뭐부터 계산하면 돼요? 물어봐 주세요.'],full:['네… 보면 알겠는데 직접 하면 또 막힐 것 같아요.','한 줄씩 저한테 물어봐 주시면 더 잘 알 것 같아요.']},
shy:{hint:['아… 네. 조금 알 것 같아요.','…여기까지는 알겠어요.'],ask:['…잘 모르겠어요. 죄송해요.','(작은 목소리로) 틀릴 것 같아서요…'],push:['네… 혼자 해 볼게요…'],full:['아, 이런 거였구나. 여쭤보길 잘했어요.','감사합니다… 다음에도 여쭤봐도 돼요?']},
chat:{hint:['오, 그렇구나. 근데 선생님 점심 뭐 드셨어요?','네네. 아, 진짜 알겠어요. 반만요.'],push:['그럼 저 잠깐 바람 좀 쐬고 와서 할게요.','혼자 하면 심심한데요.'],full:['선생님 진짜 빨리 푸시네요. 저도 알겠어요.','오, 끝! 그럼 이제 쉬는 시간이죠?']}};
const up=(s,g)=>{const u=s.u;s.u=Math.min(100,Math.round(s.u+g*GAIN[s.lv]*(1+Math.max(-1,Math.min(2,s.bond||0))*.12)));return s.u-u};
const finish=(s,r)=>{s.p.done=true;s.hand=false;s.solo=0;s.got=true;s.st=s.st.map(()=>true);s.wait=I(r,5,12);const u=s.u;if(s.u>=GOAL-3)s.u=Math.max(s.u,GOAL+I(r,0,7));return s.u-u};
// 글 대신 단추로 고른 도움. 버릇에 따라 대답과 오르는 폭이 다르다
export function act(s,k,r=Math.random){const p=s.p,o={du:0,done:false,ok:false};if(!p||p.done||s.solo||!s.hand)return{...o,say:'지금은 괜찮아요.'};const w=WANT[s.kind]||WANT.chat,said=P(r,SAY[s.kind]?.[k]||['네.']);s.known=true;
 if(k==='full'){o.du=up(s,w.full*(s.got||s.st.some(Boolean)?.75:1));o.du+=finish(s,r);return{...o,done:true,say:said}}
 if(k==='push'){if(s.kind==='shy'){s.hand=false;s.bond--;s.wait=I(r,8,14);return{...o,say:said}}if(s.kind==='self'&&s.st.some(Boolean)){s.solo=I(r,5,8);s.hand=false;return{...o,solo:true,say:'네, 거의 다 왔어요. 제가 마저 할게요.'}}if(s.lv===2&&!s.push&&r()<.6){s.solo=I(r,7,11);s.hand=false;s.push=1;return{...o,solo:true,say:'음… 그럼 한 번 더 해 볼게요. 조금만 기다려 주세요.'}}s.push=1;return{...o,say:said}}
 const i=s.st.indexOf(false);
 if(k==='hint'){if(i<0)return{...o,say:'그건 들었어요. 그럼 답은 얼마예요?'};s.st[i]=true;o.du=up(s,w.hint*(i?.6:1));if(s.kind==='self'){s.solo=I(r,5,8);s.hand=false;o.solo=true}else if(i)return{...o,say:'이제 방법은 알겠어요. 답은 어떻게 돼요?'};return{...o,say:said,line:p.s[i][1]}}
 // 중간 계산을 묻는다
 if(s.kind==='all'||s.kind==='shy'){o.du=up(s,w.ask);return{...o,say:said}}
 if(s.kind==='self'){s.st[Math.max(0,i)]=true;o.du=up(s,w.ask);s.solo=I(r,4,7);s.hand=false;return{...o,solo:true,say:said}}
 if(i<0||i===s.st.length-1){o.du=up(s,w.ask);o.du+=finish(s,r);return{...o,done:true,ok:true,say:`${i<0?'':p.s[i][1]+'. '}그러니까 답은 ${p.a.join(', ')}이죠? 맞죠?`}}
 if(s.lv===0&&!s.slip&&r()<.35){s.slip=1;return{...o,say:'음… 더하는 건가? 아, 아닌 것 같아요. 한 번만 더 물어봐 주세요.'}}s.slip=0;s.st[i]=true;o.du=up(s,w.ask);return{...o,ok:true,say:`${p.s[i][1]}. 여기까지 맞아요?`}}
// 혼자 푸는 학생의 시간을 흘린다. 다 풀면 한 말을 돌려준다
export function work(s,dt,r=Math.random){if(!(s.solo>0)||(s.solo-=dt)>0)return'';up(s,s.kind==='self'?.7:.8);finish(s,r);return P(r,[`다 풀었어요. 답 ${s.p.a.join(', ')} 맞죠?`,`됐다! ${s.p.a.join(', ')} 나왔어요.`])}
// 글로 답했을 때도 버릇이 드러난다
export function answer(s,t,r=Math.random){if(s.tt)return reply(s,t,r);if(s.kind==='calc'&&/[?？]\s*$|얼마|어떻게 ?(될|돼|하)|뭐(야|지|예요|일까)|계산해 ?(봐|볼)/.test(t)&&!right(s.p||{a:['없음']},t))return act(s,'ask',r);const o=reply(s,t,r);s.known=true;if(o.done||o.bad||!s.p)return o;if(s.kind==='self'&&s.st.some(Boolean)){s.solo=I(r,4,7);s.hand=false;return{...o,solo:true,say:P(r,SAY.self.hint)}}if(s.kind==='all'&&o.du)return{...o,say:`${o.say} 끝까지 다 써 주세요.`};return o}
// 말을 걸었을 때. 손을 들지 않는 학생은 이때 질문을 꺼낸다
export function greet(s,r=Math.random){if(s.tt||s.hand)return s.said||'';if(s.mood==='talk')return CHAT[s.topic][0];if(s.mood==='home')return P(r,LEAVE);if(s.solo)return'거의 다 풀었어요. 잠깐만요.';if(s.kind==='shy'&&s.u<GOAL){raise(s,r);return s.said=`저… 사실 물어볼 게 있었는데요. ${s.said}`}return s.u>=GOAL?P(r,['이 단원은 이제 괜찮아요.','오늘 목표는 다 했어요. 복습하고 있어요.']):P(r,['지금은 혼자 풀고 있어요.','아직은 괜찮아요. 막히면 손 들게요.'])}
export const more=(s,r=Math.random)=>{if(s.tt||s.hand||s.solo||s.mood)return s.said||'';if(s.u>=GOAL)return'아니요, 이제 없어요. 감사합니다.';return`네, 하나 더 있어요. ${raise(s,r)}`};
// ── 딴 이야기와 자습실을 나가려는 학생
const LEAVE=['저 잠깐 나갔다 올게요.','오늘은 여기까지만 하면 안 돼요?','선생님, 저 먼저 가 볼게요.'],OUT=[['화장실이 급해요.','break'],['배고파서 집중이 안 돼요. 편의점만 다녀올게요.','break'],['친구가 밑에서 기다려요.','stop'],['그냥 답답해서요. 문제가 하나도 안 풀려요.','talk'],['엄마한테 전화가 왔어요.','break']];
const CHAT=[['선생님도 고등학생 때 수학 잘하셨어요?','틀린 문제를 세 번씩 다시 풀었다고 말한다','세 번이요? 저는 두 번째에서 포기했는데. 이거 세 번째로 풀어 볼게요.'],['어제 야구 보셨어요? 9회에 난리 났어요.','몇 회까지 봤는지 되묻는다','끝까지 봤죠. 그래서 숙제를 못 했어요. 아, 이건 비밀이에요.'],['선생님, 급식에 마라탕 나온 학교 있대요.','그 학교 전학 조건을 농담으로 묻는다','수학 2등급이래요. 갑자기 공부하고 싶어졌어요.'],['MBTI가 뭐예요? 저는 시험 볼 때만 바뀌어요.','시험 볼 때는 뭐로 바뀌는지 묻는다','찍기형이요. 근데 이 문제는 찍기 싫어요.'],['선생님은 왜 조교 하세요?','누가 이해했다고 말할 때가 좋다고 한다','오… 그럼 제가 한 번 말해 드려야겠네요. 이 문제 알려 주세요.'],['주말에 자습 나오는 사람은 저밖에 없을걸요.','여기 스물여덟 명 있다고 알려 준다','다들 왜 이렇게 열심히 해요? 저도 하나만 풀고 갈게요.']];
export const TALK={chat:'같이 이야기한다',turn:'문제로 말을 돌린다',hush:'조용히 하라고 한다'},STOP={stop:'자리에 앉으라고 한다',why:'왜 나가는지 묻는다',break:'10분 쉬고 오라고 한다',talk:'문 앞에서 같이 이야기한다',go:'그냥 보내 준다'};
export const chatline=s=>CHAT[s.topic]?.[1]||TALK.chat;
export function talk(s,k,r=Math.random){if(s.mood!=='talk')return{say:'네?'};const c=CHAT[s.topic];s.mood='';s.known=true;if(k==='hush'){s.bond--;s.bad++;s.wait=I(r,12,20);return{say:P(r,['네… 조용히 할게요.','저만 떠든 거 아닌데요.'])}}raise(s,r);if(k==='chat'){s.bond=Math.min(2,s.bond+1);return{say:`${c[2]} ${s.said}`}}return{say:`아, 맞다. 문제요. ${s.said}`}}
// 나가려는 학생. 이유를 들으면 알맞은 선택이 드러난다. out은 자리를 비우는 초
export function leave(s,k,r=Math.random){if(s.mood!=='home'||s.tt)return{say:'네?'};const[t,best]=OUT[s.why];s.known=true;if(k==='why'){s.told=true;return{say:t}}const back=(b,say)=>{s.mood='';s.told=false;s.bond=Math.max(-1,Math.min(2,s.bond+b));raise(s,r);return{say:`${say} ${s.said}`}};
 if(k==='go'){s.told=false;s.bad++;s.out=I(r,16,24);s.how='hj';return{say:'진짜요? 감사합니다!',out:s.out}}if(k==='break'){s.told=false;s.out=I(r,9,14);s.how=best==='break'?'good':'late';if(best!=='break')s.bad++;return{say:best==='break'?'금방 다녀올게요. 감사합니다.':'오, 쉬는 시간이다!',out:s.out}}
 if(k==='talk')return back(best==='talk'?2:0,best==='talk'?'사실 앞 단원부터 막혔거든요. 말하고 나니까 좀 낫네요. 이것부터 볼게요.':'네네, 들어갈게요. 들어간 김에 하나만요.');
 if(best==='break'&&r()<.6){s.bond--;return{say:`${t} 진짜예요. 금방 올게요.`}}return back(best==='stop'?1:-1,best==='stop'?'들켰다. 앉을게요.':'알겠어요… 앉을게요.')}
export function home(s,r=Math.random){const h=s.how;s.mood='';s.out=0;s.how='';if(h==='good'){s.bond=Math.min(2,s.bond+1);raise(s,r);return`${s.n}: 다녀왔습니다. ${s.said}`}s.wait=I(r,6,10);return h==='hj'?`형준: ${jo(s.n,'이/')}랑 편의점 앞에서 만나 같이 올라왔어요.`:`${s.n}: 10분이 이렇게 짧아요? 앉을게요.`}
// ── 답안지. 한 사람이 두 문제를 풀었고, 같은 값을 다르게 적은 답도 있다
const near=(p,r)=>{const v=p.a.map(val);if(v.some(Number.isNaN))return p.a[0].replace(/-?\d+/,m=>String(+m+1));const n=v.map((x,i)=>i?x:Number.isInteger(x)?x+P(r,[-2,-1,1,2,10]):r()<.5?-x:x+1);return n.map(x=>Number.isInteger(x)?String(x):String(Math.round(x*100)/100)).join(', ')};
const alike=(p,r)=>{const f=/^(-?\d+)\/(\d+)$/.exec(p.a[0]);if(p.a.length>1&&r()<.6)return p.a.slice().reverse().join(', ');if(f&&[2,4,5].includes(+f[2])&&r()<.6)return String(f[1]/f[2]);return p.a.join(', ')};
export function sheet(s,r=Math.random){const o=[];while(o.length<2){const p=problem(r,s.lv===0?1:0,o[0]?.p.u),ok=r()<[.35,.55,.75][s.lv];let w=ok?alike(p,r):near(p,r),k=0;while(!ok&&right(p,'답은 '+w)&&k++<9)w=near(p,r);o.push({p,w,ok:right(p,'답은 '+w),mark:null,fix:0})}if(o.every(q=>q.ok)&&r()<.7){const q=o[1];let k=0,w;do w=near(q.p,r);while(right(q.p,'답은 '+w)&&k++<9);q.w=w;q.ok=right(q.p,'답은 '+w)}return{q:o,st:'mark',done:false,first:null}}
export const mark=(h,i,v)=>{if(h.st==='mark'&&h.q[i]&&!h.q[i].ok2)h.q[i].mark=v};
// 채점을 마친다. 잘못 매긴 칸은 학생이 다시 봐 달라고 한다
export function hand(s){const h=s.sheet;if(!h||h.st!=='mark')return{say:''};if(h.q.some(q=>q.mark==null))return{say:'아직 매기지 않은 문제가 있습니다.',bad:true};const w=h.q.map((q,i)=>q.mark!==q.ok?i:-1).filter(i=>i>=0);if(w.length){h.q[w[0]].mark=null;const q=h.q[w[0]];return{bad:true,say:q.ok?`선생님, ${w[0]+1}번 답은 ${q.p.a.join(', ')}이랑 같은 값 아니에요?`:`어, ${w[0]+1}번 맞았어요? 답지에는 ${q.p.a.join(', ')}이라고 되어 있는데요.`}}h.first??=h.q.filter(q=>q.ok).length*50;return shut(s,`${h.first}점입니다.`)}
const shut=(s,say)=>{const h=s.sheet;if(h.q.every(q=>q.ok)){if(!h.done){h.done=true;h.st='done';const u=s.u;s.u=Math.min(100,s.u+5+(h.first===100?3:0));if(s.u>=GOAL-3)s.u=Math.max(s.u,GOAL);return{say,done:true,du:s.u-u}}return{say,done:true,du:0}}h.st='fix';return{say,du:0}};
export const FIX={retry:'다시 풀게 한다',together:'같이 풀어 준다',note:'틀린 줄에 표시만 해 준다',hj:'형준 조교에게 맡긴다'};
export const wrong=h=>h.q.findIndex(q=>!q.ok);
// 틀린 답을 고치는 네 가지 방법. busy는 형준이 이미 맡은 수
export function fix(s,k,r=Math.random,busy=0){const h=s.sheet;if(!h||h.st!=='fix')return{say:''};const i=wrong(h),q=h.q[i],L=q.p.s,good=(du,say)=>{q.ok=true;q.w=q.p.a.join(', ');q.mark=true;const u=s.u;s.u=Math.min(100,s.u+du);const o=shut(s,say);return{...o,ok:true,du:s.u-u}};q.fix++;
 if(k==='hj')return busy>=3?{say:'형준: 저 지금 세 명 보고 있어요. 이건 직접 봐 주세요.',bad:true}:{...good(1,`형준: ${s.n} ${i+1}번은 제가 옆에 앉아서 고치게 했어요.`),hj:true};
 if(k==='together'){const n=q.step||0;if(n<L.length){q.step=n+1;return{say:s.kind==='calc'||s.kind==='self'?`${n?'그다음은':'먼저'} ${L[n][1]}. 맞죠?`:`${n?'그다음은':'먼저'} 이렇게 하는 거네요. ${L[n][1]}.`,step:n+1}}return good(6,`${P(r,['아, 여기서 틀렸구나.','같이 하니까 되네요.'])} 답은 ${q.p.a.join(', ')}이에요.`)}
 const c=k==='note'?{all:.35,self:.95,calc:.7,shy:.6,chat:.5}[s.kind]:{all:.2,self:.85,calc:.45,shy:.45,chat:.4}[s.kind];if(r()<Math.min(.97,(c??.4)+(s.lv-1)*.12+(q.fix-1)*.2+(q.step||0)*.25))return good(k==='note'?4:5,k==='note'?`표시해 주신 줄에서 부호를 잘못 봤어요. ${q.p.a.join(', ')}이죠?`:P(r,['다시 해 보니까 계산 실수였어요.','아, 문제를 잘못 읽었어요. 고쳤어요.']));
 let w=q.w,n=0;do w=near(q.p,r);while((right(q.p,'답은 '+w)||w===q.w)&&n++<9);q.w=w;return{say:s.kind==='all'?`모르겠어요. 같이 풀어 주시면 안 돼요? 이번엔 ${w} 나왔어요.`:s.kind==='chat'?`${w}! 아니에요? 그럼 찍은 건데 아깝다.`:`다시 풀었는데 ${w} 나왔어요. 이것도 아니에요?`,bad:true}}
// ── 형준과 나누는 이야기. 맨체스터 시티 소식은 2026년 12월 26일까지 보도된 내용이다
export const HJ={top:['형준: 네, 선생님. 무슨 일이에요?',[['맨시티 징계 어떻게 됐대?','city'],['군대 고생해라. 화이팅이다!','army'],['요즘 누가 제일 공부 안 해?','bad'],['질문 많은 학생 좀 봐 줘','help']]],
city:['형준: 115건 중에 114건이 인정됐잖아요. 12월 6일에는 958쪽짜리 결정문도 공개됐고요.',[['맨시티는 인정했어?','city2'],['그럼 승점은 얼마나 깎여?','city3'],['다른 얘기 하자','top']]],
city2:['형준: 아니요. 항소했어요. 심리는 12월 14일에 시작해서 크리스마스 전에 끝났고, 결과는 1월에 나온대요. 그 전까지는 확정이 아니에요.',[['그럼 승점은 얼마나 깎여?','city3'],['우승컵은 어떻게 되는데?','city4'],['다른 얘기 하자','top']]],
city3:['형준: 아직 안 정해졌어요. BBC가 에버턴 때 비율로 계산하면 207점까지 나온다고 했어요. 한 시즌 다 이겨도 114점인데요. 게리 네빌은 해마다 25점에서 30점씩 네다섯 시즌 깎자고 했고요.',[['207점은 거의 두 시즌 전승이네','city5'],['맨시티는 인정했어?','city2'],['다른 얘기 하자','top']]],
city4:['형준: 그것도 징계 심리를 따로 해야 알 수 있어요. 지금 나오는 강등 얘기는 다 예상이에요.',[['그럼 승점은 얼마나 깎여?','city3'],['1월에 결과 보고 다시 얘기하자','top']]],
city5:['형준: 등차수열이죠. 38경기에 3점씩이니까 228점이 두 시즌 전승이에요. 이거 학생들한테 문제로 내도 되겠는데요.',[['그 문제는 내가 낼게','top'],['우승컵은 어떻게 되는데?','city4']]],
army:['형준: 감사합니다, 선생님. 건강하게 잘 다녀오겠습니다!',[['다른 얘기 하자','top']]]};
// 불성실한 학생 이야기. 방에 있는 학생의 지금 모습으로 말한다
export function gossip(l,n=0){const t=l.find(s=>s.tt),b=l.filter(s=>!s.tt&&(s.kind==='chat'||s.bad)).sort((a,b)=>b.bad-a.bad||a.u-b.u),o=[];if(t)o.push(`형준: ${t.n}이요. 제가 분수를 세 번 설명했는데 피자 얘기만 하고 갔어요. 이해도가 ${t.u}%예요. 이거 오류 아니죠?`);for(const s of b.slice(0,3))o.push(s.bad?`형준: ${jo(s.n,'이/가')} 오늘만 ${s.bad}번 딴짓했어요. 연필보다 가방을 더 오래 잡고 있던데요.`:s.mood==='home'?`형준: ${s.n} 보세요. 지금도 나가려고 하잖아요. 문이랑 제일 친해요.`:`형준: ${jo(s.n,'은/는')} 말은 제일 많은데 문제집은 어제랑 같은 쪽이에요. 이해도 ${s.u}%요.`);const h=l.filter(s=>s.kind==='all')[0];if(h)o.push(`형준: ${jo(h.n,'은/는')} 풀이를 끝까지 써 줘야 돌아가요. 제 팔이 먼저 졸업할 것 같아요.`);return o[n%o.length]}
export const RIPE=['그래도 자리는 지키잖아. 좀 더 봐주자','내가 가서 얘기해 볼게','걔 진짜 심하지'],RIPOST=['형준: 하긴, 안 나오는 것보다는 낫죠. 제가 한 번 더 앉혀 볼게요.','형준: 선생님 말은 듣더라고요. 부탁드려요.','형준: 쉿, 뒤에서 듣고 있을지도 몰라요.'];
