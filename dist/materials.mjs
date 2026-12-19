import * as T from './vendor/three.module.min.js';

// Textures are intentionally local. Non-browser geometry tests exercise the
// same draw topology with solid materials; no network is opened in Node.
const cache=new Map();
const names=['forest_ground_04','mossy_rock','pine_bark'];
function texture(name,channel){
 if(typeof document==='undefined')return null;
 const key=name+'-'+channel;
 if(cache.has(key))return cache.get(key);
 const tex=new T.TextureLoader().load(new URL('./media/materials/'+key+'.webp',import.meta.url).href);
 tex.wrapS=tex.wrapT=T.RepeatWrapping;
 tex.anisotropy=4;
 if(channel==='color')tex.colorSpace=T.SRGBColorSpace;
 cache.set(key,tex);
 return tex;
}
export function surface(name,opts={}){
 if(!names.includes(name))throw new RangeError('Unknown natural material');
 const {relief=.65,...rest}=opts;
 return new T.MeshStandardMaterial({name:'natural:'+name,roughness:1,metalness:0,
  map:texture(name,'color'),normalMap:texture(name,'normal'),roughnessMap:texture(name,'rough'),
  normalScale:new T.Vector2(relief,relief),...rest});
}
