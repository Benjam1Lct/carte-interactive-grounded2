// Trouve tout seul le jeu, ses sauvegardes et Python sur ce PC. Rien n'est modifié : uniquement des lectures.
// Le résultat est gardé dans config.json (propre à ce PC, jamais partagé).
import{execFileSync}from'child_process';import fs from'fs';import os from'os';import path from'path';import{fileURLToPath}from'url';
export const APP='2661300',EXE='Grounded2Steam-Win64-Shipping.exe',ICI=path.dirname(fileURLToPath(import.meta.url));
const F=path.join(ICI,'config.json'),V=path.join(ICI,'version.json'),lit=f=>{try{return JSON.parse(fs.readFileSync(f,'utf8'))}catch{return{}}},ecrit=(f,o)=>{fs.writeFileSync(f+'.neuf',JSON.stringify(o,null,1));fs.renameSync(f+'.neuf',f)};
export const config=()=>({python:'python',reseau:true,...lit(F)}),noter=o=>ecrit(F,{...lit(F),...o});
export const versions=()=>lit(V),noterV=o=>ecrit(V,{...lit(V),...o});
const existe=f=>{try{return fs.existsSync(f)}catch{return false}};
// registre de Windows, demandé en UTF-8 pour les dossiers avec accents
const registre=(cle,nom)=>{try{return execFileSync('powershell.exe',['-NoProfile','-NonInteractive','-Command',`[Console]::OutputEncoding=[Text.Encoding]::UTF8;(Get-ItemProperty -LiteralPath '${cle}' -ErrorAction Stop).'${nom}'`],{encoding:'utf8',windowsHide:true,timeout:20000,stdio:['ignore','pipe','ignore']}).trim()}catch{return''}};
// ---- le jeu
export function verifie(racine){if(!racine)return null;const r=path.resolve(racine.replace(/^["']|["']$/g,'').trim());
  for(const b of[r,path.join(r,'Grounded2'),path.join(r,'..'),path.join(r,'../..'),path.join(r,'../../..')]){const paks=path.join(b,'Augusta/Content/Paks'),exe=path.join(b,'Augusta/Binaries/Win64',EXE);if(existe(path.join(paks,'global.utoc'))&&existe(exe))return{racine:path.resolve(b),paks:path.resolve(paks),exe:path.resolve(exe)}}return null}
export function bibliotheques(steam){const L=new Set();for(const s of steam){L.add(path.resolve(s));for(const f of['steamapps/libraryfolders.vdf','config/libraryfolders.vdf'])try{for(const m of fs.readFileSync(path.join(s,f),'utf8').matchAll(/"path"\s+"((?:[^"\\]|\\.)*)"/g))L.add(path.resolve(m[1].replace(/\\\\/g,'\\')))}catch{}}return[...L]}
export function trouveJeu(){const st=[registre('HKCU:\\Software\\Valve\\Steam','SteamPath'),registre('HKLM:\\SOFTWARE\\WOW6432Node\\Valve\\Steam','InstallPath'),'C:/Program Files (x86)/Steam'].filter(x=>x&&existe(x));
  for(const b of bibliotheques(st)){let d='Grounded2';try{d=/"installdir"\s+"([^"]+)"/.exec(fs.readFileSync(path.join(b,'steamapps/appmanifest_'+APP+'.acf'),'utf8'))?.[1]||d}catch{}const j=verifie(path.join(b,'steamapps/common',d));if(j)return j}return null}
export const versionXbox=()=>[...'CDEFGH'].map(l=>['Grounded 2','Grounded2'].map(n=>`${l}:/XboxGames/${n}`)).flat().find(existe)||null;
export const empreinte=exe=>{try{const s=fs.statSync(exe);return s.size+'-'+Math.round(s.mtimeMs)}catch{return null}};
export const empreinteD=cf=>{try{return empreinte(cf.exe)+'/'+empreinte(path.join(cf.paks,'Augusta-Windows_0_P.utoc'))}catch{return null}};
export const enJeu=()=>{try{return execFileSync('tasklist',['/FI','IMAGENAME eq '+EXE,'/NH','/FO','CSV'],{encoding:'latin1',windowsHide:true,timeout:10000}).toLowerCase().includes(EXE.toLowerCase())}catch{return false}};
// ---- les sauvegardes : le dossier « Parties enregistrées » peut avoir été déplacé
export function trouveSauvegardes(){const v=registre('HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\User Shell Folders','{4C5C32FF-BB9D-43B0-B5B4-2D72E54EAAA4}').replace(/%([^%]+)%/g,(m,n)=>process.env[n]??m);
  const L=[v,path.join(os.homedir(),'Saved Games')].filter(Boolean).map(d=>path.join(d,'Grounded2'));return L.find(existe)||L[0]}
export const compteSauvegardes=d=>{try{return fs.readdirSync(d,{withFileTypes:true}).filter(e=>e.isDirectory()&&existe(path.join(d,e.name,'World.csav'))).length}catch{return 0}};
// ---- Python 3.9 ou plus, 64 bits (le faux « python » du Microsoft Store ne répond pas et est donc écarté)
export function trouvePython(){const L=[[config().python,[]],['py',['-3']],['python',[]]];for(const b of[path.join(process.env.LOCALAPPDATA||'','Programs/Python'),process.env.ProgramFiles||''])try{for(const d of fs.readdirSync(b).filter(x=>/^Python3\d+$/.test(x)).sort().reverse())L.push([path.join(b,d,'python.exe'),[]])}catch{}
  for(const[c,a]of L)try{const r=execFileSync(c,[...a,'-I','-X','utf8','-c','import sys,struct,ctypes;print(sys.executable if sys.version_info>=(3,9) and struct.calcsize("P")==8 else "")'],{encoding:'utf8',windowsHide:true,timeout:15000,stdio:['ignore','pipe','ignore']}).trim();if(r&&existe(r))return r}catch{}return null}
// ---- repères du jeu installé : recalculés dès que son programme change
export function reperes(cf=config()){const e=empreinte(cf.exe);if(!e)throw Error('programme du jeu introuvable');if(versions().reperes===e&&'Glider'in(lit(path.join(ICI,'reperes.json')).props?.EquipmentComponent||{})&&existe(path.join(ICI,'../essai/Grounded2.usmap')))return false;
  try{execFileSync(cf.python,['-I','-X','utf8',path.join(ICI,'../essai/version.py'),cf.exe],{encoding:'utf8',windowsHide:true,timeout:120000,stdio:['ignore','pipe','pipe']})}catch(x){throw Error((x.stdout||x.stderr||x.message).trim().split('\n').at(-1))}noterV({reperes:e});return true}
export const donneesAJour=(cf=config())=>existe(path.join(ICI,'donnees/monde.json'))&&existe(path.join(ICI,'donnees/murs.bin'))&&versions().donnees===empreinteD(cf);
