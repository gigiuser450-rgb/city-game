// Zero-dependency game server (v25): serves the game files + a WebSocket relay for online play.
// Run:  node server.js   (PORT env var is respected)
//
// v25 multiplayer protocol
//   client -> server
//     {t:'h', k:<token>}                      hello: stable per-page identity (lets a reconnect take over its old session)
//     {t:'p', d:{n,st,x,z,h,s, c:<carId|null>, pk?:{c,x,z,h}}}
//                                             presence. c = id of the car being driven (null = on foot).
//                                             pk = final parked position of the car just left.
//     n / st (name, look) are sent only when they change. A player who stops sending presence (standing still, menu, background tab)
//     simply keeps character, car, pose and ownership as they were: only the connection itself decides who is gone.
//     {t:'b',k:<objectId>,x,z}                an object was broken at that impact velocity (broadcast to the others, remembered, repaired after 5 min)
//     {t:'v',to,k:'o'|'a'|'c'|'x',d}          voice chat signalling (offer / answer / ICE candidate / bye), relayed to player `to` as {t:'v',from,k,d}
//     presence also carries vo (voice chat on) and mk (microphone live)
//   {t:'i',ice:[...]}                       sent once after joining: the STUN / TURN servers for WebRTC
//   {t:'ping',n}  ->  {t:'pong',n}   application-level probe used by clients to detect a dead connection quickly
//   server -> client   (a player never receives its own presence back)
//     {t:'s', you:<id>, peers:[{id,p}], cars:[{c,o,x,z,h,v,m}]}   FULL state: on join, right after joining, and every 10 s as a safety resync
//     {t:'u', p:[[id,{changed fields}]], r:[removedIds], c:[changed cars]}   DELTA: only what changed since the last broadcast
//     {t:'d', c:<carId>, o:<ownerId>}         car claim denied (already driven by someone else)
//     {t:'b',k,x,z} / {t:'r',k:[ids]}         an object was broken by someone else / objects were repaired;  's' also carries b:[[id,x,z]] (all broken objects)
//     {t:'k'}                                 this session was replaced by a newer one with the same token
// The server is the single authority for car ownership and for where parked cars were left.
const http=require('http'),fs=require('fs'),path=require('path'),crypto=require('crypto');
const PORT=process.env.PORT||3000,DIR=__dirname;
const FILES={'index.html':'text/html; charset=utf-8','game.js':'text/javascript; charset=utf-8','engine-sound.js':'text/javascript; charset=utf-8','hilux-model.js':'text/javascript; charset=utf-8'};
const VENDOR={'/vendor/three.min.js':['node_modules','three','build','three.min.js'],'/vendor/GLTFLoader.js':['node_modules','three','examples','js','loaders','GLTFLoader.js']};
// index.html / game.js must never be served stale: the client and server share a protocol and are deployed together.
const NOCACHE={'index.html':1,'game.js':1};
const server=http.createServer((req,res)=>{let u=(req.url||'/').split('?')[0];try{u=decodeURIComponent(u)}catch(e){}if(u==='/')u='/index.html';const f=u.slice(1);
 if(u==='/favicon.ico'){res.writeHead(204);res.end();return}
 if(VENDOR[u]){const parts=VENDOR[u];fs.readFile(path.join(DIR,...parts),(e,d)=>{if(e){res.writeHead(404);res.end('missing vendor file');return}res.writeHead(200,{'Content-Type':'text/javascript; charset=utf-8','Cache-Control':'public, max-age=86400'});res.end(d)});return}
 if(!Object.prototype.hasOwnProperty.call(FILES,f)){res.writeHead(404);res.end('not found');return}
 fs.readFile(path.join(DIR,f),(e,d)=>{if(e){res.writeHead(404);res.end('missing');return}res.writeHead(200,{'Content-Type':FILES[f],'Cache-Control':NOCACHE[f]?'no-cache':'public, max-age=300'});res.end(d)})});

const num0=(v,d)=>{const n=+v;return n>0?n:d};
// Liveness is decided ONLY by the real WebSocket connection (ping/pong), never by movement or by the game's draw loop:
//   a ping frame is sent every PING_MS; any inbound data (the browser answers pings by itself, even for a background tab) counts as alive;
//   no data for DEAD_MS => the socket is destroyed. A connection that ends WITHOUT a close frame keeps the player + car for GRACE_MS
//   so a quick reconnect (same key) takes everything over seamlessly; after that the car is released (pose kept) and the player removed.
//   A clean close (close frame, e.g. the player left) is cleaned up immediately.
const PING_MS=num0(process.env.PING_MS,5000),DEAD_MS=num0(process.env.DEAD_MS,20000),GRACE_MS=num0(process.env.GRACE_MS,5000);
// ---- Voice chat (WebRTC). Audio NEVER goes through this server: it only relays the small signalling messages (offer / answer / ICE candidates) between two players,
// and tells each player which STUN / TURN servers to use. STUN_URLS defaults to Google's free public STUN. TURN is optional (needed when two players are behind
// strict NATs / some mobile carriers): set TURN_URLS plus either TURN_SECRET (coturn "static-auth-secret": short-lived credentials are generated per player)
// or TURN_USER + TURN_PASS.
const STUN=(process.env.STUN_URLS||'stun:stun.l.google.com:19302,stun:stun1.l.google.com:19302').split(',').map(x=>x.trim()).filter(Boolean);
const TURN_URLS=(process.env.TURN_URLS||'').split(',').map(x=>x.trim()).filter(Boolean),TURN_SECRET=process.env.TURN_SECRET||'',TURN_USER=process.env.TURN_USER||'',TURN_PASS=process.env.TURN_PASS||'';
function iceFor(id){const l=[{urls:STUN}];if(TURN_URLS.length){if(TURN_SECRET){const u=(Math.floor(Date.now()/1000)+6*3600)+':'+id;l.push({urls:TURN_URLS,username:u,credential:crypto.createHmac('sha1',TURN_SECRET).update(u).digest('base64')})}else if(TURN_USER)l.push({urls:TURN_URLS,username:TURN_USER,credential:TURN_PASS})}return l}
const VK=new Set(['o','a','c','x']);
// Broken street objects (lamps, signs, bins...): id -> {x,z impact velocity, t}. Told to new players, repaired after REPAIR_MS so the city never ends up destroyed.
const REPAIR_MS=num0(process.env.REPAIR_MS,300000),BRK_RE=/^[a-z]{1,2}\d{1,4}$/,broken=new Map(),clampv=v=>Math.max(-40,Math.min(40,num(v)));
const MAX_PLAYERS=64,MAX_CARS=64,FULL_RESYNC_MS=10000,peers=new Map(),cars=new Map(),sentP=new Map(),sentC=new Map();let nid=1,dirty=false,lastFull=0;
const ID_RE=/^[a-z][a-z0-9_]{0,15}$/,KEY_RE=/^[a-z0-9]{8,48}$/;

// ---- WebSocket framing (RFC 6455, text frames only) ----
function sendRaw(s,op,data){if(s.destroyed||!s.writable)return;const n=data.length;let h;
 if(n<126)h=Buffer.from([128|op,n]);else if(n<65536){h=Buffer.alloc(4);h[0]=128|op;h[1]=126;h.writeUInt16BE(n,2)}else{h=Buffer.alloc(10);h[0]=128|op;h[1]=127;h.writeBigUInt64BE(BigInt(n),2)}
 s.write(Buffer.concat([h,data]))}
const send=(s,str)=>sendRaw(s,1,Buffer.from(str));
function parse(peer){const b=peer.buf;if(b.length<2)return null;const op=b[0]&15,masked=b[1]&128;let len=b[1]&127,off=2;
 if(len===126){if(b.length<4)return null;len=b.readUInt16BE(2);off=4}else if(len===127){peer.socket.destroy();return null}
 if(len>12000||!masked){peer.socket.destroy();return null}if(b.length<off+4+len)return null;
 const m=b.slice(off,off+4),data=Buffer.alloc(len);for(let i=0;i<len;i++)data[i]=b[off+4+i]^m[i&3];peer.buf=b.slice(off+4+len);return{op,data}}
const num=v=>typeof v==='number'&&isFinite(v)&&Math.abs(v)<1e5?Math.round(v*100)/100:0;

// ---- car registry: id -> pose and version, plus optional driver owner (o) and tow reservation (t) ----
// Release: the car stays where it was left (pose is kept) and every client is told (v changes) so they all see the same parked car.
function towRelease(peer,pose){const id=peer.tow;peer.tow=null;if(!id)return;const k=cars.get(id);if(!k||k.t!==peer.id)return;
 if(pose&&pose.c===id&&[pose.x,pose.z,pose.h].every(v=>typeof v==='number'&&isFinite(v)&&Math.abs(v)<1e5)){k.x=num(pose.x);k.z=num(pose.z);k.h=num(pose.h)}
 k.t=null;k.v++;k.m=peer.id;dirty=true}
function carRelease(peer,pk){towRelease(peer);const id=peer.car;peer.car=null;if(!id)return;const k=cars.get(id);if(!k||k.o!==peer.id)return;
 k.o=null;if(pk&&pk.c===id){k.x=num(pk.x);k.z=num(pk.z);k.h=num(pk.h)}k.v++;k.m=peer.id;dirty=true}
// Claim: succeeds if the car is free, already ours, or its owner is gone/inactive; loaded cars remain reserved.
function carClaim(peer,id,d){let k=cars.get(id);
 if(!k){if(cars.size>=MAX_CARS)return null;k={o:null,x:0,z:0,h:0,v:0,m:null};cars.set(id,k)}
 if(k.t&&k.t!==peer.id)return k.t;
 if(k.o&&k.o!==peer.id){const ow=peers.get(k.o);if(ow&&ow.p)return k.o;k.o=null}
 k.o=peer.id;peer.car=id;k.x=num(d.x);k.z=num(d.z);k.h=num(d.h);dirty=true;return true}

function onMsg(peer,txt){const now=Date.now();let m;try{m=JSON.parse(txt)}catch(e){return}if(!m||typeof m!=='object')return;
 if(m.t==='h'){hello(peer,m.k);return}
 if(m.t==='b'){const t0=Date.now();if(t0-(peer.b0||0)>1000){peer.b0=t0;peer.bc=0}if(++peer.bc>10)return;const k=m.k;
  if(typeof k==='string'&&BRK_RE.test(k)&&!broken.has(k)&&broken.size<600){const x=clampv(m.x),z=clampv(m.z);broken.set(k,{x,z,t:t0});const msg=JSON.stringify({t:'b',k,x,z});for(const p of peers.values())if(p!==peer&&!p.dead)send(p.socket,msg)}return}
 if(m.t==='v'){const t1=Date.now();if(t1-(peer.v0||0)>1000){peer.v0=t1;peer.vc=0}if(++peer.vc>150)return;      // voice signalling relay
  const to=typeof m.to==='string'&&/^p\d+$/.test(m.to)?peers.get(m.to):null;if(!to||to===peer||to.dead||!VK.has(m.k))return;const d=JSON.stringify(m.d===undefined?null:m.d);if(d.length>8000)return;
  send(to.socket,'{"t":"v","from":"'+peer.id+'","k":"'+m.k+'","d":'+d+'}');return}
 if(m.t==='ping'){if(typeof m.n==='number')send(peer.socket,JSON.stringify({t:'pong',n:m.n}));return}
 if(m.t!=='p'||!m.d||typeof m.d!=='object')return;
 if(now-peer.last<40)return;peer.last=now;const d=m.d;
 let c=typeof d.c==='string'&&ID_RE.test(d.c)?d.c:null;
 if(peer.tow&&d.tu&&typeof d.tu==='object'&&d.tu.c===peer.tow)towRelease(peer,d.tu);
 if(peer.car&&c!==peer.car)carRelease(peer,d.pk&&typeof d.pk==='object'?d.pk:null);
 if(c&&peer.car!==c){const r=carClaim(peer,c,d);if(r!==true){send(peer.socket,JSON.stringify({t:'d',c,o:typeof r==='string'?r:null}));c=null}}
 else if(c){const k=cars.get(c);if(k){k.x=num(d.x);k.z=num(d.z);k.h=num(d.h)}}
 let tw=null;
 if(c&&d.tw&&typeof d.tw==='object'&&typeof d.tw.c==='string'&&ID_RE.test(d.tw.c)&&d.tw.c!==c&&[d.tw.x,d.tw.z,d.tw.h].every(v=>typeof v==='number'&&isFinite(v)&&Math.abs(v)<1e5)){
  const id=d.tw.c;let k=cars.get(id);if(!k&&cars.size<MAX_CARS){k={o:null,x:0,z:0,h:0,v:0,m:null,t:null};cars.set(id,k)}
  if(k&&(!k.o||k.o===peer.id)&&(!k.t||k.t===peer.id)){if(peer.tow&&peer.tow!==id)towRelease(peer);k.t=peer.id;peer.tow=id;k.x=num(d.tw.x);k.z=num(d.tw.z);k.h=num(d.tw.h);k.m=peer.id;tw={c:id,x:k.x,z:k.z,h:k.h};dirty=true}
  else send(peer.socket,JSON.stringify({t:'td',c:id}));
 }
 if(peer.tow&&(!tw||tw.c!==peer.tow))towRelease(peer);
 if(d.n!==undefined)peer.n=String(d.n||'Player').replace(/[<>&"]/g,'').slice(0,14);
 if(d.st!==undefined)peer.st=String(d.st||'thobe').replace(/[^a-z]/g,'').slice(0,10);
 const np={n:peer.n,st:peer.st,x:num(d.x),z:num(d.z),h:num(d.h),c,s:num(d.s),vo:d.vo===1?1:0,mk:d.mk===1?1:0,tw};
 if(!peer.p||JSON.stringify(peer.p)!==JSON.stringify(np)){peer.p=np;dirty=true}}   // an identical presence changes nothing

// A reconnecting client (same page, new socket) presents the same token: its old session is replaced and its car ownership is handed over.
function hello(peer,k){if(typeof k!=='string'||!KEY_RE.test(k)||peer.k)return;peer.k=k;
 for(const o of [...peers.values()]){if(o===peer||o.k!==k)continue;
  if(o.car){const c=cars.get(o.car);if(c&&c.o===o.id){c.o=peer.id;peer.car=o.car;o.car=null}}
  if(o.tow)towRelease(o);if(!peer.p&&o.p)peer.p=o.p;peer.n=o.n;peer.st=o.st;
  peers.delete(o.id);dirty=true;if(!o.dead){send(o.socket,JSON.stringify({t:'k'}));try{o.socket.end()}catch(e){}setTimeout(()=>{try{o.socket.destroy()}catch(e){}},500)}}}

const carObj=(c,k)=>({c,o:k.o,x:k.x,z:k.z,h:k.h,v:k.v,m:k.m});
const snapFor=id=>{const o=[];for(const p of peers.values())if(p.p&&p.id!==id)o.push({id:p.id,p:p.p});return o};
const carSnap=()=>{const o=[];for(const[c,k]of cars)o.push(carObj(c,k));return o};
const fullMsg=id=>JSON.stringify({t:'s',you:id,peers:snapFor(id),cars:carSnap(),b:[...broken].map(([k,v])=>[k,v.x,v.z])});
// Removes players whose connection really ended (grace period over): the car is released and keeps its last pose.
function sweep(){const now=Date.now();
 const rep=[];for(const[k,v]of broken)if(now-v.t>=REPAIR_MS){broken.delete(k);rep.push(k)}
 if(rep.length){const msg=JSON.stringify({t:'r',k:rep});for(const p of peers.values())if(!p.dead)send(p.socket,msg)}
 for(const p of [...peers.values()])if(p.dead&&now-p.dead>=GRACE_MS){carRelease(p,null);peers.delete(p.id);dirty=true}}
function diffObj(a,b){let d=null;for(const k in b)if(a[k]!==b[k]){(d=d||{})[k]=b[k]}return d}
// One broadcast tick (every 100 ms): compute what changed since the previous tick and send each client only that.
function tick(){sweep();const now=Date.now(),resync=now-lastFull>FULL_RESYNC_MS,need=resync||[...peers.values()].some(p=>p.needFull);
 if(!dirty&&!need)return;dirty=false;
 const up=[],rm=[],cu=[],cur=new Map();
 for(const p of peers.values())if(p.p){cur.set(p.id,p.p);const prev=sentP.get(p.id);if(!prev)up.push([p.id,p.p]);else{const d=diffObj(prev,p.p);if(d)up.push([p.id,d])}}
 for(const id of sentP.keys())if(!cur.has(id))rm.push(id);
 for(const[c,k]of cars){const o=carObj(c,k),j=JSON.stringify(o);if(sentC.get(c)!==j){sentC.set(c,j);cu.push(o)}}
 sentP.clear();for(const[id,p]of cur)sentP.set(id,p);
 if(resync)lastFull=now;
 for(const p of peers.values()){
  if(resync||p.needFull){p.needFull=false;send(p.socket,fullMsg(p.id));continue}
  const u=up.filter(e=>e[0]!==p.id);if(!u.length&&!rm.length&&!cu.length)continue;
  send(p.socket,JSON.stringify({t:'u',p:u,r:rm,c:cu}))}}

server.on('upgrade',(req,socket)=>{const key=req.headers['sec-websocket-key'];if(!key||String(req.headers.upgrade).toLowerCase()!=='websocket'){socket.destroy();return}
 if([...peers.values()].filter(p=>!p.dead).length>=MAX_PLAYERS){socket.write('HTTP/1.1 503 Service Unavailable\r\n\r\n');socket.destroy();return}
 const acc=crypto.createHash('sha1').update(key+'258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');
 socket.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: '+acc+'\r\n\r\n');
 const id='p'+(nid++),peer={id,socket,p:null,pt:0,car:null,tow:null,k:null,n:'Player',st:'thobe',needFull:true,buf:Buffer.alloc(0),last:0,seen:Date.now()};peers.set(id,peer);
 send(socket,fullMsg(id));send(socket,JSON.stringify({t:'i',ice:iceFor(id)}));
 socket.on('data',d=>{peer.seen=Date.now();peer.buf=Buffer.concat([peer.buf,d]);if(peer.buf.length>40000){socket.destroy();return}let f;while((f=parse(peer))){if(f.op===8){peer.graceful=true;socket.end();return}if(f.op===9){sendRaw(socket,10,f.data);continue}if(f.op===1)onMsg(peer,f.data.toString('utf8'))}});
 const drop=()=>{if(peers.get(id)!==peer||peer.dead)return;
  if(peer.graceful){carRelease(peer,null);peers.delete(id);dirty=true}   // clean leave: free the car now
  else peer.dead=Date.now()};                                            // lost connection: keep everything for GRACE_MS (quick reconnect = seamless)
 socket.on('close',drop);socket.on('error',drop);socket.on('end',drop)});
setInterval(tick,100);
setInterval(()=>{const now=Date.now();for(const p of peers.values()){if(p.dead)continue;if(now-p.seen>DEAD_MS){try{p.socket.destroy()}catch(e){}}else sendRaw(p.socket,9,Buffer.alloc(0))}},PING_MS);
if(require.main===module)server.listen(PORT,()=>console.log('Game server running on port '+PORT));
module.exports={server,peers,cars};
