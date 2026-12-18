/* ================================================================
   STUDIO COUVERTURE : calculs (sans écran, testés dans Node par dev/tests/studio-calc.js)
   Toutes les longueurs sont en millimètres.
   ================================================================ */
const STC=(()=>{
  const FORMATS={poche:{l:'Poche',w:110,h:178,t:'11 × 17,8 cm'},broche:{l:'Broché',w:140,h:205,t:'14 × 20,5 cm'},grand:{l:'Grand format',w:155,h:240,t:'15,5 × 24 cm'}};
  const ROGNE=3,SECU=5;                                       // marge de coupe ; zone de sécurité, à partir du trait de coupe
  const PAGE={blanc:.055,creme:.064},COUV={souple:.6,rigide:4}; // épaisseur d'une page (une face) selon le papier ; de la couverture
  const arrondi=(v,n=1)=>Math.round((v+Number.EPSILON)*10**n)/10**n;
  const virgule=(v,n=1)=>arrondi(v,n).toFixed(n).replace('.',',');
  const court=v=>String(arrondi(v,1)).replace('.',',');       // 301,1 mais 205
  /* un livre a toujours un nombre pair de pages */
  const pair=n=>Math.max(0,Math.ceil(n/2)*2);
  const epaisseurCalculee=(pages,papier,couv,parPage)=>arrondi(pair(pages)*((parPage>0?parPage:PAGE[papier])||PAGE.creme)+(COUV[couv]??COUV.souple));
  /* épaisseur donnée par l'imprimeur : remplace le calcul partout si elle est plausible */
  const nombre=x=>{const v=parseFloat(String(x??'').replace(',','.'));return Number.isFinite(v)?v:0};
  const epaisseurDonnee=x=>{const v=nombre(x);return v>0&&v<=80?arrondi(v,2):0};
  const pixels=f=>[FORMATS[f].w,FORMATS[f].h].map(v=>Math.round((v+2*ROGNE)/25.4*300)); // 300 dpi, marge de coupe comprise
  const mmPt=v=>v/25.4*72;

  /* ---------- cadrage : z = zoom (1 = remplit le cadre), x et y = centre du cadre dans l'image (0 à 1) ---------- */
  function cadre(iw,ih,f,c={}){const F=FORMATS[f],a=(F.w+2*ROGNE)/(F.h+2*ROGNE),z=Math.min(2.5,Math.max(1,c.z||1)),w=Math.min(iw,ih*a)/z,h=w/a,borne=(v,t,n)=>Math.min(1-t/n/2,Math.max(t/n/2,v));
    const x=borne(c.x??.5,w,iw),y=borne(c.y??.5,h,ih);return{sx:x*iw-w/2,sy:y*ih-h/2,sw:w,sh:h,x,y,z}}
  const dpi=(iw,ih,f,c)=>Math.round(cadre(iw,ih,f,c).sw/((FORMATS[f].w+2*ROGNE)/25.4));
  const qualite=d=>d>=299?['nette','#7fae8e']:d>=240?['un peu juste','#d9a441']:['risque de flou','#d6456a'];
  /* netteté : largeur (en points) des contours les plus francs de l'image. Une image nette en a toujours quelques-uns étroits, même un aplat ou un portrait au fond flou. */
  function largeurContours(g,w,h){const L=[];const pas=Math.max(1,Math.floor(h/400));
    for(let y=1;y<h-1;y+=pas)for(let x=2;x<w-2;x++){const i=y*w+x,d=g[i+1]-g[i-1],m=Math.abs(d);if(m<24||m<Math.abs(g[i]-g[i-2])||m<Math.abs(g[i+2]-g[i]))continue;
      const s=Math.sign(d);let a=x,b=x;while(a>0&&(g[y*w+a]-g[y*w+a-1])*s>1)a--;while(b<w-1&&(g[y*w+b+1]-g[y*w+b])*s>1)b++;const saut=Math.abs(g[y*w+b]-g[y*w+a]);if(saut>40)L.push(b-a);x=b}
    if(L.length<40)return 0;L.sort((p,q)=>p-q);return L[Math.floor(L.length*.15)]}

  /* ---------- ISBN et code-barres EAN-13 ---------- */
  const chiffreControle=d=>(10-d.slice(0,12).split('').reduce((a,c,i)=>a+Number(c)*(i%2?3:1),0)%10)%10;
  function isbn(t){const d=String(t||'').replace(/\D/g,'');
    if(!d)return{ok:'',etat:'vide',msg:'Sans ISBN, on garde la place du code-barres au dos.'};
    if(d.length!==13)return{ok:'',etat:'faux',msg:'Un ISBN compte 13 chiffres (tu en as '+d.length+').'};
    if(!/^97[89]/.test(d))return{ok:'',etat:'faux',msg:'Un ISBN commence par 978 ou 979 : vérifie le début.'};
    if(chiffreControle(d)!==Number(d[12]))return{ok:'',etat:'faux',msg:'Le dernier chiffre ne correspond pas : vérifie ton ISBN.'};
    return{ok:d,etat:'bon',msg:'Code-barres ajouté au dos du livre.'}}
  const EL=['0001101','0011001','0010011','0111101','0100011','0110001','0101111','0111011','0110111','0001011'],inv=s=>s.replace(/./g,c=>c==='1'?'0':'1'),ER=EL.map(inv),EG=ER.map(s=>[...s].reverse().join('')),
    PAR=['LLLLLL','LLGLGG','LLGGLG','LLGGGL','LGLLGG','LGGLLG','LGGGLL','LGLGLG','LGLGGL','LGGLGL'];
  const modules=d=>{const p=PAR[+d[0]];let m='101';for(let i=1;i<7;i++)m+=(p[i-1]==='L'?EL:EG)[+d[i]];m+='01010';for(let i=7;i<13;i++)m+=ER[+d[i]];return m+'101'};
  /* barres en modules : [début, largeur, garde]. Les barres de garde descendent plus bas. */
  function barres(d){const m=modules(d),o=[];for(let i=0;i<95;){if(m[i]==='1'){let j=i;while(m[j]==='1')j++;o.push([i,j-i,i<3||i>=92||i>=45&&i<50]);i=j}else i++}return o}
  /* étiquette du code-barres dans un cadre l × h : marges blanches réglementaires (11 modules à gauche, 7 à droite) */
  function etiquette(d,l,h){const mod=l/(11+95+7),haut=h*.08,bas=h*.2,H=h-haut-bas,x0=11*mod;return{mod,rects:barres(d).map(([a,n,g])=>({x:x0+a*mod,y:haut,w:n*mod,h:H+(g?bas*.4:0)})),
    textes:[{t:d[0],x:x0-5*mod,a:'c'},{t:d.slice(1,7),x:x0+24*mod,a:'c',l:40*mod},{t:d.slice(7),x:x0+71*mod,a:'c',l:40*mod}],taille:bas*.78,base:h-bas*.16}}

  /* ---------- gabarit à plat ---------- */
  const MARGE=20;                                             // autour des fonds perdus : traits de coupe et cotes
  function gabarit(f,T){const F=FORMATS[f],W=F.w,H=F.h,l=arrondi(2*W+T,2),o=MARGE+ROGNE;
    return{W,H,T,plat:[l,H],avecCoupe:[arrondi(l+2*ROGNE,2),H+2*ROGNE],page:[arrondi(l+2*o,2),H+2*o],coupe:{x:o,y:o,w:l,h:H},fond:{x:MARGE,y:MARGE,w:l+2*ROGNE,h:H+2*ROGNE},plis:[o+W,o+W+T],arriere:{x:o,w:W},tranche:{x:o+W,w:T},avant:{x:o+W+T,w:W}}}

  /* ---------- petit écrivain PDF : une page, images, aplats, textes en masque 1 bit ---------- */
  const te=new TextEncoder(),n4=v=>String(Math.round(v*1e4)/1e4);
  function pdf({page,boites,contenu,ressources,titre,auteur}){
    const P=[],xref=[];let pos=0;const put=x=>{const b=typeof x==='string'?te.encode(x):x;P.push(b);pos+=b.length};
    const hex=s=>{let o='FEFF';for(let i=0;i<s.length;i++)o+=s.charCodeAt(i).toString(16).padStart(4,'0');return'<'+o.toUpperCase()+'>'};
    const obj=(n,dict,flux)=>{xref[n]=pos;put(n+' 0 obj\n');if(flux){put('<<'+dict+'/Length '+flux.length+'>>\nstream\n');put(flux);put('\nendstream')}else put('<<'+dict+'>>');put('\nendobj\n')};
    put('%PDF-1.6\n');put(new Uint8Array([37,226,227,207,211,10]));
    const R=ressources,n0=6,box=b=>'['+b.map(v=>n4(mmPt(v))).join(' ')+']';
    obj(1,'/Type/Catalog/Pages 2 0 R/Lang(fr-FR)/ViewerPreferences<</PrintScaling/None>>');obj(2,'/Type/Pages/Kids[3 0 R]/Count 1');
    obj(3,'/Type/Page/Parent 2 0 R/MediaBox'+box([0,0,...page])+Object.entries(boites).map(([k,v])=>'/'+k+box(v)).join('')+'/Contents 4 0 R/Resources<</ProcSet[/PDF/ImageB/ImageC/ImageI]/ExtGState<<'+[...new Set(R.filter(r=>r.op).map(r=>r.op))].map(o=>'/O'+Math.round(o*100)+'<</ca '+o+'>>').join('')+'>>/XObject<<'+R.map((r,i)=>'/'+r.nom+' '+(n0+i)+' 0 R').join('')+'>>>>');
    obj(4,contenu.dict||'',contenu.flux);
    const d=new Date(),p2=v=>String(v).padStart(2,'0');obj(5,'/Title'+hex(titre||'Couverture')+'/Author'+hex(auteur||'')+'/Creator'+hex('Atelier d’écriture')+'/CreationDate(D:'+d.getFullYear()+p2(d.getMonth()+1)+p2(d.getDate())+p2(d.getHours())+p2(d.getMinutes())+p2(d.getSeconds())+')');
    R.forEach((r,i)=>obj(n0+i,'/Type/XObject/Subtype/Image/Width '+r.w+'/Height '+r.h+(r.masque?'/ImageMask true/BitsPerComponent 1/Decode[0 1]':'/ColorSpace/Device'+(r.gris?'Gray':'RGB')+'/BitsPerComponent 8')+'/Filter/'+r.filtre+(r.masque?'':'/Interpolate false'),r.data));
    const fin=pos,N=n0+R.length;put('xref\n0 '+N+'\n0000000000 65535 f \n'+Array.from({length:N-1},(_,i)=>String(xref[i+1]).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<</Size '+N+'/Root 1 0 R/Info 5 0 R>>\nstartxref\n'+fin+'\n%%EOF\n');
    const out=new Uint8Array(pos);let q=0;for(const b of P){out.set(b,q);q+=b.length}return out}
  /* en-tête d'un JPEG : dimensions, nombre de couches, orientation de l'appareil photo */
  function jpeg(b){if(b[0]!==255||b[1]!==216)return null;const v=new DataView(b.buffer,b.byteOffset,b.byteLength),o={ori:1};let p=2;
    while(p<b.length-9){if(b[p]!==255){p++;continue}const m=b[p+1];if(m===255){p++;continue}const n=v.getUint16(p+2);
      if(m===0xE1&&String.fromCharCode(...b.subarray(p+4,p+8))==='Exif'){const t=p+10,le=v.getUint16(t)===0x4949;try{let i=t+v.getUint32(t+4,le);const k=v.getUint16(i,le);for(let j=0;j<k;j++){const e=i+2+j*12;if(v.getUint16(e,le)===0x112)o.ori=v.getUint16(e+8,le)}}catch(e){}}
      if(m>=0xC0&&m<=0xCF&&m!==0xC4&&m!==0xC8&&m!==0xCC)return{...o,h:v.getUint16(p+5),w:v.getUint16(p+7),couches:b[p+9]};
      if(m===0xDA)break;p+=2+n}return null}
  return{FORMATS,ROGNE,SECU,PAGE,COUV,MARGE,arrondi,virgule,court,pair,nombre,epaisseurCalculee,epaisseurDonnee,pixels,mmPt,cadre,dpi,qualite,largeurContours,chiffreControle,isbn,modules,barres,etiquette,gabarit,pdf,jpeg,n4}})();
if(typeof module!=='undefined'&&module.exports)module.exports=STC;
/* ================================================================
   STUDIO COUVERTURE (écran A de la maquette : scène centrale)
   Chargé à l'ouverture seulement (studio.js, studio.css, puis vendor/three-….min.js). 100 % local.
   Réglages : P.meta.couv. Image avant : P.meta.cover (celle du tableau de bord et de l'EPUB). Image arrière : P.meta.coverBack.
   Quatrième : P.pitch.back, la même que dans « Présentation ». Aperçu composé de l'avant : P.meta.couvRendu.
   ================================================================ */
const STUDIO=(()=>{
  const THREE_URL='vendor/three-0.187.0.min.js',S1=2.05; // S1 : points d'écran par millimètre, comme sur la maquette (scène de 700 de haut)
  const PRUNE='#2e1a36',PRUNE2='#3a2244',ROSE='#f3d6dc',CREME='#faf7f4';
  const VUES={libre:['Trois-quarts',-10,28,0],face:['Face',0,0,0],dos:['Dos',0,180,0],tranche:['Tranche',0,90,0],ouvert:['Ouvert',16,-4,-162],etagere:['Étagère',-2,80,0]};
  const AMB={bois:['Table en bois','#c99a70','#efe5de'],biblio:['Bibliothèque','#3b2a3e','#3b2a3e'],uni:['Fond uni','#ece3df','#f1e9e6']};
  const TS={elegante:{l:'Élégante',f:'Literata',st:'italic',w:400,sz:.12,ls:0,af:'DM Sans',ast:'normal',asz:.034,als:.22,ac:1,al:'c',v:22},
    moderne:{l:'Moderne',f:'DM Sans',st:'normal',w:600,sz:.085,ls:.04,c:1,af:'DM Sans',ast:'normal',asz:.036,als:.08,al:'g',v:15},
    romantique:{l:'Romantique',f:'Dancing Script',st:'normal',w:600,sz:.14,ls:0,af:'Literata',ast:'italic',asz:.042,als:0,al:'c',v:24},
    classique:{l:'Classique',f:'Cormorant Garamond',st:'normal',w:600,sz:.09,ls:.08,c:1,af:'Cormorant Garamond',aw:600,ast:'normal',asz:.042,als:.16,ac:1,al:'c',v:16}};
  const BS={classique:{l:'Classique',tf:'Literata',tst:'italic',tw:400,tsz:.05,ta:'c',tls:0,f:'Literata',sz:.032,lh:1.45,a:'j',gap:.05,m:['stretch','100%','100%','100%']},
    aeree:{l:'Aérée',tf:'DM Sans',tst:'normal',tw:600,tsz:.034,ta:'g',tc:1,tls:.14,f:'DM Sans',sz:.03,lh:1.75,a:'g',gap:.07,m:['flex-start','90%','70%','80%']},
    centree:{l:'Centrée',tf:'Literata',tst:'normal',tw:600,tsz:.058,ta:'c',tls:0,f:'Literata',sz:.036,lh:1.5,a:'c',gap:.06,m:['center','80%','95%','60%']}};
  const svg=(d,s=16,w=1.8,x='')=>`<svg aria-hidden="true" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"${x}>${d}</svg>`;
  const I={ret:'<path d="M15 18l-6-6 6-6"/>',ok:'<path d="M5 12l5 5 9-10"/>',tel:'<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',rec:'<path d="M6 2v14a2 2 0 0 0 2 2h14"/><path d="M18 22V8a2 2 0 0 0-2-2H2"/>',tour:'<path d="M4 12a8 8 0 0 1 14-5.3M20 12a8 8 0 0 1-14 5.3"/><path d="M18 3v4h-4M6 21v-4h4"/>',plein:'<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',quit:'<path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/>',photo:'<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',raz:'<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>',img:'<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-8 9"/>',haut:'<path d="M12 16V5M7 10l5-5 5 5M5 19h14"/>',x:'<path d="M6 6l12 12M18 6L6 18"/>',alerte:'<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M8 15l3-3 2 2 3-3"/>',plat:'<path d="M3 7h18v10H3z"/><path d="M10 7v10M14 7v10M1 7h1M22 7h1M1 17h1M22 17h1"/>',feuille:'<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/>',couv:'<rect x="5" y="3" width="14" height="18" rx="2"/><circle cx="12" cy="10" r="3"/>'};
  const coche='<span class="st-ok"><svg role="img" aria-label="Terminé" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#8f2a48" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">'+I.ok+'</svg></span>';

  let box=null,C=null,T3=null,V=null,IM={avant:null,arriere:null},charge=null,vitrine=false,dlg=null,livre=null,pageUn=null,rendTimer=null,obs=null,voixT=0;
  const ouvert=()=>!!box;

  /* ================== données ================== */
  const DEF={fmt:'broche',couv:'souple',fin:'mate',pap:'creme',txt:'styled',ts:'elegante',pos:'bas',ton:'claire',bs:'classique',amb:'bois',vue:'libre',guides:false,isbn:'',ep:'',epp:{}};
  function donnees(){const n=!P.meta.couv;C=P.meta.couv=Object.assign({},DEF,P.meta.couv||{});C.epp=C.epp||{};if(n&&P.meta.cover&&ASSETS.get(P.meta.cover))C.txt='image';return C} // couverture déjà choisie avant le Studio : elle contient sans doute son titre
  const F=()=>STC.FORMATS[C.fmt];
  const actif=c=>ASSETS.get(c==='avant'?P.meta.cover:P.meta.coverBack);
  const cad=c=>{const a=actif(c),k=C['cad_'+c];return a&&k&&k.id===a.id?k:{}};
  const titre=()=>P.title||'Titre du roman',autrice=()=>P.author||'';
  const quatrieme=()=>P.pitch.back?P.pitch.back:C.q4vide?'':(P.pitch.pitch||'');
  const calcul=()=>STC.epaisseurCalculee(C.pages||0,C.pap,C.couv,STC.nombre(C.epp[C.pap]));
  const donnee=()=>C.epOuvert?STC.epaisseurDonnee(C.ep):0;
  const ep=()=>donnee()||calcul();
  const epT=()=>Math.max(1.5,ep());                                        // tranche dessinée en 3D
  function note(){touch();clearTimeout(rendTimer);rendTimer=setTimeout(rendu,1800)}
  const papT=()=>C.pap==='creme'?'crème':'blanc';

  /* image gardée telle quelle (pleine résolution). Seule une photo tournée par l'appareil est redressée. */
  async function ajoute(file){
    let data=await readFile(file,'url');const b=new Uint8Array(await file.arrayBuffer()),j=file.type==='image/jpeg'?STC.jpeg(b):null;const im=await image(data);
    if(j&&(j.ori>1||j.couches===4)||Math.max(im.naturalWidth,im.naturalHeight)>9000){const k=Math.min(1,9000/Math.max(im.naturalWidth,im.naturalHeight)),c=toile(im.naturalWidth*k,im.naturalHeight*k);c.getContext('2d').drawImage(im,0,0,c.width,c.height);data=c.toDataURL('image/jpeg',.95)}
    const im2=await image(data),a={id:uid('a'),pid:P.id,name:file.name.replace(/\.\w+$/,''),kind:'couverture',caption:'',data,w:im2.naturalWidth,h:im2.naturalHeight,t:Date.now()};
    await assetPut(a);ASSETS.set(a.id,a);return{a,im:im2}}
  const image=u=>new Promise((ok,ko)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=()=>ko(new Error('image illisible'));i.src=u});
  const toile=(w,h)=>{const c=document.createElement('canvas');c.width=Math.max(1,Math.round(w));c.height=Math.max(1,Math.round(h));return c};
  async function imagesChargees(){for(const c of['avant','arriere']){const a=actif(c);if(!a)IM[c]=null;else if(!IM[c]||IM[c].id!==a.id){try{const i=await image(a.data);IM[c]={id:a.id,i,w:i.naturalWidth,h:i.naturalHeight}}catch(e){IM[c]=null}}}}
  /* image floue ? (contours les plus francs trop larges) : une seule fois par image */
  function floue(im){const w=Math.min(im.naturalWidth,2600),h=Math.round(im.naturalHeight*w/im.naturalWidth),x=Math.floor(w*.1),cw=Math.min(w-2*x,1400),ch=Math.min(h,1400),c=toile(cw,ch),k=c.getContext('2d',{willReadFrequently:true});
    k.drawImage(im,(im.naturalWidth/w)*(w-cw)/2,(im.naturalHeight/h)*(h-ch)/2,cw*im.naturalWidth/w,ch*im.naturalHeight/h,0,0,cw,ch);const d=k.getImageData(0,0,cw,ch).data,g=new Uint8Array(cw*ch);for(let i=0;i<g.length;i++)g[i]=(d[i*4]*77+d[i*4+1]*150+d[i*4+2]*29)>>8;const l=STC.largeurContours(g,cw,ch);if(l)return l>=7;
    /* aucun contour franc : image vraiment unie, ou très floue ? On la regarde réduite, où les contours flous redeviennent francs. */
    const q=5,pw=Math.floor(cw/q),ph=Math.floor(ch/q),p=new Uint8Array(pw*ph);for(let y=0;y<ph;y++)for(let X=0;X<pw;X++){let s=0;for(let a=0;a<q;a++)for(let b=0;b<q;b++)s+=g[(y*q+a)*cw+X*q+b];p[y*pw+X]=s/(q*q)}return STC.largeurContours(p,pw,ph)>0}

  /* ================== composition des textes (en mm, depuis le coin du format rogné) ================== */
  const mes=toile(8,8).getContext('2d');const K=20;                         // mesure à 20 points par mm
  const fonte=(s,k)=>`${s.st||'normal'} ${s.w||400} ${s.sz*k}px "${s.f}", ${/Sans/.test(s.f)?'sans-serif':'serif'}`;
  function larg(t,s){mes.font=fonte(s,K);return mes.measureText(t).width/K+(s.ls||0)*[...t].length}
  function coupe(t,s,l){const o=[];for(const para of t.split('\n')){const m=para.split(/ +/).filter(Boolean);if(!m.length){o.push({t:'',fin:true});continue}let c=m[0];for(let i=1;i<m.length;i++){if(larg(c+' '+m[i],s)-(s.ls||0)<=l)c+=' '+m[i];else{o.push({t:c});c=m[i]}}o.push({t:c,fin:true})}return o}
  const desc=s=>s.f==='Dancing Script'?.28:s.f==='Cormorant Garamond'?.26:.24; // partie du texte sous la ligne
  /* bloc de lignes → éléments placés ; a : c(entré), g(auche), j(ustifié) */
  function pose(L,s,x,y,l,lh,a,o){const h=s.sz*lh;L.forEach((g,i)=>{if(!g.t)return;const b=y+i*h+h/2+s.sz*(.5-desc(s));const w=larg(g.t,s)-(s.ls||0);
      if(a==='j'&&!g.fin&&g.t.includes(' ')){const m=g.t.split(' '),lib=(l-m.reduce((z,q)=>z+larg(q,s),0))/(m.length-1);let p=x;m.forEach(q=>{o.push({t:q,x:p,y:b,...s});p+=larg(q,s)+lib})}
      else o.push({t:g.t,x:a==='c'?x+(l-w)/2:x,y:b,...s})});return y+L.length*h}
  /* titre et autrice sur l'avant : toujours dans la zone de sécurité ; un titre long rapetisse */
  function textesAvant(){if(C.txt!=='styled')return[];const f=F(),s=TS[C.ts]||TS.elegante,m=STC.SECU+3,l=f.w-2*m,maj=(t,c)=>c?t.toLocaleUpperCase('fr'):t,col=C.ton==='sombre'?PRUNE:CREME,o=[];let k=1,st,sa,A,T;
    for(;;){st={f:s.f,st:s.st,w:s.w,sz:f.w*s.sz*k,ls:f.w*s.sz*k*s.ls,c:col};T=coupe(maj(titre(),s.c),st,l);if(k<.25||T.every(g=>larg(g.t,st)-st.ls<=l)&&T.length*st.sz*1.02<=f.h*.5&&T.length<=5)break;k*=.95}
    let ka=1;for(;;){sa={f:s.af,st:s.ast,w:s.aw||400,sz:f.w*s.asz*ka,ls:f.w*s.asz*ka*s.als,c:col};A=autrice()?coupe(maj(autrice(),s.ac),sa,l):[];if(ka<.3||A.length<2)break;ka*=.95}
    const gap=f.w*.025,ha=A.length*sa.sz*1.3,ht=T.length*st.sz*1.04,H=ha+(A.length?gap:0)+ht;let y=C.pos==='haut'?m:C.pos==='milieu'?(f.h-H)/2:f.h-m-H;
    if(A.length)y=pose(A,sa,m,y,l,1.3,s.al,o)+gap;pose(T,st,m,y,l,1.04,s.al,o);return o}
  const cadreCode=()=>{const f=F(),m=8,w=Math.max(31.4,f.w*.27),h=w*.66;return{x:f.w-m-w,y:f.h-m-h,w,h}};
  function textesArriere(){const f=F(),s=BS[C.bs]||BS.classique,m=8,l=f.w-2*m,o=[],st={f:s.tf,st:s.tst,w:s.tw,sz:f.w*s.tsz,ls:f.w*s.tsz*s.tls,c:ROSE};let y=m;const bas=cadreCode().y-4;
    let k=1,T;for(;;){const z={...st,sz:st.sz*k,ls:st.ls*k};T=[coupe(s.tc?titre().toLocaleUpperCase('fr'):titre(),z,l),z];if(k<.4||T[0].length<3)break;k*=.93}
    y=pose(T[0],T[1],m,y,l,1.25,s.ta,o)+f.w*s.gap;const t=quatrieme().trim();if(!t)return o;
    let q=1,L,z;for(;;){z={f:s.f,st:'normal',w:400,sz:f.w*s.sz*q,ls:0,c:CREME,op:.9};L=coupe(t,z,l);if(q<.45||y+L.length*z.sz*s.lh<=bas)break;q*=.97}
    pose(L,z,m,y,l,s.lh,s.a,o);o.petit=z.sz<2.3;return o}
  /* tranche : de bas en haut (convention française). Les éléments sont posés comme sur une bande horizontale, longueur = hauteur du livre. */
  function textesTranche(){const f=F(),T=ep();if(T<4)return[];let st={f:'Literata',w:600,sz:Math.min(7.3,T*.42),ls:0,c:CREME},sa={f:'DM Sans',w:400,sz:Math.min(5.4,T*.32),c:CREME,op:.85};sa.ls=sa.sz*.08;const a=autrice(),l=f.h-2*(STC.SECU+3);let gap=7,w;
    for(;;){w=larg(titre(),st)+(a?gap+larg(a,sa):0);if(w<=l||st.sz<1.5)break;st={...st,sz:st.sz*.95};sa={...sa,sz:sa.sz*.95,ls:sa.ls*.95};gap*=.97}
    const x=(f.h-w)/2,o=[{t:titre(),x,y:T/2+st.sz*.33,...st}];if(a)o.push({t:a,x:x+larg(titre(),st)+gap,y:T/2+sa.sz*.34,...sa});return o}

  /* ================== dessin ================== */
  function ecrit(c,e,k){c.save();c.globalAlpha=e.op||1;c.fillStyle=e.c;c.font=fonte(e,k);c.textBaseline='alphabetic';let x=e.x*k;if(e.ls)for(const g of e.t){c.fillText(g,x,e.y*k);x+=c.measureText(g).width+e.ls*k}else c.fillText(e.t,x,e.y*k);c.restore()}
  function code(c,k){const r=cadreCode(),d=STC.isbn(C.isbn).ok;c.save();c.translate(r.x*k,r.y*k);
    if(d){const e=STC.etiquette(d,r.w,r.h);c.fillStyle='#fff';c.fillRect(0,0,r.w*k,r.h*k);c.fillStyle='#111';e.rects.forEach(b=>c.fillRect(b.x*k,b.y*k,b.w*k,b.h*k));e.textes.forEach(t=>ecrit(c,chiffres(t,e),k))}
    else{c.strokeStyle='rgba(250,247,244,.6)';c.lineWidth=Math.max(1,.45*k);c.setLineDash([1.6*k,1.2*k]);c.strokeRect(.2*k,.2*k,(r.w-.4)*k,(r.h-.4)*k);const s={f:'DM Sans',w:400,sz:2.9,c:CREME,op:.85,ls:0},o=[];pose([{t:'Place du'},{t:'code-barres'}],s,0,r.h/2-3.5,r.w,1.2,'c',o);o.forEach(e=>ecrit(c,e,k))}
    c.restore()}
  function chiffres(t,e){const s={f:'DM Sans',w:500,sz:e.taille,c:'#111',ls:0};if(t.l)s.ls=(t.l-larg(t.t,s))/(t.t.length);const w=larg(t.t,s)-s.ls;return{...s,t:t.t,x:t.x-w/2,y:e.base}}
  function fondImage(c,k,cote){const f=F(),w=(f.w+6)*k,h=(f.h+6)*k,im=IM[cote];if(im){const r=STC.cadre(im.w,im.h,C.fmt,cad(cote));c.imageSmoothingQuality='high';c.drawImage(im.i,r.sx,r.sy,r.sw,r.sh,0,0,w,h)}else{c.fillStyle=cote==='avant'?(vide()?'#fffaf8':PRUNE):vide()?'#fbf3f1':PRUNE2;c.fillRect(0,0,w,h)}}
  const vide=()=>!P.meta.cover||!actif('avant');
  /* une face avec ses fonds perdus : origine au coin de la coupe (3 mm autour du format) */
  function face(c,k,cote,txt=true){fondImage(c,k,cote);if(!txt||vide())return;c.save();c.translate(3*k,3*k);(cote==='avant'?textesAvant():textesArriere()).forEach(e=>ecrit(c,e,k));if(cote==='arriere')code(c,k);c.restore()}
  function dosLivre(c,k,h){const T=ep();c.fillStyle=vide()?'#f3e4e8':PRUNE;c.fillRect(0,0,T*k,h*k)}
  function trancheTexte(c,k){c.save();c.translate(0,F().h*k);c.rotate(-Math.PI/2);textesTranche().forEach(e=>ecrit(c,vide()?{...e,c:PRUNE}:e,k));c.restore()}

  /* ================== pages du manuscrit : mêmes styles que l'impression ================== */
  const optsLivre=()=>Object.assign({chapNum:'chapitre',chapTitles:true,sep:'*',titlePage:true,toc:true,drafts:true,paper:'a5',font:'Literata',fontSize:11,recto:false,noIndentFirst:true,contact:'',only:null},P.meta.exp||{},{only:null,paper:'studio'});
  const MG={h:18,d:16,b:20,g:18};                                          // marges de printCss
  function banc(){let h=$('#st-banc');if(!h){h=document.createElement('div');h.id='st-banc';h.lang='fr';h.setAttribute('aria-hidden','true');h.style.cssText='position:fixed;left:-30000px;top:0;visibility:hidden;contain:strict;width:20000px;height:2000px;pointer-events:none';h.attachShadow({mode:'open'});document.body.appendChild(h)}return h.shadowRoot}
  async function compte(){const o=optsLivre(),f=F(),lw=f.w-MG.g-MG.d,lh=f.h-MG.h-MG.b,cle=C.fmt+'|'+[o.chapNum,o.chapTitles,o.sep,o.titlePage,o.toc,o.drafts,o.font,o.fontSize,o.recto,o.noIndentFirst].join()+'|'+P.title+'|'+P.chapters.map(c=>c.title+c.part+c.scenes.map(s=>sceneSig(s)+s.status).join()).join(';');
    if(compte.cle===cle&&pageUn)return;const my=compte.n=(compte.n||0)+1;
    const{toc,body}=bookHtml(o,true),R=banc(),css=printCss(o,false).replace(/@page[^{]*\{(?:[^{}]|\{[^{}]*\})*\}/g,'');
    R.innerHTML=`<style>${css} #print-root{width:${lw}mm;height:${lh}mm;columns:${lw}mm 1;column-width:${lw}mm;column-count:auto;column-gap:0;column-fill:auto;text-align:left}#print-root .chap{break-before:auto}#print-root .chap h2:first-child{margin-top:0;padding-top:5em}#print-root .toc{break-after:auto}#print-root img{max-height:${lh*.8}mm}</style><div id="print-root" lang="fr"></div>`;
    await Promise.all([document.fonts.load(`${o.fontSize}pt "${o.font}"`),document.fonts.load(`italic ${o.fontSize}pt "${o.font}"`),document.fonts.load(`600 ${o.fontSize}pt "${o.font}"`)]).catch(()=>{});
    const zone=R.getElementById('print-root'),tpl=document.createElement('template');tpl.innerHTML=body;const mesure=()=>{const w=zone.getBoundingClientRect().width;return Math.max(1,Math.round(zone.scrollWidth/w))};
    let n=o.titlePage?1:0,un=null;if(o.toc&&P.chapters.length){zone.innerHTML=`<nav class="toc"><h2>Sommaire</h2><ol>${toc}</ol></nav>`;n+=mesure()}
    let t=performance.now();for(const s of[...tpl.content.children]){if(performance.now()-t>12){await new Promise(r=>setTimeout(r,0));t=performance.now();if(my!==compte.n||!box)return}
      if(s.classList.contains('part')){n++;continue}if(o.recto&&n%2)n++;zone.replaceChildren(s);const im=$$('img',zone);if(im.length)await Promise.all(im.map(i=>i.decode().catch(()=>{})));if(!un&&zone.textContent.trim()){un=premierePage(zone,n+1,o,lw,lh)}n+=mesure()}
    if(my!==compte.n||!box)return;compte.cle=cle;pageUn=un||{vide:true};n=STC.pair(n);if(C.pages!==n){C.pages=n;touch()}zone.replaceChildren();majEp();textures(['page']);}
  /* relève la place exacte de chaque mot de la première page du chapitre 1, pour la redessiner dans la vue « Ouvert » */
  function premierePage(zone,num,o,lw,lh){const z=zone.getBoundingClientRect(),mm=z.width/lw,o2=[],w=document.createTreeWalker(zone,NodeFilter.SHOW_TEXT);let n;const r=document.createRange();
    while((n=w.nextNode())&&o2.length<1500){const cs=getComputedStyle(n.parentElement),s={f:cs.fontFamily.split(',')[0].replace(/["']/g,''),st:cs.fontStyle,w:+cs.fontWeight||400,sz:parseFloat(cs.fontSize)/mm,ls:0,c:'#1d1820'},re=/[^\s ]+/g;let m;
      r.selectNodeContents(n);if(r.getBoundingClientRect().left>z.left+z.width)break;
      while((m=re.exec(n.data))){r.setStart(n,m.index);r.setEnd(n,m.index+m[0].length);const q=[...r.getClientRects()].filter(x=>x.width>0);if(!q.length)continue;
        const met=(t,b)=>{if(b.left<z.left+z.width-1)o2.push({...s,t,x:(b.left-z.left)/mm,y:(b.top-z.top+b.height/2)/mm+s.sz*.26})};
        if(q.length===1){met(m[0],q[0]);continue}let a=m.index,haut=null,deb=null;const fin=m.index+m[0].length;                 // mot coupé en fin de ligne
        for(let i=m.index;i<=fin;i++){let b=null;if(i<fin){r.setStart(n,i);r.setEnd(n,i+1);b=r.getBoundingClientRect()}if(!b||haut!==null&&(Math.abs(b.top-haut)>3||b.left>deb.left+z.width*.98)){met(n.data.slice(a,i)+(i<fin&&!/[-–—]/.test(n.data[i-1])?'-':''),deb);a=i;haut=null}if(b&&haut===null){haut=b.top;deb=b}}}}
    const im=$$('img',zone).map(i=>({i,b:i.getBoundingClientRect()})).filter(x=>x.i.naturalWidth&&x.b.left<z.left+z.width-1).map(x=>({el:x.i,x:(x.b.left-z.left)/mm,y:(x.b.top-z.top)/mm,w:x.b.width/mm,h:x.b.height/mm}));
    return{mots:o2,images:im,num,f:o.font,fs:o.fontSize*.3528}}
  const papier=()=>C.pap==='blanc'?['#fbfaf6','#e4e1da']:['#f3e7cf','#e0cfae'];
  function dessinePage(c,k){const f=F(),[p]=papier();c.fillStyle=p;c.fillRect(0,0,f.w*k,f.h*k);const g=c.createLinearGradient(0,0,f.w*.14*k,0);g.addColorStop(0,'rgba(70,45,30,.20)');g.addColorStop(1,'rgba(70,45,30,0)');c.fillStyle=g;c.fillRect(0,0,f.w*k,f.h*k);
    if(!pageUn||pageUn.vide){const s={f:'Literata',st:'italic',w:400,sz:f.w*.06,c:'#c23a5f',ls:0};ecrit(c,{...s,t:'Chapitre 1',x:f.w*.12,y:f.h*.14},k);if(pageUn)ecrit(c,{...s,sz:f.w*.032,c:'#6e5a73',t:'Ton premier chapitre apparaîtra ici.',x:f.w*.12,y:f.h*.22},k);return}
    c.save();c.translate(MG.g*k,MG.h*k);pageUn.images.forEach(i=>{c.drawImage(i.el,i.x*k,i.y*k,i.w*k,i.h*k)});pageUn.mots.forEach(e=>ecrit(c,e,k));c.restore();
    const s={f:pageUn.f,w:400,sz:pageUn.fs*.87,c:'#1d1820',ls:0},t=String(pageUn.num);ecrit(c,{...s,t,x:MG.g+(f.w-MG.g-MG.d-larg(t,s))/2,y:f.h-MG.b/2+1},k)}

  /* ================== décor (le même à l'écran et sur la photo) ================== */
  const COLS=['#7a5a72','#b89aa9','#e6cfd4','#5b4258','#c9b3a2','#9c7b8e','#efe2dc','#a5667c'];
  function decor(c,w,h,s,e){                                              // s : points du canevas par point d'écran ; e : échelle du livre (points d'écran par mm)
    c.save();c.scale(s,s);w/=s;h/=s;c.fillStyle=vide()?'#f1e9e6':AMB[C.amb][2];c.fillRect(0,0,w,h);if(!vide()){
    if(C.amb==='bois'){const y=h*(vitrine?.7:.68),t=h-y;c.fillStyle='#cfa47c';c.fillRect(0,y,w,t);const lin=(pas,ep2,col,a)=>{c.save();c.beginPath();c.rect(0,y,w,t);c.clip();c.strokeStyle=col;c.lineWidth=ep2;for(let i=-w*Math.abs(a);i<t+w*Math.abs(a);i+=pas){c.beginPath();c.moveTo(0,y+i);c.lineTo(w,y+i+w*a);c.stroke()}c.restore()};lin(37,3,'rgba(255,236,214,.10)',-.028);lin(23,1,'rgba(120,74,42,.08)',-.014);
      const g=c.createLinearGradient(0,y,0,h);g.addColorStop(0,'rgba(239,229,222,.55)');g.addColorStop(.38,'rgba(239,229,222,0)');g.addColorStop(1,'rgba(90,50,30,.10)');c.fillStyle=g;c.fillRect(0,y,w,t);c.fillStyle='#dcb791';c.fillRect(0,y-1,w,2)}
    if(C.amb==='biblio'){const n=vitrine?4:3,pas=h/n,q=toile(w,h),d=q.getContext('2d');for(let r=0;r<n;r++){const bas=pas*r+pas/2+95;d.fillStyle='#5a3f52';d.fillRect(0,bas-10,w,10);let x=12;for(let i=0;x<w;i++){const lw=14+(i*7+r*5)%13,lh=130+(i*37+r*11)%50;d.fillStyle=COLS[(i*3+r)%8];d.fillRect(x,bas-10-lh,lw,lh);x+=lw+3}}c.save();c.globalAlpha=vitrine?.55:.6;if('filter'in c)c.filter=`blur(${(vitrine?4:3)*s}px)`;c.drawImage(q,0,0,w,h);c.restore()}}
    const f=F(),cy=h/2,H=f.h*e,sol=cy+H/2;
    if(C.vue==='etagere'&&!vide()){const top=sol-6,r=e/S1,g=epT()*e+8,L=[[30,392,'#b9a3c0'],[24,424,'#efd2da'],[36,374,'#8d6b85'],null,[28,416,'#e8dcd2'],[34,388,'#d98aa0'],[22,400,'#6f5370']],tot=L.reduce((a,b)=>a+(b?b[0]*r:g)+3,-3);let x=(w-tot)/2;for(const b of L){if(b){c.fillStyle=b[2];c.beginPath();c.roundRect?c.roundRect(x,top-b[1]*r,b[0]*r,b[1]*r,2):c.rect(x,top-b[1]*r,b[0]*r,b[1]*r);c.fill();x+=b[0]*r+3}else x+=g+3}
      c.save();c.shadowColor='rgba(46,26,54,.22)';c.shadowBlur=24*s;c.shadowOffsetY=10*s;c.fillStyle='#b98a63';c.fillRect(w*.12,top,w*.76,18);c.restore()}
    else{const lw=f.w*e*(C.vue==='ouvert'?2:1.15);c.save();c.translate(w/2,sol+11);c.scale(1,13/(lw/2)*1.9);const g=c.createRadialGradient(0,0,0,0,0,lw/2*1.08);g.addColorStop(0,'rgba(46,26,54,.30)');g.addColorStop(.6,'rgba(46,26,54,.17)');g.addColorStop(1,'rgba(46,26,54,0)');c.fillStyle=g;c.beginPath();c.arc(0,0,lw/2*1.08,0,7);c.fill();c.restore()}
    c.restore()}

  /* ================== livre 3D ================== */
  async function charge3d(){if(T3)return T3;T3=await import(new URL(THREE_URL,document.baseURI).href);return T3}
  function scene3d(){const T=T3,cv=$('#st-3d',box);let r;try{r=new T.WebGLRenderer({canvas:cv,alpha:true,antialias:true,preserveDrawingBuffer:false})}catch(e){return null}
    r.setClearColor(0,0);r.outputColorSpace=T.SRGBColorSpace;r.toneMapping=T.NoToneMapping;r.shadowMap.enabled=true;r.shadowMap.type=T.PCFSoftShadowMap;
    const sc=new T.Scene(),cam=new T.PerspectiveCamera(30,1,50,6000);cam.position.set(0,0,1600);
    sc.add(new T.HemisphereLight(0xffffff,0xf3e9e4,2.3));const l=new T.DirectionalLight(0xffffff,1.1);l.position.set(-500,700,1100);l.castShadow=true;l.shadow.mapSize.set(2048,2048);Object.assign(l.shadow.camera,{left:-700,right:700,top:700,bottom:-700,near:200,far:3000});l.shadow.bias=-.0006;l.shadow.normalBias=1.2;l.shadow.radius=5;sc.add(l);
    /* petit studio photo (panneaux lumineux) : ses reflets rendent la finition brillante visible */
    const env=new T.Scene(),pan=(w,h,x,y,z,i)=>{const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({color:new T.Color(i,i,i),side:T.DoubleSide}));m.position.set(x,y,z);m.lookAt(0,0,0);env.add(m)};env.add(new T.Mesh(new T.BoxGeometry(40,40,40),new T.MeshBasicMaterial({color:0x4a4048,side:T.BackSide})));pan(5,22,-11,4,13,9);pan(3,18,13,2,10,5);pan(26,6,0,17,4,4);pan(6,6,16,10,-8,4);
    const pm=new T.PMREMGenerator(r);const tex=pm.fromScene(env,.02).texture;pm.dispose();sc.environment=tex;sc.environmentIntensity=.22;
    const g=new T.Group();sc.add(g);const p=VUES[C.vue]||VUES.libre;V={r,sc,cam,g,tex:{},rx:p[1],ry:p[2],open:p[3],dx:0,anim:null,demande:0};V.dx=C.vue==='ouvert'?.42:0;return V}
  const matCouv=map=>{const b=C.fin==='brillante';return new T3.MeshPhysicalMaterial({...(map?{map}:{}),color:map?0xffffff:0x2e1a36,roughness:b?.32:.9,metalness:0,clearcoat:b?1:0,clearcoatRoughness:b?.06:1,envMapIntensity:b?2:.3})};
  const matPap=(map,col)=>new T3.MeshStandardMaterial({map:map||null,color:map||!col?0xffffff:col,roughness:1,metalness:0,envMapIntensity:.3});
  function texture(nom,w,h,dessin){const c=toile(w,h);dessin(c.getContext('2d'));const t=V.tex[nom];if(t)t.dispose();const n=new T3.CanvasTexture(c);n.colorSpace=T3.SRGBColorSpace;n.anisotropy=Math.min(8,V.r.capabilities.getMaxAnisotropy());n.generateMipmaps=true;n.minFilter=T3.LinearMipmapLinearFilter;V.tex[nom]=n;return n}
  /* face vue en 3D : format rogné, ou fonds perdus compris quand on affiche les zones de coupe */
  function faceTexture(c,k,cote){const f=F(),w=f.w*k,h=f.h*k;if(vide()&&cote==='avant'){faceVide(c,k);return}if(vide()){c.fillStyle='#fbf3f1';c.fillRect(0,0,w,h);const s={f:'Literata',st:'italic',w:400,sz:f.w*.06,c:'#8a6f8f',ls:0};ecrit(c,{...s,t:'Dos',x:(f.w-larg('Dos',s))/2,y:f.h/2},k);return}
    c.save();if(C.guides)c.scale(f.w/(f.w+6),f.h/(f.h+6));else c.translate(-3*k,-3*k);face(c,k,cote);c.restore();
    if(C.couv==='rigide'){c.strokeStyle='rgba(0,0,0,.18)';c.lineWidth=3*k/S1*2;c.strokeRect(0,0,w,h);const x=cote==='avant'?6*k:w-6*k,g=c.createLinearGradient(x-2*k,0,x+2*k,0);g.addColorStop(0,'rgba(0,0,0,0)');g.addColorStop(.5,'rgba(0,0,0,.28)');g.addColorStop(1,'rgba(255,255,255,.06)');c.fillStyle=g;c.fillRect(x-2*k,0,4*k,h)}
    if(C.guides){const bx=3*w/(f.w+6),by=3*h/(f.h+6);c.fillStyle='rgba(214,69,106,.55)';c.fillRect(0,0,w,by);c.fillRect(0,h-by,w,by);c.fillRect(0,by,bx,h-2*by);c.fillRect(w-bx,by,bx,h-2*by);c.setLineDash([2.4*k,1.8*k]);c.lineWidth=.5*k;c.strokeStyle=CREME;c.strokeRect(bx,by,w-2*bx,h-2*by);c.lineWidth=.75*k;c.strokeStyle=ROSE;c.strokeRect(bx*8/3,by*8/3,w-bx*16/3,h-by*16/3)}}
  function faceVide(c,k){const f=F(),w=f.w*k,h=f.h*k;c.fillStyle='#fffaf8';c.fillRect(0,0,w,h);c.strokeStyle='#e3a6b6';c.lineWidth=k;c.setLineDash([3*k,2.4*k]);c.beginPath();c.roundRect?c.roundRect(5*k,5*k,w-10*k,h-10*k,4*k):c.rect(5*k,5*k,w-10*k,h-10*k);c.stroke();c.setLineDash([]);
    const z=f.w*.12*k/24;c.save();c.translate(w/2-12*z,h/2-22*z);c.scale(z,z);c.strokeStyle='#d6456a';c.lineWidth=1.6;c.lineCap=c.lineJoin='round';c.stroke(new Path2D('M6 4h12a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3zM11 10a2 2 0 1 1-4 0 2 2 0 0 1 4 0zM21 16l-5-5-8 9'));c.restore();const s={f:'Literata',st:'italic',w:400,sz:f.w*.07,c:PRUNE,ls:0},t='Ta couverture ici';ecrit(c,{...s,t,x:(f.w-larg(t,s))/2,y:f.h/2+f.w*.09},k)}
  function textures(quoi,haute){if(!V||!V.mat)return;const f=F(),k=(haute?3600:2048)/f.h,M=V.mat,T=ep(),Q=n=>!quoi||quoi.includes(n);
    if(Q('avant'))M.avant.map=texture('avant',f.w*k,f.h*k,c=>faceTexture(c,k,'avant'));
    if(Q('arriere'))M.arriere.map=texture('arriere',f.w*k,f.h*k,c=>faceTexture(c,k,'arriere'));
    if(Q('tranche'))M.tranche.map=texture('tranche',Math.max(8,T*k),f.h*k,c=>{dosLivre(c,k,f.h);trancheTexte(c,k);if(C.guides){c.strokeStyle=ROSE;c.lineWidth=.6*k;c.setLineDash([2.4*k,1.8*k]);c.strokeRect(.4*k,8*k,(T-.8)*k,(f.h-16)*k)}});
    if(Q('page'))M.page.map=texture('page',f.w*k,f.h*k,c=>dessinePage(c,k));
    for(const n of['avant','arriere','tranche','page']){M[n].color.set(0xffffff);M[n].needsUpdate=true}rend()}
  function monte(){if(!V)return;const T=T3,f=F(),rig=C.couv==='rigide',e=epT(),c=Math.min(rig?2.2:.35,e/4),deb=rig?3:0,[p,pl]=papier(),g=V.g;while(g.children.length){const o=g.children[0];o.traverse(x=>x.geometry&&x.geometry.dispose());g.remove(o)}
    const raies=(w,h,vert)=>{const q=toile(w,h),d=q.getContext('2d');d.fillStyle=p;d.fillRect(0,0,w,h);d.fillStyle=pl;for(let i=2;i<(vert?w:h);i+=6)vert?d.fillRect(i,0,2,h):d.fillRect(0,i,w,2);const t=new T.CanvasTexture(q);t.colorSpace=T.SRGBColorSpace;t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;t.anisotropy=8;return t};
    const nb=Math.max(12,Math.round(e*6)),M=V.mat={avant:matCouv(V.tex.avant),arriere:matCouv(V.tex.arriere),tranche:matCouv(V.tex.tranche),page:matPap(V.tex.page),pap:matPap(null,new T.Color(p)),bord:rig?matCouv(null):matPap(null,new T.Color(p)),cote:matPap(raies(nb,8,true)),haut:matPap(raies(8,nb,false)),bas:matPap(null,new T.Color(pl)),pli:matCouv(null)};if(vide())M.pli.color.set('#f3e4e8');if(vide()&&rig)M.bord.color.set('#f3e4e8');
    const ombre=m=>{m.castShadow=m.receiveShadow=true;return m},lw=f.w-1.5-deb,lh=f.h-1.5-deb*2,le=Math.max(.6,e-2*c);
    const bloc=ombre(new T.Mesh(new T.BoxGeometry(lw,lh,le),[M.cote,M.cote,M.haut,M.bas,M.page,M.pap]));bloc.position.x=-f.w/2+lw/2+c;g.add(bloc);
    const dos=ombre(new T.Mesh(new T.BoxGeometry(f.w,f.h,c),[M.bord,M.pli,M.bord,M.bord,M.pap,M.arriere]));dos.position.z=-e/2+c/2;g.add(dos);
    const tr=ombre(new T.Mesh(new T.BoxGeometry(c,f.h,e),[M.pap,M.tranche,M.bord,M.bord,M.pli,M.pli]));tr.position.x=-f.w/2+c/2-.02;g.add(tr);
    const piv=new T.Group();piv.position.set(-f.w/2,0,e/2);const av=ombre(new T.Mesh(new T.BoxGeometry(f.w,f.h,c),[M.bord,M.pli,M.bord,M.bord,M.avant,M.pap]));av.position.set(f.w/2,0,-c/2);piv.add(av);g.add(piv);V.piv=piv;textures()}
  function taille(){if(!V)return;const s=$('#st-scene',box);if(!s)return;const w=s.clientWidth,h=s.clientHeight,f=F();V.w=w;V.h=h;V.e=Math.min((vitrine?2.9*h/900:S1*h/700),w*.86/(f.w*1.35));rend()}
  function camera(cam,w,h){cam.aspect=w/h;cam.fov=2*Math.atan(h/2/1600)*180/Math.PI;cam.updateProjectionMatrix()}
  function pose3d(){const g=V.g,r=Math.PI/180;g.scale.setScalar(V.e);g.rotation.set(-V.rx*r,V.ry*r,0,'XYZ');g.position.x=V.dx*F().w*V.e;V.piv.rotation.y=V.open*r}
  function rend(){if(!V||V.demande)return;V.demande=requestAnimationFrame(()=>{V.demande=0;if(!box||!V.piv)return;const pr=Math.min(2,devicePixelRatio||1),w=V.w,h=V.h;if(!w||!h)return;V.r.setPixelRatio(pr);V.r.setSize(w,h,false);camera(V.cam,w,h);pose3d();V.r.render(V.sc,V.cam);
      const d=$('#st-decor',box),cle=[vide(),w,h,pr,C.amb,C.vue,C.fmt,V.e.toFixed(3),ep(),vitrine].join();if(d._cle!==cle){d._cle=cle;d.width=w*pr;d.height=h*pr;decor(d.getContext('2d'),w*pr,h*pr,pr,V.e)}V.images=(V.images||0)+1})}
  function vue(v){C.vue=v;touch();const p=VUES[v],de=[V?.rx,V?.ry,V?.open,V?.dx],a=[p[1],p[2],p[3],v==='ouvert'?.42:0];boutonsVue();if(!V)return;while(de[1]-a[1]>180)de[1]-=360;while(a[1]-de[1]>180)de[1]+=360;
    cancelAnimationFrame(V.anim);if(matchMedia('(prefers-reduced-motion: reduce)').matches){[V.rx,V.ry,V.open,V.dx]=a;rend();return}
    const t0=performance.now(),pas=t=>{const x=Math.min(1,(t-t0)/700),k=1-Math.pow(1-x,3.2);[V.rx,V.ry,V.open,V.dx]=a.map((q,i)=>de[i]+(q-de[i])*k);rend();if(x<1&&box)V.anim=requestAnimationFrame(pas)};V.anim=requestAnimationFrame(pas)}
  function tourne(){const s=$('#st-scene',box);let d=null;const fin=()=>{d=null;s.classList.remove('tient')};
    s.addEventListener('pointerdown',e=>{if(e.target.closest('button,a,input')||!V)return;d={x:e.clientX,y:e.clientY,rx:V.rx,ry:V.ry};cancelAnimationFrame(V.anim);try{s.setPointerCapture(e.pointerId)}catch(_){}s.classList.add('tient')});
    s.addEventListener('pointermove',e=>{if(!d)return;V.ry=d.ry+(e.clientX-d.x)*.45;V.rx=clamp(d.rx-(e.clientY-d.y)*.3,-40,40);rend()});s.addEventListener('pointerup',fin);s.addEventListener('pointercancel',fin);
    $('#st-livre',box).addEventListener('keydown',e=>{const k={ArrowLeft:[0,-8],ArrowRight:[0,8],ArrowUp:[4,0],ArrowDown:[-4,0]}[e.key];if(!k||!V)return;e.preventDefault();V.rx=clamp(V.rx+k[0],-40,40);V.ry+=k[1];rend()})}

  /* ================== photo (PNG 3 000 points) ================== */
  async function photo(){if(!V)throw new Error('3D indisponible');const L=3000,w=V.w,h=V.h,s=L/w,H=Math.round(h*s),c=toile(L,H),x=c.getContext('2d');textures(null,true);cancelAnimationFrame(V.demande);V.demande=0;
    decor(x,L,H,s,V.e);V.r.setPixelRatio(1);V.r.setSize(L,H,false);camera(V.cam,w,h);pose3d();V.r.render(V.sc,V.cam);x.drawImage(V.r.domElement,0,0,L,H);const b=await new Promise(r=>c.toBlob(r,'image/png'));textures();return b}
  const nomFichier=x=>safeName(P.title)+' - '+x;

  /* ================== aperçu composé de l'avant : tableau de bord et EPUB ================== */
  async function rendu(){clearTimeout(rendTimer);rendTimer=null;if(!P||!C||P!==livre&&P.id!==livre?.id)return;const im=IM.avant,ancien=P.meta.couvRendu;if(vide()||!im||im.id!==P.meta.cover)return;const f=F(),k=1600/f.h,c=toile(f.w*k,1600),x=c.getContext('2d');x.translate(-3*k,-3*k);face(x,k,'avant');const data=c.toDataURL('image/jpeg',.9),v=ASSETS.get(ancien);if(v&&v.data===data)return;
    const a={id:uid('a'),pid:P.id,name:'Couverture composée',kind:'rendu',caption:'',data,w:c.width,h:c.height,t:Date.now()};await assetPut(a);ASSETS.set(a.id,a);P.meta.couvRendu=a.id;touch();if(v&&v.kind==='rendu'){await assetDel(v.id);ASSETS.delete(v.id)}}

  /* ================== gabarit PDF ================== */
  const deflate=async u=>new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer());
  const pause=()=>new Promise(r=>setTimeout(r,30));
  async function fabrique(avance){const G=STC.gabarit(C.fmt,ep()),n=v=>STC.n4(STC.mmPt(v)),Hp=G.page[1],R=[],O=[],rgb=h=>[1,3,5].map(i=>STC.n4(parseInt(h.slice(i,i+2),16)/255)).join(' ');const yy=y=>Hp-y; // PDF : origine en bas
    const rect=(x,y,w,h,col)=>O.push(rgb(col)+' rg '+n(x)+' '+n(yy(y+h))+' '+n(w)+' '+n(h)+' re f');
    /* image à sa pleine résolution, découpée au bord de sa face */
    const image2=async(cote,x0,clip)=>{const im=IM[cote],f=F();if(!im){rect(clip[0],G.fond.y,clip[1],G.fond.h,cote==='avant'?PRUNE:PRUNE2);return}const r=STC.cadre(im.w,im.h,C.fmt,cad(cote)),a=actif(cote),b=dataBytes(a.data),j=b&&b.ext==='jpg'?STC.jpeg(b.bin):null,nom='I'+cote;let box2;
      if(j&&j.ori===1&&(j.couches===3||j.couches===1)){R.push({nom,w:j.w,h:j.h,gris:j.couches===1,filtre:'DCTDecode',data:b.bin});const k=(f.w+6)/r.sw;box2=[x0-r.sx*k,G.fond.y-r.sy*k,im.w*k,im.h*k]}
      else{const w=Math.round(r.sw),h=Math.round(r.sh),c=toile(w,h),q=c.getContext('2d',{willReadFrequently:true});q.fillStyle=PRUNE;q.fillRect(0,0,w,h);q.drawImage(im.i,r.sx,r.sy,r.sw,r.sh,0,0,w,h);const u=new Uint8Array(w*h*3);for(let y=0,p=0;y<h;y+=512){const d=q.getImageData(0,y,w,Math.min(512,h-y)).data;for(let i=0;i<d.length;i+=4){u[p++]=d[i];u[p++]=d[i+1];u[p++]=d[i+2]}await pause()}R.push({nom,w,h,filtre:'FlateDecode',data:await deflate(u)});box2=[x0,G.fond.y,f.w+6,f.h+6]}
      O.push('q '+n(clip[0])+' '+n(yy(G.fond.y+G.fond.h))+' '+n(clip[1])+' '+n(G.fond.h)+' re W n '+n(box2[2])+' 0 0 '+n(box2[3])+' '+n(box2[0])+' '+n(yy(box2[1]+box2[3]))+' cm /'+nom+' Do Q')};
    /* textes : masque noir et blanc à 1 200 points par pouce, peint dans sa couleur. Net à l'impression, sans police à fournir. */
    const K2=1200/25.4;const masque=async(e,place)=>{const w=larg(e.t,e)+e.sz,h=e.sz*1.75,k=Math.min(K2,7800/w),W2=Math.ceil(w*k/8)*8,H2=Math.ceil(h*k),c=toile(W2,H2),q=c.getContext('2d',{willReadFrequently:true});ecrit(q,{...e,c:'#000',op:1,x:e.sz*.4,y:e.sz*1.15},k);const d=q.getImageData(0,0,W2,H2).data,u=new Uint8Array(W2/8*H2).fill(255);for(let i=0;i<W2*H2;i++)if(d[i*4+3]>127)u[i>>3]&=~(128>>(i&7));
      const nom='T'+R.length;R.push({nom,w:W2,h:H2,masque:true,filtre:'FlateDecode',data:await deflate(u),op:e.op&&e.op<1?e.op:0});const x=e.x-e.sz*.4,y=e.y-e.sz*1.15,lw=W2/k,lh=H2/k;O.push('q '+(e.op&&e.op<1?'/O'+Math.round(e.op*100)+' gs ':'')+rgb(e.c)+' rg '+place(x,y,lw,lh)+' cm /'+nom+' Do Q')};
    const droit=(ox,oy)=>(x,y,w,h)=>n(w)+' 0 0 '+n(h)+' '+n(ox+x)+' '+n(yy(oy+y+h)),debout=(ox,oy)=>(x,y,w,h)=>'0 '+n(w)+' '+n(-h)+' 0 '+n(ox+y+h)+' '+n(yy(oy-x)); // texte tourné d'un quart de tour : de bas en haut
    avance(0);await pause();const oy=G.coupe.y;
    await image2('arriere',G.fond.x,[G.fond.x,G.W+STC.ROGNE]);await image2('avant',G.avant.x-STC.ROGNE,[G.avant.x,G.W+STC.ROGNE]);
    for(const e of textesArriere())await masque(e,droit(G.arriere.x,oy));for(const e of textesAvant())await masque(e,droit(G.avant.x,oy));
    const b=cadreCode(),d=STC.isbn(C.isbn).ok;if(d){const e=STC.etiquette(d,b.w,b.h),bx=G.arriere.x+b.x,by=oy+b.y;rect(bx,by,b.w,b.h,'#ffffff');O.push('0 0 0 rg');e.rects.forEach(r=>O.push(n(bx+r.x)+' '+n(yy(by+r.y+r.h))+' '+n(r.w)+' '+n(r.h)+' re f'));for(const t of e.textes)await masque({...chiffres(t,e),c:'#000000'},droit(bx,by))}
    avance(1);await pause();rect(G.tranche.x,G.fond.y,G.T,G.fond.h,PRUNE);for(const e of textesTranche())await masque(e,debout(G.tranche.x,oy+G.H));
    avance(2);await pause();const L=G.coupe.x,Rr=L+G.coupe.w,H0=G.coupe.y,B=H0+G.coupe.h,tr=(x1,y1,x2,y2)=>O.push(n(x1)+' '+n(yy(y1))+' m '+n(x2)+' '+n(yy(y2))+' l S'),m=G.fond.y,q=m+G.fond.h,g=2,lg=6;
    O.push('0 0 0 RG 0.25 w');for(const x of[L,Rr]){tr(x,m-g-lg,x,m-g);tr(x,q+g,x,q+g+lg)}for(const y of[H0,B]){tr(G.fond.x-g-lg,y,G.fond.x-g,y);tr(G.fond.x+G.fond.w+g,y,G.fond.x+G.fond.w+g+lg,y)}
    O.push('[2 1.5] 0 d');for(const x of G.plis){tr(x,m-g-lg,x,m-g);tr(x,q+g,x,q+g+lg)}O.push('[] 0 d 0.45 0.4 0.48 RG');
    const ct=m-g-lg-2.5;tr(L,ct,Rr,ct);for(const x of[L,...G.plis,Rr])tr(x,ct-1,x,ct+1);const cg=G.fond.x-g-lg-2.5;tr(cg,H0,cg,B);for(const y of[H0,B])tr(cg-1,y,cg+1,y);
    const st={f:'DM Sans',w:500,sz:2.8,ls:0,c:'#2e1a36'},cote=async(t,x,y,s=st)=>masque({...s,t,x:x-larg(t,s)/2,y},droit(0,0)),pt={...st,w:400,sz:2.4,c:'#6e5a73'};
    await cote(G.W+' mm',L+G.W/2,ct-1.8);await cote(STC.court(G.T)+' mm',G.plis[0]+G.T/2,ct-(G.T<14?5:1.8));await cote(G.W+' mm',G.avant.x+G.W/2,ct-1.8);await masque({...st,t:G.H+' mm',x:-larg(G.H+' mm',st)/2,y:0},debout(cg-1.8,H0+G.H/2));
    await cote('Arrière · quatrième de couverture',L+G.W/2,q+g+lg+3.5,pt);await cote('Avant · première de couverture',G.avant.x+G.W/2,q+g+lg+3.5,pt);await cote('À plat : '+STC.court(G.plat[0])+' × '+G.H+' mm · avec les 3 mm de fonds perdus : '+STC.court(G.avecCoupe[0])+' × '+G.avecCoupe[1]+' mm',(L+Rr)/2,q+g+lg+8,pt);
    avance(3);await pause();const cf=x=>[x.x,Hp-x.y-x.h,x.x+x.w,Hp-x.y];const bytes=STC.pdf({page:G.page,boites:{CropBox:[0,0,...G.page],BleedBox:cf(G.fond),TrimBox:cf(G.coupe)},contenu:{dict:'/Filter/FlateDecode',flux:await deflate(new TextEncoder().encode(O.join('\n')))},ressources:R,titre:titre()+' — couverture',auteur:autrice()});avance(4);return{bytes,G}}

  /* ================== écran ================== */
  const bloc=(h,cls='')=>`<section class="st-c ${cls}">${h}</section>`,h2=t=>`<h2>${t}</h2>`;
  const seg=(nom,cur,opts,cls='')=>`<div role="group" aria-label="${nom}" class="st-seg ${cls}">${opts.map(([k,l])=>`<button type="button" data-set="${nom}" data-v="${k}" aria-pressed="${cur===k}">${l}</button>`).join('')}</div>`;
  const vign=c=>{const a=actif(c),n=c==='avant'?'Avant':'Arrière';
    if(charge&&charge.cote===c)return`<div class="st-v"><div class="st-im" data-depot="${c}"><div class="st-ch"><svg role="img" aria-label="Chargement : ${charge.pc} %" width="64" height="64" viewBox="0 0 64 64"><circle cx="32" cy="32" r="26" fill="none" stroke="rgba(250,247,244,0.25)" stroke-width="5"/><circle cx="32" cy="32" r="26" fill="none" stroke="#f3d6dc" stroke-width="5" stroke-linecap="round" stroke-dasharray="${(163.4*charge.pc/100).toFixed(1)} 163.4" transform="rotate(-90 32 32)"/></svg><b>${charge.pc} %</b></div></div></div>`;
    if(!a&&(c==='avant'||vide()))return`<button type="button" class="st-dz ${c}" data-choix="${c}" data-depot="${c}">${svg(I.haut,26,1.6)}<b>${n}</b><span>${c==='avant'?'Glisse ou choisis':'Facultatif'}</span></button>`;
    return`<div class="st-v"><div class="st-im" data-depot="${c}"><canvas data-vign="${c}" aria-hidden="true"></canvas>${a?`<button type="button" class="st-rec" data-rec="${c}" aria-label="Recadrer l’image ${c==='avant'?'avant':'arrière'}">${svg(I.rec,15)}</button>`:''}</div><div class="st-vb"><b>${n}</b><button type="button" class="st-l" data-choix="${c}">${a?'Remplacer':'Ajouter'}</button></div>${a&&c==='arriere'?`<button type="button" class="st-l st-ret" data-retire>Revenir au fond prune</button>`:''}</div>`};
  const etapes=()=>{const e=charge.etape;const li=(t,n)=>`<li class="${e>n?'fait':e===n?'en':''}"><i>${e>n?svg(I.ok,12,2.6):''}</i>${t}</li>`;return`<ul class="st-et">${li('Image reçue',0)}${li('On vérifie la taille et la netteté…',1)}${li('On l’habille sur ton livre',2)}</ul><p class="st-p">Tu peux continuer à écrire ta quatrième pendant ce temps.</p>`};
  function alerte(){let h='';for(const c of['avant','arriere']){const a=actif(c),k=C['cad_'+c]||{};if(!a||charge)continue;const cd=cad(c),d=STC.dpi(a.w,a.h,C.fmt,cd),f=F(),p=STC.pixels(C.fmt),ech=150/Math.max(p[1],a.h),lig=Object.entries(STC.FORMATS).map(([x,o])=>`<tr class="${x===C.fmt?'on':''}"><td>${o.l}</td><td>${fmt(STC.pixels(x)[0])} × ${fmt(STC.pixels(x)[1])} px</td></tr>`).join('');const quoi=c==='avant'?'Ton image':'L’image de l’arrière';
      if(d<299&&cd.garde!==C.fmt)h+=`<section role="alert" class="st-al"><div class="st-at"><span class="st-ai">${svg(I.alerte,20)}</span><div><h3>${quoi} est un peu petite pour l’impression</h3><p>Elle fait ${fmt(a.w)} × ${fmt(a.h)} px, soit environ ${d} dpi en ${f.l}${(cd.z||1)>1.01?' avec ce cadrage':''}. Pour une impression nette, il faut 300 dpi.</p></div></div><div class="st-ta"><div aria-hidden="true" class="st-cmp" style="width:${Math.round(p[0]*ech)}px;height:${Math.round(p[1]*ech)}px"><i style="width:${Math.round(Math.min(a.w*ech,120))}px;height:${Math.round(a.h*ech)}px"></i></div><table><caption>Taille minimale conseillée</caption>${lig}<tr><td colspan="2">À 300 dpi, marge de coupe de 3 mm comprise</td></tr></table></div><p class="st-p">À l’écran elle reste jolie : c’est seulement sur papier qu’elle pourrait paraître floue.</p><div class="st-ab"><button type="button" class="st-b" data-choix="${c}">Choisir une autre image</button><button type="button" class="st-l" data-garde="${c}">La garder quand même</button></div></section>`;
      else if(cd.flou&&!cd.gardeFlou)h+=`<section role="alert" class="st-al st-mini"><span aria-hidden="true"></span><div><p><b>Pas assez nette</b> · On voit un léger flou dans l’image. Elle passera pour un essai, mais pour l’impression finale, essaie la version d’origine de ton fichier.</p><button type="button" class="st-l" data-gardeflou="${c}">La garder quand même</button></div></section>`}return h}
  function colG(){const v=vide();return bloc(`<div class="st-h">${h2('Tes images')}${!v&&!charge?coche:''}</div><div class="st-g2">${vign('avant')}${vign('arriere')}</div>${charge?etapes():`<p class="st-p">${v?'JPG ou PNG, 300 dpi conseillé. Pas d’image pour l’arrière ? On garde un joli fond prune.':'Glisse une nouvelle image sur une vignette pour la changer. JPG ou PNG, 300 dpi conseillé.'}</p>`}`)+alerte()+(v?'':bloc(h2('Titre sur la couverture')+`<div role="radiogroup" aria-label="Titre sur la couverture" class="st-ra">${[['image','Mon image contient déjà le titre'],['styled','Ajouter le titre et le nom d’autrice']].map(([k,l])=>`<button type="button" role="radio" aria-checked="${C.txt===k}" data-set="txt" data-v="${k}"><i></i>${l}</button>`).join('')}</div>${C.txt==='styled'?`<div role="radiogroup" aria-label="Style du titre" class="st-ts">${Object.entries(TS).map(([k,s])=>`<button type="button" role="radio" aria-checked="${C.ts===k}" data-set="ts" data-v="${k}" style="align-items:${s.al==='g'?'flex-start':'center'}"><span style="font:${s.st} ${s.w} ${s.v}px/1 '${s.f}',serif;letter-spacing:${s.ls}em;${s.c?'text-transform:uppercase':''}">Titre</span><small>${s.l}</small></button>`).join('')}</div><div class="st-li"><span>Position</span>${seg('pos',C.pos,[['haut','Haut'],['milieu','Milieu'],['bas','Bas']])}</div><div class="st-li"><span>Couleur</span>${seg('ton',C.ton,[['claire','Claire'],['sombre','Sombre']])}</div><p class="st-p">Le texte reste toujours dans la zone de sécurité.</p>`:''}`))+
    (v?bloc(`<div class="st-h">${h2('Tranche')}<em>Déjà prête</em></div><p class="st-d">Titre, autrice et épaisseur (<span id="st-ep"></span>) sont calculés pour toi.</p>`):bloc(`<div aria-hidden="true" class="st-mt"><canvas id="st-mini"></canvas></div><div class="st-tr"><div class="st-h">${h2('Tranche')}<em>Automatique</em></div><p class="st-d">Titre et autrice repris de ta fiche.</p><p class="st-e">Épaisseur <b id="st-ep"></b><br><span id="st-src"></span></p>${C.epOuvert?`<label for="st-mm">Épaisseur donnée par ton imprimeur</label><div class="st-mm"><input id="st-mm" type="text" inputmode="decimal" value="${esc(C.ep)}" aria-describedby="st-src"><span>mm</span></div><button type="button" class="st-l" data-epnon>Revenir au calcul</button>`:'<button type="button" class="st-l" data-epoui>Mon imprimeur m’a donné une autre épaisseur</button>'}</div>`,'st-cx'))}
  const compteur=()=>{const n=quatrieme().length,ok=n>=800&&n<=1500;return`<i style="background:${ok?'#7fae8e':'#d9a441'}"></i><span style="color:${ok?'#6e5a73':'#8a5a12'}">${fmt(n)} / idéal 800 à 1 500${ok?'':n<800?' · un peu court':' · un peu long'}</span>`};
  function colD(){const q=quatrieme(),i=STC.isbn(C.isbn),repris=!P.pitch.back&&!C.q4vide&&P.pitch.pitch,n=q.length;
    return bloc(`<div class="st-h st-sb"><div class="st-h">${h2('Quatrième de couverture')}<span id="st-q4ok">${n>=800&&n<=1500?coche:''}</span></div>${repris?'<small id="st-rep">Repris de ton pitch</small>':''}</div><label for="st-q4">${vide()&&repris?'Déjà rempli, tu peux y toucher quand tu veux':'Le texte au dos du livre, tu peux le retoucher librement'}</label><textarea id="st-q4" rows="9" aria-describedby="st-n" placeholder="Accroche, situation, enjeu… sans révéler la fin.">${esc(q)}</textarea>${vide()?'':`<div class="st-cp"><span id="st-n" aria-live="polite">${compteur()}</span>${P.pitch.pitch?'<button type="button" class="st-l" data-pitch>Reprendre le pitch</button>':''}</div><div class="st-ms"><b>Mise en page au dos</b><div role="radiogroup" aria-label="Mise en page de la quatrième">${Object.entries(BS).map(([k,s])=>`<button type="button" role="radio" aria-checked="${C.bs===k}" data-set="bs" data-v="${k}"><span style="align-items:${s.m[0]}"><em style="font:${s.tst} 400 10px '${s.tf}',serif;${s.tc?'text-transform:uppercase;letter-spacing:.1em':''}">Titre</em>${s.m.slice(1).map(w=>`<i style="width:${w}"></i>`).join('')}</span>${s.l}</button>`).join('')}</div><span class="st-p">Choisir un style montre le dos du livre.</span></div>`}`)+
    (vide()?bloc(`<div class="st-h st-sb">${h2('Le livre')}<span class="st-re">${F().l} · ${C.couv==='rigide'?'Rigide':'Souple'} · ${C.pap==='creme'?'Crème':'Blanc'}</span></div>`):bloc(`<div class="st-h">${h2('Le livre')}${coche}</div>${seg('fmt',C.fmt,Object.entries(STC.FORMATS).map(([k,f])=>[k,f.l]),'st-f')}<div><label class="st-ck"><input type="checkbox" id="st-gd" ${C.guides?'checked':''}>Afficher les zones de coupe</label>${C.guides?'<div class="st-lg"><span><i style="height:8px;background:rgba(214,69,106,.55)"></i>Marge de coupe : 3 mm rognés à l’impression</span><span><i style="border-top:2px dashed #d6456a"></i>Zone de sécurité : garde tes textes à l’intérieur</span></div>':''}</div><div class="st-is"><label for="st-isbn"><b>ISBN</b> (facultatif)</label><input id="st-isbn" type="text" inputmode="numeric" autocomplete="off" placeholder="978-…" value="${esc(C.isbn)}" aria-describedby="st-im"><span id="st-im" aria-live="polite" class="${i.etat}">${i.msg}</span></div><details ${C.plus?'open':''}><summary><b>Plus de réglages</b><span>${C.couv==='rigide'?'Rigide':'Souple'} · ${C.fin==='mate'?'Mate':'Brillante'} · ${C.pap==='creme'?'Crème':'Blanc'}</span></summary><div class="st-pl"><div class="st-li"><span>Couverture</span>${seg('couv',C.couv,[['souple','Souple'],['rigide','Rigide']])}</div><div class="st-li"><span>Finition</span>${seg('fin',C.fin,[['mate','Mate'],['brillante','Brillante']])}</div><div class="st-li"><span>Papier</span>${seg('pap',C.pap,[['creme','Crème'],['blanc','Blanc']])}</div><div class="st-li"><label for="st-epp">Épaisseur d’une page ${papT()}</label><span class="st-mm"><input id="st-epp" type="text" inputmode="decimal" value="${String(STC.nombre(C.epp[C.pap])||STC.PAGE[C.pap]).replace('.',',')}"><span>mm</span></span></div></div></details>`))}
  function boutonsVue(){$$('[data-vue]',box).forEach(b=>b.setAttribute('aria-pressed',b.dataset.vue===C.vue));$$('[data-amb]',box).forEach(b=>b.setAttribute('aria-pressed',b.dataset.amb===C.amb))}
  const vues=()=>Object.entries(VUES).filter(([k])=>k!=='libre').map(([k,v])=>`<button type="button" data-vue="${k}" aria-pressed="${C.vue===k}">${v[0]}</button>`).join('');
  function dessine(){box.className='studio'+(vitrine?' vitrine':'')+(vide()?' vide':'')+' a-'+C.amb;
    box.innerHTML=`<header class="st-top"><button type="button" class="st-back" data-x>${svg(I.ret)}${esc(P.title||'Mon roman')}</button><h1>Studio couverture</h1>${vide()?'':`<span class="st-sv" role="status">${svg(I.ok,13,2)}<span id="st-sv">Enregistré</span></span>`}<div class="st-gr"></div><button type="button" class="st-b" data-export ${vide()?'disabled':''}>${svg(I.tel)}Exporter</button></header>
    <main class="st-m"><aside class="st-g" id="st-g"></aside><section class="st-s" id="st-scene"><canvas id="st-decor" aria-hidden="true"></canvas><div id="st-livre" role="img" tabindex="0" aria-label="Aperçu du livre en 3D. Fais glisser, ou utilise les flèches du clavier, pour le tourner."><canvas id="st-3d"></canvas></div><p id="st-att" class="st-att">Le livre arrive…</p>
      <div class="st-h1"><span class="st-pi">${svg(I.tour,15)}Fais glisser pour tourner le livre</span><button type="button" class="st-pi st-vt" data-vitrine>${svg(I.plein,15)}Mode vitrine</button><div class="st-gr"></div><div role="group" aria-label="Ambiance" class="st-am">${Object.entries(AMB).map(([k,a])=>`<button type="button" data-amb="${k}" aria-pressed="${C.amb===k}"><i style="background:${a[1]}"></i>${a[0]}</button>`).join('')}</div></div>
      <div class="st-vu"><div role="group" aria-label="Vues rapides">${vues()}<button type="button" data-raz aria-label="Revenir à la vue de trois quarts">${svg(I.raz,17)}</button></div></div>
      <div class="st-in"><h2>Ton livre n’attend plus que sa couverture</h2><p>Dépose ton image n’importe où ici. On l’habille, on calcule la tranche, et tu le vois en vrai.</p><button type="button" class="st-b" data-choix="avant">${svg(I.img)}Choisir une image</button><button type="button" class="st-l" data-conseils>Pas encore de couverture ? Voir des conseils</button></div>
      <div class="st-vh"><button type="button" data-quitte>${svg(I.quit,15)}Quitter la vitrine<span>· Échap</span></button><button type="button" class="st-b" data-photo>${svg(I.photo,17)}Prendre la photo</button></div>
      <div class="st-vbas"><div><div role="group" aria-label="Vues rapides">${vues()}</div><span aria-hidden="true"></span><div role="group" aria-label="Ambiance">${Object.entries(AMB).map(([k,a])=>`<button type="button" class="r" data-amb="${k}" aria-pressed="${C.amb===k}" aria-label="${a[0]}" style="background:${a[1]}"></button>`).join('')}</div></div><small>Les commandes disparaissent sur la photo</small></div>
      <div class="st-dr" id="st-dr" aria-hidden="true"><p>Lâche ton image ici</p><div><div data-zone="arriere">${svg(I.feuille,26,1.6)}<b>Arrière</b></div><div data-zone="avant">${svg(I.couv,26,1.6)}<b>Avant</b><span>Elle ira sur la couverture</span></div></div><small>JPG ou PNG · on vérifie la qualité tout de suite</small></div></section><aside class="st-dd" id="st-d"></aside></main>`;
    gauche();droite();tourne();depot()}
  function gauche(){const y=document.activeElement?.id;$('#st-g',box).innerHTML=colG();majEp();$$('[data-vign]',box).forEach(c=>{const f=F(),k=3;c.width=f.w*k;c.height=f.h*k;const x=c.getContext('2d');x.translate(-3*k,-3*k);face(x,k,c.dataset.vign)});$$('.st-im,.st-dz',box).forEach(e=>e.style.aspectRatio=F().w+' / '+F().h);if(y==='st-mm')$('#st-mm',box)?.focus()}
  function droite(){$('#st-d',box).innerHTML=colD();const d=$('details',box);if(d)d.ontoggle=e=>{C.plus=e.target.open}}
  function majEp(){if(!box||!$('#st-ep',box))return;const m=ep(),d=donnee();$('#st-ep',box).textContent=C.pages==null&&!d?'calcul en cours…':STC.virgule(m)+' mm';if(!$('#st-src',box))return;$('#st-src',box).textContent=d?'Donnée par ton imprimeur · gabarit et livre suivent':C.epOuvert&&C.ep?'Entre une épaisseur entre 0,1 et 80 mm. En attendant, on garde le calcul.':C.pages==null?'On met ton manuscrit en page':'Calculée : '+plural(C.pages,'page')+' · papier '+papT();
    const c=$('#st-mini',box),f=F(),k=3,T=Math.max(1,m);c.width=Math.max(6,T*k);c.height=f.h*k;const x=c.getContext('2d');dosLivre(x,k,f.h);trancheTexte(x,k);c.style.width=clamp(Math.round(m*1.2),8,48)+'px'}
  /* tout ce qui dépend de l'épaisseur suit : livre, mini-tranche, gabarit (calculé à l'export) */
  function refait(){monte();taille();majEp()}

  async function regle(k,v){C[k]=v;note();
    if(k==='txt'||k==='ts'||k==='pos'||k==='ton'){if(k==='ts')C.txt='styled';await polices();gauche();textures(['avant']);if(C.vue==='dos'||C.vue==='tranche')vue('libre')}
    else if(k==='bs'){await polices();droite();textures(['arriere']);vue('dos')}
    else if(k==='fmt'){droite();gauche();refait();compte()}
    else{droite();refait();gauche()}
    $(`[data-set="${k}"][data-v="${v}"]`,box)?.focus({preventScroll:true})}
  const polices=()=>Promise.all([...new Set(Object.values(TS).flatMap(s=>[`${s.st} ${s.w} 20px "${s.f}"`,`${s.ast} ${s.aw||400} 20px "${s.af}"`]).concat('600 20px Literata','italic 400 20px Literata','400 20px Literata','400 20px "DM Sans"','500 20px "DM Sans"','600 20px "DM Sans"'))].map(f=>document.fonts.load(f,'Aé1').catch(()=>{})));

  /* ---------- images : choix, dépôt, contrôle ---------- */
  async function importe(file,cote){if(!file)return;if(!/^image\/(?:jpeg|png)$/.test(file.type))return toast('Choisis une image JPG ou PNG.');if(charge)return;
    const av=k=>{Object.assign(charge,k);if(box)gauche()};charge={cote,pc:12,etape:0};gauche();const t0=performance.now();
    try{await pause();const{a,im}=await ajoute(file);av({pc:55,etape:1});await pause();const flou=floue(im);av({pc:82,etape:2});await pause();
      P.meta[cote==='avant'?'cover':'coverBack']=a.id;C['cad_'+cote]={id:a.id,z:1,x:.5,y:.5,flou};IM[cote]={id:a.id,i:im,w:a.w,h:a.h};const r=360-(performance.now()-t0);if(r>0)await new Promise(q=>setTimeout(q,r));
      const nue=box.classList.contains('vide');charge=null;note();if(nue){dessine();attache3d()}else{gauche();textures([cote]);if(V)monte()}vue(cote==='avant'?'libre':'dos');toast(cote==='avant'?'Couverture ajoutée.':'Image de l’arrière ajoutée.')}
    catch(e){console.warn('couverture',e);charge=null;if(box)gauche();toast('Cette image n’a pas pu être lue. Essaie de l’enregistrer en JPG ou en PNG.')}}
  const choisit=async c=>importe(await pickFile('image/jpeg,image/png'),c);
  function depot(){const z=$('#st-dr',box),s=$('#st-scene',box);let n=0;const im=e=>[...(e.dataTransfer?.types||[])].includes('Files'),fin=()=>{n=0;z.classList.remove('on');$$('.survol',box).forEach(x=>x.classList.remove('survol'))};
    box.ondragenter=e=>{if(!im(e))return;e.preventDefault();n++;if(s.contains(e.target))z.classList.add('on')};box.ondragleave=e=>{if(!im(e))return;if(--n<=0)fin();else if(!s.contains(e.target)&&e.target.closest('.st-m')===null)z.classList.remove('on')};
    box.ondragover=e=>{if(!im(e))return;e.preventDefault();e.dataTransfer.dropEffect='copy';const d=e.target.closest('[data-depot]'),zo=e.target.closest('[data-zone]')||(s.contains(e.target)?$('[data-zone=avant]',z):null);z.classList.toggle('on',s.contains(e.target));$$('.survol',box).forEach(x=>x.classList.remove('survol'));(d||zo)?.classList.add('survol')};
    box.ondrop=e=>{if(!im(e))return;e.preventDefault();const d=e.target.closest('[data-depot]'),zo=e.target.closest('[data-zone]'),dedans=s.contains(e.target);fin();const f=e.dataTransfer.files[0];if(d||dedans)importe(f,d?d.dataset.depot:zo?zo.dataset.zone:'avant')}}

  /* ---------- fenêtres du Studio ---------- */
  function fenetre(h,cls,onClose){ferme2();const avant=document.activeElement;dlg=document.createElement('div');dlg.className='st-dlg';dlg.innerHTML=`<div role="dialog" aria-modal="true" aria-labelledby="st-dt" class="${cls}">${h}</div>`;box.appendChild(dlg);dlg._fin=()=>{onClose&&onClose();avant&&avant.isConnected&&avant.focus()};dlg.onmousedown=e=>{if(e.target===dlg)ferme2()};$$('[data-f]',dlg).forEach(b=>b.onclick=ferme2);($('[autofocus]',dlg)||$('button',dlg))?.focus();return dlg}
  function ferme2(){if(!dlg)return;const d=dlg;dlg=null;d.remove();d._fin()}
  const croix='<button type="button" class="st-x" data-f aria-label="Fermer">'+svg(I.x,16,2)+'</button>';
  const conseils=()=>fenetre(`<div class="st-dh"><h1 id="st-dt">Pas encore de couverture ?</h1><div class="st-gr"></div>${croix}</div><ul class="st-co"><li><b>Illustratrice ou illustrateur.</b> Demande un fichier JPG ou PNG à 300 dpi, d’au moins ${fmt(STC.pixels(C.fmt)[0])} × ${fmt(STC.pixels(C.fmt)[1])} px pour le format ${F().l}.</li><li><b>Photo ou dessin à toi.</b> Une image simple, avec un seul sujet et de la place pour le titre, marche mieux qu’une image chargée.</li><li><b>Banque d’images.</b> Vérifie que la licence autorise la vente d’un livre.</li><li><b>Titre.</b> Si ton image n’a pas de texte, le Studio ajoute le titre et ton nom, dans quatre styles.</li></ul><div class="st-df"><button type="button" class="st-b" data-f>J’ai compris</button></div>`,'st-d1');

  function recadre(cote){const a=actif(cote),im=IM[cote];if(!a||!im)return;const f=F(),c={z:1,x:.5,y:.5,...cad(cote)};const fr={w:374,h:374*(f.h+6)/(f.w+6)};if(fr.h>540){fr.w*=540/fr.h;fr.h=540}const px=fr.w/(f.w+6);
    const d=fenetre(`<div class="st-dh"><h1 id="st-dt">Recadrer la couverture ${cote==='avant'?'avant':'arrière'}</h1><span class="st-tg">${f.l} · ${f.t}</span><div class="st-gr"></div>${croix}</div><div class="st-cr"><div class="st-cz" id="cz" tabindex="0" role="img" aria-label="Zone de recadrage : fais glisser l’image pour la déplacer"><img alt="" draggable="false"><div aria-hidden="true" class="st-cf" style="width:${fr.w}px;height:${fr.h}px"><i style="inset:${3*px}px"></i><i class="s" style="inset:${8*px}px"></i></div></div><div class="st-cd"><div><label for="cr-z">Zoom <span id="cr-zt"></span></label><div class="st-zo"><button type="button" data-z="-10" aria-label="Dézoomer">−</button><input id="cr-z" type="range" min="100" max="250" step="1"><button type="button" data-z="10" aria-label="Zoomer">+</button></div><p>Fais glisser l’image pour la placer dans le cadre.</p></div><div class="st-cb"><button type="button" data-ce>Recentrer</button><button type="button" data-re>Remplir le cadre</button></div><div class="st-ql"><i></i><span>Qualité d’impression à ce zoom : <b></b> <span></span></span></div><ul><li><i style="border-top:2px solid #2e1a36"></i>Bord de l’image imprimée</li><li><i style="border-top:1.5px dashed #2e1a36"></i>Trait de coupe : les 3 mm autour sont rognés</li><li><i style="border-top:2px dashed #d6456a"></i>Zone de sécurité : garde ton titre et ton nom dedans</li></ul><div class="st-gr"></div><div class="st-df"><button type="button" class="st-a" data-f>Annuler</button><button type="button" class="st-b" data-ok>Valider le cadrage</button></div></div></div>`,'st-d2');
    const z=$('#cz',d),i=$('img',z);i.src=a.data;const aff=()=>{const r=STC.cadre(im.w,im.h,C.fmt,c);c.x=r.x;c.y=r.y;const k=fr.w/r.sw;i.style.width=im.w*k+'px';i.style.height=im.h*k+'px';i.style.left=`calc(50% - ${fr.w/2+r.sx*k}px)`;i.style.top=`calc(50% - ${fr.h/2+r.sy*k}px)`;const q=STC.dpi(im.w,im.h,C.fmt,c),[t,col]=STC.qualite(q);$('#cr-zt',d).textContent=Math.round(c.z*100)+' %';$('#cr-z',d).value=Math.round(c.z*100);$('.st-ql i',d).style.background=col;$('.st-ql b',d).textContent=t;$('.st-ql span span',d).textContent='('+q+' dpi)'};
    const zoom=v=>{c.z=clamp(v,1,2.5);aff()};$('#cr-z',d).oninput=e=>zoom(e.target.value/100);$$('[data-z]',d).forEach(b=>b.onclick=()=>zoom(c.z+b.dataset.z/100));$('[data-ce]',d).onclick=()=>{c.x=c.y=.5;aff()};$('[data-re]',d).onclick=()=>{c.x=c.y=.5;zoom(1)};
    const bouge=(dx,dy)=>{const r=STC.cadre(im.w,im.h,C.fmt,c),k=fr.w/r.sw;c.x-=dx/k/im.w;c.y-=dy/k/im.h;aff()};let p=null;z.onpointerdown=e=>{p=[e.clientX,e.clientY];try{z.setPointerCapture(e.pointerId)}catch(_){}z.classList.add('tient')};z.onpointermove=e=>{if(!p)return;bouge(e.clientX-p[0],e.clientY-p[1]);p=[e.clientX,e.clientY]};z.onpointerup=z.onpointercancel=()=>{p=null;z.classList.remove('tient')};z.onwheel=e=>{e.preventDefault();zoom(c.z*(e.deltaY<0?1.05:1/1.05))};z.onkeydown=e=>{const k={ArrowLeft:[-6,0],ArrowRight:[6,0],ArrowUp:[0,-6],ArrowDown:[0,6]}[e.key];if(k){e.preventDefault();bouge(...k)}};
    $('[data-ok]',d).onclick=()=>{C['cad_'+cote]={...cad(cote),id:a.id,z:STC.arrondi(c.z,3),x:STC.arrondi(c.x,4),y:STC.arrondi(c.y,4)};note();ferme2();gauche();textures([cote])};aff()}

  let choixExp='pdf';
  function exporte(){const f=F(),L={png:['Image pour partager','Une belle photo de ton livre, pour tes réseaux, ton site ou ta newsletter.',['PNG haute définition, 3000 px','La vue et l’ambiance que tu as choisies','Prête à publier'],I.img,'Exporter l’image',`Vue : ${VUES[C.vue][0].toLowerCase()} · Ambiance : ${AMB[C.amb][0].toLowerCase()}`],pdf:['Gabarit pour l’imprimeur','La couverture complète à plat, comme l’imprimeur l’attend.',['Arrière, tranche et avant sur une seule page','Marge de coupe de 3 mm et traits de coupe','Cotes de chaque partie, en PDF'],I.plat,'Créer le gabarit',`Calculé pour : ${f.l} ${f.t} · tranche ${STC.virgule(ep())} mm · papier ${papT()}`]};
    const d=fenetre(`<div class="st-dh"><h1 id="st-dt">Exporter ta couverture</h1><div class="st-gr"></div>${croix}</div><div role="radiogroup" aria-label="Type d’export" class="st-ex">${Object.entries(L).map(([k,l])=>`<button type="button" role="radio" data-e="${k}"><i></i><span class="ic ${k}">${svg(l[3],22,1.7)}</span><b>${l[0]}</b><span>${l[1]}</span><ul>${l[2].map(x=>`<li>${svg(I.ok,13,2.4)}${x}</li>`).join('')}</ul></button>`).join('')}</div><div class="st-df st-ft"><span id="ex-r"></span><div class="st-gr"></div><button type="button" class="st-a" data-f>Annuler</button><button type="button" class="st-b" id="ex-go" autofocus></button></div>`,'st-d3');
    const maj=()=>{$$('[data-e]',d).forEach(b=>b.setAttribute('aria-checked',b.dataset.e===choixExp));$('#ex-r',d).textContent=L[choixExp][5];$('#ex-go',d).textContent=L[choixExp][4]};$$('[data-e]',d).forEach(b=>b.onclick=()=>{choixExp=b.dataset.e;maj()});maj();
    $('#ex-go',d).onclick=async()=>{if(choixExp==='pdf')return gabarit();ferme2();await prendsPhoto()}}
  async function prendsPhoto(){toast('On prépare ta photo…',null,null,1500);await pause();try{const b=await photo();STUDIO._photo=b;download(nomFichier('couverture.png'),b);toast('Photo enregistrée dans tes téléchargements.')}catch(e){console.warn('photo',e);toast('La photo n’a pas pu être faite : '+(e.message||e))}}
  async function gabarit(){let arret=false;const av=actif('avant');const T=()=>STC.virgule(ep());
    const d=fenetre(`<div aria-hidden="true" class="st-pg"><i style="background:${PRUNE2}"></i><i style="width:${clamp(ep()*.7,4,30)}px;background:${PRUNE}"></i><canvas width="216" height="312"></canvas></div><div class="st-pt"><h1 id="st-dt">On assemble ton gabarit…</h1><p>Ça prend quelques secondes.</p></div><div role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-label="Progression de l’export" class="st-pb"><i></i></div><ul class="st-et st-e2"></ul><button type="button" class="st-a" data-f>Annuler</button>`,'st-d4',()=>{arret=true});
    const f=F(),k=312/f.h,x=$('canvas',d).getContext('2d');x.canvas.width=f.w*k;x.translate(-3*k,-3*k);face(x,k,'avant');
    const L=['Arrière et avant placés','Tranche de '+T()+' mm ajoutée','Traits de coupe et cotes…','PDF prêt à télécharger'],avance=n=>{if(arret)throw new Error('annulé');const b=$('.st-pb',d);$('i',b).style.width=[12,48,72,90,100][n]+'%';b.setAttribute('aria-valuenow',[12,48,72,90,100][n]);$('.st-e2',d).innerHTML=L.map((t,i)=>`<li class="${n>i?'fait':n===i?'en':''}"><i>${n>i?svg(I.ok,12,2.6):''}</i>${t}</li>`).join('')};
    try{await polices();const r=await fabrique(avance);if(arret)return;STUDIO._pdf=r.bytes;await new Promise(q=>setTimeout(q,250));ferme2();apercu(r)}catch(e){if(!arret){console.warn('gabarit',e);ferme2();toast('Le gabarit n’a pas pu être créé : '+(e.message||e))}}}
  function apercu({bytes,G}){const f=F(),i=STC.isbn(C.isbn),W=G.avecCoupe[0],H=G.avecCoupe[1],k=Math.min(921/W,633/H),x=mm=>(mm*k).toFixed(1)+'px',c=toile(W*k*2,H*k*2),q=c.getContext('2d'),K2=k*2;
    q.save();q.beginPath();q.rect(0,0,(3+G.W)*K2,H*K2);q.clip();face(q,K2,'arriere');q.restore();q.save();q.translate((3+G.W)*K2,0);q.save();q.beginPath();q.rect(0,0,G.T*K2,H*K2);q.clip();dosLivre(q,K2,H);q.fillRect(0,0,G.T*K2,H*K2);q.translate(0,3*K2);trancheTexte(q,K2);q.restore();q.restore();q.save();q.beginPath();q.rect((3+G.W+G.T)*K2,0,(G.W+3)*K2,H*K2);q.clip();q.translate((G.W+G.T)*K2,0);face(q,K2,'avant');q.restore();
    const a=3,b=3+G.W,c2=b+G.T,d2=c2+G.W,l=W*k,h=H*k,li=(s)=>`<u style="${s}"></u>`,V1=[a,b,c2,d2];
    const marques=V1.map(m=>li(`left:${x(m)};top:-30px;height:22px;border-left:1px ${m===b||m===c2?'dashed':'solid'} #2e1a36`)+li(`left:${x(m)};top:${h+8}px;height:22px;border-left:1px ${m===b||m===c2?'dashed':'solid'} #2e1a36`)+li(`left:${x(m)};top:-50px;height:9px;border-left:1px solid #8a7790`)).join('')+[3,3+G.H].map(m=>li(`left:-30px;top:${x(m)};width:22px;border-top:1px solid #2e1a36`)+li(`left:${l+8}px;top:${x(m)};width:22px;border-top:1px solid #2e1a36`)+li(`left:-50px;top:${x(m)};width:9px;border-top:1px solid #8a7790`)).join('')+li(`left:${x(a)};top:-46px;width:${x(d2-a)};border-top:1px solid #8a7790`)+li(`left:-46px;top:${x(3)};height:${x(G.H)};border-left:1px solid #8a7790`);
    const cote=(m,w,t,cls='')=>`<b class="${cls}" style="left:${(m+w/2)*k}px;top:-70px">${t}</b>`,nom=(m,w,t,cls='')=>`<span class="${cls}" style="left:${(m+w/2)*k}px;top:${h+39}px">${t}</span>`;
    const p=document.createElement('div');p.className='st-ap';p.innerHTML=`<header class="st-top"><button type="button" class="st-back" data-r>${svg(I.ret)}Retour au studio</button><h1>Aperçu du gabarit</h1><div class="st-gr"></div><button type="button" class="st-b" data-t>${svg(I.tel)}Télécharger le PDF</button></header><div class="st-am2"><div class="st-fe"><div role="img" aria-label="Gabarit à plat : arrière, tranche et avant, avec fonds perdus, traits de coupe et cotes" class="st-pl2" style="width:${l}px;height:${h}px"><div class="st-ha h" style="height:${x(3)}"></div><div class="st-ha b" style="height:${x(3)}"></div><div class="st-ha g" style="width:${x(3)}"></div><div class="st-ha d" style="width:${x(3)}"></div><u class="t" style="left:${x(3)};top:${x(3)};width:${x(d2-a)};height:${x(G.H)}"></u><u class="p" style="left:${x(b)};top:${x(3)};height:${x(G.H)}"></u><u class="p" style="left:${x(c2)};top:${x(3)};height:${x(G.H)}"></u><u class="s" style="left:${x(8)};top:${x(8)};width:${x(G.W-10)};height:${x(G.H-10)}"></u><u class="s" style="left:${x(c2+5)};top:${x(8)};width:${x(G.W-10)};height:${x(G.H-10)}"></u>${marques}${cote(a,G.W,G.W+' mm')}${cote(b,G.T,STC.virgule(G.T)+' mm','r')}${cote(c2,G.W,G.W+' mm')}<b class="v" style="left:-66px;top:${h/2}px">${G.H} mm</b>${nom(a,G.W,'Arrière · quatrième de couverture')}${nom(b,G.T,'Tranche','r')}${nom(c2,G.W,'Avant · première de couverture')}<span class="f" style="left:${l/2}px;top:${h+65}px">À plat : ${STC.court(G.plat[0])} × ${G.H} mm · avec les 3 mm de fonds perdus : ${STC.court(G.avecCoupe[0])} × ${G.avecCoupe[1]} mm</span></div></div>
      <aside><section><h2>Légende</h2><div><i class="l1"></i>Fonds perdus, 3 mm rognés</div><div><i class="l2"></i>Traits de coupe</div><div><i class="l3"></i>Zone de sécurité, 5 mm</div><div><i class="l4"><u></u></i>Plis de la tranche</div></section><section><h2>Pour l’imprimeur</h2><span>${f.l} · ${f.t}</span><span>Tranche ${STC.virgule(G.T)} mm (${donnee()?'donnée par ton imprimeur':'calculée : '+plural(C.pages||0,'page')+' '+papT()})</span><span>Quatrième : mise en page ${BS[C.bs].l}</span><span>${i.ok?'ISBN '+i.ok+' : code-barres au dos':'Sans ISBN : place du code-barres laissée libre'}</span><span>Couverture ${C.couv} · finition ${C.fin}</span><span class="p">Fichier PDF, une seule page de ${STC.court(G.page[0])} × ${STC.court(G.page[1])} mm, traits de coupe compris. Les repères de cet aperçu ne sont pas imprimés sur la couverture.</span><span class="p">Les couleurs du PDF sont en RVB. Vérifie les exigences de ton imprimeur : certains demandent du CMJN ou du PDF/X.</span><span class="p">Si tu saisis l’épaisseur donnée par ton imprimeur, la tranche et toutes les cotes suivent cette valeur.</span></section></aside></div>`;
    c.className='st-plat';$('.st-pl2',p).prepend(c);box.appendChild(p);$('[data-r]',p).onclick=()=>p.remove();$('[data-t]',p).onclick=()=>{download(nomFichier('gabarit couverture.pdf'),new Blob([bytes],{type:'application/pdf'}));toast('Gabarit téléchargé.')};$('[data-t]',p).focus()}

  /* ---------- mode vitrine ---------- */
  function modeVitrine(v){vitrine=v;box.classList.toggle('vitrine',v);if(v){box.requestFullscreen?.().catch(()=>{});$('[data-quitte]',box).focus()}else{if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});$('[data-vitrine]',box).focus()}taille()}
  const ecran=()=>{if(vitrine&&!document.fullscreenElement&&ecran.vu){ecran.vu=false;modeVitrine(false)}else if(document.fullscreenElement)ecran.vu=true};

  /* ---------- événements ---------- */
  function clic(e){const t=s=>e.target.closest(s);let b;if(dlg&&dlg.contains(e.target)||t('.st-ap'))return;
    if(b=t('[data-set]'))return regle(b.dataset.set,b.dataset.v);if(b=t('[data-vue]'))return vue(b.dataset.vue);if(t('[data-raz]'))return vue('libre');if(b=t('[data-amb]')){C.amb=b.dataset.amb;touch();box.className=box.className.replace(/a-\w+/,'a-'+C.amb);boutonsVue();return rend()}
    if(b=t('[data-choix]'))return choisit(b.dataset.choix);if(b=t('[data-rec]'))return recadre(b.dataset.rec);if(t('[data-x]')){const moi=box;return ROUTE.retour(ferme,()=>box===moi)}   /* « moi » : ce Studio-ci, pas un autre rouvert entre-temps */
    if(t('[data-export]'))return exporte();if(t('[data-vitrine]'))return modeVitrine(true);if(t('[data-quitte]'))return modeVitrine(false);if(t('[data-photo]'))return prendsPhoto();if(t('[data-conseils]'))return conseils();
    if(b=t('[data-garde]')){const c=b.dataset.garde;C['cad_'+c]={...cad(c),id:actif(c).id,garde:C.fmt};touch();return gauche()}if(b=t('[data-gardeflou]')){const c=b.dataset.gardeflou;C['cad_'+c]={...cad(c),gardeFlou:true};touch();return gauche()}
    if(t('[data-retire]')){delete P.meta.coverBack;delete C.cad_arriere;IM.arriere=null;note();gauche();return textures(['arriere'])}
    if(t('[data-epoui]')){C.epOuvert=true;C.ep=STC.virgule(calcul());touch();gauche();const i=$('#st-mm',box);i.focus();i.select();return}if(t('[data-epnon]')){C.epOuvert=false;C.ep='';note();gauche();return refait()}
    if(t('[data-pitch]')){const av=[P.pitch.back,C.q4vide];P.pitch.back=P.pitch.pitch;C.q4vide=false;note();droite();textures(['arriere']);toast('Le pitch a remplacé le texte.','Annuler',()=>{P.pitch.back=av[0];C.q4vide=av[1];note();if(box){droite();textures(['arriere'])}},6000)}}
  let qT=null;function saisie(e){const t=e.target;if(t.id==='st-q4'){P.pitch.back=t.value;C.q4vide=!t.value;note();if($('#st-n',box))$('#st-n',box).innerHTML=compteur();const n=t.value.length;$('#st-q4ok',box).innerHTML=n>=800&&n<=1500?coche:'';$('#st-rep',box)?.remove();clearTimeout(qT);qT=setTimeout(()=>textures(['arriere']),180)}
    if(t.id==='st-isbn'){C.isbn=t.value;const i=STC.isbn(t.value),m=$('#st-im',box);m.textContent=i.msg;m.className=i.etat;note();clearTimeout(qT);qT=setTimeout(()=>textures(['arriere']),180)}
    if(t.id==='st-mm'){C.ep=t.value;note();majEp();clearTimeout(qT);qT=setTimeout(refait,180)}
    if(t.id==='st-epp'){const v=STC.nombre(t.value);if(v>=.02&&v<=.3)C.epp[C.pap]=v;else delete C.epp[C.pap];note();majEp();clearTimeout(qT);qT=setTimeout(refait,180)}
    if(t.id==='st-gd'){C.guides=t.checked;touch();droite();textures();$('#st-gd',box).focus()}}
  function touche(e){if(!box||$('.ov'))return;if(e.key==='Escape'){const a=$('.st-ap',box);e.preventDefault();e.stopPropagation();if(dlg)ferme2();else if(a)a.remove();else if(vitrine)modeVitrine(false);return}
    if(e.key==='Tab'&&(dlg||$('.st-ap',box))){const l=$$('button:not([disabled]),input,[tabindex="0"]',dlg||$('.st-ap',box)),i=l.indexOf(document.activeElement);if(e.shiftKey&&i<=0||!e.shiftKey&&i===l.length-1||i<0){e.preventDefault();l[e.shiftKey?l.length-1:0]?.focus()}}
    if((e.ctrlKey||e.metaKey)&&/^[kh]$/i.test(e.key)||e.ctrlKey&&e.shiftKey)e.stopPropagation()}

  function attache3d(){if(!T3)return;if(V){cancelAnimationFrame(V.anim);cancelAnimationFrame(V.demande);Object.values(V.tex).forEach(t=>t.dispose());V.r.dispose();V=null}
    if(!scene3d()){$('#st-att',box).textContent='La 3D n’est pas disponible sur cet appareil. Le gabarit pour l’imprimeur fonctionne quand même.';return}taille();monte();$('#st-att',box).remove();attache3d.ro?.disconnect();attache3d.ro=new ResizeObserver(()=>taille());attache3d.ro.observe($('#st-scene',box))}
  async function ouvre(){if(box)return;const t0=performance.now();flushEd();livre=P;donnees();vitrine=false;charge=null;pageUn=null;compte.cle='';
    box=document.createElement('div');box.setAttribute('role','region');box.setAttribute('aria-label','Studio couverture');document.body.appendChild(box);document.body.classList.add('st-on');const im=imagesChargees();dessine();ROUTE.maj();
    box.addEventListener('click',clic);box.addEventListener('input',saisie);box.addEventListener('focusout',e=>{if(e.target.id==='st-epp')droite()});document.addEventListener('keydown',touche,true);document.addEventListener('fullscreenchange',ecran);
    obs=new MutationObserver(()=>{const s=$('#st-sv',box),q=$('#savestate span');if(s&&q)s.textContent=/Enregistrement/.test(q.textContent)?'Enregistrement…':'Enregistré'});const ss=$('#savestate');ss&&obs.observe(ss,{subtree:true,childList:true,characterData:true});
    try{await Promise.all([charge3d(),im,polices()])}catch(e){console.warn('3D',e);await im;if(box)$('#st-att',box).textContent='La 3D n’a pas pu être chargée. Vérifie la connexion : elle n’est nécessaire que la première fois.'}
    if(!box)return;gauche();if(T3)attache3d();STUDIO.duree=Math.round(performance.now()-t0);setTimeout(()=>compte().catch(e=>console.warn('pages',e)),60)}
  async function ferme(){if(!box)return;ferme2();if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});if(rendTimer||!P.meta.couvRendu&&!vide())await rendu().catch(()=>{});compte.n=(compte.n||0)+1;document.removeEventListener('keydown',touche,true);document.removeEventListener('fullscreenchange',ecran);obs&&obs.disconnect();attache3d.ro?.disconnect();
    if(V){cancelAnimationFrame(V.anim);cancelAnimationFrame(V.demande);Object.values(V.tex).forEach(t=>t.dispose());V.r.dispose();V.r.forceContextLoss();V=null}box.remove();box=null;vitrine=false;$('#st-banc')?.remove();document.body.classList.remove('st-on');IM={avant:null,arriere:null};go(VIEW)}
  return{ouvre,ferme,ouvert,_:{get C(){return C},get V(){return V},get pageUn(){return pageUn},ep,compte,vue,fabrique,photo,textesAvant,textesArriere,textesTranche,importe,rendu,larg,cadreCode}}})();
