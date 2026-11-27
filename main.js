import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import * as SU from 'three/addons/utils/SkeletonUtils.js';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {ShaderPass} from 'three/addons/postprocessing/ShaderPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';
import {buildWorld,Ht,H,normalAt,WATER_Y,LIMIT,ramps,rampH,sstep,BGU} from './world.js';
import {buildProps} from './props.js';
const $=id=>document.getElementById(id);
const V3=THREE.Vector3;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const lerp=(a,b,t)=>a+(b-a)*t;
const isTouch=matchMedia('(pointer:coarse)').matches&&!matchMedia('(hover:hover)').matches;
let kbMode=false;/* PlayStation glyphs by default; keyboard text only once the keyboard is actually used */
const QS=new URLSearchParams(location.search);
/* ---------- input ---------- */
const keys={},pressed={};
const KA={Shift:'l2',v:'r2',Escape:'pause',p:'pause'};
const kd=k=>{k=k.length>1?k:k.toLowerCase();k=KA[k]||k;if(!keys[k])pressed[k]=true;keys[k]=true;};
const ku=k=>{k=k.length>1?k:k.toLowerCase();k=KA[k]||k;keys[k]=false;};
addEventListener('keydown',e=>{if(e.key!=='Enter'&&!e.metaKey&&!e.ctrlKey&&!kbMode){kbMode=true;refreshHelp();}kd(e.key);if([' ','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key))e.preventDefault();});
addEventListener('keyup',e=>ku(e.key));
const stick={x:0,y:0},gpad={x:0,y:0,l1:0,r1:0,on:false};
/* PlayStation (DualShock 4 / DualSense) layout, Tony Hawk style:
   Left stick / D-pad steer + push, L1/R1 spin, X ollie, O flip, Square grab, Triangle grind/hook,
   R2 push, L2 brake, right stick Left/Up/Right = shouts, Options start. */
const GPMAP={0:' ',2:'z',1:'x',3:'c',6:'l2',7:'r2'};const gpPrev={};
function gpButtons(p,b){const k=i=>!!(p.buttons[i]&&p.buttons[i].pressed);return k(b);}
function pollPad(){
 const pads=(navigator.getGamepads?navigator.getGamepads():[])||[];let p=null;for(const q of pads)if(q&&q.connected){p=q;break;}
 if(!p){if(gpad.on){gpad.on=false;gpad.x=gpad.y=gpad.l1=gpad.r1=0;if(isTouch)$('tp').style.display='block';}return;}
 if(!gpad.on){gpad.on=true;$('tp').style.display='none';}
 if(kbMode&&(p.buttons.some(b=>b&&b.pressed)||Math.hypot(p.axes[0]||0,p.axes[1]||0)>.5)){kbMode=false;refreshHelp();}
 const dz=v=>Math.abs(v)<.18?0:(v-Math.sign(v)*.18)/.82;
 const dl=k(14)?-1:k(15)?1:0,du=k(12)?-1:k(13)?1:0;function k(i){return gpButtons(p,i);}
 gpad.x=clamp(dz(p.axes[0]||0)+dl,-1,1);gpad.y=clamp(dz(p.axes[1]||0)+du,-1,1);
 gpad.l1=k(4)?1:0;gpad.r1=k(5)?1:0;
 const now={};for(const i in GPMAP)now[GPMAP[i]]=k(+i);
 const rx=p.axes[2]||0,ry=p.axes[3]||0;now.q=rx<-.6;now.e=ry<-.6;now.r=rx>.6;
 const st=k(9),x0=k(0);if(st&&!gpPrev._st){if(G.state==='play')togglePause();else startGame();}else if(x0&&!gpPrev._x0&&G.state!=='play')startGame();gpPrev._st=st;gpPrev._x0=x0;
 for(const n in now){const was=!!gpPrev[n];if(now[n]&&!was)kd(n);if(!now[n]&&was)ku(n);gpPrev[n]=now[n];}
}
const GPHELP='<kbd>L-Stick</kbd> / <kbd>D-Pad</kbd> steer, push (↑) &amp; brake (↓) · <kbd>✕</kbd> ollie (hold &amp; release) · <kbd>□</kbd> + direction flip · <kbd>○</kbd> + direction grab (hold to tweak) · <kbd>△</kbd> grind / hook dragons<br><kbd>L1</kbd><kbd>R1</kbd> air spin · <kbd>L2</kbd> + <kbd>✕</kbd> nollie · <kbd>R2</kbd> revert on landing · tap <kbd>↑</kbd><kbd>↓</kbd> manual · <kbd>↑</kbd><kbd>↑</kbd> + <kbd>✕</kbd> boneless · <kbd>R-Stick ◀ ▲ ▶</kbd> shouts · <kbd>Start</kbd> pause';
addEventListener('gamepadconnected',()=>{});
if(isTouch){
 $('tp').style.display='block';$('stick').parentElement.querySelector('[data-k=r]').style.display='flex';
 document.querySelectorAll('.b').forEach(b=>{const k=b.dataset.k;
  b.addEventListener('touchstart',e=>{e.preventDefault();kd(k);b.classList.add('on');},{passive:false});
  const up=e=>{e.preventDefault();ku(k);b.classList.remove('on');};b.addEventListener('touchend',up,{passive:false});b.addEventListener('touchcancel',up,{passive:false});});
 const st=$('stick'),kn=$('knob');let sid=null;
 const mv=t=>{const r=st.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2;let dx=(t.clientX-cx)/(r.width/2),dy=(t.clientY-cy)/(r.height/2);const l=Math.hypot(dx,dy);if(l>1){dx/=l;dy/=l;}stick.x=dx;stick.y=dy;kn.style.transform=`translate(${dx*40}px,${dy*40}px)`;};
 st.addEventListener('touchstart',e=>{e.preventDefault();sid=e.changedTouches[0].identifier;mv(e.changedTouches[0]);},{passive:false});
 st.addEventListener('touchmove',e=>{e.preventDefault();for(const t of e.changedTouches)if(t.identifier===sid)mv(t);},{passive:false});
 const se=e=>{for(const t of e.changedTouches)if(t.identifier===sid){sid=null;stick.x=stick.y=0;kn.style.transform='';}};
 st.addEventListener('touchend',se);st.addEventListener('touchcancel',se);
}
const KBHELP='<kbd>W</kbd> push <kbd>S</kbd> brake <kbd>A</kbd><kbd>D</kbd> steer / air-spin <kbd>Space</kbd> ollie (hold &amp; release) · <kbd>Z</kbd> + direction flip · <kbd>X</kbd> + direction grab (hold to tweak) · <kbd>C</kbd> grind rails / hook dragons<br><kbd>Shift</kbd> + <kbd>Space</kbd> nollie · <kbd>V</kbd> revert on landing · tap <kbd>W</kbd><kbd>S</kbd> manual · <kbd>W</kbd><kbd>W</kbd> + <kbd>Space</kbd> boneless · <kbd>Q</kbd><kbd>E</kbd><kbd>R</kbd> shouts · <kbd>Esc</kbd> pause';
const TCHELP='Left stick: steer (◀ ▶) and push (▲) · JUMP (hold &amp; release) · FLIP / GRAB in the air · GRIND hooks rails &amp; dragons · FUS / YOL / TIID are Thu\'um Shouts';
const KBGOAL='<b>1</b> Skate downhill (W) and hit gold ramps. <b>2</b> Press <b>C</b> near a dragon to leap onto its spine. <b>3</b> Balance with A / D and mash Z / X to drain its Will bar — tame all 3. Shouts (Q / E / R) unlock as you bank Gnar.';
const PSGOAL='<b>1</b> Skate downhill (<kbd>L-Stick</kbd> ▲) and hit gold ramps. <b>2</b> Press <kbd>△</kbd> near a dragon to leap onto its spine. <b>3</b> Balance with the stick and mash <kbd>○</kbd> / <kbd>□</kbd> to drain its Will bar — tame all 3. Shouts (<kbd>R-Stick</kbd> ◀ ▲ ▶) unlock as you bank Gnar.';
const touchOnly=()=>isTouch&&!gpad.on;
function refreshHelp(){const t=touchOnly();$('ctl').innerHTML=t?TCHELP:kbMode?KBHELP:GPHELP;$('goal').innerHTML=(t||kbMode)?KBGOAL:PSGOAL;}
refreshHelp();
/* ---------- renderer / scene ---------- */
const canvas=$('gl');
const renderer=new THREE.WebGLRenderer({canvas,antialias:false,powerPreference:'high-performance'});
const PR_MAX=Math.min(isTouch?1.5:1.5,devicePixelRatio||1);let prScale=1;renderer.setPixelRatio(PR_MAX);renderer.setSize(innerWidth,innerHeight);
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFShadowMap;renderer.toneMapping=THREE.ACESFilmicToneMapping;
const scene=new THREE.Scene();
const cam=new THREE.PerspectiveCamera(62,innerWidth/innerHeight,.3,1800);
let composer=null,gradePass=null;
function initPost(){try{composer=new EffectComposer(renderer);composer.addPass(new RenderPass(scene,cam));
 const bloom=new UnrealBloomPass(new THREE.Vector2(innerWidth/2,innerHeight/2),.32,.5,.86);{const bs=bloom.setSize.bind(bloom);bloom.setSize=(w,h)=>bs(w*.5,h*.5);}composer.addPass(bloom);
 {const op=new OutputPass();let f=op.material.fragmentShader;
  f=f.replace('void main() {','uniform float uT;float gh(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233))+uT)*43758.5453);}\nvoid main() {');
  const k=f.lastIndexOf('}');
  f=f.slice(0,k)+`vec3 c=gl_FragColor.rgb;float l=dot(c,vec3(.299,.587,.114));
   c=mix(vec3(l),c,.9);
   c=mix(c,c*vec3(.94,1.0,1.08),1.-smoothstep(0.,.45,l));
   c=mix(c,c*vec3(1.07,1.02,.92),smoothstep(.55,1.,l));
   c=mix(c,smoothstep(0.,1.,c),.2);c=pow(max(c,0.),vec3(.96))+.008;
   float vg=smoothstep(.95,.35,length(vUv-.5)*1.25);c*=mix(.9,1.,vg);c+=.012;c+=(gh(vUv*1000.)-.5)*.026;
   gl_FragColor=vec4(max(c,0.),1.);
  `+f.slice(k);
  op.material.fragmentShader=f;op.uniforms.uT={value:0};gradePass={uniforms:op.uniforms};op.needsSwap=false;composer.addPass(op);}
composer.renderTarget2.samples=msaaOn?4:0;composer.setPixelRatio(renderer.getPixelRatio());composer.setSize(innerWidth,innerHeight);}catch(e){console.error('post',e);composer=null;}}
/* adaptive resolution: hold ~60 fps by trading pixel ratio. Targets are fixed (not display-derived) so a stalled startup can't skew them. */
let curPR=PR_MAX,msaaOn=PR_MAX<1.25,msaaFail=0,msaaNeed=10,msaaGood=0;
function setMSAA(on){msaaOn=on;if(composer){const rt=composer.renderTarget2;rt.samples=on?4:0;rt.dispose();}}
function applySize(full){const pr=PR_MAX*prScale;
 if(Math.abs(pr-curPR)>1e-3){curPR=pr;renderer.setPixelRatio(pr);if(composer)composer.setPixelRatio(pr);}
 if(full){renderer.setSize(innerWidth,innerHeight);if(composer)composer.setSize(innerWidth,innerHeight);}}
const ft={avg:0,t:0,pt:0,last:performance.now(),good:0,cool:0,need:10,ceil:1,upAt:-1e9};
function adaptRes(){const n=performance.now(),d=n-ft.last;ft.last=n;if(d>100||G.state!=='play'||G.paused)return;
 ft.pt+=d;if(ft.pt<1500)return; /* skip first-use shader compiles */
 ft.avg=ft.avg?ft.avg+(Math.min(d,40)-ft.avg)*.12:Math.min(d,40);ft.t+=d;if(ft.cool>0)ft.cool-=d;if(ft.t<500||ft.cool>0)return;ft.t=0;
 let s=prScale;
 if(ft.avg>20.5&&msaaOn){setMSAA(false);msaaFail++;msaaNeed=Math.min(10*Math.pow(2,msaaFail),160);msaaGood=0;ft.avg=0;ft.cool=1500;return;}
 if(!msaaOn&&PR_MAX<1.25&&prScale>=.99&&ft.avg<18.3){if(++msaaGood>=msaaNeed){setMSAA(true);msaaGood=0;ft.avg=0;ft.cool=1500;return;}}else if(ft.avg>=18.3)msaaGood=0;
 if(ft.avg>20.5){s=Math.max(.55,prScale-(ft.avg>30?.2:.1));ft.good=0;
  if(n-ft.upAt<12000){ft.ceil=Math.min(ft.ceil,s);ft.need=Math.min(ft.need*2,160);}}
 else if(ft.avg<18.3){ft.good++;if(ft.good>=ft.need&&prScale<ft.ceil-.001){s=Math.min(ft.ceil,prScale+.1);ft.good=0;ft.upAt=n;}}
 else ft.good=0;
 if(Math.abs(s-prScale)<.01)return;prScale=s;ft.avg=0;ft.cool=1500;applySize(false);}
let _rz=0;addEventListener('resize',()=>{cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix();clearTimeout(_rz);_rz=setTimeout(()=>{ft.ceil=1;ft.need=10;applySize(true);},120);});
/* ---------- assets ---------- */
const lm=new THREE.LoadingManager();
lm.onProgress=(u,i,t)=>{$('load').textContent=`Loading assets… ${i}/${t}`;};
const tl=new THREE.TextureLoader(lm),gl=new GLTFLoader(lm);
const tex={};
const loadGLB=async u=>{const b64=(await import(u)).default,ab=await (await fetch('data:application/octet-stream;base64,'+b64)).arrayBuffer();
 return new Promise((res,rej)=>gl.parse(ab,'',res,rej));};
const loadTex=u=>new Promise((res,rej)=>tl.load(u,res,undefined,rej));
const [soldier,dragonGLB]=await Promise.all([loadGLB('./assets/soldier.js'),loadGLB('./assets/dragon.js'),
 loadTex('./assets/grasslight-big.jpg').then(t=>tex.grass=t),loadTex('./assets/hardwood2_diffuse.jpg').then(t=>tex.wood=t),loadTex('./assets/waternormals.jpg').then(t=>tex.waterN=t)]);
/* ---------- world ---------- */
const dragonPaths=[{cx:80,cz:-70,r:110,ang:0,speed:15},{cx:-60,cz:140,r:150,ang:2,speed:17},{cx:-210,cz:-150,r:170,ang:4,speed:16}];
$('load').textContent='Building world…';await new Promise(r=>setTimeout(r,30));
const W=await buildWorld(scene,renderer,tex);
$('load').textContent='Placing props…';await new Promise(r=>setTimeout(r,30));
const props=buildProps(scene,tex,dragonPaths);
// shared spawn point
const START=new V3(0,0,0);START.y=H(0,0);
/* ---------- dragon model (Quaternius, CC0) ---------- */
const DM=dragonGLB.scene;
DM.updateMatrixWorld(true);
const dbb=new THREE.Box3().setFromObject(DM),dsz=dbb.getSize(new V3()),dct=dbb.getCenter(new V3());
const DRAGON_LEN=28,DRS=DRAGON_LEN/dsz.z;
window.__dm={dsz:dsz.toArray(),dct:dct.toArray(),min:dbb.min.toArray(),max:dbb.max.toArray()};
const DR_YAW=QS.has('dflip')?Math.PI:0;
const BACK_Y=parseFloat(QS.get('by')||'0.7'); // fraction of model height where the rider stands
function makeDragon(path,i){
 const pivot=new THREE.Group(),inner=SU.clone(DM);
 inner.traverse(o=>{if(o.isMesh){try{const g1=o.geometry.clone();g1.deleteAttribute('normal');if(g1.attributes.uv)g1.deleteAttribute('uv');const g2=BGU.mergeVertices(g1,1e-3);g2.computeVertexNormals();o.geometry=g2;}catch(e){}o.material=o.material.clone();o.castShadow=true;o.frustumCulled=false;
  const nm=o.material.name,mt=o.material;mt.roughness=.55;mt.metalness=.15;
  if(nm==='Main'){mt.color.set(0xb04230);mt.roughness=.5;mt.metalness=.1;mt.emissive.set(0x3a0d08);mt.emissiveIntensity=.6;}else if(nm==='Belly'){mt.color.set(0xd9a36a);mt.emissive.set(0xff4a10);mt.emissiveIntensity=.7;}else if(nm==='Wings'){mt.color.set(0xc4552f);mt.emissive.set(0x4a1408);mt.emissiveIntensity=.8;mt.side=THREE.DoubleSide;mt.roughness=.6;}else if(nm==='Claws')mt.color.set(0xe8e0cc);else if(nm==='Eyes'){mt.color.set(0xffcc33);mt.emissive.set(0xff8800);mt.emissiveIntensity=1.5;}}});
 {const bones={};inner.traverse(o=>{if(o.isBone)bones[o.name]=o;});const u=dsz.z/17,spM=new THREE.MeshStandardMaterial({color:0x3a1510,roughness:.6,emissive:0x2a0800,emissiveIntensity:.5});
  const spine=(b,x,s)=>{if(!b)return;const c=new THREE.Mesh(new THREE.ConeGeometry(.45*u*s,2.6*u*s,6),spM);c.position.set(0,x*u,0);c.castShadow=true;b.add(c);};
  [['Neck',.5,.8],['Body',.9,1.2],['Body',-.2,1.1],['Tail1',.5,1],['Tail2',.4,.85],['Tail3',.3,.7],['Tail4',.2,.55]].forEach(([n,x,s])=>spine(bones[n],x,s));
  const hb=bones.Head;if(hb)[-1,1].forEach(sd=>{const h=new THREE.Mesh(new THREE.ConeGeometry(.3*u,1.6*u,6),new THREE.MeshStandardMaterial({color:0xe6dcc0,roughness:.5}));h.position.set(sd*.5*u,.6*u,-.2*u);h.rotation.z=-sd*.6;hb.add(h);});}
 inner.scale.setScalar(DRS);inner.position.set(-dct.x*DRS,0,-dct.z*DRS);inner.rotation.y=DR_YAW;
 const mixer=new THREE.AnimationMixer(inner);const act=mixer.clipAction(THREE.AnimationClip.findByName(dragonGLB.animations,'Dragon_Flying'));act.play();act.time=i*1.3;
 pivot.add(inner);pivot.userData.noRefl=true;scene.add(pivot);
 return {pivot,model:inner,mixer,path,idx:i,ang:path.ang,pos:new V3(),vel:new V3(),fwd:new V3(0,0,1),will:1,hp:1+i*.5,tamed:false,rider:false,
  name:['Mirmulnir','Odahviing','Paarthurnax'][i],h:dsz.y*DRS,len:DRAGON_LEN,t:i*3};
}
const dragons=dragonPaths.map(makeDragon);
function updateDragon(d,dt){
 d.t+=dt;d.ang+=d.path.speed/d.path.r*dt;if(d.pivot.visible)d.mixer.update(dt);
 const a=d.ang,x=d.path.cx+Math.cos(a)*d.path.r,z=d.path.cz+Math.sin(a)*d.path.r;
 const y=Ht(x,z)+6+Math.sin(d.t*.4)*1.5;
 const np=new V3(x,y,z);d.vel.copy(np).sub(d.pos).divideScalar(Math.max(dt,1e-4));if(d.vel.length()>60)d.vel.set(0,0,0);
 d.pos.copy(np);d.fwd.set(-Math.sin(a),0,Math.cos(a));
 d.pivot.position.copy(d.pos);
 d.pivot.rotation.set(0,Math.atan2(d.fwd.x,d.fwd.z),0,'YXZ');
 d.pivot.rotateZ(-.14+Math.sin(d.t*1.1)*.06);
 if(Math.random()<.5)emit(backPoint(d,-d.len*.45,new V3()),(Math.random()-.5)*2,Math.random()*1.5,(Math.random()-.5)*2,1.1,1,.45,.12);
 if(d.tamed&&!d.glow){d.glow=true;d.model.traverse(o=>{if(o.isMesh&&o.material.emissive){o.material.emissive.set(0x1a8f5a);o.material.emissiveIntensity=.45;}});}
}
// point on dragon's back (world) for param s along the spine
const _bp=new V3();
function backPoint(d,s,out,nu){
 out=out||_bp;if(!nu)d.pivot.updateMatrixWorld(true);
 return out.set(0,d.h*BACK_Y,s*.55).applyMatrix4(d.pivot.matrixWorld);
}
/* ---------- guards (Soldier clones) ---------- */
const guards=[];
const gm=[];
function makeGuard(x,z,i){
 const m=SU.clone(soldier.scene);m.traverse(o=>{if(o.isMesh){o.castShadow=true;o.material=o.material.clone();o.material.color&&o.material.color.multiply(new THREE.Color(1.0,.62,.55));}});
 const mixer=new THREE.AnimationMixer(m);const walk=THREE.AnimationClip.findByName(soldier.animations,'Walk');mixer.clipAction(walk).play();mixer.update(Math.random()*3);
 m.scale.setScalar(1.05);m.userData.noRefl=true;scene.add(m);
 const g={m,mixer,x,z,a:Math.random()*6.28,r:rr(3,8),cx:x,cz:z,down:0,alive:true,cool:0,spd:rr(.5,.9)};guards.push(g);
}
function rr(a,b){return a+Math.random()*(b-a);}
const vp=props.pois[0];for(let i=0;i<7;i++){const a=i/7*6.283;makeGuard(vp.x+Math.cos(a)*22,vp.z+Math.sin(a)*22,i);}
for(let i=0;i<4;i++)makeGuard(rr(-40,40),rr(-40,40),i);
/* ---------- sweet rolls ---------- */
const rolls=[];const rollG=new THREE.TorusGeometry(.45,.2,8,16),rollM=new THREE.MeshStandardMaterial({color:0xd9a441,roughness:.5,emissive:0x553300,emissiveIntensity:.5});
for(let i=0;i<60;i++){const a=Math.random()*6.283,r=rr(14,330),x=Math.cos(a)*r,z=Math.sin(a)*r;if(Ht(x,z)<WATER_Y+1)continue;
 const m=new THREE.Mesh(rollG,rollM);m.position.set(x,H(x,z)+rr(1.2,2.2),z);m.castShadow=true;scene.add(m);rolls.push({m,got:false});}
/* ---------- particles ---------- */
const NP=700,pPos=new Float32Array(NP*3),pCol=new Float32Array(NP*3),pVel=new Float32Array(NP*3),pLife=new Float32Array(NP);let pI=0;
const pg=new THREE.BufferGeometry();pg.setAttribute('position',new THREE.BufferAttribute(pPos,3));pg.setAttribute('color',new THREE.BufferAttribute(pCol,3));
const spc=document.createElement('canvas');spc.width=spc.height=32;{const x=spc.getContext('2d'),g=x.createRadialGradient(16,16,0,16,16,16);g.addColorStop(0,'#fff');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,32,32);}
const pts=new THREE.Points(pg,new THREE.PointsMaterial({size:.2,map:new THREE.CanvasTexture(spc),vertexColors:true,transparent:true,depthWrite:false}));pts.frustumCulled=false;pts.userData.noRefl=true;scene.add(pts);
for(let i=0;i<NP;i++)pPos[i*3+1]=-9999;
function emit(p,vx,vy,vz,life,r,g,b){const i=pI++%NP;pPos[i*3]=p.x;pPos[i*3+1]=p.y;pPos[i*3+2]=p.z;pVel[i*3]=vx;pVel[i*3+1]=vy;pVel[i*3+2]=vz;pLife[i]=life;pCol[i*3]=r;pCol[i*3+1]=g;pCol[i*3+2]=b;}
function burst(p,n,sp,life,r,g,b,up){for(let i=0;i<n;i++)emit(p,(Math.random()-.5)*sp,Math.random()*sp*(up||.7),(Math.random()-.5)*sp,life*(.5+Math.random()),r,g,b);}
function updParticles(dt){for(let i=0;i<NP;i++){if(pLife[i]<=0)continue;pLife[i]-=dt;if(pLife[i]<=0){pPos[i*3+1]=-9999;continue;}
 pVel[i*3+1]-=6*dt;pPos[i*3]+=pVel[i*3]*dt;pPos[i*3+1]+=pVel[i*3+1]*dt;pPos[i*3+2]+=pVel[i*3+2]*dt;}pg.attributes.position.needsUpdate=true;pg.attributes.color.needsUpdate=true;}
/* ---------- audio ---------- */
let AC=null,windG=null,rollG2=null;
function initAudio(){try{AC=new (window.AudioContext||window.webkitAudioContext)();
 const nb=AC.createBuffer(1,AC.sampleRate*2,AC.sampleRate),d=nb.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
 const mk=(f,q)=>{const s=AC.createBufferSource();s.buffer=nb;s.loop=true;const fl=AC.createBiquadFilter();fl.type='bandpass';fl.frequency.value=f;fl.Q.value=q;const g=AC.createGain();g.gain.value=0;s.connect(fl);fl.connect(g);g.connect(AC.destination);s.start();return g;};
 windG=mk(500,.5);rollG2=mk(1800,1.2);}catch(e){}}
function sfx(f,d,type,vol,slide){try{if(!AC)return;const o=AC.createOscillator(),g=AC.createGain();o.type=type||'square';o.frequency.value=f;
 if(slide)o.frequency.exponentialRampToValueAtTime(Math.max(30,f+slide),AC.currentTime+d);g.gain.value=vol||.05;g.gain.exponentialRampToValueAtTime(.0001,AC.currentTime+d);o.connect(g);g.connect(AC.destination);o.start();o.stop(AC.currentTime+d);}catch(e){}}
/* ---------- player visuals ---------- */
const boardG=new THREE.Group(),deck=new THREE.Group(),charG=new THREE.Group();boardG.userData.noRefl=true;scene.add(boardG);boardG.add(deck,charG);
{
 const cv=(w,h,fn)=>{const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d');fn(x,w,h);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t;};
 // grip tape: dark, speckled
 const gripT=cv(256,512,(x,w,h)=>{x.fillStyle='#4a4d54';x.fillRect(0,0,w,h);for(let k=0;k<22000;k++){const v=55+Math.random()*95|0;x.fillStyle=`rgb(${v},${v+3},${v+8})`;x.fillRect(Math.random()*w,Math.random()*h,1.6,1.6);}
  x.fillStyle='#ff8a1f';x.fillRect(10,10,7,h-20);x.fillRect(w-17,10,7,h-20);x.fillRect(10,10,w-20,7);x.fillRect(10,h-17,w-20,7);});
 // underside graphic: ember dragon-scale deck
 const gfxT=cv(256,1024,(x,w,h)=>{const g=x.createLinearGradient(0,0,0,h);g.addColorStop(0,'#2a0a08');g.addColorStop(.35,'#a3260f');g.addColorStop(.7,'#e8731a');g.addColorStop(1,'#ffd25a');x.fillStyle=g;x.fillRect(0,0,w,h);
  x.strokeStyle='rgba(30,6,0,.55)';x.lineWidth=3;for(let r=0;r<34;r++)for(let c=-1;c<7;c++){const cx=c*44+(r%2?22:0),cy=r*32;x.beginPath();x.arc(cx,cy,22,0,Math.PI);x.stroke();}
  x.save();x.translate(w/2,h/2);x.rotate(-Math.PI/2);x.font='bold 90px Georgia,serif';x.textAlign='center';x.fillStyle='#fff2c2';x.strokeStyle='#3a0c00';x.lineWidth=7;x.strokeText('DRAGON-BOARD',0,30);x.fillText('DRAGON-BOARD',0,30);x.restore();
  x.fillStyle='#fff2c2';x.beginPath();x.moveTo(w/2,40);x.lineTo(w/2+34,110);x.lineTo(w/2,92);x.lineTo(w/2-34,110);x.closePath();x.fill();});
 const edgeT=cv(64,64,(x,w,h)=>{const cols=['#d9b98a','#b88a55','#e6caa0','#a87646','#d9b98a','#c39a66'];cols.forEach((c,k)=>{x.fillStyle=c;x.fillRect(0,k*h/cols.length,w,h/cols.length);});});
 const edge=new THREE.MeshStandardMaterial({map:edgeT,roughness:.55}),grip=new THREE.MeshStandardMaterial({map:gripT,roughness:1}),gfx=new THREE.MeshStandardMaterial({map:gfxT,roughness:.35,metalness:.05});
 const L=1.0,W=.33,T=.034;
 const dg=new THREE.BoxGeometry(W,T,L,10,2,80);const pa=dg.attributes.position;
 for(let k=0;k<pa.count;k++){let x=pa.getX(k),y=pa.getY(k),z=pa.getZ(k);const az=Math.abs(z);
  const rr=Math.max(0,(az-.41)/.09);x*=Math.pow(Math.max(.06,1-rr*rr),.35);            // rounded nose/tail
  const kk=Math.max(0,(az-.25)/.25);y+=Math.pow(kk,1.35)*.22;                        // kicktails
  y+=Math.pow(x/(W/2),2)*.048*Math.min(1,(.4-Math.min(az,.4))/.1+0.25);            // concave
  pa.setXYZ(k,x,y,z);}
 dg.computeVertexNormals();
 const dk=new THREE.Mesh(dg,[edge,edge,grip,gfx,edge,edge]);dk.castShadow=true;dk.receiveShadow=true;deck.add(dk);
 const metal=new THREE.MeshStandardMaterial({color:0xaab0b8,metalness:.8,roughness:.35}),black=new THREE.MeshStandardMaterial({color:0x15161a,roughness:.5,metalness:.4}),urea=new THREE.MeshStandardMaterial({color:0xff8a1f,roughness:.35});
 [-1,1].forEach(s=>{const z=s*.27;
  const bp=new THREE.Mesh(new THREE.BoxGeometry(.12,.012,.085),metal);bp.position.set(0,-.018,z);deck.add(bp);
  [[-.04,-.028],[.04,-.028],[-.04,.028],[.04,.028]].forEach(([bx,bz])=>{const bt=new THREE.Mesh(new THREE.CylinderGeometry(.007,.007,.014,6),black);bt.position.set(bx,-.027,z+bz);deck.add(bt);});
  const bush=new THREE.Mesh(new THREE.CylinderGeometry(.017,.017,.022,10),urea);bush.position.set(0,-.052,z+s*.014);deck.add(bush);
  const hg=new THREE.Mesh(new THREE.CylinderGeometry(.03,.02,.25,6),metal);hg.rotation.z=Math.PI/2;hg.scale.set(1,1,1.3);hg.position.set(0,-.045,z);hg.castShadow=true;deck.add(hg);
  const ax=new THREE.Mesh(new THREE.CylinderGeometry(.009,.009,.318,8),black);ax.rotation.z=Math.PI/2;ax.position.set(0,-.077,z);deck.add(ax);
  const kp=new THREE.Mesh(new THREE.CylinderGeometry(.016,.016,.05,8),metal);kp.position.set(0,-.04,z+s*.012);kp.rotation.x=s*.4;deck.add(kp);
  [-1,1].forEach(w=>{const wx=w*.165;
   const wh=new THREE.Mesh(new THREE.CylinderGeometry(.047,.047,.036,24),urea);wh.rotation.z=Math.PI/2;wh.position.set(wx,-.077,z);wh.castShadow=true;deck.add(wh);
   const hub=new THREE.Mesh(new THREE.CylinderGeometry(.026,.026,.052,14),metal);hub.rotation.z=Math.PI/2;hub.position.set(wx,-.077,z);deck.add(hub);
   const nut=new THREE.Mesh(new THREE.CylinderGeometry(.012,.012,.07,6),black);nut.rotation.z=Math.PI/2;nut.position.set(wx+w*.01,-.077,z);deck.add(nut);});});
 deck.scale.setScalar(1.35);deck.position.y=.168;
}
const char=SU.clone(soldier.scene);char.traverse(o=>{if(o.isMesh){if(o.material){o.material=o.material.clone();o.material.roughness=.88;o.material.metalness=.05;if(o.material.emissive){o.material.emissive.setHex(0x4a382b);o.material.emissiveIntensity=.9;}if(o.material.color)o.material.color.multiplyScalar(.92);}o.castShadow=true;o.frustumCulled=false;}});
char.scale.setScalar(1.12);charG.add(char);charG.position.y=.15;char.rotation.y=Math.PI/2;
const bone={};char.traverse(o=>{if(o.isBone){const n=o.name.replace(/^mixamorig:?/,'');bone[n]=o;}});window.__bone=bone;
const rest={};for(const k in bone)rest[k]=bone[k].quaternion.clone();const restPos={};for(const k in bone)restPos[k]=bone[k].position.clone();
const cmix=new THREE.AnimationMixer(char);window.__rig={char,charG,boardG,deck,bone,cmix,rest,restPos};const idle=cmix.clipAction(THREE.AnimationClip.findByName(soldier.animations,'Idle'));idle.play();
{ // horned helmet + fur mantle
 const horn=new THREE.MeshStandardMaterial({color:0xe9e2d0,roughness:.5});
 let head=null;char.traverse(o=>{if(o.isBone&&/Head$/.test(o.name))head=o;});
 if(head){[-1,1].forEach(s=>{const h=new THREE.Mesh(new THREE.ConeGeometry(3.2,26,8),horn);h.position.set(s*9,17,3);h.rotation.z=-s*.75;h.castShadow=true;head.add(h);});}
 window.__head=!!head;
 const red=new THREE.MeshStandardMaterial({color:0xc8372d,roughness:.8,side:THREE.DoubleSide});
 let neck=null;char.traverse(o=>{if(o.isBone&&/Spine2$/.test(o.name))neck=o;});
 if(neck){const sc=new THREE.Mesh(new THREE.TorusGeometry(9,2.6,8,18),red);sc.position.set(0,14,3);sc.rotation.x=Math.PI/2;neck.add(sc);
  const tail=new THREE.Mesh(new THREE.PlaneGeometry(7,42,1,6),red);tail.position.set(0,12,-6);neck.add(tail);window.__scarf=tail;}
}
const blob=(()=>{const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d'),g=x.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,'rgba(0,0,0,.55)');g.addColorStop(1,'rgba(0,0,0,0)');x.fillStyle=g;x.fillRect(0,0,64,64);
 const m=new THREE.Mesh(new THREE.PlaneGeometry(2.4,2.4),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(c),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2}));m.rotation.x=-Math.PI/2;scene.add(m);return m;})();
/* ---------- game state ---------- */
const G={state:'title',t:0,score:0,tamed:0,meter:0,bank:0,flame:0,tiid:0,shake:0,msgT:0,combo:{pts:0,mult:1,list:[],timer:0},day:.34,won:false,lastGuardMsg:0};
const P={pos:START.clone().add(new V3(0,1,0)),vel:new V3(),yaw:0,grounded:true,airT:0,spin:0,bal:0,charge:0,bail:0,grind:null,mount:null,s:0,trick:0,grab:0,pitch:0,nrm:new V3(0,1,0),tilt:new V3(0,1,0),safe:START.clone(),tumble:0,wasSpace:false,flipVis:0};
{const e=2,gx=Ht(e,0)-Ht(-e,0),gz=Ht(0,e)-Ht(0,-e);P.yaw=Math.atan2(-gx,-gz);P.vel.set(Math.sin(P.yaw)*5,0,Math.cos(P.yaw)*5);}
function say(t,d){const m=$('msg');m.textContent=t;m.style.opacity=1;if(m.__s)m.__s.opacity=1;G.msgT=d||1.6;}
function addTrick(name,pts){const c=G.combo;c.mult=Math.min(c.mult+1,12);
 const rep=c.list.filter(n=>n===name).length;const val=Math.round(pts*[1,.75,.5,.25][Math.min(3,rep)]*(P.vel.length()>18?1.25:1)*(G.flame>0?2:1));
 c.pts+=val;c.list.push(name);if(c.list.length>5)c.list.shift();c.timer=2.2;sfx(520+c.mult*25,.12,'square',.04);if(P.mount){G.shake=Math.max(G.shake,.15);say(name+' x'+c.mult,.6);}
 if(P.mount)drainWill(val*c.mult);}
function bank(){const c=G.combo;if(c.pts<=0){c.mult=1;c.list=[];return;}
 const tot=c.pts*c.mult;G.score+=tot;G.bank+=tot;while(G.bank>=2000&&G.meter<3){G.bank-=2000;G.meter++;sfx(300,.3,'sawtooth',.05,300);}if(G.meter>=3)G.bank=0;
 if(tot>150){say('BANKED +'+tot.toLocaleString()+' GNAR!',1.2);sfx(660,.2,'triangle',.06);sfx(990,.25,'triangle',.05);}c.pts=0;c.mult=1;c.list=[];c.timer=0;}
function bail(why){if(P.bail>0)return;
 if(P.mount){P.mount.rider=false;P.vel.copy(P.mount.vel).multiplyScalar(.5);P.mount=null;}else P.vel.multiplyScalar(.5);
 P.bail=.7;P.man=null;P.grind=null;P.tumble=0;P.grounded=false;P.airT=0;P.spin=0;G.shake=.5;
 G.combo.pts=Math.floor(G.combo.pts*.4);G.combo.mult=Math.max(1,G.combo.mult>>1);G.combo.list=[];G.combo.timer=0;sfx(110,.35,'sawtooth',.09,-50);burst(P.pos,24,10,.8,1,1,1);say(why||'BAIL!',1.3);try{const p=[...navigator.getGamepads()].find(q=>q&&q.vibrationActuator);if(p)p.vibrationActuator.playEffect('dual-rumble',{duration:260,strongMagnitude:.9,weakMagnitude:.5});}catch(e){}}
function drainWill(v){const d=P.mount;if(!d||d.tamed)return;d.will-=v/(d.hp*15000);
 if(d.will<=0){d.will=0;d.tamed=true;G.tamed++;G.score+=5000;G.bank+=5000;say(d.name.toUpperCase()+' TAMED! +5,000',2.6);sfx(200,.8,'sawtooth',.08,500);G.shake=.6;
  burst(P.pos,60,14,1.2,.4,1,.8);
  if(G.meter<3)G.meter++;G.perk=(G.perk||0)+1;setTimeout(()=>say('Bonus: +1 Thu\'um charge, faster push!',1.8),2700);
  if(G.tamed>=3){G.won=true;G.round=(G.round||0)+1;setTimeout(()=>say('THANE OF WHITERUN! Elder dragons rise — tame them again!',4),4600);setTimeout(()=>{dragons.forEach(x=>{if(x===P.mount)return;x.tamed=false;x.will=1;x.hp+=.8;x.glow=false;x.model.traverse(o=>{if(o.isMesh&&o.material.emissive){o.material.emissive.set(0x8a2a0a);o.material.emissiveIntensity=.35;}});});G.tamed=0;},9000);}}}
function shout(n){if(G.meter<n||P.bail>0)return;G.meter-=n;G.shake=.5;
 const f=new V3(Math.sin(P.yaw),0,Math.cos(P.yaw));
 if(n===1){say('FUS-RO-SHRED!',1.2);if(!P.mount)P.vel.addScaledVector(f,10);sfx(90,.5,'sawtooth',.1,200);
  ring(P.pos);guards.forEach(g=>{if(g.alive&&Math.hypot(g.x-P.pos.x,g.z-P.pos.z)<32){knock(g);}});}
 if(n===2){say('YOL-TOOR-FLIP! Board ablaze — double Gnar!',1.6);G.flame=10;sfx(140,.6,'sawtooth',.1,300);}
 if(n===3){say('TIID-KLO-OLLIE! Time slows.',1.6);G.tiid=6;sfx(500,.9,'sine',.08,-380);}
 burst(P.pos,40,16,.9,.5,.8,1);}
const rings=[];function ring(p){const m=new THREE.Mesh(new THREE.RingGeometry(.6,1,48),new THREE.MeshBasicMaterial({color:0x9fd8ff,transparent:true,opacity:.8,side:THREE.DoubleSide,depthWrite:false}));m.rotation.x=-Math.PI/2;m.position.copy(p);m.position.y+=.3;scene.add(m);rings.push({m,t:0});}
function knock(g){g.alive=false;g.down=0;G.score+=500;addTrick('Guard Launch',600);burst(new V3(g.x,H(g.x,g.z)+1,g.z),14,8,.6,1,.6,.5);}
function respawn(){P.pos.copy(P.safe);P.pos.y=H(P.pos.x,P.pos.z)+1;P.vel.set(Math.sin(P.yaw)*5,0,Math.cos(P.yaw)*5);P.grounded=true;P.bail=0;P.grind=null;P.mount=null;}
/* ---------- input axes / THPS-style tricks ---------- */
P.tap=[];P.dirS=0;P.man=null;P.r2T=-9;P.revWin=0;P.gh=0;P.grabName=null;
function trackDir(fy){const s=P.dirS;let n=s;if(fy<-.6)n=-1;else if(fy>.6)n=1;else if(Math.abs(fy)<.3)n=0;
 if(n!==s){P.dirS=n;if(s!==0&&P.tap.length){const l=P.tap[P.tap.length-1];if(l.d===s&&l.rel===undefined)l.rel=G.t;}
  if(n!==0){P.tap.push({d:n,t:G.t});if(P.tap.length>4)P.tap.shift();}}}
/* a 'tap' is a press that was released within .3s (holding to push/brake doesn't count) */
function quickTaps(d,w){let c=0;for(const x of P.tap)if(x.d===d&&G.t-x.t<w&&x.rel!==undefined&&x.rel-x.t<.3)c++;return c;}
function togglePause(){if(G.state!=='play')return;G.paused=!G.paused;say(G.paused?'PAUSED — Start / P to resume':'',G.paused?9999:0);}
function startManual(nose,label,pts){if(P.man)return;P.man={bal:0,nose,t:0};P.tap.length=0;addTrick(label||(nose?'Nose Manual':'Manual'),pts||300);}
function endManual(){P.man=null;}
function doRevert(){addTrick('Revert',450);startManual(false,'Revert Manual',250);say('REVERT!',.6);sfx(300,.12,'triangle',.06,200);burst(P.pos,10,5,.6,1,1,1);}
function flipName(A){const l=A.sx<-.4,r=A.sx>.4,u=A.fy<-.4,d=A.fy>.4;
 if((l||r)&&(u||d))return ['Tre Flip',900];if(l)return ['Kickflip',550];if(r)return ['Heelflip',550];if(u)return ['Hardflip',700];if(d)return ['Inward Heelflip',700];return ['Varial Flip',500];}
const GRABS=[['Indy Grab',650],['Sweet Roll Blunt',950],['Arrow to the Knee-Grab',850],['Dovah-Varial',1050],['Cheese Wheel 900',1250]];
function grabName(A){const l=A.sx<-.4,r=A.sx>.4,u=A.fy<-.4,d=A.fy>.4;
 if(l)return ['Melon Grab',650];if(r)return ['Indy Grab',650];if(d)return ['Tail Grab',750];if(u)return ['Nose Grab',750];
 return GRABS[Math.floor(Math.random()*(P.vel.length()>16?GRABS.length:3))];}
/* ---------- input axes ---------- */
function axes(){const L=keys.a||keys.ArrowLeft,R=keys.d||keys.ArrowRight,U=keys.w||keys.ArrowUp,D=keys.s||keys.ArrowDown;
 const sx=clamp((R?1:0)-(L?1:0)+stick.x+gpad.x,-1,1),fy=clamp((D?1:0)-(U?1:0)+stick.y+gpad.y,-1,1);trackDir(fy);
 return {sx,fy,steer:clamp(sx+gpad.r1-gpad.l1,-1,1),push:!!(keys.w||keys.ArrowUp)||stick.y<-.3||gpad.y<-.35,brake:!!(keys.s||keys.ArrowDown)||stick.y>.55||gpad.y>.6};}

// ---- instanced grass blades around the player
const GN=96,GC=.5,gBlades=GN*GN;
const grassGeo=(()=>{const pos=[],col=[],idx=[];const lo=new THREE.Color(0x2a4a1c),hi=new THREE.Color(0x9ab45a);
 for(let q=0;q<2;q++){const a=q*Math.PI/2,c=Math.cos(a),s=Math.sin(a),b=pos.length/3;
  [[-.07,0,0],[.07,0,0],[-.05,.5,0],[.05,.5,0],[0,.9,0]].forEach(([x,y,z],k)=>{pos.push(x*c,y,x*s);const t=y/.9;const cc=lo.clone().lerp(hi,t);col.push(cc.r,cc.g,cc.b);});
  idx.push(b,b+1,b+2,b+1,b+3,b+2,b+2,b+3,b+4);}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));g.setIndex(idx);g.computeVertexNormals();return g;})();
const gUT={value:0};
const grassMat=new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide});
grassMat.onBeforeCompile=sh=>{sh.uniforms.uT=gUT;sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nuniform float uT;').replace('#include <begin_vertex>','#include <begin_vertex>\nfloat sw=position.y*position.y*.5;vec3 ip=vec3(instanceMatrix[3][0],0.,instanceMatrix[3][2]);transformed.x+=sin(uT*1.7+ip.x*.6+ip.z*.4)*sw*.35;transformed.z+=cos(uT*1.3+ip.z*.5)*sw*.25;');};
const grassM=new THREE.InstancedMesh(grassGeo,grassMat,gBlades);window.__grassM=grassM;grassM.frustumCulled=false;grassM.receiveShadow=true;scene.add(grassM);
const _gm=new THREE.Matrix4(),_gq=new THREE.Quaternion(),_gs=new THREE.Vector3(),_gp=new THREE.Vector3(),_gc=new THREE.Color();let gCur=0;
function hashG(a,b){const s=Math.sin(a*127.1+b*311.7)*43758.5453;return s-Math.floor(s);}
let gLX=1e9,gLZ=1e9,gBoost=0;
function updateGrass(dt,px,pz){gUT.value+=dt;const bx=Math.floor(px/GC),bz=Math.floor(pz/GC),half=GN/2,first=gLX===1e9,jump=first?0:Math.hypot(px-gLX,pz-gLZ),n=first?gBlades:(jump>20?(gBoost=4,2304):gBoost>0?(gBoost--,2304):Math.min(520,240+Math.round(jump*360)));gLX=px;gLZ=pz;
 for(let k=0;k<n;k++){const i=(gCur+k)%gBlades,ix=i%GN,iz=(i/GN)|0;
  const wx=bx+((((ix-bx+half)%GN)+GN)%GN)-half,wz=bz+((((iz-bz+half)%GN)+GN)%GN)-half;
  const r1=hashG(wx,wz),r2=hashG(wz+7.3,wx-2.1),r3=hashG(wx*1.7,wz*.9);
  const x=(wx+r1)*GC,z=(wz+r2)*GC,dd=Math.hypot(x-px,z-pz);let h=0,s=0;
  if(dd<=GN*GC*.5-1){h=H(x,z);s=(.55+r3*.8)*(.3+.7*Math.min(1,dd/5));if(h<WATER_Y+.5||h>38)s=0;
   else if(dd<10&&Math.abs(H(x+.6,z+.6)-h)>.45)s=0;}
  _gq.setFromAxisAngle(Yv,r1*6.28);_gs.set(s*.5,s*.36*(.7+r2*.8),s*.5);_gp.set(x,h-.02,z);_gm.compose(_gp,_gq,_gs);grassM.setMatrixAt(i,_gm);
  _gc.setHSL(.24+r3*.07,.35+r2*.2,.55+r1*.35);grassM.setColorAt(i,_gc);}
 {const st=gCur,e=st+n,rs=e<=gBlades?[[st,n]]:[[st,gBlades-st],[0,e-gBlades]],im=grassM.instanceMatrix,ic=grassM.instanceColor;im.clearUpdateRanges();if(ic)ic.clearUpdateRanges();for(const [a,c] of rs){im.addUpdateRange(a*16,c*16);if(ic)ic.addUpdateRange(a*3,c*3);}}
 gCur=(gCur+n)%gBlades;grassM.instanceMatrix.needsUpdate=true;if(grassM.instanceColor)grassM.instanceColor.needsUpdate=true;}

/* ---------- procedural skate stance (leg IK on the deck) ---------- */
const RP={lean:0,crouch:.78,arm:0,yawA:.42};
const _Q=()=>new THREE.Quaternion(),_V=()=>new THREE.Vector3();
const q_p=_Q(),q_base=_Q(),q_d=_Q(),q_n=_Q(),q_t=_Q(),q_b=_Q(),q_bi=_Q(),q_w=_Q(),q_c=_Q();
const v_a=_V(),v_u=_V(),v_H=_V(),v_T=_V(),v_K=_V(),v_p=_V(),v_f=_V(),v_l=_V(),v_up=_V(),v_x=_V(),v_y=_V();
const _cx=new THREE.Vector3(),AX_UP=new THREE.Vector3(0,1,0),AX_Z=new THREE.Vector3(0,0,1);
const footRel={};
{ // rest-pose reference data
 for(const k in bone)bone[k].quaternion.copy(rest[k]);
 char.updateMatrixWorld(true);const qc=char.getWorldQuaternion(_Q()).invert();
 ['LeftFoot','RightFoot'].forEach(n=>{footRel[n]=qc.clone().multiply(bone[n].getWorldQuaternion(_Q()));});
}
const legLen={};
{const p=(n)=>bone[n].getWorldPosition(_V());
 ['Left','Right'].forEach(s=>{const h=p(s+'UpLeg'),k=p(s+'Leg'),f=p(s+'Foot');legLen[s]=[h.distanceTo(k),k.distanceTo(f)];});}
const hipsParent=bone.Hips.parent;
function qBoard(axisB,ang,out){ // rotation about a board-frame axis, expressed in world space
 boardG.getWorldQuaternion(q_b);q_bi.copy(q_b).invert();out.setFromAxisAngle(axisB,ang);return out.premultiply(q_b).multiply(q_bi);}
function rotW(name,Qw){const b=bone[name];b.parent.updateWorldMatrix(true,false);b.parent.getWorldQuaternion(q_p);q_base.copy(q_p).multiply(rest[name]);q_n.copy(Qw).multiply(q_base);b.quaternion.copy(q_p).invert().multiply(q_n);b.updateMatrixWorld(true);}
function aim(name,dirW){const b=bone[name];b.parent.updateWorldMatrix(true,false);b.parent.getWorldQuaternion(q_p);q_base.copy(q_p).multiply(rest[name]);
 v_a.set(0,1,0).applyQuaternion(q_base);q_d.setFromUnitVectors(v_a,dirW);q_n.copy(q_d).multiply(q_base);b.quaternion.copy(q_p).invert().multiply(q_n);b.updateMatrixWorld(true);}
function setWorldQ(name,qW){const b=bone[name];b.parent.updateWorldMatrix(true,false);b.parent.getWorldQuaternion(q_p);b.quaternion.copy(q_p).invert().multiply(qW);b.updateMatrixWorld(true);}
const bToW=(x,y,z,out)=>out.set(x,y,z).applyMatrix4(boardG.matrixWorld);
const bDirW=(x,y,z,out)=>{boardG.getWorldQuaternion(q_c);return out.set(x,y,z).applyQuaternion(q_c);};
function riderPose(dt,A,spd){
 const tgtC=clamp(.42+spd/110+P.charge*.55+(P.grab>0?.3:0)+(P.grounded?0:.12),0,1);
 RP.crouch=lerp(RP.crouch,tgtC,1-Math.exp(-dt*9));
 const tl=P.bail>0?0:clamp(-A.steer*(P.grounded?1:.4),-1,1);RP.lean=lerp(RP.lean,tl,1-Math.exp(-dt*7));
 const balAmt=P.grind?clamp(Math.abs(P.bal),0,1):0;RP.arm=lerp(RP.arm,balAmt,1-Math.exp(-dt*10));
 const c=RP.crouch,ln=RP.lean,a=RP.yawA;
 charG.rotation.set(0,0,0);charG.position.y=0;char.rotation.y=Math.PI/2+a;
 boardG.updateMatrixWorld(true);
 for(const k in bone)bone[k].quaternion.copy(rest[k]);
 // facing (f), left/nose side (l) in board space
 const fB=[-Math.cos(a),0,Math.sin(a)];
 // --- hips
 const ankleY=.311,legT=legLen.Left[0]+legLen.Left[1];
 const hipY=ankleY+legT*(.90-.34*c)-.0,hx=.03+ln*.09,hz=.10;
 bToW(hx,hipY,hz,v_H);const hb=bone.Hips;hipsParent.updateWorldMatrix(true,false);hb.position.copy(hipsParent.worldToLocal(v_H.clone()));hb.updateMatrixWorld(true);
 // hips rotation: pitch forward + small roll
 const upB=AX_UP;v_f.set(fB[0],0,fB[2]);v_l.crossVectors(upB,v_f);
 const pitch=qBoard(_cx.crossVectors(upB,v_f),.10+.16*c,q_w);
 rotW('Hips',pitch);
 // spine chain: pitch + twist toward the nose + roll into the turn
 const tw=-.02,pi=[.16+.10*c,.17+.08*c,.10+.05*c],rl=ln*.16;
 ['Spine','Spine1','Spine2'].forEach((n,i)=>{
  const q1=qBoard(_cx.crossVectors(upB,v_f),pi[i],_Q()),q2=qBoard(upB,tw/3,_Q()),q3=qBoard(v_f,rl,_Q());
  rotW(n,q1.multiply(q2).multiply(q3));});
 // head: look at the nose/travel direction
 rotW('Neck',qBoard(upB,.2,_Q()).multiply(qBoard(_cx.crossVectors(upB,v_f),-.14,_Q())));
 rotW('Head',qBoard(upB,.62,_Q()).multiply(qBoard(_cx.crossVectors(upB,v_f),-.26,_Q())));
 // chest orientation helper for arm directions
 const chest=qBoard(upB,tw,_Q()).multiply(qBoard(_cx.crossVectors(upB,v_f),(pi[0]+pi[1]+pi[2]),_Q()));
 const comp=(fc,lc,uc,out)=>{bDirW(0,0,0,out);const f=new THREE.Vector3(fB[0],0,fB[2]),l=new THREE.Vector3().crossVectors(upB,f);out.set(0,0,0).addScaledVector(f,fc).addScaledVector(l,lc).addScaledVector(upB,uc);boardG.getWorldQuaternion(q_c);out.applyQuaternion(q_c).applyQuaternion(chest).normalize();return out;};
 const ba=RP.arm,spread=.5*ba;
 // front (left) arm
 aim('LeftArm',comp(.35,.60+spread,-.72+ba*.9,v_x));aim('LeftForeArm',comp(.50,.10,-.34+ba*.4,v_y));
 // back (right) arm
 aim('RightArm',comp(-.30,-.72-spread,-.66+ba*.8,v_x));aim('RightForeArm',comp(-.05,-.62,-.42+ba*.3,v_y));
 if(!window.__fing){window.__fing=Object.keys(bone).filter(n=>/^(Left|Right)Hand(Index|Middle|Ring|Pinky|Thumb)[1-3]$/.test(n)).map(n=>[n,(n.startsWith('Left')?1:-1)*(/Thumb/.test(n)?.3:.65)]);window.__fq=new THREE.Quaternion();}
 for(const [n,a] of window.__fing)bone[n].quaternion.multiply(window.__fq.setFromAxisAngle(AX_Z,a));
 // --- legs: IK to feet planted on the deck
 const feet=[['Left',.33,.62],['Right',-.34,-.52]];
 feet.forEach(([s,fz,fy])=>{
  const dd=.02;bToW(dd*Math.cos(fy),ankleY,fz-dd*Math.sin(fy),v_T);
  const hipB=bone[s+'UpLeg'];hipB.updateWorldMatrix(true,false);hipB.getWorldPosition(v_H);
  const [L1,L2]=legLen[s];v_u.copy(v_T).sub(v_H);let dist=v_u.length();v_u.normalize();dist=Math.min(dist,L1+L2-.002);
  const al=(L1*L1-L2*L2+dist*dist)/(2*dist),h=Math.sqrt(Math.max(0,L1*L1-al*al));
  // knee pole: forward over the toes, a little outward
  const f=new THREE.Vector3(fB[0],0,fB[2]);v_p.set(0,0,0).addScaledVector(f,1).addScaledVector(new THREE.Vector3(0,0,Math.sign(fz)),fz<0?1.5:.9);boardG.getWorldQuaternion(q_c);v_p.applyQuaternion(q_c);
  v_p.addScaledVector(v_u,-v_p.dot(v_u)).normalize();
  v_K.copy(v_H).addScaledVector(v_u,al).addScaledVector(v_p,h);
  aim(s+'UpLeg',v_a.copy(v_K).sub(v_H).normalize().clone());
  aim(s+'Leg',v_a.copy(v_T).sub(v_K).normalize().clone());
  // foot flat on the deck, toes across the board (front foot angled to the nose)
  boardG.getWorldQuaternion(q_c);q_t.setFromAxisAngle(AX_UP,Math.PI/2+fy).premultiply(q_c).multiply(footRel[s+'Foot']);
  setWorldQ(s+'Foot',q_t);
 });
}
/* ---------- physics ---------- */
const _nb=new V3(),_sr=new V3(),_su=new V3(),_st=new V3(),_ra=new V3(),_rb2=new V3(),_rq=new V3(),_tq=new V3(),GRAV=16,_f=new V3(),_ft=new V3(),_lat=new V3(),_hv=new V3(),Yv=new V3(0,1,0);
function land(hg){
 const bigAir=P.airT>.5;P.pos.y=hg;normalAt(P.pos.x,P.pos.z,P.nrm);
 const vn=P.vel.dot(P.nrm);_hv.set(P.vel.x,0,P.vel.z);const hs=_hv.length();
 _f.set(Math.sin(P.yaw),0,Math.cos(P.yaw));
 const along=hs>3?_f.dot(_hv)/hs:1;
 if((P.airT>.5&&Math.abs(along)<.12)||vn<-52){bail(vn<-52?'BAIL! Slammed it.':'BAIL! Sideways landing.');return;}
 if(hs>3){const ty=Math.atan2(P.vel.x,P.vel.z);let dy=ty-P.yaw;dy=Math.atan2(Math.sin(dy),Math.cos(dy));P.yaw+=dy*.85;}
 P.vel.addScaledVector(P.nrm,-vn);P.grounded=true;
 if(P.airT>.3){
  const half=Math.floor(Math.abs(P.spin)/Math.PI+.3);
  if(half>=1)addTrick(half*180+'° Spin',half*450);
  if(P.airT>1.1)addTrick('Big Air',Math.round(P.airT*500));
  G.combo.timer=2.2;sfx(180,.1,'triangle',.07);burst(P.pos,12,6,.6,1,1,1);
 }
 P.spin=0;P.trick=0;P.grab=0;P.gh=0;P.grabName=null;
 if(G.t-P.r2T<.25&&bigAir)doRevert();else P.revWin=bigAir?G.t+.25:0;
}
function moveStep(dt,A){
 const sp=!!keys[' '];
 if(P.grounded){
  P.airT=0;const n=P.nrm,speed=P.vel.length();
  P.yaw-=A.steer*clamp(2.5-speed*.055,.8,2.5)*dt*(A.brake?1.4:1);
  _f.set(Math.sin(P.yaw),0,Math.cos(P.yaw));_ft.copy(_f).addScaledVector(n,-_f.dot(n)).normalize();_lat.crossVectors(n,_ft);
  if(pressed.r2)P.r2T=G.t;
  if(pressed.r2&&G.t<P.revWin){P.revWin=0;doRevert();}
  if(!P.man&&speed>4&&P.tap.length>=2){const a=P.tap[P.tap.length-2],b=P.tap[P.tap.length-1];
   if(a.d!==b.d&&a.rel!==undefined&&a.rel-a.t<.3&&b.t-a.t<.45&&G.t-b.t<.25)startManual(a.d===1);}
  if(P.man){const m=P.man;m.t+=dt;
   m.bal+=((Math.sin(G.t*2.7)*.8+Math.sin(G.t*6.1)*.4)*1.1+m.bal*1.3+A.fy*2.4)*dt;
   const c=G.combo;c.pts+=(m.nose?260:300)*Math.max(.25,1-m.t/12)*dt*(G.flame>0?2:1);c.timer=2.2;P.vel.multiplyScalar(Math.exp(-.2*dt));
   if(Math.abs(m.bal)>1.1){bail('Lost the manual!');return;}
   if(speed<2.5){endManual();}
  }
  {const vf=P.vel.dot(_ft);if(!P.man&&A.push&&vf<30+(G.perk||0)*2)P.vel.addScaledVector(_ft,(16+(G.perk||0)*2)*dt);else if(!P.man&&!A.brake&&vf<13)P.vel.addScaledVector(_ft,9*dt);}
  if(A.brake&&!P.man)P.vel.multiplyScalar(Math.exp(-2.2*dt));
  const vl=P.vel.dot(_lat);P.vel.addScaledVector(_lat,-vl*Math.min(1,(A.brake?2.5:7)*dt));
  P.vel.multiplyScalar(Math.exp(-(P.pos.y>58?.32:.07)*dt));
  if(P.kick&&G.t-P.kickT<.1&&speed<17)P.vel.addScaledVector(_ft,45*dt);
  if(sp)P.charge=Math.min(1,P.charge+dt/.55);
  if(!sp&&P.wasSpace){
   let extra=0,nm=null,np=0;
   if(quickTaps(-1,.5)>=2){nm='Boneless';np=650;extra=2.5;}
   else if(quickTaps(-1,.5)===1&&P.dirS===0&&P.charge<.3){nm='No Comply';np=400;extra=.4;}
   else if(keys.l2){nm='Nollie';np=350;}
   P.vel.addScaledVector(n,7+P.charge*7+extra);P.grounded=false;P.airT=0;P.spin=0;P.charge=0;P.man=null;P.tap.length=0;sfx(380,.15,'square',.04,200);
   if(nm)addTrick(nm,np);
  }
  if(speed>10&&P.grounded&&Math.random()<.9){const bx=-Math.sin(P.yaw),bz=-Math.cos(P.yaw);emit({x:P.pos.x+bx*.9,y:P.pos.y+.15,z:P.pos.z+bz*.9},bx*2+(Math.random()-.5)*3,1+Math.random()*2.2,bz*2+(Math.random()-.5)*3,.8,.95,.97,1);}
  if(speed>6&&Math.random()<.8)emit(P.pos,(Math.random()-.5)*2,Math.random()*1.5,(Math.random()-.5)*2,.5,.9,.95,1);
 }else{
  P.airT+=dt;P.man=null;const dy=-A.steer*6*dt;P.yaw+=dy;P.spin+=dy;P.vel.multiplyScalar(Math.exp(-.015*dt));
  if(P.trick>0)P.trick-=dt;if(P.grab>0)P.grab-=dt;
  if(pressed.r2)P.r2T=G.t;
  if(pressed.z&&P.trick<=0){P.trick=.55;const f=flipName(A);addTrick(f[0],f[1]);}
  if(pressed.x&&P.grab<=0){P.grab=.6;const t=grabName(A);P.grabName=t[0];P.gh=0;P.tweaked=false;addTrick(t[0],t[1]);}
  if(P.grabName){if(keys.x){P.grab=Math.max(P.grab,.15);P.gh+=dt;G.combo.pts+=180*dt;G.combo.timer=2.2;if(P.gh>.6&&!P.tweaked){P.tweaked=true;addTrick('Tweaked '+P.grabName,400);}}else{P.grabName=null;P.gh=0;}}
 }
 // rail / dragon hook
 if(pressed.c||(keys.c&&!P.grounded)){
  let hooked=false;
  for(const r of props.rails){const ab=_ra.copy(r.b).sub(r.a);const t=clamp(_rb2.copy(P.pos).sub(r.a).dot(ab)/(r.len*r.len),0,1);const q=_rq.copy(r.a).addScaledVector(ab,t);
   if(q.distanceTo(P.pos)<4.2){P.man=null;P.grind={rail:r,t,dir:P.vel.dot(ab)>=0?1:-1,sp:Math.max(P.vel.length(),8)};P.bal=0;P.grounded=false;P.vel.set(0,0,0);sfx(700,.1,'sawtooth',.05);hooked=true;break;}}
  if(!hooked&&pressed.c)tryMount();
 }
 P.vel.y-=GRAV*dt;P.pos.addScaledVector(P.vel,dt);
 const hg=H(P.pos.x,P.pos.z);
 if(P.grounded){
  for(const r of ramps)if(r.boost&&rampH(r,P.pos.x,P.pos.z)>.3){P.kick=r;P.kickT=G.t;}
  if(P.pos.y>hg+Math.max(.45,P.vel.length()*dt*.6)){P.grounded=false;P.airT=0;P.spin=0;
   if(P.kick&&G.t-P.kickT<.5&&P.vel.length()>5){P.vel.y+=6+P.vel.length()*.15;P.vel.addScaledVector(_f.set(P.kick.c,0,P.kick.s),5);say('UPDRAFT! Find the dragon — press '+(kbMode||touchOnly()?'C':'△')+' to hook.',1.8);sfx(260,.5,'sawtooth',.08,500);burst(P.pos,30,12,.9,.4,.8,1);P.kick=null;}}
  else{P.pos.y=hg;normalAt(P.pos.x,P.pos.z,P.nrm);P.vel.addScaledVector(P.nrm,-P.vel.dot(P.nrm));}
 }else if(P.pos.y<=hg)land(hg);
 P.wasSpace=sp;
}
function tryMount(){
 P.man=null;const R=G.tiid>0?36:28;let best=null,bd=1e9,bs=0;
 for(const d of dragons){if(d.rider)continue;d.pivot.updateMatrixWorld(true);for(let s=-d.len*.4;s<=d.len*.4;s+=1.5){const q=backPoint(d,s,_tq,true),dist=q.distanceTo(P.pos);if(dist<bd){bd=dist;best=d;bs=s;}}}
 if(best&&bd<R){P.mount=best;best.rider=true;P.s=bs;P.bal=0;P.vel.set(0,0,0);P.grounded=false;addTrick('Dragon Hook',1500);say('DRAGON-GRIND! Balance with '+(kbMode||touchOnly()?'A / D':'the stick'),1.6);sfx(160,.5,'sawtooth',.09,400);G.shake=.5;burst(P.pos,30,10,.8,1,.7,.3);}
 else say('Too far — skate toward the dragon, then press '+(kbMode||touchOnly()?'C':'△')+'!',1.4);
}
function grindStep(dt,A){
 const g=P.grind,r=g.rail,ab=r.b.clone().sub(r.a),dir=ab.clone().normalize().multiplyScalar(g.dir);
 g.t+=g.dir*g.sp*dt/r.len;P.pos.copy(r.a).addScaledVector(ab,clamp(g.t,0,1));P.pos.y+=.08;P.yaw=Math.atan2(dir.x,dir.z);P.vel.copy(dir).multiplyScalar(g.sp);
 P.bal+=(Math.sin(G.t*3.1)*.9+Math.sin(G.t*7.3)*.4)*dt*.55+A.steer*3.2*dt-(A.steer?0:P.bal*.6*dt);
 const c=G.combo;c.pts+=350*dt*(G.flame>0?2:1);c.timer=2.2;
 emit(P.pos,(Math.random()-.5)*4,Math.random()*3,(Math.random()-.5)*4,.4,1,.8,.3);
 if(Math.abs(P.bal)>1.3){P.grind=null;bail('Lost the grind!');return;}
 if(pressed.z){addTrick(A.sx<-.4?'Crooked Grind':A.sx>.4?'Nosegrind':'Boardslide Pop',420);if(Math.abs(P.bal)>.5)P.bal*=.6;}
 if(pressed.x){addTrick(A.sx<-.4?'Smith Grind':A.sx>.4?'Feeble Grind':'50-50 Grab',420);if(Math.abs(P.bal)>.5)P.bal*=.6;}
 if(pressed[' ']||g.t<=0||g.t>=1){addTrick('Rail Grind',800);P.vel.addScaledVector(Yv,8);P.grind=null;P.grounded=false;P.airT=0;P.spin=0;}
}
function mountStep(dt,A){
 const d=P.mount;P.s+=(1.4+G.tamed*.25)*dt;backPoint(d,P.s,P.pos);P.pos.y+=.1;P.yaw=Math.atan2(d.fwd.x,d.fwd.z);P.vel.copy(d.vel);
 P.bal+=(Math.sin(G.t*2.3+d.idx)*.9+Math.sin(G.t*5.1)*.55)*dt*(1+G.tamed*.15+(G.round||0)*.3)*.5+A.steer*3.6*dt-(A.steer?0:P.bal*.6*dt);
 const c=G.combo;c.timer=2.2;if(G.t-(P.tcd||0)>1.6&&c.mult>2&&(P.mdec=(P.mdec||0)+dt)>.5){c.mult--;P.mdec=0;}const gp=450*dt*(G.flame>0?2:1)*(d.tamed?.8:1);c.pts+=gp;drainWill(gp*Math.min(c.mult,8));
 if(Math.random()<.7)emit(P.pos,(Math.random()-.5)*3,Math.random()*3,(Math.random()-.5)*3,.5,1,.6,.2);
 if(pressed.z&&G.t-(P.tcd||0)>.3){P.tcd=G.t;addTrick('Spine Flip',750);if(Math.abs(P.bal)>.5)P.bal*=.7;}
 if(pressed.x&&G.t-(P.tcd||0)>.3){P.tcd=G.t;addTrick(['Horn Stall','Wing Transfer','Dovah-Varial'][Math.floor(Math.random()*3)],1150);if(Math.abs(P.bal)>.5)P.bal*=.7;}
 if(Math.abs(P.bal)>1.3){bail('Thrown from the spine!');return;}
 if(pressed[' ']||P.s>d.len*.47){d.rider=false;P.mount=null;P.vel.copy(d.vel).add(new V3(0,12,0)).addScaledVector(d.fwd,6);P.grounded=false;P.airT=0;P.spin=0;addTrick('Dragon Launch',1000);}
}
function bailStep(dt){
 P.bail-=dt;P.tumble+=dt*9;P.vel.y-=GRAV*dt;P.pos.addScaledVector(P.vel,dt);
 const hg=H(P.pos.x,P.pos.z);if(P.pos.y<hg){P.pos.y=hg;if(P.vel.y<0)P.vel.y=0;P.vel.x*=Math.exp(-1.5*dt);P.vel.z*=Math.exp(-1.5*dt);}
 if(P.bail<=0){P.tumble=0;P.grounded=true;normalAt(P.pos.x,P.pos.z,P.nrm);const hs=Math.hypot(P.vel.x,P.vel.z);if(hs>2)P.yaw=Math.atan2(P.vel.x,P.vel.z);P.vel.set(Math.sin(P.yaw)*8,0,Math.cos(P.yaw)*8);}
}
function worldRules(dt){
 const x=P.pos.x,z=P.pos.z,hg=Ht(x,z);
 if(hg<WATER_Y-.4&&P.pos.y<WATER_Y+.2&&!P.mount){say('Splash! Back to shore.',1.2);respawn();return;}
 const r=Math.hypot(x,z);if(r>LIMIT){const k=LIMIT/r;P.pos.x*=k;P.pos.z*=k;const nx=x/r,nz=z/r,vo=P.vel.x*nx+P.vel.z*nz;if(vo>0){P.vel.x-=nx*vo*1.2;P.vel.z-=nz*vo*1.2;}}
 if(P.grounded&&P.bail<=0&&P.pos.y>WATER_Y+1.5&&G.t-(P.safeT||0)>.6){P.safe.copy(P.pos);P.safeT=G.t;}
 if(P.bail<=0&&!P.mount){
  for(const o of props.obstNear(x,z)){const d=Math.hypot(o.x-x,o.z-z);
   if(d<o.r+.45&&P.pos.y<Ht(o.x,o.z)+6){if(P.vel.length()>24){bail('Wiped out!');}else{const k=(o.r+.6-d)/Math.max(d,.01);P.pos.x-=(o.x-x)*k;P.pos.z-=(o.z-z)*k;}break;}}
 }
}
function worldObjects(dt,dtReal){
 const c=G.combo;
 if(c.pts>0&&P.grounded&&!P.grind&&!P.mount&&P.bail<=0){c.timer-=dt;if(c.timer<=0)bank();}
 for(const g of guards){
  if(g.alive&&Math.hypot(g.x-P.pos.x,g.z-P.pos.z)<110)g.mixer.update(dtReal);
  if(g.alive){g.a+=g.spd*dtReal/g.r;const nx=g.cx+Math.cos(g.a)*g.r,nz=g.cz+Math.sin(g.a)*g.r;g.m.rotation.y=Math.atan2(nx-g.x,nz-g.z);g.x=nx;g.z=nz;g.m.position.set(g.x,H(g.x,g.z),g.z);g.m.rotation.x=0;
   const d=Math.hypot(g.x-P.pos.x,g.z-P.pos.z);
   if(d<16&&G.t-G.lastGuardMsg>8){G.lastGuardMsg=G.t;say('"Stop right there, skater scum!"',1.8);}
   if(d<1.05&&P.pos.y<g.m.position.y+1.6&&P.bail<=0&&!P.mount){if(G.flame>0){knock(g);}else{bail('Arrested! 100 gold bounty.');knock(g);}}}
  else{g.down+=dtReal;const gy=H(g.x,g.z);g.m.position.set(g.x+g.down*2,gy+Math.max(0,3*Math.sin(Math.min(g.down*3,3.14))),g.z);g.m.rotation.x=Math.min(g.down*4,Math.PI/2);if(g.down>6){g.alive=true;g.m.rotation.x=0;}}
 }
 for(const r of rolls){if(r.got)continue;r.m.rotation.y+=dtReal*2;r.m.rotation.x=1.2;
  if(P.pos.distanceTo(r.m.position)<2.2){r.got=true;r.m.visible=false;G.score+=1000;G.bank+=1000;sfx(900,.15,'triangle',.06);burst(r.m.position,14,6,.7,1,.8,.3);
   while(G.bank>=3000&&G.meter<3){G.bank-=3000;G.meter++;}say('Sweet roll! +1,000',.9);}}
 for(let i=rings.length-1;i>=0;i--){const r=rings[i];r.t+=dtReal;r.m.scale.setScalar(1+r.t*40);r.m.material.opacity=Math.max(0,.8-r.t*1.6);if(r.t>.5){scene.remove(r.m);rings.splice(i,1);}}
}
function step(dt,dtReal){
 G.t+=dt;const A=axes();
 if(G.flame>0)G.flame-=dtReal;if(G.tiid>0)G.tiid-=dtReal;if(G.shake>0)G.shake-=dtReal;
 if(pressed.q)shout(1);if(pressed.e)shout(2);if(pressed.r)shout(3);
 dragons.forEach(d=>updateDragon(d,dt));
 if(P.bail>0)bailStep(dt);else if(P.mount)mountStep(dt,A);else if(P.grind)grindStep(dt,A);else moveStep(dt,A);
 worldRules(dt);worldObjects(dt,dtReal);
 if(G.flame>0&&!P.mount){emit(P.pos,(Math.random()-.5)*2,Math.random()*2,(Math.random()-.5)*2,.5,1,.5,.1);emit(P.pos,(Math.random()-.5)*2,Math.random()*2,(Math.random()-.5)*2,.4,1,.8,.2);}
 G.day+=dtReal/900;
}
/* ---------- visuals / camera / HUD ---------- */
const qT=new THREE.Quaternion(),qY=new THREE.Quaternion(),camDir=new V3(Math.sin(P.yaw),0,Math.cos(P.yaw)),_u=new V3();
const camPos=new V3().copy(P.pos).addScaledVector(camDir,-9).add(new V3(0,4,0));
function visuals(dt,A){
 boardG.position.copy(P.pos);
 let up=Yv;
 if(P.grounded&&P.bail<=0)up=P.nrm;
 else if(P.mount){_u.set(0,1,0).applyQuaternion(P.mount.pivot.quaternion);up=_u;}
 P.tilt.lerp(up,1-Math.exp(-dt*(P.grounded?14:5))).normalize();
 qT.setFromUnitVectors(Yv,P.tilt);qY.setFromAxisAngle(Yv,P.yaw);boardG.quaternion.copy(qT).multiply(qY);
 if(P.bail>0){boardG.rotateX(P.tumble);boardG.rotateZ(P.tumble*.6);}
 else if(!P.grounded&&!P.mount&&!P.grind){const pitch=clamp(Math.atan2(P.vel.y,Math.hypot(P.vel.x,P.vel.z)),-.6,.6);P.pitch=lerp(P.pitch,pitch,1-Math.exp(-dt*6));boardG.rotateX(-P.pitch*.6);}
 else if(P.man){P.pitch=lerp(P.pitch,P.man.nose?.3:-.3,1-Math.exp(-dt*10));boardG.rotateX(P.pitch);}
 deck.rotation.z=window.__flip!=null?window.__flip:(P.trick>0?(1-P.trick/.55)*Math.PI*2:0);
 const posing=!(P.bail>0||P.mount);
 if(!posing){charG.rotation.set(0,0,0);charG.position.y=.15;char.rotation.y=Math.PI/2;}
 cmix.update(dt);
 if(window.__poseOnly){window.__poseOnly(dt);return;}
 if(posing)riderPose(dt,A,Math.hypot(P.vel.x,P.vel.z));
}
function camStep(dt,dtReal){
 if(window.__camFn){window.__camFn(cam);return;}
 const hs=Math.hypot(P.vel.x,P.vel.z);
 let tgt;
 if(P.mount)tgt=P.mount.fwd;else if(hs>3)tgt=_u.set(P.vel.x/hs,0,P.vel.z/hs);else tgt=_u.set(Math.sin(P.yaw),0,Math.cos(P.yaw));
 camDir.lerp(tgt,1-Math.exp(-dtReal*(P.mount?2.2:3))).setY(0).normalize();
 const dist=(P.mount?17:5.2)+hs*.06,hgt=P.mount?8:2.3;
 const want=_u.copy(P.pos).addScaledVector(camDir,-dist);want.y=P.pos.y+hgt;if(!P.mount){want.x+=camDir.z*1.3;want.z-=camDir.x*1.3;}
 camPos.lerp(want,1-Math.exp(-dtReal*(P.mount?3:7)));
 const mh=H(camPos.x,camPos.z)+1.3;if(camPos.y<mh)camPos.y=mh;
 if(!P.mount){for(let it=0;it<8;it++){let hit=false;for(const o of props.obstNear(camPos.x,camPos.z)){if(Math.hypot(o.x-camPos.x,o.z-camPos.z)<o.r+1.6&&camPos.y<H(o.x,o.z)+ (o.r>3?40:9)){hit=true;break;}}if(!hit)break;camPos.lerp(P.pos,.22);camPos.y=Math.max(camPos.y,P.pos.y+hgt*.8);}}
 cam.position.copy(camPos);
 if(G.shake>0){cam.position.x+=(Math.random()-.5)*G.shake*.7;cam.position.y+=(Math.random()-.5)*G.shake*.7;}
 cam.lookAt(P.pos.x+camDir.x*4,P.pos.y+(P.mount?1:1.5),P.pos.z+camDir.z*4);
 const fov=56+Math.min(18,P.vel.length()*.5)+(P.mount?10:0);cam.fov=lerp(cam.fov,fov,1-Math.exp(-dtReal*3));cam.updateProjectionMatrix();
}
const ss=(el,k,v)=>{const c=el.__s||(el.__s={});if(c[k]!==v){c[k]=v;el.style[k]=v;}};
const hud={score:$('score'),sub:$('sub'),cl:$('cl'),cp:$('cp'),spd:$('spd'),bar:$('spdbar'),segs:[...$('segs').children],will:$('will'),wbar:$('willbar'),dn:$('dname'),bal:$('bal'),balp:$('balp'),bl:$('ballabel'),poi:$('poi'),hint:$('hint'),msg:$('msg')};
/* skip DOM writes when the text did not change (textContent always invalidates layout) */
{const d=Object.getOwnPropertyDescriptor(Node.prototype,'textContent');for(const k in hud){const el=hud[k];if(el&&el.nodeType===1)Object.defineProperty(el,'textContent',{get(){return d.get.call(this);},set(v){v=String(v);if(this.__t!==v){this.__t=v;d.set.call(this,v);}}});}}
const COMPASS=['N','NE','E','SE','S','SW','W','NW'];
function dirName(dx,dz){const a=Math.atan2(dx,-dz);return COMPASS[((Math.round(a/(Math.PI/4))%8)+8)%8];}
function updHUD(){
 hud.score.textContent='GNAR '+Math.round(G.score).toLocaleString();hud.sub.textContent='Dragons tamed '+G.tamed+' / 3 — '+(()=>{const g=!kbMode&&!touchOnly(),S=g?'✕':'Space',C=g?'△':'C',T=g?'○ / □':'Z / X',AD=g?'the stick':'A / D';return P.mount?'Balance with '+AD+', spam '+T+' for tricks!':P.grind?'Hold '+AD+' to balance, '+S+' to hop off':!P.grounded?'In the air: press '+C+' near a dragon to hook it!':'Skate to the nearest 🐉 and press '+C+' — or hit a gold ramp!';})();
 const c=G.combo;hud.cl.textContent=c.list.slice(-3).join(' + ');hud.cp.textContent=c.pts>0?Math.round(c.pts).toLocaleString()+' × '+c.mult+(G.flame>0?' 🔥':''):'';
 const spd=P.vel.length(),disp=Math.round(clamp(spd*3.4,0,150));hud.spd.textContent=disp;ss(hud.bar,'width',Math.min(100,disp/1.5)+'%');
 hud.segs.forEach((s,i)=>s.classList.toggle('on',i<G.meter));
 const riding=P.mount||P.grind||P.man;ss(hud.bal,'display',riding?'block':'none');
 if(riding){const bv=P.man?P.man.bal/1.1:P.bal/1.3;ss(hud.balp,'left',(50+clamp(bv,-1,1)*50)+'%');ss(hud.balp,'background',Math.abs(bv)>.7?'#f55':'#fff');hud.bl.textContent=P.man?(P.man.nose?'NOSE MANUAL':'MANUAL')+' — tap ↑ / ↓ to balance':(P.mount?'SPINE':'RAIL')+' BALANCE — A / D to stay centred';}
 ss(hud.will,'display',P.mount?'block':'none');if(P.mount){hud.dn.textContent=P.mount.name+(P.mount.tamed?' (tamed)':'');ss(hud.wbar,'width',(P.mount.will*100)+'%');}
 // nearest poi + dragon
 let bp=null,bd=1e9;for(const p of props.pois){const d=Math.hypot(p.x-P.pos.x,p.z-P.pos.z);if(d<bd){bd=d;bp=p;}}
 let bdr=null,bdd=1e9;for(const d of dragons){const q=Math.hypot(d.pos.x-P.pos.x,d.pos.z-P.pos.z);if(q<bdd&&!d.tamed){bdd=q;bdr=d;}}
 hud.poi.textContent=(bp?bp.name+' · '+Math.round(bd)+' m '+dirName(bp.x-P.pos.x,bp.z-P.pos.z):'')+(bdr?'   |   🐉 '+bdr.name+' '+Math.round(bdd)+' m '+dirName(bdr.pos.x-P.pos.x,bdr.pos.z-P.pos.z):'');
 let near=false;if(!P.mount&&!P.grind)for(const d of dragons){if(!d.rider&&!d.tamed&&Math.hypot(d.pos.x-P.pos.x,d.pos.y-P.pos.y,d.pos.z-P.pos.z)<34)near=true;}
 ss(hud.hint,'display',near?'block':'none');if(near)hud.hint.textContent='Press '+(!kbMode&&!touchOnly()?'△':'C / GRIND')+' to hook the dragon!';
 if(props.chimneys.length&&Math.random()<.25){const c=props.chimneys[(Math.random()*props.chimneys.length)|0];emit(c,(Math.random()-.5)*.4+.8,1.4+Math.random(),(Math.random()-.5)*.4,3.2,.55,.55,.58);}
 {const sf=_sfx||(_sfx=document.getElementById('speedfx'));if(sf)ss(sf,'opacity',G.state==='play'&&!P.mount?clamp((Math.hypot(P.vel.x,P.vel.z)-38)/55,0,.5):0);}
 if(G.msgT>0){G.msgT-=G.rdt||1/60;if(G.msgT<=0)ss(hud.msg,'opacity',0);}
}
/* ---------- loop ---------- */
const _fr=new THREE.Frustum(),_pm=new THREE.Matrix4(),_mi=new THREE.Matrix4(),_sp=new THREE.Sphere(new V3(),40);
let _sfx=null;const clock=new THREE.Clock();let sunT=0;
function frame(){
 const dtReal=Math.min(.05,clock.getDelta());G.rdt=dtReal;const ts=G.tiid>0?.5:1,dt=dtReal*ts;
 pollPad();if(pressed.pause)togglePause();const A=axes();
 if(G.state==='play'&&G.paused){/* paused */}
 else if(G.state==='play'){
  step(dt,dtReal);
  if(windG){const sp=P.vel.length();windG.gain.value=Math.min(.12,sp*.004);rollG2.gain.value=P.grounded&&P.bail<=0&&!P.grind?Math.min(.07,sp*.003):0;}
 }else{ // title: slow orbit
  G.t+=dtReal;camDir.set(Math.sin(G.t*.12),0,Math.cos(G.t*.12));
  dragons.forEach(d=>updateDragon(d,dtReal));
  const h=H(P.pos.x,P.pos.z);P.pos.y=h+.2;
 }
 visuals(dtReal,A);if(!G.paused)updateGrass(dtReal,P.pos.x,P.pos.z);
 if(G.state==='play'){if(!G.paused)camStep(dt,dtReal);}else{const a=5.4+Math.sin(G.t*.15)*.45,rr=8;cam.position.set(P.pos.x+Math.sin(a)*rr,P.pos.y+2.4,P.pos.z+Math.cos(a)*rr);cam.lookAt(P.pos.x,P.pos.y+1.5,P.pos.z);cam.fov=48;cam.updateProjectionMatrix();}
 blob.position.set(P.pos.x,H(P.pos.x,P.pos.z)+.06,P.pos.z);blob.visible=!P.mount;blob.material.opacity=clamp(1-(P.pos.y-H(P.pos.x,P.pos.z))/8,.15,1);
 if(window.__scarf)window.__scarf.rotation.x=.5+Math.sin(G.t*9)*.15+Math.min(.9,P.vel.length()*.03);
 if(!G.paused){updParticles(dtReal);props.updateSnow(dtReal,cam);W.updateWater(dtReal);}
 sunT+=dtReal;if(sunT>1){sunT=0;W.setTime(G.day%1);}
 {const sd=W.sunDir,tx=120/1024;_sr.set(sd.z,0,-sd.x).normalize();_su.crossVectors(sd,_sr);_st.copy(P.pos);const a=_st.dot(_sr),b=_st.dot(_su);_st.addScaledVector(_sr,Math.round(a/tx)*tx-a).addScaledVector(_su,Math.round(b/tx)*tx-b);W.light.position.copy(_st).addScaledVector(sd,220);W.light.target.position.copy(_st);W.light.target.updateMatrixWorld();}
 if(G.state==='play')updHUD();
 if(!composer&&!window.__nopost){initPost();window.__nopost=!composer;}
 cam.updateMatrixWorld();_pm.multiplyMatrices(cam.projectionMatrix,_mi.copy(cam.matrixWorld).invert());_fr.setFromProjectionMatrix(_pm);
 for(const d of dragons){_sp.center.copy(d.pos);d.pivot.visible=!!d.rider||Math.hypot(d.pos.x-P.pos.x,d.pos.z-P.pos.z)<85||_fr.intersectsSphere(_sp);}
 renderer.shadowMap.autoUpdate=!G.paused;
 if(composer){gradePass.uniforms.uT.value=G.t%10;composer.render();}else renderer.render(scene,cam);
 adaptRes();
 for(const k in pressed)delete pressed[k];
 requestAnimationFrame(frame);
}
if(!composer&&!window.__nopost){initPost();window.__nopost=!composer;}try{updateGrass(0,P.pos.x,P.pos.z);dragons.forEach(d=>{d.pivot.visible=true;});renderer.shadowMap.needsUpdate=true;if(composer)composer.render();else renderer.render(scene,cam);}catch(e){}
$('go').disabled=false;$('go').textContent='Skate';$('load').textContent='';
function startGame(){if(G.state==='play')return;$('title').style.display='none';document.body.classList.remove('title');if(!AC)initAudio();G.state='play';camPos.copy(P.pos).addScaledVector(camDir,-9).y+=4;say('Carve downhill, hit a wooden kicker, find the dragons.',3.5);}
$('go').addEventListener('click',startGame);
addEventListener('keydown',e=>{if(e.key==='Enter'&&G.state!=='play')startGame();});
if(QS.has('auto'))startGame();
window.__g={G,P,dragons,props,scene,cam,renderer,startGame,step,keys,pressed,H,Ht,guards,rolls,backPoint,ramps,tryMount};
requestAnimationFrame(frame);
