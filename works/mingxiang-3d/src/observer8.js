// A survey point is a position on the actual mesh, not a roof value from the 1 m nav texture.
// The functions above the UI boundary are also exercised on the built GLB by ref/pick-test.mjs.
function obsHit8(root,camera,screen,x,y){
 const r=new T.Raycaster(),targets=[];camera.updateMatrixWorld(true);
 r.setFromCamera(new T.Vector2(2*(x-screen.left)/screen.width-1,1-2*(y-screen.top)/screen.height),camera);
 r.near=camera.near;r.far=5400;
 const visit=o=>{
  if(o.isInstancedMesh||o.userData?.treeId!==undefined||o.userData?.outer7||/^Grove(?: LOD)?$/.test(o.name))return;
  if(o.isMesh&&!/照明|树木|绿带|树池|老树|栏杆|组合灯|花灌|旗杆|五星红旗/.test(o.name))targets.push(o);
  for(const item of o.children)visit(item);
 };
 visit(root);
 const hit=r.intersectObjects(targets,false)[0];if(!hit)return null;
 const zone=hit.object.userData.zone9;
 if(hit.object.userData.shell9&&config9[zone]&&!ready9.has(zone))return {upgrade:zone};
 const normal=hit.face.normal.clone().transformDirection(hit.object.matrixWorld);
 const p=hit.point,xx=p.x/.944+810,zz=p.z/.944+1000;
 if(xx<201||xx>1357||zz<201||zz>1717||p.y< -1||p.y>120)return null;
 if(Math.abs(normal.y)<.55||r.ray.direction.y>-.001)return {wall:true};
 const ground=levelAt(p),m=hit.object.material.name;
 const kind=m==='water'?'水面':m==='tile'?'屋顶':p.y-ground>3?'高台 / 屋顶':p.y-ground>.38?'平台':'地面';
 return {x:xx,z:zz,h:p.y,kind};
}
function validPoint8(p){return !!p&&[p.x,p.z,p.h,p.eye].every(Number.isFinite)&&p.x>=201&&p.x<=1357&&p.z>=201&&p.z<=1717&&p.h>=-1&&p.h<=120&&p.eye>=.5&&p.eye<=120}
// UI boundary
let picking8=null,chosen8=null,bookmarks8=[];
const siteStore8='mingxiang.v8.observers';
function pointText8(p){return p.kind+' · '+p.x.toFixed(1)+' / '+p.z.toFixed(1)}
function eyeLabel8(p){return p.name||('自选点 · '+p.kind)}
function updateChoice8(){
 const field=$('scPos');for(const o of [...field.options])if(o.value.startsWith('fav:')||o.value==='chosen')o.remove();
 if(chosen8)field.add(new Option(eyeLabel8(chosen8),'chosen'));
 bookmarks8.forEach((p,i)=>field.add(new Option('★ '+eyeLabel8(p),'fav:'+i)));
 if(chosen8)field.value='chosen';
}
function setObserver8(){
 cam.position.copy(loc(chosen8.x,chosen8.z,chosen8.h+chosen8.eye));
 $('obsEye').value=String(chosen8.eye);$('obsRead').textContent=pointText8(chosen8);$('scWhere').textContent=eyeLabel8(chosen8);if(viewSky&&skyClock)skyTime(skyClock,skyPlaying);changed=shadowReq=true;
}
function syncEye8(src){
 const v=Number(src.value);if(!Number.isFinite(v)||src.value==='')return 1.65;
 return Math.min(120,Math.max(.5,Math.round(v*100)/100));
}
function obsPaint8(){
 if(!picking8)return;
 const info=picking8.point,mark=$('obsPin');if(!info){mark.hidden=true;return}
 const q=loc(info.x,info.z,info.h).project(cam);mark.hidden=q.z< -1||q.z>1||Math.abs(q.x)>1||Math.abs(q.y)>1;
 mark.style.left=((q.x+1)*50)+'%';mark.style.top=((1-q.y)*50)+'%';
}
function obsChoose8(x,y){
 if(!picking8)return;
 const hold=cam.position.clone(),aim=cam.quaternion.clone(),session=picking8;
 const retry=()=>{if(picking8!==session)return;
  if(hold.distanceTo(cam.position)>.35||aim.angleTo(cam.quaternion)>.004){$('pickRead').textContent='视角已移动，请重新点选。';return}obsChoose8(x,y)};
 const h=obsHit8(land,cam,stage.getBoundingClientRect(),x,y);
 if(ask9(['ground','nav',...(h?.upgrade?[h.upgrade]:[])],'正在准备精确选点',retry))return;
 if(!h||h.wall){$('pickRead').textContent=h?.wall?'这是侧墙，请点屋顶或地面。':'请在校园范围内点选模型表面。';picking8.point=null;$('pickDay').disabled=$('pickGo').disabled=true;obsPaint8();return}
 picking8.point=h;$('pickDay').disabled=$('pickGo').disabled=false;
 $('pickRead').textContent=pointText8(h)+' · 模型标高 '+h.h.toFixed(2)+' m';obsPaint8();changed=true;
}
function startPick8(){
 if(picking8||!land)return;if(proofEditor.open()){toast('请先关闭地名校对面板。');return}
 if(!$('dialog').hidden)return;
 const restoreSky=viewSky?{sel:selLoc,yaw:skyYaw,pit:skyPit,zoom:skyFov,track:skyTarget,fold:$('scPanel').hidden}:null;
 if(viewSky)skyToggle(false);
 cancel();$('places').hidden=$('levels').hidden=true;$('quality').setAttribute('aria-expanded','false');
 picking8={restoreSky,point:null,initial:{p:cam.position.clone(),r:cam.quaternion.clone(),t:ctrl.target.clone(),walk},fingers:new Set(),dragged:false};
 if(walk)mode(false);ctrl.enabled=true;keys={};stage.style.cursor='crosshair';document.body.classList.add('choosing8');
 $('pick8').hidden=false;$('pickDay').disabled=$('pickGo').disabled=true;$('pickEye').value=String(chosen8?.eye||1.65);$('pickName').value='';$('pickRemember').checked=false;
 $('pickRead').textContent='单击地面、平台或屋顶，可多次改点。';$('obsPin').hidden=true;changed=true;
}
function planPick8(){if(!picking8)return;ctrl.enableDamping=false;ctrl.update();ctrl.enableDamping=true;
 const height=Math.min(4050,Math.max(2160,1460/cam.aspect));cam.position.copy(loc(790,996,height));ctrl.target.copy(loc(790,990,9));ctrl.update();changed=true;}
function finishPick8(apply,dayOnly=false){
 const data=picking8;if(!data||apply&&!data.point)return;
 if(!apply)abortRequest9();
 if(apply&&ask9(['sky','nav'],'正在准备观测数据',()=>{if(picking8===data)finishPick8(apply,dayOnly)}))return;
 let pin=null,saveFail=false;
 if(apply){
  pin={...data.point,eye:syncEye8($('pickEye')),name:$('pickName').value.trim().slice(0,16)};if(!validPoint8(pin))return;
  chosen8=pin;
  if($('pickRemember').checked){
   if(!pin.name)pin.name='观测点 '+Math.round(pin.x)+' / '+Math.round(pin.z);
   bookmarks8=[pin,...bookmarks8.filter(q=>q.name!==pin.name)].slice(0,12);
   try{localStorage.setItem(siteStore8,JSON.stringify(bookmarks8))}catch{saveFail=true}
  }
  updateChoice8();
 }
 picking8=null;document.body.classList.remove('choosing8');$('pick8').hidden=$('obsPin').hidden=true;
 const old=data.initial;ctrl.enableDamping=false;ctrl.update();ctrl.enableDamping=true;cam.position.copy(old.p);cam.quaternion.copy(old.r);ctrl.target.copy(old.t);
 if(old.walk)mode(true);stage.style.cursor=walk?'grab':'';changed=shadowReq=true;
 const back=data.restoreSky;
 if(apply||back){
  skyToggle(true);skyFrom(apply?'chosen':back.sel);
  if(dayOnly){freeSky();skyTime(nightOf(skyClock)-7*3600000);skyPit=3*deg;skyFov=70}
  else if(apply&&!back&&planet.altSun> -6)skyTime(nightOf(skyClock));
  if(back&&!dayOnly){skyYaw=back.yaw;skyPit=back.pit;skyFov=back.zoom;$('scPanel').hidden=back.fold;$('scFold').setAttribute('aria-expanded',String(!back.fold));if(back.track){$('scAim').value=back.track;aimAt(back.track,false)}}
  if(saveFail)toast('浏览器未允许持久化，本次会话仍可使用该点。');
 }
}
function observerUI8(){
 try{const arr=JSON.parse(localStorage.getItem(siteStore8)||'[]');if(Array.isArray(arr))bookmarks8=arr.filter(p=>validPoint8(p)&&typeof p.name==='string'&&typeof p.kind==='string').slice(0,12)}catch{}
 updateChoice8();$('pickStart').onclick=$('scPick').onclick=startPick8;$('pickPlan').onclick=planPick8;
 $('pickCancel').onclick=()=>finishPick8(false);$('pickGo').onclick=()=>finishPick8(true);$('pickDay').onclick=()=>finishPick8(true,true);
 $('pickCenter').onclick=()=>obsChoose8(innerWidth*.5,innerHeight*.5);
 $('obsEye').onchange=e=>{if(!chosen8)return;chosen8={...chosen8,eye:syncEye8(e.target)};if(selLoc.startsWith('fav:')){selLoc='chosen';updateChoice8()}setObserver8()};
 $('pickEye').onchange=e=>e.target.value=String(syncEye8(e.target));
 stage.addEventListener('pointerdown',e=>{const s=picking8;if(!s)return;s.fingers.add(e.pointerId);s.dragged=s.fingers.size!==1||e.button!==0;s.down=[e.clientX,e.clientY]},true);
 stage.addEventListener('pointermove',e=>{const s=picking8;if(s?.down&&Math.hypot(e.clientX-s.down[0],e.clientY-s.down[1])>4)s.dragged=true},true);
 for(const type of ['pointerup','pointercancel'])stage.addEventListener(type,e=>{const s=picking8;if(!s||!s.fingers.delete(e.pointerId))return;if(!s.dragged&&type==='pointerup'&&!s.fingers.size)obsChoose8(e.clientX,e.clientY);s.dragged=true},true);
}
