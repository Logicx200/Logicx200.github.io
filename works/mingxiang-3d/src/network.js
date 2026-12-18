// V9 progressive rendering. A section is replaced only after decoding the entire
// replacement. Losing the network never tears down a working layer or camera.
const net9=window.MX9, config9=net9.cfg, ready9=new Set(), groups9=new Map(),maps9=new Map(),materials9=new Map();

const nextFrame9=()=>new Promise(resolve=>requestAnimationFrame(()=>resolve()));
let manual9=false;
function makeTex9(bitmap){const t=new T.Texture(bitmap);t.flipY=false;t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.generateMipmaps=true;t.anisotropy=Math.min(profiles[tier].aniso,ren.capabilities.getMaxAnisotropy()||1);t.needsUpdate=true;textures.add(t);return t}
function newMap9(name,bitmap){
 const prev=maps9.get(name),t=makeTex9(bitmap);maps9.set(name,t);
 const existing=materials9.get(name);if(existing){const change=!existing.map;existing.map=t;if(change)existing.needsUpdate=true}
 if(prev){textures.delete(prev);prev.dispose();if(prev.image?.close)prev.image.close()}
}
function surface9(key){
 if(materials9.has(key))return materials9.get(key);
 const color=key==='slab'?0xd0c9bb:key==='flag'?0xb93332:key.startsWith('字牌')&&!maps9.has(key)?0x8b5134:0xffffff;
 const m=new T.MeshLambertMaterial({name:key,color,side:T.DoubleSide,vertexColors:true,map:maps9.get(key)||null});m.shadowSide=T.DoubleSide;
 if(key.startsWith('字牌')||key==='塑胶跑道与球场'){m.polygonOffset=true;m.polygonOffsetFactor=-1;m.polygonOffsetUnits=-2}
 if(key==='景观铺地')fieldSurface(m);else if(key==='DistrictGround')planet.apron(m);else if(['学院','砂岩','幕墙','公寓','北区','高窗','学舍','红砖','周转','实验'].includes(key))litWindows(m);
 materials9.set(key,m);return m;
}
function placeMesh9(o,key){
 const mat=o.material;
 if(planet.attach(o,mat))return;
 o.receiveShadow=true;o.castShadow=!o.userData.outer7&&key!=='景观铺地'&&key!=='water'&&!key.startsWith('字牌')&&key!=='塑胶跑道与球场';
 if(key==='water'&&o.name.includes('明向湖'))waterNear=o;
}
function decode9(buffer){
 const u=new Uint8Array(buffer),v=new DataView(buffer),n=v.getUint32(0,true);if(n<1||n>1024*1024)throw Error('模型目录无效');
 const meta=JSON.parse(new TextDecoder().decode(u.subarray(4,4+n)));let at=4+n;
 function take(len){let r=new Uint8Array(buffer,at,len);at+=len;return r}
 function delta(count,dims,scale=0){
  const a=scale?new Float32Array(count*dims):(count>65535?new Uint32Array(count):new Uint16Array(count));
  for(let j=0;j<dims;j++){
   const p=take(count),q=take(count),r=take(count),s=take(count);let x=0;
   for(let i=0,b=j;i<count;i++,b+=dims){x=(x+(p[i]|q[i]<<8|r[i]<<16|s[i]<<24))|0;a[b]=scale?x/scale:x}
  }
  return a;
 }
 const specs=[];
 for(const [zone,name,material,verts,indices,scale,uv] of meta.mesh){
  const positions=delta(verts,3,scale),index=delta(indices,1),rgb=new Uint8Array(verts*3);
  for(let j=0;j<3;j++){const plane=take(verts);for(let i=0,b=j;i<verts;i++,b+=3)rgb[b]=plane[i]}
  let tex=uv?delta(verts,2,65536):null;
  if(zone==='ground'&&!tex){tex=new Float32Array(2*verts);for(let i=0;i<verts;i++){tex[i*2]=(positions[i*3]/.944+820)/1600;tex[i*2+1]=(positions[i*3+2]/.944+840)/1600}}
  specs.push({name,zone,material,positions,index,rgb,tex});
 }
 let grid,roofs;
 if(meta.grid){grid=new Int16Array(take(meta.gridBytes).slice().buffer);roofs=take(meta.obBytes).slice()}
 const images=meta.images.map(([name,len])=>[name,take(len)]);
 if(at!==u.length)throw Error('模型分区长度不匹配');
 return {specs,images,grid,roofs,trees:meta.trees};
}
async function image9(bytes){
 const blob=new Blob([bytes],{type:bytes[0]===137?'image/png':bytes[0]===82?'image/webp':'image/jpeg'});
 if(typeof createImageBitmap==='function'){try{return await createImageBitmap(blob,{colorSpaceConversion:'none',imageOrientation:'none'})}catch{}}
 const url=URL.createObjectURL(blob);try{const im=new Image();im.src=url;await im.decode();return im}finally{URL.revokeObjectURL(url)}
}
function roughLand9(grid,roofs){
 const g=new T.PlaneGeometry(1600*.944,1600*.944,200,200);g.rotateX(-pi/2);const p=g.attributes.position,uv=g.attributes.uv;
 const c=new Uint8Array(p.count*3);c.fill(255);g.setAttribute('color',new T.BufferAttribute(c,3,true));
 for(let i=0;i<p.count;i++){p.setXYZ(i,p.getX(i)-20*.944,grid[i]/20,p.getZ(i)-40*.944);uv.setY(i,1-uv.getY(i))}
 g.computeVertexNormals();const ob=new T.Mesh(g,surface9('景观铺地'));ob.name='简模 · 校园铺地';ob.receiveShadow=true;
 nav=new Uint8Array(npx);navHeights=new Uint16Array(npx);
 for(let z=0;z<1520;z++){
  const row=Math.floor((z+40)/8)*201,b=((z+40)%8)/8,ix=Math.floor(z/5)*232;
  for(let x=0,i=z*stride;x<1160;x++,i++){
   const j=row+Math.floor((x+210)/8),a=((x+210)%8)/8;
   navHeights[i]=Math.max(0,Math.round(22+5*((1-b)*(grid[j]*(1-a)+grid[j+1]*a)+b*(grid[j+201]*(1-a)+grid[j+202]*a))));nav[i]=roofs[ix+Math.floor(x/5)];
  }
 }
 return ob;
}
function shellTrees9(items){
 const geo=proxyTree(),mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});const inst=new T.InstancedMesh(geo,mat,items.length);inst.name='Grove LOD';
 items.forEach(([k,x,y,z,r,h],i)=>{const m=new T.Matrix4().makeScale(r,h,r).setPosition(x,y,z);inst.setMatrixAt(i,m);inst.setColorAt(i,new T.Color(k===10||k===11?0xd88d98:[0x497850,0x849a5a,0x5d8d56,0x789251][k%4]))});inst.computeBoundingSphere();return inst;
}
function fullTrees9(models,items){
 const batch=new Map();
 for(const [id,x,y,z,s,a] of items){if(!batch.has(id))batch.set(id,[]);batch.get(id).push(new T.Matrix4().makeRotationY(a).scale(new V(s,s,s)).setPosition(x,y,z))}
 for(const m of models){const id=Number(m.name.slice(4));m.userData.treeId=m.userData.species=id;land.add(m)}
 makeGroves(batch);
}
function removeShell9(key){const g=groups9.get(key);if(!g)return;land.remove(g);g.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.isInstancedMesh){o.dispose();o.material.dispose()}});groups9.delete(key)}
async function mount9(key,buf){
 if(key==='sky'){
  await planet.load(buf);
  for(const [i,hip,n] of atlas.names)if(hip===11767||planet.cat.attr[i*2]<1.65)$('scAim').add(new Option(n,'s'+i));
  if(!viewSky)planet.regular(dusk);changed=true;return;
 }
 if(key==='nav'){
  if(buf.byteLength!==3*npx)throw Error('导航数据无效');nav=new Uint8Array(buf,0,npx);navHeights=new Uint16Array(npx);
  const lo=new Uint8Array(buf,npx,npx),hi=new Uint8Array(buf,2*npx,npx);
  for(let i=0,v=0;i<npx;i++){if(i%stride===0)v=0;v=(v+lo[i]+(hi[i]<<8))&65535;navHeights[i]=v}
  buildLabels();changed=true;return;
 }
 const {specs,images,grid,roofs,trees}=decode9(buf),simple=key==='shell';
 const decoded=await Promise.all(images.map(async ([name,b])=>[name,await image9(b)]));
 for(const [name,bm] of decoded){newMap9(name,bm);if(name.startsWith('字牌')&&materials9.has(name))materials9.get(name).color.set(0xffffff)}
 const staged=new Map(),models=[];
 function attach(zone,o){if(!staged.has(zone)){const g=new T.Group();g.name=zone;staged.set(zone,g)}staged.get(zone).add(o)}
 let checkpoint=performance.now();
 for(const s of specs){
  const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(s.positions,3));g.setAttribute('color',new T.BufferAttribute(s.rgb,3,true));g.setIndex(new T.BufferAttribute(s.index,1));
  if(s.tex)g.setAttribute('uv',new T.BufferAttribute(s.tex,2));
  g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();
  const o=new T.Mesh(g,surface9(s.material));o.name=s.name;o.userData.zone9=s.zone;o.userData.shell9=simple;
  if(key==='trees')models.push(o);else{placeMesh9(o,s.material);attach(s.zone,o);if(!simple&&s.zone!=='rim')distantGeometry(o)}
  if(!simple&&performance.now()-checkpoint>12){await nextFrame9();checkpoint=performance.now()}
 }
 if(simple){attach('ground',roughLand9(grid,roofs));attach('trees',shellTrees9(trees))}
 else if(key==='trees'){fullTrees9(models,trees);removeShell9('trees')}
 for(const [k,g] of staged){if(simple)groups9.set(k,g);else removeShell9(k);land.add(g)}
 land.updateMatrixWorld(true);shadowReq=changed=true;
}
// Queue visible regions first; the other small regions are filled when idle.
const standard9=Object.keys(config9).filter(s=>!['engine','shell','sky','hd'].includes(s));
const queue9=new Set(),pending9=new Map(),failures9=new Map(),urgent9=new Set();
let downloading9=false,paused9=!!navigator.connection?.saveData,request9=null,reveal9=false,mini9=false,started9=0,flash9=0,wasDone9=false;
const maxHD9=()=>ren.capabilities.maxTextureSize>=8192;
function prefer9(){
 const x=cam.position.x/.944+810,z=cam.position.z/.944+1000;
 const t=walk||viewSky?[x,z]:[(flying?.t||ctrl.target).x/.944+810,(flying?.t||ctrl.target).z/.944+1000];
 function score(k){
  const c=config9[k].center;
  if(urgent9.has(k))return -20000+[...urgent9].indexOf(k);
  if(!c)return ({trees:200,nav:297,facade:465,ground:509,paving:565,town:385,rim:720,street:363,hd:10000,sky:11000})[k]??602;
  return Math.min(Math.hypot(c[0]-t[0],c[1]-t[1]),Math.hypot(c[0]-x,c[1]-z)+48)+config9[k].size/5100;
 }
 return [...queue9].filter(k=>!pending9.has(k)&&!failures9.has(k)&&(!paused9||urgent9.has(k))&&(k!=='hd'||ready9.has('paving'))).sort((a,b)=>score(a)-score(b))[0];
}
function text9(el,txt){if(el.textContent!==txt)el.textContent=txt}
function status9(){
 if(!downloading9)return;
 const area=$('load9'),brief=$('brief9'),bar=$('bar9'),extra=$('extra9'),button=$('pause9'),retry=$('retry9'),hd=$('hd9');
 const showHD=queue9.has('hd');
 const keys=request9?request9.keys:standard9.concat(showHD||ready9.has('hd')?['hd']:[]);
 const s=net9.stats(keys);const active=[...pending9.keys()],miss=[...failures9.keys()].filter(k=>!request9||request9.keys.includes(k)),waiting=!navigator.onLine&&!net9.inline;
 const finished=keys.every(k=>ready9.has(k))&&!queue9.size;
 const stopped=paused9&&!urgent9.size;const front=request9&&[...request9.keys].some(k=>!ready9.has(k));
 const current=active.find(k=>urgent9.has(k))||active[0];let msg=current?'正补齐'+config9[current].title:'正在准备';
 if(front)msg=request9.name;else if(stopped)msg='已暂停 · 可继续浏览';
 if(s.bytes===s.total&&!finished&&!stopped&&!front)msg='正在整理场景';
 if(miss.length)msg=waiting?'已离线 · 现有地图可用':'部分资源未载入 · 可重试';
 else if(waiting&&!finished)msg='等待网络 · 现有地图可用';
 else if(!finished&&s.stalled>5&&!stopped&&s.bytes<s.total)msg='网络较慢 · 地图仍可操作';
 if(finished)msg=ready9.has('hd')?'高清地图已就绪':'地图细节已就绪';
 if(finished&&!wasDone9){flash9=performance.now();wasDone9=true}
 if(!finished)wasDone9=false;
 const folded=!reveal9&&(mini9||performance.now()-started9>6100)&&!front&&(mini9||(!miss.length&&!waiting));
 area.hidden=finished&&!reveal9&&performance.now()-flash9>3500;
 area.classList.toggle('folded',folded);area.classList.toggle('issue',!!miss.length||waiting);
 area.classList.toggle('special',!!front);area.classList.toggle('complete',finished);
 const percent=finished?100:Math.min(s.pct,99);if(!finished&&!front&&!stopped&&!miss.length&&!waiting)msg='细节 · '+msg; text9(brief,msg);text9($('pct9'),percent+'%');bar.style.width=percent+'%';area.classList.toggle('pulse9',!stopped&&!waiting&&!finished&&!miss.length);
 $('toggle9').setAttribute('aria-expanded',String(!folded));
 let more=s.detail;
 if(finished)more=(net9.inline?'离线版 · ':s.cache>0?'已从缓存复用 '+net9.fmt(s.cache)+' · ':'')+(ready9.has('sky')?'星图已载入':'星图按需加载');
 else if(stopped)more=net9.fmt(s.bytes)+' / '+net9.fmt(s.total)+' · 已保留下载进度';
 if(miss.length)more=config9[miss[0]].title+'暂未完成，已保留其他内容。';
 else if(front&&!waiting&&s.stalled<5){const w=net9.stats(request9.keys);more=w.detail}
 if(!front&&!stopped&&!finished&&!miss.length&&s.stalled>5)more=net9.fmt(s.bytes)+' / '+net9.fmt(s.total)+' · 已等待 '+Math.floor(s.stalled)+' 秒';
 text9(extra,more);text9($('note9'),miss.length?'网络恢复后可点「重试」，无需刷新页面。':front?'可继续浏览，准备好后自动打开。':finished?'当前地图可直接使用。':stopped?'已保留当前画面，点「继续加载」补齐细节。':'三维已可用，可拖动、缩放和搜索地点。');
 button.hidden=finished||!!front;retry.hidden=!miss.length;hd.hidden=!maxHD9()||showHD||ready9.has('hd')||!!front;
 text9(button,paused9?'继续加载':'暂停加载');$('skip9').hidden=!front;
}
function more9(keys){for(const k of keys)if(!ready9.has(k))queue9.add(k);pump9()}
function pump9(){
 if(!downloading9)return;
 const max=navigator.connection?.effectiveType?.includes('2g')?1:2;
 while(pending9.size<max){const key=prefer9();if(!key)break;
  const ctl=new AbortController();pending9.set(key,ctl);
  (async()=>{try{
   const data=await net9.unzip(key,ctl.signal);
   await mount9(key,data);ready9.add(key);net9.release(key);queue9.delete(key);urgent9.delete(key);
   if(key==='ground'&&waterNear&&!mirror)reflect9();
   if(request9&&request9.keys.every(k=>ready9.has(k))){const fn=request9.fn;request9=null;urgent9.clear();reveal9=false;mini9=true;queueMicrotask(fn)}
  }catch(e){if(!ctl.signal.aborted){failures9.set(key,e.message||'传输中断');console.warn('地图资源',key,e)}}
  finally{pending9.delete(key);status9();setTimeout(pump9,30)}})();
 }
 status9();
}
function ask9(keys,name,fn){
 const need=keys.filter(k=>!ready9.has(k));if(!need.length)return false;
 if(request9&&request9.name!==name)abortRequest9();
 if(request9?.name===name&&!need.some(k=>failures9.has(k))){request9.fn=fn;reveal9=true;more9(need);return true}
 request9={keys:need,name,fn};urgent9.clear();for(const k of need){urgent9.add(k);failures9.delete(k)}
 for(const [k,c] of pending9)if(!urgent9.has(k)&&(pending9.size>=2||navigator.connection?.effectiveType?.includes('2g'))&&config9[k].size-net9.record(k).bytes>150000){c.abort();break}
 reveal9=true;more9(need);return true;
}
function abortRequest9(){if(!request9)return;
 for(const k of request9.keys)if(k==='sky'||paused9){pending9.get(k)?.abort();if(k==='sky'){failures9.delete(k);queue9.delete(k)}}
 request9=null;urgent9.clear();reveal9=false;mini9=true;status9()}
function tryAgain9(){failures9.clear();if(!request9)paused9=false;reveal9=false;mini9=false;started9=performance.now();pump9()}
function begin9(){
 if(downloading9)return;downloading9=true;started9=performance.now();
 const area=$('load9');area.hidden=false;
 $('toggle9').onclick=()=>{if(area.classList.contains('folded')){reveal9=true;mini9=false}else if(wasDone9){reveal9=false;flash9=0}else{reveal9=false;mini9=true}status9()};
 $('pause9').onclick=()=>{paused9=!paused9;if(paused9){for(const [k,c] of pending9)if(!urgent9.has(k))c.abort()}else pump9();status9()};
 $('retry9').onclick=tryAgain9;$('skip9').onclick=abortRequest9;
 $('hd9').onclick=()=>{paused9=false;more9(['hd']);status9()};
 $('manage9').onclick=()=>{$('levels').hidden=true;$('quality').setAttribute('aria-expanded','false');reveal9=true;status9()};
 $('plan9').onclick=()=>{if(viewSky||picking8||proofEditor.open()){toast('请先退出星空、选点或校对。');return}abortRequest9();cancel();$('levels').hidden=true;$('quality').setAttribute('aria-expanded','false');window.MX9.showPlan()};
 window.addEventListener('online',()=>{failures9.clear();pump9()});window.addEventListener('offline',status9);setInterval(status9,400);
 for(const k of standard9)queue9.add(k);
 if(net9.inline||preference==='fine')if(maxHD9())queue9.add('hd');
 if(net9.inline)paused9=false;
 pump9();
}
function maybeHD9(){if(!downloading9||!maxHD9()||ready9.has('hd')||queue9.has('hd')||paused9||!ready9.has('paving'))return;
 if(tier==='fine'&&(preference==='fine'||(!navigator.connection?.saveData&&net9.stats(standard9).rate>550000&&cam.position.y<80)))more9(['hd']);
}
