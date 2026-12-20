// Local CC0 panorama: photographic distance layer only, never collision or a flat substitutes for traversable terrain.
let img; // Lazy: the 3D renderer never downloads a photographic horizon.
export function photo(ctx,w,h,hor,F,yaw,day,dusk){
 if(!img){img=new Image();img.src=new URL('./media/alps-horizon.webp',import.meta.url).href;}
 if(!img.complete||!img.naturalWidth||day<.04)return;
 let sw=img.naturalWidth,sh=img.naturalHeight;ctx.save();ctx.globalAlpha=.93*day;for(let sx=0;sx<w;sx+=8){let z=(sx+4-w/2)/F,a=Math.atan(z),u=((.22+(yaw+a)/(Math.PI*2))%1+1)%1,pu=u*sw;
 let camF=F/Math.cos(a),top=Math.max(0,hor-camF*1.25),srcTop=.5-Math.atan2(hor-top,camF)/Math.PI,srcBot=.5+.035;
 let bw=Math.min(sw-pu,sw*(Math.atan((sx+8-w*.5)/F)-Math.atan((sx-w*.5)/F))/(Math.PI*2)+1);if(bw>0)ctx.drawImage(img,pu,srcTop*sh,bw,(srcBot-srcTop)*sh,sx,top,8.3,hor-top+.11*camF)}
 if(dusk>.02){let g=ctx.createLinearGradient(0,0,0,h);g.addColorStop(0,'rgba(36,42,66,.04)');g.addColorStop(.65,'rgba(239,166,111,.21)');g.addColorStop(1,'rgba(245,189,141,.17)');ctx.globalAlpha=dusk;ctx.fillStyle=g;ctx.fillRect(0,0,w,h)}ctx.restore()
}
export function needles(rand){let images=[];for(let k=0;k<7;k++){
 let c=document.createElement('canvas');c.width=112;c.height=216;let x=c.getContext('2d'), mid=c.width*.51;x.lineCap='round';x.lineWidth=3;x.strokeStyle='#554839';x.beginPath();x.moveTo(mid,209);x.lineTo(mid+1,13);x.stroke();
 for(let t=0;t<155;t++){let v=rand()**.8,y=12+v*178,r=(9+40*v)*(.54+.46*rand()),side=rand()<.5?-1:1,end=mid+r*side,dy=8+rand()*16;let lit=side>0?.80+rand()*.28:.70+rand()*.7;
 x.strokeStyle='rgb('+[48,73,57].map(n=>Math.round(n*lit))+')';x.lineWidth=1.2+v*1.7;x.beginPath();x.moveTo(mid,y);x.quadraticCurveTo(mid+r*side*.4,y-2,end,y+dy*.5);x.stroke();
 x.fillStyle='rgb('+[45,72,53].map(n=>Math.round(n*lit))+')';for(let j=1;j<=15;j++){let n=j/16,sx=mid+(end-mid)*n,sy=y+dy*n*.50,len=(1-n*.65)*(5+v*10)*(rand()*.5+.8);x.beginPath();x.moveTo(sx-2.1,sy-1);x.lineTo(sx+side*len*.43,sy+len);x.lineTo(sx+3.0,sy);x.fill()}}
 images.push(c)}return images}

