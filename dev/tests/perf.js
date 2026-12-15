// Vitesse de l'analyse maison (nlp.js) sur environ 77 000 mots, sans navigateur.
const fs=require('fs'),path=require('path');const ici=f=>path.join(__dirname,f);global.document={createElement:()=>({})};
global.clamp=(v,a,b)=>Math.max(a,Math.min(b,v));global.wc=t=>{const m=t.match(/[\p{L}\p{N}]+(?:[’'\-][\p{L}\p{N}]+)*/gu);return m?m.length:0};
eval(fs.readFileSync(ici('../src/nlp.js'),'utf8').replace('const NLP=','global.NLP=').replace('const TYPES=','global.TYPES='));
const base=(fs.readFileSync(ici('corpus.txt'),'utf8')+fs.readFileSync(ici('clean.txt'),'utf8')).trim().split('\n');
const units=[];for(let i=0;i<120;i++)units.push({id:'s'+i,paras:Array.from({length:40},(_,k)=>base[(i*7+k)%base.length])});
const t=Date.now();const R=NLP.analyze(units,{names:[]});const ms=Date.now()-t,ok=ms<10000;
console.log((ok?'  ok    ':'  ÉCHEC ')+`${R.words} mots analysés en ${ms} ms, ${R.issues.length} remarques (limite : 10 s)`);
process.exitCode=ok?0:1;
