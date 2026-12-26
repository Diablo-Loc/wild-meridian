// One-shot same-origin worker; pure habitat data and actual terrain in,
// deterministic placed roots / rocks and complete GPU upload bytes out.
import {deriveSward,planSward,packLayers} from './sward-habitat.mjs';
import {triangleSurface} from './west-footing.mjs';
export function prepare({positions,field,survey,scans,roots,rocks}){
 if(!(positions instanceof Float32Array)||positions.length!==257*257*3||!field?.rgba||scans?.data?.length!==512*2048*4)throw Error('Wrong terrain or sward scan dimensions');
 const start=performance.now(),ground=triangleSurface(positions,257),eco=deriveSward(field,survey),plan=planSward(eco,ground,roots,rocks),bytes=packLayers(eco,scans,plan.rocks);
 return {plan,bytes,workerMs:performance.now()-start};
}
if(typeof self!=='undefined'&&typeof self.document==='undefined')self.onmessage=({data})=>{
 try{const result=prepare(data);self.postMessage(result,[result.bytes.buffer]);}
 catch{self.postMessage({error:'Habitat preparation failed'});}
};
