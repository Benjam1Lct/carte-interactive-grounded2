import{c,ouvre,schema,json,objet,fs}from'./commun.mjs';import{classeBP,defauts,lireObjet}from'./classes.mjs';import{table}from'./tables.mjs';
const T=json('sortie/textes.json')['game/harvestnodes'];const M={};const hv=table('/Game/Blueprints/DataTables/Table_AllHarvestNodes');
for(const[k,v]of hv.L){const g=v.PlacementData?.Actor?.split('.')[0];if(!g||g==='None')continue;let ch=[];try{ch=classeBP(g)?.chaine||[]}catch{}
 for(const q of ch){const{p}=ouvre(q);for(const e of p.exports)if(/StaticMeshComponent/.test(e.classe?.nom||'')){try{const o=objet(p,e);const m=o.StaticMesh&&p.idx(o.StaticMesh)?.paquet;if(m&&!/BasicShapes/.test(m))(M[m]??=new Set()).add(k)}catch{}}}}
fs.writeFileSync('sortie/maillage_noeud.json',JSON.stringify(Object.fromEntries(Object.entries(M).map(([k,v])=>[k,[...v]]))));
