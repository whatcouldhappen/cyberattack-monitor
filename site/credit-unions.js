// Credit unions page. Reads credit-unions.json, which is typed in by hand from NCUA's yearly reports.
(()=>{
const $=id=>document.getElementById(id),M=Monitor;
const MONTHS=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const make=(tag,text)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;return e};
const label=p=>[p.start,p.end].map(d=>MONTHS[+d.slice(5,7)-1]+' '+d.slice(0,4)).join(' – ');
const months=p=>Math.round((Date.parse(p.end)-Date.parse(p.start))/86400000/30.44);
const perMonth=p=>Math.round(p.incidents/months(p));
const valid=p=>Number.isSafeInteger(p.incidents)&&[p.start,p.end].every(d=>/^\d{4}-\d{2}-\d{2}$/.test(d))&&/^https:\/\/ncua\.gov\//.test(p.url);
function figure(name,value,note){const a=make('article');a.append(make('span',name),make('strong',value),make('small',note));return a}
(async()=>{
 try{
  const r=await fetch('credit-unions.json',{signal:AbortSignal.timeout(15000)});if(!r.ok)throw Error('HTTP '+r.status);
  const d=await r.json(),all=[d.firstMonths,...d.years].filter(Boolean);
  if(d.years.length<2||!all.every(valid))throw Error('unexpected format');
  const [before,now]=d.years.slice(-2);
  $('cuFigures').replaceChildren(figure(label(now),M.fmt(now.incidents),'Latest year'),figure(label(before),M.fmt(before.incidents),'Year before'),figure('Change',M.change(before.incidents,now.incidents),'Between those two years'));
  M.draw($('cuChart'),all.map(p=>[label(p),perMonth(p)]),'bar',()=>false);
  $('cuRows').replaceChildren(...[...all].reverse().map(p=>{const tr=make('tr'),td=make('td'),a=make('a','NCUA report');a.href=p.url;td.append(a);tr.append(make('td',label(p)+(months(p)<12?' ('+months(p)+' months)':'')),make('td',M.fmt(p.incidents)),make('td','About '+M.fmt(perMonth(p))),td);return tr}));
  if(d.firstMonths?.thirdPartyPercent)$('cuShare').textContent='In the first eight months, about '+d.firstMonths.thirdPartyPercent+'% involved an outside company.';
  // The yearly data is not stale until the next report is overdue, so show plain dates here.
  $('sourceUpdated').textContent='Data through '+now.end+' · yearly totals, last checked '+d.updatedAt;
  $('cuState').hidden=true;$('cuData').hidden=false;
 }catch(e){console.error(e);M.updated(null,'Source unavailable.');$('cuState').textContent='Data unavailable. No counts displayed.'}
})();
})();
