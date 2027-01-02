// État de la partie : en direct dans la mémoire du jeu (lecture seule), sinon dernière sauvegarde.
import{spawn,execFile}from'child_process';import crypto from'crypto';import fs from'fs';import path from'path';import os from'os';import{fileURLToPath}from'url';import{decompress}from'../outils/ooz-wasm/package/index.js';import{defenses,groupe,sac,coffres,omni,entete,boss,quetes,casses,sacsTombes}from'./sauvegarde.mjs';import{sacs as suitSacs,ouSac}from'./sacs.mjs';import{EXE,config,trouveSauvegardes,reperes,versions,empreinteD,noter}from'./jeu.mjs';import{carteJeu,regleCarteJeu,suitCarteJeu}from'./surcouche.mjs';import{batir}from'./chemins.mjs';import{regler,guider,demande,contourne,contours,lien,dit,guides,guidable,toi,placer,poses,distants,recoit,relies,regleSacs,rebati}from'./guides.mjs';const CF=config(),PY=CF.python;
const SAUV=CF.sauvegardes||trouveSauvegardes(),ici=p=>fileURLToPath(new URL(p,import.meta.url));
const ouvrir=f=>{const b=fs.readFileSync(f);return Buffer.from(decompress(b.subarray(8),b.readUInt32LE(0)))};
function molaires(b){for(let o=0x80;o<0x2000;o++){const n=b.readUInt32LE(o);if(n<1||n>2000)continue;let q=o+8,r=[];for(let i=0;i<n;i++,q+=46){const t=b[q],s=b[q+1];if(t<1||t>4||s>2)break;const p=[0,1,2].map(k=>b.readDoubleLE(q+18+8*k));if(!p.every(v=>Math.abs(v)<1e6&&Math.abs(v)>1e-3))break;r.push({t,s,p})}if(r.length===n)return r}return[]}
function place(b){const i=b.indexOf('_C\0');if(i<0)return null;for(let o=i+3;o<i+20;o++){const q=[0,1,2,3].map(k=>b.readDoubleLE(o+8*k));if(Math.abs(q.reduce((a,x)=>a+x*x,0)-1)<1e-6)return[0,1,2].map(k=>b.readDoubleLE(o+32+8*k))}return null}
// noms exacts des objets et des bâtiments (le jeu ne distingue pas les majuscules)
let NOMS=null;const noms=()=>{if(!NOMS){NOMS={o:new Map(),b:{}};try{const x=JSON.parse(fs.readFileSync(ici('donnees/recettes.json')));for(const k in x.objets)NOMS.o.set(k.toLowerCase(),k);NOMS.b=x.bat}catch{NOMS=null;return{o:new Map(),b:{}}}}return NOMS},exact=o=>{const N=noms(),r={};for(const k in o){const q=N.o.get(k.toLowerCase())||k;r[q]=(r[q]||0)+o[k]}return r};
let CLES=null;const cles=()=>{if(!CLES){CLES=new Set();try{const d=JSON.parse(fs.readFileSync(ici('donnees/points.json')));for(const t of d.types){if(t.best)CLES.add(t.best);for(const q of Object.values(t.i))if(q.k)CLES.add(q.k)}}catch{}}return CLES};
const rangs=L=>L.map(c=>({n:c.n||noms().b[c.c]||'Coffre',c:c.c,p:c.p,o:exact(c.o)})).filter(c=>Object.keys(c.o).length);
// ---- sauvegardes du jeu, et celle choisie dans le menu « Connexion au jeu » (rien n'est lu tant qu'on n'a rien choisi)
const idD=n=>crypto.createHash('md5').update(n).digest('hex').slice(0,12),tetes=new Map();
function dossiers(){try{return fs.readdirSync(SAUV,{withFileTypes:true}).filter(e=>e.isDirectory()&&fs.existsSync(path.join(SAUV,e.name,'World.csav'))).map(e=>{const p=path.join(SAUV,e.name),t=fs.statSync(path.join(p,'World.csav')).mtimeMs,id=idD(e.name);let h=tetes.get(id);if(h?.t!==t){h={id,p,t,type:/AUTOSAVE/i.test(e.name)?'auto':/QUICK/i.test(e.name)?'rapide':'manuelle',monde:id,nom:'Partie'};try{Object.assign(h,entete(fs.readFileSync(path.join(p,'SaveGameHeaderData.savheader'))))}catch{}h.joueurs=fs.readdirSync(p).filter(f=>/^Player_.*\.csav$/.test(f)).length;h.vue=fs.existsSync(path.join(p,'SaveGameScreenshot.jpg'));tetes.set(id,h)}return h}).sort((a,b)=>b.t-a.t)}catch{return[]}}
let conn=null,memo=null,vuA=0,jeuA=0,jeuOn=false;
const jeu=()=>Date.now()-jeuA<2500?Promise.resolve(jeuOn):new Promise(ok=>execFile('tasklist',['/FI','IMAGENAME eq '+EXE,'/NH'],{windowsHide:true},(e,s)=>{jeuA=Date.now();ok(jeuOn=!e&&s.includes(EXE.slice(0,20)))}));
export async function parties(){return{jeu:await jeu(),souci:pasLu,vieille:!!CF.exe&&!!versions().donnees&&versions().donnees!==empreinteD(CF),connecte:conn?.id||null,monde:conn?.monde||null,actuelle:conn?choisie()?.id:null,liste:dossiers().map(({p,...h})=>h)}}
export const vignette=id=>{const d=dossiers().find(d=>d.id===id&&d.vue);return d?path.join(d.p,'SaveGameScreenshot.jpg'):null};
let refus=false;// déconnecté à la main : on n'y revient pas tout seul
export function connexion(id){refus=!id;const d=id?dossiers().find(d=>d.id===id):null;if(id&&!d)throw Error('sauvegarde inconnue');conn=d?{id:d.id,monde:d.monde,depuis:Date.now()}:null;memo=null;vuA=0;quand=null;direct=null;dernier.clear();vus.clear();if(d){if(config().monde!==d.monde)try{noter({monde:d.monde})}catch{}fini=false;if(!py)lance();historique(conn)}else{fini=true;py?.kill();py=null}}
// la sauvegarde choisie, ou une plus récente du même monde si le jeu en écrit une pendant qu'on joue
function choisie(){const L=dossiers();return L.find(d=>d.monde===conn.monde&&d.t>conn.depuis)||L.find(d=>d.id===conn.id)||L.find(d=>d.monde===conn.monde)}
// depuis quand chaque objet est obtenu : [dernière sauvegarde sans, première sauvegarde avec]
let quand=null;async function historique(c){const m=choisie(),q={};let av=0;for(const d of dossiers().filter(d=>d.monde===c.monde&&d.t<=m.t).reverse()){await new Promise(r=>setTimeout(r,60));if(conn!==c)return;try{const G=groupe(ouvrir(path.join(d.p,'World.csav')));for(const k of[...G.cles,...G.connus])if(cles().has(k))q[k]??=[av,d.t];av=d.t}catch{}}if(conn===c){quand=q;ver++}}
// quel personnage le joueur a choisi : sa couleur dans le jeu en dépend
const PERSO={'':'max',_Male02:'pete',_Female:'willow',_Female02:'hoops',_MrBones:'ossandra'},perso=b=>PERSO[/BP_SurvivalPlayerCharacter(\w*?)_C\b/.exec(b.toString('latin1'))?.[1]];
let bar=null;const barrieres=()=>{const F=fileURLToPath(new URL('donnees/acces.json',import.meta.url));try{const t=fs.statSync(F).mtimeMs;if(bar?.t!==t)bar={t,L:JSON.parse(fs.readFileSync(F)).B.map(b=>b[4])}}catch{return[]}return bar.L};
function lue(){if(!conn)return null;if(memo&&Date.now()-vuA<5000)return memo;vuA=Date.now();
  try{const d=choisie();
    if(!d)return{joueurs:[],collectibles:[],source:'rien'};if(memo&&memo.t===d.t&&memo.id===d.id)return memo;
    const w=ouvrir(path.join(d.p,'World.csav')),h=path.join(d.p,'HostPlayer.csav'),hote=fs.existsSync(h)?fs.readFileSync(h):null;
    const joueurs=fs.readdirSync(d.p).filter(f=>/^Player_.*\.csav$/.test(f)).map(f=>{const b=ouvrir(path.join(d.p,f));return{hote:!!hote?.equals(fs.readFileSync(path.join(d.p,f))),p:place(b),sac:sac(b),omni:omni(b),perso:perso(b)}}).filter(j=>j.p).sort((a,b)=>b.hote-a.hote).map((j,i)=>({nom:'Joueur '+(i+1),p:j.p,ancien:true,sac:exact(j.sac),omni:j.omni,perso:j.perso}));
    const G=groupe(w),a=new Set([...G.cles,...G.connus]),tw=w.toString('latin1');
    return memo={id:d.id,source:'sauvegarde',t:d.t,joueurs,collectibles:molaires(w),lieux:[...G.lieux,...defenses(w)],boss:boss(w,tw),quetes:quetes(w,tw),sacs:sacsTombes(w,tw).map(s=>({...s,o:exact(s.o)})),casse:casses(w,barrieres()),cles:[...cles()].filter(k=>a.has(k)),recettes:G.recettes,coffres:rangs(coffres(w))}}
  catch{return memo||{joueurs:[],collectibles:[],source:'rien'}}}
// ---- ce qui a été vu en direct est gardé : quand l'autre joueur héberge, le jeu n'écrit pas de sauvegarde sur ce PC
const FV=ici('suivi.json');let suivi={};try{suivi=JSON.parse(fs.readFileSync(FV))}catch{}
// avant v2, un coffre posé sur une base était noté à une fausse place, donc compté deux fois : ces relevés-là ne valent rien
for(const v of Object.values(suivi))if(!v.v2){v.coffres=[];v.v2=1}
const ici2=(a,b)=>!!a.p&&!!b.p&&Math.hypot(...a.p.map((v,k)=>v-b.p[k]))<15,ajoute=(L,N)=>[...N,...L.filter(c=>!N.some(n=>ici2(n,c)))];// le relevé le plus récent d'un même coffre l'emporte
const union=(a,b)=>[...new Set([...(a||[]),...(b||[])])],suitQ=()=>dossiers().find(x=>x.monde===conn.monde)?.id===choisie()?.id;
let suiviA=0;function retient(d){if(!conn||Date.now()-suiviA<10000||!d.lieux||!d.coffres?.length)return;suiviA=Date.now();const s=lue();if(!s?.coffres?.length||!memeBase(d.coffres,s.coffres))return;const v=suivi[conn.monde]||{},M=ajoute(v.coffres||[],d.coffres.map(c=>({n:c.n,c:c.c,p:c.p,o:c.o})));
  suivi[conn.monde]={t:Date.now(),lieux:union(v.lieux,d.lieux),cles:union(v.cles,d.cles.filter(k=>cles().has(k))),recettes:union(v.recettes,d.recettes),collectibles:d.collectibles?.length?d.collectibles:v.collectibles||[],coffres:M,v2:1,quetes:d.quetes||v.quetes};const t=FV+'.tmp';fs.writeFileSync(t,JSON.stringify(suivi));fs.renameSync(t,FV)}
let fus=null;function sauvegarde(){const s=lue(),v=s?.t&&suivi[conn.monde];if(!v||v.t<=s.t||!suitQ())return s;if(fus?.s===s&&fus.v===v)return fus.r;const M=ajoute(s.coffres||[],v.coffres||[]);
  const r={...s,vu:v.t,lieux:union(s.lieux,v.lieux),cles:union(s.cles,v.cles),recettes:union(s.recettes,v.recettes),collectibles:v.collectibles.length?v.collectibles:s.collectibles,coffres:M.filter(c=>Object.keys(c.o).length),quetes:v.quetes||s.quetes};fus={s,v,r};return r}
// le jeu a-t-il encore tourné après la dernière sauvegarde connue ? (dates de ses petits fichiers techniques)
let usA=0,usT=0;function dernierJeu(){if(Date.now()-usA<30000)return usT;usA=Date.now();const b=path.join(process.env.LOCALAPPDATA||path.join(os.homedir(),'AppData','Local'),'Augusta','Saved');usT=0;for(const f of['Augusta_PCD3D_SM6.upipelinecache','Logs/cef3.log'])try{usT=Math.max(usT,fs.statSync(path.join(b,f)).mtimeMs)}catch{}return usT}
let direct=null,reste='',info='';const dernier=new Map();let fini=true,py=null;
// après une mise à jour du jeu, ses repères sont recalculés avant la première lecture
let pasLu='';const verifie=()=>{if(!CF.exe)return;try{reperes(CF);pasLu=''}catch(e){pasLu=String(e.message).slice(0,200)}};
const lance=()=>{verifie();if(pasLu){fini=true;py=null;info=pasLu;return}const moi=py=spawn(PY,['-I',ici('direct.py')],{stdio:['ignore','pipe','ignore'],windowsHide:true});py.on('error',()=>{fini=true;info='Python absent'});py.on('exit',()=>{if(!fini&&py===moi)setTimeout(()=>{if(!fini&&py===moi)lance()},5000)});
  py.stdout.setEncoding('utf8');reste='';py.stdout.on('data',d=>{if(py!==moi)return;reste+=d;const l=reste.split('\n');reste=l.pop();if(!l.length)return;for(const x of l.slice(0,-1))if(x.includes('"bati"'))try{traite(JSON.parse(x))}catch{}// les constructions ne sont envoyées que si elles changent : ne pas les perdre
  try{const e=JSON.parse(l.at(-1));info=e.info||'';direct=traite(e);if(direct)retient(direct)}catch{}})};
// sur une monture, le jeu ne dit plus quel personnage on joue : on garde le dernier connu, d'une partie à l'autre
const persos={...config().persos};function visage(j){if(j.perso){if(persos[j.nom]!==j.perso){persos[j.nom]=j.perso;try{noter({persos})}catch{}}}else if(persos[j.nom])j.perso=persos[j.nom]}
function traite(e){if(e?.bati){if(batir(e.bati))rebati();delete e.bati}if(!e?.joueurs.length||!e.lieux)return null;e.joueurs.forEach(visage);if(e.coffres)e.coffres=rangs(e.coffres);if(e.tombes)e.tombes=e.tombes.map(s=>({...s,o:exact(s.o)}));for(const j of e.joueurs){if(j.sac)j.sac=exact(j.sac);if(j.p)dernier.set(j.nom,[j.p,j.perso]);else if(dernier.has(j.nom)){[j.p,j.perso]=dernier.get(j.nom);j.ancien=true}}return{...e,joueurs:e.joueurs.filter(j=>j.p),source:'direct',t:Date.now()}}
// la partie en direct : le jeu de ce PC, sinon celui d'un joueur relié. Un joueur relié que la partie ne montre pas (il joue ailleurs) y est ajouté.
// les sacs laissés par les joueurs : chaque jeu en cours dit ceux qui l'entourent
regleSacs(b=>conn?ouSac(conn.monde,b):b);
const sacsLa=(s,suit)=>suitSacs(conn.monde,s,[ici4(),...distants()].filter(d=>d?.tombes).map((d,i)=>{const j=d.joueurs.find(j=>j.nom===d.moi);return{sacs:d.tombes,p:j&&!j.ancien?j.p:null,cle:d.moi||'j'+i}}),suit);
const ici4=()=>direct&&Date.now()-direct.t<4000?direct:null;
function vivant(){const L=ici4(),R=distants(),b=L||R[0];if(!b)return null;const plus=R.flatMap(d=>d.joueurs.filter(j=>j.nom===d.moi&&!b.joueurs.some(x=>x.nom===j.nom)));return plus.length?{...b,joueurs:[...b.joueurs,...plus]}:b}
const deLoin=e=>{const d=traite(e);if(d&&!ici4())retient(d);return d};
process.on('exit',()=>{fini=true;py?.kill()});for(const s of['SIGINT','SIGTERM'])process.on(s,()=>process.exit());
// marques posées à la main (coffres fouillés, etc.), gardées dans un petit fichier à côté de la carte
const FM=ici('marques.json');let marques=new Set();try{marques=new Set(JSON.parse(fs.readFileSync(FM)))}catch{}
export const marque=(id,oui)=>{if(!/^[\p{L}\p{N}_|'’ .,()\-]{1,90}@-?\d+,-?\d+,-?\d+$/u.test(id))throw Error('marque');oui?marques.add(id):marques.delete(id);fs.writeFileSync(FM,JSON.stringify([...marques]))};
// points posés sur la carte par les joueurs, partagés entre tous les appareils
const FE=ici('epingles.json');let epingles=[];try{epingles=JSON.parse(fs.readFileSync(FE))}catch{}
// ce qu'il peut descendre sans se blesser : à pied, avec un duvet de pissenlit ou sur son araignée (réglages du jeu : 2,2 m descendus pour 3 m avancés, 2,25 pour 4,9 sur l'araignée ; elle s'ouvre à partir de 8 m)
function descentes(v,sac){const chute=v?.chute?Math.round(v.chute*.85):1900,A={h:900,r:2,par:v?.monte?'monte':'araignee'};if(/OrbWeaver|Spider_Web/.test(v?.monte||''))return{chute,plane:A};
  const a=k=>!!(v?.sac?.[k]||sac?.[k]);if(a('DandelionPuffPristine'))return{chute,plane:{h:900,r:1.2,par:'pissenlit'}};if(a('DandelionPuff'))return{chute,plane:{h:900,r:1.2,max:6000,par:'pissenlit'}};return{chute,...(v?.araignee?{plane:A}:{})}}
regler({direct:vivant,local:()=>direct,veut:n=>!!conn&&!ici4()?.joueurs.some(j=>j.nom===n&&!j.ancien),traite:deLoin,python:PY,moyens:q=>{const s=sauvegarde(),d=vivant(),S=stock(d,s),j=S.sacs.find(x=>x.nom===q);return{monte:!!d?.joueurs?.find(x=>x.nom===q)?.monte,...descentes(d?.joueurs?.find(x=>x.nom===q),j&&!j.inconnu?j.o:null),tubes:d?.tubes||[],casse:s?.casse||[],sac:j&&!j.inconnu?j.o:null,coffres:S.coffres,rec:S.recettes}}});export{guider,demande,contourne,placer,lien,dit,toi,recoit,relies,regleCarteJeu};suitCarteJeu({python:PY,joue:()=>{eveille();return!!direct}});
export function epingle({id,p,n,suppr}){const nom=String(n??'').replace(/[\p{C}<>]/gu,'').trim().slice(0,40);let r=id;
  if(suppr)epingles=epingles.filter(e=>e.id!==id);else if(id){const e=epingles.find(e=>e.id===id);if(!e)throw Error('point');if(nom)e.n=nom}
  else{if(!Array.isArray(p)||p.length!==3||!p.every(v=>Number.isFinite(v)&&Math.abs(v)<1e6)||epingles.length>=60)throw Error('point');let k=1;while(epingles.some(e=>e.n==='Point '+k))k++;r=crypto.randomBytes(6).toString('hex');epingles.push({id:r,p:p.map(Math.round),n:nom||'Point '+k})}
  const t=FE+'.tmp';fs.writeFileSync(t,JSON.stringify(epingles));fs.renameSync(t,FE);return{id:r}}
let ver=0,sig='';
// En direct, un coffre trop loin peut ne pas être envoyé par le jeu (surtout quand l'autre héberge) : on garde alors ce que dit la dernière sauvegarde, s'il s'agit bien du même monde.
const memeBase=(a,b)=>a.length&&b.length&&a.some(x=>b.some(y=>x.p&&y.p&&Math.abs(x.p[0]-y.p[0])<5&&Math.abs(x.p[1]-y.p[1])<5&&Math.abs(x.p[2]-y.p[2])<5)),vus=new Map();
function stock(d,s){if(!d)return{coffres:s?.coffres||[],recettes:s?.recettes||[],sacs:(s?.joueurs||[]).map(j=>({nom:j.nom,o:j.sac||{},omni:j.omni}))};
  const cle=c=>c.p?.map(v=>Math.round(v/10)).join();for(const c of d.coffres||[])vus.set(cle(c),{...c,direct:1});const V=[...vus.values()],L=s&&(!V.length||memeBase(V,s.coffres||[]))?ajoute((s.coffres||[]).map(c=>({...c,ancien:1})),V):V;
  return{coffres:L.filter(c=>Object.keys(c.o).length),recettes:d.recettes||[],sacs:d.joueurs.map(j=>({nom:j.nom,o:j.sac||{},omni:j.omni,...(j.sac?{}:{inconnu:1})}))}}
let sigS='',verS=0;
// un autre joueur relié est en jeu et rien n'est choisi : on reprend la dernière partie choisie
function reprend(){if(conn||refus||!relies())return;refus=true;const m=config().monde,d=m&&dossiers().find(d=>d.monde===m);if(d)try{connexion(d.id)}catch{}}
// « Carte dans le jeu » activée : dès que le jeu tourne on reprend la dernière partie choisie, sans attendre qu'une page du site soit ouverte
let eveil=false;async function eveille(){if(conn||refus||eveil)return;const m=config().monde;if(!m)return;eveil=true;try{if(await jeu()&&!conn&&!refus){const d=dossiers().find(d=>d.monde===m);if(d)connexion(d.id)}}catch{}finally{eveil=false}}
export function etat(leger,legerS){reprend();if(!conn){if(sig!=='rien'){sig='rien';ver++}if(sigS!=='rien'){sigS='rien';verS++}return{joueurs:[],source:'aucune',carteJeu:carteJeu(),ver,verS,epingles,reperes:[],sacs:[],...(legerS===verS?{}:{stock:null}),...(leger===ver?{}:{collectibles:[],lieux:[],cles:[],quetes:{},quand:{},marques:[...marques]})}}
  const d=vivant(),sv=sauvegarde(),s=!d||!d.collectibles?.length?sv:null,e=d?{...(s?.collectibles?.length?{collectibles:s.collectibles}:{}),...d,...(d.collectibles?.length?{}:{collectibles:s?.collectibles||[]})}:s;
  if(!d&&vus.size)vus.clear();const n=JSON.stringify([conn.id,sv?.t,sv?.vu&&!d?sv.vu:0,e.collectibles?.map(c=>c.s),e.lieux?.length,e.cles?.length,marques.size,(d?.quetes||sv?.quetes),sv?.casse?.length]);if(n!==sig){sig=n;ver++}
  const S=stock(d,sv),m=JSON.stringify(S);if(m!==sigS){sigS=m;verS++}
  const j0=d?0:dernierJeu(),retard=!d&&sv?.t&&suitQ()&&j0>Math.max(sv.t,sv.vu||0)+600000?j0:0;const D0=choisie(),autre=!!(d&&d.coffres?.length&&sv?.coffres?.length&&!memeBase(d.coffres,sv.coffres));const b={joueurs:e.joueurs.map(({sac,omni,...j})=>guidable(j.nom)?{...j,g:1}:j),source:e.source,epingles,reperes:d?.reperes||[],sacs:sacsLa(sv,!autre),tubes:d?.tubes||null,guides:guides(),poses:poses(),contours:contours(),partie:{nom:D0?.nom,jour:D0?.jour},autre,t:e.t,...(d?{vu:0}:{vu:sv?.vu||0}),retard,ver,verS,info,carteJeu:carteJeu(),...(legerS===verS?{}:{stock:S})};return leger===ver?b:{...b,collectibles:e.collectibles||[],lieux:e.lieux||[],cles:e.cles||[],boss:sv?.boss||{},casse:sv?.casse||[],quetes:d?.quetes||sv?.quetes||{},quand:quand||{},marques:[...marques]}}
