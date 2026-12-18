/* ================== RELIRE TOUT LE LIVRE : phrase par phrase, « Valider » ou « Corriger » ==================
   Chaque scène garde s.relu, la liste des empreintes des phrases validées. Une phrase modifiée change d'empreinte :
   elle redevient d'elle-même « à relire », où qu'elle ait été modifiée (ici, dans le manuscrit, sur un autre appareil). */
const RELIRE=(()=>{
  const cache=new WeakMap();
  /* empreinte de tous les caractères : fnv() n'en lit qu'un sur trois et raterait une correction d'une lettre */
  const empreinte=t=>{let h=2166136261;for(let i=0;i<t.length;i++)h=Math.imul(h^t.charCodeAt(i),16777619);return(h>>>0).toString(36)+t.length};
  /* phrases d'une scène : {p: paragraphe, s, e, t: texte, k: empreinte}. Deux phrases identiques de la scène ont des empreintes différentes. */
  function phrases(s){
    const c=cache.get(s);if(c&&c.html===s.html)return c.l;const l=[],vus=new Map();
    sceneParas(s).forEach((t,p)=>NLP.sentences(t).forEach(x=>{const b=t.slice(x.s,x.e),n=(vus.get(b)||0)+1;vus.set(b,n);l.push({p,s:x.s,e:x.e,t:b,k:empreinte(b+(n>1?'#'+n:''))})}));
    cache.set(s,{html:s.html,l});return l}
  const tout=()=>allScenes().flatMap(x=>phrases(x.s).map((f,i)=>({...f,x,i})));
  const relue=f=>(f.x.s.relu||[]).includes(f.k);
  function etat(){let n=0,ok=0;allScenes().forEach(({s})=>{const r=new Set(s.relu||[]);phrases(s).forEach(f=>{n++;if(r.has(f.k))ok++})});return{n,ok,pc:n?(ok===n?100:Math.min(99,Math.floor(ok/n*100))):0}}
  /* blocs de la scène dans le même ordre que sceneParas */
  function blocs(racine){const o=[];const va=n=>{for(const el of[...n.childNodes]){if(el.nodeType===3){if(el.textContent.trim())o.push(el)}else if(el.nodeType===1&&el.tagName!=='FIGURE'){if(/^(P|DIV|H\d|BLOCKQUOTE|LI)$/.test(el.tagName)){if(el.textContent.trim())o.push(el)}else if(el.tagName!=='BR')va(el)}}};va(racine);return o}
  /* remplace t[a,b] du paragraphe p ; seule la partie qui change est touchée, l'italique et les commentaires voisins restent */
  function remplace(s,p,a,b,neuf){
    const t=sceneParas(s)[p];if(t==null)return false;const vieux=t.slice(a,b);if(vieux===neuf)return false;
    let i=0;while(i<vieux.length&&i<neuf.length&&vieux[i]===neuf[i])i++;let j=0;while(j<vieux.length-i&&j<neuf.length-i&&vieux[vieux.length-1-j]===neuf[neuf.length-1-j])j++;
    const d=document.createElement('div');d.innerHTML=s.html;const el=blocs(d)[p];if(!el)return false;const brut=el.nodeType===3?el.textContent.length-el.textContent.trimStart().length:0;
    const r=el.nodeType===3?document.createRange():rangeIn(el,a+i,b-j);if(!r)return false;if(el.nodeType===3){r.setStart(el,brut+a+i);r.setEnd(el,brut+b-j)}
    const ins=neuf.slice(i,neuf.length-j),n0=r.startContainer;if(n0.nodeType===3&&ins){const o=r.startOffset;r.deleteContents();n0.insertData(Math.min(o,n0.length),ins)}else{r.deleteContents();if(ins)r.insertNode(document.createTextNode(ins))}
    if(el.nodeType===1&&!el.textContent.trim()&&!el.querySelector('img,figure'))el.remove();
    if(!gardees.has(s.id)){snapshot(s,'Avant relecture intégrale');gardees.add(s.id)}s.html=d.innerHTML;s._c=null;s.t=Date.now();touch();return true}

  let box=null,L=[],at=0,seq=0,edition=false,livre=null;const gardees=new Set(); // scènes dont la version d'avant est déjà enregistrée pour cette séance
  /* la synchronisation remplace P : on retrouve la même phrase dans le nouveau livre. Faux si elle y a changé. */
  function ajour(){if(P===livre)return true;const f=L[at],memeLivre=livre&&P.id===livre.id;livre=P;if(!memeLivre){ferme();return false}L=tout();if(!f)return true;
    const l=L.map((y,n)=>[y,n]).filter(([y])=>y.x.s.id===f.x.s.id),j=l.find(([y])=>y.k===f.k);if(j){at=j[1];return true}const pr=l[Math.min(f.i,l.length-1)];at=pr?pr[1]:Math.max(0,suivante(0));return false}
  const pos=f=>L.findIndex(y=>y.x.s.id===f.x.s.id&&y.i===f.i);
  const suivante=de=>{for(let n=0;n<L.length;n++){const j=(de+n)%L.length;if(!relue(L[j]))return j}return-1};
  function ouvre(){
    if(box)return;flushEd();livre=P;gardees.clear();L=tout();if(!L.length)return toast('Pas encore de texte à relire.');
    const m=P.reluPos,i=m?L.findIndex(f=>f.x.s.id===m.u&&f.i>=m.i):0;at=suivante(Math.max(0,i));
    box=document.createElement('div');box.className='relire';box.tabIndex=-1;box.setAttribute('role','dialog');box.setAttribute('aria-modal','true');box.setAttribute('aria-label','Relire tout le livre');document.body.appendChild(box);
    document.addEventListener('keydown',touche,true);box.onclick=clic;dessine()}
  function ferme(){if(!box)return;document.removeEventListener('keydown',touche,true);box.remove();box=null;edition=false;hideTip();AN.R=null;go(VIEW)}
  function place(){const f=L[at];if(f){P.reluPos={u:f.x.s.id,i:f.i};touch()}}
  function dessine(){
    if(!box)return;const E=etat(),f=L[at],barre=`<div class="rt"><b>Relire tout le livre</b><span class="bar grow" role="progressbar" aria-valuenow="${E.pc}" aria-valuemin="0" aria-valuemax="100"><i style="width:${E.pc}%"></i></span><span class="rp" id="rlP"><b>${E.pc} % relu</b> · ${fmt(E.ok)} ${E.ok>1?'phrases':'phrase'} sur ${fmt(E.n)}</span><button class="btn sm ic ghost" data-r="x" aria-label="Fermer" data-tip="Arrêter (la relecture reprendra ici)">${ic('x','i s')}</button></div>`;
    if(!f){box.innerHTML=barre+`<div class="rc"><div class="rs"><h2>Tout le livre est relu. Bravo !</h2><p class="muted">Si tu modifies une phrase, elle sera de nouveau à relire ici.</p><div class="ra"><button class="btn" data-r="zero">Tout relire une nouvelle fois</button><button class="btn pri" data-r="x">Terminer</button></div></div></div>`;return}
    const s=f.x.s,t=sceneParas(s)[f.p]||'',l=phrases(s),av=l[f.i-1],ap=l[f.i+1],deja=relue(f);
    box.innerHTML=barre+`<div class="rc"><div class="rs"><p class="small muted rl">${esc(chLabel(f.x.c,f.x.ci))} · ${esc(s.title||'')}${deja?' · <span class="tag">déjà validée</span>':''}</p>
      <p class="rv">${av?esc(av.t):'&nbsp;'}</p><div id="rlT" class="rk">${esc(t.slice(f.s,f.e))}</div><p class="rv">${ap?esc(ap.t):'&nbsp;'}</p><div id="rlI" class="ri"></div>
      <div class="ra" id="rlA"><button class="btn" data-r="prec" ${at?'':'disabled'}>Précédente</button><button class="btn" data-r="pass">Passer</button><button class="btn" data-r="corr">${ic('edit','i s')}Corriger</button><button class="btn pri" data-r="ok">${ic('check','i s')}Valider</button></div>
      <p class="small muted rh">Entrée : valider · C : corriger · ← → : se déplacer · Échap : arrêter</p></div></div>`;
    box.focus({preventScroll:true});place();remarques(f,t)}
  /* fautes de la phrase affichée, avec les corrections à un clic */
  async function remarques(f,t){
    const my=++seq,u=f.x.s.id,R=NLP.analyze([{id:u,paras:[t]}],{names:namesOpt(),ignore:P.settings.ignore,window:P.settings.repWindow});
    if(GL.on())try{const r=await GL.check([t]),iss=GL.toIssues(u,[t],r,GL.lexicon());await GL.trieInconnus(iss,ctxInconnus(()=>t,[{u,p:0,t}]));GL.merge(R,iss)}catch(e){}
    const ign=new Set(f.x.s.ign),l=R.issues.filter(i=>(['gram','spell','err','typo','doute'].includes(i.t)&&!i.minor)&&i.s>=f.s&&i.s<f.e&&!ign.has(issKey(i,t))).sort((a,b)=>a.s-b.s);
    for(const i of l)if(motInconnu(i)&&!(i.fix||[]).length)i.fix=await GL.suggest(i.w,t,i.s);
    if(!box||my!==seq||edition)return;
    const T=$('#rlT',box),I=$('#rlI',box);if(!T||!I)return;   /* l'écran a changé pendant l'analyse (fin du livre, fermeture) */
    let h='',p=f.s;l.forEach(i=>{if(i.s<p)return;h+=esc(t.slice(p,i.s))+'<mark>'+esc(t.slice(i.s,Math.min(i.e,f.e)))+'</mark>';p=Math.min(i.e,f.e)});T.innerHTML=h+esc(t.slice(p,f.e));
    I.innerHTML=l.map((i,k)=>`<div class="rr">${catTag(i)||badge('typo')}<span class="grow">${esc(explique(i))}</span>${(i.fix||[]).slice(0,3).map((v,n)=>`<button class="btn sm on" data-fx="${k}" data-n="${n}">${esc(v.trim()||'Corriger')}</button>`).join('')}</div>`).join('');
    box._l=l;const n=L[at+1];if(n&&GL.on())GL.check([sceneParas(n.x.s)[n.p]||'']).catch(()=>{})}
  function change(f,a,b,v){const s=f.x.s,avant=s.html;if(!remplace(s,f.p,a,b,v)){dessine();return}const apres=s.html;
    L=tout();at=Math.min(Math.max(0,pos(f)<0?at:pos(f)),L.length-1);dessine();
    toast('Corrigé. Relis la phrase, puis valide.','Annuler',()=>{const o=findScene(s.id);if(!o||o.s.html!==apres)return toast('Le texte a changé depuis : annulation impossible. La version d’avant est dans l’historique de la scène.');o.s.html=avant;o.s._c=null;o.s.t=Date.now();touch();if(box){L=tout();at=Math.max(0,pos(f));dessine()}},6000)}
  function corrige(){const f=L[at];if(!f)return;edition=true;hideTip();$('#rlI',box).innerHTML='';const T=$('#rlT',box);T.innerHTML='<textarea class="in" id="rlE" aria-label="Corriger la phrase" spellcheck="false"></textarea>';
    const e=$('#rlE',box);e.value=f.t;const h=()=>{e.style.height='auto';e.style.height=e.scrollHeight+4+'px'};e.oninput=h;h();e.focus();
    $('#rlA',box).innerHTML='<button class="btn" data-r="annul">Annuler</button><button class="btn pri" data-r="garde">Enregistrer la correction</button>'}
  function garde(){const f=L[at],v=$('#rlE',box).value.replace(/\s*\n\s*/g,' ').trim();edition=false;change(f,f.s,f.e,v)}
  function valide(){const f=L[at];if(!f)return;const s=f.x.s,vrais=new Set(phrases(s).map(y=>y.k));s.relu=[...new Set([...(s.relu||[]).filter(k=>vrais.has(k)),f.k])];touch();at=suivante(at+1);dessine()}
  async function fait(a){
    if(a!=='x'&&a!=='annul'&&!ajour()){if(box){if(!edition)dessine();toast('Cette phrase vient de changer avec la synchronisation : vérifie-la, puis recommence.')}return}
    if(a==='x')ferme();else if(a==='ok')valide();else if(a==='corr')corrige();else if(a==='garde')garde();else if(a==='annul'){edition=false;dessine()}
    else if(a==='prec'){if(at>0){at--;dessine()}}else if(a==='pass'){if(at<L.length-1){at++;dessine()}else toast('C’est la dernière phrase du livre.')}
    else if(a==='zero'){if(await ask('Recommencer la relecture ?','Toutes les phrases redeviendront « à relire ». Ton texte ne change pas.',{ok:'Recommencer'})){allScenes().forEach(x=>delete x.s.relu);delete P.reluPos;touch();L=tout();at=0;dessine()}}}
  function clic(e){const b=e.target.closest('[data-r]'),x=e.target.closest('[data-fx]');if(x){if(!ajour()){if(box)dessine();return}const i=box._l[+x.dataset.fx];change(L[at],i.s,i.e,i.fix[+x.dataset.n]);return}if(b)fait(b.dataset.r)}
  function touche(e){
    if(!box||$('.ov')||e.ctrlKey||e.metaKey||e.altKey)return;
    if(edition){if(e.key==='Escape'){e.preventDefault();e.stopPropagation();fait('annul')}else if(e.key==='Enter'&&!e.isComposing&&!e.target.closest('button')){e.preventDefault();fait('garde')}return}
    if(e.key==='Enter'&&e.target.closest&&e.target.closest('.relire button'))return;
    const a={Enter:'ok',c:'corr',C:'corr',ArrowLeft:'prec',ArrowRight:'pass',Escape:'x'}[e.key];if(a&&L[at]||a==='x'){e.preventDefault();e.stopPropagation();fait(a)}}
  return{ouvre,ferme,etat,phrases,remplace}})();
