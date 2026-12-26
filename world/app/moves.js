/* 몸동작. 녹화된 걸음 위에 뼈를 덧움직인다. 각 함수는 인물을 받는 자세 함수를 돌려준다. +z가 앞, +x가 왼손 쪽이다.
   땅을 딛는 동작은 골반(hip)과 발 자리(step)만 정한다. 무릎과 발목은 feet.js가 발에 맞춰 접는다. */
const S=Math.sin,cl=(v,a=0,b=1)=>v<a?a:v>b?b:v,ease=t=>t*t*(3-2*t),up=(t,a,b)=>ease(cl((t-a)/(b-a)));
const turn=(e,bone,x,y,z)=>{const b=e.b[bone];if(b){b.rotateX(x);b.rotateY(y);b.rotateZ(z);b.updateMatrixWorld(true)}};
// 발을 w만큼 옮겨 디딘다. 옮기는 동안에는 땅에서 뗀다
const put=(e,s,x,z,w)=>e.step(s,x*w,.05*S(w*3.1416),z*w);
export const jump=(t,vy)=>e=>{const w=cl(t*7),k=cl(vy/6,-1,1);e.leg('L',[.1,-.8,.55+.25*k],[0,-.8,-.55],w);e.leg('R',[-.1,-1,-.12-.2*k],[0,-.85,-.5],w);e.arm('L',[.7,-.35+.5*k,.25],[.35,.3,.8],w);e.arm('R',[-.7,-.35+.5*k,-.1],[-.35,.3,.7],w)};
export const land=t=>e=>{const w=cl(t*5)*.9;e.hip(0,-.2*w,-.04*w);e.bend(.3*w);e.arm('L',[.55,-.7,.3],[.3,-.3,.8],w*.8);e.arm('R',[-.55,-.7,.3],[-.3,-.3,.8],w*.8)};
// 주먹: s는 내지르는 손
export const PUNCH=.42;
export const punch=s=>t=>e=>{e.curl('L','fist');e.curl('R','fist');const k=t/PUNCH,o=k<.2?-ease(k/.2)*.35:k<.42?-.35+1.35*ease((k-.2)/.22):1-ease(cl((k-.42)/.58)),w=cl(k*8)*cl((1-k)*5),m=s==='L'?1:-1,g=s==='L'?'R':'L';put(e,'L',.03,.2,w);put(e,'R',-.05,-.16,w);e.hip(-m*.03*o,-.07*w,(.13*o-.02)*w);e.bend(.1*o*w,0,m*-.28*o*w);turn(e,'Spine1',m*-.3*o*w,0,0);if(o>0)e.arm(s,[m*(.35-.4*o),-.6+.62*o,.3+.7*o],[m*(.1-.16*o),.7-.68*o,.7+.3*o],w);else e.arm(s,[m*.45,-.75,-.4],[m*-.1,.25,.95],w);e.arm(g,[-m*.3,-.85,.35],[m*.15,.75,.65],w)};
export const hurt=t=>e=>{const w=cl(t*9);put(e,'R',-.04,-.2,w);e.hip(-.03*w,-.05*w,-.1*w);e.bend(-.14*w);turn(e,'Spine1',.2*w,0,.12*w);e.arm('L',[.8,.1,.4],[.3,.4,.8],w);e.arm('R',[-.8,.1,.4],[-.3,.4,.8],w)};
// 어깨를 부딪혀 휘청인다. t는 0에서 .4쯤까지
export const reel=t=>e=>{const w=S(cl(t/.42)*3.1416);put(e,'L',.05,-.22,up(t,0,.18)*(1-up(t,.28,.42)));e.hip(.02*w,-.04*w,-.09*w);e.bend(-.2*w);e.arm('L',[.8,-.3,.2],[.5,.1,.7],w);e.arm('R',[-.8,-.3,.2],[-.5,.1,.7],w)};
export const guard=t=>e=>{e.curl('L','fist');e.curl('R','fist');const b=S(t*5)*.05,q=S(t*2.5);put(e,'L',.03,.18,1);put(e,'R',-.05,-.18,1);e.hip(.025*q,-.08+b*.3,.03*S(t*2.1));e.bend(.1,0,.2);e.arm('L',[.42,-.6+b,.5],[-.12,.75,.6]);e.arm('R',[-.42,-.65-b,.35],[.14,.8,.5])};
export const lie=t=>e=>{const b=S(t*1.4)*.04;e.arm('L',[.9,-.35+b,.12],[.6,-.7,.2]);e.arm('R',[-.5,-.75,.3],[.2,-.1+b,.6]);e.leg('L',[.05,-1,.1],[.02,-1,-.2]);e.leg('R',[-.04,-1,0],[-.02,-1,-.1])};
export const wave=t=>e=>{e.curl('R','flat');const w=up(t,0,.25)*(1-up(t,2,2.3)),q=S(t*11)*.35;e.hip(.03*w,0,0);e.arm('R',[-.75,.35,.15],[-.05+q,1,.15],w)};
// 허리 숙인 인사. 다리는 곧게 선 채 윗몸만 숙이고, 앞으로 쏠린 만큼 골반을 조금 뒤로 뺀다
export const bow=t=>e=>{e.curl('L','rest');e.curl('R','rest');const w=up(t,0,.45)*(1-up(t,.95,1.5));e.hip(0,0,-.05*w);e.bend(.58*w);turn(e,'Spine1',0,0,.2*w);turn(e,'Neck',0,0,.12*w);e.arm('L',[.2,-1,.1],[.02,-1,.16],w);e.arm('R',[-.2,-1,.1],[-.02,-1,.16],w)};
export const drive=(e,sw=0)=>{e.curl('L','grip');e.curl('R','grip');const q=cl(sw*.5,-.4,.4);e.arm('L',[.18,-.62,.72],[-.12,.28+q*.4,.95]);e.arm('R',[-.18,-.62,.72],[.12,.28-q*.4,.95])};
// 춤 네 가지. 박자는 초당 두 번
const D=[(t,e)=>{const b=S(t*6.283),q=S(t*3.1415),l=cl(-q*1.4),r=cl(q*1.4);e.hip(.085*q,-.06-.025*Math.abs(b),0);e.step('L',.1,.05*l,.02,.45*l);e.step('R',-.1,.05*r,.02,.45*r);e.bend(.05,.1*q,.16*q);e.arm('L',[.8,.25+.4*b,.2],[.2,1,.2]);e.arm('R',[-.8,.25-.4*b,.2],[-.2,1,.2])},
 (t,e)=>{const a=t*6.283,b=S(a),c=Math.cos(a),l=Math.max(0,b),r=Math.max(0,-b);e.hip(-.09*b,-.05+.03*Math.abs(b),-.01);e.step('L',.04,.24*l,.1*l,.3*l);e.step('R',-.04,.24*r,.1*r,.3*r);e.bend(.06,0,.12*c);turn(e,'Spine1',.14*c,0,0);e.arm('L',[.55,.1*c,.8],[-.6*c,.35+.3*b,.6]);e.arm('R',[-.55,-.1*c,.8],[.6*c,.35-.3*b,.6])},
 (t,e)=>{const n=Math.floor(t*2),p=n%4,f=ease(cl((t*2-n)*2.6)),m=p%2?1:-1,x=m*(2*f-1),b=S(t*12.566),A=[[.5,1,.1],[1,.2,.1],[.6,-.5,.5],[1,.2,.1]][p],B=[[-.6,-.5,.5],[-1,.2,.1],[-.5,1,.1],[-1,.2,.1]][p],L=cl(-x),R=cl(x);e.hip(.11*x,-.1+.02*b,0);e.step('L',.15,.04*S(f*3.1416)*(m<0),.03*L,.5*L);e.step('R',-.15,.04*S(f*3.1416)*(m>0),.03*R,.5*R);e.bend(.04,.08*x,-.14*x);e.arm('L',A,[A[0]*.7,A[1]+.3,.2]);e.arm('R',B,[B[0]*.7,B[1]+.3,.2])}];
export const dance=n=>t=>e=>D[n%3](t,e);
export const DANCES=D.length;
export const cheer=t=>e=>{e.curl('L','fist');e.curl('R','fist');const w=up(t,0,.2),b=S(t*12)*.18;e.hip(.03*S(t*6)*w,(-.035+b*.16)*w,0);e.arm('L',[.45,1,.1],[.2,1,.1+b],w);e.arm('R',[-.45,1,.1],[-.2,1,.1-b],w)};
export const photo=t=>e=>{e.curl('R','glass');const w=up(t,0,.3);e.arm('R',[-.3,.15,.9],[-.05,.35,.95],w);e.arm('L',[.5,.05,.4],[-.15,1,.4],w)};
export const pet=t=>e=>{e.curl('R','flat');const w=up(t,0,.45)*(1-up(t,2.1,2.6)),k=S(t*9)*.10;put(e,'L',.02,.16,w);e.step('R',-.03*w,.09*w,-.2*w,.75*w);e.hip(.02*w,-.44*w,-.06*w);e.bend(.55*w);turn(e,'Spine1',0,0,.2*w);e.arm('R',[-.12,-.85,.6],[.1+k,-.75,.6],w)};
export const eat=t=>e=>{e.curl('R','glass');const w=up(t,0,.3)*(1-up(t,2.1,2.5)),k=S(t*5)*.12;e.arm('R',[-.25,-.6,.6],[.25,.85+k,.3],w)};
export const talk=t=>e=>{e.curl('R','rest');const b=S(t*2.6),c=S(t*1.7+1);e.hip(.03*S(t*.8),0,0);e.bend(0,0,.06*S(t*.8));e.arm('R',[-.25,-.9,.25],[-.05+.25*b,.15+.3*c,.9],.8);if(c>.2)e.arm('L',[.25,-.9,.2],[.1+.2*c,.1+.2*b,.9],.6*(c-.2)*1.25)};
export const sitDown=()=>()=>{};
