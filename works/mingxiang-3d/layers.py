"""Progressive scene builder, V9. Input is the immutable V8.1 GLB in assets/.
Regenerate only if model or partition changes. No post-processing of original files.
"""
import io,struct,json,numpy as np,hashlib,gzip,time
from pathlib import Path
from PIL import Image,ImageEnhance
from collections import defaultdict
root=Path(__file__).resolve().parent;src=root/'src';ass=root/'assets';out=root/'fast';out.mkdir(exist_ok=True)
chunks=json.loads((src/'scene.json').read_text('utf8'));b=bytearray()
for p in chunks:
 blob=(ass/p['name']).read_bytes();assert hashlib.sha256(blob).hexdigest()==p['sha256'];b.extend(blob)
data=gzip.decompress(b);l=struct.unpack_from('<I',data,12)[0];d=json.loads(data[20:20+l]);bin0=memoryview(data)[28+l:]
def view(i):
 q=d['bufferViews'][i];o=q['byteOffset'];return bin0[o:o+q['byteLength']]
def arr(i):
 a=d['accessors'][i];return np.frombuffer(view(a['bufferView']),{5121:'u1',5123:'<u2',5125:'<u4',5126:'<f4'}[a['componentType']]).reshape(a['count'],-1)
scene=[d['nodes'][i] for i in d['scenes'][0]['nodes'][:-1]];nodes=[d['nodes'][i] for i in d['nodes'][d['scenes'][0]['nodes'][-1]]['children']];mats=d['materials'];signZones={}
assert [scene[i]['name'].split(' · ')[0] for i in (0,29,158,210)]==['图书馆','大同坊','行思楼','立体地形']
# Zones correspond to independently mountable replacements of the shell, never
# partial chunks of a single gzip stream. Co-local buildings get their own tile.
def group(i,n):
 x,y,z=n['translation']
 if i>=303 or i==302:return 'town'
 if n['name'].startswith('MXridge'):return 'rim'
 if i==210:return 'ground'
 if i in (205,207,209):return 'water'
 if i in (12,13,14,10,11,197,198,208,213,214,215):return 'rivers'
 if 233<=i<=238:return 'tunnels'
 if 24<=i<=28:return 'hall'
 if i==29 or 170<=i<=177 or i in [206,231,196]:return 'lake'
 if i<9 or 16<=i<=23 or i in (232,240):return 'library'
 if i in [163,164,183,184,185,216,217,218]:return 'arena'
 if 165<=i<=169 or 219<=i<=224 or i in (228,229,239,242,193):return 'fields'
 if i in [178,179,180,225,226,227,181,182]:return 'temple'
 if 186<=i<=191 or i in (241,15,30,31,199):return 'square'
 if i in [192,194,201,202,203,204,211]:return 'street'
 if i in [9,212,230] or z>360:return 'gate'
 if z< -440:return 'north'
 if z< -165:return 'campusN'
 if x>0:return 'east'
 if x< -270:return 'west'
 return 'study'
labels=dict(town='周边高校',rim='远山轮廓',ground='地形网格',water='湖泊水系',rivers='河岸与桥梁',tunnels='地下通道',hall='大讲堂',lake='明向湖畔',library='图书馆',arena='体育中心与西门',fields='双田径场',temple='明向庙与古树',square='南广场与钟楼',street='道路与小品',gate='南门与行政区',north='新北区',campusN='北区院落',east='东区',west='西区',study='行思楼与西教学区',trees='校园绿化',facade='外墙与楼牌',paving='清晰铺地',hd='8K 地面',nav='漫游导航',sky='星空与星历',shell='校园基本模型')
centers=dict(study=[626,1061],square=[891,1202],east=[1153,1077],west=[411,975],gate=[810,1490],campusN=[787,675],north=[893,340],library=[810,1014],lake=[810,883],hall=[810,820],fields=[1145,771],temple=[964,767],tunnels=[1030,503],rivers=[566,725],arena=[339,1301])
# 3D shell: prioritize outlines, big facade panes and roof geometry. Complex roof
# sweeps and curved bridges must remain closed even at the first quality tier.
def shellFaces(i,name,P,F,mat):
 if mat in ('字牌 太原理工大学ded1b9','字牌 坊同大2d2927','字牌 明向大讲堂202738'):return F
 if i>=243 or i in [170,171,172,173,174,176,178,179,180,181,182,184,187,188,189,191,192,194,196,198,199,201,202,203,204,206,208,210,211,212,233,234,235,236,237,238,241] or mat.startswith('字牌'):return F[:0]
 if i in (205,207,209,158,152,153,175,177,228,229) or mat not in ('solid','tile'):return F
 A=P[F];area=np.linalg.norm(np.cross(A[:,0]-A[:,1],A[:,1]-A[:,2]),axis=1)*.5
 threshold=8.5 if i not in (15,0,1,2,3,5,8,9,17,20,21,22,23) else 2.1
 if i in (24,25,26,29):threshold=.23
 if i in [163,164]:threshold=9.
 if len(F)%2==0:keep=np.repeat((area.reshape(-1,2).max(1)>threshold),2)
 else:keep=area>threshold
 return F[keep]
# Binary bundle: compact JSON directory followed by independent little-endian
# streams. Byte-plane shuffling and deltas outperform gzip on interleaved GLB.
def bundle(meta,raw):
 h=json.dumps(meta,ensure_ascii=False,separators=(',',':')).encode();return struct.pack('<I',len(h))+h+raw
class Bundle:
 def __init__(self):self.raw=bytearray();self.meta={'mesh':[],'images':[]}
 def add(self,blob):self.raw.extend(blob)
 def delta(self,array):
  v=np.ascontiguousarray(array.T,dtype='<i4');v[:,1:]=v[:,1:]-v[:,:-1];planes=v.view('u1').reshape(v.shape+(4,));self.add(planes.transpose(0,2,1).tobytes())
 def part(self,zone,name,P,C,F,mat,uv=None,lo=False):
  if not len(F):return
  ids,inv=np.unique(F.ravel(),return_inverse=True);Q=P[ids];F=inv.astype('i');C=C[ids,:3].copy();s=10 if lo else 1000
  if mat=='water':s=1000
  if lo and mat=='solid' and name.startswith('明向大讲堂'):s=50
  if lo and ('弧' in name or '大同坊' in name):s=100
  self.meta['mesh'].append([zone,name,mat,len(ids),len(F),s,uv is not None])
  self.delta(np.rint(Q*s).astype('i'));self.delta(F.reshape(-1,1));self.add(C.T.tobytes());
  if uv is not None:self.delta(np.rint(uv[ids]*65536).astype('i'))
 def image(self,mat,b):self.meta['images'].append([mat,len(b)]);self.add(b)
 def content(self):return bundle(self.meta,self.raw)
preview=Bundle();packs=defaultdict(Bundle)
for i,n in enumerate(scene):
 zone=group(i,n);name=n['name'];mesh=d['meshes'][n['mesh']]
 for p in mesh['primitives']:
  m=mats[p['material']]['name'];att=p['attributes'];P=arr(att['POSITION']).astype(float)+n['translation'];F=arr(p['indices']).reshape(-1,3);C=arr(att['COLOR_0']);uv=arr(att['TEXCOORD_0']) if 'TEXCOORD_0' in att else None
  if i==210:uv=None
  if m.startswith('字牌'):signZones[m]=zone
  if zone!='water':packs[zone].part(zone,name,P,C,F,m,uv)
  keep=shellFaces(i,name,P,F,m)
  if len(keep):
   if not m.startswith('字牌') and m not in ('tile','solid','景观铺地','water','塑胶跑道与球场'):
    if m in ('细拼花岗石','馆前通道同色石材','庙庭错缝铺砖'):m='slab'
    elif m=='五星红旗 · 双面织物':m='flag'
    elif m not in ('幕墙','公寓','学舍','砂岩','高窗','学院','红砖','实验','周转','北区'):m='solid'
   if m in ('solid','tile','slab','flag'):uv=None
   preview.part(zone,'简模 '+name,P,C,keep,m,uv,True)
# Include decimated tree placements (per-instance metres in the campus frame).
protos=sorted(set(n['mesh'] for n in nodes));trees=[];low=[]
for proto in protos:
 mesh=d['meshes'][proto];ps=[]
 for p in mesh['primitives']:
  a=p['attributes'];P=arr(a['POSITION']);ps.append(P);F=arr(p['indices']).reshape(-1,3);C=arr(a['COLOR_0']);packs['trees'].part('trees',mesh['name'],P,C,F,'solid')
 dims=np.ptp(np.vstack(ps),axis=0)
 for n in nodes:
  if n['mesh']!=proto:continue
  x,y,z=n['translation'];ang=2*np.arctan2(n['rotation'][1],n['rotation'][3]);scale=n['scale'][0];trees.append((int(mesh['name'][4:]),x,y,z,scale,ang))
  if len(trees)%3==0:low.append([int(mesh['name'][4:]),round(x,1),round(y,1),round(z,1),round(float((dims[0]+dims[2])*.244*scale),1),round(float(dims[1]*scale),1)])
preview.meta['trees']=low;packs['trees'].meta['trees']=trees
# Approximate, continuous base sampled in the same coordinate system as navigation.
# The exact mesh with actual courtyard openings and collision heights follows later.
nav=gzip.decompress((ass/'nav.bin').read_bytes());heights=np.frombuffer(nav,'<u2',offset=1160*1520).reshape(1520,1160)
ys=np.arange(0,1601,8);xs=np.arange(0,1601,8);ix=np.clip(xs-210,0,1159);iz=np.clip(ys-40,0,1519)
# Use true terrain heights, not roofs, on the outer apron. Height dips under water avoid z-fighting.
ground=heights[np.ix_(iz,ix)].astype('f')*.01-.22
from scipy.ndimage import gaussian_filter
ground=gaussian_filter(ground,.58);preview.meta['grid']=list(ground.shape);rawgrid=np.rint(ground*20).astype('<i2').tobytes()
preview.meta['gridBytes']=len(rawgrid)
# Inexpensive placeholder obstacle and elevation buffers until the navigation tile arrives.
ob=np.frombuffer(nav,'u1',count=1160*1520).reshape(1520,1160);tiny=ob[::5,::5].copy();preview.meta['obBytes']=tiny.nbytes
preview.add(rawgrid);preview.add(tiny.tobytes())
def web(im,side,q):
 im=im.copy();im.thumbnail((side,side),Image.Resampling.LANCZOS);buf=io.BytesIO();im.save(buf,'WEBP',quality=q,method=4);return buf.getvalue()
for m in mats:
 if 'baseColorTexture' not in m['pbrMetallicRoughness']:continue
 name=m['name'];imdata=d['images'][d['textures'][m['pbrMetallicRoughness']['baseColorTexture']['index']]['source']];b=bytes(view(imdata['bufferView']));im=Image.open(io.BytesIO(b)).convert('RGB')
 if name=='景观铺地':
  preview.image(name,web(im,768,77));packs['paving'].image(name,web(im,3072,86));packs['hd'].image(name,web(im,8192,87))
 elif name=='塑胶跑道与球场':preview.image(name,web(im,288,75));packs['paving'].image(name,web(im,2048,86))
 elif name in ['学舍','红砖','砂岩','学院','公寓','幕墙','高窗','北区','实验','周转']:
  preview.image(name,web(im,180,73));packs['facade'].image(name,b)
 elif name=='water':packs['paving'].image(name,web(im,512,80))
 elif name in signZones:
  if name in ('字牌 太原理工大学ded1b9','字牌 坊同大2d2927','字牌 明向大讲堂202738'):preview.image(name,web(im,378,84))
  packs[signZones[name]].image(name,web(im,1440,92))
 else:packs['facade'].image(name,web(im,768,85) if len(b)>37000 else b)
# Navigation and stars are already gzip resources with stable URLs.
manifest={}
def save(key,raw,existing=None):
 parts=[]
 for j in range(0,len(raw),768*1024 if not existing else len(raw)):
  x=raw[j:j+768*1024] if not existing else raw;sha=hashlib.sha256(x).hexdigest();name=existing or 'fast/'+key+'-'+str(len(parts))+'-'+sha[:14]+'.bin'
  if not existing:(root/name).write_bytes(x)
  parts.append([name,len(x),sha])
 manifest[key]={'title':labels[key],'parts':parts,'size':len(raw),'center':centers.get(key)};print(key,len(raw),'bytes',len(parts),'parts')
# Losslessly difference the height rows. Inverse is cumulative sum modulo 65536.
dh=np.diff(heights.astype('i2'),axis=1,prepend=np.zeros((1520,1),'i2'))
assert np.array_equal(dh.cumsum(axis=1).astype('<u2'),heights)
save('nav',gzip.compress(nav[:1160*1520]+dh.view('u1').reshape(-1,2).T.tobytes(),8,mtime=0))
save('sky',(ass/'sky.bin').read_bytes(),'assets/sky.bin')
save('shell',gzip.compress(preview.content(),7,mtime=0))
for k,q in packs.items():save(k,gzip.compress(q.content(),7,mtime=0))
(src/'layers.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=1),'utf8');print('total',sum(i['size'] for i in manifest.values()),'preview triangles',sum(m[4] for m in preview.meta['mesh'])//3)
