// Material and geometry miss together if this optional asset is absent.
import{makeLakeHorizon}from'../dist/lake-horizon.mjs';import{bakeSurveyHorizon}from'./bake-survey-horizon.mjs';import{writeFileSync}from'node:fs';import{execFileSync}from'node:child_process';
const path='dist/media/massif-stone/horizons.mjs',full=makeLakeHorizon(),bytes=new Uint8Array(full.length/2);for(let i=0;i<bytes.length/2;i++){bytes[2*i]=full[4*i];bytes[2*i+1]=full[4*i+1];}
const encode=a=>"'"+Buffer.from(a).toString('base64')+"'";
const near=encode(bytes);
if(process.argv.includes('--far')){console.log(encode(bakeSurveyHorizon()));}else{writeFileSync(path,"export const near="+near+",far='';\n");const far=execFileSync(process.execPath,[process.argv[1],'--far'],{encoding:'utf8'}).trim();writeFileSync(path,'// Offline exact occlusion of revised terrain and measured relief.\nexport const near='+near+',far='+far+';\n');}
