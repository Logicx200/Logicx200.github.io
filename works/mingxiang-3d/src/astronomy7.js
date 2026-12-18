// Geocentric J2000 vectors -> precession of date -> local east/north/up -> V6 model coordinates.
import * as T from './package/build/three.module.js';
import site from './geo7.json';
import atlas from './celestial/atlas.json';
const V=T.Vector3,deg=Math.PI/180,rad=1/deg,north=site.gridNorth*deg,cs=Math.cos(north),sn=Math.sin(north);
export {site,atlas,deg,rad,north};
export const bodyNames=['太阳','月球','水星','金星','火星','木星','土星'];
export const wrap=a=>((a%360)+360)%360;
export function bearing(v){return wrap((Math.atan2(v.x,-v.z)+north)*rad)}
export function alt(v){return Math.asin(Math.min(1,Math.max(-1,v.y)))*rad}
export function localDir(az,h){const t=az*deg-north;return new V(Math.sin(t)*Math.cos(h*deg),Math.sin(h*deg),-Math.cos(t)*Math.cos(h*deg))}
const sq=T.MathUtils.clamp;
export function apparent(v){
 const h=alt(v);if(h<=-1||h>=89.9)return v.clone();
 const dh=0.915*1.02/(60*Math.tan((h+10.3/(h+5.11))*deg));return localDir(bearing(v),h+dh);
}
export function observingSite(position){
 if(!position)return {lat:site.lat,lon:site.lon,km:.80};
 const east=(cs*position.x-sn*position.z)*site.scale,n=(-sn*position.x-cs*position.z)*site.scale;
 const lat0=site.lat*deg,w=Math.sqrt(1-.00669437999*Math.sin(lat0)**2);
 return {lat:site.lat+n*w*w*w*rad/(6378137*.99330562001),lon:site.lon+east*w*rad/(6378137*Math.cos(lat0)),km:(site.datum+position.y)/1000};
}
export function frameAt(utc,position=null){
 const {lat,lon,km}=observingSite(position),sp=Math.sin(lat*deg),cp=Math.cos(lat*deg);
 const jd=utc/86400000+2440587.5,d=jd-2451545,t=d/36525;
 const phase=wrap(280.46061837+360.98564736629*d+.000387933*t*t-t*t*t/38710000+lon)*deg;
 const scale=t*deg/3600;
 const za=scale*(2306.2181+.30188*t+.017998*t*t),zz=scale*(2306.2181+1.09468*t+.018203*t*t),theta=scale*(2004.3109-.42665*t-.041833*t*t);
 const east=new V(-Math.sin(phase),Math.cos(phase),0),n=new V(-sp*Math.cos(phase),-sp*Math.sin(phase),cp),up=new V(cp*Math.cos(phase),cp*Math.sin(phase),sp);
 const x=east.clone().multiplyScalar(cs).addScaledVector(n,-sn),z=n.clone().multiplyScalar(-cs).addScaledVector(east,-sn);
 const view=new T.Matrix3().set(x.x,x.y,x.z,up.x,up.y,up.z,z.x,z.y,z.z);
 const prec=new T.Matrix4().makeRotationZ(zz).multiply(new T.Matrix4().makeRotationY(-theta)).multiply(new T.Matrix4().makeRotationZ(za));
 view.multiply(new T.Matrix3().setFromMatrix4(prec));return {jd,phase,view,lat,lon,km,sp,cp,years:d/365.25};
}
export function bodyAt(i,frame,buffer){
 const [offset,count,step]=atlas.orbits[i],q=sq((frame.jd-atlas.epoch)/step,1,count-2.000001),j=Math.floor(q),f=q-j;
 const coef=[-.5*f*(1-f)**2,1+f*f*(1.5*f-2.5),f*(.5+f*(2-1.5*f)),.5*f*f*(f-1)];
 const p=new V();let aux=0;
 for(let n=0;n<4;n++){
  let a=offset+4*(j-1+n),w=coef[n];p.x+=buffer[a]*w;p.y+=buffer[a+1]*w;p.z+=buffer[a+2]*w;aux+=buffer[a+3]*w;
 }
 p.normalize().applyMatrix3(frame.view);
 let radius=0;
 if(i<2){
  const {sp,cp,km}=frame,e2=.00669437999,N=6378.137/Math.sqrt(1-e2*sp*sp),U=N*(1-e2*sp*sp)+km,B=-N*e2*sp*cp;
  p.multiplyScalar(aux*(i?20:10000)).sub(new V(-sn*B,U,-cs*B));radius=Math.asin((i?1737.4:695700)/p.length());p.normalize();
 }
 return {name:bodyNames[i],dir:apparent(p),geo:p,radius,mag:aux/100};
}
export function makeCatalog(buffer){
 const n=atlas.stars,raw=new Int32Array(buffer,0,n*6),density=new Uint8Array(buffer,n*24,512*256),orbits=new Int16Array(buffer,n*24+512*256);
 const xyz=new Float32Array(n*3),attr=new Float32Array(n*2),rate=new Float32Array(n*3);
 for(let i=0;i<n;i++){
  const j=i*6,a=raw[j]*deg/1e6,b=raw[j+1]*deg/1e6,ca=Math.cos(a),sa=Math.sin(a),cd=Math.cos(b),sd=Math.sin(b),u=raw[j+4]*deg/3600000,v=raw[j+5]*deg/3600000;
  xyz.set([cd*ca,cd*sa,sd],3*i);rate.set([-u*sa-v*sd*ca,u*ca-v*sd*sa,v*cd],3*i);attr.set([raw[j+2]/100,raw[j+3]/100],2*i);
 }
 return {xyz,rate,attr,density,orbits};
}
