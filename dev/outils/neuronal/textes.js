// tous les textes que le banc fera lire, pour calculer d'avance les avis du modèle (sans rien afficher)
const T='C:/Dev/atelier-ecriture/dev/tests/correction/',fs=require('fs'),lot=process.argv[2];if(lot==='travail'){process.env.ROMANS='C:/Dev/atelier-corpus/travail.json';process.env.MAX='400'}
(async()=>{const lg=console.log;console.log=()=>{};const M=await require(T+'moteur.js')();const{cas}=await require(T+'injection.js')(M,true);console.log=lg;const S=new Set();cas.forEach(c=>{S.add(c.s);S.add(c.x.s)});
 (lot==='travail'?require(process.env.ROMANS):[...require(T+'romans.json'),...require(T+'controle.json')]).forEach(x=>x.paragraphes.forEach(p=>S.add(p)));
 if(lot!=='travail')for(const f of['fautes.json','correctes.json'])require(T+f).forEach(x=>S.add(x.texte));fs.writeFileSync(`textes-${lot}.json`,JSON.stringify([...S]));lg(lot,S.size,'textes');process.exit(0)})();
