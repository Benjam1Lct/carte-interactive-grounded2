// Décode les objets de classes Blueprint : ajoute leurs propriétés propres à celles du moteur.
import{ouvre,schema,Lecteur}from'./commun.mjs';
const memo=new Map();
export function classeBP(g){ // -> {natif, propres, chaine}
  if(memo.has(g))return memo.get(g);let r=null;const o=ouvre(g);const e=o?.p.exports.find(e=>/GeneratedClass$|^UserDefinedStruct$/.test(e.classe?.nom));
  if(e){const p=o.p,b=p.b,l=new Lecteur(schema,p,b,e.off);l.objet(e.classe.nom in schema.S?e.classe.nom:'BlueprintGeneratedClass');let q=l.p+4;l.p=q;const sup=l.i32();const n=l.i32();l.p+=4*n;
    const nb=l.i32(),P=[];if(nb<0||nb>5000)throw Error('champs '+nb);
    const champ=()=>{const t=l.fname().replace(/Property$/,''),nom=l.fname();l.p+=4;l.p+=4+4+8+2;l.fname();l.p+=1;const x={nom,t};
      switch(t){case'Object':case'WeakObject':case'LazyObject':case'SoftObject':case'Interface':l.i32();break;case'Class':x.t='Object';l.p+=8;break;case'SoftClass':x.t='SoftObject';l.p+=8;break;
        case'Struct':{const s=p.idx(l.i32());x.s=s?.nom;x.sp=s?.paquet;break}case'Array':case'Set':case'Optional':x.i=champ();break;case'Map':x.k=champ();x.v=champ();break;
        case'Enum':{const s=p.idx(l.i32());x.e=s?.nom;x.i=champ();break}case'Byte':l.i32();break;case'Bool':l.p+=6;break;case'Delegate':case'MulticastInlineDelegate':case'MulticastSparseDelegate':l.i32();if(t!=='Delegate')x.t='MulticastDelegate';break;case'FieldPath':l.fname();break}return x};
    for(let i=0;i<nb;i++)P.push(champ());const s=p.idx(sup);
    if(e.classe.nom==='UserDefinedStruct')r={natif:null,propres:P,chaine:[g]};else if(s?.natif)r={natif:s.nom,propres:P,chaine:[g]};else if(s?.paquet){const m=classeBP(s.paquet);if(m)r={natif:m.natif,propres:[...P,...m.propres],chaine:[g,...m.chaine]}}}
  memo.set(g,r);return r}
export function lireObjet(p,e,g){const k=g?{paquet:g}:p.ref(e.cls);if(k?.natif)return new Lecteur(schema,p,p.b,e.off).objet(k.nom);const c=classeBP(k.paquet);if(!c)throw Error('classe BP');const l=new Lecteur(schema,p,p.b,e.off);l.fin=e.off+e.taille;return l.objet(c.natif,c.propres)}
// valeurs par défaut de la classe, héritage compris
const pl=x=>x&&typeof x==='object'&&!Array.isArray(x)&&!Buffer.isBuffer(x);const fus=(a,v,p)=>({v:a&&pl(a.v)&&pl(v)?{...a.v,...v}:v,p});
const dm=new Map();export function defauts(g){if(dm.has(g))return dm.get(g);let r={};dm.set(g,r);const c=classeBP(g);if(!c)return r;for(const k of [...c.chaine].reverse()){const{p}=ouvre(k),e=p.exports.find(e=>/^Default__/.test(e.nom));if(!e)continue;try{const o=lireObjet(p,e,k);for(const n in o)r[n]=fus(r[n],o[n],p)}catch(x){r._err=x.message;for(const n in x.o||{})r[n]=fus(r[n],x.o[n],p)}}return r}

Lecteur.prototype.structBP=g=>classeBP(g)?.propres;
