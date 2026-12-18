/* ================== COQUE ================== */
let VIEW='projet';
const VIEWS={
 projet:{l:'Tableau de bord',i:'home',f:viewProject,g:''},
 manuscrit:{l:'Manuscrit',i:'book',f:viewManuscript,g:'Écrire'},plan:{l:'Tableau de liège',i:'board',f:viewPlan,g:'Écrire'},notes:{l:'Notes et idées',i:'note',f:viewNotes,g:'Écrire'},
 personnages:{l:'Personnages',i:'users',f:viewCharacters,g:'Construire'},relations:{l:'Relations',i:'web',f:viewRelations,g:'Construire'},univers:{l:'Univers',i:'globe',f:viewWorld,g:'Construire'},chronologie:{l:'Chronologie',i:'cal',f:viewTimeline,g:'Construire'},structure:{l:'Structure et intrigue',i:'chart',f:viewStructure,g:'Construire'},
 analyse:{l:'Relecture',i:'scan',f:viewAnalyse,g:'Relire'},
 stats:{l:'Progression',i:'target',f:viewStats,g:'Suivre et publier'},export:{l:'Export et import',i:'out',f:viewExport,g:'Suivre et publier'},
 reglages:{l:'Réglages',i:'cog',f:viewSettings,g:'_'},
};
const visibleViews=()=>Object.keys(VIEWS).filter(k=>!MODULES.some(([m])=>m===k)||modOn(k));
function go(v){if(!VIEWS[v]||!visibleViews().includes(v))v='projet';if(VIEW==='manuscrit'&&_dirtyFromEd)flushEd();if(v!=='manuscrit'){stopRead();REV=null}hideTip();VIEW=v;
  $$('.nav [data-v]').forEach(b=>b.classList.toggle('on',b.dataset.v===v));
  const host=$('#view');host.innerHTML='<div class="view"></div>';VIEWS[v].f(host.firstChild);if(v!=='manuscrit'&&hlSupported())[...Object.values(TYPES).map(t=>t.hl),'hl-read','hl-focus'].forEach(h=>CSS.highlights.delete(h));ROUTE.maj()}
function navHtml(){let h='',lg=null;const vis=visibleViews();Object.entries(VIEWS).forEach(([k,v])=>{if(!vis.includes(k))return;if(v.g==='_'){h+='<div class="sp"></div>'}else if(v.g!==lg&&v.g){h+=`<div class="navg">${v.g}</div>`}lg=v.g;const i=vis.indexOf(k);let bd='';if(k==='analyse'){}h+=`<button class="ni" data-v="${k}" ${P.settings.navMini?`data-tip="${v.l}"`:''} aria-label="${v.l}">${ic(v.i)}<span>${v.l}</span>${i<9?'':''}</button>`;if(k==='export')h+=`<button class="ni" data-act="couv" ${P.settings.navMini?'data-tip="Couverture"':''} aria-label="Couverture">${ic('img')}<span>Couverture</span></button>`});h+=`<button class="ni" id="miniB" aria-label="Réduire le menu">${ic('side')}<span>Réduire le menu</span></button><div class="navleg">${LEGAL.liens()}</div>`;return h}
function buildShell(){
  $('#app').className=P.settings.navMini?'mini':'';
  $('#app').innerHTML=`<nav class="nav" aria-label="Navigation"><div class="brand"><span class="lg">A</span><b>Atelier d’écriture</b></div><div id="navl" style="display:flex;flex-direction:column;flex:1">${navHtml()}</div></nav>
  <div class="main"><header class="topbar"><button class="btn sm ic ghost" id="navB" aria-label="Menu">${ic('menu')}</button><button class="btn ghost ptitle" id="ptitle" data-tip="Changer de livre">${esc(P.title)} ${ic('chev','i s')}</button><nav class="crumbs" id="crumbs" aria-label="Fil d’Ariane"></nav><span class="grow"></span><span id="sprint"></span>
   <button class="searchbtn" id="pal">${ic('search','i s')}<span>Rechercher, aller à…</span><span class="grow"></span><kbd>Ctrl K</kbd></button>
   <button class="btn sm ic ghost" id="spr" data-tip="Sprint d’écriture">${ic('timer','i s')}</button><button class="btn sm ic ghost" id="qn" data-tip="Note rapide · Ctrl+Maj+N">${ic('note','i s')}</button>
   <button class="ring" id="ring" aria-haspopup="dialog"></button><button class="bkp" id="bkp" hidden></button><div class="savestate" id="savestate" role="status" aria-live="polite"><i class="dot"></i><span>Enregistré</span></div><button class="syncst" id="syncst" hidden aria-label="Synchronisation Dropbox">${ic('cloud','i s')}</button></header>
   <div id="banner"></div><main id="view"></main></div>`;
  $('#navB').onclick=()=>document.body.classList.toggle('navopen');
  $('.nav').onclick=e=>{document.body.classList.remove('navopen');if(e.target.closest('#miniB')){P.settings.navMini=!P.settings.navMini;touch();buildShell();go(VIEW);return}if(e.target.closest('[data-act=couv]')){pickCover();return}const b=e.target.closest('[data-v]');if(b){if(document.body.classList.contains('focus'))toggleFocus(false);go(b.dataset.v)}};
  $('#pal').onclick=()=>palette();$('#spr').onclick=()=>startSprint();$('#qn').onclick=()=>quickNote();
  $('#ptitle').onclick=e=>projectMenu(e.currentTarget);
  if(!$('#navov')){const o=document.createElement('div');o.id='navov';o.onclick=()=>document.body.classList.remove('navopen');document.body.appendChild(o)}
  if(!$('.focusx')){const fx=document.createElement('button');fx.className='btn sm focusx';fx.innerHTML=ic('x','i s')+'Quitter la concentration';fx.onclick=()=>toggleFocus(false);document.body.appendChild(fx)}
  renderRing();renderBanner();renderSprint();
}
function todayWords(){const tw=totalWords(),d=P.stats.daily[dayKey()];return Math.max(0,(d?.a||0)+Math.max(0,tw-(P.stats.last??tw)))}
function renderRing(){const r=$('#ring');if(!r||!P)return;const v=todayWords();const g=P.settings.goalDaily||1,p=Math.min(1,v/g),C=2*Math.PI*11;
  r.innerHTML=`<svg viewBox="0 0 28 28"><circle cx="14" cy="14" r="11" fill="none" stroke="var(--line)" stroke-width="3.5"/><circle cx="14" cy="14" r="11" fill="none" stroke="${p>=1?'var(--teal)':'var(--acc)'}" stroke-width="3.5" stroke-linecap="round" stroke-dasharray="${C*p} ${C}" transform="rotate(-90 14 14)"/></svg><span><b>${fmt(v)}</b> / ${fmt(g)} aujourd’hui</span>`;r.dataset.tip='Objectif du jour : '+fmt(v)+' mots sur '+fmt(g)+'. Clique pour le modifier.';r.onclick=objectifs}
const MILESTONES=[1000,5000,10000,20000,30000,40000,50000,60000,75000,90000,100000,150000];
window.onSaved=()=>{renderRing();if(!P)return;const m=P.meta;const tw=totalWords();
  if(todayWords()>=P.settings.goalDaily&&P.settings.goalDaily>0&&m.celebrated!==dayKey()){m.celebrated=dayKey();confetti();toast('Objectif du jour atteint : '+fmt(todayWords())+' mots. Bravo !',null,null,5000);projPut(P)}
  const ms=MILESTONES.filter(x=>tw>=x&&x>(m.ms||0)).pop();if(ms&&tw-ms<3000){m.ms=ms;toast('Cap des '+fmt(ms)+' mots franchi !',null,null,5000);if(ms>=10000)confetti();projPut(P)}else if(ms)m.ms=ms};
/* bandeau : seulement le déménagement du site. La sauvegarde a sa pastille dans la barre du haut (pastilleSauvegarde). */
async function renderBanner(){const b=$('#banner');if(!b||!P)return;b.innerHTML=DEM.bandeau();DEM.branche();pastilleSauvegarde()}
async function projectMenu(btn){const list=(await projAll()).sort((a,b)=>(b.updatedAt||0)-(a.updatedAt||0));const r=btn.getBoundingClientRect();
  menu(r.left,r.bottom+4,[...list.map(p=>({label:(p.id===P.id?'✓ ':'')+p.title,icon:'book',fn:()=>openProject(p.id)})),'-',{label:'Nouveau livre',icon:'plus',fn:()=>newProjectDialog()},{label:'Gérer mes livres',icon:'cog',fn:()=>go('reglages')}])}
let BC=null;
async function openProject(id){if(P){flushEd();await saveNow()}const p=await projGet(id);if(!p)return;const missing=p._missing;delete p._missing;P=migrate(p);SIG.clear();if(P.v===3)P.chapters.forEach(c=>c.scenes.forEach(s=>SIG.set(s.id,sceneSig(s))));
  if(missing)setTimeout(async()=>{const l=await safetyList(P.id);modal(`<h2>Des scènes semblent incomplètes</h2><p>${missing} scène${missing>1?'s':''} de « ${esc(P.title)} » n’ont pas pu être relues. Rien n’est effacé : tu peux restaurer une copie de sécurité automatique ou ouvrir une sauvegarde.</p>${l.map(x=>`<button class="btn" data-sl="${x.slot}" style="margin:4px 6px 0 0">Copie du ${fdate(x.day)} · ${fmt(x.words)} mots</button>`).join('')}<div class="acts"><button class="btn" data-close>Continuer quand même</button></div>`,{onOpen:(m2,close)=>{$$('[data-sl]',m2).forEach(b=>b.onclick=async()=>{const r=await safetyRestore(P.id,+b.dataset.sl);close();if(r){P=null;openProject(r.id);toast('Copie de sécurité restaurée.')}})}})},400);CUR=null;CH_SEL=null;W_SEL=null;N_SEL=null;AN.R=null;AN.evo=null;PJ='apercu';ROUTE.reprend();await loadAssets();await kvSet('last',id);applyTheme();applyEdStyle();buildShell();go(VIEW);document.title=P.title+' · Atelier d’écriture';SYNC.start();setTimeout(()=>startTour(),900);$('#syncst').onclick=()=>{const s=SYNC.status();if(s.state==='err')toast('Synchronisation en échec : '+s.lastErr+'. Nouvel essai…');SYNC.run()};
  try{BC=BC||new BroadcastChannel('atelier');BC.onmessage=e=>{if(!P)return;if(e.data.t==='open'&&e.data.id===P.id)BC.postMessage({t:'here',id:P.id});if(e.data.t==='here'&&e.data.id===P.id&&!openProject._warned){openProject._warned=1;modal(`<h2>Ce livre est déjà ouvert ailleurs</h2><p>« ${esc(P.title)} » est ouvert dans un autre onglet ou une autre fenêtre. Écrire dans les deux en même temps ferait perdre des modifications.</p><p class="muted">Ferme l’autre onglet, puis recharge celui-ci.</p><div class="acts"><button class="btn" data-close>Compris</button><button class="btn dark" onclick="location.reload()">Recharger</button></div>`)}};BC.postMessage({t:'open',id:P.id})}catch(_){}}
function newProjectDialog(){modal(`<h2>Nouveau livre</h2><div class="col"><label class="f">Titre<input class="in" id="nt" placeholder="Titre provisoire"></label><label class="f">Autrice / auteur<input class="in" id="na"></label><label class="f">Genre<select class="in" id="ng">${Object.entries(GENRES).map(([k,g])=>`<option value="${k}">${g.l}</option>`).join('')}</select><span class="h">Préremplit la structure, les courbes et les suggestions. Tout reste modifiable.</span></label></div><div class="acts"><button class="btn" data-close>Annuler</button><button class="btn pri" id="nok">Créer</button></div>`,{onOpen:(m,close)=>{$('#nok',m).onclick=async()=>{const p=newProject($('#nt',m).value.trim()||'Mon roman',$('#na',m).value.trim());applyGenre(p,$('#ng',m).value);await projPut(p);close();$('.welcome')?.remove();VIEW='projet';openProject(p.id)}}})}
function applyTheme(){const t=P?.settings.theme||'light';const dark=matchMedia('(prefers-color-scheme: dark)').matches;document.documentElement.dataset.theme=t==='auto'?(dark?'dark':'light'):t}

/* ================== PALETTE ================== */
function palette(){
  flushEd();const norm=s=>String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'');
  const cmds=[
    ...visibleViews().map(k=>({i:VIEWS[k].i,l:'Aller à : '+VIEWS[k].l,k:'espace',f:()=>go(k)})),
    {i:'plus',l:'Nouvelle scène',k:'action',f:()=>addScene()},{i:'plus',l:'Nouveau chapitre',k:'action',f:()=>addChapter()},{i:'focus',l:'Mode concentration',k:'action',f:()=>toggleFocus(true)},
    {i:'timer',l:'Lancer un sprint d’écriture',k:'action',f:()=>startSprint()},{i:'search',l:'Rechercher et remplacer',k:'action',f:()=>{go('manuscrit');openFind()}},{i:'note',l:'Note rapide',k:'action',f:()=>quickNote()},{i:'guide',l:'Revoir la visite guidée',k:'action',f:()=>{go('projet');setTimeout(()=>startTour(true),200)}},
    {i:'guide',l:'Relecture guidée de la scène',k:'action',f:()=>{go('manuscrit');setTimeout(startReview,120)}},{i:'speak',l:'Écouter la scène à voix haute',k:'action',f:()=>{go('manuscrit');setTimeout(readAloud,120)}},
    {i:'wand',l:'Corriger la typographie de la scène',k:'action',f:()=>{go('manuscrit');fixTypoScene()}},{i:'history',l:'Enregistrer une version de la scène',k:'action',f:()=>{go('manuscrit');makeSnap()}},
    {i:'img',l:'Couverture : ouvrir le Studio',k:'action',f:()=>pickCover()},{i:'target',l:'Modifier mes objectifs de mots',k:'action',f:()=>objectifs()},{i:'comment',l:'Signaler un problème',k:'action',f:()=>LEGAL.signale()},{i:'note',l:'Mentions légales',k:'action',f:()=>{location.hash='#/mentions'}},{i:'note',l:'Confidentialité',k:'action',f:()=>{location.hash='#/confidentialite'}},{i:'img',l:'Ajouter des images',k:'action',f:()=>{PJ='images';go('projet')}},{i:'out',l:'Exporter le livre',k:'action',f:()=>go('export')},{i:'save',l:'Télécharger une sauvegarde complète',k:'action',f:()=>downloadBackup()},{i:'sun',l:'Basculer thème clair / sombre',k:'action',f:()=>{P.settings.theme=document.documentElement.dataset.theme==='dark'?'light':'dark';applyTheme();touch()}},
    ...P.characters.map(c=>({i:'users',l:c.name,k:'personnage',f:()=>{CH_SEL=c.id;go('personnages')}})),
    ...P.world.map(w=>({i:'globe',l:w.name,k:(w.cat||'univers').toLowerCase(),f:()=>{W_SEL=w.id;go('univers')}})),
    ...P.notes.map(n=>({i:'note',l:n.title||'Note sans titre',k:'note',f:()=>{N_SEL=n.id;go('notes')}})),
    ...allScenes().map(x=>({i:'book',l:x.s.title||'Sans titre',sub:chLabel(x.c,x.ci),k:'scène',f:()=>openScene(x.s.id)})),
  ];
  const ov=document.createElement('div');ov.className='ov';ov.innerHTML=`<div class="pal"><input placeholder="Une scène, un personnage, une commande… ou un passage du texte" aria-label="Recherche"><div class="res"></div></div>`;document.body.appendChild(ov);
  const inp=$('input',ov),res=$('.res',ov);let items=[],sel=0;
  const close=()=>ov.remove();ov.onmousedown=e=>{if(e.target===ov)close()};
  const render=()=>{const q=norm(inp.value.trim());const terms=q.split(/\s+/).filter(Boolean);
    items=terms.length?cmds.filter(c=>terms.every(t=>norm(c.l+' '+(c.sub||'')+' '+c.k).includes(t))):cmds.filter(c=>c.k==='action').slice(0,8).concat(cmds.filter(c=>c.k==='espace'));
    if(q.length>2){allScenes().forEach(x=>{sceneParas(x.s).forEach((t,p)=>{const i=norm(t).indexOf(q);if(i>=0&&items.length<60)items.push({i:'search',l:'« …'+t.slice(Math.max(0,i-25),i+q.length+35)+'… »',sub:x.s.title,k:'texte',f:()=>focusIssue(x.s.id,p,i,i+q.length)})})})}
    items=items.slice(0,60);sel=clamp(sel,0,Math.max(0,items.length-1));
    res.innerHTML=items.map((c,i)=>`<div class="r ${i===sel?'on':''}" data-i="${i}">${ic(c.i,'i s')}<span>${esc(c.l)}</span>${c.sub?`<span class="sn">${esc(c.sub)}</span>`:''}<span class="k">${esc(c.k)}</span></div>`).join('')||'<div class="empty small">Aucun résultat</div>';
    $('.r.on',res)?.scrollIntoView({block:'nearest'})};
  inp.oninput=()=>{sel=0;render()};
  inp.onkeydown=e=>{if(e.key==='ArrowDown'){sel=Math.min(items.length-1,sel+1);render();e.preventDefault()}else if(e.key==='ArrowUp'){sel=Math.max(0,sel-1);render();e.preventDefault()}else if(e.key==='Enter'){const c=items[sel];if(c){close();c.f()}}else if(e.key==='Escape')close()};
  res.onclick=e=>{const r=e.target.closest('[data-i]');if(r){close();items[+r.dataset.i].f()}};
  render();inp.focus();
}

/* ================== EXPORT ================== */
function viewExport(el){
  const o=P.meta.exp=Object.assign({chapNum:'chapitre',chapTitles:true,sep:'*',titlePage:true,toc:true,drafts:true,paper:'a5',font:'Literata',fontSize:11,recto:false,noIndentFirst:true,contact:'',only:null},P.meta.exp||{});delete o.cover;
  const st=bookStats();
  const cards=[
    {k:'docx',f:'WORD',c:'#2b579a',t:'Version roman',g:'docx',d:'Mise en page de livre (A5, Garamond, justifié, alinéas), sommaire, numéros de page, parties, chapitres et images.'},
    {k:'ms',f:'WORD',c:'#2b579a',t:'Manuscrit pour éditeur',g:'manuscrit',d:'A4, Times 12, interligne 1,5, marges 2,5 cm, page de garde avec nombre de mots et de signes, en-tête, pages numérotées.'},
    {k:'epub',f:'EPUB',c:'#1a8a7a',t:'Livre numérique',g:'epub',d:'Pour liseuses (Kobo, Kindle via Send to Kindle, Apple Livres), avec sommaire, couverture et images.'},
    {k:'pdf',f:'PDF',c:'#b8322e',t:'PDF et impression',d:'Mise en page prête à imprimer au format choisi (A5, poche, 6×9 pouces…). Choisis « Enregistrer en PDF » dans la fenêtre qui s’ouvre.'},
    {k:'html',f:'WEB',c:'#d07a2a',t:'Page web',d:'Le livre en une page élégante, à ouvrir dans n’importe quel navigateur ou à envoyer à des bêta-lecteurs.'},
    {k:'md',f:'MD',c:'#4a5a66',t:'Markdown',g:'markdown',d:'Pour Wattpad, un blog, Obsidian ou Notion. Italique et gras conservés.'},
    {k:'txt',f:'TXT',c:'#607d8b',t:'Texte brut',d:'Le texte nu, sans mise en forme. Lisible partout.'},
    {k:'bible',f:'WORD',c:'#8a4fb0',t:'Bible de l’histoire',d:'Fiches personnages, relations, univers, calendrier et tropes réunis dans un document.'},
    {k:'syn',f:'WORD',c:'#8a4fb0',t:'Synopsis détaillé',g:'synopsis',d:'Résumé chapitre par chapitre et scène par scène.'},
    {k:'json',f:'SAUV.',c:'#2e1a36',t:'Sauvegarde complète',d:'Tout le projet (texte, versions, fiches, images, statistiques) dans un fichier réimportable.'},
  ];
  el.innerHTML=`<div class="pad"><div class="vhead"><div class="grow"><h1>Export et import</h1><p>${fmt(st.w)} mots · ${G('signes',fmt(st.signes)+' signes')} · environ ${fmt(st.pages)} pages imprimées.</p></div></div>
  <div class="excards">${cards.map(c=>`<div class="excard"><span class="fmt" style="--fc:${c.c}">${c.f}</span><b>${c.g?G(c.g,c.t):c.t}</b><p>${c.d}</p><button class="btn ${c.k==='docx'?'pri':''}" data-x="${c.k}">${ic('out','i s')}${c.k==='pdf'?'Préparer l’impression':'Télécharger'}</button></div>`).join('')}</div>
  <div class="grid2 sect"><div class="card"><h3>Mise en forme</h3><div class="fgrid">
   <label class="f">Numérotation des chapitres<select class="in" data-o="chapNum"><option value="chapitre">Chapitre 1</option><option value="lettres">Chapitre un</option><option value="num">1</option><option value="roman">I</option><option value="none">Aucune</option></select></label>
   <label class="f">Séparateur de scènes<select class="in" data-o="sep"><option value="*">*</option><option value="* * *">* * *</option><option value="❦">❦</option><option value="◆">◆</option><option value="~">~</option><option value="#">#</option></select></label>
   <label class="chk"><input type="checkbox" data-o="chapTitles">Titres des chapitres</label><label class="chk"><input type="checkbox" data-o="titlePage">Page de titre</label><label class="chk"><input type="checkbox" data-o="toc">Sommaire</label><label class="chk"><input type="checkbox" data-o="noIndentFirst">Pas d’alinéa au premier paragraphe</label><label class="chk"><input type="checkbox" data-o="drafts">Inclure les scènes au statut « Idée »</label>
   <label class="f full">Coordonnées pour le manuscrit éditeur<input class="in" data-o="contact" placeholder="adresse e-mail · téléphone"></label>
  </div><div class="sect"><b class="small">Chapitres à exporter</b><div class="row wrap" style="margin-top:8px">${P.chapters.map((c,i)=>`<label class="chip x"><input type="checkbox" data-ch="${c.id}" ${!o.only||o.only.includes(c.id)?'checked':''}> ${esc(chLabel(c,i))}</label>`).join('')}</div></div></div>
  <div class="card"><h3>Impression et PDF</h3><div class="fgrid"><label class="f">Format<select class="in" data-o="paper"><option value="a5">A5 (14,8 × 21 cm)</option><option value="poche">Poche (11 × 17,8 cm)</option><option value="royal">Grand format (15,6 × 23,4 cm)</option><option value="us">6 × 9 pouces (Amazon KDP)</option><option value="a4">A4</option></select></label><label class="f">Police<select class="in" data-o="font">${['Literata','EB Garamond','Lora','Georgia'].map(f=>`<option>${f}</option>`).join('')}</select></label><label class="f">Taille (points)<input class="in" type="number" min="8" max="16" step=".5" data-o="fontSize"></label><label class="chk"><input type="checkbox" data-o="recto">Chapitres sur la page de droite</label></div>
   <div class="sect row">${couverture()?`<img src="${couverture().data}" alt="" style="height:84px;border-radius:4px">`:''}<div class="grow small muted">La couverture de l’EPUB est celle du tableau de bord.</div><button class="btn sm" id="cov2">${ic('img','i s')}Studio couverture</button></div></div></div>
  <div class="card sect"><h3>Importer un texte existant</h3><p class="muted" style="margin-top:0">Récupère un brouillon Word (.docx), texte (.txt), Markdown (.md) ou page web. Les chapitres sont détectés automatiquement (titres Word, lignes « Chapitre… », titres Markdown) et les séparateurs *** créent de nouvelles scènes.</p><div class="row wrap"><button class="btn dark" id="impT">${ic('up','i s')}Importer un texte dans ce livre</button><button class="btn" id="impB">${ic('folder','i s')}Ouvrir une sauvegarde</button></div></div></div>`;
  $$('[data-o]',el).forEach(i=>{const k=i.dataset.o;if(i.type==='checkbox')i.checked=!!o[k];else i.value=o[k]??'';i.onchange=()=>{o[k]=i.type==='checkbox'?i.checked:i.type==='number'?+i.value:i.value;touch()}});
  $$('[data-ch]',el).forEach(i=>i.onchange=()=>{const ids=$$('[data-ch]',el).filter(x=>x.checked).map(x=>x.dataset.ch);o.only=ids.length===P.chapters.length?null:ids;touch()});
  $('#cov2').onclick=async()=>{await pickCover();viewExport(el)};
  el.onclick=async e=>{const b=e.target.closest('[data-x]');if(!b)return;flushEd();const k=b.dataset.x,n=safeName(P.title);
    try{if(k==='docx')download(n+'.docx',exportDocx({...o,mode:'roman'}));
      else if(k==='ms')download(n+' - manuscrit.docx',exportDocx({...o,mode:'manuscrit',toc:false}));
      else if(k==='epub')download(n+'.epub',await exportEpub(o),'application/epub+zip');
      else if(k==='pdf')printBook(o);
      else if(k==='md')download(n+'.md',exportMd(o),'text/markdown');
      else if(k==='txt')download(n+'.txt',exportTxt(o),'text/plain');
      else if(k==='html')download(n+'.html',exportHtml(o),'text/html');
      else if(k==='bible')download(n+' - bible.docx',bibleDocx());
      else if(k==='syn')download(n+' - synopsis.docx',synopsisDocx());
      else if(k==='json')await downloadBackup();
      if(k!=='pdf')toast('Fichier prêt : il est dans tes téléchargements.')}catch(err){console.error(err);toast('Échec de l’export : '+err.message)}};
  $('#impT').onclick=async()=>{const f=await pickFile('.docx,.txt,.md,.markdown,.html,.htm');if(!f)return;try{const chs=await importText(f);if(!chs.length)return toast('Aucun texte trouvé dans ce fichier.');const w=chs.reduce((a,c)=>a+c.scenes.reduce((b,s)=>b+wc(htmlParas(s.html).join(' ')),0),0);
    if(!await ask('Importer « '+f.name+' » ?',`${plural(chs.length,'chapitre')} et ${plural(w,'mot')} détectés. Ils seront ajoutés à la fin du livre.`,{ok:'Importer'}))return;
    const empty=P.chapters.length===1&&chWords(P.chapters[0])===0;if(empty)P.chapters=[];chs.forEach(c=>P.chapters.push(c));migrate(P);
    P.stats.last=totalWords();touch();CUR=null;toast('Import terminé.');go('manuscrit')}catch(err){console.error(err);toast('Import impossible : '+err.message)}};
  $('#impB').onclick=async()=>{const f=await pickFile('.json');if(!f)return;const p=await importBackup(f);if(p){toast('Sauvegarde ouverte.');openProject(p.id)}};
}

/* ================== RÉGLAGES ================== */
async function viewSettings(el){
  const s=P.settings;const list=(await projAll()).sort((a,b)=>(b.updatedAt||0)-(a.updatedAt||0));const dir=await kvGet('dir:'+P.id).catch(()=>null);
  const est=navigator.storage?.estimate?await navigator.storage.estimate().catch(()=>null):null;const persisted=navigator.storage?.persisted?await navigator.storage.persisted().catch(()=>false):false;
  const fonts=['Literata','EB Garamond','Lora','DM Sans','Georgia'];
  el.innerHTML=`<div class="pad"><div class="vhead"><div class="grow"><h1>Réglages</h1><p>Adapte l’atelier à ton livre et à ta façon d’écrire.</p></div></div>
  <div class="grid2"><div class="card"><h3>Le livre</h3><div class="fgrid"><label class="f full">Titre<input class="in" data-p="title" value="${esc(P.title)}"></label><label class="f full">Sous-titre<input class="in" data-p="subtitle" value="${esc(P.subtitle||'')}"></label><label class="f">Autrice / auteur<input class="in" data-p="author" value="${esc(P.author||'')}"></label><label class="f">Genre affiché<input class="in" data-p="genre" value="${esc(P.genre||genreOf().l)}"></label></div></div>
  <div class="card"><h3>Sauvegardes</h3>
   <p style="margin-top:0">Chaque modification est enregistrée automatiquement dans ce navigateur. ${persisted?'Le stockage est <b>protégé</b> : le navigateur ne l’effacera pas de lui-même.':''} Pour ne jamais rien perdre, ajoute une copie dans un dossier.</p>
   <div class="row wrap">${fsOK()?`<button class="btn dark" id="sDir">${ic('folder','i s')}${dir?'Changer de dossier':'Sauvegarde automatique dans un dossier'}</button>`:''}<button class="btn" id="sDl">${ic('save','i s')}Télécharger une copie</button><button class="btn" id="sIm">${ic('up','i s')}Ouvrir une sauvegarde</button></div>
   <p class="small muted">${dir?`Dossier : <b>${esc(dir.name)}</b> — une copie à jour, plus une par jour dans « Historique ». `:''}Dernière copie hors du navigateur : ${P.meta.lastBackup?ago(P.meta.lastBackup):'jamais'}.${est?` Espace utilisé : ${(est.usage/1048576).toFixed(1).replace('.',',')} Mo.`:''}</p>
   <div class="note">Choisis un dossier synchronisé (Google Drive, OneDrive, Dropbox) : tu auras une copie en ligne et tu pourras retrouver le livre sur un autre ordinateur en ouvrant la sauvegarde.</div></div></div>
  <div class="card sect"><h3>Personnaliser l’atelier</h3><div class="grid2" style="gap:28px">
   <div class="col" style="gap:16px"><label class="f">Genre du livre<select class="in" id="gen">${Object.entries(GENRES).map(([k,g])=>`<option value="${k}" ${P.genreKey===k?'selected':''}>${g.l}</option>`).join('')}</select><span class="h">Change la structure proposée, les courbes de tension, les tropes suggérés et les champs des fiches.</span></label>
    <label class="f"><span class="fl">${G('structure','Structure narrative')}</span><select class="in" id="str">${Object.entries(STRUCTS).map(([k,v])=>`<option value="${k}" ${P.structure===k?'selected':''}>${v.l}</option>`).join('')}</select></label>
    <div><b class="small" style="color:var(--ink2)">${G('tension','Courbes de tension')} suivies scène par scène</b><div id="trk" style="margin-top:8px"></div><button class="btn sm" id="addTr" style="margin-top:6px">${ic('plus','i s')}Ajouter une courbe</button></div>
    <label class="chk"><input type="checkbox" data-s="gcd" ${s.gcd?'checked':''}>Afficher « Objectif · Obstacle · Issue » dans chaque scène${Gi('gcd')}</label>
    <button class="btn sm" id="cfS" style="align-self:flex-start">${ic('users','i s')}Personnaliser les fiches personnages</button></div>
   <div><b class="small" style="color:var(--ink2)">Espaces affichés dans le menu</b><p class="small muted" style="margin:4px 0 10px">Masque ce dont tu ne te sers pas pour garder un atelier épuré. Rien n’est supprimé.</p><div class="col" style="gap:9px">${MODULES.map(([k,l])=>`<label class="chk"><input type="checkbox" data-mod="${k}" ${modOn(k)?'checked':''}>${l}</label>`).join('')}</div></div></div></div>
  <div class="grid2 sect"><div class="card"><h3>Apparence</h3><div class="fgrid">
   <label class="f full">Thème<div class="seg" id="th" role="group" aria-label="Thème">${[['light','Clair'],['sepia','Sépia'],['dark','Sombre'],['auto','Comme le système']].map(([k,l])=>`<button data-t="${k}" class="${s.theme===k?'on':''}">${l}</button>`).join('')}</div></label>
   <label class="f">Police<select class="in" data-s="font">${fonts.map(f=>`<option ${s.font===f?'selected':''} style="font-family:'${f}'">${f}</option>`).join('')}</select></label>
   <label class="f">Taille du texte · <output>${s.fontSize} px</output><input type="range" min="16" max="24" data-s="fontSize" value="${Math.min(24,Math.max(16,s.fontSize))}"></label>
   <label class="f">Largeur de la page · <output>${s.width} px</output><input type="range" min="520" max="1100" step="20" data-s="width" value="${s.width}"></label>
   <label class="f">Interligne · <output>${String(s.lh).replace('.',',')}</output><input type="range" min="1.3" max="2.4" step=".05" data-s="lh" value="${s.lh}"></label>
   <label class="chk"><input type="checkbox" data-s="indent" ${s.indent?'checked':''}>Alinéas (retrait de première ligne)</label><label class="chk"><input type="checkbox" data-s="justify" ${s.justify?'checked':''}>Texte justifié</label></div></div>
  <div class="card"><h3>Aides à l’écriture</h3><div class="col" style="gap:12px">
   <label class="chk"><input type="checkbox" data-s="autoTypo" ${s.autoTypo?'checked':''}><span>Typographie française automatique pendant la frappe<br><span class="small muted">« », ’, …, ${G('insecable','espaces insécables')}, ${G('cadratin','tiret de dialogue')}</span></span></label>
   <label class="chk"><input type="checkbox" data-s="typewriter" ${s.typewriter?'checked':''}><span>${G('typewriter','Défilement machine à écrire')}</span></label>
   <label class="chk"><input type="checkbox" data-s="dim" ${s.dim?'checked':''}>Estomper les paragraphes autour du curseur</label>
   <label class="chk"><input type="checkbox" data-s="margin" ${s.margin!==false?'checked':''}>Afficher commentaires et remarques dans la marge du texte (sur grand écran)</label>
   <div class="fgrid" style="grid-template-columns:1fr 1fr"><label class="f">Objectif quotidien (mots)<input class="in" type="number" step="50" data-s="goalDaily" value="${s.goalDaily}"></label><label class="f">Objectif du livre (mots)<input class="in" type="number" step="1000" data-s="goalTotal" value="${s.goalTotal}"></label></div>
   <label class="f">${G('repetition','Fenêtre de répétition')} (mots)<input class="in" type="number" min="10" max="300" data-s="repWindow" value="${s.repWindow}"></label>
   <label class="f">Mots ignorés par la relecture<input class="in" data-s="ignore" value="${esc(s.ignore)}" placeholder="noms de lieux, vocabulaire du thème…"></label></div></div></div>
  <div class="grid2 sect"><div class="card"><h3>Relecture</h3><div class="col" style="gap:12px">${GL.avail()?`<label class="chk"><input type="checkbox" id="glOn" ${s.gl!==false?'checked':''}><span>Correcteur d’orthographe et de grammaire Grammalecte<br><span class="small muted">Libre et gratuit, fonctionne hors ligne : ton texte ne quitte jamais l’appareil. Environ 8 Mo téléchargés une seule fois, et 32 Mo de plus sur ordinateur pour la relecture approfondie en arrière-plan. Les confusions de mots (ou/où, -é/-er…) sont repérées grâce à un modèle appris sur <a href="https://fr.wikisource.org" target="_blank" rel="noopener">Wikisource</a> et <a href="https://fr.wikipedia.org" target="_blank" rel="noopener">Wikipédia</a>, licence <a href="https://creativecommons.org/licenses/by-sa/4.0/deed.fr" target="_blank" rel="noopener">CC BY-SA 4.0</a>.</span></span></label><label class="chk"><input type="checkbox" data-s="glAlways" ${s.glAlways!==false?'checked':''}>Souligner en permanence les fautes d’orthographe et de grammaire</label><label class="chk"><input type="checkbox" data-s="oral" ${s.oral?'checked':''}><span>Narrateur au ton oral<br><span class="small muted">Ne signale plus les négations sans « ne » dans le récit (« je sais pas »). Dans les dialogues, elles ne sont jamais signalées.</span></span></label>`:'<p class="small muted" style="margin:0">Le correcteur complet Grammalecte est disponible dans la version installée de l’atelier (le site). Ici, seules les fautes fréquentes sont détectées.</p>'}
   <div><b class="small" style="color:var(--ink2)">Mon dictionnaire</b><p class="small muted" style="margin:3px 0 8px">Les mots ajoutés ne sont plus signalés. Les noms des personnages et des lieux y sont inclus automatiquement.</p><div class="wl" id="dictl">${(P.dict||[]).map((w,i)=>`<span class="chip">${esc(w)}<button class="btn sm ghost" data-dx="${i}" style="height:20px;padding:0 5px" aria-label="Retirer">${ic('x','i s')}</button></span>`).join('')||'<span class="small muted">Vide pour l’instant.</span>'}</div></div></div></div>
  <div class="card"><h3>Copies de sécurité automatiques</h3><p class="small muted" style="margin-top:-4px">Chaque jour, l’atelier garde en interne une copie du livre (trois jours glissants), en plus des sauvegardes que tu fais. En cas de souci, tu peux y revenir.</p><div class="col" id="safel" style="gap:6px"><span class="small muted">Chargement…</span></div>
   ${installCard()}</div></div>
  <div class="card sect" id="syncCard"></div>
  <div class="grid2 sect"><div class="card"><h3>Mes livres</h3><div class="col" style="gap:0">${list.map(p=>`<div class="row" style="padding:9px 0;border-bottom:1px solid var(--line)"><span class="grow"><b>${esc(p.title)}</b><br><span class="small muted">modifié ${p.updatedAt?ago(p.updatedAt):'—'}</span></span>${p.id===P.id?'<span class="tag">ouvert</span>':`<button class="btn sm" data-open="${p.id}">Ouvrir</button>`}<button class="btn sm ic ghost" data-dup="${p.id}" data-tip="Dupliquer">${ic('copy','i s')}</button><button class="btn sm ic ghost" data-del="${p.id}" data-tip="Supprimer">${ic('trash','i s')}</button></div>`).join('')}<button class="btn" id="sNew" style="margin-top:12px;align-self:flex-start">${ic('plus','i s')}Nouveau livre</button></div></div>
  <div class="card"><div class="row"><h3 class="grow">Raccourcis clavier</h3><button class="btn sm" id="tourB">${ic('guide','i s')}Revoir la visite guidée</button></div><table class="t">${[['Ctrl K','Rechercher, aller n’importe où'],['Ctrl S','Enregistrer maintenant'],['Ctrl H','Rechercher et remplacer'],['Ctrl B · Ctrl I','Gras · italique'],['Ctrl Alt M','Commenter la sélection'],['Ctrl Maj F','Mode concentration'],['Ctrl Maj N','Note rapide'],['Alt ↑ · Alt ↓','Scène précédente · suivante'],['Alt Maj ↑ · ↓','Déplacer la scène sélectionnée dans le plan'],['Échap','Fermer, quitter la concentration'],['Clic droit','Menu d’une scène ou d’un chapitre']].map(([k,l])=>`<tr><td style="white-space:nowrap">${k.split(' ').map(x=>x==='·'?' ':`<kbd>${x}</kbd>`).join(' ')}</td><td>${l}</td></tr>`).join('')}</table><p class="small muted" style="margin-bottom:0">Correcteur : Grammalecte 2.3.1 (Olivier R. et Algoo SAS, licence GNU GPL v3, grammalecte.net). Polices Literata, DM Sans, EB Garamond, Lora, Dancing Script et Cormorant Garamond : SIL Open Font License. Livre en 3D : three.js (licence MIT). Toutes les données restent sur cet appareil.</p><p class="small" style="margin:10px 0">${LEGAL.liens()}</p><button class="btn sm" id="sgB">${ic('comment','i s')}Signaler un problème</button></div></div></div>`;
  syncCard();$('#sgB').onclick=()=>LEGAL.signale();sommaireReglages(el);$('#tourB')&&($('#tourB').onclick=()=>{go('projet');setTimeout(()=>startTour(true),200)});
  safetyList(P.id).then(l=>{const el=$('#safel');if(!el)return;el.innerHTML=l.length?l.map(x=>`<div class="row"><span class="grow small">${x.slot===0?'Aujourd’hui':'Copie'} du ${fdate(x.day)} · ${fmt(x.words)} mots</span><button class="btn sm" data-rs="${x.slot}">Restaurer</button></div>`).join(''):'<span class="small muted">La première copie sera faite à la prochaine modification.</span>';$$('[data-rs]',el).forEach(b=>b.onclick=async()=>{if(!await ask('Restaurer cette copie ?','Le livre reviendra à son état de ce jour-là. Par sécurité, télécharge d’abord une copie de l’état actuel si tu as un doute.',{ok:'Restaurer',danger:true}))return;flushEd();const r=await safetyRestore(P.id,+b.dataset.rs);if(r){P=null;openProject(r.id);toast('Copie restaurée.')}})});
  $('#glOn')&&($('#glOn').onchange=e=>{s.gl=e.target.checked;touch();if(s.gl)GL.start();toast(s.gl?'Correcteur activé.':'Correcteur désactivé.')});
  $('#dictl').onclick=e=>{const x=e.target.closest('[data-dx]');if(!x)return;P.dict.splice(+x.dataset.dx,1);touch();viewSettings(el)};
  $('#instB')&&($('#instB').onclick=async()=>{if(!window._bip)return;window._bip.prompt();const r=await window._bip.userChoice;if(r.outcome==='accepted')toast('Application installée.');window._bip=null;viewSettings(el)});
  const trk=()=>{$('#trk').innerHTML=P.tracks.map((t,i)=>`<div class="row" style="margin-bottom:6px"><input type="color" data-tc="${i}" value="${t.c}" style="width:34px;height:34px;border:0;background:none;padding:0"><input class="in" data-tl="${i}" value="${esc(t.l)}"><button class="btn ic ghost" data-tx="${i}" data-tip="Retirer">${ic('trash','i s')}</button></div>`).join('')};trk();
  el.oninput=e=>{const t=e.target;if(t.dataset.p){P[t.dataset.p]=t.value;touch();if(t.dataset.p==='title'){$('#ptitle').innerHTML=esc(P.title)+' '+ic('chev','i s');document.title=P.title+' · Atelier d’écriture'}}
    if(t.dataset.s){const k=t.dataset.s;s[k]=t.type==='checkbox'?t.checked:t.type==='range'||t.type==='number'?+t.value:t.value;const o=t.parentNode.querySelector('output');if(o)o.textContent=String(t.value).replace('.',',')+(k==='fontSize'||k==='width'?' px':'');applyEdStyle();touch();if(k==='goalDaily')renderRing()}
    if(t.dataset.tl!=null){P.tracks[+t.dataset.tl].l=t.value;touch()}if(t.dataset.tc!=null){P.tracks[+t.dataset.tc].c=t.value;touch()}};
  el.onchange=async e=>{const t=e.target;if(t.dataset.mod){s.modules[t.dataset.mod]=t.checked;touch();$('#navl').innerHTML=navHtml();$$('.nav [data-v]').forEach(b=>b.classList.toggle('on',b.dataset.v===VIEW))}
    if(t.id==='str'){P.structure=t.value;touch();toast('Structure : '+STRUCTS[t.value].l)}
    if(t.id==='gen'){const g=GENRES[t.value];if(await ask('Passer au genre « '+g.l+' » ?','La structure, les courbes de tension et les suggestions seront adaptées. Ton texte, tes fiches et tes notes ne changent pas.',{ok:'Changer'})){applyGenre(P,t.value);touch();viewSettings(el)}else t.value=P.genreKey}};
  $('#th').onclick=e=>{const b=e.target.closest('[data-t]');if(!b)return;s.theme=b.dataset.t;applyTheme();touch();$$('#th button').forEach(x=>x.classList.toggle('on',x===b))};
  el.addEventListener('click',async e=>{const tx=e.target.closest('[data-tx]');if(tx){if(P.tracks.length<2)return toast('Garde au moins une courbe.');P.tracks.splice(+tx.dataset.tx,1);touch();trk()}if(e.target.closest('#addTr')){if(P.tracks.length>=4)return toast('Quatre courbes au maximum, pour rester lisible.');P.tracks.push({k:uid('t'),l:'Nouvelle courbe',c:COLORS[P.tracks.length+2]});touch();trk()}if(e.target.closest('#cfS'))fieldsModal(()=>{})});
  $('#sDir')&&($('#sDir').onclick=async()=>{if(await chooseBackupDir()){toast('Sauvegarde automatique activée.');viewSettings(el)}});
  $('#sDl').onclick=()=>downloadBackup();$('#sIm').onclick=async()=>{const f=await pickFile('.json');if(!f)return;const p=await importBackup(f);if(p){toast('Sauvegarde ouverte.');openProject(p.id)}};
  $('#sNew').onclick=()=>newProjectDialog();
  el.addEventListener('click',async e=>{const o=e.target.closest('[data-open]'),d=e.target.closest('[data-dup]'),x=e.target.closest('[data-del]');
    if(o)openProject(o.dataset.open);
    if(d){flushEd();await saveNow();const old=d.dataset.dup,p=copieLivre(await projGet(old));p.title+=' (copie)';migrate(p);await projPut(p);await cloneAssets(await assetsOf(old),p);toast('Copie créée.');viewSettings(el)}
    if(x){const p=await projGet(x.dataset.del);if(!await ask('Supprimer définitivement « '+p.title+' » ?','Le livre et ses images seront effacés de ce navigateur. Télécharge une copie avant si tu as le moindre doute. Cette action est irréversible.',{ok:'Supprimer définitivement',danger:true}))return;await projDel(p.id);await kvDel('dir:'+p.id).catch(()=>{});if(p.id===P.id){const rest=await projAll();if(rest.length)openProject(rest[0].id);else{P=null;welcome()}}else viewSettings(el)}});
}

/* ================== ACCUEIL ================== */
async function welcome(){
  const list=(await projAll()).sort((a,b)=>(b.updatedAt||0)-(a.updatedAt||0));
  const w=document.createElement('div');w.className='welcome';
  w.innerHTML=`<div class="l"><h1>Ton atelier<br>d’écriture.</h1><p>Écrire, construire, relire et publier ton livre au même endroit. Tout reste sur ton ordinateur : pas de compte, pas d’abonnement, pas besoin d’internet.</p>
  <div class="feat">${[['book','Manuscrit en chapitres et scènes'],['scan','Relecture avancée en français'],['chart','Structure et courbes de tension'],['users','Personnages, relations, univers'],['home','Suivi du projet jusqu’à l’édition'],['out','Export Word, EPUB, PDF']].map(([i,l])=>`<div>${ic(i,'i s')}${l}</div>`).join('')}</div>
  ${list.length?`<div class="col" style="max-width:460px;gap:6px"><b class="small muted">Reprendre</b>${list.slice(0,4).map(p=>`<button class="btn" data-open="${p.id}" style="justify-content:flex-start">${ic('book','i s')}${esc(p.title)}</button>`).join('')}</div>`:''}
  <div class="col" style="max-width:460px"><input class="in" id="wt" placeholder="Titre de ton livre (provisoire, il se change)"><input class="in" id="wa" placeholder="Ton nom ou pseudo (facultatif)"><select class="in" id="wg" aria-label="Genre">${Object.entries(GENRES).map(([k,g])=>`<option value="${k}">${g.l}</option>`).join('')}</select><div class="row wrap"><button class="btn pri" id="wgo">Commencer mon livre</button><button class="btn ghost" id="wdemo">Explorer un exemple</button></div><div class="row wrap"><button class="btn ghost sm" id="wimp">${ic('up','i s')}Importer un brouillon Word</button><button class="btn ghost sm" id="wbk">${ic('folder','i s')}Ouvrir une sauvegarde</button></div></div><p class="small wleg">${LEGAL.liens()}</p></div>
  <div class="r"><svg viewBox="0 0 400 500" style="width:78%;max-width:420px" aria-hidden="true"><defs><linearGradient id="gp" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#d6456a"/><stop offset="1" stop-color="#8a4fb0"/></linearGradient></defs><rect x="96" y="70" width="220" height="320" rx="10" fill="#ffffff10" stroke="#ffffff30" stroke-width="2" transform="rotate(-6 200 230)"/><rect x="90" y="80" width="220" height="320" rx="10" fill="#fff"/><path d="M122 140h156M122 166h156M122 192h110M122 238h156M122 264h156M122 290h80" stroke="#d9d0de" stroke-width="6" stroke-linecap="round"/><path d="M122 238h70" stroke="#d6456a" stroke-width="6" stroke-linecap="round" opacity=".55"/><rect x="232" y="320" width="120" height="120" rx="60" fill="url(#gp)"/><path d="M268 382l14 14 30-30" stroke="#fff" stroke-width="9" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M300 70l40-40M318 92l52-12" stroke="#ffffff60" stroke-width="3" stroke-linecap="round"/></svg></div>`;
  document.body.appendChild(w);
  $$('[data-open]',w).forEach(b=>b.onclick=()=>{w.remove();openProject(b.dataset.open)});
  $('#wgo',w).onclick=async()=>{const p=newProject($('#wt',w).value.trim()||'Mon roman',$('#wa',w).value.trim());applyGenre(p,$('#wg',w).value);await projPut(p);w.remove();VIEW='projet';await openProject(p.id)};
  $('#wdemo',w).onclick=async()=>{const p=demoProject();await projPut(p);w.remove();VIEW='projet';await openProject(p.id)};
  $('#wimp',w).onclick=async()=>{const f=await pickFile('.docx,.txt,.md,.html');if(!f)return;try{const chs=await importText(f);if(!chs.length)return toast('Aucun texte trouvé.');const p=newProject(f.name.replace(/\.\w+$/,''),$('#wa',w).value.trim());applyGenre(p,$('#wg',w).value);p.chapters=chs;migrate(p);P=p;p.stats.last=totalWords();await projPut(p);w.remove();VIEW='manuscrit';openProject(p.id);toast(plural(chs.length,'chapitre')+' importé'+(chs.length>1?'s':'')+'.')}catch(e){toast('Import impossible : '+e.message)}};
  SYNC.cfg().then(c=>{if(!c)return;const b=document.createElement('button');b.className='btn';b.innerHTML=ic('cloud','i s')+'Récupérer depuis Dropbox';b.onclick=()=>remoteBooksDialog();$('#wbk',w).after(b)});
  $('#wbk',w).onclick=async()=>{const f=await pickFile('.json');if(!f)return;const p=await importBackup(f);if(p){w.remove();openProject(p.id)}};
}

/* ================== INSTALLATION (application web) ================== */
const isIOS=()=>/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.maxTouchPoints>1&&/Macintosh/.test(navigator.userAgent));
const isStandalone=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
function installCard(){if(isStandalone()||!/^https?:$/.test(location.protocol))return'';
  if(isIOS())return`<div class="note blue sect"><b>Installer l’atelier sur l’iPhone ou l’iPad</b><br>Dans Safari, touche le bouton Partager <span style="font-size:15px">⬆︎</span>, puis « Sur l’écran d’accueil ». L’atelier s’ouvrira alors comme une vraie application, même sans connexion.</div>`;
  if(window._bip)return`<div class="note blue sect row"><span class="grow"><b>Installer l’atelier comme une application</b><br>Une icône sur le bureau, une fenêtre à part, et le fonctionnement hors ligne.</span><button class="btn dark" id="instB">Installer</button></div>`;return''}
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();window._bip=e});
function registerSW(){if(!('serviceWorker'in navigator)||!/^https?:$/.test(location.protocol))return;
  navigator.serviceWorker.register('sw.js').then(reg=>{const ask=w=>{toast('Une nouvelle version de l’atelier est prête.','Mettre à jour',()=>{flushEd();saveNow().finally(()=>w.postMessage('skip'))},60000)};
    if(reg.waiting&&navigator.serviceWorker.controller)ask(reg.waiting);
    reg.addEventListener('updatefound',()=>{const w=reg.installing;w&&w.addEventListener('statechange',()=>{if(w.state==='installed'&&navigator.serviceWorker.controller)ask(w)})});
    setInterval(()=>reg.update().catch(()=>{}),36e5)}).catch(e=>console.warn('SW',e));
  let rl=false;navigator.serviceWorker.addEventListener('controllerchange',()=>{if(rl)return;rl=true;location.reload()})}

/* ================== RACCOURCIS ================== */
document.addEventListener('keydown',e=>{
  if(!P)return;const k=e.key.toLowerCase(),mod=e.ctrlKey||e.metaKey;
  if(mod&&k==='k'){e.preventDefault();palette()}
  else if(mod&&!e.shiftKey&&k==='s'){e.preventDefault();flushEd();saveNow();if(VIEW==='manuscrit')makeSnap();else toast('Enregistré.',null,null,1500)}
  else if(mod&&k==='h'){e.preventDefault();if(VIEW!=='manuscrit')go('manuscrit');openFind()}
  else if(mod&&e.altKey&&k==='m'){e.preventDefault();if(VIEW==='manuscrit')addComment()}
  else if(mod&&e.shiftKey&&k==='f'){e.preventDefault();toggleFocus()}
  else if(mod&&e.shiftKey&&k==='n'){e.preventDefault();quickNote()}
  else if(e.key==='Escape'&&!$('.ov')){if(REV)stopReview();else if(READ)stopRead();else if(document.body.classList.contains('focus'))toggleFocus(false)}
  else if(e.altKey&&(e.key==='ArrowDown'||e.key==='ArrowUp')&&VIEW==='manuscrit'){e.preventDefault();const a=allScenes(),i=a.findIndex(x=>x.s.id===CUR),n=a[i+(e.key==='ArrowDown'?1:-1)];if(n)openScene(n.s.id)}
});
/* retour, avance et liens : voir ROUTE (route.js) */
window.addEventListener('beforeunload',e=>{if(_dirtyFromEd||_saveT){flushEd();saveNow();e.preventDefault();e.returnValue=''}});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&P){flushEd();saveNow()}});
matchMedia('(prefers-color-scheme: dark)').addEventListener('change',()=>P&&applyTheme());

/* ================== DÉMARRAGE ================== */
(async function init(){
  try{await idb()}catch(e){document.body.innerHTML='<div style="padding:40px;font:16px system-ui">Le stockage du navigateur est indisponible (navigation privée ?). Ouvre ce fichier dans une fenêtre normale de Chrome, Edge ou Firefox.</div>';return}
  try{navigator.storage?.persist?.()}catch(_){}
  try{speechSynthesis.getVoices()}catch(_){}
  if(DEM.attend())return;                       // fenêtre ouverte par l'ancien site pour recevoir les livres
  await SYNC.handleRedirect();
  registerSW();if(isStandalone())document.documentElement.classList.add('standalone');
  ROUTE.depart();
  const last=await kvGet('last').catch(()=>null);const p=last&&await projGet(last);
  if(SYNC._justLinked&&p){VIEW='reglages'}
  if(p)openProject(p.id);else{const all=await projAll();if(all.length)openProject(all.sort((a,b)=>(b.updatedAt||0)-(a.updatedAt||0))[0].id);else welcome()}
})();

/* ---- carte Réglages : synchronisation ---- */
async function syncCard(){const el=$('#syncCard');if(!el)return;if(!SYNC.avail()){el.innerHTML=`<h3>Synchronisation entre appareils</h3><p class="small muted">Disponible quand l’atelier est ouvert depuis son site (pas depuis un fichier).</p>`;return}
  const c=await SYNC.cfg(),key=await SYNC.appKey(),st=SYNC.status();
  el.innerHTML=`<div class="row wrap" style="align-items:flex-start;gap:24px"><div class="grow" style="min-width:260px"><h3 style="margin-bottom:6px">${ic('cloud','i s')} Synchronisation entre appareils</h3>
   <p class="small" style="margin:0 0 10px;color:var(--ink2)">Retrouve ton livre à jour sur l’ordinateur, l’iPhone et l’iPad. Il est copié dans <b>ton</b> Dropbox (dossier « Applications ») : gratuit, privé, et chaque appareil récupère les changements des autres. Si la même scène a été modifiée des deux côtés, la plus récente est gardée et l’autre reste dans ses ${G('versions','versions')}.</p>
   ${c?`<p class="small" style="margin:0">Connecté${c.account?` à <b>${esc(c.account)}</b>`:''} · ${st.state==='err'?`<span style="color:var(--bad)">dernier essai en échec (${esc(st.lastErr)})</span>`:P.meta.lastSync?'synchronisé '+ago(P.meta.lastSync):'première synchronisation en cours'}</p>`:''}</div>
   <div class="col" style="gap:8px;min-width:220px">${c?`<button class="btn dark" id="syN">${ic('cloud','i s')}Synchroniser maintenant</button><button class="btn" id="syG">${ic('down','i s')}Récupérer un autre livre</button><button class="btn ghost sm" id="syD">Déconnecter Dropbox</button>`:key?`<button class="btn dark" id="syC">${ic('cloud','i s')}Connecter Dropbox</button>`:''}</div></div>
   ${!c?`<details class="sect small"><summary class="muted">${key?'Clé d’application Dropbox':'Activer la synchronisation (réglage unique, 3 minutes)'}</summary><div class="col" style="gap:8px;margin-top:10px">
    ${key?'':`<ol style="margin:0;padding-left:18px;line-height:1.7"><li>Va sur <b>dropbox.com/developers/apps</b> → « Create app ».</li><li>Choisis « Scoped access » puis « App folder », nomme-la (ex. « Atelier écriture »).</li><li>Onglet <b>Permissions</b> : coche <code>files.content.write</code> et <code>files.content.read</code>, puis « Submit ».</li><li>Onglet <b>Settings</b> : dans « Redirect URIs », ajoute <code>${esc(location.origin+location.pathname)}</code>.</li><li>Copie l’« App key » ci-dessous.</li></ol>`}
    <div class="row"><input class="in grow" id="syK" placeholder="App key Dropbox" value="${esc(key||'')}"><button class="btn" id="syKs">Enregistrer</button></div></div></details>`:''}`;
  $('#syKs')&&($('#syKs').onclick=async()=>{const v=$('#syK').value.trim();await kvSet('dbxkey',v);syncCard();if(v)toast('Clé enregistrée. Tu peux connecter Dropbox.')});
  $('#syC')&&($('#syC').onclick=async()=>{flushEd();await saveNow();SYNC.connect()});
  $('#syN')&&($('#syN').onclick=async()=>{await SYNC.run();syncCard()});
  $('#syD')&&($('#syD').onclick=async()=>{if(await ask('Déconnecter Dropbox ?','Les livres restent sur cet appareil et dans ton Dropbox ; ils ne seront simplement plus synchronisés ici.',{ok:'Déconnecter'})){await SYNC.disconnect();syncCard()}});
  $('#syG')&&($('#syG').onclick=()=>remoteBooksDialog());
}
async function remoteBooksDialog(){let l;try{l=await SYNC.remoteBooks()}catch(e){return toast('Dropbox injoignable : '+e.message)}
  if(!l.length)return toast('Tous les livres de ton Dropbox sont déjà sur cet appareil.');
  const {el,close}=modal(`<h2>Livres disponibles dans ton Dropbox</h2><div class="col" style="gap:6px">${l.sort((a,b)=>b.t-a.t).map(b=>`<button class="btn" data-rb="${b.id}" style="justify-content:flex-start">${ic('book','i s')}<span class="grow" style="text-align:left">${esc(b.title)}<br><span class="small muted">${fmt(b.words||0)} mots · ${ago(b.t)}</span></span></button>`).join('')}</div><div class="mfoot"><button class="btn" id="x">Fermer</button></div>`);
  $('#x',el).onclick=close;$$('[data-rb]',el).forEach(b=>b.onclick=async()=>{b.disabled=true;try{const p=await SYNC.fetchBook(b.dataset.rb);close();document.querySelector('.welcome')?.remove();openProject(p.id);toast('« '+p.title+' » est récupéré et synchronisé.')}catch(e){b.disabled=false;toast('Récupération impossible : '+e.message)}})}

/* sommaire en haut des Réglages : une puce par section */
function sommaireReglages(el){const L=$$('.card h3',el).filter(h=>h.textContent.trim());if(L.length<4||$('.sommaire',el))return;const n=document.createElement('nav');n.className='sommaire';n.setAttribute('aria-label','Sections des réglages');
  L.forEach((h,i)=>{const c=h.closest('.card');c.id=c.id||'rg'+i;const b=document.createElement('button');b.className='chip';b.type='button';b.textContent=h.textContent.trim();b.onclick=()=>{c.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'});c.classList.add('vise');setTimeout(()=>c.classList.remove('vise'),1400)};n.appendChild(b)});
  const t=$('.vhead',el)||el.firstElementChild.firstElementChild;t.after(n)}
