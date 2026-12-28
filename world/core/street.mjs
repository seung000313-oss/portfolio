/* 열 동네의 골목. 어느 길에 전봇대, 세워 둔 차, 거리 시설을 놓을지 정한다. 자리는 좌표로 정해져 다시 가도 같다. */
// [첫 칸 x, z, 줄마다 채운 칸(16진수, 낮은 자리가 서쪽)]. 한 칸은 250m이고 상호 주소의 동 이름으로 정했다
const D={seoul:{'성내동':[5250,500,'4.5e.7e.7e.7f.7e.3e.78.20'],'천호동':[4750,-1000,'200.664.7fe.7fe.7ff.7fc.1f0.80'],'전농동':[-1500,-5000,'10.18.fc.1fc.1ff.1ee.6'],'보문동':[-4000,-4750,'7.7.c.c'],'안암동':[-3500,-5750,'c.1c.3e.1f.1e.e.6'],'미사동':[10500,-4250,'3c.77e.fff.7ff.3ff.7ff.ffe.ffc.ffc.9fe.1fc.be.1f.1f.7e.36.3c'],'연희동':[-12500,-4500,'180.380.7e0.3f0.3f8.1fc.fe.7f.78.70'],'잠실동':[750,2250,'300.13ff.1bff.3fff.1fff.1f9f.fbf.8e.4e'],'구일역':[-17750,4000,'30.fe.1fe.1ff.1ff.1ff.1e3.e2.40']},pyeongtaek:{'합정동':[250,2750,'4.1f.77f.7ff.7fc.3c2.182.80']}};
const Z={};for(const r in D){Z[r]=new Map;for(const n in D[r]){const[x,z,s]=D[r][n];s.split('.').forEach((h,j)=>{const v=parseInt(h,16);for(let i=0;i<16;i++)if(v>>i&1)Z[r].set((x+i*250)+'_'+(z+j*250),n)})}}
export const dong=(id,x,z)=>Z[id]?.get(Math.round(x/250)*250+'_'+Math.round(z/250)*250)||null;
// 건물을 세밀하게 짓는 원 [x, z, 반지름]
export const cells=id=>[...(Z[id]||new Map).keys()].map(k=>[...k.split('_').map(Number),178]);
export const NEW=new Set(['미사동','잠실동']); // 전선을 땅에 묻은 계획도시
export const rnd=(x,z,k=0)=>{const s=Math.sin(x*12.9898+z*78.233+k*37.719)*43758.5453;return s-Math.floor(s)};
const near=(g,x,z,own)=>{for(let a=-1;a<2;a++)for(let b=-1;b<2;b++)for(const s of g.get(Math.floor(x/20)+a+'_'+(Math.floor(z/20)+b))||[]){if(s[5]===own)continue;const dx=s[2]-s[0],dz=s[3]-s[1],u=Math.max(0,Math.min(1,((x-s[0])*dx+(z-s[1])*dz)/(dx*dx+dz*dz||1)));if(Math.hypot(x-s[0]-dx*u,z-s[1]-dz*u)<s[4])return true}return false};
// 타일의 길 전체를 20m 칸에 담는다. 교차로 위에는 아무것도 놓지 않으려고 쓴다
export function roads(paths,ox,oz){const g=new Map;paths.forEach((r,n)=>{if(r.c>8)return;for(let i=3;i<r.q.length;i+=3){const a=r.q[i-3]+ox,b=r.q[i-1]+oz,c=r.q[i]+ox,d=r.q[i+2]+oz,l=Math.hypot(c-a,d-b),s=[a,b,c,d,r.w/2+.25,n],w=new Set;for(let u=0;u<=l+8;u+=8){const f=Math.min(1,u/(l||1)),k=Math.floor((a+(c-a)*f)/20)+'_'+Math.floor((b+(d-b)*f)/20);if(!w.has(k)){w.add(k);g.has(k)?g.get(k).push(s):g.set(k,[s])}}}});return g}
// 길 하나를 따라 자리를 잡는 도구. 교차로, 건물, 이미 놓은 것과 겹치면 놓지 않는다
const rail=(r,n,ox,oz,g,hit)=>{const q=r.q,S=[0],o=[];for(let i=3;i<q.length;i+=3)S.push(S.at(-1)+Math.hypot(q[i]-q[i-3],q[i+2]-q[i-1]));
 const at=(s,d)=>{let i=1;while(i<S.length-1&&S[i]<s)i++;const a=i*3-3,l=S[i]-S[i-1]||1,f=(s-S[i-1])/l,dx=(q[a+3]-q[a])/l,dz=(q[a+5]-q[a+2])/l;return[q[a]+(q[a+3]-q[a])*f-dz*d+ox,q[a+2]+(q[a+5]-q[a+2])*f+dx*d+oz,Math.atan2(-dx,-dz)]};
 const put=(k,s,d,rad,v)=>{const p=at(s,d);if(near(g,p[0],p[1],n)||hit(p[0],p[1],rad)||o.some(t=>Math.hypot(t[1]-p[0],t[2]-p[1])<(k==='car'||t[0]==='car'?3.2:1)))return false;o.push([k,p[0],p[1],p[2],v??rnd(p[0],p[1],1)]);return true};return{L:S.at(-1),o,at,put}};
// 도시 전체에 까는 가로등과, 열 동네 밖의 길가 주차 차량과 거리 시설. 가로등의 방향은 등이 길 쪽을 보는 각이고 마지막 값은 크기다
export function dress(r,n,ox,oz,id,g,hit){if(r.b||r.c<2||r.c>7||r.c===6)return[];const{L,o,at,put}=rail(r,n,ox,oz,g,hit);if(L<12)return o;const m=at(L/2,0),dn=dong(id,m[0],m[1]),e=r.w/2,big=r.w>=8,h=rnd(m[0],m[1],7),gap=big?27:33;
 for(let s=Math.min(L/2,6+h*8),i=0;s<L-4;s+=gap,i++)for(const w of big&&r.w>15?[1,-1]:[(i+(h<.5))%2?1:-1]){const d=w*(e+.55);if(put('lamp',s,d,.3,big?1:.62)){const l=o.at(-1);l[3]+=w>0?Math.PI:0}}
 if(!dn&&!big){const side=h<.5?-1:1;for(let s=7;s<L-7;s+=5.9){const v=rnd(m[0]+s,m[1],2);if(v<.30)put('car',s,(v<.20?1:-1)*side*(e+1.02),1.02)}for(let s=4;s<L-4;s+=12){const v=rnd(m[0],m[1]+s,3),d=(v*50%1<.5?1:-1)*(e+.6);if(v<.10)put('bike',s,d,.4);else if(v<.18)put('bollard',s,d,.2);else if(v<.23)put('hydrant',s,d,.3);else if(v<.29)put('cone',s,d,.25)}}
 return o}
// 한 길에 놓을 것. hit(x, z, r)은 건물에 닿는지 알려 준다. 돌려주는 값은 [종류, x, z, 길 방향, 무작위 값]
export function layout(r,n,ox,oz,id,g,hit){if(r.b||r.c<2||r.c>8||r.c===6)return[];const{L,o,at,put}=rail(r,n,ox,oz,g,hit);if(L<9)return o;
 const m=at(L/2,0),dn=dong(id,m[0],m[1]);if(!dn)return o;const old=!NEW.has(dn),small=r.c>=5,h=rnd(m[0],m[1]),side=h<.5?-1:1,e=r.w/2;
 if(old&&r.c>=4&&r.w<13){const c=Math.max(1,Math.round((L-8)/29));for(let i=0;i<c;i++){const s=c===1?L/2:4+(L-8)*i/(c-1);put('pole',s,side*(e+.3),.2)||put('pole',s,-side*(e+.3),.2)}}
 if(small){for(let s=6;s<L-6;s+=5.9){const v=rnd(m[0]+s,m[1],2);if(v<(old?.24:.13))put('car',s,(v<.12?1:-1)*side*(e+1.02),1.02)}
  for(let s=3;s<L-3;s+=old?6.5:13){const v=rnd(m[0],m[1]+s,3),d=(v*50%1<.5?1:-1)*(e+.55);if(old){if(v<.13)put('trash',s,d,.4);else if(v<.3)put('pots',s,d,.35);else if(v<.36)put('cone',s,d*.93,.25);else if(v<.40)put('hydrant',s,d,.3);else if(v<.46)put('bike',s,d,.4)}else if(v<.2)put('bed',s,d+Math.sign(d)*.5,.8);else if(v<.34)put('bike',s,d,.4)}}
 if(old&&small&&h>.62&&L>16)put('mirror',3.2,-side*(e+.3),.2);
 if(!old)for(const s of[2.2,L-2.2])for(const d of[-e-1.1,e+1.1])if(r.c>=4)put('bollard',s,d,.15);
 for(let s=8;s<L-5;s+=old?17:31){const v=rnd(m[0]+s,m[1],5),p=at(s,(v-.5)*r.w*.55);if(v<.75)o.push([v<.42?'lid':'patch',p[0],p[1],p[2],v])}
 return o}
// 전봇대끼리 전선을 잇는다. 한 대에서 가까운 두 대까지, 건물을 뚫지 않는 것만 고른다
export function wires(P,clear){const o=[],n=new Map;P.forEach((a,i)=>{const c=[];for(let j=i+1;j<P.length;j++){const d=Math.hypot(P[j][1]-a[1],P[j][2]-a[2]);if(d>9&&d<44)c.push([d,j])}c.sort((x,y)=>x[0]-y[0]);let k=0;for(const[,j]of c){if(k>1)break;if((n.get(j)||0)>2||!clear(a[1],a[2],P[j][1],P[j][2]))continue;o.push([i,j]);k++;n.set(j,(n.get(j)||0)+1)}});return o}
