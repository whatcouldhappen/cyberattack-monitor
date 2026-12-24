// Financial Institutions page. Reads fincen.json, which is copied by hand from FinCEN's yearly spreadsheet.
(async()=>{
const $=id=>document.getElementById(id),M=Monitor,MONTHS=['January','February','March','April','May','June','July','August','September','October','November','December'];
const KINDS={'The institution':['institution','var(--s1)'],'Its customers':['customers','var(--s2)'],'Other cyber events':['other','var(--s3)']};
let data,table=[];
const dates=M.range({from:'fincenFrom',to:'fincenThrough'},()=>render()),kinds=M.picker('fincenKind',{need:true,chosen:['The institution','Its customers']},()=>render());
const row=(cells,tag)=>cells.map(c=>{const e=document.createElement(tag);e.textContent=c;return e});
function render(){
 const years=data.years.filter(y=>String(y.year)>=dates.from&&String(y.year)<=dates.to),series=kinds.list.map(n=>({name:n,color:KINDS[n][1],values:years.map(y=>Number.isSafeInteger(y[KINDS[n][0]])?y[KINDS[n][0]]:null)}));
 M.key($('fincenKey'),series);M.plot($('fincenChart'),years.map(y=>String(y.year)),series);
 $('fincenHead').replaceChildren(...row(['Year',...series.map(s=>s.name)],'th'));
 $('fincenRows').replaceChildren(...years.map((y,i)=>{const tr=document.createElement('tr');tr.append(...row([y.year,...series.map(s=>s.values[i]===null?'—':M.fmt(s.values[i]))],'td'));return tr}).reverse());
 table=[['year',...series.map(s=>s.name)],...years.map((y,i)=>[y.year,...series.map(s=>s.values[i])])];
}
$('fincenExport').addEventListener('click',()=>M.download('fincen-cyber-reports.csv',table));
try{
 const r=await fetch('fincen.json',{signal:AbortSignal.timeout(15000)});if(!r.ok)throw Error('HTTP '+r.status);
 data=await r.json();if(!Array.isArray(data.years)||!data.years.length||!data.years.every(y=>[y.year,y.institution,y.customers].every(Number.isSafeInteger)))throw Error('unexpected format');
 const last=data.years.at(-1).year,[cy,cm]=data.checked.split('-');
 $('fincenWarning').textContent='Old data: these numbers stop at December '+last+'. FinCEN does not appear to update these files often. When last checked in '+MONTHS[cm-1]+' '+cy+', there was nothing newer.';
 if(/^https:\/\/www\.fincen\.gov\//.test(data.url))$('fincenLink').href=data.url;
 kinds.fill(Object.keys(KINDS));dates.fill(data.years.map(y=>String(y.year)));$('fincenData').hidden=false;render();
}catch(e){console.error(e);$('fincenWarning').textContent='Data unavailable. No counts displayed.'}
})();
