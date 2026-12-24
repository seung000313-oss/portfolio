// 같은 씨앗이면 같은 경기가 나온다
export function rng(seed=1){let s=seed>>>0||1;const r=()=>{s=(s+0x6D2B79F5)>>>0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};r.n=()=>Math.sqrt(-2*Math.log(1-r()))*Math.cos(6.2831853*r());r.pick=a=>a[r()*a.length|0];return r}
