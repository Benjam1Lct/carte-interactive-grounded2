// Mises à jour du petit client : la carte propose ses fichiers, signés ; le client les vérifie, les installe et garde l'ancienne version de secours.
// La clé secrète reste sur le PC de la carte (cle-maj.pem) ; le petit client n'a que la clé publique (carte.pub), reçue dans son .zip.
import{execFile}from'child_process';import crypto from'crypto';import fs from'fs';import path from'path';import{fileURLToPath}from'url';import{FICHIERS}from'./paquet.mjs';
const ICI=path.dirname(fileURLToPath(import.meta.url)),R=path.join(ICI,'..'),sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const BON=/^(carte\/[a-z-]{1,40}\.(mjs|py)|essai\/version\.py|LICENSE|Installer\.cmd|Desinstaller\.cmd)$/;// rien d'autre ne peut être écrit
export const empreinte=L=>sha(L.map(([n,h])=>n+' '+h).sort().join('\n'));
// ---- côté carte
export function clePublique(){const f=path.join(ICI,'cle-maj.pem');if(!fs.existsSync(f)){const k=crypto.generateKeyPairSync('ed25519');try{fs.writeFileSync(f,k.privateKey.export({type:'pkcs8',format:'pem'}),{flag:'wx',mode:0o600})}catch(e){if(e.code!=='EEXIST')throw e}}return crypto.createPublicKey(fs.readFileSync(f)).export({type:'spki',format:'pem'})}
export function offre(h){const L=FICHIERS.map(([de,vers])=>[vers,fs.readFileSync(path.join(R,de))]);if(empreinte(L.map(([n,b])=>[n,sha(b)]))===h)return null;clePublique();
  const o=JSON.stringify({t:Math.round(Math.max(...FICHIERS.map(([de])=>fs.statSync(path.join(R,de)).mtimeMs))),f:L.map(([n,b])=>[n,b.toString('base64')])});return JSON.stringify({o,s:crypto.sign(null,Buffer.from(o),fs.readFileSync(path.join(ICI,'cle-maj.pem'))).toString('base64')})}
// ---- côté petit client ; rac : son dossier
export const actuelle=(rac=R)=>empreinte(FICHIERS.map(([,n])=>{try{return[n,sha(fs.readFileSync(path.join(rac,n)))]}catch{return[n,'']}}));
export function verifie(texte,pub,vu={}){const{o,s}=JSON.parse(texte);if(typeof o!=='string'||typeof s!=='string'||!crypto.verify(null,Buffer.from(o),pub,Buffer.from(s,'base64')))throw Error('signature refusée');
  const{t,f}=JSON.parse(o);if(!Number.isFinite(t)||!Array.isArray(f)||!f.length||f.length>40||!f.every(x=>BON.test(x[0])&&typeof x[1]==='string'))throw Error('contenu refusé');if(t<(vu.t||0))throw Error('version plus ancienne');
  const L=f.map(([n,b])=>[n,Buffer.from(b,'base64')]);return{t,L,h:empreinte(L.map(([n,b])=>[n,sha(b)]))}}
const cours=(x,a)=>new Promise((ok,ko)=>execFile(x,a,{windowsHide:true,timeout:15000},e=>e?ko(Error('fichier illisible : '+path.basename(a.at(-1)))):ok()));
// tout est d'abord écrit et contrôlé à part ; rend une fonction qui remet l'ancienne version
export async function installe(L,python,rac=R){const neuf=path.join(rac,'maj.neuf'),vieux=path.join(rac,'maj.ancien');for(const d of[neuf,vieux])fs.rmSync(d,{recursive:true,force:true});
  const mets=(d,n,b)=>{const f=path.join(d,n);fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,b)};for(const[n,b]of L)mets(neuf,n,b);
  try{await Promise.all(L.map(([n])=>/\.mjs$/.test(n)?cours(process.execPath,['--check',path.join(neuf,n)]):/\.py$/.test(n)?cours(python,['-I','-c','import sys;compile(open(sys.argv[1],"rb").read(),"f","exec")',path.join(neuf,n)]):0))}catch(e){fs.rmSync(neuf,{recursive:true,force:true});throw e}
  const avant=L.map(([n])=>{const f=path.join(rac,n);return[n,fs.existsSync(f)?fs.readFileSync(f):null]});for(const[n,b]of avant)if(b)mets(vieux,n,b);
  const pose=l=>{for(const[n,b]of l){const f=path.join(rac,n);if(b===null){fs.rmSync(f,{force:true});continue}mets(rac,n+'.tmp',b);fs.renameSync(f+'.tmp',f)}},range=()=>{for(const d of[neuf,vieux])fs.rmSync(d,{recursive:true,force:true})};
  try{pose(L)}catch(e){pose(avant);range();throw e}return{annule(){pose(avant);range()},range}}
