// 만들어 둔 게임을 홀로그램 화면에 띄우고 손으로 누른다. 같은 주소에 올린 게임만 손으로 누를 수 있다.
const $ = id => document.getElementById(id);
export class Screen {
  open(d) { this.def = d; $('screen').hidden = false; const f = this.frame = document.createElement('iframe'); f.title = d.name; f.allow = 'autoplay; fullscreen'; f.src = d.url; $('sc-box').replaceChildren(f); this.grip = null; }
  close() { $('sc-box').replaceChildren(); $('screen').hidden = true; this.frame = this.def = null; }
  get on() { return !!this.frame; }
  get doc() { try { return this.frame.contentDocument; } catch { return null; } }
  spot(x, y) { const r = this.frame.getBoundingClientRect(); return { x: x - r.left, y: y - r.top, in: x > r.left && x < r.right && y > r.top && y < r.bottom }; }
  fire(el, names, p, more = {}) { const w = this.frame.contentWindow; for (const n of names) el.dispatchEvent(new (n.startsWith('pointer') ? w.PointerEvent : w.MouseEvent)(n, { bubbles: true, cancelable: true, composed: true, view: w, clientX: p.x, clientY: p.y, button: 0, buttons: /down|move/.test(n) ? 1 : 0, pointerId: 1, pointerType: 'mouse', isPrimary: true, ...more })); }
  down(x, y) { // 돌려주는 값: 눌렀으면 true, 손으로 누를 수 없는 게임이면 false
    const p = this.spot(x, y), d = this.doc; if (!p.in) return true; if (!d?.body) return false; const el = d.elementFromPoint(p.x, p.y); if (!el) return true;
    this.grip = { el, x0: p.x, y0: p.y, x: p.x, y: p.y, far: false }; this.fire(el, ['pointerdown', 'mousedown'], p); return true;
  }
  move(x, y) { // 그림판은 끌기로, 글이 긴 곳은 넘기기로 쓴다
    const g = this.grip; if (!g) return; const p = this.spot(x, y), dy = g.y - p.y; if (Math.hypot(p.x - g.x0, p.y - g.y0) > 16) g.far = true;
    if (g.far && g.el.tagName !== 'CANVAS') { const w = this.frame.contentWindow; let n = g.el; while (n && !(n.scrollHeight > n.clientHeight + 4 && /auto|scroll/.test(w.getComputedStyle(n).overflowY))) n = n.parentElement; (n || this.doc.scrollingElement)?.scrollBy(0, dy); } else if (g.far) this.fire(g.el, ['pointermove', 'mousemove'], p);
    g.x = p.x; g.y = p.y;
  }
  up() { const g = this.grip; if (!g) return; this.grip = null; const p = { x: g.x, y: g.y }; this.fire(g.el, ['pointerup', 'mouseup'], p); if (!g.far) { g.el.focus?.(); this.fire(g.el, ['click'], p); } }
  hover(list) { const box = $('sc-box').getBoundingClientRect(); $('screen').classList.toggle('near', list.some(c => c.x > box.left && c.x < box.right && c.y > box.top && c.y < box.bottom)); }
}
