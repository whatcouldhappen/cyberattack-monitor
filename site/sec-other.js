// The "Other Events" (Item 8.01) section of sec.html. Kept apart from the Item 1.05 count in new-sources.js.
(async()=>{
const $=id=>document.getElementById(id),box=$('other');let d;
try{const r=await fetch('api/sec-other.json');if(!r.ok)return;d=await r.json();if(!Array.isArray(d.rows)||!d.rows.length)return}catch{return}
const elem=(tag,val)=>{const e=document.createElement(tag);if(val!==undefined)e.textContent=val;return e},row=cells=>{const tr=elem('tr');tr.append(...cells.map(c=>c instanceof Node?c:elem('td',c)));return tr};
const day=s=>new Date(s+'T12:00:00Z').toLocaleDateString('en-US',{timeZone:'UTC',month:'long',day:'numeric',year:'numeric'});
const kind=r=>r.kind||'Not yet sorted',sector=r=>r.sector||'Unknown',period=(s,g)=>g==='year'?s.slice(0,4):g==='quarter'?s.slice(0,4)+' Q'+Math.ceil(+s.slice(5,7)/3):s.slice(0,7);
const tally=new Map();for(const r of d.rows)tally.set(kind(r),(tally.get(kind(r))||0)+1);
const kinds=[...tally].sort((a,b)=>(a[0]==='Not yet sorted')-(b[0]==='Not yet sorted')||b[1]-a[1]);
$('otherKinds').replaceChildren(...kinds.map(([k,n])=>row([k,Monitor.fmt(n)])),row(['All “Other Events” filings since December 18, 2023',Monitor.fmt(d.rows.length)]));
$('otherChecked').textContent=day(d.checked);
$('otherState').textContent='Coverage through '+d.through+' · '+d.source+(d.warning?' · WARNING: '+d.warning:'');
let chart=[],status=()=>'';
const dates=Monitor.range({from:'otherFrom',to:'otherThrough',history:'otherHistory'},()=>render());
const sectors=Monitor.picker('otherSector',{all:'All industries'},()=>render()),types=Monitor.picker('otherKind',{all:'All kinds'},()=>render());
function render(){
 const g=$('otherGroup').value,start=dates.from===d.start.slice(0,7)?d.start:dates.from+'-01',end=[Monitor.cap(d.through),Monitor.monthEnd(dates.to)].sort()[0];
 const rows=d.rows.filter(r=>r.date.slice(0,7)>=dates.from&&r.date.slice(0,7)<=dates.to&&sectors.has(sector(r))&&types.has(kind(r))),n=new Map(Monitor.months(dates.from,dates.to).map(m=>[period(m,g),0]));
 for(const r of rows){const k=period(r.date,g);n.set(k,n.get(k)+1)}
 chart=[...n];status=k=>Monitor.incomplete(k,g,start,end)?'incomplete':'';
 $('otherTotal').textContent=Monitor.fmt(rows.length);
 Monitor.plot($('otherChart'),chart.map(r=>r[0]),[{name:'“Other Events” filings',color:'var(--s2)',values:chart.map(r=>r[1])}],{status:i=>status(chart[i][0])});
 $('otherPeriods').replaceChildren(...chart.map(([k,v])=>row([k+(status(k)?' (incomplete)':''),Monitor.fmt(v)])).reverse());
 $('otherRows').replaceChildren(...rows.sort((a,b)=>b.date.localeCompare(a.date)).map(r=>{const td=elem('td'),a=elem('a',r.company.replace(/\s*\(CIK \d+\)/,''));a.href=r.url;a.target='_blank';a.rel='noopener';td.append(a,r.auto?' (added automatically, not yet checked)':'');return row([r.date,td,kind(r),sector(r)])}));
}
box.hidden=false; // before drawing, so the chart can measure its width
sectors.fill([...new Set(d.rows.map(sector))].sort());types.fill(kinds.map(k=>k[0]));dates.fill(Monitor.months(d.start,d.through));render();
$('otherGroup').addEventListener('change',render);
$('otherExport').addEventListener('click',()=>Monitor.download('sec-other-events-counts.csv',[['period','other_events_filings','status','industry','kind'],...chart.map(r=>[...r,status(r[0])||'complete',sectors.text,types.text])]));
if(['#other','#timing'].includes(location.hash))document.querySelector(location.hash).scrollIntoView();
})();
