import * as XLSX from 'xlsx';
import Papa from 'papaparse';
export type Raw = string | number | boolean | Date | null | undefined;
export type Sheet = {name:string;matrix:Raw[][]};
export type Kind = 'numeric'|'date'|'categorical'|'text';
export type Cell = {raw:Raw; value:string|number|null; unit:string; invalid?:boolean};
export type Column = {key:string; name:string; kind:Kind; missing:number; invalid:number; unique:number; units:string[]};
export type Row = {id:number; cells:Record<string,Cell>};
export type Dataset = {name:string;columns:Column[];rows:Row[];header:number;sourceRows:number;warnings:string[]};
export type Anomaly = {row:number;type:string;column:string;detail:string;severity:'Review'|'Missing'|'Notice'};
export type Stats = {count:number;sum:number;mean:number;median:number;min:number;max:number;std:number;q1:number;q3:number};
export const DAY=86400000;
export const display=(v:unknown)=>v===null||v===undefined?'':v instanceof Date?Number.isNaN(+v)?'':v.toISOString().slice(0,10):String(v).trim();
export const blank=(v:Raw)=>v===null||v===undefined||typeof v==='string'&&v.trim()==='';
export const keyName=(s:string)=>s.toLowerCase().replace(/[^a-z0-9]/g,'');
export const fmt=(v:number|null|undefined,d=2)=>typeof v==='number'&&Number.isFinite(v)?v.toLocaleString('en-IN',{maximumFractionDigits:d}):'—';
export const dateIso=(n:number)=>new Date(n).toISOString().slice(0,10);
export function parseDate(v:Raw,order:'DMY'|'MDY'='DMY'):string|null{
 if(v instanceof Date)return Number.isFinite(+v)?dateIso(+v):null;
 const s=display(v); if(!s)return null;
 if(typeof v==='number'||/^\d{5}(?:\.\d+)?$/.test(s)){const n=Number(v);return n>=20000&&n<=80000?dateIso(Date.UTC(1899,11,30)+Math.floor(n)*DAY):null}
 let mt=s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:[T ].*)?$/),y:number,m:number,d:number;
 if(mt){y=+mt[1];m=+mt[2];d=+mt[3]}else{
 mt=s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2}|\d{4})$/);if(mt){let a=+mt[1],b=+mt[2];y=+mt[3];if(y<100)y+=y<70?2000:1900; const dm=a>12||b<=12&&order==='DMY';d=dm?a:b;m=dm?b:a}
 else {if(!/\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b/i.test(s)||! /\d{4}/.test(s))return null;const t=Date.parse(s+' UTC');return Number.isFinite(t)?dateIso(t):null}}
 const t=Date.UTC(y,m-1,d),dt=new Date(t);return dt.getUTCFullYear()===y&&dt.getUTCMonth()===m-1&&dt.getUTCDate()===d?dateIso(t):null;
}
export function numberCell(v:Raw):{value:number;unit:string}|null{
 if(typeof v==='number')return Number.isFinite(v)?{value:v,unit:''}:null;
 if(typeof v!=='string')return null;
 let s=v.trim();if(!s)return null;
 let neg=false;if(/^\(.*\)$/.test(s)){neg=true;s=s.slice(1,-1).trim()}
 let pre=s.match(/^([$€£₹])\s*/)?.[1]||'';if(pre)s=s.slice(pre.length).trim();
 let m=s.match(/^([+-]?(?:(?:\d{1,3}(?:,\d{2,3})+|\d+)(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?)\s*([a-zA-Zµμ²³%°₹$€£/][a-zA-Zµμ²³%°₹$€£/0-9 ._-]{0,28})?$/);
 if(!m)return null;
 let value=Number(m[1].replace(/,/g,''))*(neg?-1:1);if(!Number.isFinite(value))return null;
 let unit=normalizeUnit(pre||m[2]||'');return {value,unit};
}
export function normalizeUnit(u:string){let s=u.trim().toLowerCase().replace(/\s+/g,' ');if(/^(l|lt|ltr|ltrs|liter|liters|litre|litres)$/.test(s))return 'L';if(/^(ml|milliliter|milliliters|millilitre|millilitres)$/.test(s))return 'mL';if(/^(kg|kgs|kilograms?)$/.test(s))return 'kg';if(/^(g|grams?)$/.test(s))return 'g';return s;}
const isId=(n:string)=>/^(id|srno|serialno|billno|billnumber|invoice|invoiceno|code|rollno|accountno)$/.test(keyName(n))||/(id|code|number)$/.test(keyName(n))&&!/(quantity|amount|count|total)/.test(keyName(n));
const isDateHeader=(n:string)=>/date|timestamp|dob|dayoftransaction|^day$/.test(keyName(n));
const qtyHeader=(n:string)=>/receipt|issue|purchase|qty|quantity|volume|balance|stock|inflow|outflow|received|issued|^weight$/.test(keyName(n));
const headerScore=(r:Raw[],next:Raw[])=>{const vals=r.filter(v=>!blank(v));if(!vals.length)return -1;const text=vals.filter(v=>typeof v==='string'&&!numberCell(v)&&!parseDate(v)).length;return (vals.length>=2?5:0)+text*2+(next.filter(v=>!blank(v)).length>=vals.length?2:0)-Math.max(0,vals.length-text)};
export function headerIndex(matrix:Raw[][]){let non=matrix.findIndex(r=>r.some(v=>!blank(v)));if(non<0)return 0;const first=matrix[non].filter(v=>!blank(v));if(first.length>1||matrix.length<=non+1)return non;for(let i=non+1;i<Math.min(matrix.length,non+15);i++){if(matrix[i].filter(v=>!blank(v)).length>1&&headerScore(matrix[i],matrix[i+1]||[])>=5)return i}return non}
export async function parseFile(f:File):Promise<{sheets:Sheet[];warnings:string[]}>{
 const ext=f.name.split('.').pop()?.toLowerCase();
 if(ext==='csv'){const parsed=Papa.parse<Raw[]>(await f.text(),{skipEmptyLines:false,dynamicTyping:false});return {sheets:[{name:'CSV data',matrix:parsed.data}],warnings:parsed.errors.filter(e=>e.code!=='UndetectableDelimiter').map(e=>e.message).slice(0,10)}}
 if(ext==='xlsx'){const wb=XLSX.read(await f.arrayBuffer(),{type:'array',cellDates:true,cellNF:false});return{ sheets:wb.SheetNames.map(name=>({name,matrix:XLSX.utils.sheet_to_json<Raw[]>(wb.Sheets[name],{header:1,raw:true,defval:null,blankrows:true})})),warnings:[]}}
 throw Error('Please upload a CSV or XLSX file.');
}
export function profile(sheet:Sheet,order:'DMY'|'MDY'='DMY',headerOverride?:number,warnings:string[]=[]):Dataset{
 const matrix=sheet.matrix,header=headerOverride??headerIndex(matrix),body=matrix.slice(header+1).map((r,i)=>({r,id:header+i+2})).filter(({r})=>r.some(v=>!blank(v)));
 const width=matrix.slice(header).reduce((max,r)=>Math.max(max,r.length),0);let used=new Set<string>();const cols:Column[]=[];
 for(let j=0;j<width;j++){if(blank(matrix[header]?.[j])&&!body.some(({r})=>!blank(r[j])))continue;let name=display(matrix[header]?.[j])||'Column '+(j+1),base=name,seq=2;while(used.has(name))name=base+' ('+seq+++')';used.add(name);
 const vals=body.map(({r})=>r[j]).filter(v=>!blank(v)),n=vals.length;
 const dates=vals.filter(v=>v instanceof Date||typeof v==='string'&&/[-/.a-zA-Z]/.test(v)&&!!parseDate(v,order)||isDateHeader(name)&&!!parseDate(v,order)).length,nums=vals.filter(v=>numberCell(v)!==null).length,unique=new Set(vals.map(display)).size;
 let kind:Kind=n&&dates/n>=.7?'date':n&&nums/n>=.7&&!isId(name)?'numeric':isId(name)||unique<=Math.min(30,Math.max(5,n*.35))?'categorical':'text';
 cols.push({name,key:String(j),kind,missing:body.length-n,invalid:0,unique,units:[]})}
 const unitCol=cols.find(c=>/^(unit|uom|unitofmeasure)$/.test(keyName(c.name)));
 const rows:Row[]=body.map(({r,id})=>{let cells:Record<string,Cell>={};cols.forEach(c=>{let raw=r[+c.key],cell:Cell={raw,value:null,unit:''};if(!blank(raw)){if(c.kind==='numeric'){const num=numberCell(raw);if(num){cell.value=num.value;let explicit=unitCol&&qtyHeader(c.name)?normalizeUnit(display(r[+unitCol.key])):'';cell.unit=num.unit||explicit;if(num.unit&&explicit&&num.unit!==explicit)cell.invalid=true;}else{cell.value=display(raw);cell.invalid=true}}else if(c.kind==='date'){const parsed=parseDate(raw,order);cell.value=parsed??display(raw);cell.invalid=!parsed}else cell.value=display(raw)}cells[c.key]=cell});return{id,cells}});
 cols.forEach(c=>{c.invalid=rows.filter(r=>r.cells[c.key].invalid).length;c.units=c.kind==='numeric'?[...new Set(rows.map(r=>r.cells[c.key]).filter(c=>typeof c.value==='number'&&!c.invalid).map(c=>c.unit))].sort():[];c.unique=new Set(rows.map(r=>r.cells[c.key].value).filter(v=>v!==null)).size});
 return {name:sheet.name,columns:cols,rows,header,sourceRows:matrix.length-header-1,warnings};
}
export function stats(values:number[]):Stats|null{if(!values.length)return null;const v=[...values].sort((a,b)=>a-b),sum=v.reduce((s,x)=>s+x,0),mean=sum/v.length;let q=(p:number)=>{let i=(v.length-1)*p,lo=Math.floor(i),hi=Math.ceil(i);return v[lo]+(v[hi]-v[lo])*(i-lo)};return{count:v.length,sum,mean,median:q(.5),min:v[0],max:v.at(-1)!,std:Math.sqrt(v.reduce((s,x)=>s+(x-mean)**2,0)/v.length),q1:q(.25),q3:q(.75)}}
export function numValues(rows:Row[],key:string,unit:string){return rows.map(r=>r.cells[key]).filter(c=>c&&typeof c.value==='number'&&!c.invalid&&c.unit===unit).map(c=>c.value as number)}
export function availableMeasures(rows:Row[],columns:Column[]){
 const available=new Map<string,Set<string>>();
 for(const row of rows)for(const col of columns){
  const cell=row.cells[col.key];
  if(!cell||typeof cell.value!=='number'||cell.invalid)continue;
  const units=available.get(col.key)??new Set<string>();
  units.add(cell.unit);
  available.set(col.key,units);
 }
 return columns.flatMap(col=>available.has(col.key)?[{...col,units:[...available.get(col.key)!].sort()}]:[]);
}
export function unitStats(rows:Row[],col:Column){const units=[...new Set(rows.map(r=>r.cells[col.key]).filter(c=>typeof c.value==='number'&&!c.invalid).map(c=>c.unit))];return units.map(unit=>({unit,...stats(numValues(rows,col.key,unit))!}))}
export function validDate(r:Row,key:string){let c=r.cells[key];return c&&!c.invalid&&typeof c.value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(c.value)?c.value:null}
export function aggregate(rows:Row[],dateKey:string,numKey:string,unit:string,period:'day'|'month'|'week'|'year'='day'){const map=new Map<string,{date:string;value:number;count:number;days:Set<string>}>();for(let r of rows){let d=validDate(r,dateKey),c=r.cells[numKey];if(!d||!c||typeof c.value!=='number'||c.invalid||c.unit!==unit)continue;let k=period==='month'?d.slice(0,7):period==='year'?d.slice(0,4):period==='week'?dateIso(Date.parse(d)-((new Date(d).getUTCDay()+6)%7)*DAY):d;let item=map.get(k)||{date:k,value:0,count:0,days:new Set<string>()};item.value+=c.value;item.count++;item.days.add(d);map.set(k,item)}return [...map.values()].sort((a,b)=>a.date.localeCompare(b.date)).map(({days,...r})=>({...r,days:days.size}))}
export function frequencies(rows:Row[],key:string){let m=new Map<string,number>();for(let r of rows){let label=String(r.cells[key]?.value??'(Missing)');m.set(label,(m.get(label)||0)+1)}return [...m].map(([name,count])=>({name,count})).sort((a,b)=>b.count-a.count||a.name.localeCompare(b.name))}
export function diagnostics(rows:Row[],columns:Column[]):Anomaly[]{let out:Anomaly[]=[],seen=new Map<string,number>();for(let r of rows){const token=JSON.stringify(columns.map(c=>[r.cells[c.key].value,r.cells[c.key].unit]));if(seen.has(token))out.push({row:r.id,type:'Duplicate',column:'All columns',detail:'Matches source row '+seen.get(token),severity:'Review'});else seen.set(token,r.id);
 for(let c of columns){let v=r.cells[c.key];if(v.value===null)out.push({row:r.id,type:'Missing value',column:c.name,detail:'Empty field',severity:'Missing'});else if(v.invalid)out.push({row:r.id,type:'Invalid value',column:c.name,detail:'Invalid type or conflicting unit: '+display(v.raw),severity:'Review'});
 if(/remark|exception|notes?|comment|reason/.test(keyName(c.name))&&v.value!==null)out.push({row:r.id,type:'Remark',column:c.name,detail:String(v.value),severity:'Notice'})}}
 for(let c of columns.filter(c=>c.kind==='numeric'))for(let s of unitStats(rows,c)){if(s.count<4)continue;let iqr=s.q3-s.q1,lo=s.q1-1.5*iqr,hi=s.q3+1.5*iqr;for(let r of rows){let cell=r.cells[c.key];if(typeof cell.value==='number'&&!cell.invalid&&cell.unit===s.unit&&(cell.value<lo||cell.value>hi))out.push({row:r.id,type:'IQR outlier',column:c.name,detail:fmt(cell.value)+' '+cell.unit+' outside ['+fmt(lo)+', '+fmt(hi)+']',severity:'Review'})}}
 return out}
export type Recon = {date:string;unit:string;purchase:number;issue:number;gap:number;rows:number[];leftCount:number;rightCount:number;status:string};
export function reconcile(rows:Row[],dateKey:string,left:string,right:string,mode:'columns'|'transactions'='columns',typeKey='',leftType='Purchase',rightType='Issue'):Recon[]{
 if(!dateKey||!left||!right&&mode==='columns'||mode==='columns'&&left===right||mode==='transactions'&&(!typeKey||!leftType.trim()||!rightType.trim()||leftType.trim().toLowerCase()===rightType.trim().toLowerCase()))return [];
 let map=new Map<string,Recon>();for(let r of rows){let date=validDate(r,dateKey);if(!date)continue;let items:[Cell|undefined,'purchase'|'issue'][]=mode==='columns'?[[r.cells[left],'purchase'],[r.cells[right],'issue']]:[[r.cells[left],String(r.cells[typeKey]?.value).toLowerCase().startsWith(leftType.toLowerCase())?'purchase':'issue']];
 if(mode==='transactions'&&!String(r.cells[typeKey]?.value).toLowerCase().startsWith(leftType.toLowerCase())&&!String(r.cells[typeKey]?.value).toLowerCase().startsWith(rightType.toLowerCase()))continue;
 for(let [c,side] of items){if(!c||typeof c.value!=='number'||c.invalid)continue;let k=date+'|'+c.unit;let g=map.get(k)||{date,unit:c.unit,purchase:0,issue:0,gap:0,rows:[],leftCount:0,rightCount:0,status:''};g[side]+=c.value;g[side==='purchase'?'leftCount':'rightCount']++;g.rows.push(r.id);map.set(k,g)}}
 return [...map.values()].map(g=>({...g,rows:[...new Set(g.rows)],gap:g.purchase-g.issue,status:!g.leftCount||!g.rightCount?'Missing counterpart':Math.abs(g.purchase-g.issue)>1e-8?'Mismatch':'Matched'})).sort((a,b)=>a.date.localeCompare(b.date))}
export function findPairs(ds:Dataset){const n=ds.columns.filter(c=>c.kind==='numeric'),left=n.find(c=>/^(receipt|purchase|purchases|inflow|received)$/.test(keyName(c.name))),right=n.find(c=>/^(issue|issues|outflow|issued)$/.test(keyName(c.name)));const type=ds.columns.find(c=>/^(transactiontype|type|particulars|transaction)$/.test(keyName(c.name)));const quantity=n.find(c=>/^(quantity|qty|volume)$/.test(keyName(c.name)));return {left:left?.key||'',right:right?.key||'',type:type?.key||'',quantity:quantity?.key||'',mode: left&&right?'columns':type&&quantity?'transactions':'columns'} as const}
export function forecast(daily:ReturnType<typeof aggregate>){const n=daily.length;if(n<3)return null;let recent=daily.slice(-7).map(p=>p.value),s=stats(recent)!;let center=s.mean,negative=daily.some(x=>x.value<0);let low=negative?center-1.96*s.std:Math.max(0,center-1.96*s.std),high=center+1.96*s.std;const history=daily.map((d,i)=>({date:d.date,actual:d.value,average:stats(daily.slice(Math.max(0,i-6),i+1).map(x=>x.value))!.mean,forecast:null as number|null,low:null as number|null,high:null as number|null}));const future=Array.from({length:30},(_,i)=>({date:dateIso(Date.parse(daily.at(-1)!.date)+(i+1)*DAY),actual:null,average:null,forecast:center,low,high}));return{center,low,high,history,future,n:recent.length}}
export function monthTrend(monthly:ReturnType<typeof aggregate>){if(monthly.length<2)return null;const a=monthly.at(-2)!,b=monthly.at(-1)!;const [ay,am]=a.date.split('-').map(Number),[by,bm]=b.date.split('-').map(Number);return a.value!==0&&(by*12+bm)-(ay*12+am)===1?{change:(b.value-a.value)/Math.abs(a.value)*100,previous:a,current:b}:null}
const safe=(value:unknown)=>typeof value==='string'&&/^[=+\-@\t\r]/.test(value)?"'"+value:value;
export function cleanedCsv(rows:Row[],cols:Column[]){let header=cols.flatMap(c=>c.kind==='numeric'?[c.name,c.name+'__unit']:[c.name]);let data=rows.map(r=>cols.flatMap(c=>{let v=r.cells[c.key];return c.kind==='numeric'?[safe(v.value),safe(v.unit)]:[safe(v.value)]}));return Papa.unparse([header,...data])}
export function anomalyCsv(anomalies:Anomaly[]){return Papa.unparse({fields:['row','type','column','detail','severity'],data:anomalies.map(a=>[a.row,safe(a.type),safe(a.column),safe(a.detail),safe(a.severity)])})}
export function download(name:string,text:string){const url=URL.createObjectURL(new Blob(['\uFEFF',text],{type:'text/csv;charset=utf-8'}));let a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1500)}
export function demoSheets():Sheet[]{let matrix:Raw[][]=[['Date','Particulars','Bill No.','Receipt','Issue','Unit','Center Location','Remarks']];for(let i=0;i<91;i++){let date=dateIso(Date.UTC(2026,3,1)+i*DAY),p=36+Math.round(Math.sin(i*.5)*4+Math.cos(i*.29)*5+(i%5)),q=Math.max(0,p+(i%12===0?-4:i%9===0?2:-1));if(i===52)p=74;matrix.push([date,'Purchase','B-'+(100+Math.floor(i/7)),p+' lt',null,'lt',null,i===18?'Confirm invoice number':null]);matrix.push([date,'Issue to kitchen','B-'+(100+Math.floor(i/7)),null,i===72?null:q,'lt',i%3===0?'Learning center':'Kitchen',i===72?'Issue entry missing':null])}return[{name:'Stock register',matrix},{name:'Monthly targets',matrix:[['Month','Target','Unit'],['01/04/2026',1050,'L'],['01/05/2026',1120,'L'],['01/06/2026',1080,'L']]}]}
