// « Carte dans le jeu » : notre carte à la place de l'onglet Carte du menu, sur le PC où tourne cette carte. Activé ou non depuis les Réglages du site.
import{spawn}from'child_process';import path from'path';import{fileURLToPath}from'url';import{config,noter}from'./jeu.mjs';
const F=path.join(path.dirname(fileURLToPath(import.meta.url)),'carte_jeu.py');let py=null,pret=false,libre=0,rates=0,PY='python',joue=()=>false;
const lance=()=>{const p=py=spawn(PY,['-I',F,'--lie'],{stdio:['pipe','pipe','ignore'],windowsHide:true}),t0=Date.now();pret=false;p.stdin.on('error',()=>{});p.stdout.setEncoding('utf8');p.stdout.on('data',d=>{if(py===p&&/pret/.test(d))pret=true});const fin=()=>{if(py!==p)return;py=null;pret=false;rates=Date.now()-t0>60000?0:rates+1;libre=Date.now()+Math.min(300000,5000*2**rates)};p.on('error',fin);p.on('exit',fin)};
const arrete=()=>{const p=py;py=null;pret=false;if(p){p.stdin.end();setTimeout(()=>p.kill(),3000).unref()}};
// 0 : coupé, 1 : attend le jeu, 2 : prêt
export const carteJeu=()=>!config().carteJeu?0:pret?2:1;
export function regleCarteJeu(oui){noter({carteJeu:!!oui});rates=0;libre=0;if(!oui)arrete();else tour()}
const tour=()=>{if(config().carteJeu&&!py&&Date.now()>libre&&joue())lance()};
export function suitCarteJeu(o){({python:PY,joue}=o);setInterval(tour,3000).unref()}
process.on('exit',()=>py?.kill());
