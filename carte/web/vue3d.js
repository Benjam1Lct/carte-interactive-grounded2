// Petite vue 3D de la fiche : montre l'objet choisi dans son décor. Le monde 3D n'est chargé qu'à la première fiche ouverte,
// ne calcule rien quand la fiche est fermée, et libère la mémoire vidéo ensuite (tout de suite sur une tablette).
// Sécurité : si la page s'est arrêtée brutalement pendant une vue 3D sur un appareil tactile, la fois suivante la vue est
// plus légère, puis ne s'ouvre plus que sur demande. La carte et les itinéraires restent donc toujours utilisables.
const TACTILE=matchMedia('(pointer:coarse)').matches||navigator.maxTouchPoints>1&&/Macintosh/.test(navigator.userAgent);
const boiteN={lire:k=>{try{return JSON.parse(localStorage.getItem('carte.'+k))}catch{return null}},ecrire:(k,v)=>{try{v===null?localStorage.removeItem('carte.'+k):localStorage.setItem('carte.'+k,JSON.stringify(v))}catch{}}};
const SANS=/[?&]sans3d/.test(location.search); // pour vérifier la page sans charger la 3D
let arrets=0;{const a=boiteN.lire('v3arrets');if(a&&Date.now()-a.t<864e5)arrets=a.n}
const compter=()=>{arrets++;boiteN.ecrire('v3arrets',{n:arrets,t:Date.now()});boiteN.ecrire('v3ouverte',null);window.jour?.('vue 3D arrêtée brutalement, '+arrets+' fois')};
if(TACTILE&&boiteN.lire('v3ouverte'))compter();
import{creer}from'./moteur.js';
// créatures logées dans une cavité : à la distance habituelle la caméra serait derrière la paroi (distance = taille × ce nombre)
const PRES={BP_ToeBiter_Leviathan_Eggs:1.18};
const NORD=0,dodo=t=>new Promise(r=>setTimeout(r,t));
export function vue3D(base,{atlas,reglages}){
  const boite=document.createElement('div');boite.className='v3';boite.innerHTML=`<canvas aria-label="L’objet en 3D dans son décor"></canvas><p></p><button class="gr tr" title="Voir à travers le décor" aria-label="Voir à travers le décor" aria-pressed="false"><svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="2.8"/></svg></button><button class="gr ag" title="Agrandir" aria-label="Agrandir la vue 3D">⤢</button><small>Glisse pour tourner, ${matchMedia('(pointer:coarse)').matches?'pince':'molette'} pour zoomer</small>`;
  const toile=boite.firstChild,mot=boite.querySelector('p');let C=null,dem=null,tour=0,cle='',morte=false,force=false,ouverte=null;
  const temoin=x=>{if(TACTILE&&!morte)boiteN.ecrire('v3ouverte',x?1:null)};
  if(TACTILE){addEventListener('pagehide',()=>temoin(false));document.addEventListener('visibilitychange',()=>{temoin(!document.hidden&&!!cle);if(document.hidden)C?.vider()})}
  const perdu=()=>{if(morte)return;if(TACTILE)compter();morte=true;tour++;cle='';attente('La vue 3D s’est arrêtée. La carte continue sans elle.')};
  const bouton=document.createElement('button');bouton.className='b v3b';bouton.textContent='Afficher la vue 3D';bouton.hidden=true;bouton.onclick=e=>{e.stopPropagation();force=true;bouton.hidden=true;if(ouverte)montrer(...ouverte)};boite.append(bouton);
  const attente=x=>{mot.textContent=x||'';boite.classList.toggle('prete',!x)};
  const demarrer=()=>dem??=creer(toile,base,{fin:!TACTILE,leger:TACTILE,perdu}).then(async c=>{c.regler({...reglages(),plan:false,...(TACTILE&&arrets?{qualite:'leger'}:{})});c.atlas(...atlas);await c.pret;return C=c}).catch(e=>{dem=null;throw e});
  let CR=null,bete=null;const creatures=()=>CR??=fetch(base+'creatures.json').then(r=>r.ok?r.json():{}).catch(()=>({}));
  // cherche un côté d'où l'objet se voit ; le décor reste entier, le bouton « Voir à travers » l'ouvre au besoin
  async function montrer(k,o){if(k===cle||morte)return;ouverte=[k,o];if((TACTILE&&arrets>1||SANS)&&!force){attente('');boite.classList.remove('prete');bouton.hidden=false;return}bouton.hidden=true;cle=k;temoin(true);const n=++tour;attente(C?'Chargement de la vue 3D…':'Préparation de la vue 3D, plus long la première fois…');
    try{await demarrer()}catch{if(n===tour)attente('La vue 3D ne peut pas s’afficher.');return}const cr=o.creature&&(await creatures())[o.creature];await C.perso.pret;if(n!==tour)return;
    const p=[...o.p],{cam,cible}=C;let q=[p[0],p[1],p[2]+40],T=null,d=o.d;
    C.perso.oublie('bete');bete=null;if(cr){const h=C.altitude(p[0],p[1]);if(h!==null&&Math.abs(h-p[2])<250)p[2]=h;bete=p;C.placer(()=>bete);C.perso.maj('bete',p,[{n:cr.n,m:cr.m}]);T=cr.t;const g=Math.max(...T);q=[p[0],p[1],p[2]+T[2]*.45];d=Math.max(330,g*(PRES[o.creature.split('/').pop()]||1.75))}
    const vue=coupe=>C.regler({pause:false,vue:o.vue==='sous'?'sous':'surface',surface:o.vue!=='sous',eau:o.vue!=='eau',coupe,perce:null});
    C.points(new Float32Array([p[0],p[1],p[2]+(T?T[2]*1.1:0),o.ico,0,30,o.fond]),1);let mieux=[2,NORD,.7,o.coupe,d];vue(o.coupe);const t0=performance.now();
    const poser=(a,e,h,d)=>{for(const x of[cam,cible])Object.assign(x,{c:[...q],d,a,e});C.dessine()};
    // part visible : le centre, et pour une créature sa tête, sa queue et ses côtés
    const P=T?[q,...[[.3,0],[-.3,0],[0,.3],[0,-.3]].map(([x,y])=>[q[0]+x*T[0],q[1]+y*T[1],q[2]+T[2]*.2])]:[q],cachee=()=>{let s=0;for(const x of P){const c=C.cache(x);if(c===null)return null;s+=c}return s/P.length},E=cr?.42:.6;
    for(const[a,e,h,z]of[[.5,E,0,1],[-.6,E,0,1],[1.7,E,0,1],[-1.8,E,0,1],[.5,.95,0,.75],[-1.2,1.15,0,.8],[2.6,.8,0,.75],[.5,1.42,0,.85]]){const c0=o.coupe;poser(NORD+a,e,c0,d*z);let c=null;
      for(let i=0;i<75;i++){await dodo(20);if(n!==tour)return;if(C.pretPour()&&(c=cachee())!==null)break;if(i>30&&performance.now()-t0>3500)break}c??=1;if(c<mieux[0])mieux=[c,NORD+a,e,c0,d*z];if(c<.25||performance.now()-t0>3500)break}
    trou=T?[...q,T[2]*.6+40,Math.max(...T)>1500?.38:.26,10]:[...q,70];travers=false;percer();
    poser(...mieux.slice(1));for(let i=0;cr&&i<40&&!C.perso.charge(cr.n);i++)await dodo(50);if(n!==tour)return;attente('');C.dessine()}
  function cacher(){tour++;cle='';ouverte=null;temoin(false);C?.regler({pause:true})}
  let tire=null,ecart=0;const doigts=new Map(),pince=()=>{const[a,b]=[...doigts.values()];return Math.hypot(a[0]-b[0],a[1]-b[1])};toile.addEventListener('pointerdown',e=>{toile.setPointerCapture(e.pointerId);tire=[e.clientX,e.clientY];doigts.set(e.pointerId,tire);if(doigts.size===2)ecart=pince()});
  toile.addEventListener('pointermove',e=>{if(!tire||!C||!doigts.has(e.pointerId))return;if(doigts.size>1){doigts.set(e.pointerId,[e.clientX,e.clientY]);if(doigts.size===2){const n=pince();if(ecart>0&&n>0)C.cible.d=Math.min(16000,Math.max(200,C.cible.d*ecart/n));ecart=n;C.dessine()}return}C.cible.a+=(e.clientX-tire[0])*.01;C.cible.e=Math.min(1.5,Math.max(.12,C.cible.e+(e.clientY-tire[1])*.008));tire=[e.clientX,e.clientY];C.dessine()});
  for(const n of['pointerup','pointercancel'])toile.addEventListener(n,e=>{doigts.delete(e.pointerId);tire=doigts.size?[...doigts.values()][0]:null});
  toile.addEventListener('wheel',e=>{e.preventDefault();e.stopPropagation();if(!C)return;C.cible.d=Math.min(16000,Math.max(200,C.cible.d*Math.exp(Math.max(-120,Math.min(120,e.deltaY))*.0019)));C.dessine()},{passive:false});
  // « Voir à travers » : creuse le décor entre l'œil et l'objet, seulement sur demande (rayon négatif = éclaire sans creuser)
  const oeil=boite.querySelector('.tr');let trou=null,travers=false;const percer=()=>{oeil.classList.toggle('on',travers);oeil.setAttribute('aria-pressed',travers);if(C&&trou&&cle){const p=[...trou];if(!travers)p[3]=-p[3];C.regler({perce:p});C.dessine()}};
  oeil.onclick=e=>{e.stopPropagation();travers=!travers;percer()};
  boite.querySelector('.ag').onclick=e=>{e.stopPropagation();const g=document.querySelector('#fiche').classList.toggle('grand');e.target.title=g?'Réduire':'Agrandir';C?.dessine()};
  // prépare le moteur d'avance, sans rien dessiner
  const chauffer=()=>demarrer().then(c=>{if(!cle)c.regler({pause:true})}).catch(()=>{});
  return{boite,montrer,cacher,chauffer,regler:o=>C?.regler(o),moteur:()=>C}}
