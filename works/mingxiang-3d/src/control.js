// Roof raster and terrain sampled from the final geometry, not from the planning diagram.
let nav;
const stride=1160,npx=1160*1520;
const stepTable=STEP_PROFILE_DATA;
let navHeights,seq=null,category='全部',categoryMap='全部',namedView=true;
function axisHeight(z){if(z<1070)return 13.66;if(z>=1085.67&&z<1109)return 8.22;if(z>=1115.22)return 6.3;for(let [a,b,h] of stepTable)if(z>=a&&z<b)return h;return z>=1109?6.30:8.22}
function undergroundAt(p){
 const X=p.x/.944+810,Z=p.z/.944+1000;
 for(let i=0;i<2;i++){
  const [name,x,a,b,c,d,N,S,H]=gradeControl.passages[i];
  if(Math.abs(X-x)>4.42||Z<a||Z>d)continue;
  let g=H,open=Z<b||Z>c;
  if(open){let u=Z<b?Z-a:d-Z;let vals=gradeControl.profiles[i][Z<b?0:1];let k=vals.findIndex(el=>el[0]>=u);if(k<1)g=vals[k===0?0:vals.length-1][1];else{let [l,v]=vals[k-1],[r,w]=vals[k];g=v+(w-v)*(u-l)/(r-l)}}
  return {i,open,g,h:H,x,z:Z,roof:open?(Z<b?N:S)+3.26:H+3.41};
 }return null;
}
function walkGround(p){let u=undergroundAt(p);return u&&(u.open||p.y<u.h+3.66)?u.g:levelAt(p)}
function levelAt(p){
 const x=p.x/.944+610,z=p.z/.944+800,X=Math.floor(x),Z=Math.floor(z);
 if(X<1||X>=1158||Z<1||Z>=1518)return 0;
 const i=Z*stride+X,r=x-X,s=z-Z;
 if(Math.abs(x-610)<20.4&&z>=866.4&&z<=922)return axisHeight(z+200);
 return ((navHeights[i]*(1-r)+navHeights[i+1]*r)*(1-s)+(navHeights[i+stride]*(1-r)+navHeights[i+stride+1]*r)*s)/100;
}
function relative([x,z,h]){const p=loc(x,z,h);p.y+=levelAt(p);return p}
function limitAt(p,followWalls=true){
 const x=p.x/.944+610,z=p.z/.944+800,X=Math.floor(x),Z=Math.floor(z);
 if(X<1||X>=1158||Z<1||Z>=1518)return 1.69;
 const ground=walkGround(p)+1.69;
 if(followWalls&&walk){let u=undergroundAt(p);if(u&&p.y<u.roof-.02)return u.g+1.69;}
 if(followWalls&&Math.abs(x-773.5)<1.14&&z>504.4&&z<519.6&&p.y>20&&p.y<31.4)return 32.15;
 const roof=followWalls?nav[Math.round(z)*stride+Math.round(x)]/2:0;return Math.max(ground,roof+1.16);
}
function endSteps(){if(!seq)return;$('passTour').classList.remove('play');$('routeLine').textContent='南门长阶　 →　 东西平台　 →　 南广场';seq=null;ctrl.enabled=!walk;$('levelsHUD').hidden=true;$('stair').classList.remove('play');$('stair').lastElementChild.textContent='走南阶';document.body.classList.remove('steps');changed=true}
function startSteps(){
 if(!seq&&ask9(['library','nav','ground'],'正在准备南阶',startSteps))return;
 proofEditor.endPick();
 if(seq){endSteps();go(libraryView);return}
 cancel();if(walk)mode(false);$('places').hidden=true;qualityMenuOff();ctrl.enabled=false;seq={start:performance.now(),dur:23400};$('levelsHUD').hidden=false;$('stair').lastElementChild.textContent='退出';$('stair').classList.add('play');document.body.classList.add('steps');
}
function qualityMenuOff(){$('levels').hidden=true;$('quality').setAttribute('aria-expanded','false')}
let nextPass=0,lastExit=-1;
function startPass(){
 if(!seq&&ask9(['tunnels','nav','ground'],'正在准备地道',startPass))return;
 if(seq){endSteps();go(firstReview);return}
 proofEditor.endPick();cancel();if(walk)mode(false);$('places').hidden=true;qualityMenuOff();ctrl.enabled=false;
 const chosen=proofEditor.source(id)?.[0]||'';let n=lastExit===id?nextPass:chosen.includes('地下通道东线')?1:chosen.includes('地下通道西线')?0:nextPass;nextPass=1-n;lastExit=byPass[n];
 seq={start:performance.now(),dur:23900,pass:n};$('levelsHUD').hidden=false;$('passTour').classList.add('play');$('routeLine').textContent='南区入口  →  文津街下方  →  新北区（剖面示意）';document.body.classList.add('steps');
}
function stepFrame(now){
 if(seq.pass!==undefined){
  let n=seq.pass,k=clamp((now-seq.start)/seq.dur,0,1);const [title,x,a,b,c,d,nn,ss,h,stairs]=gradeControl.passages[n];let z=d+4-(d-a+8)*k;
  let g=t=>t>d?ss:t<a?nn:undergroundAt(loc(x,t,h+1.6)).g;
  let y=g(z),eye=y+1.64,lateral=stairs?1.59:.96;cam.position.copy(loc(x+lateral,z,eye));ctrl.target.copy(loc(x+lateral,z-5.1,g(z-5.1)+1.42));cam.lookAt(ctrl.target);
  $('stageName').textContent=title+' · '+(z>c?'南口下行':z<b?'北口上行':'文津街下方');$('delta').textContent='穿地道 '+Math.round(k*100)+'%';$('scaleFill').style.width=(k*100)+'%';changed=true;
  if(k===1){endSteps();go(byPass[n])}return;
 }
 let k=clamp((now-seq.start)/seq.dur,0,1),z=1068.0+k*56.56;
 const y=axisHeight(z);let sm=0;for(let m=-4;m<=4;m++)sm+=axisHeight(z+m*.08)/9;
 // Ease the look direction instead of pointing straight down at each tread.
 const span=10.7;let ahead=0;for(let b=-6;b<=6;b++)ahead+=axisHeight(z+span+b*.55)/13;
 const gaze=sm+1.69-clamp(1.53+(sm-ahead)*.44,1.48,3.28);
 cam.position.copy(loc(810,z,sm+1.689));ctrl.target.copy(loc(810+1.55*Math.sin(k*2*Math.PI),z+span,gaze));cam.lookAt(ctrl.target);
 $('stageName').textContent=z<1070?'图书馆南门':z<1085.67?'上段长阶':z<1109?'东西联络平台':z<1115.22?'下层台阶':'南广场';
 $('delta').textContent='相对广场约 +'+(y-6.30).toFixed(2)+' m';$('scaleFill').style.width=(k*100)+'%';changed=true;
 if(k===1){endSteps();go(libraryView)}
}
const byPass=[byTitle('地下通道西线 · 北口'),byTitle('地下通道东线 · 北口')];
function travel(step){
 const count=Math.max(1,Math.ceil(step.length()/.4)),v=step.clone().divideScalar(count),p=cam.position,q=new V();
 for(let i=0;i<count;i++){
  const g0=limitAt(p,false);if(v.y){let u=undergroundAt(p);let ceiling=(u&&p.y<u.roof)?u.roof-.25:Infinity;p.y=Math.min(ceiling,Math.max(p.y+v.y,limitAt(p)))}
  for(const axis of ['x','z'])if(v[axis]){q.copy(p);q[axis]+=v[axis];const ua=undergroundAt(p),ub=undergroundAt(q);if(ua&&p.y<ua.roof&&(!ub&&q.z/.944+1000>gradeControl.passages[ua.i][2]&&q.z/.944+1000<gradeControl.passages[ua.i][5]||ub&&p.y>ub.roof-.18))continue;const ground=limitAt(q,false),obstacle=limitAt(q);if(p.y<=g0+.36&&Math.abs(ground-g0)>.62)continue;if(obstacle>Math.max(p.y+.44,ground+.09))continue; q.y=Math.max(p.y,obstacle);p.copy(q)}
  if(!v.y&&p.y<=g0+.38&&g0-limitAt(p)<.65)p.y=limitAt(p);
 }
 changed=true;
}
const labels=[],route=[...new Set([...revisionViews,parkSpot,hallStreet,byTitle('明向大讲堂'),flagSpot,flagAxis,byTitle('科技楼'),byTitle('西门'),byTitle('明向庙'),byTitle('大同坊'),libraryView,1])].filter(i=>i>=0);
function go(i,now=false,viaTour=false){if(!viaTour&&request9)abortRequest9();namedView=true;proofEditor.endPick();endSteps();if(!viaTour)stopTour();if(document.activeElement===$('search'))$('search').blur();if(walk)mode(false);$('places').hidden=true;id=(i+sites.length)%sites.length;const site=sites[id];let p=relative(site[2]),t=relative(site[3]);if(id===plan){t.y=8.4}if(site[5]&&id!==plan&&!viaTour){categoryMap=entryType(site);if(!now)enableTags(categoryMap)}else categoryMap='全部';
 if(id===1&&cam.aspect<1.36){let v=p.clone().sub(t),r=clamp(1.34/cam.aspect,.97,1.98);v.x*=cam.aspect/1.36;v.z*=Math.sqrt(r);v.y*=Math.pow(r,.69);p.copy(t).add(v)}else if(id===plan){p.y=Math.max(1810,1180/cam.aspect*.64/Math.tan(cam.fov*pi/360))}else if(cam.aspect<1.1&&!revisionViews.includes(id)&&!['大同坊','明向湖','明向庙','西北斜桥','学生活动中心'].includes(site[0])){p.sub(t).multiplyScalar(Math.min(1.62,(1.19/cam.aspect)**.4)).add(t)}
 $('name').textContent=site[0];$('desc').textContent=site[1];$('eyebrow').textContent=String(id+1).padStart(2,'0')+'　/　'+site[4];$('plan').classList.toggle('on',id===plan);$('home').classList.toggle('on',id===1);
 for(const b of $('list').children)b.classList.toggle('on',+b.dataset.site===id);
 fly(p,t,now);nextTime=performance.now()+8100;
}
function fly(p,t,now){const d=p.distanceTo(cam.position);ctrl.enableDamping=false;ctrl.update();ctrl.enableDamping=true;flying=null;p.y=Math.max(p.y,limitAt(p));
 if(!now){flying={start:performance.now(),time:Math.min(2900,1080+1.36*d),from:cam.position.clone(),target:ctrl.target.clone(),p,t,h:Math.min(240,d*.32)}}else{cam.position.copy(p);ctrl.target.copy(t);ctrl.update()}changed=true}
function stopTour(){tour=false;icon('tour','tour','游览')}
function cancel(){endSteps();if(tour)stopTour();flying=null;changed=true}
function mode(value){if(value&&ask9(['nav','ground'],'正在准备漫游',()=>mode(true)))return;walk=value;keys={};ctrl.enabled=!walk;document.body.classList.toggle('fp',walk);$('switchMode').classList.toggle('on',walk);icon('switchMode',walk?'home':'switchMode',walk?'退出':'漫游');
 if(walk){cam.position.y=Math.max(cam.position.y,limitAt(cam.position));let dir=cam.getWorldDirection(new V());yaw=Math.atan2(dir.x,-dir.z);pitch=clamp(Math.asin(dir.y),-.77,.77);stage.style.cursor='grab';toast('拖动转头　WASD 移动　Q / E 升降　Esc 退出',4000)}
 else {let dir=cam.getWorldDirection(new V());let dist=clamp(cam.position.y/Math.max(.15,-dir.y),8,1300);ctrl.target.copy(cam.position).addScaledVector(dir,dist);ctrl.target.y=clamp(ctrl.target.y,0,Math.max(0,cam.position.y-1.25));ctrl.update();stage.style.cursor=''}
 $('tips').textContent=walk?'拖动转头　·　WASD 移动　·　Q / E 升降　·　Shift 加速　·　Esc 退出':'左键旋转　·　右键平移　·　滚轮缩放　·　双击前往';changed=true}
function place(p){namedView=false;cancel();p.y=levelAt(p);if(walk){cam.position.x=p.x;cam.position.z=p.z;cam.position.y=Math.max(cam.position.y,limitAt(cam.position))}else{let d=cam.position.clone().sub(ctrl.target).normalize();d.y=Math.max(.75,d.y);fly(p.clone().add(d.normalize().multiplyScalar(227)),p)}$('name').textContent='自由视角';$('desc').textContent='点击「地点」选择下一站。';$('eyebrow').textContent='EXPLORE　/　自由浏览';changed=true}
const types=['全部','地形','教学楼','学院','宿舍','餐厅','生活','地标','单体','自建'];
function entryType(s){return s[6]||'地标'}
function enableTags(mode){categoryMap=mode;$('tags').hidden=false;$('label').classList.add('on');changed=true}
function search(){
 const n=$('search').value.trim().toLowerCase().replace(/\s/g,'');let matched=[];
 for(let i=0;i<sites.length;i++){
  const site=sites[i],typ=entryType(site);if(category!=='全部'&&typ!==category)continue;
  const original=proofEditor.source(i);let hay=[site[0],site[7]||'',site[8]||'',typ,site[4],original?.[0],original?.[8]].join(' ').toLowerCase().replace(/\s/g,'');
  if(n){const num=n.match(/^(?:明泽苑|宿舍|北区|新北区|公寓)?(\d{1,2})(?:号|号楼|楼|号宿舍|号公寓)?$/);if(num){const dorm=typ==='宿舍'&&[site[0],original?.[0]].some(s=>Number(s?.match(/\d+/)?.[0])===Number(num[1]));if(!dorm&&site[0].toLowerCase().replace(/\s/g,'')!==n&&!((!original||site[0]!==original[0])&&hay.includes(n)))continue}else if(!hay.includes(n))continue}
  matched.push(i)
 }
 $('filters').replaceChildren();for(let k of types){let f=document.createElement('button');f.textContent=k;f.classList.toggle('on',category===k);f.onclick=()=>{category=k;$('search').value='';enableTags(k);search()};$('filters').appendChild(f)}
 if(n)matched.sort((a,b)=>Number(sites[b][0].toLowerCase().replace(/\s/g,'')===n)-Number(sites[a][0].toLowerCase().replace(/\s/g,'')===n));
 $('list').replaceChildren();if(!n&&category==='全部'){let picks=[...new Set([...revisionViews,libraryView,parkSpot,hallStreet,flagSpot,flagAxis].filter(i=>i>=0))];matched=[...picks,...matched.filter(x=>!picks.includes(x))]}
 for(let i of matched){let site=sites[i],b=document.createElement('button');b.dataset.site=i;for(const [tag,value] of [['i',String(i+1).padStart(2,'0')],['span',site[0]],['small',site[9]==='位置推定'?'位置推定':entryType(site)]]){const el=document.createElement(tag);el.textContent=value;b.appendChild(el)}b.onclick=()=>{if(proofEditor.choose(i))return;enableTags(category==='全部'?entryType(site):category);go(i);categoryMap=entryType(site);changed=true};b.classList.toggle('on',proofEditor.active()===i);$('list').appendChild(b)}
 if(!matched.length)$('list').textContent='未找到该地点。试试楼名或宿舍号。';$('list').scrollTop=0
}
function hideUi(){proofEditor.endPick();let v=$('interact').hidden=!$('interact').hidden;$('viewOnly').hidden=!v;if(v){setTimeout(()=>{if($('interact').hidden)$('viewOnly').hidden=true},1900)}changed=true}
function buildLabels(){
 labels.length=0;$('tags').replaceChildren();
 sites.forEach((site,i)=>{
  if(!site[5])return;
  const b=document.createElement('button'),caption=document.createElement('span');
  caption.textContent=site[8]||site[0];b.appendChild(caption);b.className='poi';b.dataset.cat=entryType(site);b.title=site[0];
  b.onclick=()=>{if(!proofEditor.choose(i))go(i)};$('tags').appendChild(b);
  const width=[...caption.textContent].reduce((a,c)=>a+(c.charCodeAt(0)>255?12.5:7.5),22);
  labels.push({b,p:relative(site[5]),i,typ:entryType(site),width});
 });
}
function ui(){
 proofEditor.init();skyUI();observerUI8();$('passTour').onclick=startPass;
 $('stair').onclick=startSteps;$('search').oninput=()=>{if($('search').value.trim())category='全部';search()};$('search').onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)$('list').firstElementChild?.click();if(e.key==='Escape'){$('places').hidden=true;$('search').blur()}};
 $('menu').onclick=()=>{if(seq){endSteps();go(libraryView)}stopTour();category='全部';$('places').hidden=!$('places').hidden;if(!$('places').hidden){$('search').value='';search();$('search').focus()}};window.addEventListener('pointerdown',e=>{if(!e.target.closest('.brand'))$('places').hidden=true});
 $('label').onclick=()=>{categoryMap='全部';$('tags').hidden=!$('tags').hidden;$('label').classList.toggle('on',!$('tags').hidden);changed=true};
 $('day').onclick=()=>{if(mapTime8!==null){mapTime8=null;dusk=false;$('day').title='切换晴天和黄昏';lamps.material.opacity=.94}else dusk=!dusk;lighting()};function qualityMenu(open){$('levels').hidden=!open;$('quality').setAttribute('aria-expanded',String(open))}
 $('quality').onclick=()=>qualityMenu($('levels').hidden);
 for(const b of document.querySelectorAll('[data-quality]'))b.onclick=()=>{qualityMenu(false);chooseQuality(b.dataset.quality,$('dialog').hidden)};
 window.addEventListener('pointerdown',e=>{if(!e.target.closest('.qualityWrap'))qualityMenu(false)});
 window.addEventListener('hashchange',()=>chooseQuality(requestedQuality()));
 document.addEventListener('visibilitychange',()=>measureMotion(0,false));
 $('next').onclick=()=>go(id+1);$('prev').onclick=()=>go(id-1);$('home').onclick=()=>go(1);$('plan').onclick=()=>go(plan);$('tour').onclick=()=>{if(tour)return stopTour();tour=true;tourNum=0;icon('tour','pause','暂停');go(route[0],false,true)};
 $('switchMode').onclick=()=>{cancel();mode(!walk)};$('hide').onclick=hideUi;$('viewOnly').onclick=hideUi;
 $('help').onclick=()=>{cancel();keys={};qualityMenu(false);$('dialog').hidden=false;diagnostics()};$('close').onclick=()=>{$('dialog').hidden=true};$('dialog').onclick=e=>{if(e.target===$('dialog'))$('dialog').hidden=true};
 $('full').onclick=async()=>{try{if(!document.fullscreenElement)await document.documentElement.requestFullscreen();else await document.exitFullscreen()}catch{toast('当前窗口不支持全屏，可用浏览器打开后按 F11')}};
 $('shot').onclick=()=>{renderView(false);stage.toBlob(b=>{if(!b)return toast('未能保存图片');let a=document.createElement('a');a.href=URL.createObjectURL(b);a.download='太原理工大学-明向校区-'+(viewSky?'星空-'+clockParts(skyClock).slice(0,16).replace(':',''): $('name').textContent)+'.png';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),4000)})};
 $('map').onclick=e=>{let r=$('map').getBoundingClientRect(),x=(e.clientX-r.left)/r.width,y=(e.clientY-r.top)/r.height;place(loc(190+x*1176.5625,213.125+y*1525))};
 let sz=innerWidth<620?2:0;function mapSize(){$('mapDock').className=['','big','mini'][sz]};mapSize();$('zoomMap').onclick=()=>{sz=(sz+1)%3;mapSize()};
 $('north').onclick=()=>{cancel();if(walk){yaw=0;return}let d=cam.position.distanceTo(ctrl.target);fly(ctrl.target.clone().add(new V(0,d*.72,d*.694)),ctrl.target.clone())};
 stage.addEventListener('dblclick',e=>{if(picking8||viewSky||walk||seq||proofEditor.blocksJump())return;const ray=new T.Raycaster();ray.setFromCamera({x:e.clientX/innerWidth*2-1,y:1-e.clientY/innerHeight*2},cam);let p=ray.ray.intersectPlane(new T.Plane(new V(0,1,0),-8),new V());if(p)for(let j=0;j<4;j++){let h=levelAt(p);let u=ray.ray.intersectPlane(new T.Plane(new V(0,1,0),-h),new V());if(u)p=u;}if(p&&Math.abs(p.x)<675&&Math.abs(p.z)<820)place(p)});
 stage.addEventListener('pointerdown',e=>{if(viewSky)return;cancel();if(walk){stage.setPointerCapture(e.pointerId);down=[e.clientX,e.clientY]}});
 stage.addEventListener('pointermove',e=>{if(!viewSky&&walk&&down){yaw+=(e.clientX-down[0])*.0036;pitch=clamp(pitch-(e.clientY-down[1])*.0036,-1.5,1.5);down=[e.clientX,e.clientY];changed=true}});
 for(let type of ['pointerup','pointercancel'])stage.addEventListener(type,()=>down=null);
 stage.addEventListener('wheel',e=>{if(viewSky)return;cancel();if(walk){travel(cam.getWorldDirection(new V()).multiplyScalar(-Math.sign(e.deltaY)*Math.max(1.5,cam.position.y*.08)));e.preventDefault()}},{passive:false});
 for(let b of document.querySelectorAll('[data-key]')){b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);keys[b.dataset.key]=1};b.onpointercancel=b.onpointerup=()=>{delete keys[b.dataset.key]}}
 window.addEventListener('keydown',e=>{if(!$('quick9').hidden||e.isComposing||e.altKey||e.ctrlKey||e.metaKey)return;
 if(e.code==='Escape'&&request9){abortRequest9();return}
 if(picking8){if(e.code==='Escape')finishPick8(false);else if(e.code==='Enter'&&!e.target.matches('button,input')){e.preventDefault();if(picking8.point)finishPick8(true);else obsChoose8(innerWidth*.5,innerHeight*.5)}return}
 if(viewSky){
  if(e.code==='Escape'||(e.code==='KeyK'&&!e.repeat)){if($('interact').hidden)hideUi();skyToggle(false);return}
  if(e.target.matches('input,textarea,select'))return;
  if(e.code==='Tab'){e.preventDefault();if(!e.repeat)hideUi();return}
  if(e.code==='Space'&&!e.target.matches('button')){e.preventDefault();if(!e.repeat)$('scPlay').click();return}
  if(e.code.startsWith('Arrow')){e.preventDefault();freeSky();const delta=3*deg;skyYaw+=(e.code==='ArrowRight'?1:e.code==='ArrowLeft'?-1:0)*delta;skyPit=clamp(skyPit+(e.code==='ArrowUp'?1:e.code==='ArrowDown'?-1:0)*delta,-1.51,1.5706);changed=true}
  return;
 }
 if(e.target.matches('input,textarea,select,[contenteditable]')){if(e.code==='Escape'&&e.target.closest('#proof'))e.target.blur();return}
 if(e.code==='Tab'&&e.target.closest('#proof'))return;
 if(e.code==='Escape'){if(seq){endSteps();go(libraryView);return}if(!$('levels').hidden)qualityMenu(false);else if(!$('dialog').hidden)$('dialog').hidden=true;else if(!$('places').hidden)$('places').hidden=true;else if($('interact').hidden)hideUi();else if(proofEditor.escape())return;else if(walk)mode(false);else cancel();return}
 if(!$('dialog').hidden)return;if(e.code==='Tab'){e.preventDefault();if(!e.repeat)hideUi();return}if(e.repeat||$('interact').hidden)return;
 const sel={KeyP:'pickStart',KeyK:'skyOpen',KeyU:'passTour',KeyT:'stair',KeyH:'home',KeyF:'switchMode',KeyL:'label',ArrowRight:'next',ArrowLeft:'prev'}[e.code];if(sel)$(sel).click();else if(/^Key[WASDQE]$/.test(e.code)){if(!walk){cancel();mode(true)}keys[e.code]=1}else if(e.code.startsWith('Shift'))keys[e.code]=1;
 });window.addEventListener('keyup',e=>delete keys[e.code]);window.addEventListener('blur',()=>{keys={};down=null});window.addEventListener('resize',resize);
}
function hiddenBehind(p){
 const c=cam.position,du=(c.x-p.x)/.944,dv=(c.z-p.z)/.944,d=Math.hypot(du,dv);
 if(d<6||c.y>1150)return false;
 const n=Math.min(220,Math.ceil(d/2.25));
 for(let j=1;j<n;j++){
  let k=j/n;if(d*k<4.5)continue;const y=p.y+(c.y-p.y)*k;if(y>96)continue;
  let x=Math.round(p.x/.944+610+du*k),z=Math.round(p.z/.944+800+dv*k);
  if(x>=0&&x<1160&&z>=0&&z<1520&&nav[z*stride+x]*.5>y+1.1)return true;
 }return false;
}
function overlays(){
 if(picking8){obsPaint8();return}
 if(viewSky||$('interact').hidden)return;
 let d=cam.getWorldDirection(new V()),t=walk?cam.position:ctrl.target;let v1=(t.x/.944+620)/1176.56,v2=(t.z/.944+786.875)/1525;
 $('finder').style.left=100*clamp(v1,.01,.99)+'%';$('finder').style.top=100*clamp(v2,.01,.99)+'%';$('alt').textContent='≈ '+Math.max(0,Math.round(cam.position.y-walkGround(cam.position)))+' m';$('north').style.transform='rotate('+-Math.atan2(d.x,-d.z)+'rad)';
 proofEditor.project();if($('tags').hidden||seq)return;
 const active=proofEditor.active(),editing=proofEditor.open(),panel=editing?$('proof').getBoundingClientRect():null;
 const placed=[],queue=[];for(let o of labels){let {b,p,i,typ}=o,width=Math.min(o.width,265,innerWidth*.65);let q=p.clone().project(cam),x=(q.x+1)*innerWidth/2,y=(1-q.y)*innerHeight/2-16;
  const behindPanel=panel&&x-width/2<panel.right+4&&y>panel.top-6&&y<panel.bottom+34;
  b.classList.toggle('active',i===active);if(cam.position.y<50&&i!==active&&p.distanceTo(cam.position)>Math.max(242,cam.position.y*9)||typ==='单体'&&!editing&&categoryMap!=='单体'&&sites[i][0]===proofEditor.source(i)?.[0]||q.z>1||q.z<-1||i!==active&&hiddenBehind(p)||behindPanel||x<width/2+3||y<107||x>innerWidth-width/2-3||y>innerHeight-88||!editing&&x<415&&y>innerHeight-203||(!editing||innerWidth>580)&&x>innerWidth-195&&y>innerHeight-292||categoryMap!=='全部'&&typ!==categoryMap&&active!==i){b.hidden=true;continue}
  if((active===flagSpot&&i===flagAxis)||(active===flagAxis&&i===flagSpot)){b.hidden=true;continue}
  let priority=(i===active?1e8:0)+(typ==='自建'?1000:0)+(categoryMap===typ?1e6:0)+(['学院','教学楼','餐厅','生活'].includes(typ)?460:0)-(p.distanceTo(cam.position));queue.push({x,y,width,b,priority})
 }
 for(let {x,y,b,width} of queue.sort((a,b)=>b.priority-a.priority)){
  const clash=placed.some(k=>Math.abs(k.x-x)<(k.width+width)/2+7&&Math.abs(k.y-y)<45);
  b.hidden=clash;if(!clash){b.style.left=x+'px';b.style.top=y+'px';placed.push({x,y,width})}
 }
}
const drawnPosition=new V(),drawnRotation=new T.Quaternion();
let last=performance.now(),first=true,motion=false,settleAt=0;
function frame(now){let dt=Math.min(.06,(now-last)/1000);last=now;
 if(tour&&now>nextTime){tourNum++;if(tourNum>=route.length)stopTour();else go(route[tourNum],false,true)}
 if(viewSky){watchFrame(now)}else if(seq){stepFrame(now)}else if(walk){let x=(keys.KeyD||0)-(keys.KeyA||0),z=(keys.KeyW||0)-(keys.KeyS||0),y=(keys.KeyE||0)-(keys.KeyQ||0);let speed=dt*(keys.ShiftLeft||keys.ShiftRight?4.4:1)*clamp((cam.position.y-levelAt(cam.position))*.34,4.5,97);
 if(x||y||z){travel(new V(x*Math.cos(yaw)+z*Math.sin(yaw),y,x*Math.sin(yaw)-z*Math.cos(yaw)).normalize().multiplyScalar(speed));changed=true}
 cam.position.clamp(new V(-850,1.68,-910),new V(850,2300,930));cam.lookAt(cam.position.clone().add(new V(Math.cos(pitch)*Math.sin(yaw),Math.sin(pitch),-Math.cos(pitch)*Math.cos(yaw))));
 }else{
 if(flying){let a=flying,k=clamp((now-a.start)/a.time,0,1),u=k*k*(3-2*k);cam.position.lerpVectors(a.from,a.p,u);cam.position.y+=Math.sin(pi*u)*a.h;ctrl.target.lerpVectors(a.target,a.t,u);if(k>=1)flying=null;changed=true}
 ctrl.target.clamp(new V(-760,0,-840),new V(730,137,770));ctrl.update();let floor=limitAt(cam.position);if(cam.position.y<floor-.0001){cam.position.y=floor;cam.lookAt(ctrl.target);changed=true}}
 // Detect actual camera movement, not changes to labels, lighting or quality.
 const moved=changed&&!first&&(cam.position.distanceToSquared(drawnPosition)>1e-10||1-Math.abs(cam.quaternion.dot(drawnRotation))>1e-12);
 if(moved){motion=true;settleAt=now+175}
 else if(motion&&now>=settleAt){motion=false;changed=true}
 if(changed||first){
  renderView(motion);overlays();drawnPosition.copy(cam.position);drawnRotation.copy(cam.quaternion);
  changed=first=false;
 }
 measureMotion(now,moved);
 requestAnimationFrame(frame)}
window.MX9.launch=async function boot(firstLayer){
 init();resize();land=new T.Group();land.name='明向校区 · 分层场景';scene.add(land);
 await mount9('shell',firstLayer);ready9.add('shell');
 // Make the low-cost shell visible before compiling shadows or decoding more assets.
 ui();chooseQuality('lite',false);lighting();mode(false);
 const selected=window.quick9.selected;
 go(selected>=0&&sites[selected]?selected:firstReview,true);cam.updateMatrixWorld(true);renderView(false);
 let running=false;
 return function enter(selected){
  $('quick9').hidden=true;document.getElementById('site9').inert=false;resize();
  stage.focus({preventScroll:true});if(selected>=0&&sites[selected])go(selected,true);
  if(!running){running=true;frame(performance.now());begin9();setTimeout(()=>{if(preference==='lite'&&!manual9)chooseQuality(requestedQuality(),false)},1400)}
  else changed=true;
 };
};
