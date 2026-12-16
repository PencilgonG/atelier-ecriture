/* ================================================================
   MODÈLE DE CONTEXTE
   Pour chaque mot qu'on confond avec un autre (ou/où, a/à, -é/-er, singulier/pluriel…), pèse les mots voisins et leur
   nature, et ne parle que s'il est presque sûr que l'autre forme convient.
   Les poids (data/contexte-2.bin) sont appris par dev/outils/contexte-apprend.js sur Wikisource et Wikipédia (CC BY-SA 4.0).
   Ce fichier sert aux deux : l'apprentissage et l'app lisent le contexte exactement de la même façon.
   ================================================================ */
function creeContexte({MOR,poids}){
const BITS=24,MASQUE=(1<<BITS)-1;
const mix=(h,a)=>{h=Math.imul(h^a,0x9E3779B1);h^=h>>>15;h=Math.imul(h,0x85EBCA6B);return h^h>>>13};
const hache=s=>{let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return h^h>>>14};

/* ---------- nature d'un mot ---------- */
const FINI=/:(Ip|Iq|Is|If|K|Sp|Sq)\b/;const cache=new Map();
function nature(lw){let k=cache.get(lw);if(k)return k;
  const m=MOR(lw)||[],P=new Set(),G=new Set(),N=new Set(),Tps=new Set();let gram=false,lemV='',lemA='',fini=false,s3=false,p3=false,q=false,y=false,nom=false,adj=false,adv=false;
  for(const x of m){const lem=x.slice(1,x.indexOf('/'));
    if(/:G\b/.test(x)){gram=true;continue}
    const g=/:([mfe]):/.exec(x),n=/:([spi])(?:[:;/*#!]|$)/.exec(x);
    if(/:V/.test(x)){if(!lemV)lemV=lem;const t=FINI.exec(x);if(t){fini=true;P.add('V');Tps.add(t[1]);if(/:3s/.test(x)){s3=true;N.add('s')}if(/:3p/.test(x)){p3=true;N.add('p')}const pr=/:([12][sp])/.exec(x);if(pr)N.add(pr[1])}
      if(/:Q\b/.test(x)){q=true;P.add('Q')}if(/:Y\b/.test(x)){y=true;P.add('Y')}if(/:P\b/.test(x))P.add('P')}
    if(/:N\b/.test(x)){nom=true;P.add('N')}if(/:A\b/.test(x)&&!/:V/.test(x)){adj=true;P.add('A');lemA=lemA||lem}if(/:W\b/.test(x)){adv=true;P.add('W')}if(/:M[P12]/.test(x))P.add('M');
    if(g)G.add(g[1]);if(n&&!FINI.test(x))N.add(n[1])}
  const gn=[...G].sort().join('')+[...N].sort().join(''),tag=gram?lw:m.length?[...P].sort().join('')+'.'+gn+(fini?'.'+[...Tps].sort().join(''):''):'?'+lw.slice(-2);
  k={h:hache(lw),T:hache(tag),gn:hache(gn||'-'),lem:hache(lemV||lemA||lw),tps:hache([...Tps].sort().join('')||'-'),gram,fini,s3,p3,q,y,nom,adj,adv,verbe:!!lemV,lemV,m,g:G,n:N,connu:m.length>0,cibles:null};
  if(cache.size>250000)cache.clear();cache.set(lw,k);return k}

/* ---------- découpage ---------- */
const RE=/aujourd[’']hui|quelqu[’']une?|\p{L}+[’'](?=[\p{L}«])|\p{L}+(?:-\p{L}+)*|\d+|[^\s]/giu,SUF=/-(?:t-)?(?:il|elle|on|ils|elles|je|tu|nous|vous|moi|toi|lui|leur|le|la|les|y|en|ce|là|ci)$/i;
const VIDE={lw:'^',w:'',s:-1,e:-1,mot:false,k:{h:hache('^'),T:hache('^'),gn:hache('-'),lem:0,tps:hache('-'),m:[],g:new Set(),n:new Set()}};
function decoupe(t){const o=[];let m;RE.lastIndex=0;
  while((m=RE.exec(t))){let w=m[0],suf='';if(w.length>3&&w.includes('-')){const x=SUF.exec(w);if(x&&x.index){suf=w.slice(x.index).toLowerCase();w=w.slice(0,x.index)}}
    const mot=/^\p{L}/u.test(w),lw=mot?w.toLowerCase().replace('’',"'"):/^\d/.test(w)?'0':w;
    o.push({w,lw,s:m.index,e:m.index+w.length,mot,k:nature(lw)});if(suf)o.push({w:suf,lw:suf,s:m.index+w.length,e:m.index+m[0].length,mot:false,k:nature(suf)})}
  return o}
const FIN=/^[.!?…]$/,COUPE=/^[.!?…;:—–«»()]$/;

/* ---------- familles ---------- */
const PAIRES=[['a','à'],['ou','où'],['et','est'],['ces','ses'],['son','sont'],['on','ont'],['ce','se'],['la','là'],['leur','leurs'],['peu','peut'],['voir','voire'],["c'","s'"],['sa','ça'],['mes','mais'],['quand','quant'],['près','prêt'],
 ['notre','nôtre'],['votre','vôtre'],['du','dû'],['des','dès'],['sur','sûr'],['tout','tous'],['été','était'],['fut','fût'],['eut','eût'],['même','mêmes'],['quel','quelle'],['quels','quelles'],['cet','cette'],['si',"s'y"],['sans',"s'en"],['dans',"d'en"],['foi','fois'],['près','prés'],['cela','celà']];
const MORPHO=['inf|pp','pp|imp','inf|imp','inf|ez','verbe s|p','genre m|f','nombre s|p','cond|fut'];
const FAMILLES=[...PAIRES.map(p=>p.join('|')),...MORPHO],NP=PAIRES.length;
const SEL=FAMILLES.map(f=>hache('fam:'+f));
const PAR_MOT=new Map();PAIRES.forEach((p,f)=>{if(/'./.test(p[1])||p[0]==='cela')return;p.forEach((w,c)=>(PAR_MOT.get(w)||PAR_MOT.set(w,[]).get(w)).push({f,c,alt:p[1-c]}))});
const a1=(k,re)=>k.m.some(x=>re.test(x)),tous=(k,re)=>k.m.length>0&&k.m.every(x=>re.test(x));
const existe=(w,re,lem)=>{const k=nature(w);return k.m.some(x=>re.test(x)&&(!lem||x.startsWith('>'+lem+'/')))};
/* formes voisines d'un mot pour les familles de terminaisons : [{f, c: classe écrite, alt: autre forme}] */
function cibles(lw,k){
  if(k.cibles)return k.cibles;const o=[...(PAR_MOT.get(lw)||[])],M=n=>NP+MORPHO.indexOf(n);k.cibles=o;if(!k.verbe&&!k.adj||lw.length<3)return o;
  const v=k.lemV,rad=lw.replace(/(?:er|ée?s?|ez|ai[ts]|aient)$/,''),bon=(w,re)=>w!==lw&&existe(w,re,v)?w:'',e=rad.replace(/ge$/,'g').replace(/ç$/,'c');let x;
  const a=e.replace(/g$/,'ge').replace(/c$/,'ç');
  if(v&&/er$/.test(lw)&&k.y){if(x=bon(rad+'é',/:Q\b/))o.push({f:M('inf|pp'),c:0,alt:x});if(x=bon(a+'ait',/:Iq/))o.push({f:M('inf|imp'),c:0,alt:x});if(x=bon(rad+'ez',/:2p/))o.push({f:M('inf|ez'),c:0,alt:x})}
  else if(v&&/ée?s?$/.test(lw)&&k.q){if(x=bon(rad+'er',/:Y\b/))o.push({f:M('inf|pp'),c:1,alt:x});if(/é$/.test(lw)&&(x=bon(a+'ait',/:Iq/)))o.push({f:M('pp|imp'),c:0,alt:x})}
  else if(v&&/ait$/.test(lw)&&a1(k,/:Iq:3s/)){if(x=bon(e+'é',/:Q\b/))o.push({f:M('pp|imp'),c:1,alt:x});if(x=bon(e+'er',/:Y\b/))o.push({f:M('inf|imp'),c:1,alt:x})}
  else if(v&&/ez$/.test(lw)&&a1(k,/:2p/)&&(x=bon(rad+'er',/:Y\b/)))o.push({f:M('inf|ez'),c:1,alt:x});
  if(v&&k.fini&&!k.gram&&k.s3!==k.p3&&!k.q&&!k.adj){const T=FINI.exec(k.m.find(x=>FINI.test(x)))[1];
    const L=k.s3?[lw+'nt',lw.replace(/ait$/,'aient'),lw.replace(/a$/,'èrent'),lw.replace(/ra$/,'ront'),lw.replace(/([iu])t$/,'$1rent'),lw.replace(/înt$/,'inrent')]:[lw.replace(/nt$/,''),lw.replace(/aient$/,'ait'),lw.replace(/èrent$/,'a'),lw.replace(/ront$/,'ra'),lw.replace(/([iu])rent$/,'$1t')];
    const re=new RegExp(':'+T+':(?:\\dS?:)*.*'+(k.s3?'3p':'3s'));x=({est:'sont',sont:'est',a:'ont',ont:'a',fait:'font',font:'fait',va:'vont',vont:'va',peut:'peuvent',peuvent:'peut',veut:'veulent',veulent:'veut',doit:'doivent',doivent:'doit',vient:'viennent',viennent:'vient',tient:'tiennent',tiennent:'tient',prend:'prennent',prennent:'prend',sait:'savent',savent:'sait',dit:'disent',met:'mettent',mettent:'met'})[lw]||L.find(w=>w!==lw&&existe(w,re,v));
    if(x&&x!=='ont'&&x!=='a')o.push({f:M('verbe s|p'),c:k.s3?0:1,alt:x})}
  if((k.q||k.adj)&&!k.gram&&!k.adv&&(k.q||!k.fini)){
    const si=!k.nom&&!k.fini?0:k.q?1:2;        // 1 : seulement après un auxiliaire ; 2 : seulement collé à un nom
    const R=k.q?/:Q\b/:/:A\b/,f=k.g.has('f'),m=k.g.has('m'),s=k.n.has('s'),p=k.n.has('p'),i=k.n.has('i'),lem=k.q?v:'';const ok=(w,g,n)=>w!==lw&&nature(w).m.some(x=>R.test(x)&&(!lem||x.startsWith('>'+lem+'/'))&&x.includes(':'+g+':')&&new RegExp(':['+n+'](?:[:;/*!]|$)').test(x))?w:'';
    if(f!==m&&!k.g.has('e')){const nb=p?'p':'s',sg=p?lw.replace(/s$/,''):lw,fin=p?'s':'';
      const L=f?[sg.replace(/e$/,'')+fin,sg.replace(/e$/,''),sg.replace(/euse$/,'eux'),sg.replace(/ve$/,'f')+fin,sg.replace(/ère$/,'er')+fin,sg.replace(/(.)\1e$/,'$1')+fin,sg.replace(/che$/,'c')+fin,sg.replace(/ale$/,'aux')]:[sg+'e'+fin,lw+'e'+fin,sg.replace(/eux$/,'euse')+fin,sg.replace(/f$/,'ve')+fin,sg.replace(/er$/,'ère')+fin,sg.replace(/([lnts])$/,'$1$1e')+fin,sg.replace(/c$/,'che')+fin,lw.replace(/aux$/,'ales')];
      x=L.map(w=>ok(w,f?'m':'f',nb+'i')).find(Boolean);if(x)o.push({f:M('genre m|f'),c:f?1:0,alt:x,si})}
    if(s!==p&&!i){const ge=f?'f':m?'m':'e',L=p?[lw.replace(/s$/,''),lw.replace(/aux$/,'al'),lw.replace(/x$/,'')]:[lw+'s',lw.replace(/al$/,'aux'),lw+'x'];x=L.map(w=>ok(w,ge,p?'s':'p')).find(Boolean);if(x)o.push({f:M('nombre s|p'),c:p?1:0,alt:x,si})}}
  if(v&&/r(?:ait|aient|a|ont)$/.test(lw)&&!k.q&&!k.y&&!k.nom){const K=a1(k,/:K\b/),F=a1(k,/:If\b/);if(K!==F){x=K?lw.replace(/ait$/,'a').replace(/aient$/,'ont'):lw.replace(/a$/,'ait').replace(/ont$/,'aient');if(existe(x,K?/:If\b/:/:K\b/,v))o.push({f:M('cond|fut'),c:K?0:1,alt:x})}}
  return o}

const ENTRE=/^(?:pas|plus|jamais|rien|point|bien|mal|tout|toute|toutes|tous|déjà|encore|été|presque|aussi|si|trop|même|donc|ainsi|eu)$/;
/* auxiliaire juste avant (adverbes sautés) */
function aux(T,i){for(let j=i-1;j>=0&&i-j<5;j--){const x=T[j];if(/^(?:être|avoir)$/.test(x.k.lemV)&&x.lw!=='été'&&x.lw!=='eu')return j;if(!ENTRE.test(x.lw)&&!(x.k.adv&&!x.k.nom))return-1}return-1}
const epithete=(T,i)=>{const p=T[i-1],n=T[i+1];return!!(p&&p.k.nom&&!p.k.gram&&!p.k.fini&&!/^\p{Lu}/u.test(p.w))||!!(p&&p.k.gram&&n&&n.k.nom&&!n.k.gram&&!n.k.adj&&!n.k.fini)};
const permis=(T,i,c)=>!c.si||(c.si===1?aux(T,i)>=0:epithete(T,i));

/* ---------- indices tirés du contexte ---------- */
const X=new Int32Array(80);let nx=0;
const PERS=/^(?:je|j'|tu|il|elle|on|nous|vous|ils|elles|qui|ça|cela|ce|c')$/,PREP=/^(?:de|d'|du|des|à|au|aux|en|dans|sur|sous|par|pour|avec|sans|chez|vers|entre|contre)$/;
function indices(T,i,f){
  nx=0;const S=SEL[f],t=j=>j<0||j>=T.length?VIDE:T[j];let d=0;while(d<3&&i-d-1>=0&&!FIN.test(T[i-d-1].lw))d++;let u=0;while(u<3&&i+u+1<T.length&&!(u&&FIN.test(T[i+u].lw)))u++;
  const g=n=>n>d?VIDE.k:t(i-n).k,r=n=>n>u?VIDE.k:t(i+n).k,a=(n,...v)=>{let h=S^Math.imul(n,0x1000193);for(const x of v)h=mix(h,x);X[nx++]=h&MASQUE};
  const g1=g(1),g2=g(2),g3=g(3),r1=r(1),r2=r(2),r3=r(3);
  a(0);a(1,g1.h);a(2,r1.h);a(3,g2.h);a(4,r2.h);a(5,g1.T);a(6,r1.T);a(7,g2.T);a(8,r2.T);a(9,g3.T);a(10,r3.T);
  a(11,g2.h,g1.h);a(12,r1.h,r2.h);a(13,g1.h,r1.h);a(14,g1.T,r1.T);a(15,g2.T,g1.T);a(16,r1.T,r2.T);a(17,g1.h,r1.T);a(18,g1.T,r1.h);
  a(19,g2.T,g1.T,r1.T);a(20,g1.T,r1.T,r2.T);a(21,g3.T,g2.T,g1.T);a(22,r1.T,r2.T,r3.T);a(23,g2.T,g1.T,r1.T,r2.T);a(24,g2.h,g1.h,r1.h);a(25,g1.h,r1.h,r2.h);a(26,g1.h,r1.T,r2.T);a(27,g2.h,g1.h,r1.T);
  /* plus loin à gauche : nom, pronom, verbe les plus proches dans la proposition */
  let n1=0,n2=0,p1=0,v1=0,q=0,jq=-1,jv=-1,dn=0,pn=0,deb=0,si=0,tp=0,et=0;
  for(let j=i-1;j>=0&&i-j<40;j--){const x=T[j];if(FIN.test(x.lw))break;const k=x.k;deb=k.T;if(!tp&&k.fini&&!k.nom)tp=k.tps;if(x.lw==='si'||x.lw==="s'")si=1;if(x.lw==='et'&&!n2)et=1;
    if(COUPE.test(x.lw)&&i-j>2&&!q)q=VIDE.k.h;if(q===VIDE.k.h&&n1&&v1)continue;
    if(!n1&&k.nom&&!k.gram){n1=k.gn;dn=Math.min(4,i-j);let b=j-1;while(b>=0&&j-b<4&&!PREP.test(T[b].lw)&&!COUPE.test(T[b].lw))b--;pn=b>=0&&PREP.test(T[b].lw)?T[b].k.h:1}else if(n1&&!n2&&k.nom&&!k.gram)n2=k.gn;
    if(!p1&&PERS.test(x.lw))p1=k.h;if(!v1&&(k.fini&&!k.nom||/^(?:est|a|été|être|avoir)$/.test(x.lw))){v1=k.lem;jv=j}if(!q&&/^(?:que|qu'|qui|dont|où|comme|quand|lorsque|si)$/.test(x.lw)){q=k.h;jq=j}}
  a(30,n1,dn);a(31,n1,pn);a(32,n1,n2,pn);a(33,p1);a(34,v1);a(35,v1,p1);a(36,v1,n1,pn);a(37,q,tp);a(38,tp,si);a(39,deb);a(40,v1,g1.T);
  /* antécédent de « que », « qui », « dont » : les deux noms qui précèdent */
  let an=0,an2=0,ap=0;if(jq>0)for(let j=jq-1;j>=0&&jq-j<9;j--){const x=T[j];if(COUPE.test(x.lw))break;if(x.k.nom&&!x.k.gram&&!(x.k.fini&&!x.k.adj)){if(!an){an=x.k.gn;if(j&&PREP.test(T[j-1].lw)||j>1&&PREP.test(T[j-2].lw))ap=1}else{an2=x.k.gn;break}}}
  /* dernier verbe à l'infinitif ou au participe avant « et », « ou », une virgule : la coordination garde la même forme */
  if(/^(?:et|ou|ni|,|puis|mais|que|qu')$/.test(i?T[i-1].lw:'')||i>1&&/^(?:et|ou|ni)$/.test(T[i-2].lw)){const c=T[i-1].k.h;let a1_=0,a2_=0,av=0;for(let j=i-2;j>=0&&i-j<26&&!FIN.test(T[j].lw);j--){const k=T[j].k;if(!(k.y||k.q||k.fini)||k.nom&&!k.y||k.gram||k.adj&&!k.q)continue;const c2=k.y?1:k.q?2:3;if(!a1_){a1_=c2;av=j?T[j-1].k.T:1}else{a2_=c2;break}}
    a(57,c,a1_);a(58,c,a1_,a2_);a(59,c,a1_,av);a(60,a1_,r1.T)}
  if(T.pas===undefined){let n=0,m=0;for(const x of T)if(x.k.fini&&!x.k.nom&&!x.k.gram){if(x.k.m.some(y=>/:I[qs]\b/.test(y)))n++;else if(x.k.m.some(y=>/:Ip\b/.test(y)))m++}T.pas=n+m===0?0:n>m*2?1:m>n*2?2:3;T.dia=/^[—–«-]/.test(T[0].w)?1:0}
  if(f>=NP){const L=T[i].k.lem;a(41,L);a(42,L,g1.h);a(43,L,r1.h);a(44,L,v1);a(45,L,g1.T);a(46,p1,n1,n2);a(47,n1,n2,pn,et);a(48,v1,n1,n2,p1);a(49,v1,g1.gn,g1.T);a(50,g1.gn,r1.gn);a(51,r1.gn);a(52,q,n1,n2);
    let m=0;for(let j=i+1;j<T.length&&j-i<30&&!FIN.test(T[j].lw);j++)if(T[j].k.fini&&!T[j].k.nom){m=T[j].k.tps;break}a(53,tp,m);a(54,tp,m,q);a(55,p1,g1.T);
    a(61,v1,q,an);a(62,q,an,an2,ap);a(63,v1,q,an,ap);a(64,tp,q,T.pas);a(65,T.pas,T.dia,tp);a(66,tp,si,T.pas,T.dia);
    if(jv>=0){const b=jv?T[jv-1].k:VIDE.k,b2=jv>1?T[jv-2].k:VIDE.k;a(67,v1,b.h);a(68,v1,b.h,b2.T);a(69,v1,b.T,n1);a(70,v1,q,an,b.T)}}
  return nx}
/* note en faveur de la seconde forme de la famille (logarithme de vraisemblance) */
function note(W,T,i,f){indices(T,i,f);let z=0;for(let j=0;j<nx;j++)z+=W[X[j]];return z}

/* accord « serré » : le mot touche ce qui le commande (« une semaine insignifiante », « ils se tenaient »), sans autre nom possible entre les deux.
   Le contexte y est bien plus sûr, les seuils sont plus bas */
const DET=/^(?:le|la|l'|les|un|une|des|ce|cet|cette|ces|mon|ma|mes|ton|ta|tes|son|sa|ses|notre|nos|votre|vos|leur|leurs|aucune?|chaque|quelques|plusieurs|deux|trois|quatre|cinq|six|dix|du|au|aux)$/,CLIT=/^(?:ne|n'|se|s'|le|la|les|l'|lui|leur|y|en|me|m'|te|t'|nous|vous)$/;
function nomSeul(T,j){ // T[j] : nom précédé de son déterminant, et qui n'est pas le complément d'un autre nom
  const n=T[j];if(!n||!n.k.nom||n.k.gram||/^\p{Lu}/u.test(n.w))return false;let d=j-1;while(d>0&&j-d<3&&T[d].k.adj&&!T[d].k.gram)d--;if(d<0||!DET.test(T[d].lw))return false;
  const p=T[d-1],q=T[d-2];if(n.k.fini&&p&&(PERS.test(p.lw)||CLIT.test(p.lw)))return false;if(/^(?:du|des|au|aux)$/.test(T[d].lw)&&p&&(p.k.nom&&!p.k.gram||/^(?:une?|chacune?|aucune?|l'une?|plusieurs|certaine?s)$/.test(p.lw)))return false;return!(p&&PREP.test(p.lw)&&q&&(q.k.nom||q.k.adj||q.k.q))&&!(p&&/^(?:et|ou|ni)$/.test(p.lw))}
/* participe (ou attribut) juste après « être » : seuils à part, notés + */
function apresEtre(T,i,f){const n=FAMILLES[f];if(n!=='genre m|f'&&n!=='nombre s|p')return false;const j=aux(T,i);if(j<0)return false;const e=T[j].k.lemV==='être'||T.slice(j+1,i).some(x=>x.lw==='été');if(!e)return false;let d=j-1;while(d>=0&&j-d<4&&CLIT.test(T[d].lw))d--;return d>=0&&(/^(?:ils?|elles?)$/.test(T[d].lw)||nomSeul(T,d)||/^qui$/.test(T[d].lw)&&nomSeul(T,d-1))}
const genreCache=(T,i)=>i>0&&/^(?:mon|ton|son|l')$/.test(T[i-1].lw); // « mon amie » : le déterminant ne dit rien du genre
function serre(T,i,f){const n=FAMILLES[f];if(n==='verbe s|p'){let j=i-1;while(j>=0&&i-j<4&&CLIT.test(T[j].lw))j--;if(j>0&&/^(?:ni|et|ou|que|qu')$/.test(T[j-1].lw)&&T.slice(Math.max(0,j-5),j).some(x=>/^(?:ni|et|ou)$/.test(x.lw)))return false;return j>=0&&(/^(?:ils?|elles?|on)$/.test(T[j].lw)||j===i-1&&nomSeul(T,j)||j<i-1&&nomSeul(T,j))}
  if(n!=='genre m|f'&&n!=='nombre s|p')return false;if(n==='genre m|f'&&T[i-1]&&/^(?:mon|ton|son|l'|les|des|ces|mes|tes|ses|leurs?|nos|vos|notre|votre|chaque|quelques|plusieurs|deux|trois|quatre|cinq|six|dix|aux)$/.test(T[i-1].lw))return false;if(nomSeul(T,i-1))return true;const p=T[i-1],s=T[i+1];return!!(p&&s&&DET.test(p.lw)&&p.lw!=='des'&&s.k.nom&&!s.k.gram&&!s.k.fini&&!s.k.adj)}

/* ---------- lecture du fichier de poids ---------- */
let W=null,SEUILS=null;
function charge(b){const o=new Uint8Array(b);let p=0;const n=o[p++]|o[p++]<<8;SEUILS=JSON.parse(new TextDecoder().decode(o.subarray(p,p+n)));p+=n;W=new Int8Array(1<<BITS);let k=-1;
  while(p<o.length){let g=0,s=0,c;do{c=o[p++];g|=(c&127)<<s;s+=7}while(c&128);k+=g+1;W[k]=o[p++]<<24>>24}}
if(poids)try{charge(poids)}catch(e){W=null;console.error('modèle de contexte',e)}

const LIEU=/(?<!\p{L})(?:moments?|instants?|endroits?|heures?|jours?|époques?|temps|cas|points?|lieux?|nuits?|soirs?|matins?|années?|minutes?|partout|mesure|état|âge|là|(?:sais|sait|savait|savais|savoir|sachant)(?:\s(?:pas|plus))?)(?:\s+(?:même|précis|exact))?\s+$|(?<!\p{L})d[’']$/iu;
/* la phrase ne tient debout que si « où » ouvre une relative : pas de verbe avant, ou deux verbes après (« la maison où elle entrait était vide ») */
function relative(T,i){const fin=/^[.;:!?…—–«»()]$/,v=x=>x.k.fini&&!x.k.nom&&!x.k.gram||/^(?:est|a|ont|sont|fut|eut|était|avait)$/.test(x.lw);let av=0,ap=0;
  for(let j=i-1;j>=0&&!fin.test(T[j].lw);j--)if(v(T[j]))av++;for(let j=i+1;j<T.length&&!fin.test(T[j].lw)&&T[j].lw!==',';j++)if(v(T[j])&&!/^(?:avait|a|est|était|ont|sont)$/.test(T[j-1].lw))ap++;
  return!av||ap>1||!!T[i+1]&&T[i+1].k.y&&!T[i+1].k.nom}

/* ---------- explications ---------- */
const MSG={'a|à':'« a » est le verbe avoir (on peut dire « avait ») ; « à » est une préposition.','ou|où':'« ou » veut dire « ou bien » ; « où » indique un lieu ou un moment.','et|est':'« et » relie deux éléments ; « est » est le verbe être (on peut dire « était »).','ces|ses':'« ses » : les siens ; « ces » : ceux que l’on montre.','son|sont':'« son » : le sien ; « sont » est le verbe être (« étaient »).','on|ont':'« on » : quelqu’un (« il ») ; « ont » est le verbe avoir (« avaient »).','ce|se':'« se » accompagne un verbe (« se laver ») ; « ce » montre quelque chose.','la|là':'« là » indique un lieu ou un moment ; « la » est un article ou un pronom.','leur|leurs':'« leurs » devant un nom au pluriel ; « leur » devant un singulier ou un verbe.','peu|peut':'« peut » est le verbe pouvoir (« pouvait ») ; « peu » est une quantité.','voir|voire':'« voire » veut dire « et même » ; « voir » est le verbe.',"c'|s'":'« c’est » : cela est ; « s’est » accompagne un verbe pronominal (« il s’est levé »).','sa|ça':'« sa » : la sienne ; « ça » : cela.',
 'inf|pp':'Infinitif en « -er » (comme « prendre ») ou participe en « -é » (comme « pris ») ?','pp|imp':'Imparfait en « -ait » (comme « prenait ») ou participe en « -é » (comme « pris ») ?','inf|imp':'Imparfait en « -ait » (comme « prenait ») ou infinitif en « -er » (comme « prendre ») ?','inf|ez':'« -ez » s’emploie avec « vous » ; l’infinitif se termine par « -er ».','verbe s|p':'Le verbe s’accorde avec son sujet, même éloigné.','genre m|f':'Le mot s’accorde en genre avec le nom auquel il se rapporte.','nombre s|p':'Le mot s’accorde en nombre avec le nom auquel il se rapporte.','cond|fut':'Dans un récit au passé, le futur devient un conditionnel (« il savait qu’elle viendrait »).'};
const CAT={'verbe s|p':'accord sujet-verbe','genre m|f':'adjectif','nombre s|p':'adjectif','inf|pp':'conjugaison','pp|imp':'conjugaison','inf|imp':'conjugaison','inf|ez':'conjugaison','cond|fut':'concordance des temps'};
const comme=(w,x)=>/^\p{Lu}/u.test(w)?x[0].toUpperCase()+x.slice(1):x;
/* passe chaque mot à risque : fn(i, cible, marge en faveur de l'autre forme) */
function parcours(T,fn){for(let i=0;i<T.length;i++){const x=T[i];if(!x.mot||!x.k.connu&&!PAR_MOT.has(x.lw))continue;if(/^\p{Lu}/u.test(x.w)&&(x.w.length>1&&x.w[1]!==x.w[1].toLowerCase()||i>0&&!COUPE.test(T[i-1].lw)))continue;for(const c of cibles(x.lw,x.k))if(permis(T,i,c))fn(i,c)}}
function verifie(t){if(!W)return[];const T=decoupe(t),out=[];
  parcours(T,(i,c)=>{const s=SEUILS[FAMILLES[c.f]+(serre(T,i,c.f)?'*':apresEtre(T,i,c.f)?'+':'')]||SEUILS[FAMILLES[c.f]];if(!s||s[c.c]==null||FAMILLES[c.f]==='genre m|f'&&genreCache(T,i))return;const z=note(W,T,i,c.f)/16,m=c.c?-z:z;const d=s[c.c+2]??s[c.c];if(m<=Math.min(d,s[c.c]))return;const x=T[i],n=FAMILLES[c.f];
    out.push({s:x.s,e:x.e,msg:MSG[n]||`« ${c.alt} » convient mieux ici que « ${x.lw} ».`,sug:[comme(x.w,c.alt).replace("'",'’')],rule:'c_'+n,cat:CAT[n]||'homophones',doute:m<=s[c.c],c,x,m:m-s[c.c]})});
  /* genre et nombre faux à la fois (« les pièces qu'elle avait sorti ») : une seule correction */
  const G=NP+MORPHO.indexOf('genre m|f'),Nb=NP+MORPHO.indexOf('nombre s|p');for(const a of out)if(a.c.f===G)for(const b of out)if(b.c.f===Nb&&b.s===a.s){const y=cibles(a.c.alt,nature(a.c.alt)).find(z=>z.f===Nb&&z.c===b.c.c);if(y)a.sug=b.sug=[comme(a.x.w,y.alt)]}
  for(const a of out){if(a.c.f>=NP&&aux(T,T.indexOf(a.x))>=0&&/genre|nombre/.test(a.rule)&&a.x.k.q){a.cat='participe passé';a.msg="Le participe passé s’accorde avec le sujet après « être », et avec le complément placé avant après « avoir »."}delete a.c;delete a.x}
  /* « une salle ou l'on dansait » se tient aussi : simple doute, sauf après un mot de temps ou de lieu */
  for(const a of out)if(a.rule==='c_ou|où'&&/^ou$/i.test(t.slice(a.s,a.e))&&!LIEU.test(t.slice(0,a.s))&&!relative(T,T.findIndex(x=>x.s===a.s)))a.doute=true,a.faible=a.m<0;
  /* ni le participe ni l'imparfait ne sont sûrs, mais l'infinitif est exclu deux fois : c'est une faute, à corriger en participe */
  for(const a of out)if(a.doute&&a.rule==='c_inf|pp'&&/er$/.test(t.slice(a.s,a.e))){const b=out.find(y=>y!==a&&y.s===a.s&&y.rule==='c_inf|imp');if(b){a.doute=false;a.m=.5;a.sug=[...a.sug,...b.sug];b.faible=true}}
  return out.filter(x=>!x.faible).sort((a,b)=>b.m-a.m).filter((x,i,l)=>!l.some((y,j)=>j<i&&y.s<x.e&&x.s<y.e)).sort((a,b)=>a.s-b.s)}
/* marge du modèle en faveur d'un remplacement donné : départage deux corrections possibles */
function marge(t,x){if(!W)return 0;const T=decoupe(t),s=((x.sug||[])[0]||'').toLowerCase().replace('’',"'");let m=-9;for(let i=0;i<T.length;i++)if(T[i].s===x.s&&T[i].e===x.e)for(const c of cibles(T[i].lw,T[i].k))if(c.alt===s){const z=note(W,T,i,c.f)/16;m=c.c?-z:z}return m}
/* vrai si une autre règle veut remplacer un mot que le contexte confirme nettement : fausse alerte */
function confirme(t,l){if(!W||!l.length)return[];const T=decoupe(t),non=[];
  parcours(T,(i,c)=>{const x=T[i];for(const g of l)if(g.s===x.s&&g.e===x.e&&(g.sug||[]).length&&g.sug[0].toLowerCase().replace('’',"'")===c.alt){const z=note(W,T,i,c.f)/16;if((c.c?z:-z)>=(/^m_pronominal/.test(g.rule||'')?99:/^m_sujet/.test(g.rule||'')?5:2))non.push(g)}});
  return non}
return{verifie,marge,serre,apresEtre,confirme,actif:()=>!!W,decoupe,parcours,indices,note,charge,FAMILLES,BITS,X,nature,cibles}}
