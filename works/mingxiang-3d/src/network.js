// Same-origin assets; the offline build keeps the whole compressed model inline.
async function modelPayload() {
 const el = $('data'), raw = el.textContent.trim();
 el.remove();
 if (raw) {
  const s = atob(raw), result = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) result[i] = s.charCodeAt(i);
  return result;
 }
 if (location.protocol === 'file:') throw Error('请通过本地 HTTP 服务访问，或先运行 python build.py --offline 生成单文件');
 const size = parts.reduce((n, p) => n + p.bytes, 0), output = new Uint8Array(size);
 const loaded = parts.map(() => 0), active = new Set();
 let next = 0, stopped = false, last = -1000;
 function update(force = false) {
  if (stopped || (!force && performance.now() - last < 170)) return;
  last = performance.now();
  const bytes = loaded.reduce((a, b) => a + b, 0);
  status.textContent = '加载三维模型　' + (bytes/1048576).toFixed(1) + ' / ' + (size/1048576).toFixed(1) + ' MB';
  progress.value = 9 + 63 * bytes / size;
 }
 async function get(i) {
  const part = parts[i], start = parts.slice(0, i).reduce((n, p) => n + p.bytes, 0);
  const view = output.subarray(start, start + part.bytes);
  for (let attempt = 0; attempt < 3 && !stopped; attempt++) {
   const ctl = new AbortController();
   active.add(ctl);
   let timer;
   // A slow but live connection should never be interrupted by a wall-clock limit.
   const reset = () => { clearTimeout(timer); timer = setTimeout(() => ctl.abort(), 90000) };
   reset();
   try {
    if (loaded[i] >= part.bytes) loaded[i] = 0;
    const resumeAt = loaded[i];
    const headers = resumeAt ? {Range: 'bytes=' + resumeAt + '-'} : {};
    const response = await fetch('assets/' + part.name, {headers, signal:ctl.signal, credentials:'omit', cache:attempt?'reload':'default'});
    if (response.status === 200) loaded[i] = 0;
    else if (response.status !== 206 || !response.headers.get('Content-Range')?.startsWith('bytes ' + resumeAt + '-')) {
     loaded[i] = 0; throw Error('HTTP ' + response.status);
    }
    const reader = response.body.getReader();
    while (true) {
     const {done,value} = await reader.read();
     if (done) break;
     if (!value.length) continue;
     reset();
     if (loaded[i] + value.length > view.length) { loaded[i]=0; throw Error('数据长度异常') }
     view.set(value, loaded[i]); loaded[i] += value.length; update();
    }
    clearTimeout(timer);
    if (loaded[i] !== part.bytes) throw Error('数据未传输完整');
    if (globalThis.crypto?.subtle) {
     const hash = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',view)), x=>x.toString(16).padStart(2,'0')).join('');
     if (hash !== part.sha256) { loaded[i]=0; throw Error('校验失败') }
    }
    return;
   } catch (err) {
    if (stopped) return;
    ctl.abort();
    if (attempt === 2) throw Error('模型分块读取失败：' + part.name + '（' + err.message + '）');
    await new Promise(resolve => setTimeout(resolve, 900*(attempt+1)));
   } finally { clearTimeout(timer); active.delete(ctl) }
  }
 }
 async function worker() { while (!stopped && next < parts.length) await get(next++) }
 update(true);
 try { await Promise.all([worker(),worker(),worker()]) }
 catch (err) { stopped = true; for (const ctl of active) ctl.abort(); throw err }
 status.textContent='校验完成，正在解压…';
 return output;
}
