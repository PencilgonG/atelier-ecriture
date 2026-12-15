/* Atelier d'écriture — chargeur du correcteur Grammalecte (GPL v3, Olivier R. & Algoo SAS).
   Le moteur officiel (v2.3.1) est chargé depuis ./grammalecte/ puis exécuté localement :
   aucun texte ne quitte l'appareil. */
const SCRIPTS=["graphspell/helpers.js","graphspell/str_transform.js","graphspell/char_player.js","graphspell/lexgraph_fr.js","graphspell/ibdawg.js","graphspell/spellchecker.js","text.js","graphspell/tokenizer.js","fr/conj.js","fr/mfsp.js","fr/phonet.js","fr/cregex.js","fr/gc_options.js","fr/gc_functions.js","fr/gc_rules.js","fr/gc_rules_graph.js","fr/gc_engine.js"];
const DATA=["fr/conj_data.json","fr/phonet_data.json","fr/mfsp_data.json","graphspell/_dictionaries/fr-classic.json"];
const BASE=new URL('grammalecte/',self.location.href).href;
const RUNTIME=String.raw`
const ASSET="gl-asset:/";
class LocalReq{open(_m,url){let n=url.startsWith(ASSET)?url.slice(ASSET.length):url;if(/fr-(allvars|reform)\.json$/.test(n))n="graphspell/_dictionaries/fr-classic.json";this.n=n}overrideMimeType(){}send(){const a=__A.get(this.n);if(a===undefined)throw new Error("Ressource manquante : "+this.n);this.responseText=a}}
self.XMLHttpRequest=LocalReq;
conj.init(__A.get("fr/conj_data.json"));phonet.init(__A.get("fr/phonet_data.json"));mfsp.init(__A.get("fr/mfsp_data.json"));
gc_engine.load("JavaScript","aHSL",ASSET+"graphspell/_dictionaries");
const SP=gc_engine.getSpellChecker();
for(const [k,v] of [["typo",false],["apos",false],["html",false],["md",false],["esp",false],["nbsp",false],["redon1",false],["redon2",false],["idrule",false]])gc_engine.setOption(k,v);
const RG=creeRegles({MOR:w=>SP.getMorph(w),BON:w=>SP.isValid(w),CONJ:(v,t,p)=>conj.getConj(v,t,p),
  SUGG:w=>{const out=[];try{for(const grp of SP.suggest(w,8))for(const x of grp||[])if(typeof x==='string')out.push(x)}catch(e){}return out}});
const CX=creeContexte({MOR:w=>SP.getMorph(w),poids:self.__poids});self.__poids=null;
/* ajoute les règles maison aux remarques de Grammalecte ; la règle maison l'emporte sur les alertes qu'elle touche */
function maison(t,g){let l=[];try{l=RG.verifie(t)}catch(e){console.error('règles maison',e)}
  const o=[...g.filter(x=>!RG.aRetirer(t,x)&&!l.some(y=>y.s<x.e&&x.s<y.e||x.s-y.e>=0&&x.s-y.e<2||y.s-x.e>=0&&y.s-x.e<2)),...l];
  /* le modèle de contexte ne parle que là où personne n'a rien vu */
  let c=[],non=[];try{c=CX.verifie(t);non=CX.confirme(t,o)}catch(e){console.error('modèle de contexte',e)}
  /* fausse alerte démentie par le contexte ; simple doute des règles gardé seulement si le contexte est du même avis */
  for(let k=o.length-1;k>=0;k--)if(non.includes(o[k])||o[k].doute&&CX.actif()&&o[k].rule==='m_ou_lieu_general')o.splice(k,1);
  /* à côté d'une autre alerte, le contexte ne parle que s'il est très sûr (« songé à télégraphié » : Grammalecte n'accuse que « à ») */
  const R=[...o,...c.filter(x=>!o.some(y=>y.s<x.e&&x.s<y.e||(x.doute||x.m<3||/^m_/.test(y.rule||''))&&y.s<=x.e+1&&x.s<=y.e+1))];
  /* les deux écritures se tiennent : jamais une faute annoncée, un simple doute */
  for(const x of R)try{if(!x.doute&&RG.hesite(t,x))x.doute=true}catch(e){console.error('cas ambigus',e)}
  return R}
self.__gl={
 check(paras){return paras.map(t=>{const g=[],sp=[];if(t&&t.trim()){try{for(const e of gc_engine.parse(t,"FR",false,null,false))g.push({s:e.nStart,e:e.nEnd,msg:e.sMessage,sug:(e.aSuggestions||[]).slice(0,6),rule:e.sRuleId,type:e.sType||""})}catch(err){}try{for(const k of SP.parseParagraph(t))sp.push({s:k.nStart,e:k.nEnd,w:k.sValue})}catch(err){}}return{g:t&&t.trim()?maison(t,g):g,sp}})},
 suggest(w,avant){try{return RG.suggere(w,avant||'')}catch(e){console.error('suggestions',e);return[]}},
 known(w){try{return SP.isValid(w)}catch(e){return true}},
 morph(words){return words.map(w=>{try{return (SP.getMorph(w)||[]).map(String)}catch(e){return[]}})},
 lemma(w){try{const out=new Set();for(const m of SP.getMorph(w)||[]){const x=String(m).match(/>([^/\s]+)/);if(x)out.add(x[1])}return[...out]}catch(e){return[]}}
};`;
let ready=null;
async function boot(){
  const txt=async f=>{const r=await fetch(BASE+f);if(!r.ok)throw new Error('Téléchargement impossible : '+f);return r.text()};
  /* poids du modèle de contexte : sans eux, le reste du correcteur marche quand même */
  const bin=async f=>{try{const r=await fetch(BASE+f);return r.ok?await r.arrayBuffer():null}catch(e){return null}};
  const [scripts,data,regles,contexte,poids]=await Promise.all([Promise.all(SCRIPTS.map(txt)),Promise.all(DATA.map(txt)),txt('../regles.js'),txt('../contexte.js'),bin('../data/contexte-1.bin')]);
  self.__poids=poids;
  const src=`"use strict";(()=>{const process=undefined,require=undefined,exports=undefined,module=undefined;const __A=new Map(${JSON.stringify(DATA.map((d,i)=>[d,data[i]]))});\n`+SCRIPTS.map((n,i)=>`var __dirname="gl-asset:/${n.includes('/')?n.slice(0,n.lastIndexOf('/')):''}";\n${scripts[i]}`).join('\n')+'\n'+regles+'\n'+contexte+'\n'+RUNTIME+'\n})();';
  importScripts(URL.createObjectURL(new Blob([src],{type:'text/javascript'})));
}
self.onmessage=async({data:d})=>{
  try{if(!ready)ready=boot();await ready;
    const r=d.m==='check'?self.__gl.check(d.paras):d.m==='suggest'?self.__gl.suggest(d.w,d.avant):d.m==='morph'?self.__gl.morph(d.words):d.m==='lemma'?self.__gl.lemma(d.w):d.m==='ping'?true:null;
    self.postMessage({id:d.id,r});
  }catch(err){ready=null;self.postMessage({id:d.id,err:String(err&&err.message||err)})}
};
