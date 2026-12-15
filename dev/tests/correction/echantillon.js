// Tire au hasard (toujours les mêmes) des fautes injectées, pour les classer à la main : certaine ou ambiguë.
//   node echantillon.js essai|controle [nombre par famille]
// Ne dit jamais si le correcteur a vu la faute : le classement se fait à l'aveugle.
const LOT=process.argv[2]||'essai',NB=+process.argv[3]||50;
const h=s=>{let x=2166136261;for(let i=0;i<s.length;i++)x=Math.imul(x^s.charCodeAt(i),16777619);x^=x>>>15;x=Math.imul(x,0x85ebca6b);return(x^x>>>13)>>>0};
(async()=>{const M=await require('./moteur.js')(),{cas}=await require('./injection.js')(M,true);const F=new Map();
  for(const c of cas)if(c.lot===LOT)(F.get(c.n)||F.set(c.n,[]).get(c.n)).push(c);
  for(const[n,l]of F){if(process.argv[4]&&!n.includes(process.argv[4]))continue;console.log(`## ${n} (${l.length}, dont ambiguës ${l.filter(c=>c.ambigu).length})`);l.sort((a,b)=>h(a.s)-h(b.s)).slice(0,NB).forEach((c,k)=>console.log(`${k+1} ${c.ambigu?'A':'C'} ${c.s.slice(Math.max(0,c.deb-75),c.deb)}[${c.f}]${c.s.slice(c.fin,c.fin+55)}`))}})();
