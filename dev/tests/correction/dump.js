// Écrit, pour parite.py, les textes du banc et les remarques que le banc leur trouve.
//   node dump.js sortie.json
const fs=require('fs');(async()=>{const{fautes,correctes}=require('./construire.js')(),M=await require('./moteur.js')();
  const P=[...new Set([...fautes,...correctes].map(x=>x.texte).concat(require('./romans.json').flatMap(x=>x.paragraphes).slice(0,400),['La santé général du vieil homme déclinait.','Il s’inquiétait pour la santé général de sa mère.']))].filter(t=>t.trim()&&!/\n/.test(t));
  const r=await M.remarques(P,true,P.map(()=>'livre'));/* dans l'app (parite.py), ces textes sont chargés dans un seul livre */fs.writeFileSync(process.argv[2],JSON.stringify(P.map((t,k)=>({t,r:r[k].map(i=>[i.t,i.s,i.e,(i.fix||[])[0]||''].join('|')).sort()}))));console.log(P.length+' textes')})();
