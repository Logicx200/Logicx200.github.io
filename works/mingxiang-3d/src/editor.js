// V9 · Label corrections live separately from the immutable model and tour data.
// Keep the data boundary DOM-free: ref/editor-test.mjs exercises this exact code.
function placeBook(source){
 const format='tyut-mingxiang-place-edits',version=1,maxBytes=256*1024,maxAdded=160;
 const base=source.map(s=>s.slice());
 const keys=base.map(s=>{const [x,z]=s[5]||s[3];return s[0]+'@'+x+','+z});
 const byKey=new Map(keys.map((key,i)=>[key,i]));
 const empty=()=>({format,version,grid:'明向校区｜x 向东，z 向南，1 格 = 0.944 m；height 为相对地面高度（米）',changes:[],added:[]});
 function check(ok,message){if(!ok)throw new Error(message)}
 function text(value,max,optional=false){
  check(typeof value==='string'&&value.length<=max&&!/[\u0000-\u001f\u007f-\u009f\u2028-\u202e\u2066-\u2069\ud800-\udfff]/u.test(value),optional?'备注请使用单行文字，最多 160 字。':'名称请使用单行文字，最多 40 字。');
  const s=value.trim();check(optional||s.replace(/[\s\u200b-\u200f\u2060]/g,'').length,'请填写地点名称。');return s;
 }
 function validPoint({x,z,height}){
  return [x,z,height].every(Number.isFinite)&&x>=201&&x<=1357&&z>=201&&z<=1717&&height>=-60&&height<=120;
 }
 function validate(doc){
  check(doc?.format===format&&doc.version===version,'不是明向校区 V9 支持的地名修改文件。');
  check(Array.isArray(doc.changes)&&Array.isArray(doc.added),'文件缺少 changes 或 added 列表。');
  check(doc.changes.length<=base.length&&doc.added.length<=maxAdded,'地点过多，最多可新建 '+maxAdded+' 处。');
  const out=empty(),seen=new Set();
  const noteOf=r=>{const note=text(r.note===undefined?'':r.note,160,true);return note?{note}:{}};
  for(const r of doc.changes){
   const i=byKey.get(r?.key);
   check(i!==undefined&&base[i][0]===r.originalName,'原地点与此版本不匹配，请核对文件来源。');
   check(!seen.has(r.key),'文件中存在重复的原地点。');seen.add(r.key);
   const row={key:keys[i],originalName:base[i][0],newName:text(r.newName,40),...noteOf(r)};
   if(row.newName!==row.originalName||row.note)out.changes.push(row);
  }
  for(const r of doc.added){
   check(typeof r?.id==='string'&&/^m-[a-zA-Z0-9_-]{1,60}$/.test(r.id)&&!seen.has(r.id),'自建点编号无效或重复。');seen.add(r.id);
   check(validPoint(r),'自建点坐标或高度超出校区范围。');
   out.added.push({id:r.id,name:text(r.name,40),x:r.x,z:r.z,height:r.height,...noteOf(r)});
  }
  return out;
 }
 function parse(raw){
  check(typeof raw==='string'&&raw.trim(),'文件为空，未做修改。');
  check(raw.length<=maxBytes&&new TextEncoder().encode(raw).length<=maxBytes,'文件超过 256 KB。');
  let doc;try{doc=JSON.parse(raw.trim())}catch{throw new Error('JSON 格式错误，请选择完整的修改文件。')}
  return validate(doc);
 }
 function materialize(doc){
  const result=base.map(s=>s.slice());
  for(const r of doc.changes){
   const s=result[byKey.get(r.key)];if(r.originalName!==r.newName)s[0]=s[8]=r.newName;
  }
  for(const {name,x,z,height,note} of doc.added){
   const anchor=[x,z,height];
   result.push([name,note||'自建地点 · 可在「地名校对」中移动或编辑。',[x+38,z+62,Math.max(0,height)+60],anchor,'自建标记',anchor,'自建','',name]);
  }
  return result;
 }
 return {base,keys,byKey,empty,validate,parse,materialize,validPoint,maxBytes};
}

// Only the reconstructed land is eligible. The sky, backdrop, mirror, tree
// instances and both Grove LODs are never ray targets. The hidden water mesh
// is still the physical lake surface when the reflector is drawing instead.
function proofHit(root,camera,rect,clientX,clientY,ground){
 const ray=new T.Raycaster(),objects=[];
 camera.updateMatrixWorld();
 ray.setFromCamera({x:2*(clientX-rect.left)/rect.width-1,y:1-2*(clientY-rect.top)/rect.height},camera);
 const cos=ray.ray.direction.dot(camera.getWorldDirection(new V()));
 ray.near=camera.near/cos;ray.far=camera.far/cos;
 function collect(o){
  if(o.userData?.outer7||o.isInstancedMesh||o.userData?.treeId!==undefined||/^Grove(?: LOD)?$/.test(o.name)||(!o.visible&&o!==waterNear))return;
  if(o.isMesh)objects.push(o);
  for(const child of o.children)collect(child);
 }
 collect(root);
 const hit=ray.intersectObjects(objects,false)[0];if(!hit)return null;
 const zone=hit.object.userData.zone9;
 if(hit.object.userData.shell9&&config9[zone]&&!ready9.has(zone))return {upgrade:zone};
 const round=n=>Math.round(n*1000)/1000;
 const x=round(hit.point.x/.944+810),z=round(hit.point.z/.944+1000);
 // site[5] is in grid units with a height relative to the sampled terrain.
 return {x,z,height:round(hit.point.y-ground(loc(x,z)))};
}

const proofEditor=(()=>{
 const book=placeBook(sites),storeKey='tyut.mingxiang.place-edits.v8_1.1',history=[];
 const count=book.base.length;
 let doc=book.empty(),selected=0,point=null,fresh=false,picking='',pointer=null,blockUntil=0,dirty=false,storageOK=true;
 const open=()=>!$('proof').hidden;
 const active=()=>open()?(fresh?-1:selected):id;
 const keyAt=i=>book.keys[i]??doc.added[i-count]?.id;
 function indexFor(key){const i=book.byKey.get(key);if(i!==undefined)return i;const j=doc.added.findIndex(m=>m.id===key);return j<0?-1:count+j}
 const currentChange=()=>doc.changes.find(r=>r.key===book.keys[selected]);
 const canLeave=()=>!dirty||window.confirm('此项还没有应用。要放弃这次输入并继续吗？');
 const total=d=>d.changes.length+d.added.length;
 function report(){
  $('proofRaw').hidden=true;const status=$('proofStatus');status.classList.toggle('warn',!storageOK||dirty);
  status.textContent='校对 '+doc.changes.length+' · 新建 '+doc.added.length+'　'+(dirty?'当前项待应用':storageOK?(total(doc)?'本机草稿已保存':'应用后自动存本机草稿'):'')+(!storageOK?' 仅本次有效，请导出备份':'');
  $('proofUndo').disabled=!history.length&&!dirty;
  $('proofReset').disabled=!dirty&&selected<count&&!currentChange();
 }
 function store(){
  try{localStorage.setItem(storeKey,JSON.stringify(doc));storageOK=true}catch{storageOK=false}
  report();
 }
 function sync(){
  sites.splice(0,sites.length,...book.materialize(doc));
  if(namedView){const s=sites[id];$('name').textContent=s[0];$('desc').textContent=s[1];$('eyebrow').textContent=String(id+1).padStart(2,'0')+'　/　'+s[4]}
  buildLabels();search();changed=true;
 }
 function coordinates(){
  $('proofCoords').hidden=!point;
  if(point)$('proofCoords').textContent='网格 '+point.x+'，'+point.z+' · 相对地面 '+point.height+' m';
 }
 function select(i,newPoint=null){
  selected=i;fresh=!!newPoint;dirty=fresh;
  const custom=fresh||i>=count,s=sites[i],item=custom?doc.added[i-count]:currentChange();
  point=newPoint||(custom?item:null);
  $('proofName').value=fresh?'':s[0];$('proofNote').value=fresh?'':item?.note||'';
  $('proofTarget').textContent=fresh?'新建标记':custom?'自建 · '+s[0]:'原名 · '+book.base[i][0];
  $('proofGo').hidden=fresh;$('proofMove').hidden=!custom;
  $('proofReset').textContent=fresh?'取消新建':custom?'删除':'还原此项';
  $('proofApply').textContent=fresh?'应用新标记':'应用修改';
  coordinates();report();$('proof').scrollTop=0;changed=true;
 }
 function replace(next,focusKey,remember=true){
  const viewKey=keyAt(id);
  if(remember){history.push({doc,key:fresh?viewKey:keyAt(selected)});if(history.length>30)history.shift()}
  doc=next;const view=indexFor(viewKey);
  if(view<0){namedView=false;$('name').textContent='自由视角';$('desc').textContent='点击「地点」选择下一站。';$('eyebrow').textContent='EXPLORE　/　自由浏览'}
  id=view<0?parkSpot:view;
  sync();const focus=indexFor(focusKey);select(focus<0?id:focus);store();
  if(open())enableTags('全部');
 }
 function endPick(){
  picking='';pointer=null;document.body.classList.remove('picking');$('proofPick').hidden=true;changed=true;
 }
 function toggle(){
  const show=!open();if(!show&&!canLeave())return;
  endPick();$('places').hidden=true;$('proof').hidden=!show;document.body.classList.toggle('proofing',show);
  $('proofOpen').setAttribute('aria-expanded',String(show));$('proofOpen').classList.toggle('on',show);
  if(show){cancel();keys={};select(id);enableTags('全部');if(!storageOK)toast('浏览器未允许本地草稿，请及时导出修改 JSON。',4000)}
  else{dirty=false;$('proofPin').hidden=true;stage.focus({preventScroll:true})}
  changed=true;
 }
 function choose(i){
  if(!open())return false;
  $('places').hidden=true;$('search').blur();
  if(canLeave()){cancel();endPick();select(i);enableTags('全部')}
  return true;
 }
 function startPick(action){
  if(ask9(['ground','nav'],'正在准备精确标注',()=>{if(open())startPick(action)}))return;
  if(action==='add'&&!canLeave())return;
  cancel();keys={};picking=action;pointer=null;$('places').hidden=true;$('proofPick').hidden=false;
  $('proofPickTitle').textContent=action==='add'?'新建 · 点击场景确定位置':'移位 · 点击场景选择新位置';
  document.body.classList.add('picking');$('proof').scrollTop=0;stage.focus({preventScroll:true});changed=true;
 }
 function pickEvents(){
  stage.addEventListener('pointerdown',e=>{
   pointer=picking&&e.button===0&&e.isPrimary&&!seq?{x:e.clientX,y:e.clientY,id:e.pointerId}:null;
  });
  const moved=e=>!pointer||pointer.id!==e.pointerId||Math.hypot(pointer.x-e.clientX,pointer.y-e.clientY)>5;
  stage.addEventListener('pointermove',e=>{if(moved(e))pointer=null});
  stage.addEventListener('pointercancel',()=>pointer=null);
  stage.addEventListener('pointerup',e=>{
   if(!picking||moved(e)||seq||!open()||$('interact').hidden)return;
   pointer=null;blockUntil=performance.now()+700;
   const hit=proofHit(land,cam,stage.getBoundingClientRect(),e.clientX,e.clientY,levelAt);
   if(hit?.upgrade){ask9([hit.upgrade],'正在精细化标注区域',()=>{if(picking&&open())toast('已换为精细模型，请再次点击标注位置。')});return}
   if(!hit||!book.validPoint(hit)){toast('没有选中校内表面，请点近处的楼顶、墙面或地面。');return}
   const create=picking==='add';endPick();
   if(create){select(id,hit);$('proofName').focus({preventScroll:true})}
   else{point=hit;dirty=true;coordinates();report()}
   $('proofApply').scrollIntoView({block:'nearest'});
  });
  window.addEventListener('blur',()=>pointer=null);
 }
 function apply(e){
  e.preventDefault();const name=$('proofName').value.trim(),note=$('proofNote').value.trim();
  let key=keyAt(selected),next={...doc};
  if(fresh||selected>=count){
   if(fresh)key='m-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,10);
   const row={id:key,name,x:point.x,z:point.z,height:point.height,note};
   next.added=fresh?[...doc.added,row]:doc.added.map(m=>m.id===key?row:m);
  }else{
   const row={key,originalName:book.base[selected][0],newName:name,note};
   next.changes=currentChange()?doc.changes.map(m=>m.key===key?row:m):[...doc.changes,row];
  }
  try{next=book.validate(next)}catch(err){toast(err.message);return}
  if(JSON.stringify(next)===JSON.stringify(doc)){select(selected);toast('此项没有变化。');return}
  replace(next,key);$('proofName').blur();$('proofNote').blur();
  toast(storageOK?'标注已应用 · 草稿已存本机':'已应用，但无法保存本机草稿，请导出修改 JSON。');
 }
 function reset(){
  if(fresh){select(id);return}
  if(selected>=count&&!window.confirm('删除这个自建标记？可用「撤销」找回。'))return;
  const key=keyAt(selected);
  if(selected<count&&!currentChange()){select(selected);return}
  replace({...doc,changes:doc.changes.filter(r=>r.key!==key),added:doc.added.filter(r=>r.id!==key)},key);
 }
 function undo(){
  if(dirty){select(fresh?id:selected);return}
  const last=history.pop();if(last)replace(last.doc,last.key,false);
 }
 function download(){
  if(dirty){toast('请先应用当前修改，或点「撤销」取消输入。');return}
  if(!total(doc)){toast('尚无修改。请先校对地名或新建标记。');return}
  try{
   const blob=new Blob([JSON.stringify(doc,null,2)+'\n'],{type:'application/json;charset=utf-8'});
   if(blob.size>book.maxBytes){toast('修改文件超过 256 KB，请缩短部分备注再导出。');return}
   const a=document.createElement('a');a.href=URL.createObjectURL(blob);
   a.download='明向校区-V9-地名修改-'+new Date().toISOString().replace(/[-:]/g,'').slice(0,15)+'.json';
   document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
   toast('请将下载的 JSON 文件发回给我即可。',4000);
  }catch{toast('下载不可用，请用新版 Edge 或 Chrome 打开。')}
 }
 async function readFile(){
  const input=$('proofFile'),file=input.files?.[0];input.value='';if(!file)return;
  if(file.size>book.maxBytes){toast('文件超过 256 KB，请选择导出的修改 JSON。');return}
  let next;try{next=book.parse(await file.text())}catch(err){toast('导入失败：'+err.message,4500);return}
  if(!total(next)){toast('文件没有有效修改，保留当前草稿。');return}
  if(!open()||!window.confirm('导入 '+next.changes.length+' 项校对、'+next.added.length+' 个自建标记？\n将替换当前草稿及未应用输入，不会合并。可用「撤销」还原上次草稿。'))return;
  endPick();replace(next,next.changes[0]?.key??next.added[0].id);
  toast(storageOK?'导入完成，已更新本机草稿。':'已导入，但仅本次有效，请导出备份。');
 }
 function project(){
  const pin=$('proofPin');pin.hidden=true;
  if(!open()||!point||picking||!dirty||seq)return;
  const q=relative([point.x,point.z,point.height]).project(cam);
  if(Math.abs(q.x)>1||Math.abs(q.y)>1||Math.abs(q.z)>1)return;
  pin.hidden=false;pin.style.left=(q.x+1)*50+'%';pin.style.top=(1-q.y)*50+'%';
 }
 function init(){
  try{
   const raw=localStorage.getItem(storeKey);
   if(raw){try{doc=book.parse(raw)}catch{toast('旧草稿格式不匹配，本次未载入。',4500)}}
   localStorage.setItem(storeKey+'.probe','1');localStorage.removeItem(storeKey+'.probe');
  }catch{storageOK=false}
  sync();pickEvents();
  $('proofOpen').onclick=$('proofClose').onclick=toggle;
  $('proofFind').onclick=()=>{ $('places').hidden=true;$('menu').click() };
  $('proofGo').onclick=()=>go(selected);
  $('proofAdd').onclick=()=>startPick('add');$('proofMove').onclick=()=>startPick('move');$('proofCancel').onclick=endPick;
  $('proofForm').onsubmit=apply;$('proofReset').onclick=reset;$('proofUndo').onclick=undo;
  $('proofForm').oninput=()=>{dirty=true;report()};$('proofForm').onfocusin=()=>{keys={}};
  $('proofCopy').onclick=async()=>{
   if(dirty||!total(doc)){toast(dirty?'请先应用当前修改。':'尚无修改，请先添加或修改地名。');return}
   const area=$('proofRaw'),raw=JSON.stringify(doc);area.value=raw;area.hidden=false;area.focus();area.select();
   try{await navigator.clipboard.writeText(raw);toast('已复制修改内容，可直接粘贴到对话。')}catch{area.focus();area.select();toast('修改内容已选中，请按 Ctrl+C 复制后发回。')}
  };
  $('proofExport').onclick=download;$('proofImport').onclick=()=>$('proofFile').click();$('proofFile').onchange=readFile;
 }
 function escape(){if(!open())return false;if(picking)endPick();else toggle();return true}
 return {init,open,active,choose,project,escape,endPick,source:i=>book.base[i],blocksJump:()=>!!picking||performance.now()<blockUntil};
})();
