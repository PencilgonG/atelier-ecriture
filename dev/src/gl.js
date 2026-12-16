/* ================== CATÉGORIES DE REMARQUES (boutons de Relecture, infobulle, barre de relecture) ================== */
const CATS={homophones:['Homophones','Deux mots se prononcent pareil mais ne s’écrivent pas pareil : a/à, ou/où, ces/ses…'],
 accords:['Accords','Le verbe s’accorde avec son sujet ; l’adjectif et le déterminant, avec le nom.'],
 participes:['Participes passés','Avec « être », accord avec le sujet. Avec « avoir », seulement avec le complément placé avant.'],
 conjugaison:['Conjugaison et temps','La forme du verbe ne convient pas ici : infinitif, participe, mode ou temps du récit.'],
 orthographe:['Orthographe','Le mot n’existe pas sous cette forme, ou il manque un accent.'],
 negation:['Négation','Dans le récit, la négation est complète : ne… pas, ne… jamais.'],
 impropriete:['Mot impropre','Le mot ou la tournure ne veut pas dire cela, ou ne se construit pas ainsi.'],
 majuscules:['Majuscules','Majuscule manquante ou en trop.'],
 trait:['Traits d’union','Le mot composé ou l’inversion prend un trait d’union, ou n’en prend pas.'],
 typographie:['Typographie','Espaces, guillemets et ponctuation à la française.'],
 variante:['Orthographe ancienne ou variante','Cette graphie a existé ou reste admise ; la forme moderne est proposée à côté. Ce n’est pas forcément une faute.']};
/* graphies anciennes ou variantes admises : rangées à part, elles ne comptent pas comme des fautes */
const VARIANTE=i=>{const r=i.rule||'';return/anciennes_graphies|maj_(?:Moyen|État|Église|minist|Assembl|Voie|Dieu|accents|gentil|jours)|tu_lorsque|eleu_(?:quelque|presque)|num_grand_nombre/.test(r)||/tu_(?:mots_grammaticaux|locutions|pas_de_trait)/.test(r)&&/(?:^|-)(?:delà|dehors|dedans|devant|derrière|fait|coup)$|^(?:tout à|à peu|peu à|vis-à|là-|au-delà|par-derr)/i.test((i.fix||[])[0]||'')||/conf_à_a|a_accent|a\|à/.test(r)&&/^À$/.test((i.fix||[])[0]||'')};
const CATFINE={'homophones':'homophones','accord sujet-verbe':'accords','adjectif':'accords','participe passé':'participes','pronominaux':'participes','conjugaison':'conjugaison','concordance des temps':'conjugaison','orthographe':'orthographe','accents':'orthographe','négation':'negation','impropriété':'impropriete','majuscules':'majuscules',"trait d'union":'trait','typographie':'typographie','variante':'variante'};
/* catégorie précise : donnée par les règles maison, déduite du nom de la règle ou du message pour les autres */
function catFine(i){
  if(i.t==='gram'&&VARIANTE(i))return'variante';if(i.cat)return i.cat;if(i.t==='spell')return'orthographe';if(i.t==='cli')return'impropriété';
  if(i.t==='typo')return/majuscule/i.test(i.msg)&&!/minuscule/i.test(i.msg)||/Minuscule après/.test(i.msg)?'majuscules':/ligature/i.test(i.msg)?'accents':'typographie';
  const r=i.rule||'',m=i.msg||'';
  if(i.t==='err')return/Conjugaison|participe|infinitif/i.test(m)?'conjugaison':/Élision|Orthographe/.test(m)?'orthographe':/«/.test(m)?'homophones':'orthographe';
  if(/_conj_|^Conjugaison erronée/.test(r+m))return'accord sujet-verbe';if(/ppas/.test(r))return'participe passé';if(/_conf_/.test(r))return'homophones';
  if(/^tu_|_tu_|union/.test(r)||/traits? d.union/.test(m))return"trait d'union";if(/maj/.test(r)||/majuscule/i.test(m))return'majuscules';
  if(/_gn_/.test(r))return'adjectif';if(/vmode/.test(r))return'concordance des temps';if(/infi_|imp_/.test(r))return'conjugaison';if(/neg_|négation/.test(r+m))return'négation';
  if(/pleo|_bs_|_loc_|tournure|locution/i.test(r+m))return'impropriété';if(/typo|virg|esp|num|guill/i.test(r))return'typographie';return'orthographe'}
const catOf=i=>CATFINE[catFine(i)]||'orthographe';
const catVisible=i=>['gram','spell','err'].includes(i.t);
const catTag=i=>i.t==='doute'?'<span class="tag">À vérifier</span>':catVisible(i)?`<span class="tag">${CATS[catOf(i)][0]}</span>`:'';
/* courte explication : celle de la règle, complétée par celle de la catégorie quand elle ne dit presque rien */
const explique=i=>i.t==='spell'?'Mot absent du dictionnaire : faute de frappe, nom propre ou mot rare.':catVisible(i)&&(i.msg||'').length<45?i.msg.replace(/([^.!?])$/,'$1.')+' '+CATS[catOf(i)][1]:i.msg;

/* ================== CORRECTEUR GRAMMALECTE (orthographe + grammaire) ================== */
const GL=(()=>{
  let w=null,state='off',seq=0;const cb=new Map(),cache=new Map();
  const avail=()=>/^https?:$/.test(location.protocol)&&typeof Worker!=='undefined';
  const on=()=>avail()&&P&&P.settings.gl!==false;
  function start(){if(w||!avail())return;try{w=new Worker('gl-worker.js');state='loading';w.onmessage=e=>{const f=cb.get(e.data.id);cb.delete(e.data.id);if(e.data.err){state='error';console.warn('Grammalecte',e.data.err);f&&f.rej(new Error(e.data.err))}else{state='ready';f&&f.res(e.data.r)}window.onGLState&&onGLState()};w.onerror=e=>{state='error';console.warn(e);window.onGLState&&onGLState()}}catch(e){state='error'}}
  const call=(m,data)=>new Promise((res,rej)=>{start();if(!w)return rej(new Error('indisponible'));const id=++seq;cb.set(id,{res,rej});w.postMessage({id,m,...data})});
  /* vérifie une liste de paragraphes (avec cache par paragraphe) */
  async function check(paras,progress){
    paras.forEach((t,k)=>{if(k<400&&t&&cache.has(t)&&cache.size>6000){const v=cache.get(t);cache.delete(t);cache.set(t,v)}}); // les paragraphes relus récemment restent en mémoire
    const todo=[...new Set(paras.filter(t=>t&&t.trim()&&!cache.has(t)))];
    for(let i=0;i<todo.length;i+=40){const part=todo.slice(i,i+40);const r=await call('check',{paras:part});part.forEach((t,j)=>cache.set(t,r[j]));progress&&progress(Math.min(1,(i+40)/todo.length))}
    const res=paras.map(t=>cache.get(t)||{g:[],sp:[]}); // avant d'alléger le cache : sinon un très long livre perdrait les remarques de son début
    if(cache.size>8000){let n=cache.size-6000;for(const k of cache.keys()){cache.delete(k);if(!--n)break}}
    approfondit(paras);return res;
  }
  /* ---------- petit modèle neuronal : ordinateur seulement, en arrière-plan ----------
     Le résultat des règles s'affiche tout de suite ; le modèle relit ensuite les paragraphes qu'il n'a pas encore vus, le plus récent d'abord. */
  const ordinateur=()=>!/iPhone|iPad|iPod|Android|Mobile/i.test(navigator.userAgent)&&!(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)&&(navigator.hardwareConcurrency||4)>=4&&typeof DecompressionStream!=='undefined';
  let nr=null,nrEtat='off',nrSeq=0,nrT=null,tourne=false;const ncb=new Map(),attente=new Map();
  const demande=paras=>new Promise((res,rej)=>{if(!nr){nr=new Worker('neurone.js');nrEtat='loading';nr.onmessage=e=>{const f=ncb.get(e.data.id);ncb.delete(e.data.id);if(e.data.err)f&&f.rej(new Error(e.data.err));else{nrEtat='ready';f&&f.res(e.data.r)}};nr.onerror=e=>{ncb.forEach(f=>f.rej(new Error(e.message||'modèle neuronal')));ncb.clear()}}const id=++nrSeq;ncb.set(id,{res,rej});nr.postMessage({id,paras})});
  function approfondit(paras){if(nrEtat==='error'||typeof navigator==='undefined'||!navigator.userAgent||!ordinateur())return;let n=0;for(const t of paras){const r=t&&cache.get(t);if(r&&!r.nr){attente.delete(t);attente.set(t,1);n++}}if(n&&!tourne){clearTimeout(nrT);nrT=setTimeout(fond,nrEtat==='off'?2500:120)}}
  async function fond(){if(tourne)return;tourne=true;try{
    while(attente.size&&on()){const part=[...attente.keys()].slice(-8);part.forEach(t=>attente.delete(t));const l=part.filter(t=>cache.has(t)&&!cache.get(t).nr);if(!l.length)continue;
      const avis=await demande(l),res=l.map(t=>cache.get(t)).map(r=>r||{g:[],sp:[]}),r=await call('neurone',{paras:l,res,avis}),change=[];
      l.forEach((t,k)=>{const a=res[k].g,b=r[k].g;cache.set(t,{...r[k],nr:true});if(a.length!==b.length||a.some((x,i)=>!!x.doute!==!!b[i].doute||x.s!==b[i].s||(x.sug||[])[0]!==(b[i].sug||[])[0]))change.push(t)});
      if(change.length&&window.onNeurone)onNeurone(change,attente.size);await new Promise(r=>setTimeout(r,0))}
    if(window.onNeurone)onNeurone([],0)}
    catch(e){nrEtat='error';attente.clear();console.warn('Modèle neuronal indisponible, les règles continuent seules :',e.message||e)}
    finally{tourne=false}}
  const suggest=(word,texte,pos)=>call('suggest',{w:word,avant:texte?texte.slice(Math.max(0,pos-60),pos):''}).catch(()=>[]);
  /* suggestions pour une remarque surlignée : le début de la phrase aide à choisir la nature du mot */
  const suggestAt=h=>{const n=h.r.startContainer,av=n.nodeType===3?n.data.slice(0,h.r.startOffset):'';return suggest(h.i.w,av,av.length)};
  const lemma=word=>call('lemma',{w:word}).catch(()=>[]);
  const morph=words=>call('morph',{words}).catch(()=>[]);
  /* mots connus du livre : personnages, surnoms, univers, dictionnaire personnel, mots ignorés */
  function lexicon(){const s=new Set();const add=x=>String(x||'').split(/[\s,;'’\-]+/).forEach(v=>{v=v.trim().toLowerCase();if(v)s.add(v)});
    P.characters.forEach(c=>{add(c.name);add(c.aliases)});P.world.forEach(x=>add(x.name));(P.dict||[]).forEach(add);add(P.settings.ignore);return s}
  /* convertit les résultats en remarques au format de l'analyse */
  function toIssues(unitId,paras,res,lex){const out=[];res.forEach((r,p)=>{const t=paras[p]||'';
    r.g.forEach(g=>{const i={u:unitId,p,s:g.s,e:g.e,t:g.doute?'doute':'gram',msg:g.msg.replace(/[“”]/g,m=>m==='“'?'« ':' »'),sug:g.sug.length?'→ '+g.sug.join(' · '):'',fix:g.sug,rule:g.rule,cat:g.cat};if(P.settings.oral&&catOf(i)==='negation')return;out.push(i)});
    r.sp.forEach(k=>{if(lex.has(k.w.toLowerCase()))return;out.push({u:unitId,p,s:k.s,e:k.e,t:'spell',msg:'Mot inconnu du dictionnaire : « '+k.w+' »',sug:'Clique le mot pour voir les suggestions, ou ajoute-le à ton dictionnaire',w:k.w})})});return out}
  /* fusionne avec une analyse existante (les règles maison doublonnées sont retirées) */
  function merge(R,issues){if(!issues.length)return R;const key=i=>i.u+'|'+i.p;const by=new Map();issues.forEach(i=>{const k=key(i);(by.get(k)||by.set(k,[]).get(k)).push(i)});
    R.issues=R.issues.filter(i=>{if(i.t!=='err'&&!(i.t==='cli'&&/tournure fautive/.test(i.msg))&&!(i.t==='typo'&&/doublé/.test(i.msg)))return true;const l=by.get(key(i));return!l||!l.some(g=>g.s<i.e&&i.s<g.e)});
    R.issues.push(...issues);['gram','spell','err','doute'].forEach(t=>R.cats[t]=R.issues.filter(i=>i.t===t&&!i.minor).length);
    const k=1000/Math.max(1,R.words);R.score.parts.err=100-clamp(((R.cats.err||0)+(R.cats.gram||0)+(R.cats.spell||0)*.5)*k*30,0,100);const v=Object.values(R.score.parts);R.score.total=Math.round(v.reduce((a,b)=>a+b,0)/v.length);return R}
  return{avail,on,start,check,suggest,suggestAt,lemma,morph,lexicon,toIssues,merge,get state(){return state},get neurone(){return{etat:nrEtat,reste:attente.size,tourne}}};
})();
/* menu de correction au clic sur un mot surligné */
async function issueMenu(x,y,hit){
  const it=hit.i;const items=[];let sug=it.fix||[];
  if(it.t==='spell')sug=await GL.suggestAt(hit)
  sug.slice(0,6).forEach(v=>items.push({label:v.trim()?'Remplacer par « '+v.trim()+' »':'Corriger l’espace',icon:'check',fn:()=>applyFix(hit,v)}));
  if(it.t==='spell')items.push({label:'Ajouter « '+it.w+' » à mon dictionnaire',icon:'plus',fn:()=>{P.dict=P.dict||[];if(!P.dict.includes(it.w))P.dict.push(it.w);touch();runHL();toast('Ajouté au dictionnaire du livre.')}});
  if(['rep','weak','adv','adj'].includes(it.t)&&SYN.avail())items.push({label:'Voir des synonymes',icon:'spark',fn:()=>synonymsMenu(x,y,hit.r)});
  items.push({label:'Ignorer cette remarque',icon:'x',fn:()=>{const s=curS();s.ign.push(hit.key);touch();runHL()}});
  menu(x,y,[{label:it.msg.length>70?it.msg.slice(0,68)+'…':it.msg,icon:'scan',fn:()=>{}},'-',...items]);
}
function applyFix(hit,v){const ed=$('#ed');if(!ed||!hit.r)return;const sel=getSelection();sel.removeAllRanges();sel.addRange(hit.r);v?document.execCommand('insertText',false,v):document.execCommand('delete');onEdInput();toast('Corrigé.',null,null,1200)}

/* ================== SYNONYMES (thésaurus libre de Grammalecte / LibreOffice, LGPL) ================== */
const SYN=(()=>{let data=null,loading=null;
  const avail=()=>/^https?:$/.test(location.protocol);
  const load=()=>loading||(loading=fetch('data/synonymes.json').then(r=>{if(!r.ok)throw new Error('dictionnaire indisponible');return r.json()}).then(d=>data=d).catch(e=>{loading=null;throw e}));
  async function lookup(word){await load();const w=word.toLowerCase().replace(/’/g,"'");if(data[w])return{lemma:w,groups:data[w]};
    if(GL.avail()){for(const l of await GL.lemma(word.toLowerCase()))if(data[l])return{lemma:l,groups:data[l]}}
    const alt=w.replace(/(es|s|x|e)$/,'');if(data[alt])return{lemma:alt,groups:data[alt]};return{lemma:w,groups:[]}}
  return{avail,lookup}})();
const POS={Ver:'verbe',Nom:'nom',Adj:'adjectif',Adv:'adverbe',Pré:'préposition',Pre:'préposition','?':'synonymes',Lib:'synonymes',Pro:'pronom',Con:'conjonction',Int:'interjection'};
function wordRangeAt(x,y){let node,off;if(document.caretPositionFromPoint){const p=document.caretPositionFromPoint(x,y);if(!p)return null;node=p.offsetNode;off=p.offset}else if(document.caretRangeFromPoint){const r=document.caretRangeFromPoint(x,y);if(!r)return null;node=r.startContainer;off=r.startOffset}else return null;
  if(!node||node.nodeType!==3)return null;const t=node.data;let a=off,b=off;const L=/[\p{L}\p{N}’'-]/u;while(a>0&&L.test(t[a-1]))a--;while(b<t.length&&L.test(t[b]))b++;while(a<b&&/['’-]/.test(t[a]))a++;while(b>a&&/['’-]/.test(t[b-1]))b--;
  const m=t.slice(a,b).match(/^(?:[a-zA-ZÀ-ÿ]{1,2}['’])?(.+)$/);if(!m||!m[1])return null;a+=t.slice(a,b).length-m[1].length;if(b-a<2)return null;const r=document.createRange();r.setStart(node,a);r.setEnd(node,b);return r}
function caretWordRange(){const s=getSelection();if(!s.rangeCount)return null;if(!s.isCollapsed){const r=s.getRangeAt(0);return r.toString().trim().length>1&&!/\s/.test(r.toString().trim())?r:null}const r0=s.getRangeAt(0);const b=r0.getBoundingClientRect();return b.width||b.height?wordRangeAt(b.left+1,b.top+b.height/2):null}
/* natures d'un mot d'après les étiquettes de Grammalecte (« >chaud/:N:A:m:s/* » → Nom, Adj) */
function naturesOf(tags,asSyn){const out=new Set();(tags||[]).forEach(t=>{const m=t.slice(t.indexOf('/')+1);
  if(/:A\b/.test(m))out.add('Adj');if(/:N\b/.test(m))out.add('Nom');if(/:[WG]\b/.test(m))out.add('Adv');
  if(/:V/.test(m)&&(!asSyn||/:Y\b/.test(m)))out.add('Ver')});return out}
/* Le dictionnaire mélange parfois plusieurs natures sous une seule étiquette (« chaud » : adverbe).
   On range donc chaque synonyme selon sa vraie nature, puis on place en tête celle du mot cliqué.
   Sans réponse de Grammalecte, les groupes restent tels quels. */
async function sortByNature(word,res){
  const groups=res.groups.map(g=>[g[0][0].toUpperCase()+g[0].slice(1),g[1]]);if(!GL.avail()||!groups.length)return groups;
  const words=[...new Set([word.toLowerCase(),res.lemma,...groups.flatMap(g=>g[1])])];
  const tags=await Promise.race([GL.morph(words),new Promise(r=>setTimeout(r,4000,[]))]);if(!tags||!tags.length)return groups;
  const T=new Map(words.map((w,i)=>[w,tags[i]]));const own=naturesOf(T.get(res.lemma)),clicked=naturesOf(T.get(word.toLowerCase()));
  const out=[];
  for(const [label,syns] of groups){
    /* chaque groupe d'origine reste à part : ce sont des sens différents (maison : bâtiment, famille) */
    const by=new Map();out.push(by);const put=(k,v)=>{const l=by.get(k)||by.set(k,[]).get(k);if(!l.includes(v))l.push(v)};
    if(!/^(Nom|Adj|Adv|Ver|\?|Lib)$/.test(label)||!own.size){syns.forEach(v=>put(label,v));continue}
    const cand=syns.map(v=>[...naturesOf(T.get(v),true)].filter(n=>own.has(n)));
    /* un synonyme ambigu ou inconnu suit son voisin : les sens se suivent dans le dictionnaire */
    const first=cand.find(c=>c.length===1);let prev=own.has(label)?label:first?first[0]:label;
    if(first&&!cand.some(c=>c.includes(prev)))prev=first[0];
    syns.forEach((v,i)=>{const c=cand[i];if(c.length&&!c.includes(prev))prev=c[0];put(prev,v)})}
  /* forme accordée ou conjuguée : ordre des natures du mot cliqué (« chaude » : adjectif puis nom ; « portes » : nom puis adjectif) */
  const flex=res.lemma!==word.toLowerCase(),order=[...clicked];
  const rank=k=>!clicked.size?0:!clicked.has(k)?10:flex?order.indexOf(k):0;
  return out.flatMap(m=>[...m]).sort((a,b)=>rank(a[0])-rank(b[0]))}
async function synonymsMenu(x,y,range){
  if(!SYN.avail())return toast('Le dictionnaire des synonymes est disponible dans la version installée de l’atelier.');
  if(!range)return toast('Place le curseur sur un mot.');const word=range.toString();let res;
  try{res=await SYN.lookup(word)}catch(e){return toast('Dictionnaire des synonymes indisponible : vérifie la connexion lors de la première utilisation.')}
  res.groups=res.groups.filter(g=>!/^(d[ée]t|pro|pr[ée]p|conj|art)/i.test(g[0]));
  res.groups=await sortByNature(word,res);
  if(!res.groups.length||word.length<3)return toast('Aucun synonyme utile pour « '+word+' ».');
  const cap=v=>/^\p{Lu}/u.test(word)?v[0].toUpperCase()+v.slice(1):v;
  const items=[];res.groups.slice(0,4).forEach((g,gi)=>{if(gi)items.push('-');items.push({label:(POS[g[0]]||g[0])+(res.lemma!==word.toLowerCase()?' · « '+res.lemma+' »':''),icon:'book',fn:()=>{}});g[1].slice(0,8).forEach(v=>items.push({label:cap(v),icon:'',fn:()=>{const sel=getSelection();sel.removeAllRanges();sel.addRange(range);document.execCommand('insertText',false,cap(v));onEdInput()}}))});
  menu(x,y,items);if(res.lemma!==word.toLowerCase())toast('Synonymes de la forme de base « '+res.lemma+' » : pense à accorder ou conjuguer.',null,null,3500)}
