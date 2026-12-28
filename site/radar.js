'use strict';
const $=id=>document.getElementById(id);
const fmt=n=>Number.isFinite(n)?n.toLocaleString('en-US',{maximumFractionDigits:2}):'—';
let share=null,total=null,view=null,pending=0;
const number=v=>v===null||v===''||v===undefined?null:Number.isFinite(Number(v))?Number(v):null;
const cell=(row,text,tag='td')=>{const e=document.createElement(tag);e.textContent=text;row.append(e)};
const clean=name=>name.replaceAll('_',' ');
function state(title,description){const s=document.createElement('strong'),p=document.createElement('p');s.textContent=title;p.textContent=description;$('radarState').replaceChildren(s,p)}
// A period is complete once Cloudflare's data covers all of it.
function complete(day,source,span){const end=Monitor.add(day,span),known=[source.requestEnd?.slice(0,10)||Monitor.today(),/^\d{4}-\d{2}-\d{2}/.test(source.lastUpdated||'')?source.lastUpdated.slice(0,10):Monitor.today(),Monitor.today()].sort()[0];return end<=known&&(!source.requestStart||day>=source.requestStart.slice(0,10))&&(span!==7||new Date(day+'T00:00:00Z').getUTCDay()===1)}
const dates=Monitor.range({from:'radarFrom',to:'radarThrough'},()=>render());
// Up to four industries.
const industries=Monitor.picker('radarIndustry',{need:true,max:4,chosen:['Financial Services']},()=>render());
function render(){
 if(!share)return;
 const all=$('radarShow').value==='total',source=all?total:share;
 document.querySelector('#radarIndustry').parentElement.hidden=all;
 $('radarChartTitle').textContent=all?'Overall attack volume over time':'Share of attack traffic by industry';
 $('radarExport').disabled=!source;
 if(!source){$('radarFigures').replaceChildren();$('radarHead').replaceChildren();$('radarRows').replaceChildren();$('radarKey').replaceChildren();$('radarUnit').textContent='';$('radarChart').textContent='Overall volume is unavailable for these choices. Industry shares remain available.';return}
 Monitor.updatedFrom(source,source.lastUpdated||source.fetchedAt);
 const span=source.interval==='1w'?7:1,word=span===7?'week':'day',unit=all?'':'%';
 const days=source.timestamps.map(d=>d.slice(0,10)),keep=days.map((d,i)=>i).filter(i=>days[i]>=dates.from&&days[i]<=dates.to),shown=keep.map(i=>days[i]),done=shown.map(d=>complete(d,source,span));
 const series=(all?[['All industries',source.values]]:industries.list.map(n=>[n,source.industries[n]||[]])).map(([name,v])=>({name:clean(name),color:all?'var(--s1)':industries.color(name),values:keep.map(i=>number(v[i]))}));
 $('radarUnit').textContent=all?'Relative attack traffic, not a count of attacks. The highest '+word+' in the Dates choice is 100, so 50 means half of that peak. Changing Dates changes the scale.':'Share of all measured attack traffic aimed at each industry. Not a count of attacks.';
 const finished=shown.map((d,i)=>i).filter(i=>done[i]).slice(-2);
 $('radarFigures').replaceChildren(...series.map(s=>{
  const a=document.createElement('article'),[p,l]=finished.length===2?finished.map(i=>s.values[i]):[null,s.values[finished[0]]??null];
  const add=(tag,text)=>{const e=document.createElement(tag);e.textContent=text;a.append(e)};
  add('span',s.name);add('strong',l===null?'—':fmt(l)+unit);add('small',all?'Relative volume (peak = 100)':'of all attack traffic');
  add('small',finished.length?'Latest complete '+word+(span===7?', starting ':', ')+shown[finished.at(-1)]:'No complete '+word+' in these dates');
  if(p!==null&&l!==null)add('small',fmt(p)+unit+' the '+word+' before ('+(Math.abs(l-p)<.005?'0':(l>p?'+':'')+fmt(l-p))+' points)');
  return a;
 }));
 Monitor.key($('radarKey'),series);
 Monitor.plot($('radarChart'),shown,series,{status:i=>done[i]?'':'incomplete',unit});
 $('radarHead').replaceChildren();cell($('radarHead'),'Period start (UTC)','th');for(const s of series)cell($('radarHead'),s.name+(all?' (peak = 100)':' (% of attack traffic)'),'th');
 view=[['Period start (UTC)',...series.map(s=>s.name+(all?' (volume index, peak = 100)':' (share of attack traffic, %)')),'status'],...shown.map((d,i)=>[d,...series.map(s=>s.values[i]),done[i]?'complete':'incomplete'])];
 $('radarRows').replaceChildren(...shown.map((d,i)=>{const tr=document.createElement('tr');cell(tr,d+(done[i]?'':' (incomplete)'));for(const s of series)cell(tr,fmt(s.values[i]??NaN));return tr}).reverse());
}
// Offer only the views that have a data file. A choice with no file at all is hidden; one that only fits other settings is greyed out.
const CHOICES=['radarScope','radarLayer','radarRange','radarInterval'];let views=null;
function limitChoices(){
 if(!views?.length)return;let fits=views;
 CHOICES.forEach((id,i)=>{
  const select=$(id),has=(list,o)=>list.some(v=>v[i]===o.value),options=[...select.options];
  for(const o of options){o.hidden=!has(views,o);o.disabled=!has(fits,o)}
  if(select.selectedOptions[0]?.disabled)select.value=options.find(o=>!o.disabled).value;
  select.parentElement.hidden=options.filter(o=>!o.hidden).length<2;
  fits=fits.filter(v=>v[i]===select.value);
 });
 const note=$('radarAppNote');if(note)note.hidden=!views.some(v=>v[1]==='7');
}
async function loadViews(){try{const r=await fetch('api/radar/views.json');if(r.ok){const d=await r.json();if(Array.isArray(d))views=d.map(v=>v.split('-'))}}catch(e){console.error('views.json',e)}}
async function loadRadar(){
 const id=++pending;share=total=null;$('radarLive').hidden=true;limitChoices();state('Loading…','Getting the latest saved Cloudflare data.');
 const file=mode=>'api/radar/'+CHOICES.map(c=>$(c).value).join('-')+'-'+mode+'.json';
 try{
  const [s,t]=await Promise.all([fetch(file('share')).then(r=>r.ok?r.json():null),fetch(file('total')).then(r=>r.ok?r.json():null).catch(()=>null)]);
  if(id!==pending)return;
  if(!s?.timestamps?.length||!Object.keys(s.industries||{}).length)throw Error('Cloudflare returned no industry data for these choices.');
  share=s;total=t?.normalization==='MIN0_MAX'&&Array.isArray(t.values)&&t.timestamps?.length===t.values.length?t:null;
  const names=Object.keys(s.industries).sort((a,b)=>a.localeCompare(b));
  industries.fill(names);if(!industries.list.length){industries.set([names.includes('Financial Services')?'Financial Services':names[0]])}
  dates.fill(s.timestamps.map(d=>d.slice(0,10)));
  state('Cloudflare Radar data loaded',s.scope==='us'?'Attacks on Cloudflare customers with a US billing address.':'Attacks on Cloudflare customers worldwide.');
  // The page is named for its opening view, US attacks. Say so when a visitor picks Worldwide instead.
  const name=(s.scope==='us'?'US':'Worldwide')+' Attack Traffic by Industry';document.querySelector('h1').textContent=name;document.title=name+' | US Cyberattack Monitor';
  $('radarSnapshot').textContent='Source: Cloudflare Radar, data through '+Monitor.lastDay(s);$('radarLive').hidden=false;render();
 }catch(e){if(id!==pending)return;Monitor.updated(null,'Radar data unavailable.');state('View not available',e.message)}
}
async function loadRanks(){if(!$('radarRanks'))return;try{const res=await fetch('radar-reports.json');const a=await res.json();for(const r of a){let row=document.createElement('div');row.className='rank-row';let link=document.createElement('a');link.href=r.url;link.target='_blank';link.rel='noopener';link.textContent=r.period;if(r.note)link.title=r.note;let bar=document.createElement('div');bar.className='rank-bar';let fill=document.createElement('div');fill.style.width=(11-r.rank)*10+'%';bar.append(fill);let strong=document.createElement('strong');strong.textContent='#'+r.rank;row.append(link,bar,strong);$('radarRanks').append(row)}}catch(e){$('radarRanks').textContent='Rankings could not be loaded.'}}
for(const id of CHOICES)$(id).addEventListener('change',loadRadar);
$('radarShow').addEventListener('change',render);
loadRanks();loadViews().then(loadRadar).then(()=>{
 // The chart above pushes the page down once it loads, so go again to the section named in the address.
 if(location.hash)document.getElementById(location.hash.slice(1))?.scrollIntoView();
});
