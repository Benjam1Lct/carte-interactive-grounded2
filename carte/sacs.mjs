// Sacs à dos laissés par les joueurs à leur mort : où ils sont, à qui, et ce qu'ils contiennent.
// Trois sources : la sauvegarde (tous les sacs, mais à sa date), le jeu en direct (ceux qui sont près du joueur), et ce qu'on a retenu entre les deux.
import fs from'fs';import{fileURLToPath}from'url';
const F=fileURLToPath(new URL('sacs.json',import.meta.url));let M={};try{M=JSON.parse(fs.readFileSync(F))}catch{}
const loin=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]),meme=(a,b)=>loin(a.p,b.p)<400&&(!a.n||!b.n||a.n===b.n);
// dans l'eau un sac remonte et dérive : même joueur et même contenu, pas trop loin, c'est le même sac qui a bougé
const cont=o=>Object.entries(o||{}).sort().join(),bouge=(a,b)=>a.n===b.n&&cont(a.o)!==''&&cont(a.o)===cont(b.o)&&loin(a.p,b.p)<30000;
// un sac est repris quand son joueur en est tout près et que le jeu ne le montre plus, plusieurs lectures de suite
const PRES=1500,LECTURES=4;
export function fond(m,base,tBase,sources,t,vus){m.la=(m.la||[]).filter(s=>s.t>tBase);m.pris=(m.pris||[]).filter(s=>s.t>tBase);let change=false;
  const connus=()=>[...m.la,...base.filter(b=>!m.pris.some(x=>meme(x,b))&&!m.la.some(x=>meme(x,b)))];
  for(const{sacs,p,cle}of sources){if(!sacs||vus.get('lu '+cle)===sacs)continue;vus.set('lu '+cle,sacs);
    for(const s of sacs){// l'ancienne place d'un sac qui a bougé, sauf si un autre sac y est encore montré
      for(const c of connus())if(!meme(c,s)&&bouge(c,{...s,n:s.n||c.n})&&!sacs.some(x=>meme(x,c))&&!connus().some(x=>meme(x,s))){m.la=m.la.filter(x=>!meme(x,c));m.pris.push({p:c.p,n:c.n,t,vers:s.p});change=true;break}
      const k=m.la.findIndex(x=>meme(x,s)),av=m.la[k]||base.find(b=>meme(b,s)),n={...s,n:s.n||av?.n||'',o:s.o&&Object.keys(s.o).length?s.o:av?.o||{},t};if(k<0){m.la.push(n);change=true}else{if(JSON.stringify([m.la[k].p,m.la[k].o])!==JSON.stringify([n.p,n.o]))change=true;m.la[k]=n}const i=m.pris.findIndex(x=>meme(x,s));if(i>=0){m.pris.splice(i,1);change=true}}
    if(!p)continue;for(const c of connus()){const id=cle+c.p.join();if(loin(c.p,p)>PRES||sacs.some(s=>meme(s,c))){vus.delete(id);continue}const n=(vus.get(id)||0)+1;vus.set(id,n);if(n>=LECTURES){vus.delete(id);m.la=m.la.filter(x=>!meme(x,c));m.pris.push({p:c.p,n:c.n,t});change=true}}}
  return[connus().sort((a,b)=>(a.n||'~').localeCompare(b.n||'~','fr')||a.p[0]-b.p[0]),change]}
const vus=new Map();let ecritA=0,attend=false;
// où en est le sac qui était à cet endroit : sa place du moment, ou null s'il a été repris
export function ouSac(monde,b){let p=b;const L=M[monde]?.pris||[];for(let i=0;i<50;i++){const x=L.findLast(x=>loin(x.p,p)<400);if(!x)return p;if(!x.vers)return null;p=x.vers}return p}
export function sacs(monde,sv,sources,suit){const m=M[monde]??={},[L,change]=fond(m,sv?.sacs||[],sv?.t||0,suit?sources:[],Date.now(),vus);attend||=change;
  if(attend&&Date.now()-ecritA>3000){ecritA=Date.now();attend=false;try{fs.writeFileSync(F+'.tmp',JSON.stringify(M));fs.renameSync(F+'.tmp',F)}catch{}}
  return L.map(({p,n,o})=>({p,n,o}))}
