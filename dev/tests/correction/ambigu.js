// Une faute injectée est « ambiguë » quand la phrase obtenue reste grammaticale (« il prit ces livres » / « ses livres »).
// Elle est « certaine » quand la phrase est fautive quoi qu'il arrive. Critères écrits et vérifiés à la main sur le lot d'essai
// (échantillons tirés par echantillon.js) ; ils ne regardent jamais si le correcteur a vu la faute.
const FINI=/:(?:Ip|Iq|Is|If|K|Sp|Sq)\b/,MOT=/\p{L}+[’'](?=\p{L}|$)|\p{L}+(?:-\p{L}+)*|[^\s]/gu;
const LIEU=/^(?:moments?|instants?|endroits?|heures?|jours?|époques?|temps|cas|points?|lieux?|nuits?|soirs?|matins?|années?|minutes?|là|partout|mesure|état|âge)$/;
const PREP=/^(?:de|d'|du|des|en|à|au|aux|sans|avec|pour|dans|sur|par)$/;
const COLL=/^(?:foule|plupart|moitié|nombre|majorité|multitude|troupe|bande|groupe|sorte|espèce|dizaine|douzaine|quinzaine|vingtaine|trentaine|centaine|millier|partie|reste|équipe|file|ensemble|série|quantité|peu|beaucoup|tas|flot|couple|un|une)$/;
const PERCEP=/^(?:voir|entendre|sentir|laisser|regarder|croire|écouter|faire)$/;
module.exports=function(mor){
  const m=w=>mor.get(w.toLowerCase().replace('’',"'"))||mor.get(w.toLowerCase())||[],a1=(w,re)=>m(w).some(x=>re.test(x)),lem=w=>m(w).filter(x=>/:V/.test(x)).map(x=>x.slice(1,x.indexOf('/')));
  const fini=w=>a1(w,FINI)&&!a1(w,/:N\b|:G\b/)||/^(?:est|a|ont|sont|fut|eut|était|avait)$/i.test(w),nom=w=>a1(w,/:N\b/)&&!a1(w,/:G\b/);
  const gn=(w,re)=>{const o=new Set();for(const x of m(w))if(re.test(x)){const g=/:([mfe]):([spi])/.exec(x);if(g)for(const a of g[1]==='e'?'mf':g[1])for(const b of g[2]==='i'?'sp':g[2])o.add(a+b)}return o};
  return c=>{
    const G=(c.s.slice(0,c.deb).match(MOT)||[]),D=(c.s.slice(c.fin).match(MOT)||[]),g=n=>G[G.length-n]||'',d=n=>D[n-1]||'',L=x=>x.toLowerCase().replace('’',"'");
    const prop=[];for(let i=G.length-1;i>=0&&!/^[.;:!?…—–«»()]$/.test(G[i]);i--)prop.unshift(G[i]);const suite=[];for(const x of D){if(/^[.;:!?…—–«»(),]$/.test(x))break;suite.push(x)}
    switch(c.n){
      case'ou → où':{const v=suite.findIndex(fini);return v>=0&&!suite.slice(0,v).some(x=>/^(?:qui|que|qu'|comme)$/.test(L(x)))&&!/^(?:bien|plutôt|encore|même|non|de|du|des|d'|à|au|en|par|deux|trois|quatre|cinq|six|dix)$/.test(L(d(1)))&&!(a1(d(1),/:A\b/)&&!nom(d(1)))}   // « …, où voulez-vous » : il faut une proposition
      case'où → ou':{let k=1;while(k<4&&(a1(g(k),/:[AQ]\b/)&&!LIEU.test(L(g(k)))||/^(?:même|précis)$/.test(L(g(k)))))k++;
        return!(LIEU.test(L(g(1)))||LIEU.test(L(g(k)))||/^(?:d'|jusqu'|par|vers|sais|sait|savait|savais|savoir|sachant|demanda|demandait)$/.test(L(g(1)))||!suite.length||a1(d(1),/:Y\b/)||!suite.some(fini)||!prop.some(fini)||suite.filter(fini).length>1)}                                              // « la maison où elle entrerait ressemblât » : deux verbes, il faut la relative
      case'et → est':return!prop.some(fini)&&(a1(d(1),/:[QA]\b.*:[si]\b/))&&nom(g(1));
      case'est → et':return g(1)===','&&a1(d(1),/:[QA]\b/)&&prop.some(fini);
      case'ces → ses':return!/-(?:là|ci)(?!\p{L})/u.test(D.slice(0,5).join(' '))&&!/^jours$/.test(L(d(1)));
      case'ses → ces':return L(d(1))!=='propres';
      case'conditionnel → futur':{if(/(?<!\p{L})(?:si\s|s[’'](?=ils?(?!\p{L})))(?:\s*\p{L}+[’']?){0,7}?\s*\p{L}+(?:ait|aient|ais)(?!\p{L})/iu.test(c.s))return false;       // « si l'on mangeait…, ce sera »
        if(c.x.dlg||/^(?:aura|auront|sera|seront)$/.test(c.f)&&a1(d(1),/:Q\b/)&&/^aur/.test(c.f))return true;                                  // « il aura préféré » : supposition, correct
        const P=prop.map(L),q=P.findLastIndex(x=>/^(?:que|qu'|si|s'|lorsqu'|lorsque|quand|où)$/.test(x));if(q<1)return true;const av=P[q-1];
        const decl=/^(?:que|qu'|si|s')$/.test(P[q])&&!nom(av)&&(a1(av,/:(?:Iq|Is|Q|P)\b/)||/^(?:persuadés?|sûre?s?|certaine?s?)$/.test(av))||P[q]==='où'&&/^(?:jour|moment|heure|temps|venait)$/.test(av)||/^(?:lorsqu|quand)/.test(P[q]);
        return!(decl&&G.slice(0,G.length-P.length+q).map(L).some(x=>a1(x,/:(?:Iq|Is)\b/)&&!a1(x,/:N\b/))&&!P.slice(0,q).some(x=>a1(x,/:Ip\b/)&&!a1(x,/:(?:Is|N|G|A)\b/)))}
      case'leurs → leur':case'leur → leurs':return!fini(d(1))&&[...gn(d(1),/:N\b/)].length>0&&[...gn(d(1),/:N\b/)].some(x=>x[1]===(c.f==='leur'?'s':'p'))&&[...gn(d(1),/:N\b/)].some(x=>x[1]===(c.f==='leur'?'p':'s'));
      case'se → ce':case'ce → se':return/^(?:sont|fut|fût|furent|serait|sera|était|étaient)$/.test(L(d(1)))&&!/^(?:il|ils|elle|elles|on)$/.test(L(g(1)))&&c.n==='se → ce';
      case'infinitif → -é':case'-é → infinitif':{const obj=nom(g(1))&&[...gn(g(1),/:N\b/)].some(x=>x==='ms')&&!a1(g(1),/:[p]\b/);   // « il vit l'homme tomber / tombé »
        if(!obj)return false;for(let k=2;k<6;k++)if(lem(g(k)).some(v=>PERCEP.test(v)))return true;return false}
      case'verbe pluriel → singulier':case'verbe singulier → pluriel':{const pl=c.n.endsWith('pluriel');if(/^(?:c'|ce)$/.test(L(g(1)))||L(g(1))==="n'"&&/^ce$/.test(L(g(2))))return!pl;
        if(/^(?:il|elle|ils|elles|on|je|tu|nous|vous|ça|cela)$/.test(L(g(1)))||/^(?:il|elle|ils|elles|on)$/.test(L(g(2)))||/-(?:ils?|elles?|on)$/.test(L(d(0)||''))||/^-/.test(c.s.slice(c.fin)))return false;
        if(prop.some(x=>COLL.test(L(x))&&!/^une?$/.test(L(x))))return true;
        const q=prop.map(L).lastIndexOf('qui'),z=q>0&&prop.length-q<5?prop.slice(Math.max(0,q-7),q):null;if(z){const k=z.findLastIndex(nom);if(k<0)return false;const va=x=>[...gn(x,/:N\b/)].some(y=>y[1]===(pl?'p':'s'));if(va(z[k]))return true;const k2=z.slice(0,k).findLastIndex(nom);return k2>=0&&va(z[k2])&&z.slice(k2+1,k).some(x=>PREP.test(L(x)))&&!z.slice(k2+1,k).some(x=>x===','||fini(x))}   // « un bruit de pas qui résonne(nt) »
        if(!pl){const s=prop.slice(-9).map(L);if(s.includes('ni'))return true}
        const inv=!prop.slice(-6).some(x=>nom(x)||/^(?:que|qu')$/.test(L(x)));return inv&&!prop.some(fini)&&(pl?/^(?:les|des|ces|mes|ses|leurs|nos|vos|deux|trois)$/:/^(?:le|la|un|une|son|sa|ce|cette|leur|mon|ma)$/).test(L(d(1)))}
      case'participe accordé → invariable':case'adjectif féminin → masculin':case'adjectif pluriel → singulier':{
        const faux=gn(c.f,/:[AQ]\b/);if(!faux.size)return false;const va=w=>[...gn(w,/:N\b/)].some(x=>faux.has(x));let aux=false;
        for(let k=1;k<5&&g(k);k++){if(lem(g(k)).some(v=>/^(?:être|avoir|sembler|paraître|rester|devenir)$/.test(v))){aux=k;break}if(nom(g(k))&&!a1(g(k),/:W\b/))break}
        if(aux){const s=G.slice(0,-aux).slice(-7).map(L);if(/^(?:je|j'|tu|vous|on|m'|t'|l'|me|te|les)$/.test(s[s.length-1]||'')||/^(?:vous|je|tu)$/.test(s[s.length-2]||''))return/^(?:les)$/.test(s[s.length-1])?[...faux].some(x=>x[1]==='p'):true;
          if(/^(?:ils?|elles?)$/.test(s[s.length-1]||'')||/^(?:ils?|elles?)$/.test(s[s.length-2]||''))return false;return false}
        const vrai=gn(c.w,/:[AQ]\b/),autre=w=>va(w)&&![...gn(w,/:N\b/)].some(x=>vrai.has(x));      // un AUTRE nom convient à la forme fausse : « la fille d'un seigneur rencontré(e) »
        const no=w=>nom(w)&&w!=='peine'&&!a1(w,/:Y\b|:W\b/);if(!nom(g(1))&&g(1)!==','&&nom(d(1))&&!autre(d(1)))return false;      // épithète devant son nom
        if(/^\p{Lu}/u.test(g(1))&&G.length>1)return false;let k1=0;for(let k=1;k<7&&g(k);k++){if(/^[.;:!?]$/.test(g(k)))return false;if(no(g(k))){k1=k;break}}
        if(!k1)return false;if(autre(g(k1)))return true;const virg=G.slice(G.length-k1).includes(',');
        for(let k=k1+1;k<k1+6&&g(k);k++){if(/^[.;:!?]$/.test(g(k))||!virg&&(g(k)===','||fini(g(k))))return false;if(no(g(k)))return autre(g(k))&&(virg&&c.n.startsWith('part')||G.slice(G.length-k+1,G.length-k1).some(x=>/^(?:de|d'|du|des|en|à|au|aux|sans)$/.test(L(x))))}return false}
    }
    return false}};
