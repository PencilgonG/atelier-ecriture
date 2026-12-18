/* ================== DÉMÉNAGEMENT DU SITE ==================
   Les livres sont rangés dans le navigateur, par adresse de site : changer d'adresse, c'est les laisser derrière soi.
   L'ancien site ouvre le nouveau dans une fenêtre et lui envoie tous les livres (textes, versions, images, réglages) ;
   le nouveau les range sans jamais écraser un livre déjà là, puis les deux fenêtres comparent leurs comptes.

   LES DEUX SEULS RÉGLAGES :
   – actif : false tant que le feu vert n'est pas donné. Rien ne s'affiche sur l'ancien site, et le nouveau n'accepte rien.
   – nouveau : l'adresse du nouveau site. */
const DEMENAGEMENT={
  actif:false,
  nouveau:'https://atelier-ecriture.pages.dev/',
  ancien:'https://pencilgong.github.io/atelier-ecriture/',
  ...(window.__demenagementEssai||{})            // tests seulement (dev/tests/demenage.py) : deux adresses locales
};
const DEM=(()=>{
  const N=DEMENAGEMENT,orig=u=>new URL(u).origin,ON=orig(N.nouveau),OA=orig(N.ancien);
  const surAncien=()=>N.actif&&location.origin===OA&&location.href.startsWith(N.ancien),surNouveau=()=>N.actif&&location.origin===ON;
  const motsDe=p=>p.chapters.reduce((a,c)=>a+c.scenes.reduce((b,x)=>b+sceneWords(x),0),0);          // le même compte que partout dans l'app
  const nu=p=>JSON.parse(JSON.stringify(p,(k,v)=>k[0]==='_'?undefined:v));
  const texte=p=>JSON.stringify(p.chapters.map(c=>[c.title,c.scenes.map(s=>[s.id,s.html])]));
  /* tous les livres de cet appareil, complets */
  async function livres(){if(P){flushEd();await saveNow()}const o=[];for(const m of await projAll()){const p=await projGet(m.id);if(!p)continue;o.push({project:nu(p),assets:await assetsOf(p.id),mots:motsDe(p)})}return o}
  /* range un livre reçu : jamais par-dessus un autre. Déjà là et identique : rien à faire. Déjà là mais différent : copie. */
  async function range(l){let p=l.project;const assets=l.assets||[],ex=await projGet(p.id);let etat='ajouté';
    if(ex&&texte(ex)===texte(p)&&(ex.updatedAt||0)>=(p.updatedAt||0)){const have=new Set((await assetsOf(ex.id)).map(a=>a.id));for(const a of assets)if(!have.has(a.id))await assetPut({...a,pid:ex.id});return{etat:'déjà là',id:ex.id,titre:ex.title,mots:motsDe(ex)}}
    if(ex){/* déjà rangé en copie lors d'un essai précédent ? */const de=p.id;for(const m of await projAll()){if(m.meta&&m.meta.demenageDe===de){const q=await projGet(m.id);if(q&&motsDe(q)===motsDe(p)&&(q.updatedAt||0)>=(p.updatedAt||0))return{etat:'copie',id:q.id,titre:q.title,mots:motsDe(q)}}}
      p=copieLivre(p);p.title+=' (déménagé)';p.meta=p.meta||{};p.meta.demenageDe=de;etat='copie'}
    migrate(p);await projPut(p);if(etat==='copie')await cloneAssets(assets,p);else for(const a of assets)await assetPut({...a,pid:p.id});
    const lu=await projGet(p.id);return{etat,id:p.id,titre:p.title,mots:lu&&!lu._missing?motsDe(lu):-1}}       // relu dans le stockage : c'est ce qui est vraiment enregistré
  /* copie de sécurité de tout ce qui est déjà sur cet appareil, avant de recevoir quoi que ce soit */
  async function abri(){const l=await livres();if(l.length)await kvSet('avant-import:'+dayKey()+':'+Date.now(),{t:Date.now(),livres:l});return l.length}
  async function recoitTout(L){await abri();const o=[];for(const l of L)o.push(await range(l));return o}
  /* ---------- sauvegarde complète (repli) : tous les livres dans un seul fichier ---------- */
  async function sauvegardeComplete(){const l=await livres(),nom='Atelier - tous mes livres '+dayKey()+'.atelier.json';download(nom,new File([JSON.stringify({app:'atelier-ecriture',version:APPV,exportedAt:new Date().toISOString(),livres:l.map(x=>({project:x.project,assets:x.assets}))})],nom,{type:'application/json'}));return l.length}
  const bilan=L=>({livres:L.length,mots:L.reduce((a,x)=>a+x.mots,0)}),dit=b=>plural(b.livres,'livre')+', '+plural(b.mots,'mot');

  /* ================== ANCIEN SITE : envoyer ================== */
  function bandeau(){if(!surAncien())return'';return`<div class="banner dem">${ic('out','i s')}<span class="grow"><b>Le site déménage.</b> Emmène tes livres à la nouvelle adresse : c’est automatique, et rien n’est effacé ici.</span><button class="btn sm dark" id="demGo">Déménager mes livres</button></div>`}
  function branche(){const b=$('#demGo');if(b)b.onclick=demenage}
  async function demenage(){let L;try{L=await livres()}catch(e){return repli('Les livres n’ont pas pu être lus ('+(e.message||e)+').')}
    const env=bilan(L),w=window.open(N.nouveau+'#demenager','_blank');if(!w)return repli('Le navigateur a bloqué l’ouverture du nouveau site.');
    let fini=false,recu=[],parti=false;const m=modal(`<h2>Déménagement en cours</h2><p id="demT">Le nouveau site s’ouvre dans une autre fenêtre. S’il te demande de te connecter, fais-le : l’envoi commencera juste après.</p><div class="bar" style="height:8px"><i id="demB" style="width:4%"></i></div><p class="small muted" id="demS">À envoyer : ${dit(env)}.</p><div class="acts"><button class="btn" id="demR">Ça ne marche pas</button><button class="btn" data-close>Fermer</button></div>`,{onClose:()=>{fini=true;removeEventListener('message',ecoute);clearTimeout(T)}});
    $('#demR',m.el).onclick=()=>{m.close();repli('')};
    const T=setTimeout(()=>{if(!parti&&!fini){m.close();repli('Le nouveau site n’a pas répondu.')}},180000);
    const envoie=i=>{if(i>=L.length){Promise.all([kvGet('tourDone').catch(()=>null),kvGet('dbxkey').catch(()=>null)]).then(([tourDone,dbxkey])=>w.postMessage({t:'dem-fin',reglages:{tourDone,dbxkey}},ON));return}w.postMessage({t:'dem-livre',i,n:L.length,livre:{project:L[i].project,assets:L[i].assets}},ON)};
    async function ecoute(e){if(e.origin!==ON||e.source!==w||fini)return;const d=e.data||{};                       // seulement le nouveau site, et seulement la fenêtre ouverte ici
      if(d.t==='dem-pret'&&!parti){parti=true;$('#demT',m.el).textContent='Envoi des livres…';envoie(0)}
      else if(d.t==='dem-recu'){recu[d.i]=d;$('#demB',m.el).style.width=Math.round((d.i+1)/L.length*100)+'%';$('#demS',m.el).textContent=`Livre ${d.i+1} sur ${L.length} : « ${d.titre} »`;envoie(d.i+1)}
      else if(d.t==='dem-refus'){m.close();repli(d.msg||'Le nouveau site a refusé le transfert.')}
      else if(d.t==='dem-bilan'){d.livres=+d.livres||0;d.mots=+d.mots||0;d.copies=+d.copies||0;fini=true;clearTimeout(T);removeEventListener('message',ecoute);const ok=d.livres===env.livres&&d.mots===env.mots&&recu.filter(Boolean).length===L.length&&recu.every((r,i)=>r.mots===L[i].mots);
        if(ok){await kvSet('demenage',{t:Date.now(),...env});m.el.innerHTML=`<h2>Tes livres sont arrivés</h2><p>Envoyés d’ici : <b>${dit(env)}</b>.<br>Reçus là-bas : <b id="demOK">${dit(d)}</b>.</p><p class="small muted">Tout concorde. Rien n’a été effacé sur ce site : tu peux continuer sur le nouveau, dans l’autre fenêtre.${d.copies?' '+plural(d.copies,'livre')+' existai'+(d.copies>1?'en':'')+'t déjà là-bas sous une autre version : la tienne a été ajoutée à côté, avec « (déménagé) » dans le titre.':''}</p><div class="acts"><button class="btn dark" data-f>Terminé</button></div>`;$('[data-f]',m.el).onclick=m.close}
        else{m.close();repli(`Les comptes ne concordent pas (envoyés : ${dit(env)} ; reçus : ${dit(d)}).`)}}}
    addEventListener('message',ecoute)}
  /* repli : un fichier à ouvrir à la main sur le nouveau site */
  function repli(pourquoi){const m=modal(`<h2>Déménager avec un fichier</h2><p>${pourquoi?esc(pourquoi)+' ':''}Pas d’inquiétude : tes livres sont toujours ici. Voici l’autre façon de les emmener.</p><ol style="line-height:1.7;padding-left:20px"><li>Télécharge une sauvegarde complète (tous tes livres, avec leurs images).</li><li>Ouvre le nouveau site : <b>${esc(N.nouveau.replace(/^https:\/\/|\/$/g,''))}</b></li><li>Là-bas : « Ouvrir une sauvegarde », et choisis le fichier téléchargé.</li></ol><div class="acts"><button class="btn" data-close>Fermer</button><button class="btn dark" id="demDl">${ic('save','i s')}Télécharger une sauvegarde complète</button></div>`);
    $('#demDl',m.el).onclick=async()=>{const n=await sauvegardeComplete();toast(plural(n,'livre')+' dans le fichier téléchargé.')}}

  /* ================== NOUVEAU SITE : recevoir ================== */
  /* ouvert par l'ancien site avec #demenager : on prévient qu'on est prêt, puis on range ce qui arrive */
  function attend(){if(location.hash!=='#demenager'||!window.opener)return false;
    const v=document.createElement('div');v.className='welcome';v.id='demV';v.style.cssText='display:grid;place-items:center;grid-template-columns:1fr;z-index:200';v.innerHTML=`<div style="max-width:520px;padding:32px;text-align:center"><h1 style="font-size:30px">Déménagement</h1><p id="demM">${surNouveau()?'Réception de tes livres…':'Le déménagement n’est pas encore ouvert sur ce site.'}</p><div class="bar" style="height:8px;margin:18px 0"><i id="demP" style="width:3%"></i></div><div id="demF"></div></div>`;document.body.appendChild(v);
    if(!surNouveau()){try{window.opener.postMessage({t:'dem-refus',msg:'Le déménagement n’est pas encore ouvert sur le nouveau site.'},OA)}catch(e){}return true}
    const R=[];let abrite=false,file=Promise.resolve();const signe=setInterval(()=>{try{window.opener.postMessage({t:'dem-pret'},OA)}catch(e){}},700);window.opener.postMessage({t:'dem-pret'},OA);
    addEventListener('message',e=>{if(e.origin!==OA||e.source!==window.opener)return;const d=e.data||{};                 // seulement l'ancien site, et seulement la fenêtre qui nous a ouverts
      file=file.then(async()=>{
        if(d.t==='dem-livre'&&d.livre&&d.livre.project&&Array.isArray(d.livre.project.chapters)){clearInterval(signe);if(!abrite){abrite=true;await abri()}const r=await range(d.livre);R[d.i]=r;$('#demM').textContent=`Livre ${d.i+1} sur ${d.n} : « ${r.titre} »`;$('#demP').style.width=Math.round((d.i+1)/d.n*100)+'%';e.source.postMessage({t:'dem-recu',i:d.i,titre:r.titre,mots:r.mots,etat:r.etat},OA)}
        else if(d.t==='dem-fin'){const g=d.reglages||{};if(g.tourDone&&!(await kvGet('tourDone').catch(()=>null)))await kvSet('tourDone',1);if(typeof g.dbxkey==='string'&&g.dbxkey&&!(await kvGet('dbxkey').catch(()=>null)))await kvSet('dbxkey',g.dbxkey.slice(0,64));const l=R.filter(Boolean),b={livres:l.length,mots:l.reduce((a,x)=>a+x.mots,0),copies:l.filter(x=>x.etat==='copie').length};e.source.postMessage({t:'dem-bilan',...b},OA);
          $('#demM').innerHTML=`<b id="demOK">${dit(b)}</b> reçus et enregistrés ici.${b.copies?'<br>'+plural(b.copies,'livre')+' existai'+(b.copies>1?'en':'')+'t déjà sous une autre version : la version reçue est rangée à côté, avec « (déménagé) » dans le titre.':''}`;$('#demP').style.width='100%';
          $('#demF').innerHTML='<button class="btn pri" id="demO">Ouvrir mes livres</button>';$('#demO').onclick=async()=>{const d0=l.slice().sort((a,b2)=>b2.mots-a.mots)[0];if(d0)await kvSet('last',d0.id);history.replaceState(null,'',location.pathname);location.reload()}}
      }).catch(err=>{console.error('déménagement',err);try{e.source.postMessage({t:'dem-refus',msg:'Le nouveau site n’a pas pu enregistrer un livre ('+(err.message||err)+').'},OA)}catch(_){}})});
    return true}
  return{bandeau,branche,attend,demenage,repli,livres,range,recoitTout,sauvegardeComplete,surAncien,surNouveau,motsDe}})();
