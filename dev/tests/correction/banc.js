// Banc d'essai du correcteur. Depuis n'importe quel dossier :
//   node banc.js             tableau par catégorie, fautes ratées (lot « essai ») et fausses alertes
//   node banc.js --bref      tableau seul
//   node banc.js --romans    ajoute les alertes levées sur de vrais romans (romans.json)
//   node banc.js --regles    règles seules, sans le petit modèle (aucun plancher)
//   node banc.js --fige      enregistre les scores comme plancher (scores.json) : refusé si l'un d'eux baisse
// Sans option, le test échoue si un score passe sous le plancher enregistré.
const fs=require('fs'),path=require('path');const F=path.join(__dirname,'scores.json');
const opt=x=>process.argv.includes('--'+x);
const touche=(i,f)=>i.s===i.e||f.debut===f.fin?i.s<=f.fin&&i.e>=f.debut:i.s<f.fin&&f.debut<i.e;
const pct=(a,b)=>b?a/b*100:100,aff=(a,b)=>b?pct(a,b).toFixed(0).padStart(3)+' %':'  –  ';
const norme=s=>s.replace(/'/g,'’').replace(/\s/g,' ');
(async()=>{
  const{fautes,correctes}=require('./construire.js')();const M=await require('./moteur.js')();M.modele=!opt('regles'); // l'app d'un ordinateur : règles, puis petit modèle ; --regles : règles seules (téléphone, ou avant la relecture du modèle)
  const cats=new Map();const C=c=>cats.get(c)||cats.set(c,{essai:[0,0],controle:[0,0],juste:0,liste:0,n:0,pieges:0,fausses:0}).get(c);
  const texte={n:0,vues:0,juste:0,cats:{}};const ratees=[],sansCorr=[],fausses=[];let aCote=0;
  const R=await M.remarques(fautes.map(x=>x.texte)),RD=await M.remarques(fautes.map(x=>x.texte),true);
  for(let k=0;k<fautes.length;k++){const x=fautes[k];
    for(const f of x.fautes){const c=x.test?{essai:[0,0],controle:[0,0],juste:0,liste:0,n:0}:C(f.categorie),l=R[k].filter(i=>touche(i,f));c[f.lot][1]++;c.n++;
      const tc=x.test&&(texte.cats[f.categorie]=texte.cats[f.categorie]||[0,0]);if(tc){tc[1]++;texte.n++;if(l.length){tc[0]++;texte.vues++}}
      if(x.test&&!l.length&&RD[k].some(i=>i.t==='doute'&&touche(i,f)))texte.doutes=(texte.doutes||0)+1;
      if(!l.length){if(!x.test)ratees.push([f,x]);continue}
      c[f.lot][0]++;
      const attendu=norme(x.texte.slice(0,f.debut)+f.juste+x.texte.slice(f.fin)),total=norme(x.corrige);let rang=99;
      // une paire de guillemets donne deux remarques : on applique ensemble toutes les corrections typographiques de la faute
      const ty=l.filter(i=>i.t==='typo'&&i.fix).sort((a,b)=>b.s-a.s);if(ty.length>1){const t=norme(ty.reduce((t,i)=>t.slice(0,i.s)+i.fix[0]+t.slice(i.e),x.texte));if(t===attendu||t===total)rang=0}
      for(const i of l){let fx=i.fix||[];
        if(i.t==='spell')fx=await M.GL.suggest(i.w,x.texte,i.s);
        fx.forEach((v,r)=>{const t=norme(x.texte.slice(0,i.s)+v+x.texte.slice(i.e));if(t===attendu||t===total)rang=Math.min(rang,r)})}
      if(rang===0)c.juste++;if(x.test){if(rang===0)texte.juste++;continue}if(rang<99)c.liste++;else sansCorr.push([f,x,l[0]])}
    aCote+=R[k].filter(i=>!i.minor&&!x.fautes.some(f=>touche(i,f))).length*(x.test?0:1);if(x.test)texte.fausses=(texte.fausses||0)+R[k].filter(i=>!i.minor&&!x.fautes.some(f=>touche(i,f))).length}
  const Q=await M.remarques(correctes.map(x=>x.texte));
  correctes.forEach((x,k)=>{const c=C(x.categorie);c.pieges++;const l=Q[k].filter(i=>!i.minor);if(l.length){c.fausses++;fausses.push([x,l])}});
  const T={essai:[0,0],controle:[0,0],juste:0,liste:0,n:0,pieges:0,fausses:0};
  for(const c of cats.values()){for(const l of['essai','controle'])for(const j of[0,1])T[l][j]+=c[l][j];for(const k of['juste','liste','n','pieges','fausses'])T[k]+=c[k]}
  // vrais romans du domaine public (Wikisource) : toute alerte de grammaire y est comptée comme fausse
  const textes=require('./romans.json').flatMap(x=>x.paragraphes),phrases=textes.reduce((a,t)=>a+M.NLP.sentences(t).length,0);
  const vari=i=>/^(?:variante|typographie)$/.test(M.catOf(i)),comptes={v:0},faute=i=>i.t==='gram'&&!i.minor&&(!vari(i)||(comptes.v++,false)),G=(await M.remarques(textes,false,require('./romans.json').flatMap((x,k)=>x.paragraphes.map(()=>k)))).flatMap((l,k)=>l.filter(faute).map(i=>[textes[k],i])),roman={phrases,fausses:G.length};
  // accents retirés des mots de ces romans : le bon mot doit revenir en première suggestion
  const acc={n:0,premiere:0,trois:0},vus=new Map();
  for(const t of textes)for(const m of t.matchAll(/(?<![\p{L}-])\p{Ll}{3,}(?![\p{L}-])/gu)){const w=m[0],d=w.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/œ/g,'oe');if(d!==w&&!vus.has(w))vus.set(w,[d,t,m.index])}
  {const l=[...vus],nus=await M.GL.morph(l.map(([,x])=>x[0])),vrais=await M.GL.morph(l.map(([w])=>w));
   for(let k=0;k<l.length;k++){if(nus[k].length||!vrais[k].length)continue;const[w,[d,t,i]]=l[k],s=await M.GL.suggest(d,t,i);acc.n++;if(s[0]===w)acc.premiere++;if(s.slice(0,3).includes(w))acc.trois++}}
  const ligne=(n,c)=>{const d=c.essai[0]+c.controle[0];console.log('  '+n.padEnd(22)+String(c.n).padStart(5)+'   '+aff(d,c.n)+'      '+aff(...c.essai)+'      '+aff(...c.controle)+'       '+aff(c.juste,c.n)+'        '+aff(c.fausses,c.pieges)+(c.fausses?` (${c.fausses}/${c.pieges})`:''))};
  console.log('  Catégorie            fautes  détection  lot essai  lot contrôle  1re correction  fausses alertes');
  for(const[n,c]of cats)ligne(n,c);ligne('TOTAL',T);
  console.log(`  Correction attendue présente dans la liste proposée : ${aff(T.liste,T.n)}. Alertes hors de la faute annotée : ${aCote}.`);
  console.log(`  Texte de test (contrôle seul) : ${texte.vues}/${texte.n} fautes vues, soit ${pct(texte.vues,texte.n).toFixed(0)} % ; bonne correction en premier ${pct(texte.juste,texte.n).toFixed(0)} % ; alertes à côté : ${texte.fausses||0} ; en plus dans « À vérifier » : ${texte.doutes||0}.\n    `+Object.entries(texte.cats).map(([n,[a,b]])=>n+' '+a+'/'+b).join(', '));
  console.log(`  Romans publiés : ${G.length} alertes de grammaire pour ${phrases} phrases, soit ${pct(G.length,phrases).toFixed(1)} % (dont règles maison : ${G.filter(([,i])=>/^m_/.test(i.rule||'')).length}).`);
  console.log(`  Accents oubliés (${acc.n} mots tirés des romans) : bon mot en 1re suggestion ${pct(acc.premiere,acc.n).toFixed(1)} %, dans les trois premières ${pct(acc.trois,acc.n).toFixed(1)} %.`);
  // fautes injectées dans les romans : le juge de la généralisation (injection.js en donne le détail)
  const inj=(await require('./injection.js')(M)).cas,compte=l=>{const C=l.filter(c=>!c.ambigu),A=l.filter(c=>c.ambigu);return{fautes:C.length,detectees:C.filter(c=>c.vu).length,premiere:C.filter(c=>c.vu&&c.premiere).length,pieges:A.length,fausses:A.filter(c=>c.vu).length}};
  const I={essai:compte(inj.filter(c=>c.lot==='essai')),ancien:compte(inj.filter(c=>c.lot==='ancien')),controle:compte(inj.filter(c=>c.lot==='controle'))};
  // contrôle à l'aveugle : textes publiés laissés tels quels, on ne donne que le nombre d'alertes
  const av=require('./controle.json').flatMap(x=>x.paragraphes),aveugle={phrases:av.reduce((a,t)=>a+M.NLP.sentences(t).length,0),fausses:(comptes.v=0,await M.remarques(av,true,require('./controle.json').flatMap((x,k)=>x.paragraphes.map(()=>k)))).reduce((a,l)=>a+l.filter(faute).length,0)},avVar=comptes.v;
  for(const[n,c]of[['essai',I.essai],['ancien contrôle',I.ancien],['CONTRÔLE',I.controle]])console.log(`  ${n.padEnd(16)} ${pct(c.detectees,c.fautes).toFixed(2)} % vues (${c.detectees}/${c.fautes}) ; 1re correction juste ${pct(c.premiere,c.detectees).toFixed(2)} % ; ambiguës annoncées ${c.fausses}/${c.pieges}`);
  console.log(`  CONTRÔLE, textes publiés : ${aveugle.fausses} alertes pour ${aveugle.phrases} phrases, soit ${pct(aveugle.fausses,aveugle.phrases).toFixed(2)} % ; à part, graphies anciennes et typographie : ${avVar}`);
  if(!opt('bref')){
    const e=ratees.filter(([f])=>f.lot==='essai');console.log(`\nFautes ratées du lot essai (${e.length}) ; lot contrôle : ${ratees.length-e.length}, non détaillées`);
    for(const[f,x]of e)console.log('  '+f.id.padEnd(24)+x.texte.slice(0,f.debut)+'['+f.faux+'→'+f.juste+']'+x.texte.slice(f.fin));
    console.log(`\nFausses alertes (${fausses.length})`);
    for(const[x,l]of fausses)console.log('  '+x.id.padEnd(24)+x.texte+'\n'+l.map(i=>'      '+x.texte.slice(i.s,i.e)+' → '+i.t+' '+(i.rule||'')+' '+i.msg).join('\n'));
    if(opt('romans'))for(const[t,i]of G)console.log('  '+(i.rule||'').slice(0,30).padEnd(31)+t.slice(Math.max(0,i.s-60),i.s)+'['+t.slice(i.s,i.e)+']'+t.slice(i.e,i.e+35)+'  → '+(i.fix||[]).slice(0,2).join('/'));
    if(opt('corrections')){const s=sansCorr.filter(([f])=>f.lot==='essai');console.log(`\nDétectées sans la bonne correction, lot essai (${s.length})`);
      for(const[f,x,i]of s)console.log('  '+f.id.padEnd(24)+x.texte.slice(0,f.debut)+'['+f.faux+'→'+f.juste+']'+x.texte.slice(f.fin)+'  '+i.t+' '+(i.rule||'')+' « '+x.texte.slice(i.s,i.e)+' » '+JSON.stringify(i.fix||''))}}
  // plancher : nombre de fautes détectées et bien corrigées à ne jamais perdre, fausses alertes à ne jamais dépasser
  const S=Object.fromEntries([...cats].map(([n,c])=>[n,{fautes:c.n,detectees:c.essai[0]+c.controle[0],premiere:c.juste,pieges:c.pieges,fausses:c.fausses}]));
  S['(texte de test)']={fautes:texte.n,detectees:texte.vues,premiere:texte.juste,pieges:1,fausses:texte.fausses||0};
  S['(romans)']={fautes:0,detectees:0,premiere:0,pieges:roman.phrases,fausses:roman.fausses};
  S['(accents oubliés)']={fautes:acc.n,detectees:acc.trois,premiere:acc.premiere,pieges:0,fausses:0};
  S['(fautes certaines, essai)']=I.essai;S['(fautes certaines, contrôle)']=I.ancien;
  S['(contrôle à l’aveugle, fautes)']=I.controle;S['(contrôle à l’aveugle, textes publiés)']={fautes:0,detectees:0,premiere:0,pieges:aveugle.phrases,fausses:aveugle.fausses};
  const A=fs.existsSync(F)?JSON.parse(fs.readFileSync(F,'utf8')):null,pertes=[];
  for(const n in A||{}){const a=A[n],s=S[n]||{};const moins=k=>pct(s[k]||0,s.fautes)<pct(a[k],a.fautes)-1e-9;
    if(moins('detectees'))pertes.push(n+' : détection');if(moins('premiere'))pertes.push(n+' : 1re correction');if(a.detectees&&s.detectees&&pct(s.premiere,s.detectees)<pct(a.premiere,a.detectees)-.5)pertes.push(n+' : part de 1res corrections justes');if(pct(s.fausses,s.pieges||1)>pct(a.fausses,a.pieges||1)+1e-9)pertes.push(n+' : fausses alertes')}
  console.log('');if(opt('regles'))console.log('  (règles seules : planchers non comparés)');else if(pertes.length){console.log('  ÉCHEC score en baisse : '+pertes.join(', '));process.exitCode=1}else console.log('  ok    aucun score sous le plancher');
  if(opt('fige')&&!pertes.length){fs.writeFileSync(F,JSON.stringify(S,null,1)+'\n');console.log('  plancher enregistré')}
})().catch(e=>{console.error(e);process.exit(1)});
