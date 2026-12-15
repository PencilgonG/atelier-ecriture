const fs=require('fs');global.document={createElement:()=>({})};
global.clamp=(v,a,b)=>Math.max(a,Math.min(b,v));global.wc=t=>{const m=t.match(/[\p{L}\p{N}]+(?:[’'\-][\p{L}\p{N}]+)*/gu);return m?m.length:0};
eval(fs.readFileSync('../src/nlp.js','utf8').replace('const NLP=','global.NLP=').replace('const TYPES=','global.TYPES='));
const paras=fs.readFileSync(process.argv[2]||'corpus.txt','utf8').trim().split('\n');
const R=NLP.analyze([{id:'a',paras}],{names:[{id:'x',forms:['Aria','Marchand']}]});
for(const i of R.issues.sort((a,b)=>a.p-b.p||a.s-b.s)){if(i.minor)continue;console.log(String(i.p).padStart(2),i.t.padEnd(5),'|',paras[i.p].slice(i.s,i.e).padEnd(28),'|',i.msg)}
console.log(R.cats);
