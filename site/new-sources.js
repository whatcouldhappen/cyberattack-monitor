// The Reported ransomware page (Comparitech). The SEC page has its own script, sec.js.
(()=>{
const $=id=>document.getElementById(id);
let data,chart=[],status=()=>'';const fmt=n=>n.toLocaleString('en-US');
const dates=Monitor.range({from:'sourceFrom',to:'sourceThrough',history:'sourceHistory'},()=>render());
const elem=(tag,val)=>{const e=document.createElement(tag);if(val!==undefined)e.textContent=val;return e};
const period=(s,g)=>g==='year'?s.slice(0,4):g==='quarter'?s.slice(0,4)+' Q'+Math.ceil(Number(s.slice(5,7))/3):s.slice(0,7);
function show(d,isLive){data=d;Monitor.updated(d.generated,d.warning||(!isLive?'Using saved snapshot.':''));
dates.fill(d.monthly.map(r=>r.period));
$('sourceState').textContent=(isLive?'Source refreshed · ':'Verified historical snapshot · ')+'Published '+String(d.generated).slice(0,10)+' · Comparitech';
$('sourceData').hidden=false;render()}
function render(){if(!data)return;const g=$('group').value,start=dates.from+'-01',end=Monitor.monthEnd(dates.to);
const coverageEnd=[Monitor.cap(data.generated.slice(0,10)),end].sort()[0],prelimStart=Monitor.preliminaryStart(data.monthly.at(-1).period);
status=k=>[Monitor.bounds(k,g)[1]>=prelimStart?'preliminary':'',Monitor.incomplete(k,g,start,coverageEnd)?'incomplete':''].filter(Boolean).join('; ');
const totals=new Map();for(const r of data.monthly)if(r.period>=dates.from&&r.period<=dates.to){const k=period(r.period,g);totals.set(k,(totals.get(k)||0)+r.incident_count)}
chart=[...totals].sort((a,b)=>a[0].localeCompare(b[0]));const done=chart.filter(r=>!status(r[0])).at(-1);
$('sourceTotal').textContent=fmt(chart.reduce((a,r)=>a+r[1],0));$('sourceUnit').textContent='Reported incidents';$('sourceLatest').textContent=done?fmt(done[1]):'—';$('sourceLatestDate').textContent=done?.[0]||'No complete non-preliminary period';$('sourceAll').textContent=fmt(data.primary);$('sourceCoverage').textContent=data.monthly[0].period+' to '+data.monthly.at(-1).period;
Monitor.draw($('sourceChart'),chart,$('sourceChartType').value,k=>!!status(k),status);
$('sourceRows').replaceChildren(...chart.map(([k,v])=>{const tr=elem('tr');tr.append(elem('td',k+(status(k)?' ('+status(k)+')':'')),elem('td',fmt(v)));return tr}).reverse());
}
for(const id of ['group','sourceChartType'])$(id).addEventListener('change',render);
$('sourceExport').addEventListener('click',()=>Monitor.download('ransomware-counts.csv',[['period','count','status'],...chart.map(r=>[...r,status(r[0])||'complete'])]));
(async()=>{try{const r=await fetch('ransomware-snapshot.json');if(!r.ok)throw Error();show(await r.json(),false)}catch{$('sourceState').textContent='No verified snapshot is available.'}try{const r=await fetch('api/ransomware.json',{signal:AbortSignal.timeout(25000)});if(!r.ok)throw Error();const d=await r.json();if(!Array.isArray(d.monthly)||d.monthly.length<108)throw Error();show(d,!d.snapshot)}catch{if(data){$('sourceState').textContent+=' · Live refresh unavailable; displaying saved data.';Monitor.updated(data.generated,'Live refresh failed; using saved data.')}else Monitor.updated(null,'No verified data available.')}})();
})();
