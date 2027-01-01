// Installe la carte sur ce PC : trouve le jeu et les sauvegardes, fabrique la carte depuis le jeu, met en place le lancement automatique.
// Options : --oui (garde les choix proposés), --jeu <dossier>, --sans-demarrage, --sans-reseau, --sans-ouvrir
import{spawn,spawnSync}from'child_process';import fs from'fs';import path from'path';import rl from'readline/promises';
import*as J from'./jeu.mjs';import*as D from'./demarrage.mjs';
const A=process.argv.slice(2),opt=n=>A.includes('--'+n),val=n=>A.includes('--'+n)?A[A.indexOf('--'+n)+1]:null,OUI=opt('oui');
const dem=async q=>{if(OUI)return'';const i=rl.createInterface({input:process.stdin,output:process.stdout});try{return(await i.question(q)).trim()}finally{i.close()}},ouiNon=async(q,d=true)=>{const r=(await dem(`${q} (${d?'O/n':'o/N'}) `)).toLowerCase();return r?/^[oy]/.test(r):d};
const titre=t=>console.log('\n--- '+t),stop=m=>{console.log('\n'+m);process.exit(1)};
console.log('Installation de la carte Grounded 2\nLe jeu et les sauvegardes sont seulement lus, jamais modifiés.');

titre('Le jeu');let jeu=val('jeu')?J.verifie(val('jeu')):J.trouveJeu();
if(!jeu){const x=J.versionXbox();if(x)console.log('Une version Xbox / Game Pass est installée ('+x+').\nLa carte ne sait lire que la version Steam : la version Xbox est protégée par Windows.');else console.log(val('jeu')?'Ce dossier ne contient pas Grounded 2 (version Steam) : '+val('jeu'):'Je ne trouve pas Grounded 2 dans tes bibliothèques Steam.');
  while(!jeu&&!OUI){const r=await dem('Dossier du jeu Steam (Steam > clic droit sur le jeu > Gérer > Parcourir les fichiers locaux), ou Entrée pour arrêter :\n> ');if(!r)break;jeu=J.verifie(r);if(!jeu)console.log('Ce dossier ne contient pas Grounded 2 (version Steam).')}
  if(!jeu)stop('Installation arrêtée : il faut Grounded 2 sur Steam.')}
console.log('Trouvé : '+jeu.racine);

titre('Les sauvegardes');const sauvegardes=J.trouveSauvegardes(),n=J.compteSauvegardes(sauvegardes);
console.log(n?`${n} sauvegarde${n>1?'s':''} : ${sauvegardes}`:'Aucune pour l’instant : elles apparaîtront dans la carte dès que tu auras joué.\n('+sauvegardes+')');

titre('Python');const python=J.trouvePython();if(!python)stop('Python 3 (64 bits) est introuvable. Relance « Installer.cmd », qui propose de l’installer.');console.log('Trouvé : '+python);

titre('Tes autres appareils');const reseau=!opt('sans-reseau')&&await ouiNon('Ouvrir aussi la carte sur ton téléphone ou ta tablette ? Seuls les appareils de ton réseau y auront accès.');
console.log(reseau?'Oui. Si Windows demande une autorisation pour Node.js au premier lancement, accepte pour les réseaux privés.':'Non : la carte restera sur ce PC.');
J.noter({...jeu,sauvegardes,python,reseau});

titre('La carte');const nu=J.ICI.replace(/[\\/]$/,'');let faire=!J.donneesAJour();
if(!faire)console.log('Déjà fabriquée pour cette version du jeu.');
else{const s=fs.statfsSync(nu),go=s.bavail*s.bsize/2**30;if(go<8)stop(`Il faut environ 8 Go libres sur ce disque, il en reste ${go.toFixed(1)}. Fais de la place ou déplace le dossier de la carte, puis relance.`);
  while(J.enJeu()){if(OUI)stop('Grounded 2 est ouvert : ferme-le puis relance.');await dem('Grounded 2 est ouvert. Ferme-le, puis appuie sur Entrée. ')}
  console.log('Fabrication à partir de ton jeu. Compte plusieurs minutes ; tu peux utiliser ton PC pendant ce temps.\n');
  const c=await new Promise(r=>spawn(process.execPath,[path.join(nu,'../essai/maj.mjs')],{stdio:'inherit'}).on('exit',r).on('error',()=>r(1)));if(c)stop('La carte n’a pas pu être fabriquée. Rien d’autre n’a été mis en place.')}

// le petit client, s'il était là avant : la carte complète fait la même chose, les deux se gêneraient
if(!opt('sans-demarrage')&&fs.existsSync(path.join(process.env.LOCALAPPDATA||'','Guide Grounded 2/carte/joueur.mjs'))){titre('Le petit client');spawnSync(process.execPath,[path.join(nu,'installer-joueur.mjs'),'--retirer'],{stdio:'inherit'});console.log('La carte complète le remplace.')}

titre('Lancement automatique');let auto=false;
if(opt('sans-demarrage'))console.log('Passé.');
else{const autre=D.installe(),ailleurs=autre&&path.resolve(autre).toLowerCase()!==path.resolve(nu).toLowerCase();if(ailleurs)console.log('Une autre installation s’en occupe déjà : '+autre);
  if(await ouiNon(ailleurs?'La remplacer par celle-ci ?':'Ouvrir la carte quand le jeu se lance, et la fermer environ 2 minutes après le jeu ?',!ailleurs)){
    const q=await D.guetteur('qui');if(q!==null)await D.guetteur('arret');D.poser();D.demarrer();auto=true;let v=null;for(let i=0;i<20&&!v;i++){await new Promise(r=>setTimeout(r,500));v=await D.guetteur('qui')}
    console.log(v&&path.resolve(v).toLowerCase()===path.resolve(nu).toLowerCase()?'En place, et déjà actif.':'En place : actif au prochain démarrage de Windows.')}else console.log('Non. Pour ouvrir la carte : « Lancer la carte.cmd ».')}

console.log('\nC’est prêt. '+(auto?'Lance Grounded 2 : la carte s’ouvre toute seule sur http://localhost:4180'+(reseau?' (ou http://grounded.local sur tes autres appareils).':'.'):'Lance « Lancer la carte.cmd ».'));
console.log('Dans la carte, choisis ta sauvegarde avec « Connexion au jeu ».');
