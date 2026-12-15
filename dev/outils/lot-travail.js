// Fabrique un lot de travail pour mettre au point les règles sans toucher au lot de contrôle.
//   node lot-travail.js ws.txt sortie.json [paragraphes]      puis   ROMANS=sortie.json node ../tests/correction/injection.js --essai
// Ne prend que des lignes « témoins » (jamais apprises par le modèle de contexte), de la prose de récit, en orthographe moderne.
const fs=require('fs');const[,,SRC,DST,NB]=process.argv,MAX=+NB||4000;
// même tri que contexte-apprend.js : une ligne sur 30 n'est jamais apprise
const temoin=l=>{let h=7;for(let i=0;i<l.length;i+=3)h=Math.imul(h^l.charCodeAt(i),16777619);return(h>>>3)%30===0};
const VIEUX=/&|(?<!\p{L})(?:très-|long-tems|tems|enfans|sentimens|momens|parens|foible|connoi|poëte|siége|collége|grand'|(?:av|ét|fais|pouv|dev|voul|ser|aur|all|sav|ven|ten|dis|sembl|parl)oi(?:t|ent|s)(?!\p{L}))/u;
const RECIT=/(?<!\p{L})(?:il|elle|ils|elles|je)\s+(?:se |s[’']|lui |le |la |les |l[’']|y |en |ne |n[’'])*\p{L}+(?:a|it|ut|èrent|irent|urent|ait|aient|ais)(?!\p{L})/gu,NOTE=/\[|\]|\||=|\d{3}|°|(?<!\p{L})(?:p|t|éd|art|vol)\.\s/u;
const d=fs.openSync(SRC),B=Buffer.alloc(1<<22);let p=0,r=Buffer.alloc(0),L=[];
for(;;){const n=fs.readSync(d,B,0,B.length,p);if(!n)break;p+=n;const c=Buffer.concat([r,B.subarray(0,n)]),k=c.lastIndexOf(10)+1;r=Buffer.from(c.subarray(k));
  for(const l of c.toString('utf8',0,k).split('\n'))if(l.length>120&&l.length<1500&&temoin(l)&&!VIEUX.test(l)&&!NOTE.test(l)&&(l.match(RECIT)||[]).length>=3)L.push(l)}
const pas=Math.max(1,L.length/MAX),S=[];for(let i=0;i<L.length;i+=pas)S.push(L[Math.floor(i)]);
fs.writeFileSync(DST,JSON.stringify([{source:'lignes témoins de Wikisource',paragraphes:S}]));console.log(`${L.length} paragraphes de récit, ${S.length} gardés`);
