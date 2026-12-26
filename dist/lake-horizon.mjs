import {headwallSurveyEnabled} from './headwall-feature.mjs';
const legacy=headwallSurveyEnabled?null:await import('./lake-horizon-legacy.mjs');
import {groundX,groundZ,gridCell,gridSegments} from './ground-grid.mjs';
const stone=headwallSurveyEnabled?await import('./massif-stone.mjs').catch(()=>null):null;
import {HALF,WATER,terrain,beforeSpur,shiftedSpur,clamp,mix} from './world.mjs';

export const lakeHorizonGrid=Object.freeze({x:-380,z:-1100,w:1390,h:1990,nx:6,nz:7,angles:128});
const TAU=Math.PI*2, SCALE=.88;
// Exact intersections with the modified bedrock triangles: the angular
// slope is monotonic along each linear triangle segment, so only its edge
// crossings can be extrema. Used only by offline horizon baking/tests.
function trianglesInBox(x,z,dx,dz,bounds,select=false){
 let lo=42,hi=3450;
 for(const [v,d,m,M] of [[x,dx,bounds[0],bounds[1]],[z,dz,bounds[2],bounds[3]]]){
  if(Math.abs(d)<1e-10){if(v<m||v>M)return [];}
  else{const a=(m-v)/d,b=(M-v)/d;lo=Math.max(lo,Math.min(a,b));hi=Math.min(hi,Math.max(a,b));}
 }
 if(hi<=lo)return [];
 const ts=[lo,hi];
 for(const [v,d,axis] of [[x,dx,groundX],[z,dz,groundZ]])if(Math.abs(d)>1e-10)for(let i=0;i<=gridSegments;i++){
  const t=(axis(i)-v)/d;if(t>lo&&t<hi)ts.push(t);
 }
 ts.sort((a,b)=>a-b);
 const all=select?[]:ts.slice();
 for(let k=0;k<ts.length-1;k++){
  if(ts[k+1]-ts[k]<1e-8)continue;
  const mid=(ts[k]+ts[k+1])*.5,i=gridCell(x+mid*dx,groundX),j=gridCell(z+mid*dz,groundZ);
  if(select){if(!shiftedSpur(x+mid*dx,z+mid*dz))continue;all.push(ts[k],ts[k+1]);}
  const X=groundX(i),Z=groundZ(j),w=groundX(i+1)-X,h=groundZ(j+1)-Z,div=dx/w+dz/h;
  if(Math.abs(div)<1e-10)continue;
  const t=(1-(x-X)/w-(z-Z)/h)/div;
  if(t>ts[k]&&t<ts[k+1])all.push(t);
 }
 return all;
}
export function scarpRayDistances(x,z,dx,dz){
 if(!headwallSurveyEnabled)return [];
 const original=trianglesInBox(x,z,dx,dz,[1090,2220,-1470,730]);
 return stone?original.concat(trianglesInBox(x,z,dx,dz,[335,1320,-1980,-530],true)):original;
}
const visibleHeight=(x,z)=>stone&&!shiftedSpur(x,z)?beforeSpur(x,z):terrain(x,z);
export function horizonRay(x,z,angle){
 if(!headwallSurveyEnabled)return legacy.horizonRay(x,z,angle);
 const dx=Math.sin(angle),dz=-Math.cos(angle);
 let hor=0,distance=3250;
 for(let d=42;d<3450;d+=24+d*.095){
  const px=x+dx*d,pz=z+dz*d;
  if(Math.abs(px)>HALF||Math.abs(pz)>HALF)break;
  const slope=(visibleHeight(px,pz)-WATER)/d;
  if(slope>hor){hor=slope;distance=d;}
 }
 for(const d of scarpRayDistances(x,z,dx,dz)){
  const slope=(visibleHeight(x+dx*d,z+dz*d)-WATER)/d;
  if(slope>hor){hor=slope;distance=d;}
 }
 return [clamp(hor,0,SCALE),distance];
}

export function makeLakeHorizon(){
 if(!headwallSurveyEnabled)return legacy.makeLakeHorizon();
 const {x,z,w,h,nx,nz,angles}=lakeHorizonGrid;
 const bytes=new Uint8Array(angles*nx*nz*4);
 for(let j=0;j<nz;j++)for(let i=0;i<nx;i++)for(let a=0;a<angles;a++){
  const [slope,distance]=horizonRay(x+w*i/(nx-1),z+h*j/(nz-1),TAU*a/angles);
  const pos=((j*nx+i)*angles+a)*4;
  bytes[pos]=Math.round(255*slope/SCALE);
  bytes[pos+1]=Math.round(255*clamp(distance/3450,0,1));
  bytes[pos+3]=255;
 }
 return bytes;
}

// The two useful channels are baked from this terrain, not traced during game startup.
// Regenerate after terrain or grid edits: node tools/bake-lake-horizon.mjs
const packedHorizon =
 // BAKE:BEGIN
 "/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/" +
 "A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D" +
 "/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/" +
 "A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/UD8gPxA+8D7wPvA/AD8QPzA/UD9wP5A/oD+gP6A/kD9wP0A/AD7QPqA+cD" +
 "5QPiA+AD3wPdA9wD2wPaA9oD2QPYA9cD1wPVA9QD0gPQA84DywPJA8cDxgPFA8QDxAPFA8cDyAPKA8wDzgPQA9MD1gPaA94D4gPl" +
 "A+kD7APuA/AD8QPzA/MD9AP0A/QD9AP0A/QD9APzA/MD8wPyA/ID8gPxA/ED8QPwA+8D7gPuA+0D7QPtA+0D7QPtA+4D7wPxA/MD" +
 "9QP3A/kD+wP9A/4D/wP/A/8D/wP/A/4D/gP+A/4D/gP+A/8D/wP/A/8D/wP/A/8D/wP/A/8D/gP8A/oD9wNlA2UDZQNlA2UDZQNk" +
 "A2QDYwNhA18DXQNaA1cDVANRA04DSwNJNFU0XDRtLocukC6aLrQ0sjSvLrAuri6hLo4ugWaDZodmiWeJaIdphGp+b3txbnRjelqA" +
 "XH5aglSER5FDlDsDOwM7AzsDOwM8AzwDPQM9Az4DPgM+Az8DPwM/A0ADQQNCA0MDRANFA0UDRgNHA0gDSANIA0kDSQNJA0kDSQNK" +
 "A0oDSgNKA0oDSgNKA0oDSgNKA0sDSwNMA04DTwNRA1MDVgNYA1oDXANfA2EDYgNkA2YDaQNrA20DcANyA3UDdgN4A3kDeQN5A3cD" +
 "dgNzA3EDbgNsA2kDZwNmA2UDW0pdLmAuaS5mLlwuVhNhE2sTeRaIFpETnRq2GsYW0hbmGvca/x//H/8a/xr/H/8f/x//Fv8W/xr/" +
 "Fv8W/xP/E/cT7hPhE9UTyxO+E7ATphOeWJddkF+BYnQQaG9qbmhxYnNWdkqGP3c6QjBKJUoaUw7qDeoV6hTqE+oU6hDqFNQT6hTq" +
 "EeoX1BTqEeoW1BbqFuoV6hXqF+oY6hrUIdQo1CbUHsAcwCDqGXMacxxzKI4vjjaON44rjh+AHq4bwBjAH64drhydG8AaNB07JTsn" +
 "OyxCLkIuSitCL0I4XTRCOCM4Iz8oRihIKEsjTiNLNEsfSx9HLlEuWy5fLmUuYS5YLv8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D" +
 "/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/" +
 "A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D" +
 "/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/" +
 "A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D" +
 "/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/" +
 "A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D" +
 "/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8DnQOaA5YDkgOOA4kDhQOBA30DeQN2A3QDcwNyA3IDcwN0A3QDdQN2" +
 "A3YDdgN3A3cDdwN3A3gDeAN5A3oDewN7A3wDfQN9A30DfQN9A34DfgN+A34DfwN/A38DfwN/A38DfwN/A34DfgN+A34DfgN9A30D" +
 "fAN8A3sDewN7A3sDfAN9A34DfwOAA4EDgQOCA4MDgwOEA4QDhAOEA4QDgwOCA4IDgQOAA38DfgN+A34DfgN+A34DfwOAA4IDhAOH" +
 "A4oDjgORA5UDmQOdA6ADowOlA6YDqAOqA6sDrQOvA7EDswO0A7YDtwO4A7gDuAO3A7UDtAOyA68DrQOqA6cDpAOgAy5dKlMtOy9K" +
 "M0oyQjFCNWc2ZzVTNFMyUzRTMVMtXS1zLoAwU0BKUFNbU2lKcEpySlNKTkpPemR+aX1tfHJ7dHt0enN7b35ufmWCXYZViFeGV4dT" +
 "h0mORJVBli2aHJkb1BKaEtQR6hDqDdQQ1BLqEuoY6hXqHOoX1BTAFNQT1BrUGdQVrhfAFtQYrhzAIdQf1CLqHa4ewCDqKq4wnTed" +
 "MJ0rOy87LTszNDMuMC4vNDBTPFNJXUddVl1XXVVdPF0yXTBdKl0ljimOJp0ljiGOJoAiriITJhYoFigWKgctDTANMw02DToNPA0+" +
 "DUENQg1CDUINQg1BDT0NOQ00SjldO10zOzFKO0o/SkFKPEo7ZzpKPkozSjRTNFM0SkI7VztrO3I7hDuOO6o7gzt+NG00YDRYNGJp" +
 "dmp9aYBohmeKZotmjGaLZodmhWqAa3RubHNkdWZ0Z3RidV13UIFMhESHL4gggxrAFsAXwBTqFNQT1BTUE9QW1BTqFuoT1BWuF9QU" +
 "1BPUGtQZ1BauF9QY1BjqGuoj1B7UHeoc6hmuH+omwDCuMq4sriGdIdQjSiJTKEInQiZCKnM2cz1zQ3NHczhzK3MncyGuHo4hriGd" +
 "Hp0ejh/AHcAdHx3AInMicyJzJWcoZyhnKDsrQi9CLmcxUzBKMEowXTRdM2cyXSo0LUo1QjQ7N0I7SkRKPUo2SkUuUS5pLnUujS6Y" +
 "LrAuwCjpLsworyOrI5wokR+FI34fdR9kH3FThVaUVppVn1SlU6tSrVKuUa9RrlGsUqVVpFadV5BYhVx7XndheWB5YnNjbmVfZlZz" +
 "UXc8aS87KDshQhOBE+oR6hHqFtQV1BbUFNQW1BXUFsAYwBTUFNQa1BjUFuoY6hjUF9Qa1BnqGOoY1BrUG9QgwCXALcArwCCuH64W" +
 "6hldHV0cZx1TJIAxgDSANYAygCWAH8AbwBjAHq4arh6uGcAb1BXAGdQdgByuHYAicyRdJlMkcylzKFMqUypnK2c1ZzNnM0IzSjRz" +
 "Mko7SjpKQko7Stka5B/jI/8j/yPpI+Ea2RPNEL0NsRqqB6IHmgWUBY4FhwWDA38DewONP59AskHAQ8dCzUHUPdw/4j7mPeg96j3q" +
 "Peo95z3iPdg+1kHSQsRCtkOpOJ45kzqVT5NPkFKKUoFWehp/Gnwfex96I3EjYyhUKEIuLSgeNBLUGdQV1BXUFdQZwBjAFdQT1BXA" +
 "GsAX6hPUFNQV6h7qHuoV6hXUGuoa6iPUJdQm1CDAHMAY6hPqF+oZcxhnIZ0rnTCdMJ0inRzUF9QW1BjAGcAdAyQDKgMxAzkDQANI" +
 "A1ADVwNfA2YDbQN0A3sDggOJA5ADlQOaA54DpAOqA68DsgO0A7YFxBr/A/8D/wP/A/8D/wP/A/8D/wP8A/QD7APlA+AD2wPyGv8b" +
 "/xn/GP8X/xf/Fv8V/xX/FP8U/xT/E/8T/xP/E/8Y/xj/GP8Y/xj/F/8W/xf/F/8X/xj/F/8X/xf/F/8Y/xn6G/YD/wP/A/8D/wP/" +
 "A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D" +
 "/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8DUANM" +
 "A0cDQgM+AzkDNAMwAywDKAMsjimOJnMlcyKAIZ0hnSxnPXNJc0xnPmc0ZzCSSJtWmFqVX5NhkmKRYJBgklqUU5dNmE+TT5RLlEOb" +
 "QJ08niqhGp4b1BvUGAMaAx0DHwMiAyUDKQMsAzADMwM3AzoDPAM+A0ADQgNDA0QDRANFA0UDRgNGA0YDRwNHA0gDSANJA0kDSgNO" +
 "GlAaUxpVFmAaYBpkGmQaYxpfH14fchOLE48TjhOLE4YThBOCE4MTfhN0E24TagNsA24DbwNxA3IDdAN1A3YDdwN4A3kDeQN6A3oD" +
 "eQN5A3gDdgN1A3MDcANtA2oDZgNiA14DWQNVAydzIYAicyhdJV0kgC6AL2ctgCiAKGclcyVzJ2c2XUddWl1wXVddRlM8UyqFQYJX" +
 "h2OEZ4JtgHB+cn1yfG9+b31ogGGDWoNcgV2AWoBWgEyISYpGijSOIo0cwBjAFsAT6hPAFdQV6hDqEdQU1BTUGdQX1B3UGK4arhfA" +
 "FMAWnR2dFa4YjhrAGp0erhquIK4dwCPAJdQf1CCuJdQnnS+ON44/jjqOMI4sgCsoMig3KDYoNig9Ljg0NzQ+KEYoR1NOU05TV11a" +
 "XUddNV0uXSlTJV0ljiGOIY4cKB0oGy4bwB+dHZ0icyFzIp0icyZzIWcdSh5TJnMpcyZTK2cpXSlzLnMmZyRdJl0tgDCALoAuZydn" +
 "KGcqXT1KTUphU29TekpeSktKQEozQi1yRm5bcW5zdXF7boJshWqHaYloh2eFaYVpfGt1bm5uaG9sa25sa2tmbFp0VndUd0l6NHsk" +
 "ex+uHa4ZrhiuFa4W1BjqF8AYwBfAF8AYwBvAEsAcrhquGJ0XrhOOHZ0anRWuFsAbnRrAGp0fwCjAJMAg1CCuJuoi6iSdK64znTmd" +
 "Mp0rnSSOJsAcwB87IzsiOypCKEooSjNnPmc+c0RzP3MtZydzIXMfrhydHK4enRWdGK4e1ByuG9QegBuOHIAigCFzH50knSVdI2ch" +
 "XSZzJ3MpgChzH3MjXShdKoAwgC9dKkI3QkdCX0J0QoRCjEJ0QmM7UjtBNDE7KmcvW0dWXV5xX4Nfi1+RXJpaoVikVqdVqVSpU6RV" +
 "plSjVJlXkVmKWoJahFiGV4hYgll/WHdaaWJlZGNlVmlAZzBkImsfnRvAGZ0VnRfUFK4UrhXAF8AYwBzAGsAWwBadIa4WnRadFcAb" +
 "wB7AFq4VnRrAGsAcwBzAG64i6hzqHMAh6h2uIq4prjCuNK4sriPUI9Qa1BzAG9QaUyBTH10ogDWANIA3gDGAI4AegB3AGMAbwBmu" +
 "EdQWwBnqHMAajhidG44ejhyOH2cjgCRzIWckgCGAK4ApgCVdJ44kZyRdKF0sXXY0hjujO4g7djtsO1I7RjsyOytnKI4tWTdMVUdj" +
 "TXg7i06dT6dPsUi8ScZHzUXTQ9hC3EHeP94/2EHaQNtA2BDbEN4Q4BDhEOET5BPlE+YT4RPYE9ATxhO7E60TpRaiFpcWhhZyFmka" +
 "XhpNGkAfNh8jIxmuGK4YrhquHcAXwBrAFcAbrhmuFZ0UwBbAG8AYwB3UFp0brhnqH9Qj1BrqF9Qa1BvUHdQkwC3ALcApwCCuG+oZ" +
 "6hvUFNQVZxpzHp0nji2dMJ0jnR6dF50a1BfUFsAPwBTqGOoa1BjUGcAcnRmdIMAkjh1zHnMhjiSOJY4iZyaOK2ctZylnKYA4Lk40" +
 "Xzv/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/xb/A/8D/wP/A/8D/wP/" +
 "A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D" +
 "/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/" +
 "A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8DLAMpAyeOIQMdAxuAHoAhnSSdIZ0gjh+OHZ0eriSAO4BLgDhzMHMgcyif" +
 "QKRQolWeW5temF+VXZZdlFeZUZpPlFGST5JKkkWWQ5c+li2aHJQbwBzAGcAWwBXqEtQU1BPAFOoW1BfAF8AbwBvAH8AdnRmuGq4X" +
 "rh6OII4enR4DIgMlAygDKwMuAzADMgM1AzcDOgM8Az8DQgNFA0gDSwNOA1EDVANWA1kDXANfA2EDYwNlA2cDaQNrA20DbwNwA3ID" +
 "dAN2DX4NgBCGEIcQhhCJEIYQfhN0E2sDaANkA2IaaRppGmMaXRpVGkoDRwNEA0IDQAM/Az0DOwM5AzYDMwMwAx6OJJ0Zcx1zHZ0j" +
 "gCedJJ0lgB6dHIAlczlzSXNKczxnLWceliaGPo5Rk1yPY4toh2uEbYJrg2yBZ4JhhFuDXYBffV19WntRgU+CTYFFhTGEIYEfrh+u" +
 "G64brhauFq4U6hrUGNQWrhauGa4YwBvAHMAewB6dHZ0ajhmdGIAcgBqdH50bnR+uI44gnSOdI4AmjiqdKZ0qwCSOJI4mwCidLYA0" +
 "gDiAQ4BDgD6AOHMxczBzJ3MhnR+OIZ0bnR5nIGcjIywjNiM7I0FdSV1OXVBdUl1IXTsuNy42LisuJC4aLhzUGtQbrhuuGa4frh2O" +
 "GYAgrh6AF44bcx2OHYAjgB5zJ44fgBmAIYAhnSWdI4AfgCJnN2dKZ1lnUGdBXTJdIF0hiDF2RX5Zfmd/bXp2d3tzfnGAbn5vgG17" +
 "bnZwcG9qbm5rcWlvaW1mZmpebVxuW21Sbz9xLW8hbSSdHq4hnSDAG50XnRWuF64b1BiuG64arhuuH64brhuuG4AfnR+OGo4bnRqd" +
 "HIAcnR2dHK4eriOOI50dnSLAKq4orijAIsAknSvUJNQnji2dM44+jj+ONo4wgCqOIsAZriCuHK4YgBmAHJ0eriM7K3M2cz5zRHNH" +
 "czFzKHMhcxyuG64ZrhjUGMAbwBjAGcAXnRaOHo4djhiuHo4jjiCAHo4fjiaOIJ0gnR1zI44ojieOKl0+XVFdZ11dXUZdNVMjUx+u" +
 "I3k0aURtWW9sb3hugWmLZZFill+ZXJhamlucWZVbkFyLW4VagVqIVI1Ui1SKUodSfFZzWXFbb1pqW1pdRVw0XSlcJ44hjiSOHI4e" +
 "jhuOGK4YwBidG50YnRmdHZ0grh6uG64hrh+OH50hjhqOGp0brhyOIY4YnRmAHYAhjh6uHq4hriDAJtQc1CTqIdQf6iauKq4xnTOd" +
 "MJ0tnSadHtQYwBzAGsAVjhquGcAfjimAM4A0gDOOKYAfjh3AGsAawBfqFdQY6hjUF9QVwBnUGp0ZwBvAGoAajiGOG44gnSKOG3Me" +
 "gByAGnMigE1TY1NjU05TQFMxUyGAJoA0I0UjXCNtH3YaihqXGqIao1auFrVPvEy/Sb4Tw0jGRsBFu0a2SLFHrRCqELRCtz+7P7o/" +
 "uT22PbI+pT2YPZJGj0eMR4lIeUpiSlBJQUU0RCxIKUgmSyGAI4Aerh47HDsZrhudIJ0fnR2dH64eriOuHq4gjh2AH44ajhWdHq4g" +
 "rhyOH8AZjh6dG64dwCjAIuobwBzqH+odwCDAJ8ArwDCuLK4nriGuFq4Z1BjUFdQVwBadHJ0knSydNJ0pnRudGNQY1BbUE+oR6g3U" +
 "FtQX1BrUGa4WrheAG50Xjh2dHJ0jnR2AGYAegCKAIY4gjidTPVP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/" +
 "A/8D/wP/A/8D/wP/A/4D+wP4A/YD/y7/K/8r/yv/K/8r/yn/Kf8p/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D" +
 "/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/" +
 "A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8DOAM2AzQD" +
 "MgMvAy0DKgMoAyUDIgMfAx0DJY42jkWOK44ajhqzMKxEr02sVKdYolmeWZ5Xm1OeTp5Ol1CTTpJIlEWURJI9lSmTGY4WnR/AHsAY" +
 "1BbUGq4TwBTAGdQYrhbAGMAZrh+uGq4dgCWuIwMnAysDLwMzAzcDPANAA0QDSANMA08DUgNVA1cDWQNcA14DYANjA2UDZwNoA2oD" +
 "agNrA2sDawNrA2oDagNpA2gDZwNlA2QDYgNgA14DXQNbA1kDVwNVA1MDUQNQA08DTgNMA0sDSgNJA1JTU1NSXVhdS1NEU0MDQwNF" +
 "KEQoRyNCI0EDQANAAz8DPgM9AzwDOwM5AxmdE50bjhaOHq4griCuG50bnR+AMoBBgDyAK4AXcx2pLJpCnlKeWZhgk2SPZYtlimOI" +
 "X4pbi1iEXIBcflp7UoBQgE9+SoA7gSZ9G4kZnSOuIK4bwBidHJ0WnRTAGsAawBzUGZ0anR6dHJ0enSGdIoAijiGAH44dgB2OIGck" +
 "cyeOIXMkXSJdJl0qcyyAKYApZyqANI40jjOuKq4ngCmALa4rgCxnMnM7cz9zSnNKc01zQnM/ZzhzM2ctZyJdJ44gnRuOHY4eZyOd" +
 "IWciZytnMGc2Zz5dTGdJZ0RnOWcyNCk0LTsvOyk7GkIcwBedH8AWnRudGp0UnRmdHZ0ZnRuOHq4XjhmOIq4kriCuGK4igDJzQnM6" +
 "czBzHXMZlx+bM41IkFqQYYlrhHB/c3pyenZ3cndud2p4ZXBsbG5rbWpoaWFrYGtealxpUGw8aypoIGMgjiSdJZ0gjh2OHq4djhiu" +
 "GJ0ZnRvAG44cnR6dHY4inSOdHp0inSedKoAjgCGOHF0dgB1dI44ojiSOHYAnnSadJnMnjiWOJa4ncydzKp0rriVzKcAtwCnAJoAu" +
 "jjSOOI4+gD+APIA7gDCAK4AhgB2dGq4UjhquG50drh+AIoApczhzO3M8gDyALnMjSiRKHkoV1BfqGdQX1BTAGK4UrhWuF64Wjhiu" +
 "F50cnRyuIa4VnRuOJa4jrhyuLHNBc1pzO3MrcyCdIMAdjjJ6RIBXgmaAcXl7c4JuhmmFaYtlh2WDZIBjfGSCXIVYiFeIU4ZSf1R4" +
 "V3ZXdFd1VGxVXVhIVzdSLVAnSi6AK4AlgCeAIF0hnR2AHcAbnRyOHY4gjh6OI44gjiCOJo4gnSmOG44fZyaAJoAkcyFzH4AdXSSO" +
 "KY4scyBzJJ0gZySAIo4iriSdLZ0qwCnAIdQp1CPUIq4lnSudM50zrjedMZ0tjieOIY4awBjAFMAZwBquFsAZjiGOKY4zjjmOMo4e" +
 "XRpdFuoUwA7qDuoU1BTUGNQVrhiuGdQYrhyuFp0brh+uHK4YjhaOGI4erj9nSmdKczdzIp0jNDw0TS5eLmIoXXZvV3xti2WUYJxa" +
 "m1qkVqRSoVKfU5xQmFGjSapFsEOyP7I/sj6oQJ9AnEKbQppBm0CZQI1BfERpQlVARz89PjY5NDgxOS87KictJy0nLCcpKCQjISgg" +
 "gB+AJIAhgCCAI4AljiiOIY4njh+OHI4kgCeAJGcgcx9nH50fjhqAInMirh6dH50inSHAI64sriTUH64k6iDqIdQfwCeuLK4xrjOu" +
 "LK4mriKdFtQW1BPUF9QT1BauFp0mnSudKp0pnRiuE64R1BHUEOoO6hXqFcAW6hfAFMAVnRWuGq4YrhbAGsAewBWdF44hriSuKWeK" +
 "A40DkAOSA5QDlgOYA5oDmwOcA6dVtE63ScNIyETHRMVDxUHFPsU53jTpMvQx+yz/LP8r/yr/KfUs9SD8Hvoe8R7hLeEr5CviLNgs" +
 "yi3FA8YDxwPHA8YDxQPEA8EDvwO9A7sDuAO2A7UDswOxA68DrAOqA6cDpQOiA58DnAOZA5YDkwOQA40DigOHA4MDgAN8A3gDcwNv" +
 "A2sDZwNjA2ADXQNZA1YDUwNPA0wDSANFA0EDPgM7AzkDNwM2AzUDNAM0AzQDNAM1AzUDNgM3AzcDOAM5AzwDPwNCA0UDSANLA04D" +
 "UQNUA1cDWgNdA2ADZANoA2wDcQN4EHoQfgOCA4YD6wPpA+cD5QPjA+ED4APeA9wD2wPZA9cD1QPTA9EDzgPMA8kDxwPGA8QDwwPC" +
 "A8EDwAO/A78DvgO+A74DvwO/A8ADwQPDA8QDxgPIA8oDzAPNA88D0QPSA9MD0wPUA9QD1QPWA9cD2QPbA94D4QPjA+YD6APqA+wD" +
 "7gPwA/ID9AP3A/kD+wP8A/0D/QP9A/0D/QP+A/4D/gP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/" +
 "A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP8A/kD9wP0A/ID8APtAxbAEq4WrheuHq4b1Bmu" +
 "F8AjnTOdNJ0fjhjqGLsprT6uTK1VpVqeXJhdllyVWJRUk1aHWIVXg1GET4JOgEqAPYAmehyFGW4dnSOdHp0enReOHMAYwBnAFp0a" +
 "nRyOHsAdjiGOH44mjiKOKF0nXSyOLWcnZyNKJUInSidKNFM0UzRzLXMuSjRKMYAxSjhTM2c0Zy9KMlM2c0NzPnM2nTSOM1MyZzVn" +
 "Ml0zXTJdNnM9Z0RnR2dRZ1BnWWdPZ0tnQ2c7XThdMV0pBSkFKAUnBSYFJAUlriFzI3MsczFzPHM6czpzNHMocyhKJEokQiBTHVMb" +
 "1BHUF64VrhDAFcAYrhfAHMAUrhmuGsAcwBnAHo4tjkiOLY4djhSuGaIsoEGgUaFbmGOQZ4lnh2mCZYRig11+ZnRnbmZsYHBdbl1t" +
 "XWpWbEVrLmUhYCJxHnMkjimOJI4jjh6AIoAggBuuGjscnR2AHoAegCGAIIAlgCSAKYAkjiuAK1MtUzZnLWcvcyhdJkInQipCKHM1" +
 "UzJzK1MkZyqAMUowSjFdMnMucyxzMoA9gDWAM50ogCtzLq4rgCuOK44wjjWAPoA/gEGARYA8czaANHMwcyRzG64XcxyuGZ0ZgCDA" +
 "HIAfgCiAM4A2gDaOK4AeUxpTHV0ZXRbqEeoUwBPAFsAVwBHAGcAWrhjAHcAWwBOuG8AewB2OL45DjjCOII4Xrh3UJ5I6f0uWWo5n" +
 "iG+Ac3l2d3Zyc3Fxb21rd2J7X3taeFtzXHFbcll0Vm5WY1dQVzlRLE0pRCtdJmcsgC2ALIAscyNzICgkcyUuJS4jLiAoIigkKCUo" +
 "IygkcyVzKXMscyqAKYAvcy2AL4AvXTBKMl0zXSxTK0ojSiZzK3MsXTVdNF0rjiaOJ1MrUy1nJ4AqjjaOMY4sriXALMAowCedJIAp" +
 "nTCdM443jjqOOo4zjiqOJY4dwBrAF8AVwBbAH9Qb1BqdJI4tjjSdJ50cnRhnE2cP6g7qF+oS6hfqFsAW6hOuGMAVwBfAFcAU1BvU" +
 "Fa4ZrjOAO44yjiGOJko4QjY7O3VIi15pa4F4doFtg2qIZIZihWGDYI5Slk+aSZtHlkiRSZBIkkaUQpdBkEGHQ3dCYUBNPEA3QBtC" +
 "G0EaPxs7GjgWOBY4FjkTOhM8EzsTPBM6EzkWOxY6FjgWNxY3GjgaNRoyHzAfLx8xczAfMB8tgDOAKh8oXTJdMEowSi1dKV0kUyeA" +
 "L4AsgC9nKGcfZx9nKI4pcyadMZ0swCOAK9Ql1CKuH44lriuuLq4ynTCdKZ0nnSOdGtQY1BPUE9QU1BrqGa4grimuMK4erhauFeoN" +
 "6gmdD+oR1BHUE9QT1A/UFNQWwBLAF9QW1BjUGq4brhmuHsD/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D" +
 "/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/" +
 "A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D" +
 "/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/" +
 "A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D" +
 "/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/" +
 "A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D" +
 "/wP/A/8D/wP/A/8D/wP/A/8D/wP/A20DawNqA2kDaQNqA2sDbANuA3EDcwN1A3cDeAN5A3kDeQN4A3cDdgN0A3MDcwNzA3MDdQN2" +
 "A3gDegN9A38DgQODA4UDhwOJA4oDiwOMA40DjgOOA48DjwOQA5ADkAOQA5ADkQORA5EDkQORA5EDkAOQA48DjwOOA44DjgOPA48D" +
 "kAORA5IDlAOVA5cDmAOaA5sDnAOdA54DngOfA6ADoQOiA6MDpAOmA6cDqQOqA6sDqwOrA6oDqAOmA6QDoAOcA5cDkgONA4cDgwN/" +
 "A3sDeAN3A3UDdANzA3MDcwNzA3QDdAN2A3cDeAN6A3sDfAN9A30DfAN6A3gDdgNzA3EDbwMRwBXAFtQWwBOuJa4zriOuFtQTwSKw" +
 "M7VGtlGrWKFbmF6UW5NYkVmFXn5delh5V3dXcVVyUH49fSZ9Ip0gcyFzIYApjiqOKY4hnSCdJJ0cnR+OG4AecyBzI3MncylzKnMt" +
 "Li4uL3MzNDY0PTRCOz9CPTs+Sjw0Ozs7KD0oPig+KEQoPShBO0s7RUJCOzgjOiM7KD40RjRHNENKQUI4NDNCOnNCcz5zOVM1SjCu" +
 "MZ0zUzGAL2cwgDRzPIA9c0KAQ3NGc0FzN3Mxcy5zKwMqAykDKAMmAyQDIgMgAyKOLo4vnSudH44ZcxhnF3MScxDUEdQV1A/UE9QV" +
 "1BTUFtQW1BnqFdQYwBydMJ0tnRydF+oaZyqaOKtKq1ieYZJjjGiFZIJjgmdxbGlsaWhmZmVoYmpdZF5caklrMmoohSldJ10pIy5z" +
 "NHMzFjYWORY9FjsWOhY5FjcWMxYtFikTJhApZypnKWcvZy9nN10zXTVdNmczZzhdPSM7KEEoRDRINElKRS5CLkEuQDs5LjkuNy46" +
 "LjtdO0JGQkBCOUIwQi1CLkI1Qj1COFMxgDyAN4AvXStdLa4ugCpnKI4ojjCONZ04jj6OQY41jjCOKI4ijhiOFsAa1BSdFa4Xrhmd" +
 "J50qnSquHZ0XcxSAEoAO6hDqEeoQ1BLUDsAT1BXUE9QX6hjqEcAVwLgDugO8A78DwQPDA8YDyAPLA84D0gPWA9oD3gPhA+UD5wPq" +
 "A+wD7gPwA/ID9AP2A/kD/QP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D" +
 "/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/kD8APoA+ED2gPU" +
 "A88DywPIA8UDwgPAA74DvAO6A7cDtQOyA7ADrgOtA60DrAOtA60DrgOuA68DrwOvA68DrwOuA64DrgOuA68DsAOyA7QDtgP/A/8D" +
 "/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/" +
 "A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D" +
 "/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/" +
 "A/8D/wP/A/8D/wP/A/8D/wP/A/8D/wP/A/8D"
 // BAKE:END
;

export function loadLakeHorizon(){
 if(!headwallSurveyEnabled)return legacy.loadLakeHorizon();
 if(typeof atob!=='function')return makeLakeHorizon();
 const {nx,nz,angles}=lakeHorizonGrid, count=nx*nz*angles;
 const rg=atob(stone?.near||packedHorizon);
 if(rg.length!==count*2)throw new Error('Lake skyline bake has the wrong dimensions');
 const rgba=new Uint8Array(count*4);
 for(let i=0;i<count;i++){
  rgba[i*4]=rg.charCodeAt(i*2);
  rgba[i*4+1]=rg.charCodeAt(i*2+1);
  rgba[i*4+3]=255;
 }
 return rgba;
}

export function sampleLakeHorizon(bytes,px,pz,angle){
 const {x,z,w,h,nx,nz,angles}=lakeHorizonGrid;
 const u=clamp((px-x)/w,0,1)*(nx-1),v=clamp((pz-z)/h,0,1)*(nz-1);
 const q=((angle/TAU)%1+1)%1*angles;
 const i=Math.min(nx-2,Math.floor(u)),j=Math.min(nz-2,Math.floor(v)),a=Math.floor(q)%angles;
 const read=(i,j,c)=>mix(bytes[((j*nx+i)*angles+a)*4+c],bytes[((j*nx+i)*angles+(a+1)%angles)*4+c],q-Math.floor(q))/255;
 const blend=c=>mix(mix(read(i,j,c),read(i+1,j,c),u-i),mix(read(i,j+1,c),read(i+1,j+1,c),u-i),v-j);
 return [blend(0)*SCALE,blend(1)*3450];
}
