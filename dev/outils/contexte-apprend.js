// Apprend le modèle de contexte (data/contexte-2.bin) sur des textes libres.
//   node --max-old-space-size=8000 contexte-apprend.js ws.txt wp.txt [--mo 100] [--poids 2000000] [--budget 1]
// --mo : limite par fichier ; --poids : nombre de poids gardés ; --budget : pour un premier réglage, refait ensuite par contexte-seuils.js.
// Le texte (un paragraphe par ligne) est supposé juste : la forme lue est la bonne réponse. Une ligne sur 30 n'est jamais apprise,
// elle sert à régler les seuils. Les romans des tests doivent avoir été retirés des textes avant.
const fs=require('fs'),path=require('path'),vm=require('vm');
const opt=(n,d)=>{const i=process.argv.indexOf('--'+n);return i>0?+process.argv[i+1]:d};
const F=process.argv.slice(2).filter((x,i,l)=>!x.startsWith('--')&&!(l[i-1]||'').startsWith('--')),MO=opt('mo',1e6),GARDE=opt('poids',2e6),BUDGET=opt('budget',1);
const RACINE=path.join(__dirname,'../..');
/* orthographe d'avant 1835 : écartée */
const VIEUX=/&|(?<!\p{L})(?:très-|long-tems|tems|enfans|sentimens|momens|parens|foible|connoi|(?:av|ét|fais|pouv|dev|voul|ser|aur|all|sav|ven|ten|dis|sembl|parl)oi(?:t|ent|s)(?!\p{L}))/u;
/* lignes des fichiers, en alternance */
function*lignes(){const B=1<<22,o=F.map(f=>({d:fs.openSync(f),p:0,r:Buffer.alloc(0)}));let vifs=o.length;
  while(vifs)for(const x of o){if(x.fini)continue;const b=Buffer.alloc(B),n=fs.readSync(x.d,b,0,B,x.p);x.p+=n;if(!n||x.p>MO*1e6){x.fini=true;vifs--;if(!n)continue}
    const c=Buffer.concat([x.r,b.subarray(0,n)]),k=c.lastIndexOf(10)+1;x.r=Buffer.from(c.subarray(k));for(const l of c.toString('utf8',0,k).split('\n'))if(l.length>30&&l.length<6000&&!VIEUX.test(l))yield l}}
const temoin=l=>{let h=7;for(let i=0;i<l.length;i+=3)h=Math.imul(h^l.charCodeAt(i),16777619);return(h>>>3)%30===0};
(async()=>{
  const{Worker}=require('../tests/correction/moteur.js'),w=new Worker('gl-worker.js');await new Promise(r=>{w.onmessage=r;w.postMessage({id:1,m:'ping'})});
  const MOR=x=>w.ctx.__gl.morph([x])[0];const creeContexte=vm.runInThisContext('('+fs.readFileSync(path.join(__dirname,'../src/contexte.js'),'utf8').replace(/^\/\*[\s\S]*?\*\/\s*/,'')+')');
  const C=creeContexte({MOR}),N=1<<C.BITS,X=C.X,NF=C.FAMILLES.length,t0=Date.now(),sec=()=>((Date.now()-t0)/1000).toFixed(0)+' s';
  /* régression logistique (FTRL) : beaucoup de poids restent exactement à zéro */
  const z=new Float32Array(N),g2=new Float32Array(N),A=.08,L1=1.5,L2=2,vu=new Float64Array(NF);const poids=k=>{const s=z[k];return s>L1?-(s-L1)/((1+Math.sqrt(g2[k]))/A+L2):s<-L1?-(s+L1)/((1+Math.sqrt(g2[k]))/A+L2):0};
  let mots=0,nl=0;const tw=new Float64Array(80),pas=new Float64Array(NF);
  for(const l of lignes()){if(temoin(l))continue;const T=C.decoupe(l);mots+=T.length;if(++nl%200000===0)console.log(`  ${nl} paragraphes, ${(mots/1e6).toFixed(0)} M mots, ${sec()}`);
    C.parcours(T,(i,c)=>{const f=c.f;vu[f]++;if(vu[f]>6e6&&(pas[f]=(pas[f]+1)%3))return; // les familles très fréquentes : un exemple sur trois au-delà de 6 millions
      const n=C.indices(T,i,f);let s=0;for(let j=0;j<n;j++)s+=tw[j]=poids(X[j]);const p=1/(1+Math.exp(-Math.max(-30,Math.min(30,s)))),g=p-c.c;if(Math.abs(g)<.002)return;const gg=g*g;
      for(let j=0;j<n;j++){const k=X[j],o=g2[k],e=(Math.sqrt(o+gg)-Math.sqrt(o))/A;z[k]+=g-e*tw[j];g2[k]=o+gg}})}
  console.log(`appris : ${(mots/1e6).toFixed(0)} M mots, ${sec()}`);
  /* garde les poids les plus utiles, sur 8 bits (pas de 1/16) */
  const Q=new Int8Array(N);let cand=0;const utile=k=>Math.abs(poids(k))*Math.sqrt(Math.sqrt(g2[k]));const ech=[];for(let k=0;k<N;k++)if(poids(k)){cand++;if(k%16===0)ech.push(utile(k))}
  ech.sort((a,b)=>b-a);const seuil=cand>GARDE?ech[Math.floor(GARDE/16)]:0;let n=0;for(let k=0;k<N;k++){const p=poids(k);if(p&&utile(k)>=seuil){Q[k]=Math.max(-127,Math.min(127,Math.round(p*16)));if(Q[k])n++}}
  console.log(`${cand} poids non nuls, ${n} gardés`);
  /* seuils : sur les lignes témoins, marge de la mauvaise forme (fausse alerte) et de la bonne (faute vue) */
  const D=C.FAMILLES.map(()=>[[],[]]),pires=D.flatMap(()=>[[],[]]);let ph=0;for(const l of lignes()){if(!temoin(l))continue;const T=C.decoupe(l);ph+=(l.match(/[.!?…](?:\s|$)/g)||[1]).length;C.parcours(T,(i,c)=>{const v=C.note(Q,T,i,c.f)/16;D[c.f][c.c].push(v);const m=c.c?-v:v,P=pires[c.f*2+c.c];if(m>2.5&&(P.length<12||m>P[P.length-1][0])){P.push([m,l.slice(Math.max(0,T[i].s-80),T[i].s)+'['+T[i].w+'→'+c.alt+']'+l.slice(T[i].e,T[i].e+50)]);P.sort((x,y)=>y[0]-x[0]);P.length=Math.min(12,P.length)}})}
  const S={};console.log(`\n${ph} phrases témoins ; ${BUDGET} fausse alerte tolérée pour 100 000 phrases et par forme\n  écrit → proposé       témoins   seuil   fautes vues`);
  const max=Math.max(1,Math.round(BUDGET*ph/1e5));
  C.FAMILLES.forEach((f,k)=>{const[a,b]=D[k];if(a.length<50||b.length<50)return;S[f]=[null,null];
    for(const c of[0,1]){const ecrit=(c?b:a).map(v=>c?-v:v).sort((x,y)=>y-x),autre=(c?a:b).map(v=>c?-v:v),t=Math.max(2.5,(ecrit[max]??0)+.25),vus=autre.filter(v=>v>t).length/autre.length;if(vus>.02)S[f][c]=+t.toFixed(2);
      const[p,q]=f.split('|');console.log('  '+((c?q+' → '+p:p+' → '+q)).padEnd(22)+String(ecrit.length).padStart(8)+t.toFixed(2).padStart(8)+(vus*100).toFixed(0).padStart(9)+' %'+(vus>.02?'':'   abandonné'))}});
  if(process.argv.includes('--pires'))pires.forEach((P,k)=>{console.log('\n== '+C.FAMILLES[k>>1]+(k&1?' (seconde forme écrite)':''));P.forEach(([m,t])=>console.log('  '+m.toFixed(1)+'  '+t))});
  const E=Buffer.from(JSON.stringify(S)),o=[E.length&255,E.length>>8,...E];let av=-1;const out=Buffer.alloc(o.length+N);Buffer.from(o).copy(out);let p=o.length;
  for(let k=0;k<N;k++)if(Q[k]){let g=k-av-1;av=k;while(g>127){out[p++]=g&127|128;g>>=7}out[p++]=g;out[p++]=Q[k]&255}
  const R=path.join(RACINE,'data/contexte-2.bin');fs.writeFileSync(R,out.subarray(0,p));console.log(`\n${R} : ${(p/1e6).toFixed(2)} Mo, ${sec()}`);
  fs.writeFileSync(path.join(path.dirname(F[0]),'temoins.json'),JSON.stringify({ph,familles:C.FAMILLES,D:D.map(x=>x.map(l=>{const k=Math.ceil(l.length/4e5);return{n:l.length,l:l.filter((v,i)=>i%k===0)}}))}));
})().catch(e=>{console.error(e);process.exit(1)});
