// Ajoute le guetteur de la carte au démarrage de Windows. Pour l'enlever : node demarrage.mjs retirer
import fs from'fs';import net from'net';import path from'path';import{spawn}from'child_process';import{fileURLToPath}from'url';
const ici=path.dirname(fileURLToPath(import.meta.url)),PORT=+process.env.PORT||4180;export const RACCOURCI=path.join(process.env.APPDATA,'Microsoft/Windows/Start Menu/Programs/Startup/Carte Grounded 2.cmd');
// parle au guetteur en marche : son dossier (« qui ») ou son arrêt (« arret ») ; null s'il n'y en a pas, '' s'il ne sait pas répondre
export const guetteur=m=>new Promise(r=>{const s=net.connect(PORT+1,'127.0.0.1');let t='',ok=false;s.setTimeout(m==='arret'?8000:1500);const f=v=>{s.destroy();r(v)};s.on('connect',()=>{ok=true;s.write(m)}).on('data',d=>t+=d).on('end',()=>f(t)).on('timeout',()=>f(ok?t:null)).on('error',()=>f(ok?t:null))});
// dossier de l'installation que le raccourci actuel lance
export const installe=()=>{try{return/cd \/d "([^"]+)"/.exec(fs.readFileSync(RACCOURCI,'utf8'))?.[1]?.replace(/%%/g,'%')||null}catch{return null}};
const p=s=>s.replace(/%/g,'%%');
export function poser(){fs.mkdirSync(path.dirname(RACCOURCI),{recursive:true});fs.writeFileSync(RACCOURCI,`@echo off\r\nchcp 65001 >nul\r\ncd /d "${p(ici)}"\r\nif exist guetteur.mjs start "" conhost.exe --headless "${p(process.execPath)}" guetteur.mjs\r\n`)}
export const retirer=()=>fs.rmSync(RACCOURCI,{force:true});
export const demarrer=()=>spawn('explorer.exe',[RACCOURCI],{detached:true,stdio:'ignore'}).unref();
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){if(process.argv[2]==='retirer'){retirer();console.log('Lancement automatique retiré.')}else{poser();demarrer();console.log('Lancement automatique en place : '+RACCOURCI)}}
