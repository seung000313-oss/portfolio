// Original local low-poly icon geometry. No image fetching or user data.
import * as THREE from '../world/lib/three.module.js';
export function categoryKind(category=''){
  if(/공부|학습|교육/.test(category))return 'book';if(/공모전|데이터|연구/.test(category))return 'chart';if(/AI|개발|웹/.test(category))return 'chip';if(/게임|스포츠/.test(category))return 'game';if(/음악|기타/.test(category))return 'music';if(/환경|취업/.test(category))return 'leaf';if(/생활|여행/.test(category))return 'house';return 'folder'
}
const palette=Object.fromEntries(['book','chart','chip','game','music','leaf','house','folder'].map(k=>[k,'#72d8ea']));
const symbols={book:'▤',chart:'▥',chip:'⌘',game:'✚',music:'♪',leaf:'♧',house:'⌂',folder:'▱'};
export const colorFor=k=>palette[k]||palette.folder;
export const symbolFor=k=>symbols[k]||symbols.folder;
function shape(parent,geo,color,x=0,y=0,z=0,rot=[0,0,0],scale=[1,1,1]){
  // Navy silhouette masks rear geometry, cyan edges preserve the same depth language as the workbench.
  const mat=new THREE.MeshBasicMaterial({color:'#081b2a'});
  const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);m.rotation.set(...rot);m.scale.set(...scale);parent.add(m);
  const edge=new THREE.LineSegments(new THREE.EdgesGeometry(geo,25),new THREE.LineBasicMaterial({color:'#70d7ea',transparent:true,opacity:.68}));m.add(edge);return m;
}
const box=(p,c,w,h,d,x=0,y=0,z=0,rot=[0,0,0])=>shape(p,new THREE.BoxGeometry(w,h,d),c,x,y,z,rot);
const cyl=(p,c,r1,r2,h,x=0,y=0,z=0,rot=[0,0,0],s=12)=>shape(p,new THREE.CylinderGeometry(r1,r2,h,s),c,x,y,z,rot);
const bead=(p,c,r,x=0,y=0,z=0,sc=[1,1,1])=>shape(p,new THREE.IcosahedronGeometry(r,1),c,x,y,z,[0,0,0],sc);
function ring(p,color,r,x=0,y=0,z=0,rot=[0,0,0]){return shape(p,new THREE.TorusGeometry(r,.012,5,40),color,x,y,z,rot)}
export function makeAtlasIcon(category,large=true,title=''){
  const k=categoryKind(category),c=colorFor(k),g=new THREE.Group(),icon=new THREE.Group(),ink='#17394c',lit='#defbff';
  cyl(g,ink,.51,.59,.12,0,-.43,0,[0,0,0],6);ring(g,c,.49,0,-.36,0,[Math.PI/2,0,0]);
  if(!large&&/야구|나인/.test(title)){
    bead(icon,c,.32,0,.20,0);for(const a of [-.6,.6])ring(icon,c,.27,0,.20,.03,[0,a,0]);box(icon,c,.10,.57,.10,-.31,-.10,0,[0,0,-.45]);
  }else if(!large&&/축구|일레븐/.test(title)){
    shape(icon,new THREE.IcosahedronGeometry(.38,1),c,0,.03,0);ring(icon,c,.38,0,.03,0,[0,0,0]);
  }else if(!large&&/농구|파이브|NBA/.test(title)){
    bead(icon,c,.37,0,.05,0);for(const a of [0,Math.PI/2])ring(icon,c,.37,0,.05,0,[0,a,0]);ring(icon,c,.37,0,.05,0,[Math.PI/2,0,0]);
  }else if(!large&&/지도|기후|폭염|여행/.test(title)){
    for(let i=0;i<3;i++)box(icon,c,.25,.47,.06,(i-1)*.22,.02,0,[0,(i-1)*.35,0]);cyl(icon,c,.06,.14,.24,0,.29,.1);
  }else if(!large&&/플래너|일정|관리|체크리스트/.test(title)){
    box(icon,c,.61,.72,.09,0,.05,0);for(let i=0;i<3;i++){box(icon,c,.08,.08,.04,-.19,.22-i*.17,.09);box(icon,c,.28,.03,.04,.03,.22-i*.17,.09)}
  }else if(k==='book'){
    box(icon,c,.68,.12,.52,0,-.23,0,[0,-.15,0]);box(icon,lit,.56,.10,.47,0,-.12,.02,[0,.1,0]);box(icon,c,.7,.10,.52,0,-.01,.02,[0,.12,0]);
    box(icon,c,.32,.43,.075,-.18,.21,.03,[0,-.32,-.07]);box(icon,c,.32,.43,.075,.18,.21,.03,[0,.32,.07]);box(icon,lit,.265,.35,.035,-.18,.21,.09,[0,-.32,-.07]);box(icon,lit,.265,.35,.035,.18,.21,.09,[0,.32,.07]);
  }else if(k==='chart'){box(icon,ink,.78,.28,.075,0,-.1,-.10);[.32,.57,.82].forEach((h,i)=>box(icon,c,.14,h,.23,-.24+i*.24,h/2-.33,0));box(icon,lit,.69,.05,.064,0,-.29,.16);
  }else if(k==='chip'){box(icon,c,.66,.57,.18,0,.04,0);box(icon,ink,.35,.30,.22,0,.04,.12);box(icon,lit,.23,.18,.05,0,.04,.25);
    for(const v of [-.21,0,.21]){box(icon,c,.11,.048,.11,-.39,v+.04,0);box(icon,c,.11,.048,.11,.39,v+.04,0);box(icon,c,.048,.12,.11,v,.39,0);box(icon,c,.048,.12,.11,v,-.31,0)}
  }else if(k==='game'){box(icon,c,.65,.32,.22,0,.04,0);bead(icon,c,.26,-.31,-.05,0,[1,1.2,.62]);bead(icon,c,.26,.31,-.05,0,[1,1.2,.62]);box(icon,ink,.12,.31,.05,-.2,.08,.15);box(icon,ink,.29,.12,.05,-.2,.08,.16);for(const [x,y] of [[.2,.21],[.32,.09],[.2,-.03],[.08,.09]])cyl(icon,lit,.045,.045,.05,x,y,.19,[Math.PI/2,0,0],8)
  }else if(k==='music'){cyl(icon,lit,.047,.047,.68,.19,.10,0);box(icon,c,.32,.10,.13,.04,.42,0,[0,0,-.32]);bead(icon,c,.19,.03,-.23,0,[1.3,.8,.75]);cyl(icon,c,.23,.23,.08,-.2,-.22,.06,[Math.PI/2,0,0]);bead(icon,lit,.055,-.2,-.22,.13);
  }else if(k==='leaf'){box(icon,ink,.62,.33,.27,0,-.14,0);box(icon,c,.62,.07,.33,0,.06,0);ring(icon,c,.12,0,.17,.04);box(icon,lit,.05,.12,.04,0,-.11,.15);cyl(icon,c,.025,.025,.4,0,.18,-.1);bead(icon,c,.23,-.16,.32,-.08,[1.15,.48,.7]).rotation.z=.5;bead(icon,c,.23,.16,.42,-.06,[1.1,.48,.7]).rotation.z=-.5;
  }else if(k==='house'){box(icon,c,.56,.48,.5,0,-.07,0);shape(icon,new THREE.ConeGeometry(.45,.38,4),lit,0,.36,0,[0,Math.PI/4,0]);box(icon,ink,.14,.25,.05,0,-.18,.26);box(icon,lit,.13,.13,.06,-.19,.02,.26);box(icon,lit,.13,.13,.06,.19,.02,.26);
  }else{box(icon,c,.73,.45,.17,0,-.04,0);box(icon,c,.3,.13,.17,-.17,.23,0);box(icon,ink,.63,.36,.045,0,-.02,.11)}
  // Site projects are shallow 3D window covers, independent of the site's actual content.
  if(!large){box(g,c,.94,.68,.08,0,.02,-.22);box(g,c,.84,.49,.035,0,-.02,-.14);box(g,c,.84,.07,.035,0,.28,-.14);for(const x of [-.35,-.27,-.19])bead(g,lit,.024,x,.28,-.095);icon.scale.setScalar(.64);icon.position.set(0,-.035,.10);}
  else icon.scale.setScalar(.9);
  g.add(icon);g.rotation.set(.12,-.26,0);return g
}
export function makeCore(){const g=new THREE.Group();cyl(g,'#163950',.58,.65,.16,0,-.35,0,[0,0,0],8);for(let i=0;i<3;i++){box(g,'#21536b',.75,.15,.64,0,-.17+i*.18,0);box(g,'#82d6e8',.3,.025,.025,0,-.17+i*.18,.341);}ring(g,'#85e9ff',.56,0,-.24,0,[Math.PI/2,0,0]);g.rotation.set(.13,.22,0);return g}

