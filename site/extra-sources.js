(()=>{
const $=id=>document.getElementById(id), hhs=document.body.dataset.source==='healthcare',M=Monitor,api='claims-summary.json';
let data,view=[];
const dates=M.range({from:'extraFrom',to:'extraThrough',history:'extraHistory'},()=>data&&render());
const kinds=M.picker('extraFilter',hhs?{all:'All types',chosen:['Hacking/IT Incident']}:{all:'All sectors'},()=>data&&render());
const entities=hhs?M.picker('extraEntity',{all:'All covered entities'},()=>data&&render()):null;
const separate=M.lines(hhs?{type:kinds,entity:entities}:{sector:kinds},()=>data&&render());let series=[];
const number=n=>Number.isSafeInteger(n)&&n>=0;
const key=(month,group)=>group==='year'?month.slice(0,4):group==='quarter'?month.slice(0,4)+' Q'+Math.ceil(+month.slice(5,7)/3):month;
const parts=s=>s.split(',').map(x=>x.trim());
function fullRows(only=()=>true){
 const rows=data.monthly.filter(r=>(hhs?parts(r.type).some(kinds.has)&&entities.has(r.entity):kinds.has(r.sector))&&only(r));
 const byMonth=new Map();
 for(const x of rows){const a=byMonth.get(x.period)||[0,0,0,0];a[0]+=hhs?x.breaches:x.claims;if(hhs){a[1]+=x.people;a[2]+=x.unknown;a[3]+=x.potentialPlaceholders}byMonth.set(x.period,a)}
 return byMonth;
}
function render(){
 const group=$('extraGroup').value,from=dates.from,endMonth=dates.to,startMonth=data.start.slice(0,7),lastMonth=data.through.slice(0,7);
 const start=from===startMonth?data.start:from+'-01',end=endMonth===lastMonth?data.through:M.monthEnd(endMonth),partial=k=>M.incomplete(k,group,start,end);
 const grouped=monthly=>{
 const groups=new Map();
 for(let t=new Date(from+'-01T00:00:00Z');M.iso(t).slice(0,7)<=endMonth;t.setUTCMonth(t.getUTCMonth()+1)){
   const m=M.iso(t).slice(0,7),k=key(m,group),a=groups.get(k)||[0,0,0,0],v=monthly.get(m)||[0,0,0,0];
   for(let i=0;i<4;i++)a[i]+=v[i];groups.set(k,a);
 }
 return groups;
 };
 const monthly=fullRows(),groups=grouped(monthly),by=separate();
 view=[...groups].map(([k,a])=>({period:k,values:a,incomplete:partial(k)}));
 const sum=i=>view.reduce((n,r)=>n+r.values[i],0);
 $('extraTotal').textContent=M.fmt(sum(0));
 // A healthcare breach with two types appears in both lines.
 series=by?by.list.map(name=>({name,color:by.color(name),rows:[...grouped(fullRows(r=>by===entities?r.entity===name:hhs?parts(r.type).includes(name):r.sector===name)).values()]})):[];
 $('extraChartType').parentElement.hidden=!!by;
 const show=(target,key,i)=>{M.key($(key),series);if(by)M.plot($(target),view.map(r=>r.period),series.map(s=>({...s,values:s.rows.map(v=>v[i])})),{status:n=>view[n].incomplete?'incomplete':''});else M.draw($(target),view.map(r=>[r.period,r.values[i]]),$('extraChartType').value,partial)};
 show('extraChart','linesKey',0);
 if(hhs){
   $('extraPeople').textContent=M.fmt(sum(1));$('extraUnknown').textContent=M.fmt(sum(2))+' reports with unknown person count';
   $('extraPlaceholder').textContent=M.fmt(sum(3));show('peopleChart','peopleKey',1);
 }else{
   const latest=M.completeMonth(M.cap(end)).slice(0,7);
   $('extraLatest').textContent=latest>=startMonth?M.fmt(monthly.get(latest)?.[0]||0):'—';$('extraLatestDate').textContent=latest>=startMonth?latest:'Unavailable';
   $('extraCoverage').textContent=startMonth+' – '+lastMonth;
 }
 const tbody=$('extraRows');tbody.replaceChildren();
 M.columns($('extraRows').parentElement.querySelector('thead tr'),series);
 for(const [i,r] of [...view.entries()].reverse()){
  const tr=document.createElement('tr');for(const v of [r.period+(r.incomplete?' (incomplete)':''),...r.values.slice(0,hhs?4:1).map(M.fmt),...series.map(s=>M.fmt(s.rows[i][0]))]){const td=document.createElement('td');td.textContent=v;tr.append(td)}tbody.append(tr);
 }
}
$('extraExport').addEventListener('click',()=>{
 const header=hhs?['period','breach_reports','reported_people_affected','unknown_person_counts','potential_placeholders_500_501','status','breach_type','covered_entity','source']:['period','claims','status','sector','source'];
 header.push(...series.map(s=>s.name));
 const rows=view.map((r,i)=>[r.period,...r.values.slice(0,hhs?4:1),r.incomplete?'incomplete':'complete',kinds.text,...(hhs?[entities.text]:[]),hhs?'HHS Office for Civil Rights':'Ransomware.live',...series.map(s=>s.rows[i][0])]);
 M.download((hhs?'hhs-healthcare-breaches':'ransomware-live-claims')+'-aggregate.csv',[header,...rows]);
});
for(const id of ['extraGroup','extraChartType'])$(id).addEventListener('change',()=>data&&render());
(async()=>{
 try{
  const r=await fetch(hhs?'hhs-snapshot.json':api,{signal:AbortSignal.timeout(15000)});if(!r.ok)throw Error();const d=await r.json();
  if(!Array.isArray(d.monthly)||!/^\d{4}-\d{2}-\d{2}$/.test(d.start)||!/^\d{4}-\d{2}-\d{2}$/.test(d.through)||!d.monthly.every(x=>/^\d{4}-\d{2}$/.test(x.period)&&(hhs?number(x.breaches)&&number(x.people)&&number(x.unknown)&&number(x.potentialPlaceholders)&&typeof x.type==='string'&&typeof x.entity==='string':number(x.claims)&&typeof x.sector==='string')))throw Error();
  data=d;if(hhs)M.updated(d.updatedAt||d.snapshotDate,d.warning);else M.updatedFrom(d,d.generated);
  if(hhs){
   kinds.fill([...new Set(d.monthly.flatMap(x=>parts(x.type)))].sort());entities.fill([...new Set(d.monthly.map(x=>x.entity))].sort());
   $('extraState').textContent='Snapshot '+d.snapshotDate+' · Submission dates '+d.start+' to '+d.through+' · '+M.fmt(d.uniqueRows)+' unique reports ('+M.fmt(d.duplicatesRemoved)+' exact duplicates removed).';
  }else{
   kinds.fill([...new Set(d.monthly.map(x=>x.sector))].sort());
   $('extraState').textContent='Claims found from '+d.start+' to '+M.lastDay(d)+' · US claims only. No victim records are displayed.';
  }
  dates.fill(M.months(d.start,d.through));$('extraData').hidden=false;render();
 }catch{
  M.updated(null,'Source unavailable.');$('extraState').textContent=hhs?'HHS data unavailable. No counts displayed.':'No verified aggregate snapshot available. API PRO authorization and a successful administrator refresh are required. No counts displayed.';
 }
})();
})();
