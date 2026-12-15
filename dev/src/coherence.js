/* ================== COHÉRENCE DU LIVRE : noms qui varient, temps du récit, mots rares répétés, graphies hésitantes ==================
   COH.analyse(units,opt) travaille sur [{id,paras}] dans l'ordre du livre et renvoie quatre listes de remarques {u,p,s,e,msg,sug,t:'coh'}.
   opt : {noms:[noms des fiches], morph: fonction(mots) → étiquettes Grammalecte, ou rien hors du site} */
const COH=(()=>{
  const nu=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/œ/g,'oe');
  /* même prononciation probable : Léa/Léah, Mathieu/Matthieu, Cathy/Kathy */
  const son=s=>nu(s).replace(/ph/g,'f').replace(/h/g,'').replace(/y/g,'i').replace(/ck|qu|q|c(?![ei])/g,'k').replace(/(.)\1+/g,'$1').replace(/[sxtz]$/,'').replace(/(.)e$/,'$1');
  function ecart(a,b){if(Math.abs(a.length-b.length)>1)return 2;let i=0;while(i<a.length&&a[i]===b[i])i++;let x=a.length-1,y=b.length-1;while(x>=i&&y>=i&&a[x]===b[y]){x--;y--}const p=x-i+1,q=y-i+1;
    return p<=1&&q<=1||p===2&&q===2&&a[i]===b[i+1]&&a[i+1]===b[i]?1:2}
  const rem=(o,msg,sug)=>({u:o.u,p:o.p,s:o.s,e:o.e,t:'coh',msg,sug});
  const fois=n=>n+' fois';
  /* ---- 1. noms qui varient ---- */
  function noms(occ,fiches){
    const C=new Map();for(const o of occ)if(o.nom)(C.get(o.w)||C.set(o.w,[]).get(o.w)).push(o);
    const connus=new Set(fiches.flatMap(n=>n.split(/[\s,;’'-]+/)).filter(w=>w.length>2&&/^\p{Lu}/u.test(w)));connus.forEach(w=>C.has(w)||C.set(w,[]));
    const minuscules=new Set(occ.filter(o=>o.w===o.lw).map(o=>o.lw)),L=[...C].filter(([w])=>w.length>2&&!/^\p{Lu}+$/u.test(w)),out=[];
    for(let i=0;i<L.length;i++)for(let j=i+1;j<L.length;j++){let[a,A]=L[i],[b,B]=L[j];if(connus.has(a)&&connus.has(b))continue;
      const A1=nu(a),B1=nu(b),meme=A1===B1||son(a)===son(b)&&A1[0]===B1[0]&&(ecart(A1,B1)<2||Math.min(a.length,b.length)>4);if(!meme&&(Math.min(a.length,b.length)<4||ecart(a.toLowerCase(),b.toLowerCase())>1))continue;
      if(A1===B1+'s'||B1===A1+'s')continue; // les Martin(s) : pluriel de famille
      if(connus.has(b)||!connus.has(a)&&B.length>A.length){[a,A,b,B]=[b,B,a,A]}if(!B.length)continue; // a : forme de référence, b : variante
      const sur=connus.has(a);if(!meme&&!(B.length<=2&&A.length>=(sur?1:4)*B.length+2))continue;if(!meme&&minuscules.has(b.toLowerCase()))continue;
      for(const o of B)out.push(rem(o,`« ${b} » (${fois(B.length)}) ou « ${a} »${A.length?` (${fois(A.length)})`:''} ?`,sur?`La fiche indique « ${a} ».`:'Deux écritures très proches : est-ce la même personne, le même lieu ?'))}
    return out}
  /* ---- 2. temps du récit ---- */
  async function temps(units,morph){
    if(!morph)return null;const guil=/«[^»]*»?|“[^”]*”?|[:.!?…»]\s*[—–]\s.*$/g,P=[],vus=new Set();
    units.forEach(u=>u.paras.forEach((t,p)=>{if(/^\s*[—–-]/.test(t))return;const r=t.replace(guil,m=>' '.repeat(m.length)),T=NLP.tokens(r);if(T.length<5)return;P.push({u:u.id,p,T,t:r});T.forEach(k=>vus.add(k.lw))}));
    const mots=[...vus],E=new Map(),PRES=/^(?:est|sont|a|ont|va|vont|ai|suis|sommes|avons)$/;for(let i=0;i<mots.length;i+=4000){const part=mots.slice(i,i+4000),r=await morph(part);part.forEach((w,k)=>E.set(w,r[k]||[]))}
    const verbe=w=>{const m=E.get(w)||[];if(PRES.test(w))return'p';if(!m.length||!m.every(x=>/:V/.test(x)&&!/:[QAN]\b/.test(x)))return'';const pre=m.some(x=>/:Ip\b/.test(x)),pas=m.some(x=>/:I[qs]\b/.test(x));return pre&&!pas?'p':pas&&!pre?'q':''};
    const participe=w=>(E.get(w)||[]).some(x=>/:Q\b/.test(x)),out=[];const scene=new Map();
    for(const x of P){let q=0,n=0,vp=null,vq=null;x.T.forEach((k,i)=>{const v=verbe(k.lw);if(!v||/^(?:veuillez|voici|voilà)$/.test(k.lw))return;
        if(v==='p'&&(/(?:c|qu)[’']$/i.test(x.t.slice(Math.max(0,k.s-3),k.s))||x.T.slice(i+1,i+4).some(z=>participe(z.lw))&&PRES.test(k.lw)||x.T[i-1]?.lw==='y'))return;
        if(v==='q'){q++;vq=vq||k}else{n++;vp=vp||k}});
      x.c=q>=2&&q>=3*n?'q':n>=2&&n>=3*q?'p':'';x.v=x.c==='q'?vq:vp;if(x.c)(scene.get(x.u)||scene.set(x.u,[]).get(x.u)).push(x)}
    for(const l of scene.values()){const q=l.filter(x=>x.c==='q').length,n=l.length-q;if(!q||!n)continue;const dom=q===n?l[0].c:q>n?'q':'p';
      let suite=false;for(const x of l){if(x.c===dom){suite=false;continue}if(!suite)out.push({u:x.u,p:x.p,s:x.v.s,e:x.v.e,t:'coh',msg:x.c==='p'?'Ce paragraphe passe au présent, alors que le reste de la scène est au passé.':'Ce paragraphe passe au passé, alors que le reste de la scène est au présent.',sug:'Volontaire (souvenir, vérité générale) ou à harmoniser ?'});suite=true}}
    return out}
  /* ---- 3. mots rares répétés à faible distance ---- */
  async function rares(occ,exclus,morph){const G=new Map(),out=[];
    for(const o of occ){if(o.lw.length<6||o.lw.includes('-')||o.w!==o.lw||NLP.STOP.has(o.lw))continue;const s=NLP.stem(o.lw);if(s.length<4||COURANTES.has(s)||exclus.has(o.lw))continue;(G.get(s)||G.set(s,[]).get(s)).push(o)}
    /* les noms (casquette, fiacre…) sont souvent des objets de la scène : on ne garde que les mots qui décrivent, adjectifs, verbes, adverbes */
    const L=[...G.values()].filter(l=>l.length>1&&l.length<=5&&l.some((o,i)=>i&&o.pos-l[i-1].pos<=300)),M=morph?await morph(L.map(l=>l[l.length-1].lw)):[];
    for(const[n,l]of L.entries()){if((M[n]||[]).some(x=>/:N\b/.test(x)))continue;for(let i=1;i<l.length;i++){const d=l[i].pos-l[i-1].pos;if(d<10||d>300)continue;out.push(rem(l[i],`« ${l[i].w} » : mot peu courant, déjà employé ${d} mots plus haut${l[i-1].w!==l[i].w?` (« ${l[i-1].w} »)`:''}.`,'Un mot rare se remarque : une seule fois par passage suffit.'))}}
    return out}
  /* ---- 4. graphies hésitantes : les deux sont admises, mais il faut s'en tenir à une seule ---- */
  const CLE=new Map();`clé|clef cuiller|cuillère paie|paye bonhomie|bonhommie oignon|ognon nénuphar|nénufar tsar|czar yaourt|yoghourt|yogourt soûl|saoul gaiement|gaîment paiement|payement cacahuète|cacahouète bistrot|bistro
   fantasme|phantasme imbécillité|imbécilité chariot|charriot combatif|combattif asseoir|assoir quincaillier|quincailler relais|relai week-end|weekend porte-monnaie|portemonnaie pique-nique|piquenique croque-monsieur|croquemonsieur
   tic-tac|tictac ping-pong|pingpong extra-terrestre|extraterrestre hi-fi|hifi pot-pourri|potpourri haut-parleur|hautparleur acuponcture|acupuncture ouah|waouh|wahou ok|okay`.split(/\s+/).forEach(x=>{const l=x.split('|');l.forEach(v=>{CLE.set(v,l[0]);CLE.set(v+'s',l[0]+'s')})});
  /* formes admises depuis 1990 : circonflexe sur i et u, é ou è devant une syllabe muette. Les conjugaisons (fut/fût) et les vrais couples (sur/sûr) sont écartés. */
  const VRAIS=/^(?:sûre?s?|mûre?s?|jeûnes?|crûe?s?|dûe?s?|piqûres?|faîtes?)$/;
  const cle=w=>{const c=CLE.get(w);if(c)return c;let r=w;
    if(/[îû]/.test(w)&&!VRAIS.test(w)&&(!/(?:[îû]t|înt|[îû][mt]es|[îû]nmes)$/.test(w)||/(?:aît|goût|coût|août)$/.test(w)))r=r.replace(/î/g,'i').replace(/û/g,'u');
    return r.replace(/[éè](?=[^aeiouyéèê]{1,2}er(?:ai|as|a|ons|ez|ont|ais|ait|aient|ions|iez|ie|ies)$)/,'é').replace(/^évène/,'événe').replace(/^(all|cr|s|r)è(?=gement|cheresse|glement)/,'$1é').replace(/^cèleri/,'céleri')};
  function graphies(occ){const G=new Map(),out=[];
    for(const o of occ){const w=o.lw;if(w.length<3&&w!=='ok')continue;const c=cle(w);const g=G.get(c)||G.set(c,new Map()).get(c);(g.get(w)||g.set(w,[]).get(w)).push(o)}
    for(const g of G.values()){if(g.size<2)continue;const l=[...g].sort((a,b)=>b[1].length-a[1].length),[ref,R]=l[0];
      for(const[w,W]of l.slice(1))for(const o of W)out.push(rem(o,`« ${w} » (${fois(W.length)}) ou « ${ref} » (${fois(R.length)}) ?`,'Les deux écritures sont admises : garde la même dans tout le livre.'))}
    return out}
  async function analyse(units,{noms:fiches=[],morph=null}={}){
    const occ=[];let pos=0;units.forEach(u=>u.paras.forEach((t,p)=>{const T=NLP.tokens(t);T.forEach((k,i)=>{const av=t.slice(i?T[i-1].e:0,k.s);
      occ.push({u:u.id,p,s:k.s,e:k.e,w:k.w,lw:k.lw,pos:pos++,nom:/^\p{Lu}\p{Ll}/u.test(k.w)&&i>0&&!/[.!?…:«»“”"—–]/.test(av)})})}));
    const ordre=new Map(units.map((u,k)=>[u.id,k])),tri=l=>l&&l.sort((a,b)=>ordre.get(a.u)-ordre.get(b.u)||a.p-b.p||a.s-b.s);
    const exclus=new Set(fiches.flatMap(n=>n.toLowerCase().split(/[\s,;’'-]+/)));
    return{noms:tri(noms(occ,fiches)),temps:tri(await temps(units,morph)),rares:tri(await rares(occ,exclus,morph)),graphies:tri(graphies(occ))}}
  return{analyse}})();
