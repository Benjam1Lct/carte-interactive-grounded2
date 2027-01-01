// Dans le menu du jeu : la boussole à part, et le vrai clavier pour les champs de texte
import'./jauges.js';
const $=s=>document.querySelector(s);
// ---- boussole : le cadran entier tourne avec la carte, la pointe orange montre toujours le nord
const lettre=(a,c,g)=>`<text x="50" y="21" transform="rotate(${a} 50 50)" text-anchor="middle" font-family="Gill Sans,Arial,sans-serif" font-weight="700" font-size="${g}" fill="${c}">${{0:'N',90:'E',180:'S',270:'O'}[a]}</text>`;
const traits=[...Array(24).keys()].filter(i=>i%6).map(i=>`<path d="M50 ${i%3?9:8}V${i%3?13:16}" transform="rotate(${i*15} 50 50)" stroke="#8be0ff" stroke-opacity="${i%3?.45:.9}" stroke-width="${i%3?1.6:2.2}" stroke-linecap="round"/>`).join('');
const svg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">${traits}${lettre(0,'#ff9d2e',19)}${lettre(90,'#cfeefb',13)}${lettre(180,'#cfeefb',13)}${lettre(270,'#cfeefb',13)}<path d="M50 27 59 50H41Z" fill="#ff9d2e" stroke="#0c0e0a" stroke-width="2" stroke-linejoin="round"/><path d="M50 73 41 50H59Z" fill="#dfe9ee" stroke="#0c0e0a" stroke-width="2" stroke-linejoin="round"/><circle cx="50" cy="50" r="4.500" fill="#0c2c47" stroke="#0c0e0a" stroke-width="2"/></svg>`;
const b=$('#cadran');b.querySelector('img').src='data:image/svg+xml,'+encodeURIComponent(svg);document.body.append(b);
// ---- champs de texte : tant que l'un d'eux est actif, carte_jeu.py lui donne les touches au lieu du jeu
const champ=e=>e?.matches?.('input:not([type=checkbox],[type=radio],[type=range],[type=button]),textarea'),dit=()=>window.ecritDansJeu?.(champ(document.activeElement)?'1':'0');
addEventListener('focusin',dit);addEventListener('focusout',()=>setTimeout(dit));
// Entrée, Échap ou un clic ailleurs : les touches reviennent au jeu
addEventListener('keydown',e=>{if((e.key==='Enter'||e.key==='Escape')&&champ(e.target))setTimeout(()=>e.target.blur())},true);
addEventListener('pointerdown',e=>{const a=document.activeElement;if(champ(a)&&!champ(e.target))a.blur()},true);
