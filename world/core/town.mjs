/* 아파트 단지와 눈에 띄는 가게를 다루는 계산. 화면을 모른다. */
import{inRing}from'./parks.mjs';
export const CELL=80,BIG=250;
const undo=(a,k)=>{const o=[a[0]/k,a[1]/k];let x=a[0],z=a[1];for(let i=2;i<a.length;i+=2){x+=a[i];z+=a[i+1];o.push(x/k,z/k)}return o};
// 단지 이름에서 간판에 쓸 짧은 이름을 만든다
export const short=n=>{const s=n.replace(/\s*(아파트|APT|apt)\s*$/,'').replace(/\s*(아파트)\s+(?=\S)/,' ').trim();return s.length>1?s:n};
export const tile=(x,z)=>Math.floor(x/1000)+'_'+Math.floor(z/1000);
export const hash=s=>[...s].reduce((a,c)=>(a*31+c.charCodeAt(0))>>>0,7);
// 단지마다 정해지는 색: [울타리, 문주 돌, 간판 바탕]
export const TONE=[[0x2d4a3a,0x8d8475,'#17503a'],[0x3a3f45,0x77797b,'#1b2f4d'],[0x5b4632,0x9a8a74,'#5a3420'],[0xd9dcd8,0x6e6a64,'#23364f'],[0x26384c,0xa39c8f,'#123f73'],[0x4a5a34,0x857b6b,'#33502a']];
// 학교는 벽돌 기둥과 밝은 살, 청동색 명판으로 아파트와 구분한다
export const SCHOOL=[[0xe8e6dc,0x8f4a34,'#5b3d17'],[0x2f6b4c,0x9a5a3c,'#4a3a1c'],[0xdfe5e8,0x7d4030,'#1f3a5f']];
export const tone=p=>p.k?SCHOOL[hash(p.n)%SCHOOL.length]:TONE[hash(p.n)%TONE.length];
// town.json의 apt 한 줄: [이름, x, z, 넓이, 고리들, 울타리 선들, 문들]
// 학교(sch)는 끝에 종류 k가 붙는다. 0 아파트, 1 초중고, 2 대학, 3 유치원
export const apts=d=>[...(d.apt||[]),...(d.sch||[])].map(([n,x,z,a,rs,F,G,k=0])=>{rs=rs.map(r=>undo(r,1));let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;for(const r of rs)for(let i=0;i<r.length;i+=2){x0=Math.min(x0,r[i]);x1=Math.max(x1,r[i]);z0=Math.min(z0,r[i+1]);z1=Math.max(z1,r[i+1])}return{n,x,z,a,k,rs,box:[x0,x1,z0,z1],F:F.map(f=>undo(f,10)),G}});
const put=(m,k,o)=>{let l=m.get(k);if(!l)m.set(k,l=[]);l.push(o)};
// 80m 칸마다 지나는 울타리 조각과 문, 250m 칸마다 걸치는 단지
export function grid(P){const c=new Map,b=new Map;for(const p of P){for(let i=Math.floor(p.box[0]/BIG);i<=Math.floor(p.box[1]/BIG);i++)for(let j=Math.floor(p.box[2]/BIG);j<=Math.floor(p.box[3]/BIG);j++)put(b,i+'_'+j,p);
  for(const f of p.F)for(let i=2;i<f.length;i+=2){const[x0,z0,x1,z1]=[f[i-2],f[i-1],f[i],f[i+1]];for(let u=Math.floor(Math.min(x0,x1)/CELL);u<=Math.floor(Math.max(x0,x1)/CELL);u++)for(let v=Math.floor(Math.min(z0,z1)/CELL);v<=Math.floor(Math.max(z0,z1)/CELL);v++)put(c,u+'_'+v,{k:'f',p,x0,z0,x1,z1})}
  for(const g of p.G)put(c,Math.floor(g[1]/CELL)+'_'+Math.floor(g[2]/CELL),{k:'g',p,t:g[0],x:g[1],z:g[2],a:g[3],w:g[4]})}return{c,b}}
// 학교 운동장이 놓이면 그 자리에 겹치는 예전 운동장은 뺀다
export const yards=(old,add)=>{const m=new Map;for(const y of add)put(m,Math.floor(y[1]/100)+'_'+Math.floor(y[2]/100),y);const hit=(x,z)=>{for(let i=-1;i<2;i++)for(let j=-1;j<2;j++)for(const y of m.get(Math.floor(x/100)+i+'_'+(Math.floor(z/100)+j))||[]){const X=x-y[1],Z=z-y[2],c=Math.cos(y[5]),s=Math.sin(y[5]);if(Math.abs(X*c-Z*s)<y[3]/2&&Math.abs(X*s+Z*c)<y[4]/2)return true}return false};return[...old.filter(y=>!('sxfd'.includes(y[0])&&hit(y[1],y[2]))),...add]};
export const at=(H,x,z)=>{let o=null;for(const p of H.b.get(Math.floor(x/BIG)+'_'+Math.floor(z/BIG))||[]){const b=p.box;if(x>=b[0]&&x<=b[1]&&z>=b[2]&&z<=b[3]&&p.rs.some(r=>inRing(r,x,z))&&(!o||p.a<o.a))o=p}return o};
// 울타리 한 조각을 칸 안에서 일정한 간격으로 나눈다. 가운데가 칸 안에 드는 토막만 돌려준다
export function split(f,i,j,st){const L=Math.hypot(f.x1-f.x0,f.z1-f.z0),n=Math.max(1,Math.round(L/st)),o=[];for(let k=0;k<n;k++){const a=k/n,b=(k+1)/n,m=(a+b)/2,x=f.x0+(f.x1-f.x0)*m,z=f.z0+(f.z1-f.z0)*m;if(Math.floor(x/CELL)===i&&Math.floor(z/CELL)===j)o.push([f.x0+(f.x1-f.x0)*a,f.z0+(f.z1-f.z0)*a,f.x0+(f.x1-f.x0)*b,f.z0+(f.z1-f.z0)*b])}return o}
// 길을 찾을 때 기준이 되는 가게: [이름 형식, 바탕, 글자, 간판에 쓸 이름(없으면 가게 이름)]. 상표 그림은 쓰지 않는다
export const BRAND=[[/^(CU|씨유)(\s|$|[가-힣])/,'#652d8c','#c9e65a','CU 편의점'],[/^(GS ?25|지에스25)/i,'#0b5fb5','#ffffff','GS25'],[/^(세븐일레븐|7-Eleven)/i,'#0a7a48','#ffffff','세븐일레븐'],[/^이마트 ?24/,'#ffc629','#2b2b2b','이마트24'],[/^(스타벅스|Starbucks)/i,'#0b5a3c','#ffffff','스타벅스'],[/^메가 ?(MGC|엠지씨)?/,'#ffd400','#3b1f12','메가커피'],[/^투썸/,'#b3121d','#ffffff','투썸플레이스'],[/^이디야/,'#1d2f6f','#ffffff','이디야커피'],[/^컴포즈/,'#f7c600','#1c1c1c','컴포즈커피'],[/^빽다방/,'#ffe100','#123a7a','빽다방'],[/^(할리스|Hollys)/i,'#a4111d','#ffffff','할리스'],
 [/^파리 ?바게/,'#1b3f86','#ffffff','파리바게뜨'],[/^뚜레쥬르/,'#0d4a34','#ffffff','뚜레쥬르'],[/^(배스킨|Baskin)/i,'#e0338a','#ffffff','배스킨라빈스'],[/^(던킨|Dunkin)/i,'#f0701f','#ffffff','던킨'],[/^(맥도날드|McDonald)/i,'#c8161d','#ffd027','맥도날드'],[/^(버거킹|Burger King)/i,'#a5231b','#ffe3b0','버거킹'],[/^롯데리아/,'#d6222a','#ffffff','롯데리아'],[/^맘스터치/,'#e7352b','#ffffff','맘스터치'],[/^KFC/i,'#b80f1f','#ffffff','KFC'],[/^(써브웨이|서브웨이|Subway)/i,'#0c7a3e','#ffd82e','써브웨이'],[/^(BBQ|비비큐)/i,'#8f1a1f','#ffffff','BBQ치킨'],
 [/^올리브 ?영/,'#8ac43f','#16361a','올리브영'],[/^다이소/,'#d81f2a','#ffffff','다이소'],[/^이마트(?! ?24)/,'#ffb81c','#1c1c1c','이마트'],[/^홈플러스/,'#c9151e','#ffffff','홈플러스'],[/^롯데마트/,'#d5121e','#ffffff','롯데마트'],[/^(KB ?)?국민은행/i,'#5a5147','#ffcc2a','국민은행'],[/^신한은행/,'#0f46c4','#ffffff','신한은행'],[/^우리은행/,'#0a6bb8','#ffffff','우리은행'],[/^(KEB ?)?하나은행/i,'#00857c','#ffffff','하나은행'],[/은행(\s|$)/,'#1f4f8f','#ffffff',0],[/약국$/,'#ffffff','#c4161c',0],[/주유소/,'#0a7a5a','#ffffff',0],[/(병원|의원|치과)$/,'#ffffff','#0b5fa5',0],[/(마트|슈퍼)$/,'#d3342a','#fff3c4',0]];
export const brand=n=>{const s=n.trim();if(/앞$|정류장|출구/.test(s))return null;for(const[r,b,f,t]of BRAND)if(r.test(s))return{b,f,t:t||s};return null};
// 돌출간판에 세로로 쓸 말. 첫 낱말을 여섯 글자까지 쓴다
export const blade=n=>{const w=n.replace(/[()\[\]·,.'"&-]+/g,' ').trim().split(/\s+/)[0];return[...w].slice(0,6).join('')};
