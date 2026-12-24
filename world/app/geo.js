/* 고도 격자와 좌표 변환. 화면과 작업자가 같은 함수를 쓴다. */
export async function gunzip(b){return new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()}
export function decodeHeights(M,buf){const w=M.nx*50+1,h=M.ny*50+1,n=w*h,d=new Int16Array(buf),o=[new Float32Array(n),new Float32Array(n)];
 for(let k=0;k<2;k++)for(let y=0;y<h;y++){let a=0;for(let x=0;x<w;x++){a=(a+d[k*n+y*w+x])&65535;o[k][y*w+x]=a/50-50}}return o}
export function grid(M,h,wl){const W=M.nx*50+1,Hn=M.ny*50+1,cl=(v,m)=>v<0?0:v>m?m:v;const g=(x,y)=>h[cl(y,Hn-1)*W+cl(x,W-1)],w=(x,y)=>wl[cl(y,Hn-1)*W+cl(x,W-1)];
 return{g,w,W,Hn,h,wl,at(x,z){const u=cl((x+M.nx*500)/20,W-1.001),v=cl((z+M.ny*500)/20,Hn-1.001),j=u|0,i=v|0,a=u-j,b=v-i,h00=g(j,i),h10=g(j+1,i),h01=g(j,i+1);return a+b<1?h00+(h10-h00)*a+(h01-h00)*b:(p=>p+(h01-p)*(1-a)+(h10-p)*(1-b))(g(j+1,i+1))},
  water(x,z){return w(cl(Math.round((x+M.nx*500)/20),W-1),cl(Math.round((z+M.ny*500)/20),Hn-1))}}}
export const toLocal=(M,lon,lat)=>[(lon-M.lon)*M.kx,-(lat-M.lat)*M.ky];
export const toLonLat=(M,x,z)=>[x/M.kx+M.lon,-z/M.ky+M.lat];
