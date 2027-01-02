// Formes solides des constructions que les joueurs posent (murs, sols, escaliers, meubles…) -> donnees/constructions.bin + constructions.json, par nom de modèle.
// La carte lit en direct quels modèles sont posés et où (direct.py) ; ces formes disent ce qui arrête vraiment le joueur. Usage : <Paks>
import{c,ouvre,fs,DON}from'./commun.mjs';import{lireObjet}from'./classes.mjs';import{LIBRE,simple}from'./collision.mjs';
const ICI=/^Augusta\/Content\/(Art\/Items|_Dev\/Art|_Augusta\/Art|Releases\/[^/]+\/Art(\/Items)?)\/Buildings\//,jeu=f=>'/Game/'+f.slice(16,-7);
const L=[],R={},st={};let pos=0;for(const f of c.fichiers.keys()){if(!f.endsWith('.uasset')||!ICI.test(f))continue;const n=f.split('/').pop().slice(0,-7);if(R[n])continue;let o=null;try{o=ouvre(jeu(f))}catch{}const e=o?.p.exports.find(e=>/BodySetup$/.test(e.classe?.nom||''));if(!e||!o.p.exports.some(e=>e.classe?.nom==='StaticMesh'))continue;
  let b=null;try{b=lireObjet(o.p,e)}catch(x){b=x.o||null}let k='boite';// sans réglage lisible : la boîte du modèle, lue en direct
  if(b){const pr=b.DefaultInstance?.CollisionProfileName||'BlockAll';if(LIBRE.test(pr)||/NoCollision|QueryOnly/.test(b.DefaultInstance?.CollisionEnabled||''))k='rien';else if(!/ComplexAsSimple/.test(b.CollisionTraceFlag||'')){const T=simple(b.AggGeom||{});if(!T.length||!T.every(Number.isFinite))k='rien';else{const F=Buffer.from(new Float32Array(T).buffer);L.push(F);R[n]={o:pos,n:T.length/9};pos+=F.length;st.simple=(st.simple||0)+1;continue}}}
  R[n]={k};st[k]=(st[k]||0)+1}
fs.writeFileSync(new URL('constructions.bin',DON),Buffer.concat(L));fs.writeFileSync(new URL('constructions.json',DON),JSON.stringify(R));console.log(st,(pos/1e6).toFixed(2)+' Mo');
if(process.env.VOIR)console.log(Object.entries(R).filter(([,r])=>r.k).map(([n,r])=>n+':'+r.k).join(' '));
