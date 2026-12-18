/* ================== GLOSSAIRE & INFOBULLES ================== */
const GLOSS={
 pdv:['Point de vue (PDV)','Le personnage à travers les yeux duquel la scène est racontée. Dans un roman à plusieurs points de vue, on alterne souvent d’une scène ou d’un chapitre à l’autre.'],
 scene:['Scène','Unité de base du récit : une action continue, dans un lieu et un moment donnés. Un chapitre contient une ou plusieurs scènes.'],
 statut:['Statut','Où en est la scène : Idée (juste notée), Brouillon (en cours d’écriture), En révision (écrite, à retravailler), Terminé.'],
 gcd:['Objectif · Obstacle · Issue','Méthode « Scene & Sequel » de Dwight Swain : dans chaque scène, le personnage veut quelque chose (objectif), rencontre une résistance (obstacle) et en ressort changé (issue : souvent « non » ou « oui, mais… »). Une scène sans ces trois éléments est souvent une scène qui piétine.'],
 tension:['Courbe de tension','Note de 0 à 10 que tu donnes à chaque scène. Mises bout à bout, ces notes dessinent la courbe émotionnelle du livre : on veut des montées, des respirations, et un sommet vers la fin.'],
 structure:['Structure narrative','Le squelette de l’histoire : les grandes étapes par lesquelles passe l’intrigue. Ce sont des repères, pas des règles.'],
 etape:['Étape de structure','Le moment de la structure narrative que cette scène accomplit (élément déclencheur, point médian, climax…). Le pourcentage indique où cette étape tombe habituellement dans le livre.'],
 pointmedian:['Point médian','Le milieu du livre : un renversement ou une révélation qui relance l’histoire et évite le « ventre mou ».'],
 climax:['Climax','Le sommet de tension du récit, la confrontation finale, généralement dans les 10 à 15 derniers pour cent.'],
 arc:['Arc du personnage','La transformation intérieure d’un personnage entre le début et la fin du livre.'],
 desir:['Désir','Ce que le personnage veut consciemment et poursuit pendant l’histoire.'],
 besoin:['Besoin','Ce dont il a vraiment besoin, souvent sans le savoir. L’écart entre désir et besoin crée l’arc.'],
 blessure:['Blessure','Un événement passé douloureux qui explique ses peurs et ses défenses.'],
 trope:['Trope','Un motif narratif reconnaissable que les lecteurs aiment retrouver (rivaux qui deviennent amants, l’élu·e, le huis clos…). Bien utilisé, ce n’est pas un cliché : c’est une promesse faite au lecteur.'],
 duo:['Deux personnages à suivre','Choisis deux personnages dont la relation porte l’histoire (un couple, un duo d’enquêteurs, des rivaux) : l’outil mesure combien de scènes ils partagent et les moments où ils sont séparés trop longtemps.'],
 logline:['Logline','Le livre résumé en une seule phrase : un personnage, ce qu’il veut, ce qui l’en empêche, et l’enjeu. Exemple : « Une passeuse rancunière doit faire équipe avec son pire rival pour gagner le seul tournoi qui peut sauver sa carrière. »'],
 pitch:['Pitch','Trois à cinq phrases qui donnent envie de lire le livre. Sert aux lettres d’accompagnement et aux présentations orales.'],
 quatrieme:['Quatrième de couverture','Le texte au dos du livre. Il accroche le lecteur sans révéler la fin. En général 800 à 1 500 signes.'],
 synopsis:['Synopsis','Le résumé complet de l’histoire, fin comprise, demandé par les maisons d’édition. Une à trois pages en général.'],
 beta:['Bêta-lecteur·rice','Une personne qui lit le manuscrit avant publication et donne son avis de lecteur : ce qui ennuie, ce qui touche, ce qui est confus.'],
 manuscrit:['Format manuscrit','La présentation attendue par les maisons d’édition françaises : A4, police classique en 12, interligne 1,5 ou double, marges larges, pages numérotées, page de garde avec coordonnées et nombre de signes.'],
 signes:['Signes','Le nombre de caractères, espaces comprises. C’est l’unité de mesure de l’édition française : un roman fait souvent entre 300 000 et 600 000 signes.'],
 epub:['EPUB','Le format standard des livres numériques, lu par les liseuses (Kobo, Kindle via « Send to Kindle », Apple Livres). Le texte s’adapte à la taille de l’écran.'],
 markdown:['Markdown','Un format texte léger où *astérisques* et # dièses indiquent la mise en forme. Lu par de nombreux outils (Obsidian, Notion, Wattpad…).'],
 docx:['Word (.docx)','Le format de Microsoft Word, ouvert aussi par Google Docs, LibreOffice et Pages.'],
 autoedition:['Autoédition','Publier soi-même son livre (Amazon KDP, Bookelis, Librinova…) sans passer par une maison d’édition.'],
 compteediteur:['Édition traditionnelle','La maison d’édition prend en charge les frais et rémunère l’auteur·e. À distinguer du « compte d’auteur », où l’auteur paie : à éviter.'],
 isbn:['ISBN','Le numéro d’identification unique d’un livre, obligatoire pour la vente. Fourni par l’éditeur, ou par l’AFNIL en autoédition.'],
 mattr:['Richesse lexicale (MATTR)','Moving-Average Type-Token Ratio : la part de mots différents dans chaque fenêtre de 100 mots, en moyenne. Contrairement au simple ratio, elle ne dépend pas de la longueur du texte. Au-delà de 70 %, le vocabulaire est riche.'],
 hapax:['Mots uniques','La part des familles de mots qui n’apparaissent qu’une seule fois. Plus elle est haute, plus le vocabulaire est varié.'],
 kandel:['Lisibilité (Kandel et Moles)','L’adaptation française de l’indice de Flesch : elle combine la longueur des phrases et celle des mots. 60 à 80 : facile à lire (la plupart des romans) ; sous 40 : exigeant.'],
 ecarttype:['Écart-type','Mesure de la variété des longueurs de phrases. Plus il est élevé, plus le rythme alterne entre phrases courtes et longues, ce qui rend la prose vivante.'],
 filtre:['Verbe filtre','« Elle vit que… », « il sentit… », « elle entendit… » : ces verbes placent un filtre entre le lecteur et l’action. « Elle entendit la porte claquer » devient « La porte claqua ». À garder quand la perception elle-même compte.'],
 emodite:['Émotion dite (« show, don’t tell »)','Nommer l’émotion (« elle était nerveuse ») au lieu de la montrer (« elle tritura la fermeture de son sac »). Montrer fait ressentir ; dire fait seulement savoir.'],
 passive:['Voix passive','« Le ballon fut lancé par Camille » au lieu de « Camille lança le ballon ». Utile pour mettre l’accent sur ce qui subit, mais souvent moins vive.'],
 incise:['Incise','La petite proposition qui indique qui parle : « dit-elle », « répondit-il ». « Dit » est le plus discret ; un adverbe derrière (« dit-il doucement ») est souvent superflu.'],
 adverbe:['Adverbes en -ment','Souvent signe d’un verbe trop faible : « marcher lentement » → « flâner ». Pas interdits, mais à doser : moins de 5 pour 1 000 mots est un bon repère.'],
 motfaible:['Mots faibles','Mots vagues ou atténuateurs (très, vraiment, juste, chose, sembler, commencer à…) qui diluent la phrase.'],
 cliche:['Cliché','Une image tellement utilisée qu’elle ne produit plus d’effet (« le cœur qui rate un battement »).'],
 pleonasme:['Pléonasme','Répéter la même idée deux fois : « monter en haut », « voire même ». Aussi : tournures fautives comme « se rappeler de quelque chose ».'],
 repetition:['Répétition rapprochée','Le même mot, ou un mot de la même famille (regarder / regarda), employé deux fois en peu de mots. Le seuil se règle dans les Réglages.'],
 ngram:['Expressions qui reviennent','Des suites de 3 à 6 mots identiques employées plusieurs fois : les tics d’écriture qu’on ne voit plus soi-même.'],
 anaphore:['Anaphore','Répétition volontaire en début de phrase (« Pourquoi ? Pourquoi maintenant ? »). L’outil ne la signale pas comme une faute.'],
 rythme:['Rythme monotone','Plusieurs phrases de suite de même longueur créent une musique plate. Alterner courtes et longues donne du relief.'],
 subordonnees:['Subordonnées en cascade','Une phrase qui enchaîne qui, que, dont, où, lorsque… finit par perdre le lecteur.'],
 insecable:['Espace insécable','Une espace qui empêche le retour à la ligne : elle garde « ! », « ? », « : », « ; » et les guillemets collés au mot qui précède. La typographie française l’exige.'],
 cadratin:['Tiret cadratin','Le tiret long (—) qui ouvre les répliques de dialogue, différent du trait d’union (-).'],
 ligature:['Ligature','Lettres soudées comme œ dans « cœur » ou « sœur ». Écrire « coeur » est une faute typographique.'],
 faute:['Fautes probables','Erreurs fréquentes détectées par des règles précises (a/à, ça/sa, quel que soit, infinitif/participe…). Elles complètent le correcteur orthographique du navigateur (soulignement rouge), sans le remplacer.'],
 sens:['Les cinq sens','Proportion de mots liés à la vue, l’ouïe, le toucher, l’odorat et le goût. La vue domine toujours ; l’odorat et le goût, plus rares, rendent une scène très concrète.'],
 indice:['Indice de style','Une synthèse sur 100 des points relevés, rapportés à la longueur du texte. C’est une boussole pour savoir où regarder, pas une note de valeur littéraire.'],
 guidee:['Relecture guidée','Passe les remarques une par une dans le texte : corrige, ignore ou passe à la suivante. Les remarques ignorées ne reviennent plus.'],
 voixhaute:['Lecture à voix haute','La voix de synthèse lit la scène en surlignant la phrase lue. L’oreille repère ce que l’œil ne voit plus : répétitions, phrases trop longues, dialogues artificiels.'],
 sprint:['Sprint d’écriture','Un temps court et minuté pendant lequel on écrit sans s’arrêter ni corriger. Très efficace contre la page blanche.'],
 version:['Versions','Des instantanés de la scène que tu peux comparer ou restaurer. Une version automatique est prise au premier changement de chaque journée.'],
 presence:['Présence par chapitre','Le nombre de fois où le prénom ou un surnom du personnage apparaît dans le texte de chaque chapitre, compté automatiquement.'],
 typewriter:['Défilement machine à écrire','La ligne en cours reste au milieu de l’écran : les yeux ne descendent plus vers le bas de la page.'],
 commentaire:['Commentaires','Des notes accrochées à un passage précis du texte, comme dans Word. Ils n’apparaissent pas dans les exports.'],
 analepse:['Retour en arrière','Une scène placée plus loin dans le livre mais qui se passe plus tôt dans le temps (flash-back). L’outil les repère pour vérifier qu’ils sont voulus.'],
 soumission:['Soumission','L’envoi du manuscrit à une maison d’édition ou à un agent. Les délais de réponse vont souvent de 3 à 6 mois.'],
 moodboard:['Planche d’inspiration','Un ensemble d’images qui capture l’ambiance du livre : lieux, visages, couleurs.'],
};
const G=(k,label)=>`<span class="gl" tabindex="0" data-g="${k}">${label??esc(GLOSS[k]?.[0]||k)}</span>`;
const Gi=k=>`<span class="gi" tabindex="0" data-g="${k}" aria-label="Explication">?</span>`;
(()=>{let cur=null;
 const show=el=>{const k=el.dataset.g,t=el.dataset.tip;if(!k&&!t)return;cur=el;const r=el.getBoundingClientRect();const g=k&&GLOSS[k];
   const tip=$('#tip');tip.className=g?'gloss':'plain';tip.style.left=tip.style.top='0px';tip.innerHTML=g?`<b>${esc(g[0])}</b>${esc(g[1])}`:esc(t);
   const w=tip.getBoundingClientRect();let x=r.left+r.width/2-w.width/2,y=r.bottom+8;if(y+w.height>innerHeight-8)y=r.top-w.height-8;if(el.closest('#navr')){x=r.right+10;y=r.top+r.height/2-w.height/2}tip.style.left=clamp(x,8,innerWidth-w.width-8)+'px';tip.style.top=y+'px'};
 const hide=()=>{cur=null;$('#tip')?.classList.add('hidden')};
 document.addEventListener('mouseover',e=>{const el=e.target.closest('[data-g],[data-tip]');if(el&&el!==cur){if(el.closest('#ed'))return;show(el)}else if(!el&&cur)hide()});
 /* le libellé d'un bouton-icône apparaît au survol ET au focus clavier ; il sert aussi de nom pour les lecteurs d'écran */
 document.addEventListener('focusin',e=>{const el=e.target.closest('[data-g]')||(e.target.matches?.('[data-tip]:focus-visible')&&!e.target.closest('#ed')?e.target:null);if(el)show(el)});
 const nomme=r=>{for(const b of (r.querySelectorAll?r:document).querySelectorAll('button[data-tip]:not([aria-label]),a[data-tip]:not([aria-label])'))if(!b.textContent.trim())b.setAttribute('aria-label',b.dataset.tip.split(' · ')[0])};
 new MutationObserver(l=>{for(const m of l)for(const n of m.addedNodes)if(n.nodeType===1){nomme(n);if(n.matches?.('button[data-tip]:not([aria-label])')&&!n.textContent.trim())n.setAttribute('aria-label',n.dataset.tip.split(' · ')[0])}}).observe(document.documentElement,{childList:true,subtree:true});
 document.addEventListener('focusout',e=>{if(cur&&e.target===cur)hide()});
 document.addEventListener('mousedown',()=>cur&&hide());
 window.addEventListener('scroll',()=>{cur&&hide();hideTip()},true); // le texte défile sous la bulle : elle ne désignerait plus la bonne remarque
})();
