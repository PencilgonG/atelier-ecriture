/* ================== ADRESSES ==================
   Chaque vue et chaque élément ouvert a son adresse : #/manuscrit/<scène>, #/personnages/<fiche>, #/univers/<fiche>,
   #/projet/<onglet>, #/analyse/<onglet>, #/couverture (Studio), #/mentions, #/confidentialite.
   Le retour du navigateur revient à la vue d'avant ; un rechargement rouvre la même vue. */
const ROUTE=(()=>{
  let muet=false,attente=null,depuis=0;
  const ONGLETS={projet:{etapes:'Étapes',presentation:'Présentation du livre',lecteurs:'Lecteurs et édition',images:'Images'},
    analyse:{err:'Orthographe et grammaire',coh:'Cohérence',rep:'Répétitions',phr:'Phrases et rythme',voc:'Vocabulaire',style:'Style',dlg:'Dialogues',typo:'Typographie',voix:'Voix des personnages',evo:'Chapitre par chapitre',pers:'Personnages et sens'}};
  const studio=()=>typeof STUDIO!=='undefined'&&STUDIO.ouvert();
  /* élément ouvert dans la vue courante : [identifiant, nom affiché] */
  function element(){if(!P)return null;
    if(VIEW==='manuscrit'){const x=CUR&&findScene(CUR);return x?[CUR,x.s.title||'Scène']:null}
    if(VIEW==='personnages'){const c=CH_SEL&&charById(CH_SEL);return c?[c.id,c.name]:null}
    if(VIEW==='univers'){const w=W_SEL&&P.world.find(x=>x.id===W_SEL);return w?[w.id,w.name]:null}
    if(VIEW==='projet')return PJ!=='apercu'&&ONGLETS.projet[PJ]?[PJ,ONGLETS.projet[PJ]]:null;
    if(VIEW==='analyse')return AN.tab!=='apercu'&&ONGLETS.analyse[AN.tab]?[AN.tab,ONGLETS.analyse[AN.tab]]:null;
    return null}
  const adresse=()=>{if(LEGAL.ouverte())return'#/'+LEGAL.ouverte();if(studio())return'#/couverture';if(!P)return'';if($('.welcome'))return'#/livres';const e=element();return'#/'+VIEW+(e?'/'+encodeURIComponent(e[0]):'')};
  const lis=h=>{const m=/^#\/?([\p{L}-]+)(?:\/(.+))?$/u.exec(h||'');if(!m)return null;let s='';try{s=m[2]?decodeURIComponent(m[2]):''}catch(e){}return{v:m[1],s}};
  /* fil d'Ariane cliquable */
  function fil(){titreTel();const el=$('#crumbs');if(!el||!P)return;const e=element(),v=VIEWS[VIEW],L=[['#/projet',P.title]];
    if(VIEW==='manuscrit'&&e){const x=findScene(e[0]);L.push(['#/manuscrit',x?x.c.title||'Chapitre':v.l])}else if(VIEW!=='projet'||e||studio())L.push(['#/'+VIEW,v.l]);
    if(studio())L.push(['','Couverture']);else if(e)L.push(['',e[1]]);else if(VIEW==='projet')L.push(['','Tableau de bord']);else L[L.length-1][0]='';
    el.innerHTML=L.map(([h,l],i)=>i<L.length-1?`<a href="${h}" title="${esc(l)}">${esc(l)}</a><span aria-hidden="true">›</span>`:`<span aria-current="page" title="${esc(l)}">${esc(l)}</span>`).join('')}
  /* à appeler après tout changement de vue ou d'élément : inscrit l'adresse dans l'historique */
  function maj(){fil();setTimeout(ongletsDefilants,0);if(muet)return;const a=adresse();if(!a||location.hash===a)return;
    if(!history.state||!history.state.atelier)history.replaceState({atelier:1,n:0},'',a);else{depuis=(history.state.n||0)+1;history.pushState({atelier:1,n:depuis},'',a)}}
  /* l'adresse a changé (retour, avance, lien, saisie) : on montre ce qu'elle désigne, sans rien inscrire */
  async function applique(){if(history.state&&history.state.atelier)depuis=history.state.n||0;else history.replaceState({atelier:1,n:++depuis},'');   // arrivé par un lien : un cran de plus
    const r=lis(location.hash);if(!r){LEGAL.ferme();return}muet=true;try{
      if(r.v==='mentions'||r.v==='confidentialite'){LEGAL.ouvre(r.v);return}LEGAL.ferme();if(!P)return;
      if(r.v==='livres'){if(!$('.welcome'))await welcome();return}$('.welcome')?.remove();
      if(r.v==='couverture'){if(!studio())await pickCover();return}if(studio())await STUDIO.ferme();
      if(!VIEWS[r.v])return;if($('.relire'))RELIRE.ferme();$$('.ov').forEach(o=>o.remove());
      if(r.v==='manuscrit'){if(r.s&&findScene(r.s))CUR=r.s}else if(r.v==='personnages')CH_SEL=r.s||null;else if(r.v==='univers')W_SEL=r.s||null;else if(r.v==='projet')PJ=ONGLETS.projet[r.s]?r.s:'apercu';else if(r.v==='analyse')AN.tab=ONGLETS.analyse[r.s]?r.s:'apercu';
      go(r.v)}finally{muet=false;fil()}}
  /* revenir d'un cran si on est arrivé ici depuis l'app, sinon faire « sinon » (Studio, pages légales) */
  function retour(sinon,encore){if(history.state&&history.state.atelier&&history.state.n>0){history.back();if(encore)setTimeout(()=>{if(encore())sinon()},350)}else sinon()}   // « encore » : toujours ouvert après le retour (deux fois la même adresse à la suite) → on ferme quand même
  /* au démarrage : l'adresse demandée est retenue, puis reprise une fois le livre ouvert */
  function depart(){attente=lis(location.hash);if(attente&&attente.v==='livres')attente=null;if(attente&&/^(?:mentions|confidentialite)$/.test(attente.v)){LEGAL.ouvre(attente.v);attente=null}}
  function reprend(){const r=attente;attente=null;if(!r)return;if(r.v==='couverture'){if(innerWidth<900||!/^https?:$/.test(location.protocol))return;   // pas de Studio sur téléphone : on reste au tableau de bord
      muet=true;const fin=()=>{muet=false;fil()};setTimeout(fin,8000);setTimeout(()=>Promise.resolve(pickCover()).finally(fin),300);return}   /* l'adresse reste #/couverture pendant que le livre s'ouvre */
    if(!VIEWS[r.v])return;VIEW=r.v;
    if(r.v==='manuscrit'){if(r.s&&findScene(r.s))CUR=r.s}else if(r.v==='personnages')CH_SEL=r.s||null;else if(r.v==='univers')W_SEL=r.s||null;else if(r.v==='projet')PJ=ONGLETS.projet[r.s]?r.s:'apercu';else if(r.v==='analyse')AN.tab=ONGLETS.analyse[r.s]?r.s:'apercu'}
  addEventListener('popstate',()=>{applique()});
  return{maj,applique,retour,depart,reprend,adresse,fil,attend:()=>!!attente}})();

/* ================== MENTIONS LÉGALES, CONFIDENTIALITÉ, SIGNALEMENT ==================
   TOUT CE QUI EST À COMPLÉTER EST ICI :
   – contact : l'adresse e-mail de contact. Tant qu'elle est vide, les pages affichent « Contact : à venir » et « Signaler un problème » est éteint.
   – hébergeur : rien à faire. Les mentions affichent GitHub sur l'ancienne adresse et Cloudflare sur la nouvelle (celle de DEMENAGEMENT.nouveau) :
     le changement se fait tout seul le jour du déménagement. Adresse et téléphone de Cloudflare relevés le 18/12/2026 sur cloudflare.com
     (conditions d'utilisation, politique de confidentialité, page de contact). */
const HEBERGEURS={
  github:{nom:'GitHub, Inc.',adresse:'88 Colin P. Kelly Jr. Street, San Francisco, CA 94107, États-Unis',tel:'+1 877 448 4820'},
  cloudflare:{nom:'Cloudflare, Inc.',adresse:'101 Townsend St., San Francisco, CA 94107, États-Unis',tel:'+1 650 319 8930'}
};
const EDITEUR={
  nom:'Kévin Grogno',
  contact:'',
  get hebergeur(){let nouveau=false;try{nouveau=location.origin===new URL(DEMENAGEMENT.nouveau).origin}catch(e){}return HEBERGEURS[nouveau?'cloudflare':'github']}
};
const VERSION_APP='__APPV__';
const LEGAL=(()=>{let box=null,quoi='';
  const PAGES={mentions:['Mentions légales',()=>`
    <h2>Éditeur</h2><p>L’Atelier d’écriture est édité par <b>${esc(EDITEUR.nom)}</b>, à titre non professionnel.<br>Directeur de la publication : ${esc(EDITEUR.nom)}.<br>Contact : ${EDITEUR.contact?`<a href="mailto:${esc(EDITEUR.contact)}">${esc(EDITEUR.contact)}</a>`:'à venir'}.</p>
    <h2>Hébergeur</h2><p>${esc(EDITEUR.hebergeur.nom)}<br>${esc(EDITEUR.hebergeur.adresse)}<br>Téléphone : ${esc(EDITEUR.hebergeur.tel)}</p>
    <h2>Propriété intellectuelle</h2><p>L’application, son interface et ses textes sont la propriété de leur éditeur. Les livres que tu écris ici t’appartiennent entièrement : l’éditeur n’y a aucun accès et n’en revendique aucun droit.</p>
    <h2>Logiciels et polices utilisés</h2><ul>
      <li><b>Grammalecte</b> 2.3.1, correcteur d’orthographe et de grammaire : Olivier R. et Algoo SAS, licence GNU GPL version 3.</li>
      <li><b>Dictionnaire des synonymes</b> : thésaurus de Grammalecte et LibreOffice, licence GNU LGPL.</li>
      <li><b>Paged.js</b>, mise en page du livre pour l’impression : licence MIT.</li>
      <li><b>three.js</b>, livre en trois dimensions du Studio couverture : licence MIT.</li>
      <li><b>ONNX Runtime Web</b>, calcul du modèle de relecture : licence MIT.</li>
      <li><b>Modèles de relecture</b>, entraînés sur Wikisource et Wikipédia : licence Creative Commons BY-SA 4.0.</li>
      <li><b>Polices</b> Literata, DM Sans, EB Garamond, Lora, Dancing Script et Cormorant Garamond : SIL Open Font License 1.1.</li></ul>
    <p class="small muted">Le texte des licences est fourni avec les fichiers de l’application (dossiers data, fonts, vendor et grammalecte).</p>`],
   confidentialite:['Confidentialité',()=>`
    <h2>En bref</h2><p><b>L’éditeur ne collecte aucune donnée.</b> Il n’y a ni compte, ni publicité, ni cookie de suivi, ni mesure d’audience.</p>
    <h2>Tes livres restent sur ton appareil</h2><p>Tout ce que tu écris (texte, fiches, notes, images, réglages) est enregistré dans ton navigateur, sur ton appareil. Rien n’est envoyé à l’éditeur ni à un serveur. La relecture, la correction et le Studio couverture fonctionnent sur ton appareil, sans connexion.</p><p>Conséquence : si tu effaces les données de ce site dans ton navigateur, tes livres sont effacés aussi. Pense aux sauvegardes.</p>
    <h2>Synchronisation Dropbox (facultative)</h2><p>Si tu l’actives, tes livres sont copiés dans <b>ton</b> espace Dropbox, pour les retrouver sur tes autres appareils. Ils transitent directement entre ton appareil et Dropbox ; l’éditeur n’y a pas accès. Tu peux la désactiver à tout moment dans les Réglages.</p>
    <h2>Hébergeur</h2><p>Les fichiers de l’application sont servis par ${esc(EDITEUR.hebergeur.nom)}. Comme tout hébergeur, il peut enregistrer dans ses journaux techniques l’adresse IP des appareils qui chargent le site, pour en assurer la sécurité et le fonctionnement.</p>
    <h2>Tes droits</h2><p>L’éditeur ne détenant aucune donnée te concernant, il n’y a rien à consulter, corriger ou supprimer de son côté. Pour toute question : ${EDITEUR.contact?`<a href="mailto:${esc(EDITEUR.contact)}">${esc(EDITEUR.contact)}</a>`:'contact à venir'}.</p>`]};
  function ouvre(k){if(!PAGES[k])return;if(quoi===k&&box)return;ferme0();quoi=k;box=document.createElement('div');box.className='legal';box.setAttribute('role','dialog');box.setAttribute('aria-modal','true');box.setAttribute('aria-label',PAGES[k][0]);
    box.innerHTML=`<div class="lg-in"><button class="btn sm" data-lx>${ic('chev','i s')}Retour</button><h1>${PAGES[k][0]}</h1>${PAGES[k][1]()}<p class="small muted lg-p">${k==='mentions'?'Voir aussi : <a href="#/confidentialite">Confidentialité</a>':'Voir aussi : <a href="#/mentions">Mentions légales</a>'} · Version ${VERSION_APP}</p></div>`;document.body.appendChild(box);
    {const b0=box;$('[data-lx]',box).onclick=()=>ROUTE.retour(()=>{ferme();history.replaceState(history.state,'',P?ROUTE.adresse():location.pathname)},()=>box===b0)}$('[data-lx] svg',box).style.transform='rotate(90deg)';box.tabIndex=-1;box.focus();ROUTE.maj()}
  function ferme0(){if(box){box.remove();box=null;quoi=''}}
  function ferme(){if(!box)return;ferme0()}
  const liens=()=>`<a href="#/mentions">Mentions légales</a> · <a href="#/confidentialite">Confidentialité</a>`;
  document.addEventListener('keydown',e=>{if(box&&e.key==='Escape'&&!$('.ov')){e.stopPropagation();$('[data-lx]',box).click()}},true);
  /* signaler un problème : un e-mail prérempli. Jamais le texte du livre. */
  function signale(){const pret=!!EDITEUR.contact,nav=navigator.userAgent;
    const m=modal(`<h2>Signaler un problème</h2>${pret?'':'<p class="note">Bientôt disponible : l’adresse de contact n’est pas encore en place.</p>'}<p class="muted" style="margin-top:0">Un e-mail s’ouvrira dans ta messagerie, déjà rempli avec la version de l’application et ton navigateur. Tu pourras le relire avant de l’envoyer. <b>Le texte de ton livre n’est jamais joint.</b></p>
      <label class="chk"><input type="checkbox" id="sgD"><span>Joindre un diagnostic technique<br><span class="small muted">Taille de l’écran, langue, nombre de livres et de mots, état du correcteur. Aucun titre, aucun texte.</span></span></label><pre class="small" id="sgP" style="white-space:pre-wrap;background:var(--panel2);border-radius:10px;padding:10px;max-height:150px;overflow:auto"></pre>
      <div class="acts"><button class="btn" data-close>Annuler</button><button class="btn dark" id="sgGo" ${pret?'':'disabled'}>Écrire l’e-mail</button></div>`);
    let diag='';const base=()=>`Version : ${VERSION_APP}\nNavigateur : ${nav}`;const montre=()=>{$('#sgP',m.el).textContent=base()+($('#sgD',m.el).checked?'\n'+diag:'')};
    (async()=>{let n=0,w=0;try{const l=await projAll();n=l.length}catch(e){}try{w=P?totalWords():0}catch(e){}let q='';try{const e=await navigator.storage.estimate();q=Math.round(e.usage/1e6)+' Mo utilisés'}catch(e){}
      diag=`Écran : ${innerWidth} × ${innerHeight} (×${devicePixelRatio||1})\nLangue : ${navigator.language}\nLivres : ${n} · mots du livre ouvert : ${w}\nStockage : ${q||'inconnu'}\nCorrecteur : ${GL.state} · modèle : ${GL.neurone.etat}\nInstallée : ${isStandalone()?'oui':'non'} · en ligne : ${navigator.onLine?'oui':'non'}\nVue : ${VIEW}`;montre()})();
    $('#sgD',m.el).onchange=montre;montre();
    $('#sgGo',m.el).onclick=()=>{if(!pret)return;location.href='mailto:'+EDITEUR.contact+'?subject='+encodeURIComponent('Atelier d’écriture : un problème')+'&body='+encodeURIComponent('Décris ici ce qui s’est passé, et ce que tu attendais :\n\n\n\n---\n'+$('#sgP',m.el).textContent);m.close()}}
  return{ouvre,ferme,ouverte:()=>quoi,liens,signale}})();

/* ================== OBJECTIFS (clic sur « X / 500 aujourd'hui ») ================== */
function objectifs(){const s=P.settings;const m=modal(`<h2>Mes objectifs</h2><div class="fgrid" style="grid-template-columns:1fr 1fr"><label class="f">Objectif du jour (mots)<input class="in" type="number" min="50" step="50" id="ogJ" value="${s.goalDaily}"></label><label class="f">Objectif du livre (mots)<input class="in" type="number" min="1000" step="1000" id="ogT" value="${s.goalTotal}"></label></div><p class="small muted">Aujourd’hui : ${fmt(todayWords())} mots · livre : ${fmt(totalWords())} mots. Un roman fait souvent entre 60 000 et 100 000 mots.</p><div class="acts"><button class="btn" data-close>Annuler</button><button class="btn dark" id="ogOk">Enregistrer</button></div>`);
  const ok=()=>{const j=Math.round(+$('#ogJ',m.el).value),t=Math.round(+$('#ogT',m.el).value);if(!(j>=1)||!(t>=1))return toast('Entre deux nombres plus grands que zéro.');s.goalDaily=j;s.goalTotal=t;touch();m.close();renderRing();if(VIEW==='projet'||VIEW==='stats'||VIEW==='reglages')go(VIEW);toast('Objectifs enregistrés.',null,null,1800)};
  $('#ogOk',m.el).onclick=ok;m.el.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();ok()}}}

/* ================== PASTILLE DE SAUVEGARDE (barre du haut) ================== */
const ilYA=t=>{if(!t)return'jamais';const j=Math.floor((Date.now()-t)/864e5);return j<=0?'aujourd’hui':j===1?'hier':'il y a '+j+' jours'};
async function pastilleSauvegarde(){const b=$('#bkp');if(!b||!P)return;const dir=await kvGet('dir:'+P.id).catch(()=>null);let perm='';if(dir){perm='prompt';try{perm=await dir.queryPermission({mode:'readwrite'})}catch(_){}}
  const last=P.meta.lastBackup||0,auto=dir&&perm==='granted',areactiver=dir&&perm!=='granted',vieux=!auto&&totalWords()>300&&Date.now()-last>7*864e5;
  const ambre=areactiver||!auto&&Date.now()-last>7*864e5;b.hidden=!!P.settings.sansPastille&&!areactiver;b.className='bkp'+(ambre?' alerte':'');
  b.innerHTML=ic('shield','i s')+`<span>Copie de sécurité : ${areactiver?'à réactiver':auto?'automatique':ilYA(last)}</span>`;b.setAttribute('aria-label','Copie de sécurité : '+(areactiver?'à réactiver':auto?'automatique, dernière '+ilYA(last):ilYA(last)));
  b.onclick=()=>{const r=b.getBoundingClientRect(),L=[{label:auto?'Automatique dans « '+dir.name+' » · '+ilYA(last):'Dernière copie : '+ilYA(last),icon:'save',fn:()=>{}},'-'];
    if(areactiver)L.push({label:'Réactiver la sauvegarde automatique',icon:'folder',fn:async()=>{await autoBackup(true);pastilleSauvegarde();toast('Sauvegarde automatique réactivée.')}});
    if(fsOK()&&!dir)L.push({label:'Copie automatique dans un dossier…',icon:'folder',fn:async()=>{if(await chooseBackupDir()){pastilleSauvegarde();toast('Sauvegarde automatique activée.')}}});
    L.push({label:fsOK()?'Télécharger une copie maintenant':'Enregistrer une copie maintenant',icon:'down',fn:()=>downloadBackup()},{label:'Tous les réglages de sauvegarde',icon:'cog',fn:()=>go('reglages')});
    if(!areactiver)L.push('-',{label:'Ne plus afficher',icon:'x',fn:()=>{P.settings.sansPastille=true;touch();pastilleSauvegarde();toast('Pastille masquée. Les copies de sécurité restent dans les Réglages.','Annuler',()=>{P.settings.sansPastille=false;touch();pastilleSauvegarde()},6000)}});
    menu(Math.max(8,r.right-290),r.bottom+6,L)};
  rappelCopie()}
/* Rappel de copie de sécurité : UNE seule fois par livre, dans le tableau de bord (jamais par-dessus le texte ni la barre du haut).
   Jamais sur le livre d'exemple ni à la première ouverture : seulement après 500 mots écrits ici ou 2 jours d'utilisation.
   Une fois « Plus tard » ou le dossier choisi, il ne revient plus : la pastille ambre « Copie de sécurité » prend le relais. */
async function rappelCopie(){const el=$('#rappel');if(!P)return;const m=P.meta;if(m.motsDepart==null){m.motsDepart=totalWords();touch()}if(!el)return;
  const dir=await kvGet('dir:'+P.id).catch(()=>null),exemple=!!m.demo||/^Projet de démonstration/.test(P.subtitle||''),assez=totalWords()-m.motsDepart>=500||Object.keys(P.stats.daily||{}).length>=2;
  if(exemple||!assez||m.rappelSauvegarde||m.lastBackup||dir||P.settings.sansPastille){el.innerHTML='';return}
  const dossier=fsOK();
  el.innerHTML=`<div class="rappel" role="status">${ic('shield')}<span class="grow"><b>Tu as déjà écrit ${fmt(totalWords())} mots : mets-les à l’abri.</b> ${dossier?'Choisis un dossier synchronisé (Google Drive, OneDrive, Dropbox) et une copie s’y fera toute seule.':'Télécharge une copie et range-la dans un dossier synchronisé (Google Drive, OneDrive, iCloud, Dropbox).'}</span><button class="btn" id="rpOk">${dossier?'Choisir un dossier':'Télécharger une copie'}</button><button class="btn ghost" id="rpNon">Plus tard</button></div>`;
  const fin=()=>{m.rappelSauvegarde=Date.now();touch();el.innerHTML='';pastilleSauvegarde()};
  $('#rpNon',el).onclick=fin;$('#rpOk',el).onclick=async()=>{if(dossier){if(await chooseBackupDir())toast('Copie automatique activée.')}else await downloadBackup();fin()}}

/* ================== ONGLETS QUI DÉFILENT (téléphone) ================== */
function ongletsDefilants(){for(const a of $$('.anav')){const maj=()=>a.classList.toggle('suite',a.scrollWidth-a.clientWidth-a.scrollLeft>6);if(!a._def){a._def=1;a.addEventListener('scroll',maj,{passive:true});a.addEventListener('click',()=>setTimeout(()=>{const o=$('.on',a);o&&o.scrollIntoView({block:'nearest',inline:'nearest'});maj()},30))}
    const o=$('.on',a);if(o&&a.scrollWidth>a.clientWidth){const r=o.getBoundingClientRect(),q=a.getBoundingClientRect();if(r.left<q.left||r.right>q.right-30)a.scrollLeft+=r.left-q.left-8}maj()}}
addEventListener('resize',()=>ongletsDefilants());
