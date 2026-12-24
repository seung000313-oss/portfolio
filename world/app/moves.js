/* 몸동작. 녹화된 걸음 위에 뼈를 덧움직인다. 각 함수는 인물을 받는 자세 함수를 돌려준다. +z가 앞, +x가 왼손 쪽이다. */
const S=Math.sin,cl=(v,a=0,b=1)=>v<a?a:v>b?b:v,ease=t=>t*t*(3-2*t),up=(t,a,b)=>ease(cl((t-a)/(b-a)));
const turn=(e,bone,x,y,z)=>{const b=e.b[bone];if(b){b.rotateX(x);b.rotateY(y);b.rotateZ(z);b.updateMatrixWorld(true)}};
export const jump=(t,vy)=>e=>{const w=cl(t*7),k=cl(vy/6,-1,1);e.leg('L',[.1,-.8,.55+.25*k],[0,-.8,-.55],w);e.leg('R',[-.1,-1,-.12-.2*k],[0,-.85,-.5],w);e.arm('L',[.7,-.35+.5*k,.25],[.35,.3,.8],w);e.arm('R',[-.7,-.35+.5*k,-.1],[-.35,.3,.7],w)};
export const land=t=>e=>{const w=cl(t*5)*.6;e.leg('L',[.12,-.8,.5],[0,-.85,-.4],w);e.leg('R',[-.12,-.8,.5],[0,-.85,-.4],w)};
// 주먹: s는 내지르는 손
export const PUNCH=.42;
export const punch=s=>t=>e=>{const k=t/PUNCH,o=k<.2?-ease(k/.2)*.35:k<.42?-.35+1.35*ease((k-.2)/.22):1-ease(cl((k-.42)/.58)),w=cl(k*8)*cl((1-k)*5),m=s==='L'?1:-1,g=s==='L'?'R':'L';turn(e,'Spine1',0,0,m*-.45*o*w);if(o>0)e.arm(s,[m*(.35-.4*o),-.6+.62*o,.3+.7*o],[m*(.1-.16*o),.7-.68*o,.7+.3*o],w);else e.arm(s,[m*.45,-.75,-.4],[m*-.1,.25,.95],w);e.arm(g,[-m*.3,-.85,.35],[m*.15,.75,.65],w);e.leg('L',[.12,-.95,.32],[0,-1,-.12],w*.7);e.leg('R',[-.14,-.95,-.28],[0,-.95,-.3],w*.7)};
export const hurt=t=>e=>{const w=cl(t*9);e.arm('L',[.8,.1,.4],[.3,.4,.8],w);e.arm('R',[-.8,.1,.4],[-.3,.4,.8],w);e.leg('L',[.2,-.8,.6],[0,-.9,-.2],w*.8);e.leg('R',[-.1,-.9,.3],[0,-.7,-.6],w*.8)};
export const wave=t=>e=>{const w=up(t,0,.25)*(1-up(t,2,2.3)),q=S(t*11)*.35;e.arm('R',[-.75,.35,.15],[-.05+q,1,.15],w)};
export const bow=t=>e=>{const w=up(t,0,.35)*(1-up(t,1,1.5));turn(e,'Spine',0,0,-.55*w);turn(e,'Spine1',0,0,-.25*w)};
export const drive=(e,sw=0)=>{const q=cl(sw*.5,-.4,.4);e.arm('L',[.18,-.62,.72],[-.12,.28+q*.4,.95]);e.arm('R',[-.18,-.62,.72],[.12,.28-q*.4,.95])};
// 춤 네 가지. 박자는 초당 두 번
const D=[(t,e)=>{const b=S(t*6.283),q=S(t*3.1415);e.arm('L',[.8,.25+.4*b,.2],[.2,1,.2]);e.arm('R',[-.8,.25-.4*b,.2],[-.2,1,.2]);e.leg('L',[.16+.1*q,-1,.15+.12*b],[.02,-1,-.25]);e.leg('R',[-.16+.1*q,-1,.15-.12*b],[-.02,-1,-.25]);turn(e,'Spine',0,.14*q,.1*b)},
 (t,e)=>{const a=t*6.283,b=S(a),c=Math.cos(a);e.arm('L',[.55,.1*c,.8],[-.6*c,.35+.3*b,.6]);e.arm('R',[-.55,-.1*c,.8],[.6*c,.35-.3*b,.6]);e.leg('L',[.14,-1,.22+.2*Math.max(0,b)],[0,-1,-.3-.4*Math.max(0,b)]);e.leg('R',[-.14,-1,.22+.2*Math.max(0,-b)],[0,-1,-.3-.4*Math.max(0,-b)]);turn(e,'Spine1',.12*b,.2*c,0)},
 (t,e)=>{const p=Math.floor(t*2)%4,b=S(t*12.566)*.08,A=[[.5,1,.1],[1,.2,.1],[.6,-.5,.5],[1,.2,.1]][p],B=[[-.6,-.5,.5],[-1,.2,.1],[-.5,1,.1],[-1,.2,.1]][p];e.arm('L',A,[A[0]*.7,A[1]+.3,.2]);e.arm('R',B,[B[0]*.7,B[1]+.3,.2]);e.leg('L',[.22,-1,.2+b],[0,-1,-.28]);e.leg('R',[-.22,-1,.2-b],[0,-1,-.28]);turn(e,'Spine',0,.12*(p%2?1:-1),0)}];
export const dance=n=>t=>e=>D[n%3](t,e);
export const DANCES=D.length;
export const cheer=t=>e=>{const w=up(t,0,.2),b=S(t*12)*.18;e.arm('L',[.45,1,.1],[.2,1,.1+b],w);e.arm('R',[-.45,1,.1],[-.2,1,.1-b],w)};
export const photo=t=>e=>{const w=up(t,0,.3);e.arm('R',[-.3,.15,.9],[-.05,.35,.95],w);e.arm('L',[.5,.05,.4],[-.15,1,.4],w)};
export const eat=t=>e=>{const w=up(t,0,.3)*(1-up(t,2.1,2.5)),k=S(t*5)*.12;e.arm('R',[-.25,-.6,.6],[.25,.85+k,.3],w)};
export const talk=t=>e=>{const b=S(t*2.6),c=S(t*1.7+1);e.arm('R',[-.25,-.9,.25],[-.05+.25*b,.15+.3*c,.9],.8);if(c>.2)e.arm('L',[.25,-.9,.2],[.1+.2*c,.1+.2*b,.9],.6*(c-.2)*1.25)};
export const sitDown=()=>()=>{};
