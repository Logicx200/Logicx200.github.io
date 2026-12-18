// V8: one fixed directional map for the campus + a higher density, texel-stable
// near receiver region. Both use the identical sun vector; the fill light emits zero.
let localSun8,shadowAnchor8=new V(1e6,0,0),previousBand8=0,mapTime8=null,lastShadow8=-Infinity;
function configureShadows8(){
 const chunks=T.ShaderChunk;
 // Compensate receiver-plane slope at the precise centre of each depth texel.
 // A single constant bias creates diagonal acne even on perfectly flat roofs.
 chunks.shadowmap_pars_fragment+=`
 #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
 vec2 plane8(vec3 uvz){
  vec3 a=dFdx(uvz),b=dFdy(uvz);float det=a.x*b.y-a.y*b.x;
  if(abs(det)<1.e-17)return vec2(0.0);
  return clamp(vec2(b.y*a.z-a.y*b.z,a.x*b.z-b.x*a.z)/det,vec2(-6.),vec2(6.));
 }
 float filterSun8(sampler2D depth8,vec3 c,DirectionalLightShadow sh,vec2 slope8,bool detail8){
  if(min(min(c.x,c.y),c.z)<=0.0||max(max(c.x,c.y),c.z)>=1.)return 1.;
  vec2 size8=sh.shadowMapSize;vec2 tex8=c.xy*size8-.5,pivot=floor(tex8+.5),delta=tex8-pivot;
  float sum8=0.,w8=0.;
  float bias8=sh.shadowBias;
  // Filtered blocker distance: softer at the end of a tall ground shadow.
  float range8=0.;
  if(detail8){
   vec2 s8=(pivot+.5)/size8;
   float b8=unpackRGBAToDepth(textureLod(depth8,s8,0.));
   range8=clamp(2200.*(c.z-b8),0.,50.);
  }
  float sigma8=detail8?(.60+range8*.008):.65;
  for(int j8=-1;j8<=1;j8++)for(int i8=-1;i8<=1;i8++){
   vec2 off8=vec2(float(i8),float(j8));vec2 rel8=off8-delta;
   vec2 uv8=(pivot+off8+.5)/size8;float wc8=exp(-.5*dot(rel8,rel8)/(sigma8*sigma8));
   float depthAt8=c.z+bias8+dot(slope8,rel8/size8);
   sum8+=wc8*step(depthAt8,unpackRGBAToDepth(textureLod(depth8,uv8,0.)));w8+=wc8;
  }
  return mix(1.,sum8/max(w8,.00001),sh.shadowIntensity);
 }
 float sunVisibility8(){
  vec3 a=vDirectionalShadowCoord[0].xyz/vDirectionalShadowCoord[0].w;vec2 gradA=plane8(a);
  #if NUM_DIR_LIGHT_SHADOWS > 1
   vec3 b=vDirectionalShadowCoord[1].xyz/vDirectionalShadowCoord[1].w;vec2 gradB=plane8(b);
   vec2 r8=abs(b.xy-.5);float nearWeight=1.-smoothstep(.372,.483,max(r8.x,r8.y));
   float near8=1.;if(nearWeight>.0001)near8=filterSun8(directionalShadowMap[1],b,directionalLightShadows[1],gradB,true);
   if(nearWeight>.9999)return near8;
   return mix(filterSun8(directionalShadowMap[0],a,directionalLightShadows[0],gradA,false),near8,nearWeight);
  #else
   return filterSun8(directionalShadowMap[0],a,directionalLightShadows[0],gradA,false);
  #endif
 }
 #endif
`;
 const part=chunks.lights_fragment_begin,line=part.split('\n').find(row=>row.includes('getShadow( directionalShadowMap['));
 if(!line)throw Error('Three.js 定向阴影组件版本不匹配');
 chunks.lights_fragment_begin=part.replace(line,`
   #if UNROLLED_LOOP_INDEX == 0
    if(receiveShadow)directLight.color*=sunVisibility8();
   #endif`);
 localSun8=new T.DirectionalLight(0xffffff,0);scene.add(localSun8,localSun8.target);
 for(const [source,detail,size] of [[sun,false,3072],[localSun8,true,2560]]){
  const sh=source.shadow;sh.autoUpdate=false;sh.mapSize.setScalar(Math.min(size,ren.capabilities.maxTextureSize));
  const r=detail?145:1110;
  Object.assign(sh.camera,{left:-r,right:r,top:r,bottom:-r,near:detail?20:320,far:detail?2220:3480});sh.camera.updateProjectionMatrix();
  sh.bias=detail?-.0000095:-.000029;sh.normalBias=0;sh.intensity=detail?.94:.92;sh.needsUpdate=true;
 }
}
function trackShadows8(moving){
 if(!ren.shadowMap.enabled){ren.shadowMap.needsUpdate=false;return}
 const now=performance.now(),dir=sun.position.clone().sub(sun.target.position).normalize(),active=sun.intensity>.18;
 const altitude=Math.max(0,cam.position.y-levelAt(cam.position));
 const focus=cam.position.clone(),forward=cam.getWorldDirection(new V());
 const centerDist=clamp(altitude/Math.max(.3,-forward.y),22,137);
 focus.addScaledVector(forward,centerDist);focus.y=clamp(focus.y,8,40);
 const extent=altitude>310?470:altitude>135?256:altitude>55?174:116;
 const relight=shadowReq&&(!skyPlaying||now-lastShadow8>135);
 const recenter=localSun8.castShadow&&active&&(previousBand8!==extent||focus.distanceTo(shadowAnchor8)>(moving?.39:.205)*extent);
 if(relight||recenter){
  if(relight){sun.shadow.needsUpdate=true;lastShadow8=now}
  if(localSun8.castShadow){
   const sh=localSun8.shadow,unit=2*extent/sh.mapSize.x;
   if(recenter||!Number.isFinite(shadowAnchor8.x)||shadowAnchor8.x>1e4){shadowAnchor8.copy(focus);previousBand8=extent}
   const side=new V().crossVectors(new V(0,1,0),dir).normalize(),up=new V().crossVectors(dir,side);
   const center=shadowAnchor8.clone();for(const v of [side,up]){const d=v.dot(center);center.addScaledVector(v,Math.round(d/unit)*unit-d)}
   localSun8.target.position.copy(center);localSun8.position.copy(center).addScaledVector(dir,1120);
   localSun8.target.updateMatrixWorld();localSun8.updateMatrixWorld();
   Object.assign(sh.camera,{left:-extent,right:extent,bottom:-extent,top:extent});sh.camera.updateProjectionMatrix();sh.needsUpdate=true;
  }
 }
 ren.shadowMap.needsUpdate=!!(relight||recenter);
 if(relight)shadowReq=false;
}
function applyTime8(){const t=skyClock;skyToggle(false);mapTime8=t;dusk=false;skyTime(t);planet.labels.visible=planet.lines.visible=false;
 const text=clockParts(t).slice(11,16);icon('day','day',text);$('day').title='校区日照 '+text+' · 点击恢复晴日';toast('地图日照已采用北京时间 '+text+'，点击光照按钮可恢复。',3200);changed=shadowReq=true}
