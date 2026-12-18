/* ================== MANUSCRIT ================== */
let CUR=null,ITAB='scene',LASTR=null,ISS=[],_dirtyFromEd=false,_firstEdit=false,REV=null,READ=null;
const UI={closed:new Set(),scroll:{}};
/* Deux modes. « Écrire » : la page seule, classeur et fiche repliés (on les ouvre d'un clic). « Réviser » : classeur, fiche et remarques numérotées.
   Le mode et l'état des panneaux sont retenus dans ce navigateur. */
const MS=(()=>{let o=null;try{o=JSON.parse(localStorage.getItem('atelier-ms')||'null')}catch(e){}return{mode:o&&o.mode==='reviser'?'reviser':'ecrire',ecrire:Object.assign({b:false,i:false},o&&o.ecrire),reviser:Object.assign({b:true,i:true},o&&o.reviser)}})();
const msGarde=()=>{try{localStorage.setItem('atelier-ms',JSON.stringify(MS))}catch(e){}};
const msP=()=>MS[MS.mode];
let RQL=[],RQ={key:null};   /* remarques de la scène dans l'ordre du texte ; RQ.key = remarque en cours */
const curS=()=>CUR&&findScene(CUR)?.s;
const namesOpt=()=>P.characters.map(c=>({id:c.id,forms:[c.name.split(/\s+/)[0],...(c.aliases||'').split(/[,;]/).map(x=>x.trim()).filter(Boolean)].filter(Boolean)}));
const tb=(id,icon,tip,label='')=>`<button class="btn sm ${label?'':'ic'} ghost" ${id.startsWith('data-')?id:`id="${id}"`} data-tip="${esc(tip)}" aria-label="${esc(tip)}">${ic(icon,'i s')}${label?`<span class="lb">${label}</span>`:''}</button>`;

function viewManuscript(el){
  if(!CUR||!findScene(CUR)){const f=allScenes().find(x=>x.s.id===P.meta.lastScene)||allScenes()[0];CUR=f?f.s.id:null}
  el.innerHTML=`<div class="ms" id="ms">
   <aside class="binder" aria-label="Classeur"><div class="bh"><b>Classeur</b><button class="btn sm ic ghost" id="addCh" data-tip="Nouveau chapitre">${ic('plus','i s')}</button></div><div class="tree" id="tree" role="tree" aria-label="Chapitres et scènes"></div><div class="bf" id="bfoot"></div></aside>
   <section class="edcol" id="edcol">
    <div class="edtools" id="edtools" role="toolbar" aria-label="Outils d’écriture">
      <button class="btn sm ic ghost" data-cmd="bold" data-tip="Gras · Ctrl+B" aria-label="Gras"><b class="gly">G</b></button><button class="btn sm ic ghost" data-cmd="italic" data-tip="Italique · Ctrl+I" aria-label="Italique"><i class="gly">I</i></button><button class="btn sm ic ghost" id="tirB" data-tip="Tiret de dialogue" aria-label="Tiret de dialogue"><span class="gly">—</span></button><button class="btn sm ic ghost" id="guiB" data-tip="Guillemets français" aria-label="Guillemets français"><span class="gly">«&nbsp;»</span></button>
      <span class="sep"></span>${tb('cmB','comment','Commenter le passage sélectionné · Ctrl+Alt+M')}${tb('data-cmd="undo"','undo','Annuler · Ctrl+Z')}
      <button class="btn sm ghost" id="plusB" aria-haspopup="menu" aria-label="Plus d’outils" data-tip="Plus d’outils : image, note, synonymes, version, recherche…"><span class="pl">Plus</span>${ic('chev','i s')}</button>
    </div>
    <div class="edscroll" id="edscroll"><div class="page" id="page"></div></div>
    <div class="edfoot" id="edfoot"></div>
   </section>
   <aside class="insp" aria-label="Fiche de scène"><div class="tabs" id="itabs"></div><div class="ipane" id="ipane"></div></aside>
  </div>`;
  $('#addCh').onclick=()=>addChapter();
  const mob=()=>matchMedia('(max-width:760px)').matches;
  $$('[data-cmd]',el).forEach(b=>b.onmousedown=e=>{e.preventDefault();document.execCommand(b.dataset.cmd);onEdInput()});
  const dansEd=()=>{const ed=$('#ed'),sel=getSelection();if(!ed)return null;if(!sel.rangeCount||!ed.contains(sel.anchorNode)){ed.focus();const r=document.createRange();r.selectNodeContents(ed);r.collapse(false);sel.removeAllRanges();sel.addRange(r)}return sel};
  $('#tirB').onmousedown=e=>{e.preventDefault();if(dansEd()){document.execCommand('insertText',false,'—\u00a0');onEdInput()}};
  $('#guiB').onmousedown=e=>{e.preventDefault();const sel=dansEd();if(!sel)return;const t=sel.toString();document.execCommand('insertText',false,'«\u00a0'+t+'\u00a0»');if(!t){sel.modify('move','backward','character');sel.modify('move','backward','character')}onEdInput()};
  $('#cmB').onmousedown=e=>{e.preventDefault();addComment()};
  $('#plusB').onmousedown=e=>{e.preventDefault();plusMenu(e.currentTarget)};$('#plusB').onclick=e=>{if(e.detail===0)plusMenu(e.currentTarget)};   /* onclick : clavier */
  msApplique();
  renderBinder();renderEditor();renderInsp();
}
/* « Plus » : tout ce qui ne tient pas dans les 6 outils. Le curseur du texte est remis en place avant d'agir. */
function plusMenu(btn){const ed=$('#ed'),sel=getSelection(),rg=ed&&sel.rangeCount&&ed.contains(sel.anchorNode)?sel.getRangeAt(0).cloneRange():null;
  const ici=f=>()=>{if(ed&&rg){ed.focus({preventScroll:true});const s2=getSelection();s2.removeAllRanges();s2.addRange(rg)}f()};const r=btn.getBoundingClientRect();
  menu(r.left,r.bottom+4,[{label:'Rétablir · Ctrl+Y',icon:'redo',fn:ici(()=>{document.execCommand('redo');onEdInput()})},{label:'Centrer le paragraphe',icon:'center',fn:ici(()=>toggleBlock('ctr'))},{label:'Citation, lettre, message',icon:'quote',fn:ici(()=>toggleBlock('q'))},
    {label:'Séparateur de scène (* * *)',icon:'sep',fn:ici(()=>insertBreak())},{label:'Insérer une image',icon:'img',fn:ici(()=>{saveSel();insertImageDialog()})},{label:'Note de bas de page',icon:'note',fn:ici(()=>addFootnote())},
    {label:'Synonymes du mot sous le curseur',icon:'spark',fn:ici(()=>{const w=caretWordRange();const b=(w||btn).getBoundingClientRect();synonymsMenu(b.left,b.bottom+6,w)})},'-',
    {label:'Enregistrer une version · Ctrl+S',icon:'history',fn:()=>makeSnap()},{label:'Versions de la scène',icon:'layers',fn:()=>msVersions()},{label:'Rechercher et remplacer · Ctrl+H',icon:'search',fn:()=>openFind()},{label:'Corriger la typographie',icon:'wand',fn:()=>fixTypoScene()},
    {label:'Écouter la scène à voix haute',icon:'speak',fn:()=>readAloud()},{label:'Relecture guidée, point par point',icon:'guide',fn:()=>startReview()},{label:'Surlignage dans le texte…',icon:'eye',fn:()=>surlignageMenu(btn)},'-',
    {label:'Sprint d’écriture',icon:'timer',fn:()=>startSprint()},{label:'Note rapide · Ctrl+Maj+N',icon:'note',fn:()=>quickNote()}])}
function surlignageMenu(btn){const r=btn.getBoundingClientRect();menu(r.left,r.bottom+4,[['none','Ne rien surligner'],['all','Tout surligner'],...Object.entries(TYPES).map(([k,v])=>[k,'Surligner : '+v.l.toLowerCase()])].map(([k,l])=>({label:l,icon:P.settings.hl===k?'check':'',fn:()=>{P.settings.hl=k;touch();updateFoot();runHL()}})))}
function msVersions(){if(!msP().i){msP().i=true;msGarde()}ITAB='versions';msApplique();renderInsp()}
/* panneaux et boutons de la barre du haut selon le mode */
function msApplique(){const m=$('#ms');if(!m)return;const p=msP(),rev=MS.mode==='reviser',mob=()=>TEL();
  m.className='ms mode-'+(TEL()?'ecrire':MS.mode)+(p.b?'':' nob')+(p.i?' showi':' noi');   /* téléphone : toujours la page seule, le reste est dans la feuille */
  const L=$('#topL'),M=$('#topM'),D=$('#topR');if(!L||!M||!D)return;
  L.innerHTML=`<button class="btn sm ghost tgl" id="tgB" aria-pressed="${p.b}" data-tip="${p.b?'Replier le classeur':'Afficher le classeur : chapitres et scènes'}">${ic('panelL','i s')}<span class="lb">Classeur</span></button>`;
  M.innerHTML=`<div class="seg" id="msSeg" role="group" aria-label="Mode du manuscrit">${[['ecrire','Écrire'],['reviser','Réviser']].map(([k,l])=>`<button data-m="${k}" class="${MS.mode===k?'on':''}" aria-pressed="${MS.mode===k}">${l}</button>`).join('')}</div>`;
  D.innerHTML=`<button class="btn sm ic ghost" id="focusBtn" data-tip="Mode concentration · Ctrl+Maj+F" aria-label="Mode concentration">${ic('focus','i s')}</button>${rev?'<button class="btn sm ghost" id="versB" data-tip="Versions enregistrées de la scène">Versions</button>':''}<button class="btn sm ghost tgl" id="tgI" aria-pressed="${p.i}" data-tip="${p.i?'Replier la fiche de scène':'Afficher la fiche de scène'}">${ic('panelR','i s')}<span class="lb">Fiche de scène</span></button>`;
  $('#tgB').onclick=()=>{if(mob())return feuilleClasseur();p.b=!p.b;msGarde();msApplique();setTimeout(()=>{renderMargin();renderMarques()},30)};
  $('#tgI').onclick=()=>{if(mob())return feuilleClasseur('fiche');p.i=!p.i;msGarde();msApplique();if(p.i)renderInsp();setTimeout(()=>{renderMargin();renderMarques()},30)};
  $('#msSeg').onclick=e=>{const b=e.target.closest('[data-m]');if(b)msMode(b.dataset.m)};
  $('#focusBtn').onclick=()=>toggleFocus();if($('#versB'))$('#versB').onclick=()=>msVersions()}
function msMode(mode){if(mode!==MS.mode){if(REV)stopReview();MS.mode=mode==='reviser'?'reviser':'ecrire';msGarde();ITAB=MS.mode==='reviser'?'review':'scene';RQ.key=null;clearTimeout(focusIssue._t);if(hlSupported())CSS.highlights.delete('hl-focus')}
  msApplique();RQL=remarquesListe();renderInsp();refreshCrumb();updateFoot();runHL();setTimeout(()=>{renderMargin();renderMarques()},30)}
/* ---------- arborescence ---------- */
function renderBinder(){
  const t=$('#tree');if(!t)return;let h='',lastPart='',n=0;
  P.chapters.forEach((c,ci)=>{
    if(c.part&&c.part!==lastPart){h+=`<div class="trow part">${esc(c.part)}</div>`;lastPart=c.part}
    const closed=UI.closed.has(c.id);
    h+=`<div class="tch"><div class="trow ch ${closed?'closed':''}" draggable="true" data-ch="${c.id}" role="treeitem" tabindex="0" aria-expanded="${!closed}"><span class="tw">${ic('chev','i s')}</span><span class="nm">${esc(chLabel(c,ci))}</span><span class="wc">${fmt(chWords(c))}</span><button class="more" data-chm="${c.id}" aria-label="Options du chapitre">${ic('dots','i s')}</button></div>`;
    if(!closed)c.scenes.forEach(s=>{const pov=charById(s.pov);const nc=s.comments.filter(x=>!x.done).length;h+=`<div class="trow sc ${s.id===CUR?'sel':''} st-${s.status}" draggable="true" data-sc="${s.id}" role="treeitem" tabindex="0" aria-selected="${s.id===CUR}" data-tip="${esc(STATUS.find(x=>x.k===s.status)?.l+(pov?' · PDV '+pov.name:'')+(s.summary?' — '+s.summary.slice(0,90):''))}"><span class="sdot"></span>${pov?`<span class="pv" style="background:${pov.color}"></span>`:''}<span class="nm">${esc(s.title||'Sans titre')}</span>${nc?`<span class="wc" style="color:var(--gold)">${ic('comment','i s')}</span>`:''}<span class="wc">${fmt(sceneWords(s))}</span><button class="more" data-scm="${s.id}" aria-label="Options de la scène">${ic('dots','i s')}</button></div>`});
    h+='</div>';
  });
  t.innerHTML=h||'<div class="empty">Aucun chapitre</div>';
  binderFoot();
  t.onclick=e=>{
    const m=e.target.closest('[data-chm]'),sm=e.target.closest('[data-scm]');
    if(m){e.stopPropagation();const r=m.getBoundingClientRect();chapterMenu(m.dataset.chm,r.left,r.bottom);return}
    if(sm){e.stopPropagation();const r=sm.getBoundingClientRect();sceneMenu(sm.dataset.scm,r.left,r.bottom);return}
    const ch=e.target.closest('[data-ch]'),sc=e.target.closest('[data-sc]');
    if(sc)openScene(sc.dataset.sc);else if(ch){const id=ch.dataset.ch;UI.closed.has(id)?UI.closed.delete(id):UI.closed.add(id);renderBinder()}
  };
  t.oncontextmenu=e=>{const ch=e.target.closest('[data-ch]'),sc=e.target.closest('[data-sc]');if(sc){e.preventDefault();sceneMenu(sc.dataset.sc,e.clientX,e.clientY)}else if(ch){e.preventDefault();chapterMenu(ch.dataset.ch,e.clientX,e.clientY)}};
  t.ondblclick=e=>{const ch=e.target.closest('[data-ch]');if(ch)renameChapter(ch.dataset.ch)};
  t.onkeydown=e=>{const row=e.target.closest('.trow[tabindex]');if(!row)return;const rows=$$('.trow[tabindex]',t),i=rows.indexOf(row);
    if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();if(e.altKey&&e.shiftKey&&row.dataset.sc){moveScene(row.dataset.sc,e.key==='ArrowDown'?1:-1);setTimeout(()=>$(`[data-sc="${row.dataset.sc}"]`)?.focus(),20);return}rows[clamp(i+(e.key==='ArrowDown'?1:-1),0,rows.length-1)]?.focus()}
    else if(e.key==='Enter'||e.key===' '){e.preventDefault();row.click();setTimeout(()=>{const n=$(row.dataset.sc?`[data-sc="${row.dataset.sc}"]`:`[data-ch="${row.dataset.ch}"]`);n?.focus()},20)}
    else if(e.key==='ContextMenu'||(e.shiftKey&&e.key==='F10')){e.preventDefault();const b=row.getBoundingClientRect();row.dataset.sc?sceneMenu(row.dataset.sc,b.left+40,b.bottom):chapterMenu(row.dataset.ch,b.left+40,b.bottom)}};
  let drag=null;
  t.ondragstart=e=>{const r=e.target.closest('[draggable]');if(!r)return;drag=r.dataset.sc?{t:'s',id:r.dataset.sc}:{t:'c',id:r.dataset.ch};e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',drag.id)};
  const clear=()=>$$('.dragover-before,.dragover-after,.dragover-in',t).forEach(x=>x.classList.remove('dragover-before','dragover-after','dragover-in'));
  t.ondragover=e=>{const r=e.target.closest('.trow[draggable]');if(!r||!drag)return;e.preventDefault();clear();const bb=r.getBoundingClientRect(),after=e.clientY>bb.top+bb.height/2;
    if(drag.t==='s'&&r.dataset.ch&&UI.closed.has(r.dataset.ch))r.classList.add('dragover-in');else if(drag.t==='c'&&r.dataset.sc)return;else r.classList.add(after?'dragover-after':'dragover-before')};
  t.ondragleave=e=>{if(!t.contains(e.relatedTarget))clear()};
  t.ondrop=e=>{e.preventDefault();const r=e.target.closest('.trow[draggable]');clear();if(!r||!drag)return;const bb=r.getBoundingClientRect(),after=e.clientY>bb.top+bb.height/2;
    if(drag.t==='s'){const from=chOf(drag.id),s=from.scenes.find(x=>x.id===drag.id);
      if(r.dataset.sc){if(r.dataset.sc===drag.id)return;from.scenes.splice(from.scenes.indexOf(s),1);const to=chOf(r.dataset.sc);const i=to.scenes.findIndex(x=>x.id===r.dataset.sc);to.scenes.splice(i+(after?1:0),0,s)}
      else{const to=P.chapters.find(c=>c.id===r.dataset.ch);from.scenes.splice(from.scenes.indexOf(s),1);const ci=P.chapters.indexOf(to),prev=P.chapters[ci-1];if(UI.closed.has(to.id))to.scenes.push(s);else if(after||!prev)to.scenes.unshift(s);else prev.scenes.push(s)}}
    else{if(!r.dataset.ch||r.dataset.ch===drag.id)return;const c=P.chapters.find(x=>x.id===drag.id);P.chapters.splice(P.chapters.indexOf(c),1);const i=P.chapters.findIndex(x=>x.id===r.dataset.ch);P.chapters.splice(i+(after?1:0),0,c)}
    drag=null;touch();renderBinder();refreshCrumb()};
}
function binderFoot(){const bf=$('#bfoot');if(!bf)return;const tw=totalWords(),g=P.settings.goalTotal;bf.innerHTML=`<div class="row"><b style="color:var(--ink)">${fmt(tw)}</b> mots<span class="grow"></span>${pct(tw,g)} % de ${fmt(g)}</div><div class="bar" style="margin-top:7px"><i style="width:${Math.min(100,pct(tw,g))}%"></i></div>`}
function chapterMenu(id,x,y){const c=P.chapters.find(c=>c.id===id);menu(x,y,[
  {label:'Nouvelle scène',icon:'plus',fn:()=>addScene(id)},{label:'Renommer',icon:'edit',fn:()=>renameChapter(id)},
  {label:'Résumé du chapitre',icon:'note',fn:async()=>{const v=await prompt2('Résumé du chapitre',c.summary||'',{multiline:true});if(v!=null){c.summary=v;touch()}}},
  {label:c.part?'Modifier la partie':'Commencer une partie ici',icon:'layers',fn:async()=>{const v=await prompt2('Nom de la partie','Partie '+roman(1+new Set(P.chapters.slice(0,P.chapters.indexOf(c)).map(x=>x.part).filter(Boolean)).size),{label:'Les chapitres suivants seront rangés dans cette partie. Laisse vide pour la retirer.'});if(v==null)return;const i=P.chapters.indexOf(c),old=c.part;for(let j=i;j<P.chapters.length&&(j===i||P.chapters[j].part===old);j++)P.chapters[j].part=v;touch();renderBinder()}},
  {label:'Relire ce chapitre',icon:'scan',fn:()=>{AN.scope='ch:'+id;AN.R=null;go('analyse')}},
  {label:'Monter',icon:'up',fn:()=>{const i=P.chapters.indexOf(c);if(i>0){P.chapters.splice(i,1);P.chapters.splice(i-1,0,c);touch();renderBinder()}}},'-',
  {label:'Supprimer le chapitre',icon:'trash',danger:true,fn:async()=>{if(P.chapters.length<2)return toast('Il faut garder au moins un chapitre.');const w=chWords(c);if(!await ask('Supprimer « '+chLabel(c,P.chapters.indexOf(c))+' » ?',w?`Il contient ${plural(w,'mot')} en ${plural(c.scenes.length,'scène')}. Tu pourras annuler juste après.`:'Le chapitre est vide.',{ok:'Supprimer',danger:true}))return;const i=P.chapters.indexOf(c);P.chapters.splice(i,1);if(chOf(CUR)==null)CUR=null;touch();rerender();toast('Chapitre supprimé.','Annuler',()=>{P.chapters.splice(i,0,c);touch();rerender()},8000)}}])}
function sceneMenu(id,x,y){const{s,c}=findScene(id);menu(x,y,[
  {label:'Renommer',icon:'edit',fn:async()=>{const v=await prompt2('Titre de la scène',s.title);if(v!=null){s.title=v;touch();renderBinder();if(id===CUR)renderEditor(true)}}},
  {label:'Nouvelle scène juste après',icon:'plus',fn:()=>addScene(c.id,c.scenes.indexOf(s)+1)},
  {label:'Dupliquer',icon:'copy',fn:()=>{const n=JSON.parse(JSON.stringify(s,(k,v)=>k[0]==='_'?undefined:v));n.id=uid('s');n.title+=' (copie)';n.snapshots=[];c.scenes.splice(c.scenes.indexOf(s)+1,0,n);touch();renderBinder()}},
  {label:'Monter',icon:'up',fn:()=>moveScene(id,-1)},{label:'Descendre',icon:'chev',fn:()=>moveScene(id,1)},{label:'Déplacer vers un autre chapitre…',icon:'layers',fn:()=>moveSceneTo(id)},
  {label:'Couper la scène au curseur',icon:'split',fn:()=>splitScene()},{label:'Fusionner avec la suivante',icon:'link',fn:()=>mergeNext(id)},'-',
  ...STATUS.map(st=>({label:'Statut : '+st.l,icon:s.status===st.k?'check':'',fn:()=>{s.status=st.k;touch();renderBinder();if(id===CUR)renderInsp()}})),'-',
  {label:'Supprimer la scène',icon:'trash',danger:true,fn:async()=>{const w=sceneWords(s);if(w>30&&!await ask('Supprimer « '+s.title+' » ?',`${plural(w,'mot')} seront retirés. Tu pourras annuler juste après.`,{ok:'Supprimer',danger:true}))return;const i=c.scenes.indexOf(s);c.scenes.splice(i,1);if(CUR===id)CUR=(c.scenes[i]||c.scenes[i-1]||allScenes()[0]?.s)?.id||null;touch();rerender();toast('Scène supprimée.','Annuler',()=>{c.scenes.splice(i,0,s);touch();rerender()},8000)}}])}
function moveScene(id,d){const a=allScenes(),i=a.findIndex(x=>x.s.id===id),x=a[i];const c=x.c,j=c.scenes.indexOf(x.s);if(j+d>=0&&j+d<c.scenes.length){c.scenes.splice(j,1);c.scenes.splice(j+d,0,x.s)}else{const ci=P.chapters.indexOf(c),t=P.chapters[ci+d];if(!t)return;c.scenes.splice(j,1);d<0?t.scenes.push(x.s):t.scenes.unshift(x.s);UI.closed.delete(t.id)}touch();renderBinder();refreshCrumb()}
function moveSceneTo(id){const{s,c}=findScene(id);modal(`<h2>Déplacer « ${esc(s.title)} »</h2><label class="f">Vers le chapitre<select class="in" id="mvC">${P.chapters.map((x,i)=>`<option value="${x.id}" ${x===c?'selected':''}>${esc(chLabel(x,i))}</option>`).join('')}</select></label><label class="f" style="margin-top:12px">Position<select class="in" id="mvP"><option value="end">À la fin</option><option value="start">Au début</option></select></label><div class="acts"><button class="btn" data-close>Annuler</button><button class="btn dark" id="mvOk">Déplacer</button></div>`,{onOpen:(m,close)=>{$('#mvOk',m).onclick=()=>{const t=P.chapters.find(x=>x.id===$('#mvC',m).value);c.scenes.splice(c.scenes.indexOf(s),1);$('#mvP',m).value==='end'?t.scenes.push(s):t.scenes.unshift(s);UI.closed.delete(t.id);touch();close();rerender();toast('Scène déplacée.')}}})}
async function renameChapter(id){const c=P.chapters.find(c=>c.id===id);const v=await prompt2('Titre du chapitre',c.title);if(v!=null){c.title=v;touch();renderBinder();refreshCrumb()}}
const newScene=(title,status='brouillon')=>({id:uid('s'),title,html:'',status,snapshots:[],chars:[],tags:[],tk:{},comments:[],ign:[]});
function addChapter(){const c={id:uid('c'),title:'Chapitre '+(P.chapters.length+1),part:P.chapters.at(-1)?.part||'',summary:'',scenes:[]};P.chapters.push(c);const s=newScene('Scène 1');c.scenes.push(s);touch();openScene(s.id)}
function addScene(chId,at){const c=P.chapters.find(c=>c.id===chId)||chOf(CUR)||P.chapters.at(-1);const s=newScene('Scène '+(c.scenes.length+1));if(at==null)c.scenes.push(s);else c.scenes.splice(at,0,s);UI.closed.delete(c.id);touch();openScene(s.id)}
function mergeNext(id){const{s}=findScene(id);const all=allScenes();const i=all.findIndex(x=>x.s.id===id);const n=all[i+1];if(!n)return toast('Pas de scène suivante.');flushEd();snapshot(s,'Avant fusion');s.html+=n.s.html;s.comments.push(...n.s.comments);s._c=null;n.c.scenes.splice(n.c.scenes.indexOf(n.s),1);touch();rerender();toast('Scènes fusionnées.')}
function splitScene(){const ed=$('#ed');const sel=getSelection();if(!ed||!sel.rangeCount||!ed.contains(sel.anchorNode))return toast('Place d’abord le curseur dans le paragraphe où couper.');
  let blk=sel.anchorNode;while(blk&&blk.parentNode!==ed)blk=blk.parentNode;if(!blk)return;const s=curS(),c=chOf(s.id);snapshot(s,'Avant découpe');
  const after=[];let n=blk;while(n){after.push(n.outerHTML||'');const nx=n.nextSibling;n.remove();n=nx}
  s.html=cleanHtml(ed.innerHTML);s._c=null;const ns=Object.assign(newScene((s.title||'Scène')+' (suite)',s.status),{html:cleanHtml(after.join('')),chars:[...s.chars],pov:s.pov,tk:{...s.tk}});c.scenes.splice(c.scenes.indexOf(s)+1,0,ns);touch();openScene(ns.id);toast('Scène coupée en deux.')}
function rerender(){if(VIEW==='manuscrit'){if(!CUR||!findScene(CUR))CUR=allScenes()[0]?.s.id;renderBinder();renderEditor();renderInsp()}else go(VIEW)}
function openScene(id){setTimeout(()=>ROUTE.maj(),0);if(_dirtyFromEd)flushEd();stopReview();stopRead();const sc=$('#edscroll');if(sc&&CUR)UI.scroll[CUR]=sc.scrollTop;CUR=id;P.meta.lastScene=id;const ch=chOf(id);if(ch)UI.closed.delete(ch.id);if(VIEW!=='manuscrit'){go('manuscrit');return}renderBinder();renderEditor();renderInsp()}

/* ---------- éditeur ---------- */
function cleanHtml(h){return h.replace(/ class="(?:cur)?"/g,'').replace(/(class="[^"]*?)\s*\bcur\b/g,'$1').replace(/(<span class="cm) on"/g,'$1"').replace(/<p><br><\/p>$/,'').replace(/ style="[^"]*"/g,'').replace(/<img[^>]*>/g,'<img alt="">')}
function applyEdStyle(){document.documentElement.classList.toggle('barre-haut',!!P.settings.barreHaut);const s=P.settings,r=document.documentElement.style;r.setProperty('--ef',`'${s.font}',Georgia,serif`);r.setProperty('--es',s.fontSize+'px');r.setProperty('--ew',s.width+'px');r.setProperty('--elh',s.lh)}
function refreshCrumb(){titreTel();const c=$('#crumb');if(!c||!CUR)return;const f=findScene(CUR);if(!f)return;const n=MS.mode==='reviser'&&LASTR?RQL.length:0;c.innerHTML=esc(`${f.c.part?f.c.part+' · ':''}${chLabel(f.c,f.ci)} · scène ${f.si+1} sur ${f.c.scenes.length}`)+(MS.mode==='reviser'&&LASTR?` · <span class="rqc">${n?plural(n,'remarque'):'aucune remarque'}</span>`:'')}
function hydrateFns(root){const s=curS();$$('sup.fn',root).forEach(x=>{x.contentEditable='false';x.dataset.tip=(s?.fns||{})[x.dataset.f]||'Note vide'})}
function hydrateFigs(root){hydrateFns(root);$$('figure.fig',root).forEach(f=>{f.contentEditable='false';const a=ASSETS.get(f.dataset.a);const im=$('img',f);if(im)im.src=a?a.data:'';let cap=$('figcaption',f);if(a&&a.caption&&!cap){cap=document.createElement('figcaption');f.appendChild(cap)}if(cap)cap.textContent=a?.caption||''})}
function renderEditor(keepScroll){
  const page=$('#page');if(!page)return;const s=curS();
  if(!s){page.innerHTML=`<div class="empty"><b>Aucune scène</b>Crée un chapitre pour commencer.<br><br><button class="btn pri" onclick="addChapter()">Nouveau chapitre</button></div>`;$('#edfoot').innerHTML='';return}
  const st=P.settings;
  page.innerHTML=`<div class="crumb" id="crumb"></div><input class="stitle" id="stitle" value="${esc(s.title)}" placeholder="Titre de la scène" aria-label="Titre de la scène"><div class="ed ${st.indent?'':'noindent'} ${st.justify?'just':''} ${st.typewriter?'typewriter':''} ${st.dim?'dim':''}" id="ed" contenteditable="true" spellcheck="${GL.on()?'false':'true'}" lang="fr" data-ph="Commence à écrire ici…"></div>`;
  refreshCrumb();
  const ed=$('#ed');ed.innerHTML=s.html||'<p><br></p>';hydrateFigs(ed);
  document.execCommand('defaultParagraphSeparator',false,'p');
  $('#stitle').oninput=e=>{s.title=e.target.value;touch();renderBinder()};
  $('#stitle').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();placeCaretStart(ed)}};
  ed.addEventListener('input',onEdInput);ed.addEventListener('beforeinput',autoTypo);ed.addEventListener('paste',onPaste);
  ed.addEventListener('keyup',caretFx);ed.addEventListener('mouseup',caretFx);
  ed.addEventListener('mousemove',hoverIssue);ed.addEventListener('mouseleave',hideTip);
  ed.addEventListener('keydown',e=>{if(e.key==='Tab')e.preventDefault()});
  const corr=(e,force)=>{const hit=issueAt(e.clientX,e.clientY);if(!hit.length)return false;const h=hit.find(x=>motInconnu(x.i)||x.i.t==='gram'||x.i.fix?.length)||hit[0];if(!force&&!['spell','gram','doute'].includes(h.i.t))return false;e.preventDefault();hideTip();issueMenu(e.clientX,e.clientY,h);return true};
  ed.addEventListener('contextmenu',e=>{if(corr(e,true))return;const r=wordRangeAt(e.clientX,e.clientY);if(r&&SYN.avail()){e.preventDefault();synonymsMenu(e.clientX,e.clientY,r)}});
  ed.addEventListener('click',e=>{if(matchMedia('(pointer:coarse)').matches)corr(e,true)});
  ed.addEventListener('click',e=>{const cm=e.target.closest('span.cm');if(cm){ITAB='comments';renderInsp();setTimeout(()=>$(`[data-cid="${cm.dataset.c}"] textarea`)?.focus(),30)}const f=e.target.closest('figure.fig');if(f)figMenu(f,e.clientX,e.clientY);const fn=e.target.closest('sup.fn');if(fn)editFootnote(fn)});
  _firstEdit=true;updateFoot();scheduleHL(40);
  const sc0=$('#edscroll');if(sc0&&!sc0._ro){sc0._ro=new ResizeObserver(_margDeb);sc0._ro.observe(sc0)}
  const sc=$('#edscroll');sc.scrollTop=keepScroll?sc.scrollTop:(UI.scroll[s.id]||0);
}
function placeCaretStart(ed){ed.focus();const r=document.createRange();r.setStart(ed.firstChild||ed,0);r.collapse(true);const s=getSelection();s.removeAllRanges();s.addRange(r)}
const flushEd=()=>{const ed=$('#ed'),s=curS();if(!ed||!s)return;s.html=cleanHtml(ed.innerHTML);if(s.html==='<p><br></p>'||s.html==='<p></p>')s.html='';s._c=null;_dirtyFromEd=false};
const _deb=debounce(()=>{flushEd();touch();updateFoot();renderBinderCounts();const s=curS();if(s&&s.status==='idee'&&sceneWords(s)>30){s.status='brouillon';renderBinder();if(ITAB==='scene')renderInsp();toast('Statut passé à « Brouillon » : la scène prend forme.',null,null,2500)}},350);
function onEdInput(){
  $('#rqs')?.replaceChildren();
  const ed=$('#ed'),s=curS();if(!ed||!s)return;
  if(_firstEdit){_firstEdit=false;if(s.html&&!(s.snapshots[0]&&dayKey(new Date(s.snapshots[0].t))===dayKey()))snapshot(s,'Automatique · début de séance')}
  for(const n of [...ed.childNodes]){if(n.nodeType===3&&n.textContent.trim()){const p=document.createElement('p');ed.insertBefore(p,n);p.appendChild(n);const r=document.createRange();r.setStart(n,n.length);r.collapse(true);const sl=getSelection();sl.removeAllRanges();sl.addRange(r)}else if(n.nodeType===1&&n.tagName==='DIV'){const p=document.createElement('p');p.innerHTML=n.innerHTML;ed.replaceChild(p,n)}}
  const blk=curBlock();if(blk&&blk.tagName==='P'&&!blk.classList.contains('ctr')&&!blk.classList.contains('brk'))blk.classList.toggle('dlg',/^\s*[—–]/.test(blk.textContent));
  _dirtyFromEd=true;setSave('busy','Enregistrement…');_deb();scheduleHL();caretFx();_margDeb();
}
function renderBinderCounts(){const s=curS();if(!s)return;const r=$(`[data-sc="${s.id}"] .wc:last-of-type`);if(r)r.textContent=fmt(sceneWords(s));const c=chOf(s.id);const cr=c&&$(`[data-ch="${c.id}"] .wc`);if(cr)cr.textContent=fmt(chWords(c));binderFoot();renderRing()}
function curBlock(){const s=getSelection();if(!s.rangeCount)return null;let n=s.anchorNode;const ed=$('#ed');while(n&&n.parentNode!==ed)n=n.parentNode;return n&&n.nodeType===1?n:null}
function toggleBlock(k){const bl=curBlock();if(!bl)return toast('Place le curseur dans un paragraphe.');const ed=$('#ed');
  if(k==='q'){if(bl.tagName==='BLOCKQUOTE'){const p=document.createElement('p');p.innerHTML=bl.innerHTML;ed.replaceChild(p,bl)}else{const q=document.createElement('blockquote');q.innerHTML=bl.innerHTML;ed.replaceChild(q,bl)}}
  else bl.classList.toggle(k);onEdInput()}
function placeAfter(nodes,bl){const ed=$('#ed');let ref=bl;nodes.forEach(n=>{if(ref)ref.after(n);else ed.append(n);ref=n});const last=nodes.at(-1);const r=document.createRange();r.setStart(last,0);r.collapse(true);const s=getSelection();s.removeAllRanges();s.addRange(r);onEdInput()}
function insertBreak(){if(!$('#ed'))return;const p=document.createElement('p');p.className='brk';p.textContent='* * *';const n=document.createElement('p');n.innerHTML='<br>';placeAfter([p,n],curBlock())}
/* images dans le texte */
let _savedBlk=null;const saveSel=()=>{_savedBlk=curBlock()};
function insertImageDialog(){
  const list=[...ASSETS.values()].filter(a=>a.kind!=='rendu').sort((a,b)=>b.t-a.t);
  modal(`<h2>Insérer une image</h2><p class="muted" style="margin-top:0">Elle sera placée après le paragraphe où se trouve le curseur et apparaîtra dans les exports Word, EPUB et PDF.</p><div class="drop" id="dz">${ic('img','i')}<div><b>Ajouter une image depuis l’ordinateur</b></div><div class="small">ou glisse-la ici</div></div>${list.length?`<h3 class="sect" style="font-size:14px">Ou choisis dans tes images</h3><div class="gallery" style="grid-template-columns:repeat(auto-fill,minmax(130px,1fr))">${list.map(a=>`<button class="gimg" data-a="${a.id}" style="cursor:pointer;padding:0;text-align:left"><div class="im" style="background-image:url(${a.data})"></div><div class="bd small">${esc(a.caption||a.name)}</div></button>`).join('')}</div>`:''}<div class="acts"><button class="btn" data-close>Annuler</button></div>`,{cls:'lg',onOpen:(m,close)=>{
    const put=a=>{close();const f=document.createElement('figure');f.className='fig';f.dataset.a=a.id;f.innerHTML='<img alt="">';const n=document.createElement('p');n.innerHTML='<br>';placeAfter([f,n],_savedBlk&&$('#ed').contains(_savedBlk)?_savedBlk:null);hydrateFigs($('#ed'));toast('Image insérée.')};
    const up=async f=>{if(!f||!/^image\//.test(f.type))return;const a=await addAsset(f,'illustration');put(a)};
    const dz=$('#dz',m);dz.onclick=async()=>up(await pickFile('image/*'));dz.ondragover=e=>{e.preventDefault();dz.classList.add('over')};dz.ondragleave=()=>dz.classList.remove('over');dz.ondrop=e=>{e.preventDefault();up(e.dataTransfer.files[0])};
    $$('[data-a]',m).forEach(b=>b.onclick=()=>put(ASSETS.get(b.dataset.a)))}})}
function figMenu(f,x,y){const a=ASSETS.get(f.dataset.a);menu(x,y,[{label:'Modifier la légende',icon:'edit',fn:async()=>{if(!a)return;const v=await prompt2('Légende de l’image',a.caption||'');if(v==null)return;a.caption=v;await assetPut(a);hydrateFigs($('#ed'));onEdInput()}},{label:'Retirer l’image du texte',icon:'trash',danger:true,fn:()=>{f.remove();onEdInput()}}])}
/* commentaires */
function addComment(){const ed=$('#ed'),s=curS(),sel=getSelection();if(!ed||!s)return;
  if(!sel.rangeCount||sel.isCollapsed||!ed.contains(sel.anchorNode))return toast('Sélectionne d’abord le passage à commenter.');
  const r=sel.getRangeAt(0);let a=r.startContainer,b=r.endContainer;const blkOf=n=>{while(n&&n.parentNode!==ed)n=n.parentNode;return n};
  if(blkOf(a)!==blkOf(b))return toast('Sélectionne un passage dans un seul paragraphe.');
  const id=uid('k');const sp=document.createElement('span');sp.className='cm';sp.dataset.c=id;sp.appendChild(r.extractContents());r.insertNode(sp);sel.removeAllRanges();
  s.comments.push({id,text:'',t:Date.now(),q:sp.textContent.slice(0,120)});onEdInput();ITAB='comments';renderInsp();setTimeout(()=>$(`[data-cid="${id}"] textarea`)?.focus(),40)}
/* notes de bas de page */
async function addFootnote(){const ed=$('#ed'),s=curS(),sel=getSelection();if(!ed||!s)return;if(!sel.rangeCount||!ed.contains(sel.anchorNode))return toast('Place d’abord le curseur à l’endroit de l’appel de note.');
  const r=sel.getRangeAt(0).cloneRange();r.collapse(false);const txt=await prompt2('Note de bas de page','',{label:'Texte de la note',multiline:true,ok:'Insérer'});if(!txt)return;
  const id=uid('f');s.fns=s.fns||{};s.fns[id]=txt;const sup=document.createElement('sup');sup.className='fn';sup.dataset.f=id;sup.contentEditable='false';r.insertNode(sup);r.setStartAfter(sup);r.collapse(true);sel.removeAllRanges();sel.addRange(r);onEdInput();toast('Note insérée. Clique son numéro pour la modifier.')}
async function editFootnote(sup){const s=curS();const id=sup.dataset.f;s.fns=s.fns||{};const v=await prompt2('Note de bas de page',s.fns[id]||'',{multiline:true,label:'Laisse vide pour supprimer la note'});if(v==null)return;if(!v){sup.remove();delete s.fns[id]}else s.fns[id]=v;onEdInput();touch()}
function removeCommentSpan(id){const sp=$(`#ed span.cm[data-c="${id}"]`);if(!sp)return;sp.replaceWith(...sp.childNodes);onEdInput()}
function onPaste(e){
  e.preventDefault();const cd=e.clipboardData;let html=cd.getData('text/html'),out='';
  if(html){const d=new DOMParser().parseFromString(html,'text/html');const blocks=[];
    const inl=n=>{let s='';n.childNodes.forEach(c=>{if(c.nodeType===3)s+=esc(c.textContent.replace(/\s+/g,' '));else if(c.nodeType===1){if(/^(P|DIV|H\d|LI|BLOCKQUOTE)$/.test(c.tagName)){if(s.trim())blocks.push(s);s='';blocks.push(inl(c));return}if(/^(STYLE|SCRIPT|META|TITLE)$/.test(c.tagName))return;let x=inl(c);const fw=c.style?.fontWeight,fs=c.style?.fontStyle;if(/^(B|STRONG)$/.test(c.tagName)||fw==='bold'||+fw>=600)x='<b>'+x+'</b>';if(/^(I|EM)$/.test(c.tagName)||fs==='italic')x='<i>'+x+'</i>';if(c.tagName==='BR'){blocks.push(s);s='';return}s+=x}});return s};
    const last=inl(d.body);if(last.trim())blocks.push(last);out=blocks.map(b=>b.trim()).filter(b=>b&&b!=='<b></b>'&&b!=='<i></i>').map(b=>`<p${/^[—–]/.test(b)?' class="dlg"':''}>${b}</p>`).join('');
  }else{const t=cd.getData('text/plain');const ps=t.replace(/\r/g,'').split(/\n/).map(x=>x.trim()).filter(Boolean);out=ps.length>1?ps.map(x=>`<p${/^[—–-]\s/.test(x)?' class="dlg"':''}>${esc(x)}</p>`).join(''):esc(ps[0]||'')}
  document.execCommand('insertHTML',false,out);onEdInput();
}
function autoTypo(e){
  if(!P.settings.autoTypo||e.inputType!=='insertText'||!e.data)return;
  const sel=getSelection();if(!sel.isCollapsed||!sel.rangeCount)return;
  const n=sel.focusNode,o=sel.focusOffset;const before=n.nodeType===3?n.data.slice(0,o):'';const prev=before.slice(-1);const d=e.data;
  const ins=(t,back=0)=>{e.preventDefault();for(let i=0;i<back;i++)sel.modify('extend','backward','character');document.execCommand('insertText',false,t)};
  if(d==='"'){const nO=(before.match(/«/g)||[]).length,nC=(before.match(/»/g)||[]).length;if(nO<=nC)ins('«\u00a0');else if(prev===' ')ins('\u00a0»',1);else ins('\u00a0»')}
  else if(d==="'"){ins('’')}
  else if(d==='.'&&before.endsWith('..')){ins('…',2)}
  else if(/^[;!?]$/.test(d)){if(prev===' ')ins('\u202f'+d,1);else if(prev&&!/[\s\u00a0\u202f!?;]/.test(prev))ins('\u202f'+d)}
  else if(d===':'){if(prev===' ')ins('\u00a0:',1);else if(prev&&/[\p{L}»)]/u.test(prev))ins('\u00a0:')}
  else if(d===' '&&/^\s*[-–]$/.test(before)&&!n.previousSibling){ins('—\u00a0',before.trim().length)}
  else if(d===' '&&prev==='«'){ins('\u00a0')}
}
function caretFx(){
  const ed=$('#ed');if(!ed)return;
  if(P.settings.dim){$$('p.cur',ed).forEach(p=>p.classList.remove('cur'));const bl=curBlock();if(bl)bl.classList.add('cur')}
  if(P.settings.typewriter){const s=getSelection();if(!s.rangeCount)return;const r=s.getRangeAt(0).getClientRects()[0]||curBlock()?.getBoundingClientRect();if(!r)return;const sc=$('#edscroll');const box=sc.getBoundingClientRect();sc.scrollBy({top:r.top-(box.top+box.height*.42),behavior:'smooth'})}
}
function updateFoot(){
  const f=$('#edfoot'),s=curS();if(!f||!s)return;const w=sceneWords(s),c=chOf(s.id),tw=totalWords();
  if(TEL()){f.innerHTML=`<span><b>${fmt(w)}</b> mots · scène</span><span class="grow"></span><span><b>${fmt(todayWords())}</b> / ${fmt(P.settings.goalDaily)} aujourd’hui</span>`;return}
  const A=allScenes(),k=A.findIndex(x=>x.s.id===s.id),av=A[k-1],ap=A[k+1];
  f.innerHTML=`<button class="scv" id="scP" ${av?'':'disabled'} data-tip="${av?esc(av.s.title)+' · Alt+↑':''}" aria-label="Scène précédente"><span aria-hidden="true">←</span><span class="lb"> Scène précédente</span></button><span class="stats"><span><b>${fmt(w)}</b> mots dans la scène</span><span><b>${fmt(chWords(c))}</b> dans le chapitre</span><span><b>${fmt(tw)}</b> dans le livre</span><span>${G('signes',fmt(sceneText(s).length)+' signes')}</span><span>≈ ${Math.max(1,Math.round(w/230))} min de lecture</span>
  ${P.settings.hl==='none'||MS.mode==='reviser'?'':`<span class="hlsel"><span class="stb">Surlignage : ${P.settings.hl==='all'?'tout':esc(TYPES[P.settings.hl]?.l.toLowerCase()||'')} <button class="btn sm ic ghost" id="hlx" style="height:24px;width:24px" aria-label="Retirer le surlignage">${ic('x','i s')}</button></span></span>`}</span><button class="scv" id="scN" ${ap?'':'disabled'} data-tip="${ap?esc(ap.s.title)+' · Alt+↓':''}" aria-label="Scène suivante"><span class="lb">Scène suivante </span><span aria-hidden="true">→</span></button>`;
  $('#scP').onclick=()=>av&&openScene(av.s.id);$('#scN').onclick=()=>ap&&openScene(ap.s.id);
  $('#hlx')&&($('#hlx').onclick=()=>{P.settings.hl='none';touch();updateFoot();runHL();if(ITAB==='review')renderInsp()});
}
/* ---------- surlignage ---------- */
const hlSupported=()=>typeof CSS!=='undefined'&&CSS.highlights&&typeof Highlight!=='undefined';
let _hlT=null;function scheduleHL(ms=700){clearTimeout(_hlT);_hlT=setTimeout(runHL,ms)}
function edBlocks(ed){return[...ed.children].filter(el=>/^(P|DIV|H\d|BLOCKQUOTE|LI)$/.test(el.tagName)&&el.textContent.trim())}
function rangeIn(el,s,e){const doc=el.ownerDocument;const w=doc.createTreeWalker(el,NodeFilter.SHOW_TEXT);let pos=0,n,r=doc.createRange(),ok=0;while((n=w.nextNode())){const L=n.data.length;if(!(ok&1)&&s<=pos+L){r.setStart(n,s-pos);ok|=1}if(ok&1&&e<=pos+L){r.setEnd(n,e-pos);ok|=2;break}pos+=L}return ok===3?r:null}
const issKey=(i,t)=>(i.inconnu?'spell':i.t)+'|'+t.slice(i.s,i.e).toLowerCase()+'|'+t.slice(Math.max(0,i.s-14),i.s);
let _hlSeq=0;
async function runHL(){
  const ed=$('#ed'),s=curS();if(!ed||!s)return;const my=++_hlSeq;
  const paras=edBlocks(ed).map(bl=>bl.textContent);const sig=paras.join('\n');
  let R=await analyzeAsync([{id:s.id,paras}],{names:namesOpt(),ignore:P.settings.ignore,window:P.settings.repWindow});
  /* pendant la relecture guidée, on attend le résultat complet : la liste partielle ferait sauter la remarque en cours */
  if(my!==_hlSeq||curS()!==s)return;const guidee=REV&&GL.on()&&GL.state==='ready';if(!guidee)paintHL(R,sig);
  if(GL.on()){try{const res=await GL.check(paras);if(my!==_hlSeq||curS()!==s)return;const iss=GL.toIssues(s.id,paras,res,GL.lexicon());await GL.trieInconnus(iss,ctxInconnus(i=>paras[i.p],paras.map((t,p)=>({u:s.id,p,t}))));if(my!==_hlSeq||curS()!==s)return;R=GL.merge(R,iss);if(REV)REV.debut=false;paintHL(R,sig)}catch(e){if(REV)REV.debut=false;if(guidee&&my===_hlSeq&&curS()===s)paintHL(R,sig)}}
}
/* le modèle neuronal a relu des paragraphes : on rafraîchit la scène ouverte si elle est concernée, sans gêner la frappe, et l'analyse à la fin du passage */
let _nrT=null,_nrA=false;
window.onNeurone=(textes,reste)=>{
  const ed=$('#ed');if(ed&&textes.length){const l=new Set(edBlocks(ed).map(b=>b.textContent));if(textes.some(t=>l.has(t)))scheduleHL(250)}
  if(textes.length)_nrA=true;
  if(!reste&&_nrA&&typeof AN!=='undefined'&&AN.gl&&AN.R){_nrA=false;clearTimeout(_nrT);_nrT=setTimeout(anRafraichit,300)}
};
function paintHL(R,sig){
  const ed=$('#ed'),s=curS();if(!ed||!s)return;const blocks=edBlocks(ed);const paras=blocks.map(bl=>bl.textContent);
  if(paras.join('\n')!==sig){scheduleHL(250);return}
  const ign=new Set(s.ign);R.issues=R.issues.filter(i=>!ign.has(issKey(i,paras[i.p]||'')));LASTR=R;
  ISS=[];
  if(hlSupported()){Object.values(TYPES).forEach(t=>CSS.highlights.delete(t.hl));
    const mode=REV?REV.mode:MS.mode==='reviser'&&!TEL()?'all':P.settings.hl;const always=P.settings.glAlways!==false;const groups={};
    LASTR.issues.forEach(i=>{const show=mode==='all'?!i.minor:mode===i.t||(always&&['spell','gram','doute'].includes(i.t));if(!show)return;const bl=blocks[i.p];if(!bl)return;const r=rangeIn(bl,i.s,i.e);if(!r)return;(groups[i.t]=groups[i.t]||[]).push(r);ISS.push({r,i,key:issKey(i,paras[i.p])})});
    for(const t in groups)CSS.highlights.set(TYPES[t].hl,new Highlight(...groups[t]))}
  if(REV)reviewRefresh();
  RQL=remarquesListe();
  if(ITAB==='review'||ITAB==='scene')renderInsp();else majOngletRemarques();
  renderMargin();renderMarques();refreshCrumb();
}
/* ---------- marge : commentaires et remarques ---------- */
function renderMargin(){const sc=$('#edscroll'),ed=$('#ed'),page=$('#page'),s=curS();if(!sc||!ed||!s)return;let mg=$('#marg');
  const pw=Math.min(page.clientWidth,P.settings.width+64),gut=(sc.clientWidth-pw)/2;
  if(P.settings.margin===false||gut<230||document.body.classList.contains('focus')){mg&&mg.remove();return}
  if(!mg){mg=document.createElement('div');mg.id='marg';mg.className='marg';sc.appendChild(mg)}
  mg.style.left=(sc.clientWidth/2+pw/2+12)+'px';mg.style.width=Math.min(250,gut-28)+'px';
  const base=sc.getBoundingClientRect().top-sc.scrollTop;const items=[];
  s.comments.filter(c=>!c.done).forEach(c=>{const sp=$(`span.cm[data-c="${c.id}"]`,ed);if(!sp)return;items.push({y:sp.getBoundingClientRect().top-base,h:`<div class="mc" data-mc="${c.id}"><b>${ic('comment','i s')}</b><span>${esc(c.text||'Commentaire vide')}</span></div>`})});
  if(LASTR&&P.settings.hl!=='none'){const blocks=edBlocks(ed);const by={};LASTR.issues.forEach(i=>{if(i.minor)return;(by[i.p]=by[i.p]||[]).push(i)});
    Object.entries(by).forEach(([p,l])=>{const bl=blocks[+p];if(!bl)return;const cnt={};l.forEach(i=>cnt[i.t]=(cnt[i.t]||0)+1);const top=Object.entries(cnt).sort((a,b)=>b[1]-a[1])[0][0];
      items.push({y:bl.getBoundingClientRect().top-base,h:`<button class="mi" data-mp="${p}" style="--c:${TYPES[top]?.c||'#999'}" aria-label="${l.length} remarques"><i></i>${l.length} ${l.length>1?'remarques':'remarque'}</button>`})})}
  items.sort((a,b)=>a.y-b.y);let last=-1e9;mg.innerHTML=items.map(it=>{const y=Math.max(it.y,last+8);last=y+(it.h.startsWith('<div')?54:26);return`<div class="mw" style="top:${y}px">${it.h}</div>`}).join('');
  mg.onclick=e=>{const c=e.target.closest('[data-mc]'),b=e.target.closest('[data-mp]');
    if(c){ITAB='comments';renderInsp();const sp=$(`span.cm[data-c="${c.dataset.mc}"]`);sp&&(sp.classList.add('on'),setTimeout(()=>sp.classList.remove('on'),1800));setTimeout(()=>$(`[data-cid="${c.dataset.mc}"] textarea`)?.focus(),40)}
    if(b){const p=+b.dataset.mp;const l=LASTR.issues.filter(i=>i.p===p&&!i.minor);const r=b.getBoundingClientRect();menu(r.left-60,r.bottom+4,l.slice(0,12).map(i=>({label:(TYPES[i.t]?.l||'')+' · '+i.msg.replace(/^.*?: /,'').slice(0,60),icon:'scan',fn:()=>{const bl=edBlocks($('#ed'))[p];const rg=bl&&rangeIn(bl,i.s,i.e);if(rg){const h=ISS.find(x=>x.i===i)||{r:rg,i,key:issKey(i,bl.textContent)};focusIssue(CUR,p,i.s,i.e);if(i.t==='spell'||i.t==='gram'||i.fix?.length)setTimeout(()=>{const b2=rg.getBoundingClientRect();issueMenu(b2.left,b2.bottom+4,h)},350)}}})))}};
}
const _margDeb=debounce(()=>{renderMargin();renderMarques()},250);
function issueAt(x,y){let node,off;if(document.caretPositionFromPoint){const p=document.caretPositionFromPoint(x,y);if(!p)return[];node=p.offsetNode;off=p.offset}else if(document.caretRangeFromPoint){const r=document.caretRangeFromPoint(x,y);if(!r)return[];node=r.startContainer;off=r.startOffset}else return[];
  return ISS.filter(h=>{try{return h.r.isPointInRange(node,off)&&h.r.toString().length>0}catch(_){return false}})}
let _hovT=0;
function hoverIssue(e){
  if(!ISS.length)return;const now=performance.now();if(now-_hovT<50)return;_hovT=now;
  const hit=issueAt(e.clientX,e.clientY);if(!hit.length){hideTip();return}
  showTip(e.clientX,e.clientY,hit.slice(0,3).map(h=>`${catTag(h.i)}<b>${esc(explique(h.i))}</b>${motInconnu(h.i)?'':esc(h.i.sug||'')}${motInconnu(h.i)||h.i.fix?.length?'<div class="sg">Clic droit pour corriger</div>':''}`).join('<hr style="border:0;border-top:1px solid #ffffff22;margin:6px 0">'));
}
/* garde : pendant la relecture guidée, le surlignage reste tant que la remarque est affichée */
function focusIssue(sceneId,p,s,e,garde){
  const go2=()=>{const ed=$('#ed');if(!ed)return;const bl=edBlocks(ed)[p];if(!bl)return;const r=rangeIn(bl,s,e);if(!r)return;
    const rect=r.getBoundingClientRect(),sc=$('#edscroll'),haut=sc.getBoundingClientRect().top,bar=garde&&$('#revbar');if(bar)bar.classList.remove('bas');
    /* le passage arrive sous la barre, jamais derrière elle ; s'il est tout en haut de la scène, c'est la barre qui descend */
    const sous=bar?bar.getBoundingClientRect().bottom-haut+28:0;sc.scrollTo({top:sc.scrollTop+rect.top-haut-Math.max(sc.clientHeight*.38,sous),behavior:garde?'auto':'smooth'});
    if(bar)bar.classList.toggle('bas',r.getBoundingClientRect().top<bar.getBoundingClientRect().bottom+6);
    if(hlSupported()){CSS.highlights.set('hl-focus',new Highlight(r));clearTimeout(focusIssue._t);if(!garde)focusIssue._t=setTimeout(()=>CSS.highlights.delete('hl-focus'),2600)}
    const sl=getSelection();sl.removeAllRanges();sl.addRange(r);ed.focus({preventScroll:true})};
  if(CUR!==sceneId||VIEW!=='manuscrit'){CUR=sceneId;go('manuscrit');setTimeout(go2,90)}else go2();
}
/* ---------- relecture guidée ---------- */
async function startReview(mode){const s=curS();if(!s)return;stopRead();const rev=REV={mode:mode||(P.settings.hl==='none'?'all':P.settings.hl),i:0,saut:{p:0,s:0},debut:true};await runHL();if(REV!==rev)return;if(!GL.on())REV.debut=false;if(!REV.debut&&!ISS.length){toast('Rien à revoir dans cette scène. Bravo !');REV=null;runHL();return}if(!$('#revbar'))reviewRefresh()}
function stopReview(){if(!REV)return;REV=null;$('#revbar')?.remove();hideTip();if(hlSupported())CSS.highlights.delete('hl-focus');runHL()}
/* La liste change pendant la relecture (frappe, correcteur ou modèle qui finit en arrière-plan) : la remarque en cours est retrouvée par elle-même, jamais par son numéro.
   REV.cur = remarque affichée ; REV.saut = aller à la première remarque à partir de cet endroit (après une correction ou « Ignorer »). */
function reviewRefresh(jump){
  const col=$('#edcol');if(!col||!REV)return;const list=ISS.slice().sort((a,b)=>a.i.p-b.i.p||a.i.s-b.i.s||a.i.e-b.i.e);REV.list=list;if(!list.length&&REV.debut)return;
  const apres=x=>{const j=list.findIndex(h=>h.i.p>x.p||h.i.p===x.p&&h.i.s>=x.s);return j<0?list.length-1:j};
  if(REV.saut){REV.i=apres(REV.saut);if(!REV.debut)REV.saut=null;jump=true}
  else if(!jump&&REV.cur){const c=REV.cur;let j=-1,d=1e9;list.forEach((h,n)=>{if(h.key===c.key){const e=Math.abs(h.i.p-c.i.p)*1e4+Math.abs(h.i.s-c.i.s);if(e<d){d=e;j=n}}});if(j<0)j=list.findIndex(h=>h.i.p===c.i.p&&h.i.s<c.i.e&&c.i.s<h.i.e);const perdue=j<0;REV.i=perdue?apres(c.i):j;jump=perdue}
  if(!list.length){$('#revbar')?.remove();toast('Relecture terminée : plus aucun point dans cette scène.');REV=null;runHL();return}
  REV.i=clamp(REV.i,0,list.length-1);const it=REV.cur=list[REV.i];if(jump)hideTip();
  let bar=$('#revbar');if(!bar){bar=document.createElement('div');bar.id='revbar';bar.className='floatbar';col.appendChild(bar)}
  bar.innerHTML=`<span class="sw" style="background:${TYPES[it.i.t].c}"></span><div class="msg"><b>${esc(explique(it.i))}</b><span>${catTag(it.i)} ${esc(motInconnu(it.i)?'« '+it.i.w+' »':it.i.sug||'')}</span></div><div class="act"><span class="cnt">${REV.i+1} / ${list.length}</span><span id="rvF" class="row"></span><button class="btn sm ic" id="rvP" data-tip="Précédent">${ic('chev','i s')}</button><button class="btn sm" id="rvI" data-tip="Ne plus signaler ce point">Ignorer</button><button class="btn sm dark" id="rvN">Suivant</button><button class="btn sm ic ghost" id="rvX" data-tip="Terminer la relecture">${ic('x','i s')}</button></div>`;
  $('#rvP svg',bar).style.transform='rotate(90deg)';
  (async()=>{const sug=motInconnu(it.i)?await GL.suggestAt(it):(it.i.fix||[]);const f=$('#rvF');if(!f||REV?.list?.[REV.i]!==it)return;f.innerHTML=sug.slice(0,3).map((v,k)=>`<button class="btn sm on" data-fx="${k}">${esc(v.trim()||'Corriger')}</button>`).join('');$$('[data-fx]',f).forEach(b=>b.onclick=()=>{const v=sug[+b.dataset.fx];REV.debut=false;REV.saut={p:it.i.p,s:it.i.s+v.length};$$('[data-fx]',f).forEach(x=>x.disabled=true);applyFix(it,v)})})();
  const bouge=()=>{REV.debut=false;REV.saut=null};$('#rvP').onclick=()=>{bouge();REV.i--;reviewRefresh(true)};$('#rvN').onclick=()=>{bouge();REV.i++;if(REV.i>=list.length){toast('Dernier point atteint.');REV.i=list.length-1}reviewRefresh(true)};
  $('#rvI').onclick=()=>{const s=curS();s.ign.push(it.key);touch();REV.debut=false;REV.saut={p:it.i.p,s:it.i.s};ISS=ISS.filter(h=>h.key!==it.key);reviewRefresh();runHL()};$('#rvX').onclick=stopReview;
  if(jump)focusIssue(CUR,it.i.p,it.i.s,it.i.e,true);
  else if(hlSupported()){const bl=edBlocks($('#ed'))[it.i.p],r=bl&&rangeIn(bl,it.i.s,it.i.e);if(r){clearTimeout(focusIssue._t);CSS.highlights.set('hl-focus',new Highlight(r))}}
}
/* ---------- lecture à voix haute ---------- */
function frVoice(){const v=speechSynthesis.getVoices().filter(v=>/^fr/i.test(v.lang));return v.find(x=>/natural|neural|google|denise|henri|amélie|audrey|thomas/i.test(x.name))||v[0]||null}
function readAloud(){
  if(!('speechSynthesis'in window))return toast('La lecture à voix haute n’est pas disponible dans ce navigateur.');
  const ed=$('#ed');if(!ed)return;stopReview();stopRead();
  const blocks=edBlocks(ed);let start=Math.max(0,blocks.indexOf(curBlock()));
  const queue=[];blocks.slice(start).forEach(bl=>{NLP.sentences(bl.textContent).forEach(x=>queue.push({bl,s:x.s,e:x.e}))});
  if(!queue.length)return toast('Rien à lire.');
  READ={q:queue,i:0,rate:+(P.meta.rate||1),paused:false};
  const col=$('#edcol');const bar=document.createElement('div');bar.id='readbar';bar.className='floatbar';col.appendChild(bar);
  bar.innerHTML=`<span style="color:var(--acc)">${ic('speak')}</span><div class="msg"><b>Lecture à voix haute</b><span>${frVoice()?esc(frVoice().name):'Voix française par défaut'}</span></div><select class="in" id="rdR" style="width:auto;height:32px" aria-label="Vitesse">${[[.8,'Lente'],[1,'Normale'],[1.15,'Rapide'],[1.3,'Très rapide']].map(([v,l])=>`<option value="${v}" ${READ.rate==v?'selected':''}>${l}</option>`).join('')}</select><button class="btn sm ic" id="rdP" data-tip="Pause">${ic('pause','i s')}</button><button class="btn sm ic ghost" id="rdX" data-tip="Arrêter">${ic('x','i s')}</button>`;
  $('#rdR').onchange=e=>{READ.rate=+e.target.value;P.meta.rate=READ.rate;touch();speechSynthesis.cancel();setTimeout(speakNext,60)};
  $('#rdP').onclick=()=>{if(!READ)return;if(READ.paused){speechSynthesis.resume();READ.paused=false;$('#rdP').innerHTML=ic('pause','i s')}else{speechSynthesis.pause();READ.paused=true;$('#rdP').innerHTML=ic('play','i s')}};
  $('#rdX').onclick=stopRead;
  speakNext();
}
function speakNext(){
  if(!READ)return;const it=READ.q[READ.i];if(!it){stopRead();toast('Lecture terminée.');return}
  const r=rangeIn(it.bl,it.s,it.e);if(r&&hlSupported()){CSS.highlights.set('hl-read',new Highlight(r));const rect=r.getBoundingClientRect(),sc=$('#edscroll'),box=sc.getBoundingClientRect();if(rect.top<box.top+60||rect.bottom>box.bottom-60)sc.scrollBy({top:rect.top-box.top-box.height*.35,behavior:'smooth'})}
  const u=new SpeechSynthesisUtterance(it.bl.textContent.slice(it.s,it.e));u.lang='fr-FR';const v=frVoice();if(v)u.voice=v;u.rate=READ.rate;
  const me=READ;u.onend=()=>{if(READ!==me||READ.paused)return;READ.i++;speakNext()};u.onerror=e=>{if(e.error!=='interrupted'&&e.error!=='canceled'){stopRead();toast(e.error==='synthesis-failed'?'Aucune voix de synthèse disponible : vérifie les voix installées dans les paramètres de Windows (Heure et langue → Voix).':'Lecture interrompue : '+e.error)}};
  speechSynthesis.speak(u);
}
function stopRead(){if(!READ)return;READ=null;try{speechSynthesis.cancel()}catch(_){}if(hlSupported())CSS.highlights.delete('hl-read');$('#readbar')?.remove()}
/* ---------- typographie ---------- */
function fixTypoHtml(html){_tpl.innerHTML=html;let n=0;[..._tpl.content.children].forEach(bl=>{if(bl.tagName==='FIGURE')return;const w=document.createTreeWalker(bl,NodeFilter.SHOW_TEXT);let t,first=true;while((t=w.nextNode())){const v=NLP.fixTypoText(t.data,first);if(v!==t.data){n++;t.data=v}first=false}});return{html:_tpl.innerHTML.replace(/(<p)( class="[^"]*")?(>\s*—)/g,(m,a,c,d)=>!c?a+' class="dlg"'+d:/\bdlg\b/.test(c)?m:a+c.replace(/"$/,' dlg"')+d),n}}
function replaceEdHtml(html){const ed=$('#ed');if(!ed)return;ed.focus({preventScroll:true});const keep=$('#edscroll').scrollTop;const r=document.createRange();r.selectNodeContents(ed);const sel=getSelection();sel.removeAllRanges();sel.addRange(r);document.execCommand('insertHTML',false,html||'<p><br></p>');hydrateFigs(ed);sel.removeAllRanges();$('#edscroll').scrollTop=keep;onEdInput();flushEd()}
function fixTypoScene(){flushEd();const s=curS();if(!s)return;const{html,n}=fixTypoHtml(s.html);if(!n||html===s.html){toast('La typographie de cette scène est déjà propre.');return}snapshot(s,'Avant correction typographique');replaceEdHtml(html);touch();renderInsp();toast('Typographie corrigée ('+n+' passages).','Annuler',()=>{$('#ed')?.focus();document.execCommand('undo');onEdInput()},8000)}

/* ---------- inspecteur ---------- */
function renderInsp(){
  const tabs=$('#itabs'),p=$('#ipane'),s=curS();if(!tabs)return;
  const nc=s?s.comments.filter(c=>!c.done).length:0;
  const nr=LASTR?RQL.length:0;
  tabs.innerHTML=[['scene','Scène'],['review','Remarques',nr],['comments','Commentaires',nc],...(ITAB==='versions'?[['versions','Versions']]:[])].map(([k,l,n])=>`<button class="${ITAB===k?'on':''}" data-t="${k}" role="tab" aria-selected="${ITAB===k}">${l}${n?` <span class="nb">· ${n}</span>`:''}</button>`).join('');
  tabs.onclick=e=>{const bt=e.target.closest('[data-t]');if(bt){ITAB=bt.dataset.t;renderInsp()}};
  if(!s){p.innerHTML='';return}
  const keep=p.scrollTop;
  if(ITAB==='scene')inspScene(p,s);else if(ITAB==='review')inspReview(p,s);else if(ITAB==='comments')inspComments(p,s);else inspVersions(p,s);
  p.scrollTop=keep;
}
UI.acc={ess:true,str:true,ctx:false,gcd:false,notes:false,more:false,outils:false};
function inspScene(p,s){
  if(p.contains(document.activeElement)&&document.activeElement.matches('input,textarea,select'))return;
  const ch=P.characters,auto=LASTR?Object.entries(LASTR.names).filter(([id,n])=>n>0&&!s.chars.includes(id)).map(([id])=>id):[];
  let povSug='';if(!s.pov&&LASTR&&ch.length){const top=Object.entries(LASTR.names).sort((a,b)=>b[1]-a[1])[0];if(top&&top[1]>=2)povSug=top[0]}
  const beats=structBeats();const acc=(k,title,body,cnt='')=>`<details class="acc" data-acc="${k}" ${UI.acc[k]?'open':''}><summary>${title}${cnt?`<span class="cnt">${cnt}</span>`:''}</summary><div class="bd">${body}</div></details>`;
  p.innerHTML=
  acc('ess','L’essentiel',`
   <label class="f">Résumé de la scène<textarea class="in" data-k="summary" rows="3" placeholder="Ce qui se passe, en deux phrases.">${esc(s.summary||'')}</textarea></label>
   <div class="fgrid" style="grid-template-columns:1fr 1fr;gap:10px">
    <label class="f"><span class="fl">Statut${Gi('statut')}</span><select class="in" data-k="status">${STATUS.map(x=>`<option value="${x.k}" ${s.status===x.k?'selected':''}>${x.l}</option>`).join('')}</select></label>
    <label class="f"><span class="fl">Point de vue${Gi('pdv')}</span><select class="in" data-k="pov"><option value="">—</option>${ch.map(c=>`<option value="${c.id}" ${s.pov===c.id?'selected':''}>${esc(c.name)}</option>`).join('')}</select></label>
   </div>
   ${povSug?`<div class="sugg">${ic('spark','i s')}<span class="grow">${esc(charById(povSug).name.split(' ')[0])} est le plus présent : point de vue ?</span><button class="btn sm" id="povOk">Oui</button></div>`:''}
   <div><div class="row" style="margin-bottom:7px"><b class="small" style="color:var(--ink2)">Personnages présents</b><span class="grow"></span>${auto.length?`<button class="btn sm ghost" id="addAuto" data-tip="Ajouter les personnages détectés dans le texte (en pointillés)">${ic('spark','i s')}Ajouter les ${auto.length} détectés</button>`:''}</div><div class="charpick" id="cpick">${ch.length?ch.map(c=>{const on=s.chars.includes(c.id),au=!on&&auto.includes(c.id);return`<span class="chip ${on?'on':''} ${au?'auto':''}" data-c="${c.id}" ${au?'data-tip="Détecté dans le texte"':''}><span class="sdot" style="--c:${c.color}"></span>${esc(c.name.split(' ')[0])}</span>`}).join(''):'<span class="muted small">Crée tes personnages dans l’espace Personnages.</span>'}</div></div>`)+
  acc('str','Structure et tension',`
   <label class="f"><span class="fl">Étape de structure${Gi('etape')}</span><select class="in" data-k="beat"><option value="">—</option>${beats.map(bt=>`<option value="${bt.k}" ${s.beat===bt.k?'selected':''}>${esc(bt.p)} · ${esc(bt.l)}</option>`).join('')}</select></label>
   ${P.tracks.map(t=>`<div><label class="f"><span class="fl">${esc(t.l)}${Gi('tension')}</span></label><div class="tension"><input type="range" min="0" max="10" data-tk="${t.k}" value="${s.tk[t.k]||0}" style="accent-color:${t.c}"><output>${s.tk[t.k]||0}</output></div></div>`).join('')}`)+
  acc('ctx','Où et quand',`
   <div class="fgrid" style="grid-template-columns:1fr 1fr;gap:10px">
    <label class="f">Date dans l’histoire<input class="in" type="date" data-k="date" value="${esc(s.date||'')}"></label>
    <label class="f">Moment<input class="in" data-k="time" value="${esc(s.time||'')}" placeholder="soir, 18 h…" list="times"></label>
   </div><datalist id="times"><option>aube</option><option>matin</option><option>midi</option><option>après-midi</option><option>soir</option><option>nuit</option></datalist>
   <label class="f">Lieu<select class="in" data-k="place"><option value="">—</option>${P.world.filter(w=>/Lieu|Groupe|Institution/.test(w.cat||'')).map(w=>`<option value="${w.id}" ${s.place===w.id?'selected':''}>${esc(w.name)}</option>`).join('')}</select></label>`,s.date?fdateShort(s.date):'')+
  (P.settings.gcd?acc('gcd',`Construction${Gi('gcd')}`,`
   <label class="f">Objectif du personnage<input class="in" data-k="goalS" value="${esc(s.goalS||'')}" placeholder="Que veut-il, ici et maintenant ?"></label>
   <label class="f">Obstacle<input class="in" data-k="conflict" value="${esc(s.conflict||'')}" placeholder="Qu’est-ce qui l’en empêche ?"></label>
   <label class="f">Issue<select class="in" data-k="outcome"><option value="">—</option>${['Oui','Non','Oui, mais…','Non, et en plus…'].map(o=>`<option ${s.outcome===o?'selected':''}>${o}</option>`).join('')}</select></label>`):'')+
  acc('notes','Notes de travail',`
   <label class="f">Notes sur la scène<textarea class="in" data-k="notes" rows="5" placeholder="Idées, choses à vérifier, répliques à placer…">${esc(s.notes||'')}</textarea></label>
   <label class="f">Résumé du chapitre<textarea class="in" id="chsum" rows="3">${esc(chOf(s.id).summary||'')}</textarea></label>`,s.notes?'•':'')+
  acc('more','Plus',`
   <label class="f">Étiquettes<input class="in" data-k="tags" value="${esc((s.tags||[]).join(', '))}" placeholder="flashback, révélation, humour…"></label>
   <label class="f">Objectif de mots pour cette scène<input class="in" type="number" min="0" step="100" data-k="goal" value="${s.goal||''}" placeholder="ex. 1 500"></label>
   ${s.goal?`<div class="bar"><i style="width:${Math.min(100,pct(sceneWords(s),s.goal))}%"></i></div><div class="small muted">${fmt(sceneWords(s))} / ${fmt(s.goal)} mots</div>`:''}
   <label class="f">Couleur de la carte<input class="in" type="color" data-k="color" value="${s.color||'#d6456a'}" style="height:36px;padding:2px;width:80px"></label>`);
  $$('details.acc',p).forEach(d=>d.ontoggle=()=>{UI.acc[d.dataset.acc]=d.open});
  p.oninput=e=>{const t=e.target;if(t.id==='chsum'){chOf(s.id).summary=t.value;touch();return}if(t.dataset.tk){const v=+t.value;s.tk[t.dataset.tk]=v;t.parentNode.querySelector('output').textContent=v;touch();return}const k=t.dataset.k;if(!k)return;let v=t.value;if(k==='tags')v=v.split(',').map(x=>x.trim()).filter(Boolean);if(k==='goal')v=+v||0;s[k]=v;touch();if(k==='status'||k==='pov'||k==='summary')renderBinder()};
  $('#cpick')&&($('#cpick').onclick=e=>{const c=e.target.closest('[data-c]');if(!c)return;const id=c.dataset.c;s.chars.includes(id)?s.chars.splice(s.chars.indexOf(id),1):s.chars.push(id);touch();inspScene(p,s)});
  $('#addAuto')&&($('#addAuto').onclick=()=>{s.chars.push(...auto);touch();inspScene(p,s)});
  $('#povOk')&&($('#povOk').onclick=()=>{s.pov=povSug;if(!s.chars.includes(povSug))s.chars.push(povSug);touch();renderBinder();inspScene(p,s)});
}
/* ---------- remarques numérotées (mode Réviser, onglet Remarques) ---------- */
function remarquesListe(){const ed=$('#ed');if(!ed||!LASTR)return[];const blocks=edBlocks(ed);
  return LASTR.issues.filter(i=>!i.minor).map(i=>{const bl=blocks[i.p],r=bl&&rangeIn(bl,i.s,i.e);return r?{r,i,key:issKey(i,bl.textContent),mot:bl.textContent.slice(i.s,i.e)}:null}).filter(Boolean).sort((a,b)=>a.i.p-b.i.p||a.i.s-b.i.s||a.i.e-b.i.e)}
const rqIndex=()=>RQ.key==null?-1:RQL.findIndex(h=>h.key===RQ.key&&(!RQ.pos||h.i.p===RQ.pos[0]&&h.i.s===RQ.pos[1]))>=0?RQL.findIndex(h=>h.key===RQ.key&&(!RQ.pos||h.i.p===RQ.pos[0]&&h.i.s===RQ.pos[1])):RQL.findIndex(h=>h.key===RQ.key);
function badgeRemarque(i){const b=TYPES[i.t]?.b||'style';if(i.ancienne)return badge('variante');if(i.t==='doute')return badge('verif');if(b==='ortho')return catTag(i)||badge('ortho',TYPES[i.t].l);
  const court={style:'Style',vocab:'Vocabulaire',repet:'Répétition',rythme:'Rythme',typo:'Typographie'}[b]||BADGES[b][1],sous={adv:'adverbe',weak:'mot faible',cli:'cliché',filt:'émotion dite',pass:'voix passive',adj:'adjectifs accumulés',start:'début répété',long:'phrase longue'}[i.t];
  return badge(b,court+(sous?' · '+sous:''))}
function majOngletRemarques(){const b=$('#itabs [data-t=review]');if(b)b.innerHTML='Remarques'+(RQL.length?` <span class="nb">· ${RQL.length}</span>`:'')}
/* aller à la remarque n : elle devient la remarque en cours, le texte défile jusqu'à elle */
function rqVa(n,voir=true){const h=RQL[n];if(!h)return;RQ.key=h.key;RQ.pos=[h.i.p,h.i.s];if(voir){focusIssue(CUR,h.i.p,h.i.s,h.i.e);clearTimeout(focusIssue._t)}if(ITAB==='review')renderInsp();renderMarques();
  setTimeout(()=>$('#ipane .rqi.on')?.scrollIntoView({block:'nearest'}),30)}
function rqPas(d){if(!RQL.length)RQL=remarquesListe();if(!RQL.length)return toast(LASTR?'Aucune remarque dans cette scène.':'L’analyse de la scène est en cours…');const k=rqIndex();rqVa(k<0?(d>0?0:RQL.length-1):(k+d+RQL.length)%RQL.length)}
/* repères numérotés dans le texte : une pastille au-dessus de la fin de chaque passage signalé */
function renderMarques(){const sc=$('#edscroll');let l=$('#rqs');if(!sc||MS.mode!=='reviser'||TEL()||REV||VIEW!=='manuscrit'||!RQL.length||document.body.classList.contains('focus')){l&&l.remove();return}
  if(!l){l=document.createElement('div');l.id='rqs';l.className='rqs';sc.appendChild(l);l.onclick=e=>{const m=e.target.closest('[data-rq]');if(m){if(ITAB!=='review'&&msP().i){ITAB='review'}rqVa(+m.dataset.rq)}}}
  const b=sc.getBoundingClientRect(),cur=rqIndex();
  l.innerHTML=RQL.map((h,n)=>{const rs=h.r.getClientRects(),r=rs[rs.length-1];if(!r)return'';return`<button class="rqm ${n===cur?'on':''}" data-rq="${n}" style="left:${Math.round(r.right-b.left+sc.scrollLeft-9)}px;top:${Math.round(r.top-b.top+sc.scrollTop-11)}px" aria-label="Remarque ${n+1} sur ${RQL.length} : ${esc(h.mot.slice(0,40))}">${n+1}</button>`}).join('')}
function inspReview(p,s){
  if(!LASTR){p.innerHTML='<div class="muted">Analyse en cours…</div>';runHL();return}
  const cur=rqIndex(),n=RQL.length;
  p.innerHTML=(n?`<div class="rqp"><div class="rqh"><b id="rqT">${cur<0?plural(n,'remarque'):'Remarque '+(cur+1)+' sur '+n}</b><span class="grow"></span><button class="btn sm ic" id="rqP" aria-label="Remarque précédente" data-tip="Remarque précédente · Maj+F8">‹</button><button class="btn sm ic" id="rqN" aria-label="Remarque suivante" data-tip="Remarque suivante · F8">›</button></div>
   <div class="rql" role="list">${RQL.map((h,k)=>`<div class="rqi ${k===cur?'on':''}" data-rq="${k}" role="listitem" tabindex="0"><span class="rqn">${k+1}</span><div class="grow"><div class="rqb">${badgeRemarque(h.i)} <q>${esc(h.mot.length>48?h.mot.slice(0,46)+'…':h.mot)}</q></div><div class="rqx">${esc(explique(h.i))}</div>${k===cur?`<div class="rqa"><span id="rqF" class="row wrap"></span><button class="btn sm" data-rqv>Voir dans le texte</button>${motInconnu(h.i)?'<button class="btn sm" data-rql>Ajouter au lexique du livre</button>':''}<button class="btn sm ghost" data-rqi>Ignorer</button></div>`:''}</div></div>`).join('')}</div></div>`
   :vide('check','Aucune remarque dans cette scène','Ton texte respire. Rien à faire ici.','',1))+
   `<details class="acc" id="rqOut" ${UI.acc.outils?'open':''}><summary>Mesures et outils de la scène</summary><div class="bd" id="rqOutB"></div></details>`;
  const det=$('#rqOut',p);det.ontoggle=()=>{UI.acc.outils=det.open;if(det.open)inspOutils($('#rqOutB',p),s)};if(det.open)inspOutils($('#rqOutB',p),s);
  if($('#rqP',p)){$('#rqP',p).onclick=()=>rqPas(-1);$('#rqN',p).onclick=()=>rqPas(1)}
  $$('.rqi',p).forEach(el=>{const k=+el.dataset.rq;el.onclick=e=>{if(e.target.closest('button'))return;rqVa(k)};el.onkeydown=e=>{if(e.key==='Enter'&&e.target===el)rqVa(k)}});
  const it=RQL[cur];if(!it)return;
  $('[data-rqv]',p).onclick=()=>rqVa(cur);if($('[data-rql]',p))$('[data-rql]',p).onclick=()=>{ajouteLexique(it.i.w);RQL=RQL.filter(h=>!(motInconnu(h.i)&&h.i.w.toLowerCase()===it.i.w.toLowerCase()));RQ.key=null;renderInsp();renderMarques();runHL()};
  $('[data-rqi]',p).onclick=()=>{s.ign.push(it.key);touch();const suiv=RQL[cur+1]||RQL[cur-1];RQ.key=suiv?suiv.key:null;RQ.pos=suiv?[suiv.i.p,suiv.i.s]:null;RQL=RQL.filter(h=>h!==it);renderInsp();renderMarques();runHL()};
  (async()=>{const sug=motInconnu(it.i)?await GL.suggestAt(it):(it.i.fix||[]);const f=$('#rqF',p);if(!f||RQL[rqIndex()]!==it)return;f.innerHTML=sug.slice(0,3).map((v,k)=>`<button class="btn sm on" data-fx="${k}">${esc(v.trim()||'Corriger')}</button>`).join('');
    $$('[data-fx]',f).forEach(b=>b.onclick=()=>{const v=sug[+b.dataset.fx];$$('[data-fx]',f).forEach(x=>x.disabled=true);const suiv=RQL[cur+1];RQ.key=suiv?suiv.key:null;RQ.pos=null;applyFix(it,v)})})();
}
function inspOutils(p,s){
  if(!LASTR){p.innerHTML='<div class="muted">Analyse en cours…</div>';runHL();return}
  const R=LASTR,g=R.score.total,gc=g>=75?'var(--teal)':g>=50?'var(--gold)':'var(--acc)';
  p.innerHTML=`<div class="score"><div class="g" style="background:${gc}">${g}</div><div><b>${G('indice','Indice de style')}</b><div class="small muted">Un repère pour savoir où regarder, pas une note.</div></div></div>
  <div class="col" style="gap:8px"><button class="btn" id="rvGo" style="justify-content:center">${ic('guide','i s')}Relecture guidée, point par point</button><div class="row"><button class="btn grow" id="rdGo" style="justify-content:center">${ic('speak','i s')}Écouter</button><button class="btn grow" id="tyGo" style="justify-content:center">${ic('wand','i s')}Typographie</button></div></div>
  <div class="qa"><div><b>${fmt(R.words)}</b><span>mots</span></div><div><b>${R.avgSent.toFixed(1).replace('.',',')}</b><span>mots par phrase</span></div><div><b>${R.flesch}</b><span>${G('kandel','lisibilité')} · ${NLP.READ(R.flesch).toLowerCase()}</span></div><div><b>${Math.round(R.dlgRatio*100)} %</b><span>de dialogue</span></div></div>
  ${!hlSupported()?'<div class="note">Le surlignage nécessite Chrome ou Edge récent.</div>':''}
  <div><div class="small muted" style="margin-bottom:6px">Clique une catégorie pour la surligner, puis survole le texte pour lire le conseil.</div>
  <div class="iss">${Object.entries(TYPES).map(([t,v])=>{const n=R.cats[t]||0;return`<button data-hl="${t}" class="${P.settings.hl===t?'on':''}"><span class="sw" style="background:${v.c}"></span><span class="grow">${v.l}</span><b style="color:${n?'var(--ink)':'var(--ink3)'}">${n}</b></button>`}).join('')}</div>
  <div class="row" style="margin-top:8px"><button class="btn sm" data-hl="all">Tout surligner</button><button class="btn sm ghost" data-hl="none">Effacer</button><span class="grow"></span>${s.ign.length?`<button class="btn sm ghost" id="ignR" data-tip="Faire réapparaître les points ignorés">${s.ign.length} ignoré${s.ign.length>1?'s':''} ↺</button>`:''}</div></div>
  ${R.rep.length?`<div><b class="small">${G('repetition','Répétitions proches')}</b><div class="wl" style="margin-top:7px">${R.rep.slice(0,14).map(r=>`<span class="chip x" data-w="${r.items[0].p}|${r.items[0].s}|${r.items[0].e}">${esc(r.w)} <b>×${r.n}</b></span>`).join('')}</div></div>`:''}
  <div><b class="small">${G('sens','Les cinq sens')}</b><div class="sense" style="margin-top:7px">${[['vue','Vue'],['ouie','Ouïe'],['toucher','Toucher'],['odorat','Odorat'],['gout','Goût']].map(([k2,l])=>`<div><b>${R.senses[k2]}</b><span>${l}</span></div>`).join('')}</div></div>
  <button class="btn ghost" id="fullA">${ic('scan','i s')}Ouvrir l’analyse complète</button>`;
  p.onclick=e=>{const h=e.target.closest('[data-hl]');if(h){P.settings.hl=h.dataset.hl;touch();updateFoot();runHL();return}const w=e.target.closest('[data-w]');if(w){const[pp,ss,ee]=w.dataset.w.split('|').map(Number);focusIssue(s.id,pp,ss,ee)}
    const id=e.target.closest('button')?.id;if(id==='fullA'){AN.scope='sc:'+s.id;AN.R=null;go('analyse')}if(id==='rvGo')startReview();if(id==='rdGo')readAloud();if(id==='tyGo')fixTypoScene();if(id==='ignR'){s.ign=[];touch();runHL()}};
}
function inspComments(p,s){
  const list=s.comments.slice().sort((a,b)=>(a.done?1:0)-(b.done?1:0)||a.t-b.t);
  p.innerHTML=`<div class="note blue small">Sélectionne un passage du texte puis clique ${ic('comment','i s')} dans la barre d’outils (ou Ctrl+Alt+M). ${G('commentaire','Les commentaires')} ne partent pas dans les exports.</div>
  ${list.length?list.map(c=>`<div class="cmt" data-cid="${c.id}" style="${c.done?'opacity:.55':''}"><q>${esc(c.q||'')}</q><textarea rows="2" placeholder="Ton commentaire…">${esc(c.text)}</textarea><div class="row small muted" style="margin-top:4px"><span>${ago(c.t)}</span><span class="grow"></span><button class="btn sm ghost" data-res="${c.id}">${c.done?'Rouvrir':'Résolu'}</button><button class="btn sm ic ghost" data-del="${c.id}" data-tip="Supprimer">${ic('trash','i s')}</button></div></div>`).join(''):'<div class="empty"><b>Aucun commentaire</b>Idéal pour noter « à vérifier », « trop long ? », « reformuler ».</div>'}`;
  p.oninput=e=>{const box=e.target.closest('[data-cid]');if(!box)return;const c=s.comments.find(x=>x.id===box.dataset.cid);c.text=e.target.value;_margDeb();e.target.style.height='auto';e.target.style.height=e.target.scrollHeight+'px';touch()};
  p.onclick=e=>{const r=e.target.closest('[data-res]'),d=e.target.closest('[data-del]'),box=e.target.closest('[data-cid]');
    if(r){const c=s.comments.find(x=>x.id===r.dataset.res);c.done=!c.done;if(c.done)removeCommentSpan(c.id);touch();renderInsp();renderBinder();return}
    if(d){s.comments=s.comments.filter(x=>x.id!==d.dataset.del);removeCommentSpan(d.dataset.del);touch();renderInsp();renderBinder();return}
    if(box&&e.target.tagName!=='TEXTAREA'){const sp=$(`#ed span.cm[data-c="${box.dataset.cid}"]`);if(sp){$$('#ed span.cm.on').forEach(x=>x.classList.remove('on'));sp.classList.add('on');sp.scrollIntoView({block:'center',behavior:'smooth'});setTimeout(()=>sp.classList.remove('on'),2200)}}};
  $$('textarea',p).forEach(t=>{t.style.height=t.scrollHeight+'px'});
}
function inspNotes(p,s){const c=chOf(s.id);p.innerHTML=`<label class="f">Notes de la scène<textarea class="in" id="sn" rows="10" placeholder="Idées, choses à vérifier, répliques à placer…">${esc(s.notes||'')}</textarea></label><label class="f">Résumé du chapitre<textarea class="in" id="cs" rows="5">${esc(c.summary||'')}</textarea></label>`;
  $('#sn').oninput=e=>{s.notes=e.target.value;touch()};$('#cs').oninput=e=>{c.summary=e.target.value;touch()}}
function inspVersions(p,s){
  p.innerHTML=`<button class="btn dark" id="mk" style="justify-content:center">${ic('save','i s')}Enregistrer une version maintenant</button><div class="small muted">${G('version','Une version automatique')} est prise au premier changement de chaque journée. 40 versions au maximum par scène.</div>
  ${s.snapshots.length?s.snapshots.map((v,i)=>`<div class="snap"><div class="grow"><b>${esc(v.label||'Version')}</b><div class="small muted">${ftime(v.t)} · ${fmt(v.w||0)} mots</div></div><button class="btn sm ic ghost" data-d="${i}" data-tip="Comparer avec le texte actuel">${ic('eye','i s')}</button><button class="btn sm ic ghost" data-r="${i}" data-tip="Restaurer cette version">${ic('history','i s')}</button><button class="btn sm ic ghost" data-x="${i}" data-tip="Supprimer">${ic('trash','i s')}</button></div>`).join(''):'<div class="empty">Aucune version pour l’instant.</div>'}`;
  $('#mk').onclick=()=>makeSnap();
  p.onclick=async e=>{const d=e.target.closest('[data-d]'),r=e.target.closest('[data-r]'),x=e.target.closest('[data-x]');
    if(d){flushEd();const v=s.snapshots[+d.dataset.d];modal(`<h2>${esc(v.label||'Version')} · ${ftime(v.t)}</h2><div class="row small" style="margin-bottom:10px;gap:16px"><span><ins style="padding:0 4px">ajouté depuis</ins></span><span><del style="padding:0 4px">supprimé depuis</del></span></div><div class="diff">${diffHtml(htmlParas(v.html).join('\n\n'),sceneText(s).replace(/\n/g,'\n\n'))}</div><div class="acts"><button class="btn" data-close>Fermer</button></div>`,{cls:'lg'})}
    if(r){const v=s.snapshots[+r.dataset.r];if(!await ask('Restaurer cette version ?','Le texte actuel sera d’abord enregistré comme version : tu ne perds rien.',{ok:'Restaurer'}))return;flushEd();snapshot(s,'Avant restauration');s.html=v.html;s._c=null;touch();renderEditor(true);inspVersions(p,s);toast('Version restaurée.')}
    if(x){s.snapshots.splice(+x.dataset.x,1);touch();inspVersions(p,s)}};
}
async function makeSnap(){flushEd();const s=curS();if(!s)return;const label=await prompt2('Nom de la version',`Version du ${new Date().toLocaleDateString('fr-FR')}`,{label:'Par exemple : « Avant réécriture du dialogue »'});if(label==null)return;if(!snapshot(s,label))return toast('Rien n’a changé depuis la dernière version.');touch();toast('Version enregistrée.');if(ITAB==='versions')renderInsp()}
function diffHtml(a,b){
  const A=a.split(/(\s+)/),B=b.split(/(\s+)/);const n=A.length,m=B.length;
  if(n*m>9e6)return'<i>Texte trop long pour une comparaison mot à mot.</i>';
  const W=m+1,dp=new Uint32Array((n+1)*W);for(let i=n-1;i>=0;i--)for(let j=m-1;j>=0;j--)dp[i*W+j]=A[i]===B[j]?dp[(i+1)*W+j+1]+1:Math.max(dp[(i+1)*W+j],dp[i*W+j+1]);
  let i=0,j=0,o='';while(i<n&&j<m){if(A[i]===B[j]){o+=esc(A[i]);i++;j++}else if(dp[(i+1)*W+j]>=dp[i*W+j+1]){o+='<del>'+esc(A[i])+'</del>';i++}else{o+='<ins>'+esc(B[j])+'</ins>';j++}}
  while(i<n)o+='<del>'+esc(A[i++])+'</del>';while(j<m)o+='<ins>'+esc(B[j++])+'</ins>';return o.replace(/<\/del><del>/g,'').replace(/<\/ins><ins>/g,'');
}

/* ---------- concentration & sprint ---------- */
function toggleFocus(force){const on=force??!document.body.classList.contains('focus');document.body.classList.toggle('focus',on);if(on){if(VIEW!=='manuscrit')go('manuscrit');try{document.documentElement.requestFullscreen?.().catch(()=>{})}catch(_){}toast('Mode concentration · Échap pour sortir')}else{if(document.fullscreenElement)document.exitFullscreen?.().catch(()=>{})}setTimeout(()=>$('#ed')?.focus(),60)}
let SPRINT=null;
function startSprint(){modal(`<h2>${G('sprint','Sprint d’écriture')}</h2><p class="muted">Écris sans t’arrêter ni corriger. Les mots ajoutés pendant le sprint sont comptés.</p><label class="f">Durée<select class="in" id="sd">${[10,15,25,45,60].map(m=>`<option value="${m}" ${m===25?'selected':''}>${m} minutes</option>`).join('')}</select></label><label class="f" style="margin-top:16px">Objectif de mots (facultatif)<input class="in" type="number" id="sg" placeholder="ex. 500" min="0" step="50"></label><div class="acts"><button class="btn" data-close>Annuler</button><button class="btn pri" id="go">${ic('play','i s')}Démarrer</button></div>`,{onOpen:(m,close)=>{let min=25;$('#sd',m).onchange=e=>{min=+e.target.value};   /* cinq durées : une liste, le choix segmenté est réservé à 2 à 4 options */$('#go',m).onclick=()=>{close();SPRINT={end:Date.now()+min*60000,min,start:totalWords(),goal:+$('#sg',m).value||0,paused:0};if(VIEW!=='manuscrit')go('manuscrit');renderSprint();setTimeout(()=>$('#ed')?.focus(),50)}}})}
function renderSprint(){const el=$('#sprint');if(!el)return;if(!SPRINT){el.innerHTML='';return}
  const left=SPRINT.paused?SPRINT.paused:Math.max(0,SPRINT.end-Date.now()),w=totalWords()-SPRINT.start;
  el.innerHTML=`<div class="sprint">${ic('timer','i s')}<span>${Math.floor(left/60000)}:${pad2(Math.floor(left/1000)%60)}</span><span style="opacity:.75">+${fmt(Math.max(0,w))}${SPRINT.goal?' / '+fmt(SPRINT.goal):''}</span><button id="spP" aria-label="${SPRINT.paused?'Reprendre':'Pause'}">${ic(SPRINT.paused?'play':'pause','i s')}</button><button id="spS" aria-label="Arrêter">${ic('stop','i s')}</button></div>`;
  $('#spP').onclick=()=>{if(SPRINT.paused){SPRINT.end=Date.now()+SPRINT.paused;SPRINT.paused=0}else SPRINT.paused=Math.max(0,SPRINT.end-Date.now());renderSprint()};
  $('#spS').onclick=()=>endSprint(true);
  if(!SPRINT.paused&&left<=0)endSprint();
}
function endSprint(stopped){if(!SPRINT)return;flushEd();const w=Math.max(0,totalWords()-SPRINT.start);P.stats.sprints=P.stats.sprints||[];if(w>0)P.stats.sprints.push({t:Date.now(),min:SPRINT.min,w});touch();const g=SPRINT.goal;SPRINT=null;renderSprint();
  if(!stopped&&w>0)confetti();
  modal(`<h2>${stopped?'Sprint arrêté':'Sprint terminé'}</h2><p style="font-size:44px;font-weight:800;margin:6px 0;letter-spacing:-.02em">+${fmt(w)} mots</p><p class="muted">${g?(w>=g?'Objectif atteint, bravo.':'Objectif : '+fmt(g)+' mots. Le prochain sera le bon.'):'Chaque mot compte.'} ${P.stats.sprints.length>1?'Record : '+fmt(Math.max(...P.stats.sprints.map(x=>x.w)))+' mots.':''}</p><div class="acts"><button class="btn dark" data-close>Continuer</button></div>`)}
setInterval(()=>{if(SPRINT)renderSprint()},1000);

/* ---------- rechercher / remplacer ---------- */
function openFind(){
  flushEd();const sel=getSelection().toString().slice(0,80);
  modal(`<h2>Rechercher et remplacer</h2>
  <div class="fgrid" style="grid-template-columns:1fr 1fr"><label class="f">Rechercher<input class="in" id="fq" value="${esc(sel)}"></label><label class="f">Remplacer par<input class="in" id="fr"></label></div>
  <div class="row wrap" style="margin-top:12px;gap:16px"><div class="seg" id="fsc"><button data-s="sc" class="on">Cette scène</button><button data-s="all">Tout le livre</button></div><label class="chk"><input type="checkbox" id="fc">Respecter la casse</label><label class="chk"><input type="checkbox" id="fw" checked>Mot entier</label><label class="chk"><input type="checkbox" id="fx">Expression régulière</label></div>
  <div id="fres" style="margin-top:14px"></div>
  <div class="acts"><button class="btn" data-close>Fermer</button><button class="btn dark" id="fall">Tout remplacer</button></div>`,{cls:'lg',onOpen:(m,close)=>{
    let scope='sc';const q=$('#fq',m),r=$('#fr',m);
    const rx=()=>{let s=q.value;if(!s)return null;if(!$('#fx',m).checked)s=s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');if($('#fw',m).checked)s='(?<![\\p{L}\\p{N}])'+s+'(?![\\p{L}\\p{N}])';try{return new RegExp(s,'gu'+($('#fc',m).checked?'':'i'))}catch(e){return null}};
    const scenes=()=>scope==='sc'?[findScene(CUR)].filter(Boolean):allScenes();
    const find=()=>{const re=rx(),out=$('#fres',m);if(!re){out.innerHTML='';return}const res=[];scenes().forEach(x=>sceneParas(x.s).forEach((t,p)=>{re.lastIndex=0;let mm;while((mm=re.exec(t))){res.push({x,p,s:mm.index,e:mm.index+mm[0].length,t});if(!mm[0].length)re.lastIndex++}}));
      out.innerHTML=`<div class="small muted" style="margin-bottom:6px">${plural(res.length,'résultat')}</div><div class="ilist">${res.slice(0,200).map((h,i)=>`<div class="ii" data-i="${i}"><q>…${esc(h.t.slice(Math.max(0,h.s-40),h.s))}<mark>${esc(h.t.slice(h.s,h.e))}</mark>${esc(h.t.slice(h.e,h.e+40))}…</q><span class="w">${esc(h.x.s.title)}</span></div>`).join('')}</div>`;
      $$('.ii',out).forEach(el=>el.onclick=()=>{const h=res[+el.dataset.i];close();focusIssue(h.x.s.id,h.p,h.s,h.e)})};
    q.oninput=r.oninput=find;$$('input[type=checkbox]',m).forEach(c=>c.onchange=find);
    $('#fsc',m).onclick=e=>{const bt=e.target.closest('[data-s]');if(!bt)return;scope=bt.dataset.s;$$('#fsc button',m).forEach(x=>x.classList.toggle('on',x===bt));find()};
    $('#fall',m).onclick=()=>{const re=rx();if(!re)return;let n=0;const touched=[];const isRx=$('#fx',m).checked;
      scenes().forEach(({s})=>{if(s.id===CUR)flushEd();_tpl.innerHTML=s.html;let ch=false;
        [..._tpl.content.children].forEach(bl=>{if(bl.tagName==='FIGURE')return;const t=bl.textContent;re.lastIndex=0;const hits=[];let mm;while((mm=re.exec(t))){if(!mm[0].length){re.lastIndex++;continue}hits.push([mm.index,mm.index+mm[0].length,isRx?mm[0].replace(new RegExp(re.source,re.flags.replace('g','')),r.value):r.value])}
          for(const[a,b,v] of hits.reverse()){const rg=rangeIn(bl,a,b);if(!rg)continue;rg.deleteContents();rg.insertNode(_tpl.ownerDocument.createTextNode(v));n++;ch=true}bl.normalize()});
        if(ch){const nh=_tpl.innerHTML;const old=s.html;snapshot(s,'Avant remplacement « '+q.value+' »');s.html=nh;s._c=null;touched.push([s,old])}});if(touched.some(([s])=>s.id===CUR))renderEditor(true);
      if(!n){toast('Aucune occurrence.');return}touch();renderBinder();find();toast(plural(n,'remplacement')+' effectué'+(n>1?'s':'')+'.','Annuler',()=>{touched.forEach(([s,o])=>{s.html=o;s._c=null});touch();renderEditor(true);renderBinder()},10000)};
    find();
  }});
}
