// 게임 화면의 손 포인터. 같은 출처의 문서에서만 동작하며 외부 문서의 보안 제한을 우회하지 않는다.
import { DragIntent } from './gesture.mjs';
const $ = id => document.getElementById(id);
const ACTIVE = 'button,a[href],input,select,textarea,summary,[role="button"],[role="checkbox"],[role="tab"],[contenteditable="true"],[data-hand-click],canvas';
const DIRECT_DRAG = 'canvas,input[type="range"],[draggable="true"],[data-hand-drag]';
const NO_HAND = 'input[type="password"],input[type="file"],[data-no-hand-click],a[download]';
const near = (a,b) => Math.hypot(a.x-b.x,a.y-b.y);
const axisLabel = a=>a==='x'?'↔ 가로 스크롤':'↕ 세로 스크롤';
const targetName=el=>String(el?.getAttribute?.('aria-label')||el?.getAttribute?.('title')||el?.textContent||'').trim().replace(/\s+/g,' ').slice(0,24);
const now = () => performance.now();

export class Screen {
  open(d) {
    this.close(); this.def=d; $('screen').hidden=false;
    const f=this.frame=document.createElement('iframe');
    f.title=d.name; f.allow='autoplay; fullscreen'; f.src=d.url;
    $('sc-box').replaceChildren(f);
    this.grip=null; this.over=null; this.clickedUntil=0;
    this.status=document.createElement('span'); this.status.id='sc-hand-status';
    this.status.setAttribute('role','status'); this.status.setAttribute('aria-live','polite');
    Object.assign(this.status.style,{fontSize:'12px',color:'#a9dcef',lineHeight:'1.25',maxWidth:'18em',pointerEvents:'none'});
    this.cameraButton=document.createElement('button');this.cameraButton.id='sc-hand-cam';
    this.cameraButton.type='button';this.cameraButton.textContent='손 조작 켜기';this.cameraButton.setAttribute('aria-pressed','false');
    this.cameraButton.style.cssText='font-size:13px;white-space:nowrap;min-height:34px;padding:0 10px';
    this.cameraButton.onclick=()=>this.onCamera?.();
    const top=$('sc-top');top.insertBefore(this.status,$('sc-exit'));top.insertBefore(this.cameraButton,$('sc-exit'));
    this.marker=document.createElement('div');this.marker.setAttribute('aria-hidden','true');
    this.cue=document.createElement('div');this.cue.setAttribute('aria-hidden','true');this.cue.style.cssText='display:none;position:fixed;pointer-events:none;z-index:7;padding:6px 10px;border:1px solid #7fe6ff;border-radius:8px;background:#061520eF;color:#e6f7fd;font-size:13px;font-weight:700;white-space:nowrap;max-width:95vw';
    this.marker.style.cssText='display:none;position:fixed;pointer-events:none;z-index:6;border:2px solid #7fe6ff;border-radius:6px;box-shadow:0 0 9px #7fe6ff55;box-sizing:border-box';
    $('screen').append(this.marker,this.cue);
    f.addEventListener('load',()=>{if(this.frame!==f)return;this.cancel();this.setHandEnabled(this.enabled,this.showCameraButton);});
    this.setHandEnabled(false);
  }
  close() {
    this.cancel(); this.status?.remove(); this.cameraButton?.remove(); this.marker?.remove();this.cue?.remove();
    this.status=this.cameraButton=this.marker=this.cue=null;
    $('sc-box').replaceChildren();$('screen').hidden=true;
    this.frame=this.def=null;this.enabled=false;
  }
  get on(){return !!this.frame}
  get doc(){try{const d=this.frame?.contentDocument;return d?.body?d:null}catch{return null}}
  feedback(msg){if(this.status&&this.status.textContent!==msg)this.status.textContent=msg}
  setHandEnabled(active, showButton=true) {
    active=!!active;const changed=active!==this.enabled||showButton!==this.showCameraButton;this.showCameraButton=showButton;
    if(!active&&this.enabled)this.cancel();
    this.enabled=active;
    if(this.cameraButton){
      this.cameraButton.hidden=!showButton;
      this.cameraButton.textContent=active?'손 조작 끄기':'손 조작 켜기';
      this.cameraButton.setAttribute('aria-pressed',String(active));
      this.cameraButton.disabled=!!(this.frame&&!this.doc&&!active);
    }
    if(this.status)this.status.hidden=!showButton&&!active;
    if(!active||!this.doc)this.feedback(!this.doc?'외부 페이지 또는 로딩 중 / 마우스나 터치로 조작':showButton?'카메라 꺼짐 / 마우스나 터치로 조작':'');
    else if(changed&&!this.grip&&now()>this.clickedUntil)this.feedback('손을 비춰 주세요');
  }
  spot(x,y){
    const r=this.frame?.getBoundingClientRect();
    if(!r||r.width<=0||r.height<=0)return{x:0,y:0,in:false};
    // iframe 내부의 CSS 픽셀 단위로 변환 (등장 애니메이션/화면 확장도 고려).
    return{x:(x-r.left)*(this.frame.clientWidth||r.width)/r.width,y:(y-r.top)*(this.frame.clientHeight||r.height)/r.height,in:x>=r.left&&x<r.right&&y>=r.top&&y<r.bottom};
  }
  locate(x,y){
    let d=this.doc,p=this.spot(x,y),ox=0,oy=0;
    if(!d||!p.in)return null;
    let el=d.elementFromPoint(p.x,p.y);
    for(let depth=0;el&&(el.tagName==='IFRAME'||el.tagName==='FRAME')&&depth<4;depth++){
      let child;try{child=el.contentDocument}catch{return null}
      if(!child?.body)return null;
      const r=el.getBoundingClientRect(),cx=r.left+el.clientLeft,cy=r.top+el.clientTop;
      p={x:p.x-cx,y:p.y-cy,in:true};ox+=cx;oy+=cy;d=child;el=d.elementFromPoint(p.x,p.y);
    }
    if(!el||el.tagName==='IFRAME'||el.tagName==='FRAME')return null;
    return{el,d,p,ox,oy};
  }
  fire(el,names,p,more={}){
    if(!el?.isConnected)return;
    const w=el.ownerDocument.defaultView;if(!w)return;
    for(const n of names){
      const C=n.startsWith('pointer')?w.PointerEvent:w.MouseEvent;
      if(!C)continue;
      el.dispatchEvent(new C(n,{bubbles:!n.endsWith('enter')&&!n.endsWith('leave'),cancelable:true,composed:true,view:w,clientX:p.x,clientY:p.y,button:0,buttons:/down/.test(n)?1:0,pointerId:313,pointerType:'mouse',isPrimary:true,...more}));
    }
  }
  target(q){return q?.el.closest?.(ACTIVE)||q?.el}
  blocked(el){
    if(!el)return true;
    if(el.closest?.(NO_HAND)||el.closest?.('[disabled],[aria-disabled="true"]'))return true;
    // 위험한 동작, 결제/인증 등은 물리 클릭만 사용. 앱이 지정한 opt-out도 존중한다.
    const a=el.closest?.('a,button,[role="button"],input[type="submit"]');
    const label=[a?.textContent,a?.getAttribute?.('aria-label'),a?.value,a?.getAttribute?.('title')].filter(Boolean).join(' ').trim();
    return /결제|구매 확정|유료 구독|비밀번호|계정 삭제|로그인|인증|송금|payment|purchase|delete account|sign\s*in|buy now/i.test(label);
  }
  mark(q,state='hover'){
    if(!this.marker)return;
    const el=this.target(q);
    if(!el?.matches?.(ACTIVE)||el.tagName==='CANVAS'||this.blocked(el)){this.marker.style.display='none';return;}
    const r=el.getBoundingClientRect(),f=this.frame.getBoundingClientRect(),sx=f.width/(this.frame.clientWidth||f.width),sy=f.height/(this.frame.clientHeight||f.height);
    if(!r.width||!r.height){this.marker.style.display='none';return;}
    const pad=3;
    Object.assign(this.marker.style,{display:'block',left:(f.left+(q.ox+r.left)*sx-pad)+'px',top:(f.top+(q.oy+r.top)*sy-pad)+'px',width:(r.width*sx+pad*2)+'px',height:(r.height*sy+pad*2)+'px',borderColor:state==='armed'?'#ffb454':state==='clicked'?'#65efac':'#7fe6ff',borderStyle:state==='armed'?'dashed':'solid'});
  }
  showCue(text,x,y,state='hover'){
    if(!this.cue)return;const color=state==='armed'?'#ffb454':state==='clicked'?'#65efac':state==='drag'?'#f4e189':'#7fe6ff';
    this.cue.textContent=text;this.cue.style.display='block';this.cue.style.borderColor=color;
    this.cue.style.left=Math.max(4,Math.min(innerWidth-this.cue.offsetWidth-4,x+18))+'px';
    this.cue.style.top=Math.max(4,Math.min(innerHeight-this.cue.offsetHeight-4,y+18))+'px';
  }
  clearHover(){
    if(this.over){const o=this.over;this.fire(o.el,['pointerout','mouseout','pointerleave','mouseleave'],o.p);this.over=null;}
    if(this.marker)this.marker.style.display='none';if(this.cue)this.cue.style.display='none';
  }
  // Scroll owners are chosen once, in the intended axis. Horizontal carousels
  // don't accidentally roll the document vertically, and vice versa.
  scrollOwner(g,axis){
    const w=g.d.defaultView;
    for(let n=g.raw;n;n=n.parentElement){
      const style=w.getComputedStyle(n),size=axis==='x'?n.scrollWidth-n.clientWidth:n.scrollHeight-n.clientHeight,overflow=axis==='x'?style.overflowX:style.overflowY;
      if(size>4&&/auto|scroll|overlay/.test(overflow))return n;
    }
    const root=g.d.scrollingElement;if(!root)return null;
    const size=axis==='x'?root.scrollWidth-root.clientWidth:root.scrollHeight-root.clientHeight;
    return size>4?root:null;
  }
  sameTarget(g,at){
    return !!at&&(at===g.el||g.el.contains(at)||this.target({el:at})===g.el);
  }
  down(x,y,id='h0'){
    if(!this.enabled)return true;
    if(this.grip)return true;
    const q=this.locate(x,y);if(!q){if(this.spot(x,y).in)this.feedback('이 화면은 마우스 또는 터치로 조작');return true;}
    const el=this.target(q);if(this.blocked(el)){this.feedback('이 버튼은 직접 눌러 주세요');return true;}
    const g=this.grip={id,el,raw:q.el,d:q.d,ox:q.ox,oy:q.oy,p:{...q.p},start:{...q.p},last:{...q.p},drag:!!q.el.closest?.(DIRECT_DRAG),downAt:now(),intent:new DragIntent(x,y,now()),x,y,originX:x,originY:y};
    if(g.drag)this.fire(g.raw,['pointerdown','mousedown'],g.p);
    this.mark(q,'armed');this.feedback('클릭 준비 / 손가락을 놓으면 클릭');
    this.showCue('클릭 준비',x,y,'armed');return true;
  }
  move(x,y,id='h0'){
    const g=this.grip;if(!g||g.id!==id)return;
    const p=this.spot(x,y);p.x-=g.ox;p.y-=g.oy;
    const old=g.intent.axis,axis=g.intent.update(x,y,now());
    if(g.drag){
      // Native game canvases or sliders still receive the held pointer stream.
      this.fire(g.raw,['pointermove','mousemove'],p,{buttons:1});
      if(axis){this.feedback('끌기 동작');this.showCue('끌기',x,y,'drag')}
    }else if(axis){
      if(!old)g.scroll=this.scrollOwner(g,axis);
      if(g.scroll?.isConnected){
        const dx=old?g.last.x-p.x:g.start.x-p.x,dy=old?g.last.y-p.y:g.start.y-p.y;
        g.scroll.scrollBy({left:axis==='x'?dx:0,top:axis==='y'?dy:0,behavior:'instant'});
        this.feedback(axisLabel(axis)+' / 놓으면 완료');this.showCue(axisLabel(axis),x,y,'drag');
      }else{this.feedback('이 방향으로 넘길 수 없습니다 / 클릭 취소');this.showCue('이동할 화면 없음',x,y,'drag');}
    }else{
      const label=g.intent.distance>=22?'이동 감지 / 클릭 또는 스크롤 판단 중':'클릭 준비 / 손가락을 놓으면 클릭';
      this.feedback(label);
      this.showCue(g.intent.distance>=22?'이동 중 '+Math.round(g.intent.progress*100)+'%':'놓으면 클릭',x,y,'armed');
    }
    g.last={...p};g.p={...p};g.in=p.in;g.x=x;g.y=y;
    if(axis&&this.marker)this.marker.style.display='none';
  }
  up(id='h0',cancel=false){
    const g=this.grip;if(!g||g.id!==id)return;this.grip=null;
    const p=g.p,axis=g.intent.axis;
    let ok=!cancel&&g.intent.click(now())&&g.in!==false&&g.el.isConnected&&!this.blocked(g.el);
    // Target lock survives small release jitter but must still be under the
    // original press coordinates; if a modal/page changed, cancel safely.
    if(ok){const at=g.d.elementFromPoint(g.start.x,g.start.y);ok=this.sameTarget(g,at);}
    if(g.drag){
      if(cancel)this.fire(g.raw,['pointercancel','mouseup'],p);
      else this.fire(g.raw,['pointerup','mouseup'],p);
    }else if(ok){
      this.fire(g.raw,['pointerdown','mousedown'],g.start);g.el.focus?.({preventScroll:true});this.fire(g.raw,['pointerup','mouseup'],g.start);
    }
    if(ok){
      if(g.drag)g.el.focus?.({preventScroll:true});
      this.fire(g.raw,['click'],g.drag?p:g.start,{detail:1});
      this.clickedUntil=now()+600;this.feedback('클릭 완료');this.mark({el:g.el,ox:g.ox,oy:g.oy},'clicked');this.showCue('✓ 클릭 완료',g.x,g.y,'clicked');
    }else{
      this.clearHover();this.clickedUntil=now()+450;
      this.feedback(cancel?'손 인식 끊김 / 취소':axis?(g.drag?'끌기 완료':axisLabel(axis)+' 완료'):'클릭 취소 / 다시 가리켜 주세요');
      if(axis&&!cancel)this.showCue('✓ '+axisLabel(axis),g.x,g.y,'drag');
    }
  }
  cancel(){
    if(this.grip)this.up(this.grip.id,true);
    this.clearHover();this.clickedUntil=0;
  }
  hover(list){
    const box=$('sc-box').getBoundingClientRect(); $('screen').classList.toggle('near',this.enabled&&list.some(c=>c.x>box.left&&c.x<box.right&&c.y>box.top&&c.y<box.bottom));
    if(!this.enabled||!this.doc){this.clearHover();return;}
    if(this.grip)return;
    if(now()<this.clickedUntil)return;
    const c=list.find(c=>this.over?.id===c.id)||list[0],q=c&&this.locate(c.x,c.y);
    if(!q){this.clearHover();this.feedback(list.length?'손을 게임 화면으로 이동':'손을 비춰 주세요');return;}
    if(this.over?.el!==q.el){this.clearHover();this.fire(q.el,['pointerover','mouseover','pointerenter','mouseenter'],q.p);}
    this.fire(q.el,['pointermove','mousemove'],q.p);this.over={...q,id:c.id};
    this.mark(q);const target=this.target(q),blocked=this.blocked(target),label=target?.matches?.(ACTIVE)&&target.tagName!=='CANVAS'?targetName(target):'';
    this.feedback(blocked?'이 버튼은 직접 눌러 주세요':c.pending?'집기 인식 중 / '+Math.round(c.pressProgress*100)+'%':'가리키기 / 집었다 놓으면 클릭');
    if(!blocked&&(label||c.pending))this.showCue(c.pending?'집기 '+Math.round(c.pressProgress*100)+'%':label?'선택: '+label:'집기 준비',c.x,c.y,c.pending?'armed':'hover');else if(this.cue)this.cue.style.display='none';
  }
}
