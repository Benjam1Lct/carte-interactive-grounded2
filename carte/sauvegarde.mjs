// Lit une sauvegarde de Grounded 2 (lecture seule) : ce que le groupe a vraiment obtenu, ce qu'il connaît, et le contenu des sacs et des coffres.
const K='/Game/Blueprints/Items/Table_AllItems.Table_AllItems\0',NOM=/^[A-Za-z0-9_+ .'-]{1,90}$/;
const chaine=(b,t,q)=>{const n=b.readInt32LE(q);if(n<2||n>200||b[q+3+n]!==0)return null;const s=t.slice(q+4,q+3+n);return NOM.test(s)?[s,q+4+n]:null};
// ---- groupe : objets clés, recettes connues, objets déjà obtenus, lieux découverts
export function groupe(b,t=b.toString('latin1')){const r={cles:[],recettes:[],connus:[],lieux:[]},i0=t.indexOf('/Script/Maine.PartyComponent\0');if(i0<0)return r;
  const i=t.indexOf(K,i0);if(i<0)return r;let q=i-4,n=b.readInt32LE(i-8);if(n<1||n>5000)return r;
  for(let k=0;k<n;k++){if(b.readInt32LE(q)!==K.length)break;const s=chaine(b,t,q+4+K.length);if(!s)break;r.cles.push(s[0]);q=s[1]}
  // recettes puis constructions : [nombre] puis [4 octets, nom, 8 octets]
  const liste=(q,av,ap)=>{const n=b.readInt32LE(q);if(n<0||n>5000)return null;const L=[];q+=4;for(let k=0;k<n;k++){const s=chaine(b,t,q+av);if(!s)return null;L.push(s[0]);q=s[1]+ap}return[L,q]};
  const R=liste(q,4,8);if(!R)return r;r.recettes=R[0];q=R[1];const B=liste(q,4,8);if(B)q=B[1];
  // objets déjà obtenus au moins une fois : [4 octets, nom, 12 octets]
  for(let d=0;d<60000&&q+d+8<b.length;d++){const O=b.readInt32LE(q+d)>0&&liste(q+d,4,12);if(O){r.connus=O[0];q=O[1];break}}
  const fin=t.indexOf('/Script/',q);r.lieux=[...new Set(t.slice(q,fin<0?q+60000:fin).match(/POI_[A-Za-z0-9_]+/g)||[])];return r}
// ---- objets rangés : l'emplacement et la quantité précèdent la table, le nom la suit
function objets(b,t,a,z){const L=[];for(let i=t.indexOf(K,a);i>=0&&i<z;i=t.indexOf(K,i+9)){const s=chaine(b,t,i+K.length);if(!s||t.indexOf('None\0',s[1])-s[1]>16||t.indexOf('None\0',s[1])<0)continue;const n=b.readInt32LE(i-20);L.push([s[0],n>0&&n<10000?n:1])}return L}
const somme=L=>{const o={};for(const[k,n]of L)o[k]=(o[k]||0)+n;return o};
const CLASSE=/\/Game\/[A-Za-z0-9_\/]*\/([A-Za-z0-9_]+)\.\1_C\0/g,INV='/Script/Maine.InventoryComponent\0';
export function sac(b,t=b.toString('latin1')){const i=t.indexOf(INV);if(i<0)return{};const f=t.indexOf('SurvivalPlayerState',i);return somme(objets(b,t,i,f<0?t.length:f))}
function nomCoffre(b,t,a,z){const h=t.indexOf('/Script/Maine.HealthComponent\0',a);if(h<0||h>z)return'';const e=h-13;for(let n=2;n<64;n++){if(b.readInt32LE(e-n-4)===n&&b[e-1]===0)return Buffer.from(t.slice(e-n,e-1),'latin1').toString('latin1');if(b.readInt32LE(e-2*n-4)===-n&&b[e-1]===0&&b[e-2]===0)return b.subarray(e-2*n,e-2).toString('utf16le')}return''}
export function coffres(b,t=b.toString('latin1')){const A=[...t.matchAll(CLASSE)],r=[];for(let k=0;k<A.length;k++){const m=A[k];if(!/\/Buildings?\//.test(m[0]))continue;const z=A[k+1]?.index??t.length,i=t.indexOf(INV,m.index);if(i<0||i>z)continue;const o=somme(objets(b,t,i,z)),q=m.index+m[0].length;const p=[0,1,2].map(j=>b.readDoubleLE(q+32+8*j));r.push({c:m[1],n:nomCoffre(b,t,q,z),p:p.every(v=>Math.abs(v)<1e6)?p.map(Math.round):null,o})}return r}

// ---- sacs à dos laissés à la mort d'un joueur : place, nom du joueur et contenu
export function sacsTombes(b,t=b.toString('latin1')){const A=[...t.matchAll(CLASSE)],r=[];for(let k=0;k<A.length;k++){const m=A[k];if(!/^BP_Backpack/.test(m[1]))continue;const z=A[k+1]?.index??t.length,q=m.index+m[0].length,p=[0,1,2].map(j=>b.readDoubleLE(q+32+8*j));if(!p.every(v=>Math.abs(v)<1e6)||!p.some(Boolean))continue;
  const i=t.indexOf('/Script/',q),f=i<0||i>z?Math.min(z,q+4000):i;let n='';for(let h=q+104;h<Math.min(f,q+260)&&!n;h++){const l=b.readInt32LE(h);if(l>=3&&l<=64&&b[h+3+l]===0){const s=b.subarray(h+4,h+3+l).toString('utf8');if(/^[\p{L}\p{N}_ .'#-]{2,63}$/u.test(s))n=s}else if(l<=-3&&l>=-64&&b.readUInt16LE(h+2-2*l)===0){const s=b.subarray(h+4,h+2-2*l).toString('utf16le');if(/^[\p{L}\p{N}_ .'#-]{2,63}$/u.test(s))n=s}}
  r.push({p:p.map(Math.round),n,o:somme((L=>L.length?L:objets(b,t,q,z))(objets(b,t,q,f)))})}return r}// la même liste y est écrite deux fois
// ---- niveau des omni-outils d'un joueur : marteau, hache, pelle, réparation, couteau de plongée
export function omni(b,t=b.toString('latin1')){const i=t.indexOf('/Script/Maine.OmniToolComponent\0');if(i<0)return null;const q=t.indexOf('OmniToolComponent\0',i+20)+19,v=[0,4,8,12,16].map(o=>b.readInt32LE(q+o));return v.every(x=>x>=0&&x<=9)?v:null}
// ---- en-tête d'une sauvegarde : monde, jour et heure du jeu, zone, nom de la partie
export function entete(b){const ch=q=>{const n=b.readInt32LE(q);if(n<0&&n>-200)return[b.subarray(q+4,q+2-2*n).toString('utf16le'),q+4-2*n];if(n<1||n>300)throw Error('texte');return[b.subarray(q+4,q+3+n).toString('utf8'),q+4+n]};let q=61,s;const T=[];for(let k=0;k<3;k++){[s,q]=ch(q);T.push(s)}const[nom]=ch(q+8);return{monde:b.subarray(20,36).toString('hex'),jour:b.readInt32LE(49),h:b.readInt32LE(53),m:b.readInt32LE(57),zone:T[2],nom}}

// victoires contre chaque boss d'arène : le nom de l'arène, 2 octets, puis le nombre
export function boss(b,t){const r={};for(const m of t.matchAll(/\.(BP_BossManager_\w+?)_C\0/g)){const n=b.readInt32LE(m.index+m[0].length+2);if(n>=0&&n<10000)r[m[1]]=Math.max(r[m[1]]||0,n)}return r}

// ---- quêtes : [commencée, finie, nombre d'étapes, …] puis, pour chaque étape, [rang, visible, finie, …]
export function quetes(b,t){const K='Table_Quests_ALL.Table_Quests_ALL\0',r={},i0=t.indexOf('/Script/Maine.QuestManagerComponent\0'),z=t.indexOf('/Script/Maine.BurgleQuestManagerComponent\0',i0);if(i0<0)return r;const nom=q=>{const n=b.readInt32LE(q);if(n<2||n>90)return null;return[t.slice(q+4,q+3+n),q+4+n]};
  for(let i=t.indexOf(K,i0);i>=0&&(z<0||i<z);){const s=nom(i+K.length);if(!s)break;const[c,f,n]=[0,4,8].map(o=>b.readInt32LE(s[1]+o));if(![0,1].includes(c)||![0,1].includes(f)||n<0||n>60)break;const L=[];let j=t.indexOf(K,s[1]);for(let k=0;k<n&&j>=0;k++){const e=nom(j+K.length);if(!e||e[0]!==s[0])return r;const[x,v,u]=[0,4,8].map(o=>b.readInt32LE(e[1]+o));L.push([x,v,u,0]);j=t.indexOf(K,e[1])}r[s[0]]=[c,f,L];i=j}return r}
// ---- MIX.R : la sauvegarde ne garde la variable d'une défense (16 octets, puis sa valeur) qu'une fois réussie. Mêmes valeurs dans direct.py
const MIXR={e9c0de21464fd5fe7b5c798c85c3ed59:'POI_Augusta_MIXR_A','3d22910cd44e9c8599c8ff8baf2177f7':'POI_Augusta_MIXR_Resting','060af075e54013d729b79d9bc0dbe115':'POI_Augusta_MIXR_Garden'};
export const defenses=b=>Object.entries(MIXR).filter(([h])=>{const x=Buffer.from(h,'hex');for(let i=b.indexOf(x);i>=0;i=b.indexOf(x,i+1)){const n=i+20<=b.length?b.readInt32LE(i+16):0;if(n>0&&n<10000)return true}return false}).map(x=>x[1]+'_FAIT');
// ---- passages à casser : tant qu'il est debout, l'identifiant de son emplacement est dans la sauvegarde. Renvoie les numéros de ceux qui n'y sont plus, ou null si on ne reconnaît rien
export function casses(b,ids){const M=new Map(),F=new Uint8Array(65536);ids.forEach((h,i)=>{const x=Buffer.from(h||'','hex');if(x.length===16){F[x.readUInt16LE(0)]=1;const k=x.readUInt32LE(0);(M.get(k)||M.set(k,[]).get(k)).push([i,x])}});
  const la=new Set();for(let i=0;i<b.length-16;i++){if(!F[b[i]|b[i+1]<<8])continue;const L=M.get(b.readUInt32LE(i));if(L)for(const[n,x]of L)if(!la.has(n)&&b.compare(x,0,16,i,i+16)===0)la.add(n)}
  return la.size<ids.length*.2?null:ids.map((_,i)=>i).filter(i=>!la.has(i))}
