import {planesFromRGB} from './verge-ecotone.mjs';
self.onmessage=async({data:blob})=>{
 let im;
 try{
  im=await createImageBitmap(blob,{colorSpaceConversion:'none',premultiplyAlpha:'none'});
  if(im.width!==768||im.height!==2304)throw Error('Wrong optional scan dimensions');
  const c=new OffscreenCanvas(im.width,im.height),ctx=c.getContext('2d',{willReadFrequently:true});
  ctx.drawImage(im,0,0);const p=planesFromRGB(ctx.getImageData(0,0,im.width,im.height).data);
  self.postMessage(p,p.map(v=>v.buffer));
 }catch{self.postMessage(null);}finally{im?.close();}
};
