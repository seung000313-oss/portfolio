import{el,isOpen,esc}from'./ui.js';
// ── 걸어 다니는 실내에서 함께 쓰는 조작: 왼쪽 막대와 살펴보기 단추
export class Foot{
 constructor(G,stage){this.G=G;const I=G.in;this.rs=I.rs;this.pad=el('div','pad','<i></i><u></u>');this.ask=el('button','vask');this.ask.hidden=true;this.ask.onclick=()=>this.go();stage.append(this.pad,this.ask);I.stick(this.pad);I.on=true}
 go(){if(this.b&&!isOpen())this.b.act()}
 near(b){const k=b&&b.label;if(k!==this.k){this.k=k;this.ask.hidden=!b;if(b)this.ask.innerHTML=`<kbd>E</kbd><span>${esc(b.label)}</span>`}this.b=b}
 press(e){if(e.code==='KeyE'&&!e.repeat&&!isOpen()){this.go();return true}}
 dispose(){this.G.in.clear();this.G.in.rs=this.rs;this.G.in.on=false}
}
