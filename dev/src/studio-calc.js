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
