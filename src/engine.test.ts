import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseFile,profile,stats,numValues,aggregate,diagnostics,reconcile,forecast,parseDate,numberCell,cleanedCsv,findPairs,availableMeasures} from './engine';
const csv=new File(['Date,Transaction_Type,Quantity,Unit,Recipient,Remarks\n01/04/2026,Purchase,40,lt,,\n2026-04-01,Issue,35,lt,Kitchen,\n02/04/2026,Purchase,500,ml,,\n2026-04-02,Issue,15,lt,Kitchen,Verify\n2026-04-03,Issue,15,lt,Kitchen,\n2026-04-03,Issue,15,lt,Kitchen,\n2026-04-04,Issue,1000,lt,Kitchen,\n2026-04-05,Issue,,lt,Kitchen,Missing'], 'test.csv');
let parsed=await parseFile(csv),ds=profile(parsed.sheets[0]);
const col=ds.columns.find(c=>c.name==='Quantity')!,date=ds.columns.find(c=>c.name==='Date')!,type=ds.columns.find(c=>c.name==='Transaction_Type')!;
assert.equal(ds.rows.length,8);assert.equal(col.kind,'numeric');assert.equal(ds.columns[0].kind,'date');assert.deepEqual(col.units,['L','mL']);
assert.equal(stats(numValues(ds.rows,col.key,'L'))?.sum,1120);
assert.equal(stats(numValues(ds.rows,col.key,'mL'))?.sum,500);
assert.equal(diagnostics(ds.rows,ds.columns).filter(a=>a.type==='Duplicate').length,1);
assert.equal(diagnostics(ds.rows,ds.columns).filter(a=>a.type==='IQR outlier').length,1);
let r=reconcile(ds.rows,date.key,col.key,'','transactions',type.key,'Purchase','Issue');
assert(r.some(x=>x.date==='2026-04-01'&&x.gap===5&&x.status==='Mismatch'));
assert(r.some(x=>x.date==='2026-04-02'&&x.unit==='mL'&&x.status==='Missing counterpart'));
assert.equal(forecast(aggregate(ds.rows,date.key,col.key,'L'))?.future.length,30);
assert.equal(parseDate('31/02/2026'),null);assert.equal(parseDate('4/7/2026','MDY'),'2026-04-07');assert.equal(numberCell('47 lt')?.value,47);assert.equal(numberCell('47 lt')?.unit,'L');assert(cleanedCsv(ds.rows,ds.columns).includes('Quantity__unit'));
const path=process.env.TEST_WORKBOOK;
if(path){
let file=new File([readFileSync(path)],'milk_data-approved.xlsx');let wb=await parseFile(file);let data=profile(wb.sheets[0]);let pair=findPairs(data);let purchase=data.columns.find(c=>c.key===pair.left)!,issue=data.columns.find(c=>c.key===pair.right)!;console.log('Excel sheets:',wb.sheets.map(x=>x.name),'Rows:',data.rows.length,'Columns:',data.columns.map(c=>[c.name,c.kind,c.units]));console.log('Purchase:',stats(numValues(data.rows,purchase.key,'L')),'Issue:',stats(numValues(data.rows,issue.key,'L')));
assert.equal(stats(numValues(data.rows,purchase.key,'L'))?.sum,3733);assert.equal(stats(numValues(data.rows,issue.key,'L'))?.sum,3727);
assert.equal(wb.sheets.length,2);
}
console.log('All analytics checks passed.');
const {coverage,dailyGroups,dailyMonthTrend,linearForecast,flowPeriods}=await import('./business');
const forecastInput=[{date:'2026-01-01',value:10,count:1,days:1},{date:'2026-01-02',value:11,count:1,days:1},{date:'2026-01-03',value:12,count:1,days:1}];
const linear=linearForecast(forecastInput)!;assert.equal(linear.slope,1);assert.equal(linear.future[0].forecast,13);assert.equal(linear.horizon(7).total,112);assert.equal(dailyGroups(forecastInput).length,3);
assert.equal(dailyMonthTrend([{date:'2026-01',value:310,days:31,count:31},{date:'2026-02',value:140,days:14,count:14}])?.change,0);
if(path){
 const result=await parseFile(new File([readFileSync(path)],'milk_data-approved.xlsx'));const d=profile(result.sheets[0]),pair=findPairs(d),date=d.columns.find(c=>c.kind==='date')!;
 const daily=aggregate(d.rows,date.key,pair.right,'L'),month=aggregate(d.rows,date.key,pair.right,'L','month'),rec=reconcile(d.rows,date.key,pair.left,pair.right);const c=coverage(d.rows,date.key,daily);
 assert.equal(c.first,'2026-04-01');assert.equal(c.last,'2026-07-18');assert.equal(c.active,108);assert.equal(c.observations,109);assert.equal(flowPeriods(rec,'month').reduce((s,x)=>s+x.net,0),6);assert.equal(rec.filter(x=>x.leftCount&&x.rightCount&&Math.abs(x.gap)>1e-8).length,2);
 console.log('Executive report coverage:',c,'monthly rates:',month.map(m=>[m.date,m.value/m.days]),'forecast:',linearForecast(daily)?.horizon(7));
}
const {seriesProfile,pairedCorrelation,histogram}=await import('./business');
const decreasing=Array.from({length:21},(_,i)=>({date:new Date(Date.UTC(2026,0,i+1)).toISOString().slice(0,10),value:100-i,count:1,days:1}));
const sp=seriesProfile(decreasing)!;
assert.equal(sp.peak[0].date,'2026-01-01');assert.equal(sp.low[0].date,'2026-01-21');assert(sp.strongestDrop&&sp.strongestDrop.change<0);assert.equal(sp.decline?.steps,14);assert.equal(histogram(decreasing).reduce((a,b)=>a+b.count,0),21);
const gapSeries=decreasing.filter(d=>d.date!=='2026-01-08');assert.equal(seriesProfile(gapSeries)?.rolling.find(d=>d.date==='2026-01-09')?.average,null);
if(path){
 const result=await parseFile(new File([readFileSync(path)],'milk_data-approved.xlsx'));const d=profile(result.sheets[0]),pair=findPairs(d),date=d.columns.find(c=>c.kind==='date')!;
 const pd=aggregate(d.rows,date.key,pair.left,'L'),id=aggregate(d.rows,date.key,pair.right,'L'),rec=reconcile(d.rows,date.key,pair.left,pair.right);
 const a=seriesProfile(pd)!,b=seriesProfile(id)!;assert.equal(a.summary.sum,3733);assert.equal(b.summary.sum,3727);assert.equal(a.summary.count,108);assert.equal(a.peak[0].date,'2026-04-17');assert.equal(a.low[0].date,'2026-04-13');assert.equal(pairedCorrelation(rec)?.count,108);console.log('Purchase strongest week decline:',a.strongestDrop,'Correlation:',pairedCorrelation(rec),'Longest decline:',a.decline);
}

const register=profile({name:'Stock Register',matrix:[
 ['Date','PARTICULARS','Receipt','Issue','Unit'],
 ['2026-04-01','Purchase',10,null,'L'],
 ['2026-04-01','Issue',null,8,'L'],
 ['2026-04-02','Purchase',20,null,'L'],
 ['2026-04-02','Issue',null,12,'L'],
]});
const transaction=register.columns.find(c=>c.name==='PARTICULARS')!;
const purchases=register.rows.filter(row=>row.cells[transaction.key].value==='Purchase');
const numericColumns=register.columns.filter(c=>c.kind==='numeric');
const [receipt]=availableMeasures(purchases,numericColumns);
assert.deepEqual(availableMeasures(purchases,numericColumns).map(c=>c.name),['Receipt']);
assert.deepEqual(availableMeasures(register.rows.filter(row=>row.cells[transaction.key].value==='Issue'),numericColumns).map(c=>c.name),['Issue']);
assert.deepEqual(availableMeasures([],numericColumns),[]);
const totals=stats(numValues(purchases,receipt.key,'L'))!;
assert.deepEqual([totals.sum,totals.mean,totals.min,totals.max],[30,15,10,20]);
