import fs from 'fs';import{Conteneur,Paquet,objetsScript}from'./lecteur.mjs';import{lireUsmap}from'./usmap.mjs';import{Lecteur}from'./proprietes.mjs';
export const PK=process.argv[2],ici=new URL('.',import.meta.url),DON=new URL(process.env.CARTE_DON||'../carte/donnees/',ici);
export const schema=lireUsmap(new URL('Grounded2.usmap',ici)),c=new Conteneur(PK+'/Augusta-Windows_0_P'),S=objetsScript(new Conteneur(PK+'/global'));
const cartes={};for(const f of c.fichiers.keys())if(f.endsWith('.umap'))cartes[f.split('/').pop().slice(0,-5)]??=f;
export const chemin=g=>{const f=g.replace(/^\/Game\//,'Augusta/Content/').replace(/^\/Engine\//,'Engine/Content/')+'.uasset';return c.vrai(f)||cartes[g.split('/').pop()]};
const memo=new Map();export const ouvre=g=>{if(memo.has(g))return memo.get(g);const f=chemin(g);let r=null;if(f)r={p:new Paquet(c.lire(c.fichiers.get(f)),S),f};if(memo.size>400)memo.clear();memo.set(g,r);return r};
export const objet=(p,e,t=e.classe.nom)=>new Lecteur(schema,p,p.b,e.off).objet(t);
export const json=(n,o)=>o===undefined?JSON.parse(fs.readFileSync(new URL(n,ici))):fs.writeFileSync(new URL(n,ici),JSON.stringify(o));
export{Lecteur,fs,Paquet};
