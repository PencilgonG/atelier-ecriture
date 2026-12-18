# Atelier d'écriture : passation pour Claude Code

Application web d'écriture de roman (PWA, hors ligne, gratuite, sans serveur), faite pour la sœur du propriétaire du dépôt. Site en ligne : https://pencilgong.github.io/atelier-ecriture/ (GitHub Pages, branche `main`, racine du dépôt).

## Organisation
- `dev/src/` : sources. JavaScript vanilla, sans framework ni bundler.
- `dev/build.sh` : assemble les sources en `index.html` à la racine, puis génère `sw.js` (version = date). **Il faut toujours lancer `bash dev/build.sh` avant de committer.**
- Racine : le site publié (`index.html`, `sw.js`, `manifest.webmanifest`, `gl-worker.js`, `grammalecte/` (GPL v3), `data/synonymes.json` (LGPL), `vendor/paged.polyfill.min.js` (MIT), `fonts/`, `icons/`).
- `dev/tests/` : tests. Une seule commande, depuis n'importe quel dossier : `python dev/tests/run-all.py` (environ 2 minutes ; ajouter un nom pour n'en lancer qu'un, par exemple `synonymes`).
  - Il faut Python 3, Node.js et Google Chrome. Playwright s'installe tout seul dans `dev/.venv` au premier lancement.
  - `commun.py` contient les outils partagés : adresse du site, ouverture du livre d'exemple sans la visite guidée (sinon elle bloque les clics), `verifie()`.
  - Captures et exports vont dans `dev/tests/sortie/` (ignoré par git).
  - Contenu : `run.js` et `perf.js` (analyse maison), `synonymes.py`, `s1.py` (Grammalecte, gros livre), `s3.py` (iPhone simulé), `s4.py` (notes, marge, voix, PDF), `v3h.py` (parcours général, exports), `tour.py` (visite guidée), `sync_test.py` (faux Dropbox), `off.py` (hors ligne).

## Banc d'essai du correcteur (`dev/tests/correction/`)
- `fautes.txt` (phrases annotées `{faux|juste}`) et `correctes.txt` (pièges) sont les fichiers à compléter ; `fautes.json` et `correctes.json` en sont générés.
- `node dev/tests/correction/banc.js` affiche détection, bonne correction et fausses alertes par catégorie, puis les fautes ratées.
- Lot **contrôle** (une phrase sur trois) : ne jamais regarder le détail de ses ratés pour écrire une règle, sinon la mesure ne vaut plus rien.
- `scores.json` est le plancher : le test échoue si un score baisse. `--fige` le relève après un progrès.
- `romans.json` : 22 chapitres du domaine public (Wikisource). Toute alerte de grammaire y compte comme fausse (`--romans` les affiche). C'est le juge des nouvelles règles : les phrases écrites à la main sont trop faciles.
- `injection.js` remplace dans ces romans un mot juste par sa confusion courante (a/à, ou/où, -é/-er, accords…) : environ 5 400 fautes jamais vues à l'écriture des règles. C'est la mesure honnête de la généralisation ; `--rates "<famille>" 40` montre les ratés du lot d'essai.
- **Contrôle à l'aveugle** (depuis le 16/12/2026) : `controle.json`, 40 romans de Wikisource tirés au sort par `outils/controle-extrait.py`, un passage suivi chacun (7 974 phrases, 5 768 fautes certaines). CHIFFRES SEULEMENT : ne jamais en afficher le texte, les titres ni le détail des alertes (ni règle, ni construction). Ces livres doivent être retirés en entier de tout apprentissage neuronal (liste : `controle-livres.json`, hors dépôt). Les chapitres impairs de `romans.json` sont l'« ancien contrôle » : leurs minimums restent, mais ils ne servent plus de juge.
- `examen/alertes-controle-echantillon.txt` : 100 alertes du contrôle tirées au hasard (`outils/echantillon-alertes.js`), triées à la main par l'examinateur. NE PAS OUVRIR : seules les familles d'erreurs qu'il communique servent à corriger.
- `texte-test.txt` : texte fourni par l'utilisateur, lot contrôle uniquement. Ne jamais écrire une règle en le regardant.
- Modèle de contexte : `src/contexte.js` (copié à la racine, chargé par `gl-worker.js` après les règles maison) + poids `data/contexte-2.bin` (CC BY-SA, voir `data/LICENCE-contexte-CC-BY-SA.txt`). Régression logistique par famille de confusion (ou/où, -é/-er, singulier/pluriel…). Il ne parle que là où ni Grammalecte ni les règles n'ont rien vu : faute annoncée au-dessus du seuil sûr, remarque de type `doute` (« À vérifier », hors totaux) au-dessus du seuil bas.
  - Réapprendre : `outils/contexte-apprend.js ws.txt wp.txt` (environ 25 min, textes extraits des archives Wikimedia, hors dépôt, sans les romans des tests), puis `outils/contexte-seuils.js temoins.json` pour les seuils (exceptions dans `outils/contexte-reglages.json`). Toucher à `indices()`, `cibles()` ou `nature()` oblige à réapprendre.
  - Le fichier de poids est gardé dans le cache longue durée : s'il change, changer son numéro (`contexte-3.bin`…) dans `gl-worker.js` et les deux outils.
  - `tests/correction/injection.js` donne le tableau par catégorie (`--familles` pour le détail) ; seuls les ratés du lot d'essai s'affichent (`--rates`).
- Fautes injectées : `ambigu.js` sépare les fautes certaines des cas ambigus (les deux phrases sont correctes : « ces / ses livres »). L'objectif porte sur les certaines ; une ambiguë ne doit jamais être annoncée comme faute, au plus « À vérifier ». `echantillon.js` tire des cas à classer à la main, sans dire s'ils ont été vus.
- Plancher du texte de test abaissé une fois, avec l'accord de l'utilisateur (15/12/2026) : 76 → 75 fautes vues, 2 → 3 alertes à côté, à l'arrivée du modèle de contexte et de « À vérifier ». Puis 75 → 74 le 16/12/2026 (étape 1, pronominaux ; 69 premières corrections justes, inchangé). Ce texte a été affiché en partie par accident ce jour-là : il doit être remplacé par un texte neuf.
- Minimum modifié avec l'accord de l'utilisateur (16/12/2026, étape 2) : phrases ambiguës annoncées à tort sur l'ancien contrôle, 6 → 7 sur 294.
- Mettre au point une règle : `outils/lot-travail.js` fabrique un lot de travail depuis les lignes de Wikisource jamais apprises ; `ROMANS=lot.json node tests/correction/injection.js --essai` le mesure. Le même texte, laissé tel quel, montre les fausses alertes des règles. Ne jamais regarder le détail du lot de contrôle ni du texte de test.
- Pronominaux : `pronominal()` dans `regles.js` (complément indirect, direct après, direct avant, sinon sujet) a le dernier mot sur toute autre alerte posée sur le participe. Listes de verbes `P_COI`, `P_DIT`, `P_CORPS`, `P_ESS`.
- `coherent()` dans `gl-worker.js` essaie chaque correction puis relit la phrase : une alerte qui disparaît était une conséquence, une correction encore fautive passe en « À vérifier ». `rang()` fixe l'ordre des causes (a/à, accent, verbe… ; pronom et déterminant en dernier).
- `tests/parite.py` : le banc et l'app doivent donner exactement les mêmes remarques (1 200 textes), et le cache hors ligne doit contenir les fichiers publiés.
- « 1re correction juste » : part des alertes certaines dont la première proposition est la bonne ; elle a un minimum dans `scores.json`.
- `hesite()` dans `regles.js` : quand les deux écritures se tiennent (« des coups de sifflet prolongé(s) »), l'alerte, d'où qu'elle vienne, devient un simple doute. Règles par constructions : `sujet_loin` (incise, relative), `sujet_inverse`, `c_etaient`, `pp_que_tous`.
- Analyseur de phrase : `src/analyse.js` (copié à la racine, chargé par `gl-worker.js`). Trois temps : nature de chaque mot, groupes nominaux (tête, genre, nombre, préposition, coordination), propositions (sujet de chaque verbe, antécédents de « qui » et « que »). Une faute n'est proposée que si AUCUN candidat n'admet la forme écrite.
  - Chaque proposition porte sa construction (`cas`, ex. `v_sur_qui_s`). `SEUILS` / `avis()` donnent, par construction, la marge du modèle de contexte à partir de laquelle l'alerte est certaine ou douteuse. Réglage : `node dev/outils/calibre.js travail.json` (au moins quatre vraies fautes pour une fausse alerte).
  - Ordre de la chaîne dans `maison()` : Grammalecte filtré, règles maison, analyseur (`a_…`), contexte (`c_…`), `confirme`, `hesite`, `arbitre`, puis `coherent()`. L'analyseur annule aussi les alertes « avoir + que » qu'un antécédent dément (`justes`) et donne la bonne correction quand il connaît le genre.
- Familles de l'examinateur (16/12/2026), testées par `tests/familles.js` : `infinitifs()` (verbe conjugué après « sentir », « voir »… = infinitif manqué, lu comme un infinitif pour la suite de la phrase) ; `out.libres` (verbe coordonné dont le sujet plus haut admet la forme écrite : les autres règles ne le corrigent pas, sinon fautes en cascade) ; « où » entre deux infinitifs ; « l' » qui reprend une femme nommée juste avant (genre des prénoms du dictionnaire, `prenom()`), seulement si rien d'autre ne peut être repris.
- « Nom de lieu + ou + sujet + imparfait » (récit qui n'est pas à l'imparfait) : faute certaine depuis le 16/12/2026, dans `analyse.js` et dans `ambigu.js`, minimums recalculés sur la version publiée avec l'accord de l'utilisateur.
- **Veto de l'analyseur** (16/12/2026) : `out.vrai` (accord juste, ou impossible à prouver faux : « l'a regardée », « on », prénoms, noms coordonnés, participe présent) supprime toute correction d'accord des autres règles ; `out.peut` (un candidat l'admet) la ramène à « À vérifier ». `tolere()` dans `regles.js` : expressions figées, mots à majuscule, homophones dans le mauvais sens ; elle met aussi la bonne correction en premier. Testé par `tests/fausses.js` (189 phrases correctes, aucune faute certaine permise).
- Catégorie « Orthographe ancienne ou variante » (`VARIANTE` dans `gl.js`) : graphies admises ou anciennes, proposées à part. Dans le banc, elle ne compte pas comme fausse alerte, la typographie non plus ; leur nombre est affiché à côté.
- **Petit modèle neuronal** (étape 3, 16/12/2026) : `src/neurone.js` (assistant séparé, copié à la racine), `data/neurone-2.onnx` (41 Mo, 8 bits), `data/neurone-mots-1.gz` (3,6 Mo), moteur de calcul `vendor/ort/` (MIT, 15 Mo). Jamais téléchargé sur téléphone ni tablette (`ordinateur()` dans `gl.js`).
  - `GL.check` rend tout de suite le résultat des règles, puis `approfondit()` fait relire en arrière-plan, par huit, les paragraphes que le modèle n'a pas vus, le plus récent d'abord. `onNeurone` (`ui-ms.js`) rafraîchit la scène ouverte ; `anRafraichit` (`ui-views.js`) la vue Relecture à la fin du passage.
  - `neurone()` dans `gl-worker.js` : validation croisée. Le modèle propose ; une faute n'est certaine que si une règle, l'analyseur ou le modèle de contexte est d'accord. Il peut aussi ramener une alerte très improbable à « À vérifier » (`NR.veto`).
  - Réentraîner : `outils/neuronal/` dans l'ordre `vocab.py`, `morph.js`, `tables.py`, `pieces.py`, `encode.py`, `entraine.py M --lot 160 --lr 5e-4`, `exporte.py`, `exporte-app.py` (données dans C:/Dev/atelier-corpus/neuronal, hors dépôt). Si un fichier de `data/` change, changer son numéro (cache longue durée).
  - `banc.js` mesure l'app d'un ordinateur (règles puis vrai modèle, `neurone-node.js`) ; `banc.js --regles` mesure les règles seules. `tests/neurone.py` : mêmes avis qu'à l'apprentissage, livre de 100 000 mots, frappe, iPhone et iPad.
- `tests/naturelles.js` : phrases réelles de romans qui levaient une fausse faute certaine (`naturelles.json`, relevées dans un lot de 16 000 paragraphes), plus les exemples de l'examinateur ; les règles seules doivent se taire. Toute nouvelle règle se met au point sur des phrases naturelles, pas inventées.
- Minimum modifié avec l'accord de l'utilisateur (16/12/2026, arrivée du modèle) : ambiguës annoncées sur l'essai, 3 → 6 sur 299. Les deux autres dépassements acceptés (ancien contrôle 8, texte de test 2) n'ont pas été utilisés.
- **Étape 3b** (16/12/2026, examen à l'aveugle de la version publiée) : règles `pp_ce_que` (« ce que je t'ai promis » ; liste `AQUI` des verbes où la personne est « à qui »), `etat_infinitif` (« elle se sentait soulager », toujours « À vérifier »), `a_ou_lieu` étendue aux autres temps du récit (table des paires de temps, gardes `paire` et `coord`) ; tolérances « là » + adjectif, surnom (« Marie la frisée »), « toi qui éblouis ». `familles.js` : `{?faux>juste}` = « À vérifier » suffit.
- Définition validée par l'utilisateur (17/12/2026), appliquée dans `ambigu.js` : nom de lieu + « ou » + sujet + verbe = faute certaine, quel que soit le temps, que le correcteur la voie ou non. Minimums des trois lots de fautes glissées recalculés sur la version alors en ligne (b1b4701) avec cette définition : ambiguës 6/297, 7/292 et 25/812. Aucun maximum n'a été monté pour l'étape 3b.
- `entraine.py` : `choisit` lit trois lots et garde en priorité (la moitié au plus) les passages avec un participe accordé à distance (`vises` : « que » … avoir, « l' », pronominaux, « se sentir ») ; `--participe 0` l'éteint, `--depuis S` = réglage court. Essai sur S (240 M mots, à 10 fausses alertes de participe pour 1 000 phrases, modèle seul) : avoir + « que » 40 → 55 %, autres participes 81 → 84 %, mais -er/-é 87 → 84 % et adjectif 66 → 62 % à 10 alertes toutes fautes confondues. Donner seulement plus de poids à ces participes n'aidait pas. Taille M mesurée : 39,8 M paramètres, 40,7 Mo en 8 bits, 100 000 mots/s avec `--lot 160` (5,1 Go ; à 256, la carte sature), soit environ 8 h.
- **Étape 3c, modèle moyen** (17/12/2026, accord de l'utilisateur) : `data/neurone-2.onnx` (taille M, 41 Mo, 2 750 M mots, 7,5 h) remplace `neurone-1.onnx`, que le service worker retire du cache (`PERIMES` dans `sw.js`). Seuils `NR` et `LOIN` de `gl-worker.js` réglés sur le lot de travail et l'essai : le modèle doit préférer sa correction (marge ≥ 0) et une règle, l'analyseur ou le contexte doit être d'accord. `sensible()` : homophones à deux lectures (marge ≥ 5) ; futur ou conditionnel, jamais certain sur le seul avis du modèle. Contrôle à l'aveugle 92,14 → 93,42 % (petit modèle avec les mêmes seuils : 92,91 % mais 113 alertes au lieu de 109). Livre de 105 000 mots relu en 221 s (petit : 69 s), frappe inchangée. Maximums d'ambigus montés avec accord : essai 6 → 7, ancien contrôle 7 → 11, contrôle 25 → 27.
  - `outils/neuronal/ambigus-nouveaux.js racine-ancienne sortie.txt` écrit pour l'examinateur les ambigus nouvellement annoncés, sans les afficher (`examen/ambigus-moyen.txt` : ne pas l'ouvrir).
- **Retours d'un test utilisateur** (17/12/2026), testés par `tests/retours.js`, `relecture_guidee.py`, `relecture_liste.py` :
  - Relecture guidée (`REV` dans `ui-ms.js`) : la remarque en cours est suivie par elle-même (`REV.cur`), jamais par son numéro ; `REV.saut` = reprendre à cet endroit ; `REV.debut` = première liste encore incomplète.
  - `CLICHES` (`nlp.js`) : une entrée = une expression et son étiquette. `RELIEF` et `MIXTES` : adverbes de mise en relief, non signalés. Noms propres exclus des répétitions (`propre`).
  - `gl.js` : `ASTUCES` (une par paire d'homophones), `avecConseil` (titre — conseil), `unique` (une seule remarque par faute, la plus utile).
  - `regles.js` : `tort_tord` ; `suggere` tient compte du temps du récit et du verbe coordonné (`recit`).
  - La clé de l'analyse (`AN.key`) utilise l'empreinte du texte, plus sa longueur.
- **Studio couverture** (17/12/2026) : `src/studio-calc.js` (calculs purs : formats, épaisseur, dpi, ISBN, EAN-13, gabarit, écriture du PDF) et `src/studio.js`, réunis dans `studio.js` à la racine ; `src/studio.css`. Chargés par `pickCover` (`project.js`) au clic sur la couverture, sur écran d'au moins 900 px ; sur téléphone, simple choix d'une image. Maquette : copie dans C:/Dev/atelier-corpus/maquette (hors dépôt).
  - Données : `P.meta.couv` (réglages, cadrages `cad_avant` et `cad_arriere`), `P.meta.cover` et `P.meta.coverBack` (images, pleine résolution), `P.pitch.back` (quatrième, la même que dans « Présentation »), `P.meta.couvRendu` (avant composé, genre « rendu », montré au tableau de bord et mis dans l'EPUB ; toujours un nouvel identifiant, sinon la synchronisation ne le reprend pas).
  - `vendor/three-0.187.0.min.js` : three.js réduit avec esbuild aux seules classes utilisées. Pour en ajouter une, refaire le paquet (liste d'exports dans C:/Dev/atelier-corpus/npm/entree.js) et changer le nom du fichier.
  - Pages : `compte()` met chaque chapitre en colonnes CSS avec les styles de `printCss`, par petits morceaux ; vérifié contre Paged.js dans `tests/studio.py`.
  - PDF : images d'origine (JPEG intacts), textes en masque 1 bit à 1 200 points par pouce, code-barres vectoriel, TrimBox et BleedBox exactes. Couleurs en RVB.
  - Tests : `studio-calc.js`, `studio.py` (captures dans `tests/sortie/studio-*.png`).
- **Copie d'un livre** (17/12/2026) : `copieLivre` (`store.js`) donne de nouveaux identifiants aux scènes. Avant, dupliquer un livre vidait l'original à la réouverture (les scènes sont rangées par identifiant). Testé par `copie.py`.
- Définition validée par l'utilisateur (17/12/2026, après tri de `ambigus-moyen.txt` : 6 vraies fautes sur 6), appliquée dans `ambigu.js` : un accord d'adjectif ou de participe dont le genre et le nombre sont prouvés par la phrase (déterminant, prénom, pronom sujet, nom repris par « que », adjectif coordonné) est une faute certaine. « N de N + adjectif » où les deux noms conviennent reste ambigu. Correcteur inchangé ; maximums ramenés à 3/289 (essai), 8/287 (ancien contrôle) et 26/805 (contrôle), planchers recalculés.
- **Examen sur un chapitre de romance** (17/12/2026) : `ppEpithete` et la règle `pp_epithete` (« les mots dit ce soir-là » → « dits » ; dans `arbitre`, aucune correction ne change un participe épithète en verbe conjugué) ; `passe_simple_participe` (« elle crû voir », « Noah eu ») ; `fut_passe_simple` (« Il fût surpris », toujours « À vérifier » : en faute certaine, elle levait une alerte sur les textes publiés du contrôle). `MINEUR` ne confond plus `conj_tu__` avec les règles de trait d'union (c'était la cause des doublons) ; `neurone()` et `unique()` ne gardent qu'une remarque par mot et par correction. Cohérence : passé composé isolé dans une scène au passé simple (`temps` dans `coherence.js`), hors dialogue et hors phrases où le narrateur dit « je ».
- **Cloudflare Pages** (18/12/2026) : `cloudflare-build.sh` copie le seul site dans `_site/` (commande de build `sh cloudflare-build.sh`, dossier de sortie `_site`) et refuse tout fichier de plus de 24 Mo ; `_headers` règle le cache. GitHub Pages sert toujours la racine. Le modèle est publié en trois morceaux `data/neurone-2.onnx.part1…3` que `neurone.js` rassemble (`modele()`), en reprenant le fichier entier s'il est déjà en cache.
- **Déménagement** : `src/demenage.js`. Les deux seuls réglages sont en tête du fichier (`DEMENAGEMENT.actif`, `DEMENAGEMENT.nouveau`). L'ancien site ouvre le nouveau avec `#demenager` et envoie les livres par `postMessage` (origine exacte et fenêtre vérifiées des deux côtés) ; `range()` n'écrase jamais (identique : rien ; différent : copie « (déménagé) », reconnue aux essais suivants par `meta.demenageDe`) ; `abri()` garde une copie de tout avant l'import (`kv` : `avant-import:…`). Repli : `sauvegardeComplete()` (fichier `{livres:[…]}`, lu par `importBackup`). Dropbox : la clé d'application suit, pas la connexion (à refaire, et ajouter la nouvelle adresse dans les « Redirect URIs » de l'app Dropbox). Test : `demenage.py`.
- **Adresses et navigation** (18/12/2026) : `src/route.js`. `ROUTE.maj()` inscrit l'adresse après chaque changement (appelé par `go`, `openScene`, `pjBody`, `anBody`, les vues Personnages et Univers, le Studio) ; `ROUTE.applique()` répond au retour du navigateur ; `ROUTE.reprend()` rouvre la vue demandée après un rechargement ; `ROUTE.fil()` dessine le fil d'Ariane. Adresses : `#/vue`, `#/manuscrit/<scène>`, `#/personnages/<fiche>`, `#/univers/<fiche>`, `#/projet/<onglet>`, `#/analyse/<onglet>`, `#/couverture`, `#/mentions`, `#/confidentialite` (les anciennes `#vue` sont encore comprises).
- Dans le même fichier : `EDITEUR` (**contact et hébergeur à compléter là, et nulle part ailleurs**), `LEGAL` (pages légales, « Signaler un problème », éteint tant que `EDITEUR.contact` est vide), `objectifs()`, `pastilleSauvegarde()` (remplace le bandeau jaune ; `P.settings.sansPastille`, rappel hebdomadaire `P.meta.rappelSauvegarde`). `VERSION_APP` est écrit par `build.sh`.
- Livre d'exemple : `demo.js` passe chaque paragraphe par `NLP.fixTypoText` ; `navigation.py` vérifie qu'il ne lève aucune remarque d'orthographe ni de typographie, et le contraste (4,5 au moins) des petits textes dans les trois thèmes (`--ink3`).
- Corrections après l'examen de la version Cloudflare (18/12/2026) : le rappel de sauvegarde n'apparaît ni sur le livre d'exemple (`P.meta.demo`), ni avant 500 mots écrits depuis la première ouverture (`P.meta.motsDepart`) ou 2 jours d'utilisation ; sur téléphone, c'est un bandeau fin en bas (`.bkpnote.bas`). Onglets sur téléphone : `ongletsDefilants()` (flèche de suite collée à droite, onglet choisi toujours visible). Hébergeur des mentions : `HEBERGEURS`, choisi d'après l'adresse du site (Cloudflare sur `DEMENAGEMENT.nouveau`), sans rien à activer.
- **Refonte visuelle v2** (maquettes et jetons dans `dev/design/v2/`). Étape 1, fondations : les jetons (`--fond`, `--surface`, `--encre`, `--accent`, `--b-<famille>-t/f`…) sont recopiés en tête de `style.css` pour les trois thèmes (`data-theme` = light, dark, sepia) ; les anciens noms (`--bg`, `--ink`, `--acc`…) ne sont plus que des renvois. `--accent-decor` ne sert jamais pour du texte. Texte jamais sous 13 px. Composants : `.btn` (`.pri` une seule fois par écran, `.dng`, `.ghost`), `.in`, `.seg` (2 à 4 choix), `.anav`/`.tabs` (soulignés), `.card` sans ombre, `.bdg.b-<famille>` + `badge()` et `BADGES` dans `util.js` (chaque `TYPES[t]` a sa famille `b`), `.empty` + `vide()`. `surCouleur()` choisit un texte lisible sur une couleur libre. Test `design.py` (jetons identiques au fichier de design, 13 px, contraste, accent, noms des boutons-icônes) ; la mesure du texte est partagée dans `commun.py` (`TEXTE`).
- Refonte v2, étape 2 : `welcome()` (main.js) est l'accueil « Mes livres » (première visite = formulaire ; ensuite carte « Reprendre », bibliothèque triée par dernier livre ouvert, objectif du jour avec crayon, bas de page). `accueil()` l'ouvre par-dessus un livre ouvert, adresse `#/livres`. Le menu porte « ← Mes livres », le titre du livre (`#ptitle`, menu des livres) et `#nmeta` ; ses icônes ne servent qu'au menu réduit. Barre du haut : fil d'Ariane « livre › vue › élément » sur une seule ligne, recherche, `.etat` (enregistré + objectif), pastille `#bkp` « Copie de sécurité » (ambre sans copie récente). `rappelCopie()` (route.js) : rappel UNIQUE dans le tableau de bord (`#rappel`), jamais sur l'exemple, après 500 mots ou 2 jours. Tableau de bord : 4 chiffres, prochaines actions, étape, barres par chapitre (`.chbars`), statut des scènes replié. Test `accueil.py`.
- **Enregistrement et changement de livre (défaut corrigé à l'étape 2)** : `SIG` (empreintes des scènes déjà écrites) ne vaut que pour le livre `SIG_PID` ; `projPutFast` ne supprime une scène que si `SIG_PID===p.id`, sinon écriture complète par `projPut`. `saveNow()` met les enregistrements en file (`_saveQ`) et enregistre le livre ouvert au moment de la demande. Avant, un enregistrement terminé après un changement de livre pouvait faire effacer une scène de l'autre livre. `demoProject()` et l'import ne remplacent plus `P`.
- `outils/mesure.js` : mesure rapide en parallèle (`--romans`, ou `--lot travail.json`), avec `--garde`, `--compare`, `--rates`, `--faux`, `--propre`.
- 16/12/2026 : pendant la mise au point de l'analyseur, la construction et la marge (sans aucun texte) de ses alertes sur la moitié contrôle des romans ont été affichées une fois. Les seuils qui ont suivi s'appuient sur le lot de travail, mais ce lot de contrôle n'est plus tout à fait aveugle : le remplacer par des romans neufs.
- Points faibles connus : accord sujet-verbe (énumérations sans « et », sujet très loin), participe accordé loin de son nom ou avec plusieurs antécédents possibles.
- Cohérence : `src/coherence.js` (noms, temps, graphies, mots rares), testé par `coherence.js` (cas construits et bruit sur les romans ; `--romans` affiche les remarques) et `coherence.py` (onglet). `src/courants.js` est généré par `outils/mots-courants.js`.
- Relire tout le livre : `src/relire.js`, testé par `relire.py`. `scene.relu` = empreintes des phrases validées (une phrase modifiée redevient à relire toute seule), `P.reluPos` = où reprendre. La synchro fait l'union des empreintes.
- Catégories : `CATS`, `catFine`, `catOf`, `explique` dans `src/gl.js`, testées par `categories.py`. Réglage `oral` : retire la catégorie « Négation ».
- `moteur.js` fait tourner les vrais `gl-worker.js`, `gl.js` et `nlp.js` dans Node.

## Ordre de concaténation
util, store, nlp (dans `<script id="nlp-src">`, exécuté ensuite dans un Web Worker), glossary, gl, courants, coherence, export, sync, ui-ms, ui-views, relire, project, tour, main, demo.

## Architecture
- **Stockage** : IndexedDB `atelier-ecriture` v3, avec les stores `projects`, `kv`, `assets` et `scenes`.
  - Les écritures sont incrémentales grâce aux signatures de scène (`SIG`, `projPutFast`).
  - `s.t` contient l'horodatage de modification de chaque scène.
  - Copies de sécurité quotidiennes dans `kv`.
- **Correction** :
  - Grammalecte tourne dans `gl-worker.js`.
  - Les règles maison sont dans `dev/src/regles.js` (copié à la racine par `build.sh`, chargé par `gl-worker.js`). Elles lisent les étiquettes grammaticales de Grammalecte, ajoutent des remarques (`cat` = catégorie), retirent ses fausses alertes connues (`aRetirer`) et classent les suggestions d'orthographe (`suggere`).
  - Options de Grammalecte encore éteintes : toutes mesurées le 15/12/2026, aucune n'améliore la détection.
  - L'analyse maison est dans `nlp.js`.
  - Le surlignage passe par la CSS Custom Highlight API.
- **Exports** : DOCX, EPUB3 (validé par epubcheck, sans aucun message), PDF via Paged.js dans une nouvelle fenêtre, Markdown, HTML et texte.
- **Synchronisation** (`sync.js`) :
  - Dropbox, en OAuth PKCE.
  - Fusion scène par scène ; en cas de conflit, la version perdante va dans l'historique des versions.
  - Testée avec un faux Dropbox à deux appareils (`dev/tests/sync_test.py`).
  - **Reste à faire : il manque la clé d'application.** Il faut soit la mettre dans `DBX_KEY_DEFAULT` (sync.js), soit la coller dans Réglages. Il faut aussi déclarer l'URI de redirection `https://pencilgong.github.io/atelier-ecriture/` dans l'app Dropbox.

## État au 15/12/2026
Les fonctions suivantes sont testées et fonctionnent :
- correcteur (règles maison et suggestions), testé par `correction.py` et le banc d'essai ;
- synonymes ;
- voix des personnages ;
- marge (commentaires et remarques) ;
- notes de bas de page dans tous les exports ;
- Ctrl+Z après correction typographique ;
- rechercher/remplacer à travers l'italique ;
- binder accessible au clavier ;
- visite guidée ;
- synchronisation ;
- mode hors ligne.

Les tests de régression bureau, iPhone simulé et gros livre (222 000 mots) passent sans erreur.

## À faire ensuite
1. ~~**Synonymes** : vérifier le classement par nature de mot.~~ Fait le 15/12/2026, testé par `dev/tests/synonymes.py`.
   - `data/synonymes.json` a été généré en fusionnant plusieurs natures sous une seule étiquette (« chaud » : adverbe) et coupé à 14 synonymes par groupe. Ses étiquettes ne sont donc pas fiables.
   - `sortByNature` (`gl.js`) range chaque synonyme selon sa nature dans Grammalecte (`morph`, `gl-worker.js`), puis met en tête la nature du mot cliqué.
   - Piste : régénérer le fichier depuis le thésaurus d'origine. Il faudra alors changer le nom du cache `atelier-grammalecte-v1` dans `sw.js`, sinon les appareils garderont l'ancien fichier.
2. **Dropbox** : brancher la clé d'application (voir plus haut), puis tester avec un vrai compte.
3. **Vrai iPhone** : test sur appareil réel. Seule une simulation Chrome a été faite. Points à vérifier :
   - installation sur l'écran d'accueil ;
   - saisie au clavier iOS ;
   - menu de correction au toucher ;
   - retour de la connexion Dropbox en mode « app installée ».
4. ~~**Tests** : chemins à plat et script `run-all`.~~ Fait le 15/12/2026 (voir « Organisation »).
5. **Retours** : intégrer ceux de la sœur (première vraie utilisatrice).

## Règles
- Tout en français dans l'interface.
- Rester gratuit, sans compte et sans serveur.
- Ne jamais perdre de texte : chaque opération destructive passe d'abord par un `snapshot`.
- Garder les crédits de licence (Réglages > À propos, `LISEZMOI.txt`).
