/* ================================================================
   PETIT MODÈLE NEURONAL (assistant séparé, ordinateur seulement)
   Lit chaque paragraphe et donne, pour les mots à formes voisines (« joue / jouent / jouer »), la forme la plus probable et une marge.
   Il ne fait que proposer : gl-worker.js (neurone()) ne garde une proposition que si les règles ou l'analyseur la confirment.
   Entraîné une fois par dev/outils/neuronal/ sur Wikisource et Wikipédia (CC BY-SA 4.0). Aucun texte ne quitte l'appareil.
   ================================================================ */
const BASE=new URL('./',self.location.href).href,LONG=160;let pret=null,S=null,M=null;
/* découpage : identique à celui de l'apprentissage (commun.py) */
const MOT=/\p{Nd}+|[\p{L}\p{Nl}\p{No}]+[’']?|[^\p{L}\p{N}_\s]|_/gu;
async function lit(f){const r=await fetch(BASE+f);if(!r.ok)throw new Error('Téléchargement impossible : '+f);return r}
async function demarre(){
  importScripts(BASE+'vendor/ort/ort.wasm.min.js');ort.env.wasm.wasmPaths=BASE+'vendor/ort/';ort.env.wasm.numThreads=1;ort.env.logLevel='error';
  const t=await new Response((await lit('data/neurone-mots-1.gz')).body.pipeThrough(new DecompressionStream('gzip'))).text(),L=t.split('\n'),n=L.length;
  const id=new Map(),mots=new Array(n),morc=new Uint16Array((n+1)*6),traits=new Uint32Array(n+1),alt=new Array(n);
  for(let i=0;i<n;i++){const[w,p,tr,a]=L[i].split('\t');mots[i]=w;id.set(w,i);if(p)p.split(' ').forEach((x,k)=>{morc[i*6+k]=parseInt(x,36)});traits[i]=tr?parseInt(tr,36):0;alt[i]=a||null}
  morc[n*6]=1;traits[n]=2**30;                                            // dernier numéro : mot inconnu
  M={id,mots,morc,traits,alt,n};S=await ort.InferenceSession.create(await modele(),{executionProviders:['wasm']})}
/* Le modèle est publié en 3 morceaux de moins de 20 Mo (limite de l'hébergeur : 25 Mo par fichier), téléchargés ensemble puis rassemblés.
   Un appareil qui a déjà le fichier entier en cache (ancienne publication) s'en sert, sans rien retélécharger. */
const MORCEAUX=3;
async function modele(){try{const c=typeof caches!=='undefined'&&await caches.match(BASE+'data/neurone-2.onnx');if(c&&c.ok)return new Uint8Array(await c.arrayBuffer())}catch(e){}
  const P=await Promise.all(Array.from({length:MORCEAUX},(_,i)=>lit('data/neurone-2.onnx.part'+(i+1)).then(r=>r.arrayBuffer()))),u=new Uint8Array(P.reduce((a,p)=>a+p.byteLength,0));let o=0;for(const p of P){u.set(new Uint8Array(p),o);o+=p.byteLength}return u}
/* un lot de suites de mots → notes */
async function passe(J){const B=J.length,L=Math.max(1,...J.map(j=>j.length)),m=new BigInt64Array(B*L*6),tr=new Float32Array(B*L*32),mj=new BigInt64Array(B*L),pl=new Uint8Array(B*L);
  J.forEach((j,r)=>{pl[r*L]=1;j.forEach((x,q)=>{const k=r*L+q,i=x.i;for(let z=0;z<6;z++)m[k*6+z]=BigInt(M.morc[i*6+z]);const t=M.traits[i];for(let z=0;z<31;z++)if(t>>>z&1)tr[k*32+z]=1;mj[k]=BigInt(x.m);pl[k]=1})});
  const o=await S.run({morceaux:new ort.Tensor('int64',m,[B,L,6]),traits:new ort.Tensor('float32',tr,[B,L,32]),maj:new ort.Tensor('int64',mj,[B,L]),plein:new ort.Tensor('bool',pl,[B,L])});return{d:o.notes.data,L,C:o.notes.dims[2]}}
async function avis(paras){const J=paras.map(t=>[...t.replace(/'/g,'’').matchAll(MOT)].map(x=>{const w=x[0],b=w.toLowerCase(),i=M.id.get(b);return{s:x.index,e:x.index+w.length,i:i===undefined?M.n:i,m:(w[0]!==b[0]?1:0)+(w.length>2&&w===w.toUpperCase()&&w!==b?1:0)}})),W=[];
  J.forEach((j,p)=>{if(j.length<=LONG){if(j.length)W.push([p,0,j.length,0,j.length]);return}for(let a=0;;a+=LONG-60){const b=Math.min(j.length,a+LONG);W.push([p,a,b,a?a+30:0,b===j.length?b:b-30]);if(b===j.length)break}});
  W.sort((x,y)=>x[2]-x[1]-(y[2]-y[1]));const R=paras.map(()=>[]);
  for(let k=0;k<W.length;k+=8){const l=W.slice(k,k+8),{d,L,C}=await passe(l.map(([p,a,b])=>J[p].slice(a,b)));
    l.forEach(([p,a,,g,h],r)=>{for(let q=g;q<h;q++){const x=J[p][q],t=x.i<M.n&&M.alt[x.i];if(!t)continue;const b=(r*L+q-a)*C,z=t.split(' ').map(y=>{const[c,f]=y.split(':');return[parseInt(f,36),d[b+parseInt(c,36)]-d[b]]}).sort((u,v)=>v[1]-u[1]),vu=new Set(),o=[];for(const[f,m]of z)if(!vu.has(f)){vu.add(f);o.push([M.mots[f],Math.round(m*100)/100]);if(o.length===4)break}R[p].push([x.s,x.e,o])}})}
  return R.map(r=>r.sort((x,y)=>x[0]-y[0]))}
let file=Promise.resolve();
self.onmessage=({data:d})=>{file=file.then(async()=>{try{await(pret=pret||demarre());self.postMessage({id:d.id,r:d.paras?await avis(d.paras):true})}catch(e){self.postMessage({id:d.id,err:String(e&&e.message||e)})}})};
