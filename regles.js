/* ================================================================
   RÈGLES MAISON DU CORRECTEUR
   Complètent Grammalecte. Chargé par gl-worker.js, dans la même portée que son moteur.
   MOR(mot)  → étiquettes grammaticales (« >perdre/:V3_it_q__a:Iq:3p/* »)
   CONJ(verbe, temps, personne) → forme conjuguée, ou '' ; BON(mot) → le mot existe
   Chaque règle porte une catégorie de correcteur (cat) et une explication courte (exp).
   Avant d'ajouter une règle : node dev/tests/correction/banc.js. Une fausse alerte = règle refusée.
   ================================================================ */
function creeRegles({MOR,CONJ,BON,SUGG}){
const mots=s=>new Set(s.split(/\s+/));
const sansAccent=s=>s.normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/œ/g,'oe').replace(/æ/g,'ae');
const cache=new Map();
const mor=w=>{let r=cache.get(w);if(!r){r=MOR(w)||[];if(cache.size>20000)cache.clear();cache.set(w,r)}return r};

/* ---------- découpage en mots et ponctuation ---------- */
const SUFFIXE=/-(?:t-)?(?:il|elle|on|ils|elles|je|tu|nous|vous|moi|toi|lui|leur|le|la|les|y|en|ce|là|ci)$/i;
const RE_TOK=/aujourd[’']hui|quelqu[’']une?|presqu[’']île|\p{L}+[’'](?=[\p{L}«])|\p{L}+(?:-\p{L}+)*|\d+|[^\s]/giu;
const VIDE={w:'',lw:'',s:-1,e:-1,m:[],ponct:true,vide:true};
function decoupe(t){const o=[];let m;RE_TOK.lastIndex=0;
  while((m=RE_TOK.exec(t))){let w=m[0],suf='';const x=w.length>3&&w.match(SUFFIXE);if(x){suf=w.slice(x.index).toLowerCase();w=w.slice(0,x.index)}
    const lw=w.toLowerCase().replace(/’/g,"'"),ponct=!/[\p{L}\d]/u.test(w);
    o.push({w,lw,suf,s:m.index,e:m.index+w.length,fin:m.index+m[0].length,ponct,maj:/^\p{Lu}/u.test(w),m:ponct?[]:mor(lw)})}
  return o}

/* ---------- natures ---------- */
const a1=(k,re)=>k.m.some(x=>re.test(x)),tous=(k,re)=>k.m.length>0&&k.m.every(x=>re.test(x));
const FINI=/:(?:Ip|Iq|Is|If|K|Sp|Sq)\b/;
const estFini=k=>a1(k,FINI),nom=k=>a1(k,/:N\b/),adj=k=>a1(k,/:A\b/),ppas=k=>a1(k,/:Q\b/),inf=k=>a1(k,/:Y\b/),gram=k=>a1(k,/:[GW]\b/);
const finiSeul=k=>tous(k,/:V/)&&estFini(k)&&!ppas(k)&&!inf(k);          // verbe conjugué, rien d'autre
const pers=(k,p)=>k.m.some(x=>FINI.test(x)&&x.includes(':'+p));
const temps=(k,c)=>k.m.some(x=>new RegExp(':(?:'+c+')\\b').test(x));
const lemme=(k,re=/:V/)=>{const x=k.m.find(x=>re.test(x));return x?x.slice(1,x.indexOf('/')):''};
const FREQ=/^(?:être|avoir|savoir|falloir|pouvoir|devoir|vouloir|aller|faire|dire|voir|venir|prendre|suivre|vivre)$/;
const lemmes=k=>k.m.filter(x=>/:V/.test(x)).map(x=>x.slice(1,x.indexOf('/'))).sort((a,b)=>FREQ.test(b)-FREQ.test(a));
/* genre et nombre possibles d'un nom ou adjectif */
const gn=(k,re=/:[NAQ]\b/)=>{const g={m:false,f:false,s:false,p:false};k.m.forEach(x=>{if(!re.test(x))return;if(/:e\b/.test(x))g.m=g.f=true;if(/:m\b/.test(x))g.m=true;if(/:f\b/.test(x))g.f=true;if(/:i\b/.test(x))g.s=g.p=true;if(/:s\b/.test(x))g.s=true;if(/:p\b/.test(x))g.p=true});return g};

const SUJ=mots("je j' tu il elle on nous vous ils elles"),SUJ3=mots('il elle on ils elles ça cela ce');
const CLIT=mots("me m' te t' se s' le la l' les lui leur nous vous en y");
const NEG=mots('pas plus jamais rien guère point aucun aucune personne nulle');
const DETS=mots("le la l' un une ce cet cette mon ton son ma ta sa notre votre leur chaque"),DETP=mots('les des ces mes tes ses nos vos leurs deux trois quatre cinq six sept huit neuf dix plusieurs quelques certains certaines');
const DETF=mots('la une cette ma ta sa'),DETM=mots('le un ce cet');
const PREP=mots("à de d' en dans sur sous avec sans pour par chez vers contre entre derrière devant depuis pendant du des au aux");
const ADV=mots('très trop si plus moins aussi presque toujours déjà encore bien mal tout enfin souvent soudain parfois jamais pas rien vite assez peu beaucoup');
const estAdv=k=>ADV.has(k.lw)||(/ment$/.test(k.lw)&&!nom(k));
const DEBUT=/^(?:[.!?…;:,«»—–()“”"-]|)$/;
const debut=k=>k.vide||DEBUT.test(k.lw);
const finProp=k=>k.vide||/^[.!?…;:,»)”"—–]$/.test(k.lw);
const COLLECTIF=mots('plupart moitié foule majorité minorité dizaine douzaine quinzaine vingtaine trentaine cinquantaine centaine millier multitude troupe groupe bande nombre partie reste ensemble série quantité poignée infinité tiers quart totalité tas flot nuée file rangée meute armée cortège sorte espèce genre type peu couple paire suite succession masse centaines milliers équipe nuage essaim flopée kyrielle volée');
/* genre et nombre du sujet de la proposition où se trouve le mot i */
function sujetDe(T,i){let d=i;while(d>0&&!debut(T[d-1])&&!/^(?:mais|que|qu'|quand|et)$/.test(T[d-1].lw))d--;
  const x={il:'ms',elle:'fs',ils:'mp',elles:'fp'}[T[d].lw];if(x)return{g:x[0],n:x[1]};const g=groupe(T,d);return g&&g.deb<i?{g:g.g,n:g.n}:{}}
const COULEUR=/^(?:bleus?|verts?|rouges?|noirs?|blancs?|gris|jaunes?|roses?|bruns?|blonds?|violets?|roux)$/;
const vEtat=k=>lemmes(k).some(x=>/^(?:être|sembler|paraître|devenir|rester|demeurer)$/.test(x));
const ETRE=k=>lemmes(k).includes('être')&&estFini(k),AVOIR=k=>lemme(k)==='avoir'&&estFini(k);

/* ---------- fabrication des formes ---------- */
const forme=(v,t,p)=>{try{return CONJ(v,':'+t,':'+p)||''}catch(e){return''}};
const conjugue=(k,t,p)=>{for(const v of lemmes(k)){const f=forme(v,t,p);if(f)return f}return''};
const tempsDe=k=>{for(const t of['Iq','Is','If','K','Ip','Sp','Sq'])if(temps(k,t))return t;return''};
/* même mot, autre genre ou nombre : on essaie les terminaisons et Grammalecte valide */
const FEM=[[/$/,'e'],[/x$/,'se'],[/x$/,'ce'],[/x$/,'sse'],[/f$/,'ve'],[/er$/,'ère'],[/([lnst])$/,'$1$1e'],[/eau$/,'elle'],[/ou$/,'olle'],[/c$/,'che'],[/c$/,'que'],[/g$/,'gue'],[/eur$/,'euse'],[/eur$/,'rice'],[/et$/,'ète'],[/eux$/,'eille'],[/is$/,'îche'],[/in$/,'igne'],[/s$/,'te'],[/û$/,'ue']];
function accorde(k,g,n){
  const base=new Set(k.m.filter(x=>/:[NAQ]\b/.test(x)).map(x=>x.slice(1,x.indexOf('/'))));if(!base.size)return'';
  const ok=w=>mor(w).some(x=>/:[NAQ]\b/.test(x)&&base.has(x.slice(1,x.indexOf('/')))&&(g==='f'?/:[fe]\b/:/:[me]\b/).test(x)&&(n==='p'?/:[pi]\b/:/:[si]\b/).test(x));
  if(ok(k.lw))return k.lw;const w=k.lw,c=new Set([w]);
  const sg=[w,w.replace(/[sx]$/,''),w.replace(/aux$/,'al'),...base],ms=[];
  sg.forEach(x=>{ms.push(x,x.replace(/e$/,''),x.replace(/([lnst])\1e$/,'$1'),x.replace(/se$/,'x'),x.replace(/ce$/,'x'),x.replace(/ve$/,'f'),x.replace(/ère$/,'er'),x.replace(/che$/,'c'),x.replace(/elle$/,'eau'),x.replace(/eille$/,'eux'),x.replace(/euse$/,'eur'),x.replace(/rice$/,'eur'))});
  ms.forEach(x=>{c.add(x);if(g==='f')FEM.forEach(([r,s])=>{if(r.test(x))c.add(x.replace(r,s))})});
  for(const x of c){if(n==='s'){if(ok(x))return x}else for(const y of[x+'s',x+'x',x.replace(/al$/,'aux'),x])if(ok(y))return y}
  return''}
const comme=(mod,v)=>/^\p{Lu}/u.test(mod)?v[0].toUpperCase()+v.slice(1):v;

/* ---------- groupe nominal : renvoie {n:'s'|'p', g, noyau, fin} à partir d'un déterminant ---------- */
function groupe(T,i){
  const at=j=>T[j]||VIDE;let j=i;const d=at(j);let nb=DETP.has(d.lw)?'p':DETS.has(d.lw)?'s':'';if(!nb)return null;
  if(d.lw==='leur'&&!nom(at(j+1))&&!adj(at(j+1)))return null;
  j++;if(DETP.has(at(j).lw)&&/^(?:les|ces|mes|tes|ses|nos|vos|leurs)$/.test(d.lw))j++;
  let k=0;while(k<2&&adj(at(j))&&!/^(?:est|a)$/.test(at(j+1).lw)&&(nom(at(j+1))||adj(at(j+1)))&&!(estFini(at(j+1))&&!nom(at(j+1)))&&!nomSeul(at(j))){j++;k++}
  const N=at(j);if(!nom(N)||N.ponct||gram(N)&&!/^(?:bas|haut|avant|bien|mal|soir)$/.test(N.lw))return null;
  if(d.lw==="l'"&&/^(?:avoir|être)$/.test(N.lw)&&ppas(at(j+1)))return null;
  const g=gn(N,/:N\b/);if(nb==='p'&&!g.p||nb==='s'&&!g.s)return null;   // groupe déjà mal accordé : on s'abstient
  const gen=g.m&&!g.f||DETM.has(d.lw)&&g.m?'m':g.f&&!g.m||DETF.has(d.lw)&&g.f?'f':'';
  j++;while(adj(at(j))&&!estFini(at(j))&&!gram(at(j)))j++;
  return{n:nb,g:gen,noyau:N,deb:i,fin:j}}
const nomSeul=k=>nom(k)&&!adj(k)&&!a1(k,/:V/)&&!gram(k);
/* saute les compléments « de la grande avenue », « à vapeur »… */
function complements(T,j){const at=x=>T[x]||VIDE;
  for(let n=0;n<3;n++){const p=at(j);
    if(/^(?:du|des|au|aux)$/.test(p.lw)){let q=j+1;while(adj(at(q))&&nom(at(q+1))&&!(nom(at(q))&&estFini(at(q+1))))q++;if(!nom(at(q)))return j;q++;while(adj(at(q))&&!estFini(at(q))&&!gram(at(q)))q++;j=q;continue}
    if(/^(?:de|d'|à|en|sur|sous|dans|sans|avec)$/.test(p.lw)){const g=groupe(T,j+1);if(g){j=g.fin;continue}if(nom(at(j+1))&&!estFini(at(j+1))&&!gram(at(j+1))){j+=2;while(adj(at(j))&&!estFini(at(j))&&!gram(at(j)))j++;continue}if(at(j+1).maj){j+=2;continue}}
    return j}
  return j}
const saute=(T,j,ens)=>{while(T[j]&&ens.has(T[j].lw))j++;return j};
const NE=mots("ne n'");

const VETEMENT=mots('chaussures gants cheveux yeux mains doigts lèvres épaules bras jambes paupières sourcils bottes lunettes manches poings pieds dents larmes vêtements bas chaussettes bijoux boucles genoux talons habits cils narines oreilles souliers sandales sabots');
const GESTE=/^(?:retirer|enlever|enfiler|mettre|ôter|ajuster|fermer|ouvrir|lever|baisser|croiser|essuyer|frotter|laver|plisser|serrer|chausser|lacer|boutonner|écarquiller|hausser|froncer|mordre|pincer|attacher|dénouer|rouvrir|refermer|remettre|cligner|étirer)$/;
const REFLECHI=mots('asseoir lever endormir éloigner approcher arrêter retourner enfuir évanouir réveiller allonger coucher tourner pencher figer cacher réfugier précipiter effondrer relever redresser habiller échapper éveiller rendormir rasseoir détourner écarter avancer diriger blottir agenouiller accroupir adosser adresser débattre égarer perdre noyer marier méfier taire tromper raidir calmer installer glisser élancer envoler étendre emparer évader moquer souvenir immobiliser recroqueviller');
const INTRANS=/^(?:apparaître|jouer|briller|dormir|surgir|marcher|attendre|traîner|flotter|pendre|venir|passer|rester|être|entrer|arriver|retentir|résonner|courir|danser|grandir|pousser|régner|vivre|luire|scintiller|gésir|reposer|s'élever|monter|tomber|trembler|voler|grouiller|brûler|crépiter|planer|poindre|défiler|errer|gronder|suivre|subsister|demeurer|stationner)$/;
const COI=mots('parler sourire succéder plaire déplaire complaire téléphoner mentir nuire ressembler rire survivre suffire convenir');
const CORPS=mots('main mains pied pieds doigt doigts cheveux dents visage jambe jambes bras cheville poignet genou genoux nez lèvre lèvres yeux figure ongles langue gorge front joue joues paume paumes nuque crâne tête dos');
const DIRE_PASSE=/^(?:savoir|penser|croire|promettre|espérer|affirmer|jurer|raconter|annoncer|répondre|écrire|imaginer|supposer|prétendre|assurer|dire|craindre|comprendre|deviner|prévoir|parier|ignorer|sentir|songer|expliquer|répéter|prédire|certifier|garantir|soutenir|déclarer|douter|convaincre)$/;
const MODAL=/^(?:pouvoir|devoir|vouloir|falloir|oser|aller|savoir)$/;
const LIEU=mots("jour moment instant maison endroit lieu heure époque année nuit soir matin ville rue pays chambre pièce village siècle point cas matinée soirée seconde minute semaine quartier coin là d' jusqu' partout café école hôpital forêt île monde état");
const DEMANDE=/^(?:savoir|dire|demander|ignorer|chercher|montrer|deviner|rappeler|expliquer|voir|découvrir|comprendre|oublier|indiquer)$/;
const PARENT=mots('frère père oncle cousin voisin ami mari fils neveu grand-père patron collègue copain soldat roi');
const METIER=mots('coiffeur médecin dentiste docteur boucher boulanger pharmacien notaire psy vétérinaire garagiste cordonnier fleuriste épicier');

/* ---------- les règles ---------- */
const REGLES=[];const regle=(id,cat,exp,f)=>REGLES.push({id,cat,exp,f});
/* boucle courante : f(i, at) pour chaque mot ; at(n) = mot à la distance n */
const chaque=f=>(T,ctx)=>{for(let i=0;i<T.length;i++)if(!T[i].ponct)f(i,n=>T[i+n]||VIDE,T,ctx)};

/* ===== homophones ===== */
regle('ou_lieu','homophones','« où » (avec accent) indique le lieu ou le temps ; « ou » signifie « ou bien ».',chaque((i,at,T,c)=>{
  if(at(0).lw!=='ou')return;const s=at(1),p=at(-1);const v=T[saute(T,saute(T,i+2,NE),CLIT)]||VIDE;
  if(SUJ.has(s.lw)&&estFini(v)&&(LIEU.has(p.lw)||a1(p,/:V/)&&lemmes(p).some(x=>DEMANDE.test(x))&&!nomSeul(p)||p.suf&&DEMANDE.test(lemme(p))||/^(?:pas|plus)$/.test(p.lw)&&a1(at(-2),/:V/)&&lemmes(at(-2)).some(x=>DEMANDE.test(x))))c(at(0),'où')}));
regle('ou_choix','homophones','« ou » (sans accent) signifie « ou bien ».',chaque((i,at,T,c)=>{
  if(at(0).lw!=='où')return;if(at(1).lw==='bien')return c(at(0),'ou');
  const g=groupe(T,i+1);if(g&&nom(at(-1))&&/^[.!?;:]?$/.test((T[g.fin]||VIDE).lw)&&(DETS.has(at(-2).lw)||DETP.has(at(-2).lw)))c(at(0),'ou')}));
regle('ces_ses','homophones','« ses » marque la possession (les siens) ; « ces » sert à montrer.',chaque((i,at,T,c)=>{
  if(at(0).lw==='ces'&&VETEMENT.has(at(1).lw)&&!at(1).suf&&!/^(?:qui|que|qu'|dont|où)$/.test(at(2).lw)&&lemmes(at(-1)).some(x=>GESTE.test(x))&&(SUJ.has(at(-2).lw)||at(-2).maj||nom(at(-2))))c(at(0),'ses')}));
regle('et_est','homophones','« est » est le verbe être ; « et » relie deux mots.',chaque((i,at,T,c)=>{
  if(at(0).lw!=='et')return;const q=at(1);
  if(ppas(q)&&!estFini(q)&&!nom(q)||/^(?:resté|restée|parti|venu|venue|arrivé|arrivée|tombé|tombée|mort|morte|né|née|devenu|devenue|entrée?|sortie?|partie)$/.test(q.lw)){
    let d=i-1;while(d>=0&&!debut(T[d]))d--;const x=d+1;
    if(SUJ3.has(T[x].lw)&&x===i-1||x<i&&(()=>{const g=groupe(T,x);if(!g||complements(T,g.fin)!==i)return false;const a=gn(q);return !/^morte?$/.test(q.lw)&&g.n==='s'&&a.s&&(!g.g||a[g.g])})()){
      if(/^(?:rester|partir|venir|arriver|tomber|mourir|naître|devenir|entrer|sortir|revenir|repartir|monter|descendre|retourner|aller)$/.test(lemme(q,/:Q\b/)))c(at(0),'est')}}}));
regle('est_et','homophones','« et » relie deux verbes ; « est » est le verbe être.',chaque((i,at,T,c)=>{
  if(at(0).lw!=='est'||at(0).suf)return;const v=at(1);if(finiSeul(v)&&pers(v,'3s')&&temps(v,'Is|Iq')&&!SUJ3.has(at(-1).lw)&&!/^(?:qui|n'|c'|s'|l'|m'|t'|y|en)$/.test(at(-1).lw))c(at(0),'et')}));
regle('on_ont','homophones','« ont » est le verbe avoir ; « on » est un pronom sujet.',chaque((i,at,T,c)=>{
  if(at(0).lw!=='on')return;const v=T[i+1+(estAdv(at(1))?1:0)]||VIDE;if(!ppas(v)||pers(v,'3s')||nom(v)&&!adj(v))return;
  const p=at(-1);if(/^(?:ils|elles|qui|ceux|celles)$/.test(p.lw)||nom(p)&&gn(p,/:N/).p&&(DETP.has(at(-2).lw)||adj(at(-2))))c(at(0),'ont')}));
regle('la_lettre','homophones','« la » est l’article ; « là » indique un lieu.',chaque((i,at,T,c)=>{
  if(at(0).lw!=='là'||!(a1(at(-1),/:V/)||PREP.has(at(-1).lw)))return;const n=at(1);if(nom(n)&&!adj(n)&&!gram(n)&&!finiSeul(n)&&gn(n,/:N/).f&&gn(n,/:N/).s&&!gn(n,/:N/).m&&!n.maj)c(at(0),'la')}));
regle('la_l_a','homophones','« l’a » = pronom + verbe avoir ; « la » devant un participe est une erreur.',chaque((i,at,T,c)=>{
  if(!/^l[aà]$/.test(at(0).lw)||!/^(?:il|elle|on|qui|ne|personne|ça|cela)$/.test(at(-1).lw))return;const v=at(1);if(ppas(v)&&!CLIT.has(v.lw)&&!pers(v,'3s')&&!nom(v))c(at(0),'l’a')}));
regle('leurs_meubles','homophones','« leur » devant un nom s’accorde : leurs meubles, leurs affaires.',chaque((i,at,T,c)=>{
  if(at(0).lw!=='leur')return;const n=at(1),g=gn(n,/:N\b/);if(nom(n)&&g.p&&!g.s&&!pers(n,'3s')&&!pers(n,'3p')&&!SUJ.has(at(-1).lw)&&!NE.has(at(-1).lw))c(at(0),'leurs')}));
regle('leurs_verbe','homophones','« leur » devant un verbe est un pronom : il ne prend jamais d’s.',chaque((i,at,T,c)=>{
  if(at(0).lw==='leurs'&&finiSeul(at(1))&&SUJ.has(at(-1).lw))c(at(0),'leur')}));
regle('quel_quelle','homophones','« qu’elle » = que + elle ; « quel » accompagne un nom.',chaque((i,at,T,c)=>{
  const k=at(0);if(!/^quel(?:le|s|les)?$/.test(k.lw)||k.lw==='quels')return;const pl=/s$/.test(k.lw);const j=saute(T,saute(T,i+1,NE),CLIT),v=T[j]||VIDE;
  if(lemmes(v).includes('être')||j===i+1&&lemmes(v).some(x=>/^(?:devoir|pouvoir|savoir|sembler)$/.test(x)))return;
  if(estFini(v)&&!nom(v)&&!adj(v)&&pers(v,pl?'3p':'3s')&&!v.suf)c(k,pl?'qu’elles':'qu’elle')}));
regle('peut_peu','homophones','« peu » = pas beaucoup ; « peut » est le verbe pouvoir.',chaque((i,at,T,c)=>{
  if(at(0).lw!=='peut'||at(0).suf)return;const p=at(-1),n=at(1);if(p.lw==='un'||finiSeul(p)&&SUJ.has(at(-2).lw)&&(finProp(n)||/^(?:de|d'|depuis|avant|après|pour|et|mais|à)$/.test(n.lw)))c(at(0),'peu')}));
regle('s_en_sans','homophones','« sans » marque l’absence ; « s’en » est un pronom devant un verbe conjugué.',chaque((i,at,T,c)=>{
  if(at(0).lw!=="s'"||at(1).lw!=='en')return;const n=at(2),p=at(-1);
  const v=inf(n)&&!(PREP.has(p.lw)||NEG.has(p.lw)||lemmes(p).includes('falloir')||a1(p,/:V/)&&/^(?:pouvoir|devoir|vouloir|aller|savoir|falloir|laisser|sembler|venir|oser|préférer|aimer|faire|désirer|souhaiter|compter|croire|espérer|voir|entendre|sentir)$/.test(lemme(p))||CLIT.has(p.lw)||NE.has(p.lw)||estAdv(p)||n.lw==='aller');
  if(v||nom(n)&&!a1(n,/:V/)&&!gram(n)||/^(?:un|une|le|les|rien|aucun|aucune|lui|elle|eux|elles|moi|toi|cesse|doute|que|qu')$/.test(n.lw))c({s:at(0).s,e:at(1).e,w:at(0).w},'sans')}));
regle('sans_s_en','homophones','« s’en » est un pronom (s’en aller, s’en moquer) ; « sans » marque l’absence.',chaque((i,at,T,c)=>{
  if(at(0).lw!=='sans')return;if(NE.has(at(-1).lw)||SUJ3.has(at(-1).lw)&&estFini(at(1))&&!nom(at(1)))c(at(0),'s’en')}));
regle('ny_ni','homophones','« ni » relie deux éléments niés ; « n’y » = ne + y devant un verbe.',chaque((i,at,T,c)=>{
  if(at(0).lw==="n'"&&at(1).lw==='y'){const n=at(2);if(!a1(n,/:V/)&&!CLIT.has(n.lw)&&!NEG.has(n.lw)&&!n.ponct||DETS.has(n.lw)||/^(?:lui|elle|moi|toi|nous|vous|eux)$/.test(n.lw)&&!CLIT.has(n.lw))c({s:at(0).s,e:at(1).e,w:at(0).w},'ni')}}));
regle('ni_ny','homophones','« n’y » = ne + y, devant un verbe ; « ni » relie deux éléments niés.',chaque((i,at,T,c)=>{
  if(at(0).lw==='ni'&&SUJ.has(at(-1).lw)&&estFini(at(1))&&!nomSeul(at(1)))c(at(0),'n’y')}));
regle('dans_den','homophones','« d’en » (d’en bas, d’en haut) ; « dans » est suivi d’un nom complet.',chaque((i,at,T,c)=>{
  if(at(0).lw==='dans'&&/^(?:bas|haut|face)$/.test(at(1).lw)&&(finProp(at(2))||gram(at(2))))c(at(0),'d’en')}));
regle('den_dans','homophones','« dans » indique l’intérieur ; « d’en » précède un verbe ou « haut », « bas ».',chaque((i,at,T,c)=>{
  if(at(0).lw==="d'"&&at(1).lw==='en'&&/^(?:la|le|les|l'|un|une|des|ses|ces|mes|tes|son|sa|mon|ma|ton|ta|ce|cette|cet|nos|vos|leur|leurs|notre|votre)$/.test(at(2).lw)&&nom(at(3)))c({s:at(0).s,e:at(1).e,w:at(0).w},'dans')}));
regle('ca_sa','homophones','« sa » marque la possession ; « ça » remplace « cela ».',chaque((i,at,T,c)=>{
  if(at(0).lw!=='ça')return;const n=at(1),g=gn(n,/:N\b/);if(nom(n)&&!adj(n)&&!gram(n)&&!ppas(n)&&g.f&&!g.m&&g.s&&a1(at(-1),/:V|:R\b/)&&!at(-1).suf&&(!estFini(n)||PREP.has(at(2).lw)||finProp(at(2))))c(at(0),'sa')}));
regle('plus_tot','homophones','« plus tôt » s’oppose à « plus tard » ; « plutôt » signifie « de préférence ».',chaque((i,at,T,c)=>{
  if(at(0).lw!=='plutôt')return;const n=at(2);if(/^qu[e']$/.test(at(1).lw)&&(/^(?:prévu|coutume|ordinaire)$/.test(n.lw)||n.lw==="d'"&&/^(?:habitude|ordinaire)$/.test(at(3).lw)||n.lw==='de'&&at(3).lw==='coutume')||at(-1).lw==='jours'||/^(?:heures?|minutes?|semaines?|mois|ans|années?)$/.test(at(-1).lw))c(at(0),'plus tôt')}));
regle('mest_mets','homophones','« mets » est le verbe mettre.',chaque((i,at,T,c)=>{
  if(at(0).lw==="m'"&&at(1).lw==='est'&&at(-1).lw==='je'&&(DETS.has(at(2).lw)||DETP.has(at(2).lw)))c({s:at(0).s,e:at(1).e,w:at(0).w},'mets')}));
regle('du_avoir','homophones','« dû » (devoir) prend un accent ; « du » = de + le.',chaque((i,at,T,c)=>{
  if(at(0).lw==='du'&&AVOIR(at(-1))&&(inf(at(1))&&!nom(at(1))||CLIT.has(at(1).lw)&&inf(at(2))&&!DETS.has(at(1).lw)))c(at(0),'dû')}));
regle('sur_certain','homophones','« sûr » (certain) prend un accent ; « sur » indique la position.',chaque((i,at,T,c)=>{
  if(!/^surs?$|^sures?$/.test(at(0).lw))return;const fx=at(0).lw.replace('sur','sûr');
  if((vEtat(at(-1))&&estFini(at(-1))||/^(?:bien|pas|plus|très)$/.test(at(-1).lw)&&(vEtat(at(-2))||at(-1).lw==='bien'))&&(finProp(at(1))||/^qu[e']$|^d[e']$/.test(at(1).lw)))c(at(0),fx)}));

const ETRE_OU=/^(?:moi|toi|lui|nous|vous|eux|un|une|le|la|l'|les|des|pour|trop|bien|vrai|ainsi|ça|alors|toujours|jamais|à|ma|ta|sa|mon|ton|son|notre)$/;
regle('ces_cest','homophones','« c’est » = cela est ; « ces » et « ses » accompagnent un nom pluriel.',chaque((i,at,T,c)=>{
  if(/^[cs]es$/.test(at(0).lw)&&ETRE_OU.test(at(1).lw)&&!/^(?:de|d')$/.test(at(-1).lw)&&!/^(?:à|bien)$/.test(at(1).lw)||/^[cs]es$/.test(at(0).lw)&&at(1).lw==='bien'&&!nom(at(2)))c(at(0),'c’est')}));
regle('se_ce','homophones','« ce » montre ou annonce (ce matin, ce qu’il) ; « se » accompagne un verbe.',chaque((i,at,T,c)=>{
  if(at(1).lw==='tort')return;if(at(0).lw!=='se')return;const n=at(1);if(/^(?:que|qu'|qui|dont|à)$/.test(n.lw)&&!(n.lw==='à')||nomSeul(n)&&gn(n,/:N/).m&&gn(n,/:N/).s||/^(?:n'|ne)$/.test(n.lw)&&ETRE(at(2))||ETRE(n)&&!ppas(at(2))&&!estAdv(at(2))&&debut(at(-1))&&at(-1).lw!==',')c(at(0),'ce')}));
regle('ce_se','homophones','« se » accompagne un verbe pronominal ; « ce » accompagne un nom.',chaque((i,at,T,c)=>{
  if(at(0).lw!=='ce')return;const v=at(1);if(finiSeul(v)&&!/^(?:être|devoir|pouvoir|sembler|faire|dire)$/.test(lemme(v))&&!v.suf&&(SUJ3.has(at(-1).lw)||nom(at(-1))||at(-1).maj||at(-1).lw==='ne'))c(at(0),'se')}));
regle('ont_on','homophones','« on » est un pronom sujet ; « ont » est le verbe avoir.',chaque((i,at,T,c)=>{
  if(at(0).lw==='ont'&&(debut(at(-1))||/^(?:que|qu'|quand|si|où|mais|et|comme|lorsqu')$/.test(at(-1).lw))&&(finiSeul(at(1))&&pers(at(1),'3s')||NE.has(at(1).lw)||CLIT.has(at(1).lw)&&estFini(at(2))))c(at(0),'on')}));
regle('sont_son','homophones','« son » marque la possession ; « sont » est le verbe être.',chaque((i,at,T,c)=>{
  if(at(0).lw!=='sont'||at(0).suf)return;const p=at(-1),n=at(1);if((finiSeul(p)&&!vEtat(p)||/^(?:de|à|dans|avec|sur|sous|pour|par|sans|chez|vers)$/.test(p.lw))&&nom(n)&&!ppas(n)&&gn(n,/:N/).s)c(at(0),'son')}));
regle('son_sont','homophones','« sont » est le verbe être ; « son » accompagne un nom.',chaque((i,at,T,c)=>{
  if(at(0).lw!=='son')return;const p=at(-1),n=at(1);if((/^(?:ils|elles|ce|qui)$/.test(p.lw)||p.lw==='où'&&ppas(n)&&!nom(n)||nom(p)&&gn(p,/:N/).p&&(DETP.has(at(-2).lw)))&&(ppas(n)&&!nom(n)||tous(n,/:A\b|:Q\b/)&&!nom(at(2))||PREP.has(n.lw)||/^(?:pas|plus|là|très|trop|tous|toutes|déjà|encore|toujours|jamais)$/.test(n.lw)))c(at(0),'sont')}));
regle('a_accent','homophones','« à » est une préposition ; « a » est le verbe avoir (on peut dire « avait »).',chaque((i,at,T,c)=>{
  if(at(0).lw!=='a'||at(0).suf||at(0).maj)return;const p=at(-1),n=at(1);if(!(finiSeul(p)||inf(p)||ppas(p)&&AVOIR(at(-2)))||nom(p)||!(DETS.has(n.lw)||DETP.has(n.lw)||inf(n)&&!nom(n)))return;
  for(let j=i-1;j>=0&&!debut(T[j]);j--)if(/^(?:qui|que|qu'|dont|où|ce)$/.test(T[j].lw))return;c(at(0),'à')}));
regle('a_verbe','homophones','« a » est le verbe avoir (on peut dire « avait ») ; « à » est une préposition.',chaque((i,at,T,c)=>{
  if(at(0).lw!=='à')return;const p=at(-1);if(!(/^(?:il|elle|on|n'|qui|ça|cela|y|l'|m'|t'|lui)$/.test(p.lw)||nom(p)&&!a1(p,/:V/)&&DETS.has(at(-2).lw)&&debut(at(-3))))return;if(p.lw==='lui'||p.lw==='elle'&&!debut(at(-2)))return;
  const j=i+1+(estAdv(at(1))?1:0),q=T[j]||VIDE;if(ppas(q)&&!nom(q)&&!inf(q)&&!gram(q))c(at(0),'a')}));
regle('il_et','homophones','« est » est le verbe être ; « et » relie deux éléments.',chaque((i,at,T,c)=>{
  if(at(0).lw==='et'&&(/^(?:il|on|c')$/.test(at(-1).lw)||at(-1).lw==='elle'&&debut(at(-2))&&(ppas(at(1))&&!nom(at(1))||/^(?:très|trop|si|plus|toujours|encore|déjà|là)$/.test(at(1).lw)))&&!SUJ.has(at(1).lw))c(at(0),'est')}));
regle('peu_peut','homophones','« peut » est le verbe pouvoir ; « peu » = pas beaucoup.',chaque((i,at,T,c)=>{
  if(at(0).lw==='peu'&&(NE.has(at(-1).lw)||/^(?:il|elle|on|qui)$/.test(at(-1).lw)&&(inf(at(1))&&!nom(at(1))||CLIT.has(at(1).lw)&&inf(at(2)))))c(at(0),'peut')}));
regle('quelle_exclam','homophones','« quelle » accompagne un nom ; « qu’elle » = que + elle, devant un verbe.',chaque((i,at,T,c)=>{
  if(at(0).lw!=="qu'"||!/^elles?$/.test(at(1).lw)||!debut(at(-1)))return;const n=at(2);const N=adj(n)&&nom(at(3))&&!estFini(n)||nom(n)&&!estFini(n)&&!gram(n)||nom(n)&&ETRE(at(3));if(N)c({s:at(0).s,e:at(1).e,w:at(0).w},at(1).lw==='elles'?'quelles':'quelle')}));
regle('ou_infinitif','homophones','« où » indique le lieu : ne pas savoir où aller.',chaque((i,at,T,c)=>{
  if(at(0).lw!=='ou'||!inf(at(1))||nom(at(1)))return;const p=at(-1),v=/^(?:pas|plus|jamais|trop|bien)$/.test(p.lw)?at(-2):p;if(lemmes(v).some(x=>DEMANDE.test(x))&&!inf(v))c(at(0),'où')}));
regle('mets_mais','homophones','« mais » marque l’opposition ; « mets » est le verbe mettre ou un plat.',chaque((i,at,T,c)=>{
  if(/^(?:mets|met|mes)$/.test(at(0).lw)&&debut(at(-1))&&(SUJ.has(at(1).lw)&&!/^(?:nous|vous|l')$/.test(at(1).lw)||/^(?:personne|rien|pourquoi|où|comment|quand|si|alors|non|oui)$/.test(at(1).lw)&&!nomSeul(at(1))||at(1).lw==='personne')&&!at(0).suf)c(at(0),'mais')}));
regle('tout_ce','homophones','« Tout ce qui », « tout ce que » : « tout » reste au singulier.',chaque((i,at,T,c)=>{if(/^tous$/.test(at(0).lw)&&!/^(?:à|de|pour|par|chez|vous|nous|les)$/.test(at(-1).lw)&&at(1).lw==='ce'&&/^(?:qui|que|qu'|dont)$/.test(at(2).lw))c(at(0),'tout')}));
regle('quant_quand','homophones','« quand » = lorsque ; « quant » est toujours suivi de « à ».',chaque((i,at,T,c)=>{
  if(at(0).lw==='quant'&&!/^(?:à|au|aux)$/.test(at(1).lw))return c(at(0),'quand');
  if(at(0).lw==='quand'&&/^(?:à|au|aux)$/.test(at(1).lw)&&(/^(?:moi|toi|lui|elle|nous|vous|eux|elles)$/.test(at(2).lw)||(debut(at(-1))&&(at(1).lw==='aux'||DETS.has(at(2).lw)))))return c(at(0),'quant');
  if(at(0).lw==='quand'&&/^(?:penser|dire)$/.test(lemme(at(1)))&&/^-(?:tu|vous)$/.test(at(1).suf)&&at(2).lw==='?')c(at(0),'qu’en')}));
regle('quelque_soit','homophones','« quel que soit » s’écrit en trois mots et s’accorde avec le nom.',chaque((i,at,T,c)=>{
  if(!/^quel(?:le)?s?ques?$|^quelques?$/.test(at(0).lw)||!/^(?:soit|soient|fût|fussent)$/.test(at(1).lw))return;const g=groupe(T,i+2);const f=g&&g.g==='f',p=/ent$/.test(at(1).lw);c({s:at(0).s,e:at(1).e,w:at(0).w},'quel'+(f?'le':'')+(p?'s':'')+' que '+at(1).lw)}));
regle('pres_pret','homophones','« prêt à » = disposé à ; « près de » = à côté de, sur le point de.',chaque((i,at,T,c)=>{
  if(at(0).lw!=='près'||at(1).lw!=='à'||!(vEtat(at(-1))||estAdv(at(-1))&&vEtat(at(-2))))return;const s=sujetDe(T,i);c(at(0),'prêt'+(s.g==='f'?'e':'')+(s.n==='p'?'s':''))}));

/* « tort » (dommage, contraire de raison) et « tord » (verbe tordre) : « réparer ton tord », « il a tord », « à tord », « il se tort de rire » */
regle('tort_tord','homophones','« tort » = contraire de raison, dommage ; « tord » est le verbe tordre (on peut dire « tordait »).',chaque((i,at,T,c)=>{
  const k=at(0),p=at(-1),q=at(-2);
  if(/^tords?$/.test(k.lw)){const pl=/s$/.test(k.lw);
    if(/^(?:mon|ton|son|notre|votre|un|ce|quel|aucun|du|au|grand|petit|seul|moindre)$/.test(p.lw)||/^(?:mes|tes|ses|nos|vos|leurs|des|ces|aux|quelques)$/.test(p.lw)||p.lw==='le'&&(inf(q)||/^(?:pour|par|de|sur|dans|avec|sans|à)$/.test(q.lw)||debut(q))&&!SUJ.has(q.lw)||p.lw==='leur'&&(inf(q)||/^(?:pour|par|de|sur|dans|avec|sans|à)$/.test(q.lw))&&!det(at(1))||p.lw==='les'&&inf(q))return c(k,/^(?:mes|tes|ses|nos|vos|leurs|des|ces|aux|quelques|les)$/.test(p.lw)?'torts':'tort');
    if(p.lw==='à'&&!SUJ.has(at(1).lw))return c(k,'tort');
    let j=-1;while(estAdv(at(j))||/^(?:pas|plus|point|jamais|bien|tout|grand)$/.test(at(j).lw))j--;if(/^(?:avoir|donner|faire)$/.test(lemme(at(j)))&&!pl)return c(k,'tort')}
  if(/^torts?$/.test(k.lw)){let j=-1;while(/^(?:me|m'|te|t'|se|s'|nous|vous|lui|leur|le|la|l'|les)$/.test(at(j).lw)&&j>-4)j--;if(/^(?:il|elle|on)$/.test(at(j).lw)&&k.lw==='tort')return c(k,'tord');if(/^(?:je|tu)$/.test(at(j).lw))return c(k,'tords')}}));

/* ===== accents qui changent le mot ===== */
const CONFUS=[
 ['tache',/^(?:difficile|ardue|ingrate|délicate|impossible|quotidienne|immense|urgente|simple|facile|importante|pénible)$/,'tâche','« tâche » = travail ; « tache » = salissure.'],
 ['taches',/^(?:difficiles|ardues|ingrates|délicates|quotidiennes|urgentes|simples|pénibles|ménagères)$/,'tâches','« tâche » = travail ; « tache » = salissure.'],
 ['tâche',/^(?:de|d')$/,'tache','« tache » = salissure ; « tâche » = travail.',/^(?:sang|vin|encre|graisse|café|rousseur|soleil|boue|naissance|lumière|huile|couleur)$/],
 ['tâches',/^(?:de|d')$/,'taches','« tache » = salissure ; « tâche » = travail.',/^(?:sang|vin|encre|graisse|café|rousseur|soleil|boue|naissance|lumière|huile|couleur)$/]];
regle('tache_tache','accents','« tâche » = travail ; « tache » = salissure.',chaque((i,at,T,c)=>{
  for(const[w,suiv,fx,,apres]of CONFUS)if(at(0).lw===w&&suiv.test(at(1).lw)&&(!apres||apres.test(at(2).lw)))return c(at(0),fx);
  if(/^taches?$/.test(at(0).lw)&&DETS.has(at(-1).lw)&&/^(?:accomplir|remplir|achever|terminer|confier|mener)$/.test(lemme(at(-2))))c(at(0),at(0).lw.replace('a','â'))}));
regle('bailler','accents','« bâiller » = ouvrir la bouche de sommeil (avec un accent circonflexe).',chaque((i,at,T,c)=>{
  if(/^baill(?:a|ait|aient|er|é|èrent|e|ant)$/.test(at(0).lw)&&!/^(?:des|les|belle|à)$/.test(at(1).lw)&&!/^(?:la|lui|me|te|vous)$/.test(at(-1).lw))c(at(0),'bâ'+at(0).lw.slice(2))}));
regle('cote_cote','accents','« côté » = flanc, bord ; « cote » = mesure ; « côte » = rivage, os.',chaque((i,at,T,c)=>{
  if(/^cot[eé]$/.test(at(0).lw)&&/^(?:à|de|du|autre|ce|chaque)$/.test(at(-1).lw)&&(/^(?:de|du|d'|des)$/.test(at(1).lw)||finProp(at(1))||/^(?:ce|chaque|autre)$/.test(at(-1).lw)))c(at(0),'côté')}));

/* ===== accord sujet-verbe ===== */
regle('sujet_verbe','accord sujet-verbe','Le verbe s’accorde avec son sujet, même éloigné.',(T,c)=>{
  for(let i=0;i<T.length;i++){const p=T[i-1]||VIDE;
    if(!(debut(p)||/^(?:mais|que|qu'|quand|lorsque|lorsqu'|si|car|puis|alors|comme)$/.test(p.lw)))continue;
    if(p.lw==='que'&&/^(?:plus|moins|autant|aussi|plutôt|tel|même)$/.test((T[i-2]||VIDE).lw))continue;
    let nb,j,un=false;const k=T[i];
    if(/^(?:chacun|chacune|aucun|aucune|personne)$/.test(k.lw)){nb='s';un=true;j=complements(T,i+1)}
    else{const g=groupe(T,i);if(!g||COLLECTIF.has(g.noyau.lw)||/^(?:tous|toutes)$/.test(k.lw))continue;nb=g.n;j=complements(T,g.fin)}
    if(/^des$/.test(k.lw)&&!debut(p))continue;
    if(p.lw===','&&i>1)continue;                                       // énumération ou apposition
    const j0=j;j=saute(T,j,NE);j=saute(T,j,CLIT);const v=T[j]||VIDE;
    if(!finiSeul(v)||v.suf||v.maj)continue;if(j===j0&&!un&&T[j-1]&&T[j-1].ponct)continue;
    const bon=nb==='p'?'3p':'3s',faux=nb==='p'?'3s':'3p';if(pers(v,bon)||!pers(v,faux))continue;
    if(nb==='s'&&/^(?:et|ou|ni)$/.test((T[j-1]||VIDE).lw))continue;
    const t=tempsDe(v),fx=conjugue(v,t,bon);if(fx&&fx!==v.lw)c(v,fx)}});
regle('sujet_inverse','accord sujet-verbe','Même placé après le verbe, le sujet commande l’accord.',(T,c)=>{
  for(let i=0;i<T.length;i++){if(!debut(T[i-1]||VIDE))continue;let j;const k=T[i];
    if(/^(?:là|ici|où|soudain|alors|là-bas|là-haut|partout)$/.test(k.lw)||k.lw==='là'&&k.suf)j=i+1;
    else if(/^(?:au|aux|dans|sur|sous|derrière|devant|à|près|contre|entre|autour|en|du|de)$/.test(k.lw)){j=complements(T,i);if(j===i){const g=groupe(T,i+1);if(!g)continue;j=complements(T,g.fin)}}else continue;
    const v=T[j]||VIDE;if(!finiSeul(v)||v.suf||!pers(v,'3s')||pers(v,'3p')||!lemmes(v).some(x=>INTRANS.test(x)))continue;
    const d=T[j+1]||VIDE;let pl=false;
    if(/^(?:les|des|deux|trois|quatre|cinq|six|dix|quelques|plusieurs|ses|mes|tes|nos|vos|leurs|ces)$/.test(d.lw)){const g=groupe(T,j+1);pl=!!g&&g.n==='p'&&!COLLECTIF.has(g.noyau.lw)&&!/^(?:heures|minutes|jours|ans|mois|fois|semaines|nuits|années)$/.test(g.noyau.lw)}
    else if(k.lw==='où'&&lemme(v)==='être'&&ppas(d)&&gn(d).p&&!gn(d).s)pl=true;
    if(pl){const fx=conjugue(v,tempsDe(v),'3p');if(fx)c(v,fx)}}});
regle('qui_relatif','accord sujet-verbe','Après « qui », le verbe s’accorde avec l’antécédent : nous qui avons, vous qui avez.',chaque((i,at,T,c)=>{
  if(at(0).lw!=='qui')return;const p={moi:'1s',toi:'2s',nous:'1p',vous:'2p',eux:'3p',ceux:'3p',celles:'3p',celui:'3s',celle:'3s'}[at(-1).lw];if(!p||at(-1).suf)return;
  if(/^(?:nous|vous|moi|toi|eux)$/.test(at(-1).lw)&&!(/^(?:est|était|sera|sont|fut|serait|c'|mais|et)$/.test(at(-2).lw)||debut(at(-2))))return;
  const j=saute(T,saute(T,i+1,NE),CLIT),v=T[j]||VIDE;if(!finiSeul(v)||pers(v,p))return;const fx=conjugue(v,tempsDe(v),p);if(fx)c(v,fx)}));
regle('vous_verbe','accord sujet-verbe','Avec « vous », le verbe se termine en général par -ez ; avec « nous », par -ons.',chaque((i,at,T,c)=>{
  const p={vous:'2p',nous:'1p'}[at(0).lw];if(!p||!(debut(at(-1))&&!/^[,»]$/.test(at(-1).lw)||/^(?:mais|quand|si|car|lorsque)$/.test(at(-1).lw)))return;
  const j=saute(T,saute(T,i+1,NE),CLIT),v=T[j]||VIDE;if(T[i+1]&&T[i+1].lw===at(0).lw&&!finiSeul(v))return;if(!finiSeul(v)||v.suf||pers(v,p)||!(pers(v,'3s')||pers(v,'3p')||pers(v,'1s')))return;
  const fx=conjugue(v,tempsDe(v),p);if(fx)c(v,fx)}));

regle('sujet_coordonne','accord sujet-verbe','Deux sujets reliés par « et » demandent un verbe au pluriel.',(T,c)=>{
  for(let i=0;i<T.length;i++){if(!debut(T[i-1]||VIDE))continue;const un=j=>{const g=groupe(T,j);if(g)return complements(T,g.fin);const k=T[j]||VIDE;return k.maj&&!k.ponct&&!gram(k)&&!SUJ.has(k.lw)&&(j>0&&!debut(T[j-1]||VIDE)||!mor(k.lw).length)?j+1:0};
    let j=un(i);if(!j||(T[j]||VIDE).lw!=='et'||/^(?:des|du|de|d')$/.test((T[j+1]||VIDE).lw)&&T.slice(i,j).some(x=>/^(?:des|du|de|d')$/.test(x.lw))||T.slice(i,j).some(x=>x.w==='MM'))continue;j=un(j+1);if(!j)continue;j=saute(T,saute(T,j,NE),CLIT);const v=T[j]||VIDE;if(!finiSeul(v)||v.suf||pers(v,'3p')||!pers(v,'3s'))continue;const fx=conjugue(v,tempsDe(v),'3p');if(fx)c(v,fx)}});
regle('sujet_que','accord sujet-verbe','Le verbe s’accorde avec le nom qui précède « que », pas avec le sujet de la relative.',(T,c)=>{
  for(let i=0;i<T.length;i++){if(!debut(T[i-1]||VIDE)||(T[i-1]||VIDE).lw===',')continue;const g=groupe(T,i);if(!g||COLLECTIF.has(g.noyau.lw))continue;let j=complements(T,g.fin);if(!/^qu[e']$/.test((T[j]||VIDE).lw))continue;j++;if(!SUJ.has((T[j]||VIDE).lw))continue;
    j=saute(T,saute(T,j+1,NE),CLIT);if(!estFini(T[j]||VIDE))continue;const aux=AVOIR(T[j]);j++;if(aux&&ppas(T[j]||VIDE))j++;j=saute(T,j,NE);const v=T[j]||VIDE;if(!(finiSeul(v)||/^(?:est|était|a)$/.test(v.lw))||v.suf)continue;
    const bon=g.n==='p'?'3p':'3s';if(pers(v,bon)||!pers(v,g.n==='p'?'3s':'3p'))continue;const fx=conjugue(v,tempsDe(v),bon);if(fx)c(v,fx)}});

/* ===== participe passé ===== */
regle('pp_avoir','participe passé','Avec « avoir », le participe ne s’accorde jamais avec le sujet.',chaque((i,at,T,c)=>{
  if(!(SUJ.has(at(0).lw)||at(0).maj&&!gram(at(0))&&(debut(at(-1))||!at(0).m.length)&&AVOIR(at(1))&&!DETP.has(at(0).lw)&&!DETS.has(at(0).lw))||!(debut(at(-1))||/^(?:mais|et|puis|car|quand|si|alors)$/.test(at(-1).lw)))return;let j=saute(T,i+1,NE);if(!AVOIR(T[j]||VIDE)||/^(?:nous|vous)$/.test(at(0).lw)&&!pers(T[j],at(0).lw==='nous'?'1p':'2p'))return;j++;while(estAdv(T[j]||VIDE))j++;const q=T[j]||VIDE;if(!ppas(q)||nom(q)&&!/ée?s?$/.test(q.lw)||/^(?:à|de|du)$/.test((T[j-1]||VIDE).lw))return;
  if(nom(q)&&!(DETS.has((T[j+1]||VIDE).lw)))return;const a=gn(q,/:Q\b/);if(!(a.m&&a.s)){const fx=accorde(q,'m','s');if(fx)c(q,fx)}}));
regle('pp_apposition','participe passé','Placé entre virgules, le participe s’accorde avec le nom qu’il décrit.',(T,c)=>{
  for(let i=0;i<T.length;i++){if(!debut(T[i-1]||VIDE)||(T[i-1]||VIDE).lw===',')continue;const g=groupe(T,i);if(!g||!g.g||COLLECTIF.has(g.noyau.lw)||(T[g.fin]||VIDE).lw!==',')continue;const q=T[g.fin+1]||VIDE,n=T[g.fin+2]||VIDE;
    if(!(ppas(q)||tous(q,/:A\b/))||nom(q)||gram(q)||!(finProp(n)||PREP.has(n.lw)))continue;const a=gn(q,/:[AQ]\b/);if(!a[g.g]||!a[g.n]){const fx=accorde(q,g.g,g.n);if(fx&&fx!==q.lw)c(q,fx)}}});
regle('pp_reflechi','participe passé','Avec « se », le participe s’accorde avec le sujet quand il n’y a pas de complément d’objet après.',chaque((i,at,T,c)=>{
  const g={elle:['f','s'],ils:['m','p'],elles:['f','p']}[at(0).lw];if(!g)return;let j=saute(T,i+1,NE);if(!T[j]||!/^s[e']$/.test(T[j].lw))return;j++;if(!ETRE(T[j]||VIDE))return;j++;while(estAdv(T[j]||VIDE))j++;
  const q=T[j]||VIDE,n=T[j+1]||VIDE;if(!ppas(q))return;const L=q.m.filter(x=>/:Q\b/.test(x)).map(x=>x.slice(1,x.indexOf('/')));
  if(L.some(x=>COI.has(x))){const fx=accorde(q,'m','s');if(fx&&fx!==q.lw)c(q,fx);return}
  if(!L.some(x=>REFLECHI.has(x))||/^(?:les|la|le|l'|un|une|des|ses|son|sa)$/.test(n.lw)||inf(n)&&!nom(n))return;
  const a=gn(q,/:Q\b/);if(!a[g[0]]||!a[g[1]]){const fx=accorde(q,...g);if(fx)c(q,fx)}}));
regle('pp_se_corps','participe passé','« Elle s’est lavé les mains » : le complément est placé après, le participe reste invariable.',chaque((i,at,T,c)=>{
  if(!/^s[e']$/.test(at(0).lw)||!ETRE(at(1)))return;const q=at(2);if(ppas(q)&&/^(?:les|la|le|l')$/.test(at(3).lw)&&CORPS.has(at(4).lw)){const a=gn(q,/:Q\b/);if(!(a.m&&a.s)){const fx=accorde(q,'m','s');if(fx)c(q,fx)}}}));
regle('pp_cod_repris','participe passé','Avec « avoir », le participe s’accorde avec le complément placé avant : la clé, il l’avait perdue.',(T,c)=>{
  for(let i=0;i<T.length;i++){if(!debut(T[i-1]||VIDE))continue;const g=groupe(T,i);if(!g||!g.g||COLLECTIF.has(g.noyau.lw))continue;let j=complements(T,g.fin);if((T[j]||VIDE).lw!==',')continue;j++;
    if(!SUJ.has((T[j]||VIDE).lw))continue;j=saute(T,j+1,NE);const o=T[j]||VIDE;if(o.lw!==(g.n==='p'?'les':"l'"))continue;if(!AVOIR(T[j+1]||VIDE))continue;j+=2;while(estAdv(T[j]||VIDE))j++;
    const q=T[j]||VIDE;if(!ppas(q)||inf(T[j+1]||VIDE)||/^(?:fait|laissé|pu|dû|voulu)$/.test(q.lw))continue;const a=gn(q,/:Q\b/);if(!a[g.g]||!a[g.n]){const fx=accorde(q,g.g,g.n);if(fx)c(q,fx)}}});
regle('pp_les','participe passé','Avec « avoir », le participe s’accorde avec « les » placé avant : il les a vus.',chaque((i,at,T,c)=>{
  if(at(0).lw!=='les'||!AVOIR(at(1))||!(SUJ.has(at(-1).lw)||NE.has(at(-1).lw)||at(-1).lw==='qui'||at(-1).maj))return;let j=i+2;while(estAdv(T[j]||VIDE))j++;const q=T[j]||VIDE,n=T[j+1]||VIDE;
  if(!ppas(q)||inf(n)||CLIT.has(n.lw)&&inf(T[j+2]||VIDE)||/^(?:fait|laissé)$/.test(q.lw)||gn(q,/:Q\b/).p)return;for(let k=i-1;k>=0&&k>i-9;k--)if(/^(?:pu|dû|su|voulu)$/.test(q.lw))return;c(q,accorde(q,'m','p'),accorde(q,'f','p'))}));
regle('pp_sommes','participe passé','Avec « nous sommes », le participe est au pluriel.',chaque((i,at,T,c)=>{
  if(!ETRE(at(0))||!pers(at(0),'1p')||!/^(?:moi|toi|lui|elle|nous)$/.test(at(-1).lw))return;const q=T[i+1+(estAdv(at(1))?1:0)]||VIDE;if(ppas(q)&&(!nom(q)||q.lw==='parti')&&!gn(q,/:Q\b/).p)c(q,accorde(q,'m','p'),accorde(q,'f','p'))}));
regle('pp_se_suite','participe passé','Avec « se », le participe s’accorde avec le sujet, même s’il est loin.',chaque((i,at,T,c)=>{
  if(!/^s[e']$/.test(at(0).lw)||!ETRE(at(1))||!pers(at(1),'3p')||at(-1).lw!=='et')return;const q=at(2),n=at(3);if(!ppas(q)||gn(q,/:Q\b/).p||!q.m.some(x=>/:Q\b/.test(x)&&REFLECHI.has(x.slice(1,x.indexOf('/'))))||!finProp(n)&&!PREP.has(n.lw))return;const g=sujetDe(T,i-1).g;c(q,accorde(q,g||'m','p'),g?'':accorde(q,'f','p'))}));
regle('pp_que','participe passé','Avec « avoir », le participe s’accorde avec le complément placé avant (« que »).',(T,c)=>{
  for(let i=0;i<T.length;i++){const p=T[i-1]||VIDE;if(/^(?:de|d'|du|des)$/.test(p.lw)||/^des$/.test(T[i].lw)&&!debut(p)&&!a1(p,/:V/))continue;const g=groupe(T,i);if(!g||!g.g&&g.n!=='p'||COLLECTIF.has(g.noyau.lw)||/^(?:temps|fois)$/.test(g.noyau.lw)||/^(?:ans|années|mois|jours|semaines|heures|minutes)$/.test(g.noyau.lw)&&!/^(?:les|ces|des|ses|mes|tes|nos|vos|leurs)$/.test(T[i].lw))continue;let j=g.fin;if(!/^qu[e']$/.test((T[j]||VIDE).lw)||T[j-1].maj||TEMPSN.test(g.noyau.lw)&&g.n==='s')continue;const compl=g.n==='s'&&COMPLETIVE.test(g.noyau.lw);j++;
    const s=T[j]||VIDE;if(s.ponct)continue;if(SUJ.has(s.lw)||s.maj)j++;else{const h=groupe(T,j);if(!h)continue;j=h.fin}
    j=saute(T,saute(T,j,NE),CLIT);if(!AVOIR(T[j]||VIDE)||/^(?:l'|le|la|les)$/.test(T[j-1].lw))continue;j=advs(T,j+1);while(estAdv(T[j]||VIDE))j++;
    const q=T[j]||VIDE,n=T[j+1]||VIDE;if(!ppas(q)||inf(n)||/^(?:à|de|d'|que|qu')$/.test(n.lw)||/^eue?s?$/.test(q.lw)&&det(n)||compl&&!finProp(n))continue;
    const L=lemme(q,/:Q\b/);if(/^(?:falloir|pouvoir|vouloir|devoir|courir|coûter|valoir|dormir|marcher|vivre|durer|régner|peser|croire|savoir|dire|penser|laisser)$/.test(L)||L==='faire'&&s.lw==='il'&&/^(?:chaleur|chaleurs|froid|temps|nuit|orage|orages|tempête|vent|journée)$/.test(g.noyau.lw)||/^(?:il|elle)$/.test(s.lw)&&L==='avoir')continue;
    const a=gn(q,/:Q\b/);if(!g.g){if(!a.p)c(q,accorde(q,'m','p'),accorde(q,'f','p'))}else if(!a[g.g]||!a[g.n]){const fx=accorde(q,g.g,g.n);if(fx)c(q,fx)}}});
/* « ce que je t'avais confié » : « ce » est masculin singulier, quel que soit le sujet */
const AQUI=mots('promettre raconter confier dire donner offrir écrire demander apporter envoyer prêter expliquer avouer cacher conter proposer refuser révéler répéter répondre reprocher ordonner conseiller permettre défendre interdire enseigner apprendre annoncer assurer accorder destiner léguer transmettre remettre voler arracher inspirer suggérer indiquer souhaiter jurer réclamer devoir procurer fournir imposer infliger pardonner signaler affirmer certifier');
regle('pp_ce_que','participe passé','Avec « ce que », le participe reste au masculin singulier : « ce que j’ai vu ».',(T,c)=>{
  for(let i=0;i<T.length-3;i++){if(T[i].lw!=='ce'||!/^qu[e']$/.test(T[i+1].lw)||/(?:^|-)est$/.test((T[i-1]||VIDE).lw)&&(T[i].suf||/^-/.test(T[i].w)))continue;let j=i+2;const s=T[j];if(s.ponct)continue;
    if(SUJ.has(s.lw)||s.maj||/^(?:nul|personne|chacun|tout|rien)$/.test(s.lw))j++;else if(!CLIT.has(s.lw)&&!NE.has(s.lw)&&!AVOIR(s)){const h=groupe(T,j);if(!h)continue;j=h.fin}
    const d=j;j=saute(T,saute(T,j,NE),CLIT);const cl=T.slice(d,j).map(k=>k.lw);if(!AVOIR(T[j]||VIDE)||cl.some(y=>/^(?:l'|le|la|les|en|s'|se)$/.test(y)))continue;
    const per=cl.some(y=>/^(?:me|m'|te|t'|nous|vous)$/.test(y));const dou=per&&/^(?:à|de|en|parce|jusqu'à)$/.test((T[i-1]||VIDE).lw);   // « de ce que je t'ai trompée » : « ce » n'est le complément que si la personne est « à qui »
    
    j=advs(T,j+1);while(estAdv(T[j]||VIDE))j++;const q=T[j]||VIDE,n=T[j+1]||VIDE,a=gn(q,/:Q\b/);if(!ppas(q)||nom(q)&&!per&&/^(?:de|d')$/.test(n.lw)||inf(n)||/^(?:été|eu)$/.test(n.lw)||/^(?:de|d')$/.test(n.lw)&&!(per&&AQUI.has(lemme(q,/:Q\b/))&&!inf(T[j+2]||VIDE))||a.m&&a.s)continue;
    if(dou&&!AQUI.has(lemme(q,/:Q\b/)))continue;if(per&&/^(?:rendre|faire|laisser|appeler|nommer|croire|voir|trouver|tromper|blesser|frapper|aimer|aider)$/.test(lemme(q,/:Q\b/)))continue;const f=accorde(q,'m','s');if(f)c(q,f)}});
/* « elle se sentait soulager » : un état, donc un participe ; l'infinitif passif (« gagner par le sommeil ») reste possible, d'où le simple doute */
const ETATSV=mots("soulager fatiguer épuiser rassurer gêner troubler humilier vexer blesser flatter menacer déprimer apaiser réconforter délivrer libérer abandonner trahir oublier isoler perturber agacer énerver accabler bouleverser dépasser désorienter effrayer étonner exaspérer fasciner frustrer harasser intimider intriguer irriter obliger offenser oppresser paralyser piéger préoccuper ravir rejeter surprendre tourmenter vider encourager décourager désemparer décontenancer embarrasser émerveiller enchanter attrister choquer contrarier décevoir désoler détacher animer captiver charmer stupéfier terrifier terroriser égarer enfermer amuser ennuyer inquiéter passionner résigner lasser amoindrir diviser déchirer exciter calmer attirer concerner protéger respecter valoriser motiver stresser angoisser");
regle('etat_infinitif','conjugaison','Après « se sentir », « sembler » ou « paraître », un état s’écrit avec le participe : « elle se sentait soulagée » (comme « prise »).',chaque((i,at,T,c)=>{
  const k=at(0);if(!/(?:er|ir|re)$/.test(k.lw)||!inf(k)||!ETATSV.has(lemme(k,/:Y\b/)))return;let j=i-1;while(j>0&&(estAdv(T[j])||ADV2.has(T[j].lw)||/^(?:si|très|tout|toute|trop|assez|plus|moins|un|peu)$/.test(T[j].lw)))j--;const v=T[j]||VIDE;if(!estFini(v)||!lemmes(v).some(y=>/^(?:sentir|sembler|paraître)$/.test(y)))return;
  const sentir=lemmes(v).includes('sentir');if(sentir&&!/^(?:se|me|te|s'|m'|t'|nous|vous)$/.test(at0(T,j-1).lw))return;const n=at(1);if(!finProp(n)&&!/^(?:et|de|d'|depuis|comme|quand|lorsque|maintenant|malgré)$/.test(n.lw)||!sentir&&/^(?:de|d'|et)$/.test(n.lw)&&!/^(?:étonner|soulager|épuiser|fatiguer|surprendre|ravir|embarrasser)$/.test(lemme(k,/:Y\b/)))return;
  let z=j-1;while(z>0&&(CLIT.has(T[z].lw)||NE.has(T[z].lw)))z--;const s=at0(T,z).lw,N=/^(?:il|elle|ils|elles|on|je|j'|tu|nous|vous)$/.test(s)?null:nomsAvant(T,z+1),g=/^elles?$/.test(s)?'f':N&&N[0]&&N[0].g||'m',p=/^(?:ils|elles|nous)$/.test(s)||pers(v,'3p')&&!pers(v,'3s')?'p':'s';
  const b=lemme(k,/:Y\b/),pp=k.lw.endsWith('er')?k.lw.slice(0,-2)+'é':b==='surprendre'?'surpris':b==='décevoir'?'déçu':b==='ravir'?'ravi':'';if(!pp||!mor(pp).length)return;const e=(G,P)=>G==='m'&&P==='s'?pp:pp+(G==='f'?'e':'')+(P==='p'&&!(G==='m'&&/s$/.test(pp))?'s':'');
  c(k,...[e(g,p),(/^(?:je|j'|tu|on|nous|vous)$/.test(s)||N&&N[0]&&!N[0].g)&&e('f',p)].filter(Boolean))}));
regle('pp_quel','participe passé','« Quelle erreur j’ai faite » : le complément est avant, le participe s’accorde.',chaque((i,at,T,c)=>{
  const k=at(0).lw,combien=k==='combien'&&/^d[e']$/.test(at(1).lw);if(!combien&&!/^quel(?:le)?s?$/.test(k))return;let j=i+(combien?2:1);if(adj(T[j]||VIDE)&&nom(T[j+1]||VIDE))j++;const N=T[j]||VIDE;if(!nom(N)||/^(?:fois|temps|heure|heures)$/.test(N.lw))return;
  const n=combien||/s$/.test(k)?'p':'s',G=gn(N,/:N/),g=/elle/.test(k)?'f':k!=='combien'?'m':G.f&&!G.m?'f':G.m&&!G.f?'m':'';if(!g||!G[n])return;j++;let v=T[j]||VIDE;if(SUJ.has(v.lw)){j=saute(T,saute(T,j+1,NE),CLIT);v=T[j]||VIDE;if(!AVOIR(v))return}else if(!(AVOIR(v)&&v.suf))return;
  j++;while(estAdv(T[j]||VIDE))j++;const q=T[j]||VIDE,x=T[j+1]||VIDE;if(!ppas(q)||inf(x)||/^(?:à|de|d'|que|qu')$/.test(x.lw)||/^(?:avoir|pouvoir|vouloir|devoir|falloir|dire|croire|penser)$/.test(lemme(q,/:Q\b/))&&lemme(q,/:Q\b/)!=='avoir')return;const a=gn(q,/:Q\b/);if(!a[g]||!a[n]){const fx=accorde(q,g,n);if(fx)c(q,fx)}}));
regle('coord','participe passé','Deux adjectifs ou participes reliés par « et » s’accordent avec le même nom.',chaque((i,at,T,c)=>{
  if(at(0).lw!=='et')return;const a=at(-1),b=at(1);if(!(finProp(at(2))||gram(at(2)))||!(adj(b)||ppas(b))||nom(b)&&!ppas(b)||estFini(b)&&!ppas(b))return;
  const v=at(-2);if(!vEtat(v)||!estFini(v))return;const x=gn(a,/:[AQ]\b/),y=gn(b,/:[AQ]\b/);
  if(pers(v,'3p')&&!pers(v,'3s')&&!y.p&&!(COULEUR.test(a.lw)&&COULEUR.test(b.lw))){const g=sujetDe(T,i).g||(x.f&&!x.m?'f':'m'),fx=accorde(b,g,'p');if(fx&&fx!==b.lw)c(b,fx)}}));
regle('rue_mouillee','participe passé','L’adjectif ou le participe s’accorde avec le sujet du verbe être.',(T,c)=>{
  for(let i=0;i<T.length;i++){const p=T[i-1]||VIDE;if(!(debut(p)||/^(?:mais|quand|lorsque|car|comme)$/.test(p.lw)))continue;
    const g=groupe(T,i);if(!g||!g.g||COLLECTIF.has(g.noyau.lw))continue;let j=g.fin;const s=T[j]||VIDE;if(/^(?:de|du|des|d')$/.test(s.lw)&&g.g==='m'&&gn(g.noyau,/:N/).f)continue;j=saute(T,complements(T,j),NE);
    let v=T[j]||VIDE;if(AVOIR(v)&&(T[j+1]||VIDE).lw==='été'&&pers(v,g.n==='p'?'3p':'3s'))j++;else if(!estFini(v)||!vEtat(v)||!pers(v,g.n==='p'?'3p':'3s'))continue;
    let k=j+1;while(estAdv(T[k]||VIDE)||NEG.has((T[k]||VIDE).lw))k++;
    for(let n=0;n<2;n++){const q=T[k]||VIDE;if(!(adj(q)||ppas(q))||nom(q)&&!tous(q,/:A\b|:V/)||gram(q)||inf(q))break;const a=gn(q,/:[AQ]\b/);
      if(q.lw==='l'||!(finProp(T[k+1]||VIDE)||gram(T[k+1]||VIDE)))break;
      if(!a[g.g]||!a[g.n]){const fx=accorde(q,g.g,g.n);if(fx&&fx!==q.lw)c(q,fx)}
      if((T[k+1]||VIDE).lw!=='et')break;k+=2}}});

/* ===== adjectif, déterminant ===== */
regle('adj_etre','adjectif','L’adjectif s’accorde avec le nom : sa voix était douce.',(T,c)=>{
  for(let i=0;i<T.length;i++){const p=T[i-1]||VIDE;if(!(debut(p)||/^(?:mais|quand|car|que|comme)$/.test(p.lw)))continue;const g=groupe(T,i);if(!g||!g.g||COLLECTIF.has(g.noyau.lw))continue;
    const j=saute(T,g.fin,NE),v=T[j]||VIDE;if(!estFini(v)||!vEtat(v)||!pers(v,g.n==='p'?'3p':'3s'))continue;let k=j+1;while(estAdv(T[k]||VIDE))k++;
    const q=T[k]||VIDE;if(!adj(q)||a1(q,/:G\b/)||nom(q)&&!tous(q,/:A\b|:W\b|:V/)||estFini(q)&&!ppas(q)||!(finProp(T[k+1]||VIDE)||gram(T[k+1]||VIDE)))continue;
    const a=gn(q,/:[AQ]\b/);if(g.g==='f'&&!a.f&&a.m||g.g==='m'&&!a.m&&a.f){const fx=accorde(q,g.g,g.n);if(fx)c(q,fx)}}});
regle('adj_epithete','adjectif','L’adjectif s’accorde avec le nom qu’il accompagne.',chaque((i,at,T,c)=>{
  if(!/^(?:un|une)$/.test(at(0).lw)||!finiSeul(at(-1)))return;const n=at(1),q=at(2);if(!nom(n)||adj(n)||estFini(n)||!adj(q)||nom(q)||gram(q)||!(PREP.has(at(3).lw)||finProp(at(3))))return;
  const g=at(0).lw==='un'?'m':'f',a=gn(q,/:A\b|:Q\b/);if(gn(n,/:N/)[g]&&!a[g]){const fx=accorde(q,g,'s');if(fx)c(q,fx)}}));
regle('epithete','adjectif','L’adjectif prend le genre et le nombre du nom qu’il accompagne.',(T,c)=>{
  for(let i=0;i<T.length;i++){const p=T[i-1]||VIDE;if(/^(?:et|ou|ni|,)$/.test(p.lw))continue;const cdn=/^(?:de|d')$/.test(p.lw)||/^des$/.test(T[i].lw)&&!debut(p);const g=groupe(T,i);if(!g||!g.g||COLLECTIF.has(g.noyau.lw)||/^(?:heures?|minutes?|jours?|ans|années?|mois|semaines?|fois|soirs?|matins?|mètres|pas|francs|nuits?)$/.test(g.noyau.lw))continue;
    for(let j=i+1;j<g.fin;j++){const k=T[j];if(k===g.noyau||!adj(k)||nom(k)||gram(k)||estFini(k)&&!ppas(k))continue;if(COULEUR.test(k.lw)&&adj(T[j+1]||VIDE))break;const a=gn(k,/:[AQ]\b/);
      if(j<T.indexOf(g.noyau)&&!a[g.n]||j>T.indexOf(g.noyau)&&!cdn&&!/ant$/.test(k.lw)&&!(PREP.has(p.lw)&&g.n==='s'&&!a.s)&&(!a[g.g]||!a[g.n])&&(finProp(T[g.fin]||VIDE)||gram(T[g.fin]||VIDE)||estFini(T[g.fin]||VIDE))&&g.fin-T.indexOf(g.noyau)===2){const fx=accorde(k,g.g,g.n);if(fx&&fx!==k.lw)c(k,fx)}}}});
regle('de_grands','adjectif','Devant un nom pluriel, l’adjectif est aussi au pluriel : de grands yeux.',chaque((i,at,T,c)=>{
  if(at(0).lw!=='de')return;const q=at(1),n=at(2);if(!adj(q)||gram(q)||!/^(?:grande?|petite?|longue?|vieux|vieille|jeune|gros|grosse|belle|haute?|large|mauvaise?|nouvelle|fine?|lourde?|profonde?|sombre|étrange|énorme|immense|ancienne?|premier|première)$/.test(q.lw)||!nom(n)||estFini(n)&&!gn(n,/:N/).p)return;const g=gn(n,/:N/);if(!g.p||g.s)return;const a=gn(q,/:A\b/);if(!a.p){const fx=accorde(q,g.f&&!g.m?'f':'m','p');if(fx)c(q,fx)}}));
regle('tous_toutes','adjectif','« tout » s’accorde avec le nom : tous les hommes, toutes les portes.',chaque((i,at,T,c)=>{
  if(!/^tou(?:t|te|s|tes)$/.test(at(0).lw))return;const g=groupe(T,i+1);if(!g||!g.g||!/^(?:le|la|l'|les|ces|cette|ce|cet|mes|tes|ses|nos|vos|leurs|mon|ma|ton|ta|son|sa)$/.test(at(1).lw))return;
  const bon=g.n==='p'?(g.g==='f'?'toutes':'tous'):(g.g==='f'?'toute':'tout');if(at(0).lw===bon)return;
  if(at(0).lw==='tout'&&!/^(?:les)$/.test(at(1).lw)&&(a1(at(-1),/:V/)||at(-1).lw===','))return;                // « il a tout, sa vie… »
  if(at(0).lw==='tous'&&!debut(at(-1))&&g.n==='s')return;if(g.n==='s'&&/^tous|toutes$/.test(at(0).lw))return;
  if(/^tou(?:s|tes)$/.test(at(0).lw)&&!debut(at(-1))&&!PREP.has(at(-1).lw))return;c(at(0),bon)}));

/* ===== conjugaison ===== */
regle('futur_je','conjugaison','Le futur à « je » se termine par -rai ; -rais est le conditionnel.',(T,c)=>{
  if(T.some(k=>/^(?:si|s'|sinon|pourrais|aimerais|voudrais)$/.test(k.lw)))return;
  for(let i=0;i<T.length;i++){if(!/^(?:demain|bientôt|après-demain)$/.test(T[i].lw)||!debut(T[i-1]||VIDE))continue;let j=i+1;if((T[j]||VIDE).lw===',')j++;if(!/^j[e']$/.test((T[j]||VIDE).lw))continue;
    const v=T[saute(T,saute(T,j+1,NE),CLIT)]||VIDE;if(v.m.length&&temps(v,'K')&&!temps(v,'If')){const fx=conjugue(v,'If','1s');if(fx)c(v,fx)}}});
regle('futur_passe','conjugaison','Dans un récit au passé, l’action est au passé simple : il courut, il mourut.',chaque((i,at,T,c)=>{
  const s=at(0);if(!/^(?:il|elle|on|ils|elles)$/.test(s.lw)||!(debut(at(-1))))return;const p=/s$/.test(s.lw)?'3p':'3s';const v=at(1);if(!tous(v,/:If\b/))return;
  for(let j=i+2;j<T.length&&!/^[.;:!?…]$/.test(T[j].lw);j++)if(T[j].lw==='et'&&T[j+1]){const k=T[saute(T,j+1,CLIT)]||VIDE;if(finiSeul(k)&&temps(k,'Is')&&!temps(k,'Ip')&&pers(k,p)){const fx=conjugue(v,'Is',p);if(fx)c(v,fx);return}}}));
regle('modal_inf','conjugaison','Après pouvoir, devoir, vouloir, falloir, aller, le verbe est à l’infinitif.',chaque((i,at,T,c)=>{
  const m=at(0);if(!lemmes(m).some(x=>MODAL.test(x))||!(estFini(m)||inf(m))||nom(m)&&!SUJ.has(at(-1).lw)||m.suf||m.lw==='puis'&&at(-1).lw!=='je')return;
  let j=i+1;while(/^(?:pas|plus|jamais|bien|encore|aussi|rien)$/.test((T[j]||VIDE).lw))j++;const j1=j;j=saute(T,j,CLIT);const clit=j>j1;const v=T[j]||VIDE;
  if(!a1(v,/:V/)||inf(v)||nom(v)&&!clit||gram(v)||v.suf)return;if(!(tous(v,/:Q\b/)||clit&&ppas(v)&&!adj(v)||/é$/.test(v.lw)&&ppas(v)&&!/^(?:aller|savoir)$/.test(lemme(m))||clit&&ppas(v)&&/^(?:pouvoir|devoir|vouloir|falloir|oser)$/.test(lemme(m))))return;
  if(/^(?:la|le|les|leur)$/.test((T[j-1]||VIDE).lw)&&(nom(v)||adj(v)&&nom(T[j+1]||VIDE)))return;const fx=lemme(v,/:Q\b/);if(fx&&fx!==v.lw)c(v,fx)}));
regle('prep_inf','conjugaison','Après « à », « de », « pour », « sans », le verbe est à l’infinitif.',chaque((i,at,T,c)=>{
  const p=at(0);if(/^(?:commencer|chercher|parvenir|réussir|hésiter|continuer|mettre|apprendre|arriver)$/.test(lemme(at(-1)))&&p.lw==='à'){const v=at(1);if(gram(v))return;if(finiSeul(v)||ppas(v)&&!nom(v)&&!inf(v)){const fx=lemme(v);if(fx)return c(v,fx)}}
  if(/^d[e']$/.test(p.lw)&&/^(?:venir|arrêter|cesser|essayer|tenter|finir|refuser|décider|oublier|éviter|promettre|craindre)$/.test(lemme(at(-1)))&&!nom(at(-1))){const v=at(1);if(ppas(v)&&/é$/.test(v.lw)&&!(nom(v)&&!ppas(v))){const fx=lemme(v,/:Q\b/);if(fx)c(v,fx)}}}));
regle('sans_verbe','orthographe','Après « sans », on attend un nom ou un infinitif.',chaque((i,at,T,c)=>{
  if(at(0).lw==='sans'&&tous(at(1),/:V/)&&estFini(at(1))&&!inf(at(1))&&!/[ée]e?s?$/.test(at(1).lw)&&!CLIT.has(at(1).lw)&&!SUJ3.has(at(-1).lw)&&!NE.has(at(-1).lw)){const v=at(1);c(v,...(SUGG?proches(v.lw,w=>mor(w).some(x=>/:N\b|:Y\b/.test(x))).slice(0,5):[]))}}));
regle('subj_tu','conjugaison','Après « il faut que », « pour que », « bien que », le verbe est au subjonctif.',chaque((i,at,T,c)=>{
  const s=at(0);const p={je:'1s',"j'":'1s',tu:'2s',il:'3s',elle:'3s',on:'3s',nous:'1p',vous:'2p',ils:'3p',elles:'3p'}[s.lw];if(!p||!/^qu[e']$/.test(at(-1).lw))return;
  const a=at(-2);if(!(/^(?:avant|afin|jusqu'à)$/.test(a.lw)||a.lw==='bien'&&(debut(at(-3))||/^(?:et|mais)$/.test(at(-3).lw))||a.lw==='pour'||a.lw==='sans'||lemmes(a).includes('falloir')&&estFini(a)))return;
  const v=T[saute(T,saute(T,i+1,NE),CLIT)]||VIDE;if(!finiSeul(v)&&!(v.lw==='est'||v.lw==='a'))return;if(temps(v,'Sp|Sq'))return;
  if(v.lw==='est'&&p==='2s'&&/^(?:confiance|peur|raison|faim|soif|honte|froid|chaud|tort|besoin|envie)$/.test(T[T.indexOf(v)+1]?.lw))return c(v,'aies');
  const fx=conjugue(v,'Sp',p);if(fx&&fx!==v.lw)c(v,fx)}));

/* ===== concordance des temps ===== */
regle('futur_dans_passe','concordance des temps','Après un verbe au passé, le futur devient un conditionnel : il savait qu’elle viendrait.',chaque((i,at,T,c)=>{
  if(!/^qu[e']$/.test(at(0).lw))return;let j=i-1;if(/^(?:sûre?s?|certaine?s?|persuadée?s?|convaincue?s?)$/.test(T[j]?.lw)&&ETRE(T[j-1]||VIDE))j--;
  const m=T[j]||VIDE;if(!temps(m,'Iq|Is')||temps(m,'Ip')||!(lemmes(m).some(x=>DIRE_PASSE.test(x))||j<i-1))return;
  let k=i+1;const s=T[k]||VIDE;let p={je:'1s',"j'":'1s',tu:'2s',il:'3s',elle:'3s',on:'3s',nous:'1p',vous:'2p',ils:'3p',elles:'3p',ça:'3s',cela:'3s',tout:'3s',rien:'3s',personne:'3s'}[s.lw];
  if(p)k++;else{const g=groupe(T,k);if(g){p=g.n==='p'?'3p':'3s';k=complements(T,g.fin)}else if(s.maj){p='3s';k++}else return}
  const v=T[saute(T,saute(T,k,NE),CLIT)]||VIDE;if(v.m.length&&temps(v,'If')&&!temps(v,'K|Iq')){const fx=conjugue(v,'K',p);if(fx)c(v,fx)}}));
regle('si_conditionnel','concordance des temps','Les « si » n’aiment pas les « -rais » : si j’avais, si tu venais.',chaque((i,at,T,c)=>{
  if(!/^(?:si|s')$/.test(at(0).lw))return;const p=at(-1);if(!(debut(p)||/^(?:comme|même|et|mais|car|que|sauf)$/.test(p.lw))||p.lw==='même'&&a1(at(-2),/:V/))return;
  const s=at(1),q={je:'1s',"j'":'1s',tu:'2s',il:'3s',elle:'3s',on:'3s',nous:'1p',vous:'2p',ils:'3p',elles:'3p'}[s.lw];if(!q)return;
  const v=T[saute(T,saute(T,i+2,NE),CLIT)]||VIDE;const k=v.m.find(x=>/:K\b/.test(x));if(!k||temps(v,'If'))return;const fx=forme(k.slice(1,k.indexOf('/')),'Iq',q);if(fx)c(v,fx)}));

/* ===== négation (le récit seulement : à l'oral, dans un dialogue, « ne » tombe naturellement) ===== */
const avecNe=(v,w)=>(/^[aeiouyéèêàâîôûh]/i.test(v.lw)?'n’':'ne ')+w;
regle('negation','négation','Dans le récit, la négation est complète : ne… pas, ne… plus, ne… jamais, ne… rien.',(T,c,txt,dial)=>{
  for(let i=1;i<T.length;i++){const n=T[i];if(!/^(?:pas|plus|jamais|rien|guère)$/.test(n.lw))continue;const v=T[i-1];if(!estFini(v)||nom(v)&&!(SUJ.has((T[i-2]||VIDE).lw)||CLIT.has((T[i-2]||VIDE).lw))||dial(v.s)||v.suf)continue;
    let k=i-1;while(k>0&&CLIT.has(T[k-1].lw)&&!(SUJ.has(T[k-1].lw)&&(debut(T[k-2]||VIDE)||/^(?:mais|quand|que|et)$/.test((T[k-2]||VIDE).lw))))k--;
    const d=T[k-1]||VIDE;if(NE.has(d.lw))continue;if(!(SUJ.has(d.lw)||SUJ3.has(d.lw)||d.lw==='qui'||nom(d)&&!d.ponct||d.maj))continue;
    let nie=false;for(let j=k-1;j>=0&&!/^[.;:!?…,]$/.test(T[j].lw);j--)if(/^(?:ne|n'|sans|ni)$/.test(T[j].lw))nie=true;if(nie)continue;
    const a=T[i+1]||VIDE,b=T[i+2]||VIDE;
    if(n.lw==='pas'&&(a.lw==='à'&&b.lw==='pas'||a.lw==='de'&&/^(?:géant|côté|course|loup|deux|danse)$/.test(b.lw)))continue;
    if(n.lw==='jamais'&&(temps(v,'Sp|Sq')||/^(?:si|que)$/.test((T[i-2]||VIDE).lw)))continue;
    if(n.lw==='plus'&&!(finProp(a)&&!/^,$/.test(a.lw)&&!CLIT.has((T[i-2]||VIDE).lw)||/^(?:depuis|jamais|rien|personne|envie|aucun|aucune)$/.test(a.lw)||lemme(v)==='être'&&/^(?:des|un|une|le|la)$/.test(a.lw)))continue;
    if(n.lw==='plus'){let cmp=false;for(let j=i+1;j<i+6&&T[j];j++)if(/^qu[e']$/.test(T[j].lw))cmp=true;if(cmp)continue}
    const o=T[k],deb=o.s,txtv=txt.slice(deb,n.e);c({s:deb,e:n.e,w:'x'},avecNe(o,txtv))}});
regle('personne_ne','négation','« Personne » et « rien » sujets demandent « ne » : personne ne bougeait.',chaque((i,at,T,c,)=>{
  if(/^(?:personne|rien)$/.test(at(0).lw)&&debut(at(-1))&&!/^[,—–«]$/.test(at(-1).lw)){const v=at(1);if(finiSeul(v)&&pers(v,'3s')&&!v.suf)c(v,avecNe(v,v.w))}}));
regle('on_n_a','homophones','« on n’ » : à l’oral, la négation s’entend mal entre « on » et une voyelle.',(T,c,txt,dial)=>{
  for(let i=0;i<T.length;i++){const v=T[i+1]||VIDE;if(T[i].lw!=='on'||!estFini(v)||!/^[aeiouéèêh]/.test(v.lw)||dial(v.s)||v.suf)continue;const n=T[i+2]||VIDE;
    if(/^(?:pas|jamais|rien|guère|aucun|aucune)$/.test(n.lw)&&!(n.lw==='pas'&&(T[i+3]||VIDE).lw==='à'))c({s:T[i].s,e:v.e,w:T[i].w},'on n’'+v.w)}});

/* ===== impropriétés ===== */
regle('eruption','impropriété','« Faire irruption » = entrer brusquement ; une éruption est celle d’un volcan.',chaque((i,at,T,c)=>{if(at(0).lw==='éruption'&&lemme(at(-1))==='faire')c(at(0),'irruption')}));
regle('recouvrer','impropriété','« Recouvrer » = retrouver (la vue, la santé) ; « recouvrir » = couvrir.',chaque((i,at,T,c)=>{
  if(lemmes(at(0)).includes('recouvrir')&&/^(?:la|sa|ses|l'|son|ma|mes)$/.test(at(1).lw)&&/^(?:vue|santé|liberté|mémoire|forces|raison|ouïe|parole|calme|esprits|usage)$/.test(at(2).lw)){
    const k=at(0);const fx=ppas(k)&&AVOIR(at(-1))?'recouvré':inf(k)?'recouvrer':conjugue({m:['>recouvrer/:V']},tempsDe(k),['3s','3p','1s','2s','1p','2p'].find(p=>pers(k,p))||'3s');if(fx)c(k,fx)}}));
regle('cest_dont','impropriété','« C’est de cela que je parle » : « de » est déjà exprimé, « dont » ferait doublon.',chaque((i,at,T,c)=>{
  if(at(0).lw!=='dont')return;let j=i-1,n=0;while(j>=0&&n<5&&!T[j].ponct){if(/^(?:de|d'|du)$/.test(T[j].lw)&&/^(?:est|était|sera|serait|fut)$/.test((T[j-1]||VIDE).lw)&&(T[j-2]||VIDE).lw==="c'"||/^(?:de|d'|du)$/.test(T[j].lw)&&(T[j-1]||VIDE).lw==='était'&&(T[j-2]||VIDE).lw==='ce'){c(at(0),'que');return}j--;n++}}));
regle('chien_a','impropriété','L’appartenance se marque avec « de » : le chien de mon frère.',(T,c)=>{
  for(let i=0;i<T.length;i++){if(!debut(T[i-1]||VIDE))continue;const g=groupe(T,i);if(!g)continue;const a=T[g.fin]||VIDE,d=T[g.fin+1]||VIDE,n=T[g.fin+2]||VIDE,v=T[saute(T,saute(T,g.fin+3,NE),CLIT)]||VIDE;
    if(a.lw==='à'&&/^(?:mon|ton|son|ma|ta|sa|notre|votre|leur)$/.test(d.lw)&&nom(n)&&!CORPS.has(n.lw)&&(PARENT.has(n.lw)||/^(?:mère|sœur|tante|cousine|voisine|amie|femme|fille|nièce|grand-mère|copine)$/.test(n.lw))&&estFini(v)&&!nom(v))c(a,'de')}});
regle('aller_coiffeur','impropriété','On va « chez » une personne, « à » un lieu.',chaque((i,at,T,c)=>{
  if(at(0).lw!=='au'||!METIER.has(at(1).lw))return;let j=i-1;if(lemmes(T[j]||VIDE).some(x=>/^(?:aller|partir|courir|retourner|passer|rendre|filer|emmener|conduire)$/.test(x)))c(at(0),'chez le')}));
regle('faute_de','impropriété','« Faute de » : faute de temps, faute de preuves.',chaque((i,at,T,c)=>{if(at(0).lw==='faute'&&at(1).lw==='à'&&debut(at(-1))&&nom(at(2))&&!DETS.has(at(2).lw))c(at(1),/^[aeiouéèêhœ]/.test(at(2).lw)?'d’':'de')}));
regle('savoir_gre','impropriété','On dit « savoir gré » : je vous saurais gré.',chaque((i,at,T,c)=>{
  if(at(0).lw!=='gré'||!/^(?:de|d'|,|\.)$/.test(at(1).lw)&&!finProp(at(1)))return;const v=at(-1);if(lemme(v)==='être'&&estFini(v)&&CLIT.has(at(-2).lw)){const p=['1s','3s','2s','1p','2p','3p'].find(p=>pers(v,p)),fx=forme('savoir',tempsDe(v),p);if(fx)c(v,fx)}}));
regle('averer','impropriété','« S’avérer » contient déjà « vrai » : « se révéla vrai ».',chaque((i,at,T,c)=>{
  if(at(0).lw!=="s'"||lemme(at(1))!=='avérer'||!/^vraie?s?$/.test(at(2).lw))return;const v=at(1),p=['3s','3p','1s'].find(p=>pers(v,p)),fx=p&&forme('révéler',tempsDe(v),p);if(fx)c({s:at(0).s,e:at(2).e,w:'x'},'se '+fx+' '+at(2).w)}));
regle('rappeler_de','impropriété','On se rappelle quelque chose, mais on se souvient de quelque chose.',chaque((i,at,T,c)=>{
  if(!/^(?:me|m'|te|t'|se|s'|nous|vous)$/.test(at(-1).lw)||lemme(at(0))!=='rappeler'||!/^(?:de|du|des|d')$/.test(at(1).lw))return;const n=at(2);
  if(at(1).lw==='du')return c({s:at(0).s,e:at(1).e,w:at(0).w},at(0).w+' le');if(at(1).lw==='des')return c({s:at(0).s,e:at(1).e,w:at(0).w},at(0).w+' les');
  if(DETS.has(n.lw)||DETP.has(n.lw))c({s:at(0).s,e:at(1).e,w:at(0).w},at(0).w)}));
regle('pallier_a','impropriété','« Pallier » se construit sans « à » : pallier un manque.',chaque((i,at,T,c)=>{
  if(lemme(at(0))!=='pallier'||!a1(at(0),/:V/))return;const f={à:'',au:' le',aux:' les'}[at(1).lw];if(f!=null)c({s:at(0).s,e:at(1).e,w:at(0).w},at(0).w+f)}));
regle('pleonasme','impropriété','Pléonasme : le verbe contient déjà cette idée.',chaque((i,at,T,c)=>{
  const L=[[/^(?:monter|grimper)$/,['en','haut']],[/^descendre$/,['en','bas']],[/^sortir$/,['dehors']],[/^(?:reculer)$/,['en','arrière']],[/^avancer$/,['en','avant']],[/^(?:prévoir|préparer|prévenir)$/,['à',"l'",'avance']],[/^(?:prévoir)$/,["d'",'avance']],[/^(?:réunir|rassembler|regrouper|collaborer|cohabiter)$/,['ensemble']],[/^répéter$/,['encore','une','fois']]];
  if(!a1(at(0),/:V/)||at(0).suf)return;for(const[v,s]of L)if(lemmes(at(0)).some(x=>v.test(x))&&s.every((x,n)=>at(n+1).lw===x)&&!/^(?:de|d'|du|des)$/.test(at(s.length+1).lw))c({s:at(0).s,e:at(s.length).e,w:at(0).w},at(0).w)}));
regle('chercher_apres','impropriété','« Chercher » se construit directement : chercher son chien.',chaque((i,at,T,c)=>{if(lemme(at(0))==='chercher'&&at(1).lw==='après'&&(DETS.has(at(2).lw)||DETP.has(at(2).lw)||/^(?:lui|elle|eux|moi|toi)$/.test(at(2).lw)))c({s:at(0).s,e:at(1).e,w:at(0).w},at(0).w)}));
regle('sense_cense','impropriété','« Censé » = supposé ; « sensé » = qui a du bon sens.',chaque((i,at,T,c)=>{if(/^sensée?s?$/.test(at(0).lw)&&(inf(at(1))||CLIT.has(at(1).lw)||at(1).lw==='ne'))c(at(0),'c'+at(0).lw.slice(1))}));
/* expressions figées : [motif, correction, explication, catégorie] */
const FIGE=[
 ["d'ors? et déjà","d’ores et déjà",'« D’ores et déjà » = dès maintenant.'],['comme même','quand même','« Quand même » = malgré tout.'],['malgré que','bien que','« Malgré » se construit avec un nom ; devant un verbe : « bien que ».'],["malgré qu'","bien qu’",'« Malgré » se construit avec un nom ; devant un verbe : « bien que ».'],
 ["au jour d'aujourd'hui","aujourd’hui",'Pléonasme : « aujourd’hui » suffit.'],['sans dessus dessous','sens dessus dessous','« Sens dessus dessous » = à l’envers.'],['en temps que','en tant que','« En tant que » = en qualité de.'],['voir même','voire','« Voire » signifie déjà « et même ».'],
 ['voire même','voire','« Voire » signifie déjà « et même ».'],['soi-disante?s?','soi-disant','« Soi-disant » est invariable.'],['(?:ect|etc)(?:\\.\\.+|…)','etc.','« Etc. » s’écrit avec un seul point.','typographie'],['ect\\.?','etc.','« Etc. » = et cetera.'],['en terme de','en termes de','Toujours au pluriel : « en termes de ».'],['entrain de','en train de','« En train de » s’écrit en trois mots.'],["en l'occurence","en l’occurrence",'« Occurrence » prend deux c et deux r.'],['par soucis de','par souci de','« Souci » est au singulier.'],
 ['(avoir|a|avait|ai|ont|avaient) à faire à','$1 affaire à','« Avoir affaire à quelqu’un ».'],['(fait|faisait|font|faisaient|faire|fit|firent|faisant) partis?','$1 partie','« Faire partie de ».'],['un espèce','une espèce','« Espèce » est toujours féminin.'],['quoique ce soit','quoi que ce soit','« Quoi que ce soit » = n’importe quoi.'],
 ['soi disant','soi-disant','Avec un trait d’union, invariable.',"trait d'union"],['vis à vis','vis-à-vis','Avec des traits d’union.',"trait d'union"],['de part en par','de part en part','« De part en part » = d’un côté à l’autre.'],["n'importe qu'elle","n’importe quelle",'« Quelle » accompagne un nom.','homophones'],
 ['a fortiorie?','a fortiori','Orthographe.'],['d’avantages? de','davantage de','« Davantage » = plus.','homophones'],['au dépend de','aux dépens de','« Aux dépens de ».'],['au dépends de','aux dépens de','« Aux dépens de ».'],['tant pis pour moi même','tant pis pour moi-même','Trait d’union.',"trait d'union"],
 ['ceux si','ceux-ci','Trait d’union.',"trait d'union"],['à priori','a priori','Locution latine, sans accent.','accents'],['(?<!ne )peut être que','peut-être que','« Peut-être » = probablement.',"trait d'union"],['tout les (jours|soirs|matins|deux|trois|autres|hommes|gens)','tous les $1','« Tous » devant un nom pluriel.','adjectif'],
].map(([m,f,e,k])=>[new RegExp('(?<![\\p{L}-])'+m.replace(/['’]/g,"['’]").replace(/ /g,'[  ]')+'(?![\\p{L}-])','giu'),f,e,k||'impropriété']);

/* ===== trait d'union ===== */
regle('imperatif_pronom',"trait d'union",'À l’impératif, le pronom se relie par un trait d’union : laisse-la, dis-moi.',chaque((i,at,T,c)=>{
  if(!debut(at(-1))||at(-1).lw===','||at(0).suf||!a1(at(0),/:E\b/)||/^\p{Lu}/u.test(at(0).w)&&mor(at(0).w).some(y=>/:M[12P]/.test(y))||nom(at(0))&&!/^(?:laisse|donne|montre|garde|regarde|demande)$/.test(at(0).lw))return;const p=at(1),n=at(2);
  if(/^(?:moi|toi|le|la|les|lui)$/.test(p.lw)&&!p.suf&&(finProp(n)||/^(?:moi|toi|le|la|les|lui)$/.test(p.lw)&&adj(n)&&!nom(n)&&(finProp(at(3)))))c({s:at(0).s,e:p.e,w:at(0).w},at(0).w+'-'+p.w)}));

/* ===== majuscules ===== */
const VILLES=/^(?:paris|lyon|marseille|londres|rome|venise|madrid|berlin|bruxelles|genève|bordeaux|toulouse|strasbourg|nantes|lille|vienne|moscou|tokyo|milan|florence|naples|lisbonne|athènes|prague|amsterdam|montréal|québec)$/;
const LANGUES=/^(?:Anglais|Français|Espagnol|Allemand|Italien|Russe|Chinois|Japonais|Arabe|Portugais|Breton|Latin|Grec|Coréen)$/;
regle('ville_majuscule','majuscules','Les noms de villes prennent une majuscule.',chaque((i,at,T,c)=>{
  if(!at(0).maj&&VILLES.test(at(0).lw)&&/^(?:vers|à|de|dans|pour|jusqu'à|depuis|quitter|quitta|quittait|rejoindre|rejoignit)$/.test(at(-1).lw)&&!adj(at(1)))c(at(0),at(0).w[0].toUpperCase()+at(0).w.slice(1))}));
const PAYS=/^(?:france|italie|espagne|angleterre|allemagne|russie|chine|grèce|belgique|égypte|afrique|europe|asie|amérique|irlande|écosse|bretagne|normandie|provence|autriche|pologne|algérie|turquie|inde|norvège|suède|australie|argentine|corse|sicile)$/;
regle('pays_majuscule','majuscules','Les noms de pays et de régions prennent une majuscule.',chaque((i,at,T,c)=>{if(!at(0).maj&&PAYS.test(at(0).lw)&&/^(?:en|d'|de|l'|la)$/.test(at(-1).lw)&&!(/^(?:la|l'|de|d')$/.test(at(-1).lw)&&nom(at(0))&&!/^(?:france|italie|espagne|angleterre|allemagne|russie|afrique|europe|asie|amérique)$/.test(at(0).lw)))c(at(0),at(0).w[0].toUpperCase()+at(0).w.slice(1))}));
regle('jour_minuscule','majuscules','Les jours et les mois s’écrivent sans majuscule.',chaque((i,at,T,c)=>{if(/^(?:Lundi|Mardi|Mercredi|Jeudi|Vendredi|Samedi|Dimanche|Janvier|Février|Mars|Avril|Mai|Juin|Juillet|Août|Septembre|Octobre|Novembre|Décembre)$/.test(at(0).w)&&!debut(at(-1))&&!at(-1).maj&&!at(1).maj&&!(/^(?:Mars|Avril|Mai|Vendredi)$/.test(at(0).w)&&!/^(?:en|de|le|mois)$/.test(at(-1).lw)))c({s:at(0).s,e:at(0).e,w:'x'},at(0).w.toLowerCase())}));
regle('e_majuscule','majuscules','Les majuscules portent aussi leurs accents : É, À, Ê.',chaque((i,at,T,c)=>{const k=at(0);if(!/^[EA]\p{Ll}/u.test(k.w)||BON(k.lw)&&k.m.length)return;for(const a of k.w[0]==='E'?'ÉÊÈ':'ÂÀ'){const x=a+k.w.slice(1);if(BON(x.toLowerCase())&&mor(x.toLowerCase()).length)return c({s:k.s,e:k.e,w:'x'},x)}}));
regle('phrase_majuscule','majuscules','Une phrase commence par une majuscule.',(T,c,t)=>{
  const k=T[0];if(k&&!k.ponct&&!k.maj&&/^\p{Ll}/u.test(k.w)&&/[.!?…]\s*$/.test(t)&&T.length>3)c({s:k.s,e:k.e,w:'x'},k.w[0].toUpperCase()+k.w.slice(1));
});
regle('langue_minuscule','majuscules','Les noms de langues s’écrivent sans majuscule : parler anglais.',chaque((i,at,T,c)=>{
  if(LANGUES.test(at(0).w)&&(lemmes(at(-1)).some(x=>/^(?:parler|apprendre|comprendre|baragouiner)$/.test(x))||at(-1).lw==='en'&&lemmes(at(-2)).some(x=>/^(?:parler|traduire|écrire|jurer|répondre|dire|crier|murmurer|chanter)$/.test(x))))c({s:at(0).s,e:at(0).e,w:'x'},at(0).w.toLowerCase())}));
regle('rue_minuscule','majuscules','« rue », « avenue », « place » prennent une minuscule dans une adresse.',chaque((i,at,T,c)=>{
  if(/^(?:Rue|Avenue|Place|Boulevard|Impasse|Quai)$/.test(at(0).w)&&/^(?:la|une|cette|l'|le|un|du|au)$/.test(at(-1).lw)&&/^(?:des|de|du|d')$/.test(at(1).lw))c({s:at(0).s,e:at(0).e,w:'x'},at(0).w.toLowerCase())}));

/* ================================================================
   RÈGLES DE STRUCTURE : elles raisonnent sur la proposition (un seul verbe conjugué, un sujet,
   un antécédent) et non sur des expressions. Mesure : node dev/tests/correction/injection.js
   ================================================================ */
const at0=(T,j)=>T[j]||VIDE;
/* saute les adverbes, locutions comprises : « à [tout de suite] choisi » */
const LOCADV=[['tout','de','suite'],['tout','à','coup'],['tout',"d'",'un','coup'],['tout','à','fait'],['peu','à','peu'],['à','peine'],["d'",'abord'],['sans','doute'],['en','effet'],['de','nouveau'],['un','peu'],['à','moitié'],['à','demi'],['à','la','fois'],['tout','de','même'],['quand','même'],['en','même','temps'],['au','moins'],['du','moins']];
const ADV2=mots("point peut-être aussitôt ensuite ainsi donc pourtant cependant maintenant longtemps ensemble même également là ici hier aujourd'hui demain alors puis dehors dedans partout ailleurs presque trop encore");
function advs(T,j){for(let n=0;n<4;n++){const l=LOCADV.find(a=>a.every((x,k)=>at0(T,j+k).lw===x));if(l){j+=l.length;continue}if(T[j]&&!T[j].suf&&(estAdv(T[j])||ADV2.has(T[j].lw)))j++;else break}return j}
const AUXV=/^(?:est|a|ai|as|es|suis|sont|ont|fut|fit|dit|fait|va|vont|était|avait|eut|sera|aura|put|dut|vit|mit|prit|vint|tint)$/;
const verbe=k=>!k.ponct&&estFini(k)&&(finiSeul(k)||AUXV.test(k.lw));
const REL=/^(?:que|qu'|qui|dont|où|quand|si|comme|lorsque|lorsqu'|puisque|puisqu'|quoique)$/,COO=/^(?:et|ou|mais|car|ni|or)$/;
/* verbe conjugué déjà présent à gauche dans la même proposition : {v: indice ou -1, b: mot qui ouvre la proposition} */
function clause(T,i){let v=-1;for(let j=i-1;j>=0;j--){const k=T[j];if(k.ponct||REL.test(k.lw)||COO.test(k.lw))return{v,b:k};if(v<0&&verbe(k))v=j}return{v,b:VIDE}}
const fort=k=>k.vide||/^[.!?…;:]$/.test(k.lw);
/* y a-t-il un verbe conjugué entre j et la fin de la phrase ? */
const verbeApres=(T,j)=>{for(;T[j]&&!fort(T[j]);j++)if(estFini(T[j])&&!nomSeul(T[j]))return true;return false};
const TEMPSN=/^(?:ans|années?|mois|jours?|semaines?|heures?|minutes?|secondes?|fois|soirs?|soirées?|matins?|matinées?|nuits?|temps|moments?|instants?|hivers?|étés?|siècles?|lendemain|veille|dimanches?|lundis?|mardis?|mercredis?|jeudis?|vendredis?|samedis?|mètres|pas|lieues|francs)$/;
const coll=k=>COLLECTIF.has(k.lw)||COLLECTIF.has(k.lw.split('-').pop());
const det=k=>DETS.has(k.lw)||DETP.has(k.lw);
/* noms pouvant être qualifiés à gauche de j : « des bottes en caoutchouc » → bottes ; « la porte de la maison » → maison, porte */
function nomsAvant(T,j){const L=[];j--;if(at0(T,j).lw===',')j--;
  for(let n=0;n<4;n++){let a=0;
    while(a<3&&(adj(at0(T,j))||ppas(at0(T,j))||estAdv(at0(T,j)))&&!nomSeul(at0(T,j))&&!det(at0(T,j-1))&&(nom(at0(T,j-1))||adj(at0(T,j-1))||/^(?:et|,)$/.test(at0(T,j-1).lw)||estAdv(at0(T,j-1)))){j--;a++;if(/^(?:et|,)$/.test(at0(T,j).lw)&&adj(at0(T,j-1)))j--}
    const N=at0(T,j);if(N.ponct){L.coupe=true;return L.length?L:null}
    if(N.maj&&/^d[e']$/.test(at0(T,j-1).lw)&&nom(at0(T,j-2))&&!verbe(at0(T,j-2))){L.push({k:N,n:'s',g:'',nu:true,nom:true});j-=2;continue}
    if(N.maj&&!debut(at0(T,j-1))){let q=j;while(at0(T,q-1).maj&&!at0(T,q-1).ponct||/^(?:de|d')$/.test(at0(T,q-1).lw)&&at0(T,q-2).maj)q--;if(nom(at0(T,q-1))&&!verbe(at0(T,q-1))&&det(at0(T,q-2))&&!at0(T,q-1).maj){j=q-1}}
    if(at0(T,j)!==N){n--;continue}
    if(N.maj&&!N.m.length||N.maj&&!debut(at0(T,j-1))&&!det(at0(T,j-1))){L.push({k:N,n:/^(?:les|des)$/.test(at0(T,j-1).lw)?'p':'s',g:'',nom:true,et:/^(?:et|ou|ni|,)$/.test(at0(T,j-1).lw)||at0(T,j-1).maj&&/^(?:et|ou|ni)$/.test(at0(T,j-2).lw)});return L}
    if(!nom(N)||gram(N)&&!det(at0(T,j-1)))return L.length?L:null;
    let d=j-1;while(d>=0&&(adj(T[d])||/^(?:plus|moins|très|si|trop|aussi)$/.test(T[d].lw))&&!det(T[d])&&!verbe(T[d]))d--;
    const D=at0(T,d),G=gn(N,/:N\b/),ct=/^(?:du|au|aux)$/.test(D.lw);
    if(det(D)||ct||/^(?:aucune?|quelque|telle?s?|quel(?:le)?s?)$/.test(D.lw)){
      const n=DETP.has(D.lw)||/s$|^aux$/.test(D.lw)?'p':'s',g=G.m&&!G.f||DETM.has(D.lw)||/^(?:du|au)$/.test(D.lw)?'m':G.f&&!G.m||DETF.has(D.lw)?'f':'';
      let p=at0(T,d-1);if(/^(?:pas|tout|toute|tous|toutes)$/.test(p.lw))p=at0(T,d-2);L.push({k:N,n,g,et:/^(?:et|ou|ni|,)$/.test(p.lw)});p=at0(T,d-1);
      if(ct||D.lw==='des'&&(nom(p)||adj(p))&&!verbe(p))j=d-1;else if(/^(?:de|d'|à|en|sur|sous|dans|avec|par|pour|contre|derrière|devant|chez|entre)$/.test(p.lw))j=d-2;else return L;
      if(/^(?:et|ou|ni)$/.test(at0(T,j).lw))L.coord=true;if(!nom(at0(T,j))&&!adj(at0(T,j))){L.coupe=verbe(at0(T,j))||ppas(at0(T,j))?'v':true;return L}continue}
    if(/^(?:de|d'|en|à|sans|par)$/.test(D.lw)&&(nom(at0(T,d-1))||adj(at0(T,d-1)))&&!verbe(at0(T,d-1))){L.push({k:N,n:G.p&&!G.s?'p':'s',g:G.m&&!G.f?'m':G.f&&!G.m?'f':'',nu:!(d<j-1&&G.p&&!G.s)});j=d-1;continue}
    if(/^(?:et|ou|ni)$/.test(D.lw)||/^(?:de|d'|en|à|sans|par)$/.test(D.lw)&&/^(?:et|ou|ni)$/.test(at0(T,d-1).lw))L.coord=true;
    L.push({k:N,n:G.p&&!G.s?'p':G.s&&!G.p?'s':'',g:G.m&&!G.f?'m':G.f&&!G.m?'f':'',sansDet:true});return L}
  return L}
/* antécédent de « qui » ou « que » placé en q : {n,g} si tous les candidats s'accordent, sinon null */
function antecedent(T,q){const p=at0(T,q-1),pr={ceux:'pm',eux:'pm',celles:'pf',celui:'sm',celle:'sf'}[p.lw];if(p.suf||p.lw==='eux'&&PREP.has(at0(T,q-2).lw))return null;if(pr)return{n:pr[0],g:pr[1]};
  const L=nomsAvant(T,q);if(!L||!L.length||L.coord||L.some(x=>coll(x.k))||p.lw===','&&(L.coupe===true||L.length>1&&new Set(L.map(x=>x.n)).size>1||T.slice(Math.max(0,q-12),q-1).some(k=>k.lw==='qui')))return null;const C=L.filter(x=>!x.nu);if(!C.length||C.some(x=>x.sansDet||!x.n))return null;
  const n=C[0].n,g=C[0].g;if(C.some(x=>x.n!==n)||n==='s'&&L.some(x=>x.n==='p')||n==='s'&&C.some(x=>x.et))return null;return{n,g:C.every(x=>x.g===g)?g:'',noyau:C[C.length-1].k}}

/* sujet nominal commençant en i : groupe, nom propre, pronom tonique, et leurs coordinations */
function sujetNominal(T,i){
  const un=j=>{const k=at0(T,j);if(/^(?:ceux|celles)$/.test(k.lw))return{n:'p',fin:complements(T,j+1)};
    if(/^(?:lui|elle|eux|elles|moi|toi)$/.test(k.lw))return{n:/^(?:eux|elles)$/.test(k.lw)?'p':'s',fin:j+1,ton:k.lw};
    if((DETS.has(k.lw)&&k.lw!=='leur'||/^(?:les|des|ces|ses|mes|nos|vos)$/.test(k.lw))&&at0(T,j+1).w&&!at0(T,j+1).ponct&&!at0(T,j+1).m.length&&!at0(T,j+1).maj&&!at0(T,j+1).suf&&at0(T,j+1).lw.length>4)return{n:DETS.has(k.lw)?'s':'p',fin:complements(T,j+2)};
    const bare=(x,n)=>{let q=x;while(adj(at0(T,q))&&!nomSeul(at0(T,q))&&(nom(at0(T,q+1))||adj(at0(T,q+1))))q++;const N=at0(T,q),G=gn(N,/:N/);return nom(N)&&!gram(N)&&!N.maj&&!coll(N)&&!TEMPSN.test(N.lw)&&G[n]?{n,fin:complements(T,q+1)}:null};
    if(/^(?:toute?|nulle?|aucune?|chaque|quelque)$/.test(k.lw)){const r=bare(j+1,'s');if(r)return r}                          // « toute autre idée »
    if(k.lw==='de'&&/^(?:tels|telles|nombreux|nombreuses|grands|grandes|petits|petites|vieux|vieilles|beaux|belles|longs|longues|gros|grosses)$/.test(at0(T,j+1).lw)&&debut(at0(T,j-1))){const r=bare(j+1,'p');if(r)return r}
    if(/^(?:mille|cent|vingt|trente|quarante|cinquante|soixante|onze|douze|quinze)$/.test(k.lw)){const r=bare(j+1,'p');if(r)return r}
    if(/^(?:les|ces|des|nos|vos|deux|trois)$/.test(k.lw)&&at0(T,j+1).maj&&!nom(at0(T,j+1))&&!at0(T,j+1).ponct)return{n:'p',fin:complements(T,j+2)};        // « les Mogols »
    if(/^(?:mademoiselle|madame|monsieur|maître|docteur|miss|lady|lord|sir|don|doña|dom|frère|sœur|père|mère|oncle|tante)$/.test(k.lw)&&(k.maj||debut(at0(T,j-1)))&&(at0(T,j+1).maj||/^(?:de|d'|du)$/.test(at0(T,j+1).lw)&&at0(T,j+2).maj)){let q=j+1;while(at0(T,q).maj&&!at0(T,q).ponct||/^(?:de|d'|du|la|le)$/.test(at0(T,q).lw)&&(at0(T,q+1).maj||at0(T,q+2).maj&&/^(?:la|le|l')$/.test(at0(T,q+1).lw)))q++;return{n:'s',fin:q}}
    if(k.maj&&debut(at0(T,j-1))&&nom(k)&&!gram(k)&&!gn(k,/:N/).p&&at0(T,j+1).lw===',')return{n:'s',fin:j+1};                    // « Nana, à chaque offre, … »
    if(/^(?:l'|un|une|cet|cette|les|deux)$/.test(k.lw)&&/^autres?$/.test(at0(T,j+1).lw)&&!nom(at0(T,j+2)))return{n:/s$/.test(at0(T,j+1).lw)?'p':'s',fin:complements(T,j+2)};
    const l=/^(?:tous|toutes)$/.test(k.lw)?1:0,g=groupe(T,j+l);if(g)return coll(g.noyau)||TEMPSN.test(g.noyau.lw)?null:{n:g.n,g:g.g,fin:complements(T,g.fin)};
    if(/^(?:les|mes|tes|ses|nos|vos|leurs)$/.test(k.lw)&&/^(?:miens|tiens|siens|nôtres|vôtres|leurs|autres|uns|unes|miennes|siennes|tiennes)$/.test(at0(T,j+1).lw))return{n:'p',fin:complements(T,j+2)};
    if(/^(?:M|MM|Mme|Mlle|Dr|Me)$/.test(k.w)){let q=j+1;if(at0(T,q).lw==='.')q++;if(!at0(T,q).maj)return null;while(at0(T,q).maj||/^(?:de|d'|du)$/.test(at0(T,q).lw)&&at0(T,q+1).maj)q++;return{n:k.w==='MM'?'p':'s',fin:q}}
    if(k.maj&&!k.ponct&&!k.suf&&!gram(k)&&!SUJ.has(k.lw)&&(!k.m.length||mor(k.w).some(x=>/:M/.test(x))||!debut(at0(T,j-1)))&&!gn(k,/:N/).p){let q=j+1;while(at0(T,q).maj&&!at0(T,q).ponct)q++;return{n:'s',fin:q}}
    return null};
  const a=un(i);if(!a)return null;let r={...a,p:'3'+a.n},nb=1,ton=[a.ton];
  while(at0(T,r.fin).lw==='et'){if(/^(?:des|du|de|d')$/.test(at0(T,r.fin+1).lw)&&T.slice(i,r.fin).some(x=>/^(?:des|du|de|d')$/.test(x.lw)))return null;       // « la victoire de la démocratie et des forces nouvelles »
    const b=un(r.fin+1);if(!b||b.ton==='elle'&&!(at0(T,i-1).vide||fort(at0(T,i-1))||/^(?:[«»—–,]|que|qu'|quand|lorsque|lorsqu'|si|comme|où|mais|car)$/.test(at0(T,i-1).lw))&&verbe(at0(T,saute(T,saute(T,b.fin,NE),CLIT))))break;nb++;ton.push(b.ton);r={n:'p',fin:b.fin,g:a.g==='m'||b.g==='m'||/^(?:lui|eux)$/.test(b.ton||'')?'m':a.g&&a.g===b.g?a.g:''}}
  if(nb>1)r.p=ton.includes('moi')?'1p':ton.includes('toi')?'2p':'3p';else if(a.ton)return null;r.nb=nb;return r}
const ils_=k=>k.lw==='ils'||k.lw==='je'||k.lw==='tu';
const DEBUTP=/^(?:laquelle|lequel|auquel|duquel|auxquels|auxquelles|desquels|desquelles|mais|que|qu'|quand|lorsque|lorsqu'|si|car|puis|alors|comme|dont|où|puisque|puisqu'|parce|et|donc|or)$/;
/* proposition ouverte par un complément sans virgule : « À ce moment deux hommes… » */
const apresCompl=(T,i)=>{let d=i;while(d>0&&!debut(T[d-1]))d--;return d<i&&PREP.has(T[d].lw)&&clause(T,i).v<0&&!T.slice(d,i).some(k=>inf(k)&&!nom(k))&&nom(at0(T,i-1))&&!PREP.has(at0(T,i-1).lw)&&!/^(?:de|d'|des)$/.test(T[i].lw)};
const FAUXV=/^(?:limite|type|modèle|clé|surprise|pilote|cible|test|phare|charnière|éclair|garde|poste|maître|fantôme|standard|marche)$/;
const AUX3=/^(?:est|était|a|avait|fut|fit|dit|va)$/;
/* « les mots dit ce soir-là lui revenaient » : participe employé comme adjectif après son nom, dans une proposition qui a déjà son verbe.
   Il s'accorde avec le nom ; il ne devient jamais un verbe conjugué. Renvoie la forme accordée, ou rien. */
function ppEpithete(T,j){const k=at0(T,j),p=at0(T,j-1),n=at0(T,j+1);if(!ppas(k)||k.maj||gram(k)||!nom(p)||gram(p)||p.maj||TEMPSN.test(p.lw)||/-(?:là|ci)$/.test(p.lw)||p.suf)return'';
  let d=j-2;while(d>=0&&j-d<5&&adj(T[d])&&!det(T[d]))d--;const dt=at0(T,d);if(!det(dt)&&!/^(?:aux|des|du|au)$/.test(dt.lw))return'';
  const N=gn(p,/:N/),pl=DETP.has(dt.lw)||/^(?:aux|des)$/.test(dt.lw),g=N.f&&!N.m||DETF.has(dt.lw)?'f':N.m&&!N.f||DETM.has(dt.lw)?'m':'';if(!g||pl&&!N.p||!pl&&!N.s)return'';const a=gn(k,/:Q\b/);if(a[g]&&a[pl?'p':'s']||!(a.m&&a.s))return'';                 // forme de base seulement (« dit », « fait ») : « un homme tue » est un verbe
  /* ce qui suit n'est pas un complément d'objet : « ce soir-là », « la veille », « hier », « par… », « à… », la fin */
  const temps=det(n)&&(TEMPSN.test(at0(T,j+2).lw)||/-là$/.test(at0(T,j+2).lw)||/^-(?:là|ci)$/.test(at0(T,j+2).suf||''))||/^(?:hier|autrefois|jadis|naguère|auparavant|ensemble|là|ici|alors)$/.test(n.lw);
  if(!(n.vide||n.ponct||temps||PREP.has(n.lw)&&!/^(?:de|d'|du|des)$/.test(n.lw)||estAdv(n)&&!NEG.has(n.lw)))return'';
  /* la proposition a déjà son verbe : avant le groupe, ou après le participe, sans « qui », « que », « et » entre les deux */
  let v=clause(T,d).v>=0;for(let q=j+1;!v&&q<T.length&&q<j+16;q++){const x=T[q];if(/^[.;:!?…]$/.test(x.lw)||REL.test(x.lw)||COO.test(x.lw))break;if(verbe(x)&&!ppas(x)&&(pl?pers(x,'3p'):pers(x,'3s')))v=true}
  return v?accorde(k,g,pl?'p':'s')||'':''}
regle('pp_epithete','participe passé','Employé comme un adjectif, le participe s’accorde avec le nom qu’il accompagne.',chaque((i,at,T,c)=>{const k=at(0);if(!estFini(k))return;const fx=ppEpithete(T,i);if(fx&&fx!==k.lw)c(k,fx)}));
/* participe écrit pour un passé simple : « elle crû voir », « il dû partir », « Noah eu un sourire », « elle pu », « il su » */
const PS_PP={'crû':'croire','cru':'croire','dû':'devoir','du':'devoir','pu':'pouvoir','su':'savoir','eu':'avoir','voulu':'vouloir','fallu':'falloir','reçu':'recevoir','aperçu':'apercevoir','connu':'connaître','reconnu':'reconnaître','paru':'paraître','apparu':'apparaître','disparu':'disparaître','couru':'courir','accouru':'accourir','vécu':'vivre','lu':'lire','bu':'boire','plu':'plaire','tu':'taire','valu':'valoir','résolu':'résoudre','conclu':'conclure','voulus':'','mouru':''};
regle('passe_simple_participe','conjugaison','Après un sujet, sans « avoir » ni « être », c’est le passé simple : il crut, elle dut, il put, elle sut, il eut.',chaque((i,at,T,c)=>{
  const k=at(0),v=PS_PP[k.lw];if(!v||k.maj||k.suf)return;let j=i-1;while(j>=0&&(/^(?:ne|n'|se|s'|me|m'|te|t'|le|la|l'|les|lui|leur|y|en|nous|vous)$/.test(T[j].lw)&&!(j===i-1&&/^(?:le|la|l'|les|leur|en)$/.test(T[j].lw)&&!SUJ.has(at0(T,j-1).lw)&&!at0(T,j-1).maj)))j--;
  const s=at0(T,j),pron=/^(?:il|elle|on|ils|elles)$/.test(s.lw),prenom=s.maj&&!gram(s)&&!s.ponct&&(a1(s,/:M[12]/)||!s.m.length||!mor(s.lw).length)&&(debut(at0(T,j-1))||/^(?:et|mais|puis|alors|que|qu'|quand|lorsque|lorsqu')$/.test(at0(T,j-1).lw));
  if(!pron&&!prenom)return;if(/^(?:du|tu)$/.test(k.lw)&&!pron)return;if(k.lw==='du'&&!inf(at(1)))return;if(k.lw==='tu'&&!/^(?:se|s')$/.test(at(-1).lw))return;
  /* ni auxiliaire avant (« elle a eu », « il avait cru », « ayant su »), ni « qu'elle eu » d'un subjonctif */
  if(clause(T,j).v>=0&&!/^(?:et|mais|puis|que|qu'|quand|lorsque|lorsqu'|,)$/.test(at0(T,j-1).lw))return;const n=at(1);if(n.lw==='-'||/^(?:été|eu)$/.test(n.lw)&&k.lw!=='eu')return;
  const fx=forme(v,'Is',/^(?:ils|elles)$/.test(s.lw)?'3p':'3s');if(fx&&fx!==k.lw)c(k,fx)}));
/* « Il fût surpris de la voir » : en tête de phrase, sans rien qui appelle un subjonctif, c'est le passé simple « fut » */
regle('fut_passe_simple','conjugaison','« fut » est le passé simple (il fut surpris) ; « fût » est un subjonctif (bien qu’il fût tard).',chaque((i,at,T,c)=>{
  const k=at(0);if(!/^(?:fût|eût)$/.test(k.lw)||k.suf)return;let j=i-1;while(j>=0&&/^(?:ne|n'|se|s'|me|m'|te|t'|le|la|l'|les|lui|leur|y|en)$/.test(T[j].lw))j--;const s=at0(T,j);
  if(!(/^(?:il|elle|on|ce|c'|cela)$/.test(s.lw)||s.maj&&a1(s,/:M[12]/))||!debut(at0(T,j-1))||!at0(T,j-1).vide&&!/^[.!?…—–«:;]$/.test(at0(T,j-1).lw))return;
  /* tournures du subjonctif ou du conditionnel passé : « il eût fallu », « il fût mort si… », « ne fût-ce que » */
  if(T.some((x,q)=>q!==i&&/^(?:eût|fût|eussent|fussent|eusse|fusse|dût|pût|sût|vînt|fît|eussiez|fussiez)$/.test(x.lw))||T.slice(i+1).some(x=>/^(?:si|s'|sans|quand|même|sinon|autrement)$/.test(x.lw))||T.slice(0,i).some(x=>/^(?:que|qu'|si|quoique|quoiqu'|avant|pour|afin|sans|jusqu'|bien|encore|plût|pourvu)$/.test(x.lw)))return;
  if(k.lw==='eût'&&ppas(at(1))&&/^(?:dit|cru|pu|dû|fallu|voulu|été|mieux|préféré|aimé|souhaité)$/.test(at(1).lw))return;c(k,k.lw==='fût'?'fut':'eut')}));
regle('sujet_general','accord sujet-verbe','Le verbe s’accorde avec son sujet, même éloigné ou multiple.',(T,c)=>{
  for(let i=0;i<T.length;i++){const p=at0(T,i-1);if(!(debut(p)||DEBUTP.test(p.lw)||(estAdv(p)||ADV2.has(p.lw))&&!PREP.has(p.lw)&&debut(at0(T,i-2))||apresCompl(T,i)))continue;
    if(/^qu[e']$/.test(p.lw)&&/^(?:plus|moins|autant|aussi|plutôt|tel|telle|même|autre|ne)$/.test(at0(T,i-2).lw))continue;
    if(abrege(T,i-1)||p.lw==='et'&&etNominal(T,i-1))continue;const s=sujetNominal(T,i);if(!s)continue;if(s.n==='s'&&(/^(?:,|et|ou|ni)$/.test(p.lw)&&!(p.lw==='et'&&etProp(T,i-1)&&det(T[i]))||at0(T,i-2).lw==='et'))continue;if(/^d[eu]s?$/.test(T[i].lw)&&/^(?:et|ou)$/.test(p.lw))continue;if(T[i].lw==='des'&&nom(p)&&!debut(p)&&!DEBUTP.test(p.lw))continue;if(p.lw===','&&s.nb>1&&clause(T,i-1).v>=0&&at0(T,i-2).ponct)continue;
    let j=advs(T,s.fin);j=saute(T,j,NE);j=saute(T,j,CLIT);const v=at0(T,j),w=at0(T,j+1),cl=j>s.fin&&/^(?:se|s'|ne|n'|y|lui|me|te)$/.test(at0(T,j-1).lw);if(v.ponct||v.suf||v.maj||v.lw==='contre')continue;
    const G=gn(v,/:N/),homo=s.n==='p'&&estFini(v)&&nom(v)&&(!adj(v)||det(w)||cl)&&G.s&&!G.p&&!FAUXV.test(v.lw)&&(cl||det(w)||/^(?:en|à|au|aux|dans|sur|sous|vers|pas|plus|quand|demain|hier|bientôt|ensemble|encore|toujours|souvent|dehors)$/.test(w.lw));
    if(!(finiSeul(v)||AUX3.test(v.lw)||homo)||pers(v,s.p))continue;if(s.n==='s'&&!pers(v,'3p')||s.n==='p'&&!/:[123]s/.test(v.m.join()))continue;
    if(s.n==='s'&&/^(?:ou|ni)$/.test(at0(T,j-1).lw))continue;
    if(ppEpithete(T,j))continue;                                                          // « les mots dit ce soir-là lui revenaient » : participe, pas verbe
    const fx=conjugue(v,tempsDe(v),s.p);if(fx&&fx!==v.lw)c(v,fx)}});
regle('qui_general','accord sujet-verbe','Après « qui », le verbe s’accorde avec le nom que « qui » remplace.',chaque((i,at,T,c)=>{
  if(at(0).lw!=='qui')return;const a=antecedent(T,i);if(!a)return;let j0=i+1;if(at(1).lw===','){let k=i+2;while(k<T.length&&k-i<18&&T[k].lw!==','&&!fort(T[k])&&!verbe(T[k]))k++;if(at0(T,k).lw!==',')return;j0=k+1}const j=saute(T,saute(T,advs(T,j0),NE),CLIT),v=at0(T,j);
  if(!(finiSeul(v)||AUX3.test(v.lw))||v.suf||pers(v,'3'+a.n)||!pers(v,a.n==='p'?'3s':'3p'))return;
  {const ecrit=pers(v,'3p')?'p':'s',vir=at(-1).lw===',';for(let k=i-1;k>=0&&k>i-(vir?16:10);k--){const x=T[k];if(fort(x)||!vir&&verbe(x))break;if(nom(x)&&!gram(x)&&!x.maj&&gn(x,/:N/)[ecrit]&&!(a.n!==ecrit&&k===i-1)&&!(/^(?:de|d'|à|en)$/.test(at0(T,k-1).lw)&&a.n==='p'))return;if(ecrit==='p'&&(x.lw==='et'&&at0(T,k-1).maj||x.maj&&!debut(at0(T,k-1))&&/s$/.test(x.lw)&&/^(?:d'|des|les)$/.test(at0(T,k-1).lw)))return}}
  if(a.n==='p'&&T.slice(Math.max(0,i-9),i).some((k,x,l)=>/^(?:un|une|aucun|aucune|chacun|chacune)$/.test(k.lw)&&/^(?:des|de|d')$/.test(at0(l,x+1).lw)))return;
  const fx=conjugue(v,tempsDe(v),'3'+a.n);if(fx&&fx!==v.lw)c(v,fx)}));
regle('sujet_apres','accord sujet-verbe','Dans « la maison qu’habitaient ses parents », le sujet est placé après le verbe.',chaque((i,at,T,c)=>{
  if(!/^(?:que|qu'|dont|où)$/.test(at(0).lw)||/^(?:plus|moins|autant|aussi|ne|n'|ce|est-ce)$/.test(at(-1).lw))return;const j=saute(T,saute(T,i+1,NE),CLIT),v=at0(T,j);if(!finiSeul(v)||v.suf||!pers(v,'3s')||pers(v,'3p')||lemmes(v).some(x=>/^(?:falloir|valoir|faire|laisser)$/.test(x)))return;
  const g=groupe(T,j+1);if(!g||g.n!=='p'||coll(g.noyau)||TEMPSN.test(g.noyau.lw)||!(finProp(at0(T,g.fin))||PREP.has(at0(T,g.fin).lw)))return;const fx=conjugue(v,tempsDe(v),'3p');if(fx)c(v,fx)}));
const PAROLE=/^(?:dire|répondre|demander|reprendre|répéter|continuer|expliquer|murmurer|crier|écrier|exclamer|faire|ajouter|déclarer|souffler|chuchoter|lancer|répliquer|rétorquer|soupirer|gronder|grogner|hurler|interroger|insister|poursuivre|conclure|balbutier|bégayer|protester|avouer|songer|penser|observer|remarquer|ordonner|supplier|affirmer|annoncer|plaisanter|ricaner|glapir|marmonner)$/;
regle('incise_accord','accord sujet-verbe','Dans « répondit le juge », le sujet est placé après le verbe.',chaque((i,at,T,c)=>{
  const v=at(0);if(!finiSeul(v)||v.suf||!lemmes(v).some(x=>PAROLE.test(x)))return;let d=i;while(d>0&&CLIT.has(T[d-1].lw))d--;if(!/^[,?!…»]$/.test(at0(T,d-1).lw)||at0(T,d-1).lw===','&&!T.slice(0,d).some(k=>/^[«»—–]$/.test(k.lw)))return;
  const s=sujetNominal(T,i+1);if(!s)return;const f=at0(T,s.fin);if(!(finProp(f)||PREP.has(f.lw)||f.lw==='qui'))return;if(s.p[0]==='3'&&!pers(v,s.p)&&pers(v,s.n==='p'?'3s':'3p')){const fx=conjugue(v,tempsDe(v),s.p);if(fx)c(v,fx)}}));
regle('etait_pluriel','accord sujet-verbe','Le verbe et le participe doivent être au même nombre.',chaque((i,at,T,c)=>{
  const v=at(0);if(!ETRE(v)||!pers(v,'3s')||v.suf||/^(?:on|c'|ce|qui|n')$/.test(at(-1).lw)||clause(T,i).b.lw==='qui')return;const q=at0(T,advs(T,i+1));if(!(ppas(q)||adj(q))||nom(q))return;const a=gn(q,/:[AQ]\b/);if(a.s||!a.p)return;
  if(T.slice(Math.max(0,i-8),i).some(k=>k.lw==='on'))return;const s=sujetDe(T,i);if(s.n==='s')return;const fx=conjugue(v,tempsDe(v),'3p');if(fx)c(v,fx)}));

/* ===== sujet séparé de son verbe, sujet après le verbe ===== */
/* « Mrs. Bart » : ce point n'ouvre pas une phrase */
function abrege(T,j){return at0(T,j).lw==='.'&&/^(?:Mrs|Mr|M|MM|Mme|Mlle|Dr|St|Ste|Me|Mgr|Rév|\p{Lu})$/u.test(at0(T,j-1).w)}
/* « et » qui relie deux noms et non deux propositions : le verbe qui suit peut avoir un sujet plus à gauche */
const etProp=(T,j)=>at0(T,j).lw==='et'&&at0(T,j-1).lw===','&&(()=>{for(let k=j-2;k>=0&&!fort(T[k]);k--)if(verbe(T[k]))return true;return false})();
function etNominal(T,j){if(etProp(T,j))return false;for(let k=j-1,v=false;;k--){const x=at0(T,k);if(fort(x)||/^[,«»—–()]$/.test(x.lw))return!v;if(x.lw==='entre'||REL.test(x.lw))return true;if(verbe(x))v=true}}
/* la virgule en j ferme un complément placé en tête : « À ce moment, », « Depuis longtemps, », « Quand il vint, » */
function frontal(T,j){let a=j;while(a>0&&T[a-1].lw!==','&&!fort(T[a-1])&&!/^[«»—–(]$/.test(T[a-1].lw))a--;const k=at0(T,a);if(a>=j)return false;
  const sub=/^(?:quand|lorsque|lorsqu'|comme|si|s'|puisque|puisqu'|dès|après|avant)$/.test(k.lw);if(!sub&&T.slice(a,j).some(verbe))return false;
  return(sub||PREP.has(k.lw)||estAdv(k)||ADV2.has(k.lw)||/^(?:mais|or|donc|enfin|oui|non|eh|ah|oh|ici|là-bas|là-haut|aujourd'hui|jusqu'|malgré|parmi|grâce|lors|voilà)$/.test(k.lw)||T.slice(a,j).some(x=>tous(x,/:P\b/)))&&(at0(T,a-1).lw!==','||frontal(T,a-1))}
/* sujet nominal d'un verbe placé en v, incises et relatives entre virgules sautées : « la femme à la capote, qui souriait, gardait… » */
function sujetLoin(T,v){
  let b=v;while(b>0&&(CLIT.has(T[b-1].lw)||NE.has(T[b-1].lw)))b--;while(b>0&&(estAdv(T[b-1])||ADV2.has(T[b-1].lw))&&!nom(T[b-1]))b--;let e=b,inc=0,ap=false;
  while(at0(T,e-1).lw===','){if(++inc>2)return null;let k=e-2;while(k>=0&&e-k<20&&T[k].lw!==','&&!fort(T[k])&&!/^[«»—–()]$/.test(T[k].lw))k--;if(at0(T,k).lw!==',')return null;
    const S=T.slice(k+1,e-1),h=S[0];if(!h)return null;if(S.some((x,n)=>verbe(x)&&!S.slice(0,n).some(y=>/^(?:qui|que|qu'|dont|où)$/.test(y.lw)))||/^(?:et|ou|ni)$/.test(h.lw))return null;if(det(h)||h.maj)ap=ap||(/^(?:une?|le|la|l')$/.test(h.lw)?1:2);e=k}
  for(let i=e-1;i>=0&&e-i<18;i--){if(fort(T[i])&&!abrege(T,i))return null;const p=at0(T,i-1);if(!(debut(p)||DEBUTP.test(p.lw))||abrege(T,i-1))continue;const s=sujetNominal(T,i);if(!s)continue;
    let f=s.fin;for(let n=0;n<3&&f<e;n++){const f0=f;f=advs(T,f);while(f<e&&T[f].maj&&!T[f].ponct&&f>0&&!T[f-1].ponct)f++;if(f<e-1&&PREP.has(T[f].lw)&&T[f+1].maj&&!nom(T[f+1])){f+=2;if(f<e&&abrege(T,f))f++;while(f<e&&(T[f].maj&&!T[f].ponct||/^(?:de|d'|du|la|le)$/.test(T[f].lw)&&(at0(T,f+1).maj||at0(T,f+2).maj)))f++}
      if(f<e&&/^(?:autour|près|loin|auprès|au-dessus|au-dessous|hors)$/.test(T[f].lw))f++;if(f<e-1&&PREP.has(T[f].lw)&&/^(?:moi|toi|lui|elle|eux|elles|nous|vous)$/.test(T[f+1].lw))f+=2;else if(f<e&&PREP.has(T[f].lw)){const g=groupe(T,/^(?:du|des|au|aux)$/.test(T[f].lw)?f:f+1);f=g?complements(T,g.fin):nom(at0(T,f+1))?f+2:f}while(f<e&&(adj(T[f])||ppas(T[f]))&&!nomSeul(T[f]))f++;if(f===f0)break}
    if(f!==e)continue;if(/^(?:et|ou|ni)$/.test(p.lw)||/^(?:et|ou|ni)$/.test(at0(T,i-2).lw)||p.lw===','&&!frontal(T,i-1))return null;
    if(/^qu[e']$/.test(p.lw)&&/^(?:plus|moins|autant|aussi|plutôt|tel|telle|même|autre|ne)$/.test(at0(T,i-2).lw))return null;if(T[i].lw==='des'&&nom(p)&&!DEBUTP.test(p.lw))return null;
    if(s.n==='s'&&ap&&(ap===2||det(T[i])||!T[i].maj||inc>1)||s.n==='s'&&p.lw==='comme')return null;return{...s,inc,i}}                                        // « un cri, un choc, … » : peut-être une énumération
  return null}
regle('sujet_loin','accord sujet-verbe','Le verbe s’accorde avec son sujet, même si une incise ou un complément les sépare.',(T,c)=>{
  for(let j=1;j<T.length;j++){const v=T[j];if(v.ponct||v.suf||v.maj||!(finiSeul(v)||AUX3.test(v.lw))||v.lw==='contre'||lemmes(v).some(x=>/^(?:falloir|agir|voici|voilà)$/.test(x)))continue;const s=sujetLoin(T,j);if(!s||pers(v,s.p))continue;
    if(s.n==='s'&&(!pers(v,'3p')||pers(v,'3s'))||s.n==='p'&&!/:[123]s/.test(v.m.join()))continue;const fx=conjugue(v,tempsDe(v),s.p);if(fx&&fx!==v.lw)c(v,fx)}});
regle('c_etaient','accord sujet-verbe','« C’était une grange » : le verbe reste au singulier quand rien n’est au pluriel après.',chaque((i,at,T,c)=>{
  if(!/^(?:c'|ce)$/.test(at(0).lw))return;const j=saute(T,saute(T,i+1,NE),mots("y en n'")),v=at0(T,j);if(!ETRE(v)||v.suf||!pers(v,'3p')||pers(v,'3s'))return;
  for(let k=j+1,n=0;k<T.length&&n<14&&!fort(T[k]);k++,n++){const x=T[k];if(/^(?:qui|que|qu'|dont|où)$/.test(x.lw)&&n>1)break;
    if(DETP.has(x.lw)&&x.lw!=='leur'||/^(?:eux|elles|ceux|celles|autres|tous|toutes|et|ou|ni|vingt|cent|mille|des|aux|nombre|beaucoup|bien|force|plutôt|quelques-uns|quelques-unes)$/.test(x.lw)&&!(x.lw==='et'&&SUJ.has(at0(T,k+1).lw))&&!(x.lw==='bien'&&adj(at0(T,k+1)))||/^\d/.test(x.lw)||nom(x)&&!gram(x)&&!estAdv(x)&&gn(x,/:N/).p&&!gn(x,/:N/).s&&!/^(?:de|d')$/.test(at0(T,k-1).lw)||!x.ponct&&!x.m.length&&/[sx]$/.test(x.lw)||x.maj&&x.w==='MM'||coll(x))return}
  const fx=conjugue(v,tempsDe(v),'3s');if(fx)c(v,fx)}));
const INVERSE=/^(?:courir|passer|grouiller|briller|flotter|pendre|dormir|venir|arriver|monter|descendre|surgir|apparaître|rouler|tomber|sortir|jaillir|défiler|régner|traîner|brûler|résonner|retentir|paraître|reposer|partir|entrer|couler|éclater|sonner|luire|scintiller|fumer|danser|tourner|rester|suivre|marcher|galoper|naître|pousser|fleurir|bourdonner|chanter|crépiter|trembler|planer|veiller|attendre|dépendre)$/;
regle('sujet_inverse','accord sujet-verbe','Dans « au loin passaient des barques », le sujet est placé après le verbe.',(T,c)=>{
  for(let j=1;j<T.length;j++){const v=T[j];if(!finiSeul(v)||v.suf||v.maj)continue;let b=j,se=false;while(b>0&&(/^(?:se|s'|y|ne|n')$/.test(T[b-1].lw))){if(/^s[e']$/.test(T[b-1].lw))se=true;b--}if(!se&&!lemmes(v).some(x=>INVERSE.test(x))||lemmes(v).some(x=>/^(?:agir|pouvoir|falloir)$/.test(x)))continue;
    let d=b;while(d>0&&!fort(T[d-1])&&!/^[«»—–(]$/.test(T[d-1].lw))d--;const S=T.slice(d,b);if(!S.length||!(PREP.has(S[0].lw)||/^(?:ainsi|et|là|ici|là-bas|là-haut|partout|autour|parmi|puis|alors|jusqu')$/.test(S[0].lw))||S.some(k=>verbe(k)||SUJ.has(k.lw)||REL.test(k.lw)||k.maj&&k!==S[0]&&!PREP.has(at0(T,T.indexOf(k)-1).lw)))continue;
    if(S.some((k,x)=>det(k)&&!/^(?:des|du|au|aux)$/.test(k.lw)&&x&&!PREP.has(S[x-1].lw)&&!/^(?:tout|toute|tous|toutes)$/.test(S[x-1].lw)))continue;
    const j1=advs(T,j+1);let g=groupe(T,j1);if(!g&&at0(T,j1).maj&&S[0].lw==='ainsi'){const s=sujetNominal(T,j1);if(s)g={n:s.n,fin:s.fin,noyau:VIDE}}if(!g||coll(g.noyau)||TEMPSN.test(g.noyau.lw)||/^(?:au|aux|du)$/.test(T[j1].lw))continue;const f=at0(T,complements(T,g.fin)),p='3'+g.n;if(pers(v,p)||!(finProp(f)||PREP.has(f.lw)||REL.test(f.lw)||/^(?:et|ou)$/.test(f.lw)||ppas(f)||adj(f)&&!nom(f)))continue;if(se&&T[j1].lw==='des'&&!lemmes(v).some(x=>INVERSE.test(x)||/^(?:trouver|étendre|dresser|ouvrir|organiser|élever|entasser|mêler|cacher|tenir|presser|succéder|former|dessiner|allumer|engager|produire|échapper|détacher|découper|balancer|entendre|voir|lire|répandre|creuser|agiter|profiler|éteindre|croiser)$/.test(x)))continue;
    if(g.n==='s'&&(/^(?:et|,|ni|ou)$/.test(f.lw)||!pers(v,'3p'))||g.n==='p'&&!pers(v,'3s'))continue;if(S.length<2&&!se&&S[0].lw!=='ainsi')continue;const fx=conjugue(v,tempsDe(v),p);if(fx)c(v,fx)}});

/* ===== « les lettres qu'elle avait écrit » : tous les antécédents possibles refusent la forme écrite ===== */
/* noms suivis d'une complétive (« la nouvelle qu'il avait pris la ville ») : « que » n'y remplace pas le nom */
const COMPLETIVE=/^(?:fois|façon|manière|point|fait|idée|chose|sorte|preuve|nouvelle|bruit|espoir|espérance|certitude|impression|sentiment|avis|crainte|peur|condition|raison|pensée|conviction|opinion|promesse|assurance|vérité|signe|regret|soupçon|croyance|persuasion|motif|prétexte|sensation|conclusion|hypothèse|supposition|illusion|souvenir|occasion|moment|jour|soir|temps|mesure|force|honte|douleur|joie|bonheur|malheur|dommage)s?$/;
regle('pp_que_tous','participe passé','Avec « avoir », le participe s’accorde avec le nom que « que » remplace.',chaque((i,at,T,c)=>{
  if(!/^qu[e']$/.test(at(0).lw)||/^(?:plus|moins|autant|aussi|tel|telle|tels|telles|même|autre|ne|tant)$/.test(at(-1).lw))return;
  if(estAdv(at(-1))||ADV2.has(at(-1).lw)||at(-1).maj&&!at(-2).maj&&det(at(-2)))return;
  for(let k=i-1;k>=0&&k>i-16&&!fort(T[k]);k--){const x=T[k].lw;if(/^(?:tel|telle|tels|telles|si|tant|tellement|peine|trop|assez)$/.test(x)||/^(?:plus|moins)$/.test(x)&&/^l[ea]s?$/.test(at0(T,k-1).lw)||/^qu[e']$/.test(x)&&at(-1).lw===',')return}
  const pr={celles:['f','p'],ceux:['m','p'],celle:['f','s']}[at(-1).lw];let L=pr?[{k:at(-1),g:pr[0],n:pr[1]}]:nomsAvant(T,i);
  if(!L||!L.length||L.coupe===true&&L.length>1||L.some(x=>coll(x.k)||TEMPSN.test(x.k.lw)||x.n!=='p'&&COMPLETIVE.test(x.k.lw)||x.nom&&!x.g))return;
  if(L.some(x=>x.sansDet)){const x=L[L.length-1],k=T.indexOf(x.k);if(L.length>1||at0(T,k-1).lw!==','||!x.g||!x.n)return}                         // « précaution que l'on avait jugée… », en apposition
  let d=i-1;while(d>=0&&!debut(T[d]))d--;if(/^(?:c'|ce)$/.test(at0(T,d+1).lw)&&lemmes(at0(T,d+2)).includes('être'))return;
  const CL=mots("me m' te t' nous vous lui leur y"),aux=j=>{j=saute(T,saute(T,advs(T,j),NE),CL);return auxAvoir(T,j)&&at0(T,j-1).lw!=='en'?j:0};let j=aux(i+1),inv=false;
  if(j)inv=true;else{let k=i+1;if(SUJ.has(at(1).lw))k++;else if(at(1).lw==="l'"&&at(2).lw==='on')k+=2;else{const s=sujetNominal(T,k);if(s)k=s.fin;else if(/^(?:personne|chacun|chacune|tout|rien|cela|ça)$/.test(at(1).lw))k++;else return}j=aux(k);if(!j)return}
  j=advs(T,j+1);const q=at0(T,j),n=at0(T,j+1),lq=q.lw.replace(/e?s?$/,''),il=at(1).lw==='il'||inv;
  if(!ppas(q)||!trans(q)&&!/^eue?s?$/.test(q.lw)||inf(q)||inf(n)&&(!nom(n)||lemmes(q).some(x=>/^(?:entendre|voir|laisser|faire|sentir|regarder|écouter)$/.test(x)))||CLIT.has(n.lw)&&inf(at0(T,j+2))||lq==='eu'&&(nom(n)||det(n)&&nom(at0(T,j+2))&&!inv)||/^(?:à|de|d')$/.test(n.lw)&&(inf(at0(T,j+2))||CLIT.has(at0(T,j+2).lw)&&inf(at0(T,j+3)))||/^(?:que|qu'|été)$/.test(n.lw))return;
  if(/^(?:pu|dû|voulu|su|cru|dit|fallu|pensé|couru|vécu|duré|dormi|marché|coûté|valu|pesé)$/.test(q.lw)&&!(inv&&q.lw==='valu')||lq==='eu'&&n.lw==='à'||/^fait$/.test(q.lw)&&il&&!inv)return;
  if(inv){const s=sujetNominal(T,advs(T,j+1));if(!s)return}else if(det(n)&&groupe(T,j+1))return;
  const a=gn(q,/:Q\b/),C=L.filter(x=>!x.nu);if(!C.length||L.some(x=>{const g=x.g||'';return(!g||a[g])&&(!x.n||a[x.n])})||a.p&&!a.s&&T.slice(Math.max(0,i-12),i).some(x=>x.lw==='et'))return;
  if(at(-1).lw===',')for(let k=i-2;k>=0&&k>i-16&&!fort(T[k]);k--){const G=gn(T[k],/:N/);if(nom(T[k])&&!gram(T[k])&&!L.some(x=>x.k===T[k])&&(G.m&&a.m||G.f&&a.f)&&(G.s&&a.s||G.p&&a.p))return}
  if(/^(?:cents?|mille|vingts?)$/.test(at(-1).lw))return;
  const fx=[...new Set(C.map(x=>x.n&&x.g?accorde(q,x.g,x.n):'').filter(x=>x&&x!==q.lw))];if(fx.length)c(q,...fx)}));

/* ===== a / à ===== */
const LOCA=/^(?:jamais|moins|peu|nouveau|trop|plus|demi|moitié|peine|bien|mieux|tout)$/;
regle('a_avoir','homophones','« a » est le verbe avoir (on peut dire « avait ») ; « à » est une préposition.',chaque((i,at,T,c)=>{
  if(at(0).lw!=='à')return;const p=at(-1);
  if(at(1).lw==='du'&&inf(at(2))&&!nom(at(2)))return c({s:at(0).s,e:at(1).e,w:at(0).w},'a dû');
  if(p.lw==="n'"||p.lw==='y'&&/^(?:n'|il|qu'|ça|cela|on|elle)$/.test(at(-2).lw))return c(at(0),'a');
  const j=advs(T,i+1);if(j>i+1&&LOCA.test(at(1).lw)&&!(at(1).lw==='tout'&&j>i+2))return;const q=at0(T,j);if(!ppas(q)||inf(q)||gram(q)||q.maj)return;
  if(nom(q)&&(!(/^(?:il|elle|on|qui|l'|m'|t'|nous|vous|les|lui|leur)$/.test(p.lw)||p.maj&&!debut(at(-2))||p.maj&&!p.m.length)||/^(?:de|d')$/.test(at0(T,j+1).lw)&&!SUJ.has(p.lw)&&!CLIT.has(p.lw)))return;
  c(at(0),'a')}));
regle('a_preposition','homophones','« à » est une préposition ; « a » est le verbe avoir, et la proposition a déjà son verbe.',chaque((i,at,T,c)=>{
  const k=at(0);if(k.lw!=='a'||k.suf||k.maj)return;const p=at(-1),n=at(1);if(SUJ.has(p.lw)||CLIT.has(p.lw)||NE.has(p.lw)||/^(?:qui|ça|cela|tout|rien|personne|ce)$/.test(p.lw))return;
  if(/^(?:jusqu'|grâce|quant|face|conformément|contrairement)$/.test(p.lw))return c(k,'à');
  if(inf(n)&&!nom(n)&&!ppas(n))return c(k,'à');if(ppas(at0(T,advs(T,i+1)))&&!DETS.has(n.lw))return;
  if(/^(?:force|cause|travers|présent|demain|droite|gauche|pied|cheval|genoux|partir|propos|jamais)$/.test(n.lw)||classe(n)==='num'&&/^(?:heures?|mètres|kilomètres|lieues|pas|minutes)$/.test(at(2).lw)&&(p.lw===','||inf(p)||ppas(p)))return c(k,'à');
  if(verbe(p)&&!nom(p)&&!ppas(p))return c(k,'à');
  const{v,b}=clause(T,i);if(v<0)return;if(!REL.test(b.lw))return c(k,'à');
  if(ppas(p)||inf(p)){const g=groupe(T,i+1);if(n.maj||g&&fort(at0(T,g.fin)))c(k,'à')}}));

/* ===== et / est ===== */
regle('est_coordination','homophones','« et » relie deux éléments ; « est » serait un deuxième verbe dans la même proposition.',chaque((i,at,T,c)=>{
  const k=at(0);if(k.lw!=='est'||k.suf)return;const p=at(-1),n=at(1);if(/^(?:c'|n'|l'|d'|s'|m'|t'|y|en|qui|il|elle|on|ce|ça|cela|où|que|tel|telle)$/.test(p.lw))return;
  if(finiSeul(n)&&!ppas(n)||/^[;:]$/.test(p.lw)||/^(?:c'|les|des|ses|mes|tes|nos|vos|leurs)$/.test(n.lw)&&!debut(p)||classe(p)==='adv'&&classe(n)==='adv')return c(k,'et');
  if(!debut(p)){const s=sujetNominal(T,i+1);if(s&&!REL.test(at0(T,s.fin).lw)){const v=at0(T,saute(T,saute(T,advs(T,s.fin),NE),CLIT));if(finiSeul(v)&&!ppas(v)&&!v.suf)return c(k,'et')}}
  if(SUJ.has(n.lw)||CLIT.has(n.lw)||NE.has(n.lw)){const v=at0(T,saute(T,saute(T,SUJ.has(n.lw)&&!CLIT.has(n.lw)?i+2:i+1,NE),CLIT));if(finiSeul(v)&&!ppas(v))return c(k,'et')}
  if(/^(?:cela|ça|moi|toi|puis|alors|voilà)$/.test(n.lw)&&verbeApres(T,i+2)&&!debut(p))return c(k,'et');
  const{v,b}=clause(T,i);if(v>=0&&!REL.test(b.lw)&&!T[v].suf&&!ppas(n))c(k,'et')}));
const accordable=(q,s)=>{const a=gn(q,/:[AQ]\b/);return(!s.n||a[s.n])&&(!s.g||a[s.g])};
regle('et_verbe','homophones','« est » est le verbe être (on peut dire « était ») ; « et » relie deux éléments.',(T,c)=>{
  for(let i=0;i<T.length;i++){if(T[i].lw==='qui'&&at0(T,i+1).lw==='et'){c(T[i+1],'est');continue}
    if(/^(?:il|elle|on)$/.test(T[i].lw)&&!T[i].suf&&at0(T,i+1).lw==='et'&&!PREP.has(at0(T,i-1).lw)){const q=at0(T,advs(T,i+2));if(T[i].lw!=='elle'||(adj(q)||ppas(q))&&!nom(q)&&!q.maj)c(T[i+1],'est');continue}
    const p=at0(T,i-1);if(!(debut(p)&&p.lw!==','||/^(?:que|qu'|car|mais|puisque|parce|où|dont|comme|quand|si)$/.test(p.lw)))continue;const s=sujetNominal(T,i);if(!s||s.n!=='s')continue;const e=at0(T,s.fin),x=at0(T,s.fin+1);if(e.lw!=='et')continue;
    const q=at0(T,advs(T,s.fin+1));if(!((adj(q)||ppas(q))&&!nom(q)&&accordable(q,s)||/^(?:à|au|aux|sur|dans|en|sous|chez|là|ici|très|trop|si|un|une|presque|toujours|encore|maintenant)$/.test(x.lw)))continue;
    let v=false,k=s.fin+1;for(;T[k]&&!finProp(T[k]);k++)if(estFini(T[k])&&!nomSeul(T[k])&&!ppas(T[k]))v=true;
    if(v||at0(T,k).lw===','&&verbeApres(T,k)&&!T.slice(k+1,k+4).some(x=>x.suf||SUJ.has(x.lw)||lemmes(x).some(y=>PAROLE.test(y))))continue;c(e,'est')}});

/* ===== ou / où ===== */
const LIEUX=mots(`jour moment instant maison endroit lieu heure époque année nuit soir matin ville rue pays chambre pièce village siècle point cas matinée soirée seconde minute semaine quartier coin là partout café école hôpital forêt île monde état mesure
 salle salon cuisine cour jardin chemin route place pont bois banc lit fauteuil grenier cave couloir corridor escalier palier balcon terrasse toit mur porte fenêtre magasin boutique bar restaurant auberge hôtel gare port quai plage mer lac rivière fleuve étang champ pré prairie vallée colline montagne plaine désert parc square avenue boulevard impasse ruelle carrefour église chapelle cimetière château tour palais cabane ferme grange écurie étable atelier usine bureau classe collège lycée université bibliothèque musée théâtre cinéma scène prison cellule camp région province capitale continent univers royaume empire bateau train voiture wagon navire barque avion tiroir armoire coffre sac poche livre page lettre passage paragraphe chapitre carnet cahier tableau photo rêve souvenir période saison hiver été printemps automne âge enfance jeunesse date décennie mois dimanche lundi mardi mercredi jeudi vendredi samedi seuil bord sommet fond centre milieu cercle clairière sentier trottoir marché foire fête bal réunion situation position niveau degré stade distance hauteur profondeur trou gouffre abîme grotte caverne ravin fossé creux espace zone territoire domaine paysage décor étage appartement immeuble bâtiment hangar garage station cabinet clinique laboratoire caserne tribunal mairie poste banque commissariat refuge repaire cachette tombe tombeau`);
const lieu=k=>LIEUX.has(k.lw)||LIEUX.has(k.lw.replace(/[sx]$/,''))||/(?:erie|oir|oire)s?$/.test(k.lw)&&nom(k)&&!a1(k,/:V/);
regle('ou_lieu_general','homophones','« où » (avec accent) reprend un lieu ou un moment ; « ou » signifie « ou bien ».',chaque((i,at,T,c)=>{
  if(at(0).lw!=='ou'||/^(?:bien|plutôt|encore|alors|non|même)$/.test(at(1).lw))return;const p=at(-1);
  if(/^(?:d'|jusqu'|là|au)$/.test(p.lw)||p.lw==='cas'&&/^(?:au|le|ce)$/.test(at(-2).lw)||p.lw==='mesure'&&/^(?:la|quelle)$/.test(at(-2).lw))return c(at(0),'où');
  const vir=p.lw===',',pro=at(1).lw==="l'"&&at(2).lw==='on'?i+3:SUJ.has(at(1).lw)?i+2:0;
  if(pro===i+3&&!debut(p))return c(at(0),'où');
  // nom de lieu propre : « il alla à Duclair où il déjeuna »
  if(pro&&p.maj&&/^(?:à|au|de|d'|en|vers|pour)$/.test(at(-2).lw)&&verbe(at0(T,saute(T,saute(T,pro,NE),CLIT))))return c(at(0),'où');
  const L=nomsAvant(T,i);if(!L||!L.length)return;
  if(vir){if(!lieu(L[0].k)||L[0].sansDet)return}
  else if(!L.some(x=>lieu(x.k)&&!x.sansDet)){ // autre nom + sujet + imparfait : « une fête où tout était charmant », sauf sujet répété
    if(L[0].sansDet||L[0].nom)return;const s=pro?null:sujetNominal(T,i+1),f=pro||(/^(?:tout|rien|personne|chacun)$/.test(at(1).lw)?i+2:s&&s.fin);if(!f)return;const v=at0(T,saute(T,saute(T,advs(T,f),NE),CLIT));
    if(verbe(v)&&temps(v,'Iq')&&!T.slice(Math.max(0,i-15),i).some(k=>k.lw===at(1).lw&&pro))c(at(0),'où');return}
  let f=0;if(at(1).lw==="l'"&&at(2).lw==='on')f=i+3;else if(SUJ.has(at(1).lw))f=i+2;else{const s=sujetNominal(T,i+1);if(s)f=s.fin}
  if(f){const v=at0(T,saute(T,saute(T,advs(T,f),NE),CLIT));if(!verbe(v))return;const C=clause(T,i);if(C.v>=0&&temps(v,'Is')&&temps(T[C.v],'Is')&&!/^(?:moment|instant|jour|heure|soir|cas)$/.test(L[0].k.lw))return;return c(at(0),'où')}
  const r=saute(T,i+1,CLIT),v=at0(T,r),w=at0(T,r+1);if(finiSeul(v)&&!pers(v,'1p')&&!pers(v,'2p')&&(groupe(T,r+1)||w.maj||/^(?:encore|toujours|déjà|seul|seule)$/.test(w.lw))&&(r>i+1||lemmes(v).some(x=>INTRANS.test(x))))c(at(0),'où')}));
/* classe d'un mot pour reconnaître deux éléments parallèles */
const classe=k=>k.ponct?'':/^(?:\d+|un|une|deux|trois|quatre|cinq|six|sept|huit|neuf|dix|onze|douze|quinze|vingt|trente|cent|mille)$/.test(k.lw)?'num':a1(k,/:P\b/)&&/ant$/.test(k.lw)?'ant':inf(k)&&!nom(k)?'inf':(ppas(k)||adj(k))&&!nom(k)&&!estFini(k)?'adj':/ment$/.test(k.lw)&&!nom(k)?'adv':'';
regle('ou_alternative','homophones','« ou » (sans accent) signifie « ou bien » : deux éléments de même nature.',chaque((i,at,T,c)=>{
  if(at(0).lw!=='où')return;const p=at(-1),n=at(1);if(/^(?:d'|jusqu'|par|n'importe|là|vers|que|et|partout|pour)$/.test(p.lw)||debut(p)&&p.lw!==','||/^(?:importe|est-ce|que|qu'|donc|ça|diable)$/.test(n.lw)||n.ponct)return;
  if((/^(?:non|plutôt|encore|bien)$/.test(n.lw)||n.lw==='du'&&at(2).lw==='moins')&&!verbe(at(2))&&!SUJ.has(at(2).lw))return c(at(0),'ou');
  if(classe(n)==='num'&&/^(?:heures?|jours?|fois|ans|minutes?|mois|un|une|deux|trois|quatre|cinq|dix|vingt|trente|cent)$/.test(p.lw)&&(finProp(at(2))||nom(at(2))&&!verbe(at0(T,i+3))))return c(at(0),'ou');
  const a=classe(p),b=classe(n);if(a&&a===b&&!(b==='inf'&&lemmes(at(-2)).some(x=>DEMANDE.test(x))))return c(at(0),'ou');
  let j=i+1,v=false;for(;T[j]&&(!/^[.!?…;:,»)]$/.test(T[j].lw)||/^(?:M|MM)$/.test(T[j-1].w))&&!REL.test(T[j].lw);j++)if((estFini(T[j])||inf(T[j]))&&!nomSeul(T[j])||!T[j].m.length&&!T[j].ponct&&!T[j].maj)v=true; // sans verbe, pas de proposition
  if(!v&&j-i<9&&!SUJ.has(n.lw)&&!(at0(T,j).lw===','&&(PREP.has(n.lw)||det(n)))&&!REL.test(at0(T,j).lw))c(at(0),'ou')}));

/* ===== son / sont, ce / se, la / là, voir / voire ===== */
regle('son_etre','homophones','« sont » est le verbe être (on peut dire « étaient ») ; « son » accompagne un nom singulier.',chaque((i,at,T,c)=>{
  if(at(0).lw!=='son')return;const p=at(-1),n=at(1),q=at0(T,advs(T,i+1)),a=gn(q,/:[NAQ]\b/);if(det(p))return;
  if((adj(q)||ppas(q))&&!nom(q)&&a.p&&!a.s)return c(at(0),'sont');const L=nomsAvant(T,i),pl=L&&L.length&&L[L.length-1].n==='p'||/^(?:ils|elles|tous|toutes|ceux-ci|celles-ci)$/.test(p.lw);
  if(pl&&clause(T,i).v<0&&(PREP.has(n.lw)||/^(?:là|ici)$/.test(n.lw)||n!==q&&!nom(q)))c(at(0),'sont')}));
regle('son_possessif','homophones','« son » accompagne un nom singulier ; « sont » est le verbe être (on peut dire « étaient »).',chaque((i,at,T,c)=>{
  if(at(0).lw!=='sont'||at(0).suf)return;const p=at(-1),n=at(1);if(/^(?:ils|elles|qui|ce|où|que|n'|se|en|y|nous|vous|leur|lui|tous|toutes|dont|comme)$/.test(p.lw)||!nom(n)||n.ponct||n.maj||gram(n)||adj(n)||ppas(n)||!gn(n,/:N\b/).s||gn(n,/:N\b/).p)return;
  if(/^(?:et|ou|tout|le|,)$/.test(p.lw)||PREP.has(p.lw)||a1(p,/:V/)&&!nom(p)||inf(p)||debut(p))c(at(0),'son')}));
regle('se_pronom','homophones','« se » accompagne un verbe ; « ce » accompagne un nom ou le verbe être.',chaque((i,at,T,c)=>{
  if(at(0).lw!=='ce'||at(0).suf)return;const p=at(-1),n=at(1),z=at(2);if(/^(?:il|ils|elles|on)$/.test(p.lw)&&!p.suf&&!n.ponct)return c(at(0),'se');if(/^(?:que|qu'|qui|dont|à)$/.test(n.lw))return;
  if(a1(n,/:P\b/)&&/ant$/.test(n.lw)&&(p.lw==='en'&&!(nom(n)&&finProp(z))||(debut(p)||nom(p)||adj(p))&&(!nom(n)||PREP.has(z.lw)&&!/^(?:de|du|d'|des)$/.test(z.lw)||estAdv(z))))return c(at(0),'se');
  if(inf(n)&&(!nom(n)&&(a1(p,/:V/)||PREP.has(p.lw))||nom(n)&&lemmes(p).some(x=>MODAL.test(x))&&(finProp(z)||PREP.has(z.lw))))return c(at(0),'se');
  if(ETRE(n)&&ppas(z)&&!nom(z)&&(nom(p)&&!debut(at(-2))||p.lw==='qui'||p.maj&&!p.m.length))c(at(0),'se')}));
regle('la_article','homophones','« la » accompagne un nom ; « là » indique un lieu.',chaque((i,at,T,c)=>{
  if(at(0).lw!=='là'||at(0).suf)return;const p=at(-1),n=at(1);if(n.ponct||n.maj||/^(?:çà|ce|cet|cette|ces|par|celui|celle)$/.test(p.lw))return;const N=adj(n)&&nom(at(2))&&!estFini(at(2))?at(2):n,g=gn(N,/:N\b/);
  if(nom(N)&&!gram(N)&&!gram(n)&&g.f&&!g.m&&g.s&&!ADV2.has(n.lw)&&(!adj(n)||gn(n,/:[AN]\b/).f))c(at(0),'la')}));
regle('la_lieu','homophones','« là » (avec accent) indique un lieu ou un moment ; « la » accompagne un nom.',chaque((i,at,T,c)=>{
  const k=at(0);if(k.lw!=='la'||k.maj&&!debut(at(-1)))return;const p=at(-1),n=at(1);if(/^[«"“]$/.test(p.lw)||/^(?:le|un|donner|note|en)$/.test(p.lw)&&n.ponct)return;
  if(/^[,.;:?!]$/.test(n.lw)||n.vide||/^(?:à|dans|sur|sous|pour|avec|sans|depuis|où|un|le|les|quand|comme|devant|derrière)$/.test(n.lw)){
    const m=/^(?:ce|cet|cette|ces)$/.test(at(-2).lw)&&nom(p);c(m?{s:p.s,e:k.e,w:p.w}:k,m?p.w+'-là':'là')}}));
regle('voire','homophones','« voire » signifie « et même » ; « voir » est le verbe.',chaque((i,at,T,c)=>{
  const k=at(0),p=at(-1),n=at(1);
  if(k.lw==='voir'){const a=classe(p.lw===','?at(-2):p),b=classe(n);if(a&&a===b&&a!=='inf'||p.lw===','&&(n.lw==='même'||/^(?:adj|adv|num)$/.test(b)||b==='inf'&&a==='inf')||n.lw==='même'&&(adj(p)||nom(p))||p.lw===','&&nom(at(-2))&&!inf(at(-2))&&det(n)&&at(-3).lw===n.lw&&finProp(at0(T,(groupe(T,i+1)||{fin:i}).fin)))c(k,'voire')}
  else if(k.lw==='voire'&&(CLIT.has(p.lw)||/^(?:de|d'|pour|sans|à|par)$/.test(p.lw)||lemmes(p).some(x=>/^(?:pouvoir|devoir|vouloir|aller|falloir|venir|laisser|faire|savoir|oser|aimer|espérer|préférer|revenir|courir)$/.test(x))&&!nomSeul(p)))c(k,'voir')}));

/* ===== infinitif ou participe ===== */
const eAcc=k=>/é$/.test(k.lw)&&ppas(k)&&!nom(k)&&!inf(k)&&k.lw!=='été';
regle('infinitif_structure','conjugaison','Après une préposition, ou relié à un autre infinitif, le verbe est à l’infinitif (-er).',chaque((i,at,T,c)=>{
  const q=at(0);if(!eAcc(q))return;const l=lemme(q,/:Q\b/);if(!l||l===q.lw)return;let d=i-1;while(d>=0&&CLIT.has(T[d].lw))d--;const p=at0(T,d),a=at0(T,d-1),clit=d<i-1,n=at(1);
  if(/^(?:sans|pour)$/.test(p.lw)&&!/^(?:passer|laisser|tenir|compter|avoir|donner|prendre)$/.test(lemme(a))||/^(?:de|d'|à|par|afin|avant)$/.test(p.lw)&&clit&&!(at(-1).lw==="l'"&&finProp(n)&&!(p.lw==='de'&&lemmes(a).some(x=>/^(?:venir|essayer|tenter|refuser|décider|cesser|finir|risquer)$/.test(x)))))return c(q,l);
  if(p.lw==='à'&&!clit&&(a.lw==="qu'"||verbe(a)&&!nom(a)&&!ppas(a)&&!AVOIR(a)))return c(q,l);
  if(/^d[e']$/.test(p.lw)&&(a1(a,/:V/)&&!nom(a)&&!lemmes(a).some(x=>/^(?:être|avoir|rester|falloir|voir|trouver|faire|manquer)$/.test(x))||/^(?:avant|afin|lieu|envie|besoin|peur|temps|droit|train|raison|point|moment|façon|manière|idée|force|désir|habitude|intention|occasion|peine|chance|plaisir)$/.test(a.lw)))return c(q,l);
  if(/^(?:et|ou|ni)$/.test(p.lw)&&!clit){ // « reporter la sortie ou affronter » : un infinitif à gauche, aucun auxiliaire entre les deux
    let I=-1;for(let j=d-1;j>=0&&!fort(T[j])&&!REL.test(T[j].lw);j--){if(/^(?:avoir|être|ayant|étant)$/.test(T[j].lw))break;if(inf(T[j])&&(!nom(T[j])||!det(at0(T,j-1))&&/^(?:rire|sourire|dîner|déjeuner|souper|goûter|pouvoir|devoir|savoir|coucher|lever|manger|boire|parler|baiser)$/.test(T[j].lw))){I=j;break}if(AVOIR(T[j])||ETRE(T[j])||ppas(T[j])&&!nom(T[j]))break}
    if(I>=0&&!/^(?:avoir|être)$/.test(T[I].lw)&&(I===d-1&&(finProp(n)||PREP.has(n.lw)||estAdv(n))||det(n)))return c(q,l)}
  if(lemmes(p).includes('faire')&&!AVOIR(a)&&!det(a)&&!/^(?:à|au|en|de|du)$/.test(a.lw)&&!p.suf&&!SUJ.has(n.lw))c(q,l)}));
regle('participe_structure','conjugaison','Après « avoir » ou « être », on emploie le participe passé (-é), pas l’infinitif.',chaque((i,at,T,c)=>{
  const q=at(0);if(!/er$/.test(q.lw)||!tous(q,/:Y\b/)||!/:V1/.test(q.m.join()))return;const e=q.lw.slice(0,-2)+'é',k={...q,lw:e,m:mor(e)};if(!ppas(k))return;
  let d=i-1;while(d>=0&&(estAdv(T[d])||ADV2.has(T[d].lw)||/^(?:été|pas|plus)$/.test(T[d].lw)))d--;const a=at0(T,d),avEte=T.slice(d+1,i).some(x=>x.lw==='été'),p=at(-1);
  if(AVOIR(a)&&!avEte)return c(q,e);
  if(avEte&&(det(at(1))||/^tou(?:s|tes?|t)$/.test(at(1).lw)))return;if(ETRE(a)&&!/^(?:c'|ce|n')$/.test(at0(T,d-1).lw)&&!a.suf||AVOIR(a)&&avEte){if(/^(?:but|rêve|rôle|métier|devoir|objectif|travail|problème|principe|idée|essentiel|solution|tâche|mission)$/.test(at0(T,d-1).lw))return;const s=sujetDe(T,i);return c(q,s.n?accorde(k,s.g||'m',s.n):e)}
  // nom + infinitif sans verbe qui l'appelle : « un homme nommer Paul »
  const par=/^(?:par|de|d')$/.test(at(1).lw);if(/^(?:,|comme|presque)$/.test(p.lw)&&at(1).lw==='par'&&!T.slice(Math.max(0,i-14),i).some(x=>inf(x)&&!nom(x))||at0(T,d).lw==='tout'&&at(1).lw==='de'&&ETRE(at0(T,d-1)))return c(q,e);
  if(p.lw==='et'&&pur(at(-2))&&!T.slice(Math.max(0,i-12),i).some(x=>inf(x)&&!nom(x))&&!PREP.has(at(-3).lw)){const a=gn(at(-2),/:[AQ]\b/);return c(q,accorde(k,a.f&&!a.m?'f':'m',a.p&&!a.s?'p':'s'))}
  if((nom(p)&&!a1(p,/:V/)&&!gram(p)&&(det(at(-2))||adj(at(-2)))||pur(p)&&nom(at(-2))&&!verbe(at(-2)))&&(PREP.has(at(1).lw)||par&&at(1).lw==='par'||finProp(at(1)))){
    for(let j=i-1;j>=0&&!fort(T[j]);j--)if(lemmes(T[j]).some(x=>/^(?:voir|entendre|faire|laisser|regarder|sentir|écouter|envoyer|emmener|venir|aller|mener|falloir|revoir|apercevoir|pouvoir|devoir|vouloir|savoir)$/.test(x))||/^(?:que|qu'|qui|comme|où|comment|quoi)$/.test(T[j].lw)||/^(?:pour|sans|de|d'|à|avant|tout|rien)$/.test(T[j].lw)&&j<i-3)return;
    const L=nomsAvant(T,i),g=L&&L.filter(x=>x.n&&!x.nu)[0];if(g)c(q,accorde(k,g.g||'m',g.n))}}));

/* ===== participe passé avec « avoir » et complément placé avant ===== */
const auxAvoir=(T,j)=>AVOIR(at0(T,j))||at0(T,j).lw==='à';
const trans=k=>k.m.some(x=>/:Q\b/.test(x)&&/:V\d[_a-z]*t/.test(x)),direct=k=>trans(k)&&!k.m.some(x=>/:V\d_[a-z_]*n/.test(x));
regle('pp_cod_pronom','participe passé','Avec « avoir », le participe s’accorde avec le complément placé avant : il les a vus.',chaque((i,at,T,c)=>{
  const k=at(0);if(!/^(?:les|nous)$/.test(k.lw)||!auxAvoir(T,i+1)||k.lw==='nous'&&pers(at(1),'1p')||PREP.has(at(-1).lw))return;const j=advs(T,i+2),q=at0(T,j),n=at0(T,j+1);
  if(!ppas(q)||inf(q)||gram(q)||gn(q,/:Q\b/).p||!gn(q,/:Q\b/).m||/^(?:fait|laissé|pu|dû|su|voulu|cru|dit)$/.test(q.lw)||inf(n)&&!nom(n)||CLIT.has(n.lw)&&inf(at0(T,j+2)))return;if(k.lw==='nous'&&(!direct(q)||groupe(T,j+1)))return;c(q,accorde(q,'m','p'),accorde(q,'f','p'))}));
regle('pp_cod_que','participe passé','Avec « avoir », le participe s’accorde avec le nom que « que » remplace.',chaque((i,at,T,c)=>{
  if(!/^qu[e']$/.test(at(0).lw)||/^(?:cents?|mille)$/.test(at(-1).lw)||at(-1).lw===','&&T.slice(Math.max(0,i-16),i).some((x,n,l)=>/^(?:peine|si|tel|telle)$/.test(x.lw)||/^qu[e']$/.test(x.lw)||n<l.length-2&&nom(x)&&!gram(x)&&l[n+1]&&l[n+1].lw===','))return;const a=antecedent(T,i);if(!a||!a.n||a.n==='s'&&!a.g||a.noyau&&(/^(?:temps|fois|façon|manière|point|fait|idée|chose)$/.test(a.noyau.lw)||TEMPSN.test(a.noyau.lw)))return;
  if(T.slice(Math.max(0,i-5),i).some((x,y,l)=>/^l[ea]s?$/.test(x.lw)&&/^(?:plus|moins)$/.test(at0(l,y+1).lw)))return;let d=i-1;while(d>=0&&!debut(T[d]))d--;if(/^(?:c'|ce)$/.test(at0(T,d+1).lw)&&lemmes(at0(T,d+2)).includes('être'))return;
  let j=i+1;if(SUJ.has(at(1).lw))j++;else if(at(1).lw==="l'"&&at(2).lw==='on')j+=2;else{const s=sujetNominal(T,j);if(!s)return;j=s.fin}j=saute(T,saute(T,advs(T,j),NE),mots("me m' te t' nous vous lui leur y en"));
  if(!auxAvoir(T,j))return;j=advs(T,j+1);const q=at0(T,j),n=at0(T,j+1);if(!ppas(q)||!trans(q)||inf(q)||inf(n)&&!nom(n)||/^(?:à|de|d'|que|qu'|été)$/.test(n.lw)||n.maj||det(n)&&groupe(T,j+1)||/^(?:pu|dû|voulu|su|cru|dit|fallu|pensé|eu|couru|vécu|duré|dormi|marché|coûté|valu|pesé|laissé)$/.test(q.lw)||q.lw==='fait'&&(at(1).lw==='il'||!SUJ.has(at(1).lw)))return;
  const r=gn(q,/:Q\b/);if(!a.g){if(a.n==='p'&&!r.p)c(q,accorde(q,'m','p'),accorde(q,'f','p'));return}if(r[a.g]&&r[a.n])return;const fx=accorde(q,a.g,a.n);if(fx&&fx!==q.lw)c(q,fx)}));

/* ===== accord de l'adjectif avec un nom, déterminé ou non ===== */
/* adjectifs qui peuvent décrire le sujet après un complément : « il quitta la maison content » */
const ETATS=/^(?:content|heureux|malheureux|seul|furieux|triste|las|ravi|satisfait|muet|fier|inquiet|nu|vivant|mort|mourant|ivre|malade|silencieux|tremblant|immobile|premier|dernier|haletant|souriant|pensif|honteux|confus|jaloux|perplexe|serein|calme|libre|sain|sauf|entier|riche|pauvre|vainqueur|pâle|blême|digne|prêt|droit|fort|haut|bas|court|net|clair|ferme|bon|mauvais|possible|grand|plein|sûr|cher)(?:e|s|es)?$/;
const pur=k=>(adj(k)||ppas(k))&&!nom(k)&&!gram(k)&&!inf(k)&&(!estFini(k)||ppas(k))&&!k.maj&&!k.ponct&&!k.suf;
const compat=(a,x)=>(!x.g||a[x.g])&&(!x.n||a[x.n]);
regle('adj_structure','adjectif','L’adjectif et le participe prennent le genre et le nombre du nom qu’ils qualifient.',chaque((i,at,T,c)=>{
  const k=at(0),dbl=adj(k)&&nom(k)&&!estFini(k)&&!k.maj&&!k.suf&&!gram(k)&&/(?:[^aeiou]al|el|eux|if|ien|ais|ois|ent|ond|eur)s?$/.test(k.lw)&&(finProp(at(1))||PREP.has(at(1).lw)||/^(?:et|était|est|avait|a)$/.test(at(1).lw))&&det(at(-2));if(!pur(k)&&!dbl||ETATS.test(k.lw)||COULEUR.test(k.lw))return;let d=i-1;while(d>=0&&(/^(?:très|si|plus|trop|peu|aussi|mal|bien|moins|tout|assez|presque|peine|toujours|encore|déjà|bientôt)$/.test(T[d].lw)||T[d].lw==='à'&&at0(T,d+1).lw==='peine'||/ment$/.test(T[d].lw)&&!nom(T[d])))d--;
  const p=at0(T,d),n=at(1);if(a1(k,/:P\b/)&&!finProp(n)||/^(?:avoir|être)$/.test(p.lw)||!nom(p)||p.maj||p.suf||gram(p)||verbe(p)||adj(p)&&!det(at0(T,d-1))||COULEUR.test(p.lw)||/^(?:air|fois|chose|personne|rien|gens|bout|façon|face|côté|début|fin|plein|mieux|tas|lui)$/.test(p.lw)||TEMPSN.test(p.lw))return;
  if(nom(n)&&!gram(n)&&!estFini(n)||AVOIR(at0(T,d-1))||n.lw==='-')return;const L=nomsAvant(T,d+1);if(!L||!L.length||L.coord||L.some(x=>coll(x.k)||x.nom||!x.g||!x.n))return;
  if(T.slice(Math.max(0,i-9),i).some((x,y,l)=>/^(?:une?|aucune?|chacune?)$/.test(x.lw)&&/^(?:des|de|d')$/.test(at0(l,y+1).lw)))return;
  const a=gn(k,/:[AQ]\b/);if(L.some(x=>compat(a,x)))return;if(a.p&&!a.s&&(L.some(x=>x.et)||L[0].n==='s'))return;
  const av=at0(T,T.indexOf(L[0].k)-1);if(L.every(x=>x.sansDet)&&!PREP.has(av.lw)&&!adj(av))return;
  if(ppas(k)){const C=clause(T,i);if(C.v>=0){const s=sujetDe(T,C.v);if(!s.g&&!s.n||compat(a,s))return}if(/^(?:que|qu'|dont)$/.test(C.b.lw))return}
  const x=L.find(y=>!y.nu)||L[L.length-1],fx=accorde(k,x.g,x.n);if(fx&&fx!==k.lw)c(k,fx)}));
regle('adj_avant','adjectif','L’adjectif placé avant le nom s’accorde aussi avec lui.',chaque((i,at,T,c)=>{
  const k=at(0),n=at(1),p=at(-1),dp=det(p),prep=/^(?:à|en|de|d'|sans|par|avec|sur)$/.test(p.lw);if(!dp&&!prep&&!/^(?:du|au)$/.test(p.lw)||!adj(k)||gram(k)&&!/^(?:haut|bas|court|fin|net)e?s?$/.test(k.lw)||k.maj||k.suf||verbe(k)||!nom(n)||adj(n)||gram(n)||n.maj||ppas(n)||estFini(n)&&!dp)return;
  if(k.lw==='grand'&&/^(?:mères?|tantes?|rue|route|place|messe|peine|chose|peur|voile|croix|garde)$/.test(n.lw))return;if(nom(k)&&!/^(?:haute?|longue?|courte?|grande?|petite?|bas|basse|fine?|pleine?|large|belle|beau|vieux|vieille|jeune)s?$/.test(k.lw)||/^(?:demi|nu|mi|semi|tout|plein)$/.test(k.lw))return;
  const g=gn(n,/:N\b/),a=gn(k,/:A\b/);if(g.m===g.f)return;const G=g.f?'f':'m';let N;
  if(prep){if(g.s&&g.p){if(a[G]||p.lw!=='à')return;N=a.p&&!a.s?'p':'s'}else N=g.p?'p':'s';if(N==='s'&&a.p&&!a.s)return}else{N=DETP.has(p.lw)?'p':'s';if(!g[N]||DETF.has(p.lw)&&G==='m'||DETM.has(p.lw)&&G==='f')return}
  if(!a[G]||!a[N]){const fx=accorde(k,G,N);if(fx&&fx!==k.lw)c(k,fx)}}));
regle('adj_paire','adjectif','Deux adjectifs reliés par « et » s’accordent avec le même nom.',chaque((i,at,T,c)=>{
  if(at(0).lw!=='et')return;const A=at(-1),j=/^(?:très|si|plus|trop|peu|aussi|tout|toute)$/.test(at(1).lw)?i+2:i+1,B=at0(T,j),z=at0(T,j+1);if(!pur(A)||!pur(B)||a1(B,/:P\b/)||COULEUR.test(A.lw)||COULEUR.test(B.lw)||nom(z)&&!gram(z)||AVOIR(at(-2)))return;const a=gn(A,/:[AQ]\b/),b=gn(B,/:[AQ]\b/);
  const L=nomsAvant(T,i-1)||[];if(L.some(x=>compat(b,x))&&L.some(x=>compat(a,x)))return;if(ppas(A)&&ppas(B)&&clause(T,i).v<0&&!L.length)return;
  if(a.p&&!a.s&&b.s&&!b.p){const fx=accorde(B,b.f&&!b.m||a.f&&!a.m?'f':'m','p');if(fx)c(B,fx)}
  else if(a.s&&b.s&&!a.p&&!b.p&&(a.f&&!a.m&&b.m&&!b.f||a.m&&!a.f&&b.f&&!b.m)){if(L.some(x=>x.g==='m'))return;const K=a.f&&!a.m?B:A,fx=accorde(K,'f','s');if(fx)c(K,fx)}}));
regle('pp_sans_cod','participe passé','Avec « avoir », le participe reste invariable s’il n’y a pas de complément placé avant.',chaque((i,at,T,c)=>{
  if(!AVOIR(at(0))||at(0).suf)return;const j=advs(T,at(1).lw==='tout'?i+2:i+1),q=at0(T,j);if(j===i+1&&at(1).lw==='tout'||!ppas(q)||nom(q)||gram(q)||q.ponct)return;const a=gn(q,/:Q\b/);if(a.m&&a.s||!a.p&&!a.f)return;
  for(let x=i-1;x>=0&&!fort(T[x]);x--)if(/^(?:que|qu'|les|la|l'|nous|vous|me|m'|te|t'|en|combien|se|s'|dont|où)$/.test(T[x].lw)&&(x>i-4||REL.test(T[x].lw))||/^quel/.test(T[x].lw)||T[x].lw==='combien')return;
  const fx=accorde(q,'m','s');if(fx&&fx!==q.lw)c(q,fx)}));
regle('tous_adj','adjectif','Après « tous » ou « toutes », l’adjectif est au pluriel.',chaque((i,at,T,c)=>{
  if(!/^(?:tous|toutes)$/.test(at(0).lw))return;const k=at(1);if(!adj(k)&&!ppas(k)||gram(k)||estFini(k)&&!ppas(k)||/^(?:deux|trois|quatre|azimuts?|même|autre)$/.test(k.lw)||nom(k)&&!(finProp(at(2))||PREP.has(at(2).lw)))return;const a=gn(k,/:[AQ]\b/);if(a.p||!a.s)return;const fx=accorde(k,at(0).lw==='toutes'?'f':'m','p');if(fx)c(k,fx)}));
regle('pronom_attribut','adjectif','L’adjectif ou le participe s’accorde avec « elle », « ils », « elles ».',chaque((i,at,T,c)=>{
  const g={elle:['f','s'],ils:['m','p'],elles:['f','p']}[at(0).lw];if(!g||PREP.has(at(-1).lw)||/^(?:et|ou|ni)$/.test(at(-1).lw)&&!ils_(at(0))&&!etProp(T,i-1)||at(0).suf)return;let j=saute(T,saute(T,i+1,NE),mots("lui leur y en nous vous me m' te t'"));const v=at0(T,j);if(AVOIR(v)&&at0(T,j+1).lw==='été')j++;else if(!vEtat(v)||!estFini(v))return;
  if(AVOIR(at0(T,j+1)))return;j=advs(T,j+1);const q=at0(T,j),z=at0(T,j+1);if(!pur(q)&&!(ppas(q)&&!inf(q))||nom(q)&&!finProp(z)||nom(z)&&!gram(z))return;const a=gn(q,/:[AQ]\b/);if(a[g[0]]&&a[g[1]])return;const fx=accorde(q,...g);if(fx&&fx!==q.lw)c(q,fx)}));
regle('appose','participe passé','Après la virgule, le participe ou l’adjectif s’accorde avec le nom ou le pronom qu’il décrit.',chaque((i,at,T,c)=>{
  if(at0(T,i+1).lw!==',')return;const e=advs(T,i+2),k=at0(T,e),z=at0(T,e+1);if(!pur(k)||a1(k,/:P\b/)||!(finProp(z)||PREP.has(z.lw)))return;const a=gn(k,/:[AQ]\b/);let d=i;while(d>0&&!fort(T[d-1])&&!/^[«»—]$/.test(T[d-1].lw))d--;
  let suj=null;for(let x=d;x<=i;x++){const t=T[x];if(/^(?:je|j'|tu|nous|vous|me|m'|te|t'|on|lui|moi|toi)$/.test(t.lw)||t.maj&&(x>d||!t.m.length))return;
    const g={il:'ms',elle:'fs',ils:'mp',elles:'fp'}[t.lw];if(g&&PREP.has(at0(T,x-1).lw))return;if(g){const y={g:g[0],n:g[1]};if(compat(a,y))return;suj=suj||y}else if(nom(t)&&!verbe(t)&&!DETS.has(t.lw)){const G=gn(t,/:N\b/);if((G.m&&a.m||G.f&&a.f)&&(G.s&&a.s||G.p&&a.p)||a.p&&!a.s)return}}
  for(let x=e+1;T[x]&&!fort(T[x]);x++)if(T[x].maj||/^(?:il|je|on|tu|nous|vous)$/.test(T[x].lw))return;
  if(suj){const fx=accorde(k,suj.g,suj.n);if(fx&&fx!==k.lw)c(k,fx)}}));

/* ===== futur dans un récit au passé ===== */
regle('futur_recit','concordance des temps','Dans un récit au passé, l’avenir s’exprime au conditionnel : il se dit que tout resterait ainsi.',(T,c,txt,dial)=>{
  const passeNet=k=>temps(k,'Iq|Is')&&!temps(k,'Ip');
  for(let i=0;i<T.length;i++){const v=T[i];if(!tous(v,/:V/)||!temps(v,'If')||dial(v.s)||v.suf)continue;let d=i;while(d>0&&!fort(T[d-1]))d--;
    const recit=T.some(x=>passeNet(x)&&!dial(x.s));let passe=false,present=false,sub=false,moi=false;
    for(let j=d;j<i;j++){const k=T[j];if(/^(?:qu[e']|dont|où|qui|comment|si|quand|s')$/.test(k.lw)&&j>d)sub=true;if(/^(?:je|j'|tu|vous)$/.test(k.lw))moi=true;if(!verbe(k))continue;
      if(passeNet(k))passe=true;else if(recit&&((ETRE(k)||AVOIR(k))&&ppas(at0(T,advs(T,j+1)))||/^(?:dit|comprit|promit|prédit)$/.test(k.lw)))passe=true;else if(temps(k,'Ip')&&!temps(k,'Is'))present=true}
    if(!passe||!sub||present||moi)continue;const p=['3s','3p','1s','1p','2s','2p'].find(p=>pers(v,p)),fx=p&&conjugue(v,'K',p);if(fx)c(v,fx)}});

/* « où » obligatoire : la phrase ne tient pas avec « ou bien » (pas de verbe avant, deux verbes après, ou question indirecte) */
function ouRelatif(T,i){if(i<1)return false;const p=T[i-1],d=/^(?:moi|toi|lui|nous|vous|leur)$/.test(p.lw)||p.suf?T[i-(p.suf?1:2)]:p;
  if(d&&lemmes(d).some(x=>/^(?:dire|demander|savoir|ignorer|montrer|deviner|comprendre|indiquer|raconter|expliquer|oublier|chercher|découvrir)$/.test(x))&&!nomSeul(d)&&SUJ.has(at0(T,i+1).lw))return true;
  let av=0,ap=0;for(let j=i-1;j>=0&&!fort(T[j])&&!/^[«»—–()]$/.test(T[j].lw);j--)if(verbe(T[j]))av++;for(let j=i+1;j<T.length&&!fort(T[j])&&!/^[,«»—–()]$/.test(T[j].lw);j++)if(verbe(T[j])&&!REL.test(at0(T,j-1).lw)&&!/^(?:avait|a|est|était|ont|sont)$/.test(T[j-1].lw))ap++;
  return!av||ap>1}

/* ================== PARTICIPE PASSÉ : QUI COMMANDE L'ACCORD ? ==================
   Pour chaque participe, cherche l'auxiliaire, puis ce qui commande l'accord. Pronominaux :
   – « se » complément indirect (se parler, se téléphoner) : invariable ;
   – complément direct après (« elles se sont lavé les mains ») : invariable ;
   – complément direct avant (« les mains qu'elles se sont lavées ») : accord avec lui ;
   – sinon (s'évanouir, se lever, sens passif) : accord avec le sujet.
   Verdict : juste, faute (sûre), doute, inconnu. Cette analyse l'emporte sur toutes les autres alertes. */
const P_COI=mots('parler sourire succéder plaire déplaire complaire téléphoner mentir nuire ressembler rire survivre suffire convenir répondre obéir désobéir écrire pardonner appartenir résister vouloir');
const P_DIT=mots("dire demander promettre permettre imaginer figurer rappeler raconter jurer avouer répéter reprocher refuser offrir acheter envoyer procurer partager attribuer approprier arroger accorder assigner infliger interdire écrire préparer représenter commander servir verser payer trouver chercher échanger communiquer transmettre construire bâtir forger inventer disputer répartir donner créer fabriquer constituer tracer frayer ménager réserver garder octroyer épargner éviter cacher dissimuler chuchoter murmurer crier lancer jeter renvoyer souhaiter expliquer montrer passer mettre prendre rendre cuisiner allumer rouler gagner voler prêter louer conseiller suggérer proposer imposer choisir lire chanter");
const P_INV=mots('dire demander jurer répéter avouer reprocher écrire raconter interdire procurer infliger chuchoter murmurer crier souhaiter');
const P_CORPS=mots("laver casser couper brûler fouler tordre essuyer brosser frotter gratter mordre ronger arracher raser teindre écorcher égratigner masser maquiller peigner sécher rincer savonner nettoyer boucher pincer froisser luxer fracturer démettre tirer enfoncer planter ouvrir trancher tailler creuser déchirer meurtrir entailler coincer écraser limer vernir poudrer farder tamponner éponger racler curer sucer lécher bander abîmer cogner heurter blesser attacher dénouer nouer coiffer lisser friser épiler percer tatouer croiser étirer");
const P_ESS=mots('évanouir souvenir enfuir envoler emparer absenter abstenir écrier exclamer méfier moquer repentir réfugier désister évertuer extasier ingénier insurger lamenter obstiner pâmer prélasser raviser rebeller rebiffer suicider tapir vautrer démener acharner agenouiller accroupir blottir affairer esclaffer gausser immiscer infiltrer formaliser taire évader');
const P_ATTR=mots('croire dire sentir voir nommer proclamer appeler trouver juger montrer faire');
const FAIT_INV=/^(?:mal|peur|honte|tort|plaisir|violence|jour|nuit|tard|fort|fête|écho|l'écho)$/;
const REFLEX={je:/^m[e']$/,"j'":/^m[e']$/,tu:/^t[e']$/,nous:/^nous$/,vous:/^vous$/};
/* auxiliaire du participe placé en i */
function auxDe(T,i){let ete=false;for(let j=i-1,n=0;j>=0&&n<6;j--,n++){const x=T[j];if(x.lw==='été'&&!ete){ete=true;continue}
    if(lemmes(x).some(v=>v==='être'||v==='avoir')&&!nomSeul(x))return{j,etre:ete||lemmes(x).includes('être'),ete};
    if(!(estAdv(x)||ADV2.has(x.lw)||NEG.has(x.lw)||/^(?:tous|toutes|tout|toute|elle-même|elles-mêmes|eux-mêmes|à|peu|de|suite|la|fois|un|coup|d'|abord|en|même|temps|sans|doute|effet|l'|autre|les|uns|unes|autres)$/.test(x.lw))||x.ponct)return null;
    if(/^(?:à|de|en|d'|sans|la|les|un|l')$/.test(x.lw)&&advs(T,j)<=j&&advs(T,j-1)<=j-1&&advs(T,j-2)<=j-2&&advs(T,j-3)<=j-3)return null}
  return null}
/* sujet du verbe placé en j : {g,n}, vide si inconnu */
function sujetVerbe(T,j){const v=T[j];if(v.suf){const x={'-il':['m','s'],'-t-il':['m','s'],'-elle':['f','s'],'-t-elle':['f','s'],'-ils':['m','p'],'-elles':['f','p'],'-nous':['','p']}[v.suf];return x?{g:x[0],n:x[1]}:{}}
  let k=j-1;while(k>=0&&(CLIT.has(T[k].lw)&&!(/^(?:nous|vous)$/.test(T[k].lw)&&!CLIT.has(at0(T,k-1).lw)&&!SUJ.has(at0(T,k-1).lw)&&at0(T,k-1).lw!=='qui'&&!nom(at0(T,k-1))&&!at0(T,k-1).maj)||NE.has(T[k].lw)))k--;
  const s=at0(T,k),et=/^(?:et|ni|ou)$/.test(at0(T,k-1).lw);
  if(/^(?:lui|elle|eux|elles|moi|toi)$/.test(s.lw)&&at0(T,k-1).lw==='et')return{g:/^(?:lui|eux)$/.test(s.lw)?'m':'',n:'p',coord:true};if(et)return{};
  const p={il:['m','s'],elle:['f','s'],ils:['m','p'],elles:['f','p'],nous:['','p'],je:['','s'],"j'":['','s'],tu:['','s']}[s.lw];if(p)return{g:p[0],n:p[1],pron:true};if(/^(?:on|vous|ce|c'|ça|cela)$/.test(s.lw))return{};
  if(s.lw==='qui'){const a=antecedent(T,k);return a?{g:a.g||'',n:a.n||''}:{}}
  const l=sujetLoin(T,j);return l?{g:l.g||'',n:l.n,nominal:true}:{}}
/* complément direct placé juste après : « les mains », « du rouge », « que… » */
function codApres(T,i,L,large){const j=advs(T,i+1),n=at0(T,j),DC=L.some(x=>P_DIT.has(x)||P_CORPS.has(x));if(n.vide)return'';
  if(/^qu[e']$/.test(n.lw))return DC?'prop':'';if(n.lw==='si'&&L.includes('demander'))return'prop';if(/^[:«]$/.test(n.lw)&&L.some(x=>P_INV.has(x)))return'prop';
  if(/^(?:de|d')$/.test(n.lw)&&L.some(x=>/^(?:promettre|permettre|jurer|interdire|reprocher|dire|souhaiter|imposer)$/.test(x))&&(inf(at0(T,j+1))||CLIT.has(at0(T,j+1).lw)&&inf(at0(T,j+2))))return'prop';
  if(/^(?:quelque|rien|tout|beaucoup|plusieurs|assez|trop|tant|mille|cent)$/.test(n.lw)&&DC&&(/^(?:chose|de|d')$/.test(at0(T,j+1).lw)||nom(at0(T,j+1))))return'nom';
  if(/^(?:des|du|de|d')$/.test(n.lw)){if(!DC)return'';if(!L.some(x=>P_DIT.has(x)))return/^(?:des|du)$/.test(n.lw)||/^(?:la|l')$/.test(at0(T,j+1).lw)?'flou':'';if(/^(?:des|du)$/.test(n.lw))return nom(at0(T,j+1))||adj(at0(T,j+1))?'nom':'';return/^(?:la|l')$/.test(at0(T,j+1).lw)&&nom(at0(T,j+2))||adj(at0(T,j+1))&&nom(at0(T,j+2))&&gn(at0(T,j+2),/:N/).p?'nom':''}
  if(/^(?:au|aux)$/.test(n.lw)||!det(n)||/^(?:une?s?|autres?)$/.test(at0(T,j+1).lw))return'';const g=groupe(T,j);if(!g&&!(at0(T,j+1).maj||!at0(T,j+1).ponct&&!at0(T,j+1).m.length)&&!(nom(at0(T,j+1))||adj(at0(T,j+1))&&nom(at0(T,j+2))))return'';if(g&&TEMPSN.test(g.noyau.lw)&&!DC||g&&/^(?:soir|matin|nuit|jour|lendemain|veille|fois|semaine|année|mois|heure|instant|moment|temps|hiver|été|printemps|automne|an|minute|seconde|siècle|dimanche|lundi|mardi|mercredi|jeudi|vendredi|samedi|matinée|soirée|journée)s?$/.test(g.noyau.lw))return'';return'nom'}
/* complément direct repris par « que » devant le verbe : {g,n}, {} si présent mais inconnu, null s'il n'y en a pas */
function codAvant(T,j){for(let q=j-1,n=0;q>=0&&n<12;q--,n++){const x=T[q];if(x.ponct&&x.lw!==',')return null;if(verbe(x)||/^(?:qui|où|dont|si|quand|comme|lorsque|puisque)$/.test(x.lw))return null;if(/^qu[e']$/.test(x.lw)){const p=at0(T,q-1);if(p.suf)return p.suf==='-ce'&&/^qu[e']$/.test(at0(T,q-2).lw)?{g:'m',n:'s'}:null;if(!(nom(p)||adj(p)||ppas(p)||p.maj||/^(?:celles|ceux|celle|celui|,)$/.test(p.lw))||estAdv(p)||verbe(p)&&!nom(p))return null;
      const pr={celles:['f','p'],ceux:['m','p'],celle:['f','s'],celui:['m','s']}[p.lw];if(pr)return{g:pr[0],n:pr[1]};const L=nomsAvant(T,q);if(TEMPSN.test(p.lw)||nom(p)&&COMPLETIVE.test(p.lw)&&!/s$/.test(p.lw)&&p.lw!=='chose')return null;if(!L||!L.length)return{};const C=L.filter(y=>!y.nu);if(!C.length||C.some(y=>!y.n||coll(y.k)))return{};
      return{n:C.every(y=>y.n===C[0].n)?C[0].n:'',g:C.every(y=>y.g===C[0].g)?C[0].g:'',tous:L}}}
  return null}
/* participe inconnu du dictionnaire parce qu'il ne s'accorde jamais : « succédées » */
const ppDe=k=>ppas(k)?k:(()=>{const b=k.lw.replace(/(é|i|u)e?s?$/,'$1');if(k.ponct||b===k.lw)return null;const m=mor(b).filter(x=>/:Q\b/.test(x));if(k.m.length&&!m.some(x=>P_COI.has(x.slice(1,x.indexOf('/')))))return null;return m.length?{...k,m,faux:b}:null})();
function pronominal(T,i){
  if(T[i].lw==='plus'&&/^s[e']$/.test(at0(T,i-2).lw)&&/^(?:sont|étaient|seraient|seront)$/.test(at0(T,i-1).lw)&&!NE.has(at0(T,i-3).lw)&&!(ppas(at0(T,i+1))||adj(at0(T,i+1))||estAdv(at0(T,i+1))&&at0(T,i+1).lw!=='tout'||/^(?:que|qu'|de|d'|encore|du|ou)$/.test(at0(T,i+1).lw)))return{v:'faute',fix:'plu',quoi:'coi'}; // « ils se sont plus dès… »
  const k=ppDe(T[i]);if(!k||T[i].ponct||NEG.has(T[i].lw)||ADV2.has(T[i].lw)||estAdv(T[i])&&!/^été$/.test(T[i].lw))return null;const A=auxDe(T,i);if(!A||!A.etre||A.ete)return null;const j=A.j;let c=j-1,obj='';
  while(c>=0&&/^(?:en|y)$/.test(T[c].lw))c--;if(/^(?:les|la|le|l')$/.test(at0(T,c).lw)&&/^(?:se|me|te|nous|vous)$/.test(at0(T,c-1).lw)){obj=T[c].lw;c--}
  const r=at0(T,c).lw;if(!/^(?:se|s'|me|m'|te|t'|nous|vous)$/.test(r))return null;if(!/^s[e']$/.test(r)){let q=c-1;while(NE.has(at0(T,q).lw))q--;const s=at0(T,q).lw;if(!(REFLEX[s]&&REFLEX[s].test(r)))return null}
  const L=k.m.filter(x=>/:Q\b/.test(x)).map(x=>x.slice(1,x.indexOf('/'))),a=k.faux?{}:gn(k,/:Q\b/),a1_=s=>L.some(x=>s.has(x)),apres=at0(T,advs(T,i+1)),MS={g:'m',n:'s'};
  const rend=(e,sur,quoi)=>{if(!e||!e.g&&!e.n)return{v:'inconnu'};if(!k.faux&&(!e.g||a[e.g])&&(!e.n||a[e.n]))return{v:'juste'};if(k.faux&&e!==MS)return{v:'inconnu'};
    const fx=k.faux||accorde(k,e.g||(a.f&&!a.m?'f':'m'),e.n||(a.p&&!a.s?'p':'s'));return fx&&fx!==T[i].lw?{v:sur?'faute':'doute',fix:fx,quoi}:{v:'inconnu'}};
  if(ppas(apres)&&!nom(apres)&&a1_(P_ATTR))return{v:'inconnu'};
  if(L.length&&L.every(x=>P_COI.has(x)&&x!=='écrire'))return rend(MS,true,'coi');
  const infA=(inf(apres)&&!nom(apres))||CLIT.has(apres.lw)&&inf(at0(T,advs(T,i+1)+1));
  if(L.includes('faire'))return infA||FAIT_INV.test(at0(T,i+1).lw)||codApres(T,i,['mettre'])==='nom'&&!adj(at0(T,i+1))?rend(MS,infA||FAIT_INV.test(at0(T,i+1).lw),'cod'):{v:'inconnu'};
  if(L.includes('rendre')&&apres.lw==='compte')return rend(MS,true,'cod');if(infA&&!/^(?:à|de|d')$/.test(apres.lw))return{v:'inconnu'};
  if(obj)return obj==='les'?rend({n:'p'},false,'avant'):{v:'inconnu'};
  const DC=a1_(P_DIT)||a1_(P_CORPS),av=codAvant(T,j),n1=at0(T,advs(T,i+1)),n2=at0(T,advs(T,i+1)+1),ap=av&&/^(?:le|la|les|l')$/.test(n1.lw)&&estFini(n2)?'':codApres(T,i,L);
  if(ap==='flou')return{v:'inconnu'};
  if(ap){if(!DC)return a.m&&a.s?{v:'juste'}:{v:'inconnu'};if(ap==='nom'&&a1_(P_ATTR)&&!L.includes('dire'))return{v:'inconnu'};return rend(MS,true,'cod')}
  if(av&&DC){if(av.tous&&!av.g&&!av.n)return{v:'inconnu'};return av.g&&av.n?rend(av,true,'avant'):{v:'inconnu'}}
  const s=sujetVerbe(T,j);if(a1_(P_INV))return s.nominal&&!s.coord&&s.n&&!/^(?:m|f)$/.test(s.g||'')?{v:'inconnu'}:s.nominal&&L.some(x=>/^(?:écrire|dire|raconter|chanter|lire)$/.test(x))?{v:'inconnu'}:rend(MS,!!s.pron,'coi');
  if(DC&&a.m&&a.s&&!(s.g==='m'&&s.n==='s'))return{v:'inconnu'};
  const sur=!DC&&!av;return rend(s,sur&&!!(s.pron||s.nominal&&s.g),'sujet')}
/* « il a pris son manteau, enfilé ses bottes et attrapé son sac » : l'auxiliaire est partagé */
function partage(T,i){let p=i-1;while(p>=0&&(estAdv(T[p])||ADV2.has(T[p].lw)))p--;if(!/^(?:,|et|ou|puis|ni|mais|;)$/.test(at0(T,p).lw))return false;
  for(let j=p-1;j>=0&&!fort(T[j]);j--){const x=T[j];if(!verbe(x)&&!(lemmes(x).some(v=>v==='avoir'||v==='être')&&!nomSeul(x)))continue;let rel=false;for(let q=j-1;q>=0&&j-q<8&&!T[q].ponct;q--)if(/^(?:qui|que|qu'|dont|où)$/.test(T[q].lw)){rel=true;break}
    if(lemmes(x).some(v=>v==='avoir'||v==='être')){for(let q=j+1;q<p&&q<j+6;q++)if(ppas(T[q]))return{j,etre:lemmes(x).includes('être')}}if(!rel)return false}
  return false}
const PRON_MSG={coi:'« Se » est ici un complément indirect (à soi, l’un à l’autre) : le participe reste invariable.',cod:'Le complément est placé après le verbe : avec « se », le participe reste invariable (elle s’est lavé les mains).',avant:'Avec « se », le participe s’accorde avec le complément placé avant (les mains qu’elle s’est lavées).',sujet:'Avec ce verbe pronominal, le participe s’accorde avec le sujet.'};
/* ordre d'examen des alertes d'une phrase : d'abord la cause (a/à, verbe), en dernier le pronom ou le déterminant, presque jamais fautif */
function rang(t,x){const T=decoupe(t),i=T.findIndex(k=>k.s<x.e&&x.s<k.e),k=at0(T,i),s=((x.sug||[])[0]||'').toLowerCase(),r=x.rule||'',S_=s?mor(s):[];
  if(k.lw==='à'&&s==='a')return clause(T,i).v>=0||/^(?:qu'|que|prêt|prête|prêts|prêtes)$/.test(at0(T,i-1).lw)?4:0;                     // « il aimait à montré » : c'est « montré » qui est faux
  if(s&&s!==k.lw&&sansAccent(s)===sansAccent(k.lw)&&!/_ppas|inf|pp/.test(r)&&!(nom(k)&&!S_.some(y=>/:N\b/.test(y))))return 1;                                              // « la foret » : l'accent oublié explique tout
  if(/\s/.test(s)&&!/\s/.test(k.lw)||/\s/.test(t.slice(x.s,x.e)))return 4.5;if(/^leurs?$/.test(k.lw))return inf(at0(T,i+1))?.9:2;if(k.lw==='son'&&gn(at0(T,i+1),/:[AQ]\b/).p&&(ppas(at0(T,i+1))||!nom(at0(T,i+1))))return 1;
  if(k.lw==='quant')return 4;if(/^s[e']$/.test(k.lw)&&(ppas(at0(T,i+1))||inf(at0(T,i+1)))&&PREP.has(at0(T,i-1).lw))return 3.5;                  // « tâcher de se persuadé » : le verbe est faux, pas « se »
  if(/^c_(?:son|on|ont|sont|ce|se|la|là|et|est|a|à|ou|où|ces|ses|mes|mais|sa|ça)\|/.test(r))return 1;if((SUJ.has(k.lw)||det(k)||/^(?:quel(?:le)?s?|tous|toutes|toute|tout)$/.test(k.lw))&&/_conj_|_gn_|ppas|^c_/.test(r))return 5;if(/^(?:homophones|accents|orthographe)$/.test(x.cat||'')||/_conf_/.test(r))return SUJ.has(k.lw)?1.5:1;
  if(/infi/.test(r))return 2.5;if(/_gn_|ppas/.test(r)&&nom(k)&&!adj(k)&&!ppas(k)){const a=gn(k,/:N/),b=gn({m:mor(s)},/:N/);return a.p!==b.p&&b.s+b.p>0?4:6}                          // « cette garçon » : le nom a son genre, c'est le déterminant qui change
  if(/^c_/.test(r)&&!/inf|pp|imp|genre|nombre|verbe|cond/.test(r))return 1;if(x.cat==='accord sujet-verbe'||/_conj_|verbe s/.test(r))return 2;return 3}
/* meilleure proposition en tête : même verbe, même temps (« ils se mirent » → « mit » et non « mire ») */
const VFREQ=/^(?:être|avoir|mettre|faire|voir|dire|aller|venir|prendre|pouvoir|vouloir|savoir|devoir|croire|tenir|vivre|suivre|lire|boire|devenir|revenir)$/;
function propose(t,x){const T=decoupe(t),k=T.find(y=>y.s===x.s&&y.e===x.e);if(!k||!(x.sug||[]).length)return;const s=x.sug[0].toLowerCase();
  if(k.lw==='et'&&/^n'$/.test(at0(T,T.indexOf(k)-1).lw))x.sug=['est',...x.sug.filter(y=>y!=='est')];
  {const n=T[T.indexOf(k)+1];if(k.lw==='son'&&n&&(ppas(n)||adj(n))&&gn(n,/:[AQ]\b/).p&&!x.sug.includes('sont'))x.sug=['sont',...x.sug]}                 // « des échelles son jetées »
  if(estFini(k)&&/_conj_/.test(x.rule||'')){const m=mor(s),p=['3s','3p','1s','2s','1p','2p'].find(p=>m.some(y=>FINI.test(y)&&y.includes(':'+p)));if(!p)return;const L=lemmes(k).slice().sort((a,b)=>VFREQ.test(b)-VFREQ.test(a)),f=[];for(const v of L){const w=forme(v,tempsDe({...k,m:k.m.filter(y=>y.startsWith('>'+v+'/'))})||tempsDe(k),p);if(w)f.push(comme(k.w,w))}
    if(f.length)x.sug=[...new Set([...f,...x.sug])].filter(y=>y!==k.w).slice(0,6)}}
/* dernier mot sur les participes : retire ou adoucit les alertes que l'analyse contredit */
function arbitre(t,R){if(!R.length)return R;const T=decoupe(t);
  for(const x of R){const i=T.findIndex(k=>k.s===x.s&&k.e===x.e);if(i<0||!ppas(T[i]))continue;const s=((x.sug||[])[0]||'').toLowerCase(),m=s?mor(s):[];if(!m.length||!m.some(y=>FINI.test(y))||m.some(y=>/:Q\b/.test(y)))continue;const fx=ppEpithete(T,i);if(fx){x.sug=[comme(T[i].w,fx)];x.msg='Employé comme un adjectif, le participe s’accorde avec le nom qu’il accompagne.';x.cat='participe passé'}}
  return R.filter(x=>{if(/^m_pronominal/.test(x.rule||''))return true;
    if(/^c_(?:genre|nombre)|_gn_/.test(x.rule||'')){const i=T.findIndex(k=>k.s===x.s&&k.e===x.e),k=at0(T,i),a=gn(k,/:[AQ]\b/),p=at0(T,i-1);
      if(i>1&&TEMPSN.test(p.lw)&&DETP.has(at0(T,i-2).lw)&&!/^(?:les|des|ces|ses|mes|leurs)$/.test(at0(T,i-2).lw))return false;                                                                        // « il resta deux heures debout, accroché »
      if(a1(k,/:P\b/)&&/ant$/.test(k.lw)&&(/^qu[e']$/.test(at0(T,i+1).lw)||det(at0(T,i+1))&&!/^(?:des|du)$/.test(at0(T,i+1).lw)||ppas(at0(T,i+1))&&!nom(at0(T,i+1))||CLIT.has(p.lw)&&!det(at0(T,i-2))&&PREP.has(at0(T,i-2).lw)===false&&!nom(k)))return false;                                         // « la voyant partie », « croyant que »
      if(a.p&&!a.s){let j=i-1;while(adj(at0(T,j))&&!nom(at0(T,j)))j--;if(nom(at0(T,j))&&!DETP.has(at0(T,j-1).lw)){let q=j-1;while(q>0&&j-q<4&&(det(T[q])||adj(T[q])||/^(?:de|d'|du|à)$/.test(T[q].lw)))q--;if(/^(?:et|ou)$/.test(at0(T,q).lw)&&(nom(at0(T,q-1))||adj(at0(T,q-1))))return false}}}   // « un esprit et une imagination inattendus »
const i=T.findIndex(k=>k.s<x.e&&x.s<k.e&&(ppDe(k)||inf(k)));if(i<0)return true;const k=T[i],s=((x.sug||[])[0]||'').toLowerCase(),S=mor(s),forme_=S.some(y=>/:[QAY]\b|:Iq\b/.test(y))&&!/\s/.test(s);
    if(ppDe(k)){const r=pronominal(T,i);if(r&&forme_&&x.s===k.s&&x.e===k.e){if(r.v==='inconnu'){x.doute=true;return true}return false}
      if(forme_&&!ppDe({...k,w:s,lw:s,m:S})&&ppas(k)&&partage(T,i))return false;                                                                   // infinitif ou imparfait proposé dans une énumération de participes
      const A=auxDe(T,i);if(A&&!A.etre&&/^c_(?:genre|nombre)/.test(x.rule||'')){x.msg='Avec « avoir », le participe s’accorde seulement avec un complément placé avant (« les pièces qu’elle a sorties »).';x.cat='participe passé';const a=gn(k,/:Q\b/);let c=A.j-1;while(NE.has(at0(T,c).lw))c--;
        const avant=/^(?:les|la|le|l'|nous|vous|me|m'|te|t'|en)$/.test(at0(T,c).lw)||codAvant(T,A.j);if(!avant&&a.m&&a.s)return false;x.doute=true}
      if(!A&&/^c_(?:genre|nombre)/.test(x.rule||'')&&partage(T,i)){const a=gn(k,/:Q\b/);if(a.m&&a.s)return false;x.doute=true}
      if(forme_&&/inf|imp/.test(x.rule||'')&&nom(k)&&det(at0(T,i-1))&&(/ées?$/.test(k.lw)||!/^(?:le|la|l'|les)$/.test(at0(T,i-1).lw)||!(PREP.has(at0(T,i-2).lw)||lemmes(at0(T,i-2)).some(v=>/^(?:aller|vouloir|pouvoir|devoir|falloir|savoir|venir|faire|laisser)$/.test(v)))))return false}                                                                    // « la bouchée », « une poignée »
    return true})}

/* ---------- application à un paragraphe ---------- */
function verifie(t){
  const T=decoupe(t),out=[];if(!T.length)return out;
  /* zones de dialogue : réplique à tiret, ou texte entre guillemets */
  const tiret=/^\s*[—–-]/.test(t),Z=[];let o=-1;for(let i=0;i<t.length;i++){if(/[«“]/.test(t[i]))o=i;else if(/[»”]/.test(t[i])&&o>=0){Z.push([o,i]);o=-1}}if(o>=0)Z.push([o,t.length]);
  const dial=p=>tiret||Z.some(([a,b])=>p>a&&p<b);
  for(const r of REGLES){const c=(k,...fx)=>{const f=fx.filter(Boolean).map(x=>k.w&&k.w!=='x'?comme(k.w,x):x);out.push({s:k.s,e:k.e,msg:r.exp,sug:f,rule:'m_'+r.id,cat:r.cat})};
    r.f(T,c,t,dial)}
  for(const[re,f,e,cat]of FIGE){re.lastIndex=0;let m;while((m=re.exec(t)))out.push({s:m.index,e:m.index+m[0].length,msg:e,sug:[comme(m[0],m[0].replace(new RegExp(re.source,'iu'),f))],rule:'m_fige',cat})}
  /* pronominaux : l'analyse remplace toute autre alerte posée sur le participe */
  for(let i=1;i<T.length;i++){const r=pronominal(T,i);if(!r||r.v==='inconnu')continue;const tete=T[i].lw.slice(0,3);for(let k=out.length-1;k>=0;k--)if(out[k].s===T[i].s&&out[k].e===T[i].e&&(out[k].sug[0]||'').toLowerCase().startsWith(tete))out.splice(k,1);if(r.v!=='juste')out.push({s:T[i].s,e:T[i].e,msg:PRON_MSG[r.quoi],sug:[comme(T[i].w,r.fix)],rule:'m_pronominal_'+r.quoi,cat:'participe passé',doute:r.v==='doute'})}
  /* les deux écritures peuvent être correctes : simple doute, rangé dans « À vérifier ». « Une salle ou l'on dansait », « la maison où il entrera » */
  for(const x of out){const av=t.slice(0,x.s);if(x.rule==='m_etat_infinitif'||x.rule==='m_fut_passe_simple')x.doute=true;   // « il fût surpris » : presque toujours « fut », mais le subjonctif existe en tête de phrase dans les textes anciens
    if(/^m_ou_lieu(?:_general)?$/.test(x.rule)&&/(?<!\p{L})\p{L}{3,}/u.test(av)&&!/(?<!\p{L})(?:moments?|instants?|endroits?|heures?|jours?|époques?|temps|cas|points?|lieux?|nuits?|soirs?|matins?|années?|minutes?|partout|mesure|état|âge|là|(?:sais|sait|savait|savais|savoir|sachant)(?:\s(?:pas|plus))?)(?:\s+(?:même|précis|exact))?\s+$/iu.test(av)&&!/(?<!\p{L})d[’']$/iu.test(av)&&!ouRelatif(T,T.findIndex(k=>k.s===x.s)))x.doute=true;
    /* « une tour ou un arbre se détachait », « dépêche-toi d'aller à l'école ou tu seras en retard » : « ou bien » est possible */
    if(/^m_ou_lieu(?:_general)?$/.test(x.rule)&&!x.doute){const i=T.findIndex(k=>k.s===x.s);let a=i,b=i+1;while(a>0&&!/^[.!?…;:«—–]$/.test(T[a-1].lw)&&!/^(?:que|qu'|comme|si|quand|lorsque)$/.test(T[a-1].lw))a--;while(T[b]&&!/^[.!?…;:»]$/.test(T[b].lw))b++;
      const fin=(p,q)=>T.slice(p,q).filter((k,y)=>estFini(k)&&!nomSeul(k)&&!(ppas(k)&&!SUJ.has(at0(T,p+y-1).lw)&&!estFini(at0(T,p+y)))&&!det(at0(T,p+y-1))),A=fin(a,i),B=fin(i+1,b);
      if(!SUJ.has(at0(T,i+1).lw)&&!(at0(T,i+1).lw==="l'"&&at0(T,i+2).lw==='on')&&!A.length&&!T.slice(a,i).some(k=>/^voi(?:ci|là)$/.test(k.lw))&&B.length<2)x.doute=true;
      if(SUJ.has(at0(T,i+1).lw)&&B[0]&&temps(B[0],'If')&&T.slice(a,i).some(k=>/-(?:toi|moi|le|la|les|nous|vous)$/.test(k.lw)||k.suf||a1(k,/:E\b/)&&k===T[a]))x.doute=true}
    if(x.rule==='m_futur_recit'&&/(?<!\p{L})(?:ce\s+(?:qu(?:e\s|[’'])|qui\s|dont\s)|qu(?:e\s|[’'])[^,;:.!?]*(?<!\p{L})(?:où|qui|dont)\s)[^,;:.!?]*$/iu.test(av)){x.doute=true;continue}
    if(x.rule==='m_futur_recit'&&!/(?<!\p{L})(?:(?:jour|moment|heure|temps|venait|viendrait)\s+où|lorsqu(?:e\s|[’'])|quand)[^,;:.!?]*$/iu.test(av)&&(!/(?<!\p{L})(?:qu(?:e\s|[’'])|s[’']ils?\s|si\s)[^,;:.!?]*$/iu.test(av)||(()=>{if(/(?<!\p{L})(?:(?:les?|la|une?|des|ces?|cette|ses?|son|sa|mes|leurs?)\s+\p{L}+|celui|celle|ceux|celles|tant|autant|dès|depuis|lors)\s+qu(?:e\s|[’'])[^,;:.!?]*$/iu.test(av))return true;{const p=(av.match(/(\p{L}+)\s+qu(?:e\s|[’'])[^,;:.!?]*$/iu)||[])[1],m=p?mor(p.toLowerCase()):[];if(m.some(y=>/:N\b/.test(y))&&!m.some(y=>FINI.test(y)||/:Q\b/.test(y))&&/(?<!\p{L})(?:de|d[’']|en|quelque)\s*\p{L}+\s+qu(?:e\s|[’'])[^,;:.!?]*$/iu.test(av))return true}const p=(av.match(/(\p{L}+)\s+(?:qu(?:e\s|[’'])|s[’']ils?\s|si\s)(?:(?!(?<!\p{L})qu(?:e\s|[’']))[^,;:.!?])*$/iu)||[])[1];return!p||mor(p.toLowerCase()).some(y=>/:N\b/.test(y))&&!mor(p.toLowerCase()).some(y=>FINI.test(y)||/:Q\b/.test(y))})()))x.doute=true}
  /* une seule alerte maison par endroit, jamais d'alerte qui propose le texte déjà écrit */
  return out.filter(x=>!x.sug.includes(t.slice(x.s,x.e))).filter((x,i,out)=>!out.some((y,j)=>j<i&&y.s<x.e&&x.s<y.e))}

/* ---------- les deux écritures se tiennent : vrai si l'alerte doit rester un simple doute ---------- */
/* « des coups de sifflet prolongé(s) », « une équipe de canotiers passai(en)t », « un bruit de pas qui résonnai(en)t » */
function hesite(t,x){
  const s=((x.sug||[])[0]||'').toLowerCase(),ecrit=t.slice(x.s,x.e);if(!s||/\s/.test(ecrit+s))return false;const T=decoupe(t),i=T.findIndex(k=>k.s===x.s);if(i<0)return false;const k=T[i],S={...VIDE,w:s,lw:s,m:mor(s)};
  const memeV=lemmes(k).some(v=>lemmes(S).includes(v)&&estFini(k)&&estFini(S))&&(pers(k,'3s')&&pers(S,'3p')||pers(k,'3p')&&pers(S,'3s'));
  if(memeV&&!ppas(S)){const n=pers(k,'3p')&&!pers(k,'3s')?'p':'s';let b=i;while(b>0&&(CLIT.has(T[b-1].lw)||NE.has(T[b-1].lw)||estAdv(T[b-1])&&!nom(T[b-1])))b--;
    if(n==='s'&&(/^(?:ce|c')$/.test(at0(T,b-1).lw)||/^(?:ce|c')$/.test(at0(T,i-1).lw))&&/^(?:être)$/.test(lemmes(k).find(v=>v==='être')||''))return true; // « ce fut les canotiers » : toléré
    if(at0(T,b-1).lw==='qui'){const L=nomsAvant(T,b-1);if(/^(?:ceux|celles|celui|celle|eux|lui|moi|toi)$/.test(at0(T,b-2).lw))return false;return!!L&&(L.some(y=>!y.nu&&(y.n||'s')===n||coll(y.k))||!!L.coord&&n==='s')}
    for(let j=b-1;j>=0&&!T[j].ponct&&!REL.test(T[j].lw)&&!verbe(T[j]);j--)if(coll(T[j])&&/^(?:une?|la|le|cette|ce|sa|son)$/.test(at0(T,j-1).lw)&&/^(?:de|d'|des)$/.test(at0(T,j+1).lw)&&!/^(?:plupart|peu)$/.test(T[j].lw)&&at0(T,j-2).lw!=='et')return true;return false}
  if(/^leurs?$/.test(k.lw)&&/^leurs?$/.test(s)){const N=at0(T,i+1),G=gn(N,/:N/),q=gn(at0(T,i+2),/:[AQ]\b/);return nom(N)&&!estFini(N)&&G.s&&G.p&&!(adj(at0(T,i+2))&&(q.s!==q.p))}
  const A=gn(k,/:[AQ]\b/),B=gn(S,/:[AQ]\b/);if(!(adj(k)||ppas(k))||!(B.s||B.p))return false;
  for(let j=i-1,n=0;j>=0&&n<5;j--,n++){if(lemmes(T[j]).some(v=>/^(?:être|avoir|sembler|paraître|devenir|rester)$/.test(v))&&!nomSeul(T[j]))return false;if(nom(T[j])&&!estAdv(T[j])||T[j].ponct)break}
  if(det(at0(T,i-1))||nom(at0(T,i+1))&&!nom(at0(T,i-1))&&!T[i+1].ponct)return false;if(/^(?:et|,)$/.test(at0(T,i-1).lw)&&adj(at0(T,i-2))&&!nom(T[i-2])||/^(?:plus|moins)$/.test(at0(T,i-1).lw)&&(/^(?:la|les|le)$/.test(at0(T,i-2).lw)||nom(at0(T,i-2))&&!at0(T,i-3).lw.match(/^(?:de|d')$/)))return false;
  const L0=nomsAvant(T,i);if(!L0)return false;const L=[L0[0]];for(let m=1;m<L0.length;m++){const a=T.indexOf(L0[m-1].k),b=T.indexOf(L0[m].k);let j=b+1;while(j<a&&(adj(T[j])||ppas(T[j])||estAdv(T[j]))&&!PREP.has(T[j].lw))j++;if(!/^(?:de|d'|du|des|en|à|au|aux|sans)$/.test(T[j].lw))break;L.push(L0[m])}
  const va=(y,f)=>(!y.n||f[y.n])&&(!y.g||f[y.g]);
  return L.some(y=>y.k.lw!=='peine'&&(y.g||A.s!==B.s)&&va(y,A)&&!va(y,B))}

/* ---------- constructions de roman, relevées sur un grand lot de phrases naturelles (16/12/2026) ---------- */
const TPS='(?:jour|jours|nuit|soir|matin|veille|lendemain|fois|semaine|année|an|ans|heure|heures|instant|moment|premier|première|même|plus|moins|mieux)',DETR='(?:le|la|l[’\']|les|un|une|des|du|leurs?|sa|son|ses|mon|ma|mes|ton|ta|tes|nos|vos|notre|votre|ce|cet|cette|ces|plusieurs|deux|trois|quelques)';
const R_COD=new RegExp('^\\s+(?:(?!pour|comme|et|ou|par|que|qu)\\p{L}+ment\\s+|autrefois,?\\s+|aussi\\s+|enfin\\s+|,\\s*)?(?:(?:contre|dans|sur|à|en|de|avec|chez|devant|sous|vers)\\s+(?:lui|elle|eux|moi|toi|nous|vous|(?:ce|cette|le|la|l[’\']|les|son|sa|ses|leur|un|une)\\s*\\p{L}+|(?!les|leur|son|des|une|mes|ses|ces|nos|vos|cette)\\p{L}{4,})\\s+)?'+DETR+'\\s*(?!'+TPS+'(?!\\p{L}))\\p{L}','iu');
const PERSO=/^(?:suivi|entouré|chargé|accompagné|décidé|vêtu|armé|couvert|monté|escorté|assis|accroupi|étendu|allongé|penché|appuyé|adossé|caché|blessé|sain|fou|seul|épuisé|arrêté|coiffé|couché|agenouillé|résolu|déguisé|habillé|muni|pourvu|précédé|soutenu|poursuivi|exécuté|évanoui|endormi|ivre|mourant)(?:e|s|es)?$/;
function tolere2(t,x,r,mot,lw,av,ap,s0,prop){const m0=mor(lw),A=re=>m0.some(y=>re.test(y)),suiv=((ap.match(/^\s*(\p{L}+[’']?)/u)||[])[1]||'').toLowerCase().replace('’',"'"),ms=mor(suiv),phr=prop+mot+ap.split(/[.!?…;]/)[0],fv=w=>mor(w).some(y=>FINI.test(y));
  /* verbe après une réplique ou au début d'une proposition, sujet derrière : « lui demanda Camille », « Au père appartient tout… » */
  if(/conf_suj_verbe_det_verbe_nom|imp_verbe_groupe2_groupe3/.test(r))return 1;
  if(/conj_|^m_sujet|infi_|conf_/.test(r)&&/[»”,!?…—–]\s*(?:(?:lui|leur|me|te|nous|vous|s[’']|se|m[’'])\s*)?$/iu.test(av)&&A(FINI)&&/^\s+(?:-|(?:le|la|l[’']|les|un|une|son|sa|ses|mon|ma|notre|cet|cette|ce)\s*\p{L}|\p{Lu}\p{Ll})/u.test(ap)&&/(?:a|it|ut|ait|èrent|irent|aient)$/.test(lw))return 1;
  if(/^est$/.test(lw)&&/^et$/.test(s0)&&/^\s+(?:on|l[’']on)\s+ne\s+(?:peut|saurait|pouvait)(?!\p{L})/iu.test(ap))return 1;
  if(/^m_adj_structure|^m_epithete|^c_(?:genre|nombre)/.test(r)&&A(FINI)&&/(?<!\p{L})(?:le|la|l[’']|un|une|ce|cet|cette|son|sa|mon|ma|chaque|notre|votre|leur)\s*\p{L}+\s+$/iu.test(av)&&/^(?:tue|contraint|joint|suit|dit|fait|unit|produit|construit|détruit|réduit|conduit|séduit|instruit|écrit|inscrit|prescrit|permet|craint|peint|atteint|éteint|étreint|rejoint)$/.test(lw))return 1;
  if(/^c_inf|infi_/.test(r)&&A(/:N\b/)&&(/(?<!\p{L})(?:suis|es|est|sommes|êtes|sont|étais|était|étaient|fus|fut|devint|devenir|être|un|une|le|la|l[’']|ce|son|mon|ton|du|au|des|les)\s*$/iu.test(av))&&/(?:er|ers)$/.test(lw))return 1;if(lw==='écarté'&&/(?<!\p{L})(?:table|partie|jeu|joueurs?|tables|parties|cercle)\s+d[’']$/iu.test(av)||/(?<!\p{L})à\s+l[’']$/iu.test(av)&&lw==='écarté')return 1;
  /* vocatif : « Dieu jaloux qui dérobes ta face », « César, qui avez… » */
  /* « ce que la vie nous a rendues dures » : le participe s'accorde avec « nous » */
  if(/ppas_ce_que/.test(r)&&/(?<!\p{L})(?:(?:me|te|nous|vous)\s+|[mt][’'])(?:\p{L}+\s+)$/iu.test(av)&&/^(?:rendu|fait|laissé|appelé|nommé|cru|vu|trouvé)(?:e|s|es)?$/.test(lw))return 1;
  /* « elle était là, vivante », « il est là debout » : « là » reste un lieu */
  if(lw==='là'&&s0==='la'&&(/^\s*[,.;:!?…»]/.test(ap)&&!/(?<!\p{L})(?:dans|sur|sous|avec|pour)\s+$/iu.test(av)||!/^\s*(?:première?|dernière?|seule?|même|vraie?|meilleure?|principale?|moindre|grande|petite|belle|bonne|vieille|jeune|plus|suprême)(?!\p{L})/iu.test(ap)&&!/(?<!\p{L})(?:c[’']|ce\s+)\S*\s+$/iu.test(av)&&/(?<!\p{L})(?:suis|es|est|sommes|êtes|sont|étais|était|étions|étiez|étaient|fus|fut|furent|sera|serait|été|rest\p{L}+|demeur\p{L}+|voil[àa]|tient|tenait|tenaient)\s+$/iu.test(av)&&ms.some(y=>/:[AQ]\b/.test(y))))return 1;
  if(/conj_(?:1s|2s|2p|1p|1s_2s)_sans_sujet|conf_qui_adj/.test(r)&&/(?<!\p{L})qui\s+(?:(?:ne|me|te|se|nous|vous|le|la|les|lui|leur|y|en)\s+|[nmtsl][’']\s*)*$/iu.test(av)&&!/(?<!\p{L})(?:les?|la|l[’']|une?|des|ces?|cette|cet|ceux|celles?|celui|[mts]es|nos|vos|leurs?)\s*\p{L}*(?:\s+\p{L}+)?\s+qui\s+[^,]*$/iu.test(av))return 1;
  if(/conj_je/.test(r)&&lw==='vas')return 1;if(/^m_sujet/.test(r)&&/^importe/.test(lw)&&/(?<!\p{L})peu\s+$/iu.test(av))return 1;
  /* « la table d'écarté », « nom de prédestiné », « devoir » nom, « comme il faut » */
  if(/infi_/.test(r)){if(/infi_de_/.test(r)&&(A(/:N\b/)&&!A(/:Y\b/)||!/(?<!\p{L})d(?:e\s+|[’'])$/iu.test(av)))return 1;if(/infi_devoir/.test(r)&&/(?<!\p{L})(?:son|mon|ton|le|leur|premier|notre|votre|un|devant|ce)\s+(?:\p{L}+\s+)?(?:devoir|lui)\s+$/iu.test(av))return 1;if(/(?<!\p{L})comme il faut(?!\p{L})/iu.test(phr))return 1;if(/savoir/.test(r)&&A(FINI)&&!A(/:Q\b/))return 1;
    if(/infi_verbes/.test(r)&&A(/:Q\b/)&&/^(?:de|d'|sur|par|vers|avec|dans|en|comme|à)$/.test(suiv))return 1;if(/infi_faire/.test(r)&&lw==='marché')return 1}
  if(/^m_(?:infinitif|participe)_structure|^m_modal|^c_inf\|pp/.test(r)){if(/(?<!\p{L})à\s+(?:lui|elle|eux|moi|nous|vous|toi|elles)\s+$/iu.test(av)&&A(/:Q\b/)&&/^\s*(?:par(?!\p{L})|qu|[.,;!?])/u.test(ap))return 1;if(/(?<!\p{L})(?:se|me|te|s[’'])\s*(?:sait|savait|sut|sais|savais|croit|croyait|crut|sent|sentait|sentit|voit|voyait|vit|dit|disait)\s+$/iu.test(av)&&A(/:Q\b/))return 1;if(/(?<!\p{L})l[’']$/iu.test(av)&&/(?<!\p{L})(?:fait|fais|faisait|fit|faire|jouer|jouait|joue)\s+l[’']$/iu.test(av))return 1;
    if(/(?:er|ir|re)$/.test(lw)&&(/(?<!\p{L})s[’']en\s+(?:fut|furent|est allé)\s+$/iu.test(av)||/(?<!\p{L})(?:été|fut|fus|furent)\s+$/iu.test(av)&&/^(?:chercher|voir|prendre|porter|trouver|rejoindre|visiter|acheter|changer|annoncer|querir|quérir|demander|chanter)$/.test(lw)||/(?<!\p{L})(?:ce\s+|c[’'])(?:n[’'])?(?:serait|sera|était|est|fût|eût été)\s+$/iu.test(av)||mor(((av.match(/(\p{L}+)\s+(?:serait|sera)\s+$/iu)||[])[1]||'').toLowerCase()).some(y=>/:Y\b/.test(y))||/^A\s*$/.test(av.slice(-2))||/(?:^|[.!?…]\s+)[AÀ]\s+$/.test(av)))return 1;
    if(/(?:ées?|és|é)$/.test(lw)&&/,\s+(?:et|ou|puis)\s+$/.test(av))return 2}
  /* participe avec un complément placé après : « qu'il avait construit la carcasse », « vu autrefois, à Rome, la reine » */
  if(/COD_que|m_pp_(?:que|cod_que)|^a_avoir$|que_avoir/.test(r)&&!/_conf_/.test(r)){if(R_COD.test(ap))return 1;if(/^(?:obéi|renoncé|souffert|ordonné|permis|demandé|interdit|défendu|conseillé|promis|fouillé|eu|fait|cherché|manqué|tenu|résisté|songé|pensé)(?:e|s|es)?$/.test(lw)&&/^(?:à|de|d'|soin|besoin|peur|envie|raison|tort|comme|pour|au|aux|se|s'|maintes|dans)$/.test(suiv))return 1}
  if(/ppas_avoir_(?:ppas|interr)|m_pp_avoir|_avoir_ppas/.test(r)&&/(?:e|s)$/.test(lw)&&/(?<!\p{L})(?:qu(?:e|[’'])|l[ae]s?\s|l[’'])/iu.test(prop))return 1;
  if(/(?<!\p{L})d[’']avoir\s+(?:\p{L}+\s+){0,2}$/iu.test(av)&&/ppas/.test(r)&&/(?:e|s)$/.test(lw)&&/(?<!\p{L})qu(?:e|[’'])/iu.test(prop))return 1;
  if(/pronominal_(?:cod|avant)/.test(r)&&(/^servi/.test(lw)&&/^(?:de|d'|du|des)$/.test(suiv)||/(?<!\p{L})(?:où|que|qu[’']|là|partie)\s+(?:s[’']|se\s+)(?:était|étaient|est|sont|fut|furent)\s+$/iu.test(av)))return 1;
  /* « on ne l'a pas perdu de vue » etc. : accords d'état loin du sujet */
  if(/_gn_(?:la|le|l|une?|du|au|ce|cette|son|sa|mon|ma|leurs?|notre|votre|det|pfx)/.test(r)&&PERSO.test(lw)&&/^(?:de|d'|du|des|par|sur|à|au|dans|et|en|contre|comme|vers)$/.test(suiv)&&/(?<!\p{L})(?:dans|par|à|sur|vers|de|pour|en|contre|sous|depuis)\s+(?:la|le|l[’']|les|un|une|ce|cette|son|sa|ses|leur)\s*\p{L}+\s+$/iu.test(av))return 1;
  if(/_gn_/.test(r)&&/(?<!\p{L})l[ea]\s+(?:plus|moins|mieux)\s+(?:\p{L}+ment\s+)?$/iu.test(av))return 1;
  if(/_gn_/.test(r)&&/(?<!\p{L})(?:le|la)\s+(?:plus|moins)\s+\p{L}+\s+$/iu.test(av)&&A(/:Q\b/))return 1;
  if(/^(?:du|ce|cet|cette|ces|mon|ma|ton|ta|son|sa|au|notre)$/.test(lw)&&/_gn_/.test(r)&&(/^\s+[«“]?\s*\p{Lu}/u.test(ap)||/^\s+diable\s+de/.test(ap)))return 1;
  if(/_gn_/.test(r)&&/(?<!\p{L})(?:tout à fait|à peine|à moitié|au matin|un soir|un jour|de suite|en revanche|sans cesse|dans tous les cas|pour le moment|à l[’']envi|de leur nature|de sa nature|nulle part|trop de)\s+$/iu.test(av))return 1;
  if(/^m_(?:adj|epithete)|^c_genre|^c_nombre|_gn_/.test(r)&&(/(?<!\p{L})(?:ai|as|a|ont|avait|avaient|eu|eut|eurent|aurait|avoir|eussent|eût|ait|aient)\s+l[’']air\s+(?:\p{L}+\s+)?$/iu.test(av)||/(?<!\p{L})(?:tout à fait|dans tous les cas|pour le moment|avant l[’']âge|un moment|un jour|un instant|en revanche|sans cesse|toute sa vie|à la vérité bien peu|pour ce fait)\s+$/iu.test(av)))return 1;
  /* participe présent suivi d'un complément : invariable */
  if(/ant$/.test(lw)&&A(/:P\b/)&&/^[cma]_|_gn_/.test(r)&&/^\s+(?!et(?!\p{L})|ou(?!\p{L}))\p{L}/u.test(ap))return /^(?:de|d'|à|au|aux|en|sur|dans|vers|par|face|avec|le|la|les|l'|un|une|des|son|sa|ses|parfaitement|encore|toujours|ainsi|comme)$/.test(suiv)&&/(?<!\p{L})(?:mourant|tombant|venant|remontant|combattant|restant|causant|appartenant|portant|courant|marchant|allant|roulant|glissant|coulant|montant|descendant|sortant|dormant|naissant|préexistant|décroissant|approchant|pliant|sonnant|formant|regardant|tenant|parlant|disant|criant|chantant|jouant|riant|pleurant|travaillant|attendant|cherchant|arrivant|passant|entrant|fuyant|volant|suivant|servant|vivant|existant)$/.test(lw)?1:0;
  /* « et bien au delà », « quand à Rome on n'avait… » */
  if(/eh_bien/.test(r)&&!(/(?:^|[.!?…«»—–]\s*)$/.test(av)&&/^\s*[,!…]/.test(ap)))return 1;if(/quant_quand/.test(r)&&lw==='quand'&&s0==='quant'&&!(/(?:^|[.!?…«»—–]\s*)$/.test(av)&&/^\s+(?:à|aux?)(?!\p{L})[^,.;]{2,40},/iu.test(ap))&&!/^\s+(?:à|au)\s*(?:moi|toi|lui|elle|eux|elles|nous|vous|savoir|reste)(?!\p{L})/iu.test(ap))return 2;
  if(/tache_tâche/.test(r)&&/^tâche/.test(lw))return 1;if(/imp_confusion/.test(r)&&/^excepté/.test(lw))return 1;
  if(/tous_toutes|_tout_/.test(r)&&(/(?<!\p{L})du\s+$/iu.test(av)&&lw==='tout'||/(?<!\p{L})au\s+$/iu.test(av)||/^\s+(?:les|la|mes|ses|ces)\s+(?:deux|trois|quatre|\p{Lu})/u.test(ap)))return 1;if(/tous_adj/.test(r)&&!/(?<!\p{L})(?:les|nous|vous)\s+\p{L}+\s+(?:presque\s+)?tous\s+$/iu.test(av)&&/(?<!\p{L})(?:ai|as|a|ont|avait|avaient|eurent|auraient|aurait|avons|avez)\s+(?:presque\s+)?tous\s+$/iu.test(av))return 1;
  if(/se_pronom|_se_ce|c_ce\|se/.test(r)&&/^ce$/.test(lw)&&(suiv==='faire'&&/(?<!\p{L})pour\s+$/iu.test(av)&&/^\s+faire\s*[,;.]/.test(ap)||ms.some(y=>/:A\b/.test(y))&&!/^\s+\p{L}+\s+(?:vers|sous|sur|contre|dans|par|pour|point|pas|bien|plus|à|en|derrière|devant|entre|avec)(?!\p{L})/u.test(ap)&&/^\s+\p{L}+(?:\s+et\s+\p{L}+)?\s+(\p{L}+)/u.test(ap)&&mor((/^\s+\p{L}+(?:\s+et\s+\p{L}+)?\s+(\p{L}+)/u.exec(ap)[1]).toLowerCase()).some(y=>/:N\b/.test(y))))return 1;
  if(/si_conditionnel/.test(r)&&!/(?<!\p{L})comme\s+s(?:i\s|[’'])[^,;.]*$/iu.test(av))return /(?<!\p{L})(?:demand|sav|sach|su|ignor|dout|voir|vit|délibér|hésit|inform|cherch|propos|discut|répond|conseil|calcul|examin|devin|parti)\p{L}*(?!\p{L})[^.;]*(?<!\p{L})s(?:i\s|[’'])[^.;]*$/iu.test(av)||/!\s*$/.test(ap.split(/[.?…]/)[0])?1:0;
  if(/quel_quelle/.test(r)&&/^(?:allait|allaient|avait|était|est|serait|sera|fut|pouvait|doit|devait)$/.test(suiv)&&/^quell?e?s?$/.test(lw))return 1;
  if(/^c_c'\|s'$/.test(r)&&/^s/.test(lw)&&/^\s*(?:est|était|sont|étaient|fut)(?:\s+\p{L}+[’']?,?){0,6}?\s+\p{L}+(?:é|ée|és|ées|i|ie|is|u|ue|us)(?!\p{L})/iu.test(ap))return 1;
  if(/été\|était/.test(r)&&lw==='été'&&(([a,b])=>b&&(/^(?:un|cet|le|l'|son|mon|en|chaque|autre|ce|du|bel|dernier|plein|prochain)$/.test(b)||mor(b).some(y=>/:A\b/.test(y)&&!/:V/.test(y))))([,((av.match(/(\p{L}+[’']?)\s*$/u)||[])[1]||'').toLowerCase().replace('’',"'")]))return 1;
  if(/conf_auxiliaire/.test(r)&&/^\s+(?:mépris|mort|faim|soif|peur|envie|besoin|honte|pitié|horreur|dédain|confiance)/iu.test(ap))return 1;if(/on_n_a/.test(r)&&/(?:ait|eût|aient)$/.test(lw)&&/^\s+(?:jamais|rien)/.test(ap))return 1;
  if(/fige/.test(r)&&/^quoi ?que ce soit$/.test(lw)&&/^\s+(?:un|une|fort|chose|le|la|l[’']|très|mon|son|des|de|à|pour|en|là|assez|bien)/iu.test(ap))return 1;
  if(/la_article|la_là/.test(r)&&/^là$/.test(lw)&&(/^Là$/.test(mot)&&fv(suiv)||/^(?:matière|prétexte|motif|raison|occasion|sujet|question)$/.test(suiv)))return 1;
  if(/conj_/.test(r)&&A(/:A\b/)&&/(?:ent|e)$/.test(s0)&&/antiqu/.test(lw))return 1;
  if(/^c_(?:a\|à)|a_preposition|a_accent/.test(r)&&lw==='a'&&/^\s+(?:ses|son|sa|un|une|plus|appétit|nom)(?!\p{L})/iu.test(ap)&&(phr.replace(/(?<!\p{L})a(?!\p{L})/u,' ').match(/\p{L}+/gu)||[]).filter(w=>fv(w.toLowerCase())&&!mor(w.toLowerCase()).some(y=>/:[NAGQ]\b/.test(y))).length===0)return 1;
  /* subjonctif : relative, « faire attention à ce que », « nul doute que », « je ne sache pas » */
  if(/vmode/.test(r)){if(/(?<!\p{L})(?:nul doute|ne sache)(?!\p{L})/iu.test(phr)||/^sache$/.test(lw))return 1;if(/faire_|vmode_faire/.test(r)&&/attention/.test(prop))return 1;if(/bien_que/.test(r)&&/(?<!\p{L})peut-être\s+bien\s+qu/iu.test(av))return 1;if(/(?<!\p{L})(?:ce|celle?s?|ceux|à présent|maintenant|en sorte|sorte)\s+qu(?:e\s|[’'])[^.;]*$/iu.test(av)&&/verbes_que|locution|qqch|aime/.test(r))return 1;
    const n=((av.match(/(\p{L}+)\s+qu(?:e\s|[’'])\s*(?:(?!\squ(?:e\s|[’']))[^.;])*$/iu)||[])[1]||'').toLowerCase();if(/verbes_que|aime/.test(r)&&n&&mor(n).some(y=>/:(?:N|A|Q)\b/.test(y))&&!mor(n).some(y=>FINI.test(y)||/:Y\b/.test(y)))return 1;if(/(?<!\p{L})dire\s+qu/iu.test(prop)&&/(?:doi|peu|vien|est|a$|ont$)/.test(lw))return 1;if(/^(?:fût|eût|fusse|eusse|fussent|eussent)$/.test(lw))return 1;if(/sujet_indicatif/.test(r)&&/(?:isse|isses|ise|aille|ît)$/.test(lw)&&/(?<!\p{L})(?:vous|te|le|la|les)\s+$/iu.test(av))return 2}
  if(/negation/.test(r)&&/^(?:firent|fit|font) plus$/.test(lw)&&/^\s*(?::|que|qu[’'])/.test(ap))return 1;
  if(/on_ont/.test(r)&&/^on$/.test(lw)&&fv(suiv)||/on_ont/.test(r)&&/^\s+(?:lui|leur|me|te|nous|vous|le|la|les|l[’']|y|en|ne|n[’'])\s*/.test(ap))return 1;
  return 0}

/* ---------- tournures où la forme écrite se défend : 1 = aucune remarque, 2 = simple « À vérifier » ---------- */
function tolere(t,x){
  const r=x.rule||'',mot=t.slice(x.s,x.e),lw=mot.toLowerCase().replace(/’/g,"'"),av=t.slice(0,x.s),ap=t.slice(x.e),s0=((x.sug||[])[0]||'').toLowerCase().replace(/’/g,"'"),prop=av.slice(Math.max(av.lastIndexOf('.'),av.lastIndexOf('!'),av.lastIndexOf('?'),av.lastIndexOf('…'),av.lastIndexOf(';'))+1),fam=/_(?:gn|ppas|infi|conf|conj|vmode|imp|inte)_|^[cm]_/.test(r);if(!fam&&!/eleu|num_grand/.test(r))return 0;
  /* mot à majuscule au milieu d'une phrase : un nom, jamais une faute d'accord ou de conjugaison */
  if(/^\p{Lu}/u.test(mot)&&s0!==lw&&!/maj|jour_min|accent|négation|negation/i.test(r)&&/[\p{L}\d,’'»)]\s*$/u.test(av)&&!/[.!?…:]\s*[»”"]\s*$/.test(av))return 1;
  if(/jour_minuscule/.test(r)&&/(?:révolution|monarchie|gouvernement|colonne|champs?|dieu|temple|prêtres?|planète|fils|filles?|serviteur|mme|m\.)\s+(?:de\s+)?$/iu.test(av))return 1;
  {const z=tolere2(t,x,r,mot,lw,av,ap,s0,prop);if(z)return z}
  /* la bonne correction d'abord */
  const devant=v=>{if(v&&v!==mot)x.sug=[v,...(x.sug||[]).filter(y=>y&&y!==v)]},suiv=((ap.match(/^\s*(\p{L}+[’']?)/u)||[])[1]||'').toLowerCase().replace('’',"'"),prec=((av.match(/(\p{L}+[’']?)\s*$/u)||[])[1]||'').toLowerCase().replace('’',"'");
  if(/^mira$|^vira$/.test(s0)&&/^[mv]irent$/.test(lw))devant(lw[0]+'it');
  {const m=/^est (il|elle|on)$/.exec(lw);if(m&&(/^(?:n'|ne|en|y|l'|le|la|les|lui|se|s'|me|m'|a|avait|était|fut|eut)$/.test(suiv)||mor(suiv).some(y=>FINI.test(y))&&!mor(suiv).some(y=>/:[ADQ]\b/.test(y))))devant(mot[0]==='E'?'Et '+m[1]:'et '+m[1])}
  if(lw==='peut'&&/^(?:le|du|un|son|ce|à|aussi|si|trop|très|de|malgré|bien|fort)$/.test(prec))devant('peu');
  if(lw==='a'&&s0==='ont'&&suiv&&!mor(suiv).some(y=>/:Q\b/.test(y))&&!/^(?:pas|été|eu|toujours|jamais|déjà|encore|bien|un|une|des|du|de|plus|beaucoup|peu)$/.test(suiv))devant('à');
  if(lw==='est'&&s0==='sont'&&/^(?:de|d'|les|des|ses|leurs|ces)$/.test(suiv)&&(ap.split(/[.;:!?…]/)[0].match(/(?<!\p{L})(?:(?:qui|que|dont|où)\s+)?\p{L}+/gu)||[]).some(w=>!/\s/.test(w)&&/(?:aient|èrent|irent|urent)$/.test(w)))devant('et');
  if(lw==='son'&&/^(?:sons|sa)$/.test(s0)&&/^(?:le|la|les|vos|nos|mes|ses|tes|leurs|des)$/.test(suiv))devant('sont');
  if(/non_verbe_après_préverbes/.test(r)&&/é$/.test(lw)){const b=((av.match(/(\p{L}+)\s+(?:(?:me|te|se|nous|vous|le|la|les|lui|leur|y|en)\s+|[mtsl][’'](?:en\s+|y\s+)?)+$/iu)||[])[1]||'').toLowerCase(),v=lw.replace(/é$/,'er');if(b&&mor(v).some(y=>/:Y\b/.test(y))&&!mor(b).some(y=>/:N\b/.test(y))||/^(?:de|pour|à|sans|peut|va|vais|viens|vient|doit|veut|faut|pouvait|voulait|devait|allait)$/.test(b))devant(v)}
  /* « aisé de les interrogé » : l'infinitif passe devant l'accord */
  if(/_gn_les/.test(r)&&/é$/.test(lw)&&/(?<!\p{L})(?:de|pour|à|sans)\s+les\s+$/iu.test(av)){const v=lw.replace(/é$/,'er');if(mor(v).some(y=>/:Y\b/.test(y)))x.sug=[v,...(x.sug||[]).filter(y=>y!==v)]}
  /* infinitif proposé à la place d'un participe accordé, ou après « de », « par lui » : « rien de cassé », « les réformes par lui tentées » */
  if(/(?:er|ir|re)$/.test(s0)&&mor(lw).some(y=>/:Q\b/.test(y))){if(/(?:ées?|és)$/.test(lw))return 1;if(/(?<!\p{L})(?:rien|quoi|personne|quelqu[’']un|quelque chose|ceci|cela|(?:apercevait|voyait|restait|avait|a))\s+(?:de|d[’'])\s*(?:bien |mal |très |plus |trop |non |si )?$/iu.test(av))return 1;if(/(?<!\p{L})par\s+(?:lui|elle|eux|elles|moi|nous|vous|toi)\s+$/iu.test(av))return 1}
  if(/participe_structure/.test(r)&&(/(?<!\p{L})(?:c[’']|ce\s+)(?:est|était|eût été|serait|sera|fut|aurait été)\s+$/iu.test(av)||/(?<!\p{L})(?:mis|mit|mirent|mettre|mets|met|mettait|mîmes|mettant)(?:\s+(?!que|qui|et|ou)\p{L}+[’']?){1,5}\s*$/iu.test(av)))return 1;
  /* « sans même s'en douter » : pronominal avec « en » */
  if(/s_en_sans/.test(r)&&(/(?<!\p{L})(?:sans|pour|de|à|ni|et|ou|même|bon|plus|pas|jamais|peut|put|pouvait|voulut|voulait|doit|dut|devait|parut|semble|semblait|fallait|faut|va|allait|vint|sembla|chose|,)\s*$/iu.test(av)||/^\s+(?:douter|apercevoir|soucier|occuper|aller|prendre|tenir|vouloir|servir|charger|contenter|passer|sortir|tirer|remettre|souvenir|moquer|plaindre|réjouir|étonner|excuser|éloigner|approcher|emparer|débarrasser|délivrer|défaire|détacher|détourner|écarter|faire|trouver|rendre|retourner|venir|accommoder|inquiéter|lasser|priver|repentir|rapporter|assurer|convaincre|rappeler|méfier|défendre|échapper|enorgueillir|vanter|nourrir|inspirer)(?!\p{L})/iu.test(ap)))return 1;
  if(/rappeler_de/.test(r)&&/(?:^|\s)des$/i.test(lw)&&!/^\s+(?:détails|paroles)(?!\p{L})/u.test(ap))return 1;
  /* expressions toutes faites */
  if(/^ce$/.test(lw)&&/(?:^|[.!?…,;:—–«]\s*|(?<!\p{L})(?:et|mais|tout)\s+)$/iu.test(av)&&/^\s+(?:faisant|disant|nonobstant)(?!\p{L})/iu.test(ap))return 1;if(/incohérences/.test(r)&&/(?<!\p{L})ce\s+(?:me|nous)\s*$/iu.test(av))return 1;if(/^(?:nous|me)$/.test(lw)&&/(?<!\p{L})ce\s+$/iu.test(av)&&/^\s+semble/.test(ap))return 1;
  if(/foi_fois/.test(r)&&/(?<!\p{L})(?:une|cette)\s+bonne\s+$/iu.test(av)&&lw==='fois')return 1;if(/tous|tout/.test(r)&&/(?<!\p{L})(?:avant|par-dessus|en|après|malgré|surtout)\s+$/iu.test(av)&&lw==='tout')return 1;
  if(/cents/.test(r)&&/^\s+(?:\p{L}+-?)*ième/u.test(ap)||/ième$/.test(lw))return 1;if(lw==='demi'&&/(?<!\p{L})(?:ans|mois|jours|siècles|kilomètres|mètres|francs|litres|sous|kilos)\s+et\s+$/iu.test(av))return 1;
  if(lw==='est'&&/(?<!\p{L})(?:vents?|d|côte|l|brise|mousson)(?:\s+d)?[’']$/iu.test(av))return 1;if(lw==='est'&&/(?<!\p{L})force\s+$/iu.test(av))return 1;
  if(/est-y|est-y|’est-y|'est-y/.test(lw)||/(?<!\p{L})c[’']$/i.test(av)&&/^est-y/i.test(mot+ap))return 1;
  if(/foi|conf_a_à|conf_à/.test(r)&&/(?:^|\s)à\s+(?:poignées?|flots?|brassées?|tâtons|foison|pleines)$/iu.test(av+mot))return 1;if(/(?:^|\s)à\s+$/iu.test(av)&&/s$/.test(lw)&&mor(lw).some(y=>/:N\b.*:p\b/.test(y))&&/(?:er|é)$/.test(s0))return 1;
  if(/union/.test(r)&&/[\p{L},]\s+\p{Lu}\p{Ll}+\s+(?:la|le|les)?\s*$/u.test(av))return 1;
  /* « moi qui fais », « toi qui rappelles » même de loin */
  if(/conj_(?:1s|2s|1s_2s|toi|je)|conf_qui_adj|^m_qui|vmode/.test(r)&&/(?<!\p{L})(?:moi|toi)(?!\p{L})[^.;!?]*(?<!\p{L})qui(?:\s+(?:ne|n[’']|me|m[’']|te|t[’']|nous|vous|les?|la|l[’']|y|en|lui|leur))*\s*$/iu.test(av)&&mor(lw).some(y=>/:1s/.test(y)&&/(?<!\p{L})moi(?!\p{L})/iu.test(prop)||/:2s/.test(y)&&/(?<!\p{L})toi(?!\p{L})/iu.test(prop)))return 1;
  /* « une lance plus haute que les autres se détacha », « ses cheveux blancs comme la neige étaient… » : le nom voisin est dans une comparaison */
  if(/^m_sujet|_conj_/.test(r)&&/(?<!\p{L})(?:comme|(?:plus|moins|aussi)\s+\p{L}+\s+que)\s+(?:le|la|les|l[’']|un|une|des)\s*\p{L}+\s+(?:(?:se|s[’']|le|la|les|lui|leur|y|en|ne|n[’'])\s*)*$/iu.test(av))return 1;
  if(/^m_qui/.test(r)&&/ons$/.test(lw)&&/(?<!\p{L})(?:et\s+moi|nous)\s+qui(?!\p{L})/iu.test(av))return 1;
  /* télégramme : « Arriverai demain. » */
  if(/conj_(?:1s|1p|2s|2p|1s_2s)_sans_sujet/.test(r)&&/(?:^|[.!?:…;«—–]\s*)$/.test(av)&&/_1[sp]_/.test(r)&&/^(?:\s+\p{L}+){0,4}\s*[.!]/u.test(ap))return 2;
  if(/imp_verbe_groupe|conj_/.test(r)&&/(?<!\p{L})(?:ainsi|alors|là|ici|avec\s+\p{L}+)\s+$/iu.test(av)&&/^\s+(?:le|la|l[’']|les|cet|cette|ce|ces|un|une|quelque|son|sa|ses|notre|mon|ma|des)(?!\p{L})/iu.test(ap)&&/it$|et$|a$|ut$|aient$|ent$/.test(lw))return 1;
  /* fût, eût suivis d'un participe : conditionnel passé littéraire */
  if(/fut\|fût|eut\|eût/.test(r)&&/^[fe]ût$/.test(lw)&&/^\s+(?:pas |point |plus |jamais |bien |sans doute |peut-être )?\p{L}+(?:é|ée|és|ées|i|is|it|u|ue|us|ues)(?!\p{L})/u.test(ap))return 1;if(/fut\|fût|eut\|eût/.test(r)&&/^[fe]ût$/.test(lw)&&/(?<!\p{L})(?:quoiqu|bien qu|pour qu|afin qu|avant qu|sans qu|jusqu[’']à ce qu|encore qu)(?:e\s|[’'])[^.;!?]*$/iu.test(av))return 1;
  if(/vmode/.test(r)){if(/prendre_garde|il_arrive/.test(r))return 2;if(/encore/.test(r)&&/(?<!\p{L})(?:plus|moins|mieux)(?!\p{L})[^,;.]*encore\s+qu/iu.test(av))return 1;if(/(?<!\p{L})dire\s+qu(?:e\s|[’'])[^,;.!?]*$/iu.test(prop)&&/^\s*(?:—\s*|«\s*)?(?:et\s+)?dire\s/iu.test(prop))return 1}
  /* négation : « s'il avait jamais su », « croire qu'on arriverait jamais » */
  if(/negation/.test(r)&&/(?:jamais|rien|personne|aucune?)$/iu.test(lw)&&/(?<!\p{L})(?:si|s[’']|que|qu[’']|sans|avant)[^,;.!?]*$/iu.test(av))return 2;
  if(/futur_recit/.test(r)&&!/(?<!\p{L})(?:avait|avaient|avais|eut|a|ont|ai|as|était|étaient|fut|étais)\s+(?:\p{L}+\s+)?dit\s/iu.test(av)&&/(?<!\p{L})(?:dit|dis|écrit|sait|crois|croit|pense|promet|espère|comprend|comprendra|verra)(?!\p{L})[^.;!?]*$/iu.test(av)&&!(prop.toLowerCase().match(/\p{L}+/gu)||[]).some(w=>/(?:èrent|irent|ait|aient)$/.test(w)||w.length>3&&/a$/.test(w)&&mor(w).some(y=>/:Is\b/.test(y))))return 2;
  /* homophones */
  if(lw==='où'&&s0==='ou'&&!/(?:er|ir|re)\s*$/.test(av)){const L=(ap.match(/^\s+[^.;:!?…]*/)||[''])[0].match(/\p{L}+[’']?|,/gu)||[],p=(L[0]||'').toLowerCase().replace('’',"'");
    if(/^(?:je|j'|tu|il|elle|on|nous|vous|ils|elles|le|la|l'|les|un|une|des|son|sa|ses|leurs?|mon|ma|mes|ce|cet|cette|ces)$/.test(p)||/^\p{Lu}\p{Ll}/u.test(L[0]||''))for(let k=1;k<Math.min(9,L.length);k++){const w=L[k].toLowerCase();if(/^(?:et|qui|que|qu[’']|,|ou|de|d[’'])$/.test(w)&&!(w===','&&/^\p{Lu}/u.test(L[0])))break;const m=mor(w);if(/^(?:a|est|avait|était|étaient|avaient|ont|sont|fut|furent)$/.test(w)||m.some(y=>FINI.test(y))&&!m.some(y=>/:[NGADQ]\b/.test(y)))return 2}}
  if(lw==='là'&&/^la$/.test(s0)&&/^\s*(?:[,.;:!?…»—–]|$|(?:dans|sur|sous|devant|derrière|depuis|pour|avec|sans|près|debout|comme|où|encore|aussi|qui|que|parmi)(?!\p{L}))/iu.test(ap)&&!/(?<!\p{L})(?:de|dans|par|sur|à|avec|pour)\s+$/iu.test(av))return 1;
  if(/^quell?es?$/.test(lw)&&/^qu'/.test(s0)&&(/^\s+(?:belle|grande|petite|jolie|étrange|drôle|triste|bonne|mauvaise|longue|folle)(?!\p{L})/iu.test(ap)||(w=>w&&mor(w.toLowerCase()).some(y=>/:N\b/.test(y))&&!mor(w.toLowerCase()).some(y=>FINI.test(y)))((ap.match(/^\s+(\p{L}+)/u)||[])[1])))return 1;
  if(/^une?$/.test(lw)&&/_gn_/.test(r)&&(/^\s+\p{Lu}(?!\p{L})/u.test(ap)||/^\s+(?:rose|orange|violet|marron|mauve|rouge|bleu|vert|jaune|gris|brun|noir|blanc|ocre|pourpre|turquoise)(?!\p{L})/iu.test(ap)))return 1;
  if(/élisions_superflues/.test(r)&&/^\s*hy[èe]n/i.test(ap))return 1;
  /* nom attribut, au singulier : « elles sont cause de », « ils sont matière à », « bord à bord » */
  if(/ppas/.test(r)){const m=mor(lw);if(/être|état/.test(r)&&m.some(y=>/:N\b/.test(y))&&!m.some(y=>/:(?:[AQ]\b|V)/.test(y)))return 1;if(/nous_verbe|vous_verbe/.test(r)&&/(?<!\p{L})(?:rend|rendit|rendait|rendra|fait|fit|semble|parut|laissa|croit|juge)\p{L}*\s+$/iu.test(av)&&/^\s+(?:le|la|l[’']|les|un|une|de|d[’']|que)/iu.test(ap))return 1;if(/(?<!\p{L})tous\s+et\s+toutes(?!\p{L})/iu.test(prop)&&/s$/.test(lw))return 1}
  if(/(?<!\p{L})(?:sa|votre|leurs?|vos)\s+(?:majesté|altesse|excellence|éminence|sainteté|seigneurie|grandeur)s?(?!\p{L})/iu.test(prop)&&/_gn_|ppas|^[am]_|genre/.test(r))return 1;
  /* correction absente ou réduite à rien : on ne peut pas annoncer une faute */
  if(!s0.trim()&&/_gn_/.test(r))return 2;
  return 0}

/* ---------- fausses alertes connues de Grammalecte : true = à retirer ---------- */
function aRetirer(t,g){
  const mot=t.slice(g.s,g.e),avant=t.slice(0,g.s),apres=t.slice(g.e),r=g.rule||'';
  if(/conj_elle|conj_il/.test(r)&&/\bni\s+\S+(?:\s+\S+)?\s+ni\b/i.test(t))return true;                        // « ni lui ni elle n'y croyaient »
  if(/ppas_pron_pluriel/.test(r)&&/Si le syntagme/.test(g.msg)&&/^\s+(?:près|loin|autour|au|à|dans|sur|sous|devant|derrière|contre|en|par|côte|auprès|là|ici|face|entre|parmi|vers|chez)(?!\p{L})/u.test(apres))return true; // « assises près du feu »
  if(/ppas_nous_avoir|ppas_vous_avoir/.test(r)&&/(?:quel(?:le)?s?\s+\p{L}+|\bqu[e’'])\s*[^.,;]*$/iu.test(avant))return true; // « quelle surprise il nous a faite »
  if(/conj_2s_sans_sujet/.test(r)&&/\bvous\s+$/i.test(avant)&&mor(mot.toLowerCase()).some(x=>/:2p/.test(x)))return true; // « vous vous tûtes »
  if(/maj_gentilés/.test(r)&&/^(?:suisse|japonaise?|hollande|polonaise|berline|limousine|russe)$/i.test(mot)&&/^\s*,/.test(apres))return true; // « une suisse, » (une montre)
  const M=mor(mot.toLowerCase()),accord=/_gn_|gv\d__ppas|_conj_/.test(r);
  if(/conj_sujet_verbe_interrogat/.test(r)&&/[,?!…»]\s*$/.test(avant))return true;                            // incise : « …, répondit-il »
  if(/_gn_/.test(r)&&/^\p{Lu}/u.test(mot)&&/[^.!?…\s—–«]\s*$/.test(avant))return true;                        // prénom : « Cette semaine-là, Chéri fit… »
  if(/_gn_.*virg/.test(r)&&/,\s*$/.test(avant)&&M.some(x=>FINI.test(x)||/:E\b/.test(x))&&!M.some(x=>/:A\b|:Q\b/.test(x)&&!/:V/.test(x)))return true; // « Au besoin, dites… »
  if(/_gn_/.test(r)&&/^(?:droit|court|ras|net|fin|menu|haut|bas)$/i.test(mot)&&/(?:coupé|taillé|tondu|rasé|planté|dressé|haché|tranché|cassé)e?s\s+$/iu.test(avant))return true; // « les cheveux coupés droit »
  if(accord&&/«\s*$/.test(avant)&&/^\s*[…»]/.test(apres))return true;                                          // mot cité
  if(/conj_1p_sans_sujet/.test(r)&&/\bnous\s+$/i.test(avant)||/conj_2p_sans_sujet/.test(r)&&/\bvous\s+$/i.test(avant))return true;
  if(/ppas/.test(r)&&/ant$/.test(mot)&&M.some(x=>/:P\b/.test(x)))return true;                                  // « ma mère apparut tenant… »
  if(/vmode/.test(r)&&/^(?:fût|eût|fussent|eussent)$/i.test(mot))return true;                                  // « se fût-il agi », tour littéraire
  if(/_gn_/.test(r)&&/^(?:le|la|l|un|une|les|des)$/i.test(mot)&&/^\s*\p{Lu}\p{Ll}/u.test(apres))return true;       // surnom : « la Brûlé »
  if(/ppas_3[sp]/.test(r)&&/\bc[’'](?:est|était)\s+(?:dans|avec|sur|sous|par|pour|en|de)\s+(?:ces|les|des|mes|tes|ses|nos|vos|leurs|cette|la|une)\s+\p{L}+\s+$/iu.test(avant))return true;
  if(/_se_être/.test(r)&&/^(?:écrit|parlé|souri|plu|succédé|téléphoné|menti|dit|promis)$/i.test(mot))return true; // « ils se sont écrit » : invariable
  if(/infi_savoir/.test(r)&&/\bqu(?:e\s+|[’'])\s*\p{L}+\s+\p{L}+\s+$/iu.test(avant))return true;                // « un fusil qu’elle savait chargé »
  if(/ppas_det_nom_avoir/.test(r)&&/\bque\s+[^.;:!?]*$/i.test(avant))return true;                              // « les fourrés que les gendarmes avaient battus »
  if(/COD_que_avoir/.test(r)&&/\bc[’'](?:est|était)\s[^.;!?]*$/i.test(avant))return true;                      // « c’est grâce à toi que vous avez assisté »
  if(/conf_à_vconj/.test(r)&&/^\p{Lu}/u.test(mot))return true;
  if(/_gn_les_/.test(r)&&/\b(?:de\s+la\s+|de\s+l[’']|du\s+|d[’']une?\s+)\p{L}+\s+$/iu.test(avant))return true;     // « les catastrophes de l’année terrible »
  if(/_gn_toute/.test(r)&&/^\s+en\s/.test(apres))return true;
  if(/maj_mois/.test(r)&&/\bQuatorze\s+$/.test(avant))return true;
  if(/maj_gentilés/.test(r)&&(/\p{Lu}\p{L}+\s+$/u.test(avant)||/^indienne$/.test(mot)))return true;            // « Crédit Rouennais », « une indienne » (tissu)
  if(/gn_nombre_plur/.test(r)&&TEMPSN.test((avant.match(/(\p{L}+)\s+$/u)||[])[1]||''))return true;                  // « elle demeura quarante heures étendue »
  if(/_gn_/.test(r)&&/^(?:court|ras|long|droit)$/.test(mot)&&/(?<!\p{L})cheveux\s+(?:(?:très|trop|assez|plus|tout|si)\s+)?$/iu.test(avant)&&/(?<!\p{L})(?:coup|taill|port|ras)\p{L}*\s/iu.test(avant))return true;   // « couper les cheveux court » : employé comme adverbe
  if(/gn_plein_de/.test(r)&&/^plein/i.test(mot)&&/s$/i.test(mot))return true;                                  // « des yeux pleins de feu »
  if(/vmode_locution_que/.test(r)&&/(?:en|de)\s+(?:sorte|façon|manière)\s+qu(?:e\s|[’'])[^,;:.!?]*$/iu.test(avant))return true;   // conséquence réelle : « en sorte qu'ils ne pouvaient atterrir »
  if(/élisions_superflues/.test(r)&&/^\s*H\p{L}/u.test(apres))return true;                                      // « d'Henry »
  if(/COD_que_avoir/.test(r)&&/^\s+(?:de\s|d[’']|à\s)\s*(?:(?:me|te|se|le|la|les|lui|leur|y|en|ne)\s+|[mtsln][’'])*(\p{L}+)/u.test(apres)&&mor(RegExp.$1.toLowerCase()).some(x=>/:Y\b/.test(x)))return true; // « la lettre qu'il avait promis d'écrire »
  if(/que_où_comment_verbe_sujet_sing/.test(r)&&M.some(x=>/:3p/.test(x))&&/^\s+(?:\p{L}+[’']?\s*){1,7}\s(?:et|ni)\s/u.test(apres))return true;                  // « l'avantage que donnent l'arrestation et l'évasion »
  if(/gn_la_2m/.test(r)&&/(?<!\p{L})(?:avait|a|ont|avaient|eut|aura|ayant)\s+(?:\p{L}+\s+)?la\s+(?:première|seule|dernière|veille)\s+$/iu.test(avant)&&M.some(x=>/:Q\b/.test(x)))return true; // « y avait la première jeté le trouble »
  if(/ppas_avoir_été/.test(r)&&/^\s+(?:(?:me|te|se|le|la|les|lui|leur|y|en)\s+|[mtsl][’'])?(\p{L}+(?:er|ir|re|oir))(?!\p{L})/u.test(apres)&&mor(RegExp.$1.toLowerCase()).some(x=>/:Y\b/.test(x)))return true; // « elle a été chercher » : est allée
  if(/conf_ce/.test(r)&&/^se$/i.test(mot)&&/(?<!\p{L})(?:de|à|pour|sans)\s+$/iu.test(avant)&&/^\s+(?:rien|bien|mal|mieux|tout|trop|jamais|plus|pas)\s+(\p{L}+)/u.test(apres)&&mor(RegExp.$1.toLowerCase()).some(x=>/:Y\b/.test(x)))return true; // « sans se rien rappeler », « de se bien conduire »
  return false}

/* ================== SUGGESTIONS D'ORTHOGRAPHE ================== */
/* mots très courants : départagent deux candidats aussi proches l'un que l'autre */
const COURANTS=mots(`même mêmes très après près tête têtes fenêtre fenêtres père mère frère pièce pièces déjà forêt forêts rivière épaule épaules théâtre élève élèves lumière lumières château châteaux soirée garçon garçons leçon leçons reçu reçue cœur cœurs sœur sœurs œil nœud bœuf œuvre œuvres vœu vœux contrôle étouffé poussière numéro dîner côté côtés bientôt derrière cimetière arrêt arrêts gêne grâce commençait être étaient était été où là voilà idée idées année années entrée journée poussé allée armée pensée pensées bouée musée lycée santé beauté vérité réalité liberté qualité société café mélange mémoire même événement événements problème problèmes système mètre mètres lettre siècle siècles colère manière manières matière lèvres lèvre fièvre chèvre prière prières barrière carrière arrière dernière première dernières premières entière légère chère étrangère sévère mystère caractère cimetière rêve rêves bête bêtes fête fêtes quête tempête crête prêt prête prêts intérêt enquête conquête hôtel hôpital tôt plutôt aussitôt tantôt rôle drôle fantôme fantômes icône île îles maître maîtres traître naître connaître paraître disparaître reconnaître boîte boîtes goût dégoût août coûte sûr sûre mûr âge âme âmes pâle pâles lâche tâche bâtiment bâton château gâteau gâteaux âgé âgée fâché dégât ça français française reçut déçu déçue façon façons façade glaçon soupçon soupçons aperçu balançait avançait lança lançait menaçant menaçait fiancé fiancée énorme énormes étrange étranges étage étages étoile étoiles école écoles écrit écrire écran épée état états étroit étroite éclat éclair éclairs équipe équipage énergie époque également évidemment étonné étonnée élevé élevée élégant élégante émotion émotions épais épaisse épuisé épuisée effrayé désert déserte désespoir détail détails début décembre décision degré délicat démon dépôt désir désirs détresse général génie géant géante gérer hésita hésitait hésiter héros héritage légende métal métier mélodie médecin méchant méchante ménage mépris mérite méthode mémé névé nécessaire négligé numéros opéra opération paupière paupières pénétra période péril périls pétale phénomène poème poète poussa précédent précieux précis précise préfère préférait préparer présence présent président présence prétexte prévenir prévu quatrième récit récolte réel réelle réfléchir réfléchit refléter régime région règle règles règne réponse réponses répondit répéta répondre répétait réserve résista résolu respiré réussi réussir rêvait rêver révéla révolte séparé séparer série sérieux sérieuse siège sièges silencieux spécial spéciale télévision téléphone téméraire témoin témoins ténèbres terrifié thé tiède trésor trésors trêve troisième vélo vérifier véritable créature créatures crème cérémonie célèbre célébrer déesse frère frères mère mères pères hé`);
const VOY={a:'àâ',e:'éèêë',i:'îï',o:'ô',u:'ùûü',c:'ç'};
/* toutes les façons d'accentuer un mot (cédilles et ligatures comprises), validées par le dictionnaire */
function accentuations(w){
  const b=sansAccent(w.toLowerCase()),out=new Set(),bases=new Set([b]);if(/oe/.test(b))bases.add(b.replace(/oe/g,'œ'));if(/ae/.test(b))bases.add(b.replace(/ae/g,'æ'));
  for(const x of bases){if(x!==w&&BON(x))out.add(x);const pos=[];for(let i=0;i<x.length;i++)if(VOY[x[i]]&&!(x[i]==='c'&&!/[aou]/.test(x[i+1]||'')))pos.push(i);
    let n=0;const va=(s,k,reste)=>{if(n++>6000)return;for(let j=k;j<pos.length;j++)for(const a of VOY[x[pos[j]]]){const y=s.slice(0,pos[j])+a+s.slice(pos[j]+1);if(y!==w&&BON(y))out.add(y);if(reste>1)va(y,j+1,reste-1)}};va(x,0,x.length>11?2:3)}
  return[...out]}
/* distance pondérée : accents et lettres doublées coûtent peu, une lettre changée coûte cher */
function distance(a,b){
  const A=a.length,B=b.length,D=Array.from({length:A+1},(_,i)=>[i]);const sa=sansAccent;for(let j=0;j<=B;j++)D[0][j]=j;
  const eq=(x,y)=>x===y?0:sa(x)===sa(y)?.2:'aeiouy'.includes(sa(x))&&'aeiouy'.includes(sa(y))?.8:/^(?:[sc][cs]|[kcq][kcq]|[gj][gj]|[sz][sz]|[mn][mn]|[td][td]|[fv][fv])$/.test(x+y)?.8:1.1;
  for(let i=1;i<=A;i++)for(let j=1;j<=B;j++){const dbl=x=>x;
    const sup=a[i-1]===a[i-2]||a[i-1]===b[j-1]&&a[i-1]===a[i]?.45:/[ehst]/.test(a[i-1])&&i===A?.7:.9,ins=b[j-1]===b[j-2]?.45:/[ehstxd]/.test(b[j-1])&&j===B?.7:.9;
    let d=Math.min(D[i-1][j]+sup,D[i][j-1]+ins,D[i-1][j-1]+eq(a[i-1],b[j-1]));if(i>1&&j>1&&a[i-1]===b[j-2]&&a[i-2]===b[j-1])d=Math.min(d,D[i-2][j-2]+.6);D[i][j]=d}
  return D[A][B]+(a[0]!==b[0]&&sa(a[0])!==sa(b[0])?.5:0)}
const LETTRES='abcdefghijklmnopqrstuvwxyzéèêàâçîôûœ';
function proches(w,filtre){
  const c=new Set();const go=x=>{if(x.length>1&&x!==w&&!c.has(x)&&BON(x))c.add(x)};accentuations(w).forEach(go);
  for(let i=0;i<=w.length;i++){if(i<w.length){go(w.slice(0,i)+w.slice(i+1));if(i<w.length-1)go(w.slice(0,i)+w[i+1]+w[i]+w.slice(i+2))}
    for(const l of LETTRES){go(w.slice(0,i)+l+w.slice(i));if(i<w.length)go(w.slice(0,i)+l+w.slice(i+1))}}
  if(SUGG)(SUGG(w)||[]).forEach(x=>{if(x!==w)c.add(x)});
  return[...c].filter(x=>!filtre||filtre(x)).map(x=>[x,distance(w,x.toLowerCase())-(COURANTS.has(x)?.15:0)]).sort((a,b)=>a[1]-b[1]).map(x=>x[0])}
/* formes verbales inventées (« il voya », « ils prendèrent », « vous faisez ») : radical fautif + terminaison → vraie forme */
const RADICAUX={voir:'voy voi',dire:'dis di',prendre:'prend pren prenn',apprendre:'apprend appren',comprendre:'comprend compren',surprendre:'surprend surpren',faire:'fais fai',venir:'ven vien',revenir:'reven revien',devenir:'deven devien',tenir:'ten tien',retenir:'reten retien',mettre:'mett met',permettre:'permett',promettre:'promett',savoir:'sav',pouvoir:'pouv peuv',vouloir:'voul veul',devoir:'dev doiv',croire:'croi croy croiv',lire:'lis',écrire:'écriv ecriv',boire:'boi boiv buv',recevoir:'recev reçoiv',apercevoir:'apercev aperçoiv',ouvrir:'ouvr',offrir:'offr',souffrir:'souffr',découvrir:'découvr',courir:'cour',mourir:'mour meur',sortir:'sort',partir:'part',dormir:'dorm',sentir:'sent',servir:'serv',suivre:'suiv',vivre:'viv',conduire:'conduis',construire:'construis',détruire:'détruis',résoudre:'résolv resolv',conclure:'conclu',éteindre:'éteind éteign eteign',peindre:'peind peign',craindre:'craind craign',rejoindre:'rejoind rejoign',perdre:'perd',rendre:'rend',répondre:'répond',attendre:'attend',entendre:'entend',descendre:'descend',battre:'batt',rire:'ri',sourire:'souri',naître:'naiss',connaître:'connaiss',paraître:'paraiss',disparaître:'disparaiss',asseoir:'assey assoy assi',cueillir:'cueill',fuir:'fuy',coudre:'coud',moudre:'moud',acquérir:'acquér aquér',bouillir:'bouill',valoir:'val',falloir:'fall',aller:'all',être:'êt',haïr:'haï',envoyer:'envoi',voyager:''};
const TERM=[['èrent','Is','3p'],['erent','Is','3p'],['irent','Is','3p'],['urent','Is','3p'],['erait','K','3s'],['erais','K','1s'],['eront','If','3p'],['erons','If','1p'],['erai','If','1s'],['eras','If','2s'],['era','If','3s'],['it','Is','3s'],['ut','Is','3s'],['ât','Sq','3s'],['ai','Is','1s'],['as','Is','2s'],['a','Is','3s'],['ez','Ip','2p'],['ons','Ip','1p'],['ent','Ip','3p'],['es','Ip','2s'],['e','Ip','3s']];
const PAR_RADICAL=new Map();for(const v in RADICAUX)RADICAUX[v].split(' ').forEach(r=>{if(r)(PAR_RADICAL.get(r)||PAR_RADICAL.set(r,[]).get(r)).push(v)});
function formesInventees(w){const out=[];for(const[s,t,p]of TERM)if(w.endsWith(s))for(const v of PAR_RADICAL.get(w.slice(0,-s.length))||[]){const f=forme(v,t,p);if(f&&f!==w&&!out.includes(f))out.push(f)}return out}
const BARBARISMES={pécunier:'pécuniaire',pécuniers:'pécuniaires',infractus:'infarctus',aréoport:'aéroport',aréoports:'aéroports',rénumération:'rémunération',rénumérer:'rémunérer',rénuméré:'rémunéré',omnibulé:'obnubilé',omnibulée:'obnubilée',language:'langage',languages:'langages',dilemne:'dilemme',dilemnes:'dilemmes',malgrès:'malgré',malgres:'malgré',parmis:'parmi',biensur:'bien sûr',biensûr:'bien sûr',quelquepart:'quelque part',cauchemard:'cauchemar',cauchemards:'cauchemars',carapaçonné:'caparaçonné',ect:'etc.',consciament:'consciemment',apparament:'apparemment',apparamment:'apparemment',evidament:'évidemment',évidament:'évidemment',récament:'récemment',récamment:'récemment',vraissemblable:'vraisemblable',desuite:'de suite',davantages:'davantage',enfaite:'en fait',enfait:'en fait',parcontre:'par contre',surement:'sûrement',acceuil:'accueil',acceuillir:'accueillir',acceuilli:'accueilli',ceuillir:'cueillir',receuil:'recueil',orgeuil:'orgueil',cercueuil:'cercueil'};
/* ctx : texte qui précède le mot, pour préférer un nom après « les », un verbe après « il » */
function suggere(mot,ctx){
  const w=mot.toLowerCase().replace(/’/g,"'"),out=[];const put=x=>{x=comme(mot,x);if(x&&x!==mot&&!out.includes(x))out.push(x)};
  if(BARBARISMES[w])put(BARBARISMES[w]);
  const D=ctx?decoupe(ctx.slice(-240)):[],p=(D[D.length-1]||VIDE);
  const veutNom=DETS.has(p.lw)&&!(/^(?:l'|la|leur)$/.test(p.lw)&&SUJ.has((D[D.length-2]||VIDE).lw))||DETP.has(p.lw)||/^(?:du|au|aux)$/.test(p.lw),veutVerbe=SUJ.has(p.lw);
  let x=D.length-1;while(x>=0&&(estAdv(D[x])||/^(?:pas|plus|point|été|peut-être|ainsi|aussitôt|complètement)$/.test(D[x].lw)))x--;
  const veutPP=lemmes(D[x]||VIDE).some(v=>/^(?:avoir|être)$/.test(v))||/^été$/.test(p.lw);
  const bonus=x=>{const m=mor(x.toLowerCase());let b=0;if(veutNom&&m.length){b+=m.some(y=>/:N\b/.test(y))?-.25:m.some(y=>/:A\b/.test(y))?0:.3;const g=gn({m},/:[NA]\b/);if(DETP.has(p.lw)&&!g.p)b+=.5;if(DETS.has(p.lw)&&!g.s)b+=.5;if(DETF.has(p.lw)&&!g.f||DETM.has(p.lw)&&!g.m)b+=.4}
    if(veutVerbe&&m.length)b+=m.some(y=>FINI.test(y))?-.3:.3;if(veutPP&&m.length)b+=m.some(y=>/:Q\b|:A\b/.test(y))?-.5:.2;return b-(COURANTS.has(x.toLowerCase())?.3:0)};
  /* temps du récit : après un sujet, ou après « et », « puis »…, le verbe suit le temps (et souvent la personne) du dernier verbe conjugué */
  let suite=D.length-1;while(suite>=0&&(CLIT.has(D[suite].lw)||NEG.has(D[suite].lw)||D[suite].lw==='ne'||D[suite].lw==="n'"))suite--;const coord=/^(?:et|ou|puis|mais|,|;)$/.test((D[suite]||VIDE).lw),suj=SUJ.has((D[suite]||VIDE).lw)||veutVerbe;
  let vb=null;if(coord||suj)for(let j=suite-1;j>=0&&suite-j<40;j--){const k=D[j];if(estFini(k)&&!(nom(k)||adj(k)||gram(k))&&!/^(?:le|la|les|l'|un|une|des|du|de|d'|ce|son|sa|ses)$/.test((D[j-1]||VIDE).lw)){vb=k;break}if(coord&&/^[.!?…]$/.test(k.lw))break}
  const tv=vb?tempsDe(vb):'',pv=vb?['1s','2s','3s','1p','2p','3p'].find(q=>pers(vb,q)):'';
  const recit=x=>{if(!tv)return 0;const k={m:mor(x.toLowerCase()),lw:x.toLowerCase()};if(!k.m.some(y=>FINI.test(y)))return 0;const meme=temps(k,tv);return meme?(coord&&pv&&!pers(k,pv)?-.1:-.45):0};
  const tri=l=>l.map((x,i)=>[x,distance(w,x.toLowerCase())+bonus(x)+recit(x),i]).sort((a,b)=>a[1]-b[1]||a[2]-b[2]).map(x=>x[0]);
  /* mot composé mal accentué : chaque partie séparément */
  if(w.includes('-')){const c=accentuations(w);if(c.length)tri(c).forEach(put);else{const q=w.split('-').map(x=>BON(x)?x:(tri(accentuations(x))[0]||''));if(q.every(Boolean)&&BON(q.join('-')))put(q.join('-'))}}
  tri(accentuations(w)).forEach(put);          // ne diffère que par les accents, cédilles ou ligatures
  formesInventees(w).forEach(put);
  tri(proches(w)).forEach(put);
  return out.slice(0,8)}

const outils={decoupe,nom,adj,ppas,inf,gram,estFini,finiSeul,pers,lemmes,gn,accorde,conjugue,tempsDe,coll,estAdv,ADV2,NEG,SUJ,CLIT,TEMPSN,COMPLETIVE,mor,comme};
return{verifie,aRetirer,tolere,hesite,arbitre,rang,propose,suggere,REGLES,outils}}
