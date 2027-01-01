// Calcule les trajets dans un fil à part : la carte reste fluide pendant ce temps. Le fil et sa mémoire sont rendus après 10 minutes sans demande.
import{Worker,isMainThread,parentPort}from'worker_threads';import{fileURLToPath}from'url';
let fil=null,n=0,fin=null;const attente=new Map();
if(!isMainThread&&parentPort){const{trajet}=await import('./itineraire.mjs');parentPort.on('message',({id,a,b,o})=>{let r;try{r=trajet(a,b,o)}catch(e){r={erreur:String(e.message)}}parentPort.postMessage({id,r})})}
const lache=()=>{const f=fil;fil=null;f?.terminate();for(const r of attente.values())r({erreur:'calcul interrompu'});attente.clear()};
export function chemin(a,b,o){clearTimeout(fin);fin=setTimeout(lache,6e5);fin.unref();if(!fil){const f=fil=new Worker(fileURLToPath(import.meta.url));f.unref();f.on('message',({id,r})=>{attente.get(id)?.(r);attente.delete(id)});const mort=()=>{if(fil===f)lache()};f.on('error',mort);f.on('exit',mort)}
  return new Promise(ok=>{const id=++n;attente.set(id,ok);fil.postMessage({id,a,b,o})})}
