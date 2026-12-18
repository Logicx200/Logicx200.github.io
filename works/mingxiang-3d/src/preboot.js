// Runs inside the first document, independently of Three.js. Don't let a cold CDN
// response, failed cache permission or an interrupted asset disable the plan.
(()=>{
 const cfg=CONFIG9, by=id=>document.getElementById(id), q=window.quick9;
 const inline=window.MXembedded||null, loaded=new Map(), now=()=>performance.now();
 const sleep=t=>new Promise(r=>setTimeout(r,t)), fmt=n=>n>=1048576?(n/1048576).toFixed(1)+' MB':Math.max(0,Math.round(n/1024))+' KB';
 const record=(k)=>{if(!loaded.has(k))loaded.set(k,{bytes:0,last:now(),cache:0});return loaded.get(k)};
 const store=(!inline&&window.isSecureContext&&'caches' in window)?Promise.resolve().then(()=>caches.open('tyut-mingxiang-fast-v9')).catch(()=>null):Promise.resolve(null);
 async function cacheOp(action){try{return await Promise.race([store.then(c=>c?action(c):null),sleep(550).then(()=>null)])}catch{return null}}
 const jobs=new Map(),tails=new Map();let stamp=now(),received=0,rate=0,rateStart=now(),rateBase=0;
 function log(k,amount,fromCache=0){const rec=record(k);rec.bytes+=amount;rec.last=stamp=now();rec.cache+=fromCache;received+=amount-fromCache;
  if(stamp-rateStart>680){let b=(received-rateBase)*1000/(stamp-rateStart);rate=rate?.55*rate+.45*b:b;rateBase=received;rateStart=stamp}
 }
 function duration(s){return s>=120?Math.ceil(s/60)+' 分钟':Math.max(1,Math.round(s))+' 秒'}
 function stats(keys){let bytes=0,total=0,cache=0;for(const k of keys){bytes+=record(k).bytes;cache+=record(k).cache;total+=cfg[k].size}
  const stalled=(now()-stamp)/1000,pct=Math.min(100,Math.floor(bytes*100/total));
  let detail=fmt(bytes)+' / '+fmt(total);
  if(bytes<total){
   if(!navigator.onLine&&!inline)detail+=' · 网络已断开，等待重连';
   else if(stalled>5)detail+=' · 等待网络响应 '+Math.floor(stalled)+' 秒，将自动重试';
   else if(rate>0&&bytes>cache){detail+=' · '+fmt(rate)+'/s';if(rate>900&&total-bytes>rate*3)detail+=' · 约 '+duration((total-bytes)/rate)}
   else if(!bytes)detail+=' · 正在连接 '+Math.floor(stalled)+' 秒';
  }else if(cache>0&&!inline)detail+=' · 已使用缓存';
  return {pct,bytes,total,detail,cache,stalled,rate}
 }
 async function valid(bytes,hash,len){
  if(!bytes||bytes.length!==len)return false;
  if(!globalThis.crypto?.subtle)return true;
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('')===hash;
 }
 async function download(key,part,signal){
  const [name,len,hash]=part,url=new URL(name,document.baseURI);let saved=tails.get(hash);
  if(!saved){saved={b:new Uint8Array(len),n:0};tails.set(hash,saved)}
  const b=saved.b;
  if(!saved.n){
   if(inline){let raw=atob(inline[name]);for(let i=0;i<raw.length;i++)b[i]=raw.charCodeAt(i);if(!await valid(b,hash,len))throw Error('离线数据校验失败');log(key,len,len);tails.delete(hash);return b}
   const hit=await cacheOp(async c=>{const o=await c.match(url.href);return o?new Uint8Array(await o.arrayBuffer()):null});
   if(hit&&await valid(hit,hash,len)){log(key,len,len);tails.delete(hash);return hit}
  }
  for(let attempt=0;attempt<3;attempt++){
   if(signal?.aborted)throw new DOMException('已暂停','AbortError');
   const ctl=new AbortController();let timer;const abort=()=>ctl.abort();signal?.addEventListener('abort',abort,{once:true});
   function reset(){clearTimeout(timer);timer=setTimeout(abort,attempt?32000:18000)}
   function discard(){record(key).bytes-=saved.n;saved.n=0}
   try{
    reset();if(saved.n>=len)discard();const head=saved.n?{Range:'bytes='+saved.n+'-'}:{};
    if(!navigator.onLine)throw new Error('网络已断开');
    const resp=await fetch(url,{signal:ctl.signal,credentials:'omit',cache:attempt?'reload':'default',headers:head});
    if(resp.status===200)discard();else if(resp.status!==206||!resp.headers.get('Content-Range')?.startsWith('bytes '+saved.n+'-')){if(resp.status===416||resp.status===206)discard();throw Error('HTTP '+resp.status)}
    const reader=resp.body.getReader();while(true){const {done,value}=await reader.read();if(done)break;if(!value?.length)continue;
     reset();if(saved.n+value.length>len){discard();throw Error('文件大小不符')}
     b.set(value,saved.n);saved.n+=value.length;log(key,value.length);
    }
    clearTimeout(timer);if(saved.n!==len)throw Error('连接中断');
    if(!await valid(b,hash,len)){discard();throw Error('文件校验失败')}
    tails.delete(hash);cacheOp(c=>c.put(url.href,new Response(b,{headers:{'Content-Type':'application/octet-stream'}})));return b;
   }catch(err){ctl.abort();if(signal?.aborted)throw new DOMException('已暂停','AbortError');if(!navigator.onLine||attempt===2)throw Error(!navigator.onLine?'网络已断开':err.name==='AbortError'?'等待网络超时':err.message);await sleep(500+attempt*690)}
   finally{clearTimeout(timer);signal?.removeEventListener('abort',abort)}
  }
 }
 const doneParts=new Map();
 async function bytes(k,signal){
  const s=cfg[k];const joined=new Uint8Array(s.size);let i=0;
  for(const p of s.parts){const sha=p[2];let data=doneParts.get(sha);
   if(!data){data=await download(k,p,signal);doneParts.set(sha,data)}
   joined.set(data,i);i+=data.length;
  }
  return joined;
 }
 async function unzip(k,signal){
  if(!jobs.has(k))jobs.set(k,(async()=>{
   try{const b=await bytes(k,signal);const out=await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();return out}
   finally{jobs.delete(k)}
  })());return jobs.get(k)
 }
 function release(k){for(const p of cfg[k].parts)doneParts.delete(p[2])}
 window.MX9={cfg,stats,unzip,release,record,inline:!!inline,fmt,now};
 let busy=false,ready=false,rendering=false,engine=false;const start=now();
 const phase=by('q9phase'),detail=by('q9detail'),bar=by('q9fill'),pct=by('q9pct'),retry=by('q9retry'),enter=by('q9enter');
 function paint(){if(ready||!busy)return;const s=stats(['engine','shell']);const elapsed=Math.floor((now()-start)/1000);const pc=Math.min(99,Math.floor(s.pct*.95)+(rendering?4:0));
  phase.textContent=rendering?'正在绘制首帧':!navigator.onLine&&!inline?'已离线 · 仍可查地点':s.stalled>5?'网络较慢 · 导览仍可用':elapsed>=7?'三维下载中 · 可查地点':'三维准备中 · 可先查地点';
  detail.textContent=rendering?'正在绘制首帧 · 已用 '+elapsed+' 秒':s.detail;
  pct.textContent=pc+'%';bar.style.width=pc+'%';bar.classList.toggle('waiting',pc===0||rendering);
 }
 function fail(e){if(ready)return;busy=false;phase.textContent='三维暂未就绪';detail.textContent=engine?'请使用新版浏览器并开启硬件加速，或继续使用平面导览。':(/Chrome|浏览器|本地|离线数据/.test(e.message)?e.message:'网络暂不可用，可继续查地点，或点重新连接。');bar.classList.remove('waiting');retry.hidden=false;retry.textContent=engine?'重新打开':'重新连接';console.warn('MX9:',e.message)}
 async function open(){
  if(busy||ready)return;if(engine){location.reload();return}
  busy=true;retry.hidden=enter.hidden=true;stamp=now();paint();
  try{
   if(!('DecompressionStream' in window))throw Error('请使用新版 Chrome、Edge 或 Safari 打开三维');
   if(!inline&&location.protocol==='file:')throw Error('本地请打开单文件离线版，或使用 HTTP 服务');
   const [payload,first]=await Promise.all([unzip('engine'),unzip('shell')]);rendering=true;paint();await sleep(22);
   // Only the hash-pinned application produced by build.py is ever executed.
   const code=new TextDecoder().decode(payload);release('engine');release('shell');
   const script=document.createElement('script');engine=true;script.textContent=code;document.body.appendChild(script);script.remove();
   if(!window.MX9.launch)throw Error('浏览器未能启动三维，请重试');
   const start3D=await window.MX9.launch(first);
   ready=true;busy=false;clearInterval(tick);pct.textContent='100%';bar.style.width='100%';bar.classList.remove('waiting');
   phase.textContent='三维已就绪';detail.textContent='进入三维后，建筑细节将自动补齐。';enter.hidden=false;
   function enterNow(){if(by('quick9').hidden)return;start3D(q.selected);by('quick9').hidden=true;document.documentElement.classList.add('is3d9')}
   window.MX9.showPlan=()=>{q.active=true;q.reset();detail.textContent='可先点选地点，再回到三维。';enter.textContent='返回三维';by('quick9').hidden=false;by('site9').inert=true;window.dispatchEvent(new Event('resize'))};
   enter.onclick=enterNow;if(!q.active)setTimeout(()=>{if(!q.active)enterNow()},350);
  }catch(e){fail(e)}
 }
 const tick=setInterval(paint,300);retry.onclick=open;
 window.addEventListener('online',()=>{if(!busy&&!ready&&!engine)open()});open();
})();
