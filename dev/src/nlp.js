/* ================================================================
   MOTEUR D'ANALYSE STYLISTIQUE DU FRANÇAIS — 100 % local
   ================================================================ */
const NLP=(()=>{
const L='\\p{L}\\p{N}';
const B1=`(?<![${L}])`,B2=`(?![${L}])`;
const W=(src,f='giu')=>new RegExp(B1+'(?:'+src+')'+B2,f);
const AP="['’]";
const strip=s=>s.normalize('NFD').replace(/[̀-ͯ]/g,'');
const STOP=new Set(`a à au aux avec ce ces cet cette ça cela ceci celui celle ceux celles chez comme dans de des du elle elles en entre et eux il ils je j la le les leur leurs lui l ma mais me m même mes moi mon ne n nos notre nous on ou où par pas pour qu que qui quoi sa se s ses si son sur ta te t tes toi ton tu un une vos votre vous y d c n s qu jusqu lorsqu puisqu quelqu
 été être est sont était étaient fut furent sera seront serait seraient suis es sommes êtes étais étant soit soient ai as avons avez ont avait avaient eut eurent aura auront aurait auraient eu ayant aie
 plus moins très bien tout tous toute toutes rien sans sous vers puis donc or ni car alors aussi encore déjà jamais toujours ici là cependant pourtant quand dont lequel laquelle lesquels duquel auquel
 non oui peu trop deux trois quatre cinq six sept huit neuf dix onze douze quinze vingt trente cent mille premier première heure heures minute minutes seconde secondes autre autres chaque quelque quelques ceux-ci cela peut fait faire faisait dit va vais allait si tant tel telle après avant pendant depuis contre selon malgré parmi lors chose`.split(/\s+/));
/* ---- radicalisation légère (pour rapprocher les formes d'un même mot) ---- */
const SUF=['issements','issement','eraient','assions','issions','issaient','eriez','erions','assent','aient','èrent','irent','èrent','erait','erais','eront','erons','erez','ement','ments','ment','âmes','âtes','asse','ions','iez','ait','ais','ant','ante','antes','ants','ées','és','ée','er','ir','ez','ons','es','ent','it','is','ut','a','e','s','x','é'];
function stem(w){
  w=w.toLowerCase();if(w.length<=4)return w.replace(/[sx]$/,'');
  for(const s of SUF){if(w.endsWith(s)&&w.length-s.length>=4){return w.slice(0,-s.length)}}
  return w;
}
/* ---- tokenisation ---- */
const TOK=new RegExp(`[${L}]+(?:-(?!t-)[${L}]+)*`,'gu');
function tokens(t){const o=[];let m;TOK.lastIndex=0;while((m=TOK.exec(t)))o.push({w:m[0],lw:m[0].toLowerCase(),s:m.index,e:m.index+m[0].length});return o}
const ABBR=/(?:^|\s)(?:M|Mme|Mlle|MM|Dr|Pr|St|Ste|etc|cf|p|n°|av|J\.-C|vs)\.$/i;
function sentences(t){
  const out=[];const re=/[^.!?…]+(?:[.!?…]+[»"”)\]’]*|$)/g;let m,cur=null;
  while((m=re.exec(t))){if(!m[0])break;
    if(cur&&ABBR.test(t.slice(cur.s,cur.e))){cur.e=m.index+m[0].length;continue}
    if(cur)out.push(cur);cur={s:m.index,e:m.index+m[0].length};
    if(re.lastIndex>=t.length)break}
  if(cur)out.push(cur);
  return out.map(x=>{let s=x.s,e=x.e;while(s<e&&/\s/.test(t[s]))s++;while(e>s&&/\s/.test(t[e-1]))e--;return{s,e}}).filter(x=>x.e>x.s&&/[\p{L}\p{N}]/u.test(t.slice(x.s,x.e)));
}
function syl(w){w=strip(w.toLowerCase());const g=w.match(/[aeiouy]+/g);let n=g?g.length:1;if(n>1&&/(e|es|ent)$/.test(w)&&!/(ee|ie|ue)s?$/.test(w))n--;return Math.max(1,n)}

/* ---- listes ---- */
const WEAK=[
 [W('très'),'« très » affaiblit souvent l’adjectif','Choisis un mot plus fort : très grand → immense'],
 [W('vraiment|réellement|véritablement|littéralement|carrément'),'Intensif superflu','Souvent supprimable sans perte'],
 [W('juste'),'« juste » (au sens de « seulement ») est un tic oral','seulement, simplement — ou supprime'],
 [W('assez|plutôt|un peu|légèrement|quelque peu|presque'),'Atténuation : affaiblit l’affirmation','Assume ou précise'],
 [W('beaucoup|énormément|tellement|si fort'),'Quantificateur vague','Montre l’intensité par un détail'],
 [W('soudain|soudainement|tout à coup|tout d'+AP+'un coup|brusquement|subitement'),'« Soudain » annonce la surprise au lieu de la créer','Laisse l’action surprendre d’elle-même'],
 [W('chose|choses|truc|trucs|quelque chose|machin'),'Mot vague','Nomme précisément'],
 [W('(?:il|elle|on) y (?:a|avait|eut|aura|aurait)|il y a'),'Présentatif « il y a » : construction faible','Mets le sujet réel en action'],
 [W('(?:fai[st]|faisai(?:t|s|ent)|fit|firent|faire|fera|ferait|faisant)(?!\\s+(?:chaud|froid|beau|nuit|jour|noir|sombre|doux|bon|frais|lourd|soleil|gris|mauvais|semblant|face|confiance|attention|partie|exprès|peur|mal|signe|preuve|demi-tour|la tête|la queue|un pas|sens)(?![\\p{L}]))(?!-(?:il|elle|ils|elles|je|on))'),'Verbe « faire » : souvent un verbe passe-partout','Cherche le verbe précis'],
 [W('(?:commen[cç]\\p{L}*|se (?:mit|mettait|met|mirent|mettaient) )\\s*(?:à|a)'),'« commencer à / se mettre à » retarde l’action','Écris directement l’action'],
 [W('sembl(?:ait|a|e|aient|èrent|er)|paraiss(?:ait|aient)|parut|para[iî]t'),'« sembler » met une distance','Affirme, ou montre l’indice'],
 [W('(?:en fait|en effet|du coup|bref|voilà|genre)'),'Tic de langage','À garder seulement dans un dialogue'],
 [W('réussi(?:t|ssait|r)? à|parvint à|parvenait à|essay(?:a|ait|er) de|tent(?:a|ait) de'),'Verbe d’effort qui dilue l’action','Sauf si l’échec est possible, écris l’action'],
 [W('(?:de|d'+AP+') une (?:certaine|drôle de) (?:manière|façon)|d'+AP+'une façon \\p{L}+|de manière \\p{L}+'),'Périphrase adverbiale','Un verbe précis suffit souvent'],
];
/* une entrée = une seule expression (avec ses variantes de forme) et sa propre étiquette */
const CLICHES=[
 ['le c(?:œ|oe)ur battant','Le cœur battant'],['batt?\\p{L}* la chamade','Cœur qui bat la chamade'],['c(?:œ|oe)ur (?:qui )?(?:bat|battait|battit|battre) à tout rompre','Cœur qui bat à tout rompre'],
 ['c(?:œ|oe)ur(?: d'+AP+'\\p{L}+)? (?:rat\\p{L}*|manqu\\p{L}*) un battement','Cœur qui rate un battement'],['c(?:œ|oe)ur(?: d'+AP+'\\p{L}+)? (?:fit|fait|faisait) un bond','Cœur qui fait un bond'],['c(?:œ|oe)ur(?: d'+AP+'\\p{L}+)? s'+AP+'emball\\p{L}*','Cœur qui s’emballe'],
 ['des papillons dans (?:le|son|mon) ventre','Papillons dans le ventre'],['(?:un|des) frissons? (?:(?:lui|me|te|la|le) )?parcour\\p{L}*','Frisson qui parcourt'],['à couper le souffle','À couper le souffle'],
 ['(?:retin\\p{L}*|reten\\p{L}*|relâch\\p{L}*|lâch\\p{L}*) (?:son|un|le) souffle (?:qu'+AP+'(?:il|elle|je) ne savai[ts] pas|sans s'+AP+'en rendre compte)','Le souffle qu’elle ne savait pas retenir'],
 ['le temps (?:s'+AP+'arrêt\\p{L}*|sembl\\p{L}* s'+AP+'arrêter)','Le temps s’arrête'],['le temps (?:se fig\\p{L}*|sembl\\p{L}* se figer)','Le temps se fige'],['(?:ses|leurs) (?:yeux|regards) pétill\\p{L}*','Yeux qui pétillent'],['(?:yeux|regards?) brill\\p{L}* de mille feux','Yeux qui brillent de mille feux'],
 ['(?:se )?mord(?:i|it|is|ait|ais|ant|re|aient|irent)? (?:la|sa) lèvre(?: inférieure)?','Se mordre la lèvre'],['(?:ses|mes) joues s'+AP+'empourpr\\p{L}*','Joues qui s’empourprent'],['(?:ses|mes) joues (?:rosir\\p{L}*|rosissai\\p{L}*|devin\\p{L}* (?:rouges|écarlates))','Joues qui rosissent'],
 ['rouges? comme une tomate','Rouge comme une tomate'],['rouges? comme une pivoine','Rouge comme une pivoine'],['rouges? comme une écrevisse','Rouge comme une écrevisse'],['sourire en coin','Sourire en coin'],['sourire carnassier','Sourire carnassier'],['sourire narquois','Sourire narquois'],
 ['silence assourdissant','Silence assourdissant'],['silence de plomb','Silence de plomb'],['silence pesant','Silence pesant'],['froid dans le dos','Froid dans le dos'],['(?:en|dans) un clin d'+AP+'(?:œ|oe)il','En un clin d’œil'],['comme si sa vie en dépendait','Comme si sa vie en dépendait'],
 ['comme une décharge électrique|une décharge électrique (?:(?:la|le|me|lui) )?(?:parcour|travers)\\p{L}*','Décharge électrique au contact'],['(?:son|mon) estomac se nou(?:a|e|ait|er)','Estomac qui se noue'],['une boule (?:dans|au fond de) (?:la|sa|ma) gorge','Boule dans la gorge'],
 ['(?:ses|mes) jambes se dérob\\p{L}*','Jambes qui se dérobent'],['jambes en coton','Jambes en coton'],['(?:ses|mes) jambes flageol\\p{L}*','Jambes qui flageolent'],['(?:il|elle) (?:n'+AP+')?en (?:croyait|crut) pas ses yeux','N’en pas croire ses yeux'],['yeux (?:d'+AP+'un bleu|couleur|bleu) (?:océan|azur|glacier|ciel)','Yeux bleu océan, bleu ciel…'],
 ['regard de braise','Regard de braise'],['regard perçant','Regard perçant'],['regard noir de colère','Regard noir de colère'],['plus belle que jamais','Plus belle que jamais'],['(?:le|un) calme avant la tempête','Calme avant la tempête'],
 ['(?:laiss|lâch)\\p{L}* échapper un soupir','Laisser échapper un soupir'],['pour la première fois de (?:sa|ma) vie','La première fois de sa vie'],['son sang ne fit qu'+AP+'un tour','Son sang ne fit qu’un tour'],['son sang se gla(?:ç\\p{L}*|ce)','Son sang se glace'],
 ['tomb\\p{L}* (?:éperdument |follement )?amoureu(?:x|se)','Tomber amoureux (à montrer plutôt qu’à dire)'],['odeur enivrante','Odeur enivrante'],['odeur envoûtante','Odeur envoûtante'],['une vague de chaleur (?:(?:l'+AP+'|la |le |me |m'+AP+'|lui ))(?:envahi|submerge|parcour|travers|mont)\\p{L}*','Vague de chaleur qui envahit'],
 ['sourire qui illumin\\p{L}*','Sourire qui illumine'],['sourire éclatant','Sourire éclatant'],['sourire ravageur','Sourire ravageur'],['les larmes (?:aux|lui montèrent aux) yeux','Larmes aux yeux'],['comme une évidence','Comme une évidence'],['(?:plus|pas) rien n'+AP+'(?:avait|aurait) d'+AP+'importance','Plus rien n’avait d’importance'],
 ['(?:son|mon) monde s'+AP+'écroul\\p{L}*','Son monde s’écroule'],['(?:son|mon) monde s'+AP+'effondr\\p{L}*','Son monde s’effondre'],['sourire (?:timide |niais )?(?:aux|sur les) lèvres','Sourire aux lèvres'],['passer une main dans (?:ses|mes) cheveux','Main dans les cheveux'],
].map(([r,l])=>[W(r),l]);
const PLEO=[
 ['mont(?!agne|ant|re|ure)\\p{L}* en haut','monter'],['descend\\p{L}* en bas','descendre'],['sort(?!es?(?![\\p{L}]))\\p{L}* dehors','sortir'],['tou(?:te|t) (?:le|la|l'+AP+'|cette?|ce|sa|son|ma|mon|leur|notre|votre) ?\\p{L}+ (?:\\p{L}+ )?enti(?:er|ère)','toute la… ou la… entière, pas les deux'],['toute?s (?:les|ces|ses|mes|leurs|nos|vos) \\p{L}+ entières|tous (?:les|ces|ses|mes|leurs|nos|vos) \\p{L}+ entiers','tous les… ou des… entiers, pas les deux'],['entrer (?:à l'+AP+')?(?:dedans|intérieur)','entrer'],['prévoir (?:à l'+AP+'avance|d'+AP+'avance)','prévoir'],['voire même','voire'],
 ['au jour d'+AP+'aujourd'+AP+'hui','aujourd’hui'],['puis ensuite','puis'],['et puis ensuite','puis'],['(?:réunir|rassembler|collaborer|cohabiter|joindre) ensemble','(supprime « ensemble »)'],['car en effet','car'],['mais (?:cependant|pourtant|néanmoins)','mais'],
 ['comme par exemple','comme / par exemple'],['marcher à pied','marcher'],['petit détail','détail'],['recul\\p{L}* en arrière','reculer'],['répéter (?:de nouveau|encore)','répéter'],['suivre derrière','suivre'],['applaudir des deux mains','applaudir'],
 ['hasard imprévu','hasard'],['tous unanimes','unanimes'],['s'+AP+'entraider (?:mutuellement|les uns les autres)','s’entraider'],['préparer d'+AP+'avance','préparer'],['première priorité','priorité'],['opposer son veto','opposer un refus / mettre son veto'],
 ['(?:se )?lever debout','se lever'],['dune de sable','dune'],['hocher la tête de haut en bas','hocher la tête'],['commencer d'+AP+'abord','commencer'],
 ['(?:un )?bref résumé','résumé'],['s'+AP+'avérer vrai','s’avérer / se révéler juste'],['palli\\p{L}* (?:à|au|aux)','pallier quelque chose (sans « à »)'],['(?:se|me|te|nous|vous) rappel\\p{L}* de(?= (?:son|sa|ses|mon|ma|mes|ton|ta|tes|notre|nos|leur|leurs|ce|cette|ces|cet|la|le|les|l\'))','se rappeler quelque chose (sans « de »)'],['malgré que','bien que'],['au final','finalement'],
].map(([r,s])=>[W(r),s]);
const EMO='tristes?|heureu(?:x|se|ses)|en colère|furieu(?:x|se)|nerveu(?:x|se)|anxieu(?:x|se)|jaloux|jalouse|gênée?s?|embarrassée?s?|effrayée?s?|terrifiée?s?|déçue?s?|excitée?s?|surprise?s?|stressée?s?|perdue?s?|seule?s?|blessée?s?|frustrée?s?|soulagée?s?|honteu(?:x|se)|mal à l'+AP+'aise|amoureu(?:x|se)|bouleversée?s?|agacée?s?|énervée?s?|paniquée?s?|confuse?|inquiète?|émue?';
const TELL=[
 [W(`(?:(?:se )?sent(?:ait|it|ais|irent|aient|e)|ressent(?:ait|it|e)|éprouv(?:ait|a|e))\\s+(?:(?:une|de la|de l'|du|tellement|si|très|vraiment|soudain|alors)\\s+)*(?:${EMO}|colère|joie|tristesse|peur|honte|jalousie|gêne|angoisse|bonheur|excitation|frustration|culpabilité)`),'Émotion nommée','Montre-la : geste, sensation, pensée, dialogue'],
 [W(`(?:était|étais|fut|devint|semblait|paraissait)\\s+(?:(?:si|très|tellement|vraiment|terriblement)\\s+)?(?:${EMO})`),'Émotion dite plutôt que montrée','Montre par le corps et l’action'],
];
const FILT=W(`(?:(?:[Ii]l|[Ee]lle|[Jj]e|[Jj]['’]|[Oo]n|[Ii]ls|[Ee]lles|[Nn]ous|[Vv]ous|\\p{Lu}\\p{Ll}+)\\s+(?:ne\\s+|n['’]|ne\\s+l['’]|se\\s+|s['’]|le\\s+|la\\s+|l['’]|les\\s+|lui\\s+|leur\\s+|en\\s+|y\\s+)*)(?:vi(?:t|rent)|voyai(?:t|s|ent)|aperçu(?:t|rent)|apercevai(?:t|ent)|entendi(?:t|rent)|entendai(?:t|ent)|senti(?:t|rent)|sentai(?:t|ent)|remarqu(?:a|ait|èrent)|réalis(?:a|ait)|compri(?:t|rent) qu|comprenai(?:t|ent) qu|(?:se )?rendi(?:t|rent) compte|(?:se )?rendai(?:t|ent) compte|pens(?:a|ait|èrent)|(?:se )?demand(?:a|ait) (?:si|pourquoi|comment|ce que)|su(?:t|rent) que|savai(?:t|ent) que|constat(?:a|ait)|observ(?:a|ait)|regard(?:a|ait) (?:comme|si)|perçu(?:t|rent)|not(?:a|ait) que|cru(?:t|rent)|devin(?:a|ait)|s['’]aperçu(?:t|rent)|eut l['’]impression|avait l['’]impression)`,'gu');

const ERRS=[
 ['(?:il|elle|on|ça|cela) à(?= (?:été|eu|fait|dit|pris|vu|mis|perdu|raison|tort|peur|faim|soif|besoin|envie|du|des|un|une|toujours|jamais|déjà|pas|rien|tout|compris|réussi|oublié|trouvé|dû|pu|voulu|su))','« a » (verbe avoir) sans accent','il a, elle a, on a'],
 ['sa (?:va|vas|fait|me|te|se|suffit|marche|dépend|ira|irait|allait|veut dire|y est|m'+AP+'|t'+AP+'|s'+AP+')','« ça » (pronom), pas « sa »','ça va, ça fait…'],
 ['quelques? soi(?:t|ent)','« quel que soit »','quel que soit / quelle que soit / quels que soient'],
 ['malgrès','Orthographe','malgré'],['parmis','Orthographe','parmi'],['dilemne\\p{L}*','Orthographe','dilemme'],['aréoport\\p{L}*','Orthographe','aéroport'],['infractus','Orthographe','infarctus'],['rénumér\\p{L}*','Orthographe','rémunér…'],['omnibul\\p{L}*','Orthographe','obnubilé'],['pécuniers?','Orthographe','pécuniaire'],['en faite','Orthographe','en fait'],['quelque fois','Orthographe','quelquefois (= parfois) ou quelques fois'],['parce-que?','Orthographe','parce que'],['comme même','Orthographe','quand même'],['biensûr|bien sur(?=[,.!?…])','Orthographe','bien sûr'],['language','Orthographe (anglicisme)','langage'],['voir même','Orthographe','voire (« voire même » est un pléonasme)'],
 ['quand (?:à|au|aux)(?= (?:moi|toi|lui|elle|nous|vous|eux|elles|la|le|l|ce|cette|ces|son|sa|ses|mon|ma|mes|leur|leurs))','« quant à »','quant à moi, quant au reste'],
 ['en temps que','« en tant que »','en tant que'],['si (?:il|ils)(?= )','Élision obligatoire','s’il, s’ils'],
 ['(?:ont|on) étaient','Conjugaison','étaient / ont été'],['tu est|(?:il|elle|on) es(?= )','Conjugaison','tu es / il est'],['on ont','Conjugaison','on a'],
 ['ont (?:dirait|peut|pourrait|doit|devrait|sait|verra|va|fait|dit|est|se|ne)(?= )','« on » (pronom), pas « ont »','on dirait, on peut…'],
 ['c'+AP+'est (?:levée?|assise?|endormie?|retournée?|approchée?|éloignée?|souvenue?|réveillée?|blessée?|évanouie?|enfuie?)(?![\\p{L}-])','« s’est » (verbe pronominal)','il s’est levé, elle s’est assise'],
 ['s'+AP+'est (?:un|une|vrai|toi|moi|ça)(?![\\p{L}-])','« c’est » (présentatif)','c’est un…, c’est vrai'],
 ['ce (?:lève|leva|levait|rendit|rendait|demanda|demandait|souvint|souvenait|tourna|tournait|trouva|trouvait|passa|passait|passe|sentit|sentait|mit|mettait|dit|disait|rapprocha|rapprochait|retourna|retournait)(?![\\p{L}-])','« se » (pronom réfléchi)','il se leva, ça se passait'],
 ['sensée?s? (?:être|faire|venir|aller|avoir|savoir|rester|partir)','« censé » (= supposé)','censé être'],
 ['près (?:à|a) (?:partir|tout|faire|craquer|l'+AP+'emploi)','« prêt à »','prêt à partir'],
 ['peut être que','« peut-être que »','peut-être que (avec trait d’union)'],
].map(([r,m,s])=>[W(r),m,s]);
const NOT_INF=new Set('hier premier dernier cher fier léger entier amer hiver mer fer enfer super ver laser poster quartier papier dossier métier atelier chantier sentier panier collier escalier clocher boucher rocher cahier danger verger foyer loyer boulanger étranger berger plancher déjeuner dîner goûter souper coucher lever baiser cocher grenier routier pompier policier écolier officier guerrier chevalier cavalier sorcier fermier jardinier ouvrier cuisinier conseiller gaucher droitier bouclier tablier soulier palier pilier gibier fumier évier levier noyer cocotier pommier poirier cerisier rosier olivier laurier sapin hôtelier banquier boucher épicier joaillier'.split(' '));
const INF_AFTER_AVOIR=W('(?:ai|as|a|avons|avez|ont|avait|avais|avaient|aurait|aurais|aurai|aura|eut)\\s+(?:(?:\\p{L}+ment|bien|mal|déjà|trop|beaucoup|tout|vite|enfin|encore|toujours|jamais|pas|plus|rien)\\s+)?(\\p{L}{3,}er)');
const PP_AFTER_MODAL=W('(?:vais|vas|va|allons|allez|vont|allait|allais|allaient|faut|fallait|doit|dois|devait|devais|doivent|peux|peut|pouvait|pouvais|peuvent|veux|veut|voulait|voulais|veulent|sait|sais|savait|ose|osait|préfère|préférait|aime|aimait|adore|adorait|déteste|détestait|faire|laisser)\\s+(?:(?:me|te|se|le|la|les|lui|leur|nous|vous|en|y|pas|plus|jamais|rien|bien|mieux|encore|vite|tout)\\s+)?(\\p{L}{3,}(?:é|és|ée|ées))');
const PP_OK=new Set('été café thé bébé clé côté société liberté vérité beauté santé fierté bonté qualité quantité réalité moitié pitié amitié année idée armée entrée journée soirée matinée arrivée allée épée fée poupée fumée vallée marée musée lycée trophée pensée durée rangée gorgée cheminée chaussée'.split(' '));
const ADV=W('\\p{L}{3,}ment');
const ADV_NOUN=new Set('moment moments sentiment sentiments mouvement mouvements comportement traitement entraînement entrainement entraînements bâtiment bâtiments document documents événement évènement événements jugement logement élément éléments instrument argument arguments aliment aliments ciment serment tourment régiment segment paiement changement changements enseignement établissement appartement appartements vêtement vêtements gouvernement département roulement commencement achèvement emplacement équipement classement championnat amendement rassemblement encouragement encouragements engagement engagements échauffement placement dépassement échange regroupement étirement étirements claquement grognement gémissement gémissements frémissement battement battements froissement grincement craquement hurlement hurlements chuchotement chuchotements murmure ronronnement tremblement tremblements soulagement étonnement émerveillement agacement isolement ralentissement accompagnement aboutissement ment comment ciment parlement firmament testament tempérament stationnement rangement déménagement remerciement remerciements consentement compliment compliments supplément tournement agrément ornement fragment fragments pigment filament médicament médicaments lavement allaitement éclatement acharnement dénouement abonnement département gisement glissement hochement haussement froncement pincement serrement sifflement rugissement grondement vrombissement chargement lancement blocage'.split(' '));
/* adverbes de mise en relief, de liaison ou de commentaire : aucun verbe ne peut les remplacer, jamais signalés */
const RELIEF=new Set('seulement uniquement justement notamment évidemment vraiment également finalement heureusement malheureusement apparemment probablement certainement forcément nécessairement éventuellement effectivement principalement essentiellement spécialement particulièrement autrement précisément exactement visiblement manifestement décidément assurément sûrement véritablement réellement actuellement récemment dernièrement prochainement premièrement deuxièmement troisièmement théoriquement pratiquement quasiment généralement habituellement fréquemment rarement ordinairement initialement ultérieurement préalablement simultanément respectivement inversement contrairement conformément relativement comparativement accessoirement subsidiairement possiblement vraisemblablement incontestablement indéniablement incidemment curieusement étrangement bizarrement paradoxalement logiquement idéalement tellement exclusivement non-seulement indubitablement infailliblement personnellement officiellement'.split(' '));
/* ceux-là portent tantôt sur un groupe (« tout simplement », « simplement un regard »), tantôt sur le verbe (« elle vivait simplement ») */
const MIXTES=new Set('simplement naturellement clairement franchement absolument totalement complètement entièrement parfaitement purement strictement directement immédiatement largement extrêmement infiniment terriblement incroyablement follement légèrement suffisamment légalement moralement physiquement mentalement'.split(' '));
const GROUPE=/^\s+(?:à|au|aux|de|du|des|d['’]|en|dans|sur|sous|par|pour|parce|avec|sans|chez|vers|contre|un|une|le|la|les|l['’]|ce|cet|cette|ces|son|sa|ses|mon|ma|mes|que|qu['’]|quand|comme|pas|impossible|incapable|\p{L}+(?:eux|euse|able|ible|ique|if|ive|é|ée|és|ées|ant|ante|i|ie|ies|u|ue|us|ues|ert|erte|euf|eufs|euve|euves))(?![\p{L}])/iu;
const DET=new Set('le un ce cet son mon ton du au notre votre leur chaque tel quel premier dernier autre même seul nouveau grand petit bon mauvais long dernier ce cet aucun'.split(' '));
const SPEECH='dit|dis|disait|demanda|demandait|répondit|répondait|murmura|murmurait|chuchota|chuchotait|souffla|soufflait|lança|lançait|s'+AP+'exclama|rétorqua|ajouta|ajoutait|cria|criait|hurla|grogna|grommela|soupira|répliqua|marmonna|protesta|articula|ricana|insista|avoua|confia|reprit|expliqua|affirma|déclara|objecta|bégaya|balbutia|gémit|ironisa|plaisanta|railla|s'+AP+'écria|annonça|conclut|coupa|interrompit|admit|concéda|nota|observa|précisa|rappela|suggéra|supplia|ordonna|tonna|rugit|siffla|glissa|risqua|tenta|lâcha|fit|commença|continua|poursuivit';
const SPEECH_RE=W(SPEECH);
const TAGADV=W(`(?:${SPEECH})(?:-t)?-(?:il|elle|ils|elles|je|on)\\s+\\p{L}+ment|(?:${SPEECH})\\s+(?:\\p{Lu}\\p{L}+|il|elle)\\s+\\p{L}+ment`);
const BE='est|sont|était|étaient|fut|furent|sera|seront|serait|seraient|été|être|soit|soient|suis|sommes|êtes|étais|étant';
const PASS=W(`(?:${BE})\\s+(?:\\p{L}+ment\\s+|très\\s+|vite\\s+|déjà\\s+|bien\\s+|tout\\s+)?\\p{L}+(?:é|ée|és|ées|i|ie|is|ies|u|ue|us|ues|it|ite|its|ites|ert|erte|erts|ertes|int|inte)\\s+(?:\\p{L}+\\s+){0,3}?par`);
const SUBO=W(`qui|que|qu|dont|où|lorsque|lorsqu|puisque|puisqu|parce que|parce qu|quand|tandis que|alors que|si bien que|bien que|afin que|pour que|sans que`);
const ADJ=new Set(`beau belle beaux belles grand grande grands grandes petit petite petits petites jeune jeunes vieux vieille vieilles nouveau nouvelle nouveaux nouvelles bon bonne bons bonnes mauvais mauvaise long longue longs longues court courte courts courtes haut haute hauts hautes bas basse lourd lourde léger légère doux douce durs dur dure chaud chaude chauds froid froide froids froides sombre sombres clair claire clairs claires noir noire noirs noires blanc blanche blancs blanches rouge rouges bleu bleue bleus bleues vert verte verts vertes jaune jaunes gris grise brun brune blond blonde roux rousse doré dorée rose roses violet violette orange immense immenses énorme énormes minuscule minuscules large larges étroit étroite épais épaisse fin fine fins fines mince minces rond ronde lisse rugueux rugueuse humide humides sec sèche brillant brillante calme calmes tranquille silencieux silencieuse bruyant bruyante rapide rapides lent lente vif vive triste tristes heureux heureuse joyeux joyeuse fatigué fatiguée tendre tendres fragile fragiles fort forte forts fortes faible faibles timide timides fier fière étrange étranges bizarre bizarres parfait parfaite magnifique magnifiques superbe splendide joli jolie jolis jolies mignon mignonne adorable charmant charmante séduisant séduisante sublime sublimes intense intenses profond profonde profonds profondes vide vides plein pleine lumineux lumineuse obscur obscure glacé glacée brûlant brûlante tiède tièdes pâle pâles vibrant vibrante délicat délicate rauque grave aigu aiguë sourd sourde moite moites musclé musclée athlétique svelte élancé élancée sauvage doux discret discrète nerveux nerveuse anxieux anxieuse furieux furieuse jaloux jalouse amoureux amoureuse incroyable incroyables merveilleux merveilleuse terrible terribles horrible horribles affreux affreuse sublime désert déserte vaste vastes`.split(/\s+/));
const ADJ_SUF=/(?:eux|euse|euses|ique|iques|able|ables|ible|ibles|if|ive|ifs|ives|elle|elles)$/;
const SENSES={
 vue:'voir vis vit voy regard aperç contempl observ fix scrut couleur lumi lueur reflet brill éclat étincel scintill ombre sombre obscur clair pâle rouge bleu vert jaune noir blanc doré gris rose violet silhouette visage yeux regard éclair aveugl flou',
 ouie:'entend écout bruit son sonor voix murmur chuchot cri hurl siffl sifflet résonn écho silence silenci claqu crépit grinç grinc crissem crisser rumeur tintem vacarm fracas grond bourdonn musique chant rire rires applaud gronde tambour battement souffl',
 toucher:'touch caress effleur frôl peau chaud chaleur froid frais tiède glacé brûl doux douce rugueu lisse moite sueur humide frisson pression serr étreint main paume doigt contact picot piqu chatouill tremb rêche velout soyeu',
 odorat:'odeur parfum sent effluve arôme arom fragrance puant puer renifl humer hum bouquet relent remugle musc vanill fumée',
 gout:'goût goût saveur savour sucr salé amer acide aigre âcre langue goûter déguster mâch croqu boire bu gorgée café chocolat menthe'
};
const SENSE_LIST=Object.fromEntries(Object.entries(SENSES).map(([k,v])=>[k,v.split(/\s+/)]));
function senseOf(lw){for(const k in SENSE_LIST){for(const p of SENSE_LIST[k]){if(lw.startsWith(p))return k}}return null}

/* ---- typographie française ---- */
const TYPO=[
 {re:/"/g,msg:'Guillemets droits',cor:(c,t,i)=>(t.slice(0,i).split('\"').length%2?'«\u00a0':'\u00a0»'),sug:'Utilise les guillemets français « … »'},
 {re:/(?<=[\p{L}])'(?=[\p{L}])/gu,msg:'Apostrophe droite',cor:()=>'’',sug:'Apostrophe typographique ’',minor:true},
 {re:/<<\s*|\s*>>/g,msg:'Guillemets en chevrons doublés',cor:c=>c[0]==='<'?'«\u00a0':'\u00a0»',sug:'Utilise les guillemets français « … »'},
 {re:/\.\.\.+/g,msg:'Points de suspension en trois points',cor:()=>'…',sug:'Un seul caractère : …'},
 {re:/ {2,}/g,msg:'Espaces multiples',cor:()=>' ',sug:'Une seule espace'},
 {re:/(?<=[\p{L}\p{N}»)])(?=[;!?])/gu,msg:'Espace manquante avant ; ! ?',cor:c=>'\u202f'+c,sug:'Espace fine insécable avant ; ! ?'},
 {re:/(?<=[\p{L}\p{N}»)])(?=:(?!\/\/))/gu,msg:'Espace manquante avant :',cor:c=>'\u00a0'+c,sug:'Espace insécable avant les deux-points'},
 {re:/«(?=[\p{L}\p{N}])|(?<=[\p{L}\p{N}.!?…,])»/gu,msg:'Espace manquante dans les guillemets',cor:c=>c==='«'?'«\u00a0':'\u00a0»',sug:'« texte » avec espaces insécables'},
 {re:/ (?=[;!?:»])|(?<=«) /g,msg:'Espace ordinaire (sécable)',cor:(c,t,i)=>/[;!?]/.test(t[i+1])?'\u202f':'\u00a0',sug:'Insécable : évite un retour à la ligne avant la ponctuation',minor:true},
 {re:/ +(?=[,.])(?!\.\.)/g,msg:'Espace avant une virgule ou un point',cor:()=>'',sug:'Supprime l’espace'},
 {re:/(?<=[,;])(?=[\p{L}])/gu,msg:'Espace manquante après la ponctuation',cor:c=>' '+c,sug:'Ajoute une espace'},
 {re:/(?<=[\p{Ll}][.!?…])(?=\p{Lu})/gu,msg:'Espace manquante après la fin de phrase',cor:c=>' '+c,sug:'Ajoute une espace'},
 {re:/^\s*[-–](?=\s)/g,msg:'Tiret de dialogue',cor:c=>c.replace(/[-–]/,'—'),sug:'Tiret cadratin — (ou demi-cadratin –)',minor:true},
 {re:W('c(?:oe)ur|s(?:oe)ur|s(?:oe)urs|oeil|oeuvre|v(?:oe)u|v(?:oe)ux|n(?:oe)ud|oeuf|oeufs|b(?:oe)uf|man(?:oe)uvre|c(?:oe)urs|ecoeur\\p{L}*'),msg:'Ligature œ manquante',cor:c=>c.replace(/oe/,'œ').replace(/O[Ee]/,'Œ'),sug:'œ (cœur, sœur, œil…)'},
 {re:W('A(?= \\p{Ll})|Etait|Etaient|Etre|Etudiant\\p{L}*|Equipe\\p{L}*|Egalement|Evidemment|Ecole\\p{L}*|Etage|Etat|Etrange\\p{L}*|Epaule\\p{L}*|Eclat\\p{L}*|Ecran|Eté|Elèves?|Etonn\\p{L}*|Enorme\\p{L}*|Epuis\\p{L}*','gu'),msg:'Majuscule non accentuée',cor:c=>(c[0]==='A'?'À':'É')+c.slice(1),sug:'Les majuscules s’accentuent : À, É…'},
 {re:W('(\\p{L}+)\\s+\\1','giu'),msg:'Mot répété deux fois de suite',cor:c=>c.match(/^\S+/)[0],sug:'Supprime l’un des deux',dbl:true},
 {re:/(?<=(?<!etc|cf|p|\.\.)\.\s)\p{Ll}/gu,msg:'Minuscule après un point',cor:c=>c.toUpperCase(),sug:'Majuscule attendue'},
];
function fixTypoText(t,atParaStart){
  let s=t;
  s=s.replace(/\.\.\.+/g,'…').replace(/(?<=[\p{L}])'(?=[\p{L}])/gu,'’');
  s=s.replace(W('c(oe)ur|s(oe)ur|s(oe)urs|(oe)il|(oe)uvre|v(oe)u|v(oe)ux|n(oe)ud|(oe)uf|(oe)ufs|b(oe)uf|man(oe)uvre|c(oe)urs','giu'),m=>m.replace(/oe/,'œ').replace(/OE|Oe/,'Œ'));
  s=s.replace(W('Etait|Etaient|Etre|Egalement|Evidemment|Etage|Etat|Eté|Ecran','gu'),m=>'É'+m.slice(1));
  s=s.replace(W('(Etudiant|Equipe|Ecole|Etrange|Epaule|Eclat|Etonn|Enorme|Epuis|Elève)\\p{L}*','gu'),m=>'É'+m.slice(1));
  s=s.replace(/(^|[.!?…]\s+|—\s|–\s|«\s?)A(?= \p{Ll})/gu,'$1À');
  // guillemets droits → français (alternance)
  s=s.replace(/<<\s*/g,'« ').replace(/\s*>>/g,' »');
  let open=true;s=s.replace(/"/g,()=>{const r=open?'« ':' »';open=!open;return r});
  s=s.replace(/«\s*/g,'« ').replace(/\s*»/g,' »');
  s=s.replace(/[   ]*([;!?])/g,' $1').replace(/(?<=[\p{L}\p{N}»)])[  ]*:(?!\/\/)/gu,' :');
  s=s.replace(/ ([!?]) ([!?])/g,' $1$2');
  s=s.replace(/ {2,}/g,' ').replace(/(?<=\p{Ll}[.!?…])(?=\p{Lu})/gu,' ').replace(/ +(?=[,.])(?!\.\.)/g,'').replace(/(?<=[,;])(?=\p{L})/gu,' ');
  if(atParaStart)s=s.replace(/^(\s*)[-–](?=\s)/,'$1—');
  return s;
}

/* ---- analyse d'un ensemble de paragraphes ----
   units : [{id, paras:[str]}]  → issues : {u,p,s,e,t,msg,sug} */
function analyze(units,opt={}){
  const names=(opt.names||[]);const ignore=new Set((opt.ignore||'').toLowerCase().split(/[\s,;]+/).filter(Boolean));
  const nameSet=new Set();names.forEach(n=>n.forms.forEach(f=>nameSet.add(f.toLowerCase())));
  const win=opt.window||60;
  const R={words:0,chars:0,sent:[],paras:0,issues:[],top:new Map(),startTop:new Map(),dlgWords:0,speech:new Map(),senses:{vue:0,ouie:0,toucher:0,odorat:0,gout:0},syl:0,adj:0,content:0,names:{},caps:new Map(),cats:{}};
  const I=(u,p,s,e,t,msg,sug,extra)=>{R.issues.push(Object.assign({u,p,s,e,t,msg,sug},extra||{}));if(t==='rep')return;const kk=extra&&extra.minor?t+'Minor':t;R.cats[kk]=(R.cats[kk]||0)+1};
  const seq=[];// tous les tokens de contenu, pour répétitions
  let gpos=0;const lastSeen=new Map();const repGroups=new Map();
  const allLw=[];const ttrSeq=[];
  names.forEach(n=>R.names[n.id]=0);
  /* noms propres : fiches du livre, ou mot à majuscule ailleurs qu'en début de phrase ; ils ne comptent jamais comme des répétitions */
  const debutPh=(t,s)=>s===0||/(?:^|[.!?…—–«"]|[.!?…][»"”)]*)\s*$/.test(t.slice(Math.max(0,s-5),s));const propres=new Set(nameSet);
  units.forEach(U=>U.paras.forEach(t=>{const re=/(?<![\p{L}\p{N}-])\p{Lu}\p{L}+(?:-[\p{L}\p{N}]+)*/gu;let m;while((m=re.exec(t)))if(!debutPh(t,m.index))propres.add(m[0].toLowerCase())}));
  const propre=(t,k)=>/^\p{Lu}/u.test(k.w)&&(propres.has(k.lw)||!debutPh(t,k.s));
  units.forEach(U=>{let qo=[];U.paras.forEach((t,p)=>{
    for(let k=0;k<t.length;k++){if(t[k]==='«')qo.push([p,k]);else if(t[k]==='»'){if(qo.length)qo.pop();else I(U.id,p,k,k+1,'typo','Guillemet fermant sans ouvrant','Vérifie le début de la réplique')}}
    R.paras++;R.chars+=t.length;
    const toks=tokens(t);const isDlg=/^\s*[—–\-«"]/.test(t);
    // mots (compte français standard)
    const nw=wc(t);R.words+=nw;if(isDlg)R.dlgWords+=nw;
    // phrases
    const ss=sentences(t);
    ss.forEach(x=>{const st=t.slice(x.s,x.e);const n=wc(st);R.sent.push({u:U.id,p,s:x.s,e:x.e,w:n});
      if(n>=50)I(U.id,p,x.s,x.e,'long','Phrase très longue ('+n+' mots)','Coupe-la ou vérifie qu’elle reste lisible à voix haute');
      else if(n>=35)I(U.id,p,x.s,x.e,'long','Phrase longue ('+n+' mots)','Vérifie le souffle : une coupure aiderait-elle ?');
      const sub=(st.match(SUBO)||[]).length;if(sub>=4)I(U.id,p,x.s,x.e,'long','Cascade de subordonnées ('+sub+')','Allège en scindant la phrase');
      const fw=(st.match(/[\p{L}]+/u)||[''])[0];if(fw&&!/^[—–\-«"]/.test(st.trim()))R.startTop.set(fw.toLowerCase(),(R.startTop.get(fw.toLowerCase())||0)+1);
    });
    // débuts identiques successifs + rythme monotone
    for(let i=2;i<ss.length;i++){const f=j=>(t.slice(ss[j].s,ss[j].e).match(/[\p{L}]+/u)||[''])[0].toLowerCase();const a=f(i),b=f(i-1),c=f(i-2);if(a&&a===b&&b===c){const m=t.slice(ss[i].s).match(/[\p{L}]+/u);I(U.id,p,ss[i].s+m.index,ss[i].s+m.index+m[0].length,'start','Trois phrases de suite commencent par « '+m[0]+' »','Varie les attaques de phrase')}}
    // tokens
    toks.forEach((k,i)=>{
      allLw.push(k.lw);R.syl+=syl(k.w);
      const sn=senseOf(k.lw);if(sn)R.senses[sn]++;
      if(ADJ.has(k.lw)||(k.lw.length>5&&ADJ_SUF.test(k.lw)))R.adj++;
      // noms propres candidats (majuscule hors début de phrase)
      if(/^\p{Lu}\p{Ll}+/u.test(k.w)&&k.s>0&&!/[.!?…—–«"]\s*$/.test(t.slice(Math.max(0,k.s-3),k.s))&&!STOP.has(k.lw)&&!nameSet.has(k.lw))R.caps.set(k.w,(R.caps.get(k.w)||0)+1);
      if(nameSet.has(k.lw)){names.forEach(n=>{if(n.forms.some(f=>f.toLowerCase()===k.lw))R.names[n.id]++})}
      const content=!STOP.has(k.lw)&&k.lw.length>2&&!/^\d+$/.test(k.lw)&&!ignore.has(k.lw)&&!/-(?:il|elle|ils|elles|je|tu|on|nous|vous|moi|toi|lui|leur|là|ci|même|mêmes)$/.test(k.lw);
      if(content){R.content++;ttrSeq.push(stem(k.lw));if(!nameSet.has(k.lw))R.top.set(k.lw,(R.top.get(k.lw)||0)+1)}
      const double=i>0&&toks[i-1].lw===k.lw&&/^\s+$/.test(t.slice(toks[i-1].e,k.s));
      if(content&&!double&&!propre(t,k)){
        const st=stem(k.lw);const prev=lastSeen.get(st);const pos=gpos+i;
                const anaph=prev&&prev.u===U.id&&prev.p===p&&/^\s*$/.test(t.slice(0,prev.s).replace(/.*[.!?…—–«]\s*/s,''))&&/[.!?…,;]\s*$/.test(t.slice(Math.max(0,k.s-4),k.s));
        if(prev&&pos-prev.pos<win&&prev.u===U.id&&!anaph){
          const d=pos-prev.pos;
          let g=repGroups.get(prev.key);if(!g){g={w:k.lw,items:[prev],min:d,key:prev.key};repGroups.set(prev.key,g)}
          g.items.push({u:U.id,p,s:k.s,e:k.e,pos});g.min=Math.min(g.min,d);
          lastSeen.set(st,{u:U.id,p,s:k.s,e:k.e,pos,key:prev.key});
        }else lastSeen.set(st,{u:U.id,p,s:k.s,e:k.e,pos,key:st+'@'+pos});
      }
      // adverbes en -ment
      if(/ment$/.test(k.lw)&&k.lw.length>6&&!ADV_NOUN.has(k.lw)&&!/(?:issement|ressement|ressentiment)$/.test(k.lw)&&!RELIEF.has(k.lw)&&!(MIXTES.has(k.lw)&&(/^(?:tout|pas|non|plus|est|était|sont|étaient|fut|soit|être|c'est|si|bien)$/.test(i>0?toks[i-1].lw:'')||GROUPE.test(t.slice(k.e))))){
        const prevW=i>0?toks[i-1].lw:'';
        if(!DET.has(prevW)&&!/^(?:les|des|ces|ses|mes|tes|nos|vos|leurs|aux|du|au|un|le|ce|son|mon|l|d|cet|chaque)$/.test(prevW)){const lead=/(^|[.!?…]\s+|—\s*)$/.test(t.slice(0,k.s))&&/^\s*,/.test(t.slice(k.e));I(U.id,p,k.s,k.e,'adv',lead?'Adverbe de liaison en début de phrase':'Adverbe en -ment',lead?'Acceptable avec modération : vérifie qu’il n’y en a pas trop':'Un verbe plus précis peut le remplacer',lead?{minor:true}:null)}
      }
    });
    gpos+=toks.length+4;// séparateur souple entre paragraphes
    // regex : mots faibles, clichés, pléonasmes, filtres, émotions, passif, incises
    const scan=(re,cb)=>{re.lastIndex=0;let m;while((m=re.exec(t))){cb(m);if(m[0].length===0)re.lastIndex++}};
    WEAK.forEach(([re,msg,sug])=>scan(re,m=>I(U.id,p,m.index,m.index+m[0].length,'weak',msg,sug)));
    const vuCli=[],libre=m=>{const a=m.index,b=a+m[0].length;if(vuCli.some(([x,y])=>x<b&&a<y))return false;vuCli.push([a,b]);return true};
    CLICHES.forEach(([re,l])=>scan(re,m=>libre(m)&&I(U.id,p,m.index,m.index+m[0].length,'cli','Cliché : '+l,'Trouve une image qui n’appartient qu’à ton histoire')));
    PLEO.forEach(([re,s])=>scan(re,m=>libre(m)&&I(U.id,p,m.index,m.index+m[0].length,'cli','Pléonasme ou tournure fautive','→ '+s)));
    scan(FILT,m=>I(U.id,p,m.index,m.index+m[0].length,'filt','Verbe filtre','Montre directement ce qui est perçu, sans passer par « elle vit / sentit… »'));
    TELL.forEach(([re,msg,sug])=>scan(re,m=>I(U.id,p,m.index,m.index+m[0].length,'filt',msg,sug)));
    scan(PASS,m=>I(U.id,p,m.index,m.index+m[0].length,'pass','Voix passive','Mets l’agent en sujet pour dynamiser'));
    ERRS.forEach(([re,msg,sug])=>scan(re,m=>I(U.id,p,m.index,m.index+m[0].length,'err','Faute probable : '+msg,'→ '+sug,msg==='Orthographe'&&!/[,/(]/.test(sug)?{fix:[sug]}:null)));
    scan(INF_AFTER_AVOIR,m=>{const w=m[1].toLowerCase();if(NOT_INF.has(w)||/^(?:premi|derni)/.test(w))return;const st=m.index+m[0].length-m[1].length;I(U.id,p,st,st+m[1].length,'err','Faute probable : infinitif après « avoir »','Participe passé attendu : '+m[1].replace(/er$/,'é'),{fix:[m[1].replace(/er$/,'é')]})});
    scan(PP_AFTER_MODAL,m=>{const w=m[1].toLowerCase();if(PP_OK.has(w)||/(?:té|ée|ées)$/.test(w)&&!/^(?:mang|jou|parl|regard|aim|cherch|donn|trouv|pens|écout|tomb|rest|entr|arriv|pass|rentr|chant|dans|march|travaill|étudi|appel|achet|essay|pay|envoy|nettoy|lav|habill|prépar|rencontr|termin|commenc)/.test(w))return;const st=m.index+m[0].length-m[1].length;I(U.id,p,st,st+m[1].length,'err','Faute probable : participe après un verbe conjugué','Infinitif attendu : '+m[1].replace(/(?:é|és|ée|ées)$/,'er'))});
    scan(TAGADV,m=>I(U.id,p,m.index,m.index+m[0].length,'adv','Incise + adverbe','Le dialogue lui-même devrait porter le ton'));
    if(isDlg||/[«»]/.test(t)){scan(SPEECH_RE,m=>{const v=m[0].toLowerCase().replace('’',"'");R.speech.set(v,(R.speech.get(v)||0)+1)})}
    // typographie
    TYPO.forEach(T=>{T.re.lastIndex=0;let m;while((m=T.re.exec(t))){if(T.dbl&&/^(?:nous|vous|que|qu|ne)$/i.test(m[1])){}else I(U.id,p,m.index,m.index+Math.max(1,m[0].length),'typo',T.msg,T.sug,{minor:!!T.minor,fix:[T.cor(t.slice(m.index,m.index+Math.max(1,m[0].length)),t,m.index)]});if(m[0].length===0)T.re.lastIndex++}});
    // adjectifs en cascade
    for(let i=0;i+2<toks.length;i++){const isA=k=>ADJ.has(k.lw)||(k.lw.length>5&&ADJ_SUF.test(k.lw));const win5=toks.slice(i,i+5).filter(isA);if(win5.length>=3&&isA(toks[i])){const end=toks.slice(i,i+5).filter(isA).pop();I(U.id,p,toks[i].s,end.e,'adj','Adjectifs accumulés','Garde le plus juste ; un seul détail fort vaut trois adjectifs');i+=4}}
  });if(qo.length>0){const[p,k]=qo[qo.length-1];if(qo.length>1||!U.paras.slice(p+1).length)I(U.id,p,k,k+1,'typo','Guillemet ouvrant jamais refermé','Ajoute « » en fin de réplique')}});
  // répétitions
  R.rep=[];R.cats.rep=repGroups.size;repGroups.forEach(g=>{R.rep.push({key:g.key,w:g.w,n:g.items.length,min:g.min,items:g.items});g.items.forEach(it=>I(it.u,it.p,it.s,it.e,'rep','Répétition : « '+g.w+' » ('+g.items.length+'× en peu de mots)','Synonyme, pronom, ou reformulation',{grp:g.key}))});
  R.rep.sort((a,b)=>b.n-a.n||a.min-b.min);
  // expressions répétées (n-grammes)
  R.ngrams=ngrams(units,opt.minNg||(units.length>3?3:2));
  // indices globaux
  const S=R.sent.length||1;R.avgSent=R.words/S;
  const vs=R.sent.map(s=>s.w);const mean=R.avgSent;R.sdSent=Math.sqrt(vs.reduce((a,v)=>a+(v-mean)**2,0)/S);
  R.flesch=R.words?Math.round(207-1.015*(R.words/S)-73.6*(R.syl/Math.max(1,allLw.length))):0;
  R.mattr=mattr(ttrSeq,100);R.hapax=hapax(ttrSeq);
  R.dlgRatio=R.words?R.dlgWords/R.words:0;R.adjDensity=R.words?R.adj/R.words*100:0;
  R.topWords=[...R.top].sort((a,b)=>b[1]-a[1]).slice(0,40);
  R.startTop=[...R.startTop].sort((a,b)=>b[1]-a[1]).slice(0,12);
  R.speech=[...R.speech].sort((a,b)=>b[1]-a[1]);
  R.candidates=[...R.caps].filter(([w,n])=>n>=3&&w.length>2).sort((a,b)=>b[1]-a[1]).slice(0,15);
  // monotonie du rythme
  for(let i=3;i<R.sent.length;i++){const a=R.sent.slice(i-3,i+1);if(a.every(x=>x.u===a[0].u&&x.p===a[0].p)&&Math.max(...a.map(x=>x.w))-Math.min(...a.map(x=>x.w))<=2&&a[0].w>6){I(a[0].u,a[0].p,a[0].s,a[3].e,'long','Rythme monotone (4 phrases de longueur égale)','Alterne phrases courtes et longues pour la musicalité');i+=3}}
  R.score=scoreOf(R);
  return R;
}
function mattr(seq,w){if(seq.length<w)return seq.length?new Set(seq).size/seq.length:0;let sum=0,n=0;const cnt=new Map();let uniq=0;for(let i=0;i<seq.length;i++){const a=seq[i];cnt.set(a,(cnt.get(a)||0)+1);if(cnt.get(a)===1)uniq++;if(i>=w){const b=seq[i-w];cnt.set(b,cnt.get(b)-1);if(cnt.get(b)===0)uniq--}if(i>=w-1){sum+=uniq/w;n++}}return sum/n}
function hapax(seq){const m=new Map();seq.forEach(s=>m.set(s,(m.get(s)||0)+1));let h=0;m.forEach(v=>{if(v===1)h++});return seq.length?h/m.size:0}
function ngrams(units,minCount){
  const occ=new Map();
  units.forEach(U=>U.paras.forEach((t,p)=>{const tk=tokens(t);for(let n=6;n>=3;n--){for(let i=0;i+n<=tk.length;i++){const sl=tk.slice(i,i+n);const content=sl.filter(k=>!STOP.has(k.lw)&&k.lw.length>2).length;if(content<2)continue;const key=sl.map(k=>k.lw).join(' ');let a=occ.get(key);if(!a){a={k:key,n,it:[]};occ.set(key,a)}a.it.push({u:U.id,p,s:sl[0].s,e:sl[n-1].e})}}}));
  let res=[...occ.values()].filter(a=>a.it.length>=minCount);
  res.sort((a,b)=>b.n-a.n||b.it.length-a.it.length);
  const kept=[];res.forEach(a=>{if(!kept.some(b=>b.k.includes(a.k)&&b.it.length>=a.it.length))kept.push(a)});
  return kept.sort((a,b)=>b.it.length*b.n-a.it.length*a.n).slice(0,60);
}
function scoreOf(R){
  const k=1000/Math.max(R.words,1),c=R.cats;
  const parts={
    rep:100-clamp(((c.rep||0)*k-8)*3,0,100),
    adv:100-clamp(((c.adv||0)*k-4)*8,0,100),
    weak:100-clamp(((c.weak||0)*k-6)*5,0,100),
    cli:100-clamp(((c.cli||0)*k)*25,0,100),
    filt:100-clamp(((c.filt||0)*k-2)*10,0,100),
    long:100-clamp(((c.long||0)/Math.max(R.sent.length,1)*100-4)*5,0,100),
    typo:100-clamp(((c.typo||0)*k-2)*4,0,100),
    err:100-clamp((c.err||0)*k*30,0,100),
  };
  const v=Object.values(parts);return{total:Math.round(v.reduce((a,b)=>a+b,0)/v.length),parts};
}
const READ=f=>f>=80?'Très facile':f>=70?'Facile':f>=60?'Assez facile':f>=50?'Standard':f>=40?'Assez difficile':f>=30?'Difficile':'Très difficile';
return{analyze,fixTypoText,tokens,sentences,stem,STOP,READ,syl};
})();
const TYPES={spell:{l:'Orthographe',c:'var(--b-ortho-t)',b:'ortho',hl:'hl-spell'},gram:{l:'Grammaire et accords',c:'var(--b-ortho-t)',b:'ortho',hl:'hl-gram'},err:{l:'Fautes probables',c:'var(--b-ortho-t)',b:'ortho',hl:'hl-err'},rep:{l:'Répétitions',c:'var(--b-repet-t)',b:'repet',hl:'hl-rep'},long:{l:'Phrases & rythme',c:'var(--b-rythme-t)',b:'rythme',hl:'hl-long'},adv:{l:'Adverbes',c:'var(--b-style-t)',b:'style',hl:'hl-adv'},weak:{l:'Mots faibles',c:'var(--b-vocab-t)',b:'vocab',hl:'hl-weak'},cli:{l:'Clichés & pléonasmes',c:'var(--b-style-t)',b:'style',hl:'hl-cli'},filt:{l:'Filtres & émotions dites',c:'var(--b-style-t)',b:'style',hl:'hl-filt'},pass:{l:'Voix passive',c:'var(--b-style-t)',b:'style',hl:'hl-pass'},start:{l:'Débuts répétés',c:'var(--b-repet-t)',b:'repet',hl:'hl-start'},adj:{l:'Adjectifs accumulés',c:'var(--b-style-t)',b:'style',hl:'hl-adj'},typo:{l:'Typographie',c:'var(--b-typo-t)',b:'typo',hl:'hl-typo'},doute:{l:'À vérifier',c:'var(--b-verif-t)',b:'verif',hl:'hl-doute'}};
