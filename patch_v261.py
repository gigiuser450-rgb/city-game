# v26.1 patch, applied on the delivered v26-test game.js
p='/home/claude/v261/game.js';s=open(p,encoding='utf8').read()
def rep(a,b,cnt=1):
    global s
    assert s.count(a)==cnt,(s.count(a),a[:90]);s=s.replace(a,b)

# ===== door: the window leans inward and is hinged on the panel's top edge (stays attached when the door swings open); lighter materials
rep("DGL=new THREE.MeshStandardMaterial({color:0x0d1620,metalness:.9,roughness:.08});DCH=new THREE.MeshStandardMaterial({color:0xd8dde4,metalness:1,roughness:.2})",
    "DGL=new THREE.MeshStandardMaterial({color:0x16293d,metalness:.3,roughness:.12});DCH=new THREE.MeshStandardMaterial({color:0xd8dde4,metalness:.3,roughness:.35})")
rep("const gl=new THREE.Mesh(new THREE.BoxGeometry(.03,.46,sp.len-.22),DGL);gl.position.set(-(sp.xs-sp.cx)+.02,sp.y0+sp.h+.26,-sp.len/2+.02);",
    "const gg=new THREE.Group();gg.position.set(.02,sp.y0+sp.h,-sp.len/2+.02);gg.rotation.z=Math.asin(Math.min(.9,(sp.xs-sp.cx)/.46));const gl=new THREE.Mesh(new THREE.BoxGeometry(.03,.46,sp.len-.22),DGL);gl.position.y=.23;gg.add(gl);")
rep("pv.add(pan,gl,hd);c.add(pv);","pv.add(pan,gg,hd);c.add(pv);")

# ===== buildings: one shared texture per facade (tiling baked into the UVs)
rep("const bt=['#e0c9a3','#cdb08a','#efe0c0'].map(wtex);","const bt=['#e0c9a3','#cdb08a','#efe0c0'].map(wtex),BMAT=[],TREEMAT={};")
rep("const t=bt[(RS()*3)|0].clone();t.needsUpdate=true;t.repeat.set(w/9,h/14);","const ti=(RS()*3)|0,t=bt[ti],bgeo=new THREE.BoxGeometry(w,h,d);{const uv=bgeo.attributes.uv,rx=w/9,ry=h/14;for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*rx,uv.getY(i)*ry)}   // v26.1: tiling baked into the UVs, texture shared")
rep("const b=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),new THREE.MeshStandardMaterial({map:t,emissive:0xffffff,emissiveMap:t,emissiveIntensity:.12,roughness:.7}));","const bmt=new THREE.MeshStandardMaterial({map:t,emissive:0xffffff,emissiveMap:t,emissiveIntensity:.12,roughness:.7});BMAT.push({m:bmt,ti});const b=new THREE.Mesh(bgeo,bmt);")
rep("{const lm=M(0xffffff,{roughness:.9}),tm=M(0x6a4a2c,{roughness:1}),fr=M(0xffffff,{roughness:.8,side:THREE.DoubleSide});","{const lm=M(0xffffff,{roughness:.9}),tm=M(0x6a4a2c,{roughness:1}),fr=M(0xffffff,{roughness:.8,side:THREE.DoubleSide});TREEMAT.lm=lm;TREEMAT.tm=tm;TREEMAT.fr=fr;")

# ===== name tags never overlap
rep("plEl.style.display=names.length?'block':'none';plEl.textContent='👥 '+names.join('، ')}","plEl.style.display=names.length?'block':'none';plEl.textContent='👥 '+names.join('، ');tagsUpd()}")
s=s.replace("\nfunction nameTag(n){","""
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
function nameTag(n){""",1)

# ===== performance monitor: more trustworthy numbers
rep("let n=0,last=0,frames=0,t0=performance.now(),","let ws=0,cpuS=0,cpuN=0,tot=0,hzN=0,hzT=performance.now(),n=0,last=0,frames=0,t0=performance.now(),")
rep("const o={fps:0,low1:0,avg:0,","const o={cpu:0,hz:0,fps:0,low1:0,avg:0,")
rep("function report(){","""let gpu='?',sw=false;try{const gl=ren.getContext();const ex=gl.getExtension('WEBGL_debug_renderer_info');gpu=String(ex?gl.getParameter(ex.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER));sw=/swiftshader|llvmpipe|softpipe|software|basic render|mesa offscreen/i.test(gpu)}catch(e){}
 (function probe(){hzN++;const t=performance.now();if(t-hzT>=2000){o.hz=Math.round(hzN*1000/(t-hzT));hzN=0;hzT=t}requestAnimationFrame(probe)})();   // independent display-refresh probe: counts every vsync callback, whatever the game does
 function report(){""")
rep("'screen '+innerWidth+'x'+innerHeight+' dpr '+dpr+' renderRatio '+(ren.getPixelRatio?ren.getPixelRatio():'?'),","'screen '+innerWidth+'x'+innerHeight+' dpr '+dpr+' renderRatio '+(ren.getPixelRatio?ren.getPixelRatio():'?'),'GPU '+gpu+(sw?'   <<< SOFTWARE RENDERING: these numbers are NOT from a phone GPU >>>':''),'cpu cores '+(navigator.hardwareConcurrency||'?')+'  device memory '+(navigator.deviceMemory||'?')+' GB  display refresh (measured) '+(o.hz||'?')+' Hz  game fps cap '+(typeof CFG!=='undefined'&&CFG.fps?CFG.fps:'none')+'  texture quality L'+(typeof TEXQ!=='undefined'?TEXQ.level:'?'),")
rep("'FPS '+o.fps+'  avg frame '+o.avg.toFixed(1)+' ms","'FPS '+o.fps+' (frames rendered by the game per real second)  avg frame '+o.avg.toFixed(1)+' ms  CPU work '+o.cpu.toFixed(1)+' ms/frame")
rep("function update(now){const dt=now-t0;o.fps=Math.round(frames*1000/dt);","function update(now){const dt=now-t0;o.fps=Math.round(frames*1000/dt);o.cpu=cpuN?cpuS/cpuN:0;cpuS=0;cpuN=0;")
rep("txt.textContent=BUILD+'  '+o.fps+' fps (p99 '+o.low1.toFixed(0)+'ms)'+heap+","txt.textContent=BUILD+'  '+(sw?'⚠SW ':'')+o.fps+' fps (p99 '+o.low1.toFixed(0)+'ms)'+heap+(o.hz?'  '+o.hz+'Hz':'')+")
rep("return{o,report,frame(){const now=performance.now();if(last){","return{o,report,end(){cpuS+=performance.now()-ws;cpuN++},get total(){return tot},get software(){return sw},frame(){const now=performance.now();ws=now;tot++;if(last){")
rep("dustUpd(dt);ren.render(scene,cam)}","dustUpd(dt);ren.render(scene,cam);PERF.end()}")
rep("const BUILD='v26-test';","const BUILD='v26.1-test';")
rep("last=now;if(now-tU>500){tU=now;try{update(now)}catch(e){}}}}})();","last=now;if(now-tU>500){tU=now;try{update(now)}catch(e){}try{TEXQ.tick(now)}catch(e){}}}}})();")
open(p,'w',encoding='utf8').write(s)
open('/home/claude/patches/_stage1_ok','w').write('1')
print('stage 1 ok')
