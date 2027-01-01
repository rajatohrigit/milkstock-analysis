import config from '../google-client.json';
import BusinessReport from './BusinessReport';
import React,{useState,useMemo,useEffect,useRef,useContext,createContext} from 'react';
import {AreaChart,Area,BarChart,Bar,LineChart,Line,XAxis,YAxis,CartesianGrid,Tooltip,ResponsiveContainer,Legend,ReferenceLine,Cell as ChartCell} from 'recharts';
import {LayoutDashboard,ChartNoAxesCombined,SearchCheck,ChartSpline,SlidersHorizontal,UploadCloud,FileSpreadsheet,Download,ChevronDown,ChevronLeft,ChevronRight,CheckCircle2,AlertTriangle,Database,Rows3,Columns3,FileCheck,Filter,X,Search,ArrowUpRight,ArrowDownRight,FolderOpen,Info,Leaf,CalendarDays,RefreshCw,FileWarning,Menu} from 'lucide-react';
import {type Dataset,type Row,type Column,type Sheet,type Anomaly,parseFile,profile,availableMeasures,headerIndex,stats,fmt,unitStats,numValues,aggregate,frequencies,diagnostics,reconcile,findPairs,forecast,monthTrend,download,cleanedCsv,anomalyCsv,validDate,display,keyName} from './engine';
const palette={green:'#527b45',lime:'#a8be69',dark:'#183b2d',orange:'#b86d40',grid:'#e5e9da',muted:'#6d7a68'};
const TABS=[{name:'Overview',label:'Check your data',icon:LayoutDashboard},{name:'Descriptive',label:'What happened?',icon:ChartNoAxesCombined},{name:'Diagnostic',label:'Why did it happen?',icon:SearchCheck},{name:'Predictive',label:'What is likely to happen?',icon:ChartSpline},{name:'Prescriptive',label:'What should be done?',icon:SlidersHorizontal}] as const;
type Tab=typeof TABS[number]['name'];
const tipStyle={borderRadius:12,border:'1px solid #dfe5d6',boxShadow:'0 6px 24px #21372b12',fontSize:13,background:'#fffffa'};
const axis={fontSize:12,fill:'#6b7767'};
function Select({label,value,onChange,options,disabled=false}:{label:string;value:string;onChange:(s:string)=>void;options:{value:string;label:string}[];disabled?:boolean}){return <label className="field"><span>{label}</span><div className="select-wrap"><select value={value} onChange={e=>onChange(e.target.value)} disabled={disabled}>{options.map(o=><option key={o.value} value={o.value}>{o.label}</option>)}</select><ChevronDown size={15}/></div></label>}
function Card({children,className=''}:{children:React.ReactNode;className?:string}){return <section className={'panel '+className}>{children}</section>}
function Heading({title,sub,actions}:{title:string;sub?:string;actions?:React.ReactNode}){return <div className="panel-head"><div><h2>{title}</h2>{sub&&<p>{sub}</p>}</div>{actions}</div>}
function Empty({children}:{children:React.ReactNode}){return <div className="empty"><Info size={21}/><p>{children}</p></div>}
function Metric({label,value,sub,icon:Icon,accent=false}:{label:string;value:React.ReactNode;sub?:string;icon?:React.ElementType;accent?:boolean}){return <div className={'metric '+(accent?'accent':'')}><div className="metric-top"><span>{label}</span>{Icon&&<Icon size={19}/>}</div><strong>{value}</strong>{sub&&<small>{sub}</small>}</div>}
function Badge({children,kind='normal'}:{children:React.ReactNode;kind?:'normal'|'warn'|'danger'}){return <span className={'badge '+kind}>{children}</span>}
function ChartBox({children,height=285}:{children:React.ReactElement;height?:number}){return <div className="chart-box" style={{height}}><ResponsiveContainer width="100%" height="100%">{children}</ResponsiveContainer></div>}
function Trend({data,unit,period='day'}:{data:{date:string;value:number}[];unit:string;period?:string}){return data.length?<ChartBox><AreaChart data={data} margin={{top:12,right:15,left:0,bottom:4}}><defs><linearGradient id="areaGrad" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor={palette.lime} stopOpacity={.6}/><stop offset="100%" stopColor={palette.lime} stopOpacity={.03}/></linearGradient></defs><CartesianGrid stroke={palette.grid} vertical={false}/><XAxis dataKey="date" tick={axis} tickLine={false} axisLine={false} minTickGap={30}/><YAxis tick={axis} tickLine={false} axisLine={false} tickFormatter={v=>fmt(v,1)} width={64}/><Tooltip contentStyle={tipStyle} formatter={(v)=>[fmt(Number(v))+(unit?' '+unit:''),'Total']}/><Area type="linear" dataKey="value" stroke={palette.green} fill="url(#areaGrad)" strokeWidth={2.4} dot={data.length<15} activeDot={{r:5}}/></AreaChart></ChartBox>:<Empty>No dated numeric values in this selection. Choose a valid date and numeric column.</Empty>}
const choices=(cols:Column[])=>cols.map(c=>({value:c.key,label:c.name}));
function compareValue(a:unknown,b:unknown){if(typeof a==='number'&&typeof b==='number')return a-b;return String(a??'').localeCompare(String(b??''),undefined,{numeric:true})}
function Preview({ds,rows}:{ds:Dataset;rows:Row[]}){const [search,setSearch]=useState(''),[page,setPage]=useState(1),[size,setSize]=useState(10),[sort,setSort]=useState({key:'id',dir:1});const [missing,setMissing]=useState(false);
 const filtered=useMemo(()=>rows.filter(r=>(!missing||ds.columns.some(c=>r.cells[c.key].value===null))&&(!search||Object.values(r.cells).some(c=>(String(c.value??'')+' '+c.unit+' '+display(c.raw)).toLowerCase().includes(search.toLowerCase())))).sort((a,b)=>sort.dir*(sort.key==='id'?a.id-b.id:compareValue(a.cells[sort.key]?.value,b.cells[sort.key]?.value))),[rows,search,sort,missing,ds]);
 const total=Math.max(1,Math.ceil(filtered.length/size)),current=Math.min(page,total);
 useEffect(()=>setPage(1),[search,size,missing,rows]);
 return <Card><Heading title="Data preview" sub="See the values from your file after dates and units are made consistent." actions={<button className="button secondary small" onClick={()=>download('cleaned-data.csv',cleanedCsv(filtered,ds.columns))}><Download size={16}/>Download data CSV</button>}/><div className="table-tools"><div className="search"><Search size={17}/><input placeholder="Search all columns" value={search} onChange={e=>setSearch(e.target.value)}/></div><select className="small-select" value={size} onChange={e=>setSize(+e.target.value)}><option value={10}>10 rows</option><option value={25}>25 rows</option><option value={50}>50 rows</option></select></div><div className="table-scroll"><table><thead><tr><th><button onClick={()=>setSort(s=>({key:'id',dir:s.key==='id'?-s.dir:1}))}>Row {sort.key==='id'?(sort.dir>0?'↑':'↓'):''}</button></th>{ds.columns.map(c=><th key={c.key}><button onClick={()=>setSort(s=>({key:c.key,dir:s.key===c.key?-s.dir:1}))}>{c.name} {sort.key===c.key?(sort.dir>0?'↑':'↓'):''}</button><span className="column-sub">{c.kind}</span></th>)}</tr></thead><tbody>{filtered.slice((current-1)*size,current*size).map(r=><tr key={r.id}><td className="muted">{r.id}</td>{ds.columns.map(c=>{let cell=r.cells[c.key];return <td key={c.key} title={display(cell.raw)} >{cell.value===null?<span className="muted">—</span>:typeof cell.value==='number'?<>{fmt(cell.value,4)} {cell.unit&&<span className="unit-tag">{cell.unit}</span>}</>:String(cell.value)}</td>})}</tr>)}</tbody></table>{!filtered.length&&<Empty>No records match the current filters.</Empty>}</div><div className="pagination"><span>{filtered.length?((current-1)*size+1)+'–'+Math.min(current*size,filtered.length):'0'} of {fmt(filtered.length,0)} records</span><div><button className="icon-btn" disabled={current<=1} onClick={()=>setPage(current-1)} aria-label="Previous page"><ChevronLeft size={18}/></button><span>Page {current} of {total}</span><button className="icon-btn" disabled={current>=total} onClick={()=>setPage(current+1)} aria-label="Next page"><ChevronRight size={18}/></button></div></div></Card>}
function AnomalyTable({data,title,subtitle,limit=12}:{data:Anomaly[];title:string;subtitle:string;limit?:number}){let [q,setQ]=useState(''),[type,setType]=useState('all'),[page,setPage]=useState(1);let types=[...new Set(data.map(a=>a.type))],filtered=data.filter(a=>(type==='all'||a.type===type)&&(!q||Object.values(a).join(' ').toLowerCase().includes(q.toLowerCase()))),max=Math.max(1,Math.ceil(filtered.length/limit)),p=Math.min(page,max);return <Card><Heading title={title} sub={subtitle} actions={<button className="button secondary small" onClick={()=>download('anomaly-report.csv',anomalyCsv(filtered))}><Download size={16}/>Export report</button>}/><div className="table-tools"><div className="search"><Search size={16}/><input placeholder="Search exceptions" value={q} onChange={e=>{setQ(e.target.value);setPage(1)}}/></div><select className="small-select" value={types.includes(type)?type:'all'} onChange={e=>{setType(e.target.value);setPage(1)}}><option value="all">All exception types</option>{types.map(t=><option key={t}>{t}</option>)}</select></div><div className="table-scroll"><table><thead><tr><th>Source row</th><th>Exception</th><th>Column</th><th>Details</th><th>Status</th></tr></thead><tbody>{filtered.slice((p-1)*limit,p*limit).map((a,i)=><tr key={i}><td>{a.row||'—'}</td><td>{a.type}</td><td>{a.column}</td><td className="wrap-cell">{a.detail}</td><td><Badge kind={a.severity==='Review'?'warn':a.severity==='Missing'?'danger':'normal'}>{a.severity}</Badge></td></tr>)}</tbody></table>{!filtered.length&&<Empty>No exceptions match this selection.</Empty>}</div><div className="pagination"><span>{fmt(filtered.length,0)} findings</span><div><button className="icon-btn" disabled={p<=1} onClick={()=>setPage(p-1)}><ChevronLeft size={17}/></button><span>{p} / {max}</span><button className="icon-btn" disabled={p>=max} onClick={()=>setPage(p+1)}><ChevronRight size={17}/></button></div></div></Card>}
type UploadedDataset={sheets:Sheet[];warnings:string[];name:string;index:number};
function Workspace({uploaded,onNewFile,sync}:{sync?:string;uploaded:UploadedDataset;onNewFile:()=>void}){
 const {sheets,warnings,name:fileName}=uploaded;
 const [sheetIndex,setSheetIndex]=useState(uploaded.index),[tab,setTab]=useState<Tab>(()=>{const saved=drive?readTabStorage('milkstock-report-tab'):null;return TABS.find(t=>t.name===saved)?.name??'Descriptive'}),[dateOrder,setDateOrder]=useState<'DMY'|'MDY'>('DMY'),[header,setHeader]=useState<number|undefined>(),[dateKey,setDateKey]=useState(''),[numKey,setNumKey]=useState(''),[unit,setUnit]=useState(''),[catKey,setCatKey]=useState(''),[catValue,setCatValue]=useState(''),[start,setStart]=useState(''),[end,setEnd]=useState(''),[period,setPeriod]=useState<'day'|'week'|'month'|'year'>('month'),[scenario,setScenario]=useState(0),[left,setLeft]=useState(''),[right,setRight]=useState(''),[reconMode,setReconMode]=useState<'columns'|'transactions'>('columns'),[reconType,setReconType]=useState(''),[reconQty,setReconQty]=useState(''),[leftType,setLeftType]=useState('Purchase'),[rightType,setRightType]=useState('Issue'),[menu,setMenu]=useState(false);
 const [exactDate,setExactDate]=useState('');
 const ds=useMemo(()=>profile(sheets[sheetIndex],dateOrder,header,warnings),[sheets,sheetIndex,dateOrder,header,warnings]);
 const numeric=ds.columns.filter(c=>c.kind==='numeric'),dates=ds.columns.filter(c=>c.kind==='date'),cats=ds.columns.filter(c=>c.kind==='categorical'||c.kind==='text'),dateCol=dates.find(c=>c.key===dateKey)||dates[0],cat=cats.find(c=>c.key===catKey)||cats[0],actualDate=dateCol?.key||'',actualCat=cat?.key||'';
 const schema=JSON.stringify(ds.columns.map(c=>[c.key,c.name,c.kind]));
 useEffect(()=>{let p=findPairs(ds);setDateKey(dates[0]?.key||'');setNumKey(p.right||p.quantity||numeric[0]?.key||'');setUnit('');setCatKey((cats.find(c=>/location|beneficiary|category|billno|invoice/.test(keyName(c.name)))||cats.find(c=>/particular|type/.test(keyName(c.name))))?.key||cats[0]?.key||'');setCatValue('');setStart('');setEnd('');setExactDate('');setLeft(p.left);setRight(p.right);setReconMode(p.mode);setReconType(p.type);setReconQty(p.quantity);setLeftType('Purchase');setRightType('Issue')},[sheetIndex,header,dateOrder,schema]);
 const datesAll=useMemo(()=>ds.rows.map(r=>validDate(r,actualDate)).filter((d):d is string=>!!d).sort(),[ds,actualDate]);
 const rows=useMemo(()=>tab==='Overview'?ds.rows:ds.rows.filter(r=>{let d=validDate(r,actualDate);return (tab!=='Descriptive'||!exactDate||d===exactDate)&&(!start||!!d&&d>=start)&&(!end||!!d&&d<=end)&&(!catValue||String(r.cells[actualCat]?.value??'(Missing)')===catValue)}),[ds,actualDate,actualCat,catValue,start,end,tab,exactDate]);
 const measures=useMemo(()=>availableMeasures(rows,numeric.filter(c=>!(/^(balance|runningbalance|closingbalance|openingbalance|stockbalance)$/.test(keyName(c.name))))),[rows,numeric]);
 const col=measures.find(c=>c.key===numKey)??measures[0];
 const activeUnit=col?.units.includes(unit)?unit:col?.units[0]??'';
 const actualNum=col?.key??'';
 const catOptions=useMemo(()=>frequencies(ds.rows,actualCat),[ds,actualCat]);
 const s=useMemo(()=>stats(numValues(rows,actualNum,activeUnit)),[rows,actualNum,activeUnit]);
 const daily=useMemo(()=>aggregate(rows,actualDate,actualNum,activeUnit,'day'),[rows,actualDate,actualNum,activeUnit]);
 const monthly=useMemo(()=>aggregate(rows,actualDate,actualNum,activeUnit,'month'),[rows,actualDate,actualNum,activeUnit]);
 const grouped=useMemo(()=>aggregate(rows,actualDate,actualNum,activeUnit,period),[rows,actualDate,actualNum,activeUnit,period]);
 const freq=useMemo(()=>frequencies(rows,actualCat),[rows,actualCat]);
 const basicAnoms=useMemo(()=>diagnostics(rows,ds.columns),[rows,ds.columns]);
 const recon=useMemo(()=>reconcile(rows,actualDate,reconMode==='columns'?left:reconQty,right,reconMode,reconType,leftType,rightType),[rows,actualDate,left,right,reconMode,reconQty,reconType,leftType,rightType]);
 const reconIssues=recon.filter(r=>r.status!=='Matched');
 const reconAnoms:Anomaly[]=reconIssues.map(r=>({row:r.rows[0]||0,type:'Reconciliation',column:reconMode==='columns'?(ds.columns.find(c=>c.key===left)?.name||'Left')+' vs '+(ds.columns.find(c=>c.key===right)?.name||'Right'):leftType+' vs '+rightType,detail:r.date+' · '+r.status+' · '+fmt(r.purchase)+' vs '+fmt(r.issue)+' '+r.unit+' · rows '+r.rows.join(', '),severity:'Review'}));
 const anomalies=[...basicAnoms,...reconAnoms],outliers=basicAnoms.filter(a=>a.type==='IQR outlier'),dup=basicAnoms.filter(a=>a.type==='Duplicate'),remarks=basicAnoms.filter(a=>a.type==='Remark'),missing=basicAnoms.filter(a=>a.type==='Missing value'),invalid=basicAnoms.filter(a=>a.type==='Invalid value'),totalCells=rows.length*ds.columns.length,completeness=totalCells?100*(totalCells-missing.length)/totalCells:0;
 const fc=useMemo(()=>forecast(daily),[daily]),mom=monthTrend(monthly);
 const currentTab=TABS.find(t=>t.name===tab)!;
 const unitLabel=activeUnit||'unitless';
 const fmtUnit=(v:number|null|undefined,d=2)=>fmt(v,d)+(typeof v==='number'&&Number.isFinite(v)&&activeUnit?' '+activeUnit:'');

 const filters=Boolean(start||end||catValue||(tab==='Descriptive'&&exactDate));
 const reset=()=>{setExactDate('');setStart('');setEnd('');setCatValue('')};
 const switchTab=(t:Tab)=>{if(drive)writeTabStorage('milkstock-report-tab',t);setTab(t);setMenu(false);window.scrollTo({top:0,behavior:'smooth'})};
 const cleaningFindings=basicAnoms.filter(a=>a.type==='Missing value'||a.type==='Invalid value'||a.type==='Duplicate'||a.type==='Remark');
 const exportAnomalies=()=>download('anomaly-report.csv',anomalyCsv(anomalies));const exportClean=()=>download('cleaned-data.csv',cleanedCsv(rows,ds.columns));
 return <div className="app-shell"><aside className={'sidebar '+(menu?'opened':'')}><div className="brand"><div className="brand-icon"><Leaf size={23} strokeWidth={2.4}/></div><div><b>MilkStock</b><span>INTELLIGENCE</span></div></div><div className="side-caption">REPORTS</div>{!drive&&<button className="nav-item upload-nav" onClick={onNewFile}><CheckCircle2 size={20}/><div><b>Change file</b><small>Upload another spreadsheet</small></div></button>}<nav aria-label="Analytics modules">{TABS.map(t=><button key={t.name} aria-current={tab===t.name?'page':undefined} className={'nav-item '+(tab===t.name?'active':'')} onClick={()=>switchTab(t.name)}><t.icon size={20}/><div><b>{t.name==='Overview'?'Data Quality':t.name}</b><small>{t.label}</small></div></button>)}</nav><div className="side-bottom"><div className="local-note"><span className="status-dot"></span>Private by design<p>{drive?'Drive access is logged.':'Files stay in your browser.'}</p></div></div></aside>{menu&&<button className="scrim" aria-label="Close navigation" onClick={()=>setMenu(false)}/>}
 <main className="main"><header className="topbar"><div className="top-left"><button className="icon-btn mobile-menu" onClick={()=>setMenu(!menu)} aria-label="Open menu"><Menu size={23}/></button><span className="top-title">Data intelligence</span><span className="top-path">/ {tab==='Overview'?'Data Quality':tab}</span></div><div className="top-actions"><ThemeControls/><button className="button secondary header-export" onClick={exportClean}><Download size={17}/>Data CSV</button>{drive?<SignOut/>:<button className="button primary" onClick={onNewFile}><UploadCloud size={17}/>New file</button>}</div></header><div className="content">{sync&&<p className="sync-status">{sync}</p>}
 <nav className="phone-tabs" aria-label="Reports">{TABS.map(t=><button key={t.name} aria-current={tab===t.name?'page':undefined} onClick={()=>switchTab(t.name)}>{t.name==='Overview'?'Data Quality':t.name}</button>)}</nav><div className="page-head" key={tab}><div><div className="overline"><span className="status-dot"></span> {currentTab.label}</div><h1>{tab==='Overview'?'Data quality':tab==='Descriptive'?'Performance overview':tab==='Diagnostic'?'Why did it happen?':tab==='Predictive'?'What is likely to happen?':'What should be done?'}</h1><p>{tab==='Overview'?'Check what is in each column, how complete it is and whether the values can be used.':tab==='Descriptive'?'See the totals, averages and changes over time.':tab==='Diagnostic'?'Look for patterns that may help explain changes in your results.':tab==='Predictive'?'Use past records to estimate what may happen next.':'Get practical steps and see how changes in demand affect your plan.'}</p></div><div className="file-state"><FileSpreadsheet size={21}/><div><b title={fileName}>{fileName}</b><small>Uploaded file · {sheets.length} {sheets.length===1?'sheet':'sheets'}</small></div></div></div>
 {tab==='Overview'?<Card className="review-settings"><Heading title="Confirm the input format" sub="Choose the worksheet and check which row contains the column names."/><div className="review-inputs"><Select label="Worksheet" value={String(sheetIndex)} options={sheets.map((s,i)=>({value:String(i),label:s.name}))} onChange={v=>{setSheetIndex(+v);setHeader(undefined)}}/><label className="field"><span>Header row (1-based)</span><input type="number" min={1} max={Math.max(1,sheets[sheetIndex].matrix.length)} value={(header??headerIndex(sheets[sheetIndex].matrix))+1} onChange={e=>{let n=+e.target.value;if(n>=1&&n<=sheets[sheetIndex].matrix.length)setHeader(n-1)}}/></label><Select label="Date format" value={dateOrder} options={[{value:'DMY',label:'Day / month / year'},{value:'MDY',label:'Month / day / year'}]} onChange={v=>setDateOrder(v as 'DMY'|'MDY')}/></div>{warnings.length>0&&<div className="notice warn parse-warnings"><AlertTriangle size={18}/>{warnings.join(' · ')}</div>}</Card>:<>
 {tab==='Descriptive'&&<div className="simple-report-filters">
  <Select label="Report date" value={exactDate} onChange={value=>{setExactDate(value);setStart('');setEnd('')}} disabled={!datesAll.length}
   options={[{value:'',label:'All dates'},...[...new Set(datesAll)].reverse().map(date=>({value:date,label:new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}).format(new Date(date))})),...(exactDate&&!datesAll.includes(exactDate)?[{value:exactDate,label:exactDate+' (no records)'}]:[])]}/>
  <span>{datesAll.length?fmt(rows.length,0)+' records':'No dates found in the selected date column.'}</span>
  {filters&&<button className="button secondary" onClick={reset}>Clear filters</button>}
  <button className="button secondary" onClick={()=>window.print()}>Print / Save PDF</button>
 </div>}
 <details className="panel control-panel"><summary className="filterline"><Filter size={16}/> <b>{tab==='Descriptive'?'More report options':'Report options'}</b>{filters&&<span>Filters active</span>}<ChevronDown size={17}/></summary><div className="control-top"><div><span className="control-icon"><Filter size={18}/></span><b>Choose worksheet, values, or a date range</b><span className="muted small-text">{fmt(rows.length,0)} of {fmt(ds.rows.length,0)} records</span></div>{filters&&<button className="text-button" onClick={reset}><X size={14}/>Clear filters</button>}</div><div className="control-grid"><Select label="Worksheet" value={String(sheetIndex)} options={sheets.map((s,i)=>({value:String(i),label:s.name}))} onChange={v=>{setSheetIndex(+v);setHeader(undefined);}}/><Select label="Measure" value={actualNum} options={measures.length?choices(measures):[{value:'',label:'No numbers for these filters'}]} disabled={!measures.length} onChange={v=>{setNumKey(v);setUnit('')}}/><Select label="Unit" value={activeUnit} options={col?.units.length?col.units.map(u=>({value:u,label:u||'Unitless'})):[{value:'',label:'Unavailable'}]} onChange={setUnit} disabled={!col}/><Select label="Date field" value={actualDate} options={dates.length?choices(dates):[{value:'',label:'No date fields'}]} onChange={v=>{setDateKey(v);setStart('');setEnd('');setExactDate('')}} disabled={!dates.length}/><label className="field"><span>From date</span><input type="date" value={start} min={datesAll[0]} max={end||datesAll.at(-1)} disabled={!dates.length} onChange={e=>{setExactDate('');setStart(e.target.value)}}/></label><label className="field"><span>To date</span><input type="date" value={end} min={start||datesAll[0]} max={datesAll.at(-1)} disabled={!dates.length} onChange={e=>{setExactDate('');setEnd(e.target.value)}}/></label><Select label="Group by column" value={actualCat} options={cats.length?choices(cats):[{value:'',label:'No categorical fields'}]} onChange={v=>{setCatKey(v);setCatValue('')}} disabled={!cats.length}/><Select label="Transaction / category" value={catValue} options={[{value:'',label:'All categories'},...catOptions.filter(c=>c.name!=='(Missing)').map(c=>({value:c.name,label:c.name+' ('+c.count+')'}))]} onChange={setCatValue} disabled={!cats.length}/></div></details>
 {start&&end&&start>end&&<div className="notice error"><AlertTriangle size={18}/>From date must be on or before the to date.</div>}
 </>}
 {tab==='Overview'&&<>
 <section className="executive-summary"><div className="summary-kicker"><CheckCircle2 size={19}/> File received</div><h2>What’s in your file?</h2><p>We found <b>{fmt(ds.rows.length,0)} rows</b> and <b>{ds.columns.length} columns</b> in <b>{ds.name}</b>{datesAll.length?<> from <b>{datesAll[0]} to {datesAll.at(-1)}</b></>:null}. Here is what each column contains and how many values were recorded.</p></section>
 <div className="metrics cols-4"><Metric label="Total records" value={fmt(ds.rows.length,0)} sub="Rows of information" icon={Rows3}/><Metric label="Total columns" value={ds.columns.length} sub="Fields in your file" icon={Columns3}/><Metric label="Number columns" value={numeric.length} sub="Used for totals and averages" icon={ChartNoAxesCombined}/><Metric label="Date columns" value={dates.length} sub="Used for changes over time" icon={CalendarDays}/></div>
 <Card><Heading title="Columns in your file" sub="See the type of information, example values and how much of each column is filled in."/><div className="table-scroll quality-table"><table><thead><tr><th>Column name</th><th>Type of data</th><th>Example</th><th>Filled rows</th><th>Empty rows</th><th>Needs checking</th><th>Unit</th></tr></thead><tbody>{ds.columns.map(c=>{const cells=ds.rows.map(r=>r.cells[c.key]),valid=cells.find(x=>x.value!==null&&!x.invalid),filled=cells.filter(x=>x.value!==null).length;return <tr key={c.key}><td><b>{c.name}</b></td><td><Badge>{({date:'Date',numeric:'Number',categorical:'Category / ID',text:'Text'})[c.kind]}</Badge></td><td className="sample-cell">{valid?(typeof valid.value==='number'?fmt(valid.value,4):String(valid.value)).slice(0,80):'—'}</td><td><div className="quality-fill"><b>{filled} / {ds.rows.length}</b><div className="quality-fill-track"><i style={{width:(ds.rows.length?filled/ds.rows.length*100:0)+'%'}}/></div></div></td><td>{c.missing}</td><td>{c.invalid}</td><td>{c.units.filter(Boolean).join(', ')||'—'}</td></tr>})}</tbody></table></div><div className="report-explain"><Info size={19}/><div><b>How to read this table</b><p>An empty field is not always a mistake. For example, a purchase row may have no issue value, and notes may be optional. "Needs checking" counts values that do not match the detected type or unit. These are kept in the source data but are not used in numerical calculations.</p></div></div></Card>
 <div className="two-grid align-start"><Card><Heading title="Data quality summary" sub="A quick look at the checks carried out on this worksheet."/><div className="review-checklist">{[{label:'Date and number format',count:invalid.length,desc:invalid.length?'Some values need to be checked against their expected type or unit.':'Recognised values can be used for analysis.',icon:FileCheck},{label:'Repeated records',count:dup.length,desc:'Rows with the same prepared values. Check before deleting any records.',icon:Rows3},{label:'Notes in the file',count:remarks.length,desc:'Comments supplied in the original worksheet.',icon:Info},{label:'Empty fields',count:missing.length,desc:'Includes normal empty cells, such as unused purchase or issue fields.',icon:Columns3}].map(q=><div className="review-check" key={q.label}><span className="check-mark"><q.icon size={19}/></span><div><b>{q.label}</b><p>{q.desc}</p></div><Badge>{fmt(q.count,0)}</Badge></div>)}</div></Card><Card><Heading title="What was prepared?" sub="Your original file is not changed."/><ul className="check-list"><li><CheckCircle2 size={18}/>Spaces around values were removed.</li><li><CheckCircle2 size={18}/>Recognised dates use YYYY-MM-DD.</li><li><CheckCircle2 size={18}/>Amounts such as 47 lt are read as 47 L.</li><li><CheckCircle2 size={18}/>Units are kept separate so unlike quantities are not added together.</li><li><CheckCircle2 size={18}/>Original row numbers are kept for checking.</li></ul><button className="button secondary full" onClick={exportAnomalies}><Download size={17}/>Download full quality report</button></Card></div>
 <details className="technical-details"><summary>See rows that need a closer look</summary><div className="technical-content"><AnomalyTable data={cleaningFindings.filter(a=>a.type!=='Missing value')} title="Notes and items to check" subtitle="Check these details only if you need to confirm your source file." limit={8}/><p className="method-note">The full downloaded quality report also contains empty cells and other checks.</p></div></details>
 <Preview ds={ds} rows={rows}/>
 </>}
 {tab!=='Overview'&&!col&&<Card><Heading title={rows.length?'No numeric values in these records':'No records match these filters'} sub="Choose another date or category, or clear the filters."/>{filters&&<button className="button secondary" onClick={reset}>Clear filters</button>}</Card>}
 {tab!=='Overview'&&col&&<BusinessReport tab={tab} ds={ds} rows={rows} col={col} unit={activeUnit} dateKey={actualDate} cat={cat} period={tab==='Descriptive'&&exactDate?'day':period} setPeriod={setPeriod} scenario={scenario} setScenario={setScenario}/>}
 {tab==='Descriptive'&&exactDate&&<details className="technical-details"><summary>View source entries for this date</summary><Preview ds={ds} rows={rows}/></details>}
 <footer><span>MilkStock Intelligence</span><span>Local analysis · No files stored on the server · Results reflect source records</span></footer></div></main></div>
}

function LocalApp(){
 const [uploaded,setUploaded]=useState<UploadedDataset|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[drag,setDrag]=useState(false);
 const input=useRef<HTMLInputElement>(null);
 async function upload(f?:File){
  if(!f||busy)return;setError('');
  if(!/\.(csv|xlsx)$/i.test(f.name)){setError('Unsupported file format. Please choose a .csv or .xlsx file.');if(input.current)input.current.value='';return;}
  if(f.size>25*1024*1024){setError('The file is larger than 25 MB. Split the data into smaller files.');if(input.current)input.current.value='';return;}
  setBusy(true);
  try{
   let result=await parseFile(f);
   let index=result.sheets.findIndex(sh=>{let ds=profile(sh);return ds.columns.length>0&&ds.rows.length>0});
   if(index<0)throw Error('No usable data rows found. Include a header row and at least one record.');
   setUploaded({...result,name:f.name,index});window.scrollTo(0,0);
  }catch(e){setError(e instanceof Error?e.message:'Unable to read the file. Please check its format.')}
  finally{setBusy(false);if(input.current)input.current.value=''}
 }
 const newFile=()=>{setUploaded(null);setError('');window.scrollTo(0,0)};
 if(uploaded)return <Workspace uploaded={uploaded} onNewFile={newFile}/>;
 const analytics=[{icon:ChartNoAxesCombined,title:'Descriptive',q:'What happened?',desc:'See what happened: totals, averages and changes over time.'},{icon:SearchCheck,title:'Diagnostic',q:'Why did it happen?',desc:'Look at the patterns and possible reasons behind the results.'},{icon:ChartSpline,title:'Predictive',q:'What is likely to happen?',desc:'Estimate future quantities using past records.'},{icon:SlidersHorizontal,title:'Prescriptive',q:'What should be done?',desc:'Get clear recommendations and test different demand levels.'}];
 return <div className="landing"><header className="landing-header"><div className="landing-brand"><div className="brand-icon"><Leaf size={22} strokeWidth={2.4}/></div><div><b>MilkStock</b><span>INTELLIGENCE</span></div></div><div className="landing-privacy"><span className="status-dot"/>Private, browser-based analysis</div></header><main className="landing-content">
 <section className="landing-hero"><div className="landing-intro"><div className="overline"><span className="status-dot"/>YOUR DATA ANALYTICS WORKSPACE</div><h1>Understand your data.<br/><em>Make better decisions.</em></h1><p>Turn your company's or NGO's spreadsheets into a clear, interactive business analysis. Upload a spreadsheet to explore trends, check your data and plan ahead.</p></div><section className={'landing-upload '+(drag?'dragging':'')} aria-labelledby="upload-title" onDragOver={e=>{e.preventDefault();setDrag(true)}} onDragLeave={()=>setDrag(false)} onDrop={e=>{e.preventDefault();setDrag(false);upload(e.dataTransfer.files[0])}}><div className="upload-symbol"><UploadCloud size={34}/></div><h2 id="upload-title">Upload your file</h2><p>Drag and drop your spreadsheet here, or select it from your device.</p><input ref={input} type="file" accept=".csv,.xlsx" hidden onChange={e=>upload(e.target.files?.[0])}/><button className="button primary landing-choose" disabled={busy} onClick={()=>input.current?.click()}>{busy?'Reading and checking file…':'Choose file'}<FolderOpen size={19}/></button><div className="format-badges"><Badge>CSV</Badge><Badge>XLSX</Badge><small>Up to 25 MB</small></div>{error&&<div role="alert" className="notice error landing-error"><AlertTriangle size={18}/>{error}</div>}<div className="private-caption"><CheckCircle2 size={15}/>Your file stays on your device.</div></section></section>
 <section className="landing-guide"><div className="guide-card"><div className="guide-icon"><FileSpreadsheet size={24}/></div><h2>What files can I upload?</h2><p>CSV tables or Excel workbooks (.xlsx), including files with multiple worksheets. A typical business transaction or stock register works well.</p><ul><li>Use a header row with meaningful column names.</li><li>Keep one record per row, with numeric values in their own columns.</li><li>Include a date column for trends and forecasting.</li><li>For milk or inventory quantities, include the unit (L, ml, kg, packets) or add the unit in the value.</li></ul></div><div className="guide-card"><div className="guide-icon"><FileCheck size={24}/></div><h2>What happens after upload?</h2><p>Your overview opens immediately. Switch between reports and Data Quality at any time.</p><ul><li>Choose the worksheet and confirm the header.</li><li>Review normalized dates, numeric values and units.</li><li>Export prepared data or an internal review report if needed.</li><li>Compare purchases and issues across time periods.</li></ul></div></section>
 <section className="landing-analytics"><div className="landing-section-head"><h2>Four types of analytics</h2><p>Each answers a different business question, using the data you provide.</p></div><div className="landing-modules">{analytics.map(a=><article key={a.title}><div className="guide-icon"><a.icon size={23}/></div><h3>{a.title}</h3><strong>{a.q}</strong><p>{a.desc}</p></article>)}</div></section>
 <footer><span>MilkStock Intelligence</span><span>Analytics are generated only after you upload a file.</span></footer>
 </main></div>
}

const drive = import.meta.env.PROD || import.meta.env.VITE_DRIVE === 'true';

type GoogleLogin = {
 initialize(options:{client_id:string;callback:(response:{credential:string})=>void}):void;
 renderButton(element:HTMLElement,options:{theme:string;size:string}):void;
};

async function authenticatedFetch(url:string,options:RequestInit){
 const response=await fetch(url,options);
 if(response.status!==403)return response;
 const refresh=await fetch('/api/session',{cache:'no-store',signal:options.signal});
 return refresh.status===204?fetch(url,options):response;
}

function SignOut(){
 const [error,setError]=useState(false);
 const [busy,setBusy]=useState(false);
 async function signOut(){
  setBusy(true);
  setError(false);
  try{
   const response=await fetch('/api/session',{method:'DELETE'});
   if(response.status!==204)throw Error();
   clearReportSnapshot();
   window.location.replace('/');
  }catch{setError(true);setBusy(false)}
 }
 return <><button className="button secondary" disabled={busy} onClick={signOut}>{busy?'Signing out…':'Sign out'}</button>{error&&<span role="alert">Sign-out failed. Try again.</span>}</>;
}

const snapshotKey='milkstock-report-snapshot';

function readTabStorage(key:string){
 try{return sessionStorage.getItem(key)}catch{return null}
}
function writeTabStorage(key:string,value:string){
 try{sessionStorage.setItem(key,value)}catch{}
}
function clearReportSnapshot(){
 try{sessionStorage.removeItem(snapshotKey);sessionStorage.removeItem('milkstock-report-tab')}catch{}
}

type Snapshot={email:string;report:UploadedDataset;version:string;modified:string};
function restoreSnapshot(email:string):Snapshot|null{
 try{
  const raw=readTabStorage(snapshotKey);
  if(!raw)return null;
  const saved=JSON.parse(raw,(_key,value)=>value?.milkstockDate?new Date(value.milkstockDate):value) as Snapshot;
  if(saved.email===email)return saved;
 }catch{}
 clearReportSnapshot();
 return null;
}

function SignIn(){
 const [signedIn,setSignedIn]=useState(false);
 const [checking,setChecking]=useState(true);
 const [sessionUnavailable,setSessionUnavailable]=useState(false);
 const [loginError,setLoginError]=useState('');
 const [mode,setMode]=useState<'employee'|'register'|'admin'>('employee');
 const firstVisit=mode==='register';
 const [error,setError]=useState(false);
 const button=useRef<HTMLDivElement>(null);
 useEffect(()=>{
  let active=true;
  fetch('/api/session',{cache:'no-store'}).then(response=>{
   if(response.status!==204&&response.status!==401)throw Error();
   if(active&&response.status===204)setSignedIn(true);
  }).catch(()=>{if(active)setSessionUnavailable(true)}).finally(()=>{if(active)setChecking(false)});
  return ()=>{active=false};
 },[]);
 useEffect(()=>{
  if(checking||signedIn||sessionUnavailable)return;
  const script=document.createElement('script');
  script.src='https://accounts.google.com/gsi/client';
  script.onload=()=>{
   const login=(window as Window & {google?:{accounts:{id:GoogleLogin}}}).google?.accounts.id;
   if(!login||!button.current){setError(true);return}
   login.initialize({client_id:config.clientId,callback:async ({credential})=>{
    setLoginError('');
    try{
     const response=await fetch('/api/session',{method:'POST',headers:{Authorization:'Bearer '+credential}});
     if(response.status!==204)throw Error();
     setSignedIn(true);
    }catch{setLoginError('Sign-in could not be completed. Please try again.')}
   }});
   login.renderButton(button.current,{theme:'outline',size:'large'});
  };
  script.onerror=()=>setError(true);
  document.head.appendChild(script);
  return ()=>{script.onload=null;script.remove()};
 },[checking,signedIn,sessionUnavailable]);
 if(checking)return null;
 if(sessionUnavailable)return <main className="auth-page"><ThemeControls/><section className="auth-card">
  <h1>We couldn’t check your session</h1><p role="alert">Try again in a moment.</p><a className="button secondary" href="/">Retry</a>
 </section></main>;
 if(signedIn)return <AccountAccess mode={mode}/>;
 return <main className="auth-page auth-landing"><ThemeControls/>
  <div className="auth-layout">
   <aside className="auth-intro">
    <div className="auth-identity"><div className="brand-icon"><Leaf size={25} aria-hidden="true"/></div>MilkStock Intelligence</div>
    <h2>Inventory insights from your company’s latest data.</h2>
    <p>Track stock, spot changes, and plan ahead with reports that refresh from Google Drive.</p>
    <div className="auth-private"><CheckCircle2 size={19} aria-hidden="true"/> Private workspace for approved viewers</div>
   </aside>
  <section className="auth-card" aria-labelledby="auth-title">
   <p className="auth-brand">Account access</p>
   <div className="auth-mode" role="group" aria-label="Account options">
    <button type="button" aria-pressed={mode==='employee'} onClick={()=>setMode('employee')}>View reports</button>
    <button type="button" aria-pressed={firstVisit} onClick={()=>setMode('register')}>Request access</button>
    <button type="button" aria-pressed={mode==='admin'} onClick={()=>setMode('admin')}>Manage access</button>
   </div>
   <div className="auth-mode-content" key={mode}><h1 id="auth-title">{firstVisit?'Request report access':mode==='admin'?'Administrator sign-in':'Welcome back'}</h1>
   <p>{firstVisit?'Sign in with your Google account to send a request for administrator review.':mode==='admin'?'Review access requests and open the same company reports available to viewers.':'Sign in to view your company’s latest inventory reports.'}</p>
   {firstVisit&&<ol className="auth-steps">
    <li>Choose the Google account you want to use.</li>
    <li>Send your request and wait for admin approval.</li>
   </ol>}</div>
   <div className="auth-button" ref={button}/>
   {loginError&&<p role="alert">{loginError}</p>}
   {error&&<p role="alert">Google sign-in couldn’t load. <a href="/">Reload to retry</a>.</p>}
   <p className="auth-help">{firstVisit?"Need approval? Ask your administrator to add your Google email.":"Use your approved Google account to access the dashboard."}</p>
  </section>
  </div>
 </main>
}

type AccessUser = {email:string;status:string;online?:number;last_seen?:string;last_delivery?:string};
type AccessStatus = {role:string;email?:string;users?:AccessUser[]};

function AdminNavigation({manage,onChange}:{manage:boolean;onChange:(manage:boolean)=>void}){
 return <nav className="admin-nav" aria-label="Administrator workspace">
  {manage?<button className="button secondary" onClick={()=>onChange(false)}>Company reports</button>:<span aria-current="page">Company reports</span>}
  {manage?<span aria-current="page">Manage access</span>:<button className="button secondary" onClick={()=>onChange(true)}>Manage access</button>}
 </nav>;
}

function AccountAccess({mode}:{mode:string}){
 const [access,setAccess]=useState<AccessStatus>();
 const [error,setError]=useState('');
 const [busy,setBusy]=useState(false);
 const [grantEmail,setGrantEmail]=useState('');
 const [notice,setNotice]=useState('');
 const [manage,setManage]=useState(mode==='admin');

 async function load(action?:string,target?:string){
  setBusy(true);
  setError('');
  setNotice('');
  try{
   const headers={'Content-Type':'application/json'};
   if(action){
    const response=await authenticatedFetch('/api/access',{method:'POST',headers,body:JSON.stringify({action,target})});
    if(!response.ok){
     const result=await response.json();
     setError(result.error??'The access change could not be saved. Refresh and try again.');
     return;
    }
    if(action==='grant'){setGrantEmail('');setNotice('Report access granted to '+target?.trim().toLowerCase()+'.')}
   }
   const response=await authenticatedFetch('/api/access',{headers,cache:'no-store'});
   if(!response.ok)throw Error();
   setAccess(await response.json());
  }catch{setError('Could not check access. Try again or sign in again.')}
  finally{setBusy(false)}
 }
 useEffect(()=>{void load()},[]);

 if(!access&&!error)return null;
 if(mode==='admin'&&access&&access.role!=='admin')return <main className="auth-page"><section className="auth-card"><h1>Administrator access required</h1><p>Use your designated administrator Google account.</p><SignOut/></section></main>;

 if((access?.role==='approved'||access?.role==='admin')&&!manage)return <>
  {access.role==='admin'&&<div className="access-toolbar"><AdminNavigation manage={false} onChange={()=>{setManage(true);void load()}}/></div>}
  <DriveApp key={access.email} email={access.email??''}/>
 </>;
 return <main className="auth-page"><ThemeControls/><section className="auth-card access-card">
  {manage&&access?.role==='admin'&&<AdminNavigation manage onChange={setManage}/>}
  <h1>{manage?'Manage company access':'Company access'}</h1>
  {access?.role==='new'&&mode!=='register'&&<p>Your account needs approval. <a href="/">Go to Request access</a> to request access.</p>}
  {access?.role==='new'&&mode==='register'&&<><p>Request permission to view company reports using your signed-in Google email.</p><button className="button primary" disabled={busy} onClick={()=>load('request')}>Request access</button></>}
  {access?.role==='pending'&&<p role="status">Request sent. An administrator must approve your email before you can open reports.</p>}
  {['denied','revoked'].includes(access?.role??'')&&<p>Access unavailable. Contact your administrator for help.</p>}
  {manage&&<><form className="access-grant" onSubmit={event=>{event.preventDefault();void load('grant',grantEmail)}}>
   <label htmlFor="grant-email">Grant access by email</label>
   <p>Enter the email the viewer uses to sign in with Google.</p>
   <div><input id="grant-email" type="email" required maxLength={254} value={grantEmail} onChange={event=>setGrantEmail(event.target.value)} placeholder="name@company.com"/><button className="button primary" disabled={busy}>Grant access</button></div>
  </form>
  {notice&&<p role="status">{notice}</p>}
  <p>Verify each requester before approving report access.</p>
   <p>{access?.users?.filter(u=>u.status==='pending').length??0} pending · {access?.users?.filter(u=>u.status==='approved').length??0} approved · {access?.users?.filter(u=>u.status==='approved'&&u.online).length??0} active in the last 2 minutes</p>
   <ul className="access-list">{access?.users?.map(user=><li key={user.email}>
    <div><strong>{user.email}</strong><span>{user.status==='approved'?'Approved viewer':user.status}{user.status==='approved'&&user.online?' · Online':''}</span><span>Last report delivery {user.last_delivery ? user.last_delivery+' UTC' : '—'}</span></div>
    {user.status==='pending'&&<><button className="button primary small" disabled={busy} onClick={()=>load('approved',user.email)}>Approve</button><button className="button secondary small" disabled={busy} onClick={()=>load('denied',user.email)}>Deny</button></>}
    {user.status==='approved'&&<button className="button secondary small" disabled={busy} onClick={()=>{if(window.confirm('Remove report access for '+user.email+'?'))void load('revoked',user.email)}}>Remove access</button>}
   </li>)}</ul>
  </>}
  {error&&<p role="alert">{error}</p>}
  <div className="access-actions">
   {(manage||access?.role==='pending'||error)&&<button className="button secondary" disabled={busy} onClick={()=>load()}>Refresh</button>}
   <SignOut/>
  </div>
 </section></main>
}

function DriveApp({email}:{email:string}){
 const [saved]=useState(()=>email?restoreSnapshot(email):null);
 const [uploaded,setUploaded]=useState<UploadedDataset|null>(saved?.report??null);
 const [status,setStatus]=useState(saved?'Google Drive · Modified '+saved.modified:'');
 useEffect(()=>{
  let stopped=false, timer=0, version=saved?.version??'', modified=saved?.modified??'';
  const controller=new AbortController();
  async function check(){
   try{
    const response=await authenticatedFetch('/api/workbook',{
     cache:'no-store',redirect:'manual',signal:AbortSignal.any([controller.signal,AbortSignal.timeout(45000)]),
     headers:{'X-Drive-Version':version}
    });
    if(stopped)return;
    if([0,401,403].includes(response.status)){
     clearReportSnapshot();
     setUploaded(null);
     setStatus('Access denied or your session expired. Sign in again with an approved Google account.');
     return;
    }
    if(response.status!==204){
     const next=response.headers.get('X-Drive-Version');
     if(!response.ok||!next)throw Error();
     const name=decodeURIComponent(response.headers.get('X-Drive-Name')!);
     const result=await parseFile(new File([await response.blob()],name));
     if(stopped)return;
     const index=result.sheets.findIndex(sh=>profile(sh).rows.length>0);
     if(index<0)throw Error();
     version=next;
     modified=new Date(response.headers.get('X-Drive-Modified')!).toLocaleString();
     const report={...result,index,name};
     setUploaded(report);
     if(email){
      const snapshot:Snapshot={email,report,version,modified};
      writeTabStorage(snapshotKey,JSON.stringify(snapshot,function(key,value){
       return this[key] instanceof Date?{milkstockDate:this[key].toISOString()}:value;
      }));
     }
    }
    setStatus('Google Drive · Modified '+modified+' · Checked '+new Date().toLocaleTimeString());
   }catch{
    if(stopped)return;
    version='';
    setStatus('Could not refresh Google Drive. Retrying in 30 seconds.');
   }
   timer=window.setTimeout(check,30000);
  }
  check();
  return ()=>{stopped=true;controller.abort();clearTimeout(timer)};
 },[]);
 if(!uploaded&&!status)return null;
 if(!uploaded)return <main className="auth-page"><section className="auth-card"><h1>MilkStock Intelligence</h1><p role="status">{status}</p><a className="button secondary" href="/">Retry</a> <SignOut/></section></main>;
 return <Workspace key={JSON.stringify(uploaded.sheets.map(s=>s.name))} uploaded={uploaded} onNewFile={()=>{}} sync={status}/>;
}
const ThemeContext=createContext<{theme:'light'|'dark';setTheme:(theme:'light'|'dark')=>void}>({theme:'light',setTheme:()=>{}});

function ThemeControls(){
 const {theme,setTheme}=useContext(ThemeContext);
 return <div className="theme-controls" role="group" aria-label="Color theme">
  <button type="button" aria-pressed={theme==='light'} onClick={()=>setTheme('light')}>Light</button>
  <button type="button" aria-pressed={theme==='dark'} onClick={()=>setTheme('dark')}>Dark</button>
 </div>;
}

export default function App(){
 const [theme,setTheme]=useState<'light'|'dark'>(()=>{
  try{return localStorage.getItem('milkstock-theme')==='dark'?'dark':'light'}
  catch{return 'light'}
 });
 useEffect(()=>{
  document.documentElement.dataset.theme=theme;
  try{localStorage.setItem('milkstock-theme',theme)}catch{}
 },[theme]);
 return <ThemeContext.Provider value={{theme,setTheme}}>
  {drive?<SignIn/>:<LocalApp/>}
 </ThemeContext.Provider>;
}
