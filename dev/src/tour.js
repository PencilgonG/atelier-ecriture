/* ============ Visite guidée (première ouverture, puis à la demande) ============ */
const TOUR=[
  {sel:'.nav',t:'Ton atelier en quatre familles',d:'À gauche, tout est rangé dans l’ordre du travail : <b>Écrire</b>, <b>Construire</b> l’histoire, <b>Relire</b>, puis <b>Suivre et publier</b>. Tu peux masquer ce qui ne te sert pas dans les Réglages.',pos:'right'},
  {sel:'.nav [data-v=projet]',t:'Le tableau de bord',d:'La vue d’ensemble du livre : couverture, avancement, étapes jusqu’à l’édition, pitch, bêta-lecteurs. C’est ici que l’atelier te propose aussi la prochaine chose utile à faire.',pos:'right'},
  {sel:'.nav [data-v=manuscrit]',t:'Le manuscrit',d:'L’endroit où tu écris, en chapitres et en scènes. Glisse les scènes pour les réordonner, ajoute images, commentaires et notes de bas de page. Tout s’enregistre tout seul.',pos:'right'},
  {sel:'.nav [data-v=personnages]',t:'Construire l’histoire',d:'Fiches personnages, relations, univers, chronologie et structure : la « bible » de ton livre, reliée au texte. Survole les mots soulignés en pointillés pour avoir leur définition.',pos:'right'},
  {sel:'.nav [data-v=analyse]',t:'La relecture',d:'Orthographe et grammaire (Grammalecte), répétitions, phrases trop longues, tics d’écriture, dialogues, voix des personnages… Chaque remarque t’emmène au bon endroit du texte.',pos:'right'},
  {sel:'.nav [data-v=export]',t:'Exporter le livre',d:'Word pour un éditeur, EPUB pour les liseuses, PDF mis en page pour l’impression, avec sommaire et numéros de page.',pos:'right'},
  {sel:'#pal',t:'Tout trouver au clavier',d:'<kbd>Ctrl K</kbd> ouvre la recherche : une scène, un personnage, une action (« sprint », « versions »…). Le plus rapide pour aller partout.',pos:'bottom'},
  {sel:'#savestate',t:'Rien ne se perd',d:'Chaque frappe est enregistrée dans ce navigateur, avec des copies de sécurité quotidiennes. Pour une copie ailleurs ou la synchronisation entre ton ordinateur et ton iPhone, va dans <b>Réglages</b>.',pos:'bottom'},
];
async function startTour(force){if(!force&&(await kvGet('tourDone').catch(()=>null)))return;if(document.body.classList.contains('focus'))return;
  if(matchMedia('(max-width:760px)').matches)document.body.classList.add('navopen');let i=0;
  const ov=document.createElement('div');ov.className='tour';ov.innerHTML='<div class="tspot"></div><div class="tbox" role="dialog" aria-modal="true" aria-live="polite"></div>';document.body.appendChild(ov);
  const spot=$('.tspot',ov),box=$('.tbox',ov);
  const end=async()=>{ov.remove();document.removeEventListener('keydown',kd,true);removeEventListener('resize',show);document.body.classList.remove('navopen');await kvSet('tourDone',1)};
  const kd=e=>{if(e.key==='Escape'){e.preventDefault();end()}else if(e.key==='ArrowRight'||e.key==='Enter'){e.preventDefault();step(1)}else if(e.key==='ArrowLeft'){e.preventDefault();step(-1)}};
  const step=d=>{i+=d;if(i>=TOUR.length)return end();if(i<0)i=0;show()};
  function show(){const s=TOUR[i];if(matchMedia('(max-width:760px)').matches)document.body.classList.toggle('navopen',s.sel.startsWith('.nav'));const el=$(s.sel);if(!el||!el.getClientRects().length){if(i<TOUR.length-1){i++;return show()}return end()}
    if(document.body.classList.contains('navopen')&&!s.sel.startsWith('.nav')){}const r=el.getBoundingClientRect(),pad=6;Object.assign(spot.style,{left:r.left-pad+'px',top:r.top-pad+'px',width:r.width+pad*2+'px',height:r.height+pad*2+'px'});
    box.innerHTML=`<div class="tstep">${i+1} / ${TOUR.length}</div><h3>${s.t}</h3><p>${s.d}</p><div class="row"><button class="btn ghost sm" data-k="x">Passer la visite</button><span class="grow"></span>${i?'<button class="btn sm" data-k="p">Précédent</button>':''}<button class="btn dark sm" data-k="n">${i===TOUR.length-1?'C’est parti':'Suivant'}</button></div>`;
    const bw=Math.min(340,innerWidth-24);box.style.width=bw+'px';const bh=box.offsetHeight;let x,y;
    if(s.pos==='right'&&r.right+bw+24<innerWidth){x=r.right+18;y=Math.min(Math.max(12,r.top+r.height/2-bh/2),innerHeight-bh-12)}
    else{x=Math.min(Math.max(12,r.left+r.width/2-bw/2),innerWidth-bw-12);y=r.bottom+bh+24<innerHeight?r.bottom+16:Math.max(12,r.top-bh-16)}
    if(s.sel==='.nav'&&r.height>innerHeight*.6)y=Math.max(12,innerHeight/2-bh/2);
    box.style.left=x+'px';box.style.top=y+'px';$('[data-k=n]',box).focus()}
  box.onclick=e=>{const k=e.target.closest('[data-k]')?.dataset.k;if(k==='n')step(1);else if(k==='p')step(-1);else if(k==='x')end()};
  document.addEventListener('keydown',kd,true);addEventListener('resize',show);setTimeout(show,matchMedia('(max-width:760px)').matches?300:0)}
