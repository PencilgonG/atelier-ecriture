/* ================== PROJET D'EXEMPLE ================== */
function demoProject(){
  const p=newProject('Au-dessus du filet','Exemple');applyGenre(p,'romance');p.genre='Romance New Adult';FIELD_PRESETS['Sport'].concat(FIELD_PRESETS['Études / travail'].slice(0,1)).forEach(l=>p.cfields.push({id:uid('f'),l}));const FL=l=>p.cfields.find(f=>f.l===l).id;p.subtitle='Projet de démonstration : supprime-le quand tu veux';p.meta.demo=true;
  const C=(name,o)=>{const c={id:uid('h'),name,aliases:'',color:COLORS[0],cf:{},...o};[['vPos','Sport / poste'],['vNum','Numéro'],['vTeam','Équipe / club'],['study','Études ou métier']].forEach(([k,l])=>{if(c[k]){c.cf[FL(l)]=(k==='vPos'?'Volley · ':'')+c[k];delete c[k]}});return c};
  const ines=C('Inès Morel',{role:'Protagoniste',pron:'elle',color:'#e8385a',age:'21 ans',study:'STAPS, troisième année',vPos:'passeuse',vNum:'7',vTeam:'Section féminine de l’université',want:'Être sélectionnée en équipe de France universitaire.',need:'Accepter de compter sur quelqu’un d’autre qu’elle-même.',wound:'Écartée de son club à 17 ans après une blessure au genou.',fear:'Qu’on la quitte dès qu’elle cesse d’être utile.',look:'Petite pour une volleyeuse, queue de cheval haute, genouillère noire au genou gauche qu’elle ne quitte jamais.',voice:'Phrases courtes, ironie sèche, dit « exactement » quand elle a raison.'});
  const noah=C('Noah Delcourt',{role:'Intérêt amoureux',pron:'il',color:'#3567d6',age:'22 ans',study:'École d’ingénieurs, mécanique',vPos:'réceptionneur-attaquant',vNum:'12',vTeam:'Section masculine (capitaine)',want:'Finir ses études sans décevoir son père.',need:'Comprendre qu’il a le droit de vouloir quelque chose pour lui.',wound:'Son frère aîné, ancien espoir du volley, a tout arrêté du jour au lendemain.',fear:'Ressembler à son frère.',look:'Grand, yeux gris très clairs, toujours un élastique au poignet.',voice:'Calme, poli, fuit les conflits par l’humour.'});
  const cam=C('Camille Ferrand',{role:'Ami·e proche',pron:'elle',color:'#11897a',vPos:'libéro',vNum:'1',aliases:'Cam',want:'Que son amie arrête de tout porter seule.'});
  const vas=C('Coach Vasseur',{role:'Mentor',pron:'il',color:'#455a64',aliases:'Vasseur',vPos:'entraîneur'});
  p.characters=[ines,noah,cam,vas];
  p.relations=[{id:uid('r'),a:ines.id,b:noah.id,type:'amour',label:'rivaux → partenaires',evo:'Hostilité, puis confiance sur le terrain, puis attirance.'},{id:uid('r'),a:ines.id,b:cam.id,type:'amitie',label:'meilleures amies'},{id:uid('r'),a:noah.id,b:vas.id,type:'mentor',label:'le coach croit en lui'},{id:uid('r'),a:ines.id,b:vas.id,type:'mentor',label:''}];
  const gym={id:uid('w'),name:'Gymnase Coubertin',cat:'Lieu',desc:'Le gymnase de l’université. Parquet qui grince près du poteau gauche, odeur de gomme chaude et de désinfectant, néons dont un clignote toujours. Les gradins côté fenêtres sont les seuls où il fait chaud en hiver.'};
  p.world=[gym,{id:uid('w'),name:'Tournoi 4×4 mixte',cat:'Histoire / passé',desc:'Nouveau tournoi universitaire : équipes mixtes de quatre, finale nationale en avril.'},{id:uid('w'),name:'Passe arrière',cat:'Glossaire',desc:'Passe donnée par-dessus la tête, vers l’arrière, sans voir l’attaquant : exige une confiance totale.'}];
  p.events=[{id:uid('e'),title:'Rentrée universitaire',date:'2025-09-01',type:'quotidien',notes:''},{id:uid('e'),title:'Premier tournoi de qualification',date:'2025-10-04',type:'cle',notes:'Gymnase de Lyon'},{id:uid('e'),title:'Partiels du premier semestre',date:'2025-12-15',end:'2025-12-19',type:'quotidien',notes:''},{id:uid('e'),title:'Soirée d’intégration STAPS',date:'2025-09-20',type:'fete',notes:''},{id:uid('e'),title:'Blessure au genou d’Inès',date:'2021-03-14',type:'passe',notes:'Elle quitte son club.'}];
  p.tropes=[{name:'Rivals to lovers',on:true,notes:'La rivalité vient d’un créneau de gymnase volé.'},{name:'Forced proximity',on:true,notes:'Entraînements à deux, sept heures du matin.'},{name:'Slow burn',on:true,notes:''}];
  const T=[
   ['Le gymnase',[
    ['Le créneau volé',ines,'Rencontre','2025-09-08','soir',2,4,`Le gymnase sentait la gomme chaude et le désinfectant. Inès posa son sac contre le mur, sortit le filet de son étui et commença à le tendre entre les deux poteaux. Lundi, dix-neuf heures : le créneau des filles. Elle l'avait réservé en juin, elle avait la feuille signée dans sa poche.
Elle entendit les rires avant de voir les garçons. Ils entrèrent par la porte du fond, sept ou huit, ballons sous le bras, comme si la salle leur appartenait.
- Désolé, on a le terrain ce soir, lança le plus grand sans même la regarder.
Inès sentit la colère lui monter aux joues. Elle déplia lentement la feuille et la lui tendit.
- Lis. Lundi, dix-neuf heures. Section féminine.
Il prit le papier, le lut, le retourna. Il avait des yeux gris, très clairs, et un sourire en coin qui l'agaça immédiatement.
- Noah, dit-il en lui rendant la feuille. Et ton papier date de juin. Le planning a changé vendredi.`],
    ['Deux équipes, un terrain',noah,'Présentation de B','2025-09-08','soir',3,3,`Noah n'avait pas prévu de se disputer avec une passeuse le premier soir. Il avait prévu de s'échauffer, de faire tourner l'attaque, et de rentrer tôt pour réviser son partiel de mécanique.
Elle ne lâchait rien. Elle se tenait au milieu du terrain, les bras croisés, et il réalisa qu'elle ne partirait pas.
- On coupe le terrain en deux, proposa-t-il. Vous prenez le côté des gradins.
- On prend le côté des gradins, et vous ne touchez pas à nos ballons.
Il hocha la tête. Derrière lui, Malik siffla doucement. Noah l'ignora. Il regarda la fille retourner vers son équipe, la queue de cheval qui battait entre ses omoplates, et il se demanda pourquoi il avait cédé si vite.`]]],
   ['La convocation',[
    ['Le bureau du coach',ines,'Contrainte','2025-09-12','midi',4,5,`Le coach Vasseur les attendait dans son bureau, une tasse de café froid entre les mains. Il ne perdit pas de temps.
- La fédération universitaire ouvre un tournoi mixte en quatre contre quatre. Finale en avril. Je veux une équipe. Je veux la meilleure passeuse de la fac et le meilleur attaquant.
Inès regarda Noah. Noah regarda le plafond.
- Hors de question, dirent-ils en même temps.
Vasseur sourit pour la première fois de la semaine. Il fit glisser deux feuilles sur le bureau.
- Entraînement mardi et jeudi, sept heures du matin. Vous avez le terrain entier. Pour une fois, vous n'aurez pas à le partager...`],
    ['Sept heures du matin',noah,'Résistance','2025-09-16','matin',5,4,`À sept heures moins cinq, il faisait encore nuit. Noah trouva Inès assise sur le banc, les genoux contre la poitrine, un gobelet de thé fumant entre les doigts. Elle ne leva pas les yeux.
- Tu es en retard, dit-elle.
- Il est sept heures moins cinq.
- Exactement.
Ils commencèrent sans un mot de plus. Elle lui envoya une première passe, haute, parfaite, et il la manqua. La deuxième aussi. À la troisième, le ballon partit dans le filet.
- Tu frappes avant que la balle soit en haut, observa-t-elle. Tu ne me fais pas confiance.
Il voulut répondre, mais elle avait raison, et c'était bien ça le pire.`]]],
   ['Le premier tournoi',[
    ['Quatorze partout',ines,'Point de non-retour','2025-10-04','après-midi',7,8,`Le gymnase de Lyon vibrait sous les pieds des supporters. Inès essuya ses paumes moites sur son short. Quatorze partout, troisième set.
Elle croisa le regard de Noah de l'autre côté du filet. Il hocha la tête, presque imperceptiblement. Elle savait ce qu'il voulait : la passe arrière, celle qu'ils ratent depuis trois semaines.
Le service adverse arriva, flottant, vicieux. Camille plongea, le ballon remonta, et Inès sentit le temps s'arrêter. Elle lâcha la balle derrière sa tête sans regarder. Noah était déjà en l'air.
Le bruit de l'impact résonna dans toute la salle.
Quand il retomba, il se retourna vers elle, et pour la première fois, il ne souriait pas en coin. Il souriait vraiment.`]]]];
  p.chapters=T.map(([ct,sc],ci)=>({id:uid('c'),title:ct,part:ci===0?'Partie I · Le terrain':'',summary:'',scenes:sc.map(([t,pov,beat,date,time,tr,td,txt])=>({id:uid('s'),title:t,pov:pov.id,beat:(STRUCTS.romance.beats.find(x=>x.l.startsWith(beat))||{}).k,date,time,place:gym.id,status:ci<2?'revision':'brouillon',chars:[ines.id,noah.id],tags:[],snapshots:[],summary:'',tk:{t:td,r:tr},comments:[],ign:[],html:txt.split('\n').map(l=>`<p${/^-\s/.test(l)?' class="dlg"':''}>${esc(NLP.fixTypoText(l,true).replace(/^—\s/,'—\u00a0'))}</p>`).join('')}))}));
  p.chapters[0].scenes[0].summary='Inès découvre que l’équipe masculine occupe « son » créneau. Première joute avec Noah.';
  p.chapters[1].scenes[0].summary='Le coach les force à former un duo pour le tournoi mixte.';
  p.chapters[0].scenes[0].comments=[{id:'kdemo',text:'Trop de « elle » en début de phrase ? À relire à voix haute.',t:Date.now()-864e5,q:'Elle avait réservé en juin'}];p.chapters[0].scenes[0].html=p.chapters[0].scenes[0].html.replace('Elle l&#39;avait réservé en juin','<span class="cm" data-c="kdemo">Elle l&#39;avait réservé en juin</span>');
  p.pitch={logline:'Une passeuse rancunière doit faire équipe avec le capitaine qui lui a volé son créneau pour gagner le seul tournoi qui peut relancer sa carrière.'};p.pipe.prep.tasks.forEach(t=>t.d=true);p.pipe.prep.done=true;p.pipe.draft.tasks[0].d=true;p.betas=[{name:'Léa',sent:'',part:'Chapitres 1 à 3',st:'todo',notes:''}];
  p.notes=[{id:uid('n'),title:'Idée : la genouillère',body:'Et si Noah était le seul à remarquer qu’elle ne retire jamais sa genouillère, même quand elle ne joue pas ?',tag:'Idée',t:Date.now(),pin:true},{id:uid('n'),title:'Règles du 4×4',body:'Terrain plus petit, pas de libéro, rotations simplifiées. À vérifier avant le chapitre 5.',tag:'Recherche',t:Date.now()-3600e3}];
  migrate(p);p.stats.last=motsDuLivre(p);   /* le livre d'exemple ne prend plus la place du livre ouvert */
  const d=new Date();for(let i=12;i>0;i--){if(i%3===0)continue;d.setTime(Date.now()-i*864e5);p.stats.daily[dayKey(d)]={a:150+((i*137)%600),n:150,t:0}}
  return p;
}
