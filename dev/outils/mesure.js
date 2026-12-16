// Mesure rapide (plusieurs processus) des fautes injectées et des fausses alertes, pour mettre une règle au point.
//   node mesure.js --romans            lots d'essai et de contrôle (contrôle : chiffres seulement)
//   node mesure.js --lot travail.json  lot de travail (voir lot-travail.js), tout en essai
//   --garde f.json   enregistre le résultat ; --compare f.json   montre ce qui est perdu et gagné
//   --rates famille [n]   fautes certaines ratées ; --propre   fausses alertes sur les textes laissés tels quels [--regle regex]
//   --racine dossier      mesure une autre copie de l'app
const path=require('path'),os=require('os'),fs=require('fs'),{fork}=require('child_process');
const A=process.argv,opt=(n,d)=>{const i=A.indexOf('--'+n);return i<0?d:A[i+1]&&!A[i+1].startsWith('--')?A[i+1]:true};
const RAC=opt('racine',path.join(__dirname,'../..')),T=path.join(RAC,'dev/tests/correction/'),ICI=path.join(__dirname,'../tests/correction/');
if(process.env.ESCLAVE){const M=require(T+'moteur.js')();process.on('message',async({k,textes})=>{const m=await M;const r=[];for(const t of textes){const[l]=await m.remarques([t],true);r.push(l.filter(i=>!i.minor).map(i=>({t:i.t,rule:i.rule||i.t,s:i.s,e:i.e,fix:(i.fix||[]).slice(0,3)})))}process.send({k,r})})}
else(async()=>{
  const N=Math.max(1,+opt('coeurs',os.cpus().length-3)),P=Array.from({length:N},()=>fork(__filename,A.slice(2),{env:{...process.env,ESCLAVE:'1'},stdio:['ignore','ignore','inherit','ipc']}));
  const calcule=textes=>new Promise(fin=>{const L=[];for(let i=0;i<textes.length;i+=60)L.push(textes.slice(i,i+60));const R=[];let n=0,f=0;const donne=p=>{if(n<L.length){p.send({k:n,textes:L[n++]})}};P.forEach(p=>{p.removeAllListeners('message');p.on('message',({k,r})=>{R[k]=r;if(++f===L.length)fin(R.flat());else donne(p)});donne(p)});if(!L.length)fin([])});
  const lot=opt('lot');if(lot){process.env.ROMANS=path.resolve(lot);process.env.MAX=opt('max','400')}
  const log=console.log;console.log=()=>{};const M=await require(ICI+'moteur.js')();const{cas}=await require(ICI+'injection.js')(M,true);console.log=log;
  const G={};
  if(!opt('sans-fautes')){
    const uniq=[...new Set(cas.map(c=>c.x.s))],base=new Map((await calcule(uniq)).map((r,k)=>[uniq[k],new Set(r.map(i=>i.rule+uniq[k].slice(i.s,i.e)))])),R=await calcule(cas.map(c=>c.s));
    cas.forEach((c,k)=>{const d=base.get(c.x.s),l=R[k].filter(i=>i.s<c.fin&&c.deb<i.e&&!d.has(i.rule+c.s.slice(i.s,i.e))),z=l.filter(i=>i.t!=='doute');c.l=R[k];c.vu=z.length>0;c.doute=l.length>0&&!c.vu;const f=z.find(i=>i.fix.length);c.premiere=!!f&&c.s.slice(0,f.s)+f.fix[0]+c.s.slice(f.e)===c.x.s});
    const cat=n=>/verbe/.test(n)?'Accord sujet-verbe':/que »/.test(n)?'+ participe, avoir et « que »':/^\+/.test(n)?n:/participe/.test(n)?'Participe passé accordé':/adjectif/.test(n)?"Accord de l'adjectif":/infinitif/.test(n)?'-er ou -é':/cond/.test(n)?'Concordance des temps':'Homophones';
    const pc=(l,f)=>(l.length?(l.filter(f).length/l.length*100).toFixed(1):'–').padStart(6),lots=lot?['essai']:['essai','ancien','controle'];
    log(' '.repeat(34)+lots.map(x=>x.padEnd(44)).join(''));log(' '.repeat(34)+lots.map(()=>'nb   vues doutes 1rejuste  ambig annoncés  ').join(''));
    const noms=[...new Set(cas.map(c=>cat(c.n)))];for(const n of[...noms.filter(x=>x[0]!=='+'),'TOTAL',...noms.filter(x=>x[0]==='+')]){const l=cas.filter(c=>n==='TOTAL'?c.n[0]!=='+':cat(c.n)===n);log('  '+n.padEnd(30)+lots.map(x=>{const C=l.filter(c=>c.lot===x&&!c.ambigu),a=l.filter(c=>c.lot===x&&c.ambigu);return String(C.length).padStart(5)+pc(C,c=>c.vu)+pc(C,c=>c.doute)+pc(C.filter(c=>c.vu),c=>c.premiere)+'   '+(a.filter(c=>c.vu).length+'/'+a.length).padStart(9)+'     '}).join('  '))}
    const cle=c=>c.n+'|'+c.deb+'|'+c.s,res={};cas.forEach(c=>res[cle(c)]=c.vu?(c.premiere?2:1):0);if(opt('garde'))fs.writeFileSync(opt('garde'),JSON.stringify(res));
    const ligne=c=>'  '+c.n.slice(0,16).padEnd(17)+c.s.slice(Math.max(0,c.deb-100),c.deb)+'['+c.f+']'+c.s.slice(c.fin,c.fin+50)+'   <'+c.l.filter(i=>i.t!=='spell'&&Math.abs(i.s-c.deb)<60).map(i=>(i.t==='doute'?'?':'')+i.rule+':'+c.s.slice(i.s,i.e)+'→'+(i.fix[0]||'')).join(', ')+'>';
    const E=cas.filter(c=>c.lot==='essai'&&!c.ambigu),tire=(l,n)=>{const p=Math.max(1,l.length/n),o=[];for(let i=0;i<l.length&&o.length<n;i+=p)o.push(l[Math.floor(i)]);return o};
    if(opt('compare')){const a=JSON.parse(fs.readFileSync(opt('compare'),'utf8')),pe=E.filter(c=>a[cle(c)]&&!c.vu),ga=E.filter(c=>a[cle(c)]===0&&c.vu),fx=E.filter(c=>a[cle(c)]===2&&c.vu&&!c.premiere);log(`\nperdus ${pe.length}, gagnés ${ga.length}, première correction devenue fausse ${fx.length}`);tire(pe,+opt('n',40)).forEach(c=>log(ligne(c)));if(fx.length){log('— correction devenue fausse');tire(fx,25).forEach(c=>log(ligne(c)))}}
    if(opt('rates')){const l=E.filter(c=>!c.vu&&c.n.includes(opt('rates')));log(`\nratés ${l.length}`);tire(l,+opt('n',60)).forEach(c=>log(ligne(c)))}
    if(opt('faux')){const l=E.filter(c=>c.vu&&!c.premiere&&(opt('faux')===true||c.n.includes(opt('faux'))));log(`\nvues avec une première correction fausse ${l.length}`);tire(l,+opt('n',40)).forEach(c=>log(ligne(c)))}}
  if(opt('propre')){const L=require(lot?path.resolve(lot):ICI+'romans.json'),P2=lot?L.flatMap(x=>x.paragraphes):L.filter((x,n)=>n%2===0).flatMap(x=>x.paragraphes),r=await calcule(P2),H={},re=new RegExp(opt('regle','^(?:m|c|a|\\?)_?'));let g=0,d=0;
    r.forEach((l,k)=>l.forEach(i=>{if(i.t!=='gram'&&i.t!=='doute')return;i.t==='gram'?g++:d++;const n=(i.t==='doute'?'?':'')+i.rule;if(re.test(i.rule))(H[n]=H[n]||[]).push(P2[k].slice(Math.max(0,i.s-100),i.s)+'['+P2[k].slice(i.s,i.e)+' → '+i.fix.slice(0,2).join('/')+']'+P2[k].slice(i.e,i.e+45))}));
    const m=+opt('par',8);log(`\ntexte publié : ${P2.length} paragraphes, ${g} alertes, ${d} doutes`);Object.entries(H).sort((a,b)=>b[1].length-a[1].length).forEach(([n,l])=>{log(`## ${n} ${l.length}`);l.slice(0,m).forEach(x=>log('   '+x))})}
  P.forEach(p=>p.kill());process.exit(0)})();
