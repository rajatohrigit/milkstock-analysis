import {aggregate,stats,validDate,dateIso,DAY,type Row,type Recon} from './engine';
export type Point={date:string;value:number;count:number;days:number};
export function dailyGroups(daily:Point[]){
 const names=['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];
 return names.map((name,i)=>{const vals=daily.filter(d=>(new Date(d.date).getUTCDay()+6)%7===i).map(d=>d.value),s=stats(vals);return {name,days:vals.length,total:s?.sum??0,average:s?.mean??null}}).filter(d=>d.days);
}
export function dailyMonthTrend(monthly:Point[]){
 if(monthly.length<2)return null;
 const previous=monthly.at(-2)!,current=monthly.at(-1)!;
 const prev=previous.value/previous.days,now=current.value/current.days;
 const [py,pm]=previous.date.split('-').map(Number),[cy,cm]=current.date.split('-').map(Number);
 return Math.abs(prev)>1e-12&&cy*12+cm-py*12-pm===1?{previous,current,prev,now,change:(now-prev)/Math.abs(prev)*100}:null;
}
export function linearForecast(daily:Point[]){
 if(daily.length<3)return null;const first=Date.parse(daily[0].date),last=Date.parse(daily.at(-1)!.date);
 const xs=daily.map(d=>(Date.parse(d.date)-first)/DAY),ys=daily.map(d=>d.value),xMean=stats(xs)!.mean,yMean=stats(ys)!.mean,den=xs.reduce((s,x)=>s+(x-xMean)**2,0);
 if(!den)return null;const slope=xs.reduce((s,x,i)=>s+(x-xMean)*(ys[i]-yMean),0)/den,intercept=yMean-slope*xMean;
 const residual=Math.sqrt(ys.reduce((s,y,i)=>s+(y-(intercept+slope*xs[i]))**2,0)/(ys.length-2)),nonnegative=ys.every(y=>y>=0);
 const clamp=(v:number)=>nonnegative?Math.max(v,0):v;
 const history=daily.map((p,i)=>({date:p.date,actual:p.value,average:stats(ys.slice(Math.max(0,i-6),i+1))!.mean,trend:clamp(intercept+slope*xs[i]),forecast:null as number|null,band:null as [number,number]|null}));
 const future=Array.from({length:30},(_,i)=>{const center=clamp(intercept+slope*((last-first)/DAY+i+1));return {date:dateIso(last+(i+1)*DAY),actual:null,average:null,trend:null,forecast:center,band:[clamp(center-residual),clamp(center+residual)] as [number,number]}});
 const horizon=(n:number)=>{const pts=future.slice(0,n);return {total:pts.reduce((s,d)=>s+d.forecast,0),low:pts.reduce((s,d)=>s+d.band[0],0),high:pts.reduce((s,d)=>s+d.band[1],0)}};
 return {slope,residual,history,future,horizon,recent:[7,14,30].map(n=>({n,observations:Math.min(n,ys.length),mean:stats(ys.slice(-n))!.mean}))};
}
export function coverage(rows:Row[],dateKey:string,daily:Point[]){const dates=[...new Set(rows.map(r=>validDate(r,dateKey)).filter((x):x is string=>!!x))].sort();return {first:dates[0],last:dates.at(-1),dates:dates.length,active:daily.length,observations:daily.reduce((s,d)=>s+d.count,0)}}
export function flowPeriods(recon:Recon[],period:'day'|'week'|'month'|'year'){
 let map=new Map<string,{date:string;purchase:number;issue:number;pDays:number;iDays:number;net:number}>();
 for(const f of recon){const date=period==='day'?f.date:period==='month'?f.date.slice(0,7):period==='year'?f.date.slice(0,4):dateIso(Date.parse(f.date)-((new Date(f.date).getUTCDay()+6)%7)*DAY);const g=map.get(date)||{date,purchase:0,issue:0,pDays:0,iDays:0,net:0};g.purchase+=f.purchase;g.issue+=f.issue;g.pDays+=Number(f.leftCount>0);g.iDays+=Number(f.rightCount>0);g.net+=f.gap;map.set(date,g)}
 return [...map.values()].sort((a,b)=>a.date.localeCompare(b.date));
}

/** Quantitative comparisons use aggregated calendar-date amounts, not individual transaction rows. */
export function seriesProfile(daily:Point[]){
 const sorted=[...daily].sort((a,b)=>a.date.localeCompare(b.date)),values=sorted.map(d=>d.value),summary=stats(values);if(!summary)return null;
 const quantile=(p:number)=>{const v=[...values].sort((a,b)=>a-b),i=(v.length-1)*p,l=Math.floor(i);return v[l]+(v[Math.ceil(i)]-v[l])*(i-l)};
 const peak=sorted.filter(d=>d.value===summary.max),low=sorted.filter(d=>d.value===summary.min);
 // Rolling mean of seven calendar days only where all seven dates have a recorded quantity.
 const rolling=sorted.map((d,i)=>{const window=sorted.slice(Math.max(0,i-6),i+1);const complete=window.length===7&&Date.parse(d.date)-Date.parse(window[0].date)===6*DAY;return {...d,average:complete?stats(window.map(x=>x.value))!.mean:null}});
 // Compare non-overlapping seven-day windows ending on successive recorded calendar dates.
 const drops=rolling.flatMap((d,i)=>{if(i<7||d.average===null)return [];const previous=rolling[i-7];if(previous.average===null||Date.parse(d.date)-Date.parse(previous.date)!==7*DAY||Math.abs(previous.average)<1e-12)return [];const change=(d.average-previous.average)/Math.abs(previous.average)*100;return [{start:dateIso(Date.parse(d.date)-6*DAY),end:d.date,previous:previous.average,current:d.average,change}]});
 const strongestDrop=[...drops].filter(d=>d.change<0).sort((a,b)=>a.change-b.change||b.end.localeCompare(a.end))[0]??null;
 const latest=drops.at(-1)??null;
 type Decline={start:string;end:string;from:number;to:number;steps:number};let decline:Decline|null=null;let current:Decline|null=null;
 for(let k=1;k<rolling.length;k++){const a=rolling[k-1],b=rolling[k];if(a.average!==null&&b.average!==null&&Date.parse(b.date)-Date.parse(a.date)===DAY&&b.average<a.average-1e-9){const run=current as Decline|null;current=run?{start:run.start,from:run.from,end:b.date,to:b.average,steps:run.steps+1}:{start:a.date,end:b.date,from:a.average,to:b.average,steps:1};if(!decline||current.steps>decline.steps)decline=current}else current=null}
 return {summary,p10:quantile(.1),p90:quantile(.9),cv:Math.abs(summary.mean)>1e-12?summary.std/Math.abs(summary.mean)*100:null,range:summary.max-summary.min,peak,low,rolling,strongestDrop,latest,decline};
}
export function pairedCorrelation(recon:Recon[]){
 const comparable=recon.filter(r=>r.leftCount>0&&r.rightCount>0);
 if(comparable.length<3)return null;
 const sx=stats(comparable.map(r=>r.purchase))!,sy=stats(comparable.map(r=>r.issue))!;
 if(!sx.std||!sy.std)return null;
 const r=comparable.reduce((a,g)=>a+(g.purchase-sx.mean)*(g.issue-sy.mean),0)/(comparable.length*sx.std*sy.std);
 return {r:Math.max(-1,Math.min(1,r)),count:comparable.length};
}
export function histogram(daily:Point[]){
 const s=stats(daily.map(d=>d.value));if(!s)return [];
 if(s.min===s.max)return [{label:String(s.min),count:s.count,low:s.min,high:s.max}];
 const bins=Math.min(9,Math.max(4,Math.ceil(Math.sqrt(s.count)))),width=(s.max-s.min)/bins;
 const out=Array.from({length:bins},(_,i)=>{const low=s.min+i*width,high=i===bins-1?s.max:s.min+(i+1)*width;return {label:fmtRange(low,high),count:0,low,high}});
 daily.forEach(d=>{out[Math.min(bins-1,Math.floor((d.value-s.min)/width))].count++});return out;
}
const fmtRange=(a:number,b:number)=>Number(a.toFixed(2))+'–'+Number(b.toFixed(2));
