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
/* astuce propre à chaque paire d'homophones : un remplacement à essayer. Clé : les deux formes dans l'ordre alphabétique. */
const ASTUCES={};`a/à|« a » = verbe avoir (essaie « avait ») ; « à » = préposition.
ou/où|« ou » = « ou bien » ; « où » indique le lieu ou le moment.
est/et|« est » = verbe être (essaie « était ») ; « et » = « et puis ».
ces/ses|« ses » = les siens ; « ces » = ceux-là.
c'est/s'est|« c’est » = « cela est » ; « s’est » va avec un verbe (il s’est levé).
c'est/ses|« c’est » = « cela est » ; « ses » = les siens.
c'est/ces|« c’est » = « cela est » ; « ces » = ceux-là.
c'était/s'était|« c’était » = « cela était » ; « s’était » va avec un verbe (il s’était levé).
son/sont|« sont » = verbe être (essaie « étaient ») ; « son » = le sien.
on/ont|« ont » = verbe avoir (essaie « avaient ») ; « on » = « il », « quelqu’un ».
on/on n'|« on n’ » : essaie « il », la négation s’entend (« il n’est »).
ce/se|« se » va avec un verbe (il se lève) ; « ce » = « ceci », ou devant un nom (ce soir).
la/là|« là » = à cet endroit ; « la » accompagne un nom.
l'a/la|« l’a » = verbe avoir (essaie « l’avait ») ; « la » accompagne un nom.
l'a/là|« l’a » = verbe avoir (essaie « l’avait ») ; « là » = à cet endroit.
leur/leurs|« leur » devant un verbe = « lui », jamais de s ; devant un nom, il s’accorde.
peu/peut|« peut » = verbe pouvoir (essaie « pouvait ») ; « peu » = pas beaucoup.
peut/peux|« je peux », « tu peux », mais « il peut ».
pret/pres|« prêt » = préparé (on peut dire « prête ») ; « près » = proche.
tord/tort|« tort » = contraire de raison, dommage ; « tord » = verbe tordre (essaie « tordait »).
tords/tort|« tort » = contraire de raison, dommage ; « tords » = verbe tordre.
tords/torts|« torts » = dommages, erreurs ; « tords » = verbe tordre.
voir/voire|« voire » = « et même » ; « voir » = le verbe (regarder).
sans/s'en|« sans » marque l’absence ; « s’en » va avec un verbe (il s’en va).
c'en/sans|« sans » marque l’absence ; « c’en » = « cela en » (c’en est trop).
n'y/ni|« ni » = « et pas » ; « n’y » = « ne… y » devant un verbe.
d'en/dans|« dans » = à l’intérieur ; « d’en » = « de… en » (d’en haut).
ça/sa|« ça » = « cela » ; « sa » = la sienne.
quand/quant|« quand » = lorsque ; « quant » est toujours suivi de « à ».
qu'en/quand|« quand » = lorsque ; « qu’en » = « que… en ».
qu'elle/quelle|« qu’elle » : essaie « qu’il » ; « quelle » accompagne un nom.
qu'elle/quel|« qu’elle » : essaie « qu’il » ; « quel » accompagne un nom.
qu'elles/quelles|« qu’elles » : essaie « qu’ils » ; « quelles » accompagne un nom.
plus tôt/plutôt|« plus tôt » ≠ « plus tard » ; « plutôt » = de préférence.
du/dû|« dû » = participe de devoir ; « du » = « de le ».
sur/sûr|« sûr » = certain (on peut dire « sûre ») ; « sur » = dessus.
sure/sûre|« sûre » = certaine ; « sure » = acide.
mais/mes|« mais » = « pourtant » ; « mes » = les miens.
mais/mets|« mais » = « pourtant » ; « mets » = verbe mettre.
m'est/mes|« mes » = les miens ; « m’est » = « est à moi ».
ma/m'a|« m’a » = verbe avoir (essaie « m’avait ») ; « ma » = la mienne.
mon/m'ont|« m’ont » = verbe avoir (essaie « m’avaient ») ; « mon » = le mien.
ta/t'a|« t’a » = verbe avoir (essaie « t’avait ») ; « ta » = la tienne.
ton/t'ont|« t’ont » = verbe avoir ; « ton » = le tien.
censé/sensé|« censé » = supposé ; « sensé » = plein de bon sens.
fois/foi|« fois » = le nombre de fois ; « foi » = la croyance.
poing/point|« poing » = la main fermée ; « point » = le signe, ou « pas ».
conte/compte|« compte » = calcul ; « conte » = histoire.
chair/chère|« chair » = la peau, le corps ; « chère » = aimée, coûteuse.
tache/tâche|« tâche » = travail ; « tache » = salissure.
hauteur/auteur|« hauteur » = taille ; « auteur » = celui qui écrit.
encre/ancre|« encre » = pour écrire ; « ancre » = du bateau.
pause/pose|« pause » = arrêt ; « pose » = verbe poser, attitude.
davantage/d'avantage|« davantage » = plus ; « d’avantage » = de bénéfice.
fond/fonds|« fond » = le bas ; « fonds » = l’argent, le terrain.
parti/partie|« partie » = morceau, match ; « parti » = groupe politique, décision (prendre parti).
fut/fût|« fut » = passé simple ; « fût » = subjonctif (essaie « soit »).
eut/eût|« eut » = passé simple ; « eût » = subjonctif (essaie « aurait » ou « ait »).`.split('\n').forEach(l=>{const[p,x]=l.split('|');ASTUCES[p.split('/').map(cleH).sort().join('|')]=x});
function cleH(x){return String(x||'').toLowerCase().replace(/’/g,"'").replace(/^(?:prêt|prête|prêts|prêtes|pret)$/,'pret').replace(/^près$/,'pres').trim()}
const astuce=i=>i.txt&&i.fix&&i.fix[0]?ASTUCES[[cleH(i.txt),cleH(i.fix[0])].sort().join('|')]||'':'';
const CATFINE={'homophones':'homophones','accord sujet-verbe':'accords','adjectif':'accords','participe passé':'participes','pronominaux':'participes','conjugaison':'conjugaison','concordance des temps':'conjugaison','orthographe':'orthographe','accents':'orthographe','négation':'negation','impropriété':'impropriete','majuscules':'majuscules',"trait d'union":'trait','typographie':'typographie','variante':'variante'};
/* catégorie précise : donnée par les règles maison, déduite du nom de la règle ou du message pour les autres */
function catFine(i){
  if(i.t==='gram'&&VARIANTE(i))return'variante';
  /* accord d'un adjectif rangé par Grammalecte avec les participes (« heureux », « froide ») */
  if((i.cat==='participe passé'||!i.cat&&/ppas/.test(i.rule||''))&&i.txt&&/être|état|rue_mouillee|appose|attribut/.test(i.rule||'')&&!/(?:é|i|u|is|it|us|ert|ort|os|[aeo]int)(?:e|s|es)?$/i.test(i.txt))return'adjectif';
  if(i.cat)return i.cat;if(i.t==='spell')return'orthographe';if(i.t==='cli')return'impropriété';
  if(i.t==='typo')return/majuscule/i.test(i.msg)&&!/minuscule/i.test(i.msg)||/Minuscule après/.test(i.msg)?'majuscules':/ligature/i.test(i.msg)?'accents':'typographie';
  const r=i.rule||'',m=i.msg||'';
  if(i.t==='err')return/Conjugaison|participe|infinitif/i.test(m)?'conjugaison':/Élision|Orthographe/.test(m)?'orthographe':/«/.test(m)?'homophones':'orthographe';
  /* mauvaise personne (« tu est ») ou mauvaise forme (« il marché ») : conjugaison ; singulier pour pluriel, ou l'inverse : accord */
  if(/_conj_|^Conjugaison erronée/.test(r+m))return/[12](?:ʳᵉ|ᵉ|re|e) personne/.test(m)||/3ᵉ personne du singulier/.test(m)&&i.txt&&!/(?:nt|ont)$/i.test(i.txt)?'conjugaison':'accord sujet-verbe';
  if(/peut_être2/.test(r))return"trait d'union";if(/euphonie|élision/.test(r))return'orthographe';if(/ppas/.test(r))return'participe passé';if(/_conf_/.test(r))return'homophones';
  if(/^tu_|_tu_|union/.test(r)||/traits? d.union/.test(m))return"trait d'union";if(/maj/.test(r)||/majuscule/i.test(m))return'majuscules';
  if(/_gn_/.test(r))return'adjectif';if(/vmode/.test(r))return'concordance des temps';if(/infi_|imp_/.test(r))return'conjugaison';if(/neg_|négation/.test(r+m))return'négation';
  if(/pleo|_bs_|_loc_|tournure|locution/i.test(r+m))return'impropriété';if(/typo|virg|esp|num|guill/i.test(r))return'typographie';return'orthographe'}
const catOf=i=>CATFINE[catFine(i)]||'orthographe';
const catVisible=i=>['gram','spell','err'].includes(i.t);
/* mot absent du dictionnaire, qu'il soit classé faute certaine (spell) ou « À vérifier » (doute + inconnu) */
const motInconnu=i=>i.t==='spell'||!!i.inconnu;
/* ce que le tri des mots inconnus doit savoir du livre : le texte du paragraphe, combien de fois le mot est écrit dans le livre, les noms des fiches */
function ctxInconnus(texte,paras){const noms=[...P.characters.flatMap(c=>[c.name,...String(c.aliases||'').split(/[,;]/)]),...P.world.map(x=>x.name)].flatMap(n=>String(n||'').toLowerCase().split(/[\s’'\-]+/)).filter(n=>n.length>2);
  const freq=w=>{let n=0;for(const{s}of allScenes()){if(s._fqh!==s.html){s._fqh=s.html;const m=new Map();for(const x of sceneText(s).toLowerCase().matchAll(/[\p{L}\p{N}]+/gu))m.set(x[0],(m.get(x[0])||0)+1);s._fq=m}n+=s._fq.get(w)||0}return n};
  return{texte,freq,noms,paras}}
/* « Ajouter au lexique du livre » : le mot n'est plus jamais signalé dans ce livre */
function ajouteLexique(w){if(!w)return;P.dict=P.dict||[];if(!P.dict.some(x=>x.toLowerCase()===w.toLowerCase()))P.dict.push(w);touch();toast('« '+w+' » ajouté au lexique du livre : il ne sera plus signalé.')}
const catTag=i=>i.ancienne?badge('variante'):i.t==='doute'?badge('verif'):catVisible(i)?badge(catOf(i)==='variante'?'variante':catOf(i)==='typographie'?'typo':'ortho',CATS[catOf(i)][0]):'';
/* courte explication : celle de la règle, complétée par celle de la catégorie quand elle ne dit presque rien */
const explique=i=>i.t==='spell'?(i.coupe?i.msg:'Mot absent du dictionnaire : faute de frappe probable.'):i.t==='doute'&&i.inconnu?i.msg:catOf(i)==='homophones'&&(catVisible(i)||i.t==='doute')?i.msg+((i.msg||'').length<90&&astuce(i)?(/[.!?…]$/.test(i.msg)?' ':'. ')+astuce(i):''):catVisible(i)&&(i.msg||'').length<45&&i.rule!=='doublon'?i.msg.replace(/([^.!?])$/,'$1.')+' '+CATS[catOf(i)][1]:i.msg;
/* titre et conseil : toujours séparés par une ponctuation */
const avecConseil=i=>{const m=explique(i)||'',c=i.sug&&!i.inconnu?i.sug:'';return!c?m:m+(/^→/.test(c)||/[.!?…]$/.test(m)?' ':' — ')+c};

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
  const suggest=(word,texte,pos)=>call('suggest',{w:word,avant:texte?texte.slice(Math.max(0,pos-240),pos):''}).catch(()=>[]);
  /* suggestions pour une remarque surlignée : le début de la phrase aide à choisir la nature du mot */
  const suggestAt=h=>{const n=h.r.startContainer,av=n.nodeType===3?n.data.slice(0,h.r.startOffset):'';return suggest(h.i.w,av,av.length)};
  const lemma=word=>call('lemma',{w:word}).catch(()=>[]);
  const morph=words=>call('morph',{words}).catch(()=>[]);
  /* mots connus du livre : personnages, surnoms, univers, dictionnaire personnel, mots ignorés */
  function lexicon(){const s=new Set();const add=x=>String(x||'').split(/[\s,;'’\-]+/).forEach(v=>{v=v.trim().toLowerCase();if(v)s.add(v)});
    P.characters.forEach(c=>{add(c.name);add(c.aliases)});P.world.forEach(x=>add(x.name));(P.dict||[]).forEach(add);add(P.settings.ignore);return s}
  /* convertit les résultats en remarques au format de l'analyse */
  function toIssues(unitId,paras,res,lex){const out=[];res.forEach((r,p)=>{const t=paras[p]||'';
    r.g.forEach(g=>{const i={u:unitId,p,s:g.s,e:g.e,txt:t.slice(g.s,g.e),t:g.doute?'doute':'gram',msg:g.rule==='doublon'?'Mot répété deux fois de suite':g.msg.replace(/[“”]/g,m=>m==='“'?'« ':' »'),sug:g.sug.length?'→ '+g.sug.join(' · '):'',fix:g.sug,rule:g.rule,cat:g.rule==='doublon'?'typographie':g.cat};if(P.settings.oral&&catOf(i)==='negation')return;out.push(i)});
    r.sp.forEach(k=>{if(lex.has(k.w.toLowerCase()))return;out.push({u:unitId,p,s:k.s,e:k.e,t:'spell',msg:'Mot inconnu du dictionnaire : « '+k.w+' »',sug:'Clique le mot pour voir les suggestions, ou ajoute-le au lexique du livre',w:k.w})})});return out}
  /* ---------- mots inconnus du dictionnaire : faute certaine ou « À vérifier » ----------
     Un mot absent du dictionnaire n'est une FAUTE CERTAINE que si le dictionnaire propose, parmi ses premières corrections, un mot tout proche :
     accent oublié, lettre doublée ou non, deux lettres inversées, une lettre en trop ou en moins, une lettre confondue avec sa voisine de son (c/s, m/n, t/d, g/j…),
     ou une forme de verbe inventée (« disa », « croivons ») dont la bonne forme est proposée.
     « À VÉRIFIER » sinon, et toujours pour : majuscule hors début de phrase, mot écrit pareil au moins 3 fois dans le livre, mot proche d'un nom des fiches,
     anglicisme ou argot, mot dont le dictionnaire connaît une autre forme (selfie → selfies), mot composé sans correction toute proche. */
  const sansPonct=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,''),nu=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/œ/g,'oe'),plat=s=>nu(s).replace(/([b-df-hj-np-tv-z])\1/g,'$1');   /* sans accents, consonnes doublées ramenées à une seule */
  const JUMEAUX=new Set('cs sc sz zs ck kc qk kq cq qc mn nm td dt jg gj iy yi xs sx st ts ei ie'.split(' '));
  /* nature de l'écart entre deux mots déjà mis à plat : egal, inversion, trop, manque, jumelle (lettre confondue avec sa voisine de son), lettre (une autre lettre), autre */
  function ecart(a,b){if(a===b)return'egal';const la=a.length,lb=b.length;if(Math.abs(la-lb)>1)return'autre';let i=0;while(i<la&&i<lb&&a[i]===b[i])i++;
    if(la===lb){if(a[i]===b[i+1]&&a[i+1]===b[i]&&a.slice(i+2)===b.slice(i+2))return'inversion';if(a.slice(i+1)!==b.slice(i+1))return'autre';return JUMEAUX.has(a[i]+b[i])||/[ae]/.test(a[i])&&/[ae]/.test(b[i])&&/[nm]/.test(a[i+1]||'')?'jumelle':'lettre'}
    return la>lb?(a.slice(i+1)===b.slice(i)?'trop':'autre'):(a.slice(i)===b.slice(i+1)?'manque':'autre')}
  /* deux écarts d'une lettre (mots longs seulement) */
  function deux(a,b){if(Math.abs(a.length-b.length)>2||a.slice(0,3)!==b.slice(0,3))return false;const d=Array.from({length:a.length+1},(_,i)=>[i]);for(let j=1;j<=b.length;j++)d[0][j]=j;
    for(let i=1;i<=a.length;i++)for(let j=1;j<=b.length;j++)d[i][j]=Math.min(d[i-1][j]+1,d[i][j-1]+1,d[i-1][j-1]+(a[i-1]===b[j-1]?0:1));return d[a.length][b.length]<=2}
  /* deux consonnes échangées à distance (rénumération / rémunération) */
  const anagramme=(a,b)=>{if(a.length!==b.length)return false;const d=[];for(let k=0;k<a.length;k++)if(a[k]!==b[k])d.push(k);return d.length===2&&a[d[0]]===b[d[1]]&&a[d[1]]===b[d[0]]&&!/[aeiouy]/.test(a[d[0]]+a[d[1]])};
  const lettres=s=>nu(s).replace(/[\s’'-]/g,'');
  /* mots collés (aujourdhui, quelquechose, biensûr) : la correction en plusieurs mots n'est retenue que si chacun est un mot courant */
  const courant=m=>NLP.STOP.has(m)||typeof COURANTES!=='undefined'&&COURANTES.has(NLP.stem(m)),separes=p=>p==="aujourd’hui"||p.split(/[\s’'-]+/).every(m=>m.length>1&&(courant(m)||m==='sûr')||/^[cdjlmnst]$|^qu$/.test(m));
  const VERBAL=/(?:âmes|èrent|aient|irent|urent|ront|rons|rez|rai|ras|ons|ais|ait|ent|ez|ai|as|ât|it|is|ut|us|ra|a|e|es)$/,DERIVE=/(?:eurs?|euses?|ages?|ements?|eries?|ettes?|istes?|ismes?|ables?|ités?)$/;
  const accents=x=>(x.normalize('NFD').match(/[\u0300-\u036f]/g)||[]).length;
  const ARGOT=new Set('cool fun job look mail mails chat tchat wifi web blog post like live show staff team best boss buzz cash deal flirt geek hype punch rush score spoiler squat swag vibe zen crush selfie smartphone coach coachs mamie mamies mamy papi papis papy tata tonton nan ouais bah ben hein pff pfff mouais euh heu hum bof beurk waouh wow yes ok okay bro mec meuf keuf teuf ouf relou chelou zarbi daron daronne bolos boloss wesh seum thune thunes fric pote potes gosse gosses bouquin flic flics taf boulot kif kiffe mytho'.split(' '));
  const ARGOT_DEB=/^(?:kiff|tchip|spoil|chill|crush|ghost|scroll|swip|stalk|textot|googl|flipp|lik|bugg|geek|flirt|boost|coach|check|zapp|zoom|tchat|chatt|blogu|twitt|snap|stream)/;
  const etranger=w=>ARGOT.has(w)||ARGOT_DEB.test(w)||/[wk]|sh|ing$|oo|ee|ck|th$|y$/.test(w);
  const _sugg=new Map();
  /* graphie d'autrefois, correcte en son temps : tréma (poëte), circonflexe en plus (dénoûment), pluriel en -ans / -ens (enfans), h initial (hermite), y pour i (roy), -oit pour -ait (avoit) */
  const ancienne=(lw,p)=>!/[\s’'-]/.test(p)&&lw!==p&&(/ë/.test(lw)&&!/ë/.test(p)&&nu(lw)===nu(p)||/[âêîôû]/.test(lw)&&accents(lw)>accents(p)&&ecart(nu(lw),nu(p))==='manque'
    ||/[ae]ns$/.test(lw)&&p===lw.slice(0,-1)+'ts'||lw==='h'+p||p==='h'+lw||/y/.test(lw)&&nu(lw).replace(/y/g,'i')===nu(p)||lw.replace(/oi(t|ent|s)$/,'ai$1')===p&&/oi(?:t|ent|s)$/.test(lw));
  const PARTICULES=new Set('da del della dello dei degli di do dos das van von vom zu zur der den ter ten af av bin ben ibn el al y e la las los lo'.split(' '));
  const INTERJ=new Set('pff pfff pfft psst pst tss tsss chut hmm hum mmh mmm grr brr bzz bzzz zzz ah oh eh hé ho hein ouf aïe ouille hop zou vlan paf boum bam bim crac clac toc tic tac miam beurk berk bof bah ben euh heu ouh hou youpi hourra waouh ouah'.split(' '));
  async function trieInconnus(issues,{texte=()=>'',freq=()=>0,noms=[],paras=null}={}){
    const ote=new Set(),coupes=new Map();
    /* mot coupé en deux par un tiret de fin de ligne (texte collé depuis un PDF : « bril- lantes », « mai- sons ») : une seule faute certaine, qui recolle les morceaux */
    if(!paras){const vus=new Set();paras=[];for(const i of issues){const k=i.u+'|'+i.p;if(!vus.has(k)){vus.add(k);paras.push({u:i.u,p:i.p,t:texte(i)||''})}}}
    for(const{u,p,t}of paras){if(!t||t.indexOf('- ')<0&&t.indexOf('-\u00a0')<0)continue;
      for(const m of t.matchAll(/(?<![\p{L}-])(\p{L}{2,})-[ \u00a0]+(\p{Ll}{2,})(?![\p{L}-])/gu)){if(/^(?:et|ou|ni|puis|à|de|en)$/.test(m[2]))continue;const mot=m[1]+m[2],mo=await morph([mot]);if(!((mo&&mo[0])||[]).length)continue;const s=m.index,e=s+m[0].length;
        for(const j of issues)if(j.u===u&&j.p===p&&j.s<e&&s<j.e)ote.add(j);
        issues.push({u,p,s,e,t:'spell',w:t.slice(s,e),coupe:true,regle:'mot coupé',cat:'orthographe',fix:[mot],sug:'→ '+mot,msg:'Mot coupé en deux par un tiret de fin de ligne (texte collé depuis un PDF ?).'})}}
    for(const i of issues){if(i.t!=='spell'||!i.w||ote.has(i))continue;const t=texte(i)||'';
      /* particule minuscule devant ou derrière un nom propre (Leonardo da Vinci, Juan de la Cruz) : jamais signalée */
      if(PARTICULES.has(i.w)&&(/^[\s\u00a0]+(?:(?:de|la|le|los|las|del|di|da|der|den)[\s\u00a0]+)*\p{Lu}/u.test(t.slice(i.e))||/\p{Lu}[\p{L}’'-]*[\s\u00a0]+(?:(?:de|la|del|di|da)[\s\u00a0]+)*$/u.test(t.slice(0,i.s)))){ote.add(i);continue}}
    for(const i of issues){if(i.t!=='spell'||!i.w||i.coupe||ote.has(i))continue;const w=i.w,lw=w.toLowerCase(),pw=plat(lw),t=texte(i)||'',av=t.slice(0,i.s).replace(/[\s\u00a0\u202f]+$/,'');
      const dlg=i._dlg=/^\s*[—–-]/.test(t)||(av.match(/[«“]/g)||[]).length>(av.match(/[»”]/g)||[]).length;
      const debut=!av||/[.!?…:«»“”"—–(]$/.test(av),doute=pourquoi=>{i.t='doute';i.inconnu=true;i.cat='orthographe';i.pourquoi=pourquoi;i.msg='Mot absent du dictionnaire : nom propre, mot rare ou faute de frappe ? S’il est voulu, ajoute-le au lexique du livre.'};
      if(/^\p{Lu}/u.test(w)&&!debut){doute('majuscule');continue}
      if(freq(lw)>=3){doute('répété');continue}
      /* interjections, onomatopées, lettres répétées (pfff, bzzz, nooon) */
      if(INTERJ.has(lw)||!/[aeiouyàâäéèêëîïôöùûüœ]/.test(lw)){doute('onomatopée');continue}
      /* dans un dialogue : petit mot qui imite un accent ou un parler (« zé », « ze »), mot anglais */
      if(dlg&&(lw.length<=3||etranger(lw))){doute('parler');continue}
      if(noms.some(n=>n.length>2&&(ecart(pw,plat(n))!=='autre'||lw.length>3&&n.length>3&&(lw.startsWith(n)||n.startsWith(lw))))){doute('fiche');continue}
      let s=_sugg.get(lw);if(!s){s=await suggest(w,t,i.s);_sugg.set(lw,s);if(_sugg.size>4000)_sugg.delete(_sugg.keys().next().value)}
      const P3=s.slice(0,3).map(x=>x.toLowerCase()),p0=P3[0]||'',certain=(p,regle)=>{i.regle=regle;i.fix=[p===p0?s[0]:s[P3.indexOf(p)],...s.filter(x=>x.toLowerCase()!==p)].slice(0,3);i.sug='→ '+i.fix[0];i.msg='Mot absent du dictionnaire : faute de frappe probable.'};
      if(p0===lw){doute('nom propre');continue}   /* le dictionnaire ne connaît ce mot qu'avec une majuscule */
      if(/(\p{L})\1\1/u.test(lw)){const serre=x=>nu(x).replace(/(\p{L})\1+/gu,'$1'),q=P3.find(p=>!/[\s’'-]/.test(p)&&serre(p)===serre(lw));if(q&&!dlg)certain(q,'lettre répétée');else doute('onomatopée');continue}
      /* graphie ancienne : ce n'est jamais une faute certaine, c'est une variante à harmoniser */
      const vieux=P3.slice(0,2).find(p=>ancienne(lw,p));if(vieux){i.t='doute';i.inconnu=true;i.ancienne=true;i.cat='variante';i.pourquoi='graphie ancienne';i.fix=[s[P3.indexOf(vieux)]];i.msg='Orthographe ancienne ou variante de « '+vieux+' » : ce n’est pas une faute. À harmoniser si tu préfères une seule graphie dans le livre.';continue}
      /* accent ou lettre doublée seulement : c'est le même mot, mal écrit */
      const cap=/^\p{Lu}/u.test(w),compose=/[-’']/.test(w);
      const meme=P3.find(p=>compose?sansPonct(p)===sansPonct(lw)||p===lw+'s':plat(p)===pw&&!/[\s’'-]/.test(p)&&accents(lw)<=accents(p)||/[\s’'-]/.test(p)&&lettres(p)===lettres(lw)&&p===p0&&separes(p));if(meme){certain(meme,/[\s’'-]/.test(meme)&&!compose?'mots collés':'accent ou lettre doublée');continue}
      if(compose){doute('composé');continue}
      /* majuscule en début de phrase : presque toujours un nom. Faute certaine seulement si la correction toute proche est un mot-outil (Malgrès → Malgré) ou un mot long et courant */
      if(cap){const e=ecart(pw,plat(p0));if(/^(?:trop|manque|inversion|jumelle)$/.test(e)&&(NLP.STOP.has(p0)||pw.length>=7&&courant(p0))&&!/[\s’'-]/.test(p0))certain(p0,'mot courant en début de phrase');else doute('majuscule');continue}
      if(etranger(lw)){doute('argot');continue}
      /* le dictionnaire connaît ce mot sous une autre forme (pluriel, féminin) : c'est un vrai mot qui lui manque */
      if(p0.startsWith(lw)&&/^(?:s|e|es|x)$/.test(p0.slice(lw.length))&&!/-/.test(w)){doute('autre forme connue');continue}
      if(!p0){doute('sans proposition');continue}
      const long=pw.length>=7;let ok='';
      /* féminin d'un mot connu (bourgeonnée), dérivé en -eur, -age, -ement… : de vrais mots que le dictionnaire n'a pas */
      const forme=p=>/[éiutsdnl]$/.test(p)&&(lw===p+'e'||lw===p+'es')||DERIVE.test(lw)&&DERIVE.exec(lw)[0].replace(/s$/,'')!==(DERIVE.exec(p)||[''])[0].replace(/s$/,'');let regle='';
      for(const p of P3){if(/[\s’']/.test(p)||forme(p))continue;const q=plat(p),e=ecart(pw,q);if(/^(?:inversion|trop|manque|jumelle)$/.test(e)&&pw.length>=4){ok=p;regle=e;break}}
      if(!ok&&!/\s/.test(p0)&&!forme(p0)){const q=plat(p0);let c=0;while(c<pw.length&&pw[c]===q[c])c++;if(anagramme(pw,q)&&long){ok=p0;regle='lettres échangées'}else if(pw.length>=8&&c>=6&&Math.abs(pw.length-q.length)<=2){ok=p0;regle='début identique'}
        else if(pw.length>=4&&VERBAL.test(lw)&&q[0]===pw[0]){const fin=VERBAL.exec(lw)[0],rad=lw.slice(0,-fin.length),m=rad.length>1?await morph([p0,...['ons','ait','ent','ez','re','er','ir'].map(x=>rad+x)]):[],verbe=x=>(x||[]).some(y=>/:V/.test(y));
          /* forme de verbe inventée : le radical existe (disa : disons), ou la proposition a la même terminaison (croivons → croyons) */
          if(verbe(m[0])&&(m.slice(1).some(verbe)||p0.endsWith(fin)&&p0.slice(0,3)===lw.slice(0,3)&&Math.abs(p0.length-lw.length)<=1)){ok=p0;regle='verbe inventé'}}}
      if(ok)certain(ok,regle);else doute('éloigné')}
    /* une réplique qui contient déjà un mot de parler ou un mot sans correction proche : ses autres mots inconnus imitent sans doute le même parler (« ze garçone ») */
    const parler=new Set(issues.filter(i=>i.inconnu&&i._dlg&&/^(?:parler|éloigné|sans proposition|onomatopée)$/.test(i.pourquoi)).map(i=>i.u+'|'+i.p));
    for(const i of issues)if(i.t==='spell'&&i._dlg&&!i.coupe&&parler.has(i.u+'|'+i.p)){i.t='doute';i.inconnu=true;i.cat='orthographe';i.pourquoi='parler';delete i.regle;i.msg='Mot absent du dictionnaire, dans une réplique qui imite un parler : voulu ou faute de frappe ? S’il est voulu, ajoute-le au lexique du livre.'}
    for(let k=issues.length-1;k>=0;k--)if(ote.has(issues[k]))issues.splice(k,1);
    return issues}
  /* fusionne avec une analyse existante (les règles maison doublonnées sont retirées) */
  /* une seule remarque par faute : la plus utile. Le correcteur passe devant les règles simples ; la typographie garde « A » → « À » et « coeur » → « cœur », dont la correction est exacte. */
  function unique(R){const k=i=>i.u+'|'+i.p,by=new Map(),ote=new Set(),CORR=/^(?:spell|gram|err|typo|doute)$/;R.issues.forEach(i=>{if(CORR.test(i.t)&&!i.minor||i.t==='rep'||i.t==='cli'&&/tournure fautive/.test(i.msg))(by.get(k(i))||by.set(k(i),[]).get(k(i))).push(i)});
    for(const l of by.values()){const F=l.filter(i=>i.t!=='rep');for(const x of F)if(x.t==='typo'&&!ote.has(x))for(const y of F){if(y===x||ote.has(y)||!(y.s<x.e&&x.s<y.e))continue;
        const exact=/ligature|non accentuée/i.test(x.msg)&&(y.t==='spell'||y.t==='doute'||y.t==='err'||(y.fix||[])[0]===undefined||(y.fix||[])[0]===(x.fix||[])[0]);if(exact)ote.add(y);else if(y.t==='gram'&&(y.rule==='doublon'||(y.fix||[])[0]===(x.fix||[])[0]||/ligature|non accentuée/i.test(x.msg))){ote.add(x);break}}
      for(const x of F)if((x.t==='gram'||x.t==='doute')&&!ote.has(x))for(const y of F)if(y!==x&&!ote.has(y)&&(y.t==='gram'||y.t==='doute')&&y.s===x.s&&y.e===x.e&&(y.fix||[])[0]===(x.fix||[])[0]&&(x.t==='gram'||y.t==='doute'))ote.add(y);
      for(const x of F)if(x.t==='doute'&&F.some(y=>y!==x&&!ote.has(y)&&(y.t==='gram'||y.t==='spell')&&y.s<x.e&&x.s<y.e))ote.add(x);
      /* un mot fautif n'est pas la répétition de son voisin correct (« prêt » écrit pour « près ») */
      for(const x of l)if(x.t==='rep')for(const y of F)if(!ote.has(y)&&y.s<x.e&&x.s<y.e&&(y.t==='spell'||y.t==='gram'&&y.s===x.s&&y.e===x.e&&y.fix&&y.fix[0]&&NLP.stem(y.fix[0])!==NLP.stem(y.txt||'')||y.t==='doute'&&y.cat==='homophones'))ote.add(x)}
    if(!ote.size)return R;
    const g=new Map();R.issues=R.issues.filter(i=>{if(!ote.has(i))return true;if(i.t==='rep')(g.get(i.grp)||g.set(i.grp,new Set()).get(i.grp)).add(i.u+'|'+i.p+'|'+i.s);return false});
    if(g.size&&R.rep){const fini=new Set();R.rep=R.rep.filter(r=>{const o=g.get(r.key);if(!o)return true;r.items=r.items.filter(i=>!o.has(i.u+'|'+i.p+'|'+i.s));r.n=r.items.length;if(r.n<2)fini.add(r.key);return r.n>1});const nb=new Map(R.rep.map(r=>[r.key,r]));
      R.issues=R.issues.filter(i=>i.t!=='rep'||!fini.has(i.grp));R.issues.forEach(i=>{if(i.t==='rep'&&g.has(i.grp))i.msg='Répétition : « '+nb.get(i.grp).w+' » ('+nb.get(i.grp).n+'× en peu de mots)'});R.cats.rep=R.rep.length}
    R.cats.typo=R.issues.filter(i=>i.t==='typo'&&!i.minor).length;return R}
  function merge(R,issues){if(!issues.length)return unique(R);const key=i=>i.u+'|'+i.p;const by=new Map();issues.forEach(i=>{const k=key(i);(by.get(k)||by.set(k,[]).get(k)).push(i)});
    R.issues=R.issues.filter(i=>{if(i.t!=='err'&&!(i.t==='cli'&&/tournure fautive/.test(i.msg))&&!(i.t==='typo'&&/^Mot répété/.test(i.msg)))return true;const l=by.get(key(i));return!l||!l.some(g=>g.s<i.e&&i.s<g.e)});
    R.issues.push(...issues);unique(R);['gram','spell','err','doute'].forEach(t=>R.cats[t]=R.issues.filter(i=>i.t===t&&!i.minor).length);
    const k=1000/Math.max(1,R.words);R.score.parts.err=100-clamp(((R.cats.err||0)+(R.cats.gram||0)+(R.cats.spell||0)*.5)*k*30,0,100);const v=Object.values(R.score.parts);R.score.total=Math.round(v.reduce((a,b)=>a+b,0)/v.length);return R}
  return{avail,on,start,check,suggest,suggestAt,lemma,morph,lexicon,toIssues,trieInconnus,merge,get state(){return state},get neurone(){return{etat:nrEtat,reste:attente.size,tourne}}};
})();
/* menu de correction au clic sur un mot surligné */
async function issueMenu(x,y,hit){
  const it=hit.i;const items=[];let sug=it.fix||[];
  if(motInconnu(it))sug=await GL.suggestAt(hit)
  sug.slice(0,6).forEach(v=>items.push({label:v.trim()?'Remplacer par « '+v.trim()+' »':'Corriger l’espace',icon:'check',fn:()=>applyFix(hit,v)}));
  if(motInconnu(it))items.push({label:'Ajouter « '+it.w+' » au lexique du livre',icon:'plus',fn:()=>{ajouteLexique(it.w);runHL()}});
  if(['rep','weak','adv','adj'].includes(it.t)&&SYN.avail())items.push({label:'Voir des synonymes',icon:'spark',fn:()=>synonymsMenu(x,y,hit.r)});
  items.push({label:'Ignorer cette remarque',icon:'x',fn:()=>{const s=curS();s.ign.push(hit.key);touch();runHL()}});
  menu(x,y,[{label:it.msg.length>70?it.msg.slice(0,68)+'…':it.msg,icon:'scan',fn:()=>{}},'-',...items]);
}
function applyFix(hit,v){const ed=$('#ed');if(!ed||!hit.r)return;const sel=getSelection();sel.removeAllRanges();sel.addRange(hit.r);v?document.execCommand('insertText',false,v):document.execCommand('delete');onEdInput();ISS=ISS.filter(h=>h!==hit);scheduleHL(60);toast('Corrigé.',null,null,1200)}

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
