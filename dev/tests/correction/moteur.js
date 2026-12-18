// Fait tourner le correcteur de l'app dans Node, sans navigateur : le vrai gl-worker.js, le vrai gl.js, le vrai nlp.js.
const fs=require('fs'),path=require('path'),vm=require('vm');const RACINE=path.join(__dirname,'../../..'),SRC=path.join(RACINE,'dev/src');
const lit=f=>fs.readFileSync(f,'utf8');
/* faux Web Worker : exécute gl-worker.js dans un contexte séparé, avec les fichiers du disque à la place du réseau */
class Worker{constructor(f){const moi=this,blobs=new Map();
  const ctx=vm.createContext({console,setTimeout,clearTimeout,performance,Map,
    TextDecoder,URL:class extends URL{static createObjectURL(b){const u='blob:'+blobs.size;blobs.set(u,b.t);return u}},
    Blob:class{constructor(p){this.t=p.join('')}},
    location:{href:'http://atelier/gl-worker.js'},
    fetch:async u=>{const p=path.join(RACINE,new URL(u).pathname);return{ok:fs.existsSync(p),text:async()=>lit(p),arrayBuffer:async()=>{const b=fs.readFileSync(p);return b.buffer.slice(b.byteOffset,b.byteOffset+b.length)}}},
    postMessage:d=>setImmediate(()=>moi.onmessage&&moi.onmessage({data:d}))});
  ctx.self=ctx;ctx.importScripts=(...l)=>l.forEach(u=>vm.runInContext(blobs.get(u)??lit(path.join(RACINE,u)),ctx,{filename:u}));
  this.ctx=ctx;Worker.dernier=this;vm.runInContext(lit(path.join(RACINE,f)),ctx,{filename:f})}
  postMessage(d){this.ctx.onmessage({data:d})}}
module.exports=async function(){
  const ctx=vm.createContext({console,setTimeout,clearTimeout,Worker,location:{protocol:'https:'},document:{createElement:()=>({})},
    clamp:(v,a,b)=>Math.max(a,Math.min(b,v)),wc:t=>(t.match(/[\p{L}\p{N}]+(?:[’'\-][\p{L}\p{N}]+)*/gu)||[]).length,
    P:{settings:{},characters:[],world:[],dict:[]}});ctx.window=ctx;
  vm.runInContext(lit(path.join(SRC,'nlp.js'))+'\n;'+lit(path.join(SRC,'courants.js'))+'\n;'+lit(path.join(SRC,'gl.js'))+'\n;this.NLP=NLP;this.GL=GL;this.catOf=catOf;this.catFine=catFine;',ctx);
  const{NLP,GL}=ctx;
  return{NLP,GL,catOf:ctx.catOf,catFine:ctx.catFine,P:ctx.P,
    /* renvoie, pour chaque texte, les remarques de correction telles que l'app les affiche (le style est écarté) */
    /* livres : pour chaque texte, le livre (la source) dont il vient ; sans cela chaque texte est jugé seul. Un mot écrit 3 fois dans son livre va dans « À vérifier », comme dans l'app. */
    async remarques(textes,doutes,livres){let res=await GL.check(textes);if(GL.state==='error')throw new Error('Grammalecte ne démarre pas');
      if(this.modele||process.env.NEURONE)res=Worker.dernier.ctx.__gl.neurone(textes,res.map(r=>({g:r.g,sp:r.sp})),await require('./neurone-node.js')(textes)); // comme sur un ordinateur : les règles, puis le petit modèle
      const out=[],livre=k=>livres?livres[k]:'seul'+k,F=new Map();textes.forEach((t,k)=>{const l=livre(k),m=F.get(l)||F.set(l,new Map()).get(l);for(const x of t.toLowerCase().matchAll(/[\p{L}\p{N}]+/gu))m.set(x[0],(m.get(x[0])||0)+1)});
      for(let k=0;k<textes.length;k++){const R=NLP.analyze([{id:'x',paras:[textes[k]]}],{names:[]});
        const iss=GL.toIssues('x',[textes[k]],[res[k]],GL.lexicon());if(!process.env.SANS_TRI)await GL.trieInconnus(iss,{paras:[{u:'x',p:0,t:textes[k]}],texte:()=>textes[k],freq:w=>F.get(livre(k)).get(w)||0});   // comme dans l'app : les mots inconnus sont triés en faute certaine ou « À vérifier »
        GL.merge(R,iss);
        out.push(R.issues.filter(i=>/^(gram|spell|err|typo)$/.test(i.t)||doutes&&i.t==='doute'||(i.t==='cli'&&/tournure fautive/.test(i.msg))))}
      return out}}};
module.exports.Worker=Worker;
