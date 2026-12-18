import * as T from './package/build/three.module.js';
import {OrbitControls} from './package/examples/jsm/controls/OrbitControls.js';
import {GLTFLoader} from './package/examples/jsm/loaders/GLTFLoader.js';
import {Reflector} from './package/examples/jsm/objects/Reflector.js';
import {NightSky,site,atlas,deg,rad,north,alt,bearing,bodyNames} from './planetarium.js';
import parts from './scene.json';
const gradeControl=GRADING_DATA_HERE;
const $=id=>document.getElementById(id),stage=$('stage'),status=$('status'),progress=$('progress'),V=T.Vector3,clamp=T.MathUtils.clamp,pi=Math.PI;
const loc=(x,z,h=0)=>new V((x-810)*.944,h,(z-1000)*.944);
const icons={menu:'M4 5H20 M4 12H20 M4 19H20',day:'M12 2V4M12 20V22M2 12H4M20 12H22M5 5L6.5 6.5M17.5 17.5L19 19M5 19L6.5 17.5M17.5 6.5L19 5 M17 12a5 5 0 1 1 -10 0a5 5 0 1 1 10 0',dusk:'M2 17H22M5 21H19M6 14a6 6 0 0 1 12 0M12 2V5M3 7L5 9M21 7L19 9',label:'M19 10c0 5-7 12-7 12S5 15 5 10a7 7 0 0 1 14 0M14.5 10a2.5 2.5 0 1 0-5 0a2.5 2.5 0 1 0 5 0',quality:'M2 7L12 2L22 7L12 12ZM2 12L12 17L22 12 M2 17L12 22L22 17',shot:'M3 7H7L9 4H15L17 7H21V20H3Z M16 13a4 4 0 1 1-8 0a4 4 0 1 1 8 0',full:'M3 9V3H9M15 3H21V9M21 15V21H15M9 21H3V15',help:'M22 12a10 10 0 1 1-20 0a10 10 0 1 1 20 0M9 9a3 3 0 1 1 4 3c-1 .6-1 1-1 2 M12 17L12.01 17',prev:'M15 5L8 12L15 19',next:'M9 5L16 12L9 19',home:'M3 10L12 3L21 10M5 9V21H19V9M10 21V14H14V21',plan:'M3 5L9 3L15 5L21 3V19L15 21L9 19L3 21ZM9 3V19M15 5V21',tour:'M7 4L20 12L7 20Z',pause:'M8 4V20M16 4V20',switchMode:'M15 4a1.6 1.6 0 1 1-3.2 0a1.6 1.6 0 1 1 3.2 0M6 12L8 8L12 7L16 11H20M12 7L10 14L15 16L16 21M10 14L8 18L4 21',hide:'M3 4L21 20M4 9L2 12Q6 19 13 19M8 6Q16 3 22 12L19 16M10 11Q9 15 14 14',north:'M12 2L20 21L12 16L4 21Z M12 2V16',zoomMap:'M10 3H3V10M3 3L10 10M14 21H21V14M21 21L14 14'};
function icon(id,s=id,txt){const el=$(id);el.innerHTML='<svg viewBox="0 0 24 24"><path d="'+icons[s]+'"/></svg>'+(txt!==undefined?'<b>'+txt+'</b>':el.innerHTML)}
for (let i in icons) if($(i))icon(i);
let noteTimer;function toast(t,timeout=3000){$('notice').textContent=t;$('notice').hidden=false;clearTimeout(noteTimer);noteTimer=setTimeout(()=>$('notice').hidden=true,timeout)}
function error(e){status.textContent='载入失败：'+e.message+'。请检查网络，使用新版 Edge 或 Chrome 并开启硬件加速，然后刷新重试。';console.error(e)}
const sites=[...EXTRA_SITES_ARRAY];
const plan=sites.length-1;
const byTitle=n=>sites.findIndex(p=>p[0]===n);
const libraryView=byTitle('图书馆'),parkSpot=byTitle('北侧小公园'),hallStreet=byTitle('大讲堂北侧沥青路'),flagSpot=byTitle('南广场国旗台'),flagAxis=byTitle('国旗台与图书馆');
const revisedNames=['北望山际','大学城远眺','双田径场','西操场转角台阶','东操场','明向庙','明向庙西侧铺装','馆西步道','南广场南沿','航空航天学院','软件学院','行逸楼','行思楼 A座','经济管理学院','博睿楼'];
const revisionViews=revisedNames.map(byTitle).filter(i=>i>=0);
const firstReview=byTitle('行思楼 A座');
let id=0,dusk=false,walk=false,tour=false,flying=null,changed=true,yaw=0,pitch=0,down=null,keys={},nextTime=0,tourNum=0;
const scene=new T.Scene(),cam=new T.PerspectiveCamera(45,1,.25,7500),ctrl=new OrbitControls(cam,stage);
ctrl.minDistance=3;ctrl.maxDistance=4400;ctrl.maxPolarAngle=pi*.558;ctrl.minPolarAngle=.00035;ctrl.screenSpacePanning=false;ctrl.enableDamping=true;ctrl.dampingFactor=.105;ctrl.zoomSpeed=1.1;ctrl.rotateSpeed=.69;ctrl.addEventListener('change',()=>changed=true);
let ren,sun,sky,mirror,waterNear,shadowReq=true,land,hemi;const sunDir=new V(-.75,1,.59).normalize();
// One WebGL context. Read only the renderer that actually draws this canvas.
const profiles={
 lite:    {name:'轻量',still:900000, moving:320000, dpr:1,   motionDpr:.72,aniso:2},
 balanced:{name:'均衡',still:2100000,moving:920000, dpr:1.25,motionDpr:.9,aniso:8},
 fine:    {name:'精细',still:4800000,moving:2100000,dpr:1.65,motionDpr:1.15,aniso:16}
};
let preference='auto',tier='balanced',recommended,device,adaptive=false;
let lastSample=null,runMs=0,runFrames=0,prevMotion=0,qualitySince=0;
const groves=[],details=[],textures=new Set();
let planet,viewSky=false,skyPlaying=false,skySaved=null,skyClock=0;
const nightWindow={value:0};
function requestedQuality(){
 const s=location.hash.slice(1).toLowerCase();
 return Object.hasOwn(profiles,s)?s:'auto';
}
function detectRenderer(gl){
 let raw='';
 try{const ext=gl.getExtension('WEBGL_debug_renderer_info');if(ext)raw=gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)||''}catch{}
 if(!raw){try{raw=gl.getParameter(gl.RENDERER)||''}catch{}}
 const software=/swiftshader|llvmpipe|softpipe|lavapipe|swrast|software|microsoft basic (render|display)|\bwarp\b/i.test(raw);
 const gpu=!software&&/nvidia|geforce|quadro|radeon|\bamd\b|intel|apple (gpu|m\d)|adreno|mali|powervr|qualcomm/i.test(raw);
 const strong=gpu&&/rtx|gtx 1[06]\d\d|radeon (?:pro|rx)|apple m\d|arc\W+(?:\(tm\) )?[ab]\d/i.test(raw);
 const small=matchMedia('(pointer:coarse)').matches||(navigator.hardwareConcurrency||8)<=4||(navigator.deviceMemory||8)<=2||ren.capabilities.maxTextureSize<4096;
 const assessment=software?'疑似软件渲染，建议使用轻量':gpu?'识别到 GPU 型号，实际加速状态以浏览器为准':'渲染信息不足，无法确认硬件加速状态';
 return {raw:raw||'浏览器未公开',software,assessment,initial:software||small?'lite':strong?'fine':'balanced'};
}
function chooseQuality(choice,notify=true){
 preference=choice;adaptive=false;
 applyQuality(choice==='auto'?recommended:choice);
 if(notify)toast((choice==='auto'?'自动 · ':'')+profiles[tier].name+'画质');
}
function applyQuality(next){
 const shadows=next!=='lite',switchShadows=ren.shadowMap.enabled!==shadows||localSun8.castShadow!==(next==='fine');
 tier=next;qualitySince=performance.now();lastSample=null;runMs=runFrames=prevMotion=0;
 const q=profiles[tier];
 icon('quality','quality',q.name);
 $('quality').title='当前：'+q.name+' · 切换轻量 / 均衡 / 精细';$('quality').setAttribute('aria-label',$('quality').title);
 document.body.classList.toggle('lite',tier==='lite');
 for(const b of document.querySelectorAll('[data-quality]')){
  const active=b.dataset.quality===preference;b.classList.toggle('on',active);b.setAttribute('aria-pressed',String(active));
 }
 ren.shadowMap.enabled=sun.castShadow=shadows;localSun8.castShadow=next==='fine';previousBand8=0;
 if(switchShadows){
  const mats=new Set();scene.traverse(o=>{if(o.material)mats.add(o.material)});
  for(const mat of mats)mat.needsUpdate=true;
 }
 const aniso=Math.min(q.aniso,ren.capabilities.getMaxAnisotropy()||1);
 for(const texture of textures)if(texture.anisotropy!==aniso){texture.anisotropy=aniso;texture.needsUpdate=true}
 ctrl.dampingFactor=tier==='lite'? .19:.105;
 shadowReq=changed=true;diagnostics();
}
function diagnostics(){
 if($('dialog').hidden)return;
 $('gpu').textContent=device.raw;
 $('gpuNote').textContent=device.assessment;
 $('currentQuality').textContent=(preference==='auto'?(adaptive?'自动降档 · ':'自动 · '):'手动 · ')+profiles[tier].name;
 $('sample').textContent=lastSample?'最近移动约 '+lastSample.fps+' FPS（'+lastSample.width+' × '+lastSample.height+'）':'暂无移动帧率 · 持续拖动画面约 1 秒后再查看';
 $('frameInfo').textContent='最近一帧 '+stage.width+' × '+stage.height+' · '+(ren.info.render.triangles/10000).toFixed(1)+' 万三角形';
}
// Consecutive moving frames only: never average in idle rAF ticks, loading, or tab suspension.
function measureMotion(now,moved){
 if(!moved||document.hidden){prevMotion=runMs=runFrames=0;return}
 const elapsed=now-prevMotion,valid=prevMotion>0&&elapsed>0&&elapsed<4000;prevMotion=now;
 if(!valid){runMs=runFrames=0;return}
 runMs+=elapsed;runFrames++;
 if(runMs<900||runFrames<3)return;
 const fps=1000*runFrames/runMs;
 lastSample={fps:fps.toFixed(1),width:stage.width,height:stage.height};runMs=runFrames=0;
 if(preference==='auto'&&tier!=='lite'&&now-qualitySince>1400&&fps<18){
  adaptive=true;applyQuality(tier==='fine'&&fps>=10?'balanced':'lite');
  toast('移动帧率较低，已自动切换到'+profiles[tier].name+'画质');
 }
}
function resize(){
 cam.aspect=Math.max(1,innerWidth)/Math.max(1,innerHeight);cam.fov=cam.aspect<1?Math.min(71,46/cam.aspect**.53):45;
 cam.updateProjectionMatrix();changed=true;
}
function resolution(moving){
 const w=Math.max(1,innerWidth),h=Math.max(1,innerHeight),q=profiles[tier];
 const budget=(moving?q.moving:q.still)*(device.software&&tier==='lite'? .66:1);
 // Avoid permanent MSAA on software WebGL. Supersample still views in Fine instead.
 const dpr=tier==='fine'&&!moving?Math.max(1.5,devicePixelRatio):devicePixelRatio;
 const ratio=Math.min(moving?q.motionDpr:q.dpr,dpr,Math.sqrt(budget/(w*h)));
 if(stage.width!==Math.floor(w*ratio)||stage.height!==Math.floor(h*ratio)||ren.getPixelRatio()!==ratio)ren.setDrawingBufferSize(w,h,ratio);
}

function init(){
 ren=new T.WebGLRenderer({canvas:stage,antialias:true,powerPreference:'high-performance',alpha:false});
 device=detectRenderer(ren.getContext());recommended=device.initial;ren.info.autoReset=false;
 ren.shadowMap.enabled=false;ren.shadowMap.type=T.PCFSoftShadowMap;ren.shadowMap.autoUpdate=false;ren.outputColorSpace=T.SRGBColorSpace;
 scene.background=new T.Color(0xd5e1e9);scene.fog=new T.FogExp2(0xd7e5e8,.00036);
 hemi=new T.HemisphereLight(0xe4f1ff,0xebd4c3,1.85);sun=new T.DirectionalLight(0xffebcc,2.13);scene.add(hemi,sun,sun.target);sun.position.copy(sunDir).multiplyScalar(1900);sun.castShadow=false;
 configureShadows8();
 planet=new NightSky(scene,cam,sunDir);sky=planet.sky;
 // Outside this apron the horizon is entirely DEM-driven, no synthetic skyline.
 const ground=new T.Mesh(new T.PlaneGeometry(9400,9400),new T.MeshLambertMaterial({color:0x9cad96}));planet.apron(ground.material);ground.rotation.x=-pi/2;ground.position.y=-2.4;scene.add(ground);
}
let lamps;function addLights(){
 const c=document.createElement('canvas');c.width=c.height=64;const d=c.getContext('2d'),g=d.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,'#fff6e6');g.addColorStop(.12,'#ffe4aa');g.addColorStop(.28,'#ffaa5077');g.addColorStop(1,'#e9822600');d.fillStyle=g;d.fillRect(0,0,64,64);
 const ps=[];function lamp(x,z,h){ps.push(...relative([x,z,h]).toArray())}
 for(let s of [-1,1]){for(let i=0;i<=6;i++)lamp(810+s*14,1512+i*13.56,6.65);for(let i=0;i<6;i++)for(let j=-1;j<=1;j++)lamp(810+s*46.7+j*.79,1161+i*32.1,8.55-.56*Math.abs(j));for(let k=0;k<9;k++)lamp(810+s*(k*4.95+2.48),835.6-k*.17,k<4?6.35:5.17);for(let k=0;k<6;k++)lamp(810+s*(k*2.8+2),873.2,1.99);for(let k=0;k<12;k++){let a=.116*k;lamp(810+s*123*Math.sin(a),1009-101*Math.cos(a),1.47)}}
 let geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(ps,3));lamps=new T.Points(geo,new T.PointsMaterial({size:6,transparent:true,blending:T.AdditiveBlending,depthWrite:false,map:new T.CanvasTexture(c),opacity:.94}));lamps.visible=dusk;scene.add(lamps)
}
function lighting(){planet.regular(dusk);nightWindow.value=dusk?.35:0;if(!lamps)addLights();lamps.visible=dusk;hemi.color.setHex(dusk?0xd2dafe:0xe6f3ff);hemi.groundColor.setHex(dusk?0xe3ad90:0xe4d4b9);hemi.intensity=dusk?1.15:1.38;sun.color.setHex(dusk?0xffae67:0xffecd2);sun.intensity=dusk?2.58:2.52;sunDir.set(...(dusk?[-1,.44,.23]:[-.77,1.18,.58])).normalize();sun.position.copy(sunDir).multiplyScalar(1900);scene.fog.color.setHex(dusk?0xf4c5a7:0xdce9ef);shadowReq=changed=true;icon('day',dusk?'dusk':'day',dusk?'黄昏':'晴日')}
// One very low-poly crown + trunk (23 triangles) shared by every species and cell.
// Keep the species' palette, measured size and original placement; a stable random
// order lets InstancedMesh.count thin distant cells without re-uploading matrices.
function proxyTree(){
 const crown=new T.IcosahedronGeometry(1,0).scale(1,.38,1).translate(0,.64,0);
 const p=Array.from(crown.attributes.position.array),colors=[];
 for(let i=1;i<p.length;i+=3){const c=.73+.36*p[i];colors.push(c,c,c)}
 for(let i=0;i<3;i++){
  const a=2*pi*i/3,b=2*pi*(i+1)/3;
  p.push(.122*Math.cos(a),0,.122*Math.sin(a),0,.59,0,.122*Math.cos(b),0,.122*Math.sin(b));
  for(let j=0;j<3;j++)colors.push(.62,.29,.16);
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.computeVertexNormals();return g;
}
function makeGroves(batch){
 const cells=new Map(),cellWidth=176,half=cellWidth/2;
 const palette=[0x587e3d,0x79953e,0x426f40,0x94a947,0x658d4f,0x517843,0x7e9b52,0x478269,0x3f6d50,0xb0ac45,0xecb9b1,0xd78c94,0x88ab54,0x699758];
 const proxy=proxyTree(),simpleMat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
 let seed=1902;
 for(const m of [...land.children]){
  if(m.userData.treeId===undefined)continue;
  const color=new T.Color(palette[m.userData.species]??0x6f944b);
  m.geometry.computeBoundingBox();const size=m.geometry.boundingBox.getSize(new V());
  const radius=(size.x+size.z)*.247,scale=new V(radius,size.y,radius);
  for(const matrix of batch.get(m.userData.treeId)){
   const x=Math.floor(matrix.elements[12]/cellWidth),z=Math.floor(matrix.elements[14]/cellWidth),key=x+'_'+z;
   let cell=cells.get(key);
   if(!cell){cell={x:x*cellWidth+half,z:z*cellWidth+half,half,groups:new Map(),trees:[]};cells.set(key,cell)}
   let group=cell.groups.get(m);if(!group){group=[];cell.groups.set(m,group)}group.push(matrix);
   seed=(Math.imul(seed,1664525)+1013904223)>>>0;
   cell.trees.push({matrix,color,scale,order:seed});
  }
  land.remove(m);
 }
 for(const {x,z,half,groups,trees} of cells.values()){
  const full=new T.Group();
  for(const [m,matrices] of groups){
   const mesh=new T.InstancedMesh(m.geometry,m.material,matrices.length);
   matrices.forEach((matrix,i)=>mesh.setMatrixAt(i,matrix));mesh.computeBoundingSphere();full.add(mesh);
  }
  const count=trees.length,simple=new T.InstancedMesh(proxy,simpleMat,count),tmp=new T.Matrix4();
  trees.sort((a,b)=>a.order-b.order).forEach(({matrix,color,scale},i)=>{simple.setMatrixAt(i,tmp.copy(matrix).scale(scale));simple.setColorAt(i,color)});
  simple.computeBoundingSphere();full.name='Grove';simple.name='Grove LOD';
  land.add(full,simple);groves.push({x,z,half,full,simple,count});
 }
}
// Share all attributes, changing only the index. Omit tiny decorative faces
// on dense distant meshes, never textured facades, signage, paving or water.
function distantGeometry(o){
 const original=o.geometry,idx=original.index?.array;
 if(!idx||idx.length<12000||o.material.name!=='solid')return;
 const p=original.attributes.position,keep=[];
 const a=new V(),b=new V(),c=new V();
 for(let i=0;i<idx.length;i+=3){
  a.fromBufferAttribute(p,idx[i]);b.fromBufferAttribute(p,idx[i+1]);c.fromBufferAttribute(p,idx[i+2]);
  if(b.sub(a).cross(c.sub(a)).lengthSq()>.16)keep.push(idx[i],idx[i+1],idx[i+2]);
 }
 if(keep.length>idx.length*.78)return;
 const proxy=new T.BufferGeometry();for(const name in original.attributes)proxy.setAttribute(name,original.attributes[name]);
 proxy.setIndex(keep);original.computeBoundingSphere();proxy.boundingSphere=original.boundingSphere;
 const bounds=original.boundingSphere.clone().applyMatrix4(o.matrixWorld);
 details.push({o,original,proxy,bounds});
}
function lod(moving){
 const lite=tier==='lite',fine=tier==='fine',p=cam.position;
 const reach=(moving?405:660)+Math.max(2.2*p.y,walk?0:.64*p.distanceTo(ctrl.target));
 const fullRange=fine?(moving?180:420):lite?0:(moving?0:105);
 for(const cell of groves){
  const dx=Math.max(0,Math.abs(p.x-cell.x)-cell.half),dz=Math.max(0,Math.abs(p.z-cell.z)-cell.half);
  const flat=Math.hypot(dx,dz),dist=Math.hypot(flat,p.y);
  const full=cell.full.visible=dist<fullRange;
  cell.simple.visible=!full&&(!lite||flat<reach);
  if(!cell.simple.visible)continue;
  let density=1;
  if(lite)density=dist<145?(moving? .76:1):dist<350?(moving? .44:.72):(moving? .23:.42);
  else if(!fine&&dist>380)density=moving? .56:.83;
  cell.simple.count=Math.max(1,Math.round(cell.count*density));
 }
 for(const {o,original,proxy,bounds} of details){
  const far=bounds.distanceToPoint(p)>(lite?(moving?125:245):(moving?310:535));
  o.geometry=far&&(!fine||moving)?proxy:original;
 }
 const reduced=lite||(!fine&&moving);
 for(const o of planet.ridges)o.visible=planet.showRidge;
 for(const o of planet.neighbors)if(o.material.name==='SchoolWhite')o.visible=planet.showCampus;
 sky.material.uniforms.clouds.value=!reduced;
 if(mirror){
  const range=fine?(moving?205:499):(!lite&&!moving?278:0);
  mirror.visible=!viewSky&&p.y<(fine?155:90)&&p.distanceToSquared(lakeCenter)<range*range;
  waterNear.visible=!mirror.visible;
 }
}
const lakeCenter=loc(810,865,14);
// The atlas supplies painted boundaries. Near-field detail is filtered in world
// space and sampled with mipmaps; no high-frequency floor()/dot() diagonal hashes.
let detailTex8;
function fieldSurface(m){
 if(!detailTex8){let seed=8176;const data8=new Uint8Array(256*256*4);
 for(let i=0;i<data8.length;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;data8[i]=seed>>>24}
 detailTex8=new T.DataTexture(data8,256,256);detailTex8.magFilter=T.LinearFilter;detailTex8.minFilter=T.LinearMipmapLinearFilter;detailTex8.generateMipmaps=true;
 detailTex8.wrapS=detailTex8.wrapT=T.RepeatWrapping;detailTex8.needsUpdate=true;textures.add(detailTex8)}
 m.onBeforeCompile=s=>{
 s.uniforms.fineMap8={value:detailTex8};s.vertexShader='varying vec3 surface8;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n surface8=(modelMatrix*vec4(position,1.)).xyz;');
 s.fragmentShader='varying vec3 surface8; uniform sampler2D fineMap8;\n'+s.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
  vec2 p8=surface8.xz;float len8=distance(surface8,cameraPosition);vec3 c8=diffuseColor.rgb;
  vec2 g=p8/.944+vec2(810.,1000.);vec2 d8=g-vec2(878.6,822.55);
  vec2 uv8=p8/vec2(.90,.60);vec2 diag8=vec2(.65694*d8.x-.75395*d8.y,.75395*d8.x+.65694*d8.y);
  if(diag8.x> -21.&&diag8.x<128.&&abs(diag8.y)<19.)uv8=diag8/vec2(.85,.566667);
  if(g.x>759.&&g.x<861.&&g.y>1118.&&g.y<1367.)uv8=(g-vec2(810.,1120.))*.944/vec2(1.15,.76);
  vec2 aa8=clamp(fwidth(uv8),.0002,2.5);
  vec2 metric8=abs(fract(uv8+.5)-.5);
  vec2 edge8=(1.-smoothstep(vec2(.002),.006+aa8*.72,metric8))*min(vec2(1.),.013/aa8)*(1.-smoothstep(vec2(.20),vec2(.56),aa8));
  float line8=max(edge8.x,edge8.y);float shade8=dot(c8,vec3(.27,.6,.13));
  float grass8=smoothstep(.022,.087,c8.g-c8.r)*smoothstep(.015,.11,c8.g-c8.b);
  float pavement8=smoothstep(.26,.44,shade8)*(1.-smoothstep(.735,.89,shade8))*(1.-grass8)*(1.-smoothstep(.27,.43,abs(c8.r-c8.b)));
  if(g.x>758.&&g.x<862.&&g.y>1118.&&g.y<1367.)pavement8=(1.-grass8)*smoothstep(.195,.37,shade8);
  float asphalt8=(1.-smoothstep(.235,.35,shade8))*(1.-smoothstep(.03,.092,abs(c8.r-c8.b)))*(1.-grass8);
  float fx8=1.-smoothstep(64.,195.,len8),micro8=1.-smoothstep(6.,46.,len8);
  float grain8=texture2D(fineMap8,p8/3.92).r-.5;
  float grit8=texture2D(fineMap8,p8/1.73).g-.5;
  float lawn8=texture2D(fineMap8,p8/11.25).b-.5;
  float slab8=textureLod(fineMap8,(floor(uv8)+.5)/256.,0.).a-.5;
  float wear8=texture2D(fineMap8,p8/68.).r-.5;
  float patches8=texture2D(fineMap8,p8/2.76).b-.5;
  float fineStone8=texture2D(fineMap8,p8/12.74).a-.5;
  float material8=pavement8*(-.34*line8+.093*slab8*(1.-smoothstep(.12,.42,max(aa8.x,aa8.y)))+.042*wear8);
  material8+=micro8*((.061+asphalt8*.18)*grain8+.12*grit8*asphalt8+grass8*(.40*lawn8+.28*grain8)+pavement8*(.13*patches8+.068*fineStone8));
  diffuseColor.rgb*=1.+fx8*material8;
 `);
 };m.customProgramCacheKey=()=> 'MX-ground-8';
}
function litWindows(m){
 m.onBeforeCompile=s=>{
  s.uniforms.windowIntensity=nightWindow;
  s.fragmentShader='uniform float windowIntensity;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
   vec2 cell7=floor(vMapUv*vec2(4.,1.));float dice=fract(sin(dot(cell7,vec2(127.1,311.7)))*43758.53);
   float glass7=smoothstep(.008,.047,diffuseColor.b-diffuseColor.r)*(1.-smoothstep(.28,.62,diffuseColor.r));
   outgoingLight+=mix(vec3(.76,.42,.165),vec3(.38,.53,.65),smoothstep(.85,.92,dice))*windowIntensity*glass7*step(.70,dice)*(.64+.33*dice);
   #include <opaque_fragment>`);
 };m.customProgramCacheKey=()=> 'MX-evening-7';
}
function renderView(moving){
 resolution(moving);lod(moving);
 scene.fog.density=viewSky?.000225:.00014+.00022*Math.exp(-cam.position.y/300);
 cam.near=clamp((cam.position.y-levelAt(cam.position))*.033,.19,32);cam.updateProjectionMatrix();cam.updateMatrixWorld();
 planet.prepareFrame(ren.getPixelRatio());
 trackShadows8(moving);
 ren.info.reset();ren.render(scene,cam);diagnostics();
}
async function load(){
 if(!window.DecompressionStream)throw Error('浏览器不支持离线解压');const zipped=await modelPayload();progress.value=74;
 const buf=await new Response(new Blob([zipped]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
 const src=new DataView(buf),size=src.getUint32(12,true);let doc=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,20,size)));
 // Convert standard repeated GLB nodes to fast local GPU instancing for the web view.
 const roots=doc.scenes[0].nodes,idx=roots.pop(),tr=doc.nodes[idx],batch=new Map();
 for(let j of tr.children){let n=doc.nodes[j],a=batch.get(n.mesh)||[];a.push(new T.Matrix4().compose(new V(...n.translation),new T.Quaternion(...n.rotation),new V(...n.scale)));batch.set(n.mesh,a)}
 doc.nodes.length=idx;for(let [mesh,a] of batch){roots.push(doc.nodes.length);doc.nodes.push({name:'proto'+mesh,mesh,extras:{treeId:mesh,species:Number(doc.meshes[mesh].name?.slice(4))}})}
 let json=new TextEncoder().encode(JSON.stringify(doc));if(json.length>size)throw Error('树木批处理失败');let dst=new Uint8Array(buf,20,size);dst.fill(32);dst.set(json);
 progress.value=84;status.textContent='正在载入建筑、绿化与铺地…';const gltf=await new GLTFLoader().parseAsync(buf,'');land=gltf.scene;
 makeGroves(batch);
 scene.add(land);land.updateMatrixWorld(true);const cache=new Map();land.traverse(o=>{if(!o.isMesh)return;let m=o.material;if(planet.attach(o,m))return;if(!cache.has(m)){
   const mat=new T.MeshLambertMaterial({map:m.map,color:m.color,vertexColors:true,side:T.DoubleSide,name:m.name});if(mat.map){mat.map.minFilter=T.LinearMipmapLinearFilter;mat.map.magFilter=T.LinearFilter;mat.map.generateMipmaps=true;textures.add(mat.map)}
   if(m.name.startsWith('字牌')||m.name==='塑胶跑道与球场'){mat.polygonOffset=true;mat.polygonOffsetFactor=-1;mat.polygonOffsetUnits=-2}
   if(m.name==='景观铺地')fieldSurface(mat);else if(m.name==='DistrictGround')planet.apron(mat);else if(['学院','砂岩','幕墙','公寓','北区','高窗','学舍','红砖','周转','实验'].includes(m.name))litWindows(mat);mat.shadowSide=T.DoubleSide;cache.set(m,mat)}o.material=cache.get(m);o.receiveShadow=true;o.castShadow=!o.userData.outer7&&m.name!=='景观铺地'&&m.name!=='water'&&!m.name.startsWith('字牌')&&m.name!=='塑胶跑道与球场';
 if(!o.isInstancedMesh)distantGeometry(o);
 if(m.name==='water'){o.geometry.computeBoundingBox();if(o.geometry.boundingBox.getSize(new V()).x<280)waterNear=o;}
 });
 if(waterNear){const g=waterNear.geometry.clone();g.applyMatrix4(waterNear.matrixWorld);g.translate(0,-11.972,0);g.rotateX(pi/2);const s=Reflector.ReflectorShader;
 const shader={...s,fragmentShader:s.fragmentShader.replace('vec4 base = texture2DProj( tDiffuse, vUv );','vec4 uv=vUv;vec2 p=uv.xy/uv.w;uv.y+=uv.w*.0014*sin(1751.*p.y+3.*sin(43.*p.x));vec4 base=texture2DProj(tDiffuse,uv);').replace('blendOverlay( base.rgb, color )','mix(vec3(.041,.197,.213),base.rgb*vec3(.79,.91,.96),.58)')};
 mirror=new Reflector(g,{textureWidth:960,textureHeight:576,clipBias:.001,multisample:0,shader});if(!ren.extensions.has('EXT_color_buffer_float')&&!ren.extensions.has('EXT_color_buffer_half_float'))mirror.getRenderTarget().texture.type=T.UnsignedByteType;
 mirror.material.side=T.DoubleSide;mirror.rotation.x=-pi/2;mirror.position.y=11.993;scene.add(mirror)}
 progress.value=94;status.textContent='正在准备'+profiles[requestedQuality()==='auto'?recommended:requestedQuality()].name+'画面…';
}
