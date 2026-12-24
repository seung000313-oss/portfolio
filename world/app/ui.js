/* 화면 위의 글자와 단추. 게임 상태를 직접 바꾸지 않고 부르는 쪽에 알린다. */
import{sfx}from'./audio.js';
export const $=(s,r=document)=>r.querySelector(s);
export function el(tag,cls,html,on){const e=document.createElement(tag);if(cls)e.className=cls;if(html!=null)e.innerHTML=html;if(on)e.addEventListener('click',ev=>{sfx.ui();on(ev)});if(tag==='button')e.type='button';return e}
export const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
let last=null;
export function sheet(title,body,{wide,onClose,cls=''}={}){close(true);last=document.activeElement;const d=el('div','sheet '+(wide?'wide ':'')+cls);d.setAttribute('role','dialog');d.setAttribute('aria-modal','true');d.setAttribute('aria-label',title);const h=el('div','sh-h');h.append(el('h2','',esc(title)),el('button','x','<svg viewBox="0 0 24 24"><path d="M5 5l14 14M19 5L5 19"/></svg>',()=>close()));h.lastChild.setAttribute('aria-label','닫기');const b=el('div','sh-b');b.append(...[].concat(body));d.append(h,b);d.onclose_=onClose;const w=el('div','veil');w.append(d);w.addEventListener('pointerdown',e=>{if(e.target===w)close()});document.body.append(w);h.lastChild.focus({preventScroll:true});return b}
export function close(quiet){const w=$('.veil');if(!w)return false;const f=w.firstChild.onclose_;w.remove();if(last?.isConnected)last.focus({preventScroll:true});f?.(quiet);return true}
export const isOpen=()=>!!$('.veil');
let tt;export function toast(t,ms=2600){const e=$('#toast');e.textContent=t;e.classList.add('on');clearTimeout(tt);tt=setTimeout(()=>e.classList.remove('on'),ms)}
export const btn=(t,on,cls='')=>el('button','b '+cls,t,on);
export function row(...c){const r=el('div','row');r.append(...c.filter(Boolean));return r}
// 활동 카드: 피드형 포트폴리오와 같은 data.js를 읽는다
export function itemCard(id){const i=(window.ITEMS||[]).find(x=>x.id===id);if(!i)return null;const c=el('button','item',`<span class="kw">${esc(i.kw)}</span><span class="tx"><b>${esc(i.t)}</b><small>${esc(i.d.replace('\n',', '))} · ${esc(i.o)}</small></span>`,()=>openItem(id));return c}
export function openItem(id){const i=window.ITEMS.find(x=>x.id===id),b=el('div','post');b.innerHTML=`<p class="sum">${esc(i.sum)}</p>${i.kp?`<dl class="kp">${i.kp.map(k=>`<div><dt>${esc(k[1])}</dt><dd>${esc(k[0])}</dd></div>`).join('')}</dl>`:''}<table>${i.meta.map(m=>`<tr><th>${esc(m[0])}</th><td>${esc(m[1])}</td></tr>`).join('')}</table>${i.b.filter(Array.isArray).filter(x=>x[1]).map(x=>`<h3>${esc(x[0])}</h3><ul>${x[1].map(t=>`<li>${esc(t)}</li>`).join('')}</ul>`).join('')}${i.is?`<h3>고친 문제</h3>${i.is.map(x=>`<details><summary>${esc(x[0])}</summary><p>원인: ${esc(x[1])}</p><p>조치: ${esc(x[2])}</p></details>`).join('')}`:''}`;const a=el('a','b','포트폴리오에서 이 활동 보기');a.href='../index.html#p-'+id;a.target='_blank';a.rel='noopener';b.append(a);sheet(i.t,b,{wide:true})}
