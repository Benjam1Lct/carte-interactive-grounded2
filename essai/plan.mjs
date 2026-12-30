// Étape A : résout les matériaux, liste maillages et textures, regroupe les exemplaires.
import{lireSquelette}from'./squelette.mjs';import{listeBP,modele}from'./creatures.mjs';import{c,ouvre,objet,json,Lecteur,schema,fs,ici,DON}from'./commun.mjs';
const parts=[0,1,2,3,4].map(p=>json('sortie/monde'+p+'.json')),err={},rate=m=>err[m]=(err[m]||0)+1;
const col=h=>typeof h==='string'&&h.length===32?[0,4,8].map(i=>Buffer.from(h,'hex').readFloatLE(i)):h===0?[0,0,0]:null;
const brut=new Map();
function lire(g){ // un matériau, sans son parent
  if(brut.has(g))return brut.get(g);let r=null;try{const [,pk,ex]=g[0]==='#'?g.split('#'):[0,g];const o=ouvre(pk);if(!o)throw Error('matériau absent');const p=o.p;
    const e=ex!==undefined?p.exports[+ex]:p.exports.find(e=>/^Material/.test(e.classe?.nom)&&e.parent<0);if(!e)throw Error('pas un matériau');
    const lien=v=>{const x=p.idx(v);return x?.paquet||(x?.exp!==undefined?'#'+pk+'#'+x.exp:null)};r={T:{},V:{},K:{},W:{}};
    if(e.classe.nom==='Material'){const l=new Lecteur(schema,p,p.b,e.off),m=l.objet('Material');r.maitre=g.split('/').pop();r.fusion=m.BlendMode;r.deux=m.TwoSided;l.p+=8;
      try{const d=l.objet('MaterialCachedExpressionData'),N=k=>(d['RuntimeEntries'+k]?.ParameterInfoSet||[]).map(x=>String(x.Name).toLowerCase());r.def={T:{},V:{},K:{},W:{}};
        N('').forEach((n,i)=>r.def.K[n]=d.ScalarValues[i]);N('#1').forEach((n,i)=>r.def.V[n]=col(d.VectorValues[i]));N('#3').forEach((n,i)=>r.def.T[n]=d.TextureValues[i].split('.')[0]);N('#8').forEach((n,i)=>r.def.W[n]=!!d.StaticSwitchValues[i]);
        r.refs=(d.ReferencedTextures||[]).map(lien)}catch(x){rate('défauts '+x.message.slice(0,30))}}
    else{const m=objet(p,e);r.parent=m.Parent?lien(m.Parent):null;for(const t of m.TextureParameterValues||[])r.T[String(t.ParameterInfo.Name).toLowerCase()]=lien(t.ParameterValue);for(const t of m.VectorParameterValues||[])r.V[String(t.ParameterInfo.Name).toLowerCase()]=col(t.ParameterValue);
      for(const t of m.ScalarParameterValues||[])r.K[String(t.ParameterInfo.Name).toLowerCase()]=t.ParameterValue;for(const t of m.StaticParametersRuntime?.StaticSwitchParameters||[])r.W[String(t.ParameterInfo.Name).toLowerCase()]=!!t.Value;
      const b=m.BasePropertyOverrides;if(b?.bOverride_BlendMode)r.fusion=b.BlendMode;if(b?.bOverride_TwoSided)r.deux=b.TwoSided}
  }catch(x){rate(x.message.slice(0,50))}brut.set(g,r);return r}
const DIF=['diffuse color','diffuse color (vt)','diffuse','diffuse (vt)','diffuse_01','albedo','base color','basecolor','basecolortexture','diffuse color map','color','surfacediffuse','internaldiffuse','frost - diffuse','ice basecolor','bc : texture 1','base color (two uv sets)','display input'];
const NOR=['normal','normal (vt)','normal_01','normal map','normap map','normaltexture','frost - normal','surface normal','snow normal'];
const mats=[],ids=new Map(),texs=[],tid=new Map(),tex=(g,k)=>{if(!g)return-1;const q=k+g;if(!tid.has(q)){tid.set(q,texs.length);texs.push([g,k])}return tid.get(q)};const usage={};
const res=new Map();function resout(g){
  if(!g)g='?';if(res.has(g))return res.get(g);const T={},V={},K={},W={};let k=g,x=g==='?'?null:lire(g),n=0,fusion,deux,maitre='?',def=null;
  while(x&&n++<12){for(const[a,b]of[[T,x.T],[V,x.V],[K,x.K],[W,x.W]])for(const i in b)if(!(i in a))a[i]=b[i];fusion??=x.fusion;deux??=x.deux;if(x.maitre){maitre=x.maitre;def=x.def;break}k=x.parent;x=k&&lire(k)}
  def??={T:{},V:{},K:{},W:{}};const w=n=>W[n]??def.W[n],s=n=>K[n]??def.K[n],v=n=>V[n]??def.V[n];
  const ch=L=>{let r=null;for(const n of L)if(T[n]&&!/T_Flat/i.test(T[n]))return[n,T[n]];for(const n of L)if(T[n])return[n,T[n]];for(const n of L)if(def.T[n])return[n,def.T[n]];return r};
  let d=ch(DIF),nn=ch(NOR);if(!d){const c=Object.entries(T).find(([n,t])=>t&&/_(C|D|BC|Diffuse|BaseColor|Albedo)$/i.test(t));if(c)d=c}
  if((w('hasdiffuse')===false&&!T.diffuse&&!T.diffuse_01)||w('use texture')===false&&!T.diffuse)d=null;
  const m={d:-1,d2:-1,n:-1,c:[1,1,1],uv:1,mo:0,e:null,wa:0,m:maitre};
  let masque=null,sansMasque=false;const plat0=t=>!t||/T_Flat|Default|Black/i.test(t);
  const ek=Object.keys(V).find(n=>/emissive ?(color|tint)|glow/.test(n));const ei=s('emissive intensity')??s('emissiveintensity')??s('emissivemultiplier')??1;
  if(ek&&V[ek]&&(w('isemissive')||w('hasemissive')||/glow|emiss/i.test(maitre))&&ei>0)m.e=V[ek].map(z=>+Math.min(3,z*Math.min(ei,3)).toFixed(3));else if(/glow|emissive/i.test(maitre))m.e=[.8,.7,.4];
  // ce qui brille vraiment : image dédiée, sinon canal alpha de l'image RMA (ampoules, voyants), jamais l'objet entier
  if(m.e&&d&&!/^MMT|glass/i.test(maitre)){const E=[T.e,T.emissive,T['emissive 02'],T.emissivetexture,T['emissive map']].find(t=>!plat0(t)),A=[T.rma,T.rma_02,T.rma_01].find(t=>!plat0(t));if(E)masque='L'+E;else if(A)masque='A'+A;else if(T.masks)sansMasque=true}
  if(d){m.d=tex(masque?d[1]+'>'+masque:d[1],'d');if(masque)m.em=1;if(sansMasque)m.e=null;if(d[0]==='diffuse_01'){const e=T.diffuse_02||def.T.diffuse_02;if(e&&!/T_Flat/i.test(e))m.d2=tex(e,'d')}}
  if(nn&&!/Flat/i.test(nn[1]))m.n=tex(nn[1],'n');
  const tn=d?['input color (dc)','color map multiplier','tint','default tint']:['base_color','color_01','color','base color','tint','input color (dc)','color tint 01'];
  for(const t of tn){const c=d?V[t]:v(t);if(c){m.c=c.map(z=>+Math.min(4,Math.max(0,z)).toFixed(4));break}}
  if(!d&&m.c.every(z=>z===1)){const c=Object.entries(V).find(([n,z])=>/colou?r|tint/.test(n)&&z&&!/fresnel|edge|shwing/.test(n));m.c=c?c[1].map(z=>+Math.min(4,z).toFixed(4)):[.35,.33,.3]}
  if(/Vista_Tinted/.test(maitre))m.c=(V['tint 5']||[.5,.5,.5]).map(z=>+z.toFixed(4)); // maisons lointaines : teinte des murs
  m.uv=+((s('uvtiling')??s('uv tiling')??1)*(s('tiling (u)')??1)).toFixed(4)||1;
  if(W['is world aligned']||/triplanar/i.test(maitre))m.wa=+(s('tiling - world aligned')||(s('scale adjust')||500)).toFixed(1);
  const f=String(fusion??'');m.mo=/Masked/i.test(f)||f==='1'?1:/Translucent|Additive|Modulate|AlphaComposite/i.test(f)||+f>1?2:0;if(/^MMT|glass/i.test(maitre)&&!m.mo)m.mo=2;if(m.mo===2){const o=s('opacity');m.a=+Math.min(.85,Math.max(.15,o??.4)).toFixed(2);if(o===undefined&&s('opacitymax')>0)m.af=[+Math.max(.08,s('opacitymin')??.1).toFixed(2),+Math.min(.95,s('opacitymax')).toFixed(2)]}
  if(!d&&Math.max(...m.c)>1.5){const x=Math.max(...m.c);m.c=m.c.map(z=>+(z/x*.8+.04).toFixed(4))} // couleurs lumineuses : intensité ramenée à la normale
  if(m.e&&Math.max(...m.e)<.02)m.e=null;if(deux)m.ds=1;if(/Fog|Lightbeam|WorldGrid|Blockout|DecalMesh_Shadow|SkySphere|VolumetricLight/i.test(maitre))m.mo=3;
  if(/^MM_Science$/.test(m.m)){m.c=[.12,.5,.8];m.e=[.03,.16,.26];m.a=.3;m.af=[.04,.5]}if(/^MM_Science_Object$/.test(m.m))m.e=m.c.map(z=>+(z*.7).toFixed(3)); // science et halo des dents : bulle transparente, coeur lumineux
  const j=JSON.stringify(m);if(!ids.has(j)){ids.set(j,mats.length);mats.push(m)}const id=ids.get(j);res.set(g,id);return id}
const mail=new Map(),listeM=[],G=new Map();let vus=0;
const slots=g=>{if(mail.has(g))return mail.get(g);let r=null;try{const o=ouvre(g);if(!o)throw Error('maillage absent');const sk=o.p.exports.find(e=>e.classe?.nom==='SkeletalMesh');if(sk){r={i:listeM.length,s:lireSquelette(o.p,schema,sk,1).mat};listeM.push(g);mail.set(g,r);return r}const e=o.p.exports.find(e=>e.classe?.nom==='StaticMesh');const m=objet(o.p,e);r={i:listeM.length,s:(m.StaticMaterials||[]).map(x=>{const y=x.MaterialInterface?o.p.idx(x.MaterialInterface):null;return y?.paquet||null})};listeM.push(g)}catch(x){rate(x.message.slice(0,40))}mail.set(g,r);return r};
const bins=parts.map((_,p)=>{const b=fs.readFileSync(new URL('sortie/monde'+p+'.bin',ici));return new Float32Array(b.buffer,b.byteOffset,b.length/4)});
parts.forEach((d,p)=>{for(const[k,q,n]of d.table){const sp=/^S(\d)\|/.exec(k),[g0,ov]=k.replace(/^S\d\|/,'').split('|'),g=(c.vrai(g0.replace(/^\/Game\//,'Augusta/Content/').replace(/^\/Engine\//,'Engine/Content/')+'.uasset')||g0).replace(/^Augusta\/Content\//,'/Game/').replace(/^Engine\/Content\//,'/Engine/').replace(/\.uasset$/,''),m=slots(g);if(!m)continue;if(/Blockout|_Blocker|ShadowCast|SM_Shadow|EditorOnly/i.test(g)){rate('ignoré');continue}
  const o=ov?ov.split(','):[],ms=m.s.map((x,i)=>resout(o[i]||x));const key=m.i+'|'+(sp?sp[1]:'')+'|'+ms.join(',');let G0=G.get(key);if(!G0)G.set(key,G0={m:m.i,sp:sp?+sp[1]:-1,ms,p:[]});G0.p.push(bins[p].subarray(q,q+n))}});
// objets animés du décor (téléporteurs, scanners…), dans leur pose de repos
for(const d of parts)for(const[g,ov,m,t]of d.anim){if(!g||!/SkeletalMesh/.test(t)||/Centipede/i.test(g))continue;const s=slots(g);if(!s)continue;const ms=s.s.map((x,i)=>resout(ov[i]||x)),key=s.i+'||'+ms.join(',');let G0=G.get(key);if(!G0)G.set(key,G0={m:s.i,sp:-1,ms,p:[]});G0.p.push(Float32Array.from(m))}
// autocollants, traces, affiches : une image projetée dans une boîte
const dm=[],di=new Map(),decals=[];for(const d of parts)for(const[g,taille,m]of d.decals){if(!di.has(g)){let k=g,x=lire(g),n=0,mt='';const T={},V={},K={},D={T:{},V:{},K:{}};while(x&&n++<12){for(const[a,b]of[[T,x.T],[V,x.V],[K,x.K]])for(const i in b)if(!(i in a))a[i]=b[i];if(x.maitre){mt=x.maitre;Object.assign(D,x.def||{});break}k=x.parent;x=k&&lire(k)}
    const plat=t=>!t||/T_Flat|Engine\//i.test(t),t=n=>T[n]??D.T[n],v=n=>V[n]??D.V[n],kk=n=>K[n]??D.K[n];let o=null;
    if(!/Caustics|Normal_Only|DecalMesh_Shadow/i.test(mt)){o={d:-1,a:-1,c:[1,1,1],o:+Math.min(1,kk('opacity')??1).toFixed(2),uv:[1,1,0,0]};
      if(/Decal_C/.test(mt)){o.a=tex(t('texture'),'d');o.c=v('color')||[.1,.1,.1];if(plat(t('texture')))o=null}
      else{if(!plat(t('diffuse')))o.d=tex(t('diffuse'),'d');if(!plat(t('alpha')))o.a=tex(t('alpha'),'d');o.c=(o.d>=0?v('tint'):V['diffuse color'])||[1,1,1];if(/Sheet/.test(mt)){o.uv=[.25,.25,kk('texture shift x')||0,kk('texture shift y')||0];o.c=v('decal color 01')||o.c}if(o.d<0&&o.a<0)o=null}
      const em=v('emissivecolor');if(o&&o.d<0&&Math.max(...o.c)<.005&&em&&Math.max(...em)>.02&&/MMT/.test(mt)){const x=Math.max(...em);o.c=em.map(z=>z/x)}if(o)o.c=o.c.map(z=>+Math.min(3,z).toFixed(3))}
    di.set(g,o?dm.push(o)-1:-1)}
  const i=di.get(g);if(i>=0)decals.push([i,...m.map((z,j)=>+(j<9?z*taille[j/3|0]:z).toFixed(3))])}
decals.sort((a,b)=>a[0]-b[0]);
// eau : surfaces des bassins (forme exacte), tuyaux pleins (forme de la dernière image du jeu), jets (forme approchée d'après leurs dimensions)
const eau=[],nbEau=[0,0,0],pt=(M,v)=>[0,1,2].map(j=>v[0]*M[j]+v[1]*M[3+j]+v[2]*M[6+j]+M[9+j]);
const bande=(M,k,A,t)=>{for(let i=0;i+1<A.length;i++)for(let j=0;j+1<A[i].length;j++){const a=A[i][j],b=A[i][j+1],d=A[i+1][j],e=A[i+1][j+1];const q=typeof k==='function'?[k(i),k(i),k(i+1),k(i),k(i+1),k(i+1)]:[k,k,k,k,k,k];[a,b,d,b,e,d].forEach((v,z)=>eau.push(...pt(M,v),q[z]));nbEau[t]+=2}};
const cercle=f=>Array.from({length:25},(_,j)=>f(Math.cos(j*Math.PI/12),Math.sin(j*Math.PI/12)));
for(const d of parts)for(const[bm,M,v]of d.eaux){const k=/Oiled/i.test(bm[0]||'')?1:0,vus=[];for(let i=0;i<v.length;i+=9){const T=[0,3,6].map(z=>pt(M,v.slice(i+z,i+z+3)));
  if(vus.some(U=>T.every(a=>U.some(b=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])<6))))continue;vus.push(T);for(const a of T)eau.push(...a,k);nbEau[0]++}}
for(const d of parts)for(const[g,,M,t]of d.anim){if(!g||!/GeometryCache/.test(t))continue;
  if(/StraightFlow/.test(g))bande(M,2,[-10,325,660].map(y=>cercle((a,b)=>[162.5*a,y,162.5*b])),1);
  else if(/ElbowFlow/.test(g))bande(M,2,Array.from({length:10},(_,i)=>{const w=i*Math.PI/18,c=Math.cos(w),s=Math.sin(w);return cercle((a,b)=>[-400+(400+162.5*a)*c,(400+162.5*a)*s,162.5*b])}),1);
  else if(/WaterLeak/.test(g)){const e=Math.hypot(M[0],M[1],M[2])<10?100:1,N=M.map((x,i)=>i<9?x*e:x);const H=[[.1,0],[.12,.6],[.18,1.2],[.36,1.55],[.62,1.45],[.85,.9],[1,.1],[1.08,-.7]],fin=[];for(let i=0;i<7;i++)for(let k=0;k<3;k++){const p=H[Math.max(0,i-1)],a=H[i],b=H[i+1],n=H[Math.min(7,i+2)],t=k/3,c=j=>.5*(2*a[j]+(b[j]-p[j])*t+(2*p[j]-5*a[j]+4*b[j]-n[j])*t*t+(3*a[j]-p[j]-3*b[j]+n[j])*t*t*t);fin.push([c(0),c(1)])}fin.push(H[7]);
    for(const q of[1,.72,.45])bande(N,(i)=>3+.96*i/21,fin.map(([r,z],i)=>cercle((a,b)=>[.1*Math.max(0,z)+(.1+(r-.1)*q)*a,(.1+(r-.1)*q)*b,z*(q===1?1:1.12-.12*q)])),2)}
  else rate('eau animée inconnue')}
fs.writeFileSync(new URL('eau.bin',DON),Buffer.from(Float32Array.from(eau).buffer));
// lumières : intensité ramenée en candelas
const feux=[];for(const d of parts)for(const[t,c4,I,R,co,M,un,K]of d.feux){const C=[c4[2],c4[1],c4[0]].map(z=>Math.pow(z/255,2.2));if(Math.max(...C)<.002)continue;if(K){const x=K/100,q=[x<=66?1:1.293*Math.pow(x-60,-.133),x<=66?Math.max(0,.39*Math.log(x)-.632):1.13*Math.pow(x-60,-.0755),x>=66?1:x<=19?0:Math.max(0,.543*Math.log(x-10)-1.196)];for(let i=0;i<3;i++)C[i]*=Math.pow(Math.min(1,q[i]),2.2)}
  const co1=Math.cos(Math.min(89,co)*Math.PI/180),cd=/Lumens/.test(un)?I/(t==='S'?2*Math.PI*(1-co1):t==='R'?Math.PI:4*Math.PI):/Candela/.test(un)?I:I*16/1e4,n=Math.hypot(M[0],M[1],M[2])||1;
  feux.push([M[9],M[10],M[11],R,C[0]*cd,C[1]*cd,C[2]*cd,t==='S'?co1:t==='R'?0:-2,M[0]/n,M[1]/n,M[2]/n].map(z=>+z.toPrecision(7)))}
console.log('eau (triangles) bassins, tuyaux, jets',nbEau.join(),'lumières',feux.length);
// tenues et corps des joueurs
const persos=[...c.fichiers.keys()].filter(f=>/^Augusta\/Content\/(_Augusta\/Art|Art|_Dev\/Art|Releases)\/.*(Characters|SCAB2000)\/.*SK_[^/]*\.uasset$/i.test(f)).map(f=>'/Game/'+f.slice(16,-7)).flatMap(g=>{try{const o=ouvre(g),e=o.p.exports.find(e=>e.classe?.nom==='SkeletalMesh');return e?[{g,ms:lireSquelette(o.p,schema,e,1).mat.map(x=>x?resout(x):-1)}]:[]}catch(x){rate('tenue '+x.message.slice(0,30));return[]}});
// créatures : un modèle par corps, matières et pièces différents ; chaque fiche de créature renvoie à l'un d'eux
const creatures={L:[],bp:{}};{const vus=new Map(),mt=(g,sur)=>{const o=slots0(g);return o.map((x,i)=>resout(sur[i]||x))};
  const cs=new Map();function slots0(g){if(cs.has(g))return cs.get(g);const o=ouvre(g);let r=[];const sk=o?.p.exports.find(e=>e.classe?.nom==='SkeletalMesh');if(sk)r=lireSquelette(o.p,schema,sk,1).mat;else{const e=o?.p.exports.find(e=>e.classe?.nom==='StaticMesh');if(e)r=(objet(o.p,e).StaticMaterials||[]).map(x=>x.MaterialInterface?o.p.idx(x.MaterialInterface)?.paquet||null:null)}cs.set(g,r);return r}
  for(const g of listeBP()){let m;try{m=modele(g)}catch(x){rate('créature '+x.message.slice(0,30));continue}if(!m)continue;try{const q={g:m.g,ms:mt(m.g,m.mat),pieces:[]};for(const x of m.pieces)try{q.pieces.push({g:x.g,ms:mt(x.g,x.mat),os:x.os||null,l:x.RelativeLocation||[0,0,0],r:x.RelativeRotation||[0,0,0],e:x.RelativeScale3D||[1,1,1]})}catch{}
    const k=JSON.stringify(q);if(!vus.has(k)){vus.set(k,creatures.L.length);creatures.L.push(q)}creatures.bp[g]=[vus.get(k),m.RelativeRotation||[0,-90,0],m.RelativeScale3D||[1,1,1]]}catch(x){rate('créature '+x.message.slice(0,30))}}
  console.log('créatures',Object.keys(creatures.bp).length,'modèles',creatures.L.length)}
console.log('autocollants',decals.length,'modèles',dm.length,'tenues',persos.length);
for(const g of G.values())for(const i of g.ms){const n=mats[i].m;usage[n]=(usage[n]||0)+1}
let tot=0;for(const g of G.values())for(const a of g.p)tot+=a.length;const out=new Float32Array(tot);let q=0;const table=[];for(const g of G.values()){const d=q;for(const a of g.p){out.set(a,q);q+=a.length}table.push({m:g.m,sp:g.sp,ms:g.ms,o:d,n:q-d})}
fs.writeFileSync(new URL('exemplaires.bin',DON),Buffer.from(out.buffer));json('sortie/plan.json',{maillages:listeM,mats,texs,table,dm,decals,persos,creatures,feux});
console.log('groupes',table.length,'maillages',listeM.length,'matériaux',mats.length,'textures',texs.length,'Mo',tot*4/1e6|0,err);console.log('wa',Object.entries(mats.filter(m=>m.wa).reduce((a,m)=>(a[m.m+' '+m.wa]=(a[m.m+' '+m.wa]||0)+1,a),{})).slice(0,12));console.log('sans image',Object.entries(mats.filter(m=>m.d<0).reduce((a,m)=>(a[m.m]=(a[m.m]||0)+1,a),{})).sort((a,b)=>b[1]-a[1]).slice(0,20).join(' | '));console.log('modes',mats.reduce((a,m)=>(a[m.mo]=(a[m.mo]||0)+1,a),{}),'dbl',mats.filter(m=>m.d2>=0).length,'emissifs',mats.filter(m=>m.e).length,'wa',mats.filter(m=>m.wa).length);
for(const g of ['/Game/_Dev/Art/World/ZN00_Global/Landscape/M_Landscape_Augusta_Main','/Game/_Dev/Art/World/ZN00_Global/Landscape/M_Landscape_FirePit'])console.log(g.split('/').pop(),lire(g).refs.map(x=>x&&x.split('/').pop()).join(' '));
