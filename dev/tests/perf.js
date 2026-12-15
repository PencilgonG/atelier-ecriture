const fs=require('fs');global.document={createElement:()=>({})};
global.clamp=(v,a,b)=>Math.max(a,Math.min(b,v));global.wc=t=>{const m=t.match(/[\p{L}\p{N}]+(?:[’'\-][\p{L}\p{N}]+)*/gu);return m?m.length:0};
eval(fs.readFileSync('../src/nlp.js','utf8').replace('const NLP=','global.NLP=').replace('const TYPES=','global.TYPES='));
const base=(fs.readFileSync('corpus.txt','utf8')+fs.readFileSync('clean.txt','utf8')).trim().split('\n');
const units=[];for(let i=0;i<120;i++)units.push({id:'s'+i,paras:Array.from({length:40},(_,k)=>base[(i*7+k)%base.length])});
const t=Date.now();const R=NLP.analyze(units,{names:[]});console.log('mots',R.words,'ms',Date.now()-t,'issues',R.issues.length);
