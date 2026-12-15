// Fabrique dev/src/courants.js : racines des mots français les plus fréquents (pour repérer les mots rares).
// usage : node dev/outils/mots-courants.js corpus.txt [nombre de racines]
const fs=require('fs'),path=require('path'),vm=require('vm'),rl=require('readline');const ctx=vm.createContext({clamp:(v,a,b)=>Math.max(a,Math.min(b,v)),wc:()=>0});
vm.runInContext(fs.readFileSync(path.join(__dirname,'../src/nlp.js'),'utf8')+';this.NLP=NLP',ctx);const C=new Map(),R=new Map();
rl.createInterface({input:fs.createReadStream(process.argv[2])}).on('line',l=>{for(const m of l.matchAll(/[\p{L}]+/gu)){const w=m[0].toLowerCase();C.set(w,(C.get(w)||0)+1)}}).on('close',()=>{
  for(const[w,n]of C){if(w.length<5)continue;const s=ctx.NLP.stem(w);R.set(s,(R.get(s)||0)+n)}
  const l=[...R].sort((a,b)=>b[1]-a[1]).slice(0,+process.argv[3]||3500).map(x=>x[0]).sort();
  fs.writeFileSync(path.join(__dirname,'../src/courants.js'),'/* racines des mots les plus fréquents, calculées sur Wikisource (dev/outils/mots-courants.js) */\nconst COURANTES=new Set(`'+l.join(' ')+'`.split(\' \'));\n');
  console.log(l.length,'racines ; les dernières retenues :',[...R].sort((a,b)=>b[1]-a[1]).slice(l.length-12,l.length).map(x=>x[0]).join(' '))});
