// Attend Grounded 2 : ouvre la carte quand le jeu se lance, la referme peu après la fin du jeu.
// Ne ferme jamais une carte qu'il n'a pas ouverte lui-même, ni tant qu'un autre joueur y est relié.
// Une seule carte par réseau : si un autre joueur l'a déjà ouverte chez lui, on s'y relie (joueur.mjs) au lieu d'en ouvrir une deuxième.
// Le jeu n'a pas besoin de tourner ici : la carte s'ouvre aussi dès qu'un autre joueur relié ou un appareil de la maison la demande.
import{execFile,spawn}from'child_process';import fs from'fs';import http from'http';import net from'net';import path from'path';import{fileURLToPath}from'url';import{NOM,adresses,annoncer,prive,autreCarte}from'./reseau.mjs';import{config,noter}from'./jeu.mjs';import{majour}from'./maj-joueur.mjs';
const ici=path.dirname(fileURLToPath(import.meta.url)),JEU=process.env.JEU||'Grounded2Steam-Win64-Shipping.exe',PORT=+process.env.PORT||4180,PAS=+process.env.PAS||8000,DELAI=+process.env.DELAI||120000,CALME=+process.env.CALME||600000,LOCAL=!!process.env.LOCAL||!config().reseau;
const J=path.join(ici,'guetteur.txt'),dit=m=>{try{if(fs.existsSync(J)&&fs.statSync(J).size>5e4)fs.unlinkSync(J);fs.appendFileSync(J,new Date().toLocaleString('fr-FR')+' '+m+'\n')}catch{}};
const dodo=ms=>new Promise(r=>setTimeout(r,ms));
const essai=(p,h)=>new Promise(r=>{const s=net.connect(p,h);s.setTimeout(1000);const f=v=>{s.destroy();r(v)};s.on('connect',()=>f(true)).on('error',()=>f(false)).on('timeout',()=>f(false))});
// null si Windows n'a pas répondu : on ne change alors rien
const enJeu=()=>new Promise(r=>execFile('tasklist',['/FI','IMAGENAME eq '+JEU,'/NH','/FO','CSV'],{windowsHide:true,timeout:7000},(e,s)=>r(e?null:s.toLowerCase().includes(JEU.toLowerCase()))));
// un seul guetteur à la fois
const verrou=net.createServer(s=>{s.on('error',()=>{});s.on('data',async d=>{const m=String(d);if(m==='qui')s.end(ici);else if(m==='arret'){dit('arrêt demandé');if(carte)await fermer();await delie();s.end('ok',()=>process.exit(0))}else s.destroy()})}).on('error',()=>process.exit(0));await new Promise(r=>verrou.listen(PORT+1,'127.0.0.1',r));
const usage=()=>new Promise(r=>{const q=http.get({host:'127.0.0.1',port:PORT,path:'/guide/qui',timeout:2000},s=>{let t='';s.on('data',d=>t+=d).on('end',()=>{try{r(JSON.parse(t))}catch{r({})}})});q.on('timeout',()=>q.destroy()).on('error',()=>r({}))});
let carte=null,vu=0,appel=false;// appel : ouverte à la demande d'un appareil, sans jeu sur ce PC
dit('guetteur prêt');
const ouvrir=m=>{const c=carte=spawn(process.execPath,['serveur.mjs'],{cwd:ici,windowsHide:true,stdio:'ignore'});dit(m+' : carte ouverte');c.on('error',e=>dit('échec : '+e.message));c.on('exit',n=>{dit('carte fermée ('+n+')');if(carte===c)carte=null})};
const fermer=()=>new Promise(r=>execFile('taskkill',['/PID',String(carte.pid),'/T','/F'],{windowsHide:true},r));
// ---- la carte est ouverte chez un autre joueur : le petit client de ce dossier s'y relie
let client=null,manque=0;const relier=()=>{if(client)return;const c=client=spawn(process.execPath,['joueur.mjs'],{cwd:ici,windowsHide:true,stdio:'ignore',env:{...process.env,COMPLET:'1'}});dit('carte ouverte chez un autre joueur : on s’y relie');c.on('error',()=>{});c.on('exit',()=>{if(client===c)client=null})};
async function delie(){const c=client;client=null;if(c)await new Promise(r=>execFile('taskkill',['/PID',String(c.pid),'/T','/F'],{windowsHide:true},r))}
// ---- carte fermée : on garde sa place sur le réseau, et on l'ouvre à la première visite
let veille=[],tais=null,ailleurs=null;const lache=()=>{tais?.();tais=null;return Promise.all(veille.splice(0).map(s=>new Promise(r=>{s.close(r);s.closeAllConnections()})))};
const ATTENTE='<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta http-equiv="refresh" content="3"><title>S.C.A.B.</title><body style="margin:0;height:100vh;display:grid;place-items:center;background:#1c2326;color:#6fd6d2;font:20px sans-serif">La carte s’ouvre…';
let reveille=false;async function visite(q,r){const u=(q.url||'').split('?')[0],h=(q.headers.host||'').toLowerCase().replace(/:\d+$/,'').replace(/\.$/,''),page=u==='/'||u==='/index.html';
  if(!prive(q.socket.remoteAddress)||!(['localhost','127.0.0.1',NOM].includes(h)||adresses().includes(h))){r.writeHead(403);return r.end()}
  if(u==='/guide/maj')try{const d=(await import('./maj-joueur.mjs')).offre(/[?&]h=([0-9a-f]{64})/.exec(q.url)?.[1],/[?&]complet/.test(q.url));r.writeHead(d?200:204,{'content-type':'application/json'});return r.end(d||undefined)}catch{r.writeHead(500);return r.end()}
  if(page&&!carte&&!reveille){const a=await autreCarte(PORT);if(a){ailleurs=a;r.writeHead(302,{location:`http://${a.ip}:${PORT}`,'cache-control':'no-store',connection:'close'});return r.end()}}
  r.writeHead(page?200:503,{'content-type':'text/html; charset=utf-8','cache-control':'no-store',connection:'close'});r.end(page?ATTENTE:'');
  if(reveille||carte||!page&&u!=='/guide/qui')return;reveille=true;// une page restée ouverte ne suffit pas à la rouvrir
  setTimeout(async()=>{await lache();if(!carte){appel=true;vu=Date.now();ouvrir(page?'demandée par un appareil':'demandée par un autre joueur')}reveille=false},300)}
async function veiller(){if(carte||reveille)return;if(!veille.length){if(await essai(PORT,'127.0.0.1'))return;for(const p of LOCAL?[PORT]:[PORT,80])await new Promise(r=>{const s=http.createServer(visite);s.on('error',()=>r()).listen(p,LOCAL?'127.0.0.1':'0.0.0.0',()=>{veille.push(s);r()})})}
  if(LOCAL)return;if(ailleurs){tais?.();tais=null}else if(veille.length)tais??=annoncer()}
let avant=false,majA=0;
for(;;){const j=await enJeu();
  if(j){vu=Date.now();appel=false;
    if(!carte&&!reveille&&(veille.length||!await essai(PORT,'127.0.0.1'))){ailleurs=await autreCarte(PORT,!avant);
      if(Date.now()-majA>36e5&&!client){majA=Date.now();const ip=ailleurs?.ip||config().carte;if(ip)await majour({ip,port:PORT,complet:true,dit,avant:async()=>{await lache();await delie();await new Promise(r=>verrou.close(r))},relance:'guetteur.mjs',verrou:PORT+1})}
      if(ailleurs){manque=0;if(config().carte!==ailleurs.ip)try{noter({carte:ailleurs.ip})}catch{}relier();await veiller()}
      else if(!client||++manque>2){manque=0;await delie();await lache();ouvrir('jeu lancé')}}avant=true}
  else if(j===false){avant=false;if(client)await delie();
    if(carte){const u=await usage();if(u.relies>0||appel&&u.calme<CALME)vu=Date.now();else if(Date.now()-vu>DELAI){dit(appel?'plus personne':'jeu fermé');await fermer()}}
    else if(!reveille){ailleurs=LOCAL&&!process.env.VOISIN?null:await autreCarte(PORT);await veiller()}}
  await dodo(PAS)}
