(()=>{
const $=id=>document.getElementById(id),M=Monitor,charts=[];
const key=(m,g)=>g==='year'?m.slice(0,4):g==='quarter'?m.slice(0,4)+' Q'+Math.ceil(+m.slice(5,7)/3):m;
const yearBefore=m=>(+m.slice(0,4)-1)+m.slice(4);
function render({part,data},c){
 const group=$('flawGroup').value,history=$('flawHistory').value,all=data.monthly,last=all.at(-1).period;
 let from=all[0].period;
 if(history!=='all'){const d=new Date(last+'-01T00:00:00Z');d.setUTCMonth(d.getUTCMonth()-Number(history)+1);from=[from,M.iso(d).slice(0,7)].sort().at(-1)}
 const totals=new Map(),rows=all.filter(r=>r.period>=from);
 for(const r of rows){const k=key(r.period,group);totals.set(k,(totals.get(k)||0)+r.count)}
 const view=[...totals],partial=k=>M.incomplete(k,group,from+'-01',M.monthEnd(last));
 c.view=view.map(([k,v])=>[k,v,partial(k)?'incomplete':'complete']);
 const prior=all.find(r=>r.period===yearBefore(last))?.count??null,latest=all.at(-1).count;
 part('total').textContent=M.fmt(rows.reduce((n,r)=>n+r.count,0));part('range').textContent=from+' to '+last;
 part('latest').textContent=M.fmt(latest);part('latestDate').textContent=last;
 part('prior').textContent=prior===null?'—':M.fmt(prior);part('change').textContent=prior===null?'Not available':'Change: '+M.summaryChange(prior,latest);
 M.draw(part('chart'),view,$('flawChartType').value,partial);
 part('rows').replaceChildren(...[...c.view].reverse().map(([k,v,s])=>{const tr=document.createElement('tr');for(const x of [k+(s==='incomplete'?' (incomplete)':''),M.fmt(v)]){const td=document.createElement('td');td.textContent=x;tr.append(td)}return tr}));
}
function download(name,view){
 const csv=[['period','count','status','source'],...view.map(r=>[...r,'Our World in Data'])].map(r=>r.join(',')).join('\n');
 const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'})),a=document.createElement('a');a.href=url;a.download='security-flaws-'+name+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
for(const id of ['flawHistory','flawGroup','flawChartType'])$(id).addEventListener('change',()=>charts.forEach(c=>render(c,c)));
(async()=>{
 await Promise.all([...document.querySelectorAll('[data-flaw]')].map(async panel=>{
  const name=panel.dataset.flaw,part=p=>panel.querySelector('[data-part="'+p+'"]');
  try{
   const r=await fetch('api/owid/'+name+'.json',{signal:AbortSignal.timeout(15000)});if(!r.ok)throw Error();const data=await r.json();
   if(!Array.isArray(data.monthly)||!data.monthly.length||!data.monthly.every(x=>/^\d{4}-\d{2}$/.test(x.period)&&Number.isSafeInteger(x.count)&&x.count>=0))throw Error();
   const c={part,data,view:[]};charts.push(c);
   part('export').addEventListener('click',()=>download(name,c.view));
   part('state').textContent='Coverage '+data.monthly[0].period+' to '+data.monthly.at(-1).period+' · updated by Our World in Data '+data.updated+(data.warning?' · WARNING: '+data.warning:'');
   part('data').hidden=false;render(c,c);
  }catch{part('state').textContent='Data unavailable. No counts displayed.'}
 }));
 const missing=charts.length<document.querySelectorAll('[data-flaw]').length;
 M.updated(charts.map(c=>c.data.updated).sort()[0]||null,missing?'Some data is unavailable.':charts.some(c=>c.data.warning)?'Latest refresh failed; showing last successful data.':'');
})();
})();
