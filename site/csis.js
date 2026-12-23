(()=>{
const $=id=>document.getElementById(id),el=(tag,v)=>{const n=document.createElement(tag);if(v!==undefined)n.textContent=v;return n};
let data,counts=[],entries=[],chartPartial=()=>false;
const period=(s,g)=>g==='year'?s.slice(0,4):g==='quarter'?s.slice(0,4)+' Q'+Math.ceil(+s.slice(5,7)/3):s;
const date=s=>new Date(s+'-01T00:00:00Z');
function render(){
 const h=$('csisHistory').value,g=$('csisGroup').value,sector=$('csisSector').value,status=$('csisStatus').value;
 let first=date(data.start),last=date(data.through);
 if(h!=='all'){const d=date(data.through);d.setUTCMonth(d.getUTCMonth()-Number(h)+1);if(d>first)first=d}
 const from=first.toISOString().slice(0,7),to=data.through;
 entries=data.entries.filter(r=>r.period>=from&&r.period<=to&&(sector==='all'||r.sector===sector)&&(status==='all'||r.status===status)).sort((a,b)=>b.period.localeCompare(a.period)||a.page-b.page);
 const m=new Map();for(let d=new Date(first);d<=last;d.setUTCMonth(d.getUTCMonth()+1))m.set(period(d.toISOString().slice(0,7),g),0);
 for(const r of entries){const k=period(r.period,g);m.set(k,(m.get(k)||0)+1)}
 counts=[...m];const partial=k=>Monitor.incomplete(k,g,from+'-01',Monitor.monthEnd(to));chartPartial=partial;const complete=counts.filter(r=>!partial(r[0]));$('csisTotal').textContent=entries.length.toLocaleString();$('csisLatest').textContent=complete.at(-1)?.[1]??'—';$('csisLatestDate').textContent=complete.at(-1)?.[0]||'—';$('csisReported').textContent=entries.filter(x=>x.status==='Reported compromise or disruption').length.toLocaleString();
 Monitor.draw($('csisChart'),counts,$('csisChartType').value,partial);
 $('csisRows').replaceChildren(...counts.slice().reverse().map(([k,v])=>{const tr=el('tr');tr.append(el('td',k+(partial(k)?' (incomplete)':'')),el('td',v));return tr}));
 const trs=entries.map(r=>{const tr=el('tr'),td=el('td'),a=el('a','PDF p. '+r.page);a.href=data.pdf+'#page='+r.page;a.target='_blank';a.rel='noopener';td.append(a);tr.append(el('td',r.period),el('td',r.target),el('td',r.sector),el('td',r.status),td);return tr});
 if(!trs.length){const tr=el('tr'),td=el('td','No coded entries match these filters.');td.colSpan=5;tr.append(td);trs.push(tr)}
 $('csisEntries').replaceChildren(...trs)
}
const quote=s=>'"'+String(s).replaceAll('"','""')+'"';function download(name,rows){const url=URL.createObjectURL(new Blob([rows.map(r=>r.map(quote).join(',')).join('\n')],{type:'text/csv;charset=utf-8'})),a=el('a');a.href=url;a.download=name;a.click();URL.revokeObjectURL(url)}
for(const id of ['csisHistory','csisGroup','csisSector','csisStatus','csisChartType'])$(id).addEventListener('change',()=>data&&render());
$('csisExport').addEventListener('click',()=>download('csis-selected-period-counts.csv',[['period','selected_timeline_entries','status'],...counts.map(r=>[...r,chartPartial(r[0])?'incomplete':'complete'])]));
$('csisExportEntries').addEventListener('click',()=>download('csis-selected-entries.csv',[['timeline_month','target','sector','status','source'],...entries.map(r=>[r.period,r.target,r.sector,r.status,data.pdf+'#page='+r.page])]));
(async()=>{try{const r=await fetch('csis-snapshot.json');if(!r.ok)throw Error();const j=await r.json();if(!Array.isArray(j.entries)||!j.entries.length)throw Error();data=j;Monitor.updated(j.archive||j.reviewed);for(const [id,key] of [['csisSector','sector'],['csisStatus','status']])for(const value of [...new Set(data.entries.map(r=>r[key]))].sort())$(id).append(new Option(value,value));$('csisState').textContent='Reviewed snapshot · '+data.entries.length+' selected entries · '+data.start+' to '+data.through+' · coded '+data.reviewed+' · not an exhaustive dataset';$('csisData').hidden=false;render()}catch{Monitor.updated(null,'Source unavailable.');$('csisState').textContent='Archive snapshot unavailable. No counts displayed.'}})();
})();
