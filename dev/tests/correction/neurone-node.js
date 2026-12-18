// Fait tourner le vrai neurone.js (et le vrai modèle) dans Node, sur plusieurs processus ; les avis sont gardés dans dev/dist/ (hors git).
const fs=require('fs'),path=require('path'),os=require('os'),vm=require('vm'),crypto=require('crypto'),{fork}=require('child_process'),{pathToFileURL}=require('url');const RAC=path.join(__dirname,'../../..');
if(process.env.NEURONE_ESCLAVE){
  const self={location:{href:pathToFileURL(RAC+'/').href},postMessage:m=>process.send(m)};global.self=self;
  global.fetch=async u=>{const b=fs.readFileSync(new URL(u));return new Response(b)};global.importScripts=u=>{global.ort=require(new URL(u).pathname.replace(/^\/([A-Za-z]:)/,'$1'))};
  vm.runInThisContext(fs.readFileSync(path.join(RAC,'dev/src/neurone.js'),'utf8'));process.on('message',d=>self.onmessage({data:d}))}
else{const H=[1,2,3].reduce((h,i)=>h.update(fs.readFileSync(path.join(RAC,'data/neurone-2.onnx.part'+i))),crypto.createHash('md5')).update(fs.readFileSync(path.join(RAC,'data/neurone-mots-1.gz'))).update(fs.readFileSync(path.join(RAC,'dev/src/neurone.js'),'utf8').split('/* un lot de suites de mots')[1]).digest('hex').slice(0,12),F=path.join(RAC,'dev/dist/avis-'+H+'.json');let C=null,P=null,n=0;
  const cle=t=>crypto.createHash('md5').update(t).digest('base64').slice(0,16);
  module.exports=async textes=>{if(!C)C=fs.existsSync(F)?JSON.parse(fs.readFileSync(F,'utf8')):{};const T=[...new Set(textes.filter(t=>t&&!C[cle(t)]))].sort((a,b)=>a.length-b.length);
    if(T.length){const N=Math.min(Math.max(1,os.cpus().length-3),Math.ceil(T.length/30));P=Array.from({length:N},()=>fork(__filename,[],{env:{...process.env,NEURONE_ESCLAVE:'1'},stdio:['ignore','ignore','inherit','ipc']}));const L=[];for(let i=0;i<T.length;i+=48)L.push(T.slice(i,i+48));let q=0,f=0;
      await new Promise((ok,ko)=>{const donne=p=>{if(q<L.length){p._l=L[q];p.send({id:++n,paras:L[q++]})}};P.forEach(p=>{p.on('message',m=>{if(m.err)return ko(new Error(m.err));m.r.forEach((a,k)=>C[cle(p._l[k])]=a);++f===L.length?ok():donne(p)});donne(p)})});P.forEach(p=>p.kill());fs.mkdirSync(path.dirname(F),{recursive:true});fs.writeFileSync(F,JSON.stringify(C))}
    return textes.map(t=>t?C[cle(t)]:[])}}
