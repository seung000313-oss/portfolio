export const KEY='portfolio-world-v1',STOPS=['jamsil','sangam','hall','korea','union','misa','ddp','yeouido','ptstation','baedari'];
export const DEF={v:1,stamps:{},best:{},set:{link:false,q:'auto',vol:.7,hour:14},at:null};
// 저장된 값이 깨졌어도 쓸 수 있는 것만 살린다
export function clean(j){const d=structuredClone(DEF);if(!j||typeof j!=='object')return d;for(const k of STOPS)if(j.stamps&&j.stamps[k]===true)d.stamps[k]=true;for(const k in j.best||{})if(Number.isFinite(j.best[k])&&STOPS.includes(k))d.best[k]=j.best[k];const s=j.set||{};d.set.link=s.link===true;if(['auto','high','mid','low'].includes(s.q))d.set.q=s.q;if(s.vol>=0&&s.vol<=1)d.set.vol=s.vol;if(s.hour>=0&&s.hour<24||s.hour==='now')d.set.hour=s.hour;const a=j.at;if(a&&['seoul','pyeongtaek'].includes(a.id)&&Number.isFinite(a.x)&&Number.isFinite(a.z)&&Math.abs(a.x)<18000&&Math.abs(a.z)<9000)d.at={id:a.id,x:a.x,z:a.z};return d}
export const load=s=>{try{return clean(JSON.parse(s))}catch{return clean(null)}};
