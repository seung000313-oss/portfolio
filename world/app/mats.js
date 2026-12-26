/* 재질. 외벽·지면·도로·물·나무를 한곳에서 만든다. 표준 재질의 일부 단계만 바꿔 빛과 그림자는 그대로 쓴다. */
import * as T from 'three';
export const U={uTime:{value:0},uPull:{value:1},uLeaf:{value:0},uNight:{value:0},uMask:{value:null},uDim:{value:new T.Vector2},uSat:{value:null},uWat:{value:null},uTree:{value:new T.Vector4(0,0,0,55)}};
const A={};
const img=u=>new T.ImageLoader().loadAsync(u);
async function layers(u,n,srgb){const i=await img(u),s=i.width,c=document.createElement('canvas');c.width=s;c.height=s*n;const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(i,0,0);const t=new T.DataArrayTexture(new Uint8Array(x.getImageData(0,0,s,s*n).data.buffer),s,s,n);
 t.wrapS=t.wrapT=T.RepeatWrapping;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.generateMipmaps=true;t.anisotropy=A.aniso;if(srgb)t.colorSpace=T.SRGBColorSpace;t.needsUpdate=true;return t}
export async function loadTextures(base,aniso){A.aniso=aniso;const[fa,fm,fn,ga,gn]=await Promise.all([layers(base+'fa.webp',16,1),layers(base+'fm.webp',16),layers(base+'fn.webp',16),layers(base+'ga.webp',6,1),layers(base+'gn.webp',6)]);
 const L=new T.TextureLoader,[wn,tr]=await Promise.all([L.loadAsync(base+'wn.webp'),L.loadAsync(base+'trees.webp')]);wn.wrapS=wn.wrapT=T.RepeatWrapping;tr.colorSpace=T.SRGBColorSpace;tr.anisotropy=aniso;Object.assign(A,{fa,fm,fn,ga,gn,wn,tr})}
export const tex=A;
export const D3={value:150};
export const GL=`
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
`;
// 재질의 단계별 코드를 끼워 넣는다
export function patch(m,{u={},vh='',vn='',vp='',fh='',map='',rough='',metal='',nrm='',emi='',pull,nocol,key}){m.onBeforeCompile=s=>{Object.assign(s.uniforms,u);if(pull)s.uniforms.uPull=U.uPull;const V=(a,b)=>s.vertexShader=s.vertexShader.replace(a,b),F=(a,b)=>s.fragmentShader=s.fragmentShader.replace(a,b);
  V('#include <common>','#include <common>\n'+(pull?'uniform float uPull;':'')+vh);if(vn)V('#include <beginnormal_vertex>','#include <beginnormal_vertex>\n'+vn);if(vp)V('#include <begin_vertex>','#include <begin_vertex>\n'+vp);if(pull)V('#include <project_vertex>','#include <project_vertex>\n{float l=length(mvPosition.xyz);gl_Position=projectionMatrix*vec4(mvPosition.xyz*(1.-min(.5,'+(pull===true?1:pull).toFixed(2)+'*(.6*uPull+l*.012)/l)),1.);}');
  F('#include <common>','#include <common>\nprecision highp sampler2DArray;'+GL+fh);if(map)F('#include <map_fragment>',map);if(rough)F('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\n'+rough);if(metal)F('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\n'+metal);
  if(nocol)F('#include <color_fragment>','');if(nrm)F('#include <normal_fragment_maps>',nrm);if(emi)F('#include <emissivemap_fragment>',emi)};m.customProgramCacheKey=()=>key;m.userData.solid=/^(gnd|fgd|road|wat|far|fdk)/.test(key);return m}
// ── 외벽(가까운 건물과 먼 건물이 같은 조각 코드를 쓴다)
const FH=`uniform sampler2DArray fa,fm,fn;uniform float uNight;varying vec2 vU;flat varying vec3 vL;varying vec3 vW;varying vec3 vNw;vec3 fM,cc;float fR;
const vec3 TI[8]=vec3[8](vec3(1.),vec3(.97,.95,.90),vec3(.90,.92,.94),vec3(1.02,.96,.88),vec3(.86,.84,.80),vec3(1.,1.,.98),vec3(.94,.88,.80),vec3(.80,.82,.84));
const vec3 MT[8]=vec3[8](vec3(1.),vec3(.35,.55,.85),vec3(.85,.42,.30),vec3(.55,.57,.60),vec3(.38,.60,.45),vec3(.95,.93,.88),vec3(.62,.70,.76),vec3(.75,.74,.70));`;
const FMAP=`cc=texture(fa,vec3(vU,vL.x)).rgb;fM=texture(fm,vec3(vU,vL.x)).rgb;{vec2 ce=floor(vU);fR=h21(ce*vec2(1.,1.7)+vL.y*3.1+floor(vL.z)*.37);float far_=smoothstep(.5,1.6,max(fwidth(vU.x),fwidth(vU.y)));fR=mix(fR,.5,far_);
int ti=int(vL.z)&7;vec3 t=vL.x>8.5&&vL.x<9.5?MT[ti]:vL.x>13.5?vec3(1.):TI[ti];float g=smoothstep(.2,.8,fM.r);
float bl=step(.62,fR)*(1.-far_);cc=mix(cc*t,mix(cc,vec3(.50,.47,.42)*(.6+.6*fract(fR*37.)),bl*.45),g);
float n=vn(vW.xz*.21+vW.y*.05)*.6+vn(vec2(vW.x+vW.z,vW.y)*.9)*.4;cc*=mix(.86+.24*n,1.,g*.8);if(vL.x<8.&&vL.x!=1.)cc*=1.-.34*(1.-far_)*(1.-smoothstep(0.,.16,fract(vU.y)));if(vL.x==12.||vL.x==13.)cc*=mix(1.,.55,smoothstep(.72,1.,fract(vU.y)));}
diffuseColor.rgb*=cc;`;
const FROU=`roughnessFactor=mix(fM.g,.07,fM.r*.9);`,FMET=`metalnessFactor=fM.r*(vL.x==6.?.72:.5)+(vL.x>8.5&&vL.x<9.5?.25:0.);`;
const FNRM=`{vec3 nt=texture(fn,vec3(vU,vL.x)).xyz*2.-1.;float k=1.-smoothstep(.02,.35,max(fwidth(vU.x),fwidth(vU.y)));vec3 N=normalize(vNw),Tn=abs(N.y)>.7?vec3(1,0,0):normalize(vec3(N.z,0.,-N.x)),B=cross(N,Tn);
nt.xy*=k;vec2 pw=(vec2(h21(floor(vU)+vL.y),h21(floor(vU)+vL.y+9.))-.5)*.035*fM.r;normal=normalize((viewMatrix*vec4(normalize(Tn*(nt.x+pw.x)+B*(nt.y+pw.y)+N*max(nt.z,.2)),0.)).xyz);}`;
const FEMI=`{float shop=vL.x==12.?1.:0.,p=vL.x==0.?.46:vL.x==6.?.38:vL.x==5.||vL.x==7.?.30:vL.x==8.||vL.x==11.?.10:shop>0.?.82:.34;float r2=fract(fR*17.3+vL.y*.013);float on=mix(step(1.-p,r2),p,smoothstep(.5,1.6,max(fwidth(vU.x),fwidth(vU.y))));
vec3 wc=vL.x==6.||vL.x==5.||vL.x==7.?mix(vec3(.85,.93,1.),vec3(1.,.86,.62),step(.6,fR)):mix(vec3(1.,.78,.48),vec3(1.,.92,.78),step(.45,fR));totalEmissiveRadiance+=wc*fM.b*fM.r*on*uNight*(shop>0.?1.1:.55)*(.35+.65*fract(fR*7.7))*mix(vec3(1.),cc*3.2,shop*.85)*(1.-.5*fract(vU.y)*(1.-shop));}`;
const fu=()=>({fa:{value:A.fa},fm:{value:A.fm},fn:{value:A.fn},uNight:U.uNight});
export const facade=()=>patch(new T.MeshStandardMaterial({envMapIntensity:1.7}),{key:'fac',u:fu(),vh:`attribute vec3 lay;varying vec2 vU;flat varying vec3 vL;varying vec3 vW;varying vec3 vNw;`,vn:`vNw=normal;`,vp:`vU=uv;vL=floor(lay+.5);vW=(modelMatrix*vec4(position,1.)).xyz;`,fh:FH,map:FMAP,rough:FROU,metal:FMET,nrm:FNRM,emi:FEMI});
export const farBox=()=>patch(new T.MeshStandardMaterial({envMapIntensity:1.7}),{key:'far',u:{...fu(),uMask:U.uMask,uDim:U.uDim},vh:`attribute vec4 iA;attribute vec4 iB;uniform sampler2D uMask;uniform vec2 uDim;varying vec2 vU;flat varying vec3 vL;varying vec3 vW;varying vec3 vNw;
const vec4 S[12]=vec4[12](vec4(0,1,4.4,2.85),vec4(2,2,4.,2.9),vec4(4,4,4.2,3.),vec4(5,5,4.4,3.45),vec4(6,6,3.2,3.9),vec4(7,7,4.2,3.7),vec4(8,8,7.2,3.5),vec4(9,9,7.,6.),vec4(10,10,6.,3.2),vec4(3,3,4.2,3.6),vec4(15,15,6.,6.),vec4(11,11,3.8,3.8));`,
 vn:`float ca=cos(iB.x),sa=sin(iB.x);objectNormal=vec3(ca*normal.x+sa*normal.z,normal.y,-sa*normal.x+ca*normal.z);vNw=objectNormal;`,
 vp:`{ivec2 tk=ivec2(floor((iA.xy+uDim*500.)/1000.));float on=texelFetch(uMask,clamp(tk,ivec2(0),ivec2(uDim)-1),0).r;int st=int(mod(iB.w,16.));float rn=floor(iB.w/16.);vec4 q=S[st];vec3 p=vec3(position.x*iA.z,0.,position.z*iA.w);float H=iB.y+10.;
 transformed=vec3(iA.x+ca*p.x+sa*p.z,iB.z-10.+(position.y+.5)*H,iA.y-sa*p.x+ca*p.z);bool ro=abs(normal.y)>.5;bool sx=abs(normal.x)>.5;float len=sx?iA.w:iA.z,al=sx?position.z*-normal.x:position.x*normal.z;bool side=len<min(iA.z,iA.w)*1.05&&max(iA.z,iA.w)>len*1.3;
 float la=ro?(st==1||st==3?14.:15.):side?q.y:q.x;vU=ro?p.xz/6.:vec2(floor(max(1.,len/q.z))*(al+.5),(.5-position.y)*H/(la==1.?6.:q.w));vL=vec3(la,rn*13.,rn*7.);if(on>.5)transformed=vec3(0.,-9999.,0.);vW=transformed;}`,fh:FH,map:FMAP,rough:FROU,metal:FMET,nrm:FNRM,emi:FEMI});
// ── 지면
const GU=()=>({ga:{value:A.ga},gn:{value:A.gn},uSat:U.uSat,uDim:U.uDim});
export const ground=(cls,ao)=>patch(new T.MeshStandardMaterial({roughness:.95}),{key:'gnd',u:{...GU(),cls:{value:cls},aot:{value:ao}},vh:`varying vec3 vW;varying vec2 vT;`,vp:`vW=(modelMatrix*vec4(position,1.)).xyz;vT=position.xz+500.;`,
 fh:`uniform sampler2DArray ga,gn;uniform highp usampler2D cls;uniform sampler2D aot,uSat;uniform vec2 uDim;varying vec3 vW;varying vec2 vT;int gD;
vec3 gnd(int c,vec2 p,vec2 dx,vec2 dy){vec3 k=vec3(1.);float l=5.,s=.25;if(c==0){s=.22;k=vec3(.70,.70,.71)*(.82+.36*vn(p*.045));}else if(c==1){l=2.;s=.2;}else if(c==2){l=3.;s=.17;}else if(c==3){l=4.;s=.12;float r=smoothstep(.3,.7,abs(fract(p.x*.7+p.y*.2)-.5)*2.);k=mix(vec3(.62,.60,.42),vec3(.95,.86,.6),r);}else if(c==4){l=4.;s=.15;k=vec3(.92);}else if(c==5){l=4.;s=.1;k=vec3(.30,.33,.27);}
 else if(c==6){l=1.;s=.42;}else if(c==7){l=2.;s=.25;k=vec3(.95,1.06,.8)*(.93+.12*step(.5,fract(p.x*.1)));}else if(c==8){l=0.;k=vec3(2.1,.80,.62);}else if(c==9){l=0.;k=vec3(1.12);}else if(c==10){l=4.;s=.6;k=vec3(.55,.54,.55);}else if(c==11){l=0.;k=vec3(1.7,.95,.72);}
 return textureGrad(ga,vec3(p*s,l),dx*s,dy*s).rgb*k;}`,
 map:`{float bl_=1.+smoothstep(20.,170.,length(vW-cameraPosition))*45.;vec2 dx=dFdx(vW.xz)*bl_,dy=dFdy(vW.xz)*bl_;vec2 q=vT*.5+(vec2(vn(vW.xz*.8),vn(vW.xz*.8+31.))-.5)*1.1-.5;vec2 b=floor(q),f=smoothstep(.15,.85,q-b);ivec2 i=ivec2(b);
#define CL(o) int(texelFetch(cls,clamp(i+o,ivec2(0),ivec2(499)),0).r)
int c0=CL(ivec2(0)),c1=CL(ivec2(1,0)),c2=CL(ivec2(0,1)),c3=CL(ivec2(1,1));vec3 c=gnd(c0,vW.xz,dx,dy);if(c1!=c0||c2!=c0||c3!=c0)c=mix(mix(c,gnd(c1,vW.xz,dx,dy),f.x),mix(gnd(c2,vW.xz,dx,dy),gnd(c3,vW.xz,dx,dy),f.x),f.y);gD=c0;
vec2 su=vW.xz/(uDim*1000.)+.5;vec3 st=texture(uSat,vec2(su.x,1.-su.y)).rgb;float d=length(vW-cameraPosition);float mac=.82+.36*vn(vW.xz*.035);c*=mac;float gr=c0==1||c0==2||c0==3||c0==7?1.:0.;
c=mix(c,c*clamp(st/max(dot(st,vec3(.333)),.02),vec3(.75),vec3(1.3)),.5);c=mix(c,st*1.25+.012,smoothstep(250.,1500.,d)*mix(.45,.8,gr));c*=mix(1.,.42,texture(aot,vT/1000.).r);diffuseColor.rgb*=c;}`,
 nrm:`{int l=gD==1||gD==7?2:gD==2?3:gD==6?1:gD==0?5:4;vec3 n=texture(gn,vec3(vW.xz*(gD==6?.42:.22),float(l))).xyz*2.-1.;float k=1.-smoothstep(12.,60.,length(vW-cameraPosition));vec3 N=normalize((vec4(normal,0.)*viewMatrix).xyz);normal=normalize((viewMatrix*vec4(normalize(N+vec3(n.x,0.,-n.y)*k),0.)).xyz);}`});
export const farGround=()=>patch(new T.MeshStandardMaterial({roughness:.95}),{key:'fgd',u:{...GU(),uMask:U.uMask,uWat:U.uWat,wn:{value:A.wn},uTime:U.uTime},vh:`varying vec3 vW;`,vp:`vW=position;`,fh:`uniform sampler2D uSat,uMask,uWat,wn;uniform vec2 uDim;uniform float uTime;varying vec3 vW;float fw;`,
 map:`vec2 su=vW.xz/(uDim*1000.)+.5;if(texelFetch(uMask,clamp(ivec2(floor(su*uDim)),ivec2(0),ivec2(uDim)-1),0).r>.5&&su.x>0.&&su.x<1.&&su.y>0.&&su.y<1.)discard;fw=smoothstep(.45,.55,texture(uWat,su).r);diffuseColor.rgb*=mix(texture(uSat,vec2(su.x,1.-su.y)).rgb*1.25+.012,vec3(.035,.055,.055),fw);`,
 rough:`roughnessFactor=mix(.95,.16,fw);`,nrm:`if(fw>.5){vec3 n=texture(wn,vW.xz*.02+uTime*.01).xyz*2.-1.;normal=normalize((viewMatrix*vec4(normalize(vec3(n.x*.12,1.,n.y*.12)),0.)).xyz);}`});
// ── 도로. 차선·정지선·횡단보도·철로를 폭과 등급으로 계산해 그린다
export const road=pull=>patch(new T.MeshStandardMaterial({roughness:.92,depthWrite:!pull}),{pull,key:'road'+(pull?1:0),u:GU(),vh:`attribute vec4 rk;varying vec2 vR;varying vec4 vK;varying vec3 vW;`,vp:`vR=uv;vK=rk;vW=(modelMatrix*vec4(position,1.)).xyz;`,
 fh:`uniform sampler2DArray ga,gn;varying vec2 vR;varying vec4 vK;varying vec3 vW;float rL,rS,rM;
float ln(float x,float c,float w){float a=fwidth(x)*.7+.004;return 1.-smoothstep(w*.5,w*.5+a,abs(x-c));}float dash(float v,float on,float per){float p=fract(v/per)*per,a=fwidth(v)+.01;return smoothstep(0.,a,p)*(1.-smoothstep(on,on+a,p));}`,
 map:`{float k=floor(vK.x+.5),w=vK.z/5.,u=vR.x,v=vR.y,hw=w*.5;vec2 p=vW.xz;vec3 c;rL=0.;rS=.22;rM=0.;float jn=smoothstep(.3,.6,vK.w/8.);float wear=vn(p*1.7)*.5+vn(p*.35)*.5;
if(k<8.5){c=texture(ga,vec3(p*.22,0.)).rgb;float pat=step(.965,h21(floor(p*vec2(.11,.07))))*step(5.,k+3.);c*=mix(1.,.8,pat);float lanes=k<4.5?max(1.,floor((w-(k<3.5?1.:.4))/3.05)):1.;bool one=mod(floor(vK.y+.5),2.)>.5||k<.5;
 if(k<4.5&&w>5.5){float side=.45,lw=(w-2.*side)/lanes,m=0.,y=0.;for(float i=1.;i<lanes;i++){float x=-hw+side+i*lw;bool mid=!one&&abs(x)<lw*.51&&(mod(lanes,2.)<.5?abs(x)<.1:i==floor(lanes*.5));if(mid)y=max(y,lanes>3.5?max(ln(u,x-.14,.12),ln(u,x+.14,.12)):ln(u,x,.13));else m=max(m,ln(u,x,.11)*dash(v,3.,8.));}
  if(k<3.5||w>8.)m=max(m,max(ln(u,-hw+side,.11),ln(u,hw-side,.11)));float tr=min(abs(fract((u+hw-side)/lw)-.28),abs(fract((u+hw-side)/lw)-.72));c*=1.-.10*(1.-smoothstep(.03,.13,tr))*vn(p*.3);float wr=(.55+.45*smoothstep(.15,.5,wear))*jn;c=mix(c,vec3(.72,.72,.70),m*wr);c=mix(c,vec3(.80,.52,.08),y*wr);rM=max(m,y);
  if(k>.5){float e=smoothstep(hw-.24,hw-.2,abs(u));c=mix(c,vec3(.46,.45,.43)*(.8+.2*step(.04,fract(v))),e);}}
 else if(k<7.5&&w>5.2){float m=max(ln(u,-hw+.35,.1),ln(u,hw-.35,.1))*step(.4,h21(floor(vec2(vW.x*.004,vW.z*.004))+3.));c=mix(c,vec3(.68,.67,.62),m*(.4+.5*wear)*jn);}
 else if(k>4.5&&w<5.3){c=mix(c,texture(ga,vec3(p*.2,5.)).rgb*.82,.35);}}
else if(k<9.5){c=texture(ga,vec3(p*.42,1.)).rgb;rL=1.;rS=.42;}
else if(k<10.5){c=texture(ga,vec3(p*.45,1.)).rgb*vec3(.98,.95,.92);rL=1.;rS=.45;}
else if(k<11.5){c=texture(ga,vec3(p*.22,0.)).rgb*vec3(1.55,.95,.80);float m=ln(u,0.,.09)*dash(v,2.,5.);c=mix(c,vec3(.75,.62,.2),m*step(2.2,w));c=mix(c,vec3(.7),max(ln(u,-hw+.1,.08),ln(u,hw-.1,.08)));}
else if(k<12.5){c=texture(ga,vec3(p*.2,4.)).rgb*.85;rL=4.;}
else if(k<13.5){float s=fract(v/.32);c=texture(ga,vec3(p*.3,5.)).rgb*mix(.55,1.05,smoothstep(.0,.35,s));c=mix(c,vec3(.75,.65,.2),step(.9,s)*.35);rL=5.;}
else if(k<14.5){c=texture(ga,vec3(p*.2,4.)).rgb*.8;rL=4.;}
else if(k<16.5){c=texture(ga,vec3(p*.7,4.)).rgb*vec3(.50,.50,.53);float sl=smoothstep(.0,.05,fract(v/.62)-.02)*(1.-smoothstep(.36,.42,fract(v/.62)))*step(abs(u),1.25);c=mix(c,vec3(.36,.345,.32),sl);float r=max(ln(u,-.72,.075),ln(u,.72,.075));c=mix(c,vec3(.42,.40,.39),r);rM=r;rL=4.;rS=.7;}
else if(k<20.5){c=texture(ga,vec3(p*.42,1.)).rgb;float e=ln(abs(u),hw-1.1,.3);c=mix(c,vec3(.62,.48,.13)*(.8+.3*step(.5,fract(v*4.))),e*0.);rL=1.;rS=.42;}
else{c=texture(ga,vec3(p*.22,0.)).rgb;float s=dash(v+.25,.48,.95);c=mix(c,vec3(.74,.74,.72),s*(.6+.4*smoothstep(.2,.55,wear))*step(abs(u),1.9));rM=s;}
c*=.9+.2*vn(p*.05);diffuseColor.rgb*=c;}`,rough:`roughnessFactor=mix(roughnessFactor,.55,rM*.6);`,
 nrm:`{vec3 n=texture(gn,vec3(vW.xz*rS,rL)).xyz*2.-1.;float k=1.-smoothstep(8.,45.,length(vW-cameraPosition));vec3 N=normalize((vec4(normal,0.)*viewMatrix).xyz);normal=normalize((viewMatrix*vec4(normalize(N+vec3(n.x,0.,-n.y)*k*.8),0.)).xyz);}`});
export const concrete=()=>patch(new T.MeshStandardMaterial({roughness:.9}),{key:'conc',u:GU(),vh:`varying vec3 vW;`,vp:`vW=(modelMatrix*vec4(position,1.)).xyz;`,fh:`uniform sampler2DArray ga;varying vec3 vW;`,map:`{vec3 c=texture(ga,vec3(vec2(vW.x+vW.z,vW.y)*.12,5.)).rgb;diffuseColor.rgb*=c*(.85+.3*vn(vec2(vW.x+vW.z,vW.y*.2)*.4));}`});
// ── 물
export const water=()=>patch(new T.MeshStandardMaterial({color:0x1d2f2e,roughness:.09,metalness:0,envMapIntensity:1.25}),{key:'wat',u:{wn:{value:A.wn},uTime:U.uTime},vh:`varying vec3 vW;`,vp:`vW=(modelMatrix*vec4(position,1.)).xyz;`,fh:`uniform sampler2D wn;uniform float uTime;varying vec3 vW;`,
 nrm:`{float t=uTime,d=length(vW-cameraPosition);vec2 p=vW.xz;vec3 n=(texture(wn,p*.11+vec2(t*.03,t*.02)).xyz-.5)*1.1+(texture(wn,p*.031-vec2(t*.011,-t*.014)).xyz-.5)*1.3+(texture(wn,p*.007+vec2(t*.003)).xyz-.5)*1.;float k=mix(.15,.085,smoothstep(20.,900.,d));normal=normalize((viewMatrix*vec4(normalize(vec3(n.x*k,1.,n.y*k)),0.)).xyz);}`,rough:`roughnessFactor=mix(.08,.24,smoothstep(100.,2500.,length(vW-cameraPosition)));`});
// ── 나무(먼 곳은 사진 한 장, 가까운 곳은 입체)
export const LEAF=`vec3 leafC(vec2 p,float t){float r=fract(sin(dot(floor(p*4.),vec2(12.9898,78.233)))*43758.5453);vec3 g=mix(vec3(.62,.66,.50),vec3(.88,.80,.56),r);if(t>.5&&t<1.5)return mix(g,vec3(1.55,1.12,.36),step(.35,r)*.8);return r>.86?mix(g,vec3(1.35,.72,.40),.75):g;}`;
export const treeCard=()=>patch(new T.MeshLambertMaterial({map:A.tr,alphaTest:.42,side:T.DoubleSide}),{key:'tree',u:{uTree:U.uTree,uLeaf:U.uLeaf},vh:`attribute vec3 iP;attribute vec2 iT;uniform vec4 uTree;varying vec3 vC;varying vec2 vQ;${LEAF}`,
 vn:`vec3 rt=normalize(vec3(viewMatrix[0][0],0.,viewMatrix[2][0]));vec3 fw=vec3(-rt.z,0.,rt.x);objectNormal=normalize(rt*position.x*1.3+vec3(0.,1.,0.)*(position.y*1.2-.2)+fw*-.0+cross(rt,vec3(0.,1.,0.))*.45);`,
 vp:`{float ty=iT.x,H=(ty<.5?10.5:ty<1.5?11.5:8.5)*iT.y,W=H;transformed=(iP+rt*position.x*W+vec3(0.,position.y*H,0.));vMapUv=vec2((uv.x+ty)/3.,uv.y);vC=leafC(iP.xz+modelMatrix[3].xz,ty);float d=distance((modelMatrix*vec4(iP,1.)).xz,uTree.xz);if(d<uTree.w)transformed=vec3(0.,-9999.,0.);}`,
 fh:`varying vec3 vC;uniform float uLeaf;`,map:`if(length(vViewPosition)<uLeaf)discard;{vec4 t=texture2D(map,vMapUv);t.a*=1.+max(0.,fwidth(vMapUv.x)*140.);diffuseColor*=t;diffuseColor.rgb*=vC;}`});

export const farDeck=()=>patch(new T.MeshStandardMaterial({color:0x8d8c88,roughness:.9,side:T.DoubleSide}),{key:'fdk',u:{uMask:U.uMask,uDim:U.uDim},vh:`uniform sampler2D uMask;uniform vec2 uDim;attribute vec2 mid;`,vp:`{ivec2 tk=ivec2(floor((mid+uDim*500.)/1000.));if(texelFetch(uMask,clamp(tk,ivec2(0),ivec2(uDim)-1),0).r>.5)transformed=vec3(0.,-9999.,0.);}`});
// ── 나와 카메라 사이를 가리는 구조물을 비쳐 보이게 한다
// uSee: 화면에서 내 자리(x, y), 비치는 반지름, 이보다 가까운 면만 지우는 거리. uSeeP: 화면 점과 거리로 내 발 위 높이를 구하는 식. uSeeA: 세기와 지우는 높이의 위 끝(천장은 남긴다)
const UA=new Float32Array(4),UP=new Float32Array(4),UK=new Float32Array([0,1e5]);
for(const k of['physical','standard','lambert','phong','basic'])Object.assign(T.ShaderLib[k].uniforms,{uSee:{value:UA},uSeeP:{value:UP},uSeeA:{value:UK}});
T.ShaderChunk.clipping_planes_pars_fragment+=`
#ifdef SEE
uniform vec4 uSee,uSeeP;uniform float uSeeA[2];
#endif`;
T.ShaderChunk.clipping_planes_fragment=`
#ifdef SEE
{float d_=1./gl_FragCoord.w,h_=d_*(uSeeP.x*gl_FragCoord.x+uSeeP.y*gl_FragCoord.y+uSeeP.z)+uSeeP.w;
float a_=uSeeA[0]*(1.-smoothstep(.62,1.,length(gl_FragCoord.xy-uSee.xy)/uSee.z))*smoothstep(0.,.3,uSee.w-d_)*smoothstep(.2,.4,h_)*step(h_,uSeeA[1]);
if(a_>fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715)))))discard;}
#endif
`+T.ShaderChunk.clipping_planes_fragment;
// 비쳐 보이는 셰이더는 가려질 때만 쓴다. 평소에는 원래 셰이더라 휴대폰 그리기 비용이 늘지 않는다
export class See{
 constructor(R){this.R=R;this.k=0;this.hold=0;this.at=0;this.on=new Set;this.v=new T.Vector3;this.sz=new T.Vector2}
 put(S,on,skip){const f=m=>{if(m.isShaderMaterial||m.isPointsMaterial||m.isSpriteMaterial||m.isLineBasicMaterial||m.transparent&&!m.depthWrite||m.userData.solid||!!m.defines?.SEE===on)return;(m.defines||(m.defines={}));if(on){m.defines.SEE=1;this.on.add(m)}else delete m.defines.SEE;m.needsUpdate=true},go=o=>{if(skip.includes(o)||o.userData.solid)return;if(o.material)Array.isArray(o.material)?o.material.forEach(f):f(o.material);for(const c of o.children)go(c)};if(on)go(S);else{for(const m of this.on)f(m);this.on.clear()}}
 // 처음 가려질 때 멈칫하지 않게 미리 만들어 둔다
 async warm(S,cam,skip){this.put(S,true,skip);try{this.R.extensions.has('KHR_parallel_shader_compile')?await this.R.compileAsync(S,cam):this.R.compile(S,cam)}finally{if(!this.k)this.put(S,false,skip)}}
 // w: {p 내 발 자리, h 볼 높이, m 내 몸 두께만큼 남기는 거리, on 가렸는지, skip 지우지 않을 것}
 step(S,cam,w,dt){if(this.S!==S){if(this.S)this.put(this.S,false,[]);this.S=S;this.k=this.hold=0;this.at=0}if(w?.on)this.hold=1.2;else this.hold-=dt;const t=w&&this.hold>0?1:0;if(!t&&!this.k)return;if(!w)this.k=0;this.k+=Math.max(-dt*4,Math.min(dt*5,t-this.k));if(this.k<=0){this.k=0;UK[0]=0;this.put(S,false,[]);this.at=0;return}
  if((this.at-=dt)<=0){this.at=.7;this.put(S,true,w.skip||[])}
  cam.updateMatrixWorld();const v=this.v.set(w.p.x,w.p.y+(w.h??1),w.p.z).applyMatrix4(cam.matrixWorldInverse),z=-v.z,D=this.R.getDrawingBufferSize(this.sz),P=cam.projectionMatrix.elements,M=cam.matrixWorld.elements;if(z<.3){UK[0]=0;return}const nx=(P[0]*v.x)/z-P[8],ny=(P[5]*v.y)/z-P[9];
  UK[0]=this.k;UK[1]=w.top??1e5;UA[0]=(nx+1)/2*D.x;UA[1]=(ny+1)/2*D.y;UA[2]=Math.max(Math.min(D.x,D.y)*.62,Math.max(D.x,D.y)*.44,P[5]/z*D.y/2*2);UA[3]=z-(w.m??.55);const a=2/D.x/P[0],b=2/D.y/P[5];UP[0]=M[1]*a;UP[1]=M[5]*b;UP[2]=M[1]*(P[8]-1)/P[0]+M[5]*(P[9]-1)/P[5]-M[9];UP[3]=M[13]-w.p.y}
}
