// 카메라를 켜거나 추적 결과를 변경하지 않는 표시 전용 모듈.
const POSES={fist:'주먹',open:'편 손',point:'검지',v:'브이',three:'세 손가락',thumb:'엄지 세움'};
const card=(label,detail,tone='idle')=>({label,detail,tone});
export function describeMotion(s){
  const ring=s.mode==='ring',split=s.mode==='split',focus=s.mode==='focus',live=s.mode==='scan';
  if(s.loading)return card('인식 준비 중','잠시 기다려 주세요.','idle');
  if(!s.camera)return card('카메라 꺼짐',ring?'끌어서 넘기기 / 선택은 클릭':live?'마우스로 조작 / 카메라는 직접 켜기':split?'부품 클릭 / 끌어서 결합 위치에 놓기 / 우클릭 회전 / 휠 크기':'끌어서 회전 / 휠로 확대','off');
  if(s.flash)return card(s.flash.label,s.flash.detail,'done');
  if(!s.seen)return card('손 대기','카메라에 손을 비춰 주세요.','idle');
  const p=s.pointer||{}, target=s.target||'';
  if(ring){
    if(p.mode==='ring'&&p.axis==='x')return card('↔ 가로 스크롤','손을 놓으면 멈춥니다.','held');
    if(p.mode==='ring'&&p.axis==='y')return card('클릭 취소','메뉴는 좌우로만 넘깁니다.','off');
    if(p.mode==='ring'&&p.far)return card('메뉴 회전 중','손을 놓으면 멈춥니다.','held');
    if(p.mode==='ring')return card(p.target?'클릭 준비':'메뉴 잡음',p.target?p.target+' / 놓으면 클릭':'30px 이상 좌우 이동하면 스크롤','held');
    if(s.pinchProgress!==null&&s.pinchProgress!==undefined)return card('집기 인식 '+Math.round(s.pinchProgress*100)+'%',target||'엄지와 검지를 모으세요.','ready');
    if(s.pose==='fist')return card('주먹 인식','잠시 유지하면 이전 화면','ready');
    if(s.pose==='open')return card('편 손 인식','좌우로 휘둘러 메뉴 이동','ready');
    if(target)return card('선택 가능',target+' / 집었다 놓기','ready');
    return card('손 인식됨','가리킨 뒤 엄지와 검지를 집기','ready');
  }
  if(s.two)return card(p.part?'두 손으로 부품 조절':'두 손 인식',p.part?'부품 크기: 벌리면 확대 / 모으면 축소 / 비틀면 회전':'확대 / 축소 / 기울이기','held');
  if(p.mode==='part')return card(s.snap?'결합 위치 도착':'부품 잡음',(p.part||'부품')+(s.snap?' / 손을 펴면 결합':' / 이동 또는 손목 회전'),'held');
  if(p.mode==='twist')return card('회전 중',(p.part||'부품')+' / 손을 움직여 회전','held');
  if(p.mode==='orbit')return card('물체 잡음','한 손으로 회전 / 두 손으로 크기 조절','held');
  if(p.mode==='ui')return card('선택됨','메뉴 동작을 실행합니다.','done');
  if(live)return card('스캔 중','가운데 네모에 물체를 비춰 주세요.','ready');
  if(s.pose==='fist')return card('주먹 인식',split||focus?'1초 유지하면 전체 결합':'이전 메뉴','ready');
  if(s.pose==='open'&&!split&&!focus)return card('편 손 인식','잠시 유지하면 분해','ready');
  if(s.pose==='thumb')return card('엄지 세움','처음 위치로 복귀','ready');
  if(s.pose==='three')return card('세 손가락 인식','재질 변경','ready');
  if(s.pose==='v')return card('브이 인식',split||focus?(s.selected?s.selected+' / 유지하면 이 부품 결합':'부품을 먼저 집어 선택'):'다음 물체','ready');
  if(focus)return card('자세히 보는 중',(target||'선택 부품')+' / 돌리기 또는 주먹으로 닫기','ready');
  if(split&&s.selected)return card(s.selected+' 선택됨','집어 이동 / 검지 회전 / 두 손 크기 / 브이로 이 부품 결합 / 주먹으로 전체 결합','ready');
  if(split&&target)return card('부품 선택 가능',target+' / 엄지와 검지로 집기','ready');
  if(split)return card('분해 상태','엄지와 검지로 집기 / 검지로 회전 / 주먹으로 전체 결합','ready');
  return card('손 인식됨','집고 움직여 회전 / 손을 펴서 분해','ready');
}
export function describeApp({camera,sameOrigin,status=''}){
  if(!sameOrigin)return card('이 화면은 직접 조작','외부 페이지 또는 불러오는 중 / 마우스나 터치 사용','off');
  if(!camera)return card('카메라 꺼짐','마우스 / 터치로 조작','off');
  if(/클릭 취소|손 조작 취소|직접 눌러|손 인식 끊김/.test(status))return card(status,'','off');
  if(/클릭 완료|스크롤 완료|끌기 완료/.test(status))return card(status,'','done');
  if(/집음|끌어서|클릭 준비|이동 감지|스크롤|끌기 동작/.test(status))return card(status,'','held');
  if(status==='클릭'||status==='끌기 완료')return card(status,'','done');
  return card(status||'손을 비춰 주세요','','ready');
}
export class MotionHud{
  constructor({camera,t=()=>performance.now()}={}){
    this.t=t;this.active=new Set();this.event=null;this.camera=camera;
    const node=this.node=document.createElement('section');node.id='motion-hud';node.hidden=true;node.setAttribute('aria-label','손동작 상태');
    const text=document.createElement('div');text.className='motion-copy';this.label=document.createElement('strong');this.label.className='motion-label';this.label.setAttribute('role','status');this.label.setAttribute('aria-live','polite');this.detail=document.createElement('span');this.detail.className='motion-detail';text.append(this.label,this.detail);
    const b=this.button=document.createElement('button');b.type='button';b.className='motion-cam';b.onclick=()=>this.camera?.();b.textContent='카메라 켜기';node.append(text,b);document.body.append(node);document.body.classList.add('motion-ui');
  }
  recognition(_text,active){this.active=active instanceof Set?active:new Set();}
  flash(label,detail=''){this.event={label,detail,until:this.t()+1100};}
  hide(){this.node.hidden=true;}
  setText(el,text){if(el.textContent!==text)el.textContent=text}
  render(s){
    if(s.hidden){this.hide();return;}
    this.node.hidden=false;const flash=this.event&&this.event.until>this.t()?this.event:null;
    const pose=[...this.active].find(p=>POSES[p]);
    const d=describeMotion({...s,pose,flash:s.camera?flash:null});this.node.dataset.tone=d.tone;this.node.dataset.mode=s.mode;
    this.setText(this.label,d.label);this.setText(this.detail,d.detail);
    this.setText(this.button,s.loading?'준비 중':s.camera?'카메라 끄기':'카메라 켜기');this.button.disabled=!!s.loading;this.button.setAttribute('aria-pressed',String(s.camera));
  }
  app(screen,camera){this.hide();const el=screen?.status;if(!el||el.hidden)return;const d=describeApp({camera,sameOrigin:!!screen.doc,status:el.textContent});
    // 실제 Screen 피드백을 그대로 사용하고 색만 보강한다. 텍스트를 중복 갱신하지 않는다.
    if(el.dataset.motionTone!==d.tone)el.dataset.motionTone=d.tone;
  }
}

