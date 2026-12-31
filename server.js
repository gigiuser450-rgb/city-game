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
const FILES={'privacy.html':'text/html; charset=utf-8','terms.html':'text/html; charset=utf-8','index.html':'text/html; charset=utf-8','game.js':'text/javascript; charset=utf-8','engine-sound.js':'text/javascript; charset=utf-8','hilux-model.js':'text/javascript; charset=utf-8','character-model.glb':'model/gltf-binary','scene.gltf':'model/gltf+json','scene.bin':'application/octet-stream','CustomMaterial.003_baseColor.png':'image/png','CustomMaterial.003_metallicRoughness.png':'image/png','CustomMaterial.003_normal.png':'image/png','Plate.Bk.002_baseColor.png':'image/png','Mat.1_3.001_baseColor.png':'image/png','Mat.3_1.002_baseColor.png':'image/png'};
// index.html / game.js must never be served stale: the client and server share a protocol and are deployed together.
const NOCACHE={'index.html':1,'game.js':1};
const server=http.createServer((req,res)=>{let u=(req.url||'/').split('?')[0];try{u=decodeURIComponent(u)}catch(e){}u=u.replace(/\/+$/,'')||'/';if(u==='/')u='/index.html';if(u==='/privacy')u='/privacy.html';if(u==='/terms')u='/terms.html';
 if(u==='/rtc-config'){const iceServers=[{urls:['stun:stun.l.google.com:19302']}],urls=String(process.env.TURN_URLS||'').split(',').map(x=>x.trim()).filter(x=>/^turns?:/i.test(x)),secret=process.env.TURN_SECRET;
  if(urls.length&&secret){const username=(Math.floor(Date.now()/1000)+3600)+':'+crypto.randomBytes(6).toString('hex');const credential=crypto.createHmac('sha1',secret).update(username).digest('base64');iceServers.push({urls,username,credential})}
  res.writeHead(200,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify({iceServers}));return}
 const f=u.slice(1);
 if(!Object.prototype.hasOwnProperty.call(FILES,f)){res.writeHead(404);res.end('not found');return}
 fs.readFile(path.join(DIR,f),(e,d)=>{if(e){res.writeHead(404);res.end('missing');return}res.writeHead(200,{'Content-Type':FILES[f],'Cache-Control':NOCACHE[f]?'no-cache':'public, max-age=300'});res.end(d)})});

const num0=(v,d)=>{const n=+v;return n>0?n:d};
// Liveness is decided ONLY by the real WebSocket connection (ping/pong), never by movement or by the game's draw loop:
//   a ping frame is sent every PING_MS; any inbound data (the browser answers pings by itself, even for a background tab) counts as alive;
//   no data for DEAD_MS => the socket is destroyed. A connection that ends WITHOUT a close frame keeps the player + car for GRACE_MS
//   so a quick reconnect (same key) takes everything over seamlessly; after that the car is released (pose kept) and the player removed.
//   A clean close (close frame, e.g. the player left) is cleaned up immediately.
const PING_MS=num0(process.env.PING_MS,5000),DEAD_MS=num0(process.env.DEAD_MS,20000),GRACE_MS=num0(process.env.GRACE_MS,5000);
// Broken street objects (lamps, signs, bins...): id -> {x,z impact velocity, t}. Told to new players, repaired after REPAIR_MS so the city never ends up destroyed.
const REPAIR_MS=num0(process.env.REPAIR_MS,300000),BRK_RE=/^[a-z]{1,2}\d{1,4}$/,broken=new Map(),clampv=v=>Math.max(-40,Math.min(40,num(v)));
const MAX_PLAYERS=64,MAX_CARS=64,FULL_RESYNC_MS=10000,peers=new Map(),cars=new Map(),sentP=new Map(),sentC=new Map();let nid=1,dirty=false,lastFull=0;
const ID_RE=/^[a-z][a-z0-9_]{0,15}$/,KEY_RE=/^[a-z0-9]{8,48}$/,UID_RE=/^[a-f0-9-]{32,36}$/i;
// Name moderation: normalize aggressively before checking, so spacing/symbol/diacritic tricks do not bypass phrases.
const BAD_NAME_PHRASES=[
 'قحبة','شرموط','شرموطة','منيوك','كس','زب','طيز',
 'ابن القحبة','ابن الشرموطة','ولد القحبة','ولد الشرموطة','يا قحبة','يا شرموط','يا شرموطة',
 'يلعن امك','يلعن ابوك','لعن امك','لعن ابوك','امك شرموطة','ابوك شرموط','اخت امك','اخت ابوك',
 'كلب','يا كلب','ابن الكلب','ولد الكلب','حيوان','يا حيوان','يا حمار','حمار','بغل','خنزير',
 'وسخ','قذر','حقير','نجس','تافه','غبي','متخلف','منحط'
];
function normalizePlayerName(value){
 let s=String(value||'').normalize('NFKC').toLowerCase()
  .replace(/[\\u064B-\\u065F\\u0670\\u0640]/g,'')
  .replace(/[أإآٱ]/g,'ا').replace(/ة/g,'ه').replace(/ى/g,'ي')
  .replace(/[٠-٩]/g,d=>String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
  .replace(/[۰-۹]/g,d=>String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)));
 // Remove spaces, punctuation, symbols and invisible formatting characters.
 s=s.replace(/[\\s\\p{P}\\p{S}\\p{Cf}]+/gu,'');
 // Collapse repeated characters (e.g. كــــلــــب / ككككللللب).
 s=s.replace(/(.)\\1+/gu,'$1');
 return s.slice(0,80);
}
const BAD_NAME_NORMALIZED=BAD_NAME_PHRASES.map(normalizePlayerName).filter(Boolean);
function validPlayerName(value){
 const raw=String(value||'').normalize('NFKC').replace(/[\\u064B-\\u065F\\u0670\\u0640]/g,'').trim().slice(0,20);
 if(!raw)return false;
 if(/https?:[/][/]|www[.]|@|(?:[a-z0-9-]+[.])+(?:com|net|org|me|gg|io|sa|co)(?:\\b|[/])/i.test(raw))return false;
 if(raw.replace(/[^0-9٠-٩۰-۹]/g,'').length>=8)return false;
 const compact=normalizePlayerName(raw);
 return !BAD_NAME_NORMALIZED.some(term=>compact.includes(term));
}

// ---- WebSocket framing (RFC 6455, text frames only) ----
function sendRaw(s,op,data){if(s.destroyed||!s.writable)return;const n=data.length;let h;
 if(n<126)h=Buffer.from([128|op,n]);else if(n<65536){h=Buffer.alloc(4);h[0]=128|op;h[1]=126;h.writeUInt16BE(n,2)}else{h=Buffer.alloc(10);h[0]=128|op;h[1]=127;h.writeBigUInt64BE(BigInt(n),2)}
 s.write(Buffer.concat([h,data]))}
const send=(s,str)=>sendRaw(s,1,Buffer.from(str));
function parse(peer){const b=peer.buf;if(b.length<2)return null;const op=b[0]&15,masked=b[1]&128;let len=b[1]&127,off=2;
 if(len===126){if(b.length<4)return null;len=b.readUInt16BE(2);off=4}else if(len===127){peer.socket.destroy();return null}
 if(len>4096||!masked){peer.socket.destroy();return null}if(b.length<off+4+len)return null;
 const m=b.slice(off,off+4),data=Buffer.alloc(len);for(let i=0;i<len;i++)data[i]=b[off+4+i]^m[i&3];peer.buf=b.slice(off+4+len);return{op,data}}
const num=v=>typeof v==='number'&&isFinite(v)&&Math.abs(v)<1e5?Math.round(v*100)/100:0;

// ---- car registry: id -> {o:ownerPeerId|null, x,z,h (last known / parked pose), v:version (bumped on every release), m:peerId that last changed it} ----
// Release: the car stays where it was left (pose is kept) and every client is told (v changes) so they all see the same parked car.
function carRelease(peer,pk){const id=peer.car;peer.car=null;if(!id)return;const k=cars.get(id);if(!k||k.o!==peer.id)return;
 k.o=null;if(pk&&pk.c===id){k.x=num(pk.x);k.z=num(pk.z);k.h=num(pk.h)}k.v++;k.m=peer.id;dirty=true}
// Claim: succeeds if the car is free, already ours, or its owner is gone/inactive (presence expired).
function carClaim(peer,id,d){let k=cars.get(id);
 if(!k){if(cars.size>=MAX_CARS)return null;k={o:null,x:0,z:0,h:0,v:0,m:null};cars.set(id,k)}
 if(k.o&&k.o!==peer.id){const ow=peers.get(k.o);if(ow&&ow.p)return k.o;k.o=null}
 k.o=peer.id;peer.car=id;k.x=num(d.x);k.z=num(d.z);k.h=num(d.h);dirty=true;return true}

function onMsg(peer,txt){const now=Date.now();let m;try{m=JSON.parse(txt)}catch(e){return}if(!m||typeof m!=='object')return;
 if(m.t==='h'){hello(peer,m.k,m.uid);return}
 if(m.t==='b'){const t0=Date.now();if(t0-(peer.b0||0)>1000){peer.b0=t0;peer.bc=0}if(++peer.bc>10)return;const k=m.k;
  if(typeof k==='string'&&BRK_RE.test(k)&&!broken.has(k)&&broken.size<600){const x=clampv(m.x),z=clampv(m.z);broken.set(k,{x,z,t:t0});const msg=JSON.stringify({t:'b',k,x,z});for(const p of peers.values())if(p!==peer&&!p.dead)send(p.socket,msg)}return}
 if(m.t==='ping'){if(typeof m.n==='number')send(peer.socket,JSON.stringify({t:'pong',n:m.n}));return}
 if(m.t==='v'){const to=typeof m.to==='string'?m.to:'',k=m.k;if(!ID_RE.test(to)||!['o','a','c','x'].includes(k)||now-(peer.v0||0)<12)return;peer.v0=now;const dest=peers.get(to);if(!dest||dest.dead)return;let d=m.d;if(k==='x')d=null;else{if(!d||typeof d!=='object'||JSON.stringify(d).length>3500)return}send(dest.socket,JSON.stringify({t:'v',from:peer.id,k,d}));return}
 if(m.t!=='p'||!m.d||typeof m.d!=='object')return;
 if(now-peer.last<40)return;peer.last=now;const d=m.d;
 let c=typeof d.c==='string'&&ID_RE.test(d.c)?d.c:null;
 if(peer.car&&c!==peer.car)carRelease(peer,d.pk&&typeof d.pk==='object'?d.pk:null);
 if(c&&peer.car!==c){const r=carClaim(peer,c,d);if(r!==true){send(peer.socket,JSON.stringify({t:'d',c,o:typeof r==='string'?r:null}));c=null}}
 else if(c){const k=cars.get(c);if(k){k.x=num(d.x);k.z=num(d.z);k.h=num(d.h)}}
 if(d.n!==undefined){const candidate=normalizePlayerName(d.n);peer.n=validPlayerName(candidate)?candidate:'لاعب'}
 if(d.st!==undefined)peer.st=String(d.st||'thobe').replace(/[^a-z]/g,'').slice(0,10);
 const av=d.av&&typeof d.av==='object'?{height:Math.max(.85,Math.min(1.15,Number(d.av.height)||1)),skin:/^#[0-9a-f]{6}$/i.test(d.av.skin)?d.av.skin:'#d9a47a',clothes:/^#[0-9a-f]{6}$/i.test(d.av.clothes)?d.av.clothes:'#3976a8',hair:/^#[0-9a-f]{6}$/i.test(d.av.hair)?d.av.hair:'#21170f',hairStyle:['short','long','none'].includes(d.av.hairStyle)?d.av.hairStyle:'short'}:null;const np={uid:peer.uid||'',n:peer.n,st:peer.st,av,x:num(d.x),z:num(d.z),h:num(d.h),c,s:num(d.s),vo:d.vo===1?1:0,mk:d.mk===1?1:0,en:d.en===true,rpm:Math.max(0,Math.min(8000,num(d.rpm))),th:Math.max(0,Math.min(1,num(d.th)))};
 if(!peer.p||JSON.stringify(peer.p)!==JSON.stringify(np)){peer.p=np;dirty=true}}   // an identical presence changes nothing

// A reconnecting client (same page, new socket) presents the same token: its old session is replaced and its car ownership is handed over.
function hello(peer,k,uid){if(typeof k!=='string'||!KEY_RE.test(k)||peer.k)return;peer.k=k;peer.uid=typeof uid==='string'&&UID_RE.test(uid)?uid.toLowerCase():'';
 for(const o of [...peers.values()]){if(o===peer||o.k!==k)continue;
  if(o.car){const c=cars.get(o.car);if(c&&c.o===o.id){c.o=peer.id;peer.car=o.car;o.car=null}}
  if(!peer.p&&o.p)peer.p=o.p;peer.n=o.n;peer.st=o.st;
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
 const id='p'+(nid++),peer={id,socket,p:null,pt:0,car:null,k:null,uid:'',n:'Player',st:'thobe',needFull:true,buf:Buffer.alloc(0),last:0,seen:Date.now()};peers.set(id,peer);
 send(socket,fullMsg(id));
 socket.on('data',d=>{peer.seen=Date.now();peer.buf=Buffer.concat([peer.buf,d]);if(peer.buf.length>16384){socket.destroy();return}let f;while((f=parse(peer))){if(f.op===8){peer.graceful=true;socket.end();return}if(f.op===9){sendRaw(socket,10,f.data);continue}if(f.op===1)onMsg(peer,f.data.toString('utf8'))}});
 const drop=()=>{if(peers.get(id)!==peer||peer.dead)return;
  if(peer.graceful){carRelease(peer,null);peers.delete(id);dirty=true}   // clean leave: free the car now
  else peer.dead=Date.now()};                                            // lost connection: keep everything for GRACE_MS (quick reconnect = seamless)
 socket.on('close',drop);socket.on('error',drop);socket.on('end',drop)});
setInterval(tick,100);
setInterval(()=>{const now=Date.now();for(const p of peers.values()){if(p.dead)continue;if(now-p.seen>DEAD_MS){try{p.socket.destroy()}catch(e){}}else sendRaw(p.socket,9,Buffer.alloc(0))}},PING_MS);
if(require.main===module)server.listen(PORT,()=>console.log('Game server running on port '+PORT));
module.exports={server,peers,cars,normalizePlayerName,validPlayerName};
