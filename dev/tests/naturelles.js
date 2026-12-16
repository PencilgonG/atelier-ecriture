// Phrases naturelles de romans (lot relevé sur Wikisource) qui levaient une fausse faute certaine : les règles seules doivent se taire.
//   node naturelles.js        affiche les phrases encore signalées
const EXAMEN=`« Tu viens ? » lui demanda Camille.
— Pas du tout, leur répondit la vieille.
« Tu viens ? » lui répondit la vieille femme.
Son regard est on ne peut plus doux.
Je crois que monsieur Durand est mon mari.
Elle était là, immobile.
Sa tête, où tournaient mille idées, lui faisait mal.
Si un homme tue, il doit payer.
Il vit Orthon évanoui sur le sol.
Le cou blanc, la taille fine distrayaient son regard.
Des paysans arrivèrent sur la place.
Écarte bien les bras et respire.
Marie la frisée entra dans la cuisine.
Il disait des mots qui eussent l’air médités.
Sa tête roulant sur l’oreiller, il gémissait.
On voyait des filles mourant de faim dans les rues.
Il savait ce qu’on dit de lui au village.
Dire qu’elle doit être là-bas, toute seule.
Elle aimait ses cheveux carotte.
Ils s’assirent à la table d’écarté.
Je suis herbager, dit-il.`.split('\n').map(texte=>({regle:'examinateur',texte}));
(async()=>{const lg=console.log;console.log=()=>{};const M=await require('./correction/moteur.js')();console.log=lg;const L=[...EXAMEN,...require('./correction/naturelles.json')],R=await M.remarques(L.map(x=>x.texte),true);let n=0;
 R.forEach((l,k)=>{const z=l.filter(i=>i.t==='gram'&&!i.minor&&!/^(?:variante|typographie|majuscules)$/.test(M.catOf(i)));if(z.length){n++;lg('FAUX  '+L[k].texte+'   <'+z.map(i=>i.rule+':'+L[k].texte.slice(i.s,i.e)+'→'+(i.fix||[])[0]).join(', ')+'>')}});
 lg((n?'  ÉCHEC ':'  ok    ')+n+' fausse(s) faute(s) sur '+L.length+' phrases naturelles');process.exit(n?1:0)})();
