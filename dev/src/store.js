/* ============ stockage IndexedDB + modèle ============ */
const DBN='atelier-ecriture',APPV=2;
let _db=null;
function idb(){if(_db)return Promise.resolve(_db);return new Promise((res,rej)=>{const r=indexedDB.open(DBN,3);r.onupgradeneeded=()=>{const d=r.result;if(!d.objectStoreNames.contains('projects'))d.createObjectStore('projects',{keyPath:'id'});if(!d.objectStoreNames.contains('kv'))d.createObjectStore('kv');if(!d.objectStoreNames.contains('assets')){const a=d.createObjectStore('assets',{keyPath:'id'});a.createIndex('pid','pid')}if(!d.objectStoreNames.contains('scenes')){const a=d.createObjectStore('scenes',{keyPath:'id'});a.createIndex('pid','pid')}};r.onsuccess=()=>{_db=r.result;_db.onversionchange=()=>{_db.close();_db=null;toast('L’atelier a été mis à jour dans un autre onglet : recharge cette page.')};res(_db)};r.onerror=()=>rej(r.error);r.onblocked=()=>toast('Ferme les autres onglets de l’atelier pour terminer la mise à jour.')})}
async function tx(store,mode,fn){const d=await idb();return new Promise((res,rej)=>{const t=d.transaction(store,mode);const s=t.objectStore(store);const r=fn(s,t);t.oncomplete=()=>res(r&&'result'in r?r.result:undefined);t.onerror=()=>rej(t.error);t.onabort=()=>rej(t.error||new Error('écriture annulée'))})}
const kvGet=k=>tx('kv','readonly',s=>s.get(k));
const kvSet=(k,v)=>tx('kv','readwrite',s=>s.put(v,k));
const kvDel=k=>tx('kv','readwrite',s=>s.delete(k));
/* Le projet est stocké sans le texte des scènes ; chaque scène (texte + versions) a son propre enregistrement :
   on n'écrit que ce qui a changé, même sur un roman de 100 000 mots. */
const SIG=new Map();let SIG_PID=null;   /* le livre que SIG décrit */
function sigDe(p){SIG.clear();SIG_PID=p.id;if(p.v===3)p.chapters.forEach(c=>c.scenes.forEach(s=>SIG.set(s.id,sceneSig(s))))}
const fnv=t=>{let h=2166136261;for(let i=0;i<t.length;i+=3)h=Math.imul(h^t.charCodeAt(i),16777619);return(h>>>0).toString(36)+t.length};
const sceneSig=s=>fnv(s.html||'')+'/'+(s.snapshots||[]).length+'/'+((s.snapshots||[])[0]?.t||0);
const metaJSON=p=>JSON.parse(JSON.stringify(p,(k,v)=>k[0]==='_'?undefined:v),(k,v)=>v);
function stripScenes(p){const o=JSON.parse(JSON.stringify(p,(k,v)=>k[0]==='_'?undefined:v));o.chapters.forEach(c=>c.scenes.forEach(s=>{delete s.html;delete s.snapshots}));o.v=3;return o}
const sceneRows=p=>p.chapters.flatMap(c=>c.scenes.map(s=>({id:s.id,pid:p.id,html:s.html||'',snapshots:s.snapshots||[]})));
async function projPut(p){if(p===P&&SIG_PID===p.id&&SIG.size){const now=Date.now();p.chapters.forEach(c=>c.scenes.forEach(s=>{if(SIG.get(s.id)!==sceneSig(s))s.t=now}))}const meta=stripScenes(p),rows=sceneRows(p);const d=await idb();
  await new Promise((res,rej)=>{const t=d.transaction(['projects','scenes'],'readwrite');t.objectStore('projects').put(meta);const ss=t.objectStore('scenes');rows.forEach(r=>ss.put(r));const idx=ss.index('pid').getAllKeys(p.id);idx.onsuccess=()=>{const keep=new Set(rows.map(r=>r.id));idx.result.forEach(k=>{if(!keep.has(k))ss.delete(k)})};t.oncomplete=res;t.onerror=()=>rej(t.error);t.onabort=()=>rej(t.error||new Error('écriture annulée'))});
  if(p===P){if(SIG_PID!==p.id){SIG.clear();SIG_PID=p.id}p.chapters.forEach(c=>c.scenes.forEach(s=>SIG.set(s.id,sceneSig(s))))}}
async function projPutFast(p){if(SIG_PID!==p.id){await projPut(p);return 0}   /* SIG parle d'un autre livre : écriture complète, qui ne touche qu'aux scènes de CE livre */
  const dirty=[];const ids=new Set();const now=Date.now();p.chapters.forEach(c=>c.scenes.forEach(s=>{ids.add(s.id);const g=sceneSig(s);if(SIG.get(s.id)!==g){dirty.push([s,g]);if(SIG.has(s.id)||!s.t)s.t=now}}));const meta=stripScenes(p);const gone=[...SIG.keys()].filter(k=>!ids.has(k));const d=await idb();
  await new Promise((res,rej)=>{const t=d.transaction(['projects','scenes'],'readwrite');t.objectStore('projects').put(meta);const ss=t.objectStore('scenes');dirty.forEach(([s])=>ss.put({id:s.id,pid:p.id,html:s.html||'',snapshots:s.snapshots||[]}));gone.forEach(k=>ss.delete(k));t.oncomplete=res;t.onerror=()=>rej(t.error);t.onabort=()=>rej(t.error||new Error('écriture annulée'))});
  if(SIG_PID===p.id){dirty.forEach(([s,g])=>SIG.set(s.id,g));gone.forEach(k=>SIG.delete(k))}return dirty.length}   /* le livre a pu changer pendant l'écriture : on ne touche alors plus à SIG */
async function projGet(id){const p=await tx('projects','readonly',s=>s.get(id));if(!p)return p;const rows=await tx('scenes','readonly',s=>s.index('pid').getAll(id));const m=new Map(rows.map(r=>[r.id,r]));p._missing=0;
  p.chapters.forEach(c=>c.scenes.forEach(s=>{const r=m.get(s.id);if(r){s.html=r.html;s.snapshots=r.snapshots}else if(p.v===3){s.html=s.html||'';p._missing++}}));return p}
const projAll=()=>tx('projects','readonly',s=>s.getAll());
const projDel=async id=>{await tx('projects','readwrite',s=>s.delete(id));const rows=await tx('scenes','readonly',s=>s.index('pid').getAllKeys(id));await tx('scenes','readwrite',s=>rows.forEach(k=>s.delete(k)));const a=await assetsOf(id);await Promise.all(a.map(x=>assetDel(x.id)));for(const k of ['safety0:'+id,'safety1:'+id,'safety2:'+id])await kvDel(k).catch(()=>{})};
const assetsOf=pid=>tx('assets','readonly',s=>s.index('pid').getAll(pid));
const assetPut=a=>tx('assets','readwrite',s=>s.put(a));
const assetDel=id=>tx('assets','readwrite',s=>s.delete(id));
let ASSETS=new Map();
async function loadAssets(){ASSETS=new Map((await assetsOf(P.id)).map(a=>[a.id,a]))}
async function addAsset(file,kind='illustration'){
  const url=await readFile(file,'url');const data=await shrinkImage(url,1800);
  const dims=await new Promise(r=>{const im=new Image();im.onload=()=>r([im.width,im.height]);im.onerror=()=>r([1200,800]);im.src=data});
  const a={id:uid('a'),pid:P.id,name:file.name.replace(/\.\w+$/,''),kind,caption:'',data,w:dims[0],h:dims[1],t:Date.now()};
  await assetPut(a);ASSETS.set(a.id,a);return a;
}

let P=null; // projet courant

const STATUS=[{k:'idee',l:'Idée'},{k:'brouillon',l:'Brouillon'},{k:'revision',l:'En révision'},{k:'fini',l:'Terminé'}];
const ROLES=['Protagoniste','Narrateur·rice','Intérêt amoureux','Antagoniste','Allié·e','Ami·e proche','Rival·e','Mentor','Famille','Secondaire','Figurant'];
const WORLD_CATS=['Lieu','Groupe / organisation','Institution','Objet','Histoire / passé','Règle du monde','Culture / coutume','Glossaire','Autre'];
const EVENT_TYPES=[{k:'cle',l:'Événement clé',c:'#b8325a'},{k:'rdv',l:'Rendez-vous / rencontre',c:'#c98a12'},{k:'quotidien',l:'Vie quotidienne',c:'#3b6fd4'},{k:'fete',l:'Fête / célébration',c:'#8a4fb0'},{k:'voyage',l:'Voyage / pause',c:'#1a8a7a'},{k:'passe',l:'Passé (avant le récit)',c:'#7a6f80'},{k:'autre',l:'Autre',c:'#607d8b'}];
const REL_TYPES=[{k:'amour',l:'Amour / attirance',c:'#d6456a'},{k:'amitie',l:'Amitié',c:'#1a8a7a'},{k:'rivalite',l:'Rivalité',c:'#d07a2a'},{k:'famille',l:'Famille',c:'#3b6fd4'},{k:'allie',l:'Alliance',c:'#c98a12'},{k:'ex',l:'Ex',c:'#8a4fb0'},{k:'conflit',l:'Conflit / ennemi',c:'#b8322e'},{k:'mentor',l:'Mentor',c:'#4a5a66'},{k:'autre',l:'Autre',c:'#9e9e9e'}];

/* ---- structures narratives ---- */
const _bt=(p,l,d,at)=>({p,l,d,at,k:(p+'|'+l).normalize('NFD').replace(/[^\w]+/g,'').toLowerCase()});
const STRUCTS={
 quinaire:{l:'Schéma narratif (5 étapes)',d:'La structure classique enseignée à l’école : simple et universelle.',beats:[_bt('Début','Situation initiale','Le monde du personnage avant que tout change.',.03),_bt('Début','Élément perturbateur','L’événement qui rompt l’équilibre.',.12),_bt('Milieu','Péripéties','Les actions, obstacles et rebondissements.',.5),_bt('Fin','Élément de résolution','Ce qui dénoue la situation.',.88),_bt('Fin','Situation finale','Le nouvel équilibre.',.98)]},
 troisactes:{l:'Trois actes',d:'La structure dramatique la plus répandue, au cinéma comme en roman.',beats:[_bt('Acte I','Accroche','Une première scène qui donne envie de continuer.',.01),_bt('Acte I','Élément déclencheur','L’événement qui lance l’histoire.',.1),_bt('Acte I','Premier tournant','Le héros s’engage : plus de retour possible.',.25),_bt('Acte II','Montée des obstacles','Les difficultés s’accumulent.',.37),_bt('Acte II','Point médian','Une révélation ou un renversement change la donne.',.5),_bt('Acte II','Crise','Tout semble perdu.',.75),_bt('Acte III','Climax','La confrontation finale.',.9),_bt('Acte III','Dénouement','Les conséquences, le nouvel ordre.',.98)]},
 romance:{l:'Romance en 4 temps',d:'Inspirée de « Romancing the Beat » (Gwen Hayes), pensée pour les histoires d’amour.',beats:[_bt('1. Mise en place','Présentation · le manque','On découvre le personnage A et ce qui manque à sa vie.',.02),_bt('1. Mise en place','Présentation de B','Le personnage B, sa blessure et son monde.',.05),_bt('1. Mise en place','Rencontre','La rencontre qui déclenche tout.',.1),_bt('1. Mise en place','Résistance / déni','Les raisons pour lesquelles ça ne peut pas marcher.',.15),_bt('1. Mise en place','Contrainte','Une situation qui les oblige à se côtoyer.',.2),_bt('2. Tomber amoureux','Point de non-retour','Ils s’engagent dans la relation malgré eux.',.25),_bt('2. Tomber amoureux','Approfondissement','Complicité, confidences, vulnérabilité.',.35),_bt('2. Tomber amoureux','Premier baiser / moment fort','L’attirance devient indéniable.',.45),_bt('2. Tomber amoureux','Point médian','Faux bonheur : tout semble possible… presque.',.5),_bt('3. Recul','Doutes','Les blessures reprennent le dessus.',.6),_bt('3. Recul','Repli','L’un ou les deux se protègent, mentent, s’éloignent.',.7),_bt('3. Recul','Rupture / crise','Le moment noir : tout semble perdu.',.75),_bt('4. Se battre pour l’amour','Nuit noire de l’âme','Chacun affronte sa blessure seul.',.8),_bt('4. Se battre pour l’amour','Prise de conscience','Ce qui compte vraiment devient clair.',.85),_bt('4. Se battre pour l’amour','Grand geste','Une preuve d’amour qui coûte quelque chose.',.92),_bt('4. Se battre pour l’amour','Fin heureuse','Le couple choisit l’avenir ensemble.',.98)]},
 heros:{l:'Voyage du héros (12 étapes)',d:'D’après Christopher Vogler et Joseph Campbell, idéal pour l’aventure et la fantasy.',beats:[_bt('Départ','Monde ordinaire','Le héros dans son quotidien.',.02),_bt('Départ','Appel de l’aventure','Un problème ou une proposition surgit.',.08),_bt('Départ','Refus de l’appel','Le héros hésite, a peur.',.12),_bt('Départ','Rencontre du mentor','Un guide lui donne confiance ou un outil.',.17),_bt('Départ','Passage du seuil','Il entre dans le monde inconnu.',.25),_bt('Initiation','Épreuves, alliés, ennemis','Il apprend les règles du nouveau monde.',.35),_bt('Initiation','Approche','Préparation avant le grand danger.',.45),_bt('Initiation','Épreuve suprême','Confrontation avec la mort ou la plus grande peur.',.55),_bt('Initiation','Récompense','Il saisit ce qu’il cherchait.',.65),_bt('Retour','Chemin du retour','Les conséquences le rattrapent.',.75),_bt('Retour','Résurrection','Ultime épreuve, transformation.',.9),_bt('Retour','Retour avec l’élixir','Il revient changé, porteur de quelque chose.',.98)]},
 savethecat:{l:'Save the Cat (15 temps)',d:'La méthode de Blake Snyder, adaptée au roman par Jessica Brody : très précise.',beats:[_bt('Acte I','Image d’ouverture','Un instantané du héros avant le changement.',.01),_bt('Acte I','Thème énoncé','Quelqu’un énonce la leçon que le héros devra apprendre.',.05),_bt('Acte I','Mise en place','Le monde, les personnages, ce qui cloche.',.07),_bt('Acte I','Catalyseur','L’événement qui bouleverse tout.',.1),_bt('Acte I','Débat','Le héros hésite.',.15),_bt('Acte II','Entrée dans l’acte II','Il fait un choix et change de monde.',.2),_bt('Acte II','Histoire B','Une relation secondaire qui porte le thème.',.22),_bt('Acte II','Promesse du concept','Ce que le lecteur est venu chercher.',.35),_bt('Acte II','Point médian','Fausse victoire ou fausse défaite.',.5),_bt('Acte II','Les méchants se rapprochent','La pression monte de l’extérieur et de l’intérieur.',.62),_bt('Acte II','Tout est perdu','Le pire moment.',.75),_bt('Acte II','Nuit noire de l’âme','Le héros touche le fond.',.8),_bt('Acte III','Entrée dans l’acte III','La solution apparaît.',.82),_bt('Acte III','Final','Le héros applique ce qu’il a appris.',.9),_bt('Acte III','Image finale','Le miroir de l’image d’ouverture.',.99)]},
 septpoints:{l:'Structure en 7 points',d:'Méthode de Dan Wells : on part de la fin pour construire le début.',beats:[_bt('Début','Accroche','L’état de départ, opposé à la fin.',.02),_bt('Début','Premier tournant','L’élément qui lance le conflit.',.2),_bt('Milieu','Premier pincement','L’antagoniste fait pression.',.37),_bt('Milieu','Point médian','Le héros passe de la réaction à l’action.',.5),_bt('Milieu','Second pincement','Coup dur : tout s’effondre.',.62),_bt('Fin','Second tournant','Le héros obtient la dernière pièce du puzzle.',.8),_bt('Fin','Résolution','Le climax et l’état final.',.97)]},
 kisho:{l:'Kishōtenketsu (4 temps)',d:'Structure d’origine asiatique, sans conflit central : idéale pour les récits intimistes.',beats:[_bt('Ki','Introduction','Les personnages et leur monde.',.1),_bt('Shō','Développement','On approfondit, sans rupture.',.35),_bt('Ten','Retournement','Un élément inattendu change le regard.',.65),_bt('Ketsu','Conclusion','Les éléments se rejoignent.',.95)]},
 libre:{l:'Ma propre structure',d:'Crée tes propres étapes.',beats:[]},
};
const structBeats=()=>P.structure==='libre'?(P.customBeats||[]):(STRUCTS[P.structure]||STRUCTS.troisactes).beats;
/* ---- genres ---- */
const TR=(k,l,c)=>({k,l,c});
const GENRES={
 contemporain:{l:'Roman contemporain / littérature générale',struct:'troisactes',tracks:[TR('t','Tension / enjeux','#7a5a8c'),TR('e','Intensité émotionnelle','#d6456a')],tropes:['Retour aux sources','Secret de famille','Deuil','Quête d’identité','Huis clos','Roman choral','Passage à l’âge adulte','Rédemption','Choc des cultures','Seconde chance'],duo:'Deux personnages à suivre',fields:[]},
 romance:{l:'Romance',struct:'romance',tracks:[TR('t','Tension / enjeux','#7a5a8c'),TR('r','Tension romantique','#d6456a')],tropes:['Rivals to lovers','Friends to lovers','Enemies to lovers','Slow burn','Fake dating','Forced proximity','Grumpy × sunshine','Seconde chance','Un seul lit','Triangle amoureux','Relation secrète','Frère / sœur du meilleur ami','Colocation','Différence de milieu social','Il·elle tombe en premier','Jalousie','Malentendu'],duo:'Le couple',fields:[]},
 fantasy:{l:'Fantasy / merveilleux',struct:'heros',tracks:[TR('t','Tension / danger','#7a5a8c'),TR('e','Émerveillement / magie','#3b6fd4')],tropes:['L’élu·e','Mentor qui disparaît','Quête d’un objet','Prophétie','Magie à prix','Royaume en guerre','Compagnons de route','Le méchant a raison','Monde caché','Ascension du héros ordinaire'],duo:'Deux personnages à suivre',fields:['Espèce / peuple','Pouvoirs, magie','Allégeance','Arme / objet fétiche']},
 thriller:{l:'Thriller / policier',struct:'troisactes',tracks:[TR('t','Suspense / danger','#7a5a8c'),TR('m','Mystère (questions ouvertes)','#c98a12')],tropes:['Narrateur peu fiable','Course contre la montre','Huis clos','Enquêteur abîmé','Coupable insoupçonné','Fausse piste','Twist final','Chat et souris','Disparition','Cold case'],duo:'Enquêteur et suspect',fields:['Mobile','Alibi','Secret','Lien avec l’intrigue principale']},
 sf:{l:'Science-fiction',struct:'troisactes',tracks:[TR('t','Tension / danger','#7a5a8c'),TR('e','Découverte / vertige','#1a8a7a')],tropes:['Premier contact','Dystopie','IA consciente','Voyage dans le temps','Colonisation','Survie','Rébellion','Monde post-apocalyptique','Transhumanisme'],duo:'Deux personnages à suivre',fields:['Origine / planète','Rôle, rang','Technologie, augmentations']},
 jeunesse:{l:'Jeunesse / young adult',struct:'troisactes',tracks:[TR('t','Tension / enjeux','#7a5a8c'),TR('e','Émotion','#d6456a')],tropes:['Nouvelle école','Bande d’amis','Premier amour','Secret à garder','Passage à l’âge adulte','Parents absents','Compétition','Harcèlement surmonté'],duo:'Deux personnages à suivre',fields:['Classe / niveau','Passion, hobby','Meilleur·e ami·e']},
 historique:{l:'Roman historique',struct:'troisactes',tracks:[TR('t','Tension / enjeux','#7a5a8c'),TR('e','Intensité émotionnelle','#d6456a')],tropes:['Destin pris dans la grande Histoire','Secret de famille','Amour impossible','Ascension sociale','Guerre et résistance','Personnage réel croisé'],duo:'Deux personnages à suivre',fields:['Classe sociale','Métier','Rapport aux événements historiques']},
 horreur:{l:'Horreur / fantastique',struct:'troisactes',tracks:[TR('t','Peur / menace','#7a5a8c'),TR('m','Mystère','#c98a12')],tropes:['Maison hantée','Malédiction','Le monstre invisible','Survivant final','Folie ou réalité ?','Petite ville qui cache quelque chose'],duo:'Deux personnages à suivre',fields:['Peur intime','Lien avec la menace']},
};
const genreOf=()=>GENRES[P.genreKey]||GENRES.contemporain;
const FIELD_PRESETS={'Sport':['Sport / poste','Numéro','Équipe / club','Style de jeu, forces, faiblesses'],'Études / travail':['Études ou métier','Lieu de travail / d’études','Ambition professionnelle'],'Fantasy':GENRES.fantasy.fields,'Enquête':GENRES.thriller.fields,'Science-fiction':GENRES.sf.fields};
const MODULES=[['plan','Tableau de liège'],['personnages','Personnages'],['relations','Carte des relations'],['univers','Univers'],['chronologie','Chronologie'],['structure','Structure & intrigue'],['notes','Notes & idées']];
const PIPE=[
 {k:'prep',l:'Préparation',d:'Poser les fondations sans s’y perdre : on peut commencer à écrire avant d’avoir tout prévu.',tasks:['Formuler l’idée en une phrase (logline)','Créer les personnages principaux','Choisir une structure ou esquisser un plan','Définir les lieux clés']},
 {k:'draft',l:'Premier jet',d:'Écrire jusqu’au mot « fin » sans corriger. Un premier jet a le droit d’être imparfait.',tasks:['Écrire le début','Atteindre le milieu','Écrire la fin','Tenir un rythme régulier (objectif quotidien)']},
 {k:'rest',l:'Repos et relecture d’ensemble',d:'Laisser reposer le texte 2 à 4 semaines, puis le relire d’une traite comme un lecteur.',tasks:['Laisser reposer au moins deux semaines','Relire tout le manuscrit d’une traite','Noter les problèmes de structure et de personnages (Notes)']},
 {k:'rewrite',l:'Réécriture',d:'Les grands chantiers : structure, cohérence, arcs des personnages, rythme.',tasks:['Vérifier la structure (onglet Structure)','Vérifier la chronologie','Retravailler les arcs des personnages','Couper les scènes qui n’apportent rien']},
 {k:'style',l:'Travail du style',d:'Scène par scène, avec l’outil Relecture : répétitions, rythme, clichés, dialogues.',tasks:['Passer chaque chapitre dans la relecture','Corriger les fautes probables','Retravailler les dialogues','Lecture à voix haute des scènes clés']},
 {k:'beta',l:'Bêta-lecture',d:'Faire lire à 3 à 5 lecteurs de confiance et intégrer leurs retours.',tasks:['Choisir les bêta-lecteurs','Envoyer le manuscrit (export Word ou EPUB)','Recueillir les retours','Intégrer les retours pertinents']},
 {k:'final',l:'Correction finale',d:'Orthographe, grammaire, typographie : le texte doit être impeccable.',tasks:['Corriger la typographie (un clic dans Relecture)','Relecture orthographique complète','Faire relire par une autre personne','Vérifier la mise en page de l’export']},
 {k:'pub',l:'Publication',d:'Envoi aux maisons d’édition, ou autoédition.',tasks:['Rédiger la quatrième de couverture et le synopsis','Préparer le manuscrit au format éditeur','Lister les maisons d’édition ciblées','Envoyer les soumissions']},
];

function newProject(title='Mon roman',author='',genreKey='contemporain'){
  const c1=uid('c'),s1=uid('s');
  return migrate({id:uid('p'),title,author,subtitle:'',genreKey,createdAt:Date.now(),
    chapters:[{id:c1,title:'Chapitre 1',part:'',summary:'',scenes:[{id:s1,title:'Scène 1',html:'',status:'brouillon'}]}],
    characters:[],relations:[],world:[],events:[],notes:[],tropes:[],stats:{daily:{}}});
}
function applyGenre(p,key){const g=GENRES[key]||GENRES.contemporain;p.genreKey=key;p.genre=g.l;p.structure=g.struct;p.tracks=g.tracks.map(t=>({...t}));p.cfields=(p.cfields||[]).filter(f=>f.v);g.fields.forEach(l=>{if(!p.cfields.some(f=>f.l===l))p.cfields.push({id:uid('f'),l})})}
function migrate(p){
  p.settings=Object.assign({goalTotal:70000,goalDaily:500,deadline:'',theme:'light',font:'Literata',fontSize:20,width:720,lh:1.75,indent:true,justify:false,autoTypo:true,typewriter:false,dim:false,hl:'none',wpp:250,repWindow:60,ignore:'',gcd:true,navMini:false,modules:{}},p.settings||{});
  MODULES.forEach(([k])=>{if(p.settings.modules[k]==null)p.settings.modules[k]=true});
  if(!p.genreKey){const g=(p.genre||'').toLowerCase();p.genreKey=/romance/.test(g)?'romance':/fantasy/.test(g)?'fantasy':/thriller|polic/.test(g)?'thriller':'contemporain'}
  if(!p.tracks){const g=GENRES[p.genreKey]||GENRES.contemporain;p.tracks=g.tracks.map(t=>({...t}))}
  if(!p.structure)p.structure=(GENRES[p.genreKey]||GENRES.contemporain).struct;
  p.cfields=p.cfields||(GENRES[p.genreKey]?.fields||[]).map(l=>({id:uid('f'),l}));
  p.customBeats=p.customBeats||[];
  p.stats=p.stats||{daily:{}};p.stats.daily=p.stats.daily||{};
  ['characters','relations','world','events','notes','tropes'].forEach(k=>p[k]=p[k]||[]);
  p.meta=p.meta||{};p.pitch=p.pitch||{};p.betas=p.betas||[];p.subs=p.subs||[];
  p.pipe=p.pipe||{};PIPE.forEach(st=>{if(!p.pipe[st.k])p.pipe[st.k]={tasks:st.tasks.map(t=>({t,d:false})),due:'',done:false}});
  p.characters.forEach(c=>{c.cf=c.cf||{};[['vPos','Sport / poste'],['vNum','Numéro'],['vTeam','Équipe / club'],['vStyle','Style de jeu, forces, faiblesses'],['study','Études ou métier']].forEach(([k,l])=>{if(c[k]){let f=p.cfields.find(x=>x.l===l);if(!f){f={id:uid('f'),l};p.cfields.push(f)}c.cf[f.id]=c[k];delete c[k]}})});
  p.chapters.forEach(c=>{c.scenes=c.scenes||[];c.scenes.forEach(s=>{s.snapshots=s.snapshots||[];s.chars=s.chars||[];s.tags=s.tags||[];s.status=s.status||'brouillon';s.html=s.html||'';s.tk=s.tk||{};if(s.tr!=null){if(s.td)s.tk.t=s.td;if(s.tr)s.tk.r=s.tr;delete s.tr;delete s.td}s.comments=s.comments||[];s.ign=s.ign||[]})});
  if(!p.tracks.some(t=>t.k==='r')&&p.chapters.some(c=>c.scenes.some(s=>s.tk.r)))p.tracks.push({k:'r',l:'Tension romantique',c:'#d6456a'});
  return p;
}
/* ---- accès ---- */
const allScenes=()=>{const o=[];P.chapters.forEach((c,ci)=>c.scenes.forEach((s,si)=>o.push({s,c,ci,si,idx:o.length})));return o};
const findScene=id=>allScenes().find(x=>x.s.id===id);
const chOf=id=>P.chapters.find(c=>c.scenes.some(s=>s.id===id));
const charById=id=>P.characters.find(c=>c.id===id);
const chLabel=(c,i)=>c.title||('Chapitre '+(i+1));
const modOn=k=>P.settings.modules[k]!==false;
/* ---- texte ---- */
const _tpl=document.createElement('template');
function htmlParas(html){
  _tpl.innerHTML=html||'';const out=[];
  const walk=n=>{for(const el of n.childNodes){if(el.nodeType===3){const t=el.textContent.trim();if(t)out.push(t)}else if(el.nodeType===1){if(el.tagName==='FIGURE')continue;if(/^(P|DIV|H\d|BLOCKQUOTE|LI)$/.test(el.tagName)){const t=el.textContent;if(t.trim())out.push(t)}else if(el.tagName!=='BR')walk(el)}}};
  walk(_tpl.content);return out;
}
function sceneParas(s){if(s._c&&s._c.h===s.html)return s._c.p;const p=htmlParas(s.html);s._c={h:s.html,p,w:null};return p}
const WRE=/[\p{L}\p{N}]+(?:[’'\-][\p{L}\p{N}]+)*/gu;
const wc=t=>{if(!t)return 0;const m=t.match(WRE);return m?m.length:0};
function sceneWords(s){sceneParas(s);if(s._c.w==null)s._c.w=wc(s._c.p.join(' '));return s._c.w}
const chWords=c=>c.scenes.reduce((a,s)=>a+sceneWords(s),0);
const totalWords=()=>P.chapters.reduce((a,c)=>a+chWords(c),0);
const sceneText=s=>sceneParas(s).join('\n');

/* ---- sauvegarde ---- */
let _saveT=null,_bkT=null;
function setSave(state,msg){const el=$('#savestate');if(!el)return;el.className='savestate '+(state||'');$('span',el).textContent=msg}
function touch(){if(!P)return;P.updatedAt=Date.now();setSave('busy','Enregistrement…');clearTimeout(_saveT);_saveT=setTimeout(saveNow,700)}
let _saveQ=Promise.resolve();
function saveNow(){clearTimeout(_saveT);_saveT=null;if(!P)return _saveQ;const p=P,suite=()=>p===P?_saveNow():projPut(p).catch(e=>console.error(e));return _saveQ=_saveQ.then(suite,suite)}
async function _saveNow(){
  if(!P)return;
  try{trackWords();if(SIG_PID===P.id&&SIG.size)await projPutFast(P);else await projPut(P);setSave('','Enregistré');safetyCopy();
    clearTimeout(_bkT);_bkT=setTimeout(()=>autoBackup(),20000);
    window.onSaved&&onSaved();window.SYNC&&SYNC.soon();
  }catch(e){console.error(e);setSave('err','Erreur d’enregistrement');toast('Impossible d’enregistrer : '+e.message+'. Télécharge une sauvegarde par précaution.')}
}
function trackWords(){
  const tot=totalWords(),d=P.stats.daily,k=dayKey();
  if(P.stats.last==null)P.stats.last=tot;
  const delta=tot-P.stats.last;
  if(!d[k])d[k]={a:0,n:0,t:tot};
  if(delta!==0){if(Math.abs(delta)<=2500){d[k].n+=delta;if(delta>0)d[k].a+=delta}P.stats.last=tot}
  d[k].t=tot;
}
/* ---- sauvegarde automatique dans un dossier ---- */
const fsOK=()=>'showDirectoryPicker'in window;
async function chooseBackupDir(){
  if(!fsOK()){toast('Ton navigateur ne permet pas d’écrire dans un dossier. Utilise Chrome ou Edge, ou télécharge des sauvegardes.');return false}
  try{const h=await showDirectoryPicker({id:'atelier-backup',mode:'readwrite',startIn:'documents'});await kvSet('dir:'+P.id,h);P.meta.backupDir=h.name;touch();await autoBackup(true);return true}
  catch(e){if(e.name!=='AbortError')toast('Dossier non accessible : '+e.message);return false}
}
async function backupPerm(ask){const h=await kvGet('dir:'+P.id).catch(()=>null);if(!h)return null;let p=await h.queryPermission({mode:'readwrite'});if(p!=='granted'&&ask)p=await h.requestPermission({mode:'readwrite'});return p==='granted'?h:false}
async function backupJSON(withAssets=true){const assets=withAssets?await assetsOf(P.id):[];return JSON.stringify({app:'atelier-ecriture',version:APPV,exportedAt:new Date().toISOString(),project:P,assets},(k,v)=>k[0]==='_'?undefined:v)}
async function autoBackup(ask=false){
  if(!P)return;let h;try{h=await backupPerm(ask)}catch(e){h=null}
  if(h===false){window.renderBanner&&renderBanner();return}
  if(!h)return;
  try{
    const name=safeName(P.title);const data=await backupJSON();
    const f=await h.getFileHandle(name+' - sauvegarde.atelier.json',{create:true});const w=await f.createWritable();await w.write(data);await w.close();
    const sub=await h.getDirectoryHandle('Historique',{create:true});const f2=await sub.getFileHandle(name+' '+dayKey()+'.atelier.json',{create:true});const w2=await f2.createWritable();await w2.write(data);await w2.close();
    P.meta.lastBackup=Date.now();await projPutFast(P);window.renderBanner&&renderBanner();
  }catch(e){console.warn('backup',e)}
}
async function downloadBackup(){const name=safeName(P.title)+' '+dayKey()+'.atelier.json',data=await backupJSON();
  const f=new File([data],name,{type:'application/json'});
  if(/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.maxTouchPoints>1&&/Macintosh/.test(navigator.userAgent))){try{if(navigator.canShare&&navigator.canShare({files:[f]})){await navigator.share({files:[f],title:'Sauvegarde de '+P.title});P.meta.lastBackup=Date.now();touch();window.renderBanner&&renderBanner();return}}catch(e){if(e.name==='AbortError')return}}
  download(name,f);P.meta.lastBackup=Date.now();touch();window.renderBanner&&renderBanner()}
/* copie de sécurité interne : une par jour, trois jours glissants */
let _safeDay=null;
async function safetyCopy(){if(!P||_safeDay===dayKey())return;const k0='safety0:'+P.id;const cur=await kvGet(k0).catch(()=>null);if(cur&&cur.day===dayKey()){_safeDay=dayKey();return}
  _safeDay=dayKey();try{const c1=await kvGet('safety1:'+P.id).catch(()=>null);if(c1)await kvSet('safety2:'+P.id,c1);if(cur)await kvSet('safety1:'+P.id,cur);await kvSet(k0,{day:dayKey(),t:Date.now(),words:totalWords(),json:await backupJSON(false)})}catch(e){console.warn('safety',e)}}
async function safetyList(pid){const o=[];for(const i of [0,1,2]){const c=await kvGet('safety'+i+':'+pid).catch(()=>null);if(c)o.push({slot:i,day:c.day,t:c.t,words:c.words})}return o}
async function safetyRestore(pid,slot){const c=await kvGet('safety'+slot+':'+pid);if(!c)return null;const j=JSON.parse(c.json);const p=migrate(j.project);await projPut(p);return p}
async function importBackup(file){
  const txt=await readFile(file);let j;try{j=JSON.parse(txt)}catch(e){toast('Fichier illisible.');return null}
  /* sauvegarde complète (tous les livres) : rangés sans jamais écraser un livre déjà là, après une copie de sécurité */
  if(Array.isArray(j.livres)){const l=j.livres.filter(x=>x&&x.project&&Array.isArray(x.project.chapters));if(!l.length){toast('Ce fichier ne contient aucun livre.');return null}const r=await DEM.recoitTout(l),c=r.filter(x=>x.etat==='copie').length;toast(plural(r.length,'livre')+' dans la sauvegarde'+(c?' · '+c+' en copie, car déjà présent sous une autre version':'')+'.',null,null,6000);return projGet(r[0].id)}
  let p=j.project||j;if(!p||!p.chapters){toast('Ce fichier n’est pas une sauvegarde de l’atelier.');return null}
  const ex=await projGet(p.id);const oldId=p.id;
  if(ex){const keep=await ask('Ce livre existe déjà','« '+ex.title+' » est déjà présent. Le remplacer par la sauvegarde ? Sinon, la sauvegarde sera ouverte comme une copie.',{ok:'Remplacer'});if(!keep){p=copieLivre(p);p.title+=' (copie)'}}
  migrate(p);await projPut(p);
  if(p.id===oldId){for(const a of (j.assets||[]))await assetPut({...a,pid:p.id})}else await cloneAssets(j.assets||[],p);
  return p;
}
/* copie d'un livre : nouvel identifiant pour le livre ET pour chaque scène (et partout où elles sont citées).
   Les scènes sont rangées par identifiant : avec les mêmes, la copie prendrait le texte de l'original. */
function copieLivre(p){const m=new Map();p.chapters.forEach(c=>c.scenes.forEach(s=>m.set(s.id,uid('s'))));const q=JSON.parse(JSON.stringify(p,(k,v)=>k[0]==='_'?undefined:v).replace(/"([A-Za-z0-9_-]+)"/g,(x,id)=>m.has(id)?'"'+m.get(id)+'"':x));q.id=uid('p');return q}
async function cloneAssets(list,p){const map={};for(const a of list){const n=uid('a');map[a.id]=n;await assetPut({...a,id:n,pid:p.id})}
  if(!list.length)return;p.chapters.forEach(c=>c.scenes.forEach(s=>{s.html=s.html.replace(/data-a="([^"]+)"/g,(m,id)=>map[id]?`data-a="${map[id]}"`:m);s.snapshots.forEach(v=>v.html=v.html.replace(/data-a="([^"]+)"/g,(m,id)=>map[id]?`data-a="${map[id]}"`:m))}));for(const k of['cover','coverBack','couvRendu'])if(map[p.meta[k]])p.meta[k]=map[p.meta[k]];for(const k of['cad_avant','cad_arriere']){const c=p.meta.couv&&p.meta.couv[k];if(c&&map[c.id])c.id=map[c.id]}await projPut(p)}
/* ---- versions ---- */
function snapshot(s,label){const last=s.snapshots[0];if(last&&last.html===s.html)return false;s.snapshots.unshift({t:Date.now(),html:s.html,label:label||'',w:sceneWords(s)});if(s.snapshots.length>40)s.snapshots.length=40;return true}
