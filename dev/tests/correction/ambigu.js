// Une faute injectée est « ambiguë » quand la phrase obtenue reste grammaticale (« il prit ces livres » / « ses livres »).
// Elle est « certaine » quand la phrase est fautive quoi qu'il arrive. Critères écrits et vérifiés à la main sur le lot d'essai
// (échantillons tirés par echantillon.js) ; ils ne regardent jamais si le correcteur a vu la faute.
const FINI=/:(?:Ip|Iq|Is|If|K|Sp|Sq)\b/,MOT=/\p{L}+[’'](?=\p{L}|$)|\p{L}+(?:-\p{L}+)*|[^\s]/gu;
const LIEU=/^(?:moments?|instants?|endroits?|heures?|jours?|époques?|temps|cas|points?|lieux?|nuits?|soirs?|matins?|années?|minutes?|là|partout|mesure|état|âge)$/;
const PREP=/^(?:de|d'|du|des|en|à|au|aux|sans|avec|pour|dans|sur|par)$/;
/* liste écrite à part de celle du correcteur : elle contient aussi des lieux qu'il ne connaît pas */
const PLACE=new Set('maison salle chambre rue ruelle avenue boulevard ville village bourg hameau cité pays contrée région province royaume territoire quartier banlieue café restaurant auberge taverne cabaret école lycée collège université plage jardin forêt bois clairière cour couloir corridor pièce cuisine grenier cave église chapelle cathédrale temple monastère couvent hôtel hôpital hospice gare quai port place square carrefour pont route chemin sentier allée impasse parc champ pré prairie île rivière lac fontaine puits ravin vallée montagne colline falaise rive berge désert grotte caverne château palais manoir tour immeuble appartement studio bureau cabinet magasin boutique atelier usine ferme grange écurie étable hangar garage chantier prison cellule caserne mairie commissariat camp tente cabane wagon voiture navire bateau lit fauteuil canapé divan chaise banc table comptoir caisse coin recoin endroit lieu théâtre cinéma musée bibliothèque cimetière escalier palier seuil hall salon vestibule galerie loge foyer terrasse balcon toit fenêtre vitre porte mur arbre marché foire ponton jetée digue stade gymnase vestiaire piscine bar'.split(' ')),place=w=>PLACE.has(w)||PLACE.has(w.replace(/[sx]$/,''));
const COLL=/^(?:foule|moitié|nombre|majorité|multitude|troupe|bande|groupe|sorte|espèce|dizaine|douzaine|quinzaine|vingtaine|trentaine|centaine|millier|partie|reste|équipe|file|ensemble|série|quantité|tas|flot|couple|un|une)$/;
const PERCEP=/^(?:voir|entendre|sentir|laisser|regarder|croire|écouter|faire)$/;
module.exports=function(mor){
  const m=w=>mor.get(w.toLowerCase().replace('’',"'"))||mor.get(w.toLowerCase())||[],a1=(w,re)=>m(w).some(x=>re.test(x)),lem=w=>m(w).filter(x=>/:V/.test(x)).map(x=>x.slice(1,x.indexOf('/')));
  const fini=w=>a1(w,FINI)&&!a1(w,/:N\b|:G\b/)||/^(?:est|a|ont|sont|fut|eut|était|avait)$/i.test(w),nom=w=>a1(w,/:N\b/)&&!a1(w,/:G\b/);
  const gn=(w,re)=>{const o=new Set();for(const x of m(w))if(re.test(x)){const g=/:([mfe]):([spi])/.exec(x);if(g)for(const a of g[1]==='e'?'mf':g[1])for(const b of g[2]==='i'?'sp':g[2])o.add(a+b)}return o};
  return c=>{
    const G=(c.s.slice(0,c.deb).match(MOT)||[]),D=(c.s.slice(c.fin).match(MOT)||[]),g=n=>G[G.length-n]||'',d=n=>D[n-1]||'',L=x=>x.toLowerCase().replace('’',"'");
    const prop=[];for(let i=G.length-1;i>=0&&!/^[.;:!?…—–«»()]$/.test(G[i]);i--)prop.unshift(G[i]);const suite=[];for(const x of D){if(/^[.;:!?…—–«»(),]$/.test(x))break;suite.push(x)}
    switch(c.n){
      case'ou → où':return L(g(1))!=='plus'&&/^(?:je|j'|tu|il|elle|on|nous|vous|ils|elles|c'|ce|cela|ça)$/.test(L(d(1)))&&suite.some(fini)||/^(?:veux|voulez|veut|est|vas|allez)-/.test(L(d(1))+c.s.slice(c.fin).trim().slice(d(1).length,d(1).length+1));   // il faut une proposition entière : « une clef, où voulez-vous… »
      case'où → ou':{
        /* définition validée par l'utilisateur (16 et 17/12/2026) : nom de lieu + « ou » + sujet + verbe = faute certaine, quel que soit le temps (« la province ou il est né ») ; on ne regarde pas si le correcteur la voit */
        const dt=x=>/^(?:le|la|l'|les|un|une|des|ce|cet|cette|ces|du|au|aux|son|sa|ses|leur|leurs|mon|ma|mes|ton|ta|tes|notre|nos|votre|vos)$/.test(L(x)),suj=/^(?:je|j'|tu|il|elle|on|ils|elles|nous|vous|ce|c'|cela|ça)$/.test(L(d(1)))||L(d(1))==="l'"&&L(d(2))==='on'||dt(d(1))||/^\p{Lu}/u.test(d(1));
        if(place(L(g(1)))&&(dt(g(2))||a1(g(2),/:A\b/)&&dt(g(3)))&&suj&&suite.slice(1,10).some(fini))return false;
        const ap=suite.slice(0,8).find(fini),av=prop.filter(fini).pop(),im=w=>a1(w,/:Iq\b/);if(place(L(g(1)))&&(dt(g(2))||a1(g(2),/:A\b/)&&dt(g(3)))&&ap&&im(ap)&&av&&!im(av)&&!a1(av,/:K\b/)&&!fini(d(1)))return false;
        let k=1;while(k<4&&(a1(g(k),/:[AQ]\b/)&&!LIEU.test(L(g(k)))||/^(?:même|précis)$/.test(L(g(k)))))k++;
        return!(LIEU.test(L(g(1)))||LIEU.test(L(g(k)))||/^(?:d'|jusqu'|par|vers|ni|sais|sait|savait|savais|savoir|sachant|demanda|demandait)$/.test(L(g(1)))||!suite.length||a1(d(1),/:Y\b/)||!suite.some(fini)||!prop.some(fini)||suite.filter(fini).length>1)}                                              // « la maison où elle entrerait ressemblât » : deux verbes, il faut la relative
      case'et → est':return!prop.some(fini)&&(a1(d(1),/:[QA]\b.*:[si]\b/))&&nom(g(1));
      case'est → et':return g(1)===','&&a1(d(1),/:[QA]\b/)&&prop.some(fini);
      case'ces → ses':return!/-(?:là|ci)(?!\p{L})/u.test(D.slice(0,5).join(' '))&&!/^jours$/.test(L(d(1)));
      case'ses → ces':return L(d(1))!=='propres';
      case'conditionnel → futur':{if(/(?<!\p{L})(?:si\s|s[’'](?=ils?(?!\p{L})))(?:\s*\p{L}+[’']?){0,7}?\s*\p{L}+(?:ait|aient|ais)(?!\p{L})/iu.test(c.s))return false;       // « si l'on mangeait…, ce sera »
        if(c.x.dlg||/^(?:aura|auront|sera|seront)$/.test(c.f)&&a1(d(1),/:Q\b/)&&/^aur/.test(c.f))return true;                                  // « il aura préféré » : supposition, correct
        const P=prop.map(L),q=P.findLastIndex(x=>/^(?:que|qu'|si|s'|lorsqu'|lorsque|quand|où)$/.test(x));if(q<1)return true;const av=P[q-1];
        const decl=/^(?:que|qu'|si|s')$/.test(P[q])&&(!nom(av)||/^(?:dit|promis|compris|cru|vu|su|appris|juré)$/.test(av))&&!/^(?:ce|celui|celle|ceux|celles|tant|depuis|dès|lors|après|plus|moins|autre|même|tel|telle|afin|pour|sans|avant|aussi|jusqu'|peut-être|seul|seule|premier|dernier|fois)$/.test(av)||P[q]==='où'&&/^(?:jour|moment|heure|temps|venait)$/.test(av)||/^(?:lorsqu|quand)/.test(P[q]);
        return!(decl&&G.slice(0,G.length-P.length+q).map(L).some(x=>a1(x,/:(?:Iq|Is)\b/)&&!a1(x,/:N\b/))&&!P.slice(0,q).some(x=>a1(x,/:Ip\b/)&&!a1(x,/:(?:Is|N|G|A|Q)\b/)))}
      case'leurs → leur':case'leur → leurs':{const N=[...gn(d(1),/:N\b/)],w=c.f==='leur'?'s':'p',v=c.f==='leur'?'p':'s';if(fini(d(1))||L(d(1))==='plus'||!N.some(x=>x[1]===w)||!N.some(x=>x[1]===v))return false;
        const q=[...gn(d(2),/:[AQ]\b/)];return nom(d(2))||!q.length||q.some(x=>x[1]===w)}                                   // « leur corps respectifs » : l'adjectif tranche
      case'se → ce':case'ce → se':return/^(?:sont|fut|fût|furent|serait|sera|était|étaient)$/.test(L(d(1)))&&(!g(1)||/^[.;:!?…—–«»,(]$/.test(g(1)))&&c.n==='se → ce';
      case'infinitif → -é':case'-é → infinitif':{const obj=nom(g(1))&&!/^(?:a|ai|as|avait|ont)$/.test(L(g(1)))&&[...gn(g(1),/:N\b/)].some(x=>x==='ms')&&!a1(g(1),/:[p]\b/);   // « il vit l'homme tomber / tombé »
        if(!obj)return false;for(let k=2;k<6;k++)if(lem(g(k)).some(v=>PERCEP.test(v)))return true;return false}
      case'verbe pluriel → singulier':case'verbe singulier → pluriel':{const pl=c.n.endsWith('pluriel');if(/^(?:c'|ce)$/.test(L(g(1)))||L(g(1))==="n'"&&/^ce$/.test(L(g(2))))return!pl;
        if(/^(?:il|elle|ils|elles|on|je|tu|nous|vous|ça|cela)$/.test(L(g(1)))||/^(?:il|elle|ils|elles|on)$/.test(L(g(2)))||/-(?:ils?|elles?|on)$/.test(L(d(0)||''))||/^-/.test(c.s.slice(c.fin)))return false;
        if(prop.some((x,k)=>COLL.test(L(x))&&!/^une?$/.test(L(x))&&/^(?:une?|la|le|cette|ce|sa|son|l')$/.test(L(prop[k-1]||''))&&/^(?:de|d'|des)$/.test(L(prop[k+1]||''))))return pl||!prop.slice(-9).some(x=>L(x)==='et');
        if(/^(?:ceux|celles|celui|celle)$/.test(L(prop[prop.map(L).lastIndexOf('qui')-1]||'')))return false;const q=prop.map(L).lastIndexOf('qui'),z=q>0&&prop.length-q<5?prop.slice(Math.max(0,q-7),q):null;if(z){const k=z.findLastIndex(nom);if(k<0)return false;const va=x=>[...gn(x,/:N\b/)].some(y=>y[1]===(pl?'p':'s'));const nu=j=>/^(?:de|d'|à|en|sans)$/.test(L(z[j-1]||''));if(va(z[k])&&!nu(k))return true;const k2=z.slice(0,k).findLastIndex(nom);return k2>=0&&va(z[k2])&&z.slice(k2+1,k).some(x=>PREP.test(L(x)))&&!z.slice(k2+1,k).some(x=>x===','||fini(x)||a1(x,/:Y\b/)||/^(?:que|qu')$/.test(L(x)))}   // « un bruit de pas qui résonne(nt) »
        if(!pl){const s=prop.slice(-9).map(L);if(s.includes('ni')&&!s.includes('sans'))return true}
        const inv=!prop.slice(-6).some(x=>nom(x)||/^\p{Lu}\p{Ll}/u.test(x)&&x!==G[0]||/^\p{Lu}/u.test(x)&&!m(x).length||/^(?:que|qu')$/.test(L(x)));return inv&&!prop.some(fini)&&(pl?/^(?:les|des|ces|mes|ses|leurs|nos|vos|deux|trois)$/:/^(?:le|la|un|une|son|sa|ce|cette|leur|mon|ma)$/).test(L(d(1)))}
      case'participe accordé → invariable':case'adjectif féminin → masculin':case'adjectif pluriel → singulier':{
        const faux=gn(c.f,/:[AQ]\b/);if(!faux.size)return false;const va=w=>[...gn(w,/:N\b/)].some(x=>faux.has(x));let aux=false;
        for(let k=1;k<5&&g(k);k++){if(lem(g(k)).some(v=>/^(?:être|avoir|sembler|paraître|rester|devenir)$/.test(v))){aux=k;break}if(nom(g(k))&&!a1(g(k),/:W\b/)||/^(?:l'|le|la|les|un|une|des|ces|ses|son|sa|que|qu')$/.test(L(g(k)))||k>1&&a1(g(k),/:Q\b/)&&L(g(k))!=='été')break}
        if(/^(?:tous|toutes|toute)$/.test(L(g(1))))return false;
        if(aux){const etre=lem(g(aux)).includes('être'),av=g(aux);if(etre&&/^(?:nous|vous)$/.test(L(G[G.length-aux-1]||''))&&!/(?:ez|tes|ons|mes)$/.test(av))return false;if(!etre&&/^(?:je|j'|tu|on)$/.test(L(G[G.length-aux-1]||'')))return false;const s=G.slice(0,-aux).slice(-7).map(L);if(/^(?:je|j'|tu|vous|on|m'|t'|l'|me|te|les)$/.test(s[s.length-1]||'')||/^(?:vous|je|tu)$/.test(s[s.length-2]||''))return/^(?:les)$/.test(s[s.length-1])?[...faux].some(x=>x[1]==='p'):true;
          if(/^(?:ils?|elles?)$/.test(s[s.length-1]||'')||/^(?:ils?|elles?)$/.test(s[s.length-2]||''))return false;return false}
        const vrai=gn(c.w,/:[AQ]\b/),autre=w=>va(w)&&![...gn(w,/:N\b/)].some(x=>vrai.has(x));      // un AUTRE nom convient à la forme fausse : « la fille d'un seigneur rencontré(e) »
        if(/^(?:le|la|l'|un|une|les|des|ces|ses|mes|leurs)$/.test(L(g(1)))&&nom(d(1))&&!va(d(1)))return false;
        const no=w=>nom(w)&&w!=='peine'&&!a1(w,/:Y\b|:W\b/);if(!nom(g(1))&&g(1)!==','&&nom(d(1))&&!autre(d(1)))return false;      // épithète devant son nom
        if(/^\p{Lu}/u.test(g(1))&&G.length>1)return false;
        if(/^(?:les|des|aux|ces|ses|mes|leurs|une|la|cette)$/.test(L(g(1)))&&!nom(d(1)))return false;                          // « au service des naufragé » : employé comme nom
        if(/^(?:mal|bien|plus|moins|très)$/.test(L(g(1)))&&/^(?:et|ou|,)$/.test(L(g(2)))&&a1(g(3),/:[AQ]\b/)&&!nom(g(3))&&![...gn(g(3),/:[AQ]\b/)].some(x=>faux.has(x)))return false;
        if(/^(?:et|ou|,)$/.test(L(g(1)))&&a1(g(2),/:[AQ]\b/)&&!nom(g(2))&&![...gn(g(2),/:[AQ]\b/)].some(x=>faux.has(x)))return false;   // « heureuse, joyeuse et flatté » : l'autre adjectif tranche
        let k1=0;for(let k=1;k<7&&g(k);k++){if(/^[.;:!?]$/.test(g(k))||fini(g(k))||a1(g(k),/:Y\b/)||/^(?:nous|vous|me|te|les)$/.test(L(g(k)))&&k<3)return false;if(no(g(k))){k1=k;break}}
        if(!k1)return false;if(autre(g(k1)))return true;const virg=G.slice(G.length-k1).includes(',');
        for(let k=k1+1;k<k1+6&&g(k);k++){if(/^[.;:!?]$/.test(g(k))||!virg&&(g(k)===','||fini(g(k)))||a1(g(k),/:Y\b/))return false;if(no(g(k)))return autre(g(k))&&(virg&&c.n.startsWith('part')||(()=>{const e=G.slice(G.length-k+1,G.length-k1).filter(x=>!a1(x,/:[AQ]\b/));return/^(?:de|d'|du|des|en|à|au|aux|sans)$/.test(L(e[0]||''))})())}return false}
    }
    return false}};
