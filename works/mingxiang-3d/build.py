"""V9 static publisher. No API key, extra server, or remote CDN.
Use layers.py only to regenerate scene tiles from the archived input model.
"""
import argparse,base64,hashlib,json,gzip,shutil,subprocess,tempfile,re,io
from pathlib import Path
from PIL import Image,ImageEnhance
root=Path(__file__).resolve().parent;src=root/'src';assets=root/'assets';out=root/'fast'
def read(f):return (src/f).read_text('utf8')
def dump(obj):return json.dumps(obj,separators=(',',':'),ensure_ascii=False).replace('</',r'<\/')
def enc(data):return base64.b64encode(data).decode()
def compressed(data):return gzip.compress(data,compresslevel=9,mtime=0)
def build(offline=False):
 manifest=json.loads(read('layers.json'))
 sites=json.loads(read('pois.json'))
 mini=Image.open(assets/'mini.jpg').convert('RGB');mini=ImageEnhance.Contrast(mini).enhance(1.12);io8=io.BytesIO();mini.save(io8,'WEBP',quality=74,method=5);mini=enc(io8.getvalue())
 search=[]
 for i,s in enumerate(sites):
  if not s[5]:continue
  x,z=s[5][:2];search.append([i,s[0],round(x),round(z),s[6] or '地标',s[7] or ''])
 quick=read('quick.html').replace('FAST_MAP_HERE',mini).replace('FAST_POIS_HERE',dump(search))
 page=read('page.html').replace('/* STAR_UI_CSS */',read('starPanel.css')+read('delivery.css')).replace('<!-- STAR_UI -->',read('starPanel.html')).replace('MAP_HERE','')
 head,page=page.split('<style>',1);page='<style>'+page.split('</body>')[0].replace('<body>','')
 quick=quick.replace('● 导览已可用','● 地图导览').replace('三维准备中','正在打开 · 请稍候').replace('正在连接 · 可先拖动地图或搜索楼号','正在准备平面图与地点搜索…').replace('</style>','@media(prefers-reduced-motion:reduce){#quick9 #q9fill.waiting{animation:none}}</style>')
 if offline:quick=quick.replace('href="README.html"','href="#" hidden')
 app=read('app.js').replace('GRADING_DATA_HERE',read('grade-controls.json')).replace('EXTRA_SITES_ARRAY',read('pois.json'))
 files=['network.js','editor.js','observer8.js','shadows8.js','skyControls.js','control.js']
 # The main 3D UI is not on the critical path: the first document is the usable plan.
 mount="const siteNode=document.createElement('div');siteNode.id='site9';siteNode.inert=true;siteNode.innerHTML="+dump(page)+";document.body.appendChild(siteNode);siteNode.querySelector('#map img').src=document.querySelector('#q9stage img').src;\n"
 code=mount+app+'\n'+'\n'.join(read(f) for f in files).replace('STEP_PROFILE_DATA',read('profile.json'))
 license=read('package/LICENSE')+'\nBig Sky / Starplot (star data and constellation lines)\n'+read('celestial/LICENSE')
 with tempfile.TemporaryDirectory() as tmp:
  folder=Path(tmp)/'src';shutil.copytree(src,folder);(folder/'main.js').write_text(code,'utf8')
  for a,b in [('main','engine'),('preboot','pre')]:subprocess.run([shutil.which('bun'),'build',a+'.js','--target=browser','--format=iife','--minify','--outfile='+b+'.js'],cwd=folder,check=True)
  js=('/*'+license+'*/\n').encode('utf8')+(folder/'engine.js').read_bytes();pre=(folder/'pre.js').read_text('utf8')
 body=compressed(js);digest=hashlib.sha256(body).hexdigest();uri='fast/viewer-'+digest[:14]+'.bin'
 (root/uri).write_bytes(body);manifest['engine']={'size':len(body),'title':'三维引擎','parts':[[uri,len(body),digest]]}
 assert pre.count('CONFIG9')==1
 pre=pre.replace('CONFIG9',dump(manifest));inline={};total=0;standard=0
 for name,spec in manifest.items():
  total+=spec['size']
  if name not in ['sky','hd']:standard+=spec['size']
  for f,sz,sha in spec['parts']:
   raw=(root/f).read_bytes();assert len(raw)==sz and hashlib.sha256(raw).hexdigest()==sha
   if offline:inline[f]=enc(raw)
 css='<style>body{margin:0;background:#f3f3eb}#init9{position:fixed;z-index:10000;inset:0;background:#102c40;color:#e3f3ed;font:16px system-ui;display:grid;place-items:center;text-align:center}#init9 b{font-size:22px;letter-spacing:4px}#init9 p{color:#a9decf}#init9 a{color:#ffe1ac}</style>'
 doc=head+css+'<body><div id="init9"><div><b>太原理工大学 · 明向校区</b><p>正在打开校园导览…</p><small id="wait9">加载后即可搜索，三维地图会在后台准备。</small><script>var start9=Date.now(),clock9=setInterval(()=>{document.getElementById("wait9").textContent="已等待 "+Math.floor((Date.now()-start9)/1000)+" 秒 · 正在接收导览图，请稍候"},1000)</script><noscript>请开启 JavaScript。<a href="README.html">查看说明</a></noscript></div></div>'
 doc+=quick+'<script>clearInterval(clock9);document.getElementById("init9").remove();document.getElementById("q9phase").previousElementSibling.textContent="● 导览已可用";</script>'
 if offline:doc+='<script>window.MXembedded='+dump(inline)+'</script>'
 doc+='<script>'+pre.replace('</script',r'<\/script')+'</script></body></html>'
 p=root/('mingxiang-offline.html' if offline else 'index.html');p.write_bytes(doc.encode('utf8'))
 print(p.name,p.stat().st_size,'engine',len(body),'lite scene',manifest['shell']['size'],'3D minimum',len(body)+manifest['shell']['size']+(root/'index.html').stat().st_size,'standard',standard,'all',total)
 if not offline:(src/'release.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=1)+'\n','utf8')
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('--offline',action='store_true');build(p.parse_args().offline)
