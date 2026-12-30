// Attend Grounded 2 : ouvre la carte quand le jeu se lance, la referme peu après la fin du jeu.
// Ne ferme jamais une carte qu'il n'a pas ouverte lui-même.
import{execFile,spawn}from'child_process';import fs from'fs';import net from'net';import path from'path';import{fileURLToPath}from'url';
const ici=path.dirname(fileURLToPath(import.meta.url)),JEU=process.env.JEU||'Grounded2Steam-Win64-Shipping.exe',PORT=+process.env.PORT||4180,PAS=+process.env.PAS||8000,DELAI=+process.env.DELAI||120000;
const J=path.join(ici,'guetteur.txt'),dit=m=>{try{if(fs.existsSync(J)&&fs.statSync(J).size>5e4)fs.unlinkSync(J);fs.appendFileSync(J,new Date().toLocaleString('fr-FR')+' '+m+'\n')}catch{}};
const dodo=ms=>new Promise(r=>setTimeout(r,ms));
const essai=(p,h)=>new Promise(r=>{const s=net.connect(p,h);s.setTimeout(1000);const f=v=>{s.destroy();r(v)};s.on('connect',()=>f(true)).on('error',()=>f(false)).on('timeout',()=>f(false))});
// null si Windows n'a pas répondu : on ne change alors rien
const enJeu=()=>new Promise(r=>execFile('tasklist',['/FI','IMAGENAME eq '+JEU,'/NH','/FO','CSV'],{windowsHide:true,timeout:7000},(e,s)=>r(e?null:s.toLowerCase().includes(JEU.toLowerCase()))));
// un seul guetteur à la fois
const verrou=net.createServer(s=>{s.on('error',()=>{});s.on('data',async d=>{const m=String(d);if(m==='qui')s.end(ici);else if(m==='arret'){dit('arrêt demandé');if(carte)await fermer();s.end('ok',()=>process.exit(0))}else s.destroy()})}).on('error',()=>process.exit(0));await new Promise(r=>verrou.listen(PORT+1,'127.0.0.1',r));
let carte=null,vu=0;dit('guetteur prêt');
const ouvrir=()=>{const c=carte=spawn(process.execPath,['serveur.mjs'],{cwd:ici,windowsHide:true,stdio:'ignore'});dit('jeu lancé : carte ouverte');c.on('error',e=>dit('échec : '+e.message));c.on('exit',n=>{dit('carte fermée ('+n+')');if(carte===c)carte=null})};
const fermer=()=>new Promise(r=>execFile('taskkill',['/PID',String(carte.pid),'/T','/F'],{windowsHide:true},r));
for(;;){const j=await enJeu();if(j){vu=Date.now();if(!carte&&!await essai(PORT,'127.0.0.1'))ouvrir()}else if(j===false&&carte&&Date.now()-vu>DELAI){dit('jeu fermé');await fermer()}await dodo(PAS)}
