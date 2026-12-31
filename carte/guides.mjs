// « Guider dans le jeu » : un guide par joueur. Celui de ce PC tourne ici (guide.py) ; les autres joueurs reçoivent le leur
// par le petit client installé chez eux (joueur.mjs), qui garde une liaison ouverte avec la carte sur le réseau de la maison.
import{spawn}from'child_process';import crypto from'crypto';import fs from'fs';import path from'path';import{fileURLToPath}from'url';import{chemin}from'./chemins.mjs';
const ici=p=>fileURLToPath(new URL(p,import.meta.url)),point=p=>Array.isArray(p)&&p.length===3&&p.every(v=>Number.isFinite(v)&&Math.abs(v)<1e6),net=(s,n)=>String(s??'').replace(/[\p{C}]/gu,'').trim().slice(0,n),D3=(a,b)=>Math.hypot(...a.map((v,k)=>v-b[k]));
let direct=()=>null,PY='python';export const regler=o=>{direct=o.direct;PY=o.python};
const G=new Map(),C=new Map();// guides en cours par joueur ; clients reliés par joueur
const moi=()=>{const d=direct();return d&&Date.now()-d.t<4000?d.moi||d.joueurs[0]?.nom:null};
export const guidable=n=>n===moi()||C.has(n),guides=()=>[...G.values()].map(({qui,b,nom})=>({qui,b,nom})),estMoi=n=>n===moi();
// quel joueur est devant cet appareil ? celui de ce PC, ou celui dont le petit client tourne à la même adresse ; sinon l'appareil choisit
export const toi=(ip,ici)=>ici?moi():[...C].find(([,c])=>c.ip===ip)?.[0]||null;
// « Placer dans le jeu » pour un autre joueur : son petit client fait les gestes sur son PC, un seul à la fois
export function placerChez(nom,p){nom=net(nom,64);const c=C.get(nom);if(!c)return Promise.resolve({erreur:`Le petit client n’est pas lancé sur le PC de ${nom}.`});if(c.v<2)return Promise.resolve({erreur:`Le petit client de ${nom} est trop ancien : il faut le télécharger à nouveau.`});if(c.place)return Promise.resolve({erreur:'Un repère est déjà en train d’être posé.'});
  return new Promise(ok=>{const h=setTimeout(()=>c.place({}),28000);c.place=m=>{clearTimeout(h);c.place=null;ok(Number.isFinite(m.ecart)?{ecart:m.ecart}:{erreur:net(m.erreur,160)||'Le repère n’a pas pu être posé dans le jeu.'})};c.envoie({placer:p.slice(0,2).map(Math.round)})})}
let types=null;function bete(cle){if(!types){types=new Map();try{for(const t of JSON.parse(fs.readFileSync(ici('donnees/points.json'))).types)if(t.bp)types.set(t.cat+'|'+t.nom,{bp:t.bp,L:Array.from({length:t.n},(_,i)=>t.p.slice(3*i,3*i+3))})}catch{types=null;return null}}return types.get(cle)||null}
function arrete(qui){const g=G.get(qui);if(!g)return;G.delete(qui);clearInterval(g.h);g.fin()}
function local(g){const py=spawn(PY,['-I',ici('guide.py')],{stdio:['pipe','pipe','ignore'],windowsHide:true}),fin=()=>{if(G.get(g.qui)===g)arrete(g.qui)};py.on('error',fin);py.on('exit',fin);py.stdin.on('error',()=>{});
  let r='';py.stdout.setEncoding('utf8').on('data',d=>{r+=d;const L=r.split('\n');r=L.pop();for(const l of L)try{entend(g,JSON.parse(l))}catch{}});g.py=py;g.envoie=o=>py.stdin.write(JSON.stringify(o)+'\n');g.fin=()=>{py.stdin.end();setTimeout(()=>py.kill(),1500).unref()}}
// couleurs des personnages, lues dans le jeu (BP_SurvivalGameInstance_Augusta et UIFunctions.GetPlayerColor)
const COUL={max:0xfbec85,hoops:0xfb86f9,pete:0x86feff,willow:0x88fac7},coul=q=>COUL[direct()?.joueurs?.find(j=>j.nom===q)?.perso];
const ordre=g=>({but:g.but,nom:g.nom,...((g.coul=coul(g.qui)??g.coul)?{coul:g.coul}:{}),...(g.bete?{betes:g.bete.bp}:{})});
async function route(g,p,but){if(g.calcul){g.apres=[p,but];return}g.calcul=true;if(point(but)&&g.bete)g.but=but.map(Math.round);const b=g.but;let r;try{r=await chemin(p,b)}catch{r={}}g.calcul=false;if(G.get(g.qui)!==g)return;
  const L=r.L||[],pts=[],sauts=[];let coupe=!L.length,etape=false;if(r.plongee){while(L.at(-1)?.abime)L.pop();etape=true}const grimpes=[];for(const s of L){if(s.air&&s.pts.length>1)grimpes.push([s.pts[0],s.pts.at(-1)]);for(const j of s.sauts||[])if(!j.t&&(Math.hypot(j.a[0]-j.de[0],j.a[1]-j.de[1])>70||j.a[2]-j.de[2]>45))sauts.push([j.de,j.a]);pts.push(...(s.pts||[]));if(s.nage)pts.push(...(s.nage.pts||[s.nage.a]).slice(1));coupe=!s.pts||!!s.coupe}
  g.envoie({...ordre(g),pts:pts.slice(0,6000),sauts:sauts.slice(0,400),grimpes:grimpes.slice(0,60),coupe,...(r.mot?{ailleurs:true}:{}),...(etape&&pts.length?{etape:pts.at(-1)}:{})});if(g.apres){const a=g.apres;g.apres=null;route(g,...a)}}
function entend(g,m){if(G.get(g.qui)!==g||!m||typeof m!=='object')return;if(m.fini||m.erreur)return arrete(g.qui);
  // aucune bête vivante à cet endroit : on essaie le lieu suivant, le plus proche du joueur
  if(point(m.absent)&&g.bete){g.vus.add(g.lieu.join());const L=g.bete.L.filter(p=>!g.vus.has(p.join())&&(p[0]>125000)===(m.absent[0]>125000)).sort((a,b)=>D3(a,m.absent)-D3(b,m.absent));if(!L.length){g.vus.clear();return}g.lieu=g.but=L[0];return void route(g,m.absent)}
  if(point(m.recalcul))route(g,m.recalcul,m.but)}
// ramassé ? les Milk Molars et objets uniques sont suivis par le jeu ; pour le reste, un objet de plus dans le sac du joueur tout près du but
const pris=(d,B,k)=>k?!!d.cles?.includes(k):!!d.collectibles?.some(c=>c.s===2&&D3(c.p,B)<120);
function ramasse(g){const d=direct();if(!d||Date.now()-d.t>4000)return false;const p=pris(d,g.b,g.cle);if(g.avant===undefined)g.avant=p;else if(p&&!g.avant)return true;
  if(!g.objet)return false;const j=d.joueurs.find(j=>j.nom===g.qui);if(!j?.sac)return false;const S=g.sac;g.sac=j.sac;return!!S&&S!==j.sac&&D3(j.p,g.b)<450&&Object.keys(j.sac).some(k=>j.sac[k]>(S[k]||0))}
export function guider({b,nom,qui,type,stop,cle,objet}){if(stop){if(qui)arrete(net(qui,64));else for(const q of[...G.keys()])arrete(q);return{}}
  if(!point(b))throw Error('point');const M=moi(),q=qui?net(qui,64):M;if(!q)return{erreur:'Lance le jeu et entre dans ta partie, puis réessaie.'};if(!guidable(q))return{erreur:`Le petit client n’est pas lancé sur le PC de ${q}.`};
  arrete(q);const B=b.map(Math.round),g={qui:q,b:B,but:B,lieu:B,nom:net(nom,60),bete:type?bete(String(type)):null,cle:cle?net(cle,80):'',objet:!!objet,vus:new Set()};G.set(q,g);if(q===M)local(g);else{const c=C.get(q);g.envoie=o=>c.envoie({guide:o});g.fin=()=>c.envoie({stop:1})}
  if(!g.bete)ramasse(g);g.h=setInterval(()=>{if(!g.bete&&ramasse(g))arrete(q)},500);// ramassé : le guide s'efface
  g.envoie({...ordre(g),pts:[]});return{ok:1}}
// ---- liaison avec les petits clients : une réponse qui ne se termine pas, une ligne par ordre
export function lien({nom,id,v:vc},req,res){nom=net(nom,64);if(!nom||!/^[0-9a-f]{16}$/.test(id)||C.size>=8&&!C.has(nom)||nom===moi()){res.writeHead(409);return res.end()}
  const v=C.get(nom);if(v){C.delete(nom);v.res.end()}arrete(nom);res.writeHead(200,{'content-type':'application/x-ndjson','cache-control':'no-store'});const c={id,v:+vc||1,ip:req.socket.remoteAddress,res,envoie:o=>{if(!res.writableEnded)res.write(JSON.stringify(o)+'\n')}};C.set(nom,c);c.envoie({pret:1});
  const h=setInterval(()=>c.envoie({vie:1}),5000),fin=()=>{clearInterval(h);c.place?.({});if(C.get(nom)===c){C.delete(nom);arrete(nom)}};res.on('close',fin);res.on('error',fin);req.socket.setTimeout(0)}
export function dit({nom,id,m}){nom=net(nom,64);const c=C.get(nom),g=G.get(nom);if(!c||c.id!==id)throw Error('client inconnu');if(m?.place&&typeof m.place==='object')return void c.place?.(m.place);if(g)entend(g,m)}
process.on('exit',()=>{for(const g of G.values())g.py?.kill()});
