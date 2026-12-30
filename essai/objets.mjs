// Relève tous les points d'apparition d'objets -> sortie/objets.json
import fs from 'fs';import{Conteneur,Paquet,objetsScript}from'./lecteur.mjs';import{lireUsmap}from'./usmap.mjs';import{Lecteur}from'./proprietes.mjs';
const PK=process.argv[2],ici=new URL('.',import.meta.url);const schema=lireUsmap(new URL('Grounded2.usmap',ici));
const c=new Conteneur(PK+'/Augusta-Windows_0_P'),S=objetsScript(new Conteneur(PK+'/global'));
const p=new Paquet(c.lire(c.fichiers.get('Augusta/Content/_Augusta/Levels/Augusta_Main/Augusta_Main.umap')),S);
const e=p.exports.find(e=>e.classe?.nom==='BP_ItemSpawnManager');
const l=new Lecteur(schema,p,p.b,e.off),o=l.objet('ItemSpawnManager',[{nom:'composant',t:'Object'}]);
const nomDe=i=>i?p.idx(i)?.nom:null,r=[];
for(const [g,v] of o.ItemSpawnGroups)for(const d of v.SpawnPointDatas||[]){const t=d.SpawnTransform||{};r.push({groupe:nomDe(g),objet:nomDe(d.ItemSpawnData),chemin:d.ItemSpawnData?p.idx(d.ItemSpawnData)?.paquet:null,pos:(t.Translation||[0,0,0]).map(x=>+x.toFixed(1)),rot:t.Rotation||[0,0,0,1],ech:t.Scale3D||[1,1,1],id:d.Guid,version:d.VersionAdded?['Major','Minor','Patch'].map(k=>d.VersionAdded[k]||0).join('.'):null})}
fs.mkdirSync(new URL('sortie/',ici),{recursive:true});fs.writeFileSync(new URL('sortie/objets.json',ici),JSON.stringify(r));
console.log('points',r.length,'octets lus',l.p-e.off,'/',e.taille,'groupes',o.ItemSpawnGroups.length,'types',new Set(r.map(x=>x.objet)).size);
