import * as THREE from 'three';
import {Sky} from 'three/addons/objects/Sky.js';
import {Water} from 'three/addons/objects/Water.js';
import * as BGU from 'three/addons/utils/BufferGeometryUtils.js';

/* ---------- noise / height ---------- */
function hash(i,j){let h=Math.imul(i|0,374761393)+Math.imul(j|0,668265263);h=Math.imul(h^(h>>>13),1274126177);return((h^(h>>>16))>>>0)/4294967295;}
function vn(x,z){const i=Math.floor(x),j=Math.floor(z),fx=x-i,fz=z-j,u=fx*fx*(3-2*fx),v=fz*fz*(3-2*fz);
 return hash(i,j)*(1-u)*(1-v)+hash(i+1,j)*u*(1-v)+hash(i,j+1)*(1-u)*v+hash(i+1,j+1)*u*v;}
function fbm(x,z,o){let a=.5,s=0,n=0;for(let k=0;k<o;k++){s+=a*vn(x,z);n+=a;x=x*2.03+17.1;z=z*2.03-9.3;a*=.5;}return s/n;}
const sstep=(a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t);};
export const WATER_Y=-4.5, WORLD=2000, LIMIT=930;
export function Ht(x,z){
 const r=Math.hypot(x,z);
 const base=(fbm(x/280,z/280,4)*2-1)*20+(fbm(x/55,z/55,3)-.5)*3;
 const flat=.2+.8*sstep(15,110,r);
 const mask=sstep(300,880,r);
 const ridge=1-Math.abs(fbm(x/330+9,z/330-4,4)*2-1);
 const mount=Math.pow(mask,1.15)*(110+ridge*ridge*170)+sstep(-150,-900,z)*60;
 const lake=sstep(.6,.68,fbm(x/170+40,z/170-70,2))*18*sstep(70,150,r)*(1-mask);
 return base*flat+mount-lake+4*(1-sstep(0,90,r));
}
/* ---------- ramps (analytic, add to height field) ---------- */
export const ramps=[];
export function rampH(rp,x,z){
 const dx=x-rp.x,dz=z-rp.z;
 const u=dx*rp.c+dz*rp.s, v=-dx*rp.s+dz*rp.c;
 if(u<0||u>rp.len||Math.abs(v)>rp.w/2)return 0;
 return rp.h*Math.pow(u/rp.len,1.7);
}
export function H(x,z){
 let h=Ht(x,z);
 for(let i=0;i<ramps.length;i++){const r=ramps[i];const dx=x-r.x,dz=z-r.z;if(dx*dx+dz*dz<r.r2)h+=rampH(r,x,z)*1;}
 return h;
}
const _n=new THREE.Vector3();
export function normalAt(x,z,out){
 const e=.35,hx=H(x+e,z)-H(x-e,z),hz=H(x,z+e)-H(x,z-e);
 return (out||_n).set(-hx,2*e,-hz).normalize();
}
function normalT(x,z){const e=1,hx=Ht(x+e,z)-Ht(x-e,z),hz=Ht(x,z+e)-Ht(x,z-e);return new THREE.Vector3(-hx,2*e,-hz).normalize();}

/* ---------- procedural textures ---------- */
function canvasTex(size,fn,repeat){
 const c=document.createElement('canvas');c.width=c.height=size;const g=c.getContext('2d');fn(g,size);
 const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;if(repeat)t.repeat.set(repeat,repeat);return t;
}
export function stoneTex(){
 return canvasTex(512,(g,s)=>{
  const im=g.createImageData(s,s);
  for(let y=0;y<s;y++)for(let x=0;x<s;x++){
   const n=fbm(x/22,y/22,4),m=fbm(x/5,y/5,2);let v=95+n*90+m*40;
   const bx=(x%128),by=(y%64),line=(bx<2||by<2)?-40:0;v+=line;
   const i=(y*s+x)*4;im.data[i]=v;im.data[i+1]=v*.98;im.data[i+2]=v*.94;im.data[i+3]=255;}
  g.putImageData(im,0,0);
 });
}
function rockTex(){
 return canvasTex(256,(g,s)=>{const im=g.createImageData(s,s);
  for(let y=0;y<s;y++)for(let x=0;x<s;x++){const n=fbm(x/40,y/40,5),m=fbm(x/7,y/7,3);const v=70+n*110+m*40;const i=(y*s+x)*4;im.data[i]=v;im.data[i+1]=v*.97;im.data[i+2]=v*.93;im.data[i+3]=255;}
  g.putImageData(im,0,0);});
}
function snowTex(){
 return canvasTex(256,(g,s)=>{const im=g.createImageData(s,s);
  for(let y=0;y<s;y++)for(let x=0;x<s;x++){const n=fbm(x/30,y/30,4),m=fbm(x/4,y/4,2);const v=225+n*20+m*14;const i=(y*s+x)*4;im.data[i]=v-4;im.data[i+1]=v-1;im.data[i+2]=v+8;im.data[i+3]=255;}
  g.putImageData(im,0,0);});
}

/* ---------- build everything ---------- */
export async function buildWorld(scene,renderer,tex){
 const W={uT:{value:0}};
 // sky + sun
 const sky=new Sky();sky.scale.setScalar(20000);scene.add(sky);
 const su=sky.material.uniforms;su.turbidity.value=4;su.rayleigh.value=1.4;su.mieCoefficient.value=.004;su.mieDirectionalG.value=.85;
 const sun=new THREE.Vector3();
 const dl=new THREE.DirectionalLight(0xffdfb8,3.2);dl.castShadow=true;dl.shadow.mapSize.set(1024,1024);
 const sc=dl.shadow.camera;sc.left=-60;sc.right=60;sc.top=60;sc.bottom=-60;sc.near=1;sc.far=500;dl.shadow.bias=-.0004;dl.shadow.normalBias=.5;
 scene.add(dl,dl.target);
 const hemi=new THREE.HemisphereLight(0xaac4ff,0x5a6a50,.9);scene.add(hemi);
 scene.fog=new THREE.FogExp2(0xbcd0e4,.0016);
 W.setTime=(t)=>{ // t in 0..1 day cycle (0.25 morning,0.5 noon)
  const el=Math.sin(t*Math.PI*2-Math.PI/2)*38+4; // degrees, peaks at t=.5
  const az=(t*360)%360;
  const phi=THREE.MathUtils.degToRad(90-el),th=THREE.MathUtils.degToRad(az);
  sun.setFromSphericalCoords(1,phi,th);su.sunPosition.value.copy(sun);
  const day=THREE.MathUtils.clamp(el/20+.35,0,1);
  dl.intensity=3.8*Math.max(.04,day);hemi.intensity=.2+1.0*day;
  const fc=new THREE.Color().setHSL(.6,.35,.08+.62*day);scene.fog.color.copy(fc);
  renderer.toneMappingExposure=.35+.45*day;
  W.sunDir=sun.clone();
 };
 W.setTime(.34);
 W.light=dl;
 // terrain
 const SEG=256,geo=new THREE.PlaneGeometry(WORLD,WORLD,SEG,SEG);geo.rotateX(-Math.PI/2);
 const pos=geo.attributes.position;
 for(let i=0;i<pos.count;i++)pos.setY(i,Ht(pos.getX(i),pos.getZ(i)));
 geo.computeVertexNormals();
 const uv=geo.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,pos.getX(i)/6,pos.getZ(i)/6);
 /* low-frequency masks baked per vertex (a 7.8 m grid can represent these; vertex texture taps at that spacing alias) */
 {const n=pos.count,A=new Float32Array(n*4),B=new Float32Array(n*4);for(let i=0;i<n;i++){const x=pos.getX(i),z=pos.getZ(i);
   A[i*4]=fbm(x/160+2.3,z/160+7.7,2);A[i*4+1]=fbm(x/350+5.1,z/350+1.3,2);A[i*4+2]=fbm(x/220+9.4,z/220+3.8,2);A[i*4+3]=fbm(x/70+6.6,z/70+.3,2);
   B[i*4]=fbm(x/45+.7,z/45+1.9,1);B[i*4+1]=fbm(x/110+3.1,z/110+5.3,2);B[i*4+2]=fbm(x/35+8.2,z/35+2.6,1);B[i*4+3]=fbm(x/70+4.4,z/70+9.1,2);}
  geo.setAttribute('aA',new THREE.BufferAttribute(A,4));geo.setAttribute('aB',new THREE.BufferAttribute(B,4));}
 tex.grass.wrapS=tex.grass.wrapT=THREE.RepeatWrapping;tex.grass.colorSpace=THREE.SRGBColorSpace;tex.grass.anisotropy=8;
 await new Promise(r=>setTimeout(r,0));
 const rock=rockTex(),snow=snowTex();
 const mat=new THREE.MeshStandardMaterial({map:tex.grass,roughness:.92,metalness:0});
 mat.userData.rock=rock;mat.userData.snow=snow;
 mat.onBeforeCompile=sh=>{
  sh.uniforms.tRock={value:rock};sh.uniforms.tSnow={value:snow};sh.uniforms.uT=W.uT;
  sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vWP;varying vec3 vWN;varying vec4 vA;varying vec4 vB;attribute vec4 aA;attribute vec4 aB;')
   .replace('#include <begin_vertex>','#include <begin_vertex>\nvWP=(modelMatrix*vec4(position,1.)).xyz;vWN=normalize(mat3(modelMatrix)*normal);\nvA=aA;vB=aB;');
  sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vWP;varying vec3 vWN;varying vec4 vA;varying vec4 vB;uniform sampler2D tRock;uniform sampler2D tSnow;uniform float uT;')
   .replace('#include <map_fragment>',`
   vec4 gr=texture2D(map,vMapUv);vec4 gr2=texture2D(map,vMapUv*.23+.37);
   float mac=vA.x;
   vec3 grass=gr.rgb*gr2.rgb*2.2*mix(vec3(.5,.6,.4),vec3(.74,.68,.46),smoothstep(.4,.7,mac));
   grass*=mix(vec3(.78,.86,.7),vec3(1.12,1.08,.9),vA.y);
   float dirt=smoothstep(.6,.72,vA.z);grass=mix(grass,vec3(.40,.33,.21)*(.8+gr.r*.6),dirt*.75);
   vec3 fq=texture2D(tRock,vMapUv*2.7).rgb;float fl=step(.965,fq.g)*step(.45,mac)*(1.-dirt);grass=mix(grass,mix(vec3(.95,.85,.3),vec3(.95,.95,.9),step(.5,fq.b)),fl*.9);
   vec3 rk=texture2D(tRock,vMapUv*.5).rgb*(.6+.5*texture2D(tRock,vMapUv*.05).rgb);
   vec3 sn=texture2D(tSnow,vMapUv*.6).rgb;float snowPatch=smoothstep(.55,.75,vA.w)*smoothstep(2.,26.,vWP.y);
   float slope=1.-clamp(vWN.y,0.,1.);float nz0=vB.x;
   float hgt=vWP.y+(vB.y-.5)*28.;
   float wRock=smoothstep(.11,.28,slope);
   float wSnow=smoothstep(62.,92.,hgt)*(1.-smoothstep(.22,.5,slope))*smoothstep(.15,.55,nz0);
   float wDry=smoothstep(-2.,3.,-hgt+5.0)*0.0;
   float nz=vB.z;
   rk*=.78+.28*sin(vWP.y*.55+nz*5.)*.5+.16*nz;
   rk=mix(rk,rk*vec3(1.08,.98,.88),smoothstep(.4,.7,vB.w));
   wRock=clamp(wRock+smoothstep(30.,70.,vWP.y)*smoothstep(.04,.2,slope)*.8,0.,1.);
   vec3 col=mix(grass,rk,wRock);col=mix(col,sn,max(wSnow,snowPatch*.8*(1.-wRock)));
   col=mix(col,vec3(.34,.30,.24)*(.7+.5*gr.r),smoothstep(-.5,-3.,vWP.y));
   float fy=vWP.y+4.5;float foam=smoothstep(.6,.05,fy)*smoothstep(-1.,-.1,fy);
   if(foam>.001){float fn=texture2D(tRock,vMapUv*2.2+vec2(uT*.03,uT*.02)).r;foam*=smoothstep(.3,.62,fn+sin(uT*1.3+vWP.x*.4+vWP.z*.3)*.15);}
   col=mix(col,vec3(.96,.98,1.),clamp(foam,0.,1.)*.9);
   diffuseColor.rgb*=col;`);
 };
 /* split into 8x8 chunks so frustum culling works in the main and mirror passes */
 const terrain=new THREE.Group();{const N=SEG+1,CS=32,nc=SEG/CS,names=['position','normal','uv','aA','aB'],src=names.map(n=>geo.attributes[n]),idx=[];
  for(let iy=0;iy<CS;iy++)for(let ix=0;ix<CS;ix++){const a=ix+(CS+1)*iy,b=ix+(CS+1)*(iy+1),c=ix+1+(CS+1)*(iy+1),d=ix+1+(CS+1)*iy;idx.push(a,b,d,b,c,d);}
  for(let cz=0;cz<nc;cz++)for(let cx=0;cx<nc;cx++){const g=new THREE.BufferGeometry();
   names.forEach((n,k)=>{const s=src[k],is=s.itemSize,arr=new Float32Array((CS+1)*(CS+1)*is);let o=0;for(let j=0;j<=CS;j++)for(let i=0;i<=CS;i++){const v=(cz*CS+j)*N+(cx*CS+i);for(let q=0;q<is;q++)arr[o++]=s.array[v*is+q];}g.setAttribute(n,new THREE.BufferAttribute(arr,is));});
   g.setIndex(idx);const m=new THREE.Mesh(g,mat);m.receiveShadow=true;terrain.add(m);}}
 scene.add(terrain);W.terrain=terrain;geo.dispose();
 // water
 const wn=tex.waterN;wn.wrapS=wn.wrapT=THREE.RepeatWrapping;
 const water=new Water(new THREE.PlaneGeometry(WORLD*1.4,WORLD*1.4),{textureWidth:256,textureHeight:256,waterNormals:wn,sunDirection:sun.clone(),sunColor:0xffffff,waterColor:0x0d3b4a,distortionScale:2.2,fog:true});
 water.rotation.x=-Math.PI/2;water.position.y=WATER_Y;scene.add(water);W.water=water;
 {/* the reflection pass re-renders the scene (and the shadow map): do it every 2nd frame, without shadow re-render or grass */
  const obr=water.onBeforeRender;let wf=0,once=false;
  const lakeCells=[];for(let cz=-WORLD*.7;cz<WORLD*.7;cz+=64)for(let cx=-WORLD*.7;cx<WORLD*.7;cx+=64){let w=false;for(let a=0;a<3&&!w;a++)for(let b=0;b<3;b++)if(Ht(cx+a*21+11,cz+b*21+11)<WATER_Y+.6){w=true;break;}if(w)lakeCells.push(cx+32,cz+32);}
  const _lf=new THREE.Frustum(),_lm=new THREE.Matrix4(),_ls=new THREE.Sphere(new THREE.Vector3(),52);
  const lakeSeen=cam=>{_lm.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);_lf.setFromProjectionMatrix(_lm);const cp=cam.position;
   for(let i=0;i<lakeCells.length;i+=2){const dx=lakeCells[i]-cp.x,dz=lakeCells[i+1]-cp.z;if(dx*dx+dz*dz>1000000)continue;_ls.center.set(lakeCells[i],WATER_Y,lakeCells[i+1]);if(_lf.intersectsSphere(_ls))return true;}return false;};

  water.onBeforeRender=function(r,sc,cam){if((wf++&1))return;if(once&&!lakeSeen(cam))return;once=true;const g=window.__grassM,gv=g&&g.visible,su=r.shadowMap.autoUpdate;if(g)g.visible=false;r.shadowMap.autoUpdate=false;
   if(!W.noRefl)W.noRefl=scene.children.filter(o=>o.userData.noRefl);const nr=W.noRefl,pv=W._pv||(W._pv=[]);for(let i=0;i<nr.length;i++){pv[i]=nr[i].visible;nr[i].visible=false;}
   try{obr.call(this,r,sc,cam);}finally{r.shadowMap.autoUpdate=su;if(g)g.visible=gv;for(let i=0;i<nr.length;i++)nr[i].visible=pv[i];}};}
 W.updateWater=(dt)=>{W.uT.value+=dt;water.material.uniforms.time.value+=dt*.6;water.material.uniforms.sunDirection.value.copy(sun);};
 return W;
}
export {THREE,fbm,sstep,BGU};
