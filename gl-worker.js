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
const AN=creeAnalyse(RG.outils);
const CX=creeContexte({MOR:w=>SP.getMorph(w),poids:self.__poids});self.__poids=null;
const ACCORD=/_gn_|ppas|conj_|^m_(?:epithete|adj_|pp_|attribut|rue|qui|sujet|etait|c_etaient|incise)|^c_(?:genre|nombre|verbe)/;
/* ajoute les règles maison aux remarques de Grammalecte ; la règle maison l'emporte sur les alertes qu'elle touche */
function maison(t,g){let l=[];try{l=RG.verifie(t)}catch(e){console.error('règles maison',e)}
  const o=[...g.filter(x=>!RG.aRetirer(t,x)&&!l.some(y=>y.s<x.e&&x.s<y.e||x.s-y.e>=0&&x.s-y.e<2||y.s-x.e>=0&&y.s-x.e<2)),...l];
  /* le modèle de contexte ne parle que là où personne n'a rien vu */
  let c=[],non=[];try{c=CX.verifie(t)}catch(e){console.error('modèle de contexte',e)}
  /* analyse de la phrase : accords que les règles précédentes n'ont pas vus */
  try{const an=AN.verifie(t);
    /* « la chapelle des Sablonnières qu'on n'a pas abattue » : un antécédent admet la forme écrite, pas de faute */
    if(an.justes)for(let k=o.length-1;k>=0;k--)if(/COD_que_avoir/.test(o[k].rule||'')&&an.justes.includes(o[k].s))o.splice(k,1);
    for(const L of[o,c])for(let k=L.length-1;k>=0;k--){let z=0;try{z=RG.tolere(t,L[k])}catch(e){console.error('tolérance',e)}if(z===1)L.splice(k,1);else if(z===2&&((L[k].sug||[]).length||!L.some(y=>y!==L[k]&&Math.abs(y.s-L[k].e)<3||y!==L[k]&&Math.abs(L[k].s-y.e)<3)))L[k].doute=true}
    for(const L of[o,c])for(let k=L.length-1;k>=0;k--){const x=L[k],z=((x.sug||[])[0]||'').toLowerCase();if(z==='est'&&an.et.has(x.s))x.doute=true;else if(z==='ou'&&an.ou.has(x.s))x.doute=true;else if(z==='à'&&an.est.has(x.s))L.splice(k,1)}
    if(an.est)for(const L of[o,c])for(let k=L.length-1;k>=0;k--)if(/^(?:et|on)$/i.test((L[k].sug||[])[0]||'')&&an.est.has(L[k].s))L.splice(k,1);
    /* veto : accord juste ou impossible à prouver faux → rien ; un candidat l'admet → « À vérifier » */
    const ote=[];for(const L of[o,c])for(let k=L.length-1;k>=0;k--){const x=L[k],r=x.rule||'';if(L===c&&ote.some(y=>y.s<x.e&&x.s<y.e)){L.splice(k,1);continue}if(!ACCORD.test(r)||/^o_|^a_/.test(x.cas||r)||!(x.sug||[]).length&&!/_gn_|ppas|conj/.test(r))continue;/* règle de sujet et modèle de contexte du même avis contre l'analyseur : on ne retire rien */
      if(/^m_(?:qui|sujet|etait)/.test(r)&&CX.marge(t,x)>0)continue;if(an.vrai.has(x.s)){ote.push(x);L.splice(k,1)}else if(an.peut.has(x.s))x.doute=true}
    /* « elle sentit ses joues brûler et fit semblant » : « fit » a « elle » pour sujet, aucune règle ne le corrige d'après « joues » */
    if(an.libres){const faux=x=>an.libres.includes(x.s)&&!/^a_/.test(x.rule||'')&&(x.rule==='c_verbe s|p'||/conj|m_sujet|m_qui/.test(x.rule||''));for(const L of[o,c])for(let k=L.length-1;k>=0;k--)if(faux(L[k]))L.splice(k,1)}
    for(const x of an){let tl=0;try{tl=RG.tolere(t,{...x,sug:[...x.sug]})}catch(e){}if(tl===1)continue;if(x.cas.startsWith('o_')){for(const L of[o,c])for(let k=L.length-1;k>=0;k--)if(L[k].s<x.e&&x.s<L[k].e&&(L[k].doute||x.rule==='a_infinitif'))L.splice(k,1)}const y=o.find(y=>y.s<x.e&&x.s<y.e);if(y||x.rule==='a_verbe'&&c.some(z=>z.s===x.s&&z.cat==='homophones')){if(y&&y.s===x.s&&y.e===x.e&&(y.sug||[])[0]===x.sug[0]&&AN.avis(x.cas,CX.marge(t,x))===2){/* un doute voulu par une règle maison de sujet reste un doute */if(!(y.doute&&x.rule==='a_verbe'))y.doute=false}
      /* même endroit, autre correction : l'analyseur sait de quel mot il s'agit, donc son genre (« les divergences sont liquidées ») */
      else if(y&&y.s===x.s&&y.e===x.e&&x.rule!=='a_verbe'&&y.cat!=='homophones'&&x.rule!=='a_epithete'&&/ppas|m_pp|m_epithete/.test(y.rule||'')&&AN.avis(x.cas,CX.marge(t,x))===2){x.doute=!!y.doute||RG.hesite(t,y);x.sug=[...new Set([...x.sug,...(y.sug||[])])];o[o.indexOf(y)]=x}
      continue}
    /* il faut que le contexte ne soit pas d'un autre avis ; un simple doute n'est gardé que si le contexte le partage */
    const v=AN.avis(x.cas,CX.marge(t,x));if(!v)continue;x.doute=v<2||tl===2;o.push(x)}}catch(e){console.error('analyse de phrase',e)}
  try{non=CX.confirme(t,o)}catch(e){}
  /* fausse alerte démentie par le contexte ; simple doute des règles gardé seulement si le contexte est du même avis */
  for(let k=o.length-1;k>=0;k--)if(non.includes(o[k])||o[k].doute&&CX.actif()&&o[k].rule==='m_ou_lieu_general')o.splice(k,1);
  /* à côté d'une autre alerte, le contexte ne parle que s'il est très sûr (« songé à télégraphié » : Grammalecte n'accuse que « à ») */
  const R=[...o,...c.filter(x=>!o.some(y=>y.s<x.e&&x.s<y.e))];
  for(const x of R)if(x.doute&&/^c_/.test(x.rule||'')&&o.some(y=>y.s<=x.e+1&&x.s<=y.e+1))x.voisin=true; // doute collé à une autre alerte : gardé seulement s'il l'explique
  /* les deux écritures se tiennent : jamais une faute annoncée, un simple doute */
  for(const x of R)try{if(!x.doute&&RG.hesite(t,x))x.doute=true}catch(e){console.error('cas ambigus',e)}
  return RG.arbitre(t,R)}
/* toutes les remarques de grammaire d'un texte */
function remarques(t){const g=[];try{for(const e of gc_engine.parse(t,"FR",false,null,false))g.push({s:e.nStart,e:e.nEnd,msg:e.sMessage,sug:(e.aSuggestions||[]).slice(0,6),rule:e.sRuleId,type:e.sType||""})}catch(err){}return maison(t,g)}
/* chaque correction est essayée, puis la phrase est relue :
   – une autre alerte disparaît : c'était une conséquence (« il à passé » → seulement « a »), on la retire ;
   – une nouvelle alerte apparaît : la correction n'est pas bonne, on essaie la suivante ; si aucune ne convient, simple doute */
/* « _tu_ » : règles de trait d'union (g1__tu_…), pas « conj_tu__ » (accord avec « tu ») */
const MINEUR=/maj|typo|virg|anciennes_graphies|espace|(?<!conj)_tu_|ça_çà/;
function coherent(t,R){
  const A=R.filter(x=>!x.doute&&x.sug&&x.sug[0]);if(!A.length)return R;const P=[];{const re=/[^.!?…]*(?:[.!?…]+[\s»”")]*|$)/g;let m;while((m=re.exec(t))&&m[0]){const d=P[P.length-1];if(d&&/(?:^|[\s«—(’'])(?:MM?|Mmes?|Mlles?|Drs?|Me|Mgr|St|Ste|Mrs?|etc|cf|\p{Lu})\.\s*$/u.test(t.slice(d[0],d[1])))d[1]=m.index+m[0].length;else P.push([m.index,m.index+m[0].length])}}
  const sortis=new Set();
  for(const[a,b]of P){const l=A.filter(x=>x.s>=a&&x.e<=b);if(!l.length||b-a>1500||l.length>14)continue;const note=x=>{RG.propose(t,x);x.rang=RG.rang(t,x);x.mg=CX.marge(t,x)},ordre=(x,y)=>/^c_/.test(x.rule||'')&&/^c_/.test(y.rule||'')?y.mg-x.mg:x.rang-y.rang||y.mg-x.mg||x.s-y.s;l.forEach(note);l.sort(ordre);
    let cur=t.slice(a,b),av=remarques(cur).filter(x=>!x.doute);const av0=av,dec=[];const pos=p=>p-a+dec.reduce((z,[q,n])=>z+(q<p?n:0),0);
    /* plusieurs alertes : celle dont la correction, seule, rend la phrase entière correcte passe devant */
    const dt=R.filter(x=>x.doute&&x.sug&&x.sug[0]&&/^c_/.test(x.rule||'')&&x.s>=a&&x.e<=b);dt.forEach(x=>{note(x);x.rang+=.5});
    const INF=/inf|participe_structure/,tri=[...l,...dt].sort((x,y)=>INF.test(x.rule||'')&&INF.test(y.rule||'')?y.mg-x.mg:x.rang-y.rang||y.mg-x.mg||x.s-y.s);
    if(av.length&&(l.length>1||dt.length))for(const x of tri){if(x.doute&&!l.some(y=>Math.abs(y.s-x.s)<30))continue;if(x===l[0]&&l.length===1)break;if(x.rang>=4.5&&l[0].rang<4.5)break; // changer « ils » en « il » arrangerait tout, mais c'est rarement là qu'est la faute
      const s=x.s-a,e=x.e-a,v=x.sug[0];if((x.doute||av.some(y=>y.s<e&&s<y.e))&&!remarques(cur.slice(0,s)+v+cur.slice(e)).some(y=>!y.doute&&!MINEUR.test(y.rule||''))){if(x.doute){x.doute=false;x.voisin=false;av=[...av,{s,e,sug:x.sug,rule:x.rule}]}else l.splice(l.indexOf(x),1);l.unshift(x);break}}
    for(const x of l){const s=pos(x.s),e=s+(x.e-x.s);if(!av.some(y=>y.s<e&&s<y.e||y.s===s)){if(dec.length&&av0.some(y=>y.s<x.e-a&&x.s-a<y.e))sortis.add(x);continue}
      let bon=null;const Q=x.sug.slice(0,3);for(let z=0;z<Q.length&&z<5;z++){const v=Q[z];const n=v.length-(e-s),txt=cur.slice(0,s)+v+cur.slice(e),ap=remarques(txt).filter(y=>!y.doute),neuf=ap.filter(y=>{if(MINEUR.test(y.rule||''))return false;const p=y.s>=s+v.length?y.s-n:y.s;return y.s<s+v.length&&s<y.e||Math.abs(y.s-s)<25&&!av.some(z=>z.s<=p+1&&p<=z.e+1)});
        const m=neuf.find(y=>y.s===s&&y.e===s+v.length&&y.sug&&y.sug[0]);if(m&&!Q.includes(m.sug[0])&&m.sug[0]!==cur.slice(s,e))Q.push(m.sug[0]);/* une alerte sur le mot corrigé : mauvaise correction. Ailleurs : peut-être une autre faute, masquée jusque-là, on préfère seulement les corrections qui n'en révèlent pas */
        const sur=neuf.filter(y=>y.s<s+v.length&&s<y.e).length;if(!sur&&(!bon||neuf.length<bon.nb))bon={v,txt,ap,n,nb:neuf.length};if(bon&&!bon.nb)break}
      if(bon){if(bon.v!==x.sug[0])x.sug=[bon.v,...x.sug.filter(y=>y!==bon.v)];cur=bon.txt;av=bon.ap;dec.push([x.s,bon.n])}else x.doute=true}}
  return R.filter(x=>!sortis.has(x))}
/* petit modèle neuronal : il propose, les règles et l'analyseur valident. avis : [début, fin, [[forme, marge], …]] par mot à formes voisines.
   – une alerte douteuse que le modèle propose aussi devient certaine ;
   – une faute que lui seul voit n'est certaine que si l'analyseur ou le modèle de contexte est du même avis, sinon « À vérifier » ;
   – une alerte certaine qu'il juge très improbable redevient un doute */
const LOIN=1;
const NR={sur:0,seul:1,seulAN:0,doute:0,contexte:-1,veto:-6,deux:5,temps:99};
function neurone(t,R,avis){if(!avis)return R;const N=s=>(s||'').toLowerCase().replace(/’/g,"'"),maj=(w,f)=>/^\p{Lu}/u.test(w)?f[0].toUpperCase()+f.slice(1):f;let an=null;
  for(const[s,e,L]of avis){if(!L||!L.length)continue;let[f,m]=L[0];const w=t.slice(s,e),av0=t.slice(0,s);
    /* mot détaché après une virgule, ou « qui » loin de son nom : plusieurs lectures possibles, il faut être bien plus sûr */
    if(/,\s*(?:\p{L}+ment\s+|très\s+|plus\s+|si\s+)?$/u.test(av0)||/(?:,|(?<!\p{L})et\s[^,.;]*)\s+qui\s+(?:(?:ne|se|me|te|le|la|les|lui|leur|y|en)\s+|[nsmtl][’']\s*)*$/iu.test(av0)||/r$/.test(w)&&/é$/.test(f)&&/(?<!\p{L})(?:le|la|l[’']|un|une)\s*\p{L}+\s+$/iu.test(av0))m-=LOIN;
    const x=R.find(y=>y.s<e&&s<y.e&&!MINEUR.test(y.rule||''));
    if(x){if(x.s!==s||x.e!==e)continue;const meme=N((x.sug||[])[0])===N(f),p={...x,sug:[maj(w,f)]};
      if(x.doute&&meme&&m>=(sensible(N(w),N(f))||NR.sur)&&!RG.hesite(t,p)&&!RG.tolere(t,{...p})&&!((an=an||AN.verifie(t)).peut&&an.peut.has(s))){x.doute=false;x.nr=m}
      else if(!x.doute&&m<NR.veto&&FAMNR.test(x.rule||'')&&L.some(([g])=>N(g)===N((x.sug||[])[0]))&&(/^a_/.test(x.rule||'')?m<NR.veto-2:!(an=an||AN.verifie(t)).some(y=>y.s===s&&N(y.sug[0])===N((x.sug||[])[0]))))x.doute=true;
      else if(!x.doute&&!meme&&m>=3&&!((SP.getMorph((x.sug||[])[0]||'')||[]).some(r=>/:3p/.test(r))&&(SP.getMorph(f)||[]).some(r=>/:3p/.test(r)))&&(x.sug||[]).slice(1,4).some(g=>N(g)===N(f)))x.sug=[maj(w,f),...x.sug.filter(g=>N(g)!==N(f))];
      continue}
    if(m<NR.doute||/^\p{Lu}/u.test(w)&&!/(?:^|[.!?…:«—–]\s*)$/.test(t.slice(0,s)))continue;const p={s,e,sug:[maj(w,f)],rule:'n_modele'};if(RG.hesite(t,p))continue;let tol=0;try{tol=RG.tolere(t,{...p,rule:'c_modele'})}catch(z){}if(tol===1)continue;
    const v=CX.marge(t,p);if(!an)try{an=AN.verifie(t)}catch(z){an=[]}if(an.vrai&&an.vrai.has(s))continue;const a=an.some(y=>y.s===s&&y.e===e&&N(y.sug[0])===N(f)),ok=v>-9&&v>=NR.contexte;if(!ok&&!a)continue;
    const sur=!tol&&!(m<sensible(N(w),N(f)))&&!(an.peut&&an.peut.has(s))&&(ok&&m>=NR.seul||a&&m>=NR.seulAN);const msg=/[êéè]|er$|é$/.test(f)&&/(?:er|é|ait|ez)$/.test(w)?'Ici, c’est une autre forme du verbe qui convient.':'Dans cette phrase, « '+f+' » convient mieux que « '+w.toLowerCase()+' ».';R.push({...p,msg,cat:catNR(w,f),doute:!sur,nr:m})}
  /* une seule remarque par mot : jamais deux fois la même correction, d'où qu'elles viennent */
  const vu=new Map();R=R.filter(x=>{if(MINEUR.test(x.rule||''))return true;const k=x.s+'-'+x.e,y=vu.get(k);if(!y){vu.set(k,x);return true}if(N((y.sug||[])[0])!==N((x.sug||[])[0]))return true;if(y.doute&&!x.doute){y.doute=false}return false});
  return R.sort((a,b)=>a.s-b.s)}
/* mots dont les deux écritures se tiennent souvent : il faut être bien plus sûr */
const DEUX=/^(?:ou|où|ces|ses|leurs?|la|là|et|est|fait|.*r(?:a|ont|ait|aient))$/,TEMPS=/r(?:a|ont|ait|aient)$/;
/* futur ou conditionnel : presque toujours deux lectures, jamais certain sur le seul avis du modèle */
const sensible=(w,f)=>TEMPS.test(w)&&TEMPS.test(f)?NR.temps:DEUX.test(w)?NR.deux:0;
const FAMNR=/_gn_|ppas|conj_|conf_|infi_|imp_|^[ca]_|^m_(?:epithete|adj|sujet|qui|etait|c_etaient|attribut|est_|et_|a_|ou_alternative|participe|infinitif|pp_|rue|incise|la_|appose|se_|tous|modal)/;
const catNR=(w,f)=>{const k=SP.getMorph(w.toLowerCase())||[],g=SP.getMorph(f)||[],t=(l,r)=>l.some(x=>r.test(x));return t(k,/:[AQ]\b/)&&t(g,/:[AQ]\b/)&&!t(g,/:Y\b/)?t(k,/:Q\b/)?'participe passé':'adjectif':t(k,/:3s|:3p/)&&t(g,/:3s|:3p/)&&t(k,/:V/)&&t(g,/:V/)&&w.slice(0,2).toLowerCase()===f.slice(0,2)?'accord sujet-verbe':t(g,/:Y\b|:Q\b|:Iq/)?'conjugaison':'homophones'};
const sansVoisins=R=>R.filter(x=>!(x.voisin&&x.doute));
self.__gl={
 check(paras){return paras.map(t=>{const g=[],sp=[];if(t&&t.trim()){try{for(const k of SP.parseParagraph(t))sp.push({s:k.nStart,e:k.nEnd,w:k.sValue})}catch(err){}}if(!t||!t.trim())return{g,sp};let R=remarques(t);try{R=coherent(t,R)}catch(e){console.error('corrections',e)}R=sansVoisins(R);return{g:R,sp:sp.filter(x=>!R.some(y=>/^m_pronominal/.test(y.rule)&&y.s===x.s))}})},
 /* remarques déjà calculées, relues avec l'avis du modèle neuronal */
 neurone(paras,res,avis){return paras.map((t,k)=>{try{return{g:sansVoisins(neurone(t,res[k].g.map(x=>({...x,sug:[...(x.sug||[])]})),avis[k])),sp:res[k].sp}}catch(e){console.error('modèle neuronal',e);return res[k]}})},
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
  const [scripts,data,regles,contexte,analyse,poids]=await Promise.all([Promise.all(SCRIPTS.map(txt)),Promise.all(DATA.map(txt)),txt('../regles.js'),txt('../contexte.js'),txt('../analyse.js'),bin('../data/contexte-2.bin')]);
  self.__poids=poids;
  const src=`"use strict";(()=>{const process=undefined,require=undefined,exports=undefined,module=undefined;const __A=new Map(${JSON.stringify(DATA.map((d,i)=>[d,data[i]]))});\n`+SCRIPTS.map((n,i)=>`var __dirname="gl-asset:/${n.includes('/')?n.slice(0,n.lastIndexOf('/')):''}";\n${scripts[i]}`).join('\n')+'\n'+regles+'\n'+contexte+'\n'+analyse+'\n'+RUNTIME+'\n})();';
  importScripts(URL.createObjectURL(new Blob([src],{type:'text/javascript'})));
}
self.onmessage=async({data:d})=>{
  try{if(!ready)ready=boot();await ready;
    const r=d.m==='check'?self.__gl.check(d.paras):d.m==='neurone'?self.__gl.neurone(d.paras,d.res,d.avis):d.m==='suggest'?self.__gl.suggest(d.w,d.avant):d.m==='morph'?self.__gl.morph(d.words):d.m==='lemma'?self.__gl.lemma(d.w):d.m==='ping'?true:null;
    self.postMessage({id:d.id,r});
  }catch(err){ready=null;self.postMessage({id:d.id,err:String(err&&err.message||err)})}
};
