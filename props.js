import {THREE,Ht,H,ramps,rampH,WATER_Y,LIMIT,fbm,stoneTex,BGU} from './world.js';
const {Vector3}=THREE;
let seed=1337;const rnd=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
const rr=(a,b)=>a+rnd()*(b-a);

const _RM={};
function wedgeRamp(scene,rp,mat){
 const nu=16,nv=6,P=[],I=[],U=[];
 const at=(u,v)=>{const x=rp.x+u*rp.c-v*rp.s,z=rp.z+u*rp.s+v*rp.c;return [x,z];};
 const hu=u=>rp.h*Math.pow(u/rp.len,1.7);
 const surf=(u,v)=>{const [x,z]=at(u,v);return [x,Ht(x,z)+hu(u),z];};
 const grnd=(u,v)=>{const [x,z]=at(u,v);return [x,Ht(x,z)-.6,z];};
 const quad=(a,b,c,d,uv)=>{const n=P.length/3;P.push(...a,...b,...c,...d);U.push(...uv);I.push(n,n+1,n+2,n,n+2,n+3);};
 for(let i=0;i<nu;i++)for(let j=0;j<nv;j++){
  const u0=rp.len*i/nu,u1=rp.len*(i+1)/nu,v0=-rp.w/2+rp.w*j/nv,v1=-rp.w/2+rp.w*(j+1)/nv;
  quad(surf(u0,v0),surf(u1,v0),surf(u1,v1),surf(u0,v1),[u0/1.4,v0/1.4,u1/1.4,v0/1.4,u1/1.4,v1/1.4,u0/1.4,v1/1.4]);
 }
 for(let i=0;i<nu;i++){
  const u0=rp.len*i/nu,u1=rp.len*(i+1)/nu;
  quad(surf(u0,-rp.w/2),grnd(u0,-rp.w/2),grnd(u1,-rp.w/2),surf(u1,-rp.w/2),[0,0,0,1,1,1,1,0]);
  quad(surf(u1,rp.w/2),grnd(u1,rp.w/2),grnd(u0,rp.w/2),surf(u0,rp.w/2),[0,0,0,1,1,1,1,0]);
 }
 quad(surf(rp.len,rp.w/2),grnd(rp.len,rp.w/2),grnd(rp.len,-rp.w/2),surf(rp.len,-rp.w/2),[0,0,0,1,1,1,1,0]);
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));g.setIndex(I);g.computeVertexNormals();
 const mm=_RM.ramp||(_RM.ramp=(()=>{const q=mat.clone();q.side=THREE.DoubleSide;q.color=new THREE.Color(0xc9a87a);q.emissive=new THREE.Color(0x3a2814);return q;})());const m=new THREE.Mesh(g,mm);m.castShadow=m.receiveShadow=true;scene.add(m);
 // glowing lip marker
 const [lx,ly,lz]=surf(rp.len,0);
 const lk=rp.boost?'lipB':'lipN';const lip=new THREE.Mesh(new THREE.BoxGeometry(.14,.14,rp.w),_RM[lk]||(_RM[lk]=new THREE.MeshStandardMaterial(rp.boost?{color:0x66ccff,emissive:0x2299ff,emissiveIntensity:2.2}:{color:0xffc04a,emissive:0xff9a1a,emissiveIntensity:1.2})));
 lip.position.set(lx,ly+.15,lz);lip.rotation.y=-Math.atan2(rp.s,rp.c);scene.add(lip);
}
function addRamp(scene,mat,x,z,len,w,h,yaw,boost){
 if(yaw===undefined){const e=2,gx=Ht(x+e,z)-Ht(x-e,z),gz=Ht(x,z+e)-Ht(x,z-e);yaw=Math.atan2(-gz,-gx);} // face downhill-travel direction
 const rp={x,z,len,w,h,boost,c:Math.cos(yaw),s:Math.sin(yaw),r2:(len+w)*(len+w)};
 // shift so ramp is centred on (x,z) along u start; fine
 ramps.push(rp);wedgeRamp(scene,rp,mat);return rp;
}

export function buildProps(scene,tex,dragonPaths){
 const out={chimneys:[],rails:[],obst:new Map(),pois:[],ramps};
 const wood=new THREE.MeshStandardMaterial({map:tex.wood,roughness:.75,color:0xd0b090});tex.wood.wrapS=tex.wood.wrapT=THREE.RepeatWrapping;tex.wood.colorSpace=THREE.SRGBColorSpace;
 const stoneM=new THREE.MeshStandardMaterial({map:stoneTex(),roughness:.95});stoneM.map.repeat.set(1,1);
 const addObst=(x,z,r)=>{const k=(Math.floor(x/16)+512)*1024+(Math.floor(z/16)+512);let a=out.obst.get(k);if(!a)out.obst.set(k,a=[]);a.push({x,z,r});};
 const _on=[];out.obstNear=(x,z)=>{const ci=Math.floor(x/16),cj=Math.floor(z/16);_on.length=0;for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){const a=out.obst.get((ci+i+512)*1024+(cj+j+512));if(a)for(let k=0;k<a.length;k++)_on.push(a[k]);}return _on;};
 // --- ramps: starter park near origin + scattered + dragon kickers
 const nRp0=scene.children.length;
 const used=[];
 const free=(x,z,d)=>used.every(u=>Math.hypot(u[0]-x,u[1]-z)>d);
 const place=(x,z,len,w,h,d)=>{if(!free(x,z,d||26))return;const lv=Ht(x,z);if(lv<WATER_Y+2)return;used.push([x,z]);addRamp(scene,wood,x,z,len,w,h);};
 for(let i=0;i<46;i++){const a=rnd()*6.283,r=rr(30,420);place(Math.cos(a)*r,Math.sin(a)*r,rr(7,10),rr(5,7),rr(2.4,3.6));}
 // dragon kickers: big ramps beneath each dragon's orbit
 dragonPaths.forEach(p=>{for(let k=0;k<4;k++){const a=k*Math.PI/2+.3,x=p.cx+Math.cos(a)*p.r,z=p.cz+Math.sin(a)*p.r;
  const sx=x-Math.cos(a+Math.PI/2)*16,sz=z-Math.sin(a+Math.PI/2)*16;
  if(Ht(x,z)>WATER_Y+3&&Ht(sx,sz)>WATER_Y+3&&free(x,z,18)){used.push([x,z]);p.kickers=(p.kickers||[]);
   p.kickers.push(addRamp(scene,wood,sx,sz,24,11,8,a+Math.PI/2,true));} }});
 mergeStatic(scene.children.slice(nRp0),200);
 // --- rails
 const railMat=new THREE.MeshStandardMaterial({color:0x8a8f96,metalness:.8,roughness:.35});
 const postMat=new THREE.MeshStandardMaterial({color:0x3a2c1e,roughness:.9});
 const nR0=scene.children.length;
 for(let i=0;i<36;i++){
  const a=rnd()*6.283,r=rr(25,400),x=Math.cos(a)*r,z=Math.sin(a)*r,yaw=rnd()*6.283,L=rr(10,18);
  if(Ht(x,z)<WATER_Y+2||!free(x,z,22))continue;used.push([x,z]);
  const ax=x-Math.cos(yaw)*L/2,az=z-Math.sin(yaw)*L/2,bx=x+Math.cos(yaw)*L/2,bz=z+Math.sin(yaw)*L/2;
  const A=new Vector3(ax,Ht(ax,az)+1,az),B=new Vector3(bx,Ht(bx,bz)+1,bz);
  const len=A.distanceTo(B);const beam=new THREE.Mesh(new THREE.CylinderGeometry(.09,.09,len,8),railMat);
  beam.position.copy(A).add(B).multiplyScalar(.5);beam.quaternion.setFromUnitVectors(new Vector3(0,1,0),B.clone().sub(A).normalize());beam.castShadow=true;scene.add(beam);
  for(let k=0;k<=4;k++){const t=k/4,px=ax+(bx-ax)*t,pz=az+(bz-az)*t,gy=Ht(px,pz),top=A.y+(B.y-A.y)*t;
   const p=new THREE.Mesh(new THREE.BoxGeometry(.2,top-gy+.4,.2),postMat);p.position.set(px,(top+gy-.4)/2,pz);p.castShadow=false;scene.add(p);}
  out.rails.push({a:A,b:B,len});
 }
 mergeStatic(scene.children.slice(nR0),200);
 // --- trees
 const cone=(r,h,y)=>{const g=new THREE.ConeGeometry(r,h,7,1);g.translate(0,y+h/2,0);return g;};
 const parts=[];const trunk=new THREE.CylinderGeometry(.25,.35,2.2,6);trunk.translate(0,1.1,0);
 const colr=(g,c)=>{const n=g.attributes.position.count,a=new Float32Array(n*3);const C=new THREE.Color(c);for(let i=0;i<n;i++){a[i*3]=C.r;a[i*3+1]=C.g;a[i*3+2]=C.b;}g.setAttribute('color',new THREE.BufferAttribute(a,3));return g;};
 parts.push(colr(trunk.toNonIndexed(),0x5a3f28));
 [[2.6,3.4,1.6,0x2a5a40],[2.1,3.0,3.4,0x2f6a3c],[1.5,2.6,5.2,0x377844],[.9,2.2,6.8,0x408450]].forEach(([r,h,y,c])=>{parts.push(colr(cone(r,h,y).toNonIndexed(),c));parts.push(colr(cone(r*.6,h*.55,y+h*.45).toNonIndexed(),0xeef3f8));});
 parts.forEach(g=>{g.deleteAttribute('uv');});
 const treeGeo=BGU.mergeGeometries(parts.map(g=>{g.deleteAttribute('uv');return g;}));
 const treeMat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.9,flatShading:true});
 const T=[];
 for(let n=0;n<14000&&T.length<3600;n++){
  const x=rr(-LIMIT,LIMIT),z=rr(-LIMIT,LIMIT),r=Math.hypot(x,z);if(r<22)continue;
  const h=Ht(x,z);if(h<WATER_Y+1.2||h>66)continue;
  if(fbm(x/140+3,z/140+8,3)<.46-(h>40?.0:0))continue;
  const e=1.5,sl=Math.hypot(Ht(x+e,z)-Ht(x-e,z),Ht(x,z+e)-Ht(x,z-e))/(2*e);if(sl>.55)continue;
  if(used.some(u=>Math.hypot(u[0]-x,u[1]-z)<14))continue;
  T.push([x,h,z,rr(.8,1.5),rnd()*6.28]);addObst(x,z,.7*rr(.8,1.9));
 }
/* merge static meshes sharing a material (per spatial cell) into one draw call */
 function mergeStatic(list,cell){cell=cell||Infinity;const meshes=[];list.forEach(o=>{o.updateMatrixWorld(true);o.traverse(m=>{if(m.isMesh&&!m.isInstancedMesh&&!m.isSkinnedMesh&&!Array.isArray(m.material))meshes.push(m);});});
  const groups=new Map(),_mv=new THREE.Vector3();
  for(const m of meshes){if(!m.geometry.boundingBox)m.geometry.computeBoundingBox();const c=m.geometry.boundingBox.getCenter(_mv).applyMatrix4(m.matrixWorld),k=m.material.uuid+(m.castShadow?'c':'-')+(m.receiveShadow?'r':'-')+Math.floor(c.x/cell)+','+Math.floor(c.z/cell);let a=groups.get(k);if(!a)groups.set(k,a=[]);a.push(m);}
  for(const ms of groups.values()){
   const hasUV=ms.every(m=>m.geometry.attributes.uv),allIdx=ms.every(m=>m.geometry.index);
   const geos=ms.map(m=>{let g=m.geometry.clone();if(g.index&&!allIdx)g=g.toNonIndexed();for(const n of Object.keys(g.attributes))if(n!=='position'&&n!=='normal'&&!(n==='uv'&&hasUV))g.deleteAttribute(n);if(!g.attributes.normal)g.computeVertexNormals();g.applyMatrix4(m.matrixWorld);return g;});
   let mg=null;try{mg=BGU.mergeGeometries(geos);}catch(e){}if(!mg)continue;
   const f=ms[0],nm=new THREE.Mesh(mg,f.material);nm.castShadow=f.castShadow;nm.receiveShadow=f.receiveShadow;
   ms.forEach(m=>{if(m.parent)m.parent.remove(m);});scene.add(nm);}
  list.forEach(o=>{if(!o.isMesh&&o.parent===scene&&o.children.length===0)scene.remove(o);});}
 /* split big instanced sets into spatial tiles so view + shadow frustum culling can skip far tiles */
 function splitInstanced(src,cell){const g=new Map(),m=new THREE.Matrix4(),c=new THREE.Color();
  for(let i=0;i<src.count;i++){src.getMatrixAt(i,m);const k=Math.floor(m.elements[12]/cell)+','+Math.floor(m.elements[14]/cell);let a=g.get(k);if(!a)g.set(k,a=[]);a.push(i);}
  for(const idx of g.values()){const im=new THREE.InstancedMesh(src.geometry,src.material,idx.length);im.castShadow=src.castShadow;im.receiveShadow=src.receiveShadow;im.userData.noRefl=true;im.matrixAutoUpdate=false;im.updateMatrix();
   idx.forEach((i,j)=>{src.getMatrixAt(i,m);im.setMatrixAt(j,m);if(src.instanceColor){src.getColorAt(i,c);im.setColorAt(j,c);}});scene.add(im);}}
 const trees=new THREE.InstancedMesh(treeGeo,treeMat,T.length);trees.castShadow=true;trees.receiveShadow=true;
 const m4=new THREE.Matrix4(),q=new THREE.Quaternion(),sc=new Vector3();
 const tc=new THREE.Color();T.forEach((t,i)=>{q.setFromEuler(new THREE.Euler((rnd()-.5)*.12,t[4],(rnd()-.5)*.12));sc.set(t[3]*rr(.9,1.15),t[3]*rr(.85,1.3),t[3]*rr(.9,1.15));m4.compose(new Vector3(t[0],t[1]-.3,t[2]),q,sc);trees.setMatrixAt(i,m4);tc.setRGB(rr(.8,1.05),rr(.85,1.1),rr(.85,1.15));trees.setColorAt(i,tc);});
 splitInstanced(trees,200);
 // birches + shrubs for variety
 {const bp=[];const bt=new THREE.CylinderGeometry(.14,.2,3.4,6);bt.translate(0,1.7,0);bp.push(colr(bt.toNonIndexed(),0xe8e4da));
  [[1.5,3.6,0],[1.1,4.6,.4],[.9,3.2,-.5]].forEach(([r,y,ox],k)=>{const ic=new THREE.IcosahedronGeometry(r,1);ic.translate(ox,y,k*.2);bp.push(colr(ic.toNonIndexed(),[0x6f8a48,0x7d9650,0x607d3e][k]));});
  const bgeo=BGU.mergeGeometries(bp.map(g=>{g.deleteAttribute('uv');return g;}));
  const B=[];for(let n=0;n<6000&&B.length<500;n++){const x=rr(-LIMIT,LIMIT),z=rr(-LIMIT,LIMIT),h=Ht(x,z);if(Math.hypot(x,z)<24||h<WATER_Y+1.2||h>30)continue;if(fbm(x/110+9,z/110+2,3)<.5)continue;if(used.some(u=>Math.hypot(u[0]-x,u[1]-z)<14))continue;B.push([x,h,z,rr(.8,1.5),rnd()*6.28]);addObst(x,z,.5);}
  const bm=new THREE.InstancedMesh(bgeo,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.9,flatShading:true}),B.length);bm.castShadow=true;bm.receiveShadow=true;
  B.forEach((t,i)=>{q.setFromEuler(new THREE.Euler((rnd()-.5)*.1,t[4],(rnd()-.5)*.1));sc.set(t[3],t[3]*rr(.9,1.25),t[3]);m4.compose(new Vector3(t[0],t[1]-.2,t[2]),q,sc);bm.setMatrixAt(i,m4);tc.setRGB(rr(.85,1.2),rr(.9,1.1),rr(.8,1));bm.setColorAt(i,tc);});splitInstanced(bm,200);
  const sg=new THREE.IcosahedronGeometry(.9,1);sg.scale(1,.65,1);sg.translate(0,.4,0);const S=[];
  for(let n=0;n<8000&&S.length<900;n++){const x=rr(-LIMIT,LIMIT),z=rr(-LIMIT,LIMIT),h=Ht(x,z);if(Math.hypot(x,z)<12||h<WATER_Y+.8||h>36)continue;if(used.some(u=>Math.hypot(u[0]-x,u[1]-z)<9))continue;S.push([x,h,z,rr(.6,1.6),rnd()*6.28]);}
  const sm=new THREE.InstancedMesh(sg,new THREE.MeshStandardMaterial({roughness:1,flatShading:true,color:0xffffff}),S.length);sm.castShadow=true;sm.receiveShadow=true;
  S.forEach((t,i)=>{q.setFromEuler(new THREE.Euler(0,t[4],0));sc.set(t[3]*rr(.8,1.4),t[3]*rr(.7,1.1),t[3]*rr(.8,1.4));m4.compose(new Vector3(t[0],t[1]-.1,t[2]),q,sc);sm.setMatrixAt(i,m4);tc.setHSL(rr(.25,.33),rr(.22,.34),rr(.2,.3));sm.setColorAt(i,tc);});splitInstanced(sm,200);}
 // --- rocks
 const rg=new THREE.IcosahedronGeometry(1,2);const rp=rg.attributes.position;for(let i=0;i<rp.count;i++){const x=rp.getX(i),y=rp.getY(i),z=rp.getZ(i),k=1+(fbm(x*2+5,z*2+y,3)-.5)*.7;rp.setXYZ(i,x*k,y*k*.7,z*k);}rg.computeVertexNormals();
 const rockM=new THREE.MeshStandardMaterial({map:stoneM.map,roughness:1,color:0xb8b2aa});
 const R=[];for(let n=0;n<4000&&R.length<500;n++){const x=rr(-LIMIT,LIMIT),z=rr(-LIMIT,LIMIT),h=Ht(x,z);if(h<WATER_Y||h>42||Math.hypot(x,z)<18)continue;if(!used.every(u=>Math.hypot(u[0]-x,u[1]-z)>10))continue;R.push([x,h,z,rr(1.2,4)]);addObst(x,z,R[R.length-1][3]*.8);}
 const rocks=new THREE.InstancedMesh(rg,rockM,R.length);rocks.castShadow=rocks.receiveShadow=true;
 R.forEach((t,i)=>{q.setFromEuler(new THREE.Euler(rnd(),rnd()*6,rnd()));sc.set(t[3]*rr(.8,1.4),t[3],t[3]*rr(.8,1.4));m4.compose(new Vector3(t[0],t[1]+t[3]*.1,t[2]),q,sc);rocks.setMatrixAt(i,m4);});
 splitInstanced(rocks,200);
 // --- village "Whiterun" (cabins)
 const findSite=(r0,r1,a0)=>{for(let r=r0;r<r1;r+=8)for(let k=0;k<24;k++){const a=a0+k*.26,x=Math.cos(a)*r,z=Math.sin(a)*r;let ok=true,lo=1e9,hi=-1e9;for(let q=0;q<8;q++){const h=Ht(x+Math.cos(q*.785)*30,z+Math.sin(q*.785)*30);lo=Math.min(lo,h);hi=Math.max(hi,h);}if(lo>.5&&hi-lo<9)return [x,z];}return [r0,0];};
 const [VX,VZ]=findSite(110,300,-.5);out.pois.push({name:'Whiterun Hold',x:VX,z:VZ});
 const thatch=new THREE.MeshStandardMaterial({color:0x4a3a2a,roughness:1});
 const winM=new THREE.MeshBasicMaterial({color:0xffb45a}),doorM=new THREE.MeshStandardMaterial({color:0x2a1c12,roughness:.9}),snowM=new THREE.MeshStandardMaterial({color:0xeef3f8,roughness:.95});
 const cabinPos=[];const nV0=scene.children.length;
 const TM=new THREE.MeshStandardMaterial({color:0x2b1d12,roughness:.9}),FM=new THREE.MeshStandardMaterial({color:0x8a7355,roughness:.95}),BM=new THREE.MeshStandardMaterial({color:0x6b4a2a,roughness:.9});
 for(let i=0;i<8;i++){
  const a=i/8*6.283+.3,r=rr(15,30),x=VX+Math.cos(a)*r,z=VZ+Math.sin(a)*r,y=Ht(x,z);const w=rr(6.5,8.5),d=rr(5.5,7),h=3.0;
  const g=new THREE.Group();g.position.set(x,y,z);g.rotation.y=Math.atan2(VX-x,VZ-z)+(rnd()-.5)*.5;
  const wm=wood.clone();wm.map=tex.wood.clone();wm.map.needsUpdate=true;wm.map.repeat.set(w/1.6,h/1.6);
  const found=new THREE.Mesh(new THREE.BoxGeometry(w+.5,1.6,d+.5),stoneM);found.position.y=-.2;
  const body=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),wm);body.position.y=h/2+.6;
  const hw=d/2+.7,rise=2.4,slope=Math.atan2(rise,d/2+.7),sl=Math.hypot(hw,rise);
  [-1,1].forEach(s=>{const slab=new THREE.Mesh(new THREE.BoxGeometry(w+1.4,.22,sl),thatch);slab.position.set(0,h+.6+rise/2,s*hw/2);slab.rotation.x=s*slope;g.add(slab);
   const sn=new THREE.Mesh(new THREE.BoxGeometry(w+1.5,.2,sl*.92),snowM);sn.position.set(0,h+.6+rise/2+.2,s*hw/2);sn.rotation.x=s*slope;g.add(sn);});
  const tri=new THREE.Shape();tri.moveTo(-hw,0);tri.lineTo(hw,0);tri.lineTo(0,rise);
  [-1,1].forEach(s=>{const gb=new THREE.Mesh(new THREE.ShapeGeometry(tri),wm);gb.position.set(s*(w/2+.01),h+.6,0);gb.rotation.y=s*Math.PI/2;g.add(gb);});
  found.material=stoneM.clone();found.material.polygonOffset=true;found.material.polygonOffsetFactor=1;
  const door=new THREE.Mesh(new THREE.BoxGeometry(1.3,2.2,.15),doorM);door.position.set(0,1.7,d/2+.02);
  const win1=new THREE.Mesh(new THREE.PlaneGeometry(1.3,1.1),winM);win1.position.set(-w/2+1.2,2.5,d/2+.04);const win2=win1.clone();win2.position.x=w/2-1.2;
  const chim=new THREE.Mesh(new THREE.BoxGeometry(.9,2.4,.9),stoneM);chim.position.set(w/2-1.2,h+2.2,0);
  [body,found,chim].forEach(o=>{o.castShadow=o.receiveShadow=true;});
  {const tm=TM;
   [[-1,-1],[1,-1],[-1,1],[1,1]].forEach(([sx,sz])=>{const pt=new THREE.Mesh(new THREE.BoxGeometry(.28,h,.28),tm);pt.position.set(sx*w/2,h/2+.6,sz*d/2);g.add(pt);});
   [.35,.7].forEach(f=>{const bd=new THREE.Mesh(new THREE.BoxGeometry(w+.1,.2,d+.1),tm);bd.position.y=.6+h*f;g.add(bd);});
   const rc=new THREE.Mesh(new THREE.BoxGeometry(w+1.6,.2,.34),tm);rc.position.y=h+.6+rise+.1;g.add(rc);
   out.chimneys.push({x:x+Math.sin(g.rotation.y+Math.PI/2)*(w/2-1.2),z:z+Math.cos(g.rotation.y+Math.PI/2)*(w/2-1.2),y:y+h+4.6});
   // picket fence segment
   const fm=FM;const fa=g.rotation.y+Math.PI/2;
   for(let k=-3;k<=3;k++){const fx=x+Math.sin(g.rotation.y)*(d/2+5.5)+Math.sin(fa)*k*.9,fz=z+Math.cos(g.rotation.y)*(d/2+5.5)+Math.cos(fa)*k*.9;const pk=new THREE.Mesh(new THREE.BoxGeometry(.12,1.1,.08),fm);pk.position.set(fx,Ht(fx,fz)+.55,fz);pk.rotation.y=fa;scene.add(pk);}}
  g.add(found,body,door,win1,win2,chim);scene.add(g);cabinPos.push([x+Math.sin(g.rotation.y)*(d/2+1.5),z+Math.cos(g.rotation.y)*(d/2+1.5)]);addObst(x,z,Math.max(w,d)*.62);
  {const bm=BM;for(let k=0;k<2;k++){const bx=x+Math.sin(g.rotation.y+1.2)*(w/2+1)+k*.9,bz=z+Math.cos(g.rotation.y+1.2)*(d/2+.5);const by=Ht(bx,bz);const b=new THREE.Mesh(new THREE.CylinderGeometry(.35,.38,.8,10),bm);b.position.set(bx,by+.4,bz);b.castShadow=true;scene.add(b);}}
  // lantern post
  const lp=new THREE.Mesh(new THREE.CylinderGeometry(.08,.1,2.4,6),postMat);const lx=x+Math.sin(g.rotation.y)*(d/2+3),lz=z+Math.cos(g.rotation.y)*(d/2+3);lp.position.set(lx,Ht(lx,lz)+1.2,lz);scene.add(lp);
  const lamp=new THREE.Mesh(new THREE.SphereGeometry(.22,8,8),winM);lamp.position.set(lx,Ht(lx,lz)+2.5,lz);scene.add(lamp);
 }
 mergeStatic(scene.children.slice(nV0));

 // dirt paths from cabins to the village centre
 {const pm=new THREE.MeshStandardMaterial({color:0x5b4a33,roughness:1,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
  const ribbon=(x0,z0,x1,z1,wd)=>{const L=Math.hypot(x1-x0,z1-z0),n=Math.max(2,Math.ceil(L/2)),dx=(x1-x0)/L,dz=(z1-z0)/L,px=-dz*wd/2,pz=dx*wd/2,pos=[],idx=[];
   for(let i=0;i<=n;i++){const t=i/n,cx=x0+(x1-x0)*t+Math.sin(t*9+x0)*.8,cz=z0+(z1-z0)*t+Math.cos(t*7+z0)*.8;pos.push(cx+px,Ht(cx+px,cz+pz)+.07,cz+pz,cx-px,Ht(cx-px,cz-pz)+.07,cz-pz);if(i<n){const k=i*2;idx.push(k,k+1,k+2,k+1,k+3,k+2);}}
   const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();const m=new THREE.Mesh(g,pm);m.receiveShadow=true;scene.add(m);};
  cabinPos.forEach(c=>ribbon(c[0],c[1],VX,VZ,2.2));}
 // --- ruins "Bleak Falls Barrow"
 let [BX,BZ]=findSite(200,420,3.7);if(Math.hypot(BX-VX,BZ-VZ)<150)[BX,BZ]=findSite(300,520,2.2);out.pois.push({name:'Bleak Falls Barrow',x:BX,z:BZ});
 const nB0=scene.children.length;
 for(let i=0;i<10;i++){const a=i/10*6.283,x=BX+Math.cos(a)*18,z=BZ+Math.sin(a)*18,y=Ht(x,z);
  const hgt=rr(6,9);const p=new THREE.Mesh(new THREE.CylinderGeometry(.9,1.1,hgt,10),stoneM);p.position.set(x,y+hgt/2-.5,z);p.castShadow=p.receiveShadow=true;scene.add(p);addObst(x,z,1.1);
  if(i%2===0){const a2=(i+1)/10*6.283,x2=BX+Math.cos(a2)*18,z2=BZ+Math.sin(a2)*18;const lin=new THREE.Mesh(new THREE.BoxGeometry(Math.hypot(x2-x,z2-z)+1.4,1.1,1.6),stoneM);lin.position.set((x+x2)/2,y+hgt-.2,(z+z2)/2);lin.rotation.y=-Math.atan2(z2-z,x2-x);lin.castShadow=true;scene.add(lin);}}
 mergeStatic(scene.children.slice(nB0));
 place(BX+30,BZ+4,9,7,3.2,5);
 // --- College tower
 const [CX,CZ]=findSite(380,560,-1.6);out.pois.push({name:'College of Winterhold',x:CX,z:CZ});
 const tow=new THREE.Mesh(new THREE.CylinderGeometry(5,6.5,34,14),stoneM);tow.position.set(CX,Ht(CX,CZ)+15,CZ);tow.castShadow=tow.receiveShadow=true;scene.add(tow);addObst(CX,CZ,7);
 const tr=new THREE.Mesh(new THREE.ConeGeometry(7.2,12,14),new THREE.MeshStandardMaterial({color:0x2a3a6a,roughness:.8}));tr.position.set(CX,Ht(CX,CZ)+38,CZ);tr.castShadow=true;scene.add(tr);
 out.pois.push({name:'Throat of the World',x:0,z:-880});out.pois.push({name:'Riften Lakeside',x:-420,z:300});
 // --- snow particles
 const N=3500,pa=new Float32Array(N*3);for(let i=0;i<N*3;i++)pa[i]=(Math.random()-.5)*100+(i%3===1?30:0);
 const sg=new THREE.BufferGeometry();sg.setAttribute('position',new THREE.BufferAttribute(pa,3));
 const sp=document.createElement('canvas');sp.width=sp.height=32;const sx=sp.getContext('2d');const gr=sx.createRadialGradient(16,16,0,16,16,16);gr.addColorStop(0,'#fff');gr.addColorStop(1,'rgba(255,255,255,0)');sx.fillStyle=gr;sx.fillRect(0,0,32,32);
 const snow=new THREE.Points(sg,new THREE.PointsMaterial({size:.22,map:new THREE.CanvasTexture(sp),transparent:true,depthWrite:false,opacity:.85}));snow.frustumCulled=false;snow.userData.noRefl=true;scene.add(snow);
 out.updateSnow=(dt,cam)=>{const a=sg.attributes.position.array,cp=cam.position,pn=performance.now()*.0005;for(let i=0;i<N;i++){
   a[i*3+1]-=(2.4+(i%5)*.35)*dt;a[i*3]+=Math.sin(i*1.7+pn)*.5*dt;
   if(a[i*3]-cp.x>50)a[i*3]-=100;else if(a[i*3]-cp.x<-50)a[i*3]+=100;
   if(a[i*3+2]-cp.z>50)a[i*3+2]-=100;else if(a[i*3+2]-cp.z<-50)a[i*3+2]+=100;
   if(a[i*3+1]-cp.y<-25)a[i*3+1]+=50;else if(a[i*3+1]-cp.y>25)a[i*3+1]-=50;}
  sg.attributes.position.needsUpdate=true;};
 return out;
}
