(()=>{
const $=id=>document.getElementById(id),M=Monitor,charts=[];
const redraw=()=>charts.forEach(c=>render(c,c)),dates=M.range({from:'flawFrom',to:'flawThrough',history:'flawHistory'},redraw);
const NAMES={exploited:'Security Flaws Exploited',published:'New Known Flaws',npm:'Harmful code packages'};
const lists=M.picker('flawLists',{all:'All three lists'},()=>{for(const p of document.querySelectorAll('[data-flaw]'))p.hidden=!lists.has(NAMES[p.dataset.flaw])});lists.fill(Object.values(NAMES));
const key=(m,g)=>g==='year'?m.slice(0,4):g==='quarter'?m.slice(0,4)+' Q'+Math.ceil(+m.slice(5,7)/3):m;
const yearBefore=m=>(+m.slice(0,4)-1)+m.slice(4);
function render({part,data},c){
 const group=$('flawGroup').value,all=data.monthly,last=all.at(-1).period,from=[all[0].period,dates.from].sort()[1],to=[last,dates.to].sort()[0];
 const totals=new Map(),rows=all.filter(r=>r.period>=from&&r.period<=to);
 for(const r of rows){const k=key(r.period,group);totals.set(k,(totals.get(k)||0)+r.count)}
 const view=[...totals],partial=k=>M.incomplete(k,group,from+'-01',M.monthEnd(to));
 c.view=view.map(([k,v])=>[k,v,partial(k)?'incomplete':'complete']);
 const prior=all.find(r=>r.period===yearBefore(last))?.count??null,latest=all.at(-1).count;
 part('total').textContent=M.fmt(rows.reduce((n,r)=>n+r.count,0));part('range').textContent=rows.length?from+' to '+to:'No data for these dates';
 part('latest').textContent=M.fmt(latest);part('latestDate').textContent=last;
 part('prior').textContent=prior===null?'—':M.fmt(prior);part('change').textContent=prior===null?'Not available':'Change: '+M.summaryChange(prior,latest);
 M.draw(part('chart'),view,$('flawChartType').value,partial);
 part('rows').replaceChildren(...[...c.view].reverse().map(([k,v,s])=>{const tr=document.createElement('tr');for(const x of [k+(s==='incomplete'?' (incomplete)':''),M.fmt(v)]){const td=document.createElement('td');td.textContent=x;tr.append(td)}return tr}));
}
for(const id of ['flawGroup','flawChartType'])$(id).addEventListener('change',redraw);
(async()=>{
 await Promise.all([...document.querySelectorAll('[data-flaw]')].map(async panel=>{
  const name=panel.dataset.flaw,part=p=>panel.querySelector('[data-part="'+p+'"]');
  try{
   const r=await fetch('api/owid/'+name+'.json',{signal:AbortSignal.timeout(15000)});if(!r.ok)throw Error();const data=await r.json();
   if(!Array.isArray(data.monthly)||!data.monthly.length||!data.monthly.every(x=>/^\d{4}-\d{2}$/.test(x.period)&&Number.isSafeInteger(x.count)&&x.count>=0))throw Error();
   const c={part,data,view:[]};charts.push(c);
   part('export').addEventListener('click',()=>M.download('security-flaws-'+name+'.csv',[['period','count','status','source'],...c.view.map(r=>[...r,'Our World in Data'])]));
   part('state').textContent='Coverage '+data.monthly[0].period+' to '+data.monthly.at(-1).period+' · updated by Our World in Data '+data.updated+(data.warning?' · WARNING: '+data.warning:'');
   part('data').hidden=false;
  }catch{part('state').textContent='Data unavailable. No counts displayed.'}
 }));
 if(charts.length){const m=charts.flatMap(c=>[c.data.monthly[0].period,c.data.monthly.at(-1).period]).sort();dates.fill(M.months(m[0],m.at(-1)));redraw()}
 // The page grows as the charts load, so go to the chosen list again.
 if(NAMES[location.hash.slice(1)])$(location.hash.slice(1)).scrollIntoView();
 const missing=charts.length<document.querySelectorAll('[data-flaw]').length;
 M.updated(charts.map(c=>c.data.updated).sort()[0]||null,missing?'Some data is unavailable.':charts.some(c=>c.data.warning)?'Latest refresh failed; showing last successful data.':'');
})();
})();
