/* 장소 안으로 들어가고 나온다. 장소마다 update()가 카메라가 볼 곳을 돌려준다. */
import{$,el,btn,row,sheet,close,isOpen,toast,esc}from'./ui.js';import*as A from'./audio.js';import{Baseball,Soccer}from'./match.js';import{Hall}from'./hall.js';import{Lab}from'./lab.js';import{Tower,River,ledger,patrol}from'./spots.js';
const IN={jamsil:Baseball,sangam:Soccer,hall:Hall,korea:Lab,union:Tower,misa:River},ON={ptstation:ledger,baedari:patrol};
export class Venues{
 constructor(G){this.G=G}
 async enter(s){const G=this.G;if(ON[s.id]){ON[s.id](G);return}if(G.moving||this.v)return;G.moving=true;await G.fade(s.n);try{const st=$('#stage');st.replaceChildren();G.near=null;$('#ask').hidden=true;G.mode('venue');A.bed('city',0);A.bed('engine',0);A.bed('wind',0);A.bed('water',0);this.s=s;this.fov=G.cam.fov;const K=await this.make(s,st);this.v=K;const top=el('div','top');top.append(btn('나가기',()=>this.leave()));st.append(top);this.key=e=>{this.v?.press?.(e);if(e.code==='Escape'&&!isOpen()){this.frame?this.unembed():this.leave()}};addEventListener('keydown',this.key)}catch(e){console.error(e);toast('이곳을 열지 못했습니다.');G.mode('walk')}G.moving=false;G.last=performance.now();setTimeout(G.unfade,120)}
 async make(s,st){const G=this.G;return new IN[s.id](G,st,s)}
 update(dt){if(this.frame&&this.scr){if(innerWidth>=900&&innerHeight>=560)this.board(this.G.cam);return{focus:this.scr.getWorldPosition(this.scr.position.clone())}}return this.v?.update(dt)}
 async leave(){const G=this.G;if(!this.v||G.moving)return;G.moving=true;close(true);this.unembed();removeEventListener('keydown',this.key);await G.fade('');this.v.dispose?.();this.v=null;$('#stage').replaceChildren();G.cam.fov=innerHeight>innerWidth?68:58;G.mode('walk');G.size();G.pl.snap=true;G.moving=false;G.unfade()}
 // 실제 사이트를 전광판 자리에 띄운다. 좁은 화면에서는 전체로 연다
 embed(s,st){if(this.frame)return;const f=this.frame=el('iframe');f.src=s.site.u;f.title=s.site.t;f.allow='autoplay; fullscreen; gamepad; accelerometer; gyroscope';this.scr=st?.screen||null;const r=$('#stage');r.append(f);const b=this.fb=btn('경기장으로 돌아가기',()=>this.unembed());b.style.cssText='position:absolute;right:max(12px,env(safe-area-inset-right));top:max(12px,env(safe-area-inset-top));z-index:3';if(!st)b.textContent='닫기';r.append(b);r.classList.add('emb');A.mute(true);this.G.stamp(s.id);this.size()}
 unembed(){if(!this.frame)return;this.frame.remove();this.fb.remove();this.frame=null;$('#stage').classList.remove('emb');A.mute(false)}
 size(){const f=this.frame;if(!f)return;const w=innerWidth,h=innerHeight;if(w<900||h<560||!this.scr){f.style.cssText='left:0;top:0;width:100%;height:100%';return}const W=Math.min(w-90,(h-96)*37/16.2,w*.94),H=Math.min(h-96,W*.6);f.style.cssText=`left:${(w-W)/2}px;top:${(h-H)/2}px;width:${W}px;height:${H}px`}
 // 전광판을 정면에서 보는 카메라
 board(c){const m=this.scr,g=m.geometry.parameters;m.updateWorldMatrix(true,false);const p=m.getWorldPosition(m.position.clone()),d=p.clone().set(0,0,1).transformDirection(m.matrixWorld);const r=this.frame.getBoundingClientRect(),fv=Math.max(g.width/r.width,g.height/r.height)*innerHeight;c.fov=30;c.updateProjectionMatrix();c.position.copy(p).addScaledVector(d,fv/2/Math.tan(Math.PI/12));c.lookAt(p)}
}
