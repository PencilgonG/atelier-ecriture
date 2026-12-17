// Mesure de généralisation : on injecte des fautes, par familles, dans de vrais romans (romans.json), puis on regarde si elles sont vues.
//   node injection.js              tableau par catégorie (--familles : par famille) ; romans.json : chapitres pairs = essai, impairs = ancien contrôle
//   controle.json = contrôle à l'aveugle (40 romans tirés au sort) : CHIFFRES SEULEMENT, ne jamais en afficher le texte ni le détail des alertes
//   node injection.js --rates x    exemples ratés de la famille x, lot essai SEULEMENT
// Une faute compte comme vue si une alerte, absente du texte d'origine, touche le mot fautif.
const MAX=+process.env.MAX||150;                                     // fautes par famille et par lot
const FINI=/:(?:Ip|Iq|Is|If|K|Sp|Sq)\b/;
module.exports=async function(M,sansMesure){
  const L=require(process.env.ROMANS||'./romans.json');const items=[];                   // un item = une phrase
  L.forEach((ch,n)=>ch.paragraphes.forEach(t=>{const dlg=/^\s*[—–-]/.test(t);M.NLP.sentences(t).forEach(x=>{const s=t.slice(x.s,x.e).trim();if(s.length>25&&s.length<320)items.push({s,dlg,lot:n%2?'ancien':'essai'})})}));
  if(!process.env.ROMANS)require('./controle.json').forEach(ch=>ch.paragraphes.forEach(t=>{const dlg=/^\s*[—–-]/.test(t);M.NLP.sentences(t).forEach(x=>{const s=t.slice(x.s,x.e).trim();if(s.length>25&&s.length<320)items.push({s,dlg,lot:'controle'})})}));
  const voc=new Set();items.forEach(x=>{x.T=[...x.s.matchAll(/\p{L}+(?:-\p{L}+)*/gu)].map(m=>({w:m[0],i:m.index}));x.T.forEach(k=>voc.add(k.w.toLowerCase()))});
  const V=[...voc],cand=new Set(V);V.forEach(w=>{if(/ée?s?$/.test(w))cand.add(w.replace(/ée?s?$/,'er'));variantes(w).forEach(v=>cand.add(v))});
  const C=[...cand],tags=await M.GL.morph(C),mor=new Map(C.map((w,k)=>[w,tags[k]||[]]));const a1=(w,re)=>(mor.get(w)||[]).some(x=>re.test(x)),tous=(w,re)=>(mor.get(w)||[]).length>0&&mor.get(w).every(x=>re.test(x));
  const Maj=[...new Set(items.flatMap(x=>x.T.map(k=>k.w).filter(w=>/^\p{Lu}\p{Ll}/u.test(w))))],tMaj=await M.GL.morph(Maj);Maj.forEach((w,k)=>mor.set(w,(tMaj[k]||[]).filter(x=>/:M1/.test(x)))); // prénoms, pour ambigu.js seulement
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
  /* familles ajoutées après coup, mesurées à part : elles n'entrent pas dans le TOTAL, qui reste comparable d'une version à l'autre */
  const gauche=(x,k,n)=>x.s.slice(k>n?x.T[k-n].i:0,x.T[k].i),inv=w=>[w.replace(/e?s?$/,''),w.replace(/e?s$/,'s')].filter(v=>v!==w&&pp(v));
  const SUP={
    '+ participe, avoir et « que »':(w,p,n,x,k)=>/(?:ée|és|ées|ie|is|ies|ue|us|ues|te|tes|se|ses)$/.test(w)&&pp(w)&&!a1(w,/:[me]:[si]\b/)&&/(?<!\p{L})qu(?:e|[’'])[^,;:.!?]*(?<!\p{L})(?:ai|as|a|ont|avons|avez|avais|avait|avaient|eut|eût|aurait|auraient|aura)(?: pas| jamais| déjà| encore)? $/iu.test(gauche(x,k,12))&&!a1(p,/:[NA]\b/)&&inv(w)[k%2]||'',
    '+ adjectif collé au nom':(w,p,n,x,k)=>/e$/.test(w)&&a1(w,/:A\b/)&&!a1(w,/:V|:G\b|:[me]:/)&&a1(p,/:N:f/)&&!a1(p,/:[VG]/)&&choix(w,v=>a1(v,/:A\b/)&&a1(v,/:m:[si]/))||'',
    '+ infinitif après « et », « ou »':(w,p,n,x,k)=>/^(?:et|ou|ni)$/.test(p)&&F['infinitif → -é'](w)||''};
  for(const n in SUP)F[n]=SUP[n];
  const cas=[];
  for(const lot of['essai','ancien','controle'])for(const n in F){const l=[];for(const x of items){if(x.lot!==lot)continue;
      for(let k=0;k<x.T.length;k++){const t=x.T[k];if(t.w!==t.w.toLowerCase())continue;const f=F[n](t.w,x.T[k-1]?.w||'',x.T[k+1]?.w||'',x,k);if(f){l.push({n,lot,x,deb:t.i,fin:t.i+f.length,w:t.w,f,s:x.s.slice(0,t.i)+f+x.s.slice(t.i+t.w.length)});break}}}
    const pas=Math.max(1,l.length/(lot==='controle'?2*MAX:MAX));for(let k=0;k<l.length&&cas.length<1e6;k+=pas)cas.push(l[Math.floor(k)])}
  const ambigu=require('./ambigu.js')(mor);for(const c of cas)c.ambigu=ambigu(c);
  if(sansMesure)return{cas};
  const bases=[...new Set(cas.map(c=>c.x.s))],av=await M.remarques(bases,true),avant=new Map(bases.map((s,k)=>[s,new Set(av[k].map(i=>(i.rule||i.t)+s.slice(i.s,i.e)))]));
  const R=await M.remarques(cas.map(c=>c.s),true);
  cas.forEach((c,k)=>{const d=avant.get(c.x.s),l=R[k].filter(i=>!i.minor&&i.s<c.fin&&c.deb<i.e&&!d.has((i.rule||i.t)+c.s.slice(i.s,i.e)));c.vu=l.some(i=>i.t!=='doute');c.doute=l.length>0;
    const voulu=c.x.s;c.juste=l.some(i=>(i.fix||[]).slice(0,3).some(v=>c.s.slice(0,i.s)+v+c.s.slice(i.e)===voulu));const z=l.filter(i=>i.t!=='doute').find(i=>(i.fix||[]).length);c.premiere=!!z&&c.s.slice(0,z.s)+z.fix[0]+c.s.slice(z.e)===voulu});
  const sup=new Set(Object.keys(SUP));return{cas:cas.filter(c=>!sup.has(c.n)),sup:cas.filter(c=>sup.has(c.n)),familles:Object.keys(F)}};
if(require.main===module)(async()=>{const M=await require('./moteur.js')(),{cas,sup,familles}=await module.exports(M);
  const o=process.argv.indexOf('--rates');if(o>0){const x=process.argv[o+1];[...cas,...sup].filter(c=>c.lot==='essai'&&!c.vu&&c.n.includes(x)).filter((c,k,l)=>k%Math.max(1,Math.floor(l.length/(+process.argv[o+2]||40)))===0).forEach(c=>console.log((c.x.dlg?'D ':'  ')+c.s.slice(0,c.deb)+'['+c.f+']'+c.s.slice(c.fin)));return}
  /* tableau par catégorie : ce que l'app annonce comme faute, puis en comptant aussi « À vérifier » */
  const CATEG={'Homophones : a, à':['a → à','à → a'],'Homophones : ou, où':['ou → où','où → ou'],'Homophones : et, est':['et → est','est → et'],'Homophones : ces, ses':['ces → ses','ses → ces'],'Homophones : son/sont, on/ont, ce/se':['son → sont','sont → son','on → ont','ont → on','ce → se','se → ce'],'Homophones : la/là, leur(s), peu/peut':['la → là','là → la','leur → leurs','leurs → leur','peu → peut','peut → peu'],'Homophones : voir, voire':['voir → voire','voire → voir'],
    '-er ou -é':['infinitif → -é','-é → infinitif'],'Accord sujet-verbe':['verbe pluriel → singulier','verbe singulier → pluriel'],'Participe passé accordé':['participe accordé → invariable'],"Accord de l'adjectif":['adjectif féminin → masculin','adjectif pluriel → singulier'],'Concordance des temps':['conditionnel → futur']};
  const lot=process.argv.includes('--essai')?['essai']:['essai','ancien','controle'],pc=(l,f)=>(l.length?(l.filter(f).length/l.length*100).toFixed(0)+' %':'–').padStart(6),sur=c=>c.vu,dt=c=>c.doute&&!c.vu;
  const li=(n,l)=>console.log('  '+n.padEnd(38)+lot.map(x=>{const k=l.filter(c=>c.lot===x),C=k.filter(c=>!c.ambigu),A=k.filter(c=>c.ambigu);return String(C.length).padStart(6)+pc(C,sur)+pc(C,dt)+pc(C.filter(c=>c.vu),c=>c.premiere)+String(A.length).padStart(7)+pc(A,sur)+pc(A,dt)}).join('   |'));
  console.log('  Fautes injectées dans les romans. Certaines : nombre, annoncées, en plus dans « À vérifier », et, parmi les annoncées, 1re correction proposée juste.\n  Ambiguës (les deux phrases sont correctes) : nombre, annoncées à tort, « À vérifier ».\n  '+' '.repeat(38)+lot.map(x=>({essai:'   ESSAI  certaines',ancien:'   ANCIEN certaines',controle:'   CONTRÔLE certaines'}[x]).padEnd(27)+'ambiguës      ').join('     '));
  if(process.argv.includes('--familles'))for(const n of familles)li(n,[...cas,...sup].filter(c=>c.n===n));else for(const n in CATEG)li(n,cas.filter(c=>CATEG[n].includes(c.n)));
  li('TOTAL',cas);if(!process.argv.includes('--familles'))for(const n of new Set(sup.map(c=>c.n)))li(n,sup.filter(c=>c.n===n))})();
