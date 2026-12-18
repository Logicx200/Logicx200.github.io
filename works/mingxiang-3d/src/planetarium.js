import * as T from './package/build/three.module.js';
import {site,atlas,deg,rad,north,frameAt,bodyAt,alt,bearing,apparent,localDir,makeCatalog,bodyNames} from './astronomy7.js';
export {site,atlas,deg,rad,north,alt,bearing,bodyNames};
const V=T.Vector3,clamp=T.MathUtils.clamp,smooth=T.MathUtils.smoothstep,interp=T.MathUtils.lerp;
const atlasMath=`
uniform mat3 localFrame;uniform float epoch;
vec3 horizonBend(vec3 d){
 float h=degrees(asin(clamp(d.y,-1.,1.)));
 if(h< -1.||h>89.9)return d;
 float a=radians(h+.915*1.02/(60.*tan(radians(h+10.3/(h+5.11)))));
 return vec3(normalize(d.xz)*cos(a),sin(a)).xzy;
}
`;
const skysource=`
varying vec3 world;uniform vec3 solar,luna;uniform float sunRadius,moonRadius,light,twilight,darkness,clarity,lunarLight,astro;
uniform bool clouds;uniform sampler2D milky;uniform mat3 inverseSky;uniform float moonShow;
float cloudHash(vec2 p){p=fract(p*vec2(.1031,.11369));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float noiseSky(vec2 x){vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(cloudHash(i),cloudHash(i+vec2(1,0)),f.x),mix(cloudHash(i+vec2(0,1)),cloudHash(i+1.),f.x),f.y);}
void main(){
 vec3 d=normalize(world);float h=max(0.,d.y),s=clamp(dot(d,solar),0.,1.),m=clamp(dot(d,luna),0.,1.);
 float sf=length(d-solar),mf=length(d-luna);float aa=max(.00008,length(fwidth(d))*.46);
 vec3 dawn=mix(vec3(.92,.575,.399),vec3(1.,.354,.123),pow(s,3.));
 vec3 day=mix(mix(vec3(.735,.85,.93),dawn,twilight),mix(vec3(.066,.262,.62),vec3(.073,.115,.28),twilight),pow(min(h*1.3,1.),.55));
 if(clouds && light>.06){
  vec2 p=d.xz/(.10+h)*vec2(1.86,2.92);float v=.48*noiseSky(p)+.27*noiseSky(p*2.3)+.15*noiseSky(p*4.6)+.075*noiseSky(p*9.23)+.04*noiseSky(p*18.5);
  day=mix(day,mix(vec3(1.),vec3(1.,.685,.55),twilight),smoothstep(.5,.74,v)*smoothstep(.04,.23,h)*.72);
 }
 vec3 zen=mix(vec3(.0047,.0096,.026),vec3(.0011,.0025,.0095),clarity);
 float haze=exp(-h*5.8),edge=exp(-h*14.);
 vec3 night=zen+(vec3(.016,.026,.059)*haze+vec3(.105,.053,.02)*edge*(1.1+.38*cos(atan(d.x,d.z)*4.)))*(1.-.78*clarity);
 night+=lunarLight*(vec3(.006,.011,.026)+vec3(.027,.042,.069)*pow(m,9.)+vec3(.085,.106,.148)*pow(m,185.)+vec3(.26,.29,.31)*exp(-mf*151.));
 if(darkness>.003 && h>0.){
  vec3 q=inverseSky*d;vec2 uv=vec2(fract(atan(q.y,q.x)/6.28318530718),asin(clamp(q.z,-1.,1.))/3.14159265359+.5);
  float dust=texture2D(milky,uv).r;
  night+=vec3(.011,.015,.023)*dust*darkness*(.055+1.57*clarity*clarity)*smoothstep(.014,.35,h)*(1.-.83*lunarLight);
 }
 vec3 col=mix(night,day,light);
 col+=vec3(1.,.75,.49)*(.27*pow(s,10.)+.36*pow(s,184.)+1.12*pow(s,1610.))*smoothstep(-.16,.05,solar.y);
 col+=vec3(.85,.19,.033)*twilight*pow(s,6.)*exp(-h*4.);
 float disc=1.-smoothstep(sunRadius-aa,sunRadius+aa,sf);col=mix(col,vec3(1.,.965,.812),disc*smoothstep(-.009,.001,d.y));
 if(astro>.5 && moonShow>.5 && mf<moonRadius+aa){
  // Orthographic drawing of a sphere: the terminator is always sunward.
  vec3 offset=(d-luna*dot(d,luna))/moonRadius;vec3 n=normalize(offset-luna*sqrt(max(0.,1.-dot(offset,offset))));
  float illum=clamp(dot(n,solar),0.,1.);float maria=.81+.15*noiseSky(n.xy*5.)+.04*noiseSky(n.zy*11.);
  vec3 surface=mix(zen*1.7+vec3(.004),vec3(1.,.952,.816)*maria,pow(illum,.34));
  col=mix(col,mix(surface,day+.22*surface,light),1.-smoothstep(moonRadius-aa,moonRadius+aa,mf));
 }
 // Far ground below the geometric horizon, outside the local ground apron.
 col=mix(col,mix(vec3(.011,.020,.034),vec3(.48,.565,.56),light),1.-smoothstep(-.019,-.004,d.y));
 gl_FragColor=vec4(col,1.);
 #include <colorspace_fragment>
}`;
const starVertex=atlasMath+`
attribute vec2 phot;attribute vec3 motionRate;uniform float darkFactor,limMag,px,zoomScale,solarSystem;
uniform vec3 luna;uniform float moonRadius;varying vec3 ink;varying float strength;
vec3 hue(float b){
 vec3 c=mix(vec3(.56,.71,1.),vec3(.94,.96,1.),smoothstep(-.31,.25,b));
 c=mix(c,vec3(1.,.87,.64),smoothstep(.24,.94,b));return mix(c,vec3(1.,.49,.28),smoothstep(.93,1.9,b));
}
void main(){
 vec3 d=solarSystem>.5?position:horizonBend(normalize(localFrame*(position+epoch*motionRate)));
 float h=d.y;float mag=phot.x+.23*(1./max(.038,h+.023)-.99);
 float trans=smoothstep(-.001,.047,h);float strength0=clamp((limMag+.4-mag)/.81,0.,1.);
 float bright=clamp((6.8-mag)/7.75,0.,1.32);
 vec3 p=mat3(viewMatrix)*d;gl_Position=projectionMatrix*vec4(p*6000.,1.);
 if(p.z>=0.||trans<=0.||length(d-luna)<moonRadius||strength0<.006){gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=1.;strength=0.;ink=vec3(0.);return;}
 float size=2.52+4.98*bright+4.7*pow(bright,3.)+1.42*solarSystem;
 gl_PointSize=clamp(size*px*zoomScale,1.5,30.);
 strength=darkFactor*trans*strength0*(.29+1.11*bright+.63*bright*bright+.15*solarSystem);
 ink=mix(hue(phot.y),vec3(1.,.67,.47),.57*(1.-smoothstep(.0,.27,h)));
}`;
const pointFrag=`varying vec3 ink;varying float strength;
void main(){vec2 xy=gl_PointCoord-.5;float q=dot(xy,xy);float w=exp(-q*39.)+.23*exp(-q*9.)+.57*exp(-q*118.);gl_FragColor=vec4(ink*strength*w*(1.-smoothstep(.19,.25,q)),1.);}`;
const linesVertex=atlasMath+`attribute vec3 motionRate;varying float fade;uniform float darkFactor;
void main(){vec3 d=horizonBend(normalize(localFrame*(position+epoch*motionRate)));fade=smoothstep(.02,.19,d.y)*darkFactor;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*d*6000.,1.);}`;
const terrainVertex=`uniform float undo;varying vec3 tint7,refDir;varying float km,angleUp;
void main(){vec3 p=(modelMatrix*vec4(position,1.)).xyz;
 vec3 O=vec3(0.,13.,0.);vec3 ray=(p-O)*undo+O-cameraPosition;
 km=length(ray)*.001;angleUp=normalize(ray).y;tint7=color.rgb;refDir=normalize(ray);
 gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*normalize(ray)*4850.,1.);}`;
const terrainFrag=`uniform float light,twilight,clarity,lunarLight;uniform sampler2D relief;uniform float gridAz;varying vec3 tint7,refDir;varying float km,angleUp;
void main(){
 vec3 sight=normalize(refDir);
 // A continuous angular light lookup avoids vertical colour seams at depth-band splits.
 float baseline=mix(34800.,10950.,smoothstep(.42,.97,-sight.z));
 vec3 D=normalize(sight+(cameraPosition-vec3(0.,13.,0.))/baseline);
 vec2 uv=vec2(fract((atan(D.x,-D.z)+gridAz)/6.283185307+.000087),clamp((degrees(asin(D.y))+.35)/3.2,.002,.998));
 vec2 span=texture2D(relief,uv).rg;
 float shade=(span.x-.50)*1.88,far=span.y;
 float air=clamp(.12+far*.85,.12,.95);
 vec3 noon=mix(vec3(.067,.15,.176),vec3(.55,.671,.78),air);
 noon+=vec3(.125,.153,.158)*shade*(1.23-air);
 noon=mix(noon,vec3(.18,.103,.156)+air*vec3(.41,.275,.19)+shade*.079,twilight*.79);
 vec3 night=mix(vec3(.002,.005,.012),vec3(.010,.018,.031),air)*(1.-clarity*.46)+lunarLight*vec3(.005,.01,.016)*(1.+shade*.51);
 vec3 col=mix(night,noon,light);
 float foot=smoothstep(-.017,.009,angleUp)*smoothstep(-.009,.008,D.y);
 col=mix(mix(vec3(.011,.020,.034),vec3(.48,.565,.56),light),col,foot);
 gl_FragColor=vec4(col,1.);
 #include <colorspace_fragment>
}`;
const attrib=(a,k)=>new T.BufferAttribute(a,k);const U=value=>({value});
export class NightSky{
 constructor(scene,cam,solar){
  this.scene=scene;this.cam=cam;this.ridges=[];this.neighbors=[];this.showCampus=true;this.showRidge=true;
  this.u={relief:U(null),gridAz:U(north),solar:U(solar),luna:U(new V(0,-1,0)),sunRadius:U(.00465),moonRadius:U(.00455),moonShow:U(0),light:U(1),twilight:U(0),darkness:U(0),clarity:U(.63),lunarLight:U(0),astro:U(0),clouds:U(true),milky:U(null),localFrame:U(new T.Matrix3()),inverseSky:U(new T.Matrix3()),epoch:U(0),px:U(1),zoomScale:U(1),limMag:U(5.6),darkFactor:U(0)};
  const sky=this.sky=new T.Mesh(new T.SphereGeometry(1,48,28),new T.ShaderMaterial({uniforms:this.u,side:T.BackSide,depthWrite:false,depthTest:false,vertexShader:'varying vec3 world;void main(){world=position;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position*6100.,1.);}',fragmentShader:skysource}));
  this.add(sky,-1000);sky.name='Local sky';this.showLines=false;this.showNames=true;
 }
 add(o,order){o.frustumCulled=false;o.renderOrder=order;this.scene.add(o);return o}
 apron(material){
  // Match distant, untextured ground to the haze at the foot of the DEM. Preserve
  // local contrast around the campuses and mask the outside edge of the apron.
  material.fog=false;
  material.onBeforeCompile=shader=>{
   shader.uniforms.atmosphere7=this.u.light;
   shader.fragmentShader='uniform float atmosphere7;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
    vec3 horizonBase=mix(vec3(.011,.020,.034),vec3(.48,.565,.56),atmosphere7);
    outgoingLight=mix(outgoingLight,horizonBase,smoothstep(400.,3070.,length(vViewPosition)));
    #include <opaque_fragment>`);
  };material.customProgramCacheKey=()=> 'MX-haze-7';
 }
 attach(o,m){
  if(m.name==='DEM_Skyline'){
   const name=o.name.match(/MXridge[0-9]+/)?.[0];const undo=site.layers.find(a=>a[0]===name)?.[1];if(!undo)throw Error('缺少山脊距离：'+o.name);
   o.material=new T.ShaderMaterial({uniforms:{...this.u,undo:U(undo)},side:T.DoubleSide,depthTest:false,depthWrite:false,vertexColors:true,vertexShader:terrainVertex,fragmentShader:terrainFrag});
   o.renderOrder=-880+Number(name.slice(-2))*(-1);o.frustumCulled=false;o.userData.outer7=true;o.castShadow=false;this.ridges.push(o);return true;
  }
  if(m.name==='DistrictGround'||m.name==='SchoolWhite'){o.userData.outer7=true;this.neighbors.push(o)}
  return false;
 }
 async load(){
  const el=document.getElementById('starData'),compressed=Uint8Array.from(atob(el.textContent),c=>c.charCodeAt(0));el.remove();
  const buffer=await new Response(new Blob([compressed]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const relief=new T.DataTexture(new Uint8Array(buffer,buffer.byteLength-4096*208*2),4096,208,T.RGFormat,T.UnsignedByteType);
  relief.magFilter=relief.minFilter=T.LinearFilter;relief.wrapS=T.RepeatWrapping;relief.needsUpdate=true;this.u.relief.value=relief;
  const catalog=this.cat=makeCatalog(buffer);const {xyz,rate,attr,density}=catalog;
  const tex=new T.DataTexture(density,512,256,T.RedFormat,T.UnsignedByteType);tex.magFilter=tex.minFilter=T.LinearFilter;tex.wrapS=T.RepeatWrapping;tex.needsUpdate=true;this.u.milky.value=tex;
  const points=(positions,motions,photo,ss)=>{
   const g=new T.BufferGeometry();g.setAttribute('position',attrib(positions,3));g.setAttribute('motionRate',attrib(motions,3));g.setAttribute('phot',attrib(photo,2));
   const shader=new T.ShaderMaterial({uniforms:{...this.u,solarSystem:U(ss)},blending:T.AdditiveBlending,depthTest:false,depthWrite:false,vertexShader:starVertex,fragmentShader:pointFrag});
   return this.add(new T.Points(g,shader),-983+ss);
  };
  this.stars=points(xyz,rate,attr,0);this.planets=points(new Float32Array(15),new Float32Array(15),new Float32Array(10),1);
  const lines=new T.BufferGeometry();lines.setAttribute('position',this.stars.geometry.attributes.position);lines.setAttribute('motionRate',this.stars.geometry.attributes.motionRate);lines.setIndex(atlas.lines.flatMap(c=>c[1].flat()));
  this.lines=this.add(new T.LineSegments(lines,new T.ShaderMaterial({uniforms:this.u,blending:T.AdditiveBlending,depthTest:false,depthWrite:false,vertexShader:linesVertex,fragmentShader:'varying float fade;void main(){gl_FragColor=vec4(.132*fade,.259*fade,.36*fade,1.);}'})),-990);
  this.prepareLabels();this.regular(false);
 }
 regular(dusk){let u=this.u;u.light.value=1;u.twilight.value=dusk?1:0;u.darkness.value=u.darkFactor.value=u.astro.value=u.moonShow.value=u.lunarLight.value=0;this.labels.visible=this.stars.visible=this.lines.visible=this.planets.visible=false}
 prepareLabels(){
  const list=this.labelData=[];
  bodyNames.forEach((n,j)=>list.push({name:n,j,type:0}));
  for(const [i,id,name] of atlas.names){if(!name||name.startsWith('HIP'))continue;list.push({i,id,name,type:1,mag:this.cat.attr[2*i]})}
  for(const [name,pairs] of atlas.lines){const p=new V();for(const i of new Set(pairs.flat()))p.add(new V().fromArray(this.cat.xyz,i*3));list.push({name,center:p.normalize(),type:2})}
  const c=document.createElement('canvas');c.width=2048;c.height=2048;const ctx=c.getContext('2d');ctx.font='500 30px "Microsoft YaHei", sans-serif';ctx.textBaseline='middle';
  const p=[],uv=[],indices=[];list.forEach((item,i)=>{
   let x=i%8*256,y=Math.floor(i/8)*64;let w=item.w=Math.ceil(ctx.measureText(item.name).width+14);ctx.fillStyle=['#f8d798','#cee5fa','#80b2cf'][item.type];ctx.fillText(item.name,x+6,y+31);
   uv.push(x/2048,1-(y+64)/2048,(x+w)/2048,1-(y+64)/2048,(x+w)/2048,1-y/2048,x/2048,1-y/2048);
   let n=4*i;indices.push(n,n+1,n+2,n,n+2,n+3);p.push(...new Array(12).fill(0));
  });
  const geom=new T.BufferGeometry();geom.setAttribute('position',new T.Float32BufferAttribute(p,3));geom.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geom.setIndex(indices);
  this.labels=this.add(new T.Mesh(geom,new T.ShaderMaterial({uniforms:{glyph:U(new T.CanvasTexture(c))},blending:T.CustomBlending,blendSrc:T.SrcAlphaFactor,blendDst:T.OneMinusSrcAlphaFactor,side:T.DoubleSide,depthTest:false,depthWrite:false,vertexShader:'varying vec2 tx;void main(){tx=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:'uniform sampler2D glyph;varying vec2 tx;void main(){vec4 col=texture2D(glyph,tx);if(col.a<.025)discard;gl_FragColor=col;}'})),-972);
  this.labels.layers.set(1);this.cam.layers.enable(1);
 }
 starDir(i){return apparent(new V().fromArray(this.cat.xyz,i*3).addScaledVector(new V().fromArray(this.cat.rate,i*3),this.u.epoch.value).applyMatrix3(this.u.localFrame.value).normalize())}
 compute(utc,clarity){
  const f=this.frame8=frameAt(utc,this.cam.position),u=this.u,body=this.body=bodyNames.map((_,j)=>bodyAt(j,f,this.cat.orbits));
  const s=body[0],m=body[1],hs=alt(s.dir),hm=alt(m.dir),lit=(1-m.geo.dot(s.geo))*.5;
  const solarLight=smooth(hs,-14,5),gold=smooth(hs,-14,-3)*(1-smooth(hs,-1,16)),night=1-smooth(hs,-16,-3),lum=lit*lit*smooth(hm,-3,38);
  u.localFrame.value.copy(f.view);u.inverseSky.value.copy(f.view).transpose();u.epoch.value=f.years;
  u.solar.value.copy(s.dir);u.luna.value.copy(m.dir);u.sunRadius.value=s.radius;u.moonRadius.value=m.radius;u.moonShow.value=hm>-.4?1:0;
  u.light.value=solarLight;u.twilight.value=gold;u.darkness.value=night;u.astro.value=1;u.clarity.value=clarity;u.lunarLight.value=lum*(1-solarLight);
  u.limMag.value=4.05+2.65*clarity-1.35*lum-4.2*(1-night);u.darkFactor.value=(1-smooth(hs,-13,-2))*(.93+.23*clarity);
  this.lit=lit;this.altSun=hs;this.lst=f.phase*rad;
  const g=this.planets.geometry;
  for(let j=0;j<5;j++){
   const obs=body[2+j];obs.dir.toArray(g.attributes.position.array,j*3);g.attributes.phot.setXY(j,clamp(obs.mag,-2.08,4),[.55,.21,1.55,.53,.82][j]);
  }
  g.attributes.position.needsUpdate=g.attributes.phot.needsUpdate=true;this.stars.visible=this.planets.visible=hs< -2;
  this.lines.visible=this.showLines&&hs< -4;this.labels.visible=this.showNames;
  for(const o of this.labelData){o.dir=o.type===0?body[o.j].dir:o.type===1?this.starDir(o.i):o.center.clone().applyMatrix3(f.view)}
 }
 prepareFrame(scale){
  const u=this.u;u.px.value=scale;u.zoomScale.value=clamp(Math.sqrt(65/this.cam.fov),.77,2.3);
  if(this.labels.visible){
   const g=this.labels.geometry.attributes.position;g.array.fill(2);
   const used=[],width=innerWidth,height=innerHeight,view=new T.Matrix4().multiplyMatrices(this.cam.projectionMatrix,this.cam.matrixWorldInverse),mul=width<720?.375:.43;
   for(let i=0;i<this.labelData.length;i++){
    const v=this.labelData[i];if(v.dir.y<.021||v.type===2&&!this.lines.visible||v.type===1&&(!this.stars.visible||v.mag>u.limMag.value-.42)||v.type===0&&v.j>1&&!this.planets.visible)continue;
    const q=v.dir.clone().multiplyScalar(6000).add(this.cam.position).applyMatrix4(view);
    if(q.z>1||q.z< -1||Math.abs(q.x)>1||Math.abs(q.y)>1)continue;
    const w=v.w*mul,h=64*mul,x=(q.x+1)*width/2+(v.type===2?-w/2:8),y=(1-q.y)*height/2+(v.type===2?9:-h*.92);
    if(x<3||x+w>width-5||y<0||y+h>height-4||used.some(([a,b,c])=>x<a+c+10&&x+w+10>a&&Math.abs(b-y)<h*.84))continue;
    used.push([x,y,w]);const a=x*2/width-1,b=1-y*2/height,dx=w*2/width,dy=h*2/height;
    g.array.set([a,b-dy,0,a+dx,b-dy,0,a+dx,b,0,a,b,0],i*12);
   }
   g.needsUpdate=true;
  }
 }
}
