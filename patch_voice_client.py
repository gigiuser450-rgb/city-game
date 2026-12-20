# voice chat: client side (WebRTC, proximity audio, UI)
p='/home/claude/v261/game.js';s=open(p,encoding='utf8').read()
def rep(a,b):
    global s
    assert s.count(a)==1,(s.count(a),a[:90]);s=s.replace(a,b)

# ---- hooks into the existing network code
rep("else if(m.t==='pong'){","else if(m.t==='v')VOICE.signal(m);else if(m.t==='i')VOICE.setIce(m.ice);else if(m.t==='pong'){")
rep("if(WSX===ws){WSX=null;ROOM=null;PEERS=[];NETCARS=[];NETP.clear();NETC.clear();window.NETN=0}","if(WSX===ws){WSX=null;ROOM=null;PEERS=[];NETCARS=[];NETP.clear();NETC.clear();window.NETN=0;VOICE.reset('disconnect')}")
rep("function wsDrop(ws){if(WSX!==ws)return;","function wsDrop(ws){if(WSX!==ws)return;VOICE.reset('disconnect');")
rep("const sig=m.x+','+m.z+','+m.h+','+m.s+','+m.c;","m.vo=VOICE.vo;m.mk=VOICE.mk;const sig=m.x+','+m.z+','+m.h+','+m.s+','+m.c+','+m.vo+','+m.mk;")
rep("plEl.textContent='👥 '+names.join('، ');tagsUpd()}","plEl.textContent='👥 '+names.join('، ');tagsUpd();VOICE.tick(dt)}")
rep("addEventListener('pagehide',()=>{try{if(WSX)WSX.close(1000)}catch(e){}});","addEventListener('pagehide',()=>{try{VOICE.reset('leave')}catch(e){}try{if(WSX)WSX.close(1000)}catch(e){}});")
# settings row
rep("<button class=\"cl\" data-k=\"x\">إغلاق</button></div>`}","<div class=\"tr\"><div><b>الدردشة الصوتية</b><div class=\"td\">${VOICE.supported?(VOICE.secure?'سماع اللاعبين القريبين والتحدث بالمايك':'<span style=\"color:#ffb347\">المايك يحتاج اتصال آمن HTTPS</span>'):'غير مدعومة في هذا المتصفح'}</div></div><button class=\"ex ${VOICE.enabled?'on':''}\" data-k=\"voice\" data-v=\"${VOICE.enabled?0:1}\">${VOICE.enabled?'مفعّلة':'معطّلة'}</button></div>\n<button class=\"cl\" data-k=\"x\">إغلاق</button></div>`}")
rep("else if(k==='sf')CFG.sf=v;","else if(k==='sf')CFG.sf=v;else if(k==='voice')VOICE.setEnabled(!!v);")

voice=r'''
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
  catch(e){micOn=false;toast(e&&(e.name==='NotAllowedError'||e.name==='SecurityError')?'تم رفض إذن المايك: فعّله من إعدادات المتصفح للموقع':'تعذّر تشغيل المايك',4)}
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
'''
a=s.rindex("\nloop();")+1
s=s[:a]+voice+s[a:]
open(p,'w',encoding='utf8').write(s)
print('client ok')
