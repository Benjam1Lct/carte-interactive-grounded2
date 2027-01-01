// Mises à jour du petit client, et de la carte complète d'un autre joueur : la carte propose ses fichiers, signés ; le client les vérifie, les installe et garde l'ancienne version de secours.
// La clé secrète reste sur le PC de la carte (cle-maj.pem) ; le petit client n'a que la clé publique (carte.pub), reçue dans son .zip.
import{execFile,spawn}from'child_process';import crypto from'crypto';import fs from'fs';import http from'http';import net from'net';import path from'path';import{fileURLToPath}from'url';import{liste}from'./paquet.mjs';import{config,noter}from'./jeu.mjs';
const ICI=path.dirname(fileURLToPath(import.meta.url)),R=path.join(ICI,'..'),sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const BON=/^(carte\/[a-z-]{1,40}\.(mjs|py)|essai\/version\.py|LICENSE|Installer\.cmd|Desinstaller\.cmd)$/,BONC=/^(carte\/[a-z0-9-]{1,40}\.(mjs|py)|carte\/web\/[a-z0-9-]{1,40}\.(js|css|html|svg)|essai\/[a-z0-9_-]{1,40}\.(mjs|py|json)|LICENSE|README\.md)$/;// rien d'autre ne peut être écrit
export const empreinte=L=>sha(L.map(([n,h])=>n+' '+h).sort().join('\n'));
// ---- côté carte
export function clePublique(){const f=path.join(ICI,'cle-maj.pem');if(!fs.existsSync(f)){const k=crypto.generateKeyPairSync('ed25519');try{fs.writeFileSync(f,k.privateKey.export({type:'pkcs8',format:'pem'}),{flag:'wx',mode:0o600})}catch(e){if(e.code!=='EEXIST')throw e}}return crypto.createPublicKey(fs.readFileSync(f)).export({type:'spki',format:'pem'})}
export function offre(h,complet){if(fs.existsSync(path.join(ICI,'carte.pub')))return null;// une carte installée depuis une autre ne distribue rien
  const FI=liste(complet).filter(x=>!complet||BONC.test(x[1])),L=FI.map(([de,vers])=>[vers,fs.readFileSync(path.join(R,de))]);if(empreinte(L.map(([n,b])=>[n,sha(b)]))===h)return null;clePublique();
  const o=JSON.stringify({t:Math.round(Math.max(...FI.map(([de])=>fs.statSync(path.join(R,de)).mtimeMs))),f:L.map(([n,b])=>[n,b.toString('base64')])});return JSON.stringify({o,s:crypto.sign(null,Buffer.from(o),fs.readFileSync(path.join(ICI,'cle-maj.pem'))).toString('base64')})}
// ---- côté petit client ; rac : son dossier
export const actuelle=(rac=R,complet=false)=>empreinte(liste(complet,rac).filter(x=>!complet||BONC.test(x[1])).map(([,n])=>{try{return[n,sha(fs.readFileSync(path.join(rac,n)))]}catch{return[n,'']}}));
export function verifie(texte,pub,vu={},complet=false){const{o,s}=JSON.parse(texte);if(typeof o!=='string'||typeof s!=='string'||!crypto.verify(null,Buffer.from(o),pub,Buffer.from(s,'base64')))throw Error('signature refusée');
  const{t,f}=JSON.parse(o);if(!Number.isFinite(t)||!Array.isArray(f)||!f.length||f.length>(complet?200:40)||!f.every(x=>(complet?BONC:BON).test(x[0])&&typeof x[1]==='string'))throw Error('contenu refusé');if(t<(vu.t||0))throw Error('version plus ancienne');
  const L=f.map(([n,b])=>[n,Buffer.from(b,'base64')]);return{t,L,h:empreinte(L.map(([n,b])=>[n,sha(b)]))}}
const cours=(x,a)=>new Promise((ok,ko)=>execFile(x,a,{windowsHide:true,timeout:15000},e=>e?ko(Error('fichier illisible : '+path.basename(a.at(-1)))):ok()));
// tout est d'abord écrit et contrôlé à part ; rend une fonction qui remet l'ancienne version
export async function installe(L,python,rac=R){const neuf=path.join(rac,'maj.neuf'),vieux=path.join(rac,'maj.ancien');for(const d of[neuf,vieux])fs.rmSync(d,{recursive:true,force:true});
  const mets=(d,n,b)=>{const f=path.join(d,n);fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,b)};for(const[n,b]of L)mets(neuf,n,b);
  try{await Promise.all(L.map(([n])=>/\.mjs$/.test(n)?cours(process.execPath,['--check',path.join(neuf,n)]):/\.py$/.test(n)?cours(python,['-I','-c','import sys;compile(open(sys.argv[1],"rb").read(),"f","exec")',path.join(neuf,n)]):0))}catch(e){fs.rmSync(neuf,{recursive:true,force:true});throw e}
  const avant=L.map(([n])=>{const f=path.join(rac,n);return[n,fs.existsSync(f)?fs.readFileSync(f):null]});for(const[n,b]of avant)if(b)mets(vieux,n,b);
  const pose=l=>{for(const[n,b]of l){const f=path.join(rac,n);if(b===null){fs.rmSync(f,{force:true});continue}mets(rac,n+'.tmp',b);fs.renameSync(f+'.tmp',f)}},range=()=>{for(const d of[neuf,vieux])fs.rmSync(d,{recursive:true,force:true})};
  try{pose(L)}catch(e){pose(avant);range();throw e}return{annule(){pose(avant);range()},range}}
const prend=(ip,port,chemin,max)=>new Promise((ok,ko)=>{const q=http.get({host:ip,port,path:chemin,timeout:8000},r=>{let t='';r.setEncoding('utf8').on('data',x=>{t+=x;if(t.length>max)q.destroy(Error('trop long'))}).on('end',()=>r.statusCode<300?ok(t):ko(Error(r.statusCode))).on('error',ko)});q.on('timeout',()=>q.destroy(Error('délai'))).on('error',ko)});
const qui=p=>new Promise(r=>{const s=net.connect(p,'127.0.0.1');let t='';s.setTimeout(1500);const f=()=>{s.destroy();r(t)};s.on('connect',()=>s.write('qui')).on('data',d=>t+=d).on('end',f).on('timeout',f).on('error',f)});
// demande une version plus récente à ce PC, l'installe et redémarre ; l'ancienne revient si la nouvelle ne démarre pas
export async function majour({ip,port,complet=false,dit,debut,avant,relance,verrou}){const pub=path.join(ICI,'carte.pub');if(!fs.existsSync(pub))return;
  const pars=()=>spawn(process.execPath,[path.join(ICI,relance)],{cwd:ICI,detached:true,windowsHide:true,stdio:'ignore'}).unref();
  let x;try{const h=actuelle(R,complet),t=await prend(ip,port,'/guide/maj?h='+h+(complet?'&complet':''),complet?2e7:4e6);if(!t)return;const vu=config().maj||{},n=verifie(t,fs.readFileSync(pub),vu,complet);if(n.h===h||n.h===vu.refus)return;
    debut?.();x=await installe(n.L,config().python);x.n=n;x.vu=vu}catch(e){if(e.message!=='404')dit('mise à jour impossible : '+e.message);return}
  dit('nouvelle version installée, redémarrage');await avant();pars();for(let i=0;i<24;i++){await new Promise(r=>setTimeout(r,500));if(await qui(verrou)===ICI){noter({maj:{t:x.n.t}});x.range();process.exit(0)}}
  x.annule();noter({maj:{...x.vu,refus:x.n.h}});dit('la nouvelle version ne démarre pas : ancienne version remise');pars();process.exit(0)}
