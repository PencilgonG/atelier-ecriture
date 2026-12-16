importScripts('package/dist/'+(new URLSearchParams(self.location.search).get('g')?'ort.webgpu.min.js':'ort.wasm.min.js'));
let s;onmessage=async({data:d})=>{ort.env.wasm.wasmPaths=new URL('package/dist/',self.location).href;ort.env.wasm.numThreads=d.fils;const t0=performance.now();
 s=await ort.InferenceSession.create(d.gpu?'modele.onnx':'modele-8.onnx',{executionProviders:[d.gpu?'webgpu':'wasm']});const charge=performance.now()-t0,B=d.B,L=d.L;
 const x=()=>({morceaux:new ort.Tensor('int64',BigInt64Array.from({length:B*L*6},(_,i)=>BigInt(i%6?0:1+Math.random()*15000|0)),[B,L,6]),traits:new ort.Tensor('float32',new Float32Array(B*L*32).fill(.1),[B,L,32]),maj:new ort.Tensor('int64',new BigInt64Array(B*L),[B,L]),plein:new ort.Tensor('bool',new Uint8Array(B*L).fill(1),[B,L])});
 await s.run(x());let n=0;const t=performance.now(),T=[];while(performance.now()-t<d.sec*1e3){const a=performance.now();const r=await s.run(x());await r.notes.getData();T.push(performance.now()-a);n+=B*L}
 T.sort((a,b)=>a-b);postMessage({charge:charge|0,vitesse:n/(performance.now()-t)*1e3|0,median:T[T.length>>1].toFixed(1)})}
