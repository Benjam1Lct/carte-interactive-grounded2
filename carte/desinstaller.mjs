// Retire la carte de ce PC : lancement automatique, guetteur, et si on le veut les fichiers fabriqués. Ne touche ni au jeu ni aux sauvegardes.
import fs from'fs';import path from'path';import rl from'readline/promises';import{ICI}from'./jeu.mjs';import*as D from'./demarrage.mjs';
const meme=(a,b)=>path.resolve(a).toLowerCase()===path.resolve(b).toLowerCase(),OUI=process.argv.includes('--oui'),TOUT=process.argv.includes('--tout');
const ouiNon=async q=>{const i=rl.createInterface({input:process.stdin,output:process.stdout});try{return/^[oy]/i.test((await i.question(q+' (o/N) ')).trim())}finally{i.close()}};
const ins=D.installe();if(ins&&meme(ins,ICI)){D.retirer();console.log('Lancement automatique retiré.')}else console.log(ins?'Le lancement automatique appartient à une autre installation, je le laisse : '+ins:'Pas de lancement automatique en place.');
const q=await D.guetteur('qui');if(q&&meme(q,ICI))console.log(await D.guetteur('arret')==='ok'?'Guetteur arrêté.':'Le guetteur s’arrêtera à la fermeture de Windows.');else if(q==='')console.log('Un ancien guetteur tourne encore : il s’arrêtera à la fermeture de Windows.');
if(TOUT||!OUI&&await ouiNon('Effacer aussi la carte fabriquée (environ 3 Go) ? Tes repères et ta progression notée sont gardés.'))try{
  for(const f of['donnees','donnees.neuf','donnees.ancien','version.json','config.json','reperes.json','web/jeu'])fs.rmSync(path.join(ICI,f),{recursive:true,force:true});
  const S=path.join(ICI,'../essai/sortie');if(fs.existsSync(S))for(const f of fs.readdirSync(S))if(!['.gitkeep','faux.mjs'].includes(f))fs.rmSync(path.join(S,f),{recursive:true,force:true});fs.rmSync(path.join(ICI,'../essai/Grounded2.usmap'),{force:true});console.log('Carte effacée.')
}catch(e){console.log('Un fichier est encore utilisé : ferme la carte puis relance. ('+e.code+')');process.exit(1)}
console.log('Terminé. Pour tout enlever, supprime le dossier : '+path.resolve(ICI,'..')+'\nNode.js et Python restent installés : tu peux les retirer depuis les Paramètres de Windows.');
