// Relève les acteurs de jeu (lieux, insectes, stations…) avec position et réglages. Usage : node acteurs.mjs <Paks> <part> <nb>
import fs from 'fs';import{Conteneur,Paquet,objetsScript}from'./lecteur.mjs';import{lireUsmap}from'./usmap.mjs';import{Lecteur}from'./proprietes.mjs';import{classeBP,lireObjet}from'./classes.mjs';
const [,,PK,part,nb]=process.argv,ici=new URL('.',import.meta.url),schema=lireUsmap(new URL('Grounded2.usmap',ici));
const c=new Conteneur(PK+'/Augusta-Windows_0_P'),S=objetsScript(new Conteneur(PK+'/global'));
const her={},est=(n,b)=>her[n+b]??=(()=>{for(let k=n;k;k=schema.S[k]?.sup)if(k===b)return true;return false})();
const err={},rate=(m)=>{err[m]=(err[m]||0)+1};
const paq=new Map(),ouvre=g=>{if(paq.has(g))return paq.get(g);const f=g.replace(/^\/Game/,'Augusta/Content').replace(/^\/Engine/,'Engine/Content')+'.uasset',i=c.fichiers.get(f);let p=null;try{if(i!==undefined)p=new Paquet(c.lire(i),S)}catch{}paq.set(g,p);return p};
const lu=new WeakMap();
const props=(p,e)=>{let m=lu.get(p);if(!m)lu.set(p,m=new Map());if(m.has(e.i))return m.get(e.i);let r=null;
  try{const l=new Lecteur(schema,p,p.b,e.off),o=l.objet(e.classe.nom);r={o,fin:l.p}}catch(x){rate(e.classe.nom+' '+x.message.slice(0,40))}m.set(e.i,r);return r};
const lien=(p,v)=>{if(!v)return null;const r=p.idx(v);return r?.paquet||(r?.exp!==undefined?'#'+p.nom+'#'+r.exp:null)};
const CLES=['RelativeLocation','RelativeRotation','RelativeScale3D','StaticMesh','OverrideMaterials','bVisible','bHiddenInGame','SplineParams','ForwardAxis','SplineUpDir','bAbsoluteLocation'];
const effectif=(p,e,prof=0)=>{ // propriétés effectives, en remontant les modèles de Blueprint
  const r=props(p,e);const o={};if(prof<8){const t=p.ref(e.modele);if(t?.paquet){const q=ouvre(t.paquet);const x=q?.exports.find(y=>y.hash===t.hash);if(x&&x.classe?.natif&&schema.S[x.classe.nom])Object.assign(o,effectif(q,x,prof+1))}else if(t?.exp!==undefined&&t.exp!==e.i&&p.exports[t.exp]?.classe?.natif)Object.assign(o,effectif(p,p.exports[t.exp],prof+1))}
  if(r)for(const k of CLES)if(k in r.o){let v=r.o[k];if(k==='StaticMesh')v=lien(p,v);if(k==='OverrideMaterials')v=(v||[]).map(m=>lien(p,m));if(k==='SplineParams')v={...(o[k]||{}),...v};o[k]=v}
  return o};
const D=Math.PI/180;
const mat=o=>{const l=o.RelativeLocation||[0,0,0],r=o.RelativeRotation||[0,0,0],s=o.RelativeScale3D===0?[0,0,0]:o.RelativeScale3D||[1,1,1];
  const[sp,cp,sy,cy,sr,cr]=[Math.sin(r[0]*D),Math.cos(r[0]*D),Math.sin(r[1]*D),Math.cos(r[1]*D),Math.sin(r[2]*D),Math.cos(r[2]*D)];
  return[cp*cy*s[0],cp*sy*s[0],sp*s[0],(sr*sp*cy-cr*sy)*s[1],(sr*sp*sy+cr*cy)*s[1],-sr*cp*s[1],-(cr*sp*cy+sr*sy)*s[2],(cy*sr-cr*sp*sy)*s[2],cr*cp*s[2],...l]};
const mul=(a,b)=>{const r=Array(12);for(let i=0;i<4;i++)for(let j=0;j<3;j++)r[3*i+j]=a[3*i]*b[j]+a[3*i+1]*b[3+j]+a[3*i+2]*b[6+j]+(i===3?b[9+j]:0);return r}; // vecteurs lignes, comme Unreal

const R=[];let k=0;const NAT=/^(GameZoneVolume|Encounter)$/;
const plat=(p,v)=>v;
for(const [f,i] of c.fichiers){
  if(!/Augusta_Main.*\.umap$/.test(f)||k++%nb!=part)continue;const p=new Paquet(c.lire(i),S),abs=new Map();
  const absolu=(i,prof=0)=>{if(abs.has(i))return abs.get(i);const e=p.exports[i];let m=[1,0,0,0,1,0,0,0,1,0,0,0];if(e?.classe?.natif&&schema.S[e.classe.nom]&&prof<30){m=mat(effectif(p,e));const a=props(p,e)?.o.AttachParent;if(a>0)m=mul(m,absolu(a-1,prof+1))}abs.set(i,m);return m};
  const enf=new Map();for(const q of p.exports)if(q.parent>=0&&q.classe?.natif){let l=enf.get(q.parent);if(!l)enf.set(q.parent,l=[]);l.push(q)}const refs=new Map(),ref=v=>{if(!refs.has(v))refs.set(v,p.ref(v)||null);return refs.get(v)};
  for(const e of p.exports){const cl=ref(e.cls);if(!cl)continue;let nat,g=null;
    if(cl.natif){if(!NAT.test(cl.nom))continue;nat=cl.nom}else{if(!cl.paquet||/StaticMesh|^BPP_/.test(cl.nom))continue;g=cl.paquet;try{nat=classeBP(g)?.natif}catch{continue}if(!nat||/Component$/.test(nat)||!est(nat,'Actor'))continue}
    if(nat==='ItemSpawnManager')continue;let o={},er;const t0=Date.now();try{o=lireObjet(p,e)}catch(x){er=x.message;o=x.o||{}}
    const nomme=er&&enf.get(e.i)?.find(q=>q.nom==='RootComponent'&&est(q.classe.nom,'SceneComponent'));// lecture interrompue avant sa racine : on la prend par son nom, sinon l'acteur tomberait à 0, 0, 0
    const root=nomme?nomme.i:o.RootComponent>0?o.RootComponent-1:enf.get(e.i)?.find(q=>est(q.classe.nom,'SceneComponent'))?.i;
    const pos=root===undefined?null:absolu(root).slice(9).map(x=>Math.round(x));const x={f:f.split('/').pop().slice(0,-5),i:e.i,nom:e.nom,g,nat,pos};if(er)x.err=er;if(Date.now()-t0>300)console.log('lent',e.nom,Date.now()-t0);
    if(nat==='Encounter'){x.sp=(o.SpawnList||[]).map(s=>[s.ActorToSpawn,s.SpawnCount]);x.cond=o.GlobalVariableConditionalGroup?.GlobalVariableConditionals?.length||0;x.orc=o.IsOrc?1:0;x.act=o.StartActivated;x.r=o.Radius}
    else if(nat==='GameZoneVolume'){x.zone=o.ZoneData?.RowName;const br=o.BrushComponent>0?absolu(o.BrushComponent-1):null;x.m=br;
      const bs=o.BrushComponent>0&&props(p,p.exports[o.BrushComponent-1])?.o.BrushBodySetup;if(bs>0){const q=props(p,p.exports[bs-1])?.o.AggGeom;x.geo=(q?.ConvexElems||[]).map(z=>z.VertexData);x.box=q?.BoxElems}}
    else for(const n in o){const v=o[n];if(typeof v==='object'&&v&&'RowName'in v)(x.d??={})[n]=v.RowName;else if(n==='Point Of Interest Data')x.poi=p.idx(v)?.paquet;else if(v&&v.StringTableID!==undefined)(x.t??={})[n]=[v.StringTableID,v.StringID]}
    R.push(x)}
}
fs.writeFileSync(new URL('sortie/acteurs'+part+'.json',ici),JSON.stringify(R,(k,v)=>typeof v==='bigint'?String(v):v));console.log(part,R.length,R.filter(x=>!x.pos).length,'sans pos',R.filter(x=>x.err).length,'err',Object.entries(R.reduce((a,x)=>(x.err&&(a[x.nat+' '+x.err.slice(0,40)]=(a[x.nat+' '+x.err.slice(0,40)]||0)+1),a),{})).sort((a,b)=>b[1]-a[1]).slice(0,8),JSON.stringify(R.find(x=>x.poi)),JSON.stringify(R.find(x=>x.sp?.length)));
