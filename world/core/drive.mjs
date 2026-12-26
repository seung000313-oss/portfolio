/* 변속기와 크루즈의 계산. 화면을 모르고 숫자만 다룬다. 속도는 m/s, 앞이 +다. */
export const SEL=['P','R','N','D','M'],RATIO=[0,3.6,2.1,1.42,1.05,.82,.66],TOP=RATIO.length-1,IDLE=800,RED=6500;
const FD=4,WH=2*Math.PI*.33,cl=(v,a,b)=>v<a?a:v>b?b:v;
export const rpmAt=(v,g)=>Math.max(IDLE,Math.abs(v)/WH*60*RATIO[g]*FD);
export const box=()=>({sel:'D',g:1,rpm:IDLE,cut:0,help:false,rev:0});
// 레버를 옮긴다. 옮길 수 없으면 까닭을 돌려준다
export function select(b,s,v){if(!SEL.includes(s)||s===b.sel&&!b.help)return'';if(s==='P'&&Math.abs(v)>.8)return'차가 멈춘 뒤에 P로 바꿀 수 있습니다.';if(s==='R'&&v>1.6)return'차가 멈춘 뒤에 R로 바꿀 수 있습니다.';if((s==='D'||s==='M')&&v<-1.6)return'차가 멈춘 뒤에 D로 바꿀 수 있습니다.';if(s==='M'&&b.sel!=='D')b.g=1;b.sel=s;b.help=false;b.rev=0;b.cut=.12;return''}
// 수동으로 한 단 올리거나 내린다. 회전수가 한계를 넘는 단으로는 내리지 않는다
export function shift(b,d,v){if(b.sel!=='M')return'';const g=cl(b.g+d,1,TOP);if(g===b.g)return'';if(d<0&&rpmAt(v,g)>RED)return'속도가 높아 단을 내릴 수 없습니다.';b.g=g;b.cut=.16;return''}
// 자동으로 고를 단. 세게 밟을수록 늦게 올리고 일찍 내린다
export function pick(g,v,gas){while(g<TOP&&rpmAt(v,g)>2300+2700*gas)g++;while(g>1&&rpmAt(v,g)<1250+1000*gas&&rpmAt(v,g-1)<2100+2500*gas)g--;return g}
const pull=(b,v)=>{const r=rpmAt(v,b.g);if(r>=RED)return-1;let best=1;for(let g=1;g<=TOP;g++)if(rpmAt(v,g)<5000){best=g;break}return 7.5*Math.max(0,1-v/46)*Math.min(1,RATIO[b.g]/RATIO[best])*(b.cut>0?.25:1)};
// 한 걸음. y는 +1 엑셀, -1 브레이크, hb는 급제동. 돌려주는 값은 가속도와 멈춰 설 수 있는지(hold)
export function step(b,y,v,dt,hb=false){b.cut=Math.max(0,b.cut-dt);let gas=0,brk=0;
 if(b.sel==='R'&&b.help){if(y>0&&v>-.5){b.sel='D';b.help=false;b.g=1;gas=y}else if(y>0)brk=y;else gas=-y}
 else{gas=Math.max(0,y);brk=Math.max(0,-y);if(b.sel==='D'&&brk&&v<=.5){if((b.rev+=dt)>.35){b.sel='R';b.help=true;b.rev=0;gas=brk;brk=0}}else b.rev=0}
 if(b.sel==='D'||b.sel==='M'){if(b.sel==='D'){const g=pick(b.g,Math.max(0,v),gas);if(g!==b.g&&!(b.cut>0)){b.g=g;b.cut=.16}}}
 const drive=b.sel==='D'||b.sel==='M',w=b.sel==='R'?rpmAt(v,1):drive?rpmAt(v,b.g):IDLE+gas*4200;b.rpm+=(Math.min(RED+200,Math.max(w,drive||b.sel==='R'?IDLE+gas*900:0))-b.rpm)*Math.min(1,dt*(b.cut>0?14:8));
 const s=Math.sign(v);let a,hold=true;if(hb)a=-s*18;else if(b.sel==='P')a=-s*14;else if(brk)a=-s*(Math.abs(v)>.5?15:8);else if(drive&&gas){a=v<0?14:pull(b,v)*gas;hold=false;if(a<0){a=-1.2;hold=true}}else if(b.sel==='R'&&gas){a=v>0?-14:v>-7?-5*gas:0;hold=v<=-7}else a=-s*(b.sel==='N'?.6:drive&&v>1?1.1+.35*RATIO[b.g]:1.6);
 return{a,hold,brake:!!brk||hb,gas}}
// ── 크루즈
export const SET=[20,120];// km/h
export const setAt=(v,road)=>cl(Math.round((v>5?v:road)*3.6/5)*5,30,SET[1]);
// 차로 가운데의 자리(길 중심에서 오른쪽으로 몇 m). 일방통행은 왼쪽 가장자리부터 센다
export function lanes(w,one){const per=one?w:w/2,n=Math.max(1,Math.floor(per/3.05));return Array.from({length:n},(_,i)=>(one?-w/2:0)+(i+.5)*per/n)}
// 앞쪽 d만큼 떨어진 목표점을 보고 도는 빠르기(rad/s)를 정한다
export function steer(x,z,yaw,tx,tz,v){const dx=tx-x,dz=tz-z,l=Math.max(2,Math.hypot(dx,dz)),e=Math.atan2(-dx,-dz)-yaw,s=Math.sin(e),lim=Math.min(1.25,6.5/Math.max(1,v));return cl(2*v*(Math.cos(e)<0?Math.sign(s):s)/l,-lim,lim)}
// 굽은 정도에 맞는 속도. P는 [앞쪽 거리, 6m마다 꺾인 각]
export const bendV=P=>P.reduce((m,[d,k])=>k<.03?m:Math.min(m,Math.sqrt(Math.max(9,3.2*6/k)+2*2.4*Math.max(0,d-2))),99);
export const follow=(gap,ve)=>gap<0?0:Math.max(0,gap*.55+Math.max(0,ve)*.35);
export const accel=(v,vt)=>cl((vt-v)*1.5,-8,3);
