// Dans le menu du jeu : la boussole à part, et le vrai clavier pour les champs de texte
import'./jauges.js';
const $=s=>document.querySelector(s);
// la boussole sort du panneau : elle a sa place à droite de la carte
document.body.append($('#cadran'));
// ---- champs de texte : tant que l'un d'eux est actif, carte_jeu.py lui donne les touches au lieu du jeu
const champ=e=>e?.matches?.('input:not([type=checkbox],[type=radio],[type=range],[type=button]),textarea'),dit=()=>window.ecritDansJeu?.(champ(document.activeElement)?'1':'0');
addEventListener('focusin',dit);addEventListener('focusout',()=>setTimeout(dit));
// Entrée, Échap ou un clic ailleurs : les touches reviennent au jeu
addEventListener('keydown',e=>{if((e.key==='Enter'||e.key==='Escape')&&champ(e.target))setTimeout(()=>e.target.blur())},true);
addEventListener('pointerdown',e=>{const a=document.activeElement;if(champ(a)&&!champ(e.target))a.blur()},true);
// ---- ce que seule la carte du jeu sait faire : se montrer aux autres, enlever son point. Notre carte s'écarte, il clique lui-même dans celle du jeu, et elle revient dès que c'est fait.
const perso=document.createElement('div'),laisse=document.createElement('div');perso.id='perso';perso.className='plaque';laisse.id='laisse';perso.hidden=laisse.hidden=true;document.body.append(perso,laisse);
let pj=null,quoi='',cible=null,tR=0;
window.persoJeu=v=>{window.scabJeu?.(v?.scab);pj=v;perso.hidden=!v||v.vu&&!v.pt;if(!v)return;perso.innerHTML=`${v.vu?'':'<button data-l="perso" class="non" title="Les autres joueurs ne te voient pas sur leur carte">Caché aux autres : me montrer</button>'}${v.pt?'<button data-l="point">Enlever mon point du jeu</button>':''}`;
  if(quoi&&(quoi==='perso'?v.vu!==cible:!v.pt||String(v.pt)!==cible)){laisse.innerHTML=`<b>C’est fait ✓</b><span>${quoi==='perso'?v.vu?'Les autres te voient de nouveau.':'Les autres ne te voient plus.':v.pt?'Ton point a changé de place.':'Ton point est enlevé.'}</span>`;quoi='';clearTimeout(tR);tR=setTimeout(window.finLaisse,1100)}};
window.finLaisse=()=>{clearTimeout(tR);quoi='';if(laisse.hidden)return;laisse.hidden=true;document.body.classList.remove('laisse');window.ecritDansJeu?.('retour')};
window.laisseJeu=q=>{if(!pj||q==='point'&&!pj.pt)return;clearTimeout(tR);quoi=q;cible=q==='perso'?pj.vu:String(pj.pt);laisse.innerHTML=`<span>${q==='perso'?`<b>${pj.vu?'Te cacher':'Te montrer'} :</b> dans la liste à gauche, clique sur le bouton à côté de ton nom (« Masquer sur la carte »).`:'<b>Enlever ton point :</b> mets la souris dessus, puis appuie sur la touche « Supprimer le point de passage » affichée en bas.'} Notre carte revient toute seule.</span><button>Revenir</button>`;laisse.hidden=false;document.body.classList.add('laisse');window.ecritDansJeu?.(q)};
perso.onclick=e=>{const b=e.target.closest('button');if(b)window.laisseJeu(b.dataset.l)};laisse.onclick=e=>{if(e.target.closest('button'))window.finLaisse()};
