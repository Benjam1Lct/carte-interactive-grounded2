// Donne à la carte un nom sur le réseau de la maison (grounded.local) : répond aux appareils qui le demandent, rien ne sort vers Internet.
import dgram from'dgram';import os from'os';
export const NOM='grounded.local';
const GROUPE='224.0.0.251',PORT=5353;
export const prive=a=>{const m=/^(?:::ffff:)?(\d+)\.(\d+)\.(\d+)\.(\d+)$/.exec(a||'');if(!m)return a==='::1'||/^fe80:/i.test(a||'');const[x,y]=[+m[1],+m[2]];return x===127||x===10||x===192&&y===168||x===172&&y>15&&y<32||x===169&&y===254};
// adresses du réseau de la maison ; les cartes réseau virtuelles passent en dernier
export const adresses=()=>Object.entries(os.networkInterfaces()).flatMap(([n,L])=>L.filter(x=>x.family==='IPv4'&&!x.internal&&prive(x.address)&&!x.address.startsWith('169.254')).map(x=>({ip:x.address,v:/vEthernet|virtual|vmware|vbox|wsl|docker|hamachi|radmin|tailscale|zerotier|vpn/i.test(n)?1:0}))).sort((a,b)=>a.v-b.v).map(x=>x.ip);
const ecritNom=n=>Buffer.concat([...n.split('.').map(p=>Buffer.concat([Buffer.from([p.length]),Buffer.from(p)])),Buffer.from([0])]);
function litNom(b,o){const L=[];let fin=0;for(let i=0;i<60;i++){const l=b[o];if(l===undefined)return null;if(l===0){return{n:L.join('.').toLowerCase(),o:fin||o+1}}if((l&0xc0)===0xc0){fin||=o+2;o=(l&0x3f)<<8|b[o+1];continue}L.push(b.toString('utf8',o+1,o+1+l));o+=1+l}return null}
function questions(b){if(b.length<12||b[2]&0x80)return[];let o=12;const Q=[];for(let i=b.readUInt16BE(4);i--;){const x=litNom(b,o);if(!x||x.o+4>b.length)break;Q.push({n:x.n,t:b.readUInt16BE(x.o),c:b.readUInt16BE(x.o+2)});o=x.o+4}return Q}
function reponse(ip,id=0,q=null){const n=ecritNom(NOM),cl=q?1:0x8001,ttl=q?10:120,rec=(t,d)=>{const h=Buffer.alloc(10);h.writeUInt16BE(t,0);h.writeUInt16BE(cl,2);h.writeUInt32BE(ttl,4);h.writeUInt16BE(d.length,8);return Buffer.concat([n,h,d])};
  const A=rec(1,Buffer.from(ip.split('.').map(Number))),NS=rec(47,Buffer.concat([n,Buffer.from([0,1,0x40])])),h=Buffer.alloc(12);h.writeUInt16BE(id,0);h.writeUInt16BE(0x8400,2);h.writeUInt16BE(q?1:0,4);h.writeUInt16BE(1,6);h.writeUInt16BE(1,10);
  const qb=q?Buffer.concat([n,Buffer.from([q.t>>8,q.t&255,0,1])]):Buffer.alloc(0);return Buffer.concat([h,qb,A,NS])}
const prises=new Map();
function ouvrir(ip){const s=dgram.createSocket({type:'udp4',reuseAddr:true});prises.set(ip,s);
  s.on('error',()=>{try{s.close()}catch{}if(prises.get(ip)===s)prises.delete(ip)});
  s.on('message',(b,r)=>{try{if(!prive(r.address))return;const q=questions(b).find(q=>q.n===NOM&&[1,28,255].includes(q.t));if(!q)return;if(r.port!==PORT)s.send(reponse(ip,b.readUInt16BE(0),q),r.port,r.address);else s.send(reponse(ip),PORT,GROUPE)}catch{}});
  s.bind(PORT,()=>{try{s.addMembership(GROUPE,ip);s.setMulticastInterface(ip);s.setMulticastTTL(255);for(const t of[50,1100])setTimeout(()=>{try{s.send(reponse(ip),PORT,GROUPE)}catch{}},t)}catch{s.emit('error')}})}
export function annoncer(){const suivre=()=>{const A=adresses();for(const[ip,s]of prises)if(!A.includes(ip)){prises.delete(ip);try{s.close()}catch{}}for(const ip of A)if(!prises.has(ip))ouvrir(ip)};suivre();setInterval(suivre,30000).unref()}
