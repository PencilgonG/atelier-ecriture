// node calibre.js travail.json [constructions à montrer] [n]
// marge du contexte par construction de l'analyseur : bonnes corrections, mauvaises, fausses alertes sur texte propre
const path=require('path');process.env.ROMANS=path.resolve(process.argv[2]);process.env.MAX='400';
const A=path.join(__dirname,'../../'),T=path.join(__dirname,'../tests/correction/'),{Worker}=require(T+'moteur.js');const fs=require('fs');
fs.writeFileSync(A+'gl-worker-dbg2.tmp.js',fs.readFileSync(A+'gl-worker.js','utf8').replace("self.__gl={","self.__dbg={remarques,RG,CX,AN};\nself.__gl={"));
const w=new Worker('gl-worker-dbg2.tmp.js');w.onmessage=async()=>{fs.unlinkSync(A+'gl-worker-dbg2.tmp.js');const{AN,CX}=w.ctx.__dbg;const lg=console.log;console.log=()=>{};const M=await require(T+'moteur.js')();const{cas}=await require(T+'injection.js')(M,true);console.log=lg;
 const H={},voir=process.argv[3]?new RegExp(process.argv[3]):null,ex=[];const bin=m=>m<=-9?0:m<-3?1:m<0?2:m<1.2?3:m<3?4:m<5?5:6;const add=(c,k,m)=>{const h=H[c]=H[c]||{ok:Array(7).fill(0),ko:Array(7).fill(0),fa:Array(7).fill(0)};h[k][bin(m)]++};
 const F=cas.filter(c=>c.lot==='essai'&&!c.ambigu&&/verbe|participe|adjectif/.test(c.n));
 for(const f of F)for(const x of AN.verifie(f.s))if(x.s<f.fin&&f.deb<x.e){const ok=f.s.slice(0,x.s)+x.sug[0]+f.s.slice(x.e)===f.x.s;add(x.cas,ok?'ok':'ko',CX.marge(f.s,x))}
 for(const p of require(process.env.ROMANS).flatMap(x=>x.paragraphes))for(const x of AN.verifie(p)){const m=CX.marge(p,x);add(x.cas,'fa',m);if(voir&&voir.test(x.cas))ex.push(x.cas+' '+m.toFixed(1)+' '+p.slice(Math.max(0,x.s-90),x.s)+'['+p.slice(x.s,x.e)+'→'+x.sug[0]+']'+p.slice(x.e,x.e+40))}
 lg('marge :                     sans  <-3   <0 <1.2   <3   <5   >5');Object.entries(H).sort().forEach(([c,h])=>{const f=l=>l.map(x=>String(x||'.').padStart(5)).join('');lg(c.padEnd(22)+'ok '+f(h.ok)+(h.ko.some(x=>x)?'\n'+' '.repeat(22)+'ko '+f(h.ko):'')+'\n'+' '.repeat(22)+'FA '+f(h.fa))});ex.slice(0,+process.argv[4]||60).forEach(x=>lg(x));process.exit(0)};w.postMessage({id:1,m:'ping'});
