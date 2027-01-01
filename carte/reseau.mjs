// Donne à la carte un nom sur le réseau de la maison (grounded.local) : répond aux appareils qui le demandent, rien ne sort vers Internet.
import dgram from'dgram';import http from'http';import net from'net';import os from'os';import{config}from'./jeu.mjs';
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
// rend de quoi se taire
export function annoncer(){const suivre=()=>{const A=adresses();for(const[ip,s]of prises)if(!A.includes(ip)){prises.delete(ip);try{s.close()}catch{}}for(const ip of A)if(!prises.has(ip))ouvrir(ip)};suivre();const h=setInterval(suivre,30000);h.unref();return()=>{clearInterval(h);for(const s of prises.values())try{s.close()}catch{}prises.clear()}}
// ---- d'autres cartes sur le réseau ? (chaque joueur peut avoir la sienne : une seule doit rester ouverte)
// adresses des autres PC qui répondent au nom grounded.local
export const voisins=(ms=700)=>new Promise(fin=>{const A=adresses(),V=new Set(),n=ecritNom(NOM),h=Buffer.alloc(12);h.writeUInt16BE(1,4);const q=Buffer.concat([h,n,Buffer.from([0,1,0,1])]);const S=A.map(ip=>{const s=dgram.createSocket('udp4');s.on('error',()=>{});s.on('message',(b,r)=>{if(prive(r.address)&&!A.includes(r.address)&&b.length>12&&b[2]&0x80&&b.includes(n))V.add(r.address)});s.bind(0,ip,()=>{try{s.setMulticastInterface(ip);s.setMulticastTTL(255);s.send(q,PORT,GROUPE)}catch{}});return s});setTimeout(()=>{for(const s of S)try{s.close()}catch{}fin([...V])},S.length?ms:0)});
// une carte vraiment ouverte à cette adresse ? { ip, age } ; cette question ne réveille pas une carte fermée
export const sonde=(ip,port)=>new Promise(r=>{const q=http.get({host:ip,port,path:'/guide/est',timeout:1500,agent:false},s=>{let t='';s.on('data',d=>{t+=d;if(t.length>2000)q.destroy()}).on('end',()=>{try{const o=JSON.parse(t);r(o.carte==='grounded2'&&s.statusCode===200?{ip,age:+o.age||0}:null)}catch{r(null)}}).on('error',()=>r(null))});q.on('timeout',()=>q.destroy()).on('error',()=>r(null))});
const ouvert=(ip,port)=>new Promise(r=>{const s=net.connect(port,ip);s.setTimeout(500);const f=v=>{s.destroy();r(v)};s.on('connect',()=>f(true)).on('error',()=>f(false)).on('timeout',()=>f(false))});
// la carte ouverte ailleurs depuis le plus longtemps ; partout : essaie aussi chaque adresse du réseau, pour les box qui bloquent les annonces
export async function autreCarte(port,partout){if(process.env.VOISIN)return sonde(...process.env.VOISIN.split(':'));const A=adresses(),L=new Set(await voisins()),c=config().carte;if(c&&prive(c)&&!A.includes(c))L.add(c);const R=(await Promise.all([...L].map(ip=>sonde(ip,port)))).filter(Boolean);
  if(!R.length&&partout)for(const a of A.slice(0,2)){const b=a.split('.').slice(0,3).join('.'),V=Array.from({length:254},(_,i)=>b+'.'+(i+1)).filter(x=>!A.includes(x)&&!L.has(x));for(let i=0;i<V.length;i+=64)R.push(...(await Promise.all(V.slice(i,i+64).map(async ip=>await ouvert(ip,port)?sonde(ip,port):null))).filter(Boolean))}
  return R.sort((a,b)=>b.age-a.age)[0]||null}
