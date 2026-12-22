# voice chat v2: (1) answerer uses the transceiver created by the offer (it was receive-only before), (2) voice-activity gate + push-to-talk,
# (3) a car with the engine OFF can no longer reverse / creep by pressing the brake
p='/home/claude/v261/game.js';s=open(p,encoding='utf8').read()
def rep(a,b,cnt=1):
    global s
    assert s.count(a)==cnt,(s.count(a),a[:90]);s=s.replace(a,b)

# ---- (1) transceiver handling
rep("  const tr=pc.addTransceiver('audio',{direction:'sendrecv'});v.sender=tr.sender;if(track)tr.sender.replaceTrack(track).catch(()=>{});\n",
    "  if(init){const tr=pc.addTransceiver('audio',{direction:'sendrecv'});v.sender=tr.sender;if(track)tr.sender.replaceTrack(track).catch(()=>{})}   // the answerer must use the transceiver that the OFFER creates (a pre-made one is not reused by Chrome and ends up receive-only)\n")
rep("try{await v.pc.setRemoteDescription({type:'offer',sdp:m.d.sdp});await flush(v);const a=await v.pc.createAnswer();",
    "try{await v.pc.setRemoteDescription({type:'offer',sdp:m.d.sdp});await flush(v);{const tr=v.pc.getTransceivers().find(t=>t.mid!==null)||v.pc.getTransceivers()[0];if(tr){tr.direction='sendrecv';v.sender=tr.sender;if(track)await tr.sender.replaceTrack(track).catch(()=>{})}}const a=await v.pc.createAnswer();")
rep("for(const v of peers.values())v.sender.replaceTrack(track).catch(()=>{})}\n  catch(e){","for(const v of peers.values())if(v.sender)v.sender.replaceTrack(track).catch(()=>{})}\n  catch(e){")
rep("for(const v of peers.values())v.sender.replaceTrack(null).catch(()=>{});","for(const v of peers.values())if(v.sender)v.sender.replaceTrack(null).catch(()=>{});")

# ---- (2) voice-activity gate: only real speech is transmitted, background noise is not
rep("let enabled=true,master=1,pref={},","let mode='auto',sens=3,pttDown=false,gate=null,gateGain=null,gateDest=null,hp=null,dly=null,gateTimer=0,gateHold=0,gateOpen=false,nf=.006,calib=0,rawStream=null,enabled=true,master=1,pref={},")
rep("try{enabled=localStorage.getItem('cityVoice')!=='off';","try{mode=localStorage.getItem('cityVoiceMode')==='ptt'?'ptt':'auto';sens=Math.min(5,Math.max(1,+(localStorage.getItem('cityVoiceSens')||3)||3));enabled=localStorage.getItem('cityVoice')!=='off';")
rep("localStorage.setItem('cityVoiceVol',String(master));","localStorage.setItem('cityVoiceVol',String(master));localStorage.setItem('cityVoiceMode',mode);localStorage.setItem('cityVoiceSens',String(sens));")
a=s.index(" async function startMic(){");b=s.index(" function reset(why){")
s=s[:a]+''' // [mult over the learned noise floor, absolute minimum level, hold time ms] for sensitivity 1 (hears only loud speech) .. 5 (hears quiet speech)
 const SENS={1:[5,.035,300],2:[4,.025,350],3:[3,.017,400],4:[2.4,.011,450],5:[1.8,.007,500]};
 function gateLoop(){if(!selfAn)return;const lvl=rms(selfAn,selfAn.buf),now=performance.now();selfLvl=lvl;let open=false;
  if(calib>0){calib--;nf=nf*.7+lvl*.3}                                         // first 0.5 s: learn the room noise
  else if(mode==='ptt')open=pttDown;
  else{const k=SENS[sens],thr=Math.max(k[1],nf*k[0]);if(lvl>thr){gateHold=now+k[2];open=true}else open=now<gateHold;if(!open)nf=nf*.97+lvl*.03}
  if(open!==gateOpen){gateOpen=open;gateGain.gain.setTargetAtTime(open?1:0,vctx.currentTime,open?.006:.05);draw()}
  if(open)selfSp=now}
 async function startMic(){if(micOn||micBusy)return;if(!supported){toast('الدردشة الصوتية غير مدعومة في هذا المتصفح',3);return}
  if(!secure||!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia){toast('المايك يحتاج اتصال آمن (HTTPS)',3.5);return}
  if(!enabled)setEnabled(true);micBusy=true;draw();
  try{ensureCtx();rawStream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true,channelCount:1}});stream=rawStream;
   // mic -> high-pass (rumble) -> analyser (decides) ;  mic -> 40 ms look-ahead delay -> gate -> what is actually sent
   selfSrc=vctx.createMediaStreamSource(rawStream);hp=vctx.createBiquadFilter();hp.type='highpass';hp.frequency.value=100;hp.Q.value=.7;selfAn=vctx.createAnalyser();selfAn.fftSize=512;selfAn.buf=new Float32Array(512);
   dly=vctx.createDelay(.2);dly.delayTime.value=.04;gateGain=vctx.createGain();gateGain.gain.value=0;gateDest=vctx.createMediaStreamDestination();
   selfSrc.connect(hp);hp.connect(selfAn);hp.connect(dly);dly.connect(gateGain);gateGain.connect(gateDest);
   track=gateDest.stream.getAudioTracks()[0];rawStream.getAudioTracks()[0].onended=()=>stopMic('ended');micOn=true;gateOpen=false;gateHold=0;nf=.006;calib=20;pttDown=false;clearInterval(gateTimer);gateTimer=setInterval(gateLoop,25);
   for(const v of peers.values())if(v.sender)v.sender.replaceTrack(track).catch(()=>{})}
  catch(e){micOn=false;toast(e&&(e.name==='NotAllowedError'||e.name==='SecurityError')?'تم رفض إذن المايك: فعّله من إعدادات المتصفح للموقع':'تعذّر تشغيل المايك',4)}
  micBusy=false;draw()}
 function stopMic(why){clearInterval(gateTimer);gateTimer=0;if(rawStream)for(const t of rawStream.getTracks())t.stop();rawStream=null;stream=null;track=null;const was=micOn;micOn=false;selfSp=0;gateOpen=false;pttDown=false;
  for(const n of [selfSrc,hp,selfAn,dly,gateGain])try{n&&n.disconnect()}catch(e){}selfSrc=hp=selfAn=dly=gateGain=gateDest=null;for(const v of peers.values())if(v.sender)v.sender.replaceTrack(null).catch(()=>{});
  if(was&&why&&why!=='user')toast(why==='disconnect'?'تم إيقاف المايك (انقطع الاتصال)':'تم إيقاف المايك',3);draw()}
'''+s[b:]
# self speaking indicator now follows the gate; remove the old analyser-based block
rep("if(selfAn){selfLvl=rms(selfAn,selfAn.buf);if(selfLvl>.015)selfSp=now;const was=selfSp&&now-selfSp<350;if(!!was!==!!ui.wasSp){ui.wasSp=!!was;selfSp=was?selfSp:0;draw()}if(P.tg)spk(P,P.tg,!!was)}",
    "if(micOn){const was=selfSp&&now-selfSp<300;if(!!was!==!!ui.wasSp){ui.wasSp=!!was;draw()}if(P.tg)spk(P,P.tg,!!was)}")
# push-to-talk button + panel controls
rep("ui.pan=mk('div',","ui.ptt=mk('button',B+';right:12px;top:calc(env(safe-area-inset-top,0px) + 100px);width:56px;height:56px;background:#2d7ff9;line-height:1.1');ui.ptt.id='pttbtn';ui.ptt.innerHTML='<span style=\"font-size:20px\">🗣️</span><span>اضغط</span>';document.body.appendChild(ui.ptt);\n  ui.pan=mk('div',")
rep("ui.cfg.addEventListener('click',","for(const ev of ['pointerdown']){ui.ptt.addEventListener(ev,e=>{e.preventDefault();e.stopPropagation();pttDown=true;draw()})}for(const ev of ['pointerup','pointercancel','pointerleave'])ui.ptt.addEventListener(ev,()=>{pttDown=false;draw()});\n  ui.cfg.addEventListener('click',")
rep("ui.pan.addEventListener('input',e=>{const t=e.target;if(t.dataset.k==='m'){","ui.pan.addEventListener('input',e=>{const t=e.target;if(t.dataset.k==='sens'){sens=+t.value;save()}else if(t.dataset.k==='m'){")
rep("else if(b.dataset.k==='on')setEnabled(!enabled);","else if(b.dataset.k==='mode'){mode=mode==='auto'?'ptt':'auto';save();draw();panel()}else if(b.dataset.k==='on')setEnabled(!enabled);")
rep("ui.mic.style.display=show?'flex':'none';ui.cfg.style.display=show?'flex':'none';","ui.mic.style.display=show?'flex':'none';ui.cfg.style.display=show?'flex':'none';ui.ptt.style.display=show&&micOn&&mode==='ptt'?'flex':'none';ui.ptt.style.background=pttDown?'#19b34a':'#2d7ff9';")
rep("'<div style=\"margin-top:8px\"><b>اللاعبون القريبون ('+peers.size+')</b></div>'","'<div style=\"margin-top:8px\"><b>المايك</b></div><div style=\"display:flex;align-items:center;gap:6px;margin:4px 0\"><span style=\"width:78px;color:#bbb\">الحساسية</span><input type=\"range\" min=\"1\" max=\"5\" value=\"'+sens+'\" data-k=\"sens\" style=\"flex:1\"></div><div style=\"color:#999;font-size:11px\">أقل = لا يلتقط إلا صوتك العالي (يقلل ضجيج الغرفة)</div><div style=\"margin:6px 0\"><button data-k=\"mode\" style=\"border:0;border-radius:8px;padding:6px 10px;background:#3a3a3a;color:#fff\">الوضع: '+(mode==='auto'?'تلقائي (يرسل عند الكلام فقط)':'اضغط للتحدث')+'</button></div><div style=\"margin-top:8px\"><b>اللاعبون القريبون ('+peers.size+')</b></div>'")
rep("get micOn(){return micOn},peers,","get micOn(){return micOn},get gateOpen(){return gateOpen},get mode(){return mode},get sens(){return sens},get noiseFloor(){return nf},set mode(v){mode=v==='ptt'?'ptt':'auto';save();draw()},set sens(v){sens=v;save()},set ptt(v){pttDown=!!v},peers,")

# ---- (3) engine off => no reversing / creeping with the brake pedal
rep("function drive(dt,th0){const c=car,U=c.tun||UP0,th=ignStep(c,dt,th0)?th0:Math.min(th0,0),","function drive(dt,th0){const c=car,U=c.tun||UP0,th=ignStep(c,dt,th0)?th0:(c.s>.5?Math.min(th0,0):0),")   # v26.1: engine off -> the brake only slows a rolling car; it can no longer select reverse and drive backwards
open(p,'w',encoding='utf8').write(s);print('ok')
