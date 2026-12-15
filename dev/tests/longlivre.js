// Un livre de plus de 8 000 paragraphes différents garde les remarques de son début.
require('./correction/moteur.js')().then(async M=>{const N=9000,P=Array.from({length:N},(_,i)=>`Les enfants du numéro ${i} dormait encore.`),r=await M.GL.check(P),n=r.filter(x=>x.g.length).length,ok=n===N;
  console.log(`  ${ok?'ok   ':'ÉCHEC'} ${n} paragraphes fautifs signalés sur ${N}`);process.exit(ok?0:1)}).catch(e=>{console.error(e);process.exit(1)});
