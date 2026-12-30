// Version téléphone : onglets en bas (ou à gauche, téléphone couché), panneaux et fiches qui montent du bas et se tirent au doigt.
// Le PC et la tablette gardent leur disposition : tout ce fichier ne sert que si body porte la classe « tel ».
const $=s=>document.querySelector(s),B=document.body.classList;
export const tel={on:false,lat:false,X:0};
const doigt=matchMedia('(pointer:coarse)');
export function installer({clic,fiche,cale,cam,cible,pose}){
  const tabs=$('#tabs'),nav=$('nav'),tete=$('#scab header'),scab=$('#scab'),detail=$('#detail'),fi=$('#fiche'),cnx=$('#cnx'),toile=$('#c'),cadran=$('#cadran'),outils=$('#outils');
  const vue=e=>e.offsetHeight>0,dessus=()=>vue(fi)?fi:vue(detail)?detail:vue(scab)?scab:null;
  const plier=()=>{B.add('plie');B.remove('haut');mesurer()};
  // la carte occupe la place laissée libre ; on garde la même échelle quand cette place change
  let der=null,s0='';
  function mesurer(){
    if(!tel.on)return;const d=dessus(),R=document.documentElement.style;if(d!==der){if(d===fi)B.remove('haut');der=d}B.toggle('feuille',!!d);
    const bar=tel.lat?0:tabs.offsetHeight,s=tel.lat?0:Math.min(d?d.offsetHeight:0,innerHeight*.62)+bar,x=tel.lat?tabs.offsetWidth+(d?d.offsetWidth:0):0,k=s+'|'+x;
    if(k!==s0){s0=k;const h=toile.clientHeight;R.setProperty('--s',s+'px');tel.X=x;cale();const n=toile.clientHeight;if(h>0&&n>0&&n!==h){cam.d*=n/h;cible.d*=n/h}cale()}
    histoire()}
  // bouton « retour » du téléphone : ferme ce qui est ouvert au lieu de quitter la page
  let mis=false,ignore=false,tH=0;const ouvert=()=>vue(cnx)||B.contains('pose')||!!dessus();
  function histoire(){clearTimeout(tH);tH=setTimeout(()=>{const o=tel.on&&ouvert();if(o&&!mis){mis=true;history.pushState({feuille:1},'')}else if(!o&&mis){mis=false;ignore=true;history.back()}},250)}
  const fermer=()=>{if(vue(cnx))cnx.querySelector('.x').click();else if(B.contains('pose'))pose(false);else{const d=dessus();if(d===fi)fiche(null);else if(d===detail)(d.querySelector('[data-e=fermer]')||{click:plier}).click();else if(d)plier()}};
  addEventListener('popstate',()=>{if(ignore){ignore=false;return}if(mis){mis=false;fermer();histoire()}});
  // changement de taille ou d'orientation
  function regler(){
    if(tel.on&&document.activeElement?.matches('input')&&innerWidth<700)return; // le clavier change la hauteur : ne rien bouger
    const lat=doigt.matches&&innerWidth>innerHeight&&innerHeight<500,on=innerWidth<700||lat;
    if(on!==tel.on){tel.on=on;B.toggle('tel',on);if(on){tabs.append(nav);outils.prepend(cadran);B.add('plie')}else{tete.append(nav);scab.append(cadran);B.remove('haut','feuille');document.documentElement.style.removeProperty('--s');histoire()}}
    tel.lat=lat;B.toggle('lat',lat);if(on){s0='';mesurer()}else cale()}
  tabs.addEventListener('click',async e=>{const b=e.target.closest('[data-o]');if(!b)return;const meme=b.classList.contains('on')&&vue(scab)&&!vue(fi);fiche(null);if(meme){plier();return}if(!b.classList.contains('on'))await clic(e);B.remove('plie');mesurer()});
  $('#fermeP').onclick=plier;
  $('#q').addEventListener('focus',()=>{if(tel.on)B.add('haut')});$('#q').addEventListener('keydown',e=>{if(e.key==='Enter')e.target.blur()});
  $('#info').addEventListener('click',e=>{if(!e.target.closest('button'))$('#info').classList.toggle('tout')});
  // tirer un panneau : vers le haut il s'agrandit, vers le bas il se réduit puis se ferme
  let t=null;const prise='#scab header,#scab h1,#detail .dh,#fiche>.h';
  addEventListener('pointerdown',e=>{if(!tel.on||tel.lat||e.target.closest('button'))return;const p=e.target.closest(prise);if(p)t={y:e.clientY,e:p.closest('aside,section'),id:e.pointerId}});
  addEventListener('pointermove',e=>{if(t&&e.pointerId===t.id)t.e.style.transform=`translateY(${Math.max(0,e.clientY-t.y)}px)`});
  for(const n of['pointerup','pointercancel'])addEventListener(n,e=>{if(!t||e.pointerId!==t.id)return;const d=e.clientY-t.y,o=t.e;t=null;o.style.transform='';if(n==='pointercancel')return;if(d<-35)B.add('haut');else if(d>60){if(B.contains('haut')&&d<innerHeight*.4)B.remove('haut');else fermer()}});
  const ro=new ResizeObserver(mesurer);for(const x of[scab,detail,fi,tabs])ro.observe(x);
  new MutationObserver(histoire).observe(cnx,{attributes:true,attributeFilter:['hidden']});new MutationObserver(histoire).observe($('#pose'),{attributes:true,attributeFilter:['hidden']});
  addEventListener('resize',regler);$('#q').addEventListener('blur',()=>setTimeout(regler,300));regler()}
