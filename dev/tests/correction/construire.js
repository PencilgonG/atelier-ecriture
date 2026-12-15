// Transforme fautes.txt et correctes.txt (faciles à relire et à compléter) en JSON annoté :
//   fautes.json    : {id, texte, corrige, fautes:[{id, debut, fin, faux, juste, categorie, lot}]}
//   correctes.json : {id, texte, categorie}
// lot « essai » : fautes qu'on a le droit de regarder pour écrire des règles.
// lot « controle » (une phrase sur trois) : jamais consulté en détail, pour mesurer sans tricher.
const fs=require('fs'),path=require('path');const ici=f=>path.join(__dirname,f);
const NB=' ',FINE=' ';
/* typographie française posée sur tout ce qui n'est pas annoté */
const pose=s=>s.replace(/'/g,'’').replace(/ ([;!?])/g,FINE+'$1').replace(/ ([:»])/g,NB+'$1').replace(/« /g,'«'+NB).replace(/~/g,NB).replace(/_/g,FINE);
const brut=s=>s.replace(/~/g,NB).replace(/_/g,FINE);
function* lignes(f){let cat='';for(const l of fs.readFileSync(ici(f),'utf8').split('\n')){if(!l.trim()||l.startsWith('#'))continue;if(l.startsWith('== ')){cat=l.slice(3).trim();continue}yield[cat,l]}}
function fautes(f){const out=[],n={};
  for(const [cat,l] of lignes(f)){
    const k=n[cat]=(n[cat]||0)+1,lot=k%3===0?'controle':'essai';const F=[];let texte='',corrige='';
    l.split(/(\{[^}]*\})/).forEach((m,i,tous)=>{
      if(!m.startsWith('{')){
        // l'espace devant une ponctuation peut être coupée par l'accolade : on typographie morceau par morceau
        const p=pose(m);texte+=p;corrige+=p;return}
      const[f1,f2,f3]=m.slice(1,-1).split('|'),conv=cat==='typographie'?brut:pose,faux=conv(f1),juste=conv(f2);
      if(faux!==juste)F.push({id:cat+'-'+k+(F.length?'bis':''),debut:texte.length,fin:texte.length+faux.length,faux,juste,categorie:f3||cat,lot:f3?'controle':lot});
      texte+=faux;corrige+=juste});
    if(F.length)out.push({id:cat+'-'+k,texte,corrige,fautes:F})}
  return out}
function correctes(f){const n={};return[...lignes(f)].map(([cat,l])=>({id:cat+'-'+(n[cat]=(n[cat]||0)+1),texte:pose(l),categorie:cat}))}
const ecrit=(f,o)=>{const s='[\n'+o.map(x=>JSON.stringify(x)).join(',\n')+'\n]\n';if(!fs.existsSync(ici(f))||fs.readFileSync(ici(f),'utf8')!==s)fs.writeFileSync(ici(f),s)};
module.exports=()=>{const f=fautes('fautes.txt'),c=correctes('correctes.txt');
  if(fs.existsSync(ici('texte-test.txt')))f.push(...fautes('texte-test.txt').map(x=>({...x,id:'texte'+x.id,test:true})));
  ecrit('fautes.json',f);ecrit('correctes.json',c);return{fautes:f,correctes:c}};
