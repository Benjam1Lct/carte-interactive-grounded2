import{c,ouvre,schema,json,objet,Paquet,S,fs,chemin}from'./commun.mjs';import{classeBP,lireObjet,defauts}from'./classes.mjs';import{table}from'./tables.mjs';const J=o=>JSON.stringify(o,(k,v)=>k==='p'?undefined:typeof v==='bigint'?String(v):v);
// textes FR par table
const T={};for(const r of Array.from({length:40},(_,i)=>i+1)){const p=ouvre(`/Game/Exported/Release_0_${r}/Localized/frfr/Text/Text_frfr`)?.p;if(!p)continue;for(const[k,t]of objet(p,p.exports[0]).StringTables)for(const[i,e]of t.Entries)if(e.DefaultText)(T[k]??={})[i]=e.DefaultText}
fs.writeFileSync('sortie/textes.json',JSON.stringify(T));
