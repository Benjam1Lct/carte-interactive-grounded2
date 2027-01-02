// Les geysers de l'Abysse : ils projettent le joueur dans leur axe, à vitesse fixe ; c'est par eux qu'on monte aux étages -> donnees/geysers.json. Usage : <Paks> (après acteurs.mjs, avant fond.mjs)
import{c,ouvre,fs,DON}from'./commun.mjs';import{lireObjet}from'./classes.mjs';
const A=[0,1,2].flatMap(i=>JSON.parse(fs.readFileSync(new URL('sortie/acteurs'+i+'.json',import.meta.url)))),carte=new Map();for(const f of c.fichiers.keys())if(f.endsWith('.umap'))carte.set(f.split('/').pop().slice(0,-5),f);
const lire=(p,e)=>{try{return lireObjet(p,e)}catch(x){return x.o||{}}},R=[];
// valeurs d'origine du modèle : hauteur 800, rayon 150, vitesse 2500 (relevées dans le fichier du jeu, vitesse vérifiée sur de vrais vols)
for(const x of A){if(!/\/BP_LDI_Abyss_Geyser/.test(x.g||'')||!x.pos)continue;const p=ouvre('/Game/'+carte.get(x.f).slice(16,-5)).p,o=lire(p,p.exports[x.i]);if(o.StartsActive===false)continue;const r=o.DefaultSceneRoot??o.RootComponent,s=r>0?lire(p,p.exports[r-1]):{},[P=0,Y=0,Ro=0]=s.RelativeRotation||[],g=Math.PI/180,sp=Math.sin(P*g),cp=Math.cos(P*g),sy=Math.sin(Y*g),cy=Math.cos(Y*g),sr=Math.sin(Ro*g),cr=Math.cos(Ro*g);
  R.push({p:x.pos.map(Math.round),haut:[-(cr*sp*cy+sr*sy),cy*sr-cr*sp*sy,cr*cp].map(v=>+v.toFixed(4)),h:Math.round(o.GeyserHeight??800),r:Math.round(o.GeyserRadius??150),v:o.StreamVelocity??2500})}
fs.writeFileSync(new URL('geysers.json',DON),JSON.stringify(R));console.log(R.length,'geysers');
