import React,{useState} from 'react'
import {Area,Bar,ComposedChart,CartesianGrid,Line,ResponsiveContainer,XAxis,YAxis,Tooltip,ReferenceLine,LabelList} from 'recharts'
import {stats,fmt,DAY,dateIso,type Recon} from './engine'
import {type Point,linearForecast} from './business'
const date=(s:string)=>new Date(s+'T00:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'short',timeZone:'UTC'})
const mean=(a:number[])=>stats(a)?.mean
const delta=(a:number,b:number)=>Math.abs(b)>1e-9?(a-b)/Math.abs(b)*100:null
const change=(a:number,b:number)=>{const d=delta(a,b);return d===null?'No % base':(d>0?'+':'')+fmt(d,1)+'%'}
const tick={fontSize:12,fill:'#617566'}
export function Pulse({daily,metric,v,unit}:{daily:Point[],metric:string,v:(n?:number)=>string,unit:string}){
 const [range,set]=useState(30)
 if(!daily.length)return null
 const end=Date.parse(daily.at(-1)!.date),start=end-(range-1)*DAY
 const window=daily.filter(d=>Date.parse(d.date)>=start),prior=daily.filter(d=>Date.parse(d.date)>=start-range*DAY&&Date.parse(d.date)<start)
 const a=stats(window.map(d=>d.value))!,b=stats(prior.map(d=>d.value))
 const lookup=new Map(daily.map(d=>[d.date,d.value]))
 const data=Array.from({length:range},(_,i)=>{const t=start+i*DAY;const week=Array.from({length:7},(_,j)=>lookup.get(dateIso(t-j*DAY))).filter((n):n is number=>n!==undefined);return {day:dateIso(t),actual:lookup.get(dateIso(t))??null,average:week.length===7?mean(week):null}})
 const peak=window.find(d=>d.value===a.max)!
 const diff=b?delta(a.mean,b.mean):null
 return <section className="panel pulse"><div className="pulse-head"><div><h2>{metric} trend {unit&&'· '+unit}</h2><p>{date(dateIso(start))} – {date(dateIso(end))} · {window.length} recorded days</p></div><div className="segments">{[7,30,90].map(n=><button key={n} aria-pressed={n===range} onClick={()=>set(n)}>{n}D</button>)}</div></div>
 <div className="chartkey"><span>Daily total</span><span>7-day average</span>{b&&<span>Previous period average</span>}</div>
 <div style={{height:255}}><ResponsiveContainer><ComposedChart data={data} margin={{top:10,right:16,bottom:4,left:0}}><defs><linearGradient id="wash" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#a6c961" stopOpacity={.52}/><stop offset="100%" stopColor="#d5e7b3" stopOpacity={.08}/></linearGradient></defs><CartesianGrid vertical={false} stroke="#e0e8d8" strokeDasharray="3 4"/><XAxis dataKey="day" tickFormatter={date} tick={tick} tickLine={false} axisLine={false} minTickGap={22}/><YAxis tick={tick} width={52} axisLine={false} tickLine={false}/><Tooltip formatter={n=>v(Number(n))} contentStyle={{borderRadius:12}}/><Area dataKey="actual" name="Daily total" stroke="#83a746" strokeWidth={1.8} fill="url(#wash)" dot={{r:range<=30?3:1.6,fill:'#fbfff4'}} isAnimationActive={false}/><Line dataKey="average" name="7-day average" stroke="#174434" strokeWidth={3} dot={false} isAnimationActive={false}/>{b&&<ReferenceLine y={b.mean} stroke="#be743e" strokeDasharray="6 4" ifOverflow="extendDomain"/>}</ComposedChart></ResponsiveContainer></div>
 <div className="readout"><div>Daily average<strong>{v(a.mean)}</strong></div><div>Previous {range} days<strong>{v(b?.mean)}</strong></div><div>Change<strong>{b?change(a.mean,b.mean):'—'}</strong></div><div>Peak · {date(peak.date)}<strong>{v(a.max)}</strong></div></div>
 <p className="takeaway">{b?'The daily average '+(diff===0?'held steady':a.mean>b.mean?'rose':'fell')+' from '+v(b.mean)+' to '+v(a.mean)+'. We compared '+a.count+' recorded days with '+b.count+' in the previous '+range+' days.':'Choose a shorter window or include earlier dates to compare with the previous period.'} The dark line smooths out daily changes using seven consecutive days. Gaps are left open.</p></section>
}
export function Drivers({daily,metric,v}:{daily:Point[],metric:string,v:(n?:number)=>string}){
 const end=Date.parse(daily.at(-1)?.date||''),lookup=new Map(daily.map(d=>[d.date,d.value]))
 const pairs=Array.from({length:7},(_,i)=>{const t=end-(6-i)*DAY,now=dateIso(t),then=dateIso(t-7*DAY),a=lookup.get(now),b=lookup.get(then);return {now,then,a,b,diff:a!==undefined&&b!==undefined?a-b:null}}).filter(d=>d.diff!==null)
 if(!pairs.length)return <section className="panel">Include two weeks of dated values to compare matching weekdays.</section>
 const sorted=[...pairs].sort((a,b)=>Math.abs(b.diff!)-Math.abs(a.diff!)),top=sorted[0],net=pairs.reduce((n,p)=>n+p.diff!,0),max=Math.abs(top.diff!)||1
 return <section className="panel pulse"><h2>Which days explain the change in {metric.toLowerCase()}?</h2><p>Latest week ending {date(dateIso(end))} compared with the same weekdays one week earlier · {pairs.length} matched days</p>
 <div className="drivers">{pairs.map(d=><div key={d.now} title={d.then+' to '+d.now}><b>{date(d.now)}</b><span>{v(d.b)} → {v(d.a)}</span><div><i style={{width:Math.abs(d.diff!)/max*49+'%',...(d.diff!<0?{right:'50%',background:'#bd7444'}:{left:'50%'})}}/></div><strong>{d.diff!>0?'+':''}{v(d.diff!)}</strong></div>)}</div>
 <p className="takeaway">Across matched days, {metric.toLowerCase()} {net===0?'was unchanged':(net>0?'rose by ':'fell by ')+v(Math.abs(net))} overall. {top.diff!==0&&<>The largest shift was on {date(top.now)}, from {v(top.b)} on {date(top.then)} to {v(top.a)}. Check the schedule and delivery records for those dates.</>}</p></section>
}
export function ForecastCheck({daily,v}:{daily:Point[],v:(n?:number)=>string}){
 if(daily.length<21)return null
 const train=daily.slice(0,-7),test=daily.slice(-7),fc=linearForecast(train)!
 if(fc.future[6].date!==test[6].date)return null
 const data=test.map((d,i)=>({date:date(d.date),actual:d.value,estimate:fc.future[i].forecast}))
 const error=mean(data.map(d=>Math.abs(d.estimate-d.actual)))!,baseline=mean(train.slice(-7).map(d=>d.value))!,simple=mean(test.map(d=>Math.abs(baseline-d.value)))!
 return <section className="panel pulse"><h2>How close was the estimate?</h2><p>We set aside the last seven days and used only earlier records to predict them.</p><div className="chartkey"><span>Actual</span><span>Estimate</span></div><div style={{height:220}}><ResponsiveContainer><ComposedChart data={data}><CartesianGrid vertical={false} stroke="#e1e9dc"/><XAxis dataKey="date" tick={tick}/><YAxis width={52} tick={tick}/><Tooltip formatter={n=>v(Number(n))}/><Bar name="Actual" dataKey="actual" fill="#9db962" radius={[5,5,0,0]} maxBarSize={48}/><Line dataKey="estimate" name="Estimate" stroke="#174434" strokeWidth={3}/></ComposedChart></ResponsiveContainer></div><p className="takeaway">The trend estimate was off by {v(error)} per day on average. Using the previous seven recorded days’ average would have been off by {v(simple)}. {simple<error?'The simpler average worked better this week. Compare both before ordering.':'The trend was at least as close this week.'} One week cannot guarantee future results.</p></section>
}
