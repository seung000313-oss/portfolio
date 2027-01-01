export const leftProfile={worldWidth:.56,width:.28,torso:.47,head:.75};
const point=(x,y,z,v=1)=>({x,y,z,v});
const unit=a=>{const n=Math.hypot(...a);return a.map(x=>x/n*.28)};
export function leftFixture(kind='ready',progress=0,{zoom=1,shift=[0,0,0],right=false,missing=false}={}){
 const q=Math.max(0,Math.min(1,progress));
 const mix=(a,b)=>a.map((x,i)=>x+(b[i]-x)*q);
 let upper,fore;
 if(kind==='idle'){upper=[-.04,-1,0];fore=[.05,-1,0]}
 else if(kind==='wide'){upper=[-1,0,0];fore=[-1,0,0]}
 else if(kind==='pitch'){upper=mix([-.8,.35,.55],[.7,-.4,-.7]);fore=mix([-.4,.8,.45],[.8,-.45,-.8]);}
 else if(kind==='swing'){upper=mix([-.8,-.4,.5],[.8,-.15,-.6]);fore=mix([.45,.8,.3],[.9,.05,-.3]);}
 else {upper=[-.8,-.4,.5];fore=[.45,.8,.3];}
 const e=unit(upper),f=unit(fore),w=e.map((x,i)=>x+f[i]);const solid={},flat={};
 for(const [k,v] of Object.entries({ls:[0,0,0],le:e,lw:w})){
   solid[k]=point(...v.map((x,i)=>x+shift[i]),missing&&k==='lw'?0:1);
   flat[k]=point((v[0]+shift[0])*.5*zoom,(v[1]+shift[1])*.5*zoom,v[2]+shift[2],solid[k].v);
 }
 if(right){solid.rs=point(.4,.2,0);solid.re=point(.5,.4,.1);solid.rw=point(.7-q,.5-q,q);flat.rs=solid.rs;flat.re=solid.re;flat.rw=solid.rw}
 return {core:!missing,all:!missing,leftOnly:true,profile:leftProfile,flat,solid,rawSolid:solid};
}
