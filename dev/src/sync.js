/* ============ Synchronisation entre appareils (Dropbox) ============
   Le livre est envoyé dans le dossier d'application Dropbox « Applications/Atelier écriture ».
   Connexion OAuth PKCE : aucun secret, aucun serveur ; le jeton reste dans ce navigateur.
   Fusion scène par scène : si les deux appareils ont modifié la même scène, la plus récente gagne
   et l'autre version est conservée dans l'historique des versions de la scène. Rien n'est jamais perdu. */
const DBX_KEY_DEFAULT='';
const SYNC=(()=>{
  let busy=false,again=false,_t=0,_poll=0,state='off',lastErr='';
  const enc=o=>JSON.stringify(o).replace(/[\u007f-￿]/g,c=>'\\u'+c.charCodeAt(0).toString(16).padStart(4,'0'));
  const b64u=buf=>btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
  const redirect=()=>location.origin+location.pathname;
  const csig=s=>fnv(s.html||'');
  const metaHash=p=>{const o=stripScenes(p);delete o.updatedAt;delete o.stats;o.chapters.forEach(c=>c.scenes.forEach(s=>delete s.t));return fnv(JSON.stringify(o))};
  async function cfg(){return await kvGet('dbx').catch(()=>null)}
  async function appKey(){const c=await cfg();return(c&&c.key)||(await kvGet('dbxkey').catch(()=>null))||DBX_KEY_DEFAULT}
  const avail=()=>/^https?:$/.test(location.protocol)&&!!window.crypto?.subtle;
  function set(st,msg){state=st;if(msg)lastErr=msg;const el=$('#syncst');if(el){el.className='syncst '+st;el.title={ok:'Synchronisé avec Dropbox',run:'Synchronisation…',err:'Synchronisation en échec : '+lastErr,off:''}[st]||'';el.hidden=st==='off'}}
  async function connect(){const key=await appKey();if(!key){toast('Il manque la clé d’application Dropbox (voir Réglages).');return}
    const v=b64u(crypto.getRandomValues(new Uint8Array(48)));const ch=b64u(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(v)));const stt=b64u(crypto.getRandomValues(new Uint8Array(12)));
    localStorage.setItem('dbx-pkce',JSON.stringify({v,s:stt,key,view:VIEW}));
    location.href='https://www.dropbox.com/oauth2/authorize?'+new URLSearchParams({client_id:key,response_type:'code',code_challenge:ch,code_challenge_method:'S256',token_access_type:'offline',redirect_uri:redirect(),state:stt})}
  async function handleRedirect(){const q=new URLSearchParams(location.search);if(!q.has('code')&&!q.has('error'))return;
    let pk=null;try{pk=JSON.parse(localStorage.getItem('dbx-pkce')||'null')}catch(_){}localStorage.removeItem('dbx-pkce');
    history.replaceState(null,'',redirect()+location.hash);
    if(q.has('error')){setTimeout(()=>toast('Connexion à Dropbox annulée.'),800);return}
    if(!pk||pk.s!==q.get('state')){setTimeout(()=>toast('Connexion à Dropbox refusée (lien expiré). Réessaie.'),800);return}
    try{const r=await fetch('https://api.dropboxapi.com/oauth2/token',{method:'POST',body:new URLSearchParams({code:q.get('code'),grant_type:'authorization_code',code_verifier:pk.v,client_id:pk.key,redirect_uri:redirect()})});
      const j=await r.json();if(!r.ok)throw new Error(j.error_description||j.error||r.status);
      const c={key:pk.key,refresh:j.refresh_token,access:j.access_token,exp:Date.now()+(j.expires_in||14400)*1000};await kvSet('dbx',c);
      try{const a=await api('users/get_current_account',null);c.account=a.name?.display_name||a.email||'';await kvSet('dbx',c)}catch(_){}
      SYNC._justLinked=true;setTimeout(()=>toast('Dropbox est connecté'+(c.account?' ('+c.account+')':'')+'. La synchronisation est active.'),900)}
    catch(e){setTimeout(()=>toast('Connexion à Dropbox impossible : '+e.message),800)}}
  async function token(force){const c=await cfg();if(!c)throw new Error('non connecté');if(!force&&c.access&&c.exp-60000>Date.now())return c.access;
    const r=await fetch('https://api.dropboxapi.com/oauth2/token',{method:'POST',body:new URLSearchParams({grant_type:'refresh_token',refresh_token:c.refresh,client_id:c.key})});
    const j=await r.json().catch(()=>({}));if(!r.ok){if(r.status===400||r.status===401){await kvDel('dbx');set('off');throw new Error('accès Dropbox révoqué, reconnecte-toi')}throw new Error(j.error_description||'jeton '+r.status)}
    c.access=j.access_token;c.exp=Date.now()+(j.expires_in||14400)*1000;await kvSet('dbx',c);return c.access}
  async function call(url,init,retry=true){const t=await token();init.headers={...(init.headers||{}),Authorization:'Bearer '+t};const r=await fetch(url,init);
    if(r.status===401&&retry){await token(true);return call(url,init,false)}
    if(r.status===429||r.status>=500){if(retry){await new Promise(z=>setTimeout(z,2500));return call(url,init,false)}}return r}
  async function api(ep,body){const r=await call('https://api.dropboxapi.com/2/'+ep,{method:'POST',headers:body===null?{}:{'Content-Type':'application/json'},body:body===null?undefined:JSON.stringify(body)});const j=await r.json().catch(()=>({}));if(!r.ok){const e=new Error(j.error_summary||('Dropbox '+r.status));e.status=r.status;e.sum=j.error_summary||'';throw e}return j}
  async function down(path){const r=await call('https://content.dropboxapi.com/2/files/download',{method:'POST',headers:{'Dropbox-API-Arg':enc({path})}});
    if(r.status===409){const j=await r.json().catch(()=>({}));if(/not_found/.test(j.error_summary||''))return null;throw new Error(j.error_summary||'téléchargement')}
    if(!r.ok)throw new Error('téléchargement '+r.status);return{meta:JSON.parse(r.headers.get('dropbox-api-result')||'{}'),text:await r.text()}}
  async function up(path,data,rev){const r=await call('https://content.dropboxapi.com/2/files/upload',{method:'POST',headers:{'Content-Type':'application/octet-stream','Dropbox-API-Arg':enc({path,mode:rev?{'.tag':'update',update:rev}:(rev===null?{'.tag':'add'}:'overwrite'),autorename:false,mute:true})},body:data});
    const j=await r.json().catch(()=>({}));if(r.status===409){const e=new Error('conflit');e.conflict=true;throw e}if(!r.ok)throw new Error(j.error_summary||'envoi '+r.status);return j}
  const pathOf=pid=>'/'+pid+'.atelier.json';

  /* fusion de deux versions du même livre */
  function merge(L,R,base){
    const newerR=(R.updatedAt||0)>(L.updatedAt||0);const A=newerR?R:L,B=newerR?L:R;const out=JSON.parse(JSON.stringify(A,(k,v)=>k[0]==='_'?undefined:v));
    const bScenes=new Map();B.chapters.forEach(c=>c.scenes.forEach(s=>bScenes.set(s.id,{s,c})));const aIds=new Set();out.chapters.forEach(c=>c.scenes.forEach(s=>aIds.add(s.id)));
    const label=side=>side===L?'Version de cet appareil':'Version de l’autre appareil';let conflicts=0;
    out.chapters.forEach(c=>c.scenes.forEach(s=>{const o=bScenes.get(s.id);if(!o)return;const b=o.s;if(s.relu||b.relu)s.relu=[...new Set([...(s.relu||[]),...(b.relu||[])])];if(b.html===s.html){s.snapshots=uniSnap(s.snapshots,b.snapshots);return}
      const aCh=base[s.id]!==csig(s),bCh=base[s.id]!==csig(b);
      if(!aCh&&bCh){Object.assign(s,{html:b.html,t:b.t});s.snapshots=uniSnap(s.snapshots,b.snapshots);return}
      if(aCh&&!bCh){s.snapshots=uniSnap(s.snapshots,b.snapshots);return}
      conflicts++;const win=(b.t||0)>(s.t||0)?b:s,lose=win===b?s:b;const loseSide=lose===s?A:B;
      s.snapshots=uniSnap(s.snapshots,b.snapshots);if(win===b){s.html=b.html;s.t=b.t}
      s.snapshots.unshift({t:Date.now(),html:lose.html,label:label(loseSide)+' (modifiée en même temps)',w:sceneWords(lose)});if(s.snapshots.length>40)s.snapshots.length=40}));
    // scènes présentes seulement dans l'autre version
    B.chapters.forEach(bc=>bc.scenes.forEach(b=>{if(aIds.has(b.id))return;
      const wasKnown=b.id in base;if(wasKnown&&base[b.id]===csig(b))return; // supprimée ici, pas retouchée là-bas
      let ch=out.chapters.find(c=>c.id===bc.id);if(!ch){ch=JSON.parse(JSON.stringify({...bc,scenes:[]}));out.chapters.push(ch)}ch.scenes.push(JSON.parse(JSON.stringify(b)))}));
    // scène supprimée d'un côté et non retouchée de l'autre : la suppression l'emporte
    out.chapters.forEach(c=>{c.scenes=c.scenes.filter(s=>bScenes.has(s.id)||!(s.id in base)||base[s.id]!==csig(s))});
    // dictionnaire, ignorés : union
    out.dict=[...new Set([...(L.dict||[]),...(R.dict||[])])];
    out.updatedAt=Date.now();out._conf=conflicts;return out}
  function uniSnap(a=[],b=[]){const m=new Map();[...a,...b].forEach(v=>{const k=v.t+'/'+(v.html||'').length;if(!m.has(k))m.set(k,v)});return[...m.values()].sort((x,y)=>y.t-x.t).slice(0,40)}
  const sigsOf=p=>{const o={};p.chapters.forEach(c=>c.scenes.forEach(s=>o[s.id]=csig(s)));return o};
  const sameSigs=(a,b)=>{const ka=Object.keys(a),kb=Object.keys(b||{});return ka.length===kb.length&&ka.every(k=>a[k]===b[k])};

  async function pushAssets(pid,st){const list=await assetsOf(pid);st.up=st.up||[];const done=new Set(st.up);
    for(const a of list){if(done.has(a.id))continue;await up('/assets/'+a.id+'.json',JSON.stringify(a),undefined);st.up.push(a.id)}return list.map(a=>a.id)}
  async function pullAssets(pid,ids){const have=new Set((await assetsOf(pid)).map(a=>a.id));let n=0;
    for(const id of ids||[]){if(have.has(id))continue;const d=await down('/assets/'+id+'.json').catch(()=>null);if(!d)continue;const a=JSON.parse(d.text);a.pid=pid;await assetPut(a);ASSETS.set(a.id,a);n++}return n}
  async function index(upd){const cur=await down('/index.json').catch(()=>null);const idx=cur?JSON.parse(cur.text):{};if(!upd)return idx;Object.assign(idx,upd);await up('/index.json',JSON.stringify(idx),undefined);return idx}

  async function run(){if(!P||!(await cfg()))return;if(busy){again=true;return}busy=true;set('run');
    try{for(let attempt=0;attempt<3;attempt++){
      flushEd();clearTimeout(_saveT);await saveNow();clearTimeout(_t);const pid=P.id;const st=(await kvGet('sync:'+pid).catch(()=>null))||{};
      const rem=await down(pathOf(pid));let pushed=false;
      const localChanged=!st.rev||!sameSigs(sigsOf(P),st.sigs)||metaHash(P)!==st.meta;
      if(rem&&rem.meta.rev!==st.rev){const j=JSON.parse(rem.text);let R=migrate(j.project);
        let next;if(!localChanged)next=R;else next=merge(P,R,st.rev?st.sigs||{}:{});
        const conf=next._conf;delete next._conf;if(P.id!==pid)break;
        P=next;SIG.clear();await projPut(P);P.chapters.forEach(c=>c.scenes.forEach(s=>SIG.set(s.id,sceneSig(s))));
        const na=await pullAssets(pid,j.assetIds);if(na)ASSETS=new Map((await assetsOf(pid)).map(a=>[a.id,a]));
        if(!$('.ov'))go(VIEW);
        toast(conf?`Synchronisé : ${conf} scène${conf>1?'s':''} modifiée${conf>1?'s':''} sur les deux appareils. La version la plus récente est gardée, l’autre est dans « Versions ».`:'Le livre a été mis à jour depuis ton autre appareil.',null,null,conf?9000:3500);
        if(!localChanged){st.rev=rem.meta.rev;st.sigs=sigsOf(P);st.meta=metaHash(P);st.t=Date.now();await kvSet('sync:'+pid,st);break}}
      if(localChanged||!rem){const ids=await pushAssets(pid,st);const body=JSON.stringify({app:'atelier-ecriture',version:APPV,exportedAt:new Date().toISOString(),project:P,assetIds:ids},(k,v)=>k[0]==='_'?undefined:v);
        try{const r=await up(pathOf(pid),body,rem?rem.meta.rev:null);st.rev=r.rev;pushed=true}catch(e){if(e.conflict){continue}throw e}
        st.sigs=sigsOf(P);st.meta=metaHash(P);st.t=Date.now();await kvSet('sync:'+pid,st);
        index({[pid]:{title:P.title,words:totalWords(),t:Date.now(),author:P.author||''}}).catch(()=>{})}
      break}
      P&&(P.meta.lastSync=Date.now());set('ok');setSave('','Synchronisé')}
    catch(e){console.warn('sync',e);set('err',e.message);if(!navigator.onLine)set('err','hors ligne')}
    finally{busy=false;if(again){again=false;setTimeout(run,800)}}}
  function soon(){clearTimeout(_t);_t=setTimeout(run,8000)}
  async function start(){if(!(await cfg()))return set('off');set('ok');run();clearInterval(_poll);_poll=setInterval(()=>{if(!document.hidden)run()},180000)}
  async function remoteBooks(){const idx=await index();const local=new Set((await projAll()).map(p=>p.id));return Object.entries(idx).filter(([id])=>!local.has(id)).map(([id,v])=>({id,...v}))}
  async function fetchBook(pid){const d=await down(pathOf(pid));if(!d)throw new Error('introuvable sur Dropbox');const j=JSON.parse(d.text);const p=migrate(j.project);await projPut(p);await pullAssets(pid,j.assetIds);
    await kvSet('sync:'+pid,{rev:d.meta.rev,sigs:sigsOf(p),meta:metaHash(p),t:Date.now(),up:j.assetIds||[]});return p}
  async function disconnect(){const c=await cfg();try{if(c)await api('auth/token/revoke',null)}catch(_){}await kvDel('dbx');set('off');clearInterval(_poll)}
  document.addEventListener('visibilitychange',()=>{if(!document.hidden&&P)cfg().then(c=>c&&run())});
  window.addEventListener('online',()=>{if(P)cfg().then(c=>c&&run())});
  return{avail,connect,handleRedirect,run,soon,start,remoteBooks,fetchBook,disconnect,cfg,appKey,merge,status:()=>({state,lastErr}),_justLinked:false}
})();
