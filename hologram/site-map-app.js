import {normalizeMap,readPrivate,savePrivate,safeUrl,radialLayout,STORAGE_KEY} from './site-map-data.mjs';
import * as THREE from '../world/lib/three.module.js';
const $=id=>document.getElementById(id), graph=$('graph'), labels=$('labels'), canvas=$('canvas');
let publicMap, map, category=null, selected=null, rows=[], privateMode=false, renderer=null, scene=null, camera=null, group=null, yaw=0, tilt=0, zoom=1, nodes=[], width=1,height=1, renderPending=false;
const colors=['#65d9e9','#f9b86b','#b2e5a1','#9eb5ff','#f4a4df','#83d3c4','#ebce94','#c4d1e4'];
const note=t=>$('status').textContent=t;
function init3D(){
  try{renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'low-power'});renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.setClearColor(0,0);scene=new THREE.Scene();camera=new THREE.PerspectiveCamera(42,1,.1,50);camera.position.set(0,.25,9);camera.lookAt(0,0,0);group=new THREE.Group();scene.add(group);return true}catch(e){renderer=null;note('3D를 사용할 수 없어 2D 지도로 표시합니다.');return false}
}
function clearObjects(){if(!group)return;while(group.children.length){const o=group.children[0];group.remove(o);o.traverse(a=>{a.geometry?.dispose();a.material?.dispose()})}}
function buildNodes(list,isCategory){
  clearObjects();labels.replaceChildren();nodes=[];yaw=tilt=0;zoom=1;
  const positions=radialLayout(list.length,isCategory?2.8:3);
  if(group){
    const center=new THREE.Mesh(new THREE.IcosahedronGeometry(.38,1),new THREE.MeshBasicMaterial({color:'#6cc7ef',wireframe:true,transparent:true,opacity:.72}));group.add(center);
    const ring=new THREE.Mesh(new THREE.TorusGeometry(2.75,.009,5,80),new THREE.MeshBasicMaterial({color:'#406b83',transparent:true,opacity:.32}));ring.scale.y=.67;group.add(ring);
  }
  list.forEach((item,i)=>{
    const p=positions[i], c=colors[i%colors.length], button=document.createElement('button');button.type='button';button.className='node'+(isCategory?' category':'');button.textContent=item.title;button.title=item.title;button.setAttribute('aria-pressed','false');button.onclick=()=>isCategory?openCategory(item.id):choose(item.id);labels.append(button);
    let mesh=null;
    if(group){
      const line=new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0,0,0),new THREE.Vector3(...p)]),new THREE.LineBasicMaterial({color:c,transparent:true,opacity:.50}));group.add(line);
      mesh=new THREE.Mesh(new THREE.IcosahedronGeometry(isCategory?.22:.15,1),new THREE.MeshBasicMaterial({color:c,wireframe:true}));mesh.position.set(...p);group.add(mesh);
      const shell=new THREE.Mesh(new THREE.SphereGeometry(isCategory?.25:.18,10,8),new THREE.MeshBasicMaterial({color:c,transparent:true,opacity:.12}));shell.position.set(...p);group.add(shell);
    }
    nodes.push({button,p,mesh,item});
  });
  refreshView();
}
function refreshView(){
  if(renderPending)return;renderPending=true;requestAnimationFrame(()=>{
    renderPending=false;const rect=graph.getBoundingClientRect();width=Math.max(1,rect.width);height=Math.max(1,rect.height);
    if(renderer){
      renderer.setSize(width,height,false);camera.aspect=width/height;
      camera.position.z=(camera.aspect<1?10/camera.aspect:9)/zoom;camera.lookAt(0,0,0);camera.updateProjectionMatrix();group.rotation.set(tilt,yaw,0);group.updateMatrixWorld(true);renderer.render(scene,camera);
    }
    for(const n of nodes){
      let x,y,z=0;
      if(renderer){const v=new THREE.Vector3(...n.p).applyMatrix4(group.matrixWorld).project(camera);x=(v.x*.5+.5)*width;y=(-v.y*.5+.5)*height;z=v.z;}
      else{x=width/2+n.p[0]*Math.min(width/7,height/5)*zoom;y=height/2-n.p[1]*Math.min(width/7,height/5)*zoom;}
      // Label center is clamped inside viewport, selected node gets foreground priority.
      const half=Math.min(n.button.offsetWidth/2+3,width/2), hy=n.button.offsetHeight/2+3;
      n.button.style.left=Math.max(half,Math.min(width-half,x))+'px';n.button.style.top=Math.max(hy,Math.min(height-hy,y))+'px';
      n.button.style.zIndex=String(n.item.id===selected?400:Math.max(1,Math.round((1-z)*120)));
      n.button.setAttribute('aria-pressed',String(n.item.id===selected));
    }
  })
}
function categoryList(){return map.categories.map(c=>({id:c,title:c,count:map.projects.filter(x=>x.category===c).length}))}
function filtered(){const q=$('search').value.trim().toLowerCase();return map.projects.filter(p=>(q||!category||p.category===category)&&(!q||(p.title+' '+p.category).toLowerCase().includes(q)))}
function entries(){
  const q=$('search').value.trim(), catView=!q&&!category;
  rows=catView?categoryList():filtered();
  $('heading').textContent=q?'검색 결과':category||'전체 분류';$('count').textContent=rows.length+(catView?'개 분류':'개 사이트');
  $('items').replaceChildren();
  rows.forEach(x=>{const b=document.createElement('button'),label=document.createElement('span'),extra=document.createElement('small');b.className='row';b.textContent='';label.textContent=x.title;extra.textContent=catView?String(x.count):x.url?'열기 가능':'주소 미등록';b.append(label,extra);b.setAttribute('aria-pressed',String(x.id===selected));b.onclick=()=>catView?openCategory(x.id):choose(x.id);$('items').append(b)});
  // The identical search results always remain available in the list. Limit visible
  // orbital labels on small screens rather than overlapping targets uncontrollably.
  const visible=catView?rows:rows.slice(0,12);
  buildNodes(visible,catView);$('graphHint').textContent=catView?'분류를 선택해 사이트를 펼치세요.':rows.length>12?'지도에는 처음 12개를 표시합니다. 목록에서 모든 사이트를 선택하세요.':'사이트를 고른 뒤 열기 버튼을 눌러 주세요.';
  if(!rows.length)$('graphHint').textContent='검색 결과가 없습니다.';
}
function hideDetail(){selected=null;$('detail').hidden=true;$('launch').removeAttribute('href')}
function openCategory(id){category=id;$('search').value='';hideDetail();entries()}
function all(){category=null;$('search').value='';hideDetail();entries()}
function choose(id){
  const item=map.projects.find(x=>x.id===id);if(!item)return;
  selected=id;$('detail').hidden=false;$('detailTitle').textContent=item.title;$('summary').textContent=item.summary;$('access').textContent=item.access==='public'?'공개 사이트':'비공개 / 기존 로그인 필요';
  const href=safeUrl(item.url);$('launch').hidden=!href;$('unavailable').hidden=!!href;if(href)$('launch').href=href;else $('launch').removeAttribute('href');
  [...$('items').children].forEach((el,i)=>el.setAttribute('aria-pressed',String(rows[i]?.id===id)));refreshView()
}
function selectMap(next,isPrivate){
  map=next;privateMode=isPrivate;
  $('source').href=map.source.url||publicMap?.source.url||'';$('clear').hidden=!privateMode;
  note(privateMode?'개인 지도 / 이 브라우저에만 저장됨'+(map.snapshotDateKst?' / '+map.snapshotDateKst:''):'공개용 프로젝트 지도 / 개인 주소는 가져오기 필요');
  all();
}
function rotate(d){yaw=Math.max(-1.05,Math.min(1.05,yaw+d));refreshView()}
function scale(d){zoom=Math.max(.72,Math.min(1.5,zoom*d));refreshView()}
$('home').onclick=all;$('turnLeft').onclick=()=>rotate(-.18);$('turnRight').onclick=()=>rotate(.18);$('zoomOut').onclick=()=>scale(.87);$('zoomIn').onclick=()=>scale(1.15);$('reset').onclick=()=>{yaw=tilt=0;zoom=1;refreshView()};
$('search').oninput=()=>{hideDetail();entries()};$('import').onclick=()=>$('file').click();
$('file').onchange=async()=>{const file=$('file').files?.[0];if(!file)return;try{if(file.size>1024*1024)throw Error('파일이 너무 큽니다.');const data=JSON.parse(await file.text());const next=savePrivate(localStorage,data);selectMap(next,true)}catch(e){note('가져오지 못했습니다. 올바른 지도 JSON을 선택해 주세요.')}finally{$('file').value=''}};
$('clear').onclick=()=>{localStorage.removeItem(STORAGE_KEY);selectMap(publicMap,false)};
let drag=null;canvas.addEventListener('pointerdown',e=>{drag={x:e.clientX,y:e.clientY};try{canvas.setPointerCapture(e.pointerId)}catch{}});canvas.addEventListener('pointermove',e=>{if(!drag)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;yaw=Math.max(-1.05,Math.min(1.05,yaw+dx*.005));tilt=Math.max(-.7,Math.min(.7,tilt+dy*.005));drag={x:e.clientX,y:e.clientY};refreshView()});['pointerup','pointercancel','lostpointercapture'].forEach(e=>canvas.addEventListener(e,()=>drag=null));
canvas.addEventListener('wheel',e=>{e.preventDefault();scale(e.deltaY>0?.94:1.06)},{passive:false});new ResizeObserver(refreshView).observe(graph);
init3D();
try{const response=await fetch('../site-shelf.json',{cache:'no-cache'});if(!response.ok)throw Error();publicMap=normalizeMap(await response.json());const saved=readPrivate(localStorage);selectMap(saved||publicMap,!!saved);if(!renderer)note($('status').textContent+' / 2D 보기')}catch{note('사이트 지도 데이터를 불러오지 못했습니다. 새로고침해 주세요.')}

