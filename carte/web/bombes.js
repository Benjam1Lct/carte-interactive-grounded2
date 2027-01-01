// Passages à casser : ce qui marche (types de dégâts lus dans le jeu) et ce que le joueur a, sait fabriquer ou doit encore débloquer. Sert au site et au guide en jeu.
const CASSE={roche:['Bomb','BombSticky','BombSour','BombSourUnique','ArrowBomb'],racines:['Bomb','BombSticky','BombSour','BombSourUnique'],rouille:['BombSour','BombSourUnique'],patate:['BombSticky','BombSour','BombSourUnique','ArrowBomb'],glace:['Bomb','BombSticky','BombSour','BombSourUnique','ArrowBomb']};
const NOM={Bomb:'Merguez’plosif',BombSticky:'Éclabousseur',BombSour:'Banger corrosif',BombSourUnique:'Horizon des événements',ArrowBomb:'Flèche explosive'};
const REC={Bomb:['Bomb','BombWorkbench'],BombSticky:['BombSticky','BombStickyWorkbench'],BombSour:['BombSour','BombSourWorkbench']},OU={Bomb:'SUPER disque optique volé',BombSticky:'SUPER disque optique du centre réseau'};
export const QUOI={roche:'Roche fissurée',racines:'Racines mortes',rouille:'Rouille',glace:'Bloc de glace',patate:'Patate pourrie'};
// B : barrière [sorte, centre…] ; sac : { objet: nombre } ou null si inconnu ; coffres : [{ o, n }] ; rec : recettes connues
// -> { a : 2 prêt, 1 à fabriquer ou à prendre, 0 rien, -1 inconnu ; court : en jeu ; long : sur la fiche }
export function besoin(sorte,{sac,coffres=[],rec=[]}={}){const L=CASSE[sorte],q=QUOI[sorte];if(!L)return null;const K=new Set(rec);
  if(sorte==='glace')return{a:2,court:q+' : casse-le au marteau',long:q+' sur le chemin : casse-le au marteau ou avec un explosif.'};
  const plus=sorte==='racines'?' Une fourmi soldate que tu montes peut aussi les casser.':sorte==='patate'?' Le Merguez’plosif est trop faible : il faut un explosif de niveau 2.':'';// niveaux lus dans le jeu
  const ai=sac&&L.find(k=>sac[k]>0);if(ai)return{a:2,court:`${q} : ${NOM[ai]} (tu en as ${sac[ai]})`,long:`${q} sur le chemin : utilise ton ${NOM[ai]}, tu en as ${sac[ai]} dans ton sac.${plus}`};
  const c=L.map(k=>[k,coffres.reduce((s,x)=>s+(x.o?.[k]||0),0),coffres.find(x=>x.o?.[k])?.n]).find(x=>x[1]>0);
  if(c)return{a:1,court:`${q} : prends ${NOM[c[0]]} dans vos coffres`,long:`${q} sur le chemin : ${sac?'pas de bombe dans ton sac, mais ':''}vous en avez ${c[1]} au coffre${c[2]?` « ${c[2]} »`:''} (${NOM[c[0]]}).${plus}`};
  if(!K.size)return{a:-1,court:`${q} : il faut ${NOM[L[0]]}`,long:`${q} sur le chemin : il faut ${L.slice(0,3).filter(k=>REC[k]).map(k=>NOM[k]).join(', ')}.${plus}`};
  const f=L.find(k=>REC[k]?.some(r=>K.has(r)));if(f)return{a:1,court:`${q} : fabrique ${NOM[f]}`,long:`${q} sur le chemin : ${sac?'pas de bombe dans ton sac, mais ':''}vous savez fabriquer ${NOM[f]} à l’établi : prends-en avant de partir.${plus}`};
  return{a:0,court:`${q} : ${NOM[L[0]]} pas encore débloqué`,long:`${q} sur le chemin : il faut ${NOM[L[0]]}, et vous n’avez pas encore débloqué la recette${OU[L[0]]?` (${OU[L[0]]})`:''}.${plus}`}}
// un seul message par sorte de passage, le plus gênant d'abord
export const besoins=(sortes,ctx)=>[...new Set(sortes)].map(s=>({s,n:sortes.filter(x=>x===s).length,...besoin(s,ctx)})).filter(x=>x.court).sort((a,b)=>a.a-b.a);
