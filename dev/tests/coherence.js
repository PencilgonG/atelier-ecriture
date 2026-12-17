// Cohérence : cas construits (doit trouver / doit se taire), puis volume de remarques sur les romans publiés.
const fs=require('fs'),path=require('path'),vm=require('vm');const D=path.join(__dirname,'../src');let ko=0;const ok=(n,v,d='')=>{console.log((v?'  ok    ':'  ÉCHEC ')+n+(d!==''?' : '+d:''));if(!v)ko++};
(async()=>{const M=await require('./correction/moteur.js')();const ctx=vm.createContext({NLP:M.NLP,console});vm.runInContext(fs.readFileSync(D+'/courants.js','utf8')+fs.readFileSync(D+'/coherence.js','utf8')+';this.COH=COH',ctx);
  const an=(paras,noms=[])=>ctx.COH.analyse([{id:'x',paras}],{noms,morph:M.GL.morph}),mot=(l,P)=>l.map(i=>P[i.p].slice(i.s,i.e)).join(',');
  const passe='Le vent soufflait sur la lande et la pluie tombait sans bruit. Marie marchait vite, elle pensait à son frère.';
  let P=['Ce matin Léa sortit. Plus tard Léa revint, et Léah ne dit rien.'],R=await an(P,['Léa Martin']);ok('Léah signalé, fiche Léa',mot(R.noms,P)==='Léah',mot(R.noms,P));
  R=await an(P,['Léa Martin','Léah Dubois']);ok('deux personnages Léa et Léah : silence',!R.noms.length);
  P=['Hier Mathieu dormait. Puis Mathieu mangea. Alors Matthieu partit.'];R=await an(P);ok('Mathieu / Matthieu sans fiche',mot(R.noms,P)==='Matthieu',mot(R.noms,P));
  P=['Hier Paul et Paula riaient. Puis Paula sortit avec Marie et Mario.'];R=await an(P);ok('Paul/Paula, Marie/Mario : silence',!R.noms.length,mot(R.noms,P));
  P=[passe,passe,'Il ouvre la porte, traverse le couloir et regarde dehors. Personne ne répond.',passe];R=await an(P);ok('paragraphe au présent dans un récit au passé',R.temps.length===1&&R.temps[0].p===2,mot(R.temps,P));
  P=[passe,'— Je pense que tu exagères, il dort et tu cries.','Il murmura : « Je pars, tu restes et tu attends ici. » Puis il sortit et ferma la porte.',passe];R=await an(P);ok('dialogues au présent : silence',!R.temps.length,mot(R.temps,P));
  {const ps='Inès entra dans le gymnase et posa son sac. Elle regarda le filet, puis elle sortit le ballon. Noah arriva peu après et la salua.';
   P=[ps,'Quand ils sont arrivés, les tribunes étaient déjà pleines. Le bruit montait de partout.',ps,'Les filles se sont jetées sur elle. Elle rit et les repoussa.','— Tu as vu ça ? dit-elle. On a gagné !','La porte est fermée. Il insista, puis il frappa.','Il murmura : « Elle est partie hier. » Puis il se tut.','Que diable ! Il m’a fallu dix jours pour comprendre.',ps];R=await an(P);
   ok('passé composé isolé dans un récit au passé simple',mot(R.temps,P)==='sont arrivés,sont jetées'&&R.temps.every(i=>i.t==='coh'),mot(R.temps,P));
   P=['Elle a pris son sac et elle est sortie. Il a souri, puis il a fermé la porte. Ils ont marché longtemps.','Quand ils sont arrivés, la salle était vide. Elle a ri.'];R=await an(P);ok('récit au passé composé : silence',!R.temps.length,mot(R.temps,P))}
  P=['Il perdit sa clé. La clé était là. Elle prit la clef. Cet événement, puis un évènement.'];R=await an(P);ok('clé/clef, événement/évènement',/clef/.test(mot(R.graphies,P))&&R.graphies.length===2,mot(R.graphies,P));
  P=['Il fut sûr qu’il fût là, sur le mur mûr. Un jeune homme jeûne. Il dut payer son dû.'];R=await an(P);ok('fut/fût, sur/sûr, jeune/jeûne : silence',!R.graphies.length,mot(R.graphies,P));
  P=['La lumière opalescente glissait. '+passe+' '+passe+' Une brume opalescente montait.'];R=await an(P);ok('mot rare répété',/opalescente/.test(mot(R.rares,P)),mot(R.rares,P));
  const J=JSON.parse(fs.readFileSync(__dirname+'/correction/romans.json')),T=J.map((x,k)=>({id:'r'+k,paras:x.paragraphes}));const tot={noms:0,temps:0,graphies:0,rares:0},mots=T.reduce((a,u)=>a+u.paras.join(' ').split(/\s+/).length,0);const voir=process.argv.includes('--romans');
  for(const u of T){const r=await ctx.COH.analyse([u],{morph:M.GL.morph});for(const k in tot){tot[k]+=r[k].length;if(voir)r[k].forEach(i=>console.log(k.padEnd(9)+u.paras[i.p].slice(Math.max(0,i.s-40),i.s)+'['+u.paras[i.p].slice(i.s,i.e)+']'+u.paras[i.p].slice(i.e,i.e+40)+'  '+i.msg))}}
  const p=k=>tot[k]/mots*1e4;ok('romans publiés : peu de bruit (pour 10 000 mots)',p('noms')<1&&p('temps')<3&&p('graphies')<1&&p('rares')<8,Object.keys(tot).map(k=>k+' '+p(k).toFixed(1)).join(', '));
  process.exit(ko?1:0)})();
