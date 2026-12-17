// Cas ambigus annoncés comme fautes par cette version et pas par une autre, sur les deux contrôles. N'affiche que des nombres.
//   node ambigus-nouveaux.js racine-ancienne sortie.txt      (le fichier est pour l'examinateur : ne pas l'ouvrir)
const path=require('path'),fs=require('fs'),{execFileSync}=require('child_process');const cle=c=>c.lot+'|'+c.n+'|'+c.deb+'|'+c.s;
if(process.env.RACINE_AMB){const T=path.join(process.env.RACINE_AMB,'dev/tests/correction/');(async()=>{console.log=()=>{};const M=await require(T+'moteur.js')();M.modele=true;const{cas}=await require(T+'injection.js')(M);const o=[];
  for(const c of cas.filter(c=>c.ambigu&&c.vu&&c.lot!=='essai')){const[l]=await M.remarques([c.s],true),i=l.find(i=>i.t!=='doute'&&!i.minor&&i.s<c.fin&&c.deb<i.e);o.push({k:cle(c),lot:c.lot,s:c.s,mot:i?c.s.slice(i.s,i.e):c.f,fix:i?(i.fix||[]).slice(0,3):[],av:i?c.s.slice(0,i.s):'',ap:i?c.s.slice(i.e):''})}
  fs.writeFileSync(process.env.SORTIE_AMB,JSON.stringify(o));process.exit(0)})()}
else{const[,,anc,sortie]=process.argv,lit=r=>{const f=path.join(require('os').tmpdir(),'amb-'+process.pid+'.json');execFileSync(process.execPath,[__filename],{env:{...process.env,RACINE_AMB:r,SORTIE_AMB:f},stdio:'ignore'});const x=JSON.parse(fs.readFileSync(f,'utf8'));fs.unlinkSync(f);return x};
  const A=new Set(lit(path.resolve(anc)).map(x=>x.k)),N=lit(path.join(__dirname,'../../..')),D=N.filter(x=>!A.has(x.k));
  fs.writeFileSync(sortie,'Cas classés « ambigus » annoncés comme fautes par le modèle moyen et pas par le petit (deux lots de contrôle).\nLe mot signalé est entre [crochets].\n\n'+D.map((x,i)=>`${i+1}. (${x.lot==='ancien'?'ancien contrôle':'contrôle à l’aveugle'})\n   Phrase : ${x.av}[${x.mot}]${x.ap}\n   Mot signalé : ${x.mot}\n   Correction proposée : ${x.fix.join(' / ')||'(aucune)'}\n`).join('\n'));
  console.log('annoncés : avant',A.size,', maintenant',N.length,'; nouveaux',D.length,Object.entries(D.reduce((h,x)=>(h[x.lot]=(h[x.lot]||0)+1,h),{})).join(' '))}
