// Analyse maison (nlp.js), sans navigateur : fautes attendues dans corpus.txt, aucune fausse faute dans clean.txt.
// « node run.js mon-texte.txt » affiche simplement les remarques trouvées dans un autre fichier.
const fs=require('fs'),path=require('path');const ici=f=>path.join(__dirname,f);global.document={createElement:()=>({})};
global.clamp=(v,a,b)=>Math.max(a,Math.min(b,v));global.wc=t=>{const m=t.match(/[\p{L}\p{N}]+(?:[’'\-][\p{L}\p{N}]+)*/gu);return m?m.length:0};
eval(fs.readFileSync(ici('../src/nlp.js'),'utf8').replace('const NLP=','global.NLP=').replace('const TYPES=','global.TYPES='));
function analyse(f){
  const paras=fs.readFileSync(f,'utf8').trim().split('\n');
  const R=NLP.analyze([{id:'a',paras}],{names:[{id:'x',forms:['Aria','Marchand']}]});
  return R.issues.filter(i=>!i.minor).sort((a,b)=>a.p-b.p||a.s-b.s).map(i=>({p:i.p,t:i.t,x:paras[i.p].slice(i.s,i.e),msg:i.msg}));
}
if(process.argv[2]){for(const i of analyse(process.argv[2]))console.log(String(i.p).padStart(2),i.t.padEnd(5),'|',i.x.padEnd(28),'|',i.msg)}
else{
  let rate=0;const verifie=(nom,ok,d='')=>{console.log((ok?'  ok    ':'  ÉCHEC ')+nom+(d!==''?' : '+d:''));if(!ok)rate=1};
  const C=analyse(ici('corpus.txt')),N=analyse(ici('clean.txt'));
  for(const x of ['manger','mangé','Sa va','Quelque soit','on à','Malgrès','parmis'])verifie('faute trouvée : '+x,C.some(i=>i.t==='err'&&i.x===x));
  for(const [t,x] of [['cli','pallier à'],['cli','montés en haut'],['pass','fut détruit par'],['adv','doucement'],['filt','Il sentait']])verifie('remarque trouvée : '+x,C.some(i=>i.t===t&&i.x===x));
  const f=N.filter(i=>i.t==='err');verifie('aucune fausse faute dans le texte correct',!f.length,f.map(i=>i.x).join(', '));
  process.exitCode=rate;
}
