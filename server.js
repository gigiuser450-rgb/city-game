// Zero-dependency game server: serves the game files + a WebSocket relay for online play.
// Run:  node server.js   (PORT env var is respected)
const http=require('http'),fs=require('fs'),path=require('path'),crypto=require('crypto');
const PORT=process.env.PORT||3000,DIR=__dirname;
const FILES={'index.html':'text/html; charset=utf-8','game.js':'text/javascript; charset=utf-8','engine-sound.js':'text/javascript; charset=utf-8','hilux-model.js':'text/javascript; charset=utf-8'};
const server=http.createServer((req,res)=>{let u=(req.url||'/').split('?')[0];try{u=decodeURIComponent(u)}catch(e){}if(u==='/')u='/index.html';const f=u.slice(1);
 if(!Object.prototype.hasOwnProperty.call(FILES,f)){res.writeHead(404);res.end('not found');return}
 fs.readFile(path.join(DIR,f),(e,d)=>{if(e){res.writeHead(404);res.end('missing');return}res.writeHead(200,{'Content-Type':FILES[f],'Cache-Control':'public, max-age=300'});res.end(d)})});
const MAX_PLAYERS=64,peers=new Map();let nid=1,dirty=false;
function sendRaw(s,op,data){if(s.destroyed||!s.writable)return;const n=data.length;let h;if(n<126)h=Buffer.from([128|op,n]);else{h=Buffer.alloc(4);h[0]=128|op;h[1]=126;h.writeUInt16BE(n,2)}s.write(Buffer.concat([h,data]))}
const send=(s,str)=>sendRaw(s,1,Buffer.from(str));
function parse(peer){const b=peer.buf;if(b.length<2)return null;const op=b[0]&15,masked=b[1]&128;let len=b[1]&127,off=2;
 if(len===126){if(b.length<4)return null;len=b.readUInt16BE(2);off=4}else if(len===127){peer.socket.destroy();return null}
 if(len>4096||!masked){peer.socket.destroy();return null}if(b.length<off+4+len)return null;
 const m=b.slice(off,off+4),data=Buffer.alloc(len);for(let i=0;i<len;i++)data[i]=b[off+4+i]^m[i&3];peer.buf=b.slice(off+4+len);return{op,data}}
const num=v=>typeof v==='number'&&isFinite(v)&&Math.abs(v)<1e5?Math.round(v*100)/100:0;
function onMsg(peer,txt){const now=Date.now();if(now-peer.last<40)return;peer.last=now;let m;try{m=JSON.parse(txt)}catch(e){return}
 if(!m||m.t!=='p'||!m.d||typeof m.d!=='object')return;const d=m.d;
 peer.p={n:String(d.n||'Player').replace(/[<>&"]/g,'').slice(0,14),st:String(d.st||'thobe').replace(/[^a-z]/g,'').slice(0,10),x:num(d.x),z:num(d.z),h:num(d.h),c:Number.isInteger(d.c)?Math.max(-1,Math.min(60,d.c)):-1,s:num(d.s)};dirty=true}
const snap=()=>{const o=[];for(const p of peers.values())if(p.p)o.push({id:p.id,p:p.p});return o};
server.on('upgrade',(req,socket)=>{const key=req.headers['sec-websocket-key'];if(!key||String(req.headers.upgrade).toLowerCase()!=='websocket'){socket.destroy();return}
 if(peers.size>=MAX_PLAYERS){socket.write('HTTP/1.1 503 Service Unavailable\r\n\r\n');socket.destroy();return}
 const acc=crypto.createHash('sha1').update(key+'258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');
 socket.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: '+acc+'\r\n\r\n');
 const id='p'+(nid++),peer={id,socket,p:null,buf:Buffer.alloc(0),last:0,seen:Date.now()};peers.set(id,peer);send(socket,JSON.stringify({t:'s',you:id,peers:snap()}));
 socket.on('data',d=>{peer.seen=Date.now();peer.buf=Buffer.concat([peer.buf,d]);if(peer.buf.length>16384){socket.destroy();return}let f;while((f=parse(peer))){if(f.op===8){socket.end();return}if(f.op===9){sendRaw(socket,10,f.data);continue}if(f.op===1)onMsg(peer,f.data.toString('utf8'))}});
 const drop=()=>{if(peers.delete(id))dirty=true};socket.on('close',drop);socket.on('error',drop);socket.on('end',drop)});
setInterval(()=>{if(!dirty)return;dirty=false;const base=snap();for(const p of peers.values())send(p.socket,JSON.stringify({t:'s',you:p.id,peers:base}))},100);
setInterval(()=>{const now=Date.now();for(const p of peers.values()){if(now-p.seen>60000)p.socket.destroy();else sendRaw(p.socket,9,Buffer.alloc(0))}},25000);
server.listen(PORT,()=>console.log('Game server running on port '+PORT));
