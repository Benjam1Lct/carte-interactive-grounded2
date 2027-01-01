// Temps de repousse de ce qui se casse ou se cueille, d'après les règles du jeu (GlobalFoliageData) -> donnees/repousse.json : { modèle : heures de jeu }
import{ouvre,DON,fs}from'./commun.mjs';import{lireObjet}from'./classes.mjs';
const{p}=ouvre('/Game/Blueprints/Global/GlobalFoliageData'),e=p.exports.find(e=>e.classe?.nom==='GlobalFoliageData');let x;try{x=lireObjet(p,e)}catch(z){x=z.o||{}}
const R={};for(const r of x.FoliageRespawnRules||[])for(const m of r.StaticMeshes||[]){const n=(typeof m==='number'?p.idx(m)?.paquet:String(m))?.split('/').pop();if(n&&r.MinimumInGameHoursGoneRequired>0)R[n]=r.MinimumInGameHoursGoneRequired}
fs.writeFileSync(new URL('repousse.json',DON),JSON.stringify(R));console.log(Object.keys(R).length,'modèles qui repoussent');
