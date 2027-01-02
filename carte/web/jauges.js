// Dans le menu du jeu : l'heure, le nom de l'onglet, les jauges et le bouton Fermer, redessinés sur notre carte.
// carte_jeu.py envoie les valeurs que le jeu est en train d'afficher (ses jauges bougent déjà en douceur) : on les suit telles quelles.
// Une unité du dessin = un point du menu du jeu ; les formes sont relevées sur lui, les icônes sont les siennes.
const NS='http://www.w3.org/2000/svg',teinte=(id,r,v,b)=>`<filter id="${id}" color-interpolation-filters="sRGB" x="0" y="0" width="1" height="1"><feColorMatrix values="${r} 0 0 0 0 0 ${v} 0 0 0 0 0 ${b} 0 0 0 0 0 1 0"/></filter>`,
  degrade=(id,L)=>`<linearGradient id="${id}" x2="0" y2="1">${L.map(([o,c])=>`<stop offset="${o}" stop-color="${c}"/>`).join('')}</linearGradient>`;
const EAU='M56 82Q53 81 52 85Q43 124 64 156Q67 160 71 156L106 128Q110 125 108 121Q104 113 104 103Q105 98 101 97Z',FAIM='M112 134Q115 131 118 133Q126 140 138 141Q142 141 143 145L150 191Q150 196 146 196Q104 199 77 171Q74 168 77 165Z';
const barre=(id,y,c)=>`<g id="${id}" transform="translate(0 ${y})"><path class="lien" d="M141 5H156L159 17H144Z" style="fill:var(--jauge,#2c3f50)" stroke="#04060a" stroke-width="1.500"/><g class="corps"><path class="cadre" style="fill:var(--jauge,#2d4050)" stroke="#04060a" stroke-width="2"/><path class="haut" style="fill:var(--jauge2,#55728d)"/><path class="creux" fill="#010102" stroke="#010102" stroke-width="2"/><g class="jus"></g></g><path class="alerte" fill="none" stroke="#ff3b3b" stroke-width="5"/>${c}</g>`;
const boite=document.createElement('div');boite.id='hud';boite.hidden=true;
boite.innerHTML=`<div class="hh"><b></b><i>:</i><b></b></div><div class="ht">Carte</div>
<svg class="hj" viewBox="0 0 620 240" xmlns="${NS}"><defs>${teinte('tEau',.2,.94,.94)}${teinte('tFaim',1,.63,0)}${teinte('tVie',1,.23,.23)}${teinte('tEn',.45,.98,0)}
${degrade('gEn',[[0,'#5ecf00'],[.12,'#72f900'],[.3,'#63d900'],[.55,'#5fd100'],[1,'#50b400']])}${degrade('gVie',[[0,'#d33030'],[.14,'#fd3b3b'],[.3,'#dd3232'],[.6,'#d43030'],[1,'#b62828']])}
<clipPath id="cEau"><path d="${EAU}"/></clipPath><clipPath id="cFaim"><path d="${FAIM}"/></clipPath></defs>
<image class="fv" href="jeu/vitaux.png" x="-12" y="40" width="624" height="212" preserveAspectRatio="none"/>
<path d="M82 148L90 140L112 160L104 169Z" style="fill:var(--jauge,#2c3f50)" stroke="#04060a" stroke-width="1.500"/>
<g clip-path="url(#cEau)"><path d="${EAU}" style="fill:var(--jauge,#2e4051)"/><path id="jEau" fill="#32efef"/><path d="${EAU}" fill="none" stroke="#fff" stroke-opacity=".28" stroke-width="5"/></g><path d="${EAU}" fill="none" stroke="#04060a" stroke-width="2.500"/><path class="alerte" id="aEau" d="${EAU}" fill="none" stroke="#ff3b3b" stroke-width="5"/>
<g clip-path="url(#cFaim)"><path d="${FAIM}" style="fill:var(--jauge,#2e4051)"/><path id="jFaim" fill="#ffa000"/><path d="${FAIM}" fill="none" stroke="#fff" stroke-opacity=".2" stroke-width="5"/></g><path d="${FAIM}" fill="none" stroke="#04060a" stroke-width="2.500"/><path class="alerte" id="aFaim" d="${FAIM}" fill="none" stroke="#ff3b3b" stroke-width="5"/>
<image href="jeu/vit_eau.png" x="59" y="97" width="38" height="38" filter="url(#tEau)"/><image href="jeu/vit_faim.png" x="95" y="146" width="38" height="38" filter="url(#tFaim)"/>
${barre('bEn',144,'<image href="jeu/vit_energie.png" x="156" y="-1" width="24" height="24" filter="url(#tEn)"/>')}${barre('bVie',174,'<image href="jeu/vit_vie.png" x="159" y="-1" width="24" height="24" filter="url(#tVie)"/>')}</svg>
<div class="hf"><kbd>Esc</kbd><span>Fermer</span></div>`;
document.body.append(boite);
// l'ombre derrière les jauges : noircie une fois pour toutes (un filtre serait recalculé à chaque image)
{const i=new Image();i.onload=()=>{const c=document.createElement('canvas');c.width=i.width;c.height=i.height;const y=c.getContext('2d');y.globalAlpha=.66;y.drawImage(i,0,0);y.globalAlpha=1;y.globalCompositeOperation='source-in';y.fillStyle='#000';y.fillRect(0,0,c.width,c.height);const f=boite.querySelector('.fv');f.setAttribute('href',c.toDataURL());f.style.opacity=1};i.src='jeu/vitaux.png'}
const q=s=>boite.querySelector(s),pose=(e,k,v)=>{if(e.getAttribute(k)!==v)e.setAttribute(k,v)},borne=x=>Math.min(1,Math.max(0,+x||0));
// la part remplie d'un secteur : un demi-plan perpendiculaire au sens où il se remplit
const plan=(n,a,b,f)=>{const t=a+(b-a)*f,m=[-n[1],n[0]],P=(u,v)=>`${(n[0]*u+m[0]*v).toFixed(2)} ${(n[1]*u+m[1]*v).toFixed(2)}`;return`M${P(t,-400)}L${P(t,400)}L${P(a-60,400)}L${P(a-60,-400)}Z`};
// une barre est penchée de 10 degrés ; sa longueur suit le maximum du joueur (2 points par unité, comme dans le jeu)
const X0={bEn:153,bVie:157},pen=(x,l,y0,y1)=>`M${x+y0*.176} ${y0}H${x+l+y0*.176}L${x+l+y1*.176} ${y1}H${x+y1*.176}Z`;
function bande(id,{r,d,m,g},grad){const e=q('#'+id),x=X0[id],l=Math.min(440,Math.max(40,m*2)),p=s=>e.querySelector(s),j=p('.jus');pose(p('.cadre'),'d',pen(x,l+31,0,22));pose(p('.haut'),'d',pen(x+1,l+29,1,3));pose(p('.creux'),'d',pen(x+25.5,l,4,18.5));pose(p('.alerte'),'d',pen(x,l+31,0,22));
  if(!j.firstChild)j.innerHTML=`<path class="perte" fill="#ffe3a3"/><path class="plein" fill="url(#${grad})"/>`;const[a,b]=j.children;pose(a,'d',d>r+.002?pen(x+26,l*d,5,17):'M0 0');pose(b,'d',r>.002?pen(x+26,l*r,5,17):'M0 0');e.classList.toggle('bas',!!g)}
window.jauges=v=>{boite.hidden=!v;if(!v)return;const[h,m]=v.h||[];const B=boite.querySelectorAll('.hh b'),t=[h,m].map(x=>x==null?'':String(x).padStart(2,'0'));t.forEach((x,i)=>{if(B[i].textContent!==x)B[i].textContent=x});q('.hh').hidden=h==null;
  q('.hj').style.display=v.eau==null?'none':'';if(v.eau==null)return;pose(q('#jEau'),'d',plan([.9777,-.2114],24,81,borne(v.eau)));pose(q('#jFaim'),'d',plan([.309,-.951],-149.5,-90.5,borne(v.faim)));
  q('#aEau').classList.toggle('on',!!v.aEau);q('#aFaim').classList.toggle('on',!!v.aFaim);bande('bEn',{r:borne(v.en[0]),d:borne(v.en[1]),m:v.en[2],g:v.en[3]},'gEn');bande('bVie',{r:borne(v.vie[0]),d:borne(v.vie[1]),m:v.vie[2],g:v.vie[3]},'gVie')};
