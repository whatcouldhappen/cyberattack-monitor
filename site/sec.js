// The SEC page: Item 1.05 filings, "Other Events" (Item 8.01) filings and a combined line.
(async()=>{
const $=id=>document.getElementById(id),load=async f=>{const r=await fetch(f,{signal:AbortSignal.timeout(25000)});if(!r.ok)throw Error();const d=await r.json();if(!Array.isArray(d.rows)||!d.rows.length)throw Error();return d};
const main='Item 1.05',extra='“Other Events”',updates='Item 1.05 updates',both='Combined',color={[both]:'var(--navy)',[main]:'var(--s1)',[extra]:'var(--s2)',[updates]:'var(--s3)'};
const [a,b]=await Promise.all([load('api/sec-incidents.json').catch(()=>load('sec-snapshot.json').then(d=>({...d,warning:'Showing an older saved copy.'})).catch(()=>null)),load('api/sec-other.json').catch(()=>null)]);
if(!a){$('state').textContent='The SEC data did not load. Please try again later.';Monitor.updated(null);return}
const cik=r=>r.cik||Number(r.company.match(/CIK (\d+)/)?.[1])||r.company,name=r=>r.company.replace(/\s*\(CIK \d+\)/,'').replace(/\s+/g,' '),sector=r=>r.sector||'Unknown';
const others=(b?.rows||[]).map(r=>({...r,heading:extra})),rows=[...others,...a.rows.map(r=>({...r,heading:r.form==='8-K'?main:updates}))];
// A company that used "Other Events" first and Item 1.05 within 60 days was reporting the same attack. The combined line counts it once, at the first filing.
for(const r of rows)r.repeat=r.heading===main&&others.some(o=>cik(o)===cik(r)&&r.date>=o.date&&r.date<=Monitor.add(o.date,60));
const inBoth=r=>r.heading===extra||r.heading===main&&!r.repeat;
const start=a.start,through=[a.through,b?.through||a.through].sort()[0];
const elem=(tag,val)=>{const e=document.createElement(tag);if(val!==undefined)e.textContent=val;return e},row=cells=>{const tr=elem('tr');tr.append(...cells.map(c=>c instanceof Node?c:elem('td',c)));return tr},fmt=Monitor.fmt;
const day=s=>new Date(s+'T12:00:00Z').toLocaleDateString('en-US',{timeZone:'UTC',month:'long',day:'numeric',year:'numeric'});
const period=(s,g)=>{if(g==='year')return s.slice(0,4);if(g==='quarter')return s.slice(0,4)+' Q'+Math.ceil(+s.slice(5,7)/3);if(g==='week'){const d=new Date(s+'T00:00:00Z');d.setUTCDate(d.getUTCDate()-((d.getUTCDay()+6)%7));return Monitor.iso(d)}return g==='day'?s:s.slice(0,7)};
let chart=[],series=[],status=()=>'';
const dates=Monitor.range({from:'from',to:'through',history:'history'},()=>render());
const sectors=Monitor.picker('sector',{all:'All industries'},()=>render()),headings=Monitor.picker('heading',{need:true,chosen:b?[main,extra]:[main]},()=>render()),separate=Monitor.lines({sector:sectors},()=>render());
function render(){
 const g=$('group').value,first=dates.from===start.slice(0,7)?start:dates.from+'-01',last=[Monitor.cap(through),Monitor.monthEnd(dates.to)].sort()[0];
 const shown=rows.filter(r=>headings.has(r.heading)&&r.date>=first&&r.date<=Monitor.monthEnd(dates.to)&&sectors.has(sector(r))&&($('scope').value==='all'||r.us===true));
 const pair=headings.has(main)&&headings.has(extra),by=separate(),keys=[];
 for(let d=first;d<=[through,Monitor.monthEnd(dates.to)].sort()[0];d=Monitor.add(d,1)){const k=period(d,g);if(keys.at(-1)!==k)keys.push(k)}
 const count=(label,test,c)=>{const n=new Map(keys.map(k=>[k,0]));for(const r of shown)if(test(r)){const k=period(r.date,g);if(n.has(k))n.set(k,n.get(k)+1)}return {name:label,color:c,values:[...n.values()]}};
 status=i=>Monitor.incomplete(keys[i],g,first,last)?'incomplete':'';chart=keys;
 const kept=pair?r=>inBoth(r):()=>true;
 series=by?by.list.map(s=>count(s,r=>sector(r)===s&&kept(r),by.color(s))):[...(pair?[count(both,inBoth,color[both])]:[]),...headings.list.map(h=>count(h,r=>r.heading===h,color[h]))];
 const full=keys.findLastIndex((k,i)=>!status(i));
 $('totals').replaceChildren(...series.map(s=>{const card=elem('article'),label=elem('span',s.name),n=elem('strong',fmt(s.values.reduce((x,y)=>x+y,0)));label.style.setProperty('--k',s.color);card.append(label,n,elem('small',full<0?'No finished period yet':keys[full]+': '+fmt(s.values[full])));return card}));
 $('repeats').hidden=!pair;
 Monitor.plot($('chart'),keys,series,{status});
 $('periodHead').replaceChildren(...['Period',...series.map(s=>s.name)].map(t=>elem('th',t)));
 $('periodRows').replaceChildren(...keys.map((k,i)=>row([k+(status(i)?' (incomplete)':''),...series.map(s=>fmt(s.values[i]))])).reverse());
 $('listCount').textContent=fmt(shown.length);
 $('filingRows').replaceChildren(...shown.sort((x,y)=>y.date.localeCompare(x.date)).map(r=>{const td=elem('td'),l=elem(r.url?'a':'span',name(r));if(r.url){l.href=r.url;l.target='_blank';l.rel='noopener'}td.append(l,r.auto?' (added automatically, not yet checked)':r.repeat?' (same attack as an earlier “Other Events” filing)':'');return row([r.date,td,r.heading,r.heading===extra?r.kind||'Not yet sorted':'—',sector(r),r.form])}));
}
$('content').hidden=false; // before drawing, so the chart can measure its width
Monitor.updated(a.generated?.length===7?a.generated+'-01':a.generated,[a.warning,b?b.warning:'“Other Events” filings did not load.'].filter(Boolean).join(' '));
const all=h=>fmt(rows.filter(r=>r.heading===h).length);
$('state').textContent='Large numbers are totals for the dates chosen. The number below each is the latest finished period. All filings from '+day(start)+' to '+day(through)+': '+all(main)+' under Item 1.05 (plus '+all(updates)+' updates)'+(b?' and '+all(extra)+' under “Other Events”':'')+'.';
if(b){
 const tally=new Map();for(const r of others)tally.set(r.kind||'Not yet sorted',(tally.get(r.kind||'Not yet sorted')||0)+1);
 $('kinds').replaceChildren(...[...tally].sort((x,y)=>(x[0]==='Not yet sorted')-(y[0]==='Not yet sorted')||y[1]-x[1]).map(([k,n])=>row([k,fmt(n)])));$('checked').textContent=day(b.checked);
}
$('scope').options[1].disabled=!rows.some(r=>r.us===true);
sectors.fill([...new Set(rows.map(sector))].sort());headings.fill([main,extra,updates].filter(h=>rows.some(r=>r.heading===h)));dates.fill(Monitor.months(start,through));render();
for(const id of ['group','scope'])$(id).addEventListener('change',render);
$('export').addEventListener('click',()=>Monitor.download('sec-counts.csv',[['period',...series.map(s=>s.name),'status','industry','headings'],...chart.map((k,i)=>[k,...series.map(s=>s.values[i]),status(i)||'complete',sectors.text,headings.text])]));
// A link such as sec.html#timing opens that part of the page.
const open=()=>{const t=location.hash.length>1&&$(location.hash.slice(1));if(t?.tagName==='DETAILS'){t.open=true;t.scrollIntoView()}};
addEventListener('hashchange',open);open();
})();
