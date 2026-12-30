// Pose le vrai modèle 3D de chaque objet créé par le jeu en cours de partie (dents, coffres, notes, champignons…). Usage : node apparus.mjs <Paks> -> sortie/monde4.*
import fs from 'fs';import{Conteneur,Paquet,objetsScript}from'./lecteur.mjs';import{decompress}from'../outils/ooz-wasm/package/index.js';import{lireUsmap}from'./usmap.mjs';import{Lecteur}from'./proprietes.mjs';
const [,,PK]=process.argv,ici=new URL('.',import.meta.url),schema=lireUsmap(new URL('Grounded2.usmap',ici));
const c=new Conteneur(PK+'/Augusta-Windows_0_P'),S=objetsScript(new Conteneur(PK+'/global'));
const her={},est=(n,b)=>her[n+b]??=(()=>{for(let k=n;k;k=schema.S[k]?.sup)if(k===b)return true;return false})();
const err={},rate=(m)=>{err[m]=(err[m]||0)+1};
const paq=new Map(),ouvre=g=>{if(paq.has(g))return paq.get(g);const f=g.replace(/^\/Game/,'Augusta/Content').replace(/^\/Engine/,'Engine/Content')+'.uasset',i=c.fichiers.get(f);let p=null;try{if(i!==undefined)p=new Paquet(c.lire(i),S)}catch{}paq.set(g,p);return p};
const lu=new WeakMap();
const props=(p,e)=>{let m=lu.get(p);if(!m)lu.set(p,m=new Map());if(m.has(e.i))return m.get(e.i);let r=null;
  try{const l=new Lecteur(schema,p,p.b,e.off),o=l.objet(e.classe.nom);r={o,fin:l.p}}catch(x){rate(e.classe.nom+' '+x.message.slice(0,40))}m.set(e.i,r);return r};
const lien=(p,v)=>{if(!v)return null;const r=p.idx(v);return r?.paquet||(r?.exp!==undefined?'#'+p.nom+'#'+r.exp:null)};
const CLES=['RelativeLocation','RelativeRotation','RelativeScale3D','StaticMesh','OverrideMaterials','bVisible','bHiddenInGame','SplineParams','ForwardAxis','SplineUpDir','bAbsoluteLocation','DecalMaterial','DecalSize','SkeletalMesh','SkeletalMeshAsset','SkinnedAsset','GeometryCache','bUseAttachParentBound','LightColor','Intensity','AttenuationRadius','InnerConeAngle','OuterConeAngle','bAffectsWorld','IntensityUnits','bUseTemperature','Temperature','MeshObject','BaseMaterials'];
const effectif=(p,e,prof=0)=>{ // propriétés effectives, en remontant les modèles de Blueprint
  const r=props(p,e);const o={};if(prof<8){const t=p.ref(e.modele);if(t?.paquet){const q=ouvre(t.paquet);const x=q?.exports.find(y=>y.hash===t.hash);if(x&&x.classe?.natif&&schema.S[x.classe.nom])Object.assign(o,effectif(q,x,prof+1))}else if(t?.exp!==undefined&&t.exp!==e.i&&p.exports[t.exp]?.classe?.natif)Object.assign(o,effectif(p,p.exports[t.exp],prof+1))}
  if(r)for(const k of CLES)if(k in r.o){let v=r.o[k];if(/^(StaticMesh|DecalMaterial|SkeletalMesh|SkeletalMeshAsset|SkinnedAsset|GeometryCache)$/.test(k))v=lien(p,v);if(k==='OverrideMaterials'||k==='BaseMaterials')v=(v||[]).map(m=>lien(p,m));if(k==='SplineParams')v={...(o[k]||{}),...v};o[k]=v}
  return o};
const D=Math.PI/180;
const mat=o=>{const l=o.RelativeLocation||[0,0,0],r=o.RelativeRotation||[0,0,0],s=o.RelativeScale3D===0?[0,0,0]:o.RelativeScale3D||[1,1,1];
  const[sp,cp,sy,cy,sr,cr]=[Math.sin(r[0]*D),Math.cos(r[0]*D),Math.sin(r[1]*D),Math.cos(r[1]*D),Math.sin(r[2]*D),Math.cos(r[2]*D)];
  return[cp*cy*s[0],cp*sy*s[0],sp*s[0],(sr*sp*cy-cr*sy)*s[1],(sr*sp*sy+cr*cy)*s[1],-sr*cp*s[1],-(cr*sp*cy+sr*sy)*s[2],(cy*sr-cr*sp*sy)*s[2],cr*cp*s[2],...l]};
const mul=(a,b)=>{const r=Array(12);for(let i=0;i<4;i++)for(let j=0;j<3;j++)r[3*i+j]=a[3*i]*b[j]+a[3*i+1]*b[3+j]+a[3*i+2]*b[6+j]+(i===3?b[9+j]:0);return r}; // vecteurs lignes, comme Unreal
import{classeBP,defauts}from'./classes.mjs';
const G=new Map(),aj=(cle,v)=>{let g=G.get(cle);if(!g)G.set(cle,g=[]);for(const x of v)g.push(x)},base=x=>x&&!/^None/.test(x)?x.split('.')[0]:null,anim=[],feux=[],n={},vides={};
// morceaux visibles d'une classe Blueprint : [type, modèle, matières, transformation par rapport à l'objet]
const memo=new Map();const morceaux=g=>{if(memo.has(g))return memo.get(g);const N=new Map(),X=(k)=>{let x=N.get(k);if(!x)N.set(k,x={k});return x};let racine=null;
  for(const q of[...(classeBP(g)?.chaine||[])].reverse()){const p=ouvre(q);if(!p)continue;const df=p.exports.find(e=>/^Default__/.test(e.nom));
    for(const e of p.exports){if(!e.classe?.natif||!schema.S[e.classe.nom])continue;
      if(est(e.classe.nom,'SceneComponent')){const k=e.nom.replace(/_GEN_VARIABLE$/,''),x=X(k);x.t=e.classe.nom;x.o={...(x.o||{}),...effectif(p,e)};if(df&&e.parent===df.i){const a=props(p,e)?.o.AttachParent;if(a>0)x.pere=p.exports[a-1].nom.replace(/_GEN_VARIABLE$/,'')}}}
    for(const e of p.exports)if(e.classe?.nom==='SCS_Node'){const o=props(p,e)?.o;if(!o)continue;const k=String(o.InternalVariableName),x=X(k);if(o.ParentComponentOrVariableName&&!/^None$/.test(o.ParentComponentOrVariableName))x.pere=String(o.ParentComponentOrVariableName);else if(!x.enfant&&!racine&&x.t)racine=k;
      for(const c of o.ChildNodes||[]){const y=p.exports[c-1],w=y&&props(p,y)?.o;if(w){const z=X(String(w.InternalVariableName));z.pere=k;z.enfant=1}}}
    if(racine&&N.get(racine)?.pere)racine=[...N.values()].find(x=>x.t&&!x.pere)?.k||null}
  const abs=(k,d=0)=>{const x=N.get(k);if(!x||!x.t||d>20)return[1,0,0,0,1,0,0,0,1,0,0,0];const m=mat(x.o||{});return x.pere&&x.pere!==k&&N.has(x.pere)?mul(m,abs(x.pere,d+1)):m};
  const r=[];for(const x of N.values()){if(!x.t||x.o.bVisible===false||x.o.bVisible===0||x.o.bHiddenInGame)continue;const o=x.o;
    if(est(x.t,'StaticMeshComponent')){if(o.StaticMesh&&o.StaticMesh[0]!=='#')r.push(['m',o.StaticMesh,o.OverrideMaterials||[],abs(x.k)])}
    else if(est(x.t,'SkinnedMeshComponent')){const g=o.SkeletalMeshAsset||o.SkinnedAsset||o.SkeletalMesh;if(g)r.push(['a',g,o.OverrideMaterials||[],abs(x.k),x.t])}
    else if(/^(Point|Spot|Rect)LightComponent$/.test(x.t)&&o.bAffectsWorld!==false&&o.Intensity!==0)r.push(['l',o,x.t,abs(x.k)])}
  memo.set(g,r);return r};
const quat=(q,s,t)=>{const[x,y,z,w]=q;return[(1-2*(y*y+z*z))*s[0],2*(x*y+z*w)*s[0],2*(x*z-y*w)*s[0],2*(x*y-z*w)*s[1],(1-2*(x*x+z*z))*s[1],2*(y*z+x*w)*s[1],2*(x*z+y*w)*s[2],2*(y*z-x*w)*s[2],(1-2*(x*x+y*y))*s[2],...t]};
const O=JSON.parse(fs.readFileSync(new URL('sortie/objets.json',ici)));
for(const o of O){if(!o.chemin)continue;const g=(defauts(o.chemin).BlueprintPool?.v||[]).map(base).filter(Boolean)[0];let M=[];try{M=g?morceaux(g):[]}catch(x){rate(x.message.slice(0,60))}
  if(!M.some(x=>x[0]!=='l')){const v=vides[o.objet]??=[0,g];v[0]++}
  const T=quat(o.rot,o.ech,o.pos);for(const[t,a,b,m,c]of M){const u=mul(m,T);if(t==='m'){aj(a+'|'+b.map(x=>x||'').join(','),u);n.modèles=(n.modèles||0)+1}else if(t==='a'){anim.push([a,b,u,c,o.objet,'apparu']);n.animés=(n.animés||0)+1}
    else{feux.push([b[0],a.LightColor||[255,255,255,255],a.Intensity??5000,a.AttenuationRadius??1000,b[0]==='S'?a.OuterConeAngle??44:0,u,String(a.IntensityUnits??''),a.bUseTemperature?a.Temperature||6500:0,o.objet]);n.lumières=(n.lumières||0)+1}}}
const cles=[...G.keys()],tot=[...G.values()].reduce((a,g)=>a+g.length,0),bin=new Float32Array(tot);let q=0;const table=cles.map(k=>{const g=G.get(k);bin.set(g,q);const r=[k,q,g.length];q+=g.length;return r});
fs.writeFileSync(new URL('sortie/monde4.bin',ici),Buffer.from(bin.buffer));fs.writeFileSync(new URL('sortie/monde4.json',ici),JSON.stringify({table,sols:[],hlod:[],decals:[],anim,feux,eaux:[]}));
console.log('objets',O.length,'maillages différents',cles.length,n,err);console.log('sans modèle :',Object.entries(vides).sort((a,b)=>b[1][0]-a[1][0]).map(([k,v])=>k.replace('SD_Augusta_','')+' '+v[0]+' '+(v[1]||'').split('/').pop()).join(', '));
