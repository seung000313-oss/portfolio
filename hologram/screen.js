// 게임 화면의 손 포인터. 같은 출처의 문서에서만 동작하며 외부 문서의 보안 제한을 우회하지 않는다.
const $ = id => document.getElementById(id);
const ACTIVE = 'button,a[href],input,select,textarea,summary,[role="button"],[role="checkbox"],[role="tab"],[contenteditable="true"],[data-hand-click],canvas';
const DIRECT_DRAG = 'canvas,input[type="range"],[draggable="true"],[data-hand-drag]';
const NO_HAND = 'input[type="password"],input[type="file"],[data-no-hand-click],a[download]';
const near = (a,b) => Math.hypot(a.x-b.x,a.y-b.y);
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
    this.marker.style.cssText='display:none;position:fixed;pointer-events:none;z-index:6;border:2px solid #7fe6ff;border-radius:6px;box-shadow:0 0 9px #7fe6ff55;box-sizing:border-box';
    $('screen').append(this.marker);
    f.addEventListener('load',()=>{if(this.frame!==f)return;this.cancel();this.setHandEnabled(this.enabled,this.showCameraButton);});
    this.setHandEnabled(false);
  }
  close() {
    this.cancel(); this.status?.remove(); this.cameraButton?.remove(); this.marker?.remove();
    this.status=this.cameraButton=this.marker=null;
    $('sc-box').replaceChildren();$('screen').hidden=true;
    this.frame=this.def=null;this.enabled=false;
  }
  get on(){return !!this.frame}
  get doc(){try{const d=this.frame?.contentDocument;return d?.body?d:null}catch{return null}}
  feedback(msg){if(this.status&&this.status.textContent!==msg)this.status.textContent=msg}
  setHandEnabled(active, showButton=true) {
    active=!!active;this.showCameraButton=showButton;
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
    else if(!this.grip&&now()>this.clickedUntil)this.feedback('손을 비춰 주세요');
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
    Object.assign(this.marker.style,{display:'block',left:(f.left+(q.ox+r.left)*sx)+'px',top:(f.top+(q.oy+r.top)*sy)+'px',width:(r.width*sx)+'px',height:(r.height*sy)+'px',borderColor:state==='armed'?'#ffb454':state==='clicked'?'#65efac':'#7fe6ff',borderStyle:state==='armed'?'dashed':'solid'});
  }
  clearHover(){
    if(this.over){const o=this.over;this.fire(o.el,['pointerout','mouseout','pointerleave','mouseleave'],o.p);this.over=null;}
    if(this.marker)this.marker.style.display='none';
  }
  down(x,y,id='h0'){
    if(!this.enabled)return true;
    if(this.grip)return true; // 두 손을 함께 집어도 첫 손만 조작한다.
    const q=this.locate(x,y);if(!q){if(this.spot(x,y).in)this.feedback('이 화면은 마우스 또는 터치로 조작');return true;}
    const el=this.target(q);if(this.blocked(el)){this.feedback('이 버튼은 직접 눌러 주세요');return true;}
    const g=this.grip={id,el,raw:q.el,d:q.d,ox:q.ox,oy:q.oy,p:{...q.p},start:{...q.p},last:{...q.p},far:false,drag:!!q.el.closest?.(DIRECT_DRAG),downAt:now()};
    // 일반 버튼은 떼는 순간 클릭; 게임 캔버스/슬라이더 등은 바로 누른 상태를 전달.
    if(g.drag)this.fire(g.raw,['pointerdown','mousedown'],g.p);
    this.mark(q,'armed');this.feedback('집음: 놓으면 클릭 / 움직이면 끌기');return true;
  }
  move(x,y,id='h0'){
    const g=this.grip;if(!g||g.id!==id)return;
    const p=this.spot(x,y);p.x-=g.ox;p.y-=g.oy;
    if(near(p,g.start)>16)g.far=true;
    if(g.far&&!g.drag){
      const w=g.d.defaultView;let n=g.raw;
      while(n&&!(n.scrollHeight>n.clientHeight+4&&/auto|scroll/.test(w.getComputedStyle(n).overflowY)))n=n.parentElement;
      (n||g.d.scrollingElement)?.scrollBy({top:g.last.y-p.y,left:0,behavior:'instant'});
      this.feedback('끌어서 스크롤');
    }else if(g.drag){this.fire(g.raw,['pointermove','mousemove'],p,{buttons:1});}
    g.last={...p};g.p={...p};g.in=p.in;
    if(g.far&&this.marker)this.marker.style.display='none';
  }
  up(id='h0',cancel=false){
    const g=this.grip;if(!g||g.id!==id)return;this.grip=null;
    const p=g.p;let ok=!cancel&&!g.far&&g.in!==false&&g.el.isConnected&&!this.blocked(g.el);
    // 같은 요소 안에서만 클릭하므로 화면 전환, 드래그, 손 놓침은 오클릭이 되지 않는다.
    if(ok){const at=g.d.elementFromPoint(p.x,p.y);ok=!!at&&(at===g.el||g.el.contains(at)||this.target({el:at})===g.el);}
    if(g.drag){
      if(cancel)this.fire(g.raw,['pointercancel','mouseup'],p);
      else this.fire(g.raw,['pointerup','mouseup'],p);
    }else if(ok){
      this.fire(g.raw,['pointerdown','mousedown'],g.start);g.el.focus?.({preventScroll:true});this.fire(g.raw,['pointerup','mouseup'],p);
    }
    if(ok){
      if(g.drag)g.el.focus?.({preventScroll:true});
      // Click event executes standard activation (checkbox, button, anchor) and app handlers once.
      this.fire(g.raw,['click'],p,{detail:1});
      this.clickedUntil=now()+600;this.feedback('클릭');this.mark({el:g.el,ox:g.ox,oy:g.oy},'clicked');
    }else{this.feedback(cancel?'손 조작 취소':g.far?'끌기 완료':'클릭 취소');this.clearHover();}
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
    this.mark(q);this.feedback(this.blocked(this.target(q))?'이 버튼은 직접 눌러 주세요':'가리키기: 집었다 놓으면 클릭');
  }
}
