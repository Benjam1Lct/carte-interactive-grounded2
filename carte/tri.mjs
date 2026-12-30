// Fait le tri du décor 3D à la place des appareils légers (iPad) : ils n'ont plus à charger tout le parc en mémoire.
// Le travailleur n'existe que pendant l'usage : il s'arrête après 3 minutes sans demande.
import{Worker}from'worker_threads';import path from'path';import{fileURLToPath}from'url';
const ici=path.dirname(fileURLToPath(import.meta.url)),CODE=`
const{parentPort,workerData:d}=require('worker_threads'),fs=require('fs');
globalThis.fetch=async n=>({json:async()=>JSON.parse(fs.readFileSync(n)),arrayBuffer:async()=>{const b=fs.readFileSync(n);return b.buffer.slice(b.byteOffset,b.byteOffset+b.length)}});
globalThis.postMessage=(m,t)=>parentPort.postMessage(m,t);(0,eval)(fs.readFileSync(d.src,'utf8'));
parentPort.on('message',m=>globalThis.onmessage({data:m}));globalThis.onmessage({data:{t:'init',base:d.base}});`;
let w=null,pret,fin=0,n=0;const att=new Map();
function lancer(){const W=new Worker(CODE,{eval:true,workerData:{src:path.join(ici,'web/tri.js'),base:path.join(ici,'donnees')+path.sep}});w=W;
  pret=new Promise((ok,ko)=>{W.on('message',m=>{if(m.t==='pret')return ok(m.n);att.get(m.id)?.ok(m);att.delete(m.id)});const mort=e=>{ko(e);if(w===W)w=null;for(const x of att.values())x.ko(e);att.clear()};W.on('error',mort);W.on('exit',()=>mort(Error('tri arrêté')))});pret.catch(()=>{})}
export async function tri(q){if(!w)lancer();const W=w;clearTimeout(fin);fin=setTimeout(()=>{if(w){const x=w;w=null;x.terminate()}},180000);fin.unref?.();const total=await pret;
  if(q.t==='init')return Buffer.from(new Int32Array([total]).buffer);
  const N=(v,a,b)=>{if(!Number.isFinite(v)||v<a||v>b)throw Error('tri');return v},L=(v,n)=>{if(!Array.isArray(v)||v.length!==n)throw Error('tri');return v.map(x=>N(x,-1e12,1e12))};
  const m={t:'tri',id:++n,oeil:L(q.oeil,3),plans:L(q.plans,20),ech:N(q.ech,1,1e5),budget:N(q.budget,1,6e6),tol:N(q.tol,.1,1e3),mini:N(q.mini,1,1e3),coupe:N(q.coupe,-1e12,1e12),bas:N(q.bas,-1e12,1e12),vue:N(q.vue,0,2)};
  const d=await new Promise((ok,ko)=>{att.set(m.id,{ok,ko});W.postMessage(m)});
  // en-tête de 7 nombres, puis la liste et les deux tableaux de positions
  return Buffer.concat([Buffer.from(new Float32Array([d.L.length,d.A.length,d.As.length,d.n,d.tri,d.seuil,d.tol]).buffer),Buffer.from(new Float32Array(d.L).buffer),Buffer.from(d.A.buffer),Buffer.from(d.As.buffer)])}
