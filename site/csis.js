(()=>{
const $=id=>document.getElementById(id),el=(tag,v)=>{const n=document.createElement(tag);if(v!==undefined)n.textContent=v;return n};
let data,counts=[],entries=[],chartPartial=()=>false;
const redraw=()=>data&&render(),dates=Monitor.range({from:'csisFrom',to:'csisThrough',history:'csisHistory'},redraw),sectors=Monitor.picker('csisSector',{all:'All sectors'},redraw),statuses=Monitor.picker('csisStatus',{all:'All statuses'},redraw),separate=Monitor.lines({sector:sectors,status:statuses},redraw);let series=[];
const period=(s,g)=>g==='year'?s.slice(0,4):g==='quarter'?s.slice(0,4)+' Q'+Math.ceil(+s.slice(5,7)/3):s;
function render(){
 const g=$('csisGroup').value,from=dates.from,to=dates.to;
 entries=data.entries.filter(r=>r.period>=from&&r.period<=to&&sectors.has(r.sector)&&statuses.has(r.status)).sort((a,b)=>b.period.localeCompare(a.period)||a.page-b.page);
 const m=new Map();for(const k of Monitor.months(from,to))m.set(period(k,g),0);
 for(const r of entries){const k=period(r.period,g);m.set(k,(m.get(k)||0)+1)}
 counts=[...m];const partial=k=>Monitor.incomplete(k,g,from+'-01',Monitor.monthEnd(to));chartPartial=partial;const complete=counts.filter(r=>!partial(r[0]));$('csisTotal').textContent=entries.length.toLocaleString();$('csisLatest').textContent=complete.at(-1)?.[1]??'—';$('csisLatestDate').textContent=complete.at(-1)?.[0]||'—';$('csisReported').textContent=entries.filter(x=>x.status==='Reported compromise or disruption').length.toLocaleString();
 const by=separate();$('csisChartType').parentElement.hidden=!!by;
 series=by?by.list.map(name=>{const n=new Map(counts.map(r=>[r[0],0]));for(const r of entries)if((by===sectors?r.sector:r.status)===name){const k=period(r.period,g);n.set(k,n.get(k)+1)}return {name,color:by.color(name),values:[...n.values()]}}):[];
 Monitor.key($('linesKey'),series);Monitor.columns($('csisRows').parentElement.querySelector('thead tr'),series);
 if(by)Monitor.plot($('csisChart'),counts.map(r=>r[0]),series,{status:i=>partial(counts[i][0])?'incomplete':''});else Monitor.draw($('csisChart'),counts,$('csisChartType').value,partial);
 $('csisRows').replaceChildren(...counts.map(([k,v],i)=>{const tr=el('tr');tr.append(el('td',k+(partial(k)?' (incomplete)':'')),el('td',v),...series.map(s=>el('td',s.values[i])));return tr}).reverse());
 const trs=entries.map(r=>{const tr=el('tr'),td=el('td'),a=el('a','PDF p. '+r.page);a.href=data.pdf+'#page='+r.page;a.target='_blank';a.rel='noopener';td.append(a);tr.append(el('td',r.period),el('td',r.target),el('td',r.sector),el('td',r.status),td);return tr});
 if(!trs.length){const tr=el('tr'),td=el('td','No coded entries match these filters.');td.colSpan=5;tr.append(td);trs.push(tr)}
 $('csisEntries').replaceChildren(...trs)
}
for(const id of ['csisGroup','csisChartType'])$(id).addEventListener('change',()=>data&&render());
$('csisExport').addEventListener('click',()=>Monitor.download('csis-selected-period-counts.csv',[['period','selected_timeline_entries','status',...series.map(s=>s.name)],...counts.map((r,i)=>[...r,chartPartial(r[0])?'incomplete':'complete',...series.map(s=>s.values[i])])]));
$('csisExportEntries').addEventListener('click',()=>Monitor.download('csis-selected-entries.csv',[['timeline_month','target','sector','status','source'],...entries.map(r=>[r.period,r.target,r.sector,r.status,data.pdf+'#page='+r.page])]));
(async()=>{try{const r=await fetch('csis-snapshot.json');if(!r.ok)throw Error();const j=await r.json();if(!Array.isArray(j.entries)||!j.entries.length)throw Error();data=j;Monitor.updated(j.archive||j.reviewed);sectors.fill([...new Set(data.entries.map(r=>r.sector))].sort());statuses.fill([...new Set(data.entries.map(r=>r.status))].sort());dates.fill(Monitor.months(data.start,data.through));$('csisState').textContent='Reviewed snapshot · '+data.entries.length+' selected entries · '+data.start+' to '+data.through+' · coded '+data.reviewed+' · not an exhaustive dataset';$('csisData').hidden=false;render()}catch{Monitor.updated(null,'Source unavailable.');$('csisState').textContent='Archive snapshot unavailable. No counts displayed.'}})();
})();
