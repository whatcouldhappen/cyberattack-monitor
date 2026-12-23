(()=>{
const $=id=>document.getElementById(id), hhs=document.body.dataset.source==='healthcare',M=Monitor,api='claims-summary.json';
let data,view=[];
const number=n=>Number.isSafeInteger(n)&&n>=0;
const key=(month,group)=>group==='year'?month.slice(0,4):group==='quarter'?month.slice(0,4)+' Q'+Math.ceil(+month.slice(5,7)/3):month;
const parts=s=>s.split(',').map(x=>x.trim());
function fullRows(){
 const filter=$('extraFilter').value, entity=hhs?$('extraEntity').value:'all';
 const rows=data.monthly.filter(r=>(filter==='all'||(hhs?parts(r.type).includes(filter):r.sector===filter))&&(!hhs||entity==='all'||r.entity===entity));
 const byMonth=new Map();
 for(const x of rows){const a=byMonth.get(x.period)||[0,0,0,0];a[0]+=hhs?x.breaches:x.claims;if(hhs){a[1]+=x.people;a[2]+=x.unknown;a[3]+=x.potentialPlaceholders}byMonth.set(x.period,a)}
 return byMonth;
}
function render(){
 const group=$('extraGroup').value,history=$('extraHistory').value;
 const endMonth=data.through.slice(0,7),startMonth=data.start.slice(0,7),d=new Date(endMonth+'-01T00:00:00Z');
 if(history!=='all')d.setUTCMonth(d.getUTCMonth()-Number(history)+1);
 const from=history==='all'?startMonth:[startMonth,M.iso(d).slice(0,7)].sort().at(-1);
 const start=from===startMonth?data.start:from+'-01',end=data.through,partial=k=>M.incomplete(k,group,start,end);
 const monthly=fullRows(),groups=new Map();
 for(let t=new Date(from+'-01T00:00:00Z');M.iso(t).slice(0,7)<=endMonth;t.setUTCMonth(t.getUTCMonth()+1)){
   const m=M.iso(t).slice(0,7),k=key(m,group),a=groups.get(k)||[0,0,0,0],v=monthly.get(m)||[0,0,0,0];
   for(let i=0;i<4;i++)a[i]+=v[i];groups.set(k,a);
 }
 view=[...groups].map(([k,a])=>({period:k,values:a,incomplete:partial(k)}));
 const sum=i=>view.reduce((n,r)=>n+r.values[i],0);
 $('extraTotal').textContent=M.fmt(sum(0));
 M.draw($('extraChart'),view.map(r=>[r.period,r.values[0]]),$('extraChartType').value,partial);
 if(hhs){
   $('extraPeople').textContent=M.fmt(sum(1));$('extraUnknown').textContent=M.fmt(sum(2))+' reports with unknown person count';
   $('extraPlaceholder').textContent=M.fmt(sum(3));M.draw($('peopleChart'),view.map(r=>[r.period,r.values[1]]),$('extraChartType').value,partial);
 }else{
   const latest=M.completeMonth(M.cap(end)).slice(0,7);
   $('extraLatest').textContent=latest>=startMonth?M.fmt(monthly.get(latest)?.[0]||0):'—';$('extraLatestDate').textContent=latest>=startMonth?latest:'Unavailable';
   $('extraCoverage').textContent=data.start.slice(0,7)+' – '+endMonth;
 }
 const tbody=$('extraRows');tbody.replaceChildren();
 for(const r of [...view].reverse()){
  const tr=document.createElement('tr');for(const v of [r.period+(r.incomplete?' (incomplete)':''),...r.values.slice(0,hhs?4:1).map(M.fmt)]){const td=document.createElement('td');td.textContent=v;tr.append(td)}tbody.append(tr);
 }
}
const quote=v=>'"'+String(v).replaceAll('"','""')+'"';
$('extraExport').addEventListener('click',()=>{
 const header=hhs?['period','breach_reports','reported_people_affected','unknown_person_counts','potential_placeholders_500_501','status','breach_type','covered_entity','source']:['period','claims','status','sector','source'];
 const rows=view.map(r=>[r.period,...r.values.slice(0,hhs?4:1),r.incomplete?'incomplete':'complete',$('extraFilter').value,...(hhs?[$('extraEntity').value]:[]),hhs?'HHS Office for Civil Rights':'Ransomware.live']);
 const csv=[header,...rows].map(r=>r.map(quote).join(',')).join('\n');const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download=(hhs?'hhs-healthcare-breaches':'ransomware-live-claims')+'-aggregate.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
});
for(const id of ['extraFilter','extraEntity','extraHistory','extraGroup','extraChartType'])$(id)?.addEventListener('change',()=>data&&render());
(async()=>{
 try{
  const r=await fetch(hhs?'hhs-snapshot.json':api,{signal:AbortSignal.timeout(15000)});if(!r.ok)throw Error();const d=await r.json();
  if(!Array.isArray(d.monthly)||!/^\d{4}-\d{2}-\d{2}$/.test(d.start)||!/^\d{4}-\d{2}-\d{2}$/.test(d.through)||!d.monthly.every(x=>/^\d{4}-\d{2}$/.test(x.period)&&(hhs?number(x.breaches)&&number(x.people)&&number(x.unknown)&&number(x.potentialPlaceholders)&&typeof x.type==='string'&&typeof x.entity==='string':number(x.claims)&&typeof x.sector==='string')))throw Error();
  data=d;M.updated(hhs?d.updatedAt||d.snapshotDate:d.generated,d.warning);
  if(hhs){
   const labels=[...new Set(d.monthly.flatMap(x=>parts(x.type)))].filter(x=>x!=='Hacking/IT Incident').sort();
   for(const s of labels)$('extraFilter').append(new Option(s,s));
   for(const s of [...new Set(d.monthly.map(x=>x.entity))].sort())$('extraEntity').append(new Option(s,s));
   $('extraState').textContent='Snapshot '+d.snapshotDate+' · Submission dates '+d.start+' to '+d.through+' · '+M.fmt(d.uniqueRows)+' unique reports ('+M.fmt(d.duplicatesRemoved)+' exact duplicates removed).';
  }else{
   for(const s of [...new Set(d.monthly.map(x=>x.sector))].sort())$('extraFilter').append(new Option(s,s));
   $('extraState').textContent='Stored aggregate snapshot '+d.generated.slice(0,10)+' · Discovery dates queried '+d.start+' to '+d.through+' · U.S. claims only. No victim records are displayed.';
  }
  $('extraData').hidden=false;render();
 }catch{
  M.updated(null,'Source unavailable.');$('extraState').textContent=hhs?'HHS data unavailable. No counts displayed.':'No verified aggregate snapshot available. API PRO authorization and a successful administrator refresh are required. No counts displayed.';
 }
})();
})();
