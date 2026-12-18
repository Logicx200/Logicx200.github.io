// K toggles the planetarium independently from camera travel and the V6 editor.
const cstOffset=28800000,dayMs=86400000,minSky=Date.UTC(2002,0,1)-cstOffset,maxSky=Date.UTC(2049,0,1)-cstOffset-60000;
const clockParts=t=>new Date(t+cstOffset).toISOString(),nightOf=t=>Math.floor((t+cstOffset)/dayMs)*dayMs-cstOffset+21*3600000;
const skyPlaces={roof:[810,1000,98],lake:[853,892,null],track:[1080,778,null],plaza:[809,1206,null],gate:[813,1699,null]};
let skyYaw=0,skyPit=.4,skyFov=66,skyRate=1,skyTarget='',selLoc='roof',prevTimeUpdate=0;
const posDegrees=d=>String(Math.round((d%360+360)%360)%360).padStart(3,'0')+'°';
const compass7=d=>['北','东北','东','东南','南','西南','西','西北'][Math.round((d+36000)/45)%8];
function skyTime(t,play=false){
 skyClock=clamp(t,minSky,maxSky);if(!play||skyClock!==t){skyPlaying=false;$('scPlay').textContent='推演';$('scPlay').classList.remove('run')}
 const iso=clockParts(skyClock);$('scDate').value=iso.slice(0,10);$('scTime').value=iso.slice(11,16);$('scSlider').value=Number(iso.slice(11,13))*60+Number(iso.slice(14,16));$('tinyTime').textContent=iso.slice(5,10)+'  '+iso.slice(11,16);
 planet.showLines=$('scLine').checked;planet.showNames=$('scNames').checked;
 planet.compute(skyClock,Number($('scClarity').value)/100);
 $('scGeo8').textContent='明向  /  约 '+planet.frame8.lat.toFixed(4)+'° N  '+planet.frame8.lon.toFixed(4)+'° E';
 const u=planet.u,light=u.light.value,tw=u.twilight.value,moonlight=u.lunarLight.value;
 const timePhase=planet.altSun>1?'日间':planet.altSun> -6?'暮光':planet.altSun> -12?'航海曙暮光':planet.altSun> -18?'天文曙暮光':'夜间';
 $('sunRead').textContent=timePhase+' · 日高 '+planet.altSun.toFixed(1)+'°';$('moonRead').textContent='月面 '+Math.round(planet.lit*100)+'% · '+(planet.body[1].dir.y>0?'已升起':'地平下');
 $('scMagnitude').textContent='约 '+Math.max(0,u.limMag.value).toFixed(1)+' 等';
 const lightPos=planet.altSun>0?planet.body[0].dir:planet.body[1].dir.y>0?planet.body[1].dir:new V(-.35,.76,.29).normalize();
 sun.position.copy(lightPos).multiplyScalar(1900);hemi.color.setHex(0x97b4ef).lerp(new T.Color(0xe4f1ff),light);hemi.groundColor.setHex(0x766e88).lerp(new T.Color(0xe8cdb8),light);
 hemi.intensity=.142+.12*(1-u.clarity.value)+.062*moonlight+1.52*light;
 sun.color.setHex(0x9fbfff).lerp(new T.Color().setHex(0xffedcd).lerp(new T.Color(0xff9c5a),tw),light);
 sun.intensity=(planet.altSun>0?2.28*T.MathUtils.smoothstep(planet.altSun,0,12):.074+.27*moonlight);
 scene.fog.color.setHex(0x182742).lerp(new T.Color().setHex(0xdce9ef).lerp(new T.Color(0xe9ad8d),tw),light);nightWindow.value=(1-light)*.78;
 lamps.visible=light<.78;lamps.material.opacity=.93*(1-light);
 if(viewSky&&skyTarget)aimAt(skyTarget,false);
 shadowReq=changed=true;
}
function aimAt(key,announce=true){
 const v=key.startsWith('s')?planet.starDir(Number(key.slice(1))):planet.body[Number(key)].dir;
 if(v.y<-.005){if(announce)toast('目标在地平线以下，请换个时间。',2800);skyTarget='';$('scAim').value='';return}
 skyYaw=Math.atan2(v.x,-v.z);skyPit=alt(v)*deg;skyTarget=key;changed=true;
}
function freeSky(){skyTarget='';$('scAim').value=''}
function skyFrom(name){
 if(name.startsWith('fav:'))chosen8={...bookmarks8[Number(name.slice(4))]};
 selLoc=name;$('scPos').value=name;
 const selected=name==='chosen'||name.startsWith('fav:');$('scEyeBox').hidden=$('obsRead').hidden=!selected;
 if(selected){setObserver8();return}
 if(name==='here')cam.position.copy(skySaved.pos);else{
  const [x,z,y]=skyPlaces[name];cam.position.copy(loc(x,z));cam.position.y=y??Math.max(limitAt(cam.position),levelAt(cam.position)+1.69);
 }
 $('scWhere').textContent=$('scPos').selectedOptions[0].textContent;if(viewSky&&skyClock)skyTime(skyClock,skyPlaying);changed=true;
}
function skyToggle(value){
 if(value===viewSky)return;
 if(value&&ask9(['sky','nav'],'正在准备星空',()=>skyToggle(true)))return;
 if(!value&&request9)abortRequest9();
 if(value){
  if(proofEditor.open()){toast('请先关闭地名校对面板。');return}
  if(!$('dialog').hidden)return;
  cancel();$('places').hidden=true;$('levels').hidden=true;skySaved={pos:cam.position.clone(),target:ctrl.target.clone(),rot:cam.quaternion.clone(),walk,wasDusk:dusk};
  keys={};down=null;ctrl.enabled=false;viewSky=true;document.body.classList.add('watchSky');$('skyHUD').hidden=false;
  stage.style.cursor='grab';skyFrom(chosen8&&selLoc==='chosen'?'chosen':'roof');skyYaw=-north;skyPit=23*deg;skyFov=innerWidth<670?76:69;
  $('scPanel').hidden=innerWidth<1020;$('scFold').setAttribute('aria-expanded',String(!$('scPanel').hidden));freeSky();skyTime(skyClock||nightOf(Date.now()));
 }else{
  viewSky=false;skyPlaying=false;$('skyHUD').hidden=true;document.body.classList.remove('watchSky');stage.style.cursor=walk?'grab':'';
  cam.position.copy(skySaved.pos);cam.quaternion.copy(skySaved.rot);ctrl.target.copy(skySaved.target);ctrl.enabled=!walk;keys={};
  dusk=skySaved.wasDusk;lamps.material.opacity=.94;
  if(mapTime8===null)lighting();else{const chosenTime=skyClock;skyTime(mapTime8);skyClock=chosenTime;planet.labels.visible=planet.lines.visible=false}
  resize();changed=shadowReq=true;
 }
}
function watchFrame(now){
 if(skyPlaying&&now-prevTimeUpdate>54){const passed=Math.min(350,now-prevTimeUpdate);prevTimeUpdate=now;skyTime(skyClock+passed*skyRate,true)}
 if(!changed)return;
 cam.fov=skyFov;cam.quaternion.setFromEuler(new T.Euler(skyPit,-skyYaw,0,'YXZ'));
 const azi=((skyYaw+north)*rad%360+360)%360;
 $('scCompass').textContent=compass7(azi)+'  '+posDegrees(azi)+'  /  仰角 '+(skyPit*rad).toFixed(1)+'°';$('scLens').textContent=Math.round(skyFov)+'°';
 for(const b of document.querySelectorAll('[data-azimuth]'))b.classList.toggle('here',b.dataset.azimuth==='up'?skyPit>1.5:Math.abs(((azi-Number(b.dataset.azimuth)+540)%360)-180)<4&&skyPit<1.5);
}
function skyUI(){
 $('skyOpen').onclick=()=>skyToggle(true);$('scExit').onclick=()=>skyToggle(false);
 $('scFold').onclick=()=>{$('scPanel').hidden=!$('scPanel').hidden;$('scFold').setAttribute('aria-expanded',String(!$('scPanel').hidden))};
 $('scPos').onchange=e=>skyFrom(e.target.value);
 const dateInput=()=>{const t=Date.parse($('scDate').value+'T'+$('scTime').value+':00+08:00');if(Number.isFinite(t))skyTime(t);else skyTime(skyClock)};
 $('scDate').onchange=$('scTime').onchange=dateInput;
 $('scSlider').oninput=e=>skyTime(nightOf(skyClock)-21*3600000+Number(e.target.value)*60000);
 $('scNoon').onclick=()=>skyTime(nightOf(skyClock)-7*3600000);$('scLens').onclick=()=>{skyFov=66;changed=true};
 $('scNow').onclick=()=>skyTime(Date.now());$('scMid').onclick=()=>skyTime(nightOf(skyClock));
 $('scPlay').onclick=()=>{skyRate=+$('scSpeed').value;skyPlaying=!skyPlaying;prevTimeUpdate=performance.now();$('scPlay').textContent=skyPlaying?'暂停':'推演';$('scPlay').classList.toggle('run',skyPlaying)};
 $('scSpeed').onchange=e=>skyRate=Number(e.target.value);
 for(const b of document.querySelectorAll('[data-advance]'))b.onclick=()=>skyTime(skyClock+Number(b.dataset.advance)*60000);
 for(const b of document.querySelectorAll('[data-azimuth]'))b.onclick=()=>{freeSky();const a=b.dataset.azimuth;if(a==='up')skyPit=1.5706;else{skyYaw=Number(a)*deg-north;skyPit=Math.min(24*deg,skyFov*.26*deg)}changed=true};
 for(const b of document.querySelectorAll('[data-lens]'))b.onclick=()=>{skyFov=clamp(skyFov+Number(b.dataset.lens),8,95);changed=true};
 $('scRim').onchange=e=>{planet.showRidge=e.target.checked;changed=true};$('scWhite').onchange=e=>{planet.showCampus=e.target.checked;changed=true};
 $('scLine').onchange=$('scNames').onchange=$('scClarity').oninput=()=>skyTime(skyClock,skyPlaying);
 for(const [j,n] of bodyNames.entries())$('scAim').add(new Option(n,String(j)));

 $('scAim').onchange=e=>{if(e.target.value)aimAt(e.target.value);else freeSky()};
 $('scNorth').onclick=()=>{const key='s'+atlas.names.find(([i,h])=>h===11767)[0];$('scAim').value=key;aimAt(key);skyFov=60;changed=true};
 $('scView').onclick=()=>{if(ask9(['rim'],'正在准备山脊',()=>$('scView').click()))return;freeSky();skyFrom('roof');skyYaw=-north;skyPit=.15*deg;skyFov=19;changed=true};
 $('scSync').onclick=applyTime8;
 $('scShot').onclick=()=>$('shot').click();
 const fingers=new Map();let pinch=0;
 stage.addEventListener('pointerdown',e=>{if(!viewSky)return;e.preventDefault();stage.setPointerCapture(e.pointerId);freeSky();fingers.set(e.pointerId,[e.clientX,e.clientY]);stage.style.cursor='grabbing';pinch=0});
 stage.addEventListener('pointermove',e=>{if(!viewSky||!fingers.has(e.pointerId))return;
  const [x,y]=fingers.get(e.pointerId);fingers.set(e.pointerId,[e.clientX,e.clientY]);
  if(fingers.size===2){const [a,b]=[...fingers.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]);if(pinch>0)skyFov=clamp(skyFov*pinch/Math.max(2,d),8,95);pinch=d}
  else{const s=skyFov*deg/innerHeight;skyYaw-=(e.clientX-x)*s;skyPit=clamp(skyPit+(e.clientY-y)*s,-1.51,1.5706)}changed=true});
 for(const k of ['pointerup','pointercancel','lostpointercapture'])stage.addEventListener(k,e=>{fingers.delete(e.pointerId);pinch=0;if(viewSky)stage.style.cursor='grab'});
 stage.addEventListener('wheel',e=>{if(!viewSky)return;e.preventDefault();skyFov=clamp(skyFov*Math.exp(clamp(e.deltaY,-160,160)*.0018),8,95);changed=true},{passive:false});
}
