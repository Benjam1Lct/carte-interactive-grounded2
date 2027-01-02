// Calcule les trajets dans des fils à part : la carte reste fluide pendant ce temps. Deux fils : l'un pour les premiers tracés, jamais retenu par l'autre, qui fait les longues recherches. Rendus après 10 minutes sans demande.
import{Worker,isMainThread,parentPort}from'worker_threads';import{fileURLToPath}from'url';
const F=[0,1].map(()=>({fil:null,fin:null,attente:new Map()}));let n=0;const su=new Map();// su : passages trouvés par un fil, donnés aussi à l'autre
if(!isMainThread&&parentPort){const{trajet,suivant,trouves,apprend,prepare,bati}=await import('./itineraire.mjs');parentPort.on('message',({id,a,b,o,L,appr,pret,bat})=>{if(bat)return void bati(bat);if(pret)return prepare();if(appr)return apprend(appr);let r;try{r=L?suivant(a,b,L,o):trajet(a,b,o)}catch(e){r={erreur:String(e.message)}}parentPort.postMessage({id,r,appr:trouves()})})}
const lache=x=>{const f=x.fil;x.fil=null;f?.terminate();for(const r of x.attente.values())r({erreur:'calcul interrompu'});x.attente.clear()};
function ouvre(k){const x=F[k];clearTimeout(x.fin);x.fin=setTimeout(lache,6e5,x);x.fin.unref();if(x.fil)return x;const f=x.fil=new Worker(fileURLToPath(import.meta.url));f.unref();if(su.size)f.postMessage({appr:[...su]});if(BA.length)f.postMessage({bat:BA});
  f.on('message',({id,r,appr})=>{if(appr?.length){if(su.size>3000)su.clear();for(const[c,v]of appr)su.set(c,v);F[1-k].fil?.postMessage({appr})}x.attente.get(id)?.(r);x.attente.delete(id)});const mort=()=>{if(x.fil===f)lache(x)};f.on('error',mort);f.on('exit',mort);return x}
// quelqu'un joue : le plan des chemins (3 s à lire) est prêt avant qu'on le demande
export const chauffe=()=>{const neuf=!F[0].fil,x=ouvre(0);if(neuf)x.fil.postMessage({pret:1})};
// avec L : lequel de ces endroits prendre ensuite
export const prochain=(a,de,L,o)=>chemin(a,de,o,L);
export function chemin(a,b,o,L){const x=ouvre(o?.vite&&!L?0:1);return new Promise(ok=>{const id=++n;x.attente.set(id,ok);x.fil.postMessage({id,a,b,o,L})})}
// constructions des joueurs, lues en direct : les deux fils en tiennent compte (seulement quand elles changent)
let BA=[],BS='';export const batir=L=>{if(!Array.isArray(L))return false;const s=JSON.stringify(L);if(s===BS)return false;const neuf=!!BS||L.length>0;BS=s;BA=L;for(const x of F)x.fil?.postMessage({bat:L});return neuf};
