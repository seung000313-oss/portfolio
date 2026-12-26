/* 차를 모는 사람. 나를 치면 차를 세우고 내려서 따지고, 나는 그 차를 빼앗아 달아날 수 있다. */
import*as R from'../core/people.mjs';import*as M from'./moves.js';import*as A from'./audio.js';import{Person,makeCar}from'./actors.js';import{toast}from'./ui.js';
const ang=a=>Math.atan2(Math.sin(a),Math.cos(a)),rnd=Math.random,NM={sedan:'승용차',suv:'SUV',taxi:'택시'};
// 운전석 문 앞. 왼쪽이 운전석이다
const door=(k,o=1.35)=>({x:k.x-Math.cos(k.a)*o-Math.sin(k.a)*.1,z:k.z+Math.sin(k.a)*o-Math.cos(k.a)*.1});
export class Drivers{
 constructor(G,fx){this.G=G;this.fx=fx}
 // 차에서 내린다. how: mad 따지러 온다, out 끌려 나왔다
 exit(k,how){const G=this.G,q=k.o.p.q,n=q.length/3;let i=0,b=1e9;for(let j=0;j<n;j++){const d=Math.hypot(q[j*3]+k.o.t.x-k.x,q[j*3+2]+k.o.t.z-k.z);if(d<b){b=d;i=j}}const at=door(k),e=new Person('p'+(1+rnd()*6|0),{scale:.98+rnd()*.06}),c={e,p:k.o.p,t:k.o.t,i,d:rnd()<.5?1:-1,off:k.o.p.w/2+1.8,v:1.2,x:at.x,z:at.z,y:k.y+.5};G.scene.add(e.G);G.crowd.born?.(c);c.dog?.free();c.dog=null;Object.assign(c,{x:at.x,z:at.z,a:k.a-Math.PI/2,temper:'fight',hp:4,drv:k,mad:how==='mad'?1:0,bt:3});k.stop=1;k.v=0;k.man=c;G.crowd.l.push(c);A.sfx.door();return c}
 // 내가 치였을 때 부른다
 hit(k){if(k.man||k.park)return;k.stop=1;setTimeout(()=>{if(this.G.state==='walk'&&this.G.tr.cars.includes(k)&&!k.man){const c=this.exit(k,'mad');this.fx.say(c,R.line('car',rnd()));this.fx.look(c,14,'watch')}},900)}
 // 운전자의 한 걸음. 싸우거나 쓰러져 있을 때는 brawl이 움직인다
 step(c,dt){const G=this.G,pl=G.pl,k=c.drv,p=pl.p,go=(x,z,v)=>{const dx=x-c.x,dz=z-c.z,d=Math.hypot(dx,dz)||.01;c.a+=ang(Math.atan2(dx,dz)-c.a)*Math.min(1,dt*8);if(d>.15){c.x+=dx/d*Math.min(v*dt,d);c.z+=dz/d*Math.min(v*dt,d)}G.life.put(c);c.e.G.rotation.set(0,c.a,0);c.e.pose=null;c.e.move(d>.2?v:0,dt);return d},D=Math.hypot(p.x-c.x,p.z-c.z);
  if(c.robbed){c.robbed-=dt;if((c.cry=(c.cry||0)-dt)<0){c.cry=2.8;this.fx.say(c,R.line('steal',rnd()))}if(c.robbed<=0||D>60){c.drv=null;c.robbed=0;return false}if(D>(pl.mode==="car"?3.4:1.6))go(p.x,p.z,5);else if(pl.mode==='walk'){if(rnd()<R.RARE)this.fx.start(c,this.fx.P);else{c.drv=null;c.robbed=0;this.fx.say(c,R.line('car',rnd()));return false}}return true}
  if(!G.tr.cars.includes(k)){c.drv=null;return false}
  if(c.mad){if(D>30||pl.mode==='drone'){c.mad=0;return true}if(pl.mode==='car'){c.mad=0;return true}if(D>1.9)go(p.x,p.z,2.6);else{go(p.x,p.z,0);c.e.pose=M.talk(c.tt=(c.tt||0)+dt)}if(D<3.2&&!pl.act?.lie&&(c.rage=(c.rage||0)+dt)>.9){c.mad=0;const f=rnd()<R.RARE;this.fx.say(c,R.line(f?'fight':'grumble',rnd()));if(f)this.fx.start(c,this.fx.P)}return true}
  // 볼일이 끝나면 차로 돌아가 떠난다
  const q=door(k,1.2);if(go(q.x,q.z,1.7)<.35||(c.back2=(c.back2||0)+dt)>14){k.stop=0;k.man=null;c.x=1e9;A.sfx.door()}return true}
 // 가까운 차를 빼앗을 수 있는지
 pick(p){const pl=this.G.pl;if(pl.mode!=='walk'||pl.act?.lie)return null;let b=null,m=2.9;for(const k of this.G.tr.cars){if(k.a==null||k.k==='bus'||Math.abs(k.v)>2.4||Math.abs(k.y-p.y)>1.6)continue;const dx=p.x-k.x,dz=p.z-k.z,f=Math.abs(dx*Math.sin(k.a)+dz*Math.cos(k.a)),s=Math.abs(dx*Math.cos(k.a)-dz*Math.sin(k.a)),l=Math.hypot(Math.max(0,f-1.9),s);if(l<m){m=l;b=k}}if(!b)return null;return{d:.35+m/2.9*.5,key:'car'+(b.id??=rnd()),label:b.park?`세워 둔 ${NM[b.k]}에 다시 타기`:b.stop?`비어 있는 ${NM[b.k]} 빼앗아 타기`:`${NM[b.k]} 운전자를 내리게 하고 타기`,act:()=>this.steal(b)}}
 steal(k){const G=this.G,pl=G.pl,had=k.man;if(!G.tr.cars.includes(k))return;let c=had;if(!had&&!k.park)c=this.exit(k,'out');if(c){c.mad=0;c.robbed=11;c.cry=.4;if(!had){c.st=.5;c.kx=-Math.cos(k.a)*3.2;c.kz=Math.sin(k.a)*3.2;A.sfx.swing()}}
  G.tr.cars=G.tr.cars.filter(x=>x!==k);pl.board(k,()=>{const g=makeCar(k.k,k.c);g.userData.lights=()=>{};g.userData.seat=[-.37,.16];g.userData.shut=1;return g});G.ride('car',1);A.sfx.door();for(const o of G.crowd.l)if(o.foe===this.fx.P)o.foe=null;
  if(!k.park){R.hit(G.life.heat);R.hit(G.life.heat);G.life.show();this.fx.look({x:pl.p.x,z:pl.p.z},18,'watch');toast('차를 빼앗았습니다. 신고가 들어갔으니 달아나세요.',3200)}}
}
