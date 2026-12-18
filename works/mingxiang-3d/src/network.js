// Only request same-origin static files. The standalone build has an inline GLB instead.
async function modelPayload(){
 const item=$('data');const raw=item.textContent.trim();item.remove();
 if(raw){const s=atob(raw),a=new Uint8Array(s.length);for(let i=0;i<s.length;i++)a[i]=s.charCodeAt(i);return a}
 if(location.protocol==='file:')throw Error('请通过本地 HTTP 服务访问，或先运行 python build.py --offline 生成单文件');
 const size=parts.reduce((n,p)=>n+p.bytes,0),output=new Uint8Array(size);let done=0,next=0;
 function update(){status.textContent='加载三维模型　'+(done/1048576).toFixed(1)+' / '+(size/1048576).toFixed(1)+' MB';progress.value=9+20*done/size}
 async function get(p){
  for(let n=0;n<3;n++){
   const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),90000);
   try{
    const response=await fetch('assets/'+p.name,{signal:ctl.signal,cache:n?'reload':'default',credentials:'omit'});
    if(!response.ok)throw Error('HTTP '+response.status);
    const b=new Uint8Array(await response.arrayBuffer());if(b.byteLength!==p.bytes)throw Error('数据长度不符');
    if(crypto.subtle){const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('');if(hash!==p.sha256)throw Error('校验失败')}
    return b;
   }catch(err){if(n===2)throw Error('模型分块读取失败：'+p.name+'（'+err.message+'）');await new Promise(r=>setTimeout(r,700*(n+1)))}finally{clearTimeout(timer)}
  }
 }
 async function worker(){while(next<parts.length){const k=next++;const p=parts[k],b=await get(p);output.set(b,parts.slice(0,k).reduce((total,i)=>total+i.bytes,0));done+=b.length;update()}}
 update();await Promise.all([worker(),worker(),worker()]);status.textContent='校验完成，正在解压…';return output;
}
