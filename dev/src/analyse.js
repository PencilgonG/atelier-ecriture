/* ================================================================
   ANALYSEUR DE PHRASE
   Découpe la phrase en groupes (déterminant, nom, adjectifs) et en propositions, puis cherche pour chaque verbe son sujet,
   pour chaque participe ou adjectif tous les mots auxquels il peut se rapporter.
   Principe : une faute d'accord n'est annoncée que si AUCUN candidat possible n'admet la forme écrite.
   Utilise le découpage et les outils de regles.js (O). Mesure : node dev/outils/mesure.js
   ================================================================ */
function creeAnalyse(O){
const{decoupe,nom,adj,ppas,inf,gram,estFini,finiSeul,pers,lemmes,gn,accorde,conjugue,tempsDe,coll,estAdv,ADV2,NEG,SUJ,CLIT,TEMPSN,COMPLETIVE,mor,comme}=O;
const VIDE={w:'',lw:'',s:-1,e:-1,m:[],ponct:true,vide:true},at=(T,j)=>T[j]||VIDE,a1=(k,re)=>k.m.some(x=>re.test(x)),tous=(k,re)=>k.m.length>0&&k.m.every(x=>re.test(x));
const mots=s=>new Set(s.split(/\s+/));
const PREP=mots("à de d' en dans sur sous avec sans pour par chez vers contre entre derrière devant depuis pendant parmi selon malgré outre hors dès jusque jusqu' après avant sauf excepté durant envers voici voilà suivant concernant moyennant nonobstant"),CONTR=mots('du des au aux');
const DS=mots("le la l' un une ce cet cette mon ton son ma ta sa notre votre leur chaque aucun aucune nul nulle quelque tout toute quel quelle"),DP=mots('les des ces mes tes ses nos vos leurs deux trois quatre cinq six sept huit neuf dix onze douze quinze vingt trente quarante cinquante soixante cent cents mille tous toutes plusieurs quelques certains certaines divers diverses différents différentes maints quels quelles');
const DF=mots('la une cette ma ta sa aucune nulle toute quelle certaines diverses différentes quelles'),DM=mots('le un ce cet aucun nul tout quel certains divers différents quels');
const REL=mots("que qu' dont où lequel laquelle lesquels lesquelles duquel auquel auxquels auxquelles desquels desquelles"),SUB=mots("comment pourquoi combien quand lorsque lorsqu' si comme puisque puisqu' quoique quoiqu' tandis");
const TON=mots('moi toi lui elle eux elles nous vous soi'),FORT=/^[.!?…;:]$/,CASSE=/^[«»“”"()[\]—–]$/;
const COP=/^(?:être|sembler|paraître|devenir|rester|demeurer|redevenir)$/,COPR=/^(?:sentir|croire|trouver|montrer|tenir|juger|révéler|faire|voir|dire|rendre)$/;
const PROSG={celui:'m',celle:'f',chacun:'m',chacune:'f',personne:'',rien:'m',quelqu:'',"quelqu'un":'m',ceci:'m',cela:'m',ça:'m',tout:'m',autrui:'m','elle-même':'f','lui-même':'m'},PROPL={ceux:'m',celles:'f',certains:'m',certaines:'f',plusieurs:'',beaucoup:'',tous:'m',toutes:'f',"quelques-uns":'m',"quelques-unes":'f',"les-uns":'m','elles-mêmes':'f','eux-mêmes':'m'};
const avoirK=k=>lemmes(k).includes('avoir'),etreK=k=>lemmes(k).includes('être');
/* adjectifs et participes au sens strict : pas un nom déguisé */
const qualif=k=>(adj(k)||ppas(k))&&(!gram(k)||/^(?:plein|haut|court|fort|long|net|sûr)e?s?$/.test(k.lw));
/* verbe conjugué à la 3e personne : « marchandises », « choses » ne sont des verbes qu'avec « tu » */
const fini3=k=>estFini(k)&&(pers(k,'3s')||pers(k,'3p')),ETAV=/^(?:est|sont|était|étaient|fut|furent|fût|fussent|sera|seront|serait|seraient|soit|soient|a|ont|avait|avaient|eut|eurent|eût|eussent|aura|auront|aurait|auraient|ait|aient)$/;
const PREA=/^(?:grande?|petite?|bonne?|bon|mauvaise?|beau|belle|bel|vieux|vieille|vieil|jeune|gros|grosse|long|longue|haute?|premiere?|première?|premier|dernier|dernière|autre|même|nouveau|nouvelle|nouvel|vrai|vraie|double|simple|seul|seule|profond|profonde|doux|douce|pauvre|cher|chère|brave|large|plein|pleine|vaste|triste|second|seconde|troisième|quatrième|cinquième|sixième|ancien|ancienne|immense|énorme|certain|certaine|divers|diverse|unique|propre|sainte?|fameux|fameuse|rude|humble|riche|noble|fausse|faux|rare|bref|brève|maigre|folle?|fou|menue?|maigre|lourde?|mince|léger|légère|bel|infime|minuscule|gigantesque|étrange|moindre|étroite?|sombre|rude|affreux|affreuse|terrible|superbe|magnifique)s?$|^beaux$/;
/* noms de locutions : « une fois », « en partie », « du reste », « sans doute » ne décrivent personne */
const LOCN=/^(?:fois|partie|sorte|coup|reste|doute|abord|présent|instant|fait|part|veille|effet|moment|vérité|jour|jours|lendemain|point|contraire|peine|peu|temps|manière|façon|bord|cœur|mesure|suite|commun|général|particulier|bas|haut|force|vain|même|prix|degré)$/;
const COULN=/^(?:marron|orange|incarnat|crème|paille|olive|citron|noisette|cerise|rose|châtain|kaki|turquoise|pourpre)s?$/;

const ABR=k=>/^(?:M|MM|Mme|Mlle|Dr|Me|Mgr|Mrs|Mr|St|Ste|\p{Lu})$/u.test(k.w);
/* ---------- 1. nature de chaque mot dans son contexte ---------- */
function natures(T){const N=[];
  const av=i=>{let j=i-1;while(j>=0&&N[j]==='ADV')j--;return j};
  for(let i=0;i<T.length;i++){const k=T[i],p=at(T,i-1),n=at(T,i+1),lw=k.lw;let c;
    if(k.ponct)c='.';
    else if(/^\d+$/.test(p.lw)&&/^(?:er|re|ère|e|è|ème|nde?|d)$/.test(lw)||/^\d+(?:er|re|ère|e|è|ème|nde?)$/.test(lw)){c='A';if(/^\d+$/.test(p.lw))N[i-1]='A'}
    else if(/^(?:cesse|doute|relâche|exception|arrêt|fin|peine|retard)$/.test(lw)&&p.lw==='sans'){N[i-1]='ADV';c='ADV'}
    else if(/^(?:une?|aucune?)$/.test(lw)&&/^(?:de|d'|des|du)$/.test(n.lw))c='DET';
    else if(/^(?:ton|son)$/.test(lw)&&(N[i-1]==='DET'&&/^(?:le|un|ce|du|au|quel|aucun)$/.test(p.lw)||N[i-1]==='A'&&N[i-2]==='DET'&&!/^tou/.test(p.lw)))c='N';
    else if(/^(?:retraite|fuite|marche|route|face|guise|forme|place|garde)$/.test(lw)&&p.lw==='en'&&!/^(?:SUJ|NE|QUI|CLI)$/.test(N[i-2]||'')){N[i-1]='PREP';c='N'}
    else if(nom(k)&&/^(?:sous|personne|vers|contre|avant|rien|point|pas|bien|mal|devant|derrière|entre)$/.test(lw)&&(N[i-1]==='DET'||N[i-1]==='NUM'||N[i-1]==='A'&&N[i-2]==='DET'))c='N';
    else if(/^(?:ailleurs|abord|accord|ordinaire|habitude|emblée|avance|ores)$/.test(lw)&&p.lw==="d'"){N[i-1]='ADV';c='ADV'}
    else if(k.maj&&p.lw==='.'&&ABR(at(T,i-2)))c='NP';
    else if(k.maj&&(i===0||at(T,i-1).ponct)&&(SUJ.has(n.lw)?false:fini3(n)||/^(?:ne|n'|se|s'|le|la|l'|les|lui|leur|y|en)$/.test(n.lw))&&mor(k.w).some(x=>/:M1:/.test(x)))c='NP';
    else if(lw==="l'"&&/^(?:a|ont|avait|avaient|eut|eurent|aura|auront|aurait|auraient|ai|as|avais)$/.test(n.lw))c='CLI';
    else if(/^grâce$/.test(lw)&&N[i-1]==='DET')c='N';
    else if(lw==='fort'&&N[i-1]==='V'&&etreK(p)&&/^(?:en|du|de|au|à|loin|des|dans)$/.test(n.lw))c='ADV';
    else if(lw==='fort'&&N[i-1]!=='DET'&&(adj(n)||ppas(n)||estAdv(n)||/^(?:peu|mal|bien|longtemps|loin|tard|tôt)$/.test(n.lw)))c='ADV';
    else if(lw==='peine'&&p.lw==='à'||/^(?:demi|moitié|part|nouveau|coup)$/.test(lw)&&/^(?:à|de|tout-à)$/.test(p.lw)&&!/^(?:de|d')$/.test(n.lw)){N[i-1]='ADV';c='ADV'}
    else if(/^(?:être|avoir)$/.test(lw)&&(!/^(?:un|l'|cet|son|mon|ton|d')$/.test(p.lw)||p.lw==="l'"&&lw==='avoir'&&ppas(n)))c='Y';
    else if(lw==='tout'&&(/^(?:à|de|d'|en|au)$/.test(n.lw)))c='ADV';else if(/^(?:coup|fait|suite|heure|abord)$/.test(lw)&&/^(?:à|de|d'|un)$/.test(p.lw)&&/^(?:tout|toute)$/.test(at(T,i-(p.lw==='un'?3:2)).lw)){for(let q=i-1;T[q]&&!/^toute?$/.test(T[q].lw);q--)N[q]='ADV';c='ADV'}
    else if(ETAV.test(lw)&&!(/^(?:l'|un|le|cet)$/.test(p.lw)&&/^(?:est|fût)$/.test(lw)&&N[i-1]==='DET'&&!/^(?:qui|que|ne)$/.test(at(T,i-2).lw)))c='V';
    else if(k.suf&&estFini(k))c='V';
    else if(/^\d/.test(lw))c='NUM';
    else if(SUJ.has(lw)&&!(TON.has(lw)&&PREP.has(p.lw))&&!(/^(?:elle|elles|nous|vous)$/.test(lw)&&/^(?:et|ou|ni)$/.test(p.lw)))c=/^(?:nous|vous)$/.test(lw)&&((()=>{let j=i+1;while(/^(?:ne|n'|me|m'|te|t'|se|s'|le|la|l'|les|lui|leur|y|en|nous|vous)$/.test(at(T,j).lw))j++;const v=at(T,j);return estFini(v)&&!pers(v,lw==='nous'?'1p':'2p')})()||SUJ.has(p.lw)||N[i-1]==='CLI'||N[i-1]==='NE'||N[i-1]==='N'||N[i-1]==='A'||N[i-1]==='NP'||N[i-1]==='QUI'||inf(n)&&!nom(n))?'CLI':'SUJ';
    else if(TON.has(lw)&&lw!=='lui'&&lw!=='nous'&&lw!=='vous')c='TON';
    else if(/^n[e']$/.test(lw))c='NE';
    else if(lw==='qui')c='QUI';
    else if(REL.has(lw))c='REL';else if(SUB.has(lw)&&!(lw==='si'&&(adj(n)||estAdv(n)||ppas(n))))c='SUB';
    else if(/^(?:et|ou|ni|mais|car|or|puis)$/.test(lw))c='CO';
    else if(/^(?:me|m'|te|t'|se|s'|y)$/.test(lw))c='CLI';
    else if(lw==='en')c=a1(n,/:P\b/)||nom(n)&&!estFini(n)||/^\p{Lu}/u.test(n.w)||qualif(n)&&!estFini(n)&&!ppas(n)||DS.has(n.lw)||DP.has(n.lw)||/^\d/.test(n.lw)||nom(n)&&!/^(?:SUJ|CLI|NE|QUI)$/.test(N[i-1]||'')&&!pers(n,'3p')&&!(pers(n,'3s')&&(N[i-1]==='N'||N[i-1]==='CO'||N[i-1]==='NP'))||nom(n)&&(N[i-1]==='P'||/^(?:N|A|Q)$/.test(N[i-1]||'')&&/^(?:de|d'|du|des)$/.test(at(T,i+2).lw))?'PREP':'CLI';
    else if(/^(?:le|la|l'|les|leur|lui)$/.test(lw)){
      const pv=N[i-1]==='SUJ'||N[i-1]==='CLI'||N[i-1]==='NE'||N[i-1]==='QUI',vn=estFini(n)||inf(n)||/^(?:y|en|lui|leur|ai|as|a|ont|avait|avaient|est|sont)$/.test(n.lw);
      c=lw==='lui'?(vn&&!PREP.has(p.lw)||pv?'CLI':'TON'):pv&&vn?'CLI':vn&&!nom(n)&&!adj(n)&&!(ppas(n)&&!estFini(n))?'CLI':PREP.has(p.lw)&&inf(n)&&!(nom(n)&&!inf(at(T,i+1)))?'CLI':lw==='leur'&&!nom(n)&&!adj(n)?'CLI':'DET'}
    else if(CONTR.has(lw))c='DET';
    else if((DS.has(lw)||DP.has(lw))&&!(/^(?:tout|toute|plusieurs|certains|certaines|quelque|son|ton|un|une|aucun|aucune|nul|nulle)$/.test(lw)&&!(nom(n)||adj(n)||ppas(n)||DS.has(n.lw)||DP.has(n.lw)||n.maj||!n.m.length&&!n.ponct||estAdv(n))))c='DET';
    else if(PREP.has(lw))c='PREP';
    else if(lw in PROSG||lw in PROPL)c='PRO';
    else if(NEG.has(lw)&&!nom(k))c='ADV';
    else if(k.maj&&!(i===0||at(T,i-1).ponct&&at(T,i-1).lw!==',')&&!gram(k)||k.maj&&(!k.m.length||a1(k,/:M[P12]/)&&!nom(k)))c='NP';
    else{const V=fini3(k)||estFini(k)&&/^(?:SUJ|CLI|NE|QUI)$/.test(N[av(i)]||'')||estFini(k)&&!nom(k)&&!adj(k)&&!ppas(k),Nm=nom(k)&&!gram(k),A=adj(k),Q=ppas(k),Y=inf(k),P=a1(k,/:P\b/),j=av(i),pc=j>=0?N[j]:'^',pk=at(T,j);
      const aprD=pc==='DET'||pc==='NUM'||pc==='PREP'&&!Y||pc==='A'&&(N[av(j)]==='DET'||N[av(j)]==='NUM'),aprP=pc==='SUJ'||pc==='CLI'||pc==='NE'||pc==='QUI';
      const aux=pc==='V'&&(avoirK(pk)||etreK(pk));if(A&&pc==='V'&&lemmes(pk).some(y=>COP.test(y))&&(/^(?:haut|bas|fort|court|net|droit|fin|ferme|clair|bon|cher)$/.test(lw)&&!(adj(n)||ppas(n)||estAdv(n))||P&&/ant$/.test(lw)&&(!n.m.length||/^(?:et|pour|de|d'|comme|à)$/.test(n.lw)))){N.push('A');continue}
      if(lw==='tendre'&&pc==='N'&&!DS.has(n.lw)&&!DP.has(n.lw)){N.push('A');continue}
      if(/^haute?s?$/.test(lw)&&pc==='N'&&j===i-1&&!(adj(n)||ppas(n))){N.push('A');continue}
      if((estAdv(k)||ADV2.has(lw)||a1(k,/:W\b/)&&!A&&!V)&&!(Nm&&aprD)&&!(A&&aprD&&(nom(n)||adj(n))))c='ADV';
      else if(Y&&!(Nm&&aprD&&pc!=='PREP'))c='Y';
      else if(P&&!V&&!(A&&(pc==='N'||pc==='DET'))&&!Nm)c='P';
      else if(V&&aprP)c='V';
      else if(aux&&Q)c='Q';
      else if(aprD){if(Nm&&(A||Q)&&(nom(n)&&!gram(n)||/^autres?$/.test(n.lw)&&lw==='bien'||PREA.test(lw)&&(adj(n)||ppas(n))&&nom(at(T,i+2)))&&PREA.test(lw))c='A';else c=Nm?'N':A?'A':Q?'Q':V?'V':gram(k)?'X':k.m.length?'X':'N'}
      else if(V&&!Nm&&!A&&!Q)c='V';
      else if(P&&/ant$/.test(lw)&&!Nm&&!A)c='P';
      else if((pc==='N'||pc==='NP'||pc==='A'||pc==='Q'||pc==='PRO')&&V&&(Nm||A||Q))c=Q&&!/^(?:fait|dit|mis|pris)$/.test(lw)?'Q':A&&!/^(?:porte|marche)$/.test(lw)?'A':'V?';
      else if(V&&Nm)c=pc==='^'||pc==='.'?'N?':'V?';
      else if(Q&&V)c='Q?';
      else if(V&&A)c='A';
      else c=Nm&&!A?'N':A?'A':Q?'Q':Nm?'N':gram(k)?'X':k.m.length?(V?'V':'X'):'N?'}
    N.push(c)}
  return N}

/* « elle sentit ses joues rougirent » : après un verbe de perception et son complément, un verbe conjugué est un infinitif manqué.
   On le lit comme un infinitif, pour que la suite de la phrase garde son vrai sujet (« et fit semblant » : elle) */
const PERCOIT=/^(?:sentir|voir|entendre|regarder|écouter|apercevoir|laisser|faire|ressentir)$/;
function infinitifs(T,N){const R=[];for(let i=0;i<T.length-1;i++){if(!/^(?:V|Q)$/.test(N[i])||!lemmes(T[i]).some(y=>PERCOIT.test(y))||T[i].suf||N[i]==='Q'&&N[i-1]!=='V')continue;
    /* le verbe de perception doit être celui de la phrase : ni relative, ni subordonnée, ni pronom complément devant */
    let d=i-1,bon=true;while(d>=0&&!FORT.test(T[d].lw)){if(N[d]==='QUI'||N[d]==='REL'||N[d]==='SUB'){bon=false;break}d--}if(!bon)continue;
    let p=i-1;while(N[p]==='ADV'||N[p]==='V'&&N[i]==='Q')p--;if(N[p]==='CLI'&&!/^(?:y|en)$/.test(T[p].lw))continue;
    let j=i+1,n=0,tete=-1;while(N[j]==='ADV')j++;const cause=/^(?:laisser|faire)$/.test(lemmes(T[i]).find(y=>PERCOIT.test(y)));
    for(;j<T.length;j++){const c=N[j];if(/^(?:DET|NUM|A|N|N\?|NP|PRO)$/.test(c)){n++;if(/^(?:N|N\?|NP|PRO)$/.test(c))tete=j;continue}if(tete>=0&&c==='PREP'&&/^(?:DET|N|NP|A)$/.test(N[j+1]||''))continue;break}
    if(tete<0&&!(cause&&j===i+1))continue;let v=j;while(N[v]==='CLI'&&/^(?:se|s'|y|en|le|la|les|l')$/.test(T[v].lw))v++;const k=at(T,v);
    /* « il avait vu ces arbres sué du sang », « entendre cette mélodie parfumé l'air » : participe suivi de son complément */
    if(!cause&&v===j&&/^(?:Q|Q\?|A)$/.test(N[v]||'')&&/é$/.test(k.lw)&&ppas(k)&&!nom(k)&&/^(?:le|la|les|l'|un|une|des|du|son|sa|ses|leurs?)$/.test(at(T,v+1).lw)&&N[v+1]==='DET'){const L=[...new Set(lemmes(k))].filter(y=>/er$/.test(y));if(L.length===1){R.push({i:v,inf:L[0]});N[v]='Y'}continue}
    if(!/^V\??$/.test(N[v]||'')||!fini3(k)||ETAV.test(k.lw)||nom(k)&&!a1(k,/:(?:Is|Iq)\b/)||N[v-1]==='CLI'&&T[v-1].lw==='en'&&nom(k)||T.slice(i+1,v).some(y=>/^quel/.test(y.lw))||N[v]==='V?'&&(nom(k)&&/^(?:DET|PREP)$/.test(N[v-1]||'')||adj(k)))continue;if(cause&&tete<0&&!finiSeul(k))continue;
    const L=[...new Set(lemmes(k))].filter(y=>/(?:er|ir|re)$/.test(y)&&!/^(?:être|avoir|pouvoir|devoir|vouloir|falloir|savoir|valoir)$/.test(y));if(L.length!==1||(T[v-1]||{}).lw===L[0])continue;R.push({i:v,inf:L[0]});N[v]='Y'}
  return R}

/* ---------- 2. groupes nominaux ---------- */
const prenom=k=>{const M=mor(k.w),P=M.filter(x=>/:M1:/.test(x));return P.length&&P.length===M.filter(x=>/:M[P12]/.test(x)).length?(P.every(x=>/:M1:f/.test(x))?'f':P.every(x=>/:M1:m/.test(x))?'m':''):''};
const TITRE=/^(?:m|mm|mme|mlle|dr|me|mgr|mrs|mr|st|monsieur|madame|mademoiselle|maître|docteur|miss|lady|lord|sir|don|père|mère|frère|sœur|oncle|tante|capitaine|colonel|général|comte|comtesse|duc|duchesse|prince|princesse|roi|reine|abbé|baron|baronne|marquis|marquise)$/;
const dans0=(T,N,j)=>N[j]==='A'||/^autres?$/.test(at(T,j).lw);
function groupes(T,N){const G=[],dans=new Array(T.length).fill(null);
  const pose=g=>{for(let j=g.a;j<g.b;j++)dans[j]=g;G.push(g);return g};
  for(let i=0;i<T.length;){const k=T[i],c=N[i];
    if(c==='DET'||c==='NUM'){let j=i,pl=false,sg=false,f=false,m=false,contr='';
      const un_=/^(?:une?|aucune?)$/.test(k.lw)?i+1:k.lw==="l'"&&/^une?$/.test(at(T,i+1).lw)?i+2:0;
      if(un_&&/^(?:de|d'|des|du|d’)$/.test(at(T,un_).lw)){pose({a:i,h:un_-1,b:un_,n:'s',g:/e$/.test(T[un_-1].lw)?'f':'m',pro:true,partitif:true,adjs:[]});i=un_;continue}
      if(/^quel(?:le)?s?$/.test(k.lw)&&!(nom(at(T,i+1))||adj(at(T,i+1)))){pose({a:i,h:i,b:i+1,n:/s$/.test(k.lw)?'p':'s',g:/elle/.test(k.lw)?'f':'m',pro:true,det:k.lw,adjs:[]});i++;continue}
      if(un_===i+2&&(at(T,un_).ponct||/^(?:V|CLI|NE|QUI)$/.test(N[un_]||''))){pose({a:i,h:un_-1,b:un_,n:'s',g:/e$/.test(T[un_-1].lw)?'f':'m',pro:true,adjs:[]});i=un_;continue}
      if(un_&&/^(?:et|ou|ni)$/.test(at(T,un_).lw)&&/^(?:l'|un)$/.test(at(T,un_+1).lw)&&/^(?:autre|une)$/.test(at(T,un_+2).lw)){pose({a:i,h:un_-1,b:un_+3,n:'',g:'',pro:true,adjs:[]});i=un_+3;continue}
      if(c==='NUM'&&N[i+1]==='DET'&&T[i+1].maj){i++;continue}
      while(N[j]==='DET'||N[j]==='NUM'){const w=T[j].lw;if(CONTR.has(w)&&j===i)contr=w;if(DP.has(w)||/^(?:des|aux)$/.test(w)||N[j]==='NUM'&&w!=='0'&&w!=='1')pl=true;else if(DS.has(w)||/^(?:du|au)$/.test(w))sg=true;if(DF.has(w))f=true;if(DM.has(w)||/^(?:du|au)$/.test(w))m=true;j++}
      const adjs=[];while((N[j]==='A'||N[j]==='Q'||N[j]==='ADV'||N[j]==='CO'&&N[j+1]==='A'&&N[j-1]==='A')&&!(N[j]==='ADV'&&!(N[j+1]==='A'||N[j+1]==='Q'))){if(N[j]!=='ADV'&&N[j]!=='CO')adjs.push(j);j++}
      let h=-1;if(/^N\??$/.test(N[j]))h=j;else if(N[j]==='NP'){h=j}else if(adjs.length&&(nom(T[adjs[adjs.length-1]])))h=adjs.pop();
      if(h<0&&/^(?:une?|aucune?|quelques|plusieurs|certaine?s)$/.test(k.lw)&&j===i+1&&/^(?:de|d'|des|du|entre|parmi)$/.test(at(T,j).lw)){const pl1=DP.has(k.lw);pose({a:i,h:i,b:j,n:pl1?'p':'s',g:DF.has(k.lw)?'f':pl1&&!/ins$/.test(k.lw)?'':'m',pro:true,partitif:true,adjs:[]});i=j;continue}
      /* « le pittoresque », « les pauvres » : adjectif employé comme nom */
      if(h<0&&adjs.length&&/^(?:plus|moins|mieux)$/.test(at(T,i+1).lw)&&/^(?:N|A|Q|CO)$/.test(N[i-1]||'')){i=j;continue}
      if(h<0&&adjs.length&&!/^(?:des|toute?)$/.test(T[i].lw)&&!(N[i-1]==='CO'&&N[i-2]==='A')&&!contr&&finGroupe(T,N,j)&&!/^(?:même|autre|plus|moins)/.test(T[j-1].lw)&&N[j-1]==='A'){const x=gn(T[j-1],/:A\b/);pose({a:i,h:j-1,b:j,n:pl?'p':'s',g:x.m&&!x.f?'m':x.f&&!x.m?'f':f?'f':m?'m':'',det:k.lw,contr,adjs:[],subst:true,nu:true});i=j;continue}
      if(h<0){i=j>i?j:i+1;continue}
      const H=T[h],x=gn(H,/:N\b/);let e=h+1;if(N[h]==='NP')while(N[e]==='NP'||/^(?:de|d')$/.test(at(T,e).lw)&&N[e+1]==='NP'&&at(T,e+1).maj)e++;else if(TITRE.test(H.lw)||N[e]==='NP'&&!pl)while(N[e]==='NP'||at(T,e).lw==='.'&&H.lw.length<4&&N[e+1]==='NP')e++;
      if(h>i&&adjs.includes(h))continue;
      if(N[h]!=='NP'&&/^(?:de|d')$/.test(at(T,e).lw)&&e>h+1&&N[e+1]==='NP')while(/^(?:de|d')$/.test(at(T,e).lw)&&N[e+1]==='NP'){e+=2;while(N[e]==='NP')e++}
      if(/^(?:salle|chambre|machine|table|fer|pierre)s?$/.test(H.lw)&&at(T,e).lw==='à'&&/^(?:manger|coucher|écrire|coudre|repasser|laver|aiguiser)$/.test(at(T,e+1).lw))e+=2;
      const g={a:i,h,b:e,n:pl?'p':sg?'s':x.p&&!x.s?'p':'s',g:N[h]==='NP'?(f&&k.lw!=='la'?'f':''):k.lw==='quelque'&&H.lw==='chose'&&h===i+1?'m':x.m&&!x.f?'m':x.f&&!x.m?'f':f?'f':m&&!(T[i].lw==="l'")?'m':'',det:T[i].lw,adjs,contr,np:N[h]==='NP',inconnu:!H.m.length};
      if(!g.g&&!g.np)for(const q of[...adjs,...(N[h+1]==='A'?[h+1]:[])]){const y=gn(T[q],/:[AQ]\b/);if(y.m!==y.f&&(y.m||y.f)&&q<h){g.g=y.f?'f':'m';break}}
      if(/-d$/.test(H.lw)&&/^['’]$/.test(at(T,h+1).w)&&/^N/.test(N[h+2]||'')){g.b=e=h+3}if(coll(H)||/^(?:commun|reste|gros|plupart|majorité|moitié|totalité|ensemble|nombre|quantité)$/.test(H.lw))g.coll=true;if(TEMPSN.test(H.lw))g.temps=true;pose(g);i=e;continue}
    if(c==='NP'||TITRE.test(k.lw)&&k.lw.length<6&&N[i+1]==='NP'||TITRE.test(k.lw)&&at(T,i+1).lw==='.'&&N[i+2]==='NP'){let e=i+1;while(N[e]==='NP'||at(T,e).lw==='.'&&TITRE.test(at(T,e-1).lw)&&N[e+1]==='NP'||/^(?:de|d'|du|la|le|des|von|van)$/.test(at(T,e).lw)&&(N[e+1]==='NP'||N[e+2]==='NP'&&/^(?:la|le|l')$/.test(at(T,e+1).lw)))e++;
      pose({a:i,h:i,b:e,n:/^mm$/.test(k.lw)?'p':'s',g:/^(?:mme|mlle|madame|mademoiselle|miss|lady|mrs)$/.test(k.lw)?'f':/^(?:monsieur|mr|sir|lord|dr)$/.test(k.lw)||k.lw==='m'&&at(T,i+1).lw==='.'?'m':c==='NP'?prenom(k):'',np:true,adjs:[]});i=e;continue}
    if(c==='PRO'||c==='TON'){const w=k.lw,s=w in PROSG;pose({a:i,h:i,b:i+1,n:c==='TON'?(/^(?:eux|elles|nous|vous)$/.test(w)?'p':'s'):s?'s':'p',g:c==='TON'?{elle:'f',elles:'f',lui:'m',eux:'m'}[w]||'':(s?PROSG:PROPL)[w],pro:true,ton:c==='TON',adjs:[]});i++;continue}
    if(/^N\??$/.test(c)){const x=gn(k,/:N\b/);let a0=i;while(N[a0-1]==='A'&&!dans[a0-1]&&(PREA.test(T[a0-1].lw)||/^(?:tels|telles|nombreux|nombreuses)$/.test(T[a0-1].lw)))a0--;pose({a:a0,h:i,b:i+1,n:x.p&&!x.s?'p':x.s&&!x.p?'s':'',g:x.m&&!x.f?'m':x.f&&!x.m?'f':'',nu:true,adjs:[],coll:coll(k),temps:TEMPSN.test(k.lw),inconnu:!k.m.length})}
    i++}
  /* ce qui gouverne chaque groupe : une préposition, ou rien */
  for(const g of G){let j=g.a-1;if(N[j]==='ADV'&&PREP.has(at(T,j-1).lw))j--;const p=at(T,j);
    if(g.contr==='du'||g.contr==='au'||g.contr==='aux')g.gov=g.contr;else if(g.contr==='des'){const q=N[g.a-1];g.gov=q==='PREP'?p.lw:q==='CO'&&dans[g.a-2]&&/^(?:de|d'|du|des)$/.test(dans[g.a-2].gov)?'des':dans[g.a-1]&&dans[g.a-1].partitif?'des':/^bien$/.test(at(T,g.a-1).lw)?'':q==='N'||q==='N?'||q==='NP'||q==='A'||q==='Q'||q==='PRO'||/^(?:près|loin|autour|auprès|lors|au-dessus|au-dessous|hors|bas|haut|long)$/.test(p.lw)?'des':''}
    else if(/^d[e']$/.test(p.lw)&&g.nu&&false)g.gov='';
    else if(/^d[e']$/.test(p.lw)&&!g.det&&g.n!=='s'&&!/^(?:N|N\?|NP|A|Q|ADV|PRO)$/.test(N[j-1]||'')&&(dans0(T,N,j+1))){g.gov='';g.nu=false;g.partitifPl=true}                           // « d'autres travaux », « de telles idées » : article
    else g.gov=N[j]==='PREP'?p.lw:g.nu&&!(N[j]==='.'||j<0)&&N[j]!=='CO'?'?':'';
    if(/^(?:autour|près|loin|lors|auprès)$/.test(p.lw))g.gov=g.gov||p.lw;
    if(!g.gov&&N[j]==='P'&&!g.pro)g.objet=true}
  /* coordination : « le père et la mère », « de la paix et de la guerre » */
  for(let x=1;x<G.length;x++){const g=G[x],p=at(T,g.a-1-(g.gov&&!g.contr||g.partitifPl?1:0));if(/^(?:et|ou|ni)$/.test(p.lw)){const q=G[x-1],ecart=T.slice(q.b,g.a).every((y,z)=>/^(?:A|Q|ADV|CO|PREP)$/.test(N[q.b+z]));if(ecart){g.co=p.lw;g.coAvec=q}else g.etProp=true;if(!g.gov&&ecart&&(q.gov||q.sousGov)){/* « de », « à », « en » se répètent : « la mort de cet enfant et la fuite » coordonne « mort » et « fuite » */
      if(!q.sousGov&&/^(?:de|d'|du|des|à|au|aux|en)$/.test(q.gov)&&g.det){let y=x-1;while(y>=0&&G[y].gov)y--;if(y>=0&&T.slice(G[y].b,g.a).every((_,z)=>/^(?:A|Q|ADV|CO|PREP|DET|N|N\?|NP|NUM)$/.test(N[G[y].b+z])))g.coAvec=G[y];else g.sousGov=q.gov}else g.sousGov=q.gov||q.sousGov}}
    else if(at(T,g.a-1-(g.gov&&!g.contr?1:0)).lw===',')g.virg=true}
  return{G,dans}}

/* ---------- 3. propositions : sujet de chaque verbe ---------- */
/* sujet formé du groupe g et de ses coordonnés, jusqu'à la position fin */
function avecCoord(G,g,fin,np){let n=g.n,ge=g.g,nb=1,ou=false,x=G.indexOf(g)+1,P='3';const pers12=q=>q.ton&&/^(?:moi|nous)$/.test(q.w)?'1':q.ton&&/^(?:toi|vous)$/.test(q.w)?'2':'3';P=pers12(g);
  for(;x<G.length&&G[x].a<fin;x++){const q=G[x];if(q.etProp)break;if(q.gov||q.temps&&!g.temps)continue;if(np&&!np.includes(q))break;if(q.co==='et'&&!q.sousGov){nb++;ge=ge==='m'||q.g==='m'?'m':ge===q.g?ge:'';P=P==='1'||pers12(q)==='1'?'1':P==='2'||pers12(q)==='2'?'2':'3'}else if(q.co)ou=true}
  return nb>1?{n:'p',g:ge,nb,p:P,ou}:{n,g:ge,nb,p:P,ou}}
const INCISE=/^(?:dire|répondre|reprendre|répéter|murmurer|crier|écrier|demander|ajouter|répliquer|souffler|gémir|soupirer|hurler|grogner|bégayer|balbutier|insister|protester|rectifier|déclarer|conclure|chuchoter|riposter|remarquer|affirmer|interroger|expliquer|avouer|grommeler|ricaner)$/;
const DIRE=/^(?:dire|répondre|reprendre|répéter|murmurer|crier|écrier|demander|ajouter|répliquer|faire|continuer|poursuivre|souffler|lancer|interrompre|expliquer|songer|penser|observer|déclarer|conclure|gémir|soupirer|hurler|grogner|bégayer|balbutier|insister|protester|rectifier|jurer|affirmer|assurer|avouer|chuchoter|articuler|commencer|prononcer|riposter|remarquer)$/;
function propositions(T,N,G,dans){
  const V=new Map();let pile=[],cl=null;const neuve=(t,i,x={})=>{cl={t,i,np:[],v:-1,...x};pile.push(cl);return cl};
  const remet=(i,sale)=>{pile=[];neuve('main',i,{sale})},abr=j=>TITRE.test(at(T,j).lw)||/^\p{Lu}$/u.test(at(T,j).w);remet(0,/^\p{Ll}/u.test(at(T,0).w));let depuis=0;
  for(let i=0;i<T.length;i++){const c=N[i],k=T[i];
    if(c==='.'){if(FORT.test(k.lw)&&!(k.lw==='.'&&abr(i-1))){remet(i+1,/^(?:et|ou|ni|,)$/.test(at(T,i+1).w));depuis=i+1}else if(CASSE.test(k.lw)){remet(i+1,!(/^\p{Lu}\p{L}*$/u.test(at(T,i+1).w)&&!at(T,i+1).maj1));depuis=i+1}else if(k.lw===','){cl.virg=(cl.virg||0)+1;while(pile.length>1&&(cl.v>=0||cl.mot==='comme'||cl.t==='comp')){pile.pop();cl=pile[pile.length-1]}}continue}
    if(c==='QUI'){const A=antecedents(T,N,G,i);neuve('qui',i,{ante:A});continue}
    if(c==='REL'||c==='SUB'){if(/^(?:que|qu')$/.test(k.lw)&&(NEG.has(at(T,i-1).lw)||/^(?:plus|moins|autant|aussi|plutôt|tel|telle|tels|telles|même|mêmes|autre|autres|ne)$/.test(at(T,i-1).lw)))neuve('comp',i,{sale:true});else if(/^(?:que|qu')$/.test(k.lw)&&/^(?:A|Q|ADV)$/.test(N[i-1]||'')&&T.slice(Math.max(0,i-5),i-1).some(y=>/^(?:plus|moins|aussi|autant)$/.test(y.lw)))neuve('comp',i,{sale:true});else neuve(c==='REL'?'que':'sub',i,{mot:k.lw,sale:k.lw==='comme'});continue}
    if(c==='CO'&&k.lw!=='et'&&k.lw!=='ou'&&k.lw!=='ni'){while(pile.length>1){pile.pop()}cl=pile[0];cl.coupe=i;continue}
    const g=dans[i];if(g&&g.a===i){if(!g.gov&&!g.objet)cl.np.push(g);continue}
    if(c==='SUJ'){if(cl.v>=0){const t=cl;if(pile.length>1&&pile[pile.length-2].v<0&&false)pile.pop();cl={t:t.t==='main'?'main':'suite',i,np:[],v:-1};pile.push(cl)}cl.pron=i;continue}
    if(c==='V'||c==='V?'){
      /* rattache le verbe à la proposition ouverte qui n'en a pas encore */
      if(cl.t==='comp'&&cl.v<0&&cl.pron===undefined&&!cl.np.some(g=>pers(k,'3'+(cl.np.some(y=>y.co)?'p':g.n||'s')))&&!T.slice(cl.i,i).some((_,y)=>N[cl.i+y]==='NE')&&pile.length>1&&pile[pile.length-2].v<0&&(pile[pile.length-2].np.length||pile[pile.length-2].t==='qui')){pile.pop();cl=pile[pile.length-1]}
      const avant=cl;let z=cl;if(z.v>=0){let p=pile.length-1;while(p>=0&&(pile[p].v>=0||pile[p].t==='comp'||!(pile[p].pron!==undefined||pile[p].np.length||pile[p].t==='qui')))p--;if(p>=0&&pile.slice(p+1).every(y=>y.v>=0)){pile.length=p+1;z=cl=pile[p]}else{const ap=z.np.filter(g=>g.a>z.v&&!g.gov),sep=(()=>{for(let j=i-1;j>z.v;j--)if(T[j].lw==='et'||T[j].lw===','||N[j]==='CO')return j;return-1})();const n=ap.filter(g=>g.a>sep&&sep>=0);z=cl={t:'suite',i:sep,np:n,v:-1,partage:n.length?null:(()=>{let q=i-1;while(q>0&&/^(?:CLI|NE|ADV)$/.test(N[q]))q--;const w=at(T,q).lw;return/^(?:et|ou|ni|mais|puis)$/.test(w)&&q>z.v?{suj:z.suj,v:z.v}:w===','&&q>z.v?{suj:z.suj,v:z.v,virg:true}:null})(),sale:z.sale};pile.push(cl)}}
      let d=i;while(d>0&&/^(?:CLI|NE)$/.test(N[d-1]))d--;z.v=i;let su=sujet(T,N,G,z,i,d,dans);
      /* verbe coordonné : si le sujet d'un autre verbe de la phrase admet la forme écrite, on se tait */
      if(su&&su.partage){if(k.lw==='soit'||[...V].some(([q,y])=>q>=depuis&&y.sujet&&(pers(k,y.sujet.p)||(y.sujet.cands||[]).some(g=>g.n&&pers(k,'3'+g.n)&&!y.sujet.pron&&y.sujet.ante)))||/^(?:venir|suivre|entrer|arriver|rester|paraître|apparaître|commencer)$/.test(lemmes(k)[0]||'')&&G.some(g=>!g.gov&&(g.a===i+1||g.a===i+2&&g.partitifPl)&&g.n&&pers(k,'3'+g.n))||z.partage.virg&&(tempsDe(k)!==tempsDe(T[z.partage.v])||DIRE.test(lemmes(k)[0]||'')||su.p[0]!=='3'||G.some(g=>g.a>=depuis&&g.b<=d&&!g.gov&&g.n&&pers(k,'3'+g.n)))||G.some(g=>g.a>=depuis&&g.b<=d&&g.a>z.partage.v&&g.np))su=null}
      if(su&&avant!==z&&avant.suj&&/^(?:et|ou|ni)$/.test(at(T,d-1).lw)&&pers(k,avant.suj.p))su=null;
      z.suj=su;V.set(i,{cl:z,d,sujet:su});continue}}
  return V}
/* noms que « qui » ou « que » (placé en q) peut reprendre, du plus proche au plus éloigné */
function antecedents(T,N,G,q){const R=[];let j=q-1;if(at(T,j).lw===',')j--;
  /* un nom sans déterminant (« des fours à coke qui… ») n'est pas repris par « qui » */
  {const y=G.find(x=>x.b===j+1);if(y&&y.nu&&!y.subst&&y.n==='s'&&/^(?:à|de|d'|en)$/.test(y.gov)&&/^(?:N|N\?|A|Q)$/.test(N[y.a-2]||''))j=y.a-2}
  if(N[j]==='A'&&at(T,j-1).lw===',')j-=2;while(j>=0&&(N[j]==='A'||N[j]==='Q'||N[j]==='ADV'||N[j]==='CO'&&/^(?:A|Q)$/.test(N[j+1])))j--;
  let g=G.find(x=>x.a<=j&&j<x.b);if(!g)return{L:R,sur:false};let sur=!(g.nu&&at(T,g.a-2).lw==='peu');
  for(let n=0;g&&n<5;n++){R.push(g);const x=G.indexOf(g),p=G[x-1];if(!p)break;const E=T.slice(p.b,g.a).map((y,z)=>N[p.b+z]),lie=E.every(c=>/^(?:A|Q|ADV|PREP|CO)$/.test(c))||E.length===0;if(g.co||/^(?:et|ou|ni)$/.test(at(T,g.a-1).lw)||/^(?:et|ou|ni)$/.test(at(T,g.a-2).lw)&&N[g.a-1]==='PREP')R.co=true;if(!lie||!(g.gov||g.co)){break}if(g.co)R.co=true;g=p}
  /* « un homme de vingt-cinq ans qui… », « une manière de tourner les choses qui… » */
  while(R.length>1&&R[0].temps&&/^(?:de|d')$/.test(R[0].gov||''))R.shift();if(R.length&&N[R[0].a-1]==='Y')sur=false;
  return{L:R,sur,co:R.co,virg:at(T,q-1).lw===','}}
function sujet(T,N,G,z,i,d,dans){
  const v=T[i];if(v.suf){if(/^-(?:moi|toi|lui|leur|le|la|les|y|en|ce|là|ci)$/.test(v.suf)||v.suf==='-nous'&&!pers(v,'1p')||v.suf==='-vous'&&!pers(v,'2p'))return null;if(v.suf==='-vous')return{p:'2p',n:'',g:'',vous:true,pron:true,sur:false};const p={'-je':'1s','-tu':'2s','-il':'3s','-t-il':'3s','-elle':'3s','-t-elle':'3s','-on':'3s','-t-on':'3s','-nous':'1p','-vous':'2p','-ils':'3p','-elles':'3p'}[v.suf];return p?{p,n:p[1],g:/elle/.test(v.suf)?'f':/ils?$/.test(v.suf)?'m':'',sur:true,pron:true}:null}
  if(z.pron!==undefined&&z.pron<i){const s=T[z.pron],w=s.lw,libre=T.slice(z.pron+1,d).every((x,y)=>/^(?:ADV|CLI|NE)$/.test(N[z.pron+1+y]));if(/^c'$|^ce$/.test(w))return null;
    const p={je:'1s',"j'":'1s',tu:'2s',il:'3s',elle:'3s',on:'3s',nous:'1p',vous:'2p',ils:'3p',elles:'3p'}[w];return p?{p,n:p[1],g:{il:'m',elle:'f',ils:'m',elles:'f'}[w]||'',sur:libre,pron:true,on:w==='on',vous:w==='vous'}:null}
  if(z.t==='qui'){const A=z.ante;if(!A.L.length)return null;const L=A.L,n=new Set(L.map(g=>g.n)),ge=new Set(L.map(g=>g.g));if(L.some(g=>g.coll))return null;if(L.some(g=>g.ton&&/^(?:moi|toi|nous|vous)$/.test(T[g.h].lw)))return null;
    /* après une virgule, « qui » peut reprendre un nom plus lointain, ou l'antécédent d'une relative précédente */
    const ecrit=pers(v,'3p')?'p':'s';let net=true;if(A.virg&&L[L.length-1].gov)net=false;if(A.virg||A.co){let q=z.i-1;while(q>0&&!FORT.test(T[q-1].lw))q--;const Z=G.filter(g=>g.a>=q&&g.b<=z.i);if(Z.some(g=>g.n===ecrit||g.np&&ecrit==='p'&&Z.length>1)||ecrit==='p'&&(Z.some(g=>g.co||g.np&&Z.length>1)||Z.filter(g=>g.virg).length>1)||T.slice(q,z.i).some((y,x)=>N[q+x]==='QUI'||N[q+x]==='TON'||ecrit==='p'&&/^(?:ils|elles|nous|vous)$/.test(y.lw)))net=false}
    if(L.some(g=>at(T,g.a-1).lw==='pas'))return null;
    return{p:'3'+L[0].n,n:n.size===1?L[0].n:'',g:ge.size===1?L[0].g:'',gs:(x=>x.length===1?x[0]:'')([...ge].filter(Boolean)),sur:net&&A.sur&&!A.co&&!L[0].flou&&!(L[0].ton&&!/^(?:c'est|est|sont)$/.test(at(T,L[0].a-1).lw))&&n.size===1&&!L.some(g=>g.partitif)&&!L.some(g=>/^(?:premier|première|second|seconde|dernier|dernière|autre|un|une)$/.test(g.w||'')),cands:L,ante:true,co:A.co}}
  if(z.partage&&!(INCISE.test(lemmes(v)[0]||'')&&at(T,d-1).ponct&&G.some(x=>x.a===i+1&&!x.gov))){const s=z.partage.suj;return s?{...s,partage:true,sur:s.sur&&i-z.partage.v<14}:null}if('partage'in z&&!z.np.length&&!INCISE.test(lemmes(v)[0]||''))return null;
  let L=z.np.filter(g=>g.a<d&&g.b<=d);const reels=L.filter(g=>!(g.temps&&!/^(?:ces|ses|les|mes|le|la|l'|leurs?)$/.test(g.det||''))||L.length===1);if(reels.length)L=reels;
  /* « …, répondit l'autre » */
  if((!L.length||z.partage)&&INCISE.test(lemmes(v)[0]||'')&&(d===i||d===i-1&&/^s['e]$/.test(T[d].lw))&&at(T,d-1).ponct&&at(T,d-1).lw!==';'){let j=i+1;while(N[j]==='ADV')j++;const g=G.find(x=>x.a===j&&!x.gov);if(g&&!g.coll&&!g.nu&&g.n&&!/^(?:ce|cela|ceci|ça)$/.test(T[g.h].lw)){const s=avecCoord(G,g,g.b+1),f=N[g.b],net=f===undefined||/^(?:PREP|\.|Q|P|A|ADV)$/.test(f)||CONTR.has(T[g.b].lw);return{p:'3'+s.n,n:s.n,g:s.g,sur:net&&at(T,g.b).lw!==',',dire:true,cands:[g]}}}
  if(!L.length){ /* sujet après le verbe */
    let j=i+1;while(/^(?:ADV|Q)$/.test(N[j])||N[j]==='NE')j++;const g=G.find(x=>x.a===j&&!x.gov);if(!g||g.coll)return null;if(!(z.t==='que'||z.t==='sub'&&z.mot==='comme'||z.t==='main'&&T.slice(z.i,d).some(x=>PREP.has(x.lw)||/^(?:ainsi|là|ici|où|partout|autour)$/.test(x.lw))))return null;
    const s=avecCoord(G,g,g.b+8);return{p:'3'+s.n,n:s.n,g:s.g,nb:s.nb,sur:false,inverse:true,cands:[g]}}
  /* « Le soleil aidant, Liselotte fut… » : sans virgule devant le verbe, le sujet est le dernier groupe libre ; avec une virgule, le premier */
  if(L.some(g=>/^quel/.test(g.det||'')))return null;
  let p=L[0];const colle=at(T,d-1).lw!==',';if(colle&&L.length>1){let x=L.length-1;while(x>0&&L[x].co&&!L[x].sousGov)x--;p=L[x]}
  const s=avecCoord(G,p,d,z.np),autres=L.filter(g=>g!==p&&!(g.co&&!g.sousGov&&g.a>p.a));
  if(N[p.a-1]==='REL'&&N[p.a-2]==='CO'||G.some(g=>g.a>=z.i&&g.b<=d&&g.co==='ni')||at(T,p.a-1).lw==='ni')return null;
  if(s.n==='s'&&at(T,p.a-1).lw===','&&T.slice(z.i,p.a).some((_,q)=>N[z.i+q]==='P'))s.flou=true;
  if(s.n==='p'&&p.n==='s'&&at(T,p.a-1).lw===','&&G.some(g=>g.a>=z.i&&g.b<p.a&&g.gov&&!/^(?:de|d'|du|des)$/.test(g.gov)))s.flou=true;
  if(/^(?:tout|toute|chaque|aucun|aucune|nul|nulle)$/.test(p.det||'')&&s.n==='p'||s.n==='s'&&/^(?:et|ou|ni)$/.test(at(T,p.a-1).lw)&&/^\p{Lu}/u.test(at(T,p.a-2).w)&&(!at(T,p.a-2).m.length||p.np&&p.a===2&&!dans[0]&&(!gram(T[0])&&!estAdv(T[0])||pers(T[i],'3p')&&!/^(?:mais|puis|alors|car|or|donc|quand|enfin|ainsi|oui|non|là|ici|hier|demain|aussi|et)$/.test(T[0].lw))||p.a>2&&!at(T,p.a-3).ponct))return null;
  if(p.flou||p.np&&at(T,p.a-1).lw===','||/^pas$/.test(at(T,p.a-1).lw)&&autres.length||N[p.a-1]==='REL'&&N[p.a-2]==='CO')s.flou=true;
  if(colle){const x=G.indexOf(p),pr=at(T,p.a-1);if(autres.length&&pr.lw!==','&&!pr.vide&&!/^(?:QUI|REL|SUB|CO)$/.test(N[p.a-1]||''))s.flou=true}
  /* entre le sujet et le verbe : compléments, incises et relatives fermées seulement */
  const dernier=G.filter(g=>g.b<=d&&g.a>=p.a&&(g===p||g.co==='et'&&!g.gov&&!g.sousGov)).pop()||p;
  const etAvant=/^(?:et|ou|ni)$/.test(at(T,p.a-1).lw)&&(()=>{for(let q=p.a-2;q>=z.i;q--){if(N[q]==='V')return false;if(dans[q]&&!dans[q].gov)return true}return p.a-1<z.i||p.a-1===z.i&&z.t!=='main'})();
  const net=!s.flou&&!etAvant&&!p.co&&!T.slice(z.i,p.a).some((y,q)=>N[z.i+q]==='Y'&&(()=>{let u=z.i+q-1;while(N[u]==='CLI'||N[u]==='NE'||N[u]==='ADV'||/^(?:le|la|les|l')$/.test(at(T,u).lw))u--;return!(N[u]==='PREP'||N[u]==='V'||N[u]==='V?'||N[u]==='Y'||N[u]==='Q'||/^(?:de|d'|à|au|aux|du|des)$/.test(at(T,u).lw))})())&&cheminNet(T,N,G,null,dernier.b,d)&&!(s.n==='s'&&at(T,p.a-1).lw===','&&(N[p.a-2]==='NP'||N[p.a-2]==='N')&&G.some(g=>g.b===p.a-1&&!g.gov&&!g.temps))&&(s.n==='p'||!autres.some(g=>!g.temps&&g.a>=z.i&&!T.slice(g.b,p.a).some((y,q)=>/^(?:V|P|Y|Q)$/.test(N[g.b+q]))))&&(colle?true:autres.every(g=>g.virg||g.temps))&&!z.sale;
  return{p:s.p+s.n,n:p.coll?'':s.n,g:s.g,nb:s.nb,sur:net&&!s.ou&&!p.coll&&!p.nu,surG:net&&!s.ou&&!p.nu,cands:[p,...autres],ou:s.ou,tete:p,enum:autres.some(g=>g.virg&&!g.np&&g.det&&!/^une?$/.test(g.det))}}

/* entre le sujet (qui finit en a) et le verbe (en d) : compléments, incises entre deux virgules, relatives fermées ; rien d'autre */
function cheminNet(T,N,G,V,a,d){let prof=0,verbeRel=false;for(let j=a;j<d;j++){const c=N[j];
    if(c==='.'){if(T[j].lw==='.'&&TITRE.test(at(T,j-1).lw))continue;if(T[j].lw!==',')return false;if(prof===0){let q=j+1;while(q<d&&!(N[q]==='.'))q++;if(j===d-1)return true;if(q>=d||T[q].lw!==',')return false;
        /* plusieurs incises de suite, la dernière fermée juste avant le verbe */
        if(q<d-1&&at(T,d-1).lw===','){let x=j+1,net=true,nd=0;for(let y=x;y<d;y++)if(N[y]==='.'){if(T[y].lw!==','){net=false;break}const S=N.slice(x,y),f=S.findIndex(z=>z==='V'||z==='V?'),re=S.findIndex(z=>z==='QUI'||z==='REL'||z==='SUB');if(/^(?:et|ou|ni)$/.test(T[x].lw)||f>=0&&(re<0||re>f)||S.includes('SUJ')&&re<0)net=false;if(S[0]==='DET'||S[0]==='NUM'){nd++;if(!/^(?:une?|le|la|l')$/.test(T[x].lw))net=false}x=y+1}if(net&&nd<2)return true}   /* incise [j,q] */
        const C=N.slice(j+1,q);if(C.length&&C.every(x=>x==='A'||x==='Q'||x==='ADV'||x==='CO')){j=q-1;continue}if(/^(?:et|ou|ni)$/.test(at(T,j+1).lw))return false;const fin=C.findIndex(x=>x==='V'||x==='V?'),re=C.findIndex(x=>x==='QUI'||x==='REL'||x==='SUB');if(fin>=0&&(re<0||re>fin))return false;if(C[0]==='DET'&&!/^(?:une?|le|la|l')$/.test(T[j+1].lw))return false;j=q;continue}return false}
    if(c==='QUI'||c==='REL'){if(prof)return false;prof=1;verbeRel=false;continue}if(c==='SUB'||c==='SUJ'&&!prof)return false;
    if(c==='V'){if(!prof||verbeRel)return false;verbeRel=true;continue}if(c==='V?'||c==='Q?'&&!prof||c==='Y'&&!prof&&!(N[j-1]==='PREP'||N[j-1]==='CLI'||/^(?:de|d'|à|pour|sans)$/.test(at(T,j-1).lw)))return false;
    if(c==='CO'&&!prof&&!(/^(?:A|Q|ADV)$/.test(N[j+1])||PREP.has(at(T,j+1).lw)))return false}
  return!prof||verbeRel}

/* ---------- 4. fautes d'accord ---------- */
const MSG={verbe:'Le verbe s’accorde avec son sujet, même éloigné.',attribut:'Le mot s’accorde avec le sujet du verbe.',epithete:'Le mot s’accorde avec le nom qu’il décrit.',avoir:'Avec « avoir », le participe s’accorde avec le complément placé avant (« les pièces qu’elle a sorties »).',etre:'Avec « être », le participe s’accorde avec le sujet.'};
const admet=(a,g)=>(!g.n||a[g.n])&&(!g.g||a[g.g]);
function verifie(t){const T=decoupe(t),out=[];out.vrai=new Set();out.peut=new Set();out.et=new Set();out.ou=new Set();out.est=new Set();if(T.length<3)return out;const N=natures(T),INF=infinitifs(T,N),{G,dans}=groupes(T,N);G.forEach(g=>g.w=T[g.h].lw);const V=propositions(T,N,G,dans);
  const c=(i,fx,r,sur,cas)=>{const k=T[i];if(!fx||fx===k.lw||/^(?:mira|vira)$/.test(fx)&&(fx=k.lw[0]+'it',false)||r==='epithete'&&out.vrai.has(k.s)||k.maj&&i>0&&!at(T,i-1).ponct)return;out.push({s:k.s,e:k.e,msg:MSG[r],sug:[comme(k.w,fx)],rule:'a_'+r,cat:r==='verbe'?'accord sujet-verbe':ppas(k)&&r!=='epithete'?'participe passé':'adjectif',doute:!sur,cas:r[0]+'_'+(cas||(sur?'sur':'doute'))})};
  /* ce que la phrase prouve : « vrai » = la forme écrite est juste (ou rien ne permet de la dire fausse), « peut » = un candidat l'admet.
     Les autres règles d'accord n'ont pas le droit de corriger ces mots en faute certaine */
  const vrai=out.vrai=new Set(),peut=out.peut=new Set(),ppasAvoir=i=>{const k=T[i],a=gn(k,/:Q\b/);let j=i-1;while(N[j]==='ADV'||NEG.has(at(T,j).lw)||/^(?:un|une)$/.test(at(T,j).lw)&&/^(?:moment|instant|jour)$/.test(at(T,j+1).lw)||/^(?:moment|instant|jour)$/.test(at(T,j).lw))j--;if(!avoirK(at(T,j))||etreK(at(T,j)))return;let p=j-1;while(N[p]==='SUJ'||N[p]==='NE')p--;let w=at(T,p).lw;while(/^(?:lui|leur|y)$/.test(at(T,p).lw)&&N[p]==='CLI')p--;w=at(T,p).lw;const w1=w;if(N[p]==='REL'||V.get(j)&&V.get(j).cl.t==='que'&&/^qu/.test(V.get(j).cl.mot||'')&&!/^(?:l'|les|la|le)$/.test(w1)||!/^(?:l'|la|le|les|me|m'|te|t'|nous|vous|en|lui|leur)$/.test(w))return;
    let q=i;while(q>0&&!FORT.test(T[q-1].lw))q--;const tete=dans[q];if(w==="l'"&&tete&&tete.a===q&&at(T,tete.b).lw===','&&tete.g&&!admet(a,tete))return;
    if(/^(?:l'|m'|me|t'|te)$/.test(w)&&a.s||w==='la'&&a.f&&a.s||w==='les'&&a.p||w==='vous'||w==='nous'&&a.p||w==='en')vrai.add(k.s);
    /* « il nous a interdit de sortir », « il nous a peint la scène » : le pronom n'est pas complément direct */
    if(/^(?:nous|vous|me|m'|te|t')$/.test(w)&&a.m&&a.s){const n=at(T,i+1),cod=dans[i+1]&&dans[i+1].a===i+1&&!dans[i+1].gov&&!dans[i+1].temps||/^(?:des|du)$/.test(n.lw);if(cod||/^(?:de|d'|que|qu'|comment|pourquoi|si|combien)$/.test(n.lw)||/^(?:interdire|permettre|demander|promettre|conseiller|déconseiller|dire|répondre|écrire|parler|raconter|expliquer|montrer|donner|offrir|apporter|rendre|recommander|garantir|ordonner|proposer|reprocher|pardonner|raconter|annoncer|apprendre|enseigner|souhaiter|jurer|plaire|nuire|succéder|manquer|suffire|convenir|ressembler|sourire|mentir|survivre|résister|obéir|désobéir|appartenir)$/.test(lemmes(k)[0]||''))vrai.add(k.s)}};
  const pose=(i,fx,msg,rule,cat)=>out.push({s:T[i].s,e:T[i].e,msg,sug:[comme(T[i].w,fx)],rule,cat,doute:false,cas:'o_'+rule});
  for(const{i,inf:y}of INF)pose(i,y,'Après « sentir », « voir », « entendre »…, le second verbe est à l’infinitif (« elle sentit ses joues rougir »).','a_infinitif','conjugaison');
  /* « ou » et « où » que la construction tranche */
  for(let i=1;i<T.length-1;i++){const w=T[i].lw;
    if(w==='où'&&N[i-1]==='Y'&&!lemmes(T[i-1]).some(y=>CHERCHE.test(y))){let j=i+1;while(N[j]==='CLI'||/^(?:ne|n'|pas|le|la|les|l')$/.test(at(T,j).lw))j++;if(N[j]==='Y'&&!(nom(T[i-1])&&N[i-2]==='DET'))pose(i,'ou','Entre deux infinitifs, « ou » veut dire « ou bien » : il ne prend pas d’accent.','a_ou_infinitifs','homophones')}
    /* adjectif collé devant un nom sans déterminant : « de long cheveux », « en plein lutte », « différent numéros » */
    if(DEVANT.test(w)&&!(w==='nouveau'&&at(T,i-1).lw==='de')&&(i===0||/^(?:PREP|V|CO|\.|ADV)$/.test(N[i-1])||/^(?:de|d'|en|à)$/.test(at(T,i-1).lw))&&!/^(?:au|du|le|la|les|un|une|tout|plus|moins|très|si|trop|aussi|en)$/.test(at(T,i-1).lw==='en'&&/^plein/.test(w)?'':at(T,i-1).lw)){const n=T[i+1],a=gn(T[i],/:A\b/),b=gn(n,/:N\b/);
      if(nom(n)&&!adj(n)&&!estFini(n)&&!ppas(n)&&!gram(n)&&!n.maj&&(a.m||a.f)&&(b.s!==b.p)&&(b.m!==b.f)&&!(w==='grand'&&/^(?:mère|route|chose|faim|soif|peur|peine|messe|rue|voile|croix|garde|place|salle|chambre|tante)s?$/.test(n.lw))&&!(b.s&&!a.s&&a.p&&N[i+2]==='CO')){const z={g:b.f?'f':'m',n:b.p?'p':'s'};if(!admet(a,z))pose(i,accorde(T[i],z.g,z.n)||w,MSG.epithete,'a_avant','adjectif')}}
    /* « la mer et calme ce soir » : un nom, « et », un adjectif, aucun verbe : il manque « est » */
    if(w==='et'&&/^(?:A|Q)$/.test(N[i+1]||'')&&qualif(T[i+1])&&!/^(?:autres?|mêmes?|tous|toutes?|seule?s?)$/.test(T[i+1].lw)){const g=dans[i-1],a=gn(T[i+1],/:[AQ]\b/);let q=i,z=i;while(q>0&&!FORT.test(T[q-1].lw)&&!CASSE.test(T[q-1].lw))q--;while(z<T.length&&!FORT.test(T[z].lw)&&!CASSE.test(T[z].lw))z++;
      if(g&&g.b===i&&!g.gov&&g.det&&g.a===q&&g.n==='s'&&!g.adjs.length&&admet(a,g)&&z<T.length&&/^[.!?…]$/.test(T[z].lw)&&!T.slice(q,z).some((k,y)=>/^V/.test(N[q+y])||N[q+y]==='SUJ'))pose(i,'est','Il manque le verbe : « est » (on peut dire « était »).','a_est','homophones')}
    /* « ces doctrines à exploité ce désir » : « à » ne précède jamais un participe */
    if(w==='à'&&N[i+1]&&ppas(T[i+1])&&(!nom(T[i+1])||dans[i+2]&&dans[i+2].a===i+2&&!dans[i+2].gov)&&/(?:é|i|u|is|it|ert)$/.test(T[i+1].lw)&&!/^(?:nouveau|découvert|demi)$/.test(T[i+1].lw)&&(dans[i-1]||/^(?:qui|il|elle|on)$/.test(at(T,i-1).lw))&&(dans[i+2]&&dans[i+2].a===i+2||/^(?:PREP|\.|ADV|SUB|REL)$/.test(N[i+2]||'.')))pose(i,'a','Devant un participe, c’est « a », le verbe avoir (on peut dire « avait »).','a_a_participe','homophones');
    /* « trop fatiguer pour se reposer » */
    if(w==='définitif'&&at(T,i-1).lw==='en'&&(at(T,i+1).ponct||N[i+1]==='DET'||N[i+1]==='SUJ'))pose(i,'définitive','On dit « en définitive ».','a_locution','adjectif');
    if(/^(?:haut|bas)$/.test(w)&&/^(?:voix|marée)$/.test(at(T,i-1).lw)&&/^(?:à|la|une|d'une|sa|d')$/.test(at(T,i-2).lw)&&(at(T,i+1).ponct||/^(?:et|pour|dans|comme|en)$/.test(at(T,i+1).lw)))pose(i,w==='haut'?'haute':'basse','« Voix » et « marée » sont des noms féminins.','a_locution','adjectif');
    if((/^(?:trop|assez|très|si|fort)$/.test(w)||/^(?:bien|mal|peu|tellement)$/.test(w)&&(N[i-1]==='N'||N[i-1]==='V'))&&/er$/.test(T[i+1].lw)&&inf(T[i+1])&&!nom(T[i+1])&&!adj(T[i+1])&&(i===0||/^(?:N|NP|\.)$/.test(N[i-1])||N[i-1]==='V'&&lemmes(T[i-1]).some(y=>COP.test(y)||y==='trouver'||y==='sentir'))&&/^(?:PREP|\.|CO)$/.test(N[i+2]||'.')){const v=T[i+1].lw.replace(/er$/,'é'),g=dans[i-1],s=V.get(i-1)?.sujet,r=g&&N[i-1]==='N'?g:s,f=r&&(r.g||r.n)?accorde({...T[i+1],lw:v,w:v,m:mor(v)},r.g||'m',r.n||'s')||v:v;if(mor(f).length)pose(i+1,f,'Après « trop », « assez », « très », c’est le participe (comme « pris »), pas l’infinitif.','a_adv_participe','conjugaison')}
    /* « dans un tournoi où sur le champ de bataille » : « où » ouvre une proposition, il lui faut un verbe */
    if(w==='où'&&!at(T,i-1).ponct&&!/^(?:d'|là|par|vers|jusqu'|jusque|partout|et|mais|ni|importe|savoir|sais|sait|savait|savais|sachant|demander|demande|demandait|dire|dis|dit|voir|comprendre|ignorait|ignore)$/.test(at(T,i-1).lw)&&N[i+1]!=='Y'&&!at(T,i+1).ponct&&!(N[i+1]==='CLI'||N[i+1]==='SUJ'||N[i+1]==='NE')){let j=i+1,v=false,n=0;for(;j<T.length&&!FORT.test(T[j].lw);j++){if(CASSE.test(T[j].lw)){v=true;break}if(/^V/.test(N[j])||estFini(T[j])&&!nom(T[j])&&!adj(T[j])&&!gram(T[j])||N[j]==='Y'){v=true;break}if(!T[j].ponct)n++}if(!v&&n&&j<T.length||N[i-1]==='V'&&N[i+1]==='V'&&!etreK(T[i-1])&&!lemmes(T[i-1]).some(y=>CHERCHE.test(y))&&tempsDe(T[i-1])===tempsDe(T[i+1]))pose(i,'ou','« où » ouvre une proposition avec un verbe ; ici, c’est « ou », qui veut dire « ou bien ».','a_ou_sans_verbe','homophones')}
    if(w==='ou'){let h=i-1;while(N[h]==='A')h--;const g=dans[h];if(!g||g.h!==h||!PLACE.test(T[h].lw)||!g.det||g.b<h)continue;let j=i+1,q=-1;for(;j<T.length&&!T[j].ponct&&j-i<9;j++)if(N[j]==='V'){q=j;break}if(q<0)continue;
      if(!(N[i+1]==='SUJ'||dans[i+1]&&dans[i+1].a===i+1&&!dans[i+1].gov))continue;let v=-1;for(let z=h;z>=0&&!FORT.test(T[z].lw);z--)if(N[z]==='V'&&v<0)v=z;
      const nt=j=>{const k=T[j];let z=j+1;while(estAdv(at(T,z))||/^(?:pas|plus|jamais)$/.test(at(T,z).lw))z++;const c=lemmes(k).some(y=>y==='avoir'||y==='être')&&ppas(at(T,z));return a1(k,/:K\b|:If\b|:E\b(?!.*:I)/)&&!a1(k,/:I[pqs]\b/)?'':imparf(k)?c?'pqp':'iq':a1(k,/:Is\b/)?c?'pa':a1(k,/:Ip\b/)?'':'is':a1(k,/:Ip\b/)?c?'pc':'ip':''},kv=v>=0?nt(v):'',kq=nt(q);
      const paire=T.slice(i+1,q).some(k=>/^(?:que|qu'|qui|dont|où|si|duquel|desquel(?:le)?s|lequel|laquelle|lesquel(?:le)?s|auquel|auxquel(?:le)?s)$/.test(k.lw))||N[i+1]!=='SUJ'&&(v<0||T[g.a]&&(T[g.a].lw===T[i+1].lw||/^une?$/.test(T[g.a].lw)&&/^une?$/.test(T[i+1].lw))),coord=paire||N[i+1]!=='SUJ'&&((()=>{for(let z=v;z>=0&&!FORT.test(T[z].lw);z--)if(/^(?:que|qu'|qui|dont|où|si|comme|quand|lorsque)$/.test(T[z].lw))return true;return false})()||T.slice(v,h).some(k=>/^(?:que|qu'|qui|dont|où|si|quand|lorsque|lorsqu'|comme|puisque|car)$/.test(k.lw)));
      if(v>=0&&imparf(T[q])&&!imparf(T[v])&&!a1(T[v],/:K\b/)&&!paire||!coord&&{is:/^(?:iq|pqp|pc)$/,pa:/^(?:iq|pqp)$/,pc:/^(?:iq|pqp|ip)$/,iq:/^(?:pqp|is|pc|pa)$/,pqp:/^(?:iq|is)$/,ip:/^(?:pc|iq|is|pqp)$/}[kv]?.test(kq))pose(i,'où','« où » indique le lieu (« la maison où son père l’attendait »).','a_ou_lieu','homophones')}}
  /* verbe coordonné dont le vrai sujet est plus haut dans la phrase : les autres règles ne doivent pas le corriger d'après un nom voisin */
  for(const[i,x]of V){const v=T[i];if(!fini3(v)||!/^(?:et|ou|ni|puis|mais)$/.test(at(T,x.d-1).lw))continue;let q=i;while(q>0&&!FORT.test(T[q-1].lw))q--;
    for(const[j,y]of V){if(j<q||j>=i||!y.sujet||y.sujet.inverse||y.cl.t==='qui'||y.cl.t==='que'||y.cl.t==='sub')continue;if(pers(v,y.sujet.p)&&(y.sujet.sur||y.sujet.pron)){(out.libres=out.libres||[]).push(v.s);break}}}
  /* 4a. verbe et sujet */
  for(const[i,x]of V){const v=T[i],s=x.sujet;if(vrai.has(v.s)||!s||!s.n||s.on&&false)continue;if(N[i]==='V?'&&!(s.sur&&s.tete&&s.tete.b===x.d&&!/^(?:N|N\?|A|Q)$/.test(N[i+1]||'.')))continue;if(lemmes(v).some(y=>/^(?:falloir|agir|voici|voilà)$/.test(y)))continue;
    if(pers(v,s.p)||s.vous&&(pers(v,'2p')||pers(v,'2s')))continue;const ec=['3s','3p','1s','2s','1p','2p'].find(p=>pers(v,p));if(!ec)continue;
    if(s.n==='p'&&ec[1]!=='s'&&s.p[0]==='3'||s.n==='s'&&ec!=='3p'&&!s.pron)continue;if(s.enum&&s.n==='s')continue;
    /* « une foule de gens » devant le verbe : singulier et pluriel se défendent */
    if(s.sur&&!s.pron){let q=x.d;while(q>0&&!FORT.test(T[q-1].lw))q--;if(G.some((g,z)=>g.coll&&g.a>=q&&g.b<=x.d&&G[z+1]&&G[z+1].b<=x.d&&/^(?:de|d'|des)$/.test(G[z+1].gov)))s.sur=false;
      /* sujet loin devant, et juste après un groupe au nombre écrit : l'inversion se défend (« …, passait les heures ») */
      const ap=G.find(g=>g.a===i+1&&!g.gov&&g.n&&!g.nu);if(ap&&pers(v,'3'+ap.n)&&!G.some(g=>g.h>=x.d-6&&g.h<x.d))s.sur=false}
    c(i,conjugue(v,tempsDe(v),s.p),'verbe',s.sur&&s.tete?.w!=='beaucoup',(N[i]==='V?'?'nv_':'')+(s.sur&&s.tete?.w!=='beaucoup'?'sur'+(s.dire?'_dire':s.partage?'_partage':s.pron?'_pron':s.ante?'_qui':(s.nb>1?'_coord':s.tete&&s.tete.np?'_np':'')+(at(T,x.d-1).lw===','?'_virg':s.tete&&s.tete.b===x.d?'_colle':'_compl')):s.partage?'partage':s.inverse?'inverse'+(x.cl.t==='main'?'':'_'+x.cl.t):s.ante?'qui'+(s.co?'_co':'')+(s.n?'':'_n'):s.pron?'pron':s.ou?'ou':s.tete&&s.tete.coll?'coll':s.tete&&s.tete.nu?'nu':s.flou?'flou':'loin')+(s.n==='p'?'_p':'_s'))}
  /* « c'étaient un homme » : le pluriel ne va qu'avec un nom pluriel */
  for(let i=1;i<T.length;i++){const v=T[i];if(!/^(?:c'|ce)$/.test(T[i-1].lw)||!/^(?:étaient|furent|seraient|seront|fussent)$/.test(v.lw))continue;let j=i+1;while(N[j]==='ADV'||NEG.has(at(T,j).lw))j++;const g=dans[j];if(g&&g.a!==j)continue;if(g&&(g.n!=='s'||g.coll||g.partitif||/^(?:eux|elles)$/.test(T[g.h].lw)))continue;if(!g&&!/^(?:PREP|SUB)$/.test(N[j]))continue;let d=j,bad=false;for(;d<T.length&&!FORT.test(T[d].lw);d++)if(/^(?:et|ou|,|ni)$/.test(T[d].lw)||N[d]==='V')break;if(/^(?:et|ou|,|ni)$/.test(at(T,d).lw)&&G.some(y=>y.a>d&&y.a<d+4))bad=true;if(bad||/^(?:de|d')$/.test(at(T,j).lw))continue;c(i,conjugue(v,tempsDe(v),'3s'),'verbe',true,'ce')}
  for(const[i,x]of V){const s=x.sujet,v=T[i];if(!s||!fini3(v))continue;let C=s.cands||[];if(C[0]&&/^(?:ceux|celles?|celui)$/.test(C[0].w))C=C.slice(0,1);if(pers(v,s.p)&&(s.sur||s.pron))vrai.add(v.s);else if(s.ante&&C.some(g=>!g.n||pers(v,'3'+g.n)))peut.add(v.s);if(v.lw==='est'&&x.cl.t==='main'&&s.n==='s'&&s.tete&&s.tete.det&&/^(?:le|la|l'|un|une|de|d'|des|que|qu'|son|sa|notre|votre)$/.test(at(T,i+1).lw)&&![...V].some(([q,y])=>q!==i&&!T.slice(Math.min(q,i),Math.max(q,i)).some(z=>FORT.test(z.lw))))(out.est=out.est||new Set()).add(v.s);if(v.lw==='ont'&&s.ante&&C.some(g=>g.n==='p'))(out.est=out.est||new Set()).add(v.s);
    if(C.some(g=>g.coll&&G[G.indexOf(g)+1]&&/^(?:de|d'|des|du)$/.test(G[G.indexOf(g)+1].gov)))peut.add(v.s);
    /* « quand se rapprochaient le son, le galop et les cris » : sujets énumérés après le verbe */
    const g=G.find(g=>!g.gov&&(g.a===i+1||g.a===i+2&&g.partitifPl));if((s.inverse||!C.length||!s)&&g&&g.n==='s'&&pers(v,'3p')&&G.some(y=>!y.gov&&y.a>g.a&&y.a<g.b+14&&(y.virg||y.co)))vrai.add(v.s)}
  for(let i=0;i<T.length;i++)if(/^Q\??$|^A$/.test(N[i])&&ppas(T[i]))ppasAvoir(i);
  /* plusieurs noms coordonnés ou énumérés : le pluriel se défend (« sa robe, son chapeau très simples », « une profusion, une délicatesse infinies ») */
  for(let i=1;i<T.length;i++){const k=T[i];if(!/^(?:A|Q|Q\?)$/.test(N[i])||!(adj(k)||ppas(k)))continue;const a=gn(k,/:[AQ]\b/);if(!a.p||a.s)continue;let j=i-1;while(/^(?:A|Q|ADV)$/.test(N[j]||'')||j===i-1&&T[j].lw===',')j--;const g=dans[j];if(!g)continue;const z=G.indexOf(g);let y=z,n=1,m=g.g!=='f';while(y>0){const p=G[y-1],e=T.slice(p.b,G[y].a),l=e.map((_,q)=>N[p.b+q]);if(!(e.some(w=>/^(?:et|ou|ni|,)$/.test(w.lw))&&l.every(c=>/^(?:CO|\.|PREP|A|Q|ADV)$/.test(c))&&e.filter(w=>w.ponct).every(w=>w.lw===',')))break;n++;if(p.g!=='f')m=true;y--}if(n>1&&(a.f&&!m||a.m))vrai.add(k.s)}
  /* constructions relevées sur un grand lot de phrases naturelles */
  const seg=i=>{let q=i,z=i;while(q>0&&!FORT.test(T[q-1].lw)&&!CASSE.test(T[q-1].lw))q--;while(z<T.length&&!FORT.test(T[z].lw)&&!CASSE.test(T[z].lw))z++;return[q,z]};out.est=out.est||new Set();out.et=new Set();out.ou=new Set();
  for(const[i,x]of V){const v=T[i],s=x.sujet,[q,z]=seg(i);
    /* « la force de l'âge est le signal », « monsieur Durand est mon mari » : « est » a son sujet, et aucun autre verbe ne réclame le nom qui suit */
    if(v.lw==='a'&&s&&!s.partage&&!s.inverse&&s.n!=='p'&&(s.pron||s.tete&&s.tete.b===x.d)&&/^(?:DET|NUM)$/.test(N[i+1]||'')&&![...V.keys()].some(j=>j!==i&&j>=q&&j<z))out.est.add(v.s);
    if(v.lw==='est'&&s&&!s.partage&&!s.inverse&&s.n!=='p'&&x.cl.t!=='suite'&&x.cl.t!=='comp'&&!/^(?:P|Y|PREP)$/.test(N[i+1]||'')&&!(x.cl.t==='main'&&[...V.keys()].some(j=>j>=q&&j<i&&V.get(j).cl.t==='main'))){const n=[...V].filter(([j,y])=>j>i&&j<z&&/^(?:main|suite)$/.test(y.cl.t)).map(([j])=>j).sort((a,b)=>a-b)[0];if(n===undefined||T.slice(i+1,n).some((y,k)=>N[i+1+k]==='CO'||y.lw===','&&/^(?:SUJ|CO|SUB)$/.test(N[i+2+k]||'')||T[n].suf))out.est.add(v.s)}
    /* deux noms libres ou plus devant un verbe au pluriel : énumération */
    if(pers(v,'3p')&&!pers(v,'3s')&&x.cl.t!=='qui'&&(x.cl.np.filter(g=>g.b<=x.d&&!g.temps).length>1||T.slice(q,x.d).some((y,k)=>/^(?:et|ou|ni)$/.test(y.lw)&&(/^\p{Lu}/u.test(at(T,q+k-1).w)||/^\p{Lu}/u.test(at(T,q+k+1).w)))))vrai.add(v.s);
    /* « ce sont de fort mauvais propos », « c'étaient autant de calomnies » */
    if(/^(?:c'|ce|n')$/.test(at(T,i-1).lw)&&/^(?:sont|étaient|furent|seraient|seront|fussent)$/.test(v.lw)){let j=i+1;while(N[j]==='ADV')j++;const g=dans[j];if(!(g&&g.a===j&&g.n==='s'&&/^(?:un|une|le|la|l'|mon|ma|son|sa|ton|ta|notre|votre)$/.test(g.det||''))||G.some(y=>y!==g&&y.a>j&&y.a<z&&(y.co||y.virg))||/^(?:quels?|quelles?|qui)$/.test(at(T,i-3).lw))vrai.add(v.s)}}
  for(let i=0;i<T.length;i++){const w=T[i].lw;
    if(w==='et'){const[q,z]=seg(i);if(!/^(?:c'|ce|il|elle|on|qu'|que|s'|n'|y|en)$/.test(at(T,i-1).lw)&&[...V].some(([j,x])=>j>=q&&j<z&&x.sujet&&!x.sujet.dire&&!T[j].suf&&!INCISE.test(lemmes(T[j])[0]||'')&&(j<i&&!T.slice(j+1,i).some((y,k)=>/^(?:QUI|REL|SUB|CO)$/.test(N[j+1+k])||y.lw===',')||j>i&&x.sujet.nb>1&&x.sujet.tete&&x.sujet.tete.a<i&&!T.slice(i,j).some((y,k)=>/^(?:QUI|REL|SUB)$/.test(N[i+k])))))out.et.add(T[i].s)}
    if(w==='où'){const[q,z]=seg(i),r=[...V].find(([j,x])=>j>i&&j<z&&x.cl.mot==='où'&&x.cl.i===i);const g0=dans[i-1],g1=dans[i+1],meme=g0&&g1&&g0.det&&g0.det===g1.det;if(r&&!meme&&(g0||at(T,i-1).lw===','||/^(?:A|Q)$/.test(N[i-1]||''))&&!/^(?:PREP|A|Q|Q\?|CO|NUM|P|Y|QUI|REL|SUB|V|N|N\?)$/.test(N[i+1]||'.')&&!/^(?:du|des|au|aux)$/.test(at(T,i+1).lw)&&!(at(T,i+1).lw==="s'"&&/^ils?$/.test(at(T,i+2).lw))&&!(at(T,i+1).lw==="l'"&&/^autre$/.test(at(T,i+2).lw))&&!T.slice(i+2,r[0]).some(y=>y.lw===','&&at(T,i+1).lw!==','&&!/^\p{Lu}/u.test(at(T,i+1).w))&&!(at(T,i+1).lw===','&&/^(?:si|s'|du|au|plutôt)$/.test(at(T,i+2).lw))&&!/^(?:autrement|deux|trois|quatre|cinq|six|sept|huit|dix|vingt|trente|bien|moins|plutôt|tout|plus|même|encore)$/.test(at(T,i+1).lw)&&[...V].some(([j,x])=>j>=q&&j<z&&j!==r[0]&&x.cl.t!=='qui'&&x.sujet))out.ou.add(T[i].s)}
    /* verbe d'état, puis un complément, puis l'attribut : « elles sont de leur nature aléatoires » ; « un jour emparée » */
    if(/^(?:A|Q|Q\?)$/.test(N[i])&&(adj(T[i])||ppas(T[i]))){const a=gn(T[i],/:[AQ]\b/);let v=i-1;while(v>=0&&!T[v].ponct&&N[v]!=='V')v--;const x=N[v]==='V'&&V.get(v);if(x&&v<i-1&&!(dans[i-1]&&dans[i-1].det&&!dans[i-1].temps)&&!/^(?:du|des|de)$/.test(at(T,v+1).lw)&&!G.some(g=>g.a>v&&g.b<=i&&!g.gov&&!g.temps)&&!T.slice(v+1,i).some((_,k)=>N[v+1+k]==='Q'&&at(T,v+1+k).lw!=='été')){const L=lemmes(T[v]),s=x.sujet;
      if(L.some(y=>COP.test(y))&&s&&(s.sur||s.pron)&&(s.vous||s.on||admet(a,s)))vrai.add(T[i].s);
      if(L.includes('avoir')&&ppas(T[i])&&a.m&&a.s&&x.cl.t!=='que'&&!T.slice(v+1,i).some(y=>y.lw==='été')&&!/^(?:CLI)$/.test(N[v-1]||''))vrai.add(T[i].s)}
      if(/ant$/.test(at(T,i-1).lw)&&N[i-2]==='CLI')vrai.add(T[i].s)}}
  /* 4b. attribut et participe avec « être » */
  for(const[i,x]of V){const v=T[i],s=x.sujet;if(!s||s.tete&&/^(?:majesté|altesse|excellence|éminence|sainteté|seigneurie|grandeur)s?$/.test(s.tete.w))continue;const L=lemmes(v),refl=N[i-1]==='CLI'&&(/^(?:se|s')$/.test(T[i-1].lw)||s.p==='1s'&&/^m[e']$/.test(T[i-1].lw)||s.p==='2s'&&/^t[e']$/.test(T[i-1].lw)),av=L.includes('avoir')&&!L.includes('être');let j=i+1;while(N[j]==='ADV'||NEG.has(at(T,j).lw))j++;if(av){if(at(T,j).lw!=='été')continue;j++;while(N[j]==='ADV')j++}
    if(refl&&L.includes('être')){while(N[j]==='ADV')j++;const k=at(T,j),a=gn(k,/:Q\b/);if(x.cl.t!=='que'&&/^Q\??$/.test(N[j])&&ppas(k)&&s.n&&!s.vous&&!s.on&&finGroupe(T,N,j+1)&&!/^(?:de|d'|à|que|qu'|comme)$/.test(/^(?:rendre)$/.test(lemmes(k)[0]||'')?'de':'')&&!/^(?:plu|déplu|succédé|nui|parlé|souri|menti|ressemblé|suffi|convenu|ri|dit|fait|demandé|donné|permis|promis|juré|imaginé|figuré|rappelé|reproché|répété|écrit|raconté|procuré|attribué|arrogé|complu|survécu|accordé|offert|partagé|mis|rendu|laissé|vu|senti|entendu|aperçu|lavé|cassé|tordu|frotté|essuyé|brûlé|passé)e?s?$/.test(k.lw)&&!admet(a,s))c(j,accorde(k,s.g||(a.f&&!a.m?'f':'m'),s.n),'etre',false,'refl_'+(s.sur?'sur':s.ante?'qui':'x')+(finGroupe(T,N,j+1)&&/^(?:\.|undefined)$/.test(String(N[j+1]))?'_fin':''));continue}if(!(av||L.some(y=>COP.test(y))||refl&&L.some(y=>COPR.test(y))))continue;if(at(T,j).lw==='été'){j++;while(N[j]==='ADV')j++}
    for(let n=0;n<3;n++){const k=at(T,j);if(/^autres?$/.test(k.lw)||!/^(?:A|Q\??)$/.test(N[j])||!qualif(k)||nom(k)&&!ppas(k)&&!(finGroupe(T,N,j+1)))break;if(N[j+1]==='N'||N[j+1]==='NP'&&!ppas(k))break;const a=gn(k,/:[AQ]\b/);
      /* sujet au nombre incertain : le verbe le donne (« un de ces mannequins qui sont censés ») */
      const et={n:s.n||(s.ante&&!s.vous&&!s.on?pers(v,'3p')&&!pers(v,'3s')?'p':pers(v,'3s')&&!pers(v,'3p')?'s':'':''),g:s.g};if(s.vous||s.on||s.pron&&admet(a,et)||s.sur&&admet(a,et))vrai.add(k.s);else if(s.ante&&(!et.n||a[et.n])&&(s.cands||[]).some(g=>g.g&&g.n&&!g.np&&(!et.n||g.n===et.n)&&admet(a,g)))peut.add(k.s);if((et.n||et.g)&&!s.vous&&!s.on&&!admet(a,et))c(j,accorde(k,et.g||s.gs||(a.f&&!a.m?'f':'m'),et.n||(a.p&&!a.s?'p':'s')),ppas(k)?'etre':'attribut',(s.sur||s.surG&&!!s.g&&!a[s.g])&&!!(s.g||!a[s.n]));
      let q=j+1;if(!/^(?:et|ou|ni|,)$/.test(at(T,q).lw)||at(T,q).lw===','&&!/^(?:,|et)$/.test(at(T,q+2).lw))break;q++;while(N[q]==='ADV')q++;if(!/^(?:A|Q)$/.test(N[q])||N[q+1]==='N')break;j=q}}
  for(let i=1;i<T.length;i++){if(N[i]!=='Y'||!lemmes(T[i]).some(y=>COP.test(y)))continue;let q=i-1;while(N[q]==='ADV'||NEG.has(at(T,q).lw)||/^(?:de|à|d'|pas)$/.test(at(T,q).lw))q--;const md=q;if(N[q]==='Q'){q--;while(N[q]==='ADV')q--}const x=V.get(q);if(!x||!x.sujet||!lemmes(T[md]).some(y=>y==='être'?at(T,q+1).lw==='loin'||T.slice(md,i).some(z=>z.lw==='loin'):/^(?:devoir|pouvoir|sembler|paraître|vouloir|aller|commencer|finir|risquer|tarder|continuer|désirer|espérer|croire)$/.test(y)))continue;
    let j=i+1;while(N[j]==='ADV')j++;if(at(T,j).lw==='été')j++;while(N[j]==='ADV')j++;const k=at(T,j),s=x.sujet,a=gn(k,/:[AQ]\b/);if(!/^(?:A|Q\??)$/.test(N[j])||!qualif(k)||!finGroupe(T,N,j+1)||s.vous||s.on||!(s.n||s.g)||admet(a,s))continue;
    c(j,accorde(k,s.g||(a.f&&!a.m?'f':'m'),s.n||(a.p&&!a.s?'p':'s')),ppas(k)?'etre':'attribut',s.sur&&!!(s.g||!a[s.n]))}
  /* « une lutte s'étant établie » */
  for(let i=1;i<T.length;i++){if(T[i].lw!=='étant')continue;let q=i-1;while(/^(?:CLI|NE|ADV)$/.test(N[q]))q--;const g=dans[q];if(!g||g.b!==q+1||g.np||g.coll||!g.g||!g.n||g.gov)continue;let j=i+1;while(N[j]==='ADV'||NEG.has(at(T,j).lw))j++;const k=at(T,j),a=gn(k,/:[AQ]\b/);if(!/^(?:A|Q\??)$/.test(N[j])||!qualif(k)||!finGroupe(T,N,j+1)||admet(a,g))continue;c(j,accorde(k,g.g,g.n),ppas(k)?'etre':'attribut',true,'etant')}
  /* participe ou adjectif détaché, en tête (« Assise près du feu, elle… ») ou après le verbe (« elle s'arrêta, déconcertée ») : c'est le sujet qu'il décrit */
  for(let i=0;i<T.length;i++){const k=T[i];if(!/^(?:A|Q|Q\?)$/.test(N[i])||!qualif(k)||dans[i]||nom(k)&&!ppas(k)||fini3(k)&&!ppas(k)||/^(?:seule?s?|tous|toutes|même|excepté|compris|vue?s?|passée?s?|étant donné|donnée?s?|supposée?s?|attendu|mis|mise|tels?|telles?|dit|sûr|vrai|parfait|bon|possible|impossible)$/.test(k.lw))continue;
    let j=i-1;while(N[j]==='ADV')j--;const a=gn(k,/:[AQ]\b/);if(!(a.m||a.f)||!(a.s||a.p))continue;
    if((j<0||FORT.test(at(T,j).lw)&&at(T,j).lw!==':'||/^[—»]$/.test(at(T,j).lw))&&/^\p{Lu}/u.test(T[j+1].w)){let v=-1,q=i+1;for(;q<T.length&&!FORT.test(T[q].lw);q++)if(N[q]==='V'||N[q]==='SUJ'){v=q;break}if(v<0)continue;while(v<T.length&&N[v]!=='V')v++;const x=V.get(v);if(!x||!x.sujet||x.sujet.inverse||x.sujet.ante||!x.sujet.n||!x.sujet.g&&!(a.p!==a.s&&x.sujet.n)||x.sujet.vous||x.sujet.on||x.sujet.p[0]!=='3'||x.sujet.dire)continue;const s=x.sujet,deb=s.pron?x.cl.pron:s.tete?s.tete.a:-1;if(at(T,deb-1).lw!==','||T.slice(i+1,deb).some((y,z)=>/^(?:et|ou|QUI|REL)$/.test(y.lw)||N[i+1+z]==='QUI'||N[i+1+z]==='P'))continue;if(admet(a,s))continue;c(i,accorde(k,s.g||(a.f&&!a.m?'f':'m'),s.n),'epithete',false,'tete_'+(s.pron?'pron':'nom')+(ppas(k)?'_q':'_a'));continue}
    if(at(T,j).lw!==','||!finGroupe(T,N,i+1))continue;let v=j-1;while(v>=0&&N[v]!=='V'&&!FORT.test(T[v].lw)&&T[v].lw!==',')v--;const x=N[v]==='V'?V.get(v):null;if(!x||!x.sujet||x.sujet.p[0]!=='3'||x.sujet.vous||x.sujet.on||x.sujet.dire||!x.sujet.n||!x.sujet.g)continue;const s=x.sujet;if(admet(a,s))continue;
    const obj=G.filter(g=>g.a>v&&g.b<=j),cl=T.slice(x.d,v).some((y,z)=>/^(?:le|la|l'|les|lui|leur|me|m'|te|t'|nous|vous)$/.test(y.lw));if(obj.some(g=>admet(a,g)||g.np)||cl)continue;
    const suite=at(T,i+1).ponct?at(T,i+1).lw:'x',ap=T.slice(i+1).findIndex((y,z)=>N[i+1+z]==='SUJ'||dans[i+1+z]&&!dans[i+1+z].gov);if(suite===','&&ap>=0&&ap<6)continue;
    c(i,accorde(k,s.g,s.n),'epithete',false,'fin_'+(s.pron?'pron':s.sur?'nom':'nomx')+(obj.length?'_o':'')+(ppas(k)?'_q':'_a'))}
  /* 4c. participe avec « avoir » et complément placé avant */
  for(const[i,x]of V){const v=T[i];if(!avoirK(v)||etreK(v))continue;let j=i+1;while(N[j]==='ADV'||NEG.has(at(T,j).lw))j++;const k=at(T,j);if(N[j]!=='Q'&&N[j]!=='Q?'||!ppas(k)||k.lw==='été')continue;if(!k.m.some(y=>/:Q\b/.test(y)&&/:V\d[_a-z]*t/.test(y)))continue;
    const n1=at(T,j+1),n2=at(T,j+2);if(inf(n1)&&!nom(n1)||CLIT.has(n1.lw)&&inf(n2)||/^(?:à|de|d')$/.test(n1.lw)&&(inf(n2)||CLIT.has(n2.lw)&&inf(at(T,j+3)))||/^(?:que|qu')$/.test(n1.lw)||/^(?:pu|dû|voulu|su|cru|dit|fallu|pensé|couru|vécu|duré|dormi|marché|coûté|valu|pesé|fait|laissé)$/.test(k.lw)&&!(/^(?:fait|laissé|dit)$/.test(k.lw)&&finGroupe(T,N,j+1)))continue;
    let z=x.cl;if(z.t!=='que'||!/^qu[e']$/.test(z.mot||''))continue;const A=antecedents(T,N,G,z.i);if(!A.L.length||N[z.i-1]==='NUM'||/^cents?$/.test(at(T,z.i-1).lw)||/^(?:de|d')$/.test(n1.lw)&&!DS.has(n2.lw)&&!DP.has(n2.lw)||/^eue?s?$/.test(k.lw)||A.L[A.L.length-1].gov&&T.slice(Math.max(0,z.i-12),z.i).some((y,q,l)=>/^c'$|^ce$/.test(y.lw)&&etreK(at(l,q+1)))||A.L.some(g=>g.pro&&!/^(?:celles?|ceux)$/.test(g.w)||g.np||g.coll||g.temps||g.det==='quelque'||COMPLETIVE.test(g.w)&&g.n==='s'&&!(N[j+1]===undefined||N[j+1]==='.')||!g.g&&!g.n))continue;
    const p=at(T,z.i-1);if(estAdv(p)||ADV2.has(p.lw)||A.virg&&!A.L.length)continue;if(T.slice(Math.max(0,z.i-14),z.i).some((y,q,l)=>/^(?:tel|telle|tels|telles|si|tant|tellement|peine)$/.test(y.lw)||/^(?:plus|moins)$/.test(y.lw)&&/^l[ea]s?$/.test(at(l,q-1).lw)))continue;
    const g0=G.find(g=>g.a===j+1&&!g.gov);if(g0&&!(x.sujet&&x.sujet.inverse)&&!/^(?:comme|à|en)$/.test(n1.lw))continue;if(T.slice(x.d,i).some(y=>/^(?:le|la|l'|les|en)$/.test(y.lw)))continue;
    const a=gn(k,/:Q\b/);const DL=[];for(const g of A.L){DL.push(g);if(!/^(?:de|d'|du|des)$/.test(g.gov||''))break}if(DL.some(g=>!g.np&&admet(a,g))){(admet(a,A.L[0])?vrai:peut).add(k.s);(out.justes=out.justes||[]).push(k.s);continue}if(A.L.some(g=>admet(a,g))||A.co&&a.p||A.virg&&G.some(g=>g.b<=z.i&&!T.slice(g.b,z.i).some(y=>FORT.test(y.lw))&&admet(a,g)))continue;let g=A.L.find(g=>g.g&&g.n&&!g.nu)||A.L.find(g=>g.g&&g.n)||null;if(!g)continue;
    if(A.co&&A.L.length>1&&A.L[0].co==='et'&&!A.L[0].sousGov)g={n:'p',g:A.L.slice(0,2).some(y=>y.g!=='f')?'m':'f'};c(j,accorde(k,g.g,g.n),'avoir',!A.virg&&(A.L.every(y=>y.g===g.g&&y.n===g.n)||A.L.every(y=>y.g&&y.n))&&at(T,A.L[A.L.length-1].a-(A.L[A.L.length-1].gov&&!A.L[A.L.length-1].contr?2:1)).lw!==',')}
  /* « Inès entra. Le professeur l'a regardée » : « l' » reprend la personne dont on vient de parler, si rien d'autre ne peut l'être */
  for(const[i,x]of V){const v=T[i];if(!avoirK(v)||at(T,i-1).lw!=="l'"||N[i-1]!=='CLI'||!x.sujet||x.cl.t==='que')continue;let j=i+1;while(N[j]==='ADV'||NEG.has(at(T,j).lw))j++;const k=at(T,j);if(!/^Q\??$/.test(N[j])||!ppas(k)||out.some(y=>y.s===k.s))continue;const a=gn(k,/:Q\b/);if(!(a.m&&a.s)||a.f||PROPO.test(lemmes(k)[0]||'')||!k.m.some(y=>/:Q\b/.test(y)&&/:V\d[_a-z]*t/.test(y)))continue;
    const n1=at(T,j+1);if(inf(n1)&&!nom(n1)||/^(?:que|qu'|comme)$/.test(n1.lw)||dans[j+1]&&dans[j+1].a===j+1&&!dans[j+1].gov)continue;
    let q=x.d,f=0;while(q>0){if(FORT.test(T[q-1].lw)&&T[q-1].lw!==':'&&!ABR(at(T,q-2))&&f++)break;q--}const S=x.sujet.cands||[];let pers_=null,non=false,nF=0;
    for(const g of G){if(g.a<q||g.b>x.d||S.includes(g)||g.temps||LOCN.test(g.w))continue;if(g.np&&g.g==='f'){if(pers_&&pers_!==g.w)non=true;pers_=g.w;nF++}else if(g.n!=='p'&&(g.g!=='f'||g.np)&&!(g.gov&&/^(?:dans|sur|sous|vers|à|au|du|de|d'|en|contre|devant|derrière|par)$/.test(g.gov)&&!g.np&&INERTE(g)))non=true}
    if(!pers_||non)continue;if(T.slice(q,x.d).some((y,z)=>N[q+z]==='SUJ'&&/^(?:il|je|j'|tu|on)$/.test(y.lw)))continue;
    /* le verbe de la phrase d'avant a bien cette personne pour sujet */
    if(![...V].some(([z,y])=>z>=q&&z<x.d&&y.sujet&&(y.sujet.cands||[]).some(g=>g.np&&g.w===pers_)))continue;c(j,accorde(k,'f','s'),'avoir',true,'pronom')}
  /* 4d. adjectif ou participe sans auxiliaire : aucun nom possible ne l'admet */
  for(let i=0;i<T.length;i++){const k=T[i];/* participe ou adjectif loin de son nom : il peut décrire le sujet (« il resta sans mouvement, appuyé au mur ») */
    if(/^(?:A|Q|Q\?)$/.test(N[i])&&(ppas(k)||/ant$/.test(k.lw)||adj(k)&&N[i-1]==='ADV'&&at(T,i-2).lw==='le')&&!vrai.has(k.s)){const a=gn(k,/:[AQ]\b/);let v=i-1;while(v>=0&&!FORT.test(T[v].lw)&&N[v]!=='V')v--;const x=N[v]==='V'&&V.get(v),s=x&&x.sujet;let hq=i-1;while(/^(?:A|ADV|Q)$/.test(N[hq]||'')&&!dans[hq])hq--;const h=dans[hq],colle=N[v]==='V'&&!T.slice(v+1,i).some((_,q)=>N[v+1+q]!=='ADV'),coord=/^(?:et|ou|ni|,)$/.test(at(T,hq).lw)&&/^(?:A|Q)$/.test(N[hq-1]||''),lun=/^(?:l'|les)$/.test(at(T,i+1).lw)&&/^(?:une?|uns|unes)$/.test(at(T,i+2).lw);
      if(s&&(ppas(k)||!/ant$/.test(k.lw))&&N[i-1]!=='DET'&&finGroupe(T,N,i+1)&&!lemmes(T[v]).some(y=>COP.test(y)||/^(?:rendre|faire|juger|trouver|laisser|croire|estimer|avoir)$/.test(y)&&!(y==='avoir'&&!colle))&&N[i-1]!=='Y'&&!(N[i-1]==='ADV'&&N[i-2]==='Y')&&!coord&&!(N[i-1]==='ADV'&&N[i-2]==='DET')&&(!h||(h.nu&&/^(?:en|sans|par|à)$/.test(h.gov)||h.np&&!h.det&&ppas(k))&&!/^(?:façon|manière|voix|ton|air|sorte|humeur)$/.test(h.w)||lun)&&(s.on||s.vous||(s.n||s.g)&&admet(a,s)&&(s.pron||s.sur||(s.cands||[]).length)))(T.slice(x.d,v).some((y,q)=>N[x.d+q]==='CLI'&&/^(?:le|la|les|l')$/.test(y.lw))?peut:vrai).add(k.s);
      /* participe présent, invariable : « ses cheveux ondulant comme des vagues », « les mains tremblant de froid, elle… » */
      if(a1(k,/:P\b/)&&/ant$/.test(k.lw)&&h){const n=at(T,i+1).lw,abs=/^(?:son|sa|ses|leurs?|mon|ma|mes|le|la|les|l')$/.test(h.det||'')&&(h.a===0||at(T,h.a-1).ponct)&&(()=>{for(let q=i+1;q<T.length;q++){if(N[q]==='V')return false;if(T[q].lw===',')return true;if(T[q].ponct)return false}return false})();
        if((/^(?:son|sa|ses|leurs?|mon|ma|mes|les|des|deux|trois)$/.test(h.det||'')||h.n==='p')&&/^(?:comme|sur|dans|vers|sous|entre|jusque|jusqu'|devant|derrière)$/.test(n)||/^(?:le|la|les|l'|un|une|des|son|sa|ses|leur|leurs|ce|cette|ces|se|s'|peu|lentement|doucement)$/.test(n)&&!/^(?:CO)$/.test(N[i+1])||abs&&!at(T,i+1).ponct&&N[i+1]!=='CO')vrai.add(k.s)}}
    if(!/^(?:A|Q|Q\?)$/.test(N[i])||!qualif(k)||a1(k,/:W\b/)&&N[i-1]!=='N'||/^(?:traits?|amantes?|autres?|même|mêmes|tel|telle|tels|telles|seul|seuls|seule|seules|demi|nu|plein|possible|mi|semi|feu|tout|tous|toute|toutes|quelques?|autre|autres|certain|certains|certaine|certaines)$/.test(k.lw)&&!/^(?:même|plein|possible)$/.test(k.lw))continue;
    if(/^(?:miens?|miennes?|tiens?|tiennes?|siens?|siennes?|nôtres?|vôtres?|leurs?)$/.test(k.lw)||COULN.test(k.lw)||fini3(k)&&!(adj(k)&&/ent$/.test(k.lw))&&!(k.lw==='subit'&&/^(?:CLI|NE|V)$/.test(N[i+1]||''))&&!/(?:ées?|és|ies|ues|is|us)$/.test(k.lw)||nom(k)&&!PREA.test(k.lw)&&!/^(?:N|N\?|A|CO)$/.test(N[i-1]||'')||a1(k,/:P\b/)&&/ant$/.test(k.lw)&&!(/^(?:\.|CO|QUI|REL)$/.test(N[i+1]||'.')&&!/^qu[e']$/.test(at(T,i+1).lw))&&!(/^(?:et|ou)$/.test(at(T,i-1).lw)&&N[i-2]==='A'))continue;
    if(/^(?:noir|rouge|bleu|vert|blanc|gris|jaune|rose|brun|or|argent)e?s?$/.test(k.lw)&&(/^(?:et|,)$/.test(at(T,i+1).lw)&&/^(?:noir|rouge|bleu|vert|blanc|gris|jaune|rose|brun|or|argent)/.test(at(T,i+2).lw)||COULN.test(at(T,i+1).lw)||/^(?:clair|foncé|pâle|sombre|pomme|vif|tendre)$/.test(at(T,i+1).lw)))continue;
    const a=gn(k,/:[AQ]\b/);if(!(a.m||a.f)||!(a.s||a.p))continue;
    /* participe dont l'auxiliaire est plus loin : « avait plus d'une fois pris » */
    if(ppas(k)&&T.some((_,v)=>v<i&&(ETAV.test(T[v].lw)||/^(?:avoir|être|ayant|étant|été|avais|étais|ai|as|avez|avons|suis|êtes|sommes)$/.test(T[v].lw))&&!T.slice(v+1,i).some((y,q)=>N[v+1+q][0]==='Q'||y.ponct)&&i-v<10))continue;
    /* après un auxiliaire ou un verbe d'état : déjà vu */
    let j=i-1;while(N[j]==='ADV'||NEG.has(at(T,j).lw))j--;if(N[j]==='V'||N[j]==='V?'||at(T,j).lw==='été'||N[j]==='Y'||N[j]==='P'||N[j]==='CLI'||/^(?:restant|demeurant|étant|devenant|paraissant|semblant)$/.test(at(T,j).lw)||nom(k)&&!PREA.test(k.lw)&&PREA.test(at(T,j).lw)&&N[j-1]==='DET')continue;
    /* « les civilisations française et turque », « petit à petit », « ses heures étendue », « de terreur saisi » */
    {const g=dans[i-1]||dans[i-2]||dans[i-3],sg=(y,q)=>/^(?:A|Q)$/.test(N[q]||'')&&gn(y,/:[AQ]\b/).s&&!gn(y,/:[AQ]\b/).p,p1=at(T,i+1),p2=at(T,i+2),m1=at(T,i-1),m2=at(T,i-2);
      if(sg(k,i)&&(/^(?:et|,|ou)$/.test(p1.lw)&&sg(p2,i+2)||/^(?:et|,|ou)$/.test(m1.lw)&&sg(m2,i-2))&&g&&g.n==='p')continue;
      if(m2.lw===k.lw||p2.lw===k.lw||i===0&&nom(k)||dans[i-1]&&dans[i-1].temps&&ppas(k)||dans[i-1]&&dans[i-1].nu&&/^(?:de|d')$/.test(dans[i-1].gov)&&ppas(k)&&!at(T,i+1).ponct)continue;
      if(m1.lw===','&&(p1.lw==='comme'||(()=>{for(let q=i;q>=0&&!FORT.test(T[q].lw);q--)if(/^(?:je|j'|me|m'|moi|nous|vous|tu|te|t'|toi|on)$/.test(T[q].lw))return true;return false})()))continue}
    if(out.some(x=>x.s===k.s)||/^(?:droit|court|ras|net|fin|menu|haut|bas)$/.test(k.lw)&&/^(?:coup|taill|tond|ras|plant|dress|hach|tranch|cass)/.test(at(T,j).lw))continue;
    if(dans[j]&&fini3(k)&&!ppas(k)&&!(N[i+1]==='CLI'||N[i+1]==='V')&&(dans[j].n==='p'?pers(k,'3p'):pers(k,'3s')))continue;
    /* « les étoiles paraissaient à l'enfant plus éloignées » : attribut du sujet, loin du verbe */
    {let v=j;while(v>=0&&N[v]!=='V'&&!T[v].ponct)v--;const x=N[v]==='V'&&V.get(v);if(x&&x.sujet&&lemmes(T[v]).some(y=>COP.test(y)||COPR.test(y))&&(x.sujet.n||x.sujet.g)&&admet(a,x.sujet))continue}
    const R=candidats(T,N,G,dans,V,i,j,a);if(!R||!R.L.length)continue;const n1=R.L[0],fin=finGroupe(T,N,i+1);
    /* le nom voisin ne va pas, un nom plus lointain irait : à laisser au modèle de contexte, selon la construction */
    if(R.L.some(g=>admet(a,g))){const cj=/^(?:et|ou|ni|,)$/.test(at(T,j).lw)&&/^(?:A|Q)$/.test(N[j-1]||'')?gn(T[j-1],/:[AQ]\b/):null;if(!(cj&&(!(cj.m&&a.m||cj.f&&a.f)||!(cj.s&&a.s||cj.p&&a.p)))){if(admet(a,n1))vrai.add(k.s);else{const D=[];for(const g of R.L){D.push(g);if(!/^(?:de|d'|du|des)$/.test(g.gov||''))break}if((ppas(k)||!n1.det)&&D.some(g=>admet(a,g)))peut.add(k.s)}}if(R.L.length<2||admet(a,n1)||!n1.g&&!n1.n||n1.np)continue;const d=n1.det||'';c(i,accorde(k,n1.g||(a.f&&!a.m?'f':'m'),n1.n||(a.p&&!a.s?'p':'s')),'epithete',false,'loin_'+(ppas(k)?'q':a1(k,/:P\b/)?'p':'a')+'_'+(n1.nu||!d?'nu':/^(?:une?)$/.test(d)?'un':/^(?:des|du|aux?)$/.test(d)?'du':/^(?:le|la|les|l')$/.test(d)?'le':'poss')+(i===n1.b?'':'_x')+(fin?'':'_f'));continue}
    /* coordination ou virgule : un nom plus lointain peut être décrit */
    if(at(T,j).lw===','&&!R.seul||/^(?:et|ou|ni)$/.test(at(T,j).lw)&&ppas(k)!==ppas(at(T,j-1))||R.loin_){let d=j;while(d>0&&!FORT.test(T[d-1].lw))d--;if(G.some(g=>g.a>=d&&g.b<=j&&(admet(a,g)||a.p&&!a.s&&g.co))||T.slice(d,j).some((y,q)=>N[d+q]==='SUJ'&&/^(?:je|j'|tu|nous|vous|on)$/.test(y.lw)||y.lw==='il'&&a.m&&a.s||y.lw==='elle'&&a.f&&a.s||y.lw==='ils'&&a.m&&a.p||y.lw==='elles'&&a.f&&a.p))continue}const g=ppas(k)&&R.L[0].nu&&R.L[0].gov&&R.L.find(y=>!y.nu&&y.g&&y.n)||R.L[0];if(!g.n&&!g.g)continue;
    const fx=accorde(k,g.g||(a.f&&!a.m?'f':'m'),g.n||(a.p&&!a.s?'p':'s'));c(i,fx,'epithete',R.sur&&!!(g.g||a[g.n]===undefined),R.sur&&!!(g.g||a[g.n]===undefined)?undefined:'doute_'+(at(T,j).lw===','?'virg':/^(?:et|ou|ni)$/.test(at(T,j).lw)?'et':dans[i]?'dans':'colle')+(ppas(k)?'_q':'_a'))}
  return out}

const DEVANT=/^(?:longs?|longues?|grande?s?|petite?s?|bonne?s?|bons?|mauvaise?s?|vieille?s?|vieux|jeunes?|gros|grosses?|haute?s?|nouvelles?|nouveaux?|vraie?s?|doux|douces?|pauvres?|larges?|pleine?s?|vastes?|tristes?|ancien(?:ne)?s?|immenses?|énormes?|divers|diverses|différente?s?|nombreux|nombreuses?|certaine?s?|excellente?s?|sévères?|rudes?|lourde?s?|minces?|légers?|légères?|étranges?|sombres?|affreux|affreuses?|terribles?|superbes?|magnifiques?|belles?|beaux?|fortes?|forts?|rares?|brèves?|brefs?|maigres?|profonde?s?|violente?s?|innombrables?|simples?|joyeux|joyeuses?|puissante?s?)$/;
const CHERCHE=/^(?:savoir|chercher|demander|trouver|dire|deviner|comprendre|imaginer|apprendre|ignorer|indiquer|montrer|expliquer|décider|voir|choisir|découvrir|oublier|rappeler|apercevoir|prévoir|avoir|être)$/,imparf=k=>a1(k,/:Iq\b/);
const PLACE=/^(?:maison|salle|chambre|rue|ruelle|avenue|ville|village|bourg|pays|café|restaurant|école|plage|jardin|forêt|bois|cour|couloir|pièce|cuisine|grenier|cave|église|chapelle|hôtel|gare|quai|place|pont|route|chemin|sentier|parc|champ|pré|prairie|île|château|immeuble|appartement|studio|bureau|magasin|boutique|hôpital|prison|cellule|lycée|collège|université|quartier|région|vallée|montagne|colline|désert|port|bar|auberge|cabane|grotte|tente|wagon|lit|coin|endroit|lieu|camp|ferme|atelier|usine|vitre|fenêtre|porte|table|banc|fauteuil|canapé|mur|seuil|palier|balcon|terrasse|toit|arbre|caisse|comptoir|ponton|jetée|digue|falaise|rive|berge|allée|impasse|marché|foire|chantier|hangar|cabinet|loge|chaise|foyer|mairie|commissariat|caserne|couvent|hameau|manoir|puits|fontaine|théâtre|cinéma|musée|bibliothèque|cimetière|clairière|escalier|hall|salon|vestibule|galerie|stade|gymnase|vestiaire|piscine|garage|grange|écurie|étable|tour|rivière|lac|ravin|carrefour|square|banlieue|province|royaume|palais)s?$/;
/* verbes dont « l' » peut reprendre toute une idée (« tout le monde l'a compris ») */
const PROPO=/^(?:comprendre|dire|savoir|deviner|annoncer|croire|penser|avouer|voir|entendre|expliquer|remarquer|promettre|écrire|faire|vouloir|prouver|confirmer|raconter|répéter|jurer|oublier|apprendre|sentir|constater|reconnaître|admettre|montrer|noter|demander|permettre|craindre|espérer|prévoir|décider|avoir|être|pouvoir|devoir|prendre|mettre|trouver|lire|imaginer|soupçonner|révéler|signaler|affirmer|supposer|découvrir|pressentir|redouter|regretter|souhaiter|désirer|préférer|accepter|refuser|tenter|essayer|obtenir|donner|rendre|acheter|payer|perdre|gagner|jouer|chanter|manger|boire|ouvrir|fermer|finir|commencer|terminer)$/;
/* complément de lieu ou d'objet : « l' » reprend la personne, pas « l'escalier » */
const INERTE=g=>PLACE.test(g.w)||/^(?:sol|mur|fauteuil|canapé|banc|lit|air|soir|matin|vent|froid|silence|bras|dos|visage|regard|bord|fond|milieu|bout|seuil|trottoir|parquet|plancher|plafond|ciel|soleil|brouillard|noir|feu)$/.test(g.w);
const finGroupe=(T,N,j)=>{const c=N[j];return c===undefined||c==='.'||/^(?:PREP|CO|QUI|REL|SUB|ADV|V|V\?|CLI|NE)$/.test(c)||T[j]&&CONTR.has(T[j].lw)};
/* tous les groupes auxquels l'adjectif i peut se rapporter ; j : mot plein précédent */
function candidats(T,N,G,dans,V,i,j,a){
  const n=at(T,i+1);
  /* devant son nom : « ces vaines enquêtes » */
  const gi=dans[i];if(gi&&gi.h>i){if(gi.inconnu||gi.np)return null;return{L:[gi],sur:gi.det!=="l'"||!!gi.g}}
  if(gi&&gi.h===i)return null;
  if((N[j]==='PREP'||N[j]==='DET'||at(T,j).lw==='de')&&/^N\??$/.test(N[i+1])){const g=G.find(x=>x.h===i+1);return g&&!g.inconnu?{L:[g],sur:true}:null}
  /* coordonné à un autre adjectif : « lourde et insignifiante » : mêmes candidats, et l'autre tranche */
  if(/^(?:et|ou|ni|,)$/.test(at(T,j).lw)){let q=j-1;while(N[q]==='ADV')q--;if(/^(?:A|Q)$/.test(N[q])&&qualif(T[q])&&!(dans[q]&&dans[q].h===q)){let p=q-1;while(N[p]==='ADV')p--;const b=gn(T[q],/:[AQ]\b/),R=/^(?:V|V\?)$/.test(N[p])?null:candidats(T,N,G,dans,V,q,p,b);
      const ap=at(T,i+1);if(R&&R.L.length){const ok=R.L.filter(g=>admet(b,g));if(ok.length)return{L:ok,sur:R.sur&&at(T,j).lw!==','&&N[i-1]==='CO'&&!nom(T[q])}}
      if((b.f&&!b.m||b.p&&!b.s)&&at(T,j).lw!==','&&!nom(T[q])&&finGroupe(T,N,i+1))return{L:[{n:b.p&&!b.s?'p':b.s&&!b.p?'s':'',g:b.f&&!b.m?'f':b.m&&!b.f?'m':''}],sur:false}}
    if(at(T,j).lw!==',')return null}
  /* collé au nom, ou séparé de lui par d'autres adjectifs */
  let q=j;while(q>=0&&(N[q]==='A'||N[q]==='Q'||N[q]==='ADV')&&!(dans[q]))q--;const g=dans[q];const virg=at(T,j).lw===',';
  if(g&&!virg&&(q===g.b-1||q>=g.h)){if(LOCN.test(g.w||at(T,g.h).lw)&&(g.gov||g.nu||/^(?:une?|quelque|la|le|l')$/.test(g.det||''))||g.temps&&q!==i-1||g.pro&&g.gov||g.temps&&ailleurs(T,N,G,i,g,a)&&(N[g.a]==='NUM'||/^(?:deux|trois|quatre|cinq|six|sept|huit|neuf|dix|vingt|trente|quarante|cinquante|cent|mille|quelques|plusieurs)$/.test(g.det||'')||g.nu)||nom(T[i])&&ppas(T[i])&&!adj(T[i])&&q!==i-1)return null;const L=[g];let sur=true,x=G.indexOf(g),u=g;if(g.np||g.pro&&!g.ton&&!/^(?:celui|celle|ceux|celles)$/.test(g.w))return null;
    /* les noms dont celui-ci est le complément peuvent aussi être décrits */
    for(let m=0;m<4&&(u.gov||u.co||u.sousGov);m++){const p=G[--x];if(!p)break;const E=T.slice(p.b,u.a).map((y,z)=>N[p.b+z]);if(!E.every(c=>/^(?:A|Q|ADV|PREP|CO)$/.test(c)))break;if(u.co&&a.p)return null;if(u.co&&!u.gov&&!a.p||u.co&&u.gov&&p.gov){u=p;continue}if(u.gov&&!/^(?:de|d'|du|des|à|au|aux|en|sans|pour|par|avec|dans|sur|sous|entre|contre|\?)$/.test(u.gov))break;L.push(p);u=p}
    if(L.some(y=>y.coll&&(a.p||y!==g)||!y.g&&!y.n||y.np&&y!==g))return null;
    /* qualité du sujet ou du complément : « il quitta la maison content » */
    if(/^(?:content|heureux|malheureux|seul|furieux|triste|las|ravi|satisfait|muet|fier|inquiet|nu|vivant|mort|mourant|ivre|malade|silencieux|tremblant|immobile|premier|dernier|haletant|souriant|pensif|honteux|confus|jaloux|perplexe|serein|calme|libre|sain|sauf|entier|riche|pauvre|vainqueur|pâle|digne|prêt|droit|fort|haut|bas|court|net|clair|ferme|bon|possible|grand|sûr|cher|suivant)(?:e|s|es|se|ses)?$/.test(T[i].lw)&&!/^suivante?s?$/.test(T[i].lw)&&!finNom(T,N,i)&&ailleurs(T,N,G,i,g,a))sur=false;
    if(ppas(T[i])&&!adjPur(T[i])&&V.size&&a.m&&a.s&&false)sur=false;return{L,sur:sur&&!g.inconnu&&L.every(y=>y.n)}}
  /* après une virgule : tous les groupes et pronoms de la phrase à gauche */
  if(virg){const L=[];let loin=true;for(let m=j-1;m>=0&&!FORT.test(T[m].lw)&&!CASSE.test(T[m].lw);m--){const y=dans[m];if(y&&y.h===m){if(y.np||!y.g||y.coll&&a.p)return null;L.push(y)}else if(N[m]==='SUJ'){const w=T[m].lw,p={il:['m','s'],elle:['f','s'],ils:['m','p'],elles:['f','p']}[w];if(!p)return null;L.push({g:p[0],n:p[1]})}else if(/^(?:me|m'|te|t'|nous|vous|l'|lui|leur|les|le|la)$/.test(T[m].lw)&&N[m]==='CLI'){const p={les:['','p'],leur:['','p'],le:['m','s'],la:['f','s'],"l'":['','s'],lui:['','s']}[T[m].lw];if(!p)return null;L.push({g:p[0],n:p[1]})}}
    if(!L.length||!finGroupe(T,N,i+1))return null;for(let m=i+1;m<T.length&&!FORT.test(T[m].lw);m++)if(N[m]==='NP'||N[m]==='SUJ'&&(!/^(?:elle|elles|ils|il)$/.test(T[m].lw)||admet(a,{g:/^elle/.test(T[m].lw)?'f':'m',n:/s$/.test(T[m].lw)?'p':'s'}))||dans[m]&&dans[m].h===m&&!dans[m].gov&&admet(a,dans[m]))return null;
    const u=L[0],adj1=dans[j-1];return{L,sur:!!(adj1&&adj1.g&&L.every(y=>y.g===u.g&&y.n===u.n)),seul:L.every(y=>y.g===u.g&&y.n===u.n),loin}}
  return null}
/* un autre mot de la phrase (sujet, pronom, nom plus lointain) admet-il la forme écrite ? */
const ailleurs=(T,N,G,i,g,a)=>{let d=i;while(d>0&&!FORT.test(T[d-1].lw))d--;if(G.some(y=>y!==g&&y.a>=d&&y.b<=i&&!LOCN.test(y.w||'')&&admet(a,y)))return true;
  for(let j=d;j<i;j++){const w=T[j].lw;if(N[j]==='SUJ'||N[j]==='CLI'){if(/^(?:je|j'|tu|nous|vous|on|me|m'|te|t'|l'|lui)$/.test(w)||w==='il'&&a.m&&a.s||w==='elle'&&a.f&&a.s||w==='ils'&&a.m&&a.p||w==='elles'&&a.f&&a.p||w==='les'&&a.p||w==='la'&&a.f&&a.s||w==='le'&&a.m&&a.s)return true}if(N[j]==='P'||N[j]==='QUI')return true}return false};
const adjPur=k=>tous(k,/:A\b/),finNom=(T,N,i)=>{const p=N[i-1];return p==='A'};
/* selon la construction : marge du modèle de contexte (m, −9 = sans avis) à partir de laquelle l'alerte est certaine, puis seulement douteuse.
   Réglé sur le lot de travail (textes jamais appris) : au moins quatre vraies fautes pour une fausse alerte */
const SEUILS=[[/^v_ce/,-99,0,1],[/^e_refl/,1.2,0],[/^v_sur_partage/,99,3],[/^v_sur_(?:qui_s|virg_s)/,3,1.2],[/^v_sur_(?:coord_)?virg_p/,1.2,-3],[/^v_sur_colle_p/,0,0,1],[/^v_sur_(?:coord_)?compl_p/,-3,-3],[/^v_sur/,-3,1.2,1],[/^._sur$/,0,1.2,1],[/^e_doute_colle_a/,0,0],[/^e_doute_dans_a/,-3,0],[/^e_doute_et_/,1.2,0],[/^e_fin_/,99,1.2],[/^e_tete_pron|^._etant/,1.2,0],[/^e_tete/,99,3],[/^e_loin_[ap]_(?:le|un|poss|du)$/,99,0],[/^e_loin_a_(?:un|poss)_x/,99,1.2],[/^e_loin_[ap]_nu/,99,3],[/^e_loin_/,99,99],[/^e_doute/,3,1.2],[/^a_doute/,5,1.2],[/^v_loin_p/,5,2],[/^v_loin_s|^v_qui/,99,3],[/^v_/,99,2]];
const avis=(cas,m)=>{if(cas.startsWith('o_')||cas==='a_pronom')return 2;const s=SEUILS.find(x=>x[0].test(cas));if(m<=-9)return s[3]?2:0;return m>=s[1]?2:m>=s[2]?1:0};
return{verifie,avis,natures,groupes,propositions,_T:decoupe}}
