// Mesure de généralisation : on injecte des fautes, par familles, dans de vrais romans (romans.json), puis on regarde si elles sont vues.
//   node injection.js              tableau ; chapitres pairs = essai, impairs = contrôle
//   node injection.js --rates x    exemples ratés de la famille x, lot essai SEULEMENT
// Une faute compte comme vue si une alerte, absente du texte d'origine, touche le mot fautif.
const MAX=+process.env.MAX||150;                                     // fautes par famille et par lot
const FINI=/:(?:Ip|Iq|Is|If|K|Sp|Sq)\b/;
module.exports=async function(M){
  const L=require('./romans.json');const items=[];                   // un item = une phrase
  L.forEach((ch,n)=>ch.paragraphes.forEach(t=>{const dlg=/^\s*[—–-]/.test(t);M.NLP.sentences(t).forEach(x=>{const s=t.slice(x.s,x.e).trim();if(s.length>25&&s.length<320)items.push({s,dlg,lot:n%2?'controle':'essai'})})}));
  const voc=new Set();items.forEach(x=>{x.T=[...x.s.matchAll(/\p{L}+(?:-\p{L}+)*/gu)].map(m=>({w:m[0],i:m.index}));x.T.forEach(k=>voc.add(k.w.toLowerCase()))});
  const V=[...voc],cand=new Set(V);V.forEach(w=>{if(/ée?s?$/.test(w))cand.add(w.replace(/ée?s?$/,'er'));variantes(w).forEach(v=>cand.add(v))});
  const C=[...cand],tags=await M.GL.morph(C),mor=new Map(C.map((w,k)=>[w,tags[k]||[]]));const a1=(w,re)=>(mor.get(w)||[]).some(x=>re.test(x)),tous=(w,re)=>(mor.get(w)||[]).length>0&&mor.get(w).every(x=>re.test(x));
  const pp=w=>a1(w,/:Q\b/),inf=w=>a1(w,/:Y\b/),fini=w=>tous(w,/:V/)&&a1(w,FINI);
  function variantes(w){return[w.replace(/aient$/,'ait'),w.replace(/èrent$/,'a'),w.replace(/([iu])rent$/,'$1t'),w.replace(/ent$/,'e'),w.replace(/ait$/,'aient'),w.replace(/e$/,'ent'),w.replace(/a$/,'èrent'),w.replace(/([iu])t$/,'$1rent'),w.replace(/s$/,''),w.replace(/e$/,''),w.replace(/es$/,'s'),w.replace(/es$/,''),w.replace(/ve$/,'f'),w.replace(/se$/,'x'),w+'s',w+'e',w.replace(/rait$/,'ra'),w.replace(/raient$/,'ront'),w.replace(/er$/,'é')]}
  const choix=(w,f)=>variantes(w).find(v=>v!==w&&f(v));
  /* familles : (mot, précédent, suivant, item) → forme fautive ou rien */
  const paire=(a,b,ok)=>(w,p,n)=>w===a&&(!ok||ok(p,n))?b:'';
  const F={
    'a → à':paire('a','à'),'à → a':paire('à','a'),'ou → où':paire('ou','où'),'où → ou':paire('où','ou'),'et → est':paire('et','est'),'est → et':paire('est','et'),
    'ces → ses':paire('ces','ses'),'ses → ces':paire('ses','ces'),'son → sont':paire('son','sont'),'sont → son':paire('sont','son'),'on → ont':paire('on','ont'),'ont → on':paire('ont','on'),
    'ce → se':paire('ce','se'),'se → ce':paire('se','ce'),'la → là':paire('la','là'),'là → la':paire('là','la'),'leur → leurs':paire('leur','leurs'),'leurs → leur':paire('leurs','leur'),'peu → peut':paire('peu','peut'),'peut → peu':paire('peut','peu'),
    'voir → voire':paire('voir','voire'),'voire → voir':paire('voire','voir'),
    'infinitif → -é':w=>/er$/.test(w)&&tous(w,/:Y\b/)&&pp(w.replace(/er$/,'é'))?w.replace(/er$/,'é'):'',
    '-é → infinitif':w=>/é$/.test(w)&&tous(w,/:Q\b/)&&inf(w.replace(/é$/,'er'))?w.replace(/é$/,'er'):'',
    'verbe pluriel → singulier':w=>/nt$/.test(w)&&fini(w)&&!a1(w,/:3s/)&&choix(w,v=>a1(v,/:3s/)&&a1(v,FINI))||'',
    'verbe singulier → pluriel':w=>fini(w)&&a1(w,/:3s/)&&!a1(w,/:[12]s/)&&choix(w,v=>/nt$/.test(v)&&a1(v,/:3p/))||'',
    'participe accordé → invariable':w=>/(?:ée|és|ées|ie|is|ies|ue|us|ues)$/.test(w)&&pp(w)&&!a1(w,/:N\b|:I[psq]\b/)&&a1(w,/:[fp]\b/)&&!a1(w,/:[me]:[si]\b/)&&[w.replace(/e?s?$/,'')].find(v=>v!==w&&pp(v))||'',
    'adjectif féminin → masculin':w=>/e$/.test(w)&&a1(w,/:A\b/)&&!a1(w,/:N\b|:V|:G\b|:[me]:/)&&choix(w,v=>a1(v,/:A\b/)&&a1(v,/:m:[si]/))||'',
    'adjectif pluriel → singulier':w=>/s$/.test(w)&&a1(w,/:A\b/)&&!a1(w,/:N\b|:V|:G\b|:[si]\b/)&&choix(w,v=>v===w.slice(0,-1)&&a1(v,/:A\b/))||'',
    'conditionnel → futur':w=>/rai(?:t|ent)$/.test(w)&&tous(w,/:K\b/)&&choix(w,v=>/r(?:a|ont)$/.test(v)&&a1(v,/:If\b/))||''};
  const cas=[];
  for(const lot of['essai','controle'])for(const n in F){const l=[];for(const x of items){if(x.lot!==lot)continue;
      for(let k=0;k<x.T.length;k++){const t=x.T[k];if(t.w!==t.w.toLowerCase())continue;const f=F[n](t.w,x.T[k-1]?.w||'',x.T[k+1]?.w||'');if(f){l.push({n,lot,x,deb:t.i,fin:t.i+f.length,w:t.w,f,s:x.s.slice(0,t.i)+f+x.s.slice(t.i+t.w.length)});break}}}
    const pas=Math.max(1,l.length/MAX);for(let k=0;k<l.length&&cas.length<1e6;k+=pas)cas.push(l[Math.floor(k)])}
  const bases=[...new Set(cas.map(c=>c.x.s))],av=await M.remarques(bases),avant=new Map(bases.map((s,k)=>[s,new Set(av[k].map(i=>(i.rule||i.t)+s.slice(i.s,i.e)))]));
  const R=await M.remarques(cas.map(c=>c.s));
  cas.forEach((c,k)=>{const d=avant.get(c.x.s),l=R[k].filter(i=>!i.minor&&i.s<c.fin&&c.deb<i.e&&!d.has((i.rule||i.t)+c.s.slice(i.s,i.e)));c.vu=l.length>0;
    const voulu=c.x.s;c.juste=l.some(i=>(i.fix||[]).slice(0,3).some(v=>c.s.slice(0,i.s)+v+c.s.slice(i.e)===voulu))});
  return{cas,familles:Object.keys(F)}};
if(require.main===module)(async()=>{const M=await require('./moteur.js')(),{cas,familles}=await module.exports(M);
  const o=process.argv.indexOf('--rates');if(o>0){const x=process.argv[o+1];cas.filter(c=>c.lot==='essai'&&!c.vu&&c.n.includes(x)).filter((c,k,l)=>k%Math.max(1,Math.floor(l.length/(+process.argv[o+2]||40)))===0).forEach(c=>console.log((c.x.dlg?'D ':'  ')+c.s.slice(0,c.deb)+'['+c.f+']'+c.s.slice(c.fin)));return}
  const p=l=>(l.length?(l.filter(c=>c.vu).length/l.length*100).toFixed(0).padStart(4)+' %':'   – ')+String(l.length).padStart(5),q=l=>l.length?(l.filter(c=>c.juste).length/l.length*100).toFixed(0).padStart(6)+' %':'     –';
  console.log('  Fautes injectées dans les romans    essai (nb)   contrôle (nb)   bien corrigées');
  const li=(n,l)=>console.log('  '+n.padEnd(34)+p(l.filter(c=>c.lot==='essai'))+'    '+p(l.filter(c=>c.lot==='controle'))+'     '+q(l));
  for(const n of familles)li(n,cas.filter(c=>c.n===n));li('TOTAL',cas)})();
