p='/home/claude/v261/game.js';s=open(p,encoding='utf8').read()
def rep(a,b,cnt=1):
    global s
    assert s.count(a)==cnt,(s.count(a),a[:90]);s=s.replace(a,b)
# ---- gate: noise floor = minimum level over the last 2 s (speech has pauses, room noise does not): works even if you start talking the moment you press the button
rep("rawStream=null,enabled=true,master=1,","rawStream=null,lv=[],enabled=true,master=1,")
rep("  if(calib>0){calib--;nf=nf*.7+lvl*.3}                                         // first 0.5 s: learn the room noise\n  else if(mode==='ptt')open=pttDown;",
    "  lv.push(lvl);if(lv.length>80)lv.shift();let mn=1;for(const x of lv)if(x<mn)mn=x;nf=Math.max(.0015,mn);   // floor = quietest moment of the last 2 s\n  if(calib>0){calib--}                                                          // first 0.5 s: collect samples, gate stays closed\n  else if(mode==='ptt')open=pttDown;")
rep("if(lvl>thr){gateHold=now+k[2];open=true}else open=now<gateHold;if(!open)nf=nf*.97+lvl*.03}","if(lvl>thr){gateHold=now+k[2];open=true}else open=now<gateHold}")
rep("gateOpen=false;gateHold=0;nf=.006;calib=20;","gateOpen=false;gateHold=0;nf=.006;lv=[];calib=20;")
# ---- panel: rebuild only when its structure changes (re-drawing it every 100 ms broke sliders and taps); update the speaking dots in place
rep(" function panel(){if(!ui||ui.pan.style.display==='none')return;const rows=[];","""function panel(force){if(!ui||ui.pan.style.display==='none')return;
  const sg=[enabled,micOn,mode,secure,peers.size,[...peers.values()].map(v=>v.id+':'+v.name+':'+prefOf(v.name).m).join(',')].join('|');
  if(!force&&sg===ui.psig){for(const v of peers.values()){const d=ui.pan.querySelector('[data-dot="'+v.id+'"]');if(d)d.style.background=v.speaking?'#2ee66b':'#555'}return}
  if(ui.pan.contains(document.activeElement)&&document.activeElement.type==='range'&&sg!==ui.psig&&ui.psig)return;   // never rebuild under a finger that is dragging a slider
  ui.psig=sg;const rows=[];""")
rep("rows.push('<div style=\"display:flex;align-items:center;gap:6px;margin:6px 0\"><span style=\"width:10px;height:10px;border-radius:50%;background:'","rows.push('<div style=\"display:flex;align-items:center;gap:6px;margin:6px 0\"><span data-dot=\"'+v.id+'\" style=\"width:10px;height:10px;border-radius:50%;background:'")
rep("ui.pan.style.display=ui.pan.style.display==='none'?'block':'none';panel()});","ui.pan.style.display=ui.pan.style.display==='none'?'block':'none';panel(true)});")
rep("if(ui.pan.style.display!=='none'&&(now|0)%4===0)panel()}}","if(ui.pan.style.display!=='none')panel()}}")
open(p,'w',encoding='utf8').write(s);print('ok')
