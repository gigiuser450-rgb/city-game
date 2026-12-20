# voice chat: server side (signalling relay for WebRTC, ICE server list, presence flags)
p='/home/claude/v261/server.js';s=open(p,encoding='utf8').read()
def rep(a,b):
    global s
    assert s.count(a)==1,(s.count(a),a[:80]);s=s.replace(a,b)
rep("// Broken street objects","""// ---- Voice chat (WebRTC). Audio NEVER goes through this server: it only relays the small signalling messages (offer / answer / ICE candidates) between two players,
// and tells each player which STUN / TURN servers to use. STUN_URLS defaults to Google's free public STUN. TURN is optional (needed when two players are behind
// strict NATs / some mobile carriers): set TURN_URLS plus either TURN_SECRET (coturn "static-auth-secret": short-lived credentials are generated per player)
// or TURN_USER + TURN_PASS.
const STUN=(process.env.STUN_URLS||'stun:stun.l.google.com:19302,stun:stun1.l.google.com:19302').split(',').map(x=>x.trim()).filter(Boolean);
const TURN_URLS=(process.env.TURN_URLS||'').split(',').map(x=>x.trim()).filter(Boolean),TURN_SECRET=process.env.TURN_SECRET||'',TURN_USER=process.env.TURN_USER||'',TURN_PASS=process.env.TURN_PASS||'';
function iceFor(id){const l=[{urls:STUN}];if(TURN_URLS.length){if(TURN_SECRET){const u=(Math.floor(Date.now()/1000)+6*3600)+':'+id;l.push({urls:TURN_URLS,username:u,credential:crypto.createHmac('sha1',TURN_SECRET).update(u).digest('base64')})}else if(TURN_USER)l.push({urls:TURN_URLS,username:TURN_USER,credential:TURN_PASS})}return l}
const VK=new Set(['o','a','c','x']);
// Broken street objects""")
rep(" if(m.t==='ping'){"," if(m.t==='v'){const t1=Date.now();if(t1-(peer.v0||0)>1000){peer.v0=t1;peer.vc=0}if(++peer.vc>150)return;      // voice signalling relay\n  const to=typeof m.to==='string'&&/^p\\d+$/.test(m.to)?peers.get(m.to):null;if(!to||to===peer||to.dead||!VK.has(m.k))return;const d=JSON.stringify(m.d===undefined?null:m.d);if(d.length>8000)return;\n  send(to.socket,'{\"t\":\"v\",\"from\":\"'+peer.id+'\",\"k\":\"'+m.k+'\",\"d\":'+d+'}');return}\n if(m.t==='ping'){")
rep("const np={n:peer.n,st:peer.st,x:num(d.x),z:num(d.z),h:num(d.h),c,s:num(d.s)};","const np={n:peer.n,st:peer.st,x:num(d.x),z:num(d.z),h:num(d.h),c,s:num(d.s),vo:d.vo===1?1:0,mk:d.mk===1?1:0};")
rep("send(socket,fullMsg(id));\n","send(socket,fullMsg(id));send(socket,JSON.stringify({t:'i',ice:iceFor(id)}));\n")
# larger frames: an SDP offer can be a few KB
rep("if(len>4096||!masked)","if(len>12000||!masked)")
rep("if(peer.buf.length>16384)","if(peer.buf.length>40000)")
rep("//   {t:'ping',n}","//     {t:'v',to,k:'o'|'a'|'c'|'x',d}          voice chat signalling (offer / answer / ICE candidate / bye), relayed to player `to` as {t:'v',from,k,d}\n//     presence also carries vo (voice chat on) and mk (microphone live)\n//   {t:'i',ice:[...]}                       sent once after joining: the STUN / TURN servers for WebRTC\n//   {t:'ping',n}")
open(p,'w',encoding='utf8').write(s);print('server ok')
