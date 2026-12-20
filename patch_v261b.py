# v26.1 stage 2: progressive texture quality
p='/home/claude/v261/game.js';s=open(p,encoding='utf8').read()
tex=r'''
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
'''
a=s.rindex("\nloop();")+1
s=s[:a]+tex+s[a:]
open(p,'w',encoding='utf8').write(s)
print('stage 2 ok')
