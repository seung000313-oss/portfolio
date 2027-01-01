import {normalizeMap,readPrivate,savePrivate,safeUrl,radialLayout,STORAGE_KEY} from './site-map-data.mjs';
import * as THREE from '../world/lib/three.module.js';
import {categoryKind,colorFor,symbolFor,makeAtlasIcon,makeCore} from './site-map-models.js';
const $=id=>document.getElementById(id),graph=$('graph'),labels=$('labels'),canvas=$('canvas');
let publicMap,map,category=null,selected=null,rows=[],privateMode=false,renderer=null,scene=null,camera=null,group=null,yaw=0,tilt=-.08,zoom=1,nodes=[],width=1,height=1,renderPending=false,page=0,categoryView=true;
const PAGE_SIZE=8;
const note=t=>$('status').textContent=t;
function init3D(){
 try{renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'low-power'});renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.setClearColor(0,0);renderer.outputColorSpace=THREE.SRGBColorSpace;scene=new THREE.Scene();camera=new THREE.PerspectiveCamera(42,1,.1,50);camera.position.set(0,.35,9);camera.lookAt(0,0,0);group=new THREE.Group();scene.add(group);return true}
 catch{renderer=null;graph.classList.add('fallback');note('3D를 사용할 수 없어 2D 지도로 표시합니다.');return false}
}
function clearObjects(){if(!group)return;while(group.children.length){const o=group.children[0];group.remove(o);o.traverse(a=>{a.geometry?.dispose();a.material?.dispose()})}}
function buildNodes(list,isCategory){
 clearObjects();labels.replaceChildren();nodes=[];yaw=0;tilt=-.08;zoom=1;
 const positions=radialLayout(list.length,isCategory?3.15:3.04);
 if(group){
  const core=makeCore();group.add(core);
  for(const r of [2.12,3.15]){const ring=new THREE.Mesh(new THREE.TorusGeometry(r,.012,6,96),new THREE.MeshBasicMaterial({color:'#64cbdb',transparent:true,opacity:r===2.12?.16:.32}));ring.scale.y=.67;ring.position.z=-.32;group.add(ring)}
 }
 list.forEach((item,i)=>{
  const p=positions[i],k=categoryKind(isCategory?item.title:item.category),c=colorFor(k),button=document.createElement('button'),name=document.createElement('span'),meta=document.createElement('small');
  button.type='button';button.className='node'+(isCategory?' category':'');button.title=item.title;button.setAttribute('aria-label',item.title);button.setAttribute('aria-pressed','false');button.style.setProperty('--accent',c);button.dataset.symbol=symbolFor(k);name.className='node-name';name.textContent=item.title;meta.className='node-meta';meta.textContent=isCategory?item.count+'개':'';meta.hidden=!isCategory;button.append(name,meta);button.onclick=()=>isCategory?openCategory(item.id):choose(item.id);labels.append(button);
  let mesh=null;
  if(group){const line=new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0,0,-.25),new THREE.Vector3(p[0],p[1],p[2]-.25)]),new THREE.LineBasicMaterial({color:c,transparent:true,opacity:.44}));group.add(line);mesh=makeAtlasIcon(isCategory?item.title:item.category,isCategory,item.title);mesh.position.set(...p);group.add(mesh)}
  nodes.push({button,p,mesh,item});
 });refreshView()
}
function refreshView(){
 if(renderPending)return;renderPending=true;requestAnimationFrame(()=>{
  renderPending=false;const rect=graph.getBoundingClientRect();width=Math.max(1,rect.width);height=Math.max(1,rect.height);
  if(renderer){renderer.setSize(width,height,false);camera.aspect=width/height;camera.position.z=(camera.aspect<1.15?10.7/camera.aspect:8.1)/zoom;camera.lookAt(0,0,0);camera.updateProjectionMatrix();group.rotation.set(tilt,yaw,0);for(const n of nodes)if(n.mesh){const active=n.item.id===selected;n.mesh.scale.setScalar(active?1.1:1);n.mesh.traverse(o=>{if(o.isLineSegments&&o.material){o.material.opacity=active?.95:.68;o.material.color.set(active?'#d7fbff':'#70d7ea')}})}group.updateMatrixWorld(true);renderer.render(scene,camera)}
  for(const n of nodes){let x,y,z=0;if(renderer){const v=new THREE.Vector3(...n.p).applyMatrix4(group.matrixWorld).project(camera);x=(v.x*.5+.5)*width;y=(-v.y*.5+.5)*height;z=v.z}else{x=width/2+n.p[0]*Math.min(width/7,height/5)*zoom;y=height/2-n.p[1]*Math.min(width/7,height/5)*zoom}
   const half=Math.min(n.button.offsetWidth/2+2,width/2),top=n.button.offsetHeight*.38+2,bottom=n.button.offsetHeight*.62+2;n.button.style.left=Math.max(half,Math.min(width-half,x))+'px';n.button.style.top=Math.max(top,Math.min(height-bottom,y))+'px';n.button.style.zIndex=String(n.item.id===selected?400:Math.max(1,Math.round((1-z)*120)));n.button.setAttribute('aria-pressed',String(n.item.id===selected))
  }
 })
}
function categoryList(){return map.categories.map(c=>({id:c,title:c,count:map.projects.filter(x=>x.category===c).length}))}
function filtered(){const q=$('search').value.trim().toLowerCase();return map.projects.filter(p=>(q||!category||p.category===category)&&(!q||(p.title+' '+p.category).toLowerCase().includes(q)))}
function setPage(next){page=Math.max(0,Math.min(Math.ceil(rows.length/PAGE_SIZE)-1,next));const visible=rows.slice(page*PAGE_SIZE,(page+1)*PAGE_SIZE);buildNodes(visible,categoryView);$('pages').hidden=rows.length<=PAGE_SIZE;$('pageCount').textContent=(page+1)+' / '+Math.max(1,Math.ceil(rows.length/PAGE_SIZE));$('prev').disabled=page===0;$('next').disabled=(page+1)*PAGE_SIZE>=rows.length}
function entries(){
 const q=$('search').value.trim();categoryView=!q&&!category;rows=categoryView?categoryList():filtered();$('bread').textContent=q?'검색':category||'';$('home').disabled=categoryView;
 $('count').textContent=categoryView?map.projects.length+'개 사이트':rows.length+'개 사이트';
 setPage(0);$('graphHint').textContent=!rows.length?'검색 결과가 없습니다.':categoryView?'분류 아이콘을 선택하세요.':rows.length>PAGE_SIZE?'사이트를 선택하거나 다음 묶음을 보세요.':'사이트 선택 후 열기를 누르세요.';
}
function hideDetail(){selected=null;$('detail').hidden=true;$('launch').removeAttribute('href')}
function openCategory(id){category=id;$('search').value='';hideDetail();entries()}
function all(){category=null;$('search').value='';hideDetail();entries()}
function choose(id){
 const item=map.projects.find(x=>x.id===id);if(!item)return;selected=id;$('detail').hidden=false;$('detailTitle').textContent=item.title;$('summary').textContent=item.summary;$('access').textContent=item.access==='public'?'공개 사이트':'비공개 / 기존 로그인 필요';const href=safeUrl(item.url);$('launch').hidden=!href;$('unavailable').hidden=!!href;if(href)$('launch').href=href;else $('launch').removeAttribute('href');
 const i=rows.findIndex(x=>x.id===id);if(i>=0&&Math.floor(i/PAGE_SIZE)!==page)setPage(Math.floor(i/PAGE_SIZE));refreshView()
}
function selectMap(next,isPrivate){map=next;privateMode=isPrivate;$('source').href=map.source.url||publicMap?.source.url||'';$('clear').hidden=!privateMode;note(privateMode?'개인 지도 / 이 브라우저에만 저장됨'+(map.snapshotDateKst?' / '+map.snapshotDateKst:''):'공개용 프로젝트 지도 / 개인 주소는 가져오기 필요');all()}
function rotate(d){yaw=Math.max(-.72,Math.min(.72,yaw+d));refreshView()}
function scale(d){zoom=Math.max(.8,Math.min(1.18,zoom*d));refreshView()}
function toggle(id,panel,force){const b=$(id),p=$(panel);p.hidden=force===undefined?!p.hidden:!force;b.setAttribute('aria-expanded',String(!p.hidden))}
$('manage').onclick=()=>{toggle('viewToggle','viewControls',false);toggle('manage','managePanel')};$('viewToggle').onclick=()=>{toggle('manage','managePanel',false);toggle('viewToggle','viewControls')};
$('home').onclick=all;$('closeDetail').onclick=()=>{hideDetail();refreshView()};$('turnLeft').onclick=()=>rotate(-.18);$('turnRight').onclick=()=>rotate(.18);$('zoomOut').onclick=()=>scale(.9);$('zoomIn').onclick=()=>scale(1.1);$('reset').onclick=()=>{yaw=0;tilt=-.08;zoom=1;refreshView()};$('prev').onclick=()=>{hideDetail();setPage(page-1)};$('next').onclick=()=>{hideDetail();setPage(page+1)};
$('search').oninput=()=>{hideDetail();entries()};$('import').onclick=()=>$('file').click();
$('file').onchange=async()=>{const file=$('file').files?.[0];if(!file)return;try{if(file.size>1024*1024)throw Error('파일이 너무 큽니다.');const data=JSON.parse(await file.text());const next=savePrivate(localStorage,data);selectMap(next,true);toggle('manage','managePanel',false)}catch{note('가져오지 못했습니다. 올바른 지도 JSON을 선택해 주세요.')}finally{$('file').value=''}};
$('clear').onclick=()=>{localStorage.removeItem(STORAGE_KEY);selectMap(publicMap,false);toggle('manage','managePanel',false)};
let drag=null;canvas.addEventListener('pointerdown',e=>{drag={x:e.clientX,y:e.clientY};try{canvas.setPointerCapture(e.pointerId)}catch{}});canvas.addEventListener('pointermove',e=>{if(!drag)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;yaw=Math.max(-.72,Math.min(.72,yaw+dx*.004));tilt=Math.max(-.35,Math.min(.35,tilt+dy*.004));drag={x:e.clientX,y:e.clientY};refreshView()});['pointerup','pointercancel','lostpointercapture'].forEach(e=>canvas.addEventListener(e,()=>drag=null));canvas.addEventListener('wheel',e=>{e.preventDefault();scale(e.deltaY>0?.94:1.06)},{passive:false});new ResizeObserver(refreshView).observe(graph);
init3D();try{const response=await fetch('../site-shelf.json',{cache:'no-cache'});if(!response.ok)throw Error();publicMap=normalizeMap(await response.json());const saved=readPrivate(localStorage);selectMap(saved||publicMap,!!saved);if(!renderer)note($('status').textContent+' / 2D 보기')}catch{note('사이트 지도 데이터를 불러오지 못했습니다. 새로고침해 주세요.')}

