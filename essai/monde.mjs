// Extrait tout le décor placé : transformations finales par (maillage + matériaux). Usage : node monde.mjs <Paks> <part> <nb>
import fs from 'fs';import{Conteneur,Paquet,objetsScript}from'./lecteur.mjs';import{decompress}from'../outils/ooz-wasm/package/index.js';import{lireUsmap}from'./usmap.mjs';import{Lecteur}from'./proprietes.mjs';
const [,,PK,part,nb]=process.argv,ici=new URL('.',import.meta.url),schema=lireUsmap(new URL('Grounded2.usmap',ici));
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
const instances=(p,e,prof=0)=>{ // positions des copies ; vides dans le niveau pour les salles préfabriquées, on remonte alors au modèle
  const b=p.b,fin=props(p,e)?.fin;for(let z=fin+8;z<fin+80&&z+8<b.length;z+=1){const x=b.readUInt32LE(z+4);if(b.readUInt32LE(z)===128&&x>0&&z+8+128*x<=e.off+e.taille)return{b,q:z+8,nb:x,mod:prof>0}}
  if(prof<8){const t=p.ref(e.modele);if(t?.paquet){const q=ouvre(t.paquet),x=q?.exports.find(y=>y.hash===t.hash);if(x&&/InstancedStaticMeshComponent$/.test(x.classe?.nom||''))return instances(q,x,prof+1)}}return{q:-1,nb:0}};
const D=Math.PI/180;
const mat=o=>{const l=o.RelativeLocation||[0,0,0],r=o.RelativeRotation||[0,0,0],s=o.RelativeScale3D===0?[0,0,0]:o.RelativeScale3D||[1,1,1];
  const[sp,cp,sy,cy,sr,cr]=[Math.sin(r[0]*D),Math.cos(r[0]*D),Math.sin(r[1]*D),Math.cos(r[1]*D),Math.sin(r[2]*D),Math.cos(r[2]*D)];
  return[cp*cy*s[0],cp*sy*s[0],sp*s[0],(sr*sp*cy-cr*sy)*s[1],(sr*sp*sy+cr*cy)*s[1],-sr*cp*s[1],-(cr*sp*cy+sr*sy)*s[2],(cy*sr-cr*sp*sy)*s[2],cr*cp*s[2],...l]};
const mul=(a,b)=>{const r=Array(12);for(let i=0;i<4;i++)for(let j=0;j<3;j++)r[3*i+j]=a[3*i]*b[j]+a[3*i+1]*b[3+j]+a[3*i+2]*b[6+j]+(i===3?b[9+j]:0);return r}; // vecteurs lignes, comme Unreal
const G=new Map(),aj=(cle,v)=>{let g=G.get(cle);if(!g)G.set(cle,g=[]);for(const x of v)g.push(x)};
let k=0,n={},sols=[],hlod=[],decals=[],anim=[],feux=[],eaux=[],perdu={};
const maillageEau=(p,e)=>{const B=[],b=p.b;for(let q=e.off;q<e.off+e.taille-40&&B.length<2;q++){if(b.readUInt32LE(q)!==0x9e2a83c1||b.readUInt32LE(q+4)!==0x22222222)continue;const pas=Number(b.readBigUInt64LE(q+8)),brut=Number(b.readBigUInt64LE(q+25)),nb=Math.ceil(brut/pas);let t=q+33,d=t+16*nb;const L=[];for(let i=0;i<nb;i++,t+=16){const a=Number(b.readBigUInt64LE(t)),u=Number(b.readBigUInt64LE(t+8));L.push(Buffer.from(decompress(b.subarray(d,d+a),u)));d+=a}B.push(Buffer.concat(L));q=d-1}
  const[v,f]=B,r=[];if(!f||v.length%24||f.length%12)throw Error('eau '+v?.length+' '+f?.length);for(let i=0;i<f.length;i+=4){const k=f.readInt32LE(i);if(k<0||24*k>=v.length)continue;r.push(v.readDoubleLE(24*k),v.readDoubleLE(24*k+8),v.readDoubleLE(24*k+16))}return r};const perd=(r,m,p,e,x=1)=>{const q=r+' | '+(m||'?')+' | '+(p.exports[e.parent]?.classe?.nom);const z=perdu[q]??={n:0,ex:p.nom.split('/').pop()+'#'+e.i};z.n+=x};
for(const [f,i] of c.fichiers){
  if(!/Augusta_Main.*\.umap$/.test(f)||k++%nb!=part)continue;const p=new Paquet(c.lire(i),S),abs=new Map();
  const absolu=(i,prof=0)=>{if(abs.has(i))return abs.get(i);const e=p.exports[i];let m=[1,0,0,0,1,0,0,0,1,0,0,0];if(e?.classe?.natif&&schema.S[e.classe.nom]&&prof<30){m=mat(effectif(p,e));const a=props(p,e)?.o.AttachParent;if(a>0)m=mul(m,absolu(a-1,prof+1))}abs.set(i,m);return m};
  for(const e of p.exports){const t=e.classe?.natif&&e.classe.nom;if(!t||!schema.S[t])continue;
    const act=p.exports[e.parent],hl=act?.classe?.nom==='WorldPartitionHLOD';
    if(t==='LandscapeComponent'){sols.push({f,i:e.i,m:absolu(e.i),a:act.i});continue}
    if(t==='DecalComponent'){const o=effectif(p,e);if(o.bVisible===false||o.bVisible===0||o.bHiddenInGame||!o.DecalMaterial){perd('décalque',o.DecalMaterial,p,e);continue}decals.push([o.DecalMaterial,o.DecalSize||[128,256,256],absolu(e.i)]);continue}
    if(/^(Point|Spot|Rect)LightComponent$/.test(t)){const o=effectif(p,e);if(o.bVisible===false||o.bVisible===0||o.bHiddenInGame||o.bAffectsWorld===false||o.Intensity===0)continue;feux.push([t[0],o.LightColor||[255,255,255,255],o.Intensity??5000,o.AttenuationRadius??1000,t[0]==='S'?o.OuterConeAngle??44:0,absolu(e.i),String(o.IntensityUnits??''),o.bUseTemperature?o.Temperature||6500:0,act?.classe?.nom]);continue}
    if(t==='DynamicMeshComponent'){const o=effectif(p,e);if(o.MeshObject>0)try{eaux.push([o.BaseMaterials||[],absolu(e.i),maillageEau(p,p.exports[o.MeshObject-1])])}catch(x){rate(x.message.slice(0,40))}}
    if(est(t,'SkinnedMeshComponent')||est(t,'GeometryCacheComponent')||est(t,'DynamicMeshComponent')){const o=effectif(p,e),g=o.SkeletalMeshAsset||o.SkinnedAsset||o.SkeletalMesh||o.GeometryCache;if(o.bVisible===false||o.bVisible===0||o.bHiddenInGame){perd('animé caché',g,p,e);continue}anim.push([g||null,o.OverrideMaterials||[],absolu(e.i),t,act?.classe?.nom,p.nom.split('/').pop()+'#'+e.i]);continue}
    if(!est(t,'StaticMeshComponent')||t==='LandscapeNaniteComponent')continue;
    if(hl){if(t==='StaticMeshComponent'){const r=props(p,e);const g=r&&p.idx(r.o.StaticMesh);if(g?.exp!==undefined)hlod.push({f,mesh:g.exp,couche:/Landscape|Merged|Splines/.exec(act.nom)?.[0],m:absolu(e.i)})}continue}
    const o=effectif(p,e);if(!o.StaticMesh||o.StaticMesh[0]==='#'){perd('sans mesh',o.StaticMesh,p,e);n['sans mesh']=(n['sans mesh']||0)+1;continue}
    if(o.bVisible===false||o.bVisible===0||o.bHiddenInGame){perd(o.bHiddenInGame?'caché en jeu':'invisible',o.StaticMesh,p,e);n.caché=(n.caché||0)+1;continue}
    const m=absolu(e.i),cle=o.StaticMesh+'|'+(o.OverrideMaterials||[]).map(x=>x||'').join(',');
    if(est(t,'InstancedStaticMeshComponent')){let{b,q,nb,mod}=instances(p,e);if(mod&&q>=0)n['préfabriqué']=(n['préfabriqué']||0)+nb;
      if(q<0){perd('ISM vide',o.StaticMesh,p,e);n['ISM vide']=(n['ISM vide']||0)+1;continue}
      for(let j=0;j<nb;j++,q+=128){const d=z=>b.readDoubleLE(q+8*z),u=[d(0),d(1),d(2),d(4),d(5),d(6),d(8),d(9),d(10),d(12),d(13),d(14)];if(d(15)!==1){rate('matrice');break}aj(cle,mul(u,m))}n[t]=(n[t]||0)+nb;continue}
    if(t==='SplineMeshComponent'){const s=o.SplineParams||{},v2=h=>typeof h==='string'?[Buffer.from(h,'hex').readDoubleLE(0),Buffer.from(h,'hex').readDoubleLE(8)]:h===0?[0,0]:null,v3=h=>h||[0,0,0];
      aj('S'+({X:0,Y:1,Z:2}[/[XYZ]$/.exec(String(o.ForwardAxis))?.[0]]??(o.ForwardAxis|0))+'|'+cle,[...m,...v3(s.StartPos),...v3(s.StartTangent),...v3(s.EndPos),...v3(s.EndTangent),...(v2(s.StartScale)||[1,1]),...(v2(s.EndScale)||[1,1]),s.StartRoll||0,s.EndRoll||0,...v3(o.SplineUpDir||[0,0,1])]);n[t]=(n[t]||0)+1;continue}
    aj(cle,m);n[t]=(n[t]||0)+1;
  }
}
const cles=[...G.keys()],tot=[...G.values()].reduce((a,g)=>a+g.length,0),bin=new Float32Array(tot);let q=0;const table=cles.map(k=>{const g=G.get(k);bin.set(g,q);const r=[k,q,g.length];q+=g.length;return r});
fs.writeFileSync(new URL('sortie/monde'+part+'.bin',ici),Buffer.from(bin.buffer));fs.writeFileSync(new URL('sortie/monde'+part+'.json',ici),JSON.stringify({table,sols,hlod,decals,anim,feux,eaux}));fs.writeFileSync(new URL('sortie/perdu'+part+'.json',ici),JSON.stringify(perdu));
console.log('part',part,'groupes',cles.length,n,'sols',sols.length,'hlod',hlod.length,'décalques',decals.length,'animés',anim.length,Object.entries(err).sort((a,b)=>b[1]-a[1]).slice(0,8));
