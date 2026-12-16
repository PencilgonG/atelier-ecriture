// Écrit les seuils du modèle de contexte dans l'en-tête de data/contexte-2.bin, sans réapprendre.
//   node contexte-seuils.js temoins.json
// Les seuils sont dans contexte-reglages.json : "écrit → proposé": [faute annoncée, « À vérifier »] ; null = jamais.
// « defaut » vaut pour les autres. Réglés sur de la prose publiée et sur le lot d'essai, jamais sur le lot de contrôle.
// Affiche, sur les lignes témoins du corpus, la part des fautes vues et les alertes pour 100 000 phrases (coquilles du corpus comprises).
const fs=require('fs'),path=require('path');const R=path.join(__dirname,'../../data/contexte-2.bin'),G=JSON.parse(fs.readFileSync(path.join(__dirname,'contexte-reglages.json'),'utf8'));
const{ph,familles,D}=JSON.parse(fs.readFileSync(process.argv[2],'utf8')),S={};
console.log('  écrit → proposé         sûr   vues  alertes    doute   vues  alertes');
familles.forEach((f,k)=>{const[p,q]=f.split('|');if(D[k].some(x=>x.n<60))return;const s=[null,null,null,null];
  for(const c of[0,1]){const g=c?-1:1,nom=c?q+' → '+p:p+' → '+q,[a,d]=G[nom]||G.defaut,vu=t=>(D[k][1-c].l.filter(v=>g*v>t).length/D[k][1-c].l.length*100).toFixed(0)+' %',al=t=>(D[k][c].l.filter(v=>g*v>t).length*D[k][c].n/D[k][c].l.length/ph*1e5).toFixed(1);
    s[c]=a??99;s[c+2]=d??99;console.log('  '+nom.padEnd(22)+[a,d].map(t=>t===null?'      –      –       –':String(t).padStart(7)+vu(t).padStart(7)+al(t).padStart(8)).join('  '))}
  S[f]=s;
  /* accords serrés (*) et attributs après « être » (+) : seuils propres */
  for(const z of['*','+']){const e=[p+' → '+q+' '+z,q+' → '+p+' '+z].map(n=>G[n]);if(e[0])S[f+z]=[e[0][0]??99,e[1][0]??99,e[0][1]??99,e[1][1]??99]}});
const b=fs.readFileSync(R),n=b[0]|b[1]<<8,E=Buffer.from(JSON.stringify(S));fs.writeFileSync(R,Buffer.concat([Buffer.from([E.length&255,E.length>>8]),E,b.subarray(2+n)]));
