const R=Math.random,PI=Math.PI;
// v25: RS = fixed-seed RNG used ONLY for the static city (window textures, buildings, trees) so every player builds the same world.
// R stays Math.random for everything dynamic (NPCs, traffic, police, sounds, events), so nothing has to be restored afterwards.
let RSs=24024;function seedRS(v){RSs=v>>>0}
function RS(){RSs=(RSs+0x6D2B79F5)>>>0;let t=RSs;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296}
// v25: stable string ids for cars. The array index is no longer used on the network.
const CARMAP=new Map();function regCar(c,id){c.cid=id;CARMAP.set(id,c);if(DOORSPEC[id])addDoor(c,DOORSPEC[id]);addExhaustKit(c);return c}
// v26: hinged driver door (+x side, the side the player has always entered from). Surface x of each body was measured on the real meshes.
const DOORSPEC={c0:{xs:1.02,cx:.81},c1:{xs:1.02,cx:.81},c2:{xs:1.02,cx:.81},c3:{xs:1.02,cx:.81},c4:{xs:1.02,cx:.81},tk1:{xs:.9,cx:.9},sd1:{xs:.93,cx:.77}},DDEF={xs:.95,cx:.8,zh:.7,len:1.3,y0:.4,h:.64},DOOR_ANG=1.15,ANIMK=1.25;
let DGL=null,DCH=null;
function addDoor(c,sp0){const sp=Object.assign({},DDEF,sp0);if(!DGL){DGL=new THREE.MeshStandardMaterial({color:0x16293d,metalness:.3,roughness:.12});DCH=new THREE.MeshStandardMaterial({color:0xd8dde4,metalness:.3,roughness:.35})}
const pv=new THREE.Group();pv.position.set(sp.xs+.012,0,sp.zh);const pm=c.paintM||new THREE.MeshStandardMaterial({color:0x888888});
const doorPaint=pm.clone();doorPaint.transparent=false;doorPaint.opacity=1;doorPaint.depthWrite=true;doorPaint.roughness=.38;const pan=new THREE.Mesh(new THREE.BoxGeometry(.026,sp.h,sp.len),doorPaint);pan.position.set(.014,sp.y0+sp.h/2,-sp.len/2);pan.castShadow=true;
const gg=new THREE.Group();gg.position.set(.02,sp.y0+sp.h,-sp.len/2+.02);gg.rotation.z=Math.asin(Math.min(.9,(sp.xs-sp.cx)/.46));const glass=DGL.clone();glass.transparent=true;glass.opacity=.10;glass.depthWrite=false;const gl=new THREE.Mesh(new THREE.BoxGeometry(.03,.46,sp.len-.22),glass);gl.position.y=.23;gg.add(gl);
const hd=new THREE.Mesh(new THREE.BoxGeometry(.06,.05,.22),DCH);hd.position.set(.065,sp.y0+sp.h-.08,-sp.len+.25);
pv.add(pan,gg,hd);c.add(pv);c.door={pv,ang:0,tgt:0,sp,stamp:-9}}
function dspec(c){const sp=Object.assign({},DDEF,c.door?c.door.sp:{});return sp}
function setDoor(c,k){if(c.door){c.door.tgt=k*DOOR_ANG;c.door.stamp=T}}
function doorUpd(dt){for(const c of cars){const d=c.door;if(!d)continue;if(d.tgt>0&&T-d.stamp>.3)d.tgt=0;   // nobody holds it open (animation aborted / denied): it closes by itself
 if(d.ang!==d.tgt){const was=d.ang;d.ang+=(d.tgt-d.ang)*Math.min(1,dt*9);if(AC){if(was<.02&&d.ang>=.02)burst('bandpass',1400,5,.18,.05);if(was>.001&&d.ang<=.001&&d.tgt===0)burst('lowpass',170,1,.45,.14)}   // latch click when it starts to open, clunk when it shuts
 if(Math.abs(d.tgt-d.ang)<.002)d.ang=d.tgt;d.pv.rotation.y=-d.ang}}}
// local car frame <-> world (local +z = forward, local +x = the door side)
function toLocal(c,wx,wz){const dx=wx-c.position.x,dz=wz-c.position.z,s=Math.sin(c.h),k=Math.cos(c.h);return[dx*k-dz*s,dx*s+dz*k]}
function toWorld(c,lx,lz){const s=Math.sin(c.h),k=Math.cos(c.h);return[c.position.x+lx*k+lz*s,c.position.z-lx*s+lz*k]}
const ez=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t)},aw=a=>((a+PI)%(2*PI)+2*PI)%(2*PI)-PI,FACE_DOOR=-PI/2,SEAT=[.6,0];
// pure pose functions: (car, time in animation seconds) -> where the person is, what the arm / door do. Used by the local player and by remote avatars alike.
function ePose(c,S,t){const sp=dspec(c),A=[sp.xs+.8,sp.zh-sp.len+.25],D=[sp.xs+.3,A[1]],o={vis:true,walk:0,arm:0,door:0,sc:.65,y:0,done:false};
 if(t<.55){const k=ez(t/.55),mv=Math.atan2(A[0]-S[0],A[1]-S[1]);o.lx=S[0]+(A[0]-S[0])*k;o.lz=S[1]+(A[1]-S[1])*k;o.face=mv+aw(FACE_DOOR-mv)*ez((t-.25)/.3);o.walk=t<.5?3:0}
 else if(t<1.15){o.lx=A[0];o.lz=A[1];o.face=FACE_DOOR;o.arm=t<.85?ez((t-.55)/.3):1-.5*ez((t-.85)/.3);o.door=t>=.85?1:0}
 else if(t<1.35){const k=ez((t-1.15)/.2);o.lx=A[0]+(D[0]-A[0])*k;o.lz=A[1];o.face=FACE_DOOR;o.arm=.5*(1-k);o.door=1;o.walk=2}
 else if(t<1.65){const k=ez((t-1.35)/.3);o.lx=D[0]+(SEAT[0]-D[0])*k;o.lz=D[1]+(SEAT[1]-D[1])*k;o.face=FACE_DOOR*(1-k);o.y=.9*k;o.sc=.65*(1-.55*k);o.door=1}
 else{o.lx=SEAT[0];o.lz=SEAT[1];o.face=0;o.y=.9;o.sc=.29;o.vis=false;o.door=0;o.done=t>=1.75}
 return o}
function xPose(c,t){const sp=dspec(c),B=[sp.xs+.8,sp.zh-sp.len+.25],D=[sp.xs+.3,B[1]],o={vis:true,walk:0,arm:0,door:1,sc:.65,y:0,done:false};
 if(t<.2){o.lx=SEAT[0];o.lz=SEAT[1];o.face=0;o.y=.9;o.sc=.29;o.vis=false}
 else if(t<.4){const k=ez((t-.2)/.2);o.lx=SEAT[0]+(D[0]-SEAT[0])*k;o.lz=SEAT[1]+(D[1]-SEAT[1])*k;o.face=PI/2*k;o.y=.9*(1-.3*k);o.sc=.29+.12*k;o.walk=2}
 else if(t<.65){const k=ez((t-.4)/.25);o.lx=D[0]+(B[0]-D[0])*k;o.lz=D[1];o.face=PI/2;o.y=.63*(1-k);o.sc=.41+.24*k;o.walk=3}
 else if(t<.9){const k=ez((t-.65)/.25);o.lx=B[0];o.lz=B[1];o.face=PI/2+aw(FACE_DOOR-PI/2)*k;o.arm=k}
 else if(t<1.2){const k=ez((t-.9)/.3);o.lx=B[0];o.lz=B[1];o.face=FACE_DOOR;o.arm=1-.4*k;o.door=0}
 else{o.lx=B[0];o.lz=B[1];o.face=FACE_DOOR;o.arm=.6*(1-ez((t-1.2)/.15));o.door=0;o.done=t>=1.35}
 return o}
function applyPose(g,c,o){const w=toWorld(c,o.lx,o.lz);g.visible=o.vis;g.position.set(w[0],H(w[0],w[1])+o.y,w[1]);g.rotation.y=c.h+o.face;g.scale.set(o.sc,o.sc*(g.userData.avatarHeight||1),o.sc);
 walk2(g,o.walk,T*3);if(o.arm>0){g.arms[1].rotation.x=-1.45*o.arm;g.arms[0].rotation.x=-.3*o.arm}}
const EA={t:0,mode:0};
function enterAnim(c){EA.mode=1;EA.t=0;EA.car=c;EA.S=toLocal(c,P.position.x,P.position.z);P.visible=true;c.hv=(c.hv||0)-.5}
function exitAnim(c){EA.mode=2;EA.t=0;EA.car=c}
function animUpd(dt){doorUpd(dt);if(!EA.mode)return;EA.t+=dt*ANIMK;const c=EA.car,o=EA.mode===1?ePose(c,EA.S,EA.t):xPose(c,EA.t);applyPose(P,c,o);setDoor(c,o.door);
 if((o.done&&(!c.door||c.door.ang<.08))||EA.t>3.5){const m=EA.mode;EA.mode=0;P.scale.set(.65,.65*(P.userData.avatarHeight||1),.65);P.visible=m===2;if(m===2){const w=toWorld(c,o.lx,o.lz);P.position.set(w[0],H(w[0],w[1]),w[1])}}}

// v25: per-page session key, lets a reconnecting socket take over its previous session on the server
// v25b: saved car data (upgrades / fuel / health) is keyed by stable car id in cityUp2 / cityFuel2 / cityHp2.
// The v24 keys (cityUp / cityFuel / cityHp, keyed by array index) are only READ once for migration; they are never modified or deleted.
const LEGACY_CAR_IDS=['c0','c1','c2','c3','c4','tk1','sd1','t0','t1','t2','t3','t4','p0','p1','p2','hx1'];   // v24 array order
function lsJSON(k){try{const v=JSON.parse(localStorage.getItem(k)||'null');return v&&typeof v==='object'&&!Array.isArray(v)?v:null}catch(e){return null}}
function loadCarStore(nk,ok){let o=lsJSON(nk);if(o)return o;o={};const old=lsJSON(ok);if(old)for(const k in old){const id=LEGACY_CAR_IDS[+k];if(id&&old[k]!==undefined&&old[k]!==null)o[id]=old[k]}
try{localStorage.setItem(nk,JSON.stringify(o))}catch(e){}return o}
const SAVED={up:loadCarStore('cityUp2','cityUp'),fuel:loadCarStore('cityFuel2','cityFuel'),hp:loadCarStore('cityHp2','cityHp')};
function applySaved(c){const id=c.cid;if(!id)return;const u=SAVED.up[id];if(u&&typeof u==='object'){c.tun=u;c.tun.own=c.tun.own||{}}if(typeof SAVED.fuel[id]==='number')c.fuel=SAVED.fuel[id];if(typeof SAVED.hp[id]==='number')c.hp=SAVED.hp[id]}
// saves merge into SAVED, so data of a car that is not loaded on this device (e.g. the Hilux model failed to load) is never wiped
function saveCars(){try{for(const c of cars){const id=c.cid;if(!id)continue;if(c.tun)SAVED.up[id]=c.tun;if(c.fuel!==undefined)SAVED.fuel[id]=c.fuel;if(c.hp!==undefined)SAVED.hp[id]=c.hp}
localStorage.setItem('cityUp2',JSON.stringify(SAVED.up));localStorage.setItem('cityFuel2',JSON.stringify(SAVED.fuel));localStorage.setItem('cityHp2',JSON.stringify(SAVED.hp))}catch(e){}}
const NETKEY=(Math.random().toString(36).slice(2,12)+Date.now().toString(36)+Math.random().toString(36).slice(2,8)).replace(/[^a-z0-9]/g,'');
const scene=new THREE.Scene();
const gc=document.createElement('canvas');gc.width=4;gc.height=256;
{const x=gc.getContext('2d'),g=x.createLinearGradient(0,0,0,256);g.addColorStop(0,'#2a6fd1');g.addColorStop(.45,'#8fc1f0');g.addColorStop(.7,'#cfe6fa');g.addColorStop(1,'#cfe6fa');x.fillStyle=g;x.fillRect(0,0,4,256)}
scene.background=new THREE.CanvasTexture(gc);
scene.fog=new THREE.Fog(0xcfe3f2,85,365);
const cam=new THREE.PerspectiveCamera(62,innerWidth/innerHeight,.1,520);
const ren=new THREE.WebGLRenderer({antialias:(()=>{try{return JSON.parse(localStorage.getItem('cityCfg')||'{}').aa!==0}catch(e){return false}})(),powerPreference:'high-performance'});
ren.setPixelRatio(Math.min(devicePixelRatio||1,1.25));ren.setSize(innerWidth,innerHeight);
ren.shadowMap.enabled=false;ren.toneMapping=THREE.ACESFilmicToneMapping;ren.toneMappingExposure=1.1;
document.body.appendChild(ren.domElement);
addEventListener('resize',()=>{cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix();ren.setSize(innerWidth,innerHeight)});
scene.add(new THREE.HemisphereLight(0xe8f2ff,0x5a6a50,.85));
const sun=new THREE.DirectionalLight(0xfff1dc,1.25);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);
const sc=sun.shadow.camera;sc.left=sc.bottom=-70;sc.right=sc.top=70;sc.far=320;scene.add(sun,sun.target);
const sunDir=new THREE.Vector3(.6,.75,.3).normalize();
const sunMesh=new THREE.Mesh(new THREE.SphereGeometry(22,24,16),new THREE.MeshBasicMaterial({color:0xfff0c0,fog:false}));scene.add(sunMesh);
const sm=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t)};
const H=(x,z)=>{const m=0;return m*(Math.sin(x*.02)*Math.cos(z*.025)*10+Math.sin(x*.06+z*.05)*3+(1-Math.abs(Math.sin(x*.035+z*.02+Math.sin(z*.01)*2)))*7+Math.sin(x*.15)*Math.cos(z*.13)*.5+6)};
// terrain
const gg=new THREE.PlaneGeometry(440,440,160,160);gg.rotateX(-PI/2);
const gp=gg.attributes.position;for(let i=0;i<gp.count;i++)gp.setY(i,H(gp.getX(i),gp.getZ(i)));gg.computeVertexNormals();{const cc=[];for(let i=0;i<gp.count;i++){const k=.82+Math.min(.3,gp.getY(i)*.02)+Math.sin(gp.getX(i)*.11)*Math.sin(gp.getZ(i)*.13)*.05;cc.push(.30*k,.55*k,.24*k)}gg.setAttribute('color',new THREE.Float32BufferAttribute(cc,3))}
const ground=new THREE.Mesh(gg,new THREE.MeshStandardMaterial({color:0xffffff,vertexColors:true,roughness:1}));ground.receiveShadow=true;scene.add(ground);
// roads
const rm=new THREE.MeshStandardMaterial({color:0x3a3a40,roughness:.9}),lm=new THREE.MeshBasicMaterial({color:0xf4e9c8});
for(const a of[0,1]){const r=new THREE.Mesh(new THREE.BoxGeometry(a?14:300,.1,a?300:14),rm);r.position.y=.06;r.receiveShadow=true;scene.add(r);
const l=new THREE.Mesh(new THREE.BoxGeometry(a?.3:300,.12,a?300:.3),lm);l.position.y=.08;scene.add(l)}
// Secondary streets connect the expanded blocks; their positions fall between building rows.
for(let k=-4;k<=4;k++){const v=k*27+13.5;for(const a of[0,1]){const rd=new THREE.Mesh(new THREE.BoxGeometry(a?4.4:270,.075,a?270:4.4),rm);rd.position.set(a?v:0,.045,a?0:v);rd.receiveShadow=true;scene.add(rd);const mark=new THREE.Mesh(new THREE.BoxGeometry(a?.12:270,.085,a?270:.12),lm);mark.position.set(a?v:.0,.09,a?.0:v);scene.add(mark)}}
// buildings: selected shops/houses have a real doorway and walkable interior.
const boxes=[],circs=[],PARKS=[],BRK=[],INTERIORS=[];
seedRS(24024);function wtex(tint){const c=document.createElement('canvas');c.width=64;c.height=128;const x=c.getContext('2d');x.fillStyle=tint;x.fillRect(0,0,64,128);
for(let i=0;i<8;i++)for(let j=0;j<16;j++){x.fillStyle=RS()<.35?'#ffd27a':'#26384d';x.fillRect(i*8+2,j*8+2,4,5)}
const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;return t}
const bt=['#e0c9a3','#cdb08a','#efe0c0'].map(wtex),BMAT=[],TREEMAT={};
seedRS(24024);
const enterAt=[[-4,-3],[-2,3],[1,-3],[3,2],[4,-1]];
function addBuildingWall(x,y,z,w,h,d,mat,collide=true){const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);m.position.set(x,y,z);m.castShadow=m.receiveShadow=true;scene.add(m);if(collide)boxes.push({x0:x-w/2,x1:x+w/2,z0:z-d/2,z1:z+d/2});return m}
for(let gx=-4;gx<=4;gx++)for(let gz=-4;gz<=4;gz++){
 if(!gx||!gz||(gx==-2&&gz==-1)||(gx==3&&gz==-1))continue;
 const enterable=enterAt.some(([a,b])=>a===gx&&b===gz);
 if(RS()<.25&&!enterable){PARKS.push([gx*27,gz*27]);continue}
 const w=14+RS()*8,d=14+RS()*8,h=(Math.abs(gx)<2&&Math.abs(gz)<2?40+RS()*50:12+RS()*34),x=gx*27+(RS()-.5)*6,z=gz*27+(RS()-.5)*6;
 const ti=(RS()*3)|0,t=bt[ti],bmt=new THREE.MeshStandardMaterial({map:t,emissive:0xffffff,emissiveMap:t,emissiveIntensity:.12,roughness:.7});BMAT.push({m:bmt,ti});
 if(enterable){
  const wt=.8,dw=2.8,front=z+d/2-wt/2,sideW=(w-dw)/2;
  addBuildingWall(x-w/2+wt/2,h/2,z,wt,h,d,bmt);
  addBuildingWall(x+w/2-wt/2,h/2,z,wt,h,d,bmt);
  addBuildingWall(x,h/2,z-d/2+wt/2,w-2*wt,h,wt,bmt);
  addBuildingWall(x-sideW/2-dw/2,h/2,front,sideW,h,wt,bmt);
  addBuildingWall(x+sideW/2+dw/2,h/2,front,sideW,h,wt,bmt);
  addBuildingWall(x, h-(h-3.3)/2,front,dw,h-3.3,wt,bmt,false);
  INTERIORS.push({x0:x-w/2+1,x1:x+w/2-1,z0:z-d/2+1,z1:z+d/2+1});
  const floor=new THREE.Mesh(new THREE.BoxGeometry(w-1.7,.12,d-1.7),M(0x8a7964,{roughness:.95}));floor.position.set(x,-.06,z);floor.receiveShadow=true;scene.add(floor);
  const insideLamp=new THREE.Mesh(new THREE.SphereGeometry(.22,8,6),new THREE.MeshBasicMaterial({color:0xffd88a}));insideLamp.position.set(x,h-.8,z);scene.add(insideLamp);
  const counter=new THREE.Mesh(new THREE.BoxGeometry(Math.min(3.4,w*.3),1.05,.8),M(0x68472f,{roughness:.8}));counter.position.set(x,h*.35,z-d*.24);scene.add(counter);
  const sign=new THREE.Mesh(new THREE.BoxGeometry(3.2,.7,.16),new THREE.MeshBasicMaterial({color:0x2a303a}));sign.position.set(x,h*.72,z+d/2+.09);scene.add(sign);
 }else{
  const bgeo=new THREE.BoxGeometry(w,h,d);const uv=bgeo.attributes.uv,rx=w/9,ry=h/14;for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*rx,uv.getY(i)*ry);
  const b=new THREE.Mesh(bgeo,bmt);b.position.set(x,h/2,z);b.castShadow=b.receiveShadow=true;scene.add(b);
  boxes.push({x0:x-w/2,x1:x+w/2,z0:z-d/2,z1:z+d/2});
 }
 const top=new THREE.Mesh(new THREE.BoxGeometry(w+1,1,d+1),new THREE.MeshStandardMaterial({color:0x8a6a48}));top.position.set(x,h+.5,z);scene.add(top);
 if(RS()<.55){const nz=new THREE.Mesh(new THREE.BoxGeometry(w+.3,.5,d+.3),new THREE.MeshBasicMaterial({color:[0xff3b6b,0x35e0ff,0xffc83b,0x7dff6a][(RS()*4)|0]}));nz.position.set(x,h*.35,z);scene.add(nz)}
 const ac=new THREE.Mesh(new THREE.BoxGeometry(3,1.6,3),M(0x777777));ac.position.set(x+(RS()-.5)*w*.4,h+1.8,z+(RS()-.5)*d*.4);ac.castShadow=true;scene.add(ac);
 {const pr=new THREE.Mesh(new THREE.BoxGeometry(w+.6,.9,d+.6),M(0x9a8466));pr.position.set(x,h+.45,z);scene.add(pr);if(!enterable){const sf=new THREE.Mesh(new THREE.BoxGeometry(w+.15,3.2,d+.15),M(0x2b2f36,{metalness:.4,roughness:.5}));sf.position.set(x,1.6,z);scene.add(sf)}if(RS()<.35){const h2=6+RS()*10,t2=new THREE.Mesh(new THREE.BoxGeometry(w*.6,h2,d*.6),M(0xd8c8a8));t2.position.set(x,h+h2/2+.9,z);t2.castShadow=true;scene.add(t2)}}
}
const hit=(x,z,r)=>boxes.some(b=>x>b.x0-r&&x<b.x1+r&&z>b.z0-r&&z<b.z1+r);
function push(p,r){let c=false;for(const b of boxes){const x=p.x,z=p.z;if(x>b.x0-r&&x<b.x1+r&&z>b.z0-r&&z<b.z1+r){
const o=[x-(b.x0-r),b.x1+r-x,z-(b.z0-r),b.z1+r-z],m=Math.min(...o),i=o.indexOf(m);
if(i==0)p.x=b.x0-r;else if(i==1)p.x=b.x1+r;else if(i==2)p.z=b.z0-r;else p.z=b.z1+r;c=true}}return c}
// scenery
{const sw=M(0xb9aa94,{roughness:.95}),pm=M(0x2b2b30),bm=new THREE.MeshBasicMaterial({color:0xfff0b8});
for(const a of[0,1])for(const s of[-1,1]){const w=new THREE.Mesh(new THREE.BoxGeometry(a?3.2:300,.2,a?300:3.2),sw);w.position.set(a?s*8.6:0,.1,a?0:s*8.6);w.receiveShadow=true;scene.add(w);
for(let i=-90;i<=90;i+=30){if(!i)continue;const l=new THREE.Group(),p=new THREE.Mesh(new THREE.CylinderGeometry(.1,.14,7,6),pm);p.position.y=3.5;const b=new THREE.Mesh(new THREE.SphereGeometry(.3,8,6),bm);b.position.set(-s*.8,6.9,0);const ar=new THREE.Mesh(new THREE.BoxGeometry(1,.12,.12),pm);ar.position.set(-s*.4,7,0);l.add(p,b,ar);l.position.set(a?s*8.6:i,0,a?i:s*8.6);l.rotation.y=a?0:PI/2;scene.add(l);{const co={x:a?s*8.6:i,z:a?i:s*8.6,r:.35};circs.push(co);BRK.push({id:'l'+BRK.length,kind:'lamp',g:l,c:co,bulb:b})}}}
const rg=new THREE.DodecahedronGeometry(1,0),rk=M(0x8a6f55,{roughness:1,flatShading:true}),cm=M(0x3f7d3a);
for(let i=0,n=0;n<0&&i<500;i++){const x=(R()-.5)*500,z=(R()-.5)*500;if(Math.hypot(x,z)<25||hit(x,z,4))continue;n++;const m=new THREE.Mesh(rg,rk),k=.6+R()*2.2;m.scale.set(k*1.3,k*.8,k);m.position.set(x,H(x,z)+k*.3,z);m.rotation.set(R()*3,R()*3,R()*3);m.castShadow=true;scene.add(m);circs.push({x,z,r:k*1.1})}
for(let i=0,n=0;n<0&&i<500;i++){const x=(R()-.5)*420,z=(R()-.5)*420;if(Math.abs(x)<12||Math.abs(z)<12||hit(x,z,4))continue;n++;const g=new THREE.Group(),h=2.5+R()*2,cy=(r,l,x,y,rz)=>{const m=new THREE.Mesh(new THREE.CylinderGeometry(r,r*1.1,l,8),cm);m.position.set(x,y,0);m.rotation.z=rz;m.castShadow=true;g.add(m)};cy(.3,h,0,h/2,0);for(const s of[-1,1]){cy(.17,1,s*.65,h*.5,PI/2);cy(.17,1.1,s*1.1,h*.5+.55,0)}g.position.set(x,H(x,z),z);g.rotation.y=R()*3;scene.add(g);circs.push({x,z,r:.8})}
for(let i=0;i<0;i++){const a=i/18*PI*2+R()*.2,r=400+R()*80,h=70+R()*90,m=new THREE.Mesh(new THREE.ConeGeometry(70+R()*60,h,5),M(0x9a6b55,{roughness:1,flatShading:true}));m.position.set(Math.cos(a)*r,h/2-12,Math.sin(a)*r);m.rotation.y=R()*3;scene.add(m)}}
// palm trees
const trk=new THREE.MeshStandardMaterial({color:0x7a5230}),lf=new THREE.MeshStandardMaterial({color:0x2f7a3a,side:THREE.DoubleSide});
const tg=new THREE.CylinderGeometry(.25,.4,7,8),lg=new THREE.ConeGeometry(.7,5,4);
for(let i=0,n=0;n<0&&i<600;i++){const x=(R()-.5)*380,z=(R()-.5)*380;if(Math.abs(x)<10||Math.abs(z)<10||hit(x,z,3))continue;n++;
const g=new THREE.Group(),s=.8+R()*.7;const t=new THREE.Mesh(tg,trk);t.position.y=3.5;t.rotation.z=(R()-.5)*.25;t.castShadow=true;g.add(t);
for(let k=0;k<6;k++){const l=new THREE.Mesh(lg,lf);const a=k/6*PI*2;l.position.set(Math.cos(a)*2,7,Math.sin(a)*2);l.rotation.set(Math.sin(a)*1.35,0,-Math.cos(a)*1.35);l.scale.set(1,1,.3);l.castShadow=true;g.add(l)}
g.scale.setScalar(s);g.position.set(x,H(x,z),z);scene.add(g);circs.push({x,z,r:.7*s})}
// characters
function M(c,o={}){return new THREE.MeshStandardMaterial(Object.assign({color:c,roughness:.8},o))}
function mkChar(col,cap,cape){const g=new THREE.Group(),bx=(w,h,d,m,x,y,z)=>{const q=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);q.position.set(x,y,z);q.castShadow=true;return q};
const sk=M(0xd9a47a),cl=M(col),pn=M(0x2a2f3a);g.add(bx(.72,1,.4,cl,0,1.55,0));
const hd=new THREE.Mesh(new THREE.SphereGeometry(.28,16,12),sk);hd.position.y=2.35;hd.castShadow=true;g.add(hd);
if(cap){g.add(bx(.64,.28,.64,M(0xffffff),0,2.5,0));const ag=new THREE.Mesh(new THREE.TorusGeometry(.27,.045,6,16),M(0x111111));ag.rotation.x=PI/2;ag.position.y=2.52;g.add(ag)}
if(cape)g.add(bx(.74,1.2,.06,M(0xb3121f,{emissive:0x330005}),0,1.5,-.26));
g.legs=[-1,1].map(s=>{const p=new THREE.Group();p.position.set(s*.2,1.05,0);p.add(bx(.3,1,.32,pn,0,-.5,0));g.add(p);return p});
g.arms=[-1,1].map(s=>{const p=new THREE.Group();p.position.set(s*.48,1.95,0);p.add(bx(.2,.9,.24,cl,0,-.45,0));g.add(p);return p});return g}
const walk=(c,mv,t)=>{const s=mv?Math.sin(t*9)*.7:0;c.legs[0].rotation.x=s;c.legs[1].rotation.x=-s;c.arms[0].rotation.x=-s;c.arms[1].rotation.x=s};
function mkChar(col,cap,cape,pl){const g=new THREE.Group(),bx=(w,h,d,m,x,y,z)=>{const q=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);q.position.set(x,y,z);q.castShadow=true;g.add(q);return q},sp=(r,m,x,y,z)=>{const q=new THREE.Mesh(new THREE.SphereGeometry(r,12,10),m);q.position.set(x,y,z);q.castShadow=true;g.add(q);return q};
const sk=M(0xd9a47a),bk=M(0x111111),wh=M(0xffffff),bm=cap?(pl?M(0xf4f1e8):M(new THREE.Color(col).lerp(new THREE.Color(0xf2efe6),.7))):M(col);
if(cap){const r=new THREE.Mesh(new THREE.CylinderGeometry(.36,.5,1.75,14),bm);r.position.y=1.12;r.castShadow=true;g.add(r);bx(.78,.32,.46,bm,0,1.88,0)}else bx(.72,.95,.4,bm,0,1.55,0);
if(pl)bx(.8,.1,.5,M(0xe8b020,{metalness:.8,roughness:.3}),0,1.45,0);
sp(.28,sk,0,2.35,0);sp(.04,bk,-.1,2.38,.25);sp(.04,bk,.1,2.38,.25);if(pl)bx(.54,.1,.08,bk,0,2.4,.27);if(pl||R()<.5)bx(.3,.16,.1,bk,0,2.2,.24);
if(cap){bx(.66,.14,.66,wh,0,2.6,0);bx(.7,.55,.14,wh,0,2.38,-.3);bx(.1,.45,.5,wh,-.34,2.4,-.05);bx(.1,.45,.5,wh,.34,2.4,-.05);const ag=new THREE.Mesh(new THREE.TorusGeometry(.3,.045,6,16),bk);ag.rotation.x=PI/2;ag.position.y=2.55;g.add(ag)}else{sp(.3,M(0x2a1a10),0,2.45,-.03).scale.y=.6}
if(cape)bx(.74,1.3,.06,M(0xb3121f,{emissive:0x330005}),0,1.55,-.27);
const lm=cap?M(0xdddddd):M(0x2a2f3a);
g.legs=[-1,1].map(s=>{const p=new THREE.Group();p.position.set(s*.2,1,0);const l=new THREE.Mesh(new THREE.BoxGeometry(.3,1,.32),lm);l.position.y=-.5;l.castShadow=true;const sh=new THREE.Mesh(new THREE.BoxGeometry(.32,.16,.5),bk);sh.position.set(0,-.94,.08);p.add(l,sh);g.add(p);return p});
g.arms=[-1,1].map(s=>{const p=new THREE.Group();p.position.set(s*.48,1.95,0);const a=new THREE.Mesh(new THREE.BoxGeometry(.2,.8,.24),bm);a.position.y=-.4;a.castShadow=true;const h=new THREE.Mesh(new THREE.SphereGeometry(.11,8,6),sk);h.position.y=-.88;p.add(a,h);g.add(p);return p});return g}
const BTX={};function btx(t){if(BTX[t])return BTX[t];const c=document.createElement('canvas');c.width=256;c.height=96;const x=c.getContext('2d');x.fillStyle='rgba(255,255,255,.93)';x.beginPath();x.rect(8,6,240,66);x.fill();x.fillStyle='#222';x.font='bold 40px system-ui,Tahoma,sans-serif';x.textAlign='center';x.textBaseline='middle';x.fillText(t,128,40);return BTX[t]=new THREE.CanvasTexture(c)}
function mkBub(c){const s=new THREE.Sprite(new THREE.SpriteMaterial({map:btx('هلا!'),depthTest:false,fog:false}));s.scale.set(2.4,.9,1);s.position.y=3.4;s.visible=false;s.renderOrder=9;c.add(s);return t=>{if(t){if(s.userData.t!==t){s.material.map=btx(t);s.userData.t=t}s.visible=true}else s.visible=false}}
const P=mkChar(0x1f6f8b,true,true,1);P.position.set(8,0,12);scene.add(P);
const npcs=[];for(let i=0;i<26;i++){const c=mkChar(new THREE.Color().setHSL(R(),.5,.5),R()<.7);let x,z;do{x=(R()-.5)*170;z=(R()-.5)*170}while(hit(x,z,2));
c.position.set(x,0,z);c.t=[x,z];c.ph=R()*9;c.hit=0;c.personScale=.61+R()*.09;c.fy=c.vy=c.vx=c.vz=0;c.rotation.order='YXZ';c.bub=mkBub(c);scene.add(c);npcs.push(c)}
const ENV=(()=>{const c=document.createElement('canvas');c.width=256;c.height=128;const x=c.getContext('2d'),g=x.createLinearGradient(0,0,0,128);g.addColorStop(0,'#4a7bc8');g.addColorStop(.45,'#a8d0f0');g.addColorStop(.5,'#dcecf8');g.addColorStop(.52,'#5f8a50');g.addColorStop(1,'#3a5a30');x.fillStyle=g;x.fillRect(0,0,256,128);x.fillStyle='#fff6d8';x.beginPath();x.arc(190,38,14,0,6.3);x.fill();const t=new THREE.CanvasTexture(c);t.mapping=THREE.EquirectangularReflectionMapping;const pg=new THREE.PMREMGenerator(ren),e=pg.fromEquirectangular(t).texture;pg.dispose();return e})();
// cars
function mkCar(col){const g=new THREE.Group(),m=M(col,{metalness:.7,roughness:.25});
const b=new THREE.Mesh(new THREE.BoxGeometry(2.2,.8,4.6),m);b.position.y=.8;b.castShadow=true;g.add(b);
const c=new THREE.Mesh(new THREE.BoxGeometry(1.9,.7,2.2),M(0x1b2a3a,{metalness:.9,roughness:.1}));c.position.set(0,1.5,-.2);c.castShadow=true;g.add(c);
const wg=new THREE.CylinderGeometry(.45,.45,.35,14),wm=M(0x111111);
for(const sx of[-1,1])for(const sz of[-1,1]){const w=new THREE.Mesh(wg,wm);w.rotation.z=PI/2;w.position.set(sx*1.1,.45,sz*1.5);g.add(w)}
for(const sx of[-1,1]){const h=new THREE.Mesh(new THREE.BoxGeometry(.5,.2,.1),M(0xffffcc,{emissive:0xffee99,emissiveIntensity:1.2}));h.position.set(sx*.7,.9,2.3);g.add(h);
const t=new THREE.Mesh(new THREE.BoxGeometry(.5,.2,.1),M(0xff2020,{emissive:0xff0000}));t.position.set(sx*.7,.9,-2.3);g.add(t)}
return g}
const cars=[[0xc81e1e,12,-30],[0xf2f2f2,-12,45],[0x1e5ac8,40,6],[0xe8b020,-45,-6],[0x222222,-8,-80]].map(([c,x,z],i)=>{const g=mkCar(c);g.position.set(x,0,z);g.h=i%2?PI/2:0;g.s=0;g.rotation.order='YXZ';g.pt=g.rl=0;g.rotation.y=g.h;scene.add(g);regCar(g,'c'+i);return g});
// Ambient traffic: persistent local vehicles that follow the two main streets, yield to obstacles and avoid the player.
const traffic=[];for(let i=0;i<4;i++){const g=mkCar([0x3b6ca8,0xc9c9c9,0x8d3434,0x3f474b][i]);g.route=i<2?0:1;g.lane=(i%2===0?-2.6:2.6);g.position.set(g.route===0?g.lane:(i===2?-155:155),0,g.route===0?(i===0?-155:155):g.lane);g.h=g.route===0?(i===0?0:PI):(i===2?PI/2:-PI/2);g.rotation.order="YXZ";g.rotation.y=g.h;g.s=0;g.aiTraffic=1;g.dir=1;g.speed=8+(i%2)*1.2;g.wait=0;scene.add(g);traffic.push(g)}
function trafficUpd(dt){for(const t of traffic){const axis=t.route===0?"z":"x",v=axis==="z"?t.position.z:t.position.x,limit=155;if(Math.abs(v)>=limit-1)t.dir*=-1;const dir=t.dir,nx=t.position.x+(axis==="x"?dir*t.speed*dt:0),nz=t.position.z+(axis==="z"?dir*t.speed*dt:0);let blocked=false;
for(const b of boxes){if(nx>b.x0-1.25&&nx<b.x1+1.25&&nz>b.z0-2.35&&nz<b.z1+2.35){blocked=true;break}}
if(blocked){t.s=0;t.wait=Math.min(1,(t.wait||0)+dt)}else{t.wait=0;t.position.x=nx;t.position.z=nz;t.s=t.speed*dir;t.h=axis==="z"?(dir>0?0:PI):(dir>0?PI/2:-PI/2)}
t.position.y=H(t.position.x,t.position.z);t.rotation.y=t.h}}

// input
const keys={};let car=null,camYaw=0,camPitch=.35,did=null,lx,ly;const joy={x:0,y:0};
let gpActive=false,gpPrev=[],gpLookX=0,gpLookY=0,gpLast=0;
function pollGamepad(dt){
 const list=navigator.getGamepads?navigator.getGamepads():[],gp=[...list].find(x=>x&&x.connected);
 const was=gpActive;gpActive=!!gp;document.body.classList.toggle('gamepad',gpActive);
 if(gpActive){
  const dz=v=>Math.abs(v)<.16?0:v;
  const ax=gp.axes||[],bt=gp.buttons||[];
  const down=i=>!!(bt[i]&&(bt[i].pressed||bt[i].value>.55));
  const edge=i=>down(i)&&!gpPrev[i];
  const sx=dz(ax[0]||0),sy=dz(ax[1]||0);
  for(const k of ['KeyA','KeyD','KeyW','KeyS'])keys[k]=0;
  if(car){joy.x=-sx;joy.y=(bt[7]?.value||0)-(bt[6]?.value||0)}
  else{joy.x=sx;joy.y=-sy}
  gpLookX=dz(ax[2]||0);gpLookY=dz(ax[3]||0);
  if(edge(0))toggle();                         // X: enter / exit
  if(edge(2))horn();                           // Square: horn
  dbtn=down(1);                               // Circle: hold handbrake
  if(edge(3)&&car)toggleIgn();                 // Triangle: engine
  if(edge(4)&&car)shift(-1);                   // L1: downshift
  if(edge(5)&&car)shift(1);                    // R1: upshift
  if(edge(9)&&car)setMode();                   // Options: auto/manual
  if(edge(12))setSport();                      // D-pad up: sport
  if(edge(13)&&car&&!car.tk)setRevMode();               // D-pad down: limiter
  if(edge(8))talk();                           // Share: chat
  if(edge(11)&&car)towAction();                // R3: tow action
  gpPrev=bt.map(b=>!!(b&&(b.pressed||b.value>.55)));
 }else{
  if(was){for(const k of ['KeyA','KeyD','KeyW','KeyS'])keys[k]=0;joy.x=joy.y=0;dbtn=false;gpPrev=[]}
 }
}
addEventListener('gamepadconnected',()=>{gpActive=true;document.body.classList.add('gamepad');toast('🎮 تم توصيل يد التحكم',2.5);setTimeout(()=>{const h=document.getElementById('hint');if(h)h.style.display='none'},6500)});
addEventListener('gamepaddisconnected',()=>{gpActive=false;document.body.classList.remove('gamepad');toast('تم فصل يد التحكم',2)});

addEventListener('keydown',e=>{keys[e.code]=1;if(e.code=='KeyE')toggle();if(e.code=='KeyF')talk();if(e.code=='KeyO')toggleHood();if(car){if(e.code=='ArrowUp'){e.preventDefault();shift(1)}if(e.code=='ArrowDown'){e.preventDefault();shift(-1)}if(e.code=='KeyM')setMode();if(e.code=='KeyC')setSport();if(e.code=='KeyH')horn();if(e.code=='KeyR'&&!e.repeat)towAction()}});addEventListener('keyup',e=>{keys[e.code]=0;if(e.code=='KeyH')hornStop()});
const cv=ren.domElement;
cv.addEventListener('pointerdown',e=>{did=e.pointerId;lx=e.clientX;ly=e.clientY;cv.setPointerCapture(did)});
cv.addEventListener('pointermove',e=>{if(e.pointerId==did){camYaw-=(e.clientX-lx)*.005;camPitch=Math.max(.05,Math.min(1.1,camPitch+(e.clientY-ly)*.004));lx=e.clientX;ly=e.clientY}});
const dend=e=>{if(e.pointerId==did)did=null};cv.addEventListener('pointerup',dend);cv.addEventListener('pointercancel',dend);
const jz=document.getElementById('jz'),kn=document.getElementById('kn');let jid=null,jc;
const jm=e=>{let dx=e.clientX-jc[0],dy=e.clientY-jc[1];const l=Math.hypot(dx,dy),m=45;if(l>m){dx*=m/l;dy*=m/l}joy.x=dx/m;joy.y=-dy/m;kn.style.transform=`translate(${dx}px,${dy}px)`};
jz.addEventListener('pointerdown',e=>{jid=e.pointerId;jz.setPointerCapture(jid);const r=jz.getBoundingClientRect();jc=[r.left+65,r.top+65];jm(e)});
jz.addEventListener('pointermove',e=>{if(e.pointerId==jid)jm(e)});
const jup=e=>{if(e.pointerId==jid){jid=null;joy.x=joy.y=0;kn.style.transform=''}};jz.addEventListener('pointerup',jup);jz.addEventListener('pointercancel',jup);
const act=document.getElementById('act'),sp=document.getElementById('sp');
const nearest=()=>{let b=null,bd=6;for(const c of cars){if((c.rm&&T-c.rm<1.5)||c.nogo||c.own||(c.denyT&&T-c.denyT<2))continue;const d=c.position.distanceTo(P.position);if(d<bd){bd=d;b=c}}return b};
function toggle(){if(car){if(car.towedCar||car.towBusy)towDropNow(car);if(car.igBusy)cancelEngineStart(car);if(car.ign){car.ign=0;stopEngineSound(car)}E.hold=1;P.visible=false;car.s=0;car.ap=0;exitAnim(car);car=null;riding=null;document.body.classList.remove('riding');dash.style.display=gb.style.display='none';engOff();setIn(0)}
else{const c=riding?null:nearest();if(c){car=c;P.visible=true;c.ap=0;c.g=0;c.rpm=c.ign?900:0;c.bo=0;initAudio();if(c.ign&&c.fuel!==0)startEng(c);else E.hold=1;dash.style.display='block';gb.style.display='flex';setIn(1);enterAnim(c)}}}
act.addEventListener('pointerdown',e=>{e.preventDefault();toggle()});
// drivetrain + audio + fx
const GM=[0,13,24,36,49,62,76],dash=document.getElementById('dash'),gb=document.getElementById('gb'),gr=document.getElementById('gr'),kmh=document.getElementById('kmh'),rb=document.querySelector('#rpmb i'),bb=document.querySelector('#bst i'),gmb=document.getElementById('gm');
let hits=0,hornT=0,drift=false,dbtn=false,sport=false,manual=false,AC,mg,nb,eo,tw,tbg,lp,eg,lfo,pop=0,thPrev=0,shiftT=0,di=0,dacc=0;
function shift(d){if(!car)return;const n=car.g+d;if(n>=-1&&n<=6){car.g=n;shiftT=(n>0?.18:.25)*(1-.22*(car.tun?car.tun.trans:0));car.hv=(car.hv||0)-.8;car.pv=(car.pv||0)-.15;if(sport&&car.rpm>2500&&thNow<.35)crack(2)}}
function setMode(){manual=!manual;gmb.textContent=manual?'يدوي':'أوتو'}
document.getElementById('gu').addEventListener('pointerdown',e=>{e.preventDefault();shift(1)});
document.getElementById('gd').addEventListener('pointerdown',e=>{e.preventDefault();shift(-1)});
gmb.addEventListener('pointerdown',e=>{e.preventDefault();setMode()});
function initAudio(){if(AC){AC.resume();return}AC=new(window.AudioContext||window.webkitAudioContext)();
mg=AC.createGain();mg.gain.value=.55;mg.connect(AC.destination);
nb=AC.createBuffer(1,AC.sampleRate,AC.sampleRate);{const d=nb.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=R()*2-1}
const ws=AC.createWaveShaper(),cr=new Float32Array(512);for(let i=0;i<512;i++)cr[i]=Math.tanh((i/256-1)*3.5);ws.curve=cr;
lp=AC.createBiquadFilter();lp.type='lowpass';lp.frequency.value=1500;eg=AC.createGain();eg.gain.value=0;
eo=[['sawtooth',1,.5],['sawtooth',.5,.55],['square',2,.18]].map(([t,r,v])=>{const o=AC.createOscillator(),g=AC.createGain();o.type=t;g.gain.value=v;o.connect(g);g.connect(ws);o.start();o.r=r;return o});
ws.connect(lp);lp.connect(eg);eg.connect(mg);
lfo=AC.createOscillator();const lq=AC.createGain();lq.gain.value=.09;lfo.connect(lq);lq.connect(eg.gain);lfo.start();
tw=AC.createOscillator();tbg=AC.createGain();tbg.gain.value=0;tw.connect(tbg);tbg.connect(mg);tw.start()}
function snd(c,th){if(!AC)return;const t=AC.currentTime;
eo.forEach(o=>o.frequency.setTargetAtTime(c.rpm/15*o.r*(o.r==.5?1.008:1),t,.04));
lfo.frequency.setTargetAtTime(c.rpm/30,t,.05);lp.frequency.setTargetAtTime(600+c.rpm*.32+th*1100,t,.06);
eg.gain.setTargetAtTime(.22+th*.3,t,.06);tw.frequency.setTargetAtTime(1500+c.bo*5000,t,.05);tbg.gain.setTargetAtTime(c.bo*.045*(c.rpm/7000),t,.08)}
function engOff(){fl.forEach(m=>m.visible=false);if(!AC)return;const t=AC.currentTime;eg.gain.setTargetAtTime(0,t,.1);tbg.gain.setTargetAtTime(0,t,.1)}
function burst(ty,fr,q,v,du){const s=AC.createBufferSource(),f=AC.createBiquadFilter(),g=AC.createGain(),t=AC.currentTime;s.buffer=nb;f.type=ty;f.frequency.value=fr;f.Q.value=q;g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.001,t+du);s.connect(f);f.connect(g);g.connect(mg);s.start(t,R()*.4,du)}
function crack(n){pop=.25;if(!AC)return;for(let i=0;i<n;i++)setTimeout(()=>{if(car){burst('bandpass',350+R()*700,2.5,.7,.07);pop=.12}},i*(50+R()*110))}
function driveOld(dt,th){const c=car,g=c.g,gmx=GM[g],sp=Math.abs(c.s),st=(keys.KeyA?1:0)-(keys.KeyD?1:0)-joy.x;
if(!manual&&shiftT<=0){if(c.rpm>6600&&g<6)shift(1);else if(c.rpm<2300&&g>1)shift(-1)}
shiftT=Math.max(0,shiftT-dt);let a=0;
if(th>.05){if(c.s<-.5)a=45*th;else if(shiftT<=0&&sp<gmx)a=th*(18-g*2.2)*Math.min(1,Math.max(.25,c.rpm/3200))}
else if(th<-.05){if(c.s>.5)a=45*th;else if(c.s>-14)a=14*th}
else a-=Math.sign(c.s)*2.2;
a-=c.s*.02+Math.sign(c.s)*c.s*c.s*.0004;c.s+=a*dt;
if(c.s>gmx*1.02)c.s-=(c.s-gmx)*dt*1.5;
if(Math.abs(th)<.05&&Math.abs(c.s)<.3)c.s=0;
const rt=Math.max(900+Math.max(th,0)*1500,900+Math.min(1.15,sp/gmx)*6600);
c.rpm+=(rt-c.rpm)*Math.min(1,dt*(shiftT>0?3:9));
if(c.rpm>7300&&th>.05)c.rpm=7000+R()*400;
c.bo+=((th>.05?Math.min(1,c.rpm/5500):0)-c.bo)*Math.min(1,dt*(th>.05?1.4:5));
if(thPrev>.6&&th<.2&&c.rpm>3500){crack(3+(R()*3|0));if(c.bo>.4&&AC)burst('highpass',2800,.7,.4,.4)}thPrev=th;
c.pt+=(Math.max(-.05,Math.min(.05,a*.003))-c.pt)*Math.min(1,dt*6);
c.rl+=(st*Math.min(1,sp/30)*.06-c.rl)*Math.min(1,dt*6);
snd(c,Math.max(th,0))}
const fm=new THREE.MeshBasicMaterial({color:0xff9a2a}),fl=[0,1].map(()=>{const m=new THREE.Mesh(new THREE.ConeGeometry(.18,1.2,6),fm);m.visible=false;scene.add(m);return m});
const dust=[...Array(36)].map(()=>{const m=new THREE.Mesh(new THREE.SphereGeometry(.6,6,5),new THREE.MeshBasicMaterial({color:0xe9cf9f,transparent:true,opacity:0,depthWrite:false}));m.life=0;scene.add(m);return m});
const UPV=new THREE.Vector3(0,1,0),dv=new THREE.Vector3(),pv=new THREE.Vector3();
function fx(dt){const c=car;pop=Math.max(0,pop-dt);dv.set(-Math.sin(c.h),0,-Math.cos(c.h));
fl.forEach((m,i)=>{m.visible=pop>0;if(pop>0){m.position.copy(c.localToWorld(pv.set(i?.7:-.7,.55,-2.4))).addScaledVector(dv,.6);m.quaternion.setFromUnitVectors(UPV,dv);m.scale.setScalar(.5+R()*.9)}});
dacc+=dt*(Math.abs(c.s)>4?25:0);while(dacc>1){dacc--;const d=dust[di++%36];d.position.set(c.position.x+(R()-.5)*2.4+dv.x*2.4,c.position.y+.4,c.position.z+(R()-.5)*2.4+dv.z*2.4);d.life=1;d.scale.setScalar(.6)}}
function dustUpd(dt){for(const d of dust){if(d.life>0){d.life-=dt*.9;d.position.y+=dt*1.2;d.scale.addScalar(dt*2.5);d.material.opacity=Math.max(0,d.life)*.4}else d.material.opacity=0}}
function dashUpd(){const c=car,s=Math.abs(c.s),temp=Math.round(c.tempC||20);gr.textContent=sgl.textContent=c.g<0?'R':c.g==0?'N':c.g;gr.style.color=sport?'#ff4d4d':'#ffb347';kmh.textContent=Math.round(s*3.6)+' كم/س · '+Math.round(c.rpm/100)*100+' rpm';rb.style.width=Math.min(100,(c.rpm-900)/6600*100)+'%';bb.style.width=c.bo*100+'%';tempI.style.width=Math.max(0,Math.min(100,(temp-20)/110*100))+'%';tempI.style.background=temp>110?'#ff3b30':temp>95?'#ffd24a':'#4fd16b';tempT.textContent='🌡️ '+temp+'°C'+(temp>110?' ⚠':'')}
// v3: gearbox R/N/1-6, sport, horn, npc, car model
const gsb=document.getElementById('gs');
let revMode=0;const revNames=['إيقاف','كلاسيك','سريع','متقطع'];
const revBtn=document.getElementById('rev');
function setRevMode(){if(car&&car.tk)return;revMode=(revMode+1)%4;if(revBtn)revBtn.textContent='قاطع: '+revNames[revMode];if(revBtn)revBtn.classList.toggle('on',revMode!==0);}
if(revBtn)revBtn.addEventListener('pointerdown',e=>{e.preventDefault();setRevMode()});
function setSport(){sport=!sport;gsb.textContent=sport?'سبورت ✓':'سبورت';cv.style.filter=sport?'contrast(1.15) saturate(1.3)':''}
gsb.addEventListener('pointerdown',e=>{e.preventDefault();setSport()});
document.getElementById('hn').addEventListener('pointerdown',e=>{e.preventDefault();horn()});
function horn(){hornT=1.5;if(!AC)return;const t=AC.currentTime,g=AC.createGain();g.gain.setValueAtTime(.25,t);g.gain.setValueAtTime(.25,t+.45);g.gain.exponentialRampToValueAtTime(.001,t+.55);g.connect(mg);[415,523].forEach(f=>{const o=AC.createOscillator();o.type='square';o.frequency.value=f;o.connect(g);o.start(t);o.stop(t+.6)})}
function drive(dt,th0){const c=car,U=c.tun||UP0;if(c.towBusy)th0=0;const powered=!!c.ign&&!c.wreck,th=powered?(ignStep(c,dt,th0)?th0:Math.min(th0,0)):Math.min(th0,0),thr=Math.max(th,0),brk=Math.max(-th,0),st=(keys.KeyA?1:0)-(keys.KeyD?1:0)-joy.x,pw=(sport?1:.74)*(c.tk?.82:1)*(1+.20*(U.eng||0)+.18*(U.trb||0)+.07*(U.flt||0)+.20*(U.ecu||0)+.09*(U.ic||0)+.16*(U.inj||0)+.06*(U.trans||0))*(c.hp===undefined?1:(.55+.45*c.hp/100))*(c.tempC>110?Math.max(.55,1-(c.tempC-110)*.018):1);
if(!manual&&powered){if(c.g<=0){if(thr>.05&&c.s>-.5)c.g=1;else if(brk>.05&&c.s<.5)c.g=-1}else if(brk>.05&&c.s<.5&&shiftT<=0)c.g=-1}
const g=c.g,baseTop=c.tk?24:(c.hx?42:Infinity),gmx=g<0?(c.tk?8:(c.hx?12:14)):Math.min(baseTop,GM[g]*(1+.065*(U.eng||0)+.04*(U.trb||0)+.025*(U.ecu||0))),sp=Math.abs(c.s);
if(!manual&&g>0&&shiftT<=0){if(!revMode&&c.rpm>(sport?7000:6300)&&g<6)shift(1);else if(c.rpm<(sport?3300:2300)&&g>1)shift(-1)}
shiftT=Math.max(0,shiftT-dt);
const rev=powered&&g<0&&!manual,thrust=powered?(rev?brk:thr):0,braking=powered?(rev?thr:brk):brk;let a=0;
if(g>=1){if(thrust>.05&&shiftT<=0&&sp<gmx&&c.s>=-.5)a=thrust*(18-g*2.2*(1-.18*U.trans))*pw*Math.min(1,Math.max(.25,c.rpm/3200))}
else if(g==-1&&thrust>.05&&c.s>-14)a=-thrust*10*pw;
if(braking>.05)a-=Math.sign(c.s)*34*braking;
if(c.revActive&&c.revCut&&a>0)a*=.08;
if(thrust<.05&&braking<.05)a-=Math.sign(c.s)*1.5;
a-=c.s*.02+Math.sign(c.s)*c.s*c.s*.0004;c.s+=a*dt;
if(g>0&&c.s>gmx*1.02)c.s-=(c.s-gmx)*dt*1.5;
if(thrust<.05&&Math.abs(c.s)<.3)c.s=0;
const rt=!powered?900:g==0?900+thr*6000:Math.max(900+thrust*2600,900+Math.min(1.15,sp/gmx)*6600);
c.rpm+=(rt-c.rpm)*Math.min(1,dt*(shiftT>0?3:9)*(1+.2*U.flt));
if(c.rpm>7300&&thrust>.05)c.rpm=7000+R()*400;
// Rev limiter: selectable ignition-cut patterns, with a soft torque interruption.
if(revMode&&c.ign&&g>0&&thrust>.12&&c.rpm>=6600){const now=performance.now(),hz=revMode===1?6.2:revMode===2?14:3.4,duty=revMode===1?.5:revMode===2?.68:.28,phase=((now*hz/1000)%1);c.revActive=1;c.revPulse=phase<duty?1:0;c.revCut=c.revPulse?0:1;c.rpm=Math.min(6900,Math.max(6500,c.rpm));if(c.revCut)c.s*=Math.max(0,1-dt*1.8)}else{c.revActive=0;c.revCut=0;c.revPulse=1}
c.bo+=((thrust>.05?Math.min(1,c.rpm/5500):0)-c.bo)*Math.min(1,dt*(thrust>.05?1.4:5));
if(thPrev>.6&&thrust<.2&&c.rpm>3500){crack((sport?4:3)+(R()*3|0));if(c.bo>.4&&AC)burst('highpass',2800,.7,.4,.4)}thPrev=thrust;
c.pt+=(Math.max(-.05,Math.min(.05,a*.003))-c.pt)*Math.min(1,dt*6);c.rl+=(st*Math.min(1,sp/30)*.06-c.rl)*Math.min(1,dt*6);
{const S=Math.sin(c.h),C=Math.cos(c.h),K=(sport?85:52)*(c.tk?.75:1),Dm=sport?7.5:5.2,x=c.position.x,z=c.position.z;
c.pp=c.pp||0;c.pv=c.pv||0;c.rr=c.rr||0;c.rv=c.rv||0;c.hy=c.hy||0;c.hv=c.hv||0;
const Lw=c.tk?1.75:1.5,ht=(G(x+S*Lw,z+C*Lw)+G(x-S*Lw,z-C*Lw))/2-H(x,z),gp=Math.atan((G(x+S*Lw,z+C*Lw)-G(x-S*Lw,z-C*Lw))/(Lw*2)),gr=Math.atan((H(x+C*1.1,z-S*1.1)-H(x-C*1.1,z+S*1.1))/2.2);
const tp=Math.max(-.1,Math.min(.1,a*.0048))+gp+(c.air>0?Math.max(-.15,Math.min(.15,c.vz2*.02)):0),tr=st*Math.min(1,sp/30)*(sport?.07:.1)*(c.tk?1.5:1)+gr;
c.pv+=(K*(tp-c.pp)-Dm*c.pv)*dt;c.pp+=c.pv*dt;c.rv+=(K*(tr-c.rr)-Dm*c.rv)*dt;c.rr+=c.rv*dt;
if(sp>3&&Math.abs(x)>9&&Math.abs(z)>9)c.hv+=(R()-.5)*Math.min(sp,40)*.9*dt;
c.hv+=(K*1.2*(Math.max(-.3,Math.min(.3,ht))-c.hy)-Dm*c.hv)*dt;c.hy=Math.max(-.3,Math.min(.3,c.hy+c.hv*dt));
c.pt=c.pp;c.rl=c.rr;thNow=thrust;if(c.tlm)c.tlm.emissiveIntensity=braking>.05?3:1.2;slipFx(c,dt,sp,st);shEl.style.display=manual?'flex':'none';
if(thrust<.1&&c.rpm>3200&&sp>5&&R()<dt*(sport?7:3)*(U.exh===2?2:1))crack(1);
for(const w of c.wh){const wx=w.p.position.x,wz=w.p.position.z;{const y0=w.y0||.45,gx=c.position.x+wx*C+wz*S,gz=c.position.z-wx*S+wz*C,gw=Math.max(G(gx,gz),G(gx+S*.45,gz+C*.45),G(gx-S*.45,gz-C*.45));w.p.position.y=Math.max(y0-.22,Math.min(y0+.28,gw+(w.r||.47)-c.position.y-(wz*c.pp+wx*c.rr)))}w.s.rotation.x+=c.s*dt/(w.r||.47);if(w.f)w.p.rotation.y=st*.4}}
snd(c,thrust)}
function mkCar(col){const g=new THREE.Group(),paint=M(col,{metalness:.5,roughness:.3}),glass=M(0x0d1620,{metalness:.9,roughness:.05}),blk=M(0x111111,{roughness:.6});
const ext=(pts,w,mat,bv)=>{const s=new THREE.Shape();pts.forEach(([x,y],i)=>i?s.lineTo(x,y):s.moveTo(x,y));const geo=new THREE.ExtrudeGeometry(s,{depth:w,bevelEnabled:true,bevelThickness:bv,bevelSize:bv,bevelSegments:2});geo.translate(0,0,-w/2);geo.rotateY(-PI/2);const m=new THREE.Mesh(geo,mat);m.castShadow=true;g.add(m)};
const bx=(w,h,d,m,x,y,z)=>{const q=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);q.position.set(x,y,z);q.castShadow=true;g.add(q)};
ext([[-2.3,.4],[-2.3,.95],[-1.5,1.05],[1,1.05],[2.3,.75],[2.3,.4]],1.8,paint,.12);ext([[-1.25,1.05],[-.65,1.55],[.45,1.55],[1.1,1.05]],1.5,glass,.06);
bx(1.5,.06,1,paint,0,1.6,-.1);bx(1.7,.08,.5,blk,0,1.32,-2.15);for(const s of[-1,1]){bx(.08,.3,.1,blk,s*.6,1.15,-2.1);bx(.2,.12,.1,paint,s*1.05,1.15,.7);
bx(.5,.14,.08,M(0xffffcc,{emissive:0xffee99,emissiveIntensity:1.3}),s*.7,.85,2.43);const p=new THREE.Mesh(new THREE.CylinderGeometry(.1,.1,.3,8),M(0x999999,{metalness:1,roughness:.3}));p.rotation.x=PI/2;p.position.set(s*.7,.5,-2.4);g.add(p)}
bx(1.9,.06,.4,blk,0,.32,2.35);bx(1.5,.1,.05,M(0xff2020,{emissive:0xff0000,emissiveIntensity:1.2}),0,.9,-2.44);
g.wh=[];const rm2=M(0xc8ccd2,{metalness:1,roughness:.25});for(const sx of[-1,1])for(const sz of[-1,1]){const p=new THREE.Group(),s=new THREE.Group();p.position.set(sx*1.02,.45,sz*1.45);const t=new THREE.Mesh(new THREE.CylinderGeometry(.47,.47,.34,18),blk),r=new THREE.Mesh(new THREE.CylinderGeometry(.3,.3,.36,10),rm2);t.rotation.z=r.rotation.z=PI/2;t.castShadow=true;s.add(t,r,new THREE.Mesh(new THREE.BoxGeometry(.38,.5,.07),blk),new THREE.Mesh(new THREE.BoxGeometry(.38,.07,.5),blk));p.add(s);g.add(p);g.wh.push({p,s,f:sz>0})}
return g}
function npcUpd(dt){const cp0=car?car.position:P.position,cs=car?Math.abs(car.s):0;hornT=Math.max(0,hornT-dt);
for(const c of npcs){const p=c.position,ax=p.x-cp0.x,az=p.z-cp0.z,dd=Math.hypot(ax,az)||1;
if(c.hit>0){c.hit-=dt;c.vy-=24*dt;c.fy=Math.max(0,c.fy+c.vy*dt);if(!c.fy)c.vy=0;p.x+=c.vx*dt;p.z+=c.vz*dt;c.vx*=.97;c.vz*=.97;push(p,.6);c.rotation.x+=((c.hit>.8?-1.5:0)-c.rotation.x)*Math.min(1,dt*8);p.y=H(p.x,p.z)+c.fy;if(c.hit<=0){c.bub('');c.t=[p.x+(R()-.5)*40,p.z+(R()-.5)*40]}continue}
if(car&&cs>7&&dd<2.4){c.hit=3.5;c.vx=Math.sin(car.h)*cs*.55;c.vz=Math.cos(car.h)*cs*.55;c.vy=7;c.fy=.05;c.bub('آخ!');hits++;car.s*=.93;car.hv=(car.hv||0)+2.5;if(AC)burst('lowpass',220,1,.9,.25);continue}
let v=1.6,tx=c.t[0],tz=c.t[1],say='',jy=0,wave=0;
if(car&&cs>5&&dd<18){const q=c.ph>4.5?5:-5;tx=p.x+ax/dd*10-az/dd*q;tz=p.z+az/dd*10+ax/dd*q;v=6.5;say='انتبه!'}
else if(hornT>0&&dd<25){v=0;say='يا شيخ!';jy=Math.abs(Math.sin(T*8+c.ph))*.4;c.rotation.y=Math.atan2(-ax,-az)}
else if(dd<6&&cs<5){v=0;say='هلا!';wave=1;c.rotation.y=Math.atan2(-ax,-az)}
const dx=tx-p.x,dz=tz-p.z,d=Math.hypot(dx,dz);
if(v>0){if(d<1.5)c.t=[p.x+(R()-.5)*50,p.z+(R()-.5)*50];else{p.x+=dx/d*v*dt;p.z+=dz/d*v*dt;c.rotation.y=Math.atan2(dx,dz);if(push(p,.6))c.t=[p.x+(R()-.5)*50,p.z+(R()-.5)*50]}}
p.y=H(p.x,p.z)+jy;walk(c,v>0,T*(v>5?1.8:1)+c.ph);if(wave)c.arms[1].rotation.x=-2.6+Math.sin(T*10)*.4;c.bub(say)}
sp.textContent=hits?' · 💥 '+hits:''}
// v4: sound, flames, sky, fullscreen
let es,sub,sg,nf,ng,thNow=0,glow,si=0;const shEl=document.getElementById('sh');
const fsb=document.getElementById('fs');fsb.addEventListener('pointerdown',e=>{e.preventDefault();try{const d=document,el=d.documentElement;if(d.fullscreenElement||d.webkitFullscreenElement)(d.exitFullscreen||d.webkitExitFullscreen).call(d);else(el.requestFullscreen||el.webkitRequestFullscreen).call(el)}catch(_){}});
setTimeout(()=>{const h=document.getElementById('hint');if(h)h.style.display='none'},gpActive?6500:14000);
function initAudio(){if(AC){AC.resume();return}AC=new(window.AudioContext||window.webkitAudioContext)();const sr=AC.sampleRate;
mg=AC.createGain();mg.gain.value=.7;const cp=AC.createDynamicsCompressor();mg.connect(cp);cp.connect(AC.destination);
nb=AC.createBuffer(1,sr,sr);{const d=nb.getChannelData(0);for(let i=0;i<sr;i++)d[i]=R()*2-1}
const n=Math.round(sr*.1),eb=AC.createBuffer(1,n,sr),d=eb.getChannelData(0),am=[1,.65,.9,.55,1,.7,.85,.6],w=n/8;
for(let k=0;k<8;k++)for(let i=0;i<w*.9;i++){const t=i/sr;d[Math.floor(k*w)+i]+=am[k]*Math.exp(-t*420)*.35*(Math.sin(6.283*170*t)+.7*Math.sin(6.283*340*t+1)+.5*Math.sin(6.283*510*t)+.3*(R()*2-1))}
es=AC.createBufferSource();es.buffer=eb;es.loop=true;
const ws=AC.createWaveShaper(),cr=new Float32Array(512);for(let i=0;i<512;i++)cr[i]=Math.tanh((i/256-1)*2.2);ws.curve=cr;
lp=AC.createBiquadFilter();lp.type='lowpass';lp.Q.value=1.1;eg=AC.createGain();eg.gain.value=0;
es.connect(ws);ws.connect(lp);lp.connect(eg);eg.connect(mg);es.start();
sub=AC.createOscillator();sg=AC.createGain();sg.gain.value=0;sub.connect(sg);sg.connect(mg);sub.start();
const ns=AC.createBufferSource();ns.buffer=nb;ns.loop=true;nf=AC.createBiquadFilter();nf.type='bandpass';nf.Q.value=.8;ng=AC.createGain();ng.gain.value=0;ns.connect(nf);nf.connect(ng);ng.connect(mg);ns.start();
tw=AC.createOscillator();tbg=AC.createGain();tbg.gain.value=0;tw.connect(tbg);tbg.connect(mg);tw.start()}
function snd(c,th){if(!AC)return;const t=AC.currentTime,r=c.rpm,sx=sport?1.25:1;
es.playbackRate.setTargetAtTime(r/1200,t,.04);lp.frequency.setTargetAtTime((900+r*.55+th*1800)*sx,t,.06);eg.gain.setTargetAtTime((.5+th*.5)*sx,t,.05);
sub.frequency.setTargetAtTime(r/30,t,.05);sg.gain.setTargetAtTime(.18+th*.12,t,.08);
nf.frequency.setTargetAtTime(500+r*.5,t,.08);ng.gain.setTargetAtTime(.02+th*.08*(r/7000),t,.08);
tw.frequency.setTargetAtTime(1800+c.bo*5500,t,.05);tbg.gain.setTargetAtTime(c.bo*.05*(r/7000),t,.08)}
function engOff(){FL.forEach(m=>m.visible=false);FLT.intensity=0;shEl.style.display='none';if(!AC)return;const t=AC.currentTime;for(const g of[eg,sg,ng,tbg])g.gain.setTargetAtTime(0,t,.1)}
function crack(n){if(car&&car.tun&&car.tun.exh===1)return;pop=.12;if(!AC)return;for(let i=0;i<n;i++)setTimeout(()=>{if(!car)return;burst('bandpass',400+R()*900,3,.9,.06);burst('lowpass',160+R()*60,1,.7,.1);pop=.12;if(thNow<.35)spark()},i*(40+R()*100))}
const FL=[0,1].map(()=>{const g=new THREE.Group(),mt=c=>new THREE.MeshBasicMaterial({color:c,transparent:true,opacity:.9,blending:THREE.AdditiveBlending,depthWrite:false}),o=new THREE.Mesh(new THREE.ConeGeometry(.2,1.6,8),mt(0xff5a14)),i=new THREE.Mesh(new THREE.ConeGeometry(.1,1,8),mt(0xffe9a0));o.position.y=.8;i.position.y=.5;g.add(o,i);g.visible=false;scene.add(g);return g});
const SPK=[...Array(40)].map(()=>{const m=new THREE.Mesh(new THREE.SphereGeometry(.07,5,4),new THREE.MeshBasicMaterial({color:0xffc060,blending:THREE.AdditiveBlending,transparent:true,depthWrite:false}));m.visible=false;m.life=0;m.v=new THREE.Vector3();scene.add(m);return m});
const FLT=new THREE.PointLight(0xff8a30,0,14);scene.add(FLT);
// v27: lightweight pooled exhaust smoke / backfire sprites
function exhaustTex(a,b){const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d'),q=x.createRadialGradient(32,32,1,32,32,31);q.addColorStop(0,a);q.addColorStop(1,b);x.fillStyle=q;x.fillRect(0,0,64,64);const t=new THREE.CanvasTexture(c);t.minFilter=THREE.LinearFilter;return t}
const EXSMT=exhaustTex('rgba(190,195,200,.55)','rgba(190,195,200,0)'),EXFIT=exhaustTex('rgba(255,238,150,1)','rgba(255,65,0,0)');
const EXSM=[],EXFI=[];let EXSMI=0,EXFII=0,EXSMTMR=0;
function makeExhaustPool(arr,n,tex,fire){for(let i=0;i<n;i++){const m=new THREE.Sprite(new THREE.SpriteMaterial({map:tex,transparent:true,opacity:0,depthWrite:false,blending:fire?THREE.AdditiveBlending:THREE.NormalBlending}));m.visible=false;m.userData.life=0;m.userData.vel=new THREE.Vector3();scene.add(m);arr.push(m)}}
makeExhaustPool(EXSM,30,EXSMT,false);makeExhaustPool(EXFI,12,EXFIT,true);
function exhaustParticle(fire,origin,vel,size,life){const arr=fire?EXFI:EXSM,idx=fire?(EXFII++%arr.length):(EXSMI++%arr.length),m=arr[idx];m.position.copy(origin);m.scale.set(size,size,1);m.material.opacity=fire?1:.48;m.userData.life=life;m.userData.maxLife=life;m.userData.vel.copy(vel);m.visible=true}
function exhaustSmoke(c){if(!c||!c.ign||Math.abs(c.s)<1)return;const pts=c.exhaustPoints||[[0,.42,-2.2]];const p=pts[(R()*pts.length)|0];const origin=c.localToWorld(pv.set(p[0],p[1],p[2]));dv.set(-Math.sin(c.h),0,-Math.cos(c.h));const k=.7+Math.min(1.3,Math.max(0,thNow));exhaustParticle(false,origin,new THREE.Vector3(dv.x*(1.2+k)+ (R()-.5)*.45,.35+R()*.35,dv.z*(1.2+k)+(R()-.5)*.45),.16+R()*.12,1.05+R()*.45)}
function exhaustFire(c){if(!c)return;const pts=c.exhaustPoints||[[0,.42,-2.2]];for(const p of pts){const origin=c.localToWorld(pv.set(p[0],p[1],p[2]));dv.set(-Math.sin(c.h),0,-Math.cos(c.h));for(let i=0;i<3;i++)exhaustParticle(true,origin.clone().addScaledVector(dv,i*.1),new THREE.Vector3(dv.x*(3+R()*2)+(R()-.5)*.35,.1+R()*.35,dv.z*(3+R()*2)+(R()-.5)*.35),.25+R()*.18,.16+R()*.12)}}
function exhaustParticlesUpd(dt){for(const arr of[EXSM,EXFI])for(const m of arr){if(!m.visible)continue;const u=m.userData;u.life-=dt;if(u.life<=0){m.visible=false;m.material.opacity=0;continue}m.position.addScaledVector(u.vel,dt);const k=Math.max(0,u.life/u.maxLife);if(arr===EXSM){m.scale.x+=dt*.24;m.scale.y+=dt*.3;m.material.opacity=k*.38;u.vel.y+=dt*.16}else{m.scale.multiplyScalar(Math.max(.01,1-dt*1.8));m.material.opacity=k}}}
function spark(){const c=car;if(!c||(c.tun&&c.tun.exh===1))return;c.exhaustUntil=T+.22;exhaustFire(c);dv.set(-Math.sin(c.h),0,-Math.cos(c.h));const pts=c.exhaustPoints||[[0,.5,-2.4]];for(const p of pts){for(let j=0;j<3;j++){const s=SPK[si++%40];s.position.copy(c.localToWorld(pv.set(p[0],p[1],p[2])));s.v.set(Math.sin(c.h)*c.s*.5+(R()-.5)*3,R()*2.5,Math.cos(c.h)*c.s*.5+(R()-.5)*3).addScaledVector(dv,4+R()*9);s.life=.25+R()*.35;s.visible=true}}}
function exhaustUpd(){for(const c of cars){const on=!!(c.exhaustUntil&&c.exhaustUntil>T)&&!(c.tun&&c.tun.exh===1);for(const f of c.exhaustFlames||[]){f.visible=on;if(on){const k=.7+R()*.55;f.scale.set(k,k,k)}}}}
function fx(dt){const c=car;pop=Math.max(0,pop-dt);dv.set(-Math.sin(c.h),0,-Math.cos(c.h));EXSMTMR+=dt;if(c&&c.ign&&thNow>.12&&EXSMTMR>.075){exhaustSmoke(c);EXSMTMR=0}exhaustParticlesUpd(dt);const on=pop>0&&thNow<.35&&!c.tk&&!(c.tun&&c.tun.exh===1);
FL.forEach((m,i)=>{m.visible=on;if(on){m.position.copy(c.localToWorld(pv.set(i?.7:-.7,.5,-2.4)));m.quaternion.setFromUnitVectors(UPV,dv);const k=.55+R()*.9;m.scale.set(k*.8*(c.tun&&c.tun.exh===2?1.5:1),k*(c.tun&&c.tun.exh===2?1.5:1),k*.8*(c.tun&&c.tun.exh===2?1.5:1))}});
FLT.intensity=on?3+R()*3:0;if(on)FLT.position.copy(c.localToWorld(pv.set(0,.7,-3)));HL.intensity=2;HL.position.copy(c.localToWorld(pv.set(0,.9,2.2)));HL.target.position.set(c.position.x+Math.sin(c.h)*25,0,c.position.z+Math.cos(c.h)*25);
dacc+=dt*(Math.abs(c.s)>4?25:0);while(dacc>1){dacc--;const d=dust[di++%36];d.position.set(c.position.x+(R()-.5)*2.4+dv.x*2.4,c.position.y+.4,c.position.z+(R()-.5)*2.4+dv.z*2.4);d.life=1;d.scale.setScalar(.6)}}
const skyG=new THREE.Group();scene.add(skyG);
function dustUpd(dt){for(const d of dust){if(d.life>0){d.life-=dt*.9;d.position.y+=dt*1.2;d.scale.addScalar(dt*2.5);d.material.opacity=Math.max(0,d.life)*.4}else d.material.opacity=0}
for(const s of SPK)if(s.life>0){s.life-=dt;s.v.y-=9*dt;s.position.addScaledVector(s.v,dt);s.scale.setScalar(Math.max(.1,s.life*2.2));if(s.life<=0)s.visible=false}
smkUpd(dt);skyG.position.set(cam.position.x,0,cam.position.z);glow.position.copy(sunMesh.position)}
ren.shadowMap.type=THREE.PCFSoftShadowMap;
{const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d'),im=x.createImageData(128,128);for(let i=0;i<16384;i++){const v=205+R()*50+Math.sin((i%128)*.35+Math.floor(i/128)*.12)*10;im.data[i*4]=im.data[i*4+1]=im.data[i*4+2]=v;im.data[i*4+3]=255}x.putImageData(im,0,0);const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(280,280);ground.material.map=t;ground.material.needsUpdate=true}
{const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d'),g=x.createRadialGradient(64,64,4,64,64,62);g.addColorStop(0,'rgba(255,240,225,.9)');g.addColorStop(1,'rgba(255,210,170,0)');x.fillStyle=g;x.fillRect(0,0,128,128);const t=new THREE.CanvasTexture(c);
for(let i=0;i<26;i++){const s=new THREE.Sprite(new THREE.SpriteMaterial({map:t,transparent:true,opacity:.55+R()*.3,depthWrite:false,fog:false})),a=R()*PI*2,r=150+R()*450;s.position.set(Math.cos(a)*r,110+R()*80,Math.sin(a)*r);s.scale.set(120+R()*160,40+R()*30,1);skyG.add(s)}
glow=new THREE.Sprite(new THREE.SpriteMaterial({map:t,color:0xfff2c0,blending:THREE.AdditiveBlending,depthWrite:false,fog:false,transparent:true,opacity:.8}));glow.scale.set(240,240,1);scene.add(glow)}
// v5: collisions, car model, engine synth, npc talk
const HL=new THREE.SpotLight(0xfff2cc,0,70,.5,.6,1);scene.add(HL,HL.target);
function push(p,r){let c=false;
for(const b of boxes){const x=p.x,z=p.z;if(x>b.x0-r&&x<b.x1+r&&z>b.z0-r&&z<b.z1+r){const o=[x-(b.x0-r),b.x1+r-x,z-(b.z0-r),b.z1+r-z],m=Math.min(...o),i=o.indexOf(m);if(i==0)p.x=b.x0-r;else if(i==1)p.x=b.x1+r;else if(i==2)p.z=b.z0-r;else p.z=b.z1+r;c=true}}
const rc=r>1.5?1.6:r;
for(const o of circs){const dx=p.x-o.x,dz=p.z-o.z,m=o.r+rc,d2=dx*dx+dz*dz;if(d2<m*m){const d=Math.sqrt(d2)||.01;p.x=o.x+dx/d*m;p.z=o.z+dz/d*m;c=true}}
const ow=cars.find(q=>q.position===p),cc=q=>(q.tk?[-2,-.7,.7,2]:[-1.5,0,1.5]).map(o=>[q.position.x+Math.sin(q.h)*o,q.position.z+Math.cos(q.h)*o]);
for(const q of cars){if(q===ow||q.towedBy||ow&&ow.towedCar===q)continue;const qc=cc(q);
if(ow){for(const a of cc(ow))for(const b of qc){const dx=a[0]-b[0],dz=a[1]-b[1],d2=dx*dx+dz*dz;if(d2<5.76){const d=Math.sqrt(d2)||.01,s=2.4-d;p.x+=dx/d*s*.5;p.z+=dz/d*s*.5;c=true;ow.s*=.9}}}
else for(const b of qc){const dx=p.x-b[0],dz=p.z-b[1],m=1.25+r,d2=dx*dx+dz*dz;if(d2<m*m){const d=Math.sqrt(d2)||.01;p.x=b[0]+dx/d*m;p.z=b[1]+dz/d*m;c=true}}}
return c}
function mkCar(col){const g=new THREE.Group(),paint=new THREE.MeshPhysicalMaterial({color:col,metalness:.6,roughness:.25,clearcoat:1,clearcoatRoughness:.06,envMap:ENV,envMapIntensity:1.3}),glass=M(0x0d1620,{metalness:.95,roughness:.04,envMap:ENV,envMapIntensity:1.6}),blk=M(0x111111,{roughness:.6}),rm2=M(0xc8ccd2,{metalness:1,roughness:.25});
const ext=(pts,w,mat,bv)=>{const s=new THREE.Shape();pts.forEach(([x,y],i)=>i?s.lineTo(x,y):s.moveTo(x,y));const geo=new THREE.ExtrudeGeometry(s,{depth:w,bevelEnabled:true,bevelThickness:bv,bevelSize:bv,bevelSegments:3});geo.translate(0,0,-w/2);geo.rotateY(-PI/2);const m=new THREE.Mesh(geo,mat);m.castShadow=true;g.add(m)};
const bx=(w,h,d,m,x,y,z)=>{const q=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);q.position.set(x,y,z);q.castShadow=true;g.add(q)};
ext([[-2.3,.4],[-2.3,.95],[-1.5,1.05],[1,1.05],[2.3,.75],[2.3,.4]],1.8,paint,.12);ext([[-1.25,1.05],[-.65,1.55],[.45,1.55],[1.1,1.05]],1.5,glass,.06);
bx(1.5,.06,1,paint,0,1.6,-.1);bx(1.7,.08,.5,paint,0,1.32,-2.15);bx(1.9,.06,.4,blk,0,.32,2.35);bx(1.4,.16,.3,blk,0,.34,-2.35);bx(1,.18,.05,blk,0,.58,2.46);bx(.7,.05,.8,blk,0,1.13,1.1);
const hm=M(0xffffcc,{emissive:0xffee99,emissiveIntensity:1.5});
for(const s of[-1,1]){bx(.08,.3,.1,blk,s*.6,1.15,-2.1);bx(.2,.12,.1,paint,s*1.05,1.15,.7);bx(.55,.16,.06,blk,s*.7,.86,2.43);bx(.45,.1,.04,hm,s*.7,.86,2.47);bx(.08,.14,2.1,blk,s*1.04,.42,0);bx(.02,.5,.03,blk,s*1.03,.78,.15);bx(.02,.04,.3,blk,s*1.03,.95,-.2);
const p=new THREE.Mesh(new THREE.CylinderGeometry(.1,.1,.3,8),M(0x999999,{metalness:1,roughness:.3}));p.rotation.x=PI/2;p.position.set(s*.7,.5,-2.4);g.add(p)}
const tlm=M(0xff2020,{emissive:0xff0000,emissiveIntensity:1.2});bx(1.5,.1,.05,tlm,0,.9,-2.44);g.tlm=tlm;
g.wh=[];for(const sx of[-1,1])for(const sz of[-1,1]){const ar=new THREE.Mesh(new THREE.CylinderGeometry(.62,.62,.04,16),blk);ar.rotation.z=PI/2;ar.position.set(sx*1.04,.5,sz*1.45);g.add(ar);
const p=new THREE.Group(),s=new THREE.Group();p.position.set(sx*1.02,.45,sz*1.45);const t=new THREE.Mesh(new THREE.CylinderGeometry(.47,.47,.34,18),blk),r=new THREE.Mesh(new THREE.CylinderGeometry(.3,.3,.36,12),M(0x333840,{metalness:.9,roughness:.4}));t.rotation.z=r.rotation.z=PI/2;t.castShadow=true;s.add(t,r);
for(let k=0;k<5;k++){const q=new THREE.Mesh(new THREE.BoxGeometry(.4,.06,.54),rm2);q.rotation.x=k*PI/5;s.add(q)}
const cal=new THREE.Mesh(new THREE.BoxGeometry(.06,.18,.28),M(0xd01818));cal.position.set(sx*.2,.17,.12);p.add(s,cal);g.add(p);g.wh.push({p,s,f:sz>0})}
flares(g);dress(g,0);return g}
let E={rpm:900,th:0,on:0};
function initAudio(){if(AC){AC.resume();return}AC=new(window.AudioContext||window.webkitAudioContext)();const sr=AC.sampleRate;
mg=AC.createGain();mg.gain.value=.8;const cp=AC.createDynamicsCompressor();mg.connect(cp);cp.connect(AC.destination);
nb=AC.createBuffer(1,sr,sr);{const d=nb.getChannelData(0);for(let i=0;i<sr;i++)d[i]=R()*2-1}
const P2=AC.createScriptProcessor(2048,0,1),F=[60,140,300,640],W=[.5,.8,.6,.4],TA=[.03,.02,.012,.008],A1=[],A2=[],G=[],Y1=[0,0,0,0],Y2=[0,0,0,0],am=[1,.62,.95,.55,.9,.68,1,.5];
F.forEach((f,i)=>{const r=Math.exp(-1/(TA[i]*sr)),w=6.283*f/sr;A1[i]=2*r*Math.cos(w);A2[i]=-r*r;G[i]=Math.sin(w)*W[i]*.9});
let ph=0,k=0,nz=0,gn=0,sm=0,rp=900;
P2.onaudioprocess=e=>{const o=e.outputBuffer.getChannelData(0);for(let n=0;n<o.length;n++){sm+=(E.th-sm)*.0006;gn+=((E.on?1:0)-gn)*.0008;rp+=(E.rpm-rp)*.0015;
ph+=rp/120/sr;if(ph>=1)ph-=1;const c=(ph*8)|0;let x=0;
if(c!==k){k=c;x=am[k]*(1+(Math.random()-.5)*.35)*(.35+.65*sm)*2/(1+rp/2500);nz=x*.9}
x+=(Math.random()*2-1)*nz;nz*=.985;let y=0;for(let i=0;i<4;i++){const v=G[i]*x+A1[i]*Y1[i]+A2[i]*Y2[i];Y2[i]=Y1[i];Y1[i]=v;y+=v}
o[n]=Math.tanh(y*(1.2+sm*1.8))*.55*gn}};P2.connect(mg);
const ns=AC.createBufferSource();ns.buffer=nb;ns.loop=true;nf=AC.createBiquadFilter();nf.type='bandpass';nf.Q.value=.8;ng=AC.createGain();ng.gain.value=0;ns.connect(nf);nf.connect(ng);ng.connect(mg);ns.start();
tw=AC.createOscillator();tbg=AC.createGain();tbg.gain.value=0;tw.connect(tbg);tbg.connect(mg);tw.start()}
function snd(c,th){if(!AC)return;const t=AC.currentTime,r=c.rpm;E.rpm=r;E.th=th;E.on=1;mg.gain.setTargetAtTime(sport?1:.8,t,.2);
nf.frequency.setTargetAtTime(500+r*.5,t,.08);ng.gain.setTargetAtTime(.01+th*.05*(r/7000),t,.08);
tw.frequency.setTargetAtTime(1800+c.bo*5500,t,.05);tbg.gain.setTargetAtTime(c.bo*.05*(r/7000),t,.08)}
function engOff(){FL.forEach(m=>m.visible=false);FLT.intensity=0;HL.intensity=0;shEl.style.display='none';E.on=0;if(!AC)return;const t=AC.currentTime;ng.gain.setTargetAtTime(0,t,.1);tbg.gain.setTargetAtTime(0,t,.1)}
const BT2={};function btx2(t){if(BT2[t])return BT2[t];const c=document.createElement('canvas');c.width=320;c.height=96;const x=c.getContext('2d');x.fillStyle='rgba(255,255,255,.95)';x.beginPath();x.rect(6,6,308,66);x.fill();x.fillStyle='#1b1b1b';let f=40;do{x.font='bold '+f+'px system-ui,Tahoma,sans-serif'}while(x.measureText(t).width>292&&(f-=2)>16);x.textAlign='center';x.textBaseline='middle';x.fillText(t,160,40);return BT2[t]=new THREE.CanvasTexture(c)}
function mkBub2(o){const s=new THREE.Sprite(new THREE.SpriteMaterial({map:btx2('هلا!'),depthTest:false,fog:false}));s.scale.set(5.4,1.6,1);s.position.y=3.5;s.visible=false;s.renderOrder=9;o.add(s);let cur='';return t=>{if(t){if(cur!==t){s.material.map=btx2(t);cur=t}s.visible=true}else s.visible=false}}
P.bub=mkBub2(P);npcs.forEach(c=>c.bub=mkBub2(c));
const L={hi:['هلا والله!','حياك الله!','السلام عليكم!','يا هلا بطويل العمر!'],chat:['الله يعطيك العافية','وش علومك؟','الجو حر اليوم!','تبي شي يا خوي؟','الله يسلمك','ما قصرت!'],flee:['انتبه يا مجنون!','خفف السرعة!','وين رايح؟!','الله يهديك!','يا ساتر!','شوف قدامك!'],ang:['وش هذا السواق؟!','الله يهديك!','ما تستحي؟!','تعال هنا!','حسبي الله عليك!'],horn:['لا تزمر علي!','صبرك علي!','طيب طيب!','وش تبي؟!']},pick=a=>a[(R()*a.length)|0];
let nearN=null;const tkb=document.getElementById('tk'),say=(c,t,d,f)=>{c.ln=t;c.lt=d;c.fist=f};
function talk(){const c=nearN;if(!c||c.hit>0)return;c.talk=3.5;if(!car){P.bub(pick(['السلام عليكم!','هلا والله!','كيف حالك؟']));P.lt=1.6}setTimeout(()=>say(c,pick(L.chat),3,0),car?0:700)}
tkb.addEventListener('pointerdown',e=>{e.preventDefault();talk()});
function npcGoal(c){
 const p=c.position;
 for(let i=0;i<24;i++){const a=R()*PI*2,d=24+R()*30,x=Math.max(-155,Math.min(155,p.x+Math.cos(a)*d)),z=Math.max(-155,Math.min(155,p.z+Math.sin(a)*d));if(!hit(x,z,1.1)){c.t=[x,z];c.pause=0;return}}
 c.t=[p.x+(R()-.5)*12,p.z+(R()-.5)*12];c.pause=0
}
function npcUpd(dt){
 const cp0=car?car.position:P.position,cs=car?Math.abs(car.s):0;
 hornT=Math.max(0,hornT-dt);P.lt=Math.max(0,(P.lt||0)-dt);if(!P.lt)P.bub('');
 let nd=7;nearN=null;
 for(const c of npcs){
  const p=c.position,ax=p.x-cp0.x,az=p.z-cp0.z,dd=Math.hypot(ax,az)||1;
  c.lt=Math.max(0,(c.lt||0)-dt);
  if(dd>NPCD&&!(c.hit>0)){c.visible=false;continue}
  c.visible=true;
  if(c.hit>0){
   c.hit-=dt;c.vy-=24*dt;c.fy=Math.max(0,c.fy+c.vy*dt);if(!c.fy)c.vy=0;
   p.x+=c.vx*dt;p.z+=c.vz*dt;c.vx*=.97;c.vz*=.97;push(p,.6);
   c.rotation.x+=((c.hit>.8?-1.5:0)-c.rotation.x)*Math.min(1,dt*8);p.y=H(p.x,p.z)+c.fy;
   if(c.hit<=0){say(c,pick(L.ang),3,1);npcGoal(c)}
   c.bub(c.lt>0?c.ln:'');continue
  }
  if(car&&cs>7&&dd<2.4){
   c.hit=3.5;c.vx=Math.sin(car.h)*cs*.55;c.vz=Math.cos(car.h)*cs*.55;c.vy=7;c.fy=.05;
   say(c,'آخ!',1.6,0);hits++;car.s*=.93;car.hv=(car.hv||0)+2.5;
   if(AC)burst('lowpass',220,1,.9,.25);c.bub('آخ!');continue
  }
  if(dd<nd){nd=dd;nearN=c}
  if(!Array.isArray(c.t)||!Number.isFinite(c.t[0])||!Number.isFinite(c.t[1]))npcGoal(c);
  let speed=1.55,tx=c.t[0],tz=c.t[1],jy=0,wave=0,faceX=0,faceZ=1;
  const dx0=tx-p.x,dz0=tz-p.z,d0=Math.hypot(dx0,dz0);
  if(d0<1.6){
   if(!c.pause)c.pause=.7+R()*2.1;
   c.pause-=dt;speed=0;
   if(c.pause<=0)npcGoal(c)
  }else c.pause=0;
  if(c.talk>0){c.talk-=dt;speed=0;faceX=-ax;faceZ=-az}
  else if(car&&cs>5&&dd<18){
   const side=c.ph>4.5?1:-1;tx=p.x+ax/dd*11-az/dd*side*4;tz=p.z+az/dd*11+ax/dd*side*4;
   speed=5.2;faceX=tx-p.x;faceZ=tz-p.z;if(!c.lt)say(c,pick(L.flee),2.4,1)
  }else if(hornT>0&&dd<25){
   speed=0;jy=Math.abs(Math.sin(T*8+c.ph))*.18;faceX=-ax;faceZ=-az;
   if(!c.lt)say(c,pick(L.horn),2.2,1)
  }else if(dd<6&&cs<5){
   speed=0;wave=1;faceX=-ax;faceZ=-az;
   if(!c.lt&&!c.gr){say(c,pick(L.hi),2.2,0);c.gr=1}
  }else{faceX=dx0;faceZ=dz0}
  if(dd>10)c.gr=0;
  const dx=tx-p.x,dz=tz-p.z,d=Math.hypot(dx,dz);
  c.ms=(c.ms||0)+(speed-(c.ms||0))*Math.min(1,dt*(speed>(c.ms||0)?2.8:5));
  if(c.ms>.04&&d>.05){
   let mx=dx/d,mz=dz/d,avoidX=0,avoidZ=0;
   for(const o of npcs){if(o===c||!o.visible||o.hit>0)continue;const ox=p.x-o.position.x,oz=p.z-o.position.z,od2=ox*ox+oz*oz;if(od2>0.01&&od2<3.2*3.2){const w=(3.2-Math.sqrt(od2))/3.2/Math.sqrt(od2);avoidX+=ox*w;avoidZ+=oz*w}}
   const al=Math.hypot(avoidX,avoidZ);if(al>.001){mx+=avoidX/al*.85;mz+=avoidZ/al*.85;const ml=Math.hypot(mx,mz)||1;mx/=ml;mz/=ml}
   p.x+=mx*c.ms*dt;p.z+=mz*c.ms*dt;
   if(push(p,.6)){npcGoal(c);c.ms=0}
   else{const a=Math.atan2(faceX,faceZ),turn=aw(a-c.rotation.y);c.rotation.y+=turn*Math.min(1,dt*6)}
  }else if(Math.hypot(faceX,faceZ)>.01){
   const a=Math.atan2(faceX,faceZ),turn=aw(a-c.rotation.y);c.rotation.y+=turn*Math.min(1,dt*4)
  }
  p.y=H(p.x,p.z)+jy;
  walk2(c,c.ms,T*1.6+c.ph);
  if(c.head){c.head.rotation.y=Math.sin(T*.8+c.ph)*(.06+(c.ms<.1?.12:0));c.head.rotation.x=Math.sin(T*1.3+c.ph)*.025-(c.talk>0||wave?.08:0)}
  if(!c.ms)c.arms[0].rotation.z=Math.sin(T*1.2+c.ph)*.035;
  if(wave)c.arms[1].rotation.x=-2.6+Math.sin(T*10)*.4;
  if(c.fist&&c.lt>0)c.arms[1].rotation.x=-2.7+Math.sin(T*14+c.ph)*.35;
  c.bub(c.lt>0?c.ln:'')
 }
 tkb.style.display=nearN&&nd<6&&(!car||cs<4)?'block':'none';
 sp.textContent=hits?' · 💥 '+hits:''
}
// v6: hilux, drift, horn, people, bumps, engine
const BP=[[0,58,0],[0,-58,0],[58,0,1],[-58,0,1],[0,25,0]];
{const bm=M(0xe8c020,{roughness:.6});for(const b of BP){const m=new THREE.Mesh(new THREE.CylinderGeometry(2.2,2.2,14,28),bm);m.rotation.set(0,b[2]?PI/2:0,PI/2);m.position.set(b[0],-1.91,b[1]);m.receiveShadow=true;scene.add(m)}}
const SM=[...Array(48)].map(()=>{const m=new THREE.Mesh(new THREE.SphereGeometry(.7,6,5),new THREE.MeshBasicMaterial({color:0xe8e8e8,transparent:true,opacity:0,depthWrite:false}));m.life=0;scene.add(m);return m});
const MK=[...Array(120)].map(()=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(.32,.9),new THREE.MeshBasicMaterial({color:0x101010,transparent:true,opacity:0,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2}));m.rotation.order='YXZ';m.rotation.x=-PI/2;m.life=0;m.visible=false;scene.add(m);return m});
let smi=0,mki=0,sacc=0,sqg=null,hornN=null;
function slipFx(c,dt,sp,st){if(c.vd===undefined)c.vd=c.h;const W=a=>((a+PI)%(2*PI)+2*PI)%(2*PI)-PI,dr=(keys.Space||dbtn)&&sp>6;drift=!!dr;
// v26: the drift button is also a hand brake. Deceleration grows with speed and fades out as the car slows (exponential tail),
// so the car glides to a stop instead of freezing; above 6 m/s the existing slide / drift scoring keeps working.
if((keys.Space||dbtn)&&c===car){const a0=Math.abs(c.s);if(a0>.04){const dec=(2.4+.12*a0)*Math.min(1,a0/2.5);c.s-=Math.sign(c.s)*Math.min(a0,dec*dt)}else c.s=0}
if(dr&&!c.dp&&Math.abs(c.sw||0)>.1)c.h+=c.sw*.3*Math.min(1,sp/25);c.dp=dr;const sl0=Math.abs(W(c.h-c.vd));c.vd+=W(c.h-c.vd)*Math.min(1,dt*((dr?2.2:14)+Math.max(0,sl0-.9)*10));const sl=Math.abs(W(c.h-c.vd));if(sl>.12&&sp>6)c.s*=1-dt*(dr?.1:.25)*Math.min(1,sl*3);
if(dr&&sl>.25&&sp>8){c.ds=(c.ds||0)+sl*sp*dt*12;c.dt0=0;DRF.textContent='تفحيط '+Math.floor(c.ds)+' نقطة';DRF.style.display='block'}else if(c.ds>0){c.dt0=(c.dt0||0)+dt;if(c.dt0>.8){if(c.ds>150){const m=Math.floor(c.ds/25);cash+=m;toast('🏁 تفحيط +$'+m,2.5)}c.ds=0;DRF.style.display='none'}}
{c.air=c.air||0;c.vz2=c.vz2||0;if(c.air>0||c.vz2>0){c.vz2-=19*dt;c.air+=c.vz2*dt;if(c.air<=0){c.air=0;if(c.vz2<-2.5){c.hv+=c.vz2*.12;c.pv+=c.vz2*.015;if(AC)burst('lowpass',120,1,Math.min(.9,-c.vz2*.12),.25)}c.vz2=0}}}if(c.glow)c.glow.visible=sport;if(hornN)hornT=1.5;
const S0=Math.sin(c.h),C0=Math.cos(c.h);c.bf=c.bf||[0,0];
[[1.45,0],[-1.45,1]].forEach(([o,i])=>{const qx=c.position.x+S0*o,qz=c.position.z+C0*o;let h=0;for(const b of BP)if(b[2]?(Math.abs(qx-b[0])<.6&&Math.abs(qz)<7):(Math.abs(qz-b[1])<.6&&Math.abs(qx)<7))h=1;
if(h&&!c.bf[i]&&sp>2){const k=Math.min(sp,35);c.hv+=k*.03;c.pv+=(i?-1:1)*k*.0015;if(i==0&&sp>10&&!(c.air>0))c.vz2=Math.min(5,(sp-10)*.12);if(AC)burst('lowpass',140,1,.5,.12)}c.bf[i]=h});
const dec=((c.sp0===undefined?c.s:c.sp0)-c.s)/Math.max(dt,.001);c.sp0=c.s;const bsq=(dec>12&&sp>12)?Math.min(1,(dec-12)/20):0,on=(sl>.14||bsq>.3)&&sp>6;sacc+=on?dt*(30+sl*40):0;
while(sacc>1){sacc--;for(const s of[-1,1]){const x=c.position.x+C0*s*1.02-S0*1.45,z=c.position.z-S0*s*1.02-C0*1.45,rd=Math.abs(x)<7||Math.abs(z)<7,y=H(x,z)+(rd?.135:.03),m=MK[mki++%120],q=SM[smi++%48];m.position.set(x,y,z);m.rotation.y=c.vd;m.life=1;m.visible=true;q.position.set(x,y+.3,z);q.life=1;q.scale.setScalar(.5)}}
if(AC){if(!sqg){const ns=AC.createBufferSource();ns.buffer=nb;ns.loop=true;const f=AC.createBiquadFilter();f.type='bandpass';f.frequency.value=1300;f.Q.value=7;sqg=AC.createGain();sqg.gain.value=0;ns.connect(f);f.connect(sqg);sqg.connect(mg);ns.start();sqg.f=f}
const t=AC.currentTime;sqg.gain.setTargetAtTime(Math.max(sl>.14&&sp>6?Math.min(.3,sl*.5):0,bsq*.28),t,.05);sqg.f.frequency.setTargetAtTime(900+sp*14,t,.1)}}
function smkUpd(dt){perf(dt);remUpd(dt);sendPres(T);for(const f of[campUpd,rideUpd,gtaUpd,tuneUpd,hoodUpd,fuelUpd,animUpd,brkUpd,knockUpd,svcUpd,dmgUpd,camPost]){try{f(dt)}catch(e){errShow(e)}}for(const q of SM){if(q.life>0){q.life-=dt*.7;q.position.y+=dt*1.5;q.scale.addScalar(dt*3);q.material.opacity=Math.max(0,q.life)*.5}else q.material.opacity=0}
for(const m of MK)if(m.life>0){m.life-=dt*.12;m.material.opacity=Math.min(.5,m.life*.6);if(m.life<=0)m.visible=false}
if(document.body.classList.contains('incar')&&!gpActive){joy.x+=((pad.r-pad.l)-joy.x)*Math.min(1,dt*7);pad.vg+=(pad.g-pad.vg)*Math.min(1,dt*8);pad.vb+=(pad.b-pad.vb)*Math.min(1,dt*8);joy.y+=(pad.vg-pad.vb-joy.y)*Math.min(1,dt*9);const pg=document.getElementById('pg'),pb=document.getElementById('pb');if(pg){pg.style.setProperty('--press',pad.vg.toFixed(3));pg.style.setProperty('--fill',(pad.vg*100).toFixed(0)+'%');pg.dataset.pct=Math.round(pad.vg*100)+'%'}if(pb){pb.style.setProperty('--press',pad.vb.toFixed(3));pb.style.setProperty('--fill',(pad.vb*100).toFixed(0)+'%');pb.dataset.pct=Math.round(pad.vb*100)+'%'}}if(P.capeG){const mv=Math.hypot(P.position.x-(P.lx||0),P.position.z-(P.lz||0))/Math.max(dt,.001);P.lx=P.position.x;P.lz=P.position.z;P.capeG.rotation.x+=(Math.min(.9,.08+mv*.07)-P.capeG.rotation.x)*Math.min(1,dt*8)}}
const gj=document.getElementById('gj');gj.addEventListener('pointerdown',e=>{e.preventDefault();dbtn=true});['pointerup','pointercancel','pointerleave'].forEach(ev=>gj.addEventListener(ev,()=>dbtn=false));
function horn(){hornT=1.5;if(!AC||hornN)return;const t=AC.currentTime,g=AC.createGain(),lf=AC.createBiquadFilter(),ws=AC.createWaveShaper(),cv2=new Float32Array(256);for(let i=0;i<256;i++)cv2[i]=Math.tanh((i/128-1)*2.5);ws.curve=cv2;lf.type='lowpass';lf.frequency.value=2600;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.32,t+.03);
const f=car&&car.tk?[330,415]:[415,520],os=[f[0],f[0]*1.006,f[1],f[1]*.994].map(fr=>{const o=AC.createOscillator();o.type='sawtooth';o.frequency.value=fr;o.connect(ws);o.start(t);return o});ws.connect(lf);lf.connect(g);g.connect(mg);hornN={g,os,t0:t}}
function hornStop(){if(!hornN)return;const n=hornN,e=Math.max(AC.currentTime,n.t0+.22);n.g.gain.setTargetAtTime(0,e,.04);n.os.forEach(o=>o.stop(e+.3));hornN=null;hornT=Math.min(hornT,.6)}
for(const ev of['pointerup','pointercancel','pointerleave'])document.getElementById('hn').addEventListener(ev,hornStop);
function dress(g,tk){const L2=tk===2?2.66:tk?2.82:2.48,pt=(z,y,ry)=>{const c=document.createElement('canvas');c.width=128;c.height=64;const x=c.getContext('2d');x.fillStyle='#f4f4f4';x.fillRect(0,0,128,64);x.strokeStyle='#222';x.lineWidth=4;x.strokeRect(3,3,122,58);x.fillStyle='#1b3f9a';x.fillRect(5,5,28,54);x.fillStyle='#111';x.font='bold 30px system-ui';x.textAlign='center';x.fillText((R()*9000+1000|0)+'',80,42);const m=new THREE.Mesh(new THREE.PlaneGeometry(.5,.25),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(c)}));m.position.set(0,y,z);m.rotation.y=ry;g.add(m)};pt(L2,tk?.62:.45,0);pt(-L2,tk?.72:.62,PI);
const ug=new THREE.Mesh(new THREE.PlaneGeometry(2.3,tk===2?5.1:tk?5.5:4.8),new THREE.MeshBasicMaterial({color:0x37b6ff,transparent:true,opacity:.45,depthWrite:false,blending:THREE.AdditiveBlending}));ug.rotation.x=-PI/2;ug.position.y=.1;ug.visible=false;g.add(ug);g.glow=ug}
function mkTruck(col){const g=new THREE.Group(),paint=new THREE.MeshPhysicalMaterial({color:col,metalness:.5,roughness:.3,clearcoat:1,clearcoatRoughness:.08,envMap:ENV,envMapIntensity:1.2}),glass=M(0x0d1620,{metalness:.95,roughness:.04,envMap:ENV,envMapIntensity:1.6}),blk=M(0x111111,{roughness:.6}),chr=M(0xd8dde4,{metalness:1,roughness:.2}),rm2=M(0xc8ccd2,{metalness:1,roughness:.25}),hm=M(0xffffcc,{emissive:0xffee99,emissiveIntensity:1.5}),tlm=M(0xff2020,{emissive:0xff0000,emissiveIntensity:1.2});
const ext=(pts,w,mat,bv)=>{const s=new THREE.Shape();pts.forEach(([x,y],i)=>i?s.lineTo(x,y):s.moveTo(x,y));const geo=new THREE.ExtrudeGeometry(s,{depth:w,bevelEnabled:true,bevelThickness:bv,bevelSize:bv,bevelSegments:3});geo.translate(0,0,-w/2);geo.rotateY(-PI/2);const m=new THREE.Mesh(geo,mat);m.castShadow=true;g.add(m)},bx=(w,h,d,m,x,y,z)=>{const q=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);q.position.set(x,y,z);q.castShadow=true;g.add(q)};
ext([[-2.65,.6],[-2.65,1.3],[-.55,1.3],[-.55,1.4],[1.15,1.4],[2,1.32],[2.65,1.1],[2.65,.6]],2,paint,.1);ext([[-.5,1.4],[-.35,2.1],[.9,2.15],[1.3,1.4]],1.8,glass,.06);
bx(1.8,.09,1.3,paint,0,2.19,.3);bx(1.75,.05,2,blk,0,1.45,-1.6);bx(2,.4,.1,paint,0,1.65,-2.65);bx(2,.4,.1,paint,0,1.65,-.62);
bx(2,.1,.1,chr,0,.8,2.85);bx(1.4,.1,.1,chr,0,1.25,2.8);bx(1.2,.3,.05,blk,0,.95,2.76);bx(1.4,.1,.15,hm,0,2.3,.85);
for(const s of[-1,1]){bx(.1,.4,2.1,paint,s,1.65,-1.6);bx(.1,.6,.1,chr,s*.75,1,2.82);bx(.5,.18,.06,blk,s*.8,1.1,2.72);bx(.4,.1,.04,hm,s*.8,1.1,2.76);bx(.2,.12,.1,paint,s*1.18,1.7,.6);bx(.3,.3,.05,tlm,s*.8,1.15,-2.72)}
g.wh=[];for(const sx of[-1,1])for(const sz of[-1,1]){const ar=new THREE.Mesh(new THREE.CylinderGeometry(.72,.72,.04,16),blk);ar.rotation.z=PI/2;ar.position.set(sx*1.12,.6,sz*1.6);g.add(ar);
const p=new THREE.Group(),s=new THREE.Group();p.position.set(sx*1.12,.52,sz*1.6);const t=new THREE.Mesh(new THREE.CylinderGeometry(.52,.52,.4,18),blk),r=new THREE.Mesh(new THREE.CylinderGeometry(.33,.33,.42,12),M(0x333840,{metalness:.9,roughness:.4}));t.rotation.z=r.rotation.z=PI/2;t.castShadow=true;s.add(t,r);
for(let k=0;k<5;k++){const q=new THREE.Mesh(new THREE.BoxGeometry(.44,.06,.6),rm2);q.rotation.x=k*PI/5;s.add(q)}
const cal=new THREE.Mesh(new THREE.BoxGeometry(.06,.2,.3),M(0xd01818));cal.position.set(sx*.22,.19,.13);p.add(s,cal);g.add(p);g.wh.push({p,s,f:sz>0,y0:.52,r:.52})}
g.tlm=tlm;g.tk=1;dress(g,1);addHood(g,1);addTowPlatform(g);return g}
{const t=regCar(mkTowTruck(),'tk1');t.position.set(24,0,-3.5);t.h=PI/2;t.s=0;t.rotation.order='YXZ';t.pt=t.rl=0;t.rotation.y=t.h;scene.add(t);cars.push(t)}
function mkChar(col,cap,cape,pl){const g=new THREE.Group(),A=(q,pa)=>{q.castShadow=true;(pa||g).add(q);return q},bx=(w,h,d,m,x,y,z,pa)=>{const q=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);q.position.set(x,y,z);return A(q,pa)},sp=(r,m,x,y,z,pa)=>{const q=new THREE.Mesh(new THREE.SphereGeometry(r,14,12),m);q.position.set(x,y,z);return A(q,pa)};
const sk=M(pl&&cfg.skin?cfg.skin:[0xd9a47a,0xc68a5c,0xe8b88e,0xa8714a][pl?0:(R()*4)|0],{roughness:.7}),bk=M(0x111111),wh=M(0xffffff),gold=M(0xe8b020,{metalness:.9,roughness:.25}),robe=cap?M(pl?0xf4f1e8:new THREE.Color(col).lerp(new THREE.Color(0xf2efe6),.7),{roughness:.8}):M(col,{roughness:.8});
let hc=wh;if(cap&&!pl&&R()<.35){if(!window.SHM){const c=document.createElement('canvas');c.width=c.height=32;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,32,32);x.fillStyle='#c4202a';for(let i=0;i<4;i++)for(let j=0;j<4;j++)if((i+j)%2==0)x.fillRect(i*8,j*8,8,8);window.SHM=new THREE.CanvasTexture(c)}hc=M(0xffffff,{map:window.SHM})}
if(cap){const r=new THREE.Mesh(new THREE.CylinderGeometry(.36,.5,1.75,16),robe);r.position.y=1.12;A(r);bx(.8,.34,.46,robe,0,1.88,0);const co=new THREE.Mesh(new THREE.TorusGeometry(.2,.035,6,14),M(0xcfc8b4));co.rotation.x=PI/2;co.position.y=2.04;g.add(co)}else{bx(.72,.95,.4,robe,0,1.55,0);bx(.74,.1,.42,M(0x2a2f3a),0,1.1,0)}
if(pl||(cap&&R()<.3)){bx(.84,.55,.5,M(0x23272f),0,1.72,0);for(let i=0;i<3;i++)sp(.03,gold,0,1.9-i*.15,.26)}
sp(.28,sk,0,2.35,0);sp(.05,sk,-.28,2.35,0);sp(.05,sk,.28,2.35,0);bx(.06,.1,.08,sk,0,2.32,.28);
for(const s of[-1,1]){sp(.055,wh,s*.1,2.39,.245);sp(.03,bk,s*.1,2.39,.29);bx(.11,.025,.03,bk,s*.1,2.46,.25)}
if(pl)bx(.54,.1,.08,bk,0,2.4,.28);
if(pl||R()<.5){bx(.3,.16,.1,bk,0,2.2,.24);bx(.07,.2,.12,bk,-.2,2.28,.2);bx(.07,.2,.12,bk,.2,2.28,.2)}else if(R()<.5)bx(.2,.04,.05,bk,0,2.26,.27);
if(cap){bx(.66,.14,.66,hc,0,2.6,0);bx(.7,.55,.14,hc,0,2.38,-.3);bx(.1,.45,.5,hc,-.34,2.4,-.05);bx(.1,.45,.5,hc,.34,2.4,-.05);const ag=new THREE.Mesh(new THREE.TorusGeometry(.3,.045,6,16),bk);ag.rotation.x=PI/2;ag.position.y=2.55;g.add(ag)}else{sp(.3,M([0x2a1a10,0x111111,0x5a3a1a][(R()*3)|0]),0,2.45,-.03).scale.y=.6}
if(cape){const cg=new THREE.Group();cg.position.set(0,1.95,-.25);bx(.74,1.3,.06,M(0xb3121f,{emissive:0x330005,roughness:.6}),0,-.65,0,cg);bx(.8,.08,.1,gold,0,0,0,cg);g.add(cg);g.capeG=cg}
const lm=cap?M(0xdddddd):M(0x2a2f3a),sh=cap?M(0x6b4a2a):bk;
g.legs=[-1,1].map(s=>{const p=new THREE.Group();p.position.set(s*.2,1,0);bx(.3,1,.32,lm,0,-.5,0,p);bx(.32,.16,.5,sh,0,-.94,.08,p);g.add(p);return p});
g.arms=[-1,1].map(s=>{const p=new THREE.Group();p.position.set(s*.48,1.95,0);bx(.2,.8,.24,robe,0,-.4,0,p);sp(.11,sk,0,-.88,0,p);if(pl&&s>0)bx(.23,.07,.27,gold,0,-.74,0,p);g.add(p);return p});return g}
function initAudio(){if(AC){AC.resume();return}AC=new(window.AudioContext||window.webkitAudioContext)();const sr=AC.sampleRate;
mg=AC.createGain();mg.gain.value=.8;const cp=AC.createDynamicsCompressor();mg.connect(cp);cp.connect(AC.destination);
nb=AC.createBuffer(1,sr,sr);{const d=nb.getChannelData(0);for(let i=0;i<sr;i++)d[i]=R()*2-1}
const P2=AC.createScriptProcessor(2048,0,1),F=[55,130,280,600,1100,2200],W=[.5,.8,.6,.4,.22,.12],TA=[.03,.02,.012,.008,.004,.002],A1=[],A2=[],G=[],Y1=[0,0,0,0,0,0],Y2=[0,0,0,0,0,0],a8=[1,.62,.95,.55,.9,.68,1,.5],a4=[1,.85,.95,.8];
F.forEach((f,i)=>{const r=Math.exp(-1/(TA[i]*sr)),w=6.283*f/sr;A1[i]=2*r*Math.cos(w);A2[i]=-r*r;G[i]=Math.sin(w)*W[i]*.9});
let ph=0,k=0,nz=0,gn=0,sm=0,rp=900;
P2.onaudioprocess=e=>{const o=e.outputBuffer.getChannelData(0),dz=E.d,nc=dz?4:8,am=dz?a4:a8;for(let n=0;n<o.length;n++){sm+=(E.th-sm)*.0006;gn+=((E.on?1:0)-gn)*.0008;rp+=(E.rpm-rp)*.0015;
ph+=rp/120/sr;if(ph>=1)ph-=1;const c=(ph*nc)|0;let x=0;
if(c!==k){k=c;x=am[k]*(1+(Math.random()-.5)*(dz?.5:.35))*(.35+.65*sm)*(dz?2.6:2)/(1+rp/2500);nz=x*(dz?1.6:.9)}
x+=(Math.random()*2-1)*nz;nz*=dz?.992:.985;let y=0;for(let i=0;i<6;i++){const v=G[i]*x+A1[i]*Y1[i]+A2[i]*Y2[i];Y2[i]=Y1[i];Y1[i]=v;y+=v}
o[n]=Math.tanh(y*(1.2+sm*1.8))*.55*gn}};P2.connect(mg);
const ns=AC.createBufferSource();ns.buffer=nb;ns.loop=true;nf=AC.createBiquadFilter();nf.type='bandpass';nf.Q.value=.8;ng=AC.createGain();ng.gain.value=0;ns.connect(nf);nf.connect(ng);ng.connect(mg);ns.start();
tw=AC.createOscillator();tbg=AC.createGain();tbg.gain.value=0;tw.connect(tbg);tbg.connect(mg);tw.start()}
function snd(c,th){if(!AC)return;const t=AC.currentTime,r=c.rpm,tk=c.tk?1:0;E.rpm=tk?r*.62:r;E.d=tk;E.th=th;E.on=1;mg.gain.setTargetAtTime(sport?1:.8,t,.2);
nf.frequency.setTargetAtTime(500+r*.5,t,.08);ng.gain.setTargetAtTime(.01+th*.05*(r/7000),t,.08);
tw.frequency.setTargetAtTime(1800+c.bo*5500,t,.05);tbg.gain.setTargetAtTime(c.bo*.05*(r/7000)*(tk?.4:1),t,.08)}
// v7: bump-aware ground, pedals, flares, taller hilux
function G(x,z){let h=H(x,z);if((Math.abs(x)<7&&Math.abs(z)<130)||(Math.abs(z)<7&&Math.abs(x)<130))h+=.11;for(const b of BP){const d=b[2]?x-b[0]:z-b[1],l=b[2]?z:x;if(Math.abs(l)<7.2&&Math.abs(d)<.87)h+=Math.sqrt(4.84-d*d)-2.02}return h}
const sgl=document.getElementById('sg'),pad={l:0,r:0,g:0,b:0,vg:0,vb:0};
function setIn(b){document.body.classList.toggle('incar',!!b);pad.l=pad.r=pad.g=pad.b=pad.vg=pad.vb=0;joy.x=joy.y=0;kn.style.transform='';for(const id of ['pg','pb']){const el=document.getElementById(id);if(el){el.style.setProperty('--press','0');el.style.setProperty('--fill','0%');el.dataset.pct='0%'}}}
for(const[id,k]of[['sl','l'],['sr','r']]){const e=document.getElementById(id);e.addEventListener('pointerdown',ev=>{ev.preventDefault();pad[k]=1});for(const t of['pointerup','pointercancel','pointerleave'])e.addEventListener(t,()=>{pad[k]=0})}
function pedalValue(e,ev){const r=e.getBoundingClientRect(),v=Math.max(0,Math.min(1,(r.bottom-ev.clientY)/Math.max(1,r.height)));pad[e.id==='pg'?'g':'b']=v}
for(const id of ['pg','pb']){const e=document.getElementById(id);e.addEventListener('pointerdown',ev=>{ev.preventDefault();ev.stopPropagation();try{e.setPointerCapture(ev.pointerId)}catch(_){}pedalValue(e,ev)});e.addEventListener('pointermove',ev=>{if(e.hasPointerCapture&&e.hasPointerCapture(ev.pointerId))pedalValue(e,ev)});const release=ev=>{if(e.hasPointerCapture&&e.hasPointerCapture(ev.pointerId)){try{e.releasePointerCapture(ev.pointerId)}catch(_){}}pad[id==='pg'?'g':'b']=0};e.addEventListener('pointerup',release);e.addEventListener('pointercancel',release);e.addEventListener('lostpointercapture',()=>{pad[id==='pg'?'g':'b']=0})}
function flares(g){const pm=g.children[0].material,bk=M(0x111111);for(const sx of[-1,1])for(const sz of[-1,1]){const t=new THREE.Mesh(new THREE.TorusGeometry(.6,.08,6,16,PI),pm);t.rotation.y=PI/2;t.position.set(sx*1.07,.45,sz*1.45);t.castShadow=true;g.add(t)}
const f=new THREE.Mesh(new THREE.BoxGeometry(.05,.12,.3),bk);f.position.set(0,1.68,-.55);g.add(f)}
function mkTruck(col){const g=new THREE.Group(),paint=new THREE.MeshPhysicalMaterial({color:col,metalness:.5,roughness:.3,clearcoat:1,clearcoatRoughness:.08,envMap:ENV,envMapIntensity:1.2}),glass=M(0x0d1620,{metalness:.95,roughness:.04,envMap:ENV,envMapIntensity:1.6}),blk=M(0x111111,{roughness:.6}),chr=M(0xd8dde4,{metalness:1,roughness:.2}),rm2=M(0xc8ccd2,{metalness:1,roughness:.25}),hm=M(0xffffcc,{emissive:0xffee99,emissiveIntensity:1.5}),tlm=M(0xff2020,{emissive:0xff0000,emissiveIntensity:1.2});
const ext=(pts,w,mat,bv)=>{const s=new THREE.Shape();pts.forEach(([x,y],i)=>i?s.lineTo(x,y):s.moveTo(x,y));const geo=new THREE.ExtrudeGeometry(s,{depth:w,bevelEnabled:true,bevelThickness:bv,bevelSize:bv,bevelSegments:3});geo.translate(0,0,-w/2);geo.rotateY(-PI/2);const m=new THREE.Mesh(geo,mat);m.castShadow=true;g.add(m)},bx=(w,h,d,m,x,y,z)=>{const q=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);q.position.set(x,y,z);q.castShadow=true;g.add(q)};
ext([[-2.8,.78],[-2.8,1.55],[-.75,1.55],[-.75,1.6],[1.35,1.6],[2.15,1.55],[2.8,1.35],[2.8,.78]],2,paint,.1);ext([[-.7,1.6],[-.5,2.4],[1,2.45],[1.5,1.6]],1.8,glass,.06);bx(1.8,.1,1.55,paint,0,2.5,.35);
bx(1.75,.05,2.05,blk,0,1.7,-1.8);bx(2,.45,.1,paint,0,1.9,-2.8);bx(2,.45,.1,paint,0,1.9,-.8);
bx(2,.12,.12,chr,0,.95,2.95);bx(1.5,.1,.1,chr,0,1.4,2.9);bx(1.3,.36,.05,blk,0,1.1,2.86);bx(1.6,.1,.18,hm,0,2.6,1.1);
for(const z of[-.3,.3,.9])bx(1.7,.05,.05,blk,0,2.59,z);bx(.1,1.4,.1,blk,-1.08,1.9,1.35);bx(.14,.14,.2,blk,-1.08,2.6,1.4);
for(const s of[-1,1]){bx(.2,.08,2.2,blk,s*1.2,.9,.3);bx(.1,.45,2.1,paint,s,1.9,-1.8);bx(.1,.6,.1,chr,s*.8,1.15,2.92);bx(.5,.2,.06,blk,s*.85,1.3,2.84);bx(.4,.12,.04,hm,s*.85,1.3,2.88);bx(.2,.12,.1,paint,s*1.18,2.05,.8);bx(.14,.5,.05,tlm,s*.9,1.3,-2.84)}
g.wh=[];for(const sx of[-1,1])for(const sz of[-1,1]){const ar=new THREE.Mesh(new THREE.CylinderGeometry(.85,.85,.04,16),blk);ar.rotation.z=PI/2;ar.position.set(sx*1.12,.7,sz*1.75);g.add(ar);
const fl=new THREE.Mesh(new THREE.TorusGeometry(.78,.09,6,18,PI),blk);fl.rotation.y=PI/2;fl.position.set(sx*1.14,.62,sz*1.75);g.add(fl);
const p=new THREE.Group(),s=new THREE.Group();p.position.set(sx*1.15,.62,sz*1.75);const t=new THREE.Mesh(new THREE.CylinderGeometry(.62,.62,.46,20),blk),r=new THREE.Mesh(new THREE.CylinderGeometry(.38,.38,.48,12),M(0x333840,{metalness:.9,roughness:.4}));t.rotation.z=r.rotation.z=PI/2;t.castShadow=true;s.add(t,r);
for(let k=0;k<5;k++){const q=new THREE.Mesh(new THREE.BoxGeometry(.5,.06,.7),rm2);q.rotation.x=k*PI/5;s.add(q)}
const cal=new THREE.Mesh(new THREE.BoxGeometry(.06,.22,.34),M(0xd01818));cal.position.set(sx*.25,.22,.15);p.add(s,cal);g.add(p);g.wh.push({p,s,f:sz>0,y0:.62,r:.62})}
g.tlm=tlm;g.tk=1;dress(g,1);return g}
// v8: tonal engine, better models
function genTab(nc,am,ref,fm,tau,att){const N=4096,tab=new Float32Array(N),dt=120/ref/N,M2=Math.min(N,Math.ceil(.035/dt));
for(let k=0;k<nc;k++){const s0=Math.floor(k*N/nc),v=1+((k*37)%11-5)*.016;for(let j=0;j<M2;j++){const t=j*dt,e=(1-Math.exp(-t/att))*Math.exp(-t/tau);tab[(s0+j)%N]+=am[k]*e*(Math.sin(6.283*fm[0]*v*t)+.6*Math.sin(6.283*fm[1]*v*t+.5)+.35*Math.sin(6.283*fm[2]*v*t+1.2)+.2*Math.sin(6.283*fm[3]*v*t+2))}}
let mx=0;for(let i=0;i<N;i++)mx=Math.max(mx,Math.abs(tab[i]));for(let i=0;i<N;i++)tab[i]*=.8/mx;return tab}
function initAudio(){if(AC){AC.resume();return}AC=new(window.AudioContext||window.webkitAudioContext)();const sr=AC.sampleRate;
mg=AC.createGain();mg.gain.value=.85;const cp=AC.createDynamicsCompressor();cp.threshold.value=-18;cp.ratio.value=4;mg.connect(cp);cp.connect(AC.destination);
nb=AC.createBuffer(1,sr,sr);{const d=nb.getChannelData(0);for(let i=0;i<sr;i++)d[i]=R()*2-1}
const a8=[1,.7,.95,.6,.9,.75,1,.65],a4=[1,.85,.95,.8],RV=[1000,3000,6000],RD=[700,2000,4000],
TV=RV.map(r=>genTab(8,a8,r,[140,310,720,1500],.006,.0003)),TD=RD.map(r=>genTab(4,a4,r,[110,240,560,1800],.004,.0002));
const P2=AC.createScriptProcessor(2048,0,1);let ph=0,gn=0,sm=0,rp=900,jt=0,cn=0;
P2.onaudioprocess=e=>{const o=e.outputBuffer.getChannelData(0),dz=E.d,TB=dz?TD:TV,rf=dz?RD:RV;
for(let n=0;n<o.length;n++){sm+=(E.th-sm)*.0006;gn+=((E.on?(E.sv===undefined?1:E.sv):0)-gn)*.0008;rp+=(E.rpm-rp)*.0015;if(((cn++)&511)==0)jt=(Math.random()-.5)*.006*(1-sm*.7);
ph+=rp*(1+jt)/120/sr;ph-=Math.floor(ph);const rr=Math.max(rf[0],Math.min(rf[2],rp));let a,b,w;if(rr<rf[1]){a=0;b=1;w=(rr-rf[0])/(rf[1]-rf[0])}else{a=1;b=2;w=(rr-rf[1])/(rf[2]-rf[1])}
const p=ph*4096,i0=p|0,fr=p-i0,i1=(i0+1)&4095,y=(TB[a][i0]*(1-fr)+TB[a][i1]*fr)*(1-w)+(TB[b][i0]*(1-fr)+TB[b][i1]*fr)*w;
o[n]=Math.tanh(y*(1.1+sm*.9)*1.3)*.55*gn*(.4+.6*sm)+(Math.random()*2-1)*.003*gn}};
lp=AC.createBiquadFilter();lp.type='lowpass';lp.Q.value=.7;lp.frequency.value=2500;P2.connect(lp);lp.connect(mg);
tw=AC.createOscillator();tbg=AC.createGain();tbg.gain.value=0;tw.connect(tbg);tbg.connect(mg);tw.start()}
function snd(c,th){if(!AC)return;const t=AC.currentTime,r=c.rpm,tk=c.tk?1:0;E.rpm=tk?r*.62:r;E.d=tk;E.th=th;E.on=1;mg.gain.setTargetAtTime(sport?1:.85,t,.2);lp.frequency.setTargetAtTime((1400+E.rpm*.75+th*2200)*(sport?1.2:1),t,.06);tw.frequency.setTargetAtTime(1800+c.bo*5500,t,.05);tbg.gain.setTargetAtTime(c.bo*.035*(r/7000)*(tk?.4:1),t,.08)}
function engOff(){FL.forEach(m=>m.visible=false);FLT.intensity=0;HL.intensity=0;shEl.style.display='none';E.on=0;if(!AC)return;tbg.gain.setTargetAtTime(0,AC.currentTime,.1)}
function mkCar(col){const g=new THREE.Group(),paint=new THREE.MeshPhysicalMaterial({color:col,metalness:.6,roughness:.25,clearcoat:1,clearcoatRoughness:.06,envMap:ENV,envMapIntensity:1.3}),glass=M(0x0d1620,{metalness:.95,roughness:.04,envMap:ENV,envMapIntensity:1.6}),blk=M(0x111111,{roughness:.6}),rm2=M(0xc8ccd2,{metalness:1,roughness:.25}),stm=M([0xf2f2f2,0xe8b020].includes(col)?0x111111:0xf4f4f4,{roughness:.4});
const ext=(sh,w,mat,bv,dy)=>{const geo=new THREE.ExtrudeGeometry(sh,{depth:w,bevelEnabled:true,bevelThickness:bv,bevelSize:bv,bevelSegments:6,curveSegments:16});geo.translate(0,dy||0,-w/2);geo.rotateY(-PI/2);const m=new THREE.Mesh(geo,mat);m.castShadow=true;g.add(m)},bx=(w,h,d,m,x,y,z)=>{const q=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);q.position.set(x,y,z);q.castShadow=true;g.add(q)},Sh=()=>new THREE.Shape();
let s=Sh();s.moveTo(-2.3,.42);s.lineTo(-2.3,.92);s.quadraticCurveTo(-2.25,1.06,-1.7,1.08);s.lineTo(-1.2,1.09);s.lineTo(.9,1.09);s.quadraticCurveTo(1.8,1.06,2.3,.74);s.lineTo(2.3,.44);s.quadraticCurveTo(2.25,.38,2.05,.38);s.lineTo(-2.05,.38);s.quadraticCurveTo(-2.3,.38,-2.3,.42);ext(s,1.8,paint,.12);
s=Sh();s.moveTo(-1.3,1.08);s.quadraticCurveTo(-1,1.6,-.35,1.62);s.lineTo(.4,1.62);s.quadraticCurveTo(.95,1.58,1.2,1.08);ext(s,1.5,glass,.06);
s=Sh();s.moveTo(-.62,1.58);s.quadraticCurveTo(-.45,1.66,-.2,1.67);s.lineTo(.4,1.67);s.quadraticCurveTo(.68,1.64,.8,1.58);s.lineTo(-.62,1.58);ext(s,1.5,paint,.03);
s=Sh();s.moveTo(-2.28,.96);s.quadraticCurveTo(-2.25,1.075,-1.7,1.095);s.lineTo(-1.2,1.105);s.lineTo(.9,1.105);s.quadraticCurveTo(1.8,1.075,2.26,.76);s.lineTo(2.26,.72);s.quadraticCurveTo(1.8,1.03,.9,1.065);s.lineTo(-1.2,1.065);s.lineTo(-1.7,1.055);s.quadraticCurveTo(-2.22,1.03,-2.28,.92);s.lineTo(-2.28,.96);ext(s,.34,stm,.01,.12);bx(.34,.012,1.2,stm,0,1.718,.1);
bx(1.7,.08,.5,paint,0,1.32,-2.15);bx(1.9,.06,.4,blk,0,.32,2.35);bx(1.4,.16,.3,blk,0,.34,-2.35);bx(1,.18,.05,blk,0,.58,2.46);for(let i=0;i<3;i++)bx(.9,.015,.06,M(0xd8dde4,{metalness:1,roughness:.2}),0,.52+i*.06,2.5);
const hm=M(0xffffcc,{emissive:0xffee99,emissiveIntensity:1.5});
for(const q of[-1,1]){bx(.08,.3,.1,blk,q*.6,1.15,-2.1);bx(.2,.12,.1,paint,q*1.05,1.15,.7);bx(.55,.16,.06,blk,q*.7,.86,2.43);bx(.45,.1,.04,hm,q*.7,.86,2.47);bx(.4,.03,.04,hm,q*.7,.74,2.47);bx(.08,.14,2.1,blk,q*1.04,.42,0);bx(.02,.5,.03,blk,q*1.03,.78,.15);bx(.02,.04,.3,blk,q*1.03,.95,-.2);
const p=new THREE.Mesh(new THREE.CylinderGeometry(.1,.1,.3,10),M(0xbbbbbb,{metalness:1,roughness:.2}));p.rotation.x=PI/2;p.position.set(q*.7,.5,-2.4);g.add(p)}
const tlm=M(0xff2020,{emissive:0xff0000,emissiveIntensity:1.2});bx(1.5,.1,.05,tlm,0,.9,-2.44);g.tlm=tlm;
g.wh=[];for(const sx of[-1,1])for(const sz of[-1,1]){const ar=new THREE.Mesh(new THREE.CylinderGeometry(.62,.62,.04,16),blk);ar.rotation.z=PI/2;ar.position.set(sx*1.04,.5,sz*1.45);g.add(ar);
const p=new THREE.Group(),sp=new THREE.Group();p.position.set(sx*1.02,.45,sz*1.45);const t=new THREE.Mesh(new THREE.CylinderGeometry(.47,.47,.34,20),blk),r=new THREE.Mesh(new THREE.CylinderGeometry(.3,.3,.36,12),M(0x333840,{metalness:.9,roughness:.4}));t.rotation.z=r.rotation.z=PI/2;t.castShadow=true;sp.add(t,r);
for(let k=0;k<5;k++){const q=new THREE.Mesh(new THREE.BoxGeometry(.4,.06,.54),rm2);q.rotation.x=k*PI/5;sp.add(q)}
const cal=new THREE.Mesh(new THREE.BoxGeometry(.06,.18,.28),M(0xd01818));cal.position.set(sx*.2,.17,.12);p.add(sp,cal);g.add(p);g.wh.push({p,s:sp,f:sz>0})}
flares(g);dress(g,0);addHood(g,0);try{mergeCar(g)}catch(e){}return g}
function mkTruck(col){const g=new THREE.Group(),paint=new THREE.MeshPhysicalMaterial({color:col,metalness:.5,roughness:.3,clearcoat:1,clearcoatRoughness:.08,envMap:ENV,envMapIntensity:1.2}),glass=M(0x0d1620,{metalness:.95,roughness:.04,envMap:ENV,envMapIntensity:1.6}),blk=M(0x111111,{roughness:.6}),chr=M(0xd8dde4,{metalness:1,roughness:.2}),rm2=M(0xc8ccd2,{metalness:1,roughness:.25}),hm=M(0xffffcc,{emissive:0xffee99,emissiveIntensity:1.5}),tlm=M(0xff2020,{emissive:0xff0000,emissiveIntensity:1.2}),lin=M(0x2a2d33,{roughness:.9});
const ext=(sh,w,mat,bv)=>{const geo=new THREE.ExtrudeGeometry(sh,{depth:w,bevelEnabled:true,bevelThickness:bv,bevelSize:bv,bevelSegments:6,curveSegments:16});geo.translate(0,0,-w/2);geo.rotateY(-PI/2);const m=new THREE.Mesh(geo,mat);m.castShadow=true;g.add(m)},bx=(w,h,d,m,x,y,z)=>{const q=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);q.position.set(x,y,z);q.castShadow=true;g.add(q)},Sh=()=>new THREE.Shape();
let s=Sh();s.moveTo(-2.8,.78);s.lineTo(-2.8,1.55);s.lineTo(-.75,1.55);s.lineTo(-.75,1.62);s.lineTo(1.3,1.62);s.quadraticCurveTo(2.2,1.66,2.8,1.3);s.lineTo(2.8,.78);s.lineTo(-2.8,.78);ext(s,2,paint,.1);
s=Sh();s.moveTo(-.7,1.62);s.quadraticCurveTo(-.6,2.4,-.15,2.44);s.lineTo(.9,2.46);s.quadraticCurveTo(1.35,2.3,1.55,1.62);ext(s,1.8,glass,.06);
s=Sh();s.moveTo(-.45,2.4);s.quadraticCurveTo(-.3,2.52,-.1,2.53);s.lineTo(.9,2.55);s.quadraticCurveTo(1.25,2.5,1.3,2.4);s.lineTo(-.45,2.4);ext(s,1.8,paint,.04);
bx(1.75,.05,2.05,blk,0,1.72,-1.8);for(let i=0;i<6;i++)bx(1.7,.02,.07,lin,0,1.755,-2.7+i*.36);bx(2,.45,.1,paint,0,1.9,-2.8);bx(2,.45,.1,paint,0,1.9,-.8);bx(.5,.06,.04,chr,0,2.05,-2.87);
bx(2.1,.28,.2,blk,0,.92,2.83);bx(2.1,.2,.12,chr,0,.9,-2.9);bx(1.3,.4,.06,blk,0,1.3,2.84);for(let i=0;i<3;i++)bx(1.2,.03,.04,chr,0,1.18+i*.12,2.88);
const bd=new THREE.Mesh(new THREE.CylinderGeometry(.1,.1,.02,16),chr);bd.rotation.x=PI/2;bd.position.set(0,1.3,2.9);g.add(bd);
bx(1.6,.1,.18,hm,0,2.62,1.1);for(const z of[-.3,.3,.9])bx(1.7,.05,.05,blk,0,2.62,z);bx(.1,1.4,.1,blk,-1.08,1.9,1.35);bx(.14,.14,.2,blk,-1.08,2.6,1.4);
for(const q of[-1,1]){bx(.2,.08,2.2,blk,q*1.2,.9,.3);bx(.1,.45,2.1,paint,q,1.9,-1.8);bx(.04,.4,2,lin,q*.93,1.9,-1.8);bx(.1,.6,.1,chr,q*.8,1.15,2.92);bx(.55,.22,.06,blk,q*.85,1.45,2.82);bx(.45,.12,.04,hm,q*.85,1.45,2.86);bx(.2,.1,.05,hm,q*.75,.95,2.93);bx(.2,.12,.1,paint,q*1.18,2.05,.8);bx(.14,.5,.05,tlm,q*.9,1.3,-2.84);bx(.1,.1,.2,M(0xcc1111),q*.6,.8,2.97)}
g.wh=[];for(const sx of[-1,1])for(const sz of[-1,1]){const ar=new THREE.Mesh(new THREE.CylinderGeometry(.85,.85,.04,16),blk);ar.rotation.z=PI/2;ar.position.set(sx*1.12,.7,sz*1.75);g.add(ar);
const fl=new THREE.Mesh(new THREE.TorusGeometry(.78,.09,6,18,PI),blk);fl.rotation.y=PI/2;fl.position.set(sx*1.14,.62,sz*1.75);g.add(fl);
const p=new THREE.Group(),sp=new THREE.Group();p.position.set(sx*1.15,.62,sz*1.75);const t=new THREE.Mesh(new THREE.CylinderGeometry(.62,.62,.46,22),blk),r=new THREE.Mesh(new THREE.CylinderGeometry(.38,.38,.48,12),M(0x333840,{metalness:.9,roughness:.4}));t.rotation.z=r.rotation.z=PI/2;t.castShadow=true;sp.add(t,r);
for(let k=0;k<5;k++){const q=new THREE.Mesh(new THREE.BoxGeometry(.5,.06,.7),rm2);q.rotation.x=k*PI/5;sp.add(q)}
const cal=new THREE.Mesh(new THREE.BoxGeometry(.06,.22,.34),M(0xd01818));cal.position.set(sx*.25,.22,.15);p.add(sp,cal);g.add(p);g.wh.push({p,s:sp,f:sz>0,y0:.62,r:.62})}
g.tlm=tlm;g.tk=1;dress(g,1);return g}
// v10: real engine recording
let SMP=null,smpLoading=false;
function loadEng(){if(SMP||smpLoading||!AC||!window.ENGW)return;smpLoading=true;try{const bin=atob(window.ENGW),u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);
AC.decodeAudioData(u.buffer,buf=>{const src=AC.createBufferSource();src.buffer=buf;src.loop=true;const lpf=AC.createBiquadFilter();lpf.type='lowpass';lpf.frequency.value=3000;lpf.Q.value=.5;const ws=AC.createWaveShaper(),cv3=new Float32Array(256);for(let i=0;i<256;i++)cv3[i]=Math.tanh((i/128-1)*1.6);ws.curve=cv3;const g=AC.createGain();g.gain.value=0;const eq1=AC.createBiquadFilter();eq1.type='lowshelf';eq1.frequency.value=220;eq1.gain.value=7;const eq2=AC.createBiquadFilter();eq2.type='highshelf';eq2.frequency.value=1500;eq2.gain.value=-7;src.connect(ws);ws.connect(eq1);eq1.connect(eq2);eq2.connect(lpf);lpf.connect(g);g.connect(mg);src.start();const s2=AC.createBufferSource();s2.buffer=buf;s2.loop=true;const l2=AC.createBiquadFilter();l2.type='lowpass';l2.frequency.value=500;const g2=AC.createGain();g2.gain.value=0;s2.connect(l2);l2.connect(g2);g2.connect(mg);s2.start(0,1.3);SMP={src,lp:lpf,g,s2,g2}},()=>{smpLoading=false})}catch(e){smpLoading=false}}
let starterVoice=null,starterToken=0,starterTimer=0;
function fadeStarter(){if(!starterVoice||!AC)return;const v=starterVoice;starterVoice=null;const t=AC.currentTime;v.out.gain.cancelScheduledValues(t);v.out.gain.setTargetAtTime(0,t,.045);for(const n of v.nodes)n.stop(t+.2)}
function crankSound(c,duration){const t=AC.currentTime,tk=!!c.tk,sedan=c.cid==='sd1',base=tk?32:sedan?55:43,rate=tk?1.05:(sedan ? .82 : 1);
const out=AC.createGain(),filter=AC.createBiquadFilter(),osc=AC.createOscillator(),harm=AC.createOscillator(),noise=AC.createBufferSource(),nf=AC.createBiquadFilter(),ng=AC.createGain(),mod=AC.createOscillator(),mgain=AC.createGain();
filter.type='lowpass';filter.frequency.value=tk?420:620;out.gain.setValueAtTime(0,t);out.gain.linearRampToValueAtTime(.2,t+.06);out.gain.setValueAtTime(.2,t+duration*.72);out.gain.linearRampToValueAtTime(0,t+duration);
osc.type='sawtooth';osc.frequency.setValueAtTime(base,t);osc.frequency.linearRampToValueAtTime(base*rate,t+duration*.7);harm.type='square';harm.frequency.setValueAtTime(base*2,t);harm.frequency.linearRampToValueAtTime(base*rate*2,t+duration*.7);
nf.type='bandpass';nf.frequency.value=tk?760:1050;nf.Q.value=.7;ng.gain.value=tk?.035:.055;noise.buffer=nb;noise.loop=true;
mod.frequency.value=tk?8:11;mgain.gain.value=.025;mod.connect(mgain);mgain.connect(out.gain);
osc.connect(filter);harm.connect(filter);filter.connect(out);noise.connect(nf);nf.connect(ng);ng.connect(out);out.connect(mg);
const nodes=[osc,harm,noise,mod];for(const n of nodes)n.start(t);starterVoice={out,nodes}}
function startEng(c){if(!AC||!c)return false;loadEng();if(c.ign){E.hold=0;return true}if(c.igBusy)return false;
if(c.fuel<=0||c.hp<=0||c.wreck)return false;
const tk=!!c.tk,duration=tk ? 1.05 : (c.cid==='sd1' ? .7 : .84),failed=c.hp<30&&R()<.3,token=++starterToken;c.igBusy=1;E.hold=1;crankSound(c,duration);
starterTimer=setTimeout(()=>{if(token!==starterToken)return;starterTimer=0;const stillValid=car===c&&c.igBusy&&c.fuel>0&&c.hp>0&&!c.wreck;c.igBusy=0;fadeStarter();
if(stillValid&&!failed){c.ign=1;c.rpm=900;E.blendStart=AC.currentTime;E.hold=0}else{E.hold=1;if(stillValid&&failed)toast('⚠️ لم يشتغل المحرك، جرّب مرة أخرى',2)}},duration*1000);return true}
function cancelEngineStart(c){starterToken++;if(starterTimer){clearTimeout(starterTimer);starterTimer=0}if(c)c.igBusy=0;fadeStarter();E.hold=1}
function stopEngineSound(c){cancelEngineStart(c);if(!AC)return;const t=AC.currentTime,o=AC.createOscillator(),g=AC.createGain(),f=AC.createBiquadFilter();o.type='sine';o.frequency.setValueAtTime(c&&c.tk?68:96,t);o.frequency.exponentialRampToValueAtTime(24,t+.32);f.type='lowpass';f.frequency.value=190;g.gain.setValueAtTime(.1,t);g.gain.exponentialRampToValueAtTime(.001,t+.34);o.connect(f);f.connect(g);g.connect(mg);o.start(t);o.stop(t+.36)}
function snd(c,th){if(!AC)return;const t=AC.currentTime,r=c.rpm,tk=c.tk?1:0;E.rpm=tk?r*.62:r;E.d=tk;E.th=th;E.on=(E.hold||SMP)?0:1;mg.gain.setTargetAtTime(sport?1:.85,t,.2);lp.frequency.setTargetAtTime((1400+E.rpm*.75+th*2200)*(sport?1.2:1),t,.06);tw.frequency.setTargetAtTime(1800+c.bo*5500,t,.05);tbg.gain.setTargetAtTime(c.bo*.035*(r/7000)*(tk?.4:1),t,.08);
if(SMP){const x=tk?Math.max(0,Math.min(1,(E.rpm-560)/3940)):Math.max(0,Math.min(1,(r-900)/6400)),fp=tk?90+170*Math.pow(x,.9):110+310*Math.pow(x,.9);
SMP.src.playbackRate.setTargetAtTime(fp/193,t,.05);SMP.lp.frequency.setTargetAtTime((1500+x*5500+th*3000)*(sport?1.3:1),t,.06);
SMP.g.gain.setTargetAtTime(E.hold?0:(.35+.65*Math.max(th,.15))*1.8*(shiftT>0&&th>.3?.4:1)*(sport?1.25:1),t,.05)}}
function engOff(){FL.forEach(m=>m.visible=false);FLT.intensity=0;HL.intensity=0;shEl.style.display='none';E.on=0;if(!AC)return;const t=AC.currentTime;tbg.gain.setTargetAtTime(0,t,.1);if(SMP){SMP.g.gain.setTargetAtTime(0,t,.08);SMP.g2.gain.setTargetAtTime(0,t,.08)}}
// v11: steady idle sound, real Hilux shape
function snd(c,th){if(!AC)return;const t=AC.currentTime,tk=c.tk?1:0,dt=Math.min(.1,t-(snd.lt||t));snd.lt=t;
const target=Math.max(850,Math.min(7600,c.rpm||900)),isManual=!!manual,rise=isManual?15:11,fall=isManual?4.2:3.4;
snd.r=snd.r||900;snd.r+=(target-snd.r)*Math.min(1,dt*(target>snd.r?rise:fall));
const r=snd.r,er=tk?r*.62:r,ld=Math.max(0,Math.min(1,(th-.025)/.42)),x=tk?Math.max(0,Math.min(1,(er-560)/3940)):Math.max(0,Math.min(1,(r-900)/6400));
E.rpm=er;E.d=tk;E.th=th;E.on=(E.hold||SMP)?0:1;E.sv=c.revActive?(c.revPulse?.95:.08):1;
const shiftDip=shiftT>0?(isManual?.74:.84):1,exh=c.tun&&c.tun.exh===2?1.12:c.tun&&c.tun.exh===1?.82:1;
mg.gain.setTargetAtTime((sport?1:.85)*exh,t,.2);lp.frequency.setTargetAtTime((1250+er*.82+ld*850)*(sport?1.12:1),t,.07);tw.frequency.setTargetAtTime(1800+c.bo*5500,t,.05);tbg.gain.setTargetAtTime(c.bo*.025*(r/7000)*(tk?.35:1)*(1+(c.tun?c.tun.trb:0)*2),t,.1);
if(SMP){const fp=tk?72+112*Math.pow(x,.82):92+116*Math.pow(x,.82),blend=E.blendStart?Math.max(0,Math.min(1,(t-E.blendStart)/.65)):1;SMP.src.playbackRate.setTargetAtTime(fp/193,t,isManual?.045:.07);SMP.lp.frequency.setTargetAtTime((760+ld*780+x*720)*(sport?1.15:1),t,.07);
SMP.g.gain.setTargetAtTime(E.hold?0:(.38+.58*ld+.14*x*(1-ld))*blend*shiftDip*(sport?1.12:1)*(c.revActive?(c.revPulse?.95:.08):1),t,.045);SMP.s2.playbackRate.setTargetAtTime(fp/193*.5,t,.07);SMP.g2.gain.setTargetAtTime(E.hold?0:(.09+.17*ld)*blend*shiftDip*(sport?1.12:1)*(c.revActive?(c.revPulse?.95:.08):1),t,.05)}}
function mkTruck(col){const g=new THREE.Group(),paint=new THREE.MeshPhysicalMaterial({color:col,metalness:.5,roughness:.3,clearcoat:1,clearcoatRoughness:.08,envMap:ENV,envMapIntensity:1.2}),glass=M(0x0d1620,{metalness:.95,roughness:.04,envMap:ENV,envMapIntensity:1.6}),blk=M(0x111111,{roughness:.6}),chr=M(0xd8dde4,{metalness:1,roughness:.2}),rm2=M(0xc8ccd2,{metalness:1,roughness:.25}),hm=M(0xffffcc,{emissive:0xffee99,emissiveIntensity:1.5}),tlm=M(0xff2020,{emissive:0xff0000,emissiveIntensity:1.2}),lin=M(0x2a2d33,{roughness:.9});
const ext=(sh,w,mat,bv)=>{const geo=new THREE.ExtrudeGeometry(sh,{depth:w,bevelEnabled:true,bevelThickness:bv,bevelSize:bv,bevelSegments:6,curveSegments:16});geo.translate(0,0,-w/2);geo.rotateY(-PI/2);const m=new THREE.Mesh(geo,mat);m.castShadow=true;g.add(m)},bx=(w,h,d,m,x,y,z)=>{const q=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);q.position.set(x,y,z);q.castShadow=true;g.add(q)},Sh=()=>new THREE.Shape();
let s=Sh();s.moveTo(-2.65,.55);s.lineTo(-2.65,1);s.lineTo(-1.25,1);s.lineTo(-1.25,1.25);s.lineTo(.65,1.25);s.quadraticCurveTo(1.5,1.24,2.1,1.16);s.quadraticCurveTo(2.5,1.1,2.65,.98);s.lineTo(2.65,.55);s.lineTo(-2.65,.55);ext(s,1.65,paint,.1);
s=Sh();s.moveTo(-1.25,1.25);s.lineTo(-1.2,1.8);s.quadraticCurveTo(-1.15,1.9,-1,1.9);s.lineTo(0,1.9);s.quadraticCurveTo(.12,1.9,.25,1.78);s.lineTo(.65,1.25);s.lineTo(-1.25,1.25);ext(s,1.7,glass,.05);
s=Sh();s.moveTo(-1.18,1.84);s.quadraticCurveTo(-1.14,1.96,-.95,1.96);s.lineTo(.02,1.96);s.quadraticCurveTo(.15,1.95,.27,1.82);s.lineTo(-1.18,1.84);ext(s,1.72,paint,.04);
bx(1.15,.34,.06,blk,0,1,2.77);bx(1.2,.07,.05,chr,0,1.18,2.79);bx(1.2,.05,.05,chr,0,.84,2.79);const em=new THREE.Mesh(new THREE.CylinderGeometry(.09,.09,.02,18),chr);em.rotation.x=PI/2;em.scale.set(1.6,1,1);em.position.set(0,1,2.8);g.add(em);
bx(1.86,.26,.18,blk,0,.67,2.7);bx(1.2,.05,.06,chr,0,.54,2.78);bx(1.2,.05,.4,M(0x777777),0,.5,2.5);
bx(1.8,.33,.07,paint,0,1.165,-2.62);bx(1.7,.04,1.4,lin,0,1.02,-1.95);for(let i=0;i<5;i++)bx(1.65,.015,.06,blk,0,1.045,-2.6+i*.28);bx(1.9,.2,.12,chr,0,.75,-2.74);bx(.4,.1,.5,blk,0,1.3,-.2);
{const c=document.createElement('canvas');c.width=256;c.height=56;const x=c.getContext('2d');x.font='bold 44px system-ui,Arial';x.textAlign='center';x.textBaseline='middle';x.lineWidth=5;x.strokeStyle='#f4f4f4';x.strokeText('TOYOTA',128,30);x.fillStyle='#c01820';x.fillText('TOYOTA',128,30);const m=new THREE.Mesh(new THREE.PlaneGeometry(1.1,.24),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(c),transparent:true,depthWrite:false}));m.position.set(0,1.2,-2.665);m.rotation.y=PI;g.add(m)}
for(const q of[-1,1]){bx(.08,.33,1.4,paint,q*.88,1.165,-1.95);bx(.1,.03,1.4,blk,q*.88,1.34,-1.95);bx(.04,.6,.06,blk,q*.9,1.55,-.4);bx(.02,.62,.03,blk,q*.93,.93,.15);bx(.02,.62,.03,blk,q*.93,.93,-.5);bx(.02,.03,1.9,chr,q*.93,1.26,-.3);bx(.02,.04,.18,chr,q*.93,1.12,.05);bx(.02,.04,.18,chr,q*.93,1.12,-.7);
bx(.14,.1,.2,paint,q*1.02,1.4,.5);bx(.1,.04,.04,blk,q*.97,1.36,.55);bx(.14,.06,1.7,blk,q*.98,.58,-.35);
bx(.5,.18,.07,blk,q*.72,1.08,2.74);bx(.42,.1,.05,hm,q*.72,1.08,2.78);bx(.2,.1,.05,hm,q*.7,.67,2.8);bx(.1,.1,.2,M(0xcc1111),q*.5,.55,2.8);
bx(.14,.42,.08,tlm,q*.8,1.15,-2.68);bx(.14,.1,.08,M(0xffffff,{emissive:0xffffff,emissiveIntensity:.6}),q*.8,.94,-2.68)}
g.wh=[];for(const sx of[-1,1])for(const sz of[-1,1]){const zz=sz>0?1.75:-1.4;const ar=new THREE.Mesh(new THREE.CylinderGeometry(.5,.5,.03,16),blk);ar.rotation.z=PI/2;ar.position.set(sx*.935,.42,zz);g.add(ar);
const fl=new THREE.Mesh(new THREE.TorusGeometry(.5,.06,6,18,PI),blk);fl.rotation.y=PI/2;fl.position.set(sx*.95,.4,zz);g.add(fl);
const p=new THREE.Group(),sp=new THREE.Group();p.position.set(sx*.9,.4,zz);const t=new THREE.Mesh(new THREE.CylinderGeometry(.4,.4,.3,22),blk),r=new THREE.Mesh(new THREE.CylinderGeometry(.27,.27,.32,12),M(0x333840,{metalness:.9,roughness:.4}));t.rotation.z=r.rotation.z=PI/2;t.castShadow=true;sp.add(t,r);
for(let k=0;k<5;k++){const q=new THREE.Mesh(new THREE.BoxGeometry(.34,.05,.46),rm2);q.rotation.x=k*PI/5;sp.add(q)}
const cal=new THREE.Mesh(new THREE.BoxGeometry(.05,.16,.22),M(0xd01818));cal.position.set(sx*.17,.14,.1);p.add(sp,cal);g.add(p);g.wh.push({p,s:sp,f:sz>0,y0:.4,r:.4})}
g.tlm=tlm;g.tk=1;dress(g,1);return g}
// v12: narrow car hitbox
function push(p,r){let c=0;const ow=cars.find(q=>q.position===p),
res=(q,rr)=>{let h=0;for(const b of boxes){const x=q.x,z=q.z;if(x>b.x0-rr&&x<b.x1+rr&&z>b.z0-rr&&z<b.z1+rr){const o=[x-(b.x0-rr),b.x1+rr-x,z-(b.z0-rr),b.z1+rr-z],m=Math.min(...o),i=o.indexOf(m);if(i==0)q.x=b.x0-rr;else if(i==1)q.x=b.x1+rr;else if(i==2)q.z=b.z0-rr;else q.z=b.z1+rr;h=1}}
for(const o of circs){const dx=q.x-o.x,dz=q.z-o.z,m=o.r+rr,d2=dx*dx+dz*dz;if(d2<m*m){const d=Math.sqrt(d2)||.01;q.x=o.x+dx/d*m;q.z=o.z+dz/d*m;h=1}}return h};
if(ow){const S=Math.sin(ow.h),C=Math.cos(ow.h),rr=ow.tk?1.05:1,offs=ow.tk?[-2,-.7,.7,2]:[-1.5,0,1.5];for(const o of offs){const q={x:p.x+S*o,z:p.z+C*o},x0=q.x,z0=q.z;if(res(q,rr)){const dx=q.x-x0,dz=q.z-z0;p.x+=dx;p.z+=dz;c+=Math.hypot(dx,dz)}}}
else{const x0=p.x,z0=p.z;if(res(p,r))c+=Math.hypot(p.x-x0,p.z-z0)||.01}
const cc=q=>(q.tk?[-2,-.7,.7,2]:[-1.5,0,1.5]).map(o=>[q.position.x+Math.sin(q.h)*o,q.position.z+Math.cos(q.h)*o]);
for(const q of cars){if(q===ow||q.towedBy||(ow&&ow.towedCar===q))continue;const qc=cc(q);
if(ow){for(const a of cc(ow))for(const b of qc){const dx=a[0]-b[0],dz=a[1]-b[1],d2=dx*dx+dz*dz;if(d2<5.76){const d=Math.sqrt(d2)||.01,s=2.4-d;p.x+=dx/d*s*.5;p.z+=dz/d*s*.5;c+=s*.5;ow.s*=.9}}}
else for(const b of qc){const dx=p.x-b[0],dz=p.z-b[1],m=1.25+r,d2=dx*dx+dz*dz;if(d2<m*m){const d=Math.sqrt(d2)||.01;p.x=b[0]+dx/d*m;p.z=b[1]+dz/d*m;c+=.01}}}
return c}
// v13: reference vehicles
function decalTex(){const c=document.createElement('canvas');c.width=512;c.height=128;const x=c.getContext('2d');x.lineCap='round';
for(const[c1,w,p]of[['#b5532a',9,[10,95,160,25,300,100,500,40]],['#c9803f',5,[10,110,170,45,310,115,500,60]],['#a8442a',3,[30,70,190,10,330,80,500,25]]]){x.strokeStyle=c1;x.lineWidth=w;x.beginPath();x.moveTo(p[0],p[1]);x.bezierCurveTo(p[2],p[3],p[4],p[5],p[6],p[7]);x.stroke()}return new THREE.CanvasTexture(c)}
function mkTruck(col){const g=new THREE.Group(),paint=new THREE.MeshPhysicalMaterial({color:0xe4dcc6,metalness:.35,roughness:.4,clearcoat:.6,clearcoatRoughness:.2,envMap:ENV,envMapIntensity:.9}),glass=M(0x1b2a36,{metalness:.9,roughness:.06,envMap:ENV,envMapIntensity:1.4}),blk=M(0x151515,{roughness:.7}),chr=M(0xd8dde4,{metalness:1,roughness:.2}),wm=M(0xf2f2f2,{metalness:.3,roughness:.4}),hm=M(0xfff2cc,{emissive:0xffe9a0,emissiveIntensity:.8}),tlm=M(0xff2020,{emissive:0xff0000,emissiveIntensity:1.2}),lin=M(0x1e2024,{roughness:.9}),gry=M(0x3a3d44,{roughness:.6});
const ext=(sh,w,mat,bv)=>{const geo=new THREE.ExtrudeGeometry(sh,{depth:w,bevelEnabled:true,bevelThickness:bv,bevelSize:bv,bevelSegments:6,curveSegments:16});geo.translate(0,0,-w/2);geo.rotateY(-PI/2);const m=new THREE.Mesh(geo,mat);m.castShadow=true;g.add(m)},bx=(w,h,d,m,x,y,z)=>{const q=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);q.position.set(x,y,z);q.castShadow=true;g.add(q)},Sh=()=>new THREE.Shape();
let s=Sh();s.moveTo(-2.65,.55);s.lineTo(-2.65,1);s.lineTo(-.45,1);s.lineTo(-.45,1.22);s.lineTo(.8,1.22);s.quadraticCurveTo(1.6,1.2,2.1,1.12);s.quadraticCurveTo(2.5,1.07,2.65,.95);s.lineTo(2.65,.55);s.lineTo(-2.65,.55);ext(s,1.58,paint,.1);
s=Sh();s.moveTo(-.45,1.22);s.lineTo(-.4,1.7);s.quadraticCurveTo(-.36,1.8,-.2,1.8);s.lineTo(.18,1.8);s.quadraticCurveTo(.32,1.78,.42,1.6);s.lineTo(.8,1.22);s.lineTo(-.45,1.22);ext(s,1.6,glass,.05);
s=Sh();s.moveTo(-.43,1.74);s.quadraticCurveTo(-.4,1.86,-.2,1.86);s.lineTo(.17,1.86);s.quadraticCurveTo(.33,1.85,.45,1.68);s.lineTo(-.43,1.74);ext(s,1.64,paint,.04);
bx(1.5,.04,2.15,lin,0,1.02,-1.55);for(let i=0;i<7;i++)bx(1.45,.015,.06,blk,0,1.045,-2.55+i*.3);bx(1.64,.34,.07,paint,0,1.17,-2.62);bx(1.64,.34,.07,paint,0,1.17,-.5);bx(1.8,.2,.14,chr,0,.75,-2.72);
bx(.9,.32,.06,gry,0,1,2.74);const em=new THREE.Mesh(new THREE.CylinderGeometry(.08,.08,.02,18),chr);em.rotation.x=PI/2;em.scale.set(1.5,1,1);em.position.set(0,1.02,2.78);g.add(em);bx(1.8,.28,.2,blk,0,.66,2.7);
bx(1.5,.07,.07,chr,0,.7,2.9);bx(1.3,.07,.07,chr,0,1.25,2.84);for(const q of[-1,1]){bx(.07,.6,.07,chr,q*.65,.97,2.88);bx(.07,.55,.07,chr,q*.25,.95,2.88);bx(.6,.28,.07,M(0x8a8d93,{metalness:.6,roughness:.3}),q*.68,1.06,2.72);bx(.5,.18,.05,hm,q*.68,1.06,2.77);bx(.2,.1,.05,hm,q*.7,.66,2.8)}
for(const q of[-1,1]){bx(.08,.34,2.2,paint,q*.82,1.17,-1.55);bx(.1,.03,2.2,blk,q*.82,1.35,-1.55);bx(.02,.45,.03,blk,q*.9,.95,.2);bx(.02,.45,.03,blk,q*.9,.95,-.42);bx(.02,.04,.18,chr,q*.9,1.1,-.05);bx(.14,.1,.22,blk,q*.98,1.45,.72);bx(.1,.04,.05,blk,q*.93,1.4,.72);bx(.16,.05,1.4,M(0xb8bcc2,{metalness:.8,roughness:.3}),q*.93,.55,.15);bx(.14,.3,.07,tlm,q*.78,1.13,-2.66);
const dm=new THREE.Mesh(new THREE.PlaneGeometry(3.4,.85),new THREE.MeshBasicMaterial({map:decalTex(),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2}));dm.position.set(q*.905,.98,-.55);dm.rotation.y=q*PI/2;g.add(dm)}
g.wh=[];for(const sx of[-1,1])for(const sz of[-1,1]){const zz=sz>0?1.65:-1.35;const ar=new THREE.Mesh(new THREE.CylinderGeometry(.5,.5,.03,16),blk);ar.rotation.z=PI/2;ar.position.set(sx*.9,.45,zz);g.add(ar);
const fl=new THREE.Mesh(new THREE.TorusGeometry(.5,.05,6,18,PI),blk);fl.rotation.y=PI/2;fl.position.set(sx*.9,.41,zz);g.add(fl);
const p=new THREE.Group(),sp=new THREE.Group();p.position.set(sx*.86,.41,zz);const t=new THREE.Mesh(new THREE.CylinderGeometry(.41,.41,.28,22),blk),r=new THREE.Mesh(new THREE.CylinderGeometry(.28,.28,.3,12),wm);t.rotation.z=r.rotation.z=PI/2;t.castShadow=true;sp.add(t,r);
for(let k=0;k<3;k++){const q=new THREE.Mesh(new THREE.BoxGeometry(.31,.05,.5),M(0x9a9da3));q.rotation.x=k*PI/3;sp.add(q)}
p.add(sp);g.add(p);g.wh.push({p,s:sp,f:sz>0,y0:.41,r:.41})}
g.tlm=tlm;g.tk=1;dress(g,1);return g}
function mkTowTruck(){const g=new THREE.Group(),paint=new THREE.MeshPhysicalMaterial({color:0xd3d9df,metalness:.48,roughness:.32,clearcoat:.8,clearcoatRoughness:.12,envMap:ENV,envMapIntensity:1.1}),glass=M(0x152633,{metalness:.8,roughness:.12}),rub=M(0x121416,{roughness:.85}),metal=M(0x88919a,{metalness:.9,roughness:.3}),dark=M(0x292f35,{metalness:.65,roughness:.5}),head=M(0xfff0bd,{emissive:0xffe5a0,emissiveIntensity:1.15}),tail=M(0xd72323,{emissive:0x770808,emissiveIntensity:.7});
const bx=(w,h,d,m,x,y,z,p=g)=>{const q=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);q.position.set(x,y,z);q.castShadow=true;q.receiveShadow=true;p.add(q);return q};
const ext=(pts,w,m,bv)=>{const sh=new THREE.Shape();pts.forEach(([x,y],i)=>i?sh.lineTo(x,y):sh.moveTo(x,y));const ge=new THREE.ExtrudeGeometry(sh,{depth:w,bevelEnabled:true,bevelThickness:bv,bevelSize:bv,bevelSegments:3});ge.translate(0,0,-w/2);ge.rotateY(-PI/2);const q=new THREE.Mesh(ge,m);q.castShadow=true;q.receiveShadow=true;g.add(q);return q};
// Independent medium-duty cab, ladder chassis and tilting recovery deck; it is not the Hilux pickup model.
bx(1.75,.34,6.1,dark,0,.62,-1.05);for(const x of[-.72,.72])bx(.14,.28,6.2,metal,x,.56,-1.02);
ext([[-.05,.55],[-.05,1.42],[.12,1.72],[.48,1.96],[1.66,1.96],[2.28,1.32],[2.48,1.2],[2.48,.55]],1.92,paint,.07);
bx(1.82,.42,1.35,paint,0,.82,2.52);bx(1.82,.1,.16,dark,0,.58,2.97);bx(1.9,.2,.16,metal,0,.74,2.97);
bx(1.02,.36,.06,dark,0,1.04,3.015);for(let i=0;i<8;i++)bx(.045,.31,.015,metal,-.43+i*.123,1.04,3.055);
for(const x of[-1,1]){bx(.43,.2,.08,head,x*.65,1.16,3.02);bx(.25,.12,.08,head,x*.72,.87,3.02);bx(.38,.09,.08,dark,x*.68,.66,3.03);
bx(.04,.44,.74,glass,x*.968,1.56,1.24);bx(.04,.05,.82,metal,x*.985,1.76,1.18);bx(.04,.05,.82,metal,x*.985,1.34,1.18);
bx(.07,.08,.54,paint,x*1.12,1.5,2.12);bx(.05,.06,.36,dark,x*1.31,1.55,2.18);bx(.035,.035,.23,glass,x*1.34,1.55,2.18);
bx(.07,.08,.06,metal,x*1.015,1.08,.56);bx(.03,.16,.03,dark,x*1.02,.97,.56);
const mirror=new THREE.Group();mirror.position.set(x*1.02,1.62,2.12);bx(.16,.18,.12,paint,x*.16,0,0,mirror);bx(.012,.12,.08,glass,x*.16,.01,.067,mirror);g.add(mirror)}
const wind=new THREE.Mesh(new THREE.PlaneGeometry(1.52,.62),glass);wind.position.set(0,1.62,2.13);wind.rotation.x=-.35;g.add(wind);
bx(1.35,.32,.045,glass,0,1.6,-.085);
for(const x of[-.53,.53]){const seat=bx(.42,.52,.45,dark,x,1.04,.5);seat.rotation.x=-.08;bx(.34,.08,.3,metal,x,.79,.57)}
bx(.42,.035,.42,dark,0,1.03,.86);const wheel=new THREE.Mesh(new THREE.TorusGeometry(.19,.035,6,16),metal);wheel.position.set(.35,1.27,1.04);wheel.rotation.y=PI/2;g.add(wheel);
// Rear steel subframe, hazard-striped side rails and hinged loading ramps.
for(const x of[-.89,.89]){bx(.12,.25,4.55,metal,x,1.03,-2.62);bx(.09,.15,4.38,paint,x,1.19,-2.56);
for(let z=-4.5;z<-.45;z+=.42)bx(.11,.08,.055,dark,x,1.29,z)}
bx(1.92,.17,.19,metal,0,.97,-4.88);bx(1.92,.16,.18,metal,0,.97,-.34);
bx(1.68,.11,4.45,dark,0,1.2,-2.58);for(let z=-4.62;z<-.45;z+=.3)bx(1.66,.018,.045,metal,0,1.263,z);
const stripe=M(0xf1bd32,{roughness:.58});for(const x of[-.82,.82])for(let i=0;i<8;i++){const m=bx(.018,.014,.28,stripe,x,1.282,-4.35+i*.48);m.rotation.y=x<0?.35:-.35}
for(const x of[-.72,.72]){bx(.22,.2,.12,tail,x,.98,-4.99);bx(.08,.2,.1,head,x,.98,3.08)}
// Three axles, six visible wheels, metal hubs and lug details.
g.wh=[];for(const z of[1.65,-1.55,-2.82])for(const x of[-1,1]){const p=new THREE.Group(),s=new THREE.Group();p.position.set(x,.52,z);
const tire=new THREE.Mesh(new THREE.CylinderGeometry(.51,.51,.34,20),rub);tire.rotation.z=PI/2;tire.castShadow=true;
const hub=new THREE.Mesh(new THREE.CylinderGeometry(.31,.31,.36,16),metal);hub.rotation.z=PI/2;s.add(tire,hub);
for(let k=0;k<8;k++){const lug=new THREE.Mesh(new THREE.CylinderGeometry(.027,.027,.025,7),dark);lug.rotation.z=PI/2;lug.position.set(x>0?.19:-.19,.31*Math.sin(k*PI/4),.31*Math.cos(k*PI/4));s.add(lug)}
p.add(s);g.add(p);g.wh.push({p,s,f:z>0,y0:.52,r:.51})}
addTowPlatform(g);g.tk=1;g.flatbed=1;g.tlm=tail;return g}
function mkSedan(col){const g=new THREE.Group(),paint=new THREE.MeshPhysicalMaterial({color:col,metalness:.6,roughness:.22,clearcoat:1,clearcoatRoughness:.05,envMap:ENV,envMapIntensity:1.4}),glass=M(0x0a1118,{metalness:.95,roughness:.05,envMap:ENV,envMapIntensity:1.6}),blk=M(0x0c0c0c,{roughness:.6}),chr=M(0xd8dde4,{metalness:1,roughness:.2}),hm=M(0xeaf4ff,{emissive:0xcfe6ff,emissiveIntensity:1.6}),tlm=M(0xff2020,{emissive:0xff0000,emissiveIntensity:1.2}),rim=M(0x2a2d33,{metalness:.9,roughness:.35});
const ext=(sh,w,mat,bv)=>{const geo=new THREE.ExtrudeGeometry(sh,{depth:w,bevelEnabled:true,bevelThickness:bv,bevelSize:bv,bevelSegments:6,curveSegments:16});geo.translate(0,0,-w/2);geo.rotateY(-PI/2);const m=new THREE.Mesh(geo,mat);m.castShadow=true;g.add(m)},bx=(w,h,d,m,x,y,z)=>{const q=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);q.position.set(x,y,z);q.castShadow=true;g.add(q)},Sh=()=>new THREE.Shape();
let s=Sh();s.moveTo(-2.5,.42);s.lineTo(-2.5,.92);s.quadraticCurveTo(-2.45,1.02,-2,1.04);s.lineTo(-1.1,1.05);s.lineTo(1,1.05);s.quadraticCurveTo(1.9,1.03,2.5,.82);s.lineTo(2.5,.46);s.quadraticCurveTo(2.45,.4,2.2,.4);s.lineTo(-2.2,.4);s.quadraticCurveTo(-2.5,.4,-2.5,.42);ext(s,1.62,paint,.12);
s=Sh();s.moveTo(-1.45,1.05);s.quadraticCurveTo(-1.15,1.5,-.55,1.52);s.lineTo(.35,1.52);s.quadraticCurveTo(.9,1.47,1.25,1.05);ext(s,1.42,glass,.06);
s=Sh();s.moveTo(-.7,1.48);s.quadraticCurveTo(-.55,1.57,-.3,1.57);s.lineTo(.35,1.57);s.quadraticCurveTo(.7,1.55,.85,1.47);s.lineTo(-.7,1.48);ext(s,1.42,paint,.03);
bx(1.2,.1,.05,chr,0,.64,2.63);bx(1,.2,.05,blk,0,.5,2.62);bx(1.3,.04,.05,chr,0,.78,2.62);bx(1.2,.1,.05,tlm,0,.92,-2.58);bx(1.4,.06,.4,blk,0,.34,-2.4);
for(const q of[-1,1]){bx(.6,.16,.07,blk,q*.68,.86,2.58);bx(.5,.07,.05,hm,q*.68,.86,2.62);bx(.4,.12,.05,tlm,q*.68,.9,-2.58);bx(.02,.03,3.1,chr,q*.95,1.02,-.1);for(const z of[.9,-.2,-1.1])bx(.02,.45,.03,blk,q*.95,.8,z);bx(.02,.04,.2,chr,q*.95,.95,.3);bx(.2,.1,.15,blk,q*1.02,1.14,.85);bx(.06,.04,.05,blk,q*.97,1.1,.85);
const p=new THREE.Mesh(new THREE.CylinderGeometry(.07,.07,.2,10),chr);p.rotation.x=PI/2;p.position.set(q*.6,.42,-2.55);g.add(p)}
g.wh=[];for(const sx of[-1,1])for(const sz of[-1,1]){const zz=sz>0?1.5:-1.45;const ar=new THREE.Mesh(new THREE.CylinderGeometry(.46,.46,.03,16),blk);ar.rotation.z=PI/2;ar.position.set(sx*.945,.4,zz);g.add(ar);
const p=new THREE.Group(),sp=new THREE.Group();p.position.set(sx*.86,.37,zz);const t=new THREE.Mesh(new THREE.CylinderGeometry(.37,.37,.24,22),blk),r=new THREE.Mesh(new THREE.CylinderGeometry(.27,.27,.26,12),rim);t.rotation.z=r.rotation.z=PI/2;t.castShadow=true;sp.add(t,r);
for(let k=0;k<5;k++){const q=new THREE.Mesh(new THREE.BoxGeometry(.27,.05,.5),rim);q.rotation.x=k*PI/5;sp.add(q)}
p.add(sp);g.add(p);g.wh.push({p,s:sp,f:sz>0,y0:.37,r:.37})}
g.tlm=tlm;dress(g,2);addHood(g,1);try{mergeCar(g)}catch(e){}return g}
{const t=regCar(mkSedan(0x15161a),'sd1');t.position.set(-28,0,5.9);t.h=-PI/2;t.s=0;t.rotation.order='YXZ';t.pt=t.rl=0;t.rotation.y=t.h;scene.add(t);cars.push(t)}
// v14: multiplayer names, smoothness, walk, mosque
let ROOM=null,ME='',PEERS=[],lastPS=0,pf=0,pn=0,pr=Math.min(devicePixelRatio,2);
const RP=new Map(),plEl=document.getElementById('pl'),nmEl=document.getElementById('nm'),nmi=document.getElementById('nmi');
function perf(dt){pf+=dt;pn++;if(pn>=45){const a=pf/pn;pf=0;pn=0;let n=pr;if(a>.045)n=Math.max(1,pr-.25);else if(a<.03)n=Math.min(Math.min(devicePixelRatio,2),pr+.25);if(n!==pr){pr=n;ren.setPixelRatio(pr);ren.setSize(innerWidth,innerHeight)}}}
function walk2(c,sp,t){if(c.userData&&c.userData.mixer){const a=c.userData.actions||{},to=sp>7.5?(a.run||a.walk):sp>.4?(a.walk||a.run):a.idle||a.walk;if(to&&to!==c.userData.currentAction){if(!to.isRunning())to.reset().play();if(c.userData.currentAction)c.userData.currentAction.crossFadeTo(to,.18,false);c.userData.currentAction=to}const now=performance.now()/1000,dt=Math.max(0,Math.min(.05,now-(c.userData.lastAnimAt===undefined?now:c.userData.lastAnimAt)));c.userData.lastAnimAt=now;c.userData.mixer.update(dt);return}const m=sp>.4,f=sp>7.5?15:9,a=Math.min(1,sp/5.5)*(sp>7.5?1.15:.8),s=m?Math.sin(t*f)*a:0;c.legs[0].rotation.x=s;c.legs[1].rotation.x=-s;c.arms[0].rotation.x=m?-s*.9:Math.sin(t*1.6)*.04;c.arms[1].rotation.x=m?s*.9:-Math.sin(t*1.6)*.04;c.position.y+=m?Math.abs(Math.sin(t*f))*.06*Math.min(1,sp/5.5):0;c.rotation.order='YXZ';c.rotation.x=m?(sp>7.5?.16:.05):0;c.rotation.z=m?Math.sin(t*f)*.03:0}
// v26.1: name tags never overlap. Tags that would collide on screen are stacked upwards (the nearest player keeps the base height),
// tags fade with distance, vanish beyond 110 m, and a tag right next to the camera is capped at about 1/3 of the screen height. Purely visual.
const _tv=new THREE.Vector3(),_tr=[];let tgN=0;
function tagsUpd(){if(++tgN%2)return;_tr.length=0;const W_=innerWidth,H_=innerHeight,th=Math.tan(cam.fov*PI/360);
 const add=(g,base,tg)=>{if(!g||!tg||!g.visible)return;g.getWorldPosition(_tv);_tv.y+=base*g.scale.y;const dx=_tv.x-cam.position.x,dy=_tv.y-cam.position.y,dz=_tv.z-cam.position.z,d=Math.hypot(dx,dy,dz);
  if(d>110){tg.visible=false;return}tg.visible=true;tg.material.opacity=d>55?Math.max(.25,1-(d-55)/55):1;
  _tv.project(cam);if(_tv.z>1){tg.visible=false;return}const ppm=H_/(2*d*th),f=Math.max(.3,Math.min(1,H_*.34/(4.8*g.scale.x*ppm)));tg.scale.set(4.8*f,1.2*f,1);
  _tr.push({tg,base,d:g===P?-1:d,x:(_tv.x*.5+.5)*W_,y:(.5-_tv.y*.5)*H_,w:4.8*f*g.scale.x*ppm,h:1.2*f*g.scale.y*ppm})};
 add(P,3.05,P.tg);for(const e of RP.values())add(e.g,3.3,e.tg);
 _tr.sort((a,b)=>a.d-b.d);const placed=[];
 for(const r of _tr){let k=0;while(k<5&&placed.some(q=>Math.abs(q.x-r.x)<(q.w+r.w)*.45&&Math.abs(q.y-(r.y-k*r.h*1.08))<(q.h+r.h)*.48))k++;
  r.tg.position.y+=(r.base+k*1.3-r.tg.position.y)*.35;placed.push({x:r.x,y:r.y-k*r.h*1.08,w:r.w,h:r.h})}}
function nameTag(n){const c=document.createElement('canvas');c.width=256;c.height=64;const x=c.getContext('2d');x.fillStyle='rgba(20,14,8,.72)';x.beginPath();x.rect(4,6,248,46);x.fill();x.fillStyle='#ffe2a8';let f=34;do{x.font='bold '+f+'px system-ui,Tahoma,sans-serif'}while(x.measureText(n).width>232&&(f-=2)>14);x.textAlign='center';x.textBaseline='middle';x.fillText(n,128,30);const s=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(c),depthTest:false,fog:false}));s.scale.set(4.8,1.2,1);s.position.y=3.3;s.renderOrder=10;return s}
let prevCar=null;
let lastTowDrop=null;
function towFrame(dt){for(const c of cars){if(!c.towPlatform)continue;c.towPlatform.rotation.x+=(c.towTarget-c.towPlatform.rotation.x)*Math.min(1,dt*4);
if(c.towedCar&&c.towProgress!==undefined){const q=c.towedCar,p=Math.min(1,c.towProgress+dt/1.1),u=p*p*(3-2*p);c.towProgress=p;c.updateMatrixWorld(true);
const bedPos=c.towPlatform.localToWorld(new THREE.Vector3(0,.07,-2.35)),to=c.towUnloading?toWorld(c,0,-5.7):[bedPos.x,bedPos.z],fy=c.towUnloading?H(to[0],to[1]):bedPos.y;
q.position.set(c.towStart.x+(to[0]-c.towStart.x)*u,c.towStart.y+(fy-c.towStart.y)*u,c.towStart.z+(to[1]-c.towStart.z)*u);q.h=c.h;q.rotation.y=c.h;q.s=0;
if(p>=1){if(c.towUnloading){q.towedBy=null;q.position.set(to[0],H(to[0],to[1]),to[1]);q.rotation.set(0,c.h,0,"YXZ");lastTowDrop={c:q.cid,x:+q.position.x.toFixed(2),z:+q.position.z.toFixed(2),h:+c.h.toFixed(2)};c.towedCar=null;toast('🚘 تم إنزال السيارة من السطحة',2)}else toast('🚘 تم تحميل السيارة على السطحة',2);c.towLoading=null;c.towUnloading=null;c.towProgress=undefined;c.towTarget=0;c.towBusy=0}}
else if(c.towedCar){c.updateMatrixWorld(true);const q=c.towedCar,p=c.towPlatform.localToWorld(new THREE.Vector3(0,.07,-2.35));q.position.copy(p);q.h=c.h;q.rotation.set(-c.towPlatform.rotation.x,c.h,0,"YXZ");q.s=0}}}
function towDropNow(c){c.towBusy=0;c.towTarget=0;c.towProgress=undefined;c.towLoading=null;c.towUnloading=null;const q=c.towedCar;if(!q)return;c.towedCar=null;q.towedBy=null;const p=toWorld(c,0,-5.7);q.position.set(p[0],H(p[0],p[1]),p[1]);q.h=c.h;q.rotation.y=c.h;q.s=0;lastTowDrop={c:q.cid,x:+p[0].toFixed(2),z:+p[1].toFixed(2),h:+c.h.toFixed(2)}}
function nearestTowTarget(c){let best=null,bd=Infinity;for(const q of cars){if(q===c||q.nogo||q.ai||q.own||q.towedBy||q.ap||Math.abs(q.s||0)>2)continue;const p=toLocal(c,q.position.x,q.position.z),d=Math.hypot(p[0],p[1]+5.7);if(Math.abs(p[0])<1.8&&p[1]<-4.2&&p[1]>-8.5&&d<bd){bd=d;best=q}}return best}
function towAction(){const c=car;if(!c||!c.flatbed||!c.towPlatform||c.towBusy)return;if(Math.abs(c.s)>1.5){toast('أوقف السطحة قبل تحميل السيارة أو إنزالها',2);return}if(c.towedCar){const q=c.towedCar;c.towBusy=1;c.towUnloading=q;c.towProgress=0;c.towStart=q.position.clone();c.towTarget=-.22;return}
const q=nearestTowTarget(c);if(!q){toast('ارجع بالسطحة حتى تصبح السيارة خلف المنصة',2);return}c.towBusy=1;c.towLoading=q;c.towedCar=q;q.towedBy=c.cid;q.s=0;c.towProgress=0;c.towStart=q.position.clone();c.towTarget=-.22}
const TOWB=document.getElementById('tow');TOWB.addEventListener('pointerdown',e=>{e.preventDefault();towAction()});

function addExhaustKit(c){const metal=new THREE.MeshStandardMaterial({color:0x747b83,metalness:.92,roughness:.28}),flameMat=new THREE.MeshBasicMaterial({color:0xff8a22,transparent:true,opacity:.92,blending:THREE.AdditiveBlending,depthWrite:false});c.exhaustFlames=[];c.exhaustPoints=[];const pts=c.tk?[[.72,.48,-5.02]]:[[-.58,.43,-2.38],[.58,.43,-2.38]];for(const [x,y,z] of pts){const pipe=new THREE.Mesh(new THREE.CylinderGeometry(.105,.13,.3,12),metal);pipe.rotation.x=Math.PI/2;pipe.position.set(x,y,z);c.add(pipe);const lip=new THREE.Mesh(new THREE.TorusGeometry(.105,.018,6,14),metal);lip.position.set(x,y,z-.16);c.add(lip);const f=new THREE.Mesh(new THREE.ConeGeometry(.105,.48,8),flameMat.clone());f.rotation.x=-Math.PI/2;f.position.set(x,y,z-.36);f.visible=false;c.add(f);c.exhaustFlames.push(f);c.exhaustPoints.push([x,y,z-.18])}}


function sendPres(t){if(!ROOM||!ME||t-lastPS<.15)return;lastPS=t;const c=car,o=c||P,cid=c&&c.cid&&!c.nogo?c.cid:null;
const d={n:ME,st:window.PSTYLE||'thobe',av:window.AVATAR_CFG||null,x:+o.position.x.toFixed(2),z:+o.position.z.toFixed(2),h:+(c?c.h:P.rotation.y).toFixed(2),c:cid,s:+(c?c.s:Math.hypot(P.vx||0,P.vz||0)).toFixed(1),en:!!(c&&c.ign),rpm:c?Math.round(c.rpm||900):0,th:c?Math.max(0,Math.min(1,thNow||0)):0};
if(c&&c.towedCar){const q=c.towedCar;d.tw={c:q.cid,x:+q.position.x.toFixed(2),z:+q.position.z.toFixed(2),h:+(q.h||0).toFixed(2)}}
if(lastTowDrop)d.tu=lastTowDrop;
if(prevCar&&prevCar!==cid){const pc=CARMAP.get(prevCar);if(pc)d.pk={c:prevCar,x:+pc.position.x.toFixed(2),z:+pc.position.z.toFixed(2),h:+(pc.h||0).toFixed(2)}}
prevCar=cid;ROOM.presence(d).catch(()=>{});if(d.tu)lastTowDrop=null}
// v25: server car registry -> local cars. own = id of the remote driver; parked cars are placed once per server version.
const NETB={tx:0,rx:0},PINGAT={};let NETRTT=null;
let MYID='',NETCARS=[],NETP=new Map(),NETC=new Map(),LASTSIG='',LASTSENT=0,LASTSTATIC='',PINGN=0,PONGN=0,NETMODE=0,WSX=null,WSR=0,WSTRY=0,WSCONN=0,ROOMSTART=0;
function netCars(){for(const c of cars)c.own=null;for(const q of NETCARS){const cr=CARMAP.get(q.c);if(!cr||cr.nogo)continue;
if(q.o&&q.o!==MYID)cr.own=q.o;
if(!q.o&&cr.sv!==q.v){if(cr!==car&&cr!==riding&&q.m!==MYID){cr.position.set(q.x,H(q.x,q.z),q.z);cr.rotation.y=q.h;cr.h=q.h;cr.vd=q.h;cr.s=0;cr.rm=0}cr.sv=q.v}}}
// v25: server refused our claim of a car somebody else is driving: step out WITHOUT touching the car, clear animation state, no retry for 2s
function netRebuild(){PEERS=[];for(const[id,p]of NETP)PEERS.push({peer:id,isMe:false,kind:'viewer',presence:p});NETCARS=[...NETC.values()];window.NETN=NETP.size+1}
function netApplyFull(m){MYID=m.you;NETP.clear();for(const e of m.peers)NETP.set(e.id,Object.assign({},e.p));NETC.clear();for(const c of m.cars||[])NETC.set(c.c,c);netRebuild();if(m.b)brkSync(m.b)}
function netApplyDelta(m){for(const[id,d]of m.p||[]){const cur=NETP.get(id);if(cur)Object.assign(cur,d);else NETP.set(id,Object.assign({},d))}for(const id of m.r||[])NETP.delete(id);for(const c of m.c||[])NETC.set(c.c,c);netRebuild()}
function onDeny(id,o){const c=CARMAP.get(id);if(!c)return;if(o)c.own=o;c.denyT=T;c.sv=undefined;if(car!==c)return;
const r=[Math.cos(c.h),-Math.sin(c.h)];P.position.set(c.position.x+r[0]*3,0,c.position.z+r[1]*3);P.visible=true;EA.mode=0;P.scale.set(.65,.65*(P.userData.avatarHeight||1),.65);   // a denial usually arrives in the middle of the enter animation, which shrinks the player: restore the normal size
car=null;riding=null;document.body.classList.remove('riding');dash.style.display=gb.style.display='none';engOff();setIn(0)}
const REMOTE_ENG=new Map();
function remoteEngine(id,q,x,z){if(!AC){try{initAudio()}catch(e){return}}if(!AC||!mg)return;let r=REMOTE_ENG.get(id);
if(!r){const o1=AC.createOscillator(),o2=AC.createOscillator(),f=AC.createBiquadFilter(),p=AC.createStereoPanner(),g=AC.createGain();o1.type='sawtooth';o2.type='triangle';f.type='lowpass';o1.connect(f);o2.connect(f);f.connect(p);p.connect(g);g.connect(mg);o1.start();o2.start();r={o1,o2,f,p,g};REMOTE_ENG.set(id,r)}
const rpm=Math.max(850,Math.min(7600,q.rpm||900)),load=Math.max(0,Math.min(1,q.th||0)),lp=car?car.position:P.position,d=Math.hypot(x-lp.x,z-lp.z),near=Math.max(0,1-d/75);
r.o1.frequency.setTargetAtTime(rpm/15,AC.currentTime,.08);r.o2.frequency.setTargetAtTime(rpm/30,AC.currentTime,.1);r.f.frequency.setTargetAtTime(650+rpm*.42+load*900,AC.currentTime,.1);r.p.pan.setTargetAtTime(Math.max(-1,Math.min(1,(x-lp.x)/28)),AC.currentTime,.12);r.g.gain.setTargetAtTime(q.en?near*(.035+load*.065):0,AC.currentTime,.12)}
function remoteEngineStop(id){const r=REMOTE_ENG.get(id);if(!r)return;try{r.g.gain.setTargetAtTime(0,AC.currentTime,.05);r.o1.stop(AC.currentTime+.2);r.o2.stop(AC.currentTime+.2)}catch(e){}REMOTE_ENG.delete(id)}
function remUpd(dt){const seen=new Set(),names=[];netCars();
for(const p of PEERS){if(p.isMe||p.kind!=='viewer')continue;const q=p.presence;if(!q||typeof q.x!=='number'||typeof q.z!=='number')continue;const nm=String(q.n||'لاعب').slice(0,20);seen.add(p.peer);names.push(nm);
let e=RP.get(p.peer);if(!e){const g=q.st==='custom'&&CUSTOM_READY?customChar():buildPerson(q.st||'casual',new THREE.Color().setHSL(R(),.5,.5),0,q.av||null);g.userData.avatarHeight=q.av&&q.av.height||1;g.scale.set(.65,.65*g.userData.avatarHeight,.65);scene.add(g);e={g,nm:'',st:q.st||'casual',x:q.x,z:q.z,h:q.h||0,cid:undefined,ea:null};RP.set(p.peer,e)}
if(e.st!==(q.st||'casual')){e.st=q.st||'casual';restyle(e.g,e.st,q.av||null)}
if(e.nm!==nm){if(e.tg)e.g.remove(e.tg);e.tg=nameTag(nm);e.g.add(e.tg);e.nm=nm}
const cid=typeof q.c==='string'?q.c:null,cr=cid?CARMAP.get(cid):null,twid=q.tw&&typeof q.tw.c==='string'?q.tw.c:null;remoteEngine(p.peer,q,e.x,e.z);
if(e.tw&&e.tw!==twid){const old=CARMAP.get(e.tw);if(old&&old.towedBy===e.twCarrier)old.towedBy=null}if(e.tw!==twid){e.tw=twid;e.twCarrier=cid}
// v25b: when a remote player's car state changes, replay the same enter / exit animation the local player sees.
// The state change IS the event, so this costs no extra network data. First sight of a player plays nothing.
if(e.cid!==undefined&&e.cid!==cid){const co=e.cid?CARMAP.get(e.cid):null;
 if(!e.cid&&cr&&!cr.nogo&&cr!==car){e.ea={m:1,t:0,S:toLocal(cr,e.x,e.z)};e.x=cr.position.x;e.z=cr.position.z;e.h=cr.h}
 else if(e.cid&&!cid&&co&&!co.nogo&&co!==car){const sw=toWorld(co,SEAT[0],SEAT[1]);e.ea={m:2,t:0,car:co};e.x=sw[0];e.z=sw[1];e.h=co.h}
 else e.ea=null}
e.cid=cid;
const k=Math.min(1,dt*10);e.x+=(q.x-e.x)*k;e.z+=(q.z-e.z)*k;let d=(q.h||0)-e.h;d=((d+PI)%(2*PI)+2*PI)%(2*PI)-PI;e.h+=d*k;
if(!e.ea&&e.g.scale.x!==.65)e.g.scale.set(.65,.65*(e.g.userData.avatarHeight||1),.65);   // an interrupted animation (e.g. switching directly to another car) must never leave the avatar shrunk
const ea=e.ea;if(ea)ea.t+=dt*ANIMK;
if(cr&&cr===car){e.g.visible=false;e.ea=null}
else if(cr&&!cr.nogo){cr.position.set(e.x,H(e.x,e.z),e.z);cr.rotation.y=e.h;cr.h=e.h;cr.rm=T;cr.s=q.s||0;for(const w of cr.wh)w.s.rotation.x+=cr.s*dt/(w.r||.47);
if(twid){const target=CARMAP.get(twid);if(target){const p=toWorld(cr,0,-2.55);target.position.set(p[0],cr.position.y+1.3,p[1]);target.h=cr.h;target.rotation.y=cr.h;target.s=0;target.towedBy=cid}}
 if(ea&&ea.m===1){const o=ePose(cr,ea.S,ea.t);applyPose(e.g,cr,o);setDoor(cr,o.door);if((o.done&&(!cr.door||cr.door.ang<.08))||ea.t>3.5){e.ea=null;e.g.visible=false;e.g.scale.set(.65,.65*(e.g.userData.avatarHeight||1),.65)}}
 else e.g.visible=false}
else{if(ea&&ea.m===2){const o=xPose(ea.car,ea.t);applyPose(e.g,ea.car,o);setDoor(ea.car,o.door);if((o.done&&(!ea.car.door||ea.car.door.ang<.08))||ea.t>3.5){e.ea=null;e.g.scale.setScalar(.65)}}
 else{e.g.visible=true;e.g.position.set(e.x,H(e.x,e.z),e.z);e.g.rotation.y=e.h;walk2(e.g,q.s||0,T+e.x);if(ea)e.ea=null}}}
for(const[id,e]of RP)if(!seen.has(id)){remoteEngineStop(id);if(e.tw){const q=CARMAP.get(e.tw);if(q)q.towedBy=null}scene.remove(e.g);RP.delete(id)}
plEl.style.display=names.length?'block':'none';plEl.textContent='👥 '+names.join('، ');tagsUpd();VOICE.tick(dt)}
try{nmi.value=localStorage.getItem('pname')||'';nmi.maxLength=20}catch(e){}
function goName(){const v=(nmi.value||'').trim().slice(0,20)||'لاعب';ME=v;try{localStorage.setItem('pname',v)}catch(e){}const cfg=window.AVATAR_CFG||{};['avheight','avskin','avclothes','avhair','avhairstyle'].forEach((id,i)=>{const el=document.getElementById(id);if(el)cfg[['height','skin','clothes','hair','hairStyle'][i]]=i===0?+el.value:el.value});cfg.height=Math.max(.85,Math.min(1.15,+cfg.height||1));window.AVATAR_CFG=cfg;try{localStorage.setItem('avatarCfg',JSON.stringify(cfg))}catch(e){}nmEl.style.display='none';try{localStorage.setItem('pstyle',window.PSTYLE)}catch(e){}restyle(P,window.PSTYLE,cfg);P.userData.avatarHeight=cfg.height;P.scale.set(.65,.65*cfg.height,.65);if(P.tg)P.remove(P.tg);P.tg=nameTag(v);P.tg.position.y=3.05;P.add(P.tg);startRoom();if(AC&&AC.resume)AC.resume()}
document.getElementById('nmg').addEventListener('click',goName);nmi.addEventListener('keydown',e=>{if(e.key==='Enter')goName()});
{const cr=M(0xe9dcc0,{roughness:.8}),gd=M(0xc9a23a,{metalness:.8,roughness:.3}),x0=-68,z0=-34;
const hall=new THREE.Mesh(new THREE.BoxGeometry(20,9,20),cr);hall.position.set(x0,4.5,z0);hall.castShadow=hall.receiveShadow=true;scene.add(hall);boxes.push({x0:x0-10,x1:x0+10,z0:z0-10,z1:z0+10});
const dm=new THREE.Mesh(new THREE.SphereGeometry(6.5,28,14,0,PI*2,0,PI/2),M(0xf4f1e8,{roughness:.5}));dm.position.set(x0,9,z0);dm.castShadow=true;scene.add(dm);const sp0=new THREE.Mesh(new THREE.CylinderGeometry(.15,.15,3,6),gd);sp0.position.set(x0,16.8,z0);scene.add(sp0);
for(const sx of[-1,1])for(const sz of[-1,1]){const mx=x0+sx*12,mz=z0+sz*12,t=new THREE.Mesh(new THREE.CylinderGeometry(1,1.3,26,16),cr);t.position.set(mx,13,mz);t.castShadow=true;scene.add(t);const bl=new THREE.Mesh(new THREE.CylinderGeometry(1.8,1.6,.6,16),gd);bl.position.set(mx,21,mz);scene.add(bl);const cp=new THREE.Mesh(new THREE.ConeGeometry(1.2,4,16),gd);cp.position.set(mx,28,mz);scene.add(cp);const gl=new THREE.Mesh(new THREE.CylinderGeometry(1.02,1.02,1.2,16),new THREE.MeshBasicMaterial({color:0x58e08a}));gl.position.set(mx,24.5,mz);scene.add(gl);circs.push({x:mx,z:mz,r:1.4})}}
// v15: real Hilux model
let HLX=null;
function addTowPlatform(g){const deck=new THREE.Group(),bed=M(0x30363c,{metalness:.63,roughness:.48}),edge=M(0x717a83,{metalness:.86,roughness:.32}),roller=M(0xb4bdc5,{metalness:.95,roughness:.24}),warning=M(0xf0b82c,{metalness:.35,roughness:.5}),bx=(w,h,d,m,x,y,z,p)=>{const q=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);q.position.set(x,y,z);q.castShadow=true;q.receiveShadow=true;p.add(q);return q};
deck.position.set(0,1.3,-.25);bx(1.78,.11,4.52,bed,0,0,-2.25,deck);
for(const s of[-1,1]){bx(.11,.18,4.52,edge,s*.91,.11,-2.25,deck);bx(.16,.12,.12,edge,s*.72,.12,.06,deck);
for(let i=0;i<9;i++)bx(.012,.018,.28,warning,s*.84,.205,-4.18+i*.46,deck)}
for(let i=0;i<15;i++)bx(1.7,.018,.045,edge,0,.065,-.18-i*.28,deck);
const hinge=new THREE.Mesh(new THREE.CylinderGeometry(.095,.095,1.85,12),roller);hinge.rotation.z=PI/2;hinge.position.set(0,0,-4.48);deck.add(hinge);
for(const s of[-1,1]){const ramp=new THREE.Group();ramp.position.set(s*.55,.02,-4.49);ramp.rotation.x=-.04;deck.add(ramp);bx(.48,.08,.72,edge,0,0,-.34,ramp);for(let i=0;i<4;i++)bx(.4,.02,.035,warning,0,.052,-.12-i*.16,ramp)}
g.add(deck);g.towPlatform=deck;g.towTarget=0;g.towedCar=null;g.towBusy=0}
function swapTruck(t,tint){while(t.children.length)t.remove(t.children[0]);const m=HLX.clone(true);m.scale.setScalar(5.3);m.position.y=.162*5.3;if(tint)m.traverse(o=>{if(o.isMesh){o.material=o.material.clone();o.material.color.set(tint)}});t.add(m);t.wh=[];t.glow=null;t.tlm=null}
function useHilux(){if(HLX||!window.HILUX_GLB||!THREE.GLTFLoader)return;try{const bin=atob(window.HILUX_GLB),u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);
new THREE.GLTFLoader().parse(u.buffer,'',gltf=>{HLX=gltf.scene;HLX.traverse(o=>{if(o.isMesh){o.castShadow=true;const m=o.material;if(m.map){m.map.encoding=THREE.LinearEncoding;m.map.anisotropy=4}m.envMap=ENV;m.envMapIntensity=1.1;m.roughness=.8;m.needsUpdate=true}});
const t=new THREE.Group();t.position.set(-80,0,-3);t.h=PI/2;t.s=0;t.rotation.order='YXZ';t.pt=t.rl=0;t.rotation.y=t.h;t.hx=1;t.tk=0;t.bed=1;swapTruck(t,0xb4bdc9);addHood(t,1);scene.add(t);regCar(t,'hx1');cars.push(t);applySaved(t)},()=>{})}catch(e){}}
useHilux();
// Nissan Datsun 1200: loaded as a separate drivable vehicle; Hilux remains unchanged.
function loadDatsun1200(){
 if(!THREE.GLTFLoader)return;
 new THREE.GLTFLoader().load('scene.gltf',gltf=>{
  try{
   const model=gltf.scene;
   model.updateMatrixWorld(true);
   const bounds=new THREE.Box3().setFromObject(model),size=bounds.getSize(new THREE.Vector3()),center=bounds.getCenter(new THREE.Vector3());
   const scale=4.65/Math.max(size.z,size.x);
   model.scale.setScalar(scale);
   model.position.set(-center.x*scale,-bounds.min.y*scale,-center.z*scale);
   model.traverse(o=>{
    if(!o.isMesh)return;
    o.castShadow=true;o.receiveShadow=false;
    const mats=Array.isArray(o.material)?o.material:[o.material];
    for(const m of mats){if(m){if(m.map){m.map.anisotropy=Math.min(2,ren.capabilities.getMaxAnisotropy());m.map.needsUpdate=true}m.needsUpdate=true}}
   });
   const t=new THREE.Group();t.add(model);
   t.position.set(-7,0,-18);t.h=0;t.s=0;t.rotation.order='YXZ';t.rotation.y=t.h;t.pt=t.rl=0;
   t.wh=[];t.modelWheels=[];t.modelWheelRadius=.36;
   model.traverse(o=>{if(o.isGroup&&/^pneu_1_pneus_/.test(o.name))t.modelWheels.push(o)});
   t.paintM=new THREE.MeshStandardMaterial({color:0xb51e24,metalness:.45,roughness:.38});addHood(t,0);
   t.ds=1;t.tk=0;t.hx=0;t.bed=1;t.fuel=82;t.hp=100;
   scene.add(t);regCar(t,'ds1');cars.push(t);applySaved(t);
   if(typeof toast==='function')toast('🚙 تمت إضافة نيسان داتسون 1200',3);
  }catch(e){console.warn('Datsun setup failed',e);if(typeof toast==='function')toast('تعذر تجهيز الداتسون',3)}
 },undefined,err=>{console.warn('Datsun model load failed',err);if(typeof toast==='function')toast('تعذر تحميل موديل الداتسون',3)});
}
loadDatsun1200();
// Animate the Datsun's four imported wheel pivots independently of the generic car-wheel system.
function datsunWheelUpd(dt){for(const c of cars){if(c.cid!=='ds1'||!c.modelWheels)continue;for(const w of c.modelWheels){w.rotation.x+=(c.s||0)*dt/(c.modelWheelRadius||.36)}}}
// v16: camels + bedouin camp
const CAM=[],FIRE=[];
function mkCamel(){const g=new THREE.Group(),sk=M(0xc9a36a,{roughness:.9}),dk=M(0x8a6a3e,{roughness:.9}),bx=(w,h,d,m,x,y,z,pa)=>{const q=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);q.position.set(x,y,z);q.castShadow=true;(pa||g).add(q);return q};
bx(.9,.95,2.2,sk,0,1.75,0);const hp=new THREE.Mesh(new THREE.SphereGeometry(.55,12,10),sk);hp.scale.set(1,1.1,1.2);hp.position.set(0,2.4,-.2);hp.castShadow=true;g.add(hp);
bx(.38,1.5,.45,sk,0,2.85,1.3).rotation.x=.55;bx(.42,.4,.8,sk,0,3.5,1.9);bx(.3,.22,.3,dk,0,3.38,2.4);bx(.1,.8,.1,dk,0,1.9,-1.2);bx(.1,.14,.08,dk,-.15,3.75,1.6);bx(.1,.14,.08,dk,.15,3.75,1.6);
g.legs=[[-.3,.8],[.3,.8],[-.3,-.8],[.3,-.8]].map(([x,z])=>{const p=new THREE.Group();p.position.set(x,1.3,z);bx(.22,1.3,.24,sk,0,-.65,0,p);bx(.26,.12,.3,dk,0,-1.3,.03,p);g.add(p);return p});return g}
function mkTent(){const g=new THREE.Group(),ro=new THREE.Mesh(new THREE.ConeGeometry(4.2,2.2,4),M(0x4a3426,{roughness:1}));ro.rotation.y=PI/4;ro.position.y=2.6;ro.castShadow=true;g.add(ro);
for(const sx of[-1,1])for(const sz of[-1,1]){const p=new THREE.Mesh(new THREE.CylinderGeometry(.08,.08,1.7,6),M(0x2a1c10));p.position.set(sx*2.05,.85,sz*2.05);g.add(p)}
const r=new THREE.Mesh(new THREE.BoxGeometry(4.6,.06,3.6),M(0xa83a24,{roughness:1}));r.position.y=.04;r.receiveShadow=true;g.add(r);return g}
for(let i=0,n=0;n<0&&i<300;i++){const a=R()*PI*2,r=140+R()*90,x=Math.cos(a)*r,z=Math.sin(a)*r;if(hit(x,z,4))continue;n++;const g=mkCamel();g.scale.setScalar(.85);g.position.set(x,H(x,z),z);g.t=[x,z];g.ph=R()*9;g.col={x,z,r:1.1};circs.push(g.col);scene.add(g);CAM.push(g)}
if(false){const cx=122,cz=76,fm=new THREE.MeshBasicMaterial({color:0xff8a2a,transparent:true,opacity:.9,blending:THREE.AdditiveBlending,depthWrite:false}),fi=new THREE.MeshBasicMaterial({color:0xffe08a,transparent:true,opacity:.9,blending:THREE.AdditiveBlending,depthWrite:false}),fire=new THREE.Group(),o=new THREE.Mesh(new THREE.ConeGeometry(.55,1.6,8),fm),i=new THREE.Mesh(new THREE.ConeGeometry(.3,1,8),fi),gy=H(cx,cz);
o.position.y=.8;i.position.y=.5;fire.add(o,i);fire.position.set(cx,gy+.25,cz);scene.add(fire);FIRE.push(fire);
for(let k=0;k<6;k++){const a=k/6*PI*2,lg=new THREE.Mesh(new THREE.CylinderGeometry(.12,.12,1.2,6),M(0x4a2e18));lg.position.set(cx+Math.cos(a)*.7,gy+.15,cz+Math.sin(a)*.7);lg.rotation.z=PI/2;lg.rotation.y=-a;scene.add(lg)}
circs.push({x:cx,z:cz,r:1});for(const[dx,dz,ry]of[[-8,-6,.3],[7,-9,-.5],[1,11,.1]]){const t=mkTent(),x=cx+dx,z=cz+dz;t.scale.setScalar(.85);t.position.set(x,H(x,z),z);t.rotation.y=ry;scene.add(t);circs.push({x,z,r:3.2})}}
function campUpd(dt){const cp0=car?car.position:P.position,cs=car?Math.abs(car.s):0;
for(const g of CAM){const p=g.position,ax=p.x-cp0.x,az=p.z-cp0.z,dd=Math.hypot(ax,az)||1;g.visible=dd<170;if(dd>170)continue;let tx=g.t[0],tz=g.t[1],v=.9;
if(car&&cs>8&&dd<22){tx=p.x+ax/dd*20;tz=p.z+az/dd*20;v=4.2}
const dx=tx-p.x,dz=tz-p.z,d=Math.hypot(dx,dz);if(d<2)g.t=[p.x+(R()-.5)*80,p.z+(R()-.5)*80];else{p.x+=dx/d*v*dt;p.z+=dz/d*v*dt;let a=Math.atan2(dx,dz)-g.rotation.y;a=((a+PI)%(2*PI)+2*PI)%(2*PI)-PI;g.rotation.y+=a*Math.min(1,dt*2)}
const rr=Math.hypot(p.x,p.z);if(rr<125)g.t=[p.x*1.4+(R()-.5)*20,p.z*1.4+(R()-.5)*20];else if(rr>270)g.t=[p.x*.6,p.z*.6];
p.y=H(p.x,p.z);g.col.x=p.x;g.col.z=p.z;const f=v>2?7:3.2,s=Math.sin(T*f+g.ph)*.5;g.legs[0].rotation.x=s;g.legs[3].rotation.x=s;g.legs[1].rotation.x=-s;g.legs[2].rotation.x=-s;p.y+=Math.abs(Math.sin(T*f+g.ph))*.05}
for(const f of FIRE)f.scale.set(.8+R()*.4,.8+R()*.6,.8+R()*.4)}
// v17: human scale, gas station, billboard, pumpjacks, birds
P.scale.setScalar(.65);npcs.forEach(c=>c.scale.setScalar(c.personScale||.65));
const PJ=[],BIRDS=[];
function mkPump(){const g=new THREE.Group(),gr=M(0x5b6068,{roughness:.7}),rd=M(0xc23b22,{roughness:.6}),bx=(w,h,d,m,x,y,z,pa)=>{const q=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);q.position.set(x,y,z);q.castShadow=true;(pa||g).add(q);return q};
bx(3.4,.5,6,gr,0,.25,0);for(const s of[-1,1])bx(.25,4.6,.3,gr,0,2.5,s*.35).rotation.x=s*.18;bx(1,.3,1,gr,0,.65,-1.7);
const beam=new THREE.Group();beam.position.set(0,4.7,0);g.add(beam);bx(.5,.4,9,rd,0,0,0,beam);bx(.5,2,1.3,rd,0,-.6,4.4,beam).rotation.x=.25;bx(.7,1.3,1.4,gr,0,-.4,-4,beam);g.beam=beam;return g}
for(const[x,z]of[]){const g=mkPump();g.position.set(x,H(x,z),z);g.rotation.y=R()*3;g.ph=R()*6;scene.add(g);PJ.push(g);circs.push({x,z,r:2.8})}
{const cx=15.5,cz=-14,wm=M(0xf2f2f2,{roughness:.6}),rm=M(0xc4241c,{roughness:.6}),mk=(t,w,h,f)=>{const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d');f(x,w,h);return new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(c)})};
const cn=new THREE.Mesh(new THREE.BoxGeometry(8,.5,6),wm);cn.position.set(cx,5,cz);cn.castShadow=true;scene.add(cn);const sp=new THREE.Mesh(new THREE.BoxGeometry(8.2,.3,6.2),rm);sp.position.set(cx,4.7,cz);scene.add(sp);
for(const sx of[-1,1])for(const sz of[-1,1]){const p=new THREE.Mesh(new THREE.CylinderGeometry(.25,.25,5,10),wm);p.position.set(cx+sx*3.6,2.5,cz+sz*2.6);p.castShadow=true;scene.add(p);circs.push({x:cx+sx*3.6,z:cz+sz*2.6,r:.4})}
for(const sx of[-1,1]){const pm=new THREE.Mesh(new THREE.BoxGeometry(.9,1.7,.6),rm);pm.position.set(cx+sx*2,.85,cz);pm.castShadow=true;scene.add(pm);const sc=new THREE.Mesh(new THREE.BoxGeometry(.7,.5,.62),M(0x222a30));sc.position.set(cx+sx*2,1.35,cz);scene.add(sc);circs.push({x:cx+sx*2,z:cz,r:.8})}
const sh=new THREE.Mesh(new THREE.BoxGeometry(8,3.6,5),wm);sh.position.set(cx,1.8,cz-6.5);sh.castShadow=sh.receiveShadow=true;scene.add(sh);boxes.push({x0:cx-4,x1:cx+4,z0:cz-9,z1:cz-4});
const sgn=new THREE.Mesh(new THREE.PlaneGeometry(5.4,1.6),mk(0,256,76,(x,w,h)=>{x.fillStyle='#c4241c';x.fillRect(0,0,w,h);x.fillStyle='#fff';x.font='bold 44px system-ui,Tahoma';x.textAlign='center';x.textBaseline='middle';x.fillText('\u0645\u062d\u0637\u0629 \u0648\u0642\u0648\u062f',w/2,h/2)}));sgn.position.set(cx,3.9,cz-3.98);scene.add(sgn)}
{const bm=mkMat(0,512,230,(x,w,h)=>{const g=x.createLinearGradient(0,0,w,h);g.addColorStop(0,'#1f2d4a');g.addColorStop(1,'#c9772a');x.fillStyle=g;x.fillRect(0,0,w,h);x.fillStyle='#fff4e0';x.font='bold 52px system-ui,Tahoma';x.textAlign='center';x.textBaseline='middle';x.fillText('مدينة الأساطير',w/2,h*.4);x.font='34px system-ui,Tahoma';x.fillText('\u0623\u0647\u0644\u0627\u064b \u0628\u0643 \u0641\u064a \u0627\u0644\u0644\u0639\u0628\u0629',w/2,h*.72)});
const bd=new THREE.Mesh(new THREE.PlaneGeometry(8,3.6),bm);bd.position.set(12.7,7.5,62);bd.rotation.y=-PI/2;scene.add(bd);for(const s of[-1,1]){const p=new THREE.Mesh(new THREE.CylinderGeometry(.2,.2,9,8),M(0x444a52));p.position.set(12.8,4.5,62+s*3.2);p.castShadow=true;scene.add(p);circs.push({x:12.8,z:62+s*3.2,r:.3})}}
{const bc=document.createElement('canvas');bc.width=64;bc.height=32;const x=bc.getContext('2d');x.strokeStyle='#2a2018';x.lineWidth=4;x.lineCap='round';x.beginPath();x.moveTo(6,22);x.quadraticCurveTo(20,4,32,18);x.quadraticCurveTo(44,4,58,22);x.stroke();const bt=new THREE.CanvasTexture(bc);
for(let i=0;i<12;i++){const s=new THREE.Sprite(new THREE.SpriteMaterial({map:bt,transparent:true,depthWrite:false,fog:false}));s.scale.set(5,2.5,1);s.u={a:R()*6.28,r:40+R()*70,y:45+R()*30,w:.12+R()*.1,ph:R()*9};scene.add(s);BIRDS.push(s)}}
function mkMat(t,w,h,f){const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d');f(x,w,h);return new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(c)})}
function lifeUpd(dt){for(const g of PJ)g.beam.rotation.x=Math.sin(T*.9+g.ph)*.22;for(const b of BIRDS){const u=b.u;u.a+=dt*u.w;b.position.set(Math.cos(u.a)*u.r,u.y+Math.sin(T*.5+u.ph)*3,Math.sin(u.a)*u.r);b.scale.y=2.5*(.6+.4*Math.abs(Math.sin(T*6+u.ph)))}}
const campOld=campUpd;campUpd=function(dt){campOld(dt);lifeUpd(dt)};
// v18: ride in the Hilux bed
let riding=null;
const RB=document.getElementById('bd'),RL=155,RR=2.5,RLEN=2*RL+2*PI*RR;
function rpath(u){u=((u%RLEN)+RLEN)%RLEN;if(u<RL)return[-50+u,-3,PI/2,10];u-=RL;if(u<PI*RR){const a=-PI/2+u/RR;return[105+RR*Math.cos(a),-.5+RR*Math.sin(a),Math.atan2(-Math.sin(a),Math.cos(a)),5]}u-=PI*RR;if(u<RL)return[105-u,2,-PI/2,10];u-=RL;const a=PI/2+u/RR;return[-50+RR*Math.cos(a),-.5+RR*Math.sin(a),Math.atan2(-Math.sin(a),Math.cos(a)),5]}
function bedTruck(){let b=null,bd=4.8;for(const t of cars){if(!t.tk)continue;const x=t.position.x-1.7*Math.sin(t.h),z=t.position.z-1.7*Math.cos(t.h),d=Math.hypot(P.position.x-x,P.position.z-z);if(d<bd){bd=d;b=t}}return b}
function board(){if(car||riding)return;const t=bedTruck();if(!t)return;riding=t;P.visible=true;
const remote=(t.rm&&T-t.rm<1.5)||t.own,onR=Math.abs(t.position.z+3)<4.5&&t.position.x>-53&&t.position.x<108;
if(!remote&&onR){car=t;t.ap=1;t.ign=1;t.g=2;t.rpm=1500;t.bo=0;t.sp=Math.min(8,Math.abs(t.s));t.bl=0;t.vz2=0;t.air=0;t.u=Math.sin(t.h)>0?Math.max(0,Math.min(RL,t.position.x+50)):RL+PI*RR+Math.max(0,Math.min(RL,105-t.position.x));initAudio();startEng(t);dash.style.display='none';gb.style.display='none';setIn(1)}
document.body.classList.add('riding')}
function unride(){const t=riding;if(!t)return;const S=Math.sin(t.h),C=Math.cos(t.h);P.position.set(t.position.x+C*3,0,t.position.z-S*3);riding=null;document.body.classList.remove('riding')}
RB.style.display='none';
function apUpd(dt){const t=riding;if(!t||car!==t||!t.ap)return;keys.KeyW=keys.KeyA=keys.KeyS=keys.KeyD=0;joy.x=0;joy.y=.25;
const q=rpath(t.u);t.sp+=(q[3]-t.sp)*Math.min(1,dt*1.5);t.u+=t.sp*dt;const r=rpath(t.u);t.bl=Math.min(1,(t.bl||0)+dt*.8);const k=t.bl<1?Math.min(1,dt*(2+t.bl*6)):1;t.position.x+=(r[0]-t.position.x)*k;t.position.z+=(r[1]-t.position.z)*k;let dh=r[2]-t.h;dh=((dh+PI)%(2*PI)+2*PI)%(2*PI)-PI;t.h+=dh*k;t.vd=t.h;t.s=t.sp}
function rideUpd(dt){const t=riding;if(t){const S=Math.sin(t.h),C=Math.cos(t.h);P.visible=true;P.position.set(t.position.x-1.7*S,t.position.y+.95,t.position.z-1.7*C);P.rotation.y=t.h;P.vx=P.vz=0;walk2(P,0,T)}RB.style.display='none'}
// v19: coins, race, football
const GS={coins:0,total:0,goals:0,best:0},TS={t:0,txt:'',shown:1},scEl=document.getElementById('sc'),rtEl=document.getElementById('rt');
try{GS.best=+localStorage.getItem('best')||0}catch(e){}
let PCX=null,lastSc=0;
function ping(f,d){let c=AC;if(!c){try{PCX=PCX||new(window.AudioContext||window.webkitAudioContext)();c=PCX;if(c.resume)c.resume()}catch(e){return}}const t=c.currentTime,o=c.createOscillator(),g=c.createGain();o.type='triangle';o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(f*1.6,t+d*.8);g.gain.setValueAtTime(.16,t);g.gain.exponentialRampToValueAtTime(.001,t+d);o.connect(g);g.connect(c===AC?mg:c.destination);o.start(t);o.stop(t+d+.02)}
function toast(s,t){TS.txt=s;TS.t=t||2.5}
// coins
const COINS=[],cmat=M(0xffc83a,{metalness:.9,roughness:.25,emissive:0x553300,emissiveIntensity:.6}),cgeo=new THREE.CylinderGeometry(.7,.7,.14,20);cgeo.rotateX(PI/2);
function spawnCoins(){for(let i=0;i<GS.total;i++){let x,z,k=0;do{const a=R()*PI*2,r=15+R()*140;x=Math.cos(a)*r;z=Math.sin(a)*r;k++}while((hit(x,z,3)||(Math.abs(x)<10&&Math.abs(z)<10))&&k<30);const m=new THREE.Mesh(cgeo,cmat);m.userData.y0=G(x,z)+1.4;m.userData.p=R()*6;m.position.set(x,m.userData.y0,z);scene.add(m);COINS.push(m)}GS.coins=0}
spawnCoins();
// race
const CPS=[[45,-3],[100,-1],[45,2],[3,45],[3,100],[-3,45],[0,0]],RC={on:0,i:0,t:0,fin:0},rgeo=new THREE.TorusGeometry(4.5,.3,8,28),rmat=()=>new THREE.MeshBasicMaterial({color:0x40ff9a,transparent:true,opacity:.85,blending:THREE.AdditiveBlending,depthWrite:false});
const RINGS=CPS.map((c,i)=>{const m=new THREE.Mesh(rgeo,rmat()),p=i?CPS[i-1]:[-20,-3];m.position.set(c[0],G(c[0],c[1])+4.5,c[1]);m.rotation.y=Math.atan2(c[0]-p[0],c[1]-p[1]);m.visible=false;scene.add(m);return m});
const SRING=new THREE.Mesh(rgeo,rmat());SRING.material.color.set(0xffc83a);SRING.position.set(-20,4.5,-3);SRING.rotation.y=PI/2;SRING.visible=false;scene.add(SRING);
function raceUpd(dt,pp){if(!RC.on){SRING.scale.setScalar(1+Math.sin(T*4)*.05);if(false&&car&&Math.hypot(pp.x+20,pp.z+3)<6){RC.on=1;RC.i=0;RC.t=0;RINGS[0].visible=true;SRING.visible=false;ping(660,.2);toast('\ud83c\udfc1 \u0627\u0646\u0637\u0644\u0642!',1.5)}}
else{RC.t+=dt;const c=CPS[RC.i];RINGS[RC.i].scale.setScalar(1+Math.sin(T*6)*.06);if(car&&Math.hypot(pp.x-c[0],pp.z-c[1])<7){RINGS[RC.i].visible=false;RC.i++;ping(880,.15);if(RC.i>=CPS.length){RC.on=0;SRING.visible=true;RC.fin=RC.t;const rec=!GS.best||RC.t<GS.best;if(rec){GS.best=RC.t;try{localStorage.setItem('best',RC.t)}catch(e){}}toast('\ud83c\udfc6 '+RC.t.toFixed(1)+' \u062b'+(rec?' \u2014 \u0631\u0642\u0645 \u0642\u064a\u0627\u0633\u064a!':''),5);ping(1040,.4)}else RINGS[RC.i].visible=true}}}
// football
const FB={x0:100,x1:124,z0:-42,z1:-26,cz:-34,gw:3.7,x:112,z:-34,vx:0,vz:0,cd:0};
{const c=document.createElement('canvas');c.width=512;c.height=340;const x=c.getContext('2d');for(let i=0;i<8;i++){x.fillStyle=i%2?'#2e8b3e':'#348f44';x.fillRect(i*64,0,64,340)}x.strokeStyle='#fff';x.lineWidth=5;x.strokeRect(8,8,496,324);x.beginPath();x.moveTo(256,8);x.lineTo(256,332);x.stroke();x.beginPath();x.arc(256,170,40,0,PI*2);x.stroke();x.strokeRect(8,100,70,140);x.strokeRect(434,100,70,140);
const pl=new THREE.Mesh(new THREE.PlaneGeometry(24,16),new THREE.MeshStandardMaterial({map:new THREE.CanvasTexture(c),roughness:1}));pl.rotation.x=-PI/2;pl.position.set(112,.06,-34);pl.receiveShadow=true;scene.add(pl);
const wm=M(0xffffff,{roughness:.5});for(const ex of[FB.x0,FB.x1]){for(const s of[-1,1]){const p=new THREE.Mesh(new THREE.CylinderGeometry(.09,.09,2.4,8),wm);p.position.set(ex,1.2,FB.cz+s*FB.gw);p.castShadow=true;scene.add(p)}const cb=new THREE.Mesh(new THREE.CylinderGeometry(.09,.09,FB.gw*2,8),wm);cb.rotation.x=PI/2;cb.position.set(ex,2.4,FB.cz);scene.add(cb);const nt=new THREE.Mesh(new THREE.PlaneGeometry(FB.gw*2,2.4),new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.18,side:THREE.DoubleSide,depthWrite:false}));nt.rotation.y=PI/2;nt.position.set(ex+(ex<112?-1.6:1.6),1.2,FB.cz);scene.add(nt)}}
const BALL=(()=>{const c=document.createElement('canvas');c.width=128;c.height=64;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,128,64);x.fillStyle='#161616';for(let i=0;i<7;i++){x.beginPath();x.arc(10+i*19,16+(i%2)*30,8,0,PI*2);x.fill()}const m=new THREE.Mesh(new THREE.SphereGeometry(.45,16,12),new THREE.MeshStandardMaterial({map:new THREE.CanvasTexture(c),roughness:.5}));m.castShadow=true;scene.add(m);return m})();
function goalScored(){GS.goals++;FB.cd=2.2;FB.vx=FB.vz=0;ping(520,.4);toast('\u26bd \u0647\u062f\u0641!',2.2)}
function ballUpd(dt){if(FB.cd>0){FB.cd-=dt;if(FB.cd<=0){FB.x=112;FB.z=-34;FB.vx=FB.vz=0}}else{
const kick=(ox,oz,vx,vz,rad,pw)=>{const dx=FB.x-ox,dz=FB.z-oz,d=Math.hypot(dx,dz);if(d<rad&&d>.01){const sp=Math.hypot(vx,vz);FB.vx=dx/d*(2+sp*pw)+vx*.4;FB.vz=dz/d*(2+sp*pw)+vz*.4;FB.x=ox+dx/d*rad;FB.z=oz+dz/d*rad}};
if(car)kick(car.position.x,car.position.z,Math.sin(car.vd===undefined?car.h:car.vd)*car.s,Math.cos(car.vd===undefined?car.h:car.vd)*car.s,2.2,1.2);else if(!riding)kick(P.position.x,P.position.z,P.vx||0,P.vz||0,.9,1.5);
FB.x+=FB.vx*dt;FB.z+=FB.vz*dt;const f=Math.pow(.35,dt);FB.vx*=f;FB.vz*=f;
if(FB.z<FB.z0+.45){FB.z=FB.z0+.45;FB.vz=Math.abs(FB.vz)*.7}if(FB.z>FB.z1-.45){FB.z=FB.z1-.45;FB.vz=-Math.abs(FB.vz)*.7}
const mouth=Math.abs(FB.z-FB.cz)<FB.gw;if(FB.x<FB.x0){if(mouth)goalScored();else{FB.x=FB.x0;FB.vx=Math.abs(FB.vx)*.7}}if(FB.x>FB.x1){if(mouth)goalScored();else{FB.x=FB.x1;FB.vx=-Math.abs(FB.vx)*.7}}}
BALL.position.set(FB.x,G(FB.x,FB.z)+.5,FB.z);BALL.rotation.x+=FB.vz*dt/.45;BALL.rotation.z-=FB.vx*dt/.45}
function gameUpd(dt){const pp=car?car.position:P.position;
for(let i=COINS.length-1;i>=0;i--){const m=COINS[i];m.rotation.y+=dt*2.5;m.position.y=m.userData.y0+Math.sin(T*2+m.userData.p)*.15;const dx=m.position.x-pp.x,dz=m.position.z-pp.z;if(dx*dx+dz*dz<5.8){scene.remove(m);COINS.splice(i,1);GS.coins++;ping(1200,.12);if(GS.coins>=GS.total){toast('\ud83e\ude99 \u062c\u0645\u0639\u062a \u0643\u0644 \u0627\u0644\u0639\u0645\u0644\u0627\u062a!',3);spawnCoins()}}}
raceUpd(dt,pp);ballUpd(dt);
if(nmEl.style.display==='none'&&!TS.shown){TS.shown=1;toast('\ud83e\ude99 \u0627\u062c\u0645\u0639 \u0627\u0644\u0639\u0645\u0644\u0627\u062a \u00b7 \ud83c\udfc1 \u0627\u062f\u062e\u0644 \u0627\u0644\u062d\u0644\u0642\u0629 \u0627\u0644\u0635\u0641\u0631\u0627\u0621 \u0628\u0627\u0644\u0633\u064a\u0627\u0631\u0629 \u00b7 \u26bd \u0627\u0644\u0645\u0644\u0639\u0628 \u0634\u0631\u0642 \u0627\u0644\u0645\u062f\u064a\u0646\u0629',7)}
if(TS.t>0)TS.t-=dt;
if(T-lastSc>.2){lastSc=T;scEl.textContent='\u26bd '+GS.goals+(GS.best?' \u00b7 \ud83c\udfc1 '+GS.best.toFixed(1)+'\u062b':'');
const tx=TS.t>0?TS.txt:(RC.on?'\ud83c\udfc1 '+(RC.i+1)+'/'+CPS.length+' \u00b7 '+RC.t.toFixed(1)+' \u062b':'');rtEl.textContent=tx;rtEl.style.display=tx?'block':'none'}}
const campOld2=campUpd;campUpd=function(dt){campOld2(dt);gameUpd(dt)};
// v19: city life, real trees, lights, traffic, police, radar, people
function buildPerson(style,col,pl,cfg){cfg=cfg||{};const g=new THREE.Group(),A=(q,pa)=>{q.castShadow=true;(pa||g).add(q);return q},
bx=(w,h,d,m,x,y,z,pa)=>{const q=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);q.position.set(x,y,z);return A(q,pa)},
cy=(r1,r2,h,m,x,y,z,pa,sz)=>{const q=new THREE.Mesh(new THREE.CylinderGeometry(r1,r2,h,14),m);q.position.set(x,y,z);if(sz)q.scale.z=sz;return A(q,pa)},
sp=(r,m,x,y,z,pa)=>{const q=new THREE.Mesh(new THREE.SphereGeometry(r,14,12),m);q.position.set(x,y,z);return A(q,pa)};
const sk=M([0xd9a47a,0xc68a5c,0xe8b88e,0xa8714a][pl?0:(R()*4)|0],{roughness:.7}),bk=M(0x111111),wh=M(0xffffff,{roughness:.9}),gold=M(0xe8b020,{metalness:.9,roughness:.25}),CC=new THREE.Color(col),head=new THREE.Group();
head.position.y=2.1;g.add(head);
const pal={thobe:[0xf2efe6,0xdddddd],casual:[CC.getHex(),0x2f4f8a],suit:[0x1d2128,0x1d2128],hoodie:[CC.getHex(),0x555a63],sport:[CC.getHex(),0x222831]}[style]||[CC.getHex(),0x2f4f8a],
top=M(pl&&cfg.clothes?cfg.clothes:(style==='thobe'?(pl?0xf4f1e8:new THREE.Color(col).lerp(new THREE.Color(0xf2efe6),.7)):pal[0]),{roughness:.8}),bot=M(pl&&cfg.clothes?new THREE.Color(cfg.clothes).multiplyScalar(.72):pal[1],{roughness:.85}),shoe=M(style==='suit'?0x0c0c0c:style==='thobe'?0x6b4a2a:0xf0f0f0,{roughness:.6});
if(style==='thobe'){const robe=new THREE.LatheGeometry([[.34,.12],[.39,.18],[.41,.35],[.39,.7],[.36,1.05],[.33,1.45],[.3,1.72],[.31,1.82],[.25,1.9],[.17,1.94],[0,1.94]].map(p=>new THREE.Vector2(p[0],p[1])),18),r=new THREE.Mesh(robe,top);r.position.y=.05;r.scale.z=.82;A(r);cy(.28,.28,.1,top,0,1.95,0,0,.8);const co=new THREE.Mesh(new THREE.TorusGeometry(.2,.035,6,14),M(0xcfc8b4));co.rotation.x=PI/2;co.position.y=2.04;g.add(co);const hem=new THREE.Mesh(new THREE.TorusGeometry(.39,.012,4,20),M(0xe2ded5,{roughness:.9}));hem.position.y=.23;hem.scale.z=.82;A(hem)}
else{const torso=new THREE.LatheGeometry([[.24,1.02],[.29,1.08],[.3,1.25],[.34,1.48],[.39,1.72],[.34,1.82],[.25,1.93],[0,1.93]].map(p=>new THREE.Vector2(p[0],p[1])),16),body=new THREE.Mesh(torso,top);body.scale.z=.78;A(body);cy(.3,.3,.2,bot,0,1,0,0,.74);if(style==='suit'){bx(.28,.62,.05,wh,0,1.65,.25);bx(.07,.55,.04,M(0xb3121f),0,1.58,.28)}if(style==='hoodie')sp(.22,top,0,2.02,-.22).scale.set(1.3,.9,.8)}
cy(.1,.1,.16,sk,0,2.1,0);
sp(.28,sk,0,.25,0,head);sp(.05,sk,-.28,.25,0,head);sp(.05,sk,.28,.25,0,head);bx(.06,.1,.08,sk,0,.22,.28,head);
for(const s of[-1,1]){sp(.055,wh,s*.1,.29,.245,head);sp(.03,bk,s*.1,.29,.29,head);bx(.11,.025,.03,bk,s*.1,.36,.25,head)}
bx(.14,.02,.03,M(0x7a3b3b),0,.1,.27,head);
if(style==='thobe'){const gh=new THREE.Mesh(new THREE.SphereGeometry(.38,16,10,0,PI*2,0,PI*.55),wh);gh.position.set(0,.43,0);gh.scale.set(1,.55,.9);A(gh,head);bx(.7,.55,.14,wh,0,.28,-.3,head);bx(.1,.45,.5,wh,-.34,.3,-.05,head);bx(.1,.45,.5,wh,.34,.3,-.05,head);const ag=new THREE.Mesh(new THREE.TorusGeometry(.3,.045,6,16),bk);ag.rotation.x=PI/2;ag.position.y=.45;head.add(ag);if(pl||R()<.5){bx(.23,.1,.07,bk,0,.13,.27,head);bx(.05,.13,.06,bk,-.16,.17,.25,head);bx(.05,.13,.06,bk,.16,.17,.25,head)}}
else{const hr=M(pl&&cfg.hair?cfg.hair:[0x2a1a10,0x111111,0x5a3a1a,0x8a6a3a][(R()*4)|0]);if(!(pl&&cfg.hairStyle==='none')){const hair=sp(.3,hr,0,.35,-.03,head);hair.scale.y=pl&&cfg.hairStyle==='long'?1.05:.6;}if(style==='sport'||style==='hoodie'||(style==='casual'&&R()<.5)){const cm=M(style==='sport'?0xe8e8e8:0x222831);cy(.3,.3,.1,cm,0,.45,0,head);bx(.4,.03,.3,cm,0,.42,.3,head)}if(R()<.3)bx(.3,.14,.1,hr,0,.1,.24,head)}
const lm=style==='thobe'?M(0xdddddd):bot;
g.legs=[-1,1].map(s=>{const p=new THREE.Group();p.position.set(s*.2,1,0);cy(.14,.11,1,lm,0,-.5,0,p);bx(.3,.16,.5,shoe,0,-.94,.08,p);g.add(p);return p});
g.arms=[-1,1].map(s=>{const p=new THREE.Group();p.position.set(s*.47,1.88,0);cy(.13,.1,.72,top,0,-.4,0,p);sp(.12,sk,0,-.82,0,p);if(pl&&s>0&&style!=='sport')bx(.23,.07,.27,gold,0,-.72,0,p);g.add(p);const shoulder=sp(.16,top,s*.36,1.86,0);shoulder.scale.set(1.15,.85,.9);return p});
g.head=head;return g}
function mkChar(col,cap,cape,pl){const st=pl?(window.PSTYLE||'thobe'):(cap?'thobe':['casual','suit','hoodie','sport'][(R()*4)|0]);return buildPerson(st,col,pl)}
let CUSTOM_AVATAR=null,CUSTOM_ANIMS=[],CUSTOM_READY=false;
function customChar(){
 if(!CUSTOM_AVATAR||!CUSTOM_ANIMS.some(a=>/walk|run/i.test(a.name)))return buildPerson('casual',0x1f6f8b,1);
 const g=new THREE.Group(),model=CUSTOM_AVATAR.clone(true);
 model.scale.set(.62,.82,.72);model.rotation.y=PI;
 model.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;if(o.material){o.material=o.material.clone();o.material.roughness=.82;o.material.metalness=.02}}});
 g.add(model);
 const mixer=new THREE.AnimationMixer(model),clips=CUSTOM_ANIMS,find=n=>clips.find(a=>new RegExp(n,'i').test(a.name)),idle=find('idle|stand'),walk=find('walk')||find('run'),run=find('run')||walk;
 const actions={idle:idle?mixer.clipAction(idle):null,walk:walk?mixer.clipAction(walk):null,run:run?mixer.clipAction(run):null};
 if(actions.idle)actions.idle.play();else if(actions.walk)actions.walk.play();
 g.userData.mixer=mixer;g.userData.actions=actions;g.userData.currentAction=actions.idle||actions.walk;
 // Hidden pivots keep compatibility with existing car-entry poses.
 g.legs=[new THREE.Group(),new THREE.Group()];g.arms=[new THREE.Group(),new THREE.Group()];
 g.userData.customAvatar=true;return g
}
function restyle(o,style,cfg){
 const n=style==='custom'&&CUSTOM_READY?customChar():buildPerson(style==='custom'?'thobe':style,0x1f6f8b,1,cfg);
 for(const c of o.children.slice())if(!c.isSprite)o.remove(c);
 while(n.children.length)o.add(n.children[0]);
 o.legs=n.legs;o.arms=n.arms;o.capeG=null;o.userData.customAvatar=!!n.userData.customAvatar;
}
function loadCustomAvatar(){
 if(!THREE.GLTFLoader)return;
 new THREE.GLTFLoader().load('character-model.glb',gltf=>{
  CUSTOM_AVATAR=gltf.scene;CUSTOM_ANIMS=gltf.animations||[];CUSTOM_READY=true;
  CUSTOM_AVATAR.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true}});
  if(window.PSTYLE==='custom'&&nmEl.style.display==='none')restyle(P,'custom');
  for(const e of RP.values())if(e.st==='custom')restyle(e.g,'custom');
 },undefined,err=>console.warn('Character model load failed',err));
}
loadCustomAvatar();
{const stl=document.querySelectorAll('#sty button');try{window.PSTYLE=localStorage.getItem('pstyle')||'casual';window.AVATAR_CFG=JSON.parse(localStorage.getItem('avatarCfg')||'null')||{height:1,skin:'#d9a47a',clothes:'#3976a8',hair:'#21170f',hairStyle:'short'}}catch(e){window.PSTYLE='casual';window.AVATAR_CFG={height:1,skin:'#d9a47a',clothes:'#3976a8',hair:'#21170f',hairStyle:'short'}}
const cfg=window.AVATAR_CFG;for(const [id,key] of [['avheight','height'],['avskin','skin'],['avclothes','clothes'],['avhair','hair'],['avhairstyle','hairStyle']]){const el=document.getElementById(id);if(el&&cfg[key]!==undefined)el.value=cfg[key]}
const mk2=()=>stl.forEach(b=>b.classList.toggle('on',b.dataset.s===window.PSTYLE));mk2();stl.forEach(b=>b.addEventListener('click',()=>{window.PSTYLE=b.dataset.s;mk2()}))}
// ---- real trees (instanced)
function palmFronds(){const pos=[],idx=[];let vi=0;const N=10,SEG=6;for(let k=0;k<N;k++){const a=k/N*PI*2+RS()*.3,dx=Math.cos(a),dz=Math.sin(a);
for(let s=0;s<=SEG;s++){const t=s/SEG,len=t*3.6,cy=-(t*t)*2.2+t*1.0,wd=.55*(1-t)*(t<.15?t/.15:1)+.03,cx=dx*len,cz=dz*len,px=-dz*wd,pz=dx*wd;pos.push(cx-px,cy,cz-pz,cx+px,cy,cz+pz)}
for(let s=0;s<SEG;s++){const b=vi+s*2;idx.push(b,b+1,b+2,b+1,b+3,b+2)}vi+=(SEG+1)*2}
const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();return g}
function iMesh(geo,mat,list,tint){const im=new THREE.InstancedMesh(geo,mat,list.length),m=new THREE.Matrix4(),q=new THREE.Quaternion(),e=new THREE.Euler(),s=new THREE.Vector3(),p=new THREE.Vector3(),c=new THREE.Color();
list.forEach((t,i)=>{e.set(0,t[4],0);q.setFromEuler(e);s.setScalar(t[3]);p.set(t[0],H(t[0],t[1]),t[1]);m.compose(p,q,s);im.setMatrixAt(i,m);if(tint){c.setHex(tint).offsetHSL(Math.sin(i*12.9)*.04,0,Math.sin(i*7.1)*.05);im.setColorAt(i,c)}});im.castShadow=true;im.frustumCulled=false;scene.add(im);return im}
const TB=[],TP=[],TA=[];
seedRS(7707);const free=(x,z,r)=>!hit(x,z,r)&&!circs.some(o=>Math.hypot(x-o.x,z-o.z)<o.r+r+.6);
function addTree(x,z,k,sc){(k==='p'?TP:k==='a'?TA:TB).push([x,z,k,sc,RS()*6.28]);circs.push({x,z,r:.45*sc})}
for(let u=-112;u<=112;u+=14){if(Math.abs(u)<14)continue;for(const s of[-1,1])for(const[x,z]of[[u,s*13.5],[s*13.5,u]]){if(!free(x,z,2.5))continue;addTree(x,z,(((u/14)|0)+s)%2?'p':'b',.9+RS()*.3)}}
{const gm=M(0x4f8a3c,{roughness:1});for(const[cx,cz]of PARKS){const gr=new THREE.Mesh(new THREE.CircleGeometry(13,24),gm);gr.rotation.x=-PI/2;gr.position.set(cx,.05,cz);gr.receiveShadow=true;scene.add(gr);for(let i=0;i<7;i++){const a=RS()*6.28,r=3+RS()*8;addTree(cx+Math.cos(a)*r,cz+Math.sin(a)*r,RS()<.35?'p':'b',.9+RS()*.5)}}}
for(let i=0,n=0;n<70&&i<600;i++){const a=RS()*PI*2,r=130+RS()*70,x=Math.cos(a)*r,z=Math.sin(a)*r;if(!free(x,z,3))continue;n++;addTree(x,z,RS()<.2?'p':'b',.9+RS()*.6)}
{const lm=M(0xffffff,{roughness:.9}),tm=M(0x6a4a2c,{roughness:1}),fr=M(0xffffff,{roughness:.8,side:THREE.DoubleSide});TREEMAT.lm=lm;TREEMAT.tm=tm;TREEMAT.fr=fr;
const bg=new THREE.CylinderGeometry(.22,.4,3.4,7);bg.translate(0,1.7,0);const c1=new THREE.IcosahedronGeometry(2.5,1);c1.scale(1,.85,1);c1.translate(0,4.8,0);const c2=new THREE.IcosahedronGeometry(1.8,1);c2.translate(1.7,4.1,.7);const c3=new THREE.IcosahedronGeometry(1.9,1);c3.translate(-1.6,4.2,-.6);
const pt=new THREE.CylinderGeometry(.2,.32,7,8);pt.translate(0,3.5,0);const pf=palmFronds();pf.translate(0,7,0);
const at=new THREE.CylinderGeometry(.2,.35,3.6,7);at.translate(0,1.8,0);const a1=new THREE.SphereGeometry(3.4,12,7);a1.scale(1,.32,1);a1.translate(0,4.3,0);const a2=new THREE.SphereGeometry(2.2,10,6);a2.scale(1,.3,1);a2.translate(1.8,3.8,1);
if(TB.length){iMesh(bg,tm,TB);iMesh(c1,lm,TB,0x3f7d3a);iMesh(c2,lm,TB,0x4a8a3e);iMesh(c3,lm,TB,0x37703a)}
if(TP.length){iMesh(pt,tm,TP);iMesh(pf,fr,TP,0x3a8a3a)}
if(TA.length){iMesh(at,tm,TA);iMesh(a1,lm,TA,0x5a8a3a);iMesh(a2,lm,TA,0x66903a)}}
// ---- traffic lights + crosswalks
const TLM={A:[0,1,2].map(()=>new THREE.MeshBasicMaterial({color:0x222222})),B:[0,1,2].map(()=>new THREE.MeshBasicMaterial({color:0x222222}))};
{const pm=M(0x2a2d33),hb=M(0x15171a);for(const[px,pz]of[[8.8,8.8],[-8.8,8.8],[8.8,-8.8],[-8.8,-8.8]]){const tg=new THREE.Group();tg.position.set(px,0,pz);const p=new THREE.Mesh(new THREE.CylinderGeometry(.12,.15,5.4,8),pm);p.position.set(0,2.7,0);p.castShadow=true;tg.add(p);const co={x:px,z:pz,r:.3};circs.push(co);BRK.push({id:'g'+BRK.length,kind:'tl',g:tg,c:co});
for(const[ax,yy]of[['A',5],['B',3.5]]){const hd=new THREE.Mesh(new THREE.BoxGeometry(.5,1.3,.5),hb);hd.position.set(0,yy,0);tg.add(hd);for(let i=0;i<3;i++)for(const s of[-1,1]){const l=new THREE.Mesh(new THREE.SphereGeometry(.15,8,6),TLM[ax][i]);if(ax==='A')l.position.set(0,yy+.4-i*.4,s*.26);else l.position.set(s*.26,yy+.4-i*.4,0);tg.add(l)}}scene.add(tg)}}
{const cm=new THREE.MeshBasicMaterial({color:0xf4f0e0}),g1=new THREE.BoxGeometry(3,.03,.9),g2=new THREE.BoxGeometry(.9,.03,3);for(const s of[-1,1])for(let k=-3;k<=3;k++){let m=new THREE.Mesh(g1,cm);m.position.set(s*11.5,.13,k*1.7);scene.add(m);m=new THREE.Mesh(g2,cm);m.position.set(k*1.7,.13,s*11.5);scene.add(m)}}
function lightA(){const c=T%20;return c<8?'g':c<10?'y':'r'}
function lightB(){const c=T%20;return c<10?'r':c<18?'g':'y'}
function tlUpd(){for(const[k,s]of[['A',lightA()],['B',lightB()]]){TLM[k][0].color.setHex(s==='r'?0xff2a2a:0x3a0a0a);TLM[k][1].color.setHex(s==='y'?0xffc21a:0x3a2e08);TLM[k][2].color.setHex(s==='g'?0x2aff6a:0x0a3a1a)}}
// ---- AI traffic on the north-south road
const TRF=[];
{const cl=[0xc81e1e,0x1e5ac8,0xdedede,0x222222,0xe8b020];for(let i=0;i<5;i++){const dir=i<3?1:-1,t=(i%2?mkSedan:mkCar)(cl[i]);t.dir=dir;t.v0=9+R()*4;t.position.set(dir>0?-3.5:3.5,0,dir*(-95+(i%3)*55+R()*10));t.h=dir>0?0:PI;t.s=0;t.rotation.order='YXZ';t.pt=t.rl=0;t.rotation.y=t.h;t.ai='tr';t.nogo=1;regCar(t,'t'+i);scene.add(t);cars.push(t);TRF.push(t)}}
function trafUpd(dt){const A=lightA();for(const t of TRF){if(!t.ai||t.own||(t.rm&&T-t.rm<1.5))continue;const dir=t.dir,u=dir*t.position.z;let vt=t.v0;
if(A!=='g'&&u<-9.5&&u>-45)vt=Math.min(vt,Math.max(0,(-9.5-u)*1.1));
for(const o of cars){if(o===t)continue;const dx=o.position.x-t.position.x,dz=(o.position.z-t.position.z)*dir;if(Math.abs(dx)<2.6&&dz>0&&dz<16)vt=Math.min(vt,Math.max(0,(dz-7)*1.2))}
t.s+=(vt-t.s)*Math.min(1,dt*(vt<t.s?2.5:1));t.position.z+=dir*t.s*dt;t.position.x=dir>0?-3.5:3.5;t.h=dir>0?0:PI;t.vd=t.h;t.rotation.y=t.h;t.position.y=H(t.position.x,t.position.z);
if(Math.abs(t.position.z)>135)t.position.z=-dir*130;for(const w of t.wh)w.s.rotation.x+=t.s*dt/(w.r||.47)}}
// ---- police + wanted
const POL=[],polR=new THREE.MeshBasicMaterial({color:0xff2020}),polB=new THREE.MeshBasicMaterial({color:0x2060ff});
for(let i=0;i<3;i++){const t=mkSedan(0xf4f4f4),lb=new THREE.Group(),a=new THREE.Mesh(new THREE.BoxGeometry(.7,.14,.3),polR),b=new THREE.Mesh(new THREE.BoxGeometry(.7,.14,.3),polB);a.position.set(-.4,1.78,0);b.position.set(.4,1.78,0);lb.add(a,b);t.add(lb);t.rotation.order='YXZ';t.pt=t.rl=0;t.s=0;t.h=0;t.ai='pol';t.nogo=1;t.position.set(0,0,-600);t.visible=false;regCar(t,'p'+i);scene.add(t);cars.push(t);POL.push(t)}
let wanted=0,wantedT=0,cash=0,lastHits=0,bustT=0,bustShow=0,sirenG=null,sirenO=null;
const gtaEl=document.getElementById('gta'),bustEl=document.getElementById('bust');
function doBust(){bustShow=2.6;wanted=0;cash=Math.max(0,cash-200);bustT=0;if(riding)unride();if(car)toggle();P.position.set(8,0,12);bustEl.style.display='flex'}
function policeUpd(dt){const tgt=car?car.position:P.position,n=wanted?Math.min(3,wanted):0;let near=1e9;
POL.forEach((t,i)=>{if(t===car||t.own)return;if(i>=n){t.visible=false;t.position.set(0,0,-600);t.s=0;return}
if(!t.visible){const a=R()<.5,sx=R()<.5?-1:1;t.position.set(a?sx*100:0,0,a?0:sx*100);t.h=Math.atan2(tgt.x-t.position.x,tgt.z-t.position.z);t.s=0;t.visible=true}
const dx=tgt.x-t.position.x,dz=tgt.z-t.position.z,d=Math.hypot(dx,dz);near=Math.min(near,d);let da=Math.atan2(dx,dz)-t.h;da=((da+PI)%(2*PI)+2*PI)%(2*PI)-PI;t.h+=Math.max(-1,Math.min(1,da*2))*dt*1.8;
const vt=d<7?0:Math.min(16+wanted*2,d*1.2);t.s+=(vt-t.s)*Math.min(1,dt*(vt>t.s?.7:2));t.position.x+=Math.sin(t.h)*t.s*dt;t.position.z+=Math.cos(t.h)*t.s*dt;push(t.position,2.4);t.position.y=H(t.position.x,t.position.z);t.rotation.y=t.h;t.vd=t.h;for(const w of t.wh)w.s.rotation.x+=t.s*dt/(w.r||.47)});
const f=Math.sin(T*14)>0;polR.color.setHex(f?0xff2020:0x300808);polB.color.setHex(f?0x081030:0x2060ff);
if(near<4.5&&(!car||Math.abs(car.s)<4))bustT+=dt;else bustT=Math.max(0,bustT-dt);if(bustT>2.5)doBust();
if(AC&&wanted){if(!sirenO){sirenO=AC.createOscillator();sirenO.type='sawtooth';sirenG=AC.createGain();sirenG.gain.value=0;const lf=AC.createBiquadFilter();lf.type='lowpass';lf.frequency.value=1800;sirenO.connect(lf);lf.connect(sirenG);sirenG.connect(mg);sirenO.start()}
sirenO.frequency.setTargetAtTime(800+400*Math.sin(T*4.5),AC.currentTime,.03);sirenG.gain.setTargetAtTime(near<160?.1*(1-near/160):0,AC.currentTime,.1)}else if(sirenG)sirenG.gain.setTargetAtTime(0,AC.currentTime,.1)}
// ---- cash
const CASH=[];function placeCash(g){const a=R()<.5,u=(R()-.5)*150;g.position.set(a?u:(R()-.5)*9,0,a?(R()-.5)*9:u)}
{const gm=M(0x2f9e4a,{roughness:.6}),bm=M(0xf4f0e0,{roughness:.6});for(let i=0;i<14;i++){const g=new THREE.Group(),b=new THREE.Mesh(new THREE.BoxGeometry(.9,.35,.5),gm),s=new THREE.Mesh(new THREE.BoxGeometry(.2,.37,.52),bm);g.add(b,s);placeCash(g);scene.add(g);CASH.push(g)}}
function ding(){if(!AC)return;const t=AC.currentTime,o=AC.createOscillator(),g=AC.createGain();o.type='triangle';o.frequency.setValueAtTime(880,t);o.frequency.setValueAtTime(1320,t+.08);g.gain.setValueAtTime(.2,t);g.gain.exponentialRampToValueAtTime(.001,t+.25);o.connect(g);g.connect(mg);o.start(t);o.stop(t+.3)}
function cashUpd(dt){const o=car?car.position:P.position;CASH.forEach((g,i)=>{g.rotation.y+=dt*2;g.position.y=1+Math.sin(T*2+i)*.2;if(Math.hypot(g.position.x-o.x,g.position.z-o.z)<3){cash+=100;ding();placeCash(g)}})}
// ---- minimap removed
function gtaUpd(dt){tlUpd();trafUpd(dt);policeUpd(dt);cashUpd(dt);
if(hits>lastHits){wanted=Math.min(5,wanted+(hits-lastHits));wantedT=22;lastHits=hits}wantedT-=dt;if(wanted>0&&wantedT<=0){wanted--;wantedT=18}
gtaEl.textContent=(wanted?'\u2b50'.repeat(wanted)+'  ':'')+'$'+cash+(window.NETN>1?'  \ud83c\udf10'+window.NETN:'');if(bustShow>0){bustShow-=dt;if(bustShow<=0)bustEl.style.display='none'}}
// v20: city everywhere + online client
{const pv=new THREE.Mesh(new THREE.PlaneGeometry(440,440),M(0x7d7f7c,{roughness:.95}));pv.rotation.x=-PI/2;pv.position.y=.02;pv.receiveShadow=true;scene.add(pv);
const classes=[[16,22],[16,38],[18,60]],mats=[],geos=[],lists=[[],[],[]];
classes.forEach(([w,hh],i)=>{const t=bt[i%3].clone();t.needsUpdate=true;t.repeat.set(w/9,hh/14);geos.push(new THREE.BoxGeometry(w,hh,w));mats.push(new THREE.MeshStandardMaterial({map:t,emissive:0xffffff,emissiveMap:t,emissiveIntensity:.12,roughness:.7}))});
seedRS(31337);for(let gx=-3;gx<=3;gx++)for(let gz=-3;gz<=3;gz++){if(!gx||!gz||(Math.abs(gx)<4&&Math.abs(gz)<4))continue;if(RS()<.18)continue;const k=(RS()*3)|0,x=gx*27+(RS()-.5)*5,z=gz*27+(RS()-.5)*5,sx=.85+RS()*.35,sz=.85+RS()*.35,hw=classes[k][0]/2;lists[k].push([x,z,sx,sz]);boxes.push({x0:x-hw*sx,x1:x+hw*sx,z0:z-hw*sz,z1:z+hw*sz})}
lists.forEach((L,k)=>{if(!L.length)return;const im=new THREE.InstancedMesh(geos[k],mats[k],L.length),m=new THREE.Matrix4(),q=new THREE.Quaternion(),s=new THREE.Vector3(),p=new THREE.Vector3();L.forEach((b,i)=>{s.set(b[2],1,b[3]);p.set(b[0],classes[k][1]/2,b[1]);m.compose(p,q,s);im.setMatrixAt(i,m)});im.castShadow=true;im.receiveShadow=true;im.frustumCulled=false;scene.add(im)})}
window.NETN=0;
function startWS(){return new Promise(res=>{try{const qs=new URLSearchParams(location.search).get('ws');if(!qs&&(!/^https?:$/.test(location.protocol)||/claude|anthropic/i.test(location.host))){res(false);return}
const url=qs||((location.protocol==='https:'?'wss://':'ws://')+location.host);if(WSX||WSCONN){res(!!WSX);return}WSCONN=1;const ws=new WebSocket(url);let ok=false;const to=setTimeout(()=>{if(!ok){try{ws.close()}catch(e){}}},3500);
const fail=()=>{WSCONN=0;res(false)};
ws.onopen=()=>{ok=true;clearTimeout(to);WSCONN=0;{const _s=ws.send.bind(ws);ws.send=d=>{NETB.tx+=d.length;return _s(d)}}WSX=ws;WSTRY=0;NETMODE=1;PEERS=[];NETCARS=[];NETP.clear();NETC.clear();LASTSTATIC='';LASTSIG='';LASTSENT=0;ws.send(JSON.stringify({t:'h',k:NETKEY}));
ROOM={presence:o=>{const nop={catch(){}};if(ws.readyState!==1)return nop;const now=performance.now(),m=Object.assign({},o),stat=o.n+'|'+o.st;
if(stat===LASTSTATIC){delete m.n;delete m.st}                       // name + look are sent only when they change
m.vo=VOICE.vo;m.mk=VOICE.mk;const sig=m.x+','+m.z+','+m.h+','+m.s+','+m.c+','+m.vo+','+m.mk+','+m.en+','+m.rpm+','+m.th+','+JSON.stringify(m.tw||null)+','+JSON.stringify(m.tu||null);
if(!m.pk&&stat===LASTSTATIC&&sig===LASTSIG&&now-LASTSENT<5000)return nop;   // nothing changed: only a slow 5 s refresh. Liveness is NOT decided by this: the server uses the real connection (ping/pong)
LASTSTATIC=stat;LASTSIG=sig;LASTSENT=now;ws.send(JSON.stringify({t:'p',d:m}));return nop}};res(true)};
ws.onmessage=e=>{try{NETB.rx+=e.data.length;const m=JSON.parse(e.data);if(WSX!==ws)return;
if(m.t==='s')netApplyFull(m);else if(m.t==='u')netApplyDelta(m);else if(m.t==='v')VOICE.signal(m);else if(m.t==='i')VOICE.setIce(m.ice);else if(m.t==='v')VOICE.signal(m);else if(m.t==='pong'){PONGN=Math.max(PONGN,m.n|0);if(PINGAT[m.n]){NETRTT=Math.round(performance.now()-PINGAT[m.n]);delete PINGAT[m.n]}}else if(m.t==='b')brkRemote(m.k,m.x,m.z,false);else if(m.t==='td'){if(car&&car.towedCar&&car.towedCar.cid===m.c){const q=car.towedCar;towDropNow(car);q.towedBy=null;toast('⚠️ سيارة محجوزة للاعب آخر',2)}}else if(m.t==='r'){for(const id of m.k||[])brkRepair(id)}
else if(m.t==='d')onDeny(m.c,m.o);
else if(m.t==='k'){NETMODE=0;const k=document.createElement('div');k.style.cssText='position:fixed;top:8px;left:50%;transform:translateX(-50%);background:#a33;color:#fff;padding:8px 14px;border-radius:8px;z-index:99;font:14px system-ui';k.textContent='\u26a0 \u062a\u0645 \u0641\u062a\u062d \u0627\u0644\u0644\u0639\u0628\u0629 \u0641\u064a \u0646\u0627\u0641\u0630\u0629 \u0623\u062e\u0631\u0649';document.body.appendChild(k)}}catch(_){}};
ws.onerror=()=>{if(!ok){clearTimeout(to);fail()}};
ws.onclose=()=>{clearTimeout(to);if(!ok)fail();if(WSX===ws){WSX=null;ROOM=null;PEERS=[];NETCARS=[];NETP.clear();NETC.clear();window.NETN=0;VOICE.reset('disconnect')}if(NETMODE&&!WSX)wsReconnect()}}catch(e){WSCONN=0;res(false)}})}
function wsReconnect(){if(WSR)return;WSR=setTimeout(async()=>{WSR=0;if(WSX||WSCONN||!NETMODE)return;const ok=await startWS();if(!ok)wsReconnect()},Math.min(10000,1000*Math.pow(2,WSTRY++)))}
addEventListener('pagehide',()=>{try{VOICE.reset('leave')}catch(e){}try{if(WSX)WSX.close(1000)}catch(e){}});
// v25c: connection watchdog. The server decides who is gone from the real connection (ping/pong); the client uses its own probe to notice a dead link quickly
// (Wi-Fi/cell switch, phone woke up, battery saver). No answer in 5 s => drop that socket at once and reconnect (the server hands the old session over by key).
function wsDrop(ws){if(WSX!==ws)return;VOICE.reset('disconnect');WSX=null;ROOM=null;PEERS=[];NETCARS=[];NETP.clear();NETC.clear();window.NETN=0;try{ws.close()}catch(e){}if(NETMODE)wsReconnect()}
function wsProbe(){const ws=WSX;if(!ws||ws.readyState!==1)return;const n=++PINGN;PINGAT[n]=performance.now();try{ws.send(JSON.stringify({t:'ping',n}))}catch(e){wsDrop(ws);return}
setTimeout(()=>{if(WSX===ws&&PONGN<n)wsDrop(ws)},5000)}
function wsResume(){if(!NETMODE)return;if(!WSX&&!WSCONN)wsReconnect();else wsProbe()}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)wsResume()});
addEventListener('online',wsResume);addEventListener('pageshow',wsResume);
setInterval(wsProbe,10000);   // timers may be throttled in the background: that is fine, the server does not depend on them
async function startRoom(){if(ROOMSTART)return;ROOMSTART=1;if(await startWS())return;if(/^https?:$/.test(location.protocol)&&!/claude|anthropic/i.test(location.host)){NETMODE=1;wsReconnect();return}try{if(!window.claude||!claude.use)return;const rm=await claude.use('room');if(!rm)return;ROOM=rm;rm.onPeers(c=>{PEERS=c.peers})}catch(e){}}
// v21: tuning garage
const UP0={eng:0,trans:0,exh:0,flt:0,trb:0,ecu:0,ic:0,inj:0,own:{}},PR={eng:[300,700,1500,3000],trans:[250,600,1200,2400],flt:[200,500,1100],trb:[800,1700,3200],ecu:[450,950,1900],ic:[600,1300],inj:[700,1500,2800],exh:[0,150,400]},MX={eng:4,trans:4,flt:3,trb:3,ecu:3,ic:2,inj:3};
const TN=document.getElementById('tune'),tbtn=document.getElementById('tb');let GARAGE=null;
try{const s=SAVED.up;for(const id in s){const c=CARMAP.get(id);if(c&&s[id]&&typeof s[id]==='object'){c.tun=tuneData(s[id])}}const cs=localStorage.getItem('cityCash');cash=cs===null?1000:(+cs||0)}catch(e){cash=1000}
function saveUp(){saveCars();try{localStorage.setItem('cityCash',String(cash))}catch(e){}}
{const gx=-21,gz=-14,wm=M(0xdfe6ee,{roughness:.7}),bd=new THREE.Mesh(new THREE.BoxGeometry(10,4.6,6),wm);bd.position.set(gx,2.3,gz);bd.castShadow=bd.receiveShadow=true;scene.add(bd);boxes.push({x0:gx-5,x1:gx+5,z0:gz-3,z1:gz+3});
const rf=new THREE.Mesh(new THREE.BoxGeometry(10.4,.4,6.4),M(0x2f4f8a));rf.position.set(gx,4.8,gz);scene.add(rf);
const dr=new THREE.Mesh(new THREE.PlaneGeometry(6,3.2),mkMat(0,256,136,(x,w,h)=>{x.fillStyle='#3a4150';x.fillRect(0,0,w,h);x.fillStyle='#8b93a3';for(let i=0;i<10;i++)x.fillRect(0,i*14,w,3)}));dr.position.set(gx,1.6,gz+3.02);scene.add(dr);
const sg=new THREE.Mesh(new THREE.PlaneGeometry(7,1.3),mkMat(0,256,48,(x,w,h)=>{x.fillStyle='#e8a23a';x.fillRect(0,0,w,h);x.fillStyle='#2a1a05';x.font='bold 30px system-ui,Tahoma';x.textAlign='center';x.textBaseline='middle';x.fillText('ورشة التطوير',w/2,h/2)}));sg.position.set(gx,3.95,gz+3.04);scene.add(sg);
const ring=new THREE.Mesh(new THREE.RingGeometry(2.2,2.8,32),new THREE.MeshBasicMaterial({color:0x3cff7a,transparent:true,opacity:.8,depthWrite:false}));ring.rotation.x=-PI/2;ring.position.set(gx,.16,gz+7.2);scene.add(ring);GARAGE={x:gx,z:gz+7.2,ring}}
function tuneData(v){const u=Object.assign({},UP0,v&&typeof v==='object'?v:{});u.own=Object.assign({},UP0.own,v&&v.own&&typeof v.own==='object'?v.own:{});for(const k of Object.keys(MX))u[k]=Math.max(0,Math.min(MX[k],Number.isFinite(+u[k])?Math.floor(+u[k]):0));u.exh=[0,1,2].includes(+u.exh)?+u.exh:0;return u}
function pwr(u){return Math.round((.11*(u.eng||0)+.09*(u.trb||0)+.035*(u.flt||0)+.075*(u.ecu||0)+.045*(u.ic||0)+.065*(u.inj||0))*100)}
function renderTune(c){c.tun=tuneData(c.tun);const u=c.tun,pips=(n,m)=>'●'.repeat(n)+'○'.repeat(m-n);
const locked=!!c.flatbed;const row=(t,d,k)=>{const lv=u[k],cost=PR[k][lv],max=lv>=MX[k];return `<div class="tr"><div><b>${t}</b><div class="td">${d}</div><div class="tp">${pips(lv,MX[k])}</div></div><button data-a="${k}" ${locked||max||cash<cost?'disabled':''}>${max?'أقصى':'ترقية $'+cost}</button></div>`};
const ex=(t,d,v)=>{const on=u.exh===v,own=v===0||u.own[v],cost=PR.exh[v];return `<button class="ex ${on?'on':''}" data-a="exh" data-v="${v}" ${locked||(!on&&!own&&cash<cost)?'disabled':''}>${t}${own?'':' $'+cost}</button>`};
TN.innerHTML=`<div id="tpn"><div class="th">🔧 ورشة التطوير</div><div class="tc">💵 $${cash} · القوة +${pwr(u)}% · أقصى سرعة ~${Math.round((c.tk?24:(c.hx?42:76))*(1+.055*(u.eng||0)+.035*(u.trb||0)+.025*(u.ecu||0))*3.6)} كم/س · صحة السيارة ${Math.round(c.hp===undefined?100:c.hp)}%</div>`+`<div class="tr"><div><b>الإصلاح</b><div class="td">يصلّح الأضرار ويرجّع اللون</div></div><button data-a="rep" ${Math.ceil((100-(c.hp===undefined?100:c.hp))*3)<=0||cash<Math.ceil((100-(c.hp===undefined?100:c.hp))*3)?'disabled':''}>إصلاح · $${Math.ceil((100-(c.hp===undefined?100:c.hp))*3)}</button></div>`+
row('المكينة','قوة أكبر وسرعة قصوى أعلى','eng')+row('ناقل الحركة','تبديل أسرع وتسارع أحسن في القيرات العالية','trans')+row('فلتر الهواء','استجابة أسرع للبنزين وقوة أكثر','flt')+row('التيربو','ضغط أعلى وقوة إضافية','trb')+row('كمبيوتر ECU','تحسين برمجة الوقود والتوقيت والتسارع','ecu')+row('مبرد التيربو','يقلل حرارة الهواء ويحافظ على القوة','ic')+row('بخاخات الوقود','تغذية أقوى للمحرك عند الضغط','inj')+
`<div class="tr"><div><b>العادم</b><div class="td">كاتم: بدون شرار ولا فرقعة · رياضي: صوت أعلى وشرار أكبر</div></div></div><div class="exr">${ex('عادي','',0)}${ex('كاتم','',1)}${ex('رياضي','',2)}</div><button class="cl" data-a="x">إغلاق</button></div>`}
function openTune(){if(!car||!GARAGE)return;const c=car;c.tun=tuneData(c.tun);renderTune(c);TN.style.display='flex'}
function closeTune(){TN.style.display='none';saveUp()}
TN.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('button');if(!b||b.disabled||!car)return;const a=b.dataset.a,u=car.tun;if(!u)return;
if(a==='x'){closeTune();return}
if(MX[a]){const lv=u[a],cost=PR[a][lv];if(cost===undefined||cash<cost)return;cash-=cost;u[a]=lv+1;ding()}
else if(a==='rep'){const hp=car.hp===undefined?100:car.hp,cost=Math.ceil((100-hp)*3);if(cost<=0||cash<cost)return;cash-=cost;car.hp=100;car.wreck=0;car.warn=0;dmgVis(car);ding()}else if(a==='exh'){const t=+b.dataset.v;if(t===u.exh)return;if(t===0||u.own[t])u.exh=t;else{const cost=PR.exh[t];if(cash<cost)return;cash-=cost;u.own[t]=1;u.exh=t;ding()}}
renderTune(car);saveUp()});
tbtn.addEventListener('pointerdown',e=>{e.preventDefault();openTune()});
function tuneUpd(){if(!GARAGE)return;const near=car&&Math.hypot(car.position.x-GARAGE.x,car.position.z-GARAGE.z)<4.5&&Math.abs(car.s)<6,open=TN.style.display==='flex';
tbtn.style.display=near&&!open?'block':'none';GARAGE.ring.material.opacity=.5+.3*Math.sin(T*3);if(open){if(!near)closeTune();else car.s=0}}
// v22: safety net + fewer draw calls for cars
function mergeGroup(gr,skip){try{const by=new Map(),rm=[];for(const c of gr.children){if(!c.isMesh||c===skip)continue;c.updateMatrix();const ge=c.geometry.index?c.geometry.toNonIndexed():c.geometry.clone();ge.applyMatrix4(c.matrix);const k=c.material.uuid;if(!by.has(k))by.set(k,{m:c.material,g:[]});by.get(k).g.push(ge);rm.push(c)}
const add=[];for(const{m,g}of by.values()){let n=0;for(const ge of g)n+=ge.attributes.position.count;const pos=new Float32Array(n*3),nor=new Float32Array(n*3),uv=new Float32Array(n*2);let o=0;for(const ge of g){pos.set(ge.attributes.position.array,o*3);nor.set(ge.attributes.normal.array,o*3);if(ge.attributes.uv)uv.set(ge.attributes.uv.array,o*2);o+=ge.attributes.position.count}
const bg=new THREE.BufferGeometry();bg.setAttribute('position',new THREE.BufferAttribute(pos,3));bg.setAttribute('normal',new THREE.BufferAttribute(nor,3));bg.setAttribute('uv',new THREE.BufferAttribute(uv,2));const me=new THREE.Mesh(bg,m);me.castShadow=true;add.push(me)}
rm.forEach(c=>gr.remove(c));add.forEach(m=>gr.add(m))}catch(e){}}
function mergeCar(g){mergeGroup(g,g.glow);for(const w of g.wh){mergeGroup(w.s);mergeGroup(w.p)}}
let errN=0;function errShow(e){if(errN++>200)return;const el=document.getElementById('err');if(el){el.style.display='block';el.textContent='⚠ '+(e&&e.message?e.message:e)+' | '+String(e&&e.stack||'').split('\n')[1]}}
function loop(){try{loop0()}catch(e){errShow(e);try{ren.render(scene,cam)}catch(_){}}}
// v23: openable hood with visible engine
function mkEngine(cz,by){const e=new THREE.Group(),bx=(w,h,d,m,x,y,z)=>{const q=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);q.position.set(x,y,z);q.castShadow=true;e.add(q);return q},
cy=(r1,r2,l,m,x,y,z,rx,rz)=>{const q=new THREE.Mesh(new THREE.CylinderGeometry(r1,r2,l,12),m);q.position.set(x,y,z);q.rotation.set(rx||0,0,rz||0);q.castShadow=true;e.add(q);return q};
const dark=M(0x15171a,{roughness:.8}),metal=M(0x7a8088,{metalness:.9,roughness:.35}),vm=M(0x555a63,{metalness:.6,roughness:.4}),rub=M(0x0e0e10,{roughness:.9}),red=M(0xc23b22,{roughness:.5}),hot=M(0x8a5a3a,{metalness:.7,roughness:.5}),fc=M(0x3a7bd5,{metalness:.5,roughness:.4}),chr=M(0xd8dde4,{metalness:1,roughness:.2});
bx(1.3,.04,1.15,dark,0,by,cz);bx(.78,.3,.78,metal,0,by+.18,cz);bx(.3,.1,.74,vm,-.27,by+.38,cz);bx(.3,.1,.74,vm,.27,by+.38,cz);bx(.46,.1,.5,metal,0,by+.46,cz);
cy(.06,.06,.7,hot,-.46,by+.2,cz,PI/2);cy(.06,.06,.7,hot,.46,by+.2,cz,PI/2);cy(.07,.07,.12,red,0,by+.55,cz-.1);
bx(1.3,.45,.07,dark,0,by+.25,cz+.68);cy(.2,.2,.04,rub,0,by+.25,cz+.62,PI/2);for(let i=0;i<6;i++)bx(1.2,.02,.075,chr,0,by+.08+i*.07,cz+.7);
bx(.26,.22,.18,rub,-.55,by+.12,cz-.45);bx(.05,.04,.05,red,-.5,by+.25,cz-.45);cy(.03,.03,.5,rub,.3,by+.35,cz+.35,0,PI/2);
const std=bx(.36,.12,.22,rub,.45,by+.12,cz-.3),sc=cy(.07,.14,.22,fc,.45,by+.17,cz-.3);sc.material=fc;
const tb=new THREE.Group();const t1=new THREE.Mesh(new THREE.CylinderGeometry(.13,.13,.2,14),hot),t2=new THREE.Mesh(new THREE.CylinderGeometry(.09,.09,.14,14),chr);t1.rotation.z=PI/2;t2.rotation.z=PI/2;t2.position.x=.17;tb.add(t1,t2);tb.position.set(-.6,by+.22,cz+.15);e.add(tb);
engDetail(e,cz,by);e.vm=vm;e.fc=fc;e.std=std;e.sc=sc;e.tb=tb;return e}
function addHood(g,kind){try{const pm=g.paintM||(g.children[0]&&g.children[0].material);if(!pm)throw new Error('hood paint material missing');P0=kind?[1,1.205]:[.9,1.245],C=kind?[1.9,1.185]:[1.8,1.215],P1=kind?[2.5,.975]:[2.3,.895],th=.05,dx=P1[0]-P0[0],cx=C[0]-P0[0],cy=C[1]-P0[1];
const sh=new THREE.Shape();sh.moveTo(0,0);sh.quadraticCurveTo(cx,cy,dx,P1[1]-P0[1]);sh.lineTo(dx,P1[1]-P0[1]-th);sh.quadraticCurveTo(cx,cy-th,0,-th);sh.lineTo(0,0);
const geo=new THREE.ExtrudeGeometry(sh,{depth:1.5,bevelEnabled:true,bevelThickness:.03,bevelSize:.03,bevelSegments:3,curveSegments:14});geo.translate(0,0,-.75);geo.rotateY(-PI/2);
g.paintM=pm;g.paintM0=pm.color.clone();const hm=new THREE.Mesh(geo,pm);hm.castShadow=true;const hp=new THREE.Group();hp.position.set(0,P0[1],P0[0]);hp.add(hm);g.add(hp);
const eg=mkEngine(kind?1.75:1.55,kind?1.1:1.12);eg.visible=false;g.add(eg);g.hood={p:hp,eng:eg,open:0,tgt:0,fz:3.4}}catch(e){}}
function hoodSync(c){const u=c.tun||UP0,e=c.hood.eng;e.vm.color.setHex([0x555a63,0xc23b22,0x3a7bd5,0xe8b020,0x9b59b6][Math.min(4,u.eng||0)]);e.vm.emissive.setHex((u.eng||0)>=3?0x553300:0);e.tb.visible=(u.trb||0)>0;e.sc.visible=(u.flt||0)>0;e.std.visible=!(u.flt>0);e.fc.color.setHex(u.flt>1?0xc23b22:0x3a7bd5)}
const HD=document.getElementById('hd');
const EI=document.getElementById('ei');let engineView=null;
function hoodTarget(){let b=null,bd=8.0;if(car&&car.hood&&Math.abs(car.s||0)<1.2)return car;for(const c of cars){if(!c.hood||c.visible===false||Math.abs(c.s||0)>3)continue;const fx=c.position.x+Math.sin(c.h)*c.hood.fz,fz=c.position.z+Math.cos(c.h)*c.hood.fz,front=Math.hypot(P.position.x-fx,P.position.z-fz),body=Math.hypot(P.position.x-c.position.x,P.position.z-c.position.z),d=Math.min(front,body*.88);if(d<bd){bd=d;b=c}}return b}
function toggleHood(){const c=hoodTarget();if(!c)return;c.hood.tgt=c.hood.tgt?0:1;if(c.hood.tgt)camPitch=.85;else if(engineView===c)engineView=null}
HD.addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();toggleHood()});
EI.addEventListener('pointerdown',e=>{e.preventDefault();if(engineView){engineView=null;EI.textContent='👁 معاينة المحرك'}else{const c=hoodTarget();if(c&&c.hood.open>.55){engineView=c;EI.textContent='↩ رجوع للّاعب'}}});
function hoodUpd(dt){for(const c of cars){const h=c.hood;if(!h)continue;if(Math.abs(c.s||0)>3)h.tgt=0;h.open+=(h.tgt-h.open)*Math.min(1,dt*4);h.p.rotation.x=-1.15*h.open-(h.dmg||0)*(1-h.open);h.eng.visible=h.open>.04;if(h.eng.visible){hoodSync(c);if(h.eng.fan)h.eng.fan.rotation.z+=dt*(c.ign?22:0);h.eng.position.y=c.ign?Math.sin(T*70)*.004*(1+(c.rpm||0)/3000):0}}
if(engineView&&(!engineView.hood||engineView.hood.open<.5||Math.abs(engineView.s||0)>3)){engineView=null;EI.textContent='👁 معاينة المحرك'}
const t=hoodTarget();HD.style.display=t?'block':'none';if(t)HD.textContent=t.hood.tgt?'🔧 اقفل الكبوت':'🔧 افتح الكبوت';EI.style.display=t&&t.hood.open>.55?'block':'none';HINF.style.display=(t&&t.hood.tgt&&t.hood.open>.5)?'block':'none';if(t&&t.hood.tgt){const u=t.tun||UP0,hp=Math.round((t.tk?280:360)*(1+pwr(u)/100));HINF.textContent='⚙ '+(t.tk?'ديزل 2.8L':'V8 4.0L')+' · '+hp+' حصان · المكينة '+u.eng+' · تيربو '+(u.trb?'✓':'✗')+' · فلتر '+u.flt}}
// v24: fuel, ignition, settings, FPV, animations
let CFG={q:0,fps:60,aa:1,sf:1,fpv:0,cam:11};try{Object.assign(CFG,JSON.parse(localStorage.getItem('cityCfg')||'{}'))}catch(e){}
let QPR=Math.min(devicePixelRatio,2),SSF=1,FPSCAP=CFG.fps,NPCD=110,lastF=0,fpsN=0,fpsT=0,fpsV=0;
const fuelCap=c=>c.tk?80:55,PRICE=3,tempI=document.querySelector('#tempb i'),tempT=document.getElementById('tempt');
function ignStep(c,dt,th){if(c.ap)return 1;if(!c.ign){E.hold=1;c.rpm*=.9;c.tempC=Math.max(20,(c.tempC||20)-dt*.2);return 0}
if(c.fuel===undefined)c.fuel=fuelCap(c)*(.45+R()*.3);
if(c.fuel<=0){c.fuel=0;c.ign=0;stopEngineSound(c);toast('⛽ خلص البنزين!',4);return 0}
const t=c.tun||UP0,sp=Math.abs(c.s),load=Math.max(0,th),target=88+(c.tk?4:0)+load*24;c.tempC=(c.tempC||20)+(target-(c.tempC||20))*Math.min(1,dt/(target>(c.tempC||20)?38:24));
const rate=(.004+.09*load*(.5+.5*Math.min(1,sp/40)))*(1+.12*(t.eng||0)+.19*(t.trb||0)+.055*(t.flt||0)+.16*(t.ecu||0)+.09*(t.ic||0)+.14*(t.inj||0)+.045*(t.trans||0));c.fuel=Math.max(0,c.fuel-rate*dt);return 1}
function toggleIgn(){const c=car;if(!c||c.ap)return;if(c.ign){c.ign=0;E.hold=1;E.rpm=0;stopEngineSound(c);toast('⏻ تم إيقاف المحرك',1.5);return}
if(c.fuel===undefined)c.fuel=fuelCap(c)*(.45+R()*.3);if(c.fuel<=0){toast('⛽ ما يشتغل: البنزين خلص',2.5);return}
if(c.hp<=0||c.wreck){toast('💥 السيارة تحطمت! أصلحها في الورشة',2.5);return}
if(c.igBusy){cancelEngineStart(c);toast('⏹️ تم إلغاء محاولة التشغيل',1.5);return}
startEng(c)}
try{for(const id in SAVED.fuel){const c=CARMAP.get(id);if(c&&typeof SAVED.fuel[id]==='number'&&Number.isFinite(SAVED.fuel[id]))c.fuel=SAVED.fuel[id]}for(const c of cars){if(!Number.isFinite(c.fuel)||c.fuel<=0)c.fuel=fuelCap(c)*.8}saveCars()}catch(e){}
function saveUp(){saveCars();try{localStorage.setItem('cityCash',String(cash))}catch(e){}}
let FUELP=null;
{const r=new THREE.Mesh(new THREE.RingGeometry(2.2,2.8,32),new THREE.MeshBasicMaterial({color:0xffc21a,transparent:true,opacity:.8,depthWrite:false}));r.rotation.x=-PI/2;r.position.set(15.5,.16,-10.4);scene.add(r);FUELP={x:15.5,z:-10.4,ring:r}}
const FPL=document.getElementById('fuelp'),fpb=document.getElementById('fp'),feb=document.getElementById('fe'),igb=document.getElementById('ig'),fbI=document.querySelector('#fuelb i'),fuelT=document.getElementById('fuelt');
function renderFuel(c){const cap=fuelCap(c),need=Math.ceil(cap-c.fuel),btn=(l,v)=>{const L=Math.min(v,need),cost=L*PRICE;return `<button data-a="f" data-v="${v}" ${need<=0||cash<cost?'disabled':''}>${l} · $${cost}</button>`};
FPL.innerHTML=`<div id="tpn"><div class="th">⛽ محطة الوقود</div><div class="tc">💵 $${cash} · البنزين ${c.fuel.toFixed(0)}/${cap} لتر · $${PRICE} للتر</div><div class="exr">${btn('+10 لتر',10)}${btn('+25 لتر',25)}</div><div class="exr">${btn('املأ الخزان',need)}</div><button class="cl" data-a="x">إغلاق</button></div>`}
FPL.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('button');if(!b||b.disabled||!car)return;const c=car;if(b.dataset.a==='x'){FPL.style.display='none';saveUp();return}
const L=Math.min(+b.dataset.v,Math.ceil(fuelCap(c)-c.fuel)),cost=L*PRICE;if(L<=0||cash<cost)return;cash-=cost;c.fuel=Math.min(fuelCap(c),c.fuel+L);ding();renderFuel(c);saveUp()});
fpb.addEventListener('pointerdown',e=>{e.preventDefault();if(!car)return;if(car.fuel===undefined)car.fuel=fuelCap(car)*.5;renderFuel(car);FPL.style.display='flex'});
feb.addEventListener('pointerdown',e=>{e.preventDefault();const c=car;if(!c)return;if(cash<150){toast('ما عندك فلوس كفاية',2);return}cash-=150;c.fuel=Math.min(fuelCap(c),(c.fuel||0)+12);toast('🚚 وصل بنزين الطوارئ',2.5);saveUp()});
igb.addEventListener('pointerdown',e=>{e.preventDefault();toggleIgn()});
let svT=0;
function fuelUpd(dt){svT+=dt;if(svT>6){svT=0;saveUp()}
if(!car){fpb.style.display=feb.style.display=igb.style.display=TOWB.style.display='none';if(revBtn)revBtn.style.display='none';return}
const c=car;if(c.fuel===undefined)c.fuel=fuelCap(c)*(.45+R()*.3);const cap=fuelCap(c);
fbI.style.width=Math.max(0,c.fuel/cap*100)+'%';fuelT.textContent='⛽ '+c.fuel.toFixed(0)+'/'+cap+' L'+(c.fuel<cap*.15?' ⚠':'');hpI.style.width=(c.hp===undefined?100:c.hp)+'%';
const near=FUELP&&Math.hypot(c.position.x-FUELP.x,c.position.z-FUELP.z)<3.4&&Math.abs(c.s)<4,open=FPL.style.display==='flex';
fpb.textContent='⛽ تعبئة البنزين';fpb.style.display=near&&!open?'block':'none';FUELP.ring.material.opacity=.5+.3*Math.sin(T*3);if(open){if(!near)FPL.style.display='none';else c.s=0}
feb.textContent='🚚 بنزين طوارئ · $150';feb.style.display=(c.fuel<=0&&Math.abs(c.s)<2&&!c.ap)?'block':'none';
igb.style.display=c.ap?'none':'block';igb.textContent=c.ign?'⏻ إيقاف المحرك':'🔑 تشغيل المحرك';igb.className=c.ign?'on':'';if(revBtn)revBtn.style.display=c.tk?'none':'block';TOWB.style.display=c.flatbed?'block':'none';TOWB.disabled=!!c.towBusy;if(c.flatbed)TOWB.textContent=c.towBusy?'⏳ جارٍ تحريك المنصة…':c.towedCar?'⬇ إنزال السيارة':'⬆ تحميل سيارة'}
// ---------- enter / exit animation
// ---------- settings
const SP2=document.getElementById('setp'),stg=document.getElementById('stg'),fpsEl=document.getElementById('fpsn'),mobileGPU=/Android|iPhone|iPad/i.test(navigator.userAgent),QP=[null,{pr:.65,sh:0,fog:165,npc:12},{pr:.8,sh:0,fog:195,npc:18},{pr:.95,sh:mobileGPU?512:1024,fog:225,npc:26},{pr:1.1,sh:mobileGPU?768:2048,fog:265,npc:34}];
function qualityLevel(){if(CFG.q>0)return Math.max(1,Math.min(4,CFG.q));const cores=navigator.hardwareConcurrency||4,mem=navigator.deviceMemory||4;if(mobileGPU&&(mem<=4||cores<=4))return 1;if(mem>=8&&cores>=8)return 4;if(mem>=6&&cores>=6)return 3;return 2}
let aaRestart=false;
function saveCfg(){try{localStorage.setItem('cityCfg',JSON.stringify(CFG))}catch(e){}}
function applyQ(){const q=QP[qualityLevel()]||QP[2];QPR=Math.min(devicePixelRatio||1,q.pr,mobileGPU?1.1:2);SSF=CFG.aa===2?1.05:1;pr=Math.min(QPR*SSF,mobileGPU?1.1:2);ren.setPixelRatio(pr);ren.setSize(innerWidth,innerHeight);
const was=ren.shadowMap.enabled;if(q.sh){ren.shadowMap.enabled=true;if(sun.shadow.mapSize.x!==q.sh){sun.shadow.mapSize.set(q.sh,q.sh);if(sun.shadow.map){sun.shadow.map.dispose();sun.shadow.map=null}}}else ren.shadowMap.enabled=false;
if(was!==ren.shadowMap.enabled)scene.traverse(o=>{if(o.material)(Array.isArray(o.material)?o.material:[o.material]).forEach(m=>{m.needsUpdate=true})});
scene.fog.far=q.fog;NPCD=q.npc;FPSCAP=CFG.fps;fpsEl.style.display=CFG.sf?'block':'none'}
function renderSet(){const box=SP2.querySelector('#tpn'),scroll=box?box.scrollTop:0;const sg=(arr,key,cur)=>`<div class="exr">${arr.map(([v,l])=>`<button class="ex ${cur===v?'on':''}" data-k="${key}" data-v="${v}">${l}</button>`).join('')}</div>`;
SP2.innerHTML=`<div id="tpn"><div class="th">⚙ الإعدادات</div>
<div class="tr"><div><b>جودة الرسومات</b><div class="td">تلقائي يختار حسب قوة الجوال</div></div></div>${sg([[0,'تلقائي'],[1,'خفيف'],[2,'متوسط'],[3,'مرتفع'],[4,'فائق']],'q',CFG.q)}
<div class="tr"><div><b>معدل الإطارات</b><div class="td">الحد الأقصى للإطارات بالثانية</div></div></div>${sg([[30,'30'],[60,'60'],[120,'120']],'fps',CFG.fps)}
<div class="tr"><div><b>مسافة الكاميرا</b><div class="td">قريب / بعيد</div></div><b id="camval">${Math.round(CFG.cam)} م</b></div><div style="padding:4px 2px 12px"><input id="camrange" type="range" min="7" max="20" step="1" value="${CFG.cam}" style="width:100%;accent-color:#e8a23a"></div>
<div class="tr"><div><b>تنعيم الحواف</b><div class="td">${aaRestart?'<span style="color:#ffb347">يحتاج إعادة تشغيل اللعبة</span> <button data-k="rl" style="padding:4px 8px">إعادة</button>':'إيقاف / عادي / عالي'}</div></div></div>${sg([[0,'إيقاف'],[1,'عادي'],[2,'عالي']],'aa',CFG.aa)}
<div class="tr"><div><b>عرض الـ FPS</b></div><button class="ex ${CFG.sf?'on':''}" data-k="sf" data-v="${CFG.sf?0:1}">${CFG.sf?'مفعّل':'معطّل'}</button></div>
<div class="tr"><div><b>المنظور الأول</b><div class="td">الكاميرا من عين السائق</div></div><button class="ex ${CFG.fpv?'on':''}" data-k="fpv" data-v="${CFG.fpv?0:1}">${CFG.fpv?'مفعّل':'معطّل'}</button></div>
<div class="tr"><div><b>الدردشة الصوتية</b><div class="td">${VOICE.supported?(VOICE.secure?'سماع اللاعبين القريبين والتحدث بالمايك':'<span style="color:#ffb347">المايك يحتاج اتصال آمن HTTPS</span>'):'غير مدعومة في هذا المتصفح'}</div></div><button class="ex ${VOICE.enabled?'on':''}" data-k="voice" data-v="${VOICE.enabled?0:1}">${VOICE.enabled?'مفعّلة':'معطّلة'}</button></div><button class="cl" data-k="x">إغلاق</button></div>`;
const panel=SP2.querySelector('#tpn');panel.scrollTop=scroll;}
SP2.addEventListener('input',e=>{if(e.target.id==='camrange'){CFG.cam=+e.target.value;const v=SP2.querySelector('#camval');if(v)v.textContent=Math.round(CFG.cam)+' م';saveCfg()}});
SP2.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('button');if(!b)return;const k=b.dataset.k,v=+b.dataset.v;if(k==='x'){SP2.style.display='none';return}if(k==='rl'){location.reload();return}
if(k==='aa'){if((CFG.aa===0)!==(v===0))aaRestart=true;CFG.aa=v}else if(k==='q')CFG.q=v;else if(k==='fps')CFG.fps=v;else if(k==='sf')CFG.sf=v;else if(k==='voice')VOICE.setEnabled(!!v);else if(k==='fpv')CFG.fpv=v;
saveCfg();applyQ();const box=SP2.querySelector('#tpn'),pos=box?box.scrollTop:0;renderSet();const next=SP2.querySelector('#tpn');if(next)next.scrollTop=pos});
stg.addEventListener('pointerdown',e=>{e.preventDefault();renderSet();SP2.style.display='flex'});
applyQ();
function perf(dt){pf+=dt;pn++;fpsN++;fpsT+=dt;if(fpsT>=.5){fpsV=Math.round(fpsN/fpsT);fpsN=0;fpsT=0;if(CFG.sf)fpsEl.textContent=(PERF.o.fps||fpsV)+' FPS'}   // v26: show the REAL frame rate (fpsV is computed from a clamped dt, so it over-reports below 20 fps); fpsV still drives the adaptive quality
if(pn>=45){const a=pf/pn;pf=0;pn=0;let n=pr;const mx=Math.min(QPR*SSF,3),mn=Math.min(1,mx),tg=1/(FPSCAP||60);if(a>tg*1.6)n=Math.max(mn,pr-.25);else if(a<tg*1.2)n=Math.min(mx,pr+.25);if(n!==pr){pr=n;ren.setPixelRatio(pr);ren.setSize(innerWidth,innerHeight)}}}
function loop(){const now=performance.now();if(FPSCAP&&now-lastF<1000/FPSCAP-4){requestAnimationFrame(loop);return}lastF=now;try{loop0()}catch(e){errShow(e);try{ren.render(scene,cam)}catch(_){}}}
// ---------- first person + camera shake
const SHK={t:0,a:0};
function camPost(dt){if(SHK.t>0){SHK.t-=dt}
if(CFG.fpv){const S=Math.sin(camYaw),C=Math.cos(camYaw);let ex,ey,ez;if(car){const hs=Math.sin(car.h),hc=Math.cos(car.h);ex=car.position.x+hc*.35+hs*.15;ey=car.position.y+(car.tk?1.9:1.2);ez=car.position.z-hs*.35+hc*.15;if(car.tk)ey=car.position.y+1.95}else{ex=P.position.x;ey=P.position.y+1.6;ez=P.position.z;P.visible=false;P.hid=1}
cam.position.set(ex,ey,ez);const ly=-(camPitch-.35)*1.2;cam.lookAt(ex+S*10,ey+ly*10,ez+C*10)}
else if(P.hid&&!car&&!EA.mode){P.visible=true;P.hid=0}
if(SHK.t>0){cam.position.x+=(R()-.5)*SHK.a;cam.position.y+=(R()-.5)*SHK.a;cam.position.z+=(R()-.5)*SHK.a}}
// v24b: crash, damage, knock, breakables, npc, hood details
const DRF=document.getElementById('drf'),HINF=document.getElementById('hinf'),hpI=document.querySelector('#hpb i'),DK=new THREE.Color(0x2a2a2a);
try{for(const id in SAVED.hp){const c=CARMAP.get(id);if(c&&typeof SAVED.hp[id]==='number')c.hp=SAVED.hp[id]}}catch(e){}
const saveUp0=saveUp;saveUp=function(){saveUp0()};
function sparkAt(x,y,z,n){for(let k=0;k<n;k++){const s=SPK[si++%40];s.position.set(x,y,z);s.v.set((R()-.5)*8,R()*5,(R()-.5)*8);s.life=.3+R()*.4;s.visible=true}}
function dmgVis(c){const k=1-(c.hp===undefined?100:c.hp)/100;if(c.paintM&&c.paintM0)c.paintM.color.copy(c.paintM0).lerp(DK,k*.65);if(c.hood)c.hood.dmg=Math.min(.35,k*.5)}
function impactDent(c,dx,dz,sev){if(!c||sev<.12)return;c.dents=c.dents||[];if(c.dents.length>=14)return;const n=Math.hypot(dx,dz)||1,nx=dx/n,nz=dz/n,S=Math.sin(c.h),C=Math.cos(c.h),lx=nx*C-nz*S,lz=nx*S+nz*C,side=Math.abs(lx)>Math.abs(lz),x=side?-Math.sign(lx)*(c.tk?.99:1.04):Math.max(-.58,Math.min(.58,-lx*.45)),z=side?Math.max(-1.8,Math.min(1.8,-lz*.7)):-Math.sign(lz)*(c.tk?4.75:2.28),m=new THREE.Mesh(new THREE.SphereGeometry(1,12,8),new THREE.MeshStandardMaterial({color:0x34383c,metalness:.48,roughness:.72}));m.position.set(x,.88,z);m.scale.set(side?.035:.22,.13+sev*.13,side?.22:.035);m.rotation.y=side?0:Math.PI/2;m.castShadow=true;c.add(m);c.dents.push(m);if(sev>.55){for(let i=0;i<2;i++){const chip=new THREE.Mesh(new THREE.BoxGeometry(.07+R()*.1,.025,.08+R()*.1),m.material);chip.position.set(x+(R()-.5)*.28,.91+(R()-.5)*.18,z+(R()-.5)*.28);chip.rotation.y=R()*PI;c.add(chip);c.dents.push(chip)}}}
function dmgHit(c,sev,dx=0,dz=0){if(c.hp===undefined)c.hp=100;const hit=Math.max(.08,Math.min(1,sev));c.hp=Math.max(0,c.hp-hit*34);dmgVis(c);impactDent(c,dx,dz,hit);
if(c.hp<=0&&!c.wreck){c.wreck=1;c.ign=0;stopEngineSound(c);toast('💥 السيارة تحطمت! أصلحها في الورشة',4)}else if(c.hp<45&&!c.warn){c.warn=1;toast('⚠ السيارة تدخّن! قلّل السرعة',3)}}
function crash(pm,dx=0,dz=0){const c=car,sp=Math.abs(c.s);if(pm>.12&&sp>5&&T-(c.ct||0)>.3){c.ct=T;const sev=Math.min(1,sp/30)*Math.min(1,.35+pm*.8),dir=c.s>0?-1:1;c.s*=-.24;c.hv=(c.hv||0)-sev*3.2;c.pv=(c.pv||0)+(R()-.5)*sev*.6;c.rv=(c.rv||0)+(R()-.5)*sev*3;SHK.t=.4;SHK.a=.05+.25*sev;
if(AC){burst('lowpass',250,1,.9*sev,.3);burst('bandpass',1500,2,.5*sev,.12)}sparkAt(c.position.x+Math.sin(c.h)*dir*-1.5,c.position.y+.6,c.position.z+Math.cos(c.h)*dir*-1.5,8);dmgHit(c,sev,dx,dz)}else c.s*=Math.max(.55,1-pm*1.35)}
let dsT=0;
function dmgUpd(dt){const c=car;if(!c||c.hp===undefined||c.hp>=45||!c.ign)return;dsT+=dt;if(dsT<.07)return;dsT=0;const f=c.hp<18,S=Math.sin(c.h),C=Math.cos(c.h),q=SM[smi++%48];q.position.set(c.position.x+S*1.7+(R()-.5)*.6,c.position.y+1.3,c.position.z+C*1.7+(R()-.5)*.6);q.life=1;q.scale.setScalar(.5);q.material.color.setHex(f?0x151515:0x6a6a6a);if(f&&R()<.5)sparkAt(c.position.x+S*1.8,c.position.y+1.2,c.position.z+C*1.8,2);
if(c.hp<=0){c.ign=0}}
function knockUpd(dt){for(const t of TRF){const k=t.kn;if(k){t.position.x+=k.vx*dt;t.position.z+=k.vz*dt;const f=Math.pow(.15,dt);k.vx*=f;k.vz*=f;t.h+=k.sp*dt;k.sp*=Math.pow(.2,dt);t.rotation.y=t.h;t.vd=t.h;t.s=Math.hypot(k.vx,k.vz);push(t.position,2.2);t.position.y=H(t.position.x,t.position.z);k.t-=dt;
if(k.t<=0){t.kn=null;t.ai='tr';t.position.set(t.dir>0?-3.5:3.5,0,-t.dir*150);t.h=t.dir>0?0:PI;t.s=0;t.rotation.y=t.h}continue}
if(car&&t.ai==='tr'){const dx=t.position.x-car.position.x,dz=t.position.z-car.position.z,sp=Math.abs(car.s);if(Math.hypot(dx,dz)<3.6&&sp>6){t.ai=0;t.kn={vx:Math.sin(car.h)*car.s*.9+dx*.5,vz:Math.cos(car.h)*car.s*.9+dz*.5,sp:(R()-.5)*5,t:14};if(AC)burst('lowpass',200,1,.5,.25)}}}}
// ================= v26: breakable street objects =================
// Every object has a stable id (creation order is deterministic: the city is identical for all players). When a car breaks one, the
// impact velocity is sent to the server; every other player replays the SAME parametric animation (time based, not physics), so the
// final position is identical everywhere. The server remembers broken objects for new players and repairs them after a few minutes.
const BKIND={lamp:{r:2.9,vis:150,v:6,slow:.55,dmg:.15,T:1.0,fall:1,ang:1.5,pole:1},tl:{r:2.9,vis:150,v:6,slow:.55,dmg:.15,T:1.0,fall:1,ang:1.5,pole:1},sign:{r:2.9,vis:150,v:5,slow:.7,dmg:.1,T:1.0,fall:1,ang:1.5,pole:1},
 bol:{r:2.85,vis:70,v:7,slow:.5,dmg:.1,T:.9,fall:1,ang:1.45},bin:{r:3.05,vis:70,v:4,slow:.85,dmg:.06,T:1.5,thr:1,spin:3,hop:1.6,lie:.3},hyd:{r:2.95,vis:70,v:7,slow:.6,dmg:.12,T:1.3,thr:.6,spin:1,hop:2.2,lie:.25,spray:1},
 bench:{r:3.7,vis:70,v:6,slow:.7,dmg:.1,T:1.4,thr:.7,spin:0,hop:1.2,lie:.2},cone:{r:2.9,vis:70,v:2.5,slow:.95,dmg:.02,T:1.3,thr:1.3,spin:4,hop:2.4,lie:.12}};
const BOFF=new THREE.MeshBasicMaterial({color:0x2a2a2a}),BLAMP=new THREE.MeshBasicMaterial({color:0xfff0b8}),BRKID=new Map(),BRKCNT={};
const bmat=c=>bmat[c]||(bmat[c]=new THREE.MeshStandardMaterial({color:c,roughness:.8}));
function bmesh(geo,mat,x,y,z){const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);m.castShadow=true;return m}
const BMK={
 lamp(){const l=new THREE.Group(),pm=bmat(0x2b2b30),b=bmesh(new THREE.SphereGeometry(.3,8,6),BLAMP,-.8,6.9,0);l.add(bmesh(new THREE.CylinderGeometry(.1,.14,7,6),pm,0,3.5,0),b,bmesh(new THREE.BoxGeometry(1,.12,.12),pm,-.4,7,0));l.userData.bulb=b;return l},
 sign(i){const g=new THREE.Group();g.add(bmesh(new THREE.CylinderGeometry(.05,.05,3,6),bmat(0x888a90),0,1.5,0),bmesh(new THREE.BoxGeometry(.9,.5,.05),bmat([0x2a6fd6,0xd62a2a,0x2aa34a,0xe0b020][i%4]),0,2.7,0));return g},
 bin(){const g=new THREE.Group();g.add(bmesh(new THREE.CylinderGeometry(.32,.28,.8,10),bmat(0x2f5d3a),0,.4,0),bmesh(new THREE.CylinderGeometry(.35,.35,.08,10),bmat(0x24482d),0,.84,0));return g},
 hyd(){const g=new THREE.Group();g.add(bmesh(new THREE.CylinderGeometry(.18,.22,.7,8),bmat(0xc0261f),0,.35,0),bmesh(new THREE.SphereGeometry(.2,8,6),bmat(0xc0261f),0,.75,0),bmesh(new THREE.BoxGeometry(.5,.12,.12),bmat(0xe8c020),0,.5,0));return g},
 bol(){const g=new THREE.Group();g.add(bmesh(new THREE.CylinderGeometry(.12,.12,.9,8),bmat(0xe8c020),0,.45,0));return g},
 bench(){const g=new THREE.Group();g.add(bmesh(new THREE.BoxGeometry(1.6,.08,.5),bmat(0x6b4a2b),0,.45,0),bmesh(new THREE.BoxGeometry(1.6,.5,.06),bmat(0x6b4a2b),0,.75,-.22),bmesh(new THREE.BoxGeometry(.08,.45,.45),bmat(0x333333),-.7,.22,0),bmesh(new THREE.BoxGeometry(.08,.45,.45),bmat(0x333333),.7,.22,0));return g},
 cone(){const g=new THREE.Group();g.add(bmesh(new THREE.ConeGeometry(.22,.7,10),bmat(0xff6a00),0,.35,0),bmesh(new THREE.BoxGeometry(.5,.04,.5),bmat(0x222222),0,.02,0));return g}};
const BPFX={lamp:'l',tl:'g',sign:'s',bol:'o',bin:'n',hyd:'h',bench:'e',cone:'c'},BRAD={lamp:.35,sign:.25,bol:.2,bin:.4,hyd:.3,bench:.8,cone:.25};
function addBrk(kind,x,z,ry,i){const g=BMK[kind](i||0);g.position.set(x,0,z);g.rotation.y=ry||0;scene.add(g);const co={x,z,r:BRAD[kind]};circs.push(co);const b={id:BPFX[kind]+BRK.length,kind,g,c:co,bulb:g.userData.bulb};BRK.push(b);return b}
// ---- placement: deterministic, logical (main avenues keep their lamps; furniture between them; lamps + signs at the side-street corners; cones at road-works)
{let n=0;const rowK=['bin','hyd','bench','bol','sign'];
 for(const a of[0,1])for(const sd of[-1,1])for(const i of[-105,-75,-45,-15,15,45,75,105]){const x=a?sd*8.6:i,z=a?i:sd*8.6,kind=rowK[n++%5];if(free(x,z,BRAD[kind]||.3))addBrk(kind,x,z,a?0:PI/2,n)}
 let q=0;for(const mx of[-85,-51,-17,17,51,85])for(const mz of[-85,-51,-17,17,51,85]){const sg=(q++%2)?1:-1;
  if(free(mx+2.4*sg,mz+2.4*sg,1))addBrk('lamp',mx+2.4*sg,mz+2.4*sg,Math.atan2(-sg,-sg)+PI/2,0);
  if(free(mx-2.4*sg,mz-2.4*sg,.8))addBrk('sign',mx-2.4*sg,mz-2.4*sg,0,q)}
 for(const[mx,mz]of[[51,51],[-51,51],[51,-51],[-51,-51]])for(let k=0;k<4;k++){const x=mx+4+k*1.1,z=mz+4.5;if(free(x,z,.5))addBrk('cone',x,z,0,0)}}
function brkInit(){if(BRK.init)return;BRK.init=1;for(const b of BRK){if(b.state!==undefined)continue;b.state=0;b.t=0;b.tb=-99;b.x0=b.g.position.x;b.z0=b.g.position.z;b.q0=b.g.quaternion.clone();b.cx=b.c.x;if(b.bulb){b.bm0=b.bulb.material;b.bl0=b.bulb.position.clone()}BRKID.set(b.id,b)}}
brkInit();
const SPR=[...Array(28)].map(()=>{const m=new THREE.Mesh(new THREE.SphereGeometry(.09,5,4),new THREE.MeshBasicMaterial({color:0xa8d8ff,transparent:true,opacity:.8,depthWrite:false}));m.visible=false;m.life=0;scene.add(m);return m});let spi=0;
function brkPose(b,k){const K=BKIND[b.kind],g=b.g;
 if(K.fall){const e=k*k,w=k>.8&&k<1?.05*Math.sin((k-.8)*31.4)*(1-k)*5:0;g.quaternion.copy(b.q0);g.rotateOnWorldAxis(b.ax,K.ang*(e+w))}
 else{const e=1-Math.pow(1-k,2.2),hp=K.hop*Math.abs(Math.sin(k*PI*2))*(1-k);g.position.set(b.x0+b.dir[0]*b.dist*e,hp+K.lie*e,b.z0+b.dir[1]*b.dist*e);g.quaternion.copy(b.q0);g.rotateOnWorldAxis(b.ax,(((K.spin||0)*2*PI)+1.5)*e)}
 if(b.bulb&&b.bp0){const B=b.bulb,e=k*k,dB=Math.max(2,Math.min(7,b.spd*.5));B.position.set(b.bp0.x+b.dir[0]*dB*(1-Math.pow(1-k,2)),Math.max(.15,b.bp0.y-(b.bp0.y-.15)*e)+.5*Math.abs(Math.sin(k*PI*3))*(1-k)*(k>.5?1:0),b.bp0.z+b.dir[1]*dB*(1-Math.pow(1-k,2)))}}
function brkBreak(b,vx,vz,settled){if(b.state)return;const K=BKIND[b.kind],sp=Math.min(25,Math.hypot(vx,vz)),n=sp||1;
 b.dir=[(vx||0)/n,(vz||1)/n];if(!sp)b.dir=[0,1];b.spd=Math.max(sp,2);b.state=1;b.t=0;b.tb=T;b.c.x=1e6;b.g.visible=true;b.ax=new THREE.Vector3(b.dir[1],0,-b.dir[0]);b.dist=Math.max(1.5,Math.min(10,b.spd*(K.thr||1)*.5));
 if(b.bulb){b.bulb.updateMatrixWorld(true);scene.attach(b.bulb);b.bp0=b.bulb.position.clone();b.bulb.material=BOFF}
 if(K.spray)b.spray=4;
 if(settled){b.t=K.T;b.state=2;brkPose(b,1);b.spray=0}}
function brkRepair(id){const b=BRKID.get(id);if(!b||!b.state)return;b.state=0;b.t=0;b.spray=0;b.g.position.set(b.x0,0,b.z0);b.g.quaternion.copy(b.q0);b.c.x=b.cx;
 if(b.bulb){b.g.add(b.bulb);b.bulb.position.copy(b.bl0);b.bulb.quaternion.identity();b.bulb.material=b.bm0;b.bp0=null}}
function brkRemote(id,x,z,settled){const b=BRKID.get(id);if(b&&!b.state)brkBreak(b,+x||0,+z||0,settled)}
function brkSync(list){const m=new Map(list.map(e=>[e[0],e]));for(const b of BRK){const e=m.get(b.id);if(e&&!b.state)brkBreak(b,e[1],e[2],true);else if(!e&&b.state&&T-b.tb>3)brkRepair(b.id)}}
function sendBrk(id,vx,vz){try{if(WSX&&WSX.readyState===1)WSX.send(JSON.stringify({t:'b',k:id,x:vx,z:vz}))}catch(e){}}
let brkVT=0;
function brkUpd(dt){brkVT-=dt;const cull=brkVT<=0;if(cull)brkVT=.5;const ref=car?car.position:P.position;
 for(const b of BRK){const K=BKIND[b.kind];
  if(b.state===1){b.t+=dt;if(b.t>=K.T){b.state=2;brkPose(b,1)}else brkPose(b,b.t/K.T);
   if(b.spray>0){b.spray-=dt;for(let i=0;i<2;i++){const q=SPR[spi++%SPR.length];q.position.set(b.x0,.5,b.z0);q.vx=(R()-.5)*1.6;q.vz=(R()-.5)*1.6;q.vy=5+R()*3;q.life=1;q.visible=true}}continue}
  if(b.state===2){if(b.spray>0){b.spray-=dt;const q=SPR[spi++%SPR.length];q.position.set(b.x0,.5,b.z0);q.vx=(R()-.5)*1.6;q.vz=(R()-.5)*1.6;q.vy=5+R()*3;q.life=1;q.visible=true}
   if(cull)b.g.visible=Math.hypot(b.x0-ref.x,b.z0-ref.z)<K.vis;continue}
  if(cull)b.g.visible=Math.hypot(b.x0-ref.x,b.z0-ref.z)<K.vis;
  if(!car||!b.g.visible)continue;
  const dx=b.x0-car.position.x,dz=b.z0-car.position.z,d=Math.hypot(dx,dz),sp=Math.abs(car.s);
  if(d<K.r&&sp>K.v){const nn=Math.max(d,.1),vx=+(dx/nn*sp).toFixed(1),vz=+(dz/nn*sp).toFixed(1);brkBreak(b,vx,vz,false);car.s*=K.slow;SHK.t=.3;SHK.a=K.dmg;if(AC)burst('bandpass',900,6,.5,.3);sparkAt(b.x0,1,b.z0,K.fall?6:3);if(K.pole)toast('💥 كسرت العمود!',1.5);dmgHit(car,K.dmg);sendBrk(b.id,vx,vz)}}
 for(const q of SPR)if(q.life>0){q.life-=dt*1.2;q.vy-=14*dt;q.position.x+=q.vx*dt;q.position.z+=q.vz*dt;q.position.y=Math.max(.05,q.position.y+q.vy*dt);if(q.life<=0)q.visible=false}}
// ---- more npcs + service npcs
for(let i=0;i<14;i++){const c=mkChar(new THREE.Color().setHSL(R(),.5,.5),R()<.5),a=R()<.5,u=(R()-.5)*135,x=a?u:(R()<.5?-8.6:8.6),z=a?(R()<.5?-8.6:8.6):u;c.position.set(x,0,z);c.t=[x,z];c.ph=R()*9;c.hit=0;c.fy=c.vy=c.vx=c.vz=0;c.personScale=.61+R()*.09;c.rotation.order='YXZ';c.bub=mkBub2(c);c.scale.setScalar(c.personScale);scene.add(c);npcs.push(c)}
const SVC=[];function mkSvc(x,z,ry,style,line){const g=buildPerson(style,0x2f4f8a,0);g.scale.setScalar(.65);g.position.set(x,0,z);g.rotation.y=ry;scene.add(g);g.bub=mkBub2(g);g.line=line;SVC.push(g);circs.push({x,z,r:.4})}
mkSvc(-17,-9.2,PI*.9,'casual','أهلاً! طوّر سيارتك عندنا 🔧');mkSvc(19.5,-9.2,PI*1.1,'suit','حيّاك الله! عبّي بنزين ⛽');
function svcUpd(dt){const o=car?car.position:P.position;for(const g of SVC){const d=Math.hypot(g.position.x-o.x,g.position.z-o.z);g.bub(d<7?g.line:'');if(d<7){let a=Math.atan2(o.x-g.position.x,o.z-g.position.z)-g.rotation.y;a=((a+PI)%(2*PI)+2*PI)%(2*PI)-PI;g.rotation.y+=a*Math.min(1,dt*4)}walk2(g,0,T+g.position.x)}}
// ---- richer engine bay
function engDetail(e,cz,by){const bx=(w,h,d,m,x,y,z)=>{const q=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);q.position.set(x,y,z);e.add(q);return q},cy=(r,l,m,x,y,z,rx,rz)=>{const q=new THREE.Mesh(new THREE.CylinderGeometry(r,r,l,12),m);q.position.set(x,y,z);q.rotation.set(rx||0,0,rz||0);e.add(q);return q};
const blk=M(0x0e0e10,{roughness:.9}),chr=M(0xd8dde4,{metalness:1,roughness:.2}),yel=M(0xe8c020),blue=M(0x2a6fd1,{roughness:.5}),orn=M(0xd77a1c,{metalness:.5,roughness:.4}),gl=M(0x9ec8f0,{transparent:true,opacity:.55}),red=M(0xc51f24);
bx(1.12,.28,.07,chr,0,by+.1,cz+.78);for(let i=0;i<11;i++)bx(.025,.19,.012,blk,-.5+i*.1,by+.1,cz+.825);cy(.045,.045,.04,yel,-.43,by+.28,cz+.77);
bx(.31,.22,.34,blk,.72,by+.16,cz-.48);bx(.22,.025,.24,chr,.72,by+.28,cz-.48);cy(.035,.035,.04,red,.62,by+.31,cz-.4);cy(.035,.035,.04,blue,.82,by+.31,cz-.4);
bx(.24,.13,.2,orn,-.68,by+.13,cz-.42);cy(.025,.28,.025,chr,-.68,by+.25,cz-.4);
for(const[x,y]of[[-.2,.1],[.2,.1],[0,-.05]])cy(.09,.05,chr,x,by+.28+y,cz+.43,PI/2);
const belt=new THREE.Mesh(new THREE.TorusGeometry(.22,.012,6,24),blk);belt.position.set(0,by+.3,cz+.41);belt.scale.set(1.2,1,1);e.add(belt);cy(.07,.14,orn,-.33,by+.3,cz+.38,PI/2);
for(let i=0;i<8;i++)cy(.012,.35,blk,(i%2?.35:-.35),by+.36,cz-.3+Math.floor(i/2)*.2,0,(i%2?1:-1)*.3);
bx(.2,.14,.14,gl,-.55,by+.15,cz+.15);cy(.04,.03,blue,-.55,by+.25,cz+.15);bx(.16,.12,.12,gl,-.5,by+.14,cz-.2);cy(.035,.03,yel,-.5,by+.23,cz-.2);
cy(.09,.06,chr,-.72,by+.25,cz+.35);cy(.09,.06,chr,.72,by+.25,cz+.35);bx(.22,.1,.16,blk,.58,by+.12,cz-.45);cy(.012,.3,yel,.12,by+.45,cz+.15,.2);
cy(.07,.4,blk,.38,by+.28,cz-.05,0,PI/2);cy(.06,.45,blk,-.25,by+.3,cz+.55,0,PI/2);cy(.06,.45,blk,.25,by+.18,cz+.55,0,PI/2);
for(let i=0;i<6;i++)cy(.02,.03,chr,(i%2?.3:-.3),by+.44,cz-.3+Math.floor(i/2)*.28);
const fan=new THREE.Group();for(let i=0;i<5;i++){const pv=new THREE.Group(),bl=new THREE.Mesh(new THREE.BoxGeometry(.06,.18,.01),blk);bl.position.y=.09;pv.add(bl);pv.rotation.z=i*PI*2/5;fan.add(pv)}fan.position.set(0,by+.25,cz+.58);e.add(fan);e.fan=fan;
// Radiator core and coolant hoses at the front of the engine bay.
const rad=bx(1.18,.58,.12,blk,0,by+.22,cz+.91);bx(1.08,.42,.025,chr,0,by+.22,cz+.99);for(let i=0;i<17;i++)bx(.018,.38,.018,blue,-.5+i*.0625,by+.22,cz+1.012);bx(1.24,.07,.16,orn,0,by+.55,cz+.91);
// Air-filter box and intake tube feeding the engine.
const air=bx(.42,.34,.48,blk,-.78,by+.18,cz-.42);bx(.34,.035,.4,chr,-.78,by+.36,cz-.42);cy(.095,.095,.48,rub,-.48,by+.23,cz-.2,0,PI/2);
// Battery, terminals and hold-down bracket.
const bat=bx(.38,.3,.32,blk,.78,by+.18,cz-.55);bx(.4,.035,.34,chr,.78,by+.35,cz-.55);cy(.045,.045,.05,red,.68,by+.37,cz-.55);cy(.045,.045,.05,blue,.88,by+.37,cz-.55);
// Coolant expansion reservoir.
bx(.22,.34,.24,gl,-.82,by+.25,cz+.45);cy(.035,.035,.05,yel,-.82,by+.44,cz+.45);cy(.025,.025,.48,red,-.62,by+.43,cz+.65,0,PI/2);e.radiator=rad;e.airbox=air;e.battery=bat;}
// loop
const clock=new THREE.Clock(),cp=new THREE.Vector3();let T=0;

// v26.2: fully procedural four-cylinder engine audio + working rev limiter.
// No TikTok/recorded sample is used; all engine layers are synthesized with Web Audio.
let SYNTH=null;
function initAudio(){
 if(AC){if(AC.state==='suspended')AC.resume();return}
 AC=new(window.AudioContext||window.webkitAudioContext)();
 const t=AC.currentTime;
 mg=AC.createGain();mg.gain.value=.9;
 const comp=AC.createDynamicsCompressor();comp.threshold.value=-20;comp.knee.value=18;comp.ratio.value=3.5;comp.attack.value=.008;comp.release.value=.18;
 mg.connect(comp);comp.connect(AC.destination);
 lp=AC.createBiquadFilter();lp.type='lowpass';lp.frequency.value=1500;lp.Q.value=.7;
 const bus=AC.createGain();bus.gain.value=0;lp.connect(bus);bus.connect(mg);
 // Four-cylinder firing pulse: rich harmonic waveform at RPM/30.
 const real=new Float32Array(12),imag=new Float32Array(12);
 const amps=[0,1,.58,.34,.2,.13,.085,.055,.035,.022,.014,.009];
 for(let i=1;i<amps.length;i++)imag[i]=amps[i];
 const wave=AC.createPeriodicWave(real,imag,{disableNormalization:false});
 const fire=AC.createOscillator();fire.setPeriodicWave(wave);fire.frequency.value=30;
 const fireGain=AC.createGain();fireGain.gain.value=.8;fire.connect(fireGain);fireGain.connect(lp);fire.start();
 // Low crankshaft rumble and a subtle mechanical vibration layer.
 const rumble=AC.createOscillator();rumble.type='triangle';rumble.frequency.value=15;
 const rumbleGain=AC.createGain();rumbleGain.gain.value=.18;rumble.connect(rumbleGain);rumbleGain.connect(lp);rumble.start();
 const mech=AC.createOscillator();mech.type='sawtooth';mech.frequency.value=60;
 const mechFilter=AC.createBiquadFilter();mechFilter.type='bandpass';mechFilter.frequency.value=420;mechFilter.Q.value=1.1;
 const mechGain=AC.createGain();mechGain.gain.value=.012;mech.connect(mechFilter);mechFilter.connect(mechGain);mechGain.connect(bus);mech.start();
 // Exhaust intake noise, generated locally.
 nb=AC.createBuffer(1,AC.sampleRate,AC.sampleRate);
 const nd=nb.getChannelData(0);for(let i=0;i<nd.length;i++)nd[i]=Math.random()*2-1;
 const noise=AC.createBufferSource();noise.buffer=nb;noise.loop=true;
 const nf=AC.createBiquadFilter();nf.type='bandpass';nf.frequency.value=780;nf.Q.value=.65;
 const ng=AC.createGain();ng.gain.value=0;noise.connect(nf);nf.connect(ng);ng.connect(bus);noise.start();
 // Turbo/exhaust tone remains subtle and follows boost.
 tw=AC.createOscillator();tw.type='sine';tw.frequency.value=1500;
 tbg=AC.createGain();tbg.gain.value=0;tw.connect(tbg);tbg.connect(mg);tw.start();
 SYNTH={bus,fire,fireGain,rumble,rumbleGain,mech,mechGain,noiseGain:ng,noiseFilter:nf};
 if(AC.state==='suspended')AC.resume();
}
function snd(c,th){
 if(!AC||!SYNTH)return;
 const t=AC.currentTime,r=Math.max(850,c.rpm||900),load=Math.max(0,Math.min(1,(th-.025)/.65));
 const tk=!!c.tk,fireHz=r/30*(tk?.72:1),gate=c.revActive?(c.revPulse?1:.015):1;
 E.rpm=r;E.d=tk;E.th=th;E.on=!(E.hold);E.sv=gate;
 SYNTH.fire.frequency.setTargetAtTime(fireHz,t,.025);
 SYNTH.rumble.frequency.setTargetAtTime(r/60*(tk?.68:1),t,.04);
 SYNTH.mech.frequency.setTargetAtTime(r/15*(tk?1.22:1),t,.04);
 lp.frequency.setTargetAtTime(Math.min(tk?3400:5200,(tk?720:950)+r*(tk?.34:.48)+load*(tk?950:1500))*(sport?1.08:1),t,.045);
 SYNTH.fireGain.gain.setTargetAtTime(tk?.32+load*.32:.42+load*.5,t,.04);
 SYNTH.rumbleGain.gain.setTargetAtTime(tk?.2+load*.14:.11+load*.09,t,.06);
 SYNTH.mechGain.gain.setTargetAtTime(tk?.005+load*.012:.008+load*.018,t,.05);
 SYNTH.noiseFilter.frequency.setTargetAtTime(500+load*900+r*.045,t,.06);
 SYNTH.noiseGain.gain.setTargetAtTime(.006+load*.035,t,.06);
 const exhaust=(E.hold?0:(.10+load*.25)*(sport?1.12:1))*gate;
 SYNTH.bus.gain.setTargetAtTime(exhaust,t,c.revActive?.004:.035);
 tbg.gain.setTargetAtTime((c.bo||0)*.018*(r/7000),t,.08);
 tw.frequency.setTargetAtTime(1100+(c.bo||0)*4200,t,.06);
}
function engOff(){
 if(typeof FL!=='undefined')FL.forEach(m=>m.visible=false);
 if(typeof FLT!=='undefined')FLT.intensity=0;
 if(typeof HL!=='undefined')HL.intensity=0;
 if(typeof shEl!=='undefined')shEl.style.display='none';
 E.on=0;
 if(!AC)return;
 const t=AC.currentTime;
 if(SYNTH)SYNTH.bus.gain.setTargetAtTime(0,t,.06);
 if(tbg)tbg.gain.setTargetAtTime(0,t,.08);
}


// ================= v27: one isolated enterable interior =================
const interiors=[{
 id:"starter-shop",
 exteriorPos:new THREE.Vector3(27.3816,0,-70.3361),
 interiorPos:new THREE.Vector3(320,-149.95,324.25),
 returnPos:new THREE.Vector3(27.3816,0,-68.6361),
 savedExterior:null,
 room:{x:320,z:320,half:6,floorY:-150}
}];
let INTERIOR_ACTIVE=false,interiorBusy=false,interiorSnapCamera=false;
const INTERIOR_ROOM=interiors[0].room;
const interiorWalls=[];
function interiorBox(w,h,d,x,y,z,mat){const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;scene.add(m);interiorWalls.push(m);return m}
function makeInteriorMarker(pos,label){
 const group=new THREE.Group();group.position.copy(pos);scene.add(group);
 const disk=new THREE.Mesh(new THREE.CylinderGeometry(1.12,1.12,.055,24),new THREE.MeshBasicMaterial({color:0x19d9c2,transparent:true,opacity:.22,depthWrite:false}));disk.position.y=.06;group.add(disk);
 const ring=new THREE.Mesh(new THREE.TorusGeometry(.92,.075,8,28),new THREE.MeshBasicMaterial({color:0x55ffe2,transparent:true,opacity:.95}));ring.rotation.x=Math.PI/2;ring.position.y=.13;group.add(ring);
 const canvas=document.createElement('canvas');canvas.width=256;canvas.height=96;const ctx=canvas.getContext('2d');ctx.fillStyle='rgba(8,22,28,.82)';ctx.beginPath();ctx.roundRect(8,8,240,80,20);ctx.fill();ctx.font='bold 42px Tahoma,Arial';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#ffffff';ctx.fillText(label,128,49);
 const texture=new THREE.CanvasTexture(canvas);texture.minFilter=THREE.LinearFilter;
 const sprite=new THREE.Sprite(new THREE.SpriteMaterial({map:texture,transparent:true,depthWrite:false}));sprite.position.set(0,2.15,0);sprite.scale.set(2.5,.94,1);group.add(sprite);
 return {group,ring};
}
const outsidePortal=makeInteriorMarker(interiors[0].returnPos,"دخول");
const insidePortal=makeInteriorMarker(interiors[0].interiorPos,"خروج");insidePortal.group.visible=false;
{
 const wall=new THREE.MeshStandardMaterial({color:0xc4b39b,roughness:.88}),floor=new THREE.MeshStandardMaterial({color:0x65584c,roughness:.95}),ceiling=new THREE.MeshStandardMaterial({color:0x343b43,roughness:.9}),trim=new THREE.MeshStandardMaterial({color:0x6b4932,roughness:.75});
 const x=INTERIOR_ROOM.x,z=INTERIOR_ROOM.z,y=INTERIOR_ROOM.floorY;
 interiorBox(12.2,.2,12.2,x,y-.1,z,floor);
 interiorBox(.25,4,12,x-6,-148,z,wall);interiorBox(.25,4,12,x+6,-148,z,wall);
 interiorBox(12,4,.25,x,-148,z-6,wall);
 interiorBox(4.55,4,.25,x-3.725,-148,z+6,wall);interiorBox(4.55,4,.25,x+3.725,-148,z+6,wall);
 interiorBox(2.9,.45,.25,x,-146.225,z+6,trim);
 interiorBox(12.3,.2,12.3,x,-145.9,z,ceiling);
 const table=new THREE.Mesh(new THREE.BoxGeometry(2.4,.16,1.1),new THREE.MeshStandardMaterial({color:0x704b32,roughness:.7}));table.position.set(x,-148.75,z-1.2);scene.add(table);
 const legMat=new THREE.MeshStandardMaterial({color:0x34261e,roughness:.8});
 for(const dx of[-1,1])for(const dz of[-.4,.4]){const leg=new THREE.Mesh(new THREE.BoxGeometry(.12,.8,.12),legMat);leg.position.set(x+dx,-149.2,z-1.2+dz);scene.add(leg)}
 const lamp=new THREE.PointLight(0xffd9a0,1.25,18);lamp.position.set(x,-146.8,z);scene.add(lamp);
 const glow=new THREE.Mesh(new THREE.SphereGeometry(.18,8,6),new THREE.MeshBasicMaterial({color:0xffe0a3}));glow.position.copy(lamp.position);scene.add(glow);
}
const interiorFade=document.createElement('div');interiorFade.style.cssText='position:fixed;inset:0;background:#000;opacity:0;pointer-events:none;z-index:1000;transition:opacity 150ms linear';document.body.appendChild(interiorFade);
const interiorBtn=document.createElement('button');interiorBtn.type='button';interiorBtn.textContent='🚪 دخول';interiorBtn.style.cssText='position:fixed;left:50%;bottom:calc(env(safe-area-inset-bottom,0px) + 26px);transform:translateX(-50%);z-index:30;display:none;padding:14px 28px;border:2px solid rgba(255,255,255,.35);border-radius:28px;background:#087f79;color:#fff;font:700 18px system-ui;box-shadow:0 4px 18px rgba(0,0,0,.35);touch-action:manipulation';document.body.appendChild(interiorBtn);
function toggleInterior(){
 if(interiorBusy||car||riding)return;
 const it=interiors[0],p=INTERIOR_ACTIVE?it.interiorPos:it.returnPos;
 if(Math.hypot(P.position.x-p.x,P.position.z-p.z)>3.25)return;
 interiorBusy=true;interiorFade.style.opacity='1';
 setTimeout(()=>{
  if(INTERIOR_ACTIVE){
   INTERIOR_ACTIVE=false;P.position.copy(it.returnPos);P.position.y=H(P.position.x,P.position.z);P.vx=0;P.vz=0;
   outsidePortal.group.visible=true;insidePortal.group.visible=false;
  }else{
   it.savedExterior=P.position.clone();INTERIOR_ACTIVE=true;P.position.copy(it.interiorPos);P.vx=0;P.vz=0;
   outsidePortal.group.visible=false;insidePortal.group.visible=true;
  }
  interiorSnapCamera=true;
  setTimeout(()=>{interiorFade.style.opacity='0';setTimeout(()=>{interiorBusy=false},170)},150);
 },150);
}
interiorBtn.addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();toggleInterior()});
function updateSingleInterior(dt,tp){
 const it=interiors[0];
 outsidePortal.ring.scale.setScalar(1+Math.sin(T*3.2)*.055);
 insidePortal.ring.scale.setScalar(1+Math.sin(T*3.2)*.055);
 if(INTERIOR_ACTIVE){
  const r=INTERIOR_ROOM;
  P.position.x=Math.max(r.x-r.half+.55,Math.min(r.x+r.half-.55,P.position.x));
  P.position.z=Math.max(r.z-r.half+.55,Math.min(r.z+r.half-.55,P.position.z));
  P.position.y=r.floorY+.05;
  tp.copy(P.position);
  const d=Math.hypot(P.position.x-it.interiorPos.x,P.position.z-it.interiorPos.z);
  interiorBtn.textContent='🚪 خروج';interiorBtn.style.display=d<3.25&&!interiorBusy?'block':'none';
 }else{
  const d=Math.hypot(P.position.x-it.returnPos.x,P.position.z-it.returnPos.z);
  const canUse=!car&&!riding&&d<3.25;
  interiorBtn.textContent='🚪 دخول';interiorBtn.style.display=canUse&&!interiorBusy?'block':'none';
 }
}
// ================= end single interior =================

function loop0(){requestAnimationFrame(loop);PERF.frame();const dt=Math.min(clock.getDelta(),.05);pollGamepad(dt);if(gpActive&&Math.abs(gpLookX)+Math.abs(gpLookY)>.12){camYaw-=gpLookX*dt*2.2;camPitch=Math.max(.05,Math.min(1.1,camPitch+gpLookY*dt*1.8))}T+=dt;exhaustUpd();apUpd(dt);datsunWheelUpd(dt);animUpd(dt);hoodUpd(dt);
let ix=(keys.KeyD?1:0)-(keys.KeyA?1:0)+joy.x,iy=(keys.KeyW?1:0)-(keys.KeyS?1:0)+joy.y;const l=Math.hypot(ix,iy);if(l>1){ix/=l;iy/=l}if(EA.mode||engineView){ix=0;iy=0}
let tp;
if(!car){const f=[Math.sin(camYaw),Math.cos(camYaw)],r=[-f[1],f[0]],mx=f[0]*iy+r[0]*ix,mz=f[1]*iy+r[1]*ix,mv=Math.hypot(mx,mz)>.1,s=keys.ShiftLeft?8:4.2;

{P.vx=P.vx||0;P.vz=P.vz||0;P.vx+=((mv?mx*s:0)-P.vx)*Math.min(1,dt*9);P.vz+=((mv?mz*s:0)-P.vz)*Math.min(1,dt*9);P.position.x+=P.vx*dt;P.position.z+=P.vz*dt;push(P.position,.35);if(mv){let d=Math.atan2(mx,mz)-P.rotation.y;d=((d+PI)%(2*PI)+2*PI)%(2*PI)-PI;P.rotation.y+=d*Math.min(1,dt*14)}}
P.position.y=H(P.position.x,P.position.z);
walk2(P,Math.hypot(P.vx||0,P.vz||0),T);tp=P.position;
const n=nearest();act.style.display=n?'block':'none';act.textContent='🚗 ركوب';sp.textContent=''}
else{drive(dt,iy);
car.sw=(car.sw||0)+(Math.max(-1,Math.min(1,(keys.KeyA?1:0)-(keys.KeyD?1:0)-joy.x))-(car.sw||0))*Math.min(1,dt*4.5);car.h+=car.sw*dt*.9*(sport?1.25:1)*(drift?1.7:1)*Math.min(1.8,Math.abs(car.s)*.15)/(1+Math.abs(car.s)/40)*Math.sign(car.s||1);
const vd=car.vd===undefined?car.h:car.vd;car.position.x+=Math.sin(vd)*car.s*dt;car.position.z+=Math.cos(vd)*car.s*dt;
{const ox=car.position.x,oz=car.position.z,pm=push(car.position,2.4);if(pm)crash(pm,car.position.x-ox,car.position.z-oz)}
{const d=Math.hypot(car.position.x,car.position.z);if(d>205){car.position.x*=205/d;car.position.z*=205/d;car.s*=.5}}car.position.y=H(car.position.x,car.position.z)+(car.hy||0)+(car.air||0);car.rotation.set(-car.pt,car.h,car.rl);tp=car.position;fx(dt);
if(did===null){const d=((car.h-camYaw+PI)%(2*PI)+2*PI)%(2*PI)-PI;camYaw+=d*dt*1.6}
act.style.display='block';act.textContent='🚶 نزول';sp.textContent='';dashUpd()}
npcUpd(dt);trafficUpd(dt);towFrame(dt);if(riding)rideUpd(dt);
updateSingleInterior(dt,tp);
const inInterior=!car&&INTERIORS.some(b=>tp.x>b.x0&&tp.x<b.x1&&tp.z>b.z0&&tp.z<b.z1),dist=car?CFG.cam:(inInterior?1.55:Math.max(3.5,CFG.cam*.48)),f=[Math.sin(camYaw),Math.cos(camYaw)],cd=Math.cos(camPitch);
const want=new THREE.Vector3(tp.x-f[0]*dist*cd,tp.y+(car?1.8:1.35)+dist*Math.sin(camPitch),tp.z-f[1]*dist*cd);want.y=Math.max(want.y,H(want.x,want.z)+1);
if(engineView){const c=engineView;c.updateMatrixWorld(true);const a=camYaw-c.h,eye=c.localToWorld(new THREE.Vector3(Math.sin(a)*3.8,1.2+camPitch*1.2,1.6+Math.cos(a)*3.8)),focus=c.localToWorld(new THREE.Vector3(0,1.28,1.55));want.copy(eye);cp.copy(focus);cam.fov+=(48-cam.fov)*Math.min(1,dt*4)}
else{cp.set(tp.x,tp.y+(car?1.8:1.3),tp.z);cam.fov+=((62+(car?Math.abs(car.s)*.35:0))-cam.fov)*Math.min(1,dt*4)}
if(INTERIOR_ACTIVE){want.y=tp.y+1.6;cp.set(tp.x,tp.y+1.25,tp.z)}
cam.updateProjectionMatrix();if(interiorSnapCamera){cam.position.copy(want);interiorSnapCamera=false}else cam.position.lerp(want,1-Math.pow(.002,dt));cam.lookAt(cp);
sun.position.set(tp.x+80,100,tp.z+40);sun.target.position.copy(tp);sunMesh.position.copy(cam.position).addScaledVector(sunDir,480);
dustUpd(dt);ren.render(scene,cam);PERF.end()}

// ================= v26: performance monitor (test build) =================
// Measures real frame times, JS memory, GPU load and network. Costs one subtraction per frame; the screen text is refreshed twice a second.
// Tap the grey box: compact -> detailed (with a copy button) -> hidden. The report can be pasted to the developer.
const BUILD='v26.1-test';
const PERF=(()=>{
 const N=600,ft=new Float32Array(N),slow=[],mem=[],log=[];let ws=0,cpuS=0,cpuN=0,tot=0,hzN=0,hzT=performance.now(),n=0,last=0,frames=0,t0=performance.now(),tU=0,tM=0,tL=0,worst=0,sinceW=0,mode=1,start=performance.now(),txP=0,rxP=0;
 try{const m=localStorage.getItem('cityPerfMode');if(m!==null)mode=+m}catch(e){}
 const o={cpu:0,hz:0,fps:0,low1:0,avg:0,calls:0,tri:0,geo:0,tex:0,heap:null,slope:null,tx:0,rx:0,long10:0};
 const el=document.createElement('div');el.id='perf';el.style.cssText='position:fixed;left:10px;top:calc(env(safe-area-inset-top,0px) + 80px);z-index:6;font:10px/1.3 monospace;color:#cfe9ff;background:rgba(0,0,0,.5);padding:3px 6px;border-radius:6px;white-space:pre;max-width:62vw;touch-action:manipulation;user-select:none;-webkit-user-select:none';
 const cp=document.createElement('button');cp.textContent='نسخ التقرير';cp.style.cssText='display:none;margin-top:3px;font:11px sans-serif;padding:3px 8px;border-radius:6px;border:0;background:#2d7ff9;color:#fff';
 const txt=document.createElement('span');el.appendChild(txt);el.appendChild(cp);document.body.appendChild(el);
 const pct=(a,p)=>{const b=Array.from(a).sort((x,y)=>x-y);return b.length?b[Math.min(b.length-1,Math.floor(b.length*p))]:0};
 let gpu='?',sw=false;try{const gl=ren.getContext();const ex=gl.getExtension('WEBGL_debug_renderer_info');gpu=String(ex?gl.getParameter(ex.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER));sw=/swiftshader|llvmpipe|softpipe|software|basic render|mesa offscreen/i.test(gpu)}catch(e){}
 (function probe(){hzN++;const t=performance.now();if(t-hzT>=2000){o.hz=Math.round(hzN*1000/(t-hzT));hzN=0;hzT=t}requestAnimationFrame(probe)})();   // independent display-refresh probe: counts every vsync callback, whatever the game does
 function report(){const now=performance.now(),dpr=window.devicePixelRatio||1,sl=slow.slice(-10).map(x=>x.t+'s '+x.ms+'ms ea'+x.ea+' car:'+x.car+' brk'+x.brk+' pl'+x.pl).join('\n  ');
  return ['BUILD '+BUILD+'  '+new Date().toISOString(),'UA '+navigator.userAgent,'screen '+innerWidth+'x'+innerHeight+' dpr '+dpr+' renderRatio '+(ren.getPixelRatio?ren.getPixelRatio():'?'),'GPU '+gpu+(sw?'   <<< SOFTWARE RENDERING: these numbers are NOT from a phone GPU >>>':''),'cpu cores '+(navigator.hardwareConcurrency||'?')+'  device memory '+(navigator.deviceMemory||'?')+' GB  display refresh (measured) '+(o.hz||'?')+' Hz  game fps cap '+(typeof CFG!=='undefined'&&CFG.fps?CFG.fps:'none')+'  texture quality L'+(typeof TEXQ!=='undefined'?TEXQ.level:'?'),'uptime '+Math.round((now-start)/1000)+' s',
   'FPS '+o.fps+' (frames rendered by the game per real second)  avg frame '+o.avg.toFixed(1)+' ms  CPU work '+o.cpu.toFixed(1)+' ms/frame  p99 '+o.low1.toFixed(1)+' ms  worst '+worst.toFixed(0)+' ms  frames>45ms in last 10 s: '+o.long10,
   'JS heap '+(o.heap===null?'n/a':o.heap.toFixed(0)+' MB')+(o.slope===null?'':'  trend '+(o.slope>=0?'+':'')+o.slope.toFixed(1)+' MB/min'),
   'GPU calls '+o.calls+'  triangles '+o.tri+'  geometries '+o.geo+'  textures '+o.tex+'  scene objects '+scene.children.length,
   'net up '+(NETB.tx/1024).toFixed(1)+' KB  down '+(NETB.rx/1024).toFixed(1)+' KB  ping '+(NETRTT===null?'n/a':NETRTT+' ms')+'  players '+(window.NETN||1),
   'errors '+(typeof errN!=='undefined'?errN:0),'slow frames:\n  '+(sl||'none')].join('\n')}
 function draw(){if(mode===0){txt.textContent='📊';cp.style.display='none';return}
  const heap=o.heap===null?'':'  '+o.heap.toFixed(0)+'MB'+(o.slope===null||Math.abs(o.slope)<.05?'':(o.slope>0?' ▲':' ▼')+Math.abs(o.slope).toFixed(1)+'/min');
  txt.textContent=BUILD+'  '+(sw?'⚠SW ':'')+o.fps+' fps (p99 '+o.low1.toFixed(0)+'ms)'+heap+(o.hz?'  '+o.hz+'Hz':'')+'\n'+(mode===2?'draw '+o.calls+'  △'+(o.tri/1000).toFixed(0)+'k  geo '+o.geo+'  tex '+o.tex+'\n↑'+o.tx.toFixed(1)+' ↓'+o.rx.toFixed(1)+' KB/s  ping '+(NETRTT===null?'-':NETRTT+'ms')+'  👥'+(window.NETN||1)+'  slow '+o.long10:'');
  cp.style.display=mode===2?'inline-block':'none'}
 async function copy(){const t=report();let ok=false;try{await navigator.clipboard.writeText(t);ok=true}catch(e){}
  if(!ok){try{const ta=document.createElement('textarea');ta.value=t;ta.style.cssText='position:fixed;left:0;top:0;opacity:.01';document.body.appendChild(ta);ta.select();ok=document.execCommand('copy');ta.remove()}catch(e){}}
  if(!ok){const ta=document.createElement('textarea');ta.value=t;ta.style.cssText='position:fixed;left:5%;top:10%;width:90%;height:70%;z-index:99;font:11px monospace';ta.onclick=()=>ta.remove();document.body.appendChild(ta);ta.select();cp.textContent='اضغط الصندوق لإغلاقه';return}
  cp.textContent='تم النسخ ✓';setTimeout(()=>{cp.textContent='نسخ التقرير'},1500)}
 cp.addEventListener('click',e=>{e.stopPropagation();copy()});
 el.addEventListener('click',()=>{mode=(mode+1)%3;try{localStorage.setItem('cityPerfMode',String(mode))}catch(e){}draw()});
 function update(now){const dt=now-t0;o.fps=Math.round(frames*1000/dt);o.cpu=cpuN?cpuS/cpuN:0;cpuS=0;cpuN=0;o.avg=dt/Math.max(1,frames);frames=0;t0=now;
  const k=Math.min(n,N),cut=k<N?ft.subarray(0,k):ft;o.low1=pct(cut,.99);o.long10=0;for(let i=0;i<k;i++)if(ft[i]>45)o.long10++;
  const inf=ren.info||{},rr=inf.render||{},mm=inf.memory||{};o.calls=rr.calls||0;o.tri=rr.triangles||0;o.geo=mm.geometries||0;o.tex=mm.textures||0;
  const pm=performance.memory;if(pm){o.heap=pm.usedJSHeapSize/1048576}
  o.tx=(NETB.tx-txP)/1024/(dt/1000);o.rx=(NETB.rx-rxP)/1024/(dt/1000);txP=NETB.tx;rxP=NETB.rx;
  if(o.heap!==null&&now-tM>10000){tM=now;mem.push([now/60000,o.heap]);if(mem.length>12)mem.shift();if(mem.length>=4){const a=mem[0],b=mem[mem.length-1];o.slope=(b[1]-a[1])/Math.max(.01,b[0]-a[0])}}
  if(now-tL>10000){tL=now;log.push([Math.round((now-start)/1000),o.fps,+o.low1.toFixed(1),o.heap===null?null:Math.round(o.heap),o.calls,Math.round(o.tx*10)/10,Math.round(o.rx*10)/10]);if(log.length>90)log.shift();try{localStorage.setItem('cityPerfLog',JSON.stringify(log));localStorage.setItem('cityPerfLast',report())}catch(e){}}
  draw()}
 addEventListener('pagehide',()=>{try{localStorage.setItem('cityPerfLast',report())}catch(e){}});
 draw();
 return{o,report,end(){cpuS+=performance.now()-ws;cpuN++},get total(){return tot},get software(){return sw},frame(){const now=performance.now();ws=now;tot++;if(last){const d=now-last;ft[n%N]=d;n++;frames++;if(d>worst)worst=d;
   if(d>45&&slow.length<200){let b=0;for(const x of BRK)if(x.state===1)b++;slow.push({t:+((now-start)/1000).toFixed(1),ms:+d.toFixed(1),ea:EA.mode,car:car?car.cid:null,brk:b,pl:(window.NETN||1)})}}
   last=now;if(now-tU>500){tU=now;try{update(now)}catch(e){}try{TEXQ.tick(now)}catch(e){}}}}})();   // the monitor can never break the game loop
window.__perfReport=()=>PERF.report();

// ================= v26.1: progressive texture quality =================
// L0 = the original textures (always the starting point). L1 = sharper procedural textures: building facades 256x512 with frames, sills,
// reflections and AC units; ground/roads 512x512 with grit and cracks; foliage and bark detail; anisotropic filtering for roads at grazing angles.
// They are generated in idle time and applied ONLY after this device has run at (almost) full speed for 20 s. After applying, the game compares the
// frame rate for 15 s and rolls back automatically (and remembers it) if it dropped; a later thermal / battery-saver slowdown also rolls back.
// ?tex=0 forces the original textures, ?tex=1 forces the sharper ones.
const TEXQ=(()=>{
 let level=0,state='wait',okS=0,badS=0,fpsSum=0,fpsN=0,base=0,probeS=0,errs0=0,tex=null,undo=null,forced=null,fail=false,jobs=[];
 try{fail=localStorage.getItem('cityTexFail')==='1'}catch(e){}
 try{const q=new URLSearchParams(location.search).get('tex');if(q==='0'||q==='1')forced=+q}catch(e){}
 const rnd=seed=>{let a=seed>>>0;return()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296}};
 const cv=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c};
 function facade(tint,seed){const r=rnd(seed),c=cv(256,512),x=c.getContext('2d');x.fillStyle=tint;x.fillRect(0,0,256,512);
  for(let i=0;i<2600;i++){x.fillStyle=r()<.5?'rgba(0,0,0,.06)':'rgba(255,255,255,.07)';x.fillRect(r()*256,r()*512,1+r()*2,1+r()*2)}
  for(let j=0;j<16;j++){x.fillStyle='rgba(0,0,0,.16)';x.fillRect(0,j*32+29,256,3);x.fillStyle='rgba(255,255,255,.08)';x.fillRect(0,j*32,256,2)}
  for(let i=0;i<=8;i++){x.fillStyle='rgba(255,255,255,.07)';x.fillRect(i*32-1,0,2,512)}
  for(let i=0;i<8;i++)for(let j=0;j<16;j++){const px=i*32+5,py=j*32+4,lit=r()<.35;
   x.fillStyle='#d6d0c2';x.fillRect(px,py,22,22);
   const g=x.createLinearGradient(0,py+2,0,py+20);if(lit){g.addColorStop(0,'#ffe0a0');g.addColorStop(1,'#f0a448')}else{g.addColorStop(0,'#3d5a78');g.addColorStop(1,'#141f2c')}
   x.fillStyle=g;x.fillRect(px+2,py+2,18,18);
   if(!lit){x.fillStyle='rgba(255,255,255,.13)';x.beginPath();x.moveTo(px+2,py+2);x.lineTo(px+11,py+2);x.lineTo(px+2,py+13);x.fill()}
   else if(r()<.4){x.fillStyle='rgba(255,255,255,.35)';x.fillRect(px+2,py+2,8,18)}
   x.fillStyle='#d6d0c2';x.fillRect(px+10,py+2,2,18);x.fillRect(px+2,py+10,18,2);
   x.fillStyle='rgba(0,0,0,.28)';x.fillRect(px-2,py+22,26,2);x.fillStyle='#bdb6a6';x.fillRect(px-2,py+21,26,2);
   if(r()<.07){x.fillStyle='#8d9096';x.fillRect(px+3,py+24,16,5);x.fillStyle='#4b4f55';x.fillRect(px+5,py+26,12,2)}
   if(r()<.2){const sg=x.createLinearGradient(0,py+24,0,py+32);sg.addColorStop(0,'rgba(0,0,0,.10)');sg.addColorStop(1,'rgba(0,0,0,0)');x.fillStyle=sg;x.fillRect(px+3,py+24,16,8)}}
  const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;return t}
 function groundTex(){const r=rnd(777),c=cv(512,512),x=c.getContext('2d'),im=x.createImageData(512,512);
  for(let i=0;i<262144;i++){const px=i%512,py=(i/512)|0,v=206+r()*44+Math.sin(px*.35+py*.12)*9;im.data[i*4]=im.data[i*4+1]=im.data[i*4+2]=v;im.data[i*4+3]=255}x.putImageData(im,0,0);
  for(let i=0;i<150;i++){const px=r()*512,py=r()*512,rad=14+r()*46,g=x.createRadialGradient(px,py,0,px,py,rad);g.addColorStop(0,r()<.5?'rgba(0,0,0,.05)':'rgba(255,255,255,.05)');g.addColorStop(1,'rgba(0,0,0,0)');x.fillStyle=g;x.fillRect(px-rad,py-rad,rad*2,rad*2)}
  for(let i=0;i<500;i++){x.fillStyle='rgba(0,0,0,'+(.12+r()*.14)+')';x.fillRect(r()*512,r()*512,1+r()*2,1+r()*2)}
  x.strokeStyle='rgba(0,0,0,.13)';x.lineWidth=1;for(let i=0;i<9;i++){x.beginPath();let px=r()*512,py=r()*512;x.moveTo(px,py);for(let k=0;k<7;k++){px+=(r()-.5)*44;py+=(r()-.5)*44;x.lineTo(px,py)}x.stroke()}
  const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(280,280);return t}
 function leaf(){const r=rnd(31),c=cv(128,128),x=c.getContext('2d');x.fillStyle='#e8e8e8';x.fillRect(0,0,128,128);
  for(let i=0;i<320;i++){const v=170+r()*85|0;x.fillStyle='rgb('+v+','+v+','+v+')';x.beginPath();x.ellipse(r()*128,r()*128,3+r()*7,1.5+r()*3.5,r()*6.3,0,6.3);x.fill()}
  const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;return t}
 function bark(){const r=rnd(57),c=cv(64,128),x=c.getContext('2d');x.fillStyle='#d9d9d9';x.fillRect(0,0,64,128);
  for(let i=0;i<46;i++){const v=140+r()*100|0;x.strokeStyle='rgb('+v+','+v+','+v+')';x.lineWidth=1+r()*3;x.beginPath();const px=r()*64;x.moveTo(px,0);x.bezierCurveTo(px+(r()-.5)*10,40,px+(r()-.5)*10,90,px+(r()-.5)*6,128);x.stroke()}
  const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;return t}
 const idle=fn=>{if(window.requestIdleCallback)requestIdleCallback(fn,{timeout:2500});else setTimeout(fn,150)};
 function build(done){let aniso=1;try{aniso=Math.min(4,ren.capabilities.getMaxAnisotropy())}catch(e){}tex={f:[],aniso};
  jobs=[()=>{tex.f[0]=facade('#e0c9a3',101)},()=>{tex.f[1]=facade('#cdb08a',202)},()=>{tex.f[2]=facade('#efe0c0',303)},()=>{tex.g=groundTex()},()=>{tex.l=leaf();tex.b=bark()}];
  const next=()=>{const j=jobs.shift();if(!j){for(const t of [...tex.f,tex.g])if(t)t.anisotropy=aniso;done();return}try{j()}catch(e){jobs=[];tex=null;done();return}idle(next)};idle(next)}
 function apply(){if(!tex)return;undo={maps:BMAT.map(b=>[b.m,b.m.map,b.m.emissiveMap]),g:ground.material.map,lm:TREEMAT.lm.map,tm:TREEMAT.tm.map};
  for(const b of BMAT){b.m.map=b.m.emissiveMap=tex.f[b.ti];b.m.needsUpdate=true}
  ground.material.map=tex.g;ground.material.needsUpdate=true;TREEMAT.lm.map=tex.l;TREEMAT.lm.needsUpdate=true;TREEMAT.tm.map=tex.b;TREEMAT.tm.needsUpdate=true;level=1}
 function revert(why){if(!undo)return;for(const [m,a,b] of undo.maps){m.map=a;m.emissiveMap=b;m.needsUpdate=true}ground.material.map=undo.g;ground.material.needsUpdate=true;TREEMAT.lm.map=undo.lm;TREEMAT.lm.needsUpdate=true;TREEMAT.tm.map=undo.tm;TREEMAT.tm.needsUpdate=true;
  if(tex)for(const t of [...tex.f,tex.g,tex.l,tex.b])if(t&&t.dispose)t.dispose();tex=null;undo=null;level=0;fail=true;state='failed:'+why;try{localStorage.setItem('cityTexFail','1')}catch(e){}}
 function capable(){const dm=navigator.deviceMemory,hc=navigator.hardwareConcurrency;return !PERF.software&&(!dm||dm>=3)&&(!hc||hc>=4)}
 return{get level(){return level},get state(){return state},get failed(){return fail},
  tick(now){const o=PERF.o,goal=Math.min(o.hz||60,(typeof CFG!=='undefined'&&CFG.fps)||999),good=o.fps>=goal*.85&&o.long10<=1&&!document.hidden;
   if(forced===0)return;
   if(forced===1){if(level===0&&state!=='building'){state='building';build(()=>{apply();state='forced'})}return}
   if(fail&&level===0)return;
   if(state==='wait'){if(good){okS+=.5;if(okS>=20&&capable()){state='building';base=o.fps;build(()=>{if(!tex){state='failed:build';fail=true;return}apply();state='probe';probeS=0;fpsSum=0;fpsN=0;errs0=typeof errN!=='undefined'?errN:0})}}else okS=0;return}
   if(state==='probe'){probeS+=.5;fpsSum+=o.fps;fpsN++;if(probeS>=15){const mean=fpsSum/fpsN,errs=(typeof errN!=='undefined'?errN:0)-errs0;if(mean<base*.85||o.low1>45||errs>0)revert('slower:'+mean.toFixed(0)+'<'+base);else{state='ok';badS=0}}return}
   if(state==='ok'){if(o.fps<goal*.7&&!document.hidden){badS+=.5;if(badS>=20)revert('throttled')}else badS=0}}}})();

// ================= v26.1: voice chat (WebRTC) with proximity audio =================
// * Real peer-to-peer WebRTC audio (Opus). The server only relays the tiny signalling messages; no audio ever travels through WebSocket.
// * You hear only players within ~50 m: each remote voice goes through a PannerNode (linear distance model: full volume up close, silent at 50 m,
//   left/right follows the camera direction). Connections are opened only for voice-enabled players within 55 m (closed beyond 80 m, at most 6),
//   so a big city never needs more than a handful of connections.
// * The microphone is OFF by default, permission is requested only when the player taps the mic button, and the mic is released (tracks stopped)
//   when muted, when the connection drops, when the page is hidden or closed.
// * Needs HTTPS (or localhost) for the microphone; listening works without a microphone.
const VOICE=(()=>{
 const MAXR=50,REFD=3,CONN=55,DROP=80,MAXP=6;
 const AC2=window.AudioContext||window.webkitAudioContext,supported=!!(window.RTCPeerConnection&&AC2),secure=window.isSecureContext!==false;
 let enabled=true,master=1,pref={},ice=[{urls:['stun:stun.l.google.com:19302']}],vctx=null,comp=null,sink=null,stream=null,track=null,micOn=false,micBusy=false,selfAn=null,selfSrc=null,selfLvl=0,selfSp=0,lastT=0,failAt={},ui=null;
 try{enabled=localStorage.getItem('cityVoice')!=='off';master=+(localStorage.getItem('cityVoiceVol')||1)||1;pref=JSON.parse(localStorage.getItem('cityVoiceP')||'{}')}catch(e){}
 const peers=new Map(),num=id=>+String(id).slice(1),save=()=>{try{localStorage.setItem('cityVoice',enabled?'on':'off');localStorage.setItem('cityVoiceVol',String(master));localStorage.setItem('cityVoiceP',JSON.stringify(pref))}catch(e){}};
 const sendSig=(to,k,d)=>{try{if(WSX&&WSX.readyState===1)WSX.send(JSON.stringify({t:'v',to,k,d}))}catch(e){}};
 function ensureCtx(){if(!supported)return false;if(!vctx){vctx=new AC2({latencyHint:'interactive'});comp=vctx.createDynamicsCompressor();comp.connect(vctx.destination);sink=vctx.createGain();sink.gain.value=0;sink.connect(vctx.destination)}if(vctx.state==='suspended')vctx.resume().catch(()=>{});return true}
 // Opus: mono, in-band FEC, DTX (silence costs almost nothing), 24 kbit/s is plenty for speech and keeps latency / jitter low
 const tune=sdp=>sdp.replace(/a=fmtp:(\d+) ([^\r\n]*useinbandfec[^\r\n]*)/,(m,pt,rest)=>'a=fmtp:'+pt+' '+rest.replace(/;?(usedtx|maxaveragebitrate|stereo|sprop-stereo|ptime)=[^;]*/g,'')+';usedtx=1;maxaveragebitrate=24000;stereo=0;sprop-stereo=0');
 function prefOf(name){return pref[name]||(pref[name]={v:1,m:0})}
 function open(id,init,name){if(peers.has(id)||!supported||!ensureCtx())return null;const pc=new RTCPeerConnection({iceServers:ice,bundlePolicy:'max-bundle'});
  const v={id,name:name||'',pc,init,pend:[],lvl:0,sp:0,speaking:false,dcT:0,t0:performance.now()};peers.set(id,v);
  const tr=pc.addTransceiver('audio',{direction:'sendrecv'});v.sender=tr.sender;if(track)tr.sender.replaceTrack(track).catch(()=>{});
  pc.onicecandidate=e=>{if(e.candidate)sendSig(id,'c',e.candidate.toJSON?e.candidate.toJSON():e.candidate)};
  pc.ontrack=e=>attach(v,e.streams&&e.streams[0]?e.streams[0]:new MediaStream([e.track]));
  pc.onconnectionstatechange=()=>{const st=pc.connectionState;v.state=st;if(st==='failed'){failAt[id]=performance.now();close(id,true)}else if(st==='disconnected')v.dcT=performance.now();else v.dcT=0};
  if(init)offer(v);return v}
 async function offer(v){try{const o=await v.pc.createOffer();o.sdp=tune(o.sdp);await v.pc.setLocalDescription(o);sendSig(v.id,'o',{sdp:v.pc.localDescription.sdp})}catch(e){failAt[v.id]=performance.now();close(v.id,true)}}
 async function flush(v){for(const c of v.pend.splice(0))try{await v.pc.addIceCandidate(c)}catch(e){}}
 function attach(v,st){if(v.src)return;try{v.el=new Audio();v.el.srcObject=st;v.el.muted=true;v.el.play&&v.el.play().catch(()=>{})}catch(e){}   // Chrome only starts a remote WebRTC stream when it is attached to a media element
  v.src=vctx.createMediaStreamSource(st);v.pan=vctx.createPanner();v.pan.panningModel='equalpower';v.pan.distanceModel='linear';v.pan.refDistance=REFD;v.pan.maxDistance=MAXR;v.pan.rolloffFactor=1;v.pan.coneInnerAngle=360;
  v.gain=vctx.createGain();v.an=vctx.createAnalyser();v.an.fftSize=512;v.buf=new Float32Array(v.an.fftSize);
  v.src.connect(v.pan);v.pan.connect(v.gain);v.gain.connect(comp);v.gain.connect(v.an);v.an.connect(sink);applyGain(v)}
 function applyGain(v){if(!v.gain)return;const p=prefOf(v.name);v.gain.gain.value=p.m?0:p.v*master}
 function close(id,notify){const v=peers.get(id);if(!v)return;peers.delete(id);if(notify)sendSig(id,'x',null);try{v.pc.onconnectionstatechange=null;v.pc.close()}catch(e){}
  for(const n of [v.src,v.pan,v.gain,v.an])try{n&&n.disconnect()}catch(e){}try{if(v.el){v.el.srcObject=null}}catch(e){}
  for(const e of RP.values())if(e.vname===v.name&&e.spk)e.spk.visible=false}
 async function signal(m){if(!enabled||!supported||!m||typeof m.from!=='string')return;const id=m.from,k=m.k;let v=peers.get(id);
  if(k==='o'){if(v&&(v.init||v.pc.signalingState!=='stable'||v.pc.connectionState==='failed')){close(id,false);v=null}
   if(!v){const pe=PEERS.find(p=>p.peer===id);v=open(id,false,pe&&pe.presence?pe.presence.n:'');if(!v)return}
   try{await v.pc.setRemoteDescription({type:'offer',sdp:m.d.sdp});await flush(v);const a=await v.pc.createAnswer();a.sdp=tune(a.sdp);await v.pc.setLocalDescription(a);sendSig(id,'a',{sdp:v.pc.localDescription.sdp})}catch(e){failAt[id]=performance.now();close(id,true)}}
  else if(k==='a'&&v){try{await v.pc.setRemoteDescription({type:'answer',sdp:m.d.sdp});await flush(v)}catch(e){close(id,true)}}
  else if(k==='c'&&v&&m.d){if(v.pc.remoteDescription&&v.pc.remoteDescription.type)v.pc.addIceCandidate(m.d).catch(()=>{});else v.pend.push(m.d)}
  else if(k==='x'&&v)close(id,false)}
 // ---- microphone
 async function startMic(){if(micOn||micBusy)return;if(!supported){toast('الدردشة الصوتية غير مدعومة في هذا المتصفح',3);return}
  if(!secure||!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia){toast('المايك يحتاج اتصال آمن (HTTPS)',3.5);return}
  if(!enabled)setEnabled(true);micBusy=true;draw();
  try{ensureCtx();stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true,channelCount:1}});
   track=stream.getAudioTracks()[0];track.onended=()=>stopMic('ended');micOn=true;
   selfSrc=vctx.createMediaStreamSource(stream);selfAn=vctx.createAnalyser();selfAn.fftSize=512;selfSrc.connect(selfAn);selfAn.buf=new Float32Array(512);
   for(const v of peers.values())v.sender.replaceTrack(track).catch(()=>{})}
  catch(e){micOn=false;const n=e&&e.name;toast(n==='NotAllowedError'||n==='SecurityError'?'تم رفض إذن المايك: فعّله من إعدادات المتصفح للموقع':n==='NotFoundError'?'لم يُعثر على مايك في هذا الجهاز':n==='NotReadableError'?'المايك مستخدم من تطبيق آخر':'تعذّر تشغيل المايك',4)}
  micBusy=false;draw()}
 function stopMic(why){if(stream)for(const t of stream.getTracks())t.stop();stream=null;track=null;const was=micOn;micOn=false;selfSp=0;
  try{selfSrc&&selfSrc.disconnect()}catch(e){}selfSrc=null;selfAn=null;for(const v of peers.values())v.sender.replaceTrack(null).catch(()=>{});
  if(was&&why&&why!=='user')toast(why==='disconnect'?'تم إيقاف المايك (انقطع الاتصال)':'تم إيقاف المايك',3);draw()}
 function reset(why){stopMic(why==='leave'?'':why);for(const id of [...peers.keys()])close(id,why!=='disconnect')}
 function setEnabled(on){enabled=!!on;save();if(!enabled){stopMic('user');for(const id of [...peers.keys()])close(id,true)}draw()}
 // ---- UI
 function mk(tag,css,txt){const e=document.createElement(tag);e.style.cssText=css;if(txt!==undefined)e.textContent=txt;return e}
 function build(){ui={};const B='position:fixed;z-index:8;border:0;border-radius:50%;color:#fff;font:700 11px system-ui,sans-serif;touch-action:manipulation;user-select:none;-webkit-user-select:none;display:none;flex-direction:column;align-items:center;justify-content:center;box-shadow:0 2px 10px rgba(0,0,0,.45)';
  ui.mic=mk('button',B+';right:12px;top:calc(env(safe-area-inset-top,0px) + 160px);width:56px;height:56px;line-height:1.1');ui.mic.id='micbtn';document.body.appendChild(ui.mic);
  ui.cfg=mk('button',B+';right:76px;top:calc(env(safe-area-inset-top,0px) + 172px);width:34px;height:34px;background:rgba(20,14,8,.7);font-size:15px','🎚️');ui.cfg.id='vpbtn';document.body.appendChild(ui.cfg);
  ui.pan=mk('div','position:fixed;z-index:9;right:116px;top:calc(env(safe-area-inset-top,0px) + 70px);width:min(300px,62vw);max-height:70vh;overflow:auto;display:none;direction:rtl;background:rgba(14,10,6,.92);color:#fff4e0;border-radius:12px;padding:10px;font:13px system-ui,sans-serif;touch-action:pan-y');ui.pan.id='vpanel';document.body.appendChild(ui.pan);
  ui.mic.addEventListener('click',e=>{e.stopPropagation();micOn?stopMic('user'):startMic()});
  ui.cfg.addEventListener('click',e=>{e.stopPropagation();ui.pan.style.display=ui.pan.style.display==='none'?'block':'none';panel()});
  ui.pan.addEventListener('input',e=>{const t=e.target;if(t.dataset.k==='m'){master=+t.value/100;save();for(const v of peers.values())applyGain(v)}else if(t.dataset.k==='v'){prefOf(t.dataset.n).v=+t.value/100;save();for(const v of peers.values())applyGain(v)}});
  ui.pan.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('button');if(!b)return;e.stopPropagation();if(b.dataset.k==='mute'){const p=prefOf(b.dataset.n);p.m=p.m?0:1;save();for(const v of peers.values())applyGain(v);panel()}else if(b.dataset.k==='on')setEnabled(!enabled);else if(b.dataset.k==='x')ui.pan.style.display='none'});
  document.addEventListener('pointerdown',()=>{if(enabled&&supported&&NETMODE)ensureCtx()},{passive:true})}   // the audio engine may only start after a touch
 function draw(){if(!ui)return;const show=supported&&NETMODE&&!!WSX;ui.mic.style.display=show?'flex':'none';ui.cfg.style.display=show?'flex':'none';if(!show){ui.pan.style.display='none';return}
  const live=micOn;ui.mic.style.background=!enabled?'#555':micBusy?'#c77d00':live?(selfSp?'#19b34a':'#12923b'):'#b3261e';ui.mic.style.boxShadow=live&&selfSp?'0 0 0 6px rgba(40,220,100,.45),0 2px 10px rgba(0,0,0,.45)':'0 2px 10px rgba(0,0,0,.45)';
  ui.mic.innerHTML=!enabled?'<span style="font-size:20px">🚫</span><span>معطّلة</span>':micBusy?'<span style="font-size:20px">⏳</span><span>انتظر</span>':live?'<span style="font-size:20px">🎙️</span><span>يعمل</span>':'<span style="font-size:20px">🔇</span><span>مكتوم</span>';
  ui.mic.setAttribute('aria-label',live?'المايك يعمل. اضغط للكتم':'المايك مكتوم. اضغط للتشغيل')}
 function panel(){if(!ui||ui.pan.style.display==='none')return;const rows=[];for(const v of peers.values()){const p=prefOf(v.name);rows.push('<div style="display:flex;align-items:center;gap:6px;margin:6px 0"><span style="width:10px;height:10px;border-radius:50%;background:'+(v.speaking?'#2ee66b':'#555')+'"></span><span style="flex:1;overflow:hidden;text-overflow:ellipsis">'+String(v.name||v.id).replace(/[<>&]/g,'')+'</span><input type="range" min="0" max="150" value="'+Math.round(p.v*100)+'" data-k="v" data-n="'+String(v.name).replace(/"/g,'')+'" style="width:70px"><button data-k="mute" data-n="'+String(v.name).replace(/"/g,'')+'" style="border:0;border-radius:8px;padding:4px 8px;background:'+(p.m?'#b3261e':'#3a3a3a')+';color:#fff">'+(p.m?'مكتوم':'كتم')+'</button></div>')}
  ui.pan.innerHTML='<div style="display:flex;justify-content:space-between;align-items:center"><b>🎙️ الدردشة الصوتية</b><button data-k="x" style="border:0;background:none;color:#fff;font-size:16px">✕</button></div>'+
   '<div style="margin:6px 0;color:#bbb">تسمع اللاعبين القريبين فقط (حتى 50 م) · '+(micOn?'مايكك يعمل':'مايكك مكتوم')+'</div><div style="display:flex;align-items:center;gap:6px">🔊 <input type="range" min="0" max="150" value="'+Math.round(master*100)+'" data-k="m" style="flex:1"></div>'+
   '<div style="margin-top:8px"><b>اللاعبون القريبون ('+peers.size+')</b></div>'+(rows.join('')||'<div style="color:#999;margin:6px 0">لا أحد قريب بمايك مفعّل</div>')+
   '<div style="margin-top:8px"><button data-k="on" style="border:0;border-radius:8px;padding:6px 10px;background:'+(enabled?'#2d7ff9':'#555')+';color:#fff">'+(enabled?'الدردشة الصوتية: مفعّلة':'الدردشة الصوتية: معطّلة')+'</button></div>'+(secure?'':'<div style="color:#ffb347;margin-top:6px">المايك يحتاج اتصال آمن HTTPS</div>')}
 // speaker icon next to a player's name tag
 const spkTex=(()=>{let t=null;return()=>{if(t)return t;const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d');x.fillStyle='rgba(20,14,8,.75)';x.beginPath();x.arc(32,32,30,0,6.3);x.fill();x.font='36px sans-serif';x.textAlign='center';x.textBaseline='middle';x.fillStyle='#2ee66b';x.fillText('🔊',32,35);return t=new THREE.CanvasTexture(c)}})();
 function spk(g,tg,on){if(!g||!tg)return;let s=g.userData.spk;if(!s){s=new THREE.Sprite(new THREE.SpriteMaterial({map:spkTex(),depthTest:false,fog:false}));s.scale.set(1.1,1.1,1);s.renderOrder=11;g.userData.spk=s;g.add(s)}
  s.visible=on&&tg.visible;s.position.set(tg.scale.x*.5+.75,tg.position.y,0)}
 const rms=(an,buf)=>{an.getFloatTimeDomainData(buf);let a=0;for(let i=0;i<buf.length;i++)a+=buf[i]*buf[i];return Math.sqrt(a/buf.length)};
 function tick(dt){if(!ui&&supported&&typeof document!=='undefined')build();const now=performance.now();if(now-lastT<100)return;lastT=now;
  if(!supported||!NETMODE||!WSX||!enabled){if(peers.size)reset('off');if(ui)draw();return}
  draw();const lp=car?car.position:P.position;
  // 1) who should we be connected to
  const want=[];for(const p of PEERS){if(p.isMe)continue;const q=p.presence;if(!q||q.vo!==1||typeof q.x!=='number')continue;const d=Math.hypot(q.x-lp.x,q.z-lp.z);if(d<(peers.has(p.peer)?DROP:CONN))want.push([d,p.peer,q])}
  want.sort((a,b)=>a[0]-b[0]);const keep=new Set(want.slice(0,MAXP).map(w=>w[1]));
  for(const id of [...peers.keys()])if(!keep.has(id))close(id,true);
  if(vctx&&vctx.state==='running'||vctx)for(const [d,id,q] of want.slice(0,MAXP))if(!peers.has(id)&&MYID&&num(MYID)<num(id)&&(!failAt[id]||now-failAt[id]>3000))open(id,true,q.n);   // the lower id makes the offer: no simultaneous offers
  // 2) audio positions (listener = you, facing where the camera looks), speaking state, dead links
  if(vctx){const L=vctx.listener,fd=new THREE.Vector3();cam.getWorldDirection(fd);const t=vctx.currentTime,hy=(car?car.position.y:P.position.y)+1.5;
   if(L.positionX){L.positionX.setTargetAtTime(lp.x,t,.05);L.positionY.setTargetAtTime(hy,t,.05);L.positionZ.setTargetAtTime(lp.z,t,.05);L.forwardX.setTargetAtTime(fd.x,t,.05);L.forwardY.setTargetAtTime(0,t,.05);L.forwardZ.setTargetAtTime(fd.z,t,.05);L.upX.value=0;L.upY.value=1;L.upZ.value=0}
   else{L.setPosition(lp.x,hy,lp.z);L.setOrientation(fd.x,0,fd.z,0,1,0)}
   for(const v of peers.values()){const pe=PEERS.find(p=>p.peer===v.id),q=pe&&pe.presence;if(pe&&q&&q.n)v.name=q.n;if(v.pan&&q){if(v.pan.positionX){v.pan.positionX.setTargetAtTime(q.x,t,.08);v.pan.positionY.setTargetAtTime(1.5,t,.08);v.pan.positionZ.setTargetAtTime(q.z,t,.08)}else v.pan.setPosition(q.x,1.5,q.z);applyGain(v)}
    if(v.an){v.lvl=rms(v.an,v.buf);if(v.lvl>.012)v.sp=now;v.speaking=now-v.sp<350}
    if(v.dcT&&now-v.dcT>6000){failAt[v.id]=now;close(v.id,true)}
    const e=RP.get(v.id);if(e){e.vname=v.name;if(e.spk||v.speaking){spk(e.g,e.tg,v.speaking);e.spk=e.g.userData.spk}}}
   if(selfAn){selfLvl=rms(selfAn,selfAn.buf);if(selfLvl>.015)selfSp=now;const was=selfSp&&now-selfSp<350;if(!!was!==!!ui.wasSp){ui.wasSp=!!was;selfSp=was?selfSp:0;draw()}if(P.tg)spk(P,P.tg,!!was)}
   else if(P.userData.spk)P.userData.spk.visible=false;
   if(ui.pan.style.display!=='none'&&(now|0)%4===0)panel()}}
 return{get supported(){return supported},get secure(){return secure},get enabled(){return enabled},get vo(){return enabled&&supported&&NETMODE?1:0},get mk(){return micOn?1:0},get micOn(){return micOn},peers,
  setEnabled,startMic,stopMic,reset,tick,signal,setIce(l){if(Array.isArray(l)&&l.length)ice=l},get ice(){return ice},get ctx(){return vctx},get master(){return master},set master(v){master=v;for(const p of peers.values())applyGain(p)},prefOf,applyGain,MAXR,CONN,DROP,_build:()=>{if(!ui)build();return ui},_ui:()=>ui}})();
loop();
