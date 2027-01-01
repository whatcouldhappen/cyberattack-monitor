// Home, Compare sources and Financial sector attacks. Reads the same data files as the other pages, so it updates whenever they do.
// <body data-view> says which page this is: home, all (compare) or financial.
// On Compare and Financial every row covers the same months, up to the latest one that all sources have finished.
(()=>{
// Old links to parts of the home page now have pages of their own.
const moved={'#financial':'financial.html','#credit-unions':'credit-unions.html','#fincen':'fincen.html'}[location.hash];
if(moved&&document.body.dataset.view==='home'){location.replace(moved);return}
const $=id=>document.getElementById(id),M=Monitor,fmt=M.fmt;
const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const MONTHS=['January','February','March','April','May','June','July','August','September','October','November','December'];
const NUMBERS=['','one','two','three','four','five','six','seven','eight','nine','ten','eleven'];
const FIRST='2024'; // charts start here; the ransomware chart sets the 2024 average to 100
const BLUE='var(--s1)',ORANGE='var(--s2)';

// ---- Sources: where each file is, the last finished month in it, and how to count it ----
const month=d=>M.completeMonth(M.cap(d)).slice(0,7);
const isMonth=s=>/^\d{4}-(0[1-9]|1[0-2])$/.test(s),isDay=s=>/^\d{4}-\d{2}-\d{2}$/.test(s);
const monthly=d=>Array.isArray(d.monthly)&&d.monthly.length>0&&d.monthly.every(r=>isMonth(r.period));
const owid=name=>({file:'api/owid/'+name+'.json',valid:monthly,last:d=>month(M.monthEnd(d.monthly.at(-1).period)),through:d=>d.monthly.at(-1).period,updated:d=>d.updated,count:d=>d.monthly.map(r=>[r.period,r.count])});
const SOURCES={
 umd:{file:'summary.json',valid:d=>Array.isArray(d.counts)&&isDay(d.recordsThrough),last:d=>month(d.recordsThrough),through:d=>d.recordsThrough,updated:d=>d.updatedAt||'2026-12-22',
  // [2 = event date, date, 1 = original collection method, industry, type, count]
  count:(d,fin)=>d.counts.filter(r=>r[0]===2&&r[2]===1&&(!fin||r[3]==='Finance and Insurance')).map(r=>[r[1],r[5]])},
 reported:{file:'api/ransomware.json',valid:monthly,last:d=>M.preliminaryCutoff(d.monthly.at(-1).period).slice(0,7),through:d=>d.monthly.at(-1).period+' (last two months preliminary)',updated:d=>d.generated,count:d=>d.monthly.map(r=>[r.period,r.incident_count])},
 claims:{file:'claims-summary.json',valid:d=>monthly(d)&&isDay(d.through),last:d=>month(d.through),through:d=>M.lastDay(d),updated:d=>d.generated,count:(d,fin)=>d.monthly.filter(r=>!fin||r.sector==='Financial Services').map(r=>[r.period,r.claims])},
 hhs:{file:'hhs-snapshot.json',valid:d=>monthly(d)&&isDay(d.through),last:d=>month(d.through),through:d=>d.through,updated:d=>d.updatedAt||d.snapshotDate,count:d=>d.monthly.filter(r=>r.type.includes('Hacking/IT Incident')).map(r=>[r.period,r.breaches])},
 sec:{file:'api/sec-incidents.json',valid:d=>Array.isArray(d.rows)&&isDay(d.through),last:d=>month(d.through),through:d=>d.through,updated:d=>d.generated,count:(d,fin)=>d.rows.filter(r=>r.form==='8-K'&&(!fin||r.sector==='Financial services')).map(r=>[r.date,1])},
 exploited:owid('exploited'),published:owid('published'),npm:owid('npm')
};
const TEXT={
 umd:['Media Reports','Attacks on US organizations found in public reports. Leaves out those found by a newer method added in 2025, so the years compare fairly.','University of Maryland','documented.html'],
 reported:['Reported ransomware','Confirmed, filed with a regulator or reported in public. Late reports can raise recent counts.','Comparitech','ransomware.html'],
 claims:['Ransomware claims (unproven)','Victims that criminals list on their own websites. Some are false or repeated.','Ransomware.live','claims.html'],
 hhs:['Healthcare breaches (hacking only)','Hacking and IT breaches reported to the federal health department.','HHS','healthcare.html'],
 sec:['Significant Damage','Only public companies file these, and only when an attack is serious enough to matter to investors.','SEC','sec.html'],
 exploited:['Security Flaws Exploited','Added to the US cyber agency’s public list.','CISA, via Our World in Data','flaws.html'],
 published:['New Known Flaws','Most are never known to be used in an attack.','CVE list, via Our World in Data','flaws.html'],
 npm:['Harmful code packages','Found in npm, a library of code that programmers share.','GitHub, via Our World in Data','flaws.html']
};
const ROWS={all:['umd','reported','claims','hhs','sec'],financial:['umd','claims','sec'],warnings:['exploited','published','npm']};

let creditUnions=null,fincen=null,csis=null,radar=null,data={},year,lastMonth,quarters=[],shared,counts={},view=document.body.dataset.view;

// ---- Counting ----
const quarterOf=p=>p.slice(0,4)+' Q'+Math.ceil(+p.slice(5,7)/3);
const quarterName=q=>{const n=+q.slice(-1)*3;return MONTHS[n-3]+' to '+MONTHS[n-1]+' '+q.slice(0,4)};
// Compare and Financial count the same months for every source. Each home page card counts up to its own source's latest full month.
const quartersTo=(year,lastMonth)=>{const list=[];for(let y=+FIRST;y<=year;y++)for(let q=1;q<=4;q++)if(y<year||q*3<=lastMonth)list.push(y+' Q'+q);return list};
const upTo=last=>{const y=+last.slice(0,4),m=+last.slice(5,7);return {year:y,lastMonth:m,quarters:quartersTo(y,m)}};
function tally(entries,{year,lastMonth,quarters}){
 const months=new Map(),q=new Map();
 for(const [date,n] of entries){const m=date.slice(0,7),k=quarterOf(m);months.set(m,(months.get(m)||0)+n);q.set(k,(q.get(k)||0)+n)}
 const total=y=>{let n=0;for(let i=1;i<=lastMonth;i++)n+=months.get(y+'-'+String(i).padStart(2,'0'))||0;return n};
 return {before:total(year-1),now:total(year),quarters:quarters.map(k=>q.get(k)||0),year,lastMonth,labels:quarters};
}
const percent=c=>c.before?Math.round((c.now-c.before)/c.before*100):null;
const tooFew=c=>Math.min(c.before,c.now)<30;
const period=(y,lastMonth=shared.lastMonth)=>lastMonth===12?String(y):(lastMonth===1?'Jan':'Jan–'+MONTHS[lastMonth-1].slice(0,3))+' '+y;
const inPeriod=()=>lastMonth===12?'in '+year:lastMonth===1?'in January '+year:'in the first '+NUMBERS[lastMonth]+' months of '+year;
const direction=c=>{const p=percent(c);return tooFew(c)?'number '+fmt(c.now):p===0?'are level':'are '+(p>0?'up ':'down ')+Math.abs(p)+'%'};

// ---- Rows ----
const heading=()=>`<div class="row hd"><span>What is counted</span><span>${period(year-1)}</span><span>${period(year)}</span><span>Change</span><span>Each bar is three months,<br>through ${quarterName(quarters.at(-1)).split(' to ')[1]}</span></div>`;
function change(c){
 const d=c.now-c.before,p=percent(c);
 if(!d)return 'No change';
 if(tooFew(c))return fmt(Math.abs(d))+(d>0?' more':' fewer')+'<br><small>Too few for a percentage</small>';
 return p?(p>0?'▲ Up ':'▼ Down ')+Math.abs(p)+'%':'About the same';
}
function row(key,c,sub){
 const [name,about,source,page]=TEXT[key],old=M.paused(data[key]),first=`<div><h3>${name}</h3><p>${about} <a href="${page}">${source}</a></p>${old?`<p class="warn">${old}</p>`:''}</div>`;
 if(!c)return `<div class="row${sub?' sub':''}">${first}<p class="warn" style="grid-column:2/-1">Data unavailable right now.</p></div>`;
 const top=Math.max(1,...c.quarters),years=[...new Set(quarters.map(q=>q.slice(0,4)))];
 const bars=c.quarters.map((n,i)=>`<i class="${quarters[i].startsWith(year)?'y':''}" style="--h:${100*n/top}%" data-tip="${quarterName(quarters[i])}: ${fmt(n)}"></i>`).join('');
 const labels=years.map(y=>y===String(year)?`<b>${y}</b>`:`<span>${y}</span>`).join('');
 const widths=years.map(y=>quarters.filter(q=>q.startsWith(y)).length+'fr').join(' ');
 return `<div class="row${sub?' sub':''}">${first}<div class="n"><span class="l">${period(year-1)}</span>${fmt(c.before)}</div><div class="n now"><span class="l">${period(year)}</span>${fmt(c.now)}</div><div class="c">${change(c)}</div><div class="tr"><div class="bars" role="img" aria-label="${name}, by quarter. All values are in the quarterly table.">${bars}</div><div class="yr" aria-hidden="true" style="grid-template-columns:${widths}">${labels}</div></div></div>`;
}

// ---- Ransomware chart ----
const index=q=>{const base=q.slice(0,4).reduce((a,n)=>a+n,0)/4;return q.map(n=>base?100*n/base:0)};
function niceTop(max){const step=[5,10,20,25,50,100,200,250,500,1000,2000,2500,5000].find(s=>s*4>=max)||Math.ceil(max/4);return step*4}
function drawChart(active=-1){
 const svg=$('chart'),c=counts[view],lines=view==='all';
 if(!c||!c.claims||lines&&!c.reported)return;
 const W=svg.clientWidth,H=320,L=48,R=lines?128:10,T=22,B=34,n=quarters.length;if(!W)return;
 const raw=lines?[c.reported.quarters,c.claims.quarters]:[c.claims.quarters],shown=lines?raw.map(index):raw,top=niceTop(Math.max(...shown.flat()));
 const y=v=>T+(H-T-B)*(1-v/top),w=(W-L-R)/(lines?Math.max(1,n-1):n),x=i=>L+(lines?i:i+.5)*w;let s='';
 for(let i=0;i<5;i++){const v=top*i/4;s+=`<line x1="${L}" x2="${W-R}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/><text x="${L-8}" y="${y(v)+4}" text-anchor="end">${fmt(v)}</text>`}
 quarters.forEach((q,i)=>{if(q.endsWith('Q1'))s+=`<text x="${lines?x(i):x(i)-w/2+2}" y="${H-10}">${q.slice(0,4)}</text>`});
 if(lines){
  if(active>=0)s+=`<line x1="${x(active)}" x2="${x(active)}" y1="${T}" y2="${H-B}" stroke="var(--mut)"/>`;
  s+=`<line x1="${L}" x2="${W-R}" y1="${y(100)}" y2="${y(100)}" stroke="var(--mut)" stroke-width="1.5" stroke-dasharray="6 4"/>`;
  // Keep the labels at the right edge from overlapping.
  const labels=[...shown.map((q,j)=>({at:y(q[n-1]),text:(j?'Claims ':'Reported ')+Math.round(q[n-1]),strong:true})),{at:y(100),text:'2024 average'}].sort((a,b)=>a.at-b.at);
  for(let i=1;i<labels.length;i++)labels[i].at=Math.max(labels[i].at,labels[i-1].at+17);
  shown.forEach((q,j)=>{const color=j?ORANGE:BLUE;s+=`<polyline fill="none" stroke="${color}" stroke-width="2.5" stroke-linejoin="round" points="${q.map((v,i)=>x(i)+','+y(v)).join(' ')}"/>`;for(const i of new Set([active<0?n-1:active,n-1]))s+=`<circle cx="${x(i)}" cy="${y(q[i])}" r="5" fill="${color}" stroke="var(--here)" stroke-width="2"/>`});
  for(const l of labels)s+=`<text${l.strong?' class="e"':''} x="${W-R+10}" y="${l.at+5}">${l.text}</text>`;
 }else{
  const high=raw[0].indexOf(Math.max(...raw[0]));
  raw[0].forEach((v,i)=>{const b=Math.min(24,w-3);s+=`<rect fill="${ORANGE}" opacity="${active<0||active===i?1:.55}" x="${x(i)-b/2}" y="${y(v)}" width="${b}" height="${y(0)-y(v)}" rx="3"/>`;if(i===high||i===n-1)s+=`<text class="e" text-anchor="middle" x="${x(i)}" y="${y(v)-6}">${fmt(v)}</text>`});
 }
 svg.innerHTML=s;
 svg.setAttribute('aria-label',$('chartTitle').textContent+'. All values are in the quarterly table.');
 svg.pick=px=>Math.max(0,Math.min(n-1,lines?Math.round((px-L)/w):Math.floor((px-L)/w)));svg.xAt=x;
 svg.say=i=>quarterName(quarters[i])+'\n'+(lines?`${fmt(raw[0][i])} reported attacks (${Math.round(shown[0][i])} on the chart)\n${fmt(raw[1][i])} gang claims (${Math.round(shown[1][i])} on the chart)`:fmt(raw[0][i])+' gang claims');
}
const versus=v=>{const d=Math.round(v)-100;return d?Math.abs(d)+'% '+(d>0?'above':'below'):'level with'};
function chartWords(){
 const c=counts[view],n=quarters.length-1,ready=c.claims&&(view!=='all'||c.reported);
 $('ransomware').querySelector('.two').hidden=!ready;
 $('key').innerHTML='';
 if(view==='all'){
  $('chartTitle').textContent='Ransomware: reported attacks and gang claims';
  $('chartText').textContent=ready?'Both lines are set so their 2024 average equals 100. A line at 145 would be 45% above that average. This shows direction, not size.':'Data unavailable right now.';
  if(!ready)return;
  const r=index(c.reported.quarters)[n],k=index(c.claims.quarters)[n];
  $('key').innerHTML=`<span style="--k:${BLUE}">Reported attacks (Comparitech)</span><span style="--k:${ORANGE}">Gang claims, unproven (Ransomware.live)</span>`;
  $('notes').innerHTML=`<li>In ${quarterName(quarters[n])} there were <b>${fmt(c.reported.quarters[n])} reported attacks</b>, ${versus(r)} the 2024 average, and <b>${fmt(c.claims.quarters[n])} gang claims</b>, ${versus(k)} it.</li><li>The gap is not a count of hidden attacks. Some claims are false, and some reports arrive late.</li><li>Claims are dated when they were found, which may not be when the attack happened.</li>`;
 }else{
  $('chartTitle').textContent='Ransomware gang claims against financial institutions';
  $('chartText').textContent=ready?'Number of claims found in each quarter. These are criminals’ own claims and are unproven.':'Data unavailable right now.';
  if(!ready)return;
  const q=c.claims.quarters,high=Math.max(...q);
  $('notes').innerHTML=`<li>The highest quarter was ${quarterName(quarters[q.indexOf(high)])}, with <b>${fmt(high)} claims</b>.</li><li>Small counts swing a lot from quarter to quarter, so one jump does not make a trend.</li><li>Confirmed ransomware attacks are not shown because Comparitech does not give a figure for financial institutions.</li>`;
 }
 if(M.paused(data.claims))$('notes').innerHTML+=`<li class="warn">Gang claims: ${M.paused(data.claims)}</li>`;
}

// ---- Page ----
function headline(){
 const c=counts[view==='home'?'all':view];
 if(view==='all')return 'Compare sources';
 if(view==='financial')return c.umd&&c.claims?`Financial sector: ${fmt(c.umd.now)} attacks reported by the media and ${fmt(c.claims.now)} unproven ransomware claims ${inPeriod()}`:'Financial sector attacks';
 if(!c.umd||!c.hhs)return 'US cyberattack counts';
 const join=!tooFew(c.umd)&&!tooFew(c.hhs)&&percent(c.umd)*percent(c.hhs)<0?', but':' and';
 const split=c.umd.year!==c.hhs.year; // around New Year one source can move on before the other
 return `Media reports of attacks ${direction(c.umd)} in ${c.umd.year}${join} healthcare hacking breaches ${direction(c.hhs)}${split?' in '+c.hhs.year:''}`;
}
function render(){
 const c=counts[view],fin=view==='financial';
 $('rowsTitle').textContent=fin?'Attacks on US financial institutions':'US cyberattacks compared with a year earlier';
 $('rowsText').textContent=(lastMonth===12?'Each row compares full years.':lastMonth===1?'Each row compares January only.':`Each row compares the same ${NUMBERS[lastMonth]} months, January to ${MONTHS[lastMonth-1]}.`)+(fin?' Sources define the group differently, but it generally covers banks, lenders, insurers and investment firms.':'');
 $('barsText').textContent=`Each small bar is three months, through ${quarterName(quarters.at(-1)).split(' to ')[1]}. Darker bars are ${year}.`;
 $('rows').innerHTML=heading()+ROWS[view].map(k=>row(k,c[k],!fin&&k==='claims')).join('');
 const keys=ROWS[view].filter(k=>c[k]);
 $('quarters').innerHTML='<thead><tr><th>Quarter</th>'+keys.map(k=>`<th>${TEXT[k][0].replace(' (unproven)','')}</th>`).join('')+'</tr></thead><tbody>'+quarters.map((q,i)=>`<tr><td>${q}</td>${keys.map(k=>`<td>${fmt(c[k].quarters[i])}</td>`).join('')}</tr>`).reverse().join('')+'</tbody>';
 $('tip').hidden=true;chartWords();drawChart();
}
function renderFilings(){
 if(!data.sec){$('filings').hidden=true;return}
 $('filingsFrom').textContent='January '+(year-1);
 const name=s=>{s=s.replace(/\s+\(.*/,'');return s===s.toUpperCase()?s.toLowerCase().replace(/\b[a-z]/g,c=>c.toUpperCase()):s};
 const day=d=>new Date(d+'T12:00').toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'});
 $('filingList').innerHTML=data.sec.rows.filter(r=>r.form==='8-K'&&r.sector==='Financial services'&&r.date>=String(year-1)&&/^https:\/\/www\.sec\.gov\//.test(r.url)).sort((a,b)=>b.date.localeCompare(a.date)).map(r=>`<li><a href="${esc(r.url)}">${esc(name(r.company))}</a><span>${day(r.date)}</span></li>`).join('');
}
function renderUpdates(){
 $('sources').innerHTML='<thead><tr><th>Measure</th><th>Data through</th><th>Status</th></tr></thead><tbody>'+Object.keys(SOURCES).map(k=>{const d=data[k],status=d?M.paused(d)||M.updateLabel(SOURCES[k].updated(d),d.warning||''):'Unavailable';return `<tr><td>${TEXT[k][0]}</td><td>${d?esc(SOURCES[k].through(d)):'—'}</td><td${/WARNING|Unavailable|Not updating/.test(status)?' class="warn"':''}>${esc(status)}</td></tr>`}).join('')+(creditUnions?`<tr><td>Credit Union Breaches</td><td>${esc(creditUnions.years.at(-1).end)}</td><td>Last updated: ${esc(creditUnions.updatedAt)} · yearly report</td></tr>`:'')+(fincen?`<tr><td>Financial Institutions (Treasury reports)</td><td>${fincen.years.at(-1).year}-12-31</td><td class="warn">Checked ${esc(fincen.checked)} · old data</td></tr>`:'')+'</tbody>';
}
// Credit unions: yearly totals typed in by hand from NCUA's reports. Kept apart from every other count.
const validCreditUnions=d=>Array.isArray(d.years)&&d.years.length>1&&d.years.every(y=>Number.isSafeInteger(y.incidents)&&isDay(y.start)&&isDay(y.end)&&/^https:\/\/ncua\.gov\//.test(y.url));
// FinCEN: yearly totals copied by hand from its spreadsheet. Kept apart from every other count.
const validFincen=d=>/^https:\/\/www\.fincen\.gov\//.test(d.url)&&isDay(d.checked)&&Array.isArray(d.years)&&d.years.length>1&&d.years.every(y=>[y.year,y.institution,y.customers].every(Number.isSafeInteger));
// ---- Home page cards: a dated feed with one card for each source, in the same order as the Data menu ----
const validCsis=d=>Array.isArray(d.entries)&&d.entries.length>0&&isMonth(d.through);
const validRadar=d=>Array.isArray(d.timestamps)&&Array.isArray(d.industries?.['Financial Services'])&&d.industries['Financial Services'].length===d.timestamps.length;
const against=(c,when)=>tooFew(c)?(c.now===c.before?'Same as ':fmt(Math.abs(c.now-c.before))+(c.now>c.before?' more':' fewer')+' than ')+when:percent(c)?(percent(c)>0?'▲ Up ':'▼ Down ')+Math.abs(percent(c))+'% vs '+when:'About level with '+when;
const monthYear=s=>MONTHS[+s.slice(5,7)-1].slice(0,3)+' '+s.slice(0,4);
const byQuarter=quarters=>'Each point is three months, through '+monthYear(quarters.at(-1).slice(0,5)+String(+quarters.at(-1).slice(-1)*3).padStart(2,'0'))+'.';
const counted=(c,source,updated,warn='',scope='')=>c&&{source,updated,warn,number:fmt(c.now),when:scope+period(c.year,c.lastMonth),change:against(c,period(c.year-1,c.lastMonth).replace('–','\u2060–\u2060')),labels:c.labels,values:c.quarters,axis:byQuarter(c.labels)};
function csisTile(){
 if(!csis)return null;
 return counted(tally(csis.entries.map(r=>[r.period,1]),upTo(csis.through)),'CSIS think tank',csis.reviewed);
}
// Cloudflare gives a share, not a count. This is the view its page opens on: US network attacks, by week.
function radarTile(){
 if(!radar)return null;
 const done=radar.timestamps.map((t,i)=>[t,Number(radar.industries['Financial Services'][i])]).filter(([t])=>Date.parse(t)+7*864e5<=Date.parse(radar.requestEnd));
 if(done.length<2||!done.every(r=>Number.isFinite(r[1])))return null;
 const [a,b]=done.slice(-2).map(r=>r[1].toFixed(1)),day=t=>MONTHS[+t.slice(5,7)-1].slice(0,3)+' '+(+t.slice(8,10));
 return {source:'Cloudflare',updated:radar.fetchedAt,warn:M.paused(radar),number:b+'%',when:'of attack traffic was aimed at Financial Services, week of '+day(done.at(-1)[0]),change:a===b?'Same as the week before':(+b>+a?'▲ Up':'▼ Down')+' from '+a+'% the week before',labels:done.map(r=>day(r[0])),values:done.map(r=>r[1]),unit:'%',axis:'Each point is one week. Financial Services share of attack traffic, in percent.'};
}
function creditUnionTile(){
 if(!creditUnions)return null;
 const [a,b]=creditUnions.years.slice(-2),span=y=>monthYear(y.start)+' – '+monthYear(y.end),when=span(b);
 return {source:'NCUA (credit union regulator)',updated:creditUnions.updatedAt,bars:[a,b].map(y=>[span(y),y.incidents]),axis:'Only two comparable years are available so far.',number:fmt(b.incidents),when,change:against({before:a.incidents,now:b.incidents},'the year before')};
}
function fincenTile(){
 if(!fincen)return null;
 const y=fincen.years,[a,b]=y.slice(-2);
 return {source:'FinCEN (Treasury Department)',updated:fincen.checked,dated:'Checked',warn:'Old data: stops in '+b.year,number:fmt(b.institution),when:String(b.year),change:against({before:a.institution,now:b.institution},String(a.year)),labels:y.map(r=>String(r.year)),values:y.map(r=>r.institution),axis:'Each point is one year.'};
}
// The owner's notes live on the Sources page only. Each card borrows a few bullets from there, by section and position.
let notes=null;
function noteText(id,picks){
 const box=notes?.getElementById(id),items=box?[...box.querySelectorAll('li')]:[];
 return {lines:picks.map(i=>items[i]?.textContent).filter(Boolean),ai:!!box?.querySelector('.mark')};
}
const localDay=d=>{const raw=String(d||'');return raw.includes('T')?new Intl.DateTimeFormat('en-CA',{timeZone:'America/Indianapolis',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(raw)):raw.slice(0,10)};
const dayName=d=>new Date(d+'T12:00').toLocaleDateString('en-US',{month:'long',day:'numeric',year:'numeric'});
// The owner's own text for the Media Reports card, used instead of bullets from the Sources page. Do not reword it.
// On phones the chart is above the text, so "to the left" changes to "above" (home.css).
// The card counts Maryland's original method only; the details page combines both, which is why the last sentence names that page.
const MEDIA_TEXT=[
 'Note: Data is filled in from out-of-month reporting so the raw charts, like the one <span class="wide">to the left</span><span class="narrow">above</span>, are misleading. In the details page we add estimated additional reports based on past history. These will provide a more accurate trend line of reported attacks.',
 'In January of 2025, UofMD began to supplement their own news gathering with that of the Global Database of Events, Language, and Tone (GDELT). On the details page, we incorporate and combine both sources, accounting for duplicates.'
];
// This source also keeps adding attacks to recent months, but has no estimates.
const FILLING={
 'ransomware.html':'Data is still filling in for recent months, so this count will probably rise.'
};
function renderFeed(){
 const c=counts.own,w=c,p=k=>M.paused(data[k]),u=k=>data[k]&&SOURCES[k].updated(data[k]);
 // Headlines and the line below them are the owner's wording. Do not reword them.
 // [topic, headline, line, page, numbers, notes section, which bullets (or the card's own text), extra link]
 const cards=[
  ['Attacks','Media Reports','Sourced from the University of Maryland','documented.html',counted(c.umd,'University of Maryland',u('umd')),'maryland',MEDIA_TEXT],
  ['Attacks','Significant Damage','Public company reports to the SEC.','sec.html',counted(c.sec,'Securities and Exchange Commission',u('sec')),'sec',[0,1]],
  ['Attacks','Tracked by CSIS','Attacks on government, high tech, or losses > than $1 million.','csis.html',csisTile(),'csis',[2,3]],
  ['Ransomware','Reported ransomware','Media reports of ransomware attacks by Comparitech','ransomware.html',counted(c.reported,'Comparitech',u('reported')),'comparitech',[1,3]],
  ['Ransomware','Ransomware claims','Posted announcements by the attackers on the dark web','claims.html',counted(c.claims,'Ransomware.live',u('claims'),p('claims')),'ransomware-live',[0,1]],
  ['By industry','Healthcare breaches','Reported healthcare & HIPAA breaches to HHS','healthcare.html',counted(c.hhs,'HHS (health department)',u('hhs'),'','Hacking only, '),'hhs',[0,2]],
  ['By industry','Credit Union Breaches','Official reports to NCUA','credit-unions.html',creditUnionTile(),'ncua',[0,1]],
  ['By industry','Financial Institutions','Suspicious Activity Reports to the Treasury Department','fincen.html',fincenTile(),'fincen',[1,2]],
  ['Warning signs','Security Flaws Exploited','Security flaws known to be used in exploits','flaws.html#exploited',counted(w.exploited,'CISA, via Our World in Data',u('exploited'),'','Worldwide, '),'owid',[1]],
  ['Warning signs','New Known Flaws','Newly cataloged security flaws, used and unused','flaws.html#published',counted(w.published,'CVE list, via Our World in Data',u('published'),'','Worldwide, '),'owid',[2]],
  ['Warning signs','Harmful code packages','Harmful npm packages listed on GitHub','flaws.html#npm',counted(w.npm,'GitHub, via Our World in Data',u('npm'),'','Worldwide, '),'owid',[3]],
  // The owner wants this one last: it is background, not a main source.
  ['Background','US Attack Traffic by Industry','Sector share of total attack traffic at Cloudflare','activity.html',radarTile(),'cloudflare',[2],['See also: worldwide attack counts','activity.html#totals']]
 ];
 const feed=$('feed'),report=feed.querySelector('.card');
 const html=([topic,title,line,href,t,id,picks,also],i)=>{
  const own=typeof picks[0]==='string',n=own?{lines:picks}:noteText(id,picks),day=localDay(t?.updated);
  return `<article class="card" data-topic="${topic}" data-day="${day}" data-order="${i+1}"><div class="meta"><span>Data <i>·</i> <b>${topic}</b></span>${day?`<span>${t.dated||'Updated'} ${dayName(day)}</span>`:''}</div><div class="body"><div class="pic">${t?`<b>${esc(title)}</b><small>${t.axis}</small>${t.bars?`<div class="pair">${t.bars.map(([when,v])=>`<span>${when}</span><i style="width:${75*v/Math.max(...t.bars.map(r=>r[1]))}%"></i><em>${fmt(v)}</em>`).join('')}</div>`:'<div class="plot"></div>'}<small>Data source: ${t.source}</small>`:'<small class="warn">Data unavailable right now.</small>'}</div><div class="words"><h2><a href="${href}">${esc(title)}</a></h2><p class="by">${esc(line)}</p>${t?`${t.warn?`<p class="warn">${esc(t.warn)}</p>`:''}<p class="fig"><strong>${t.number}</strong> <span>${t.when}</span><br><b>${t.change}</b></p>${FILLING[href]?`<p class="filling">${FILLING[href]}</p>`:''}`:''}${n.lines.map(x=>`<p>${own?x:esc(x)}</p>`).join('')}${n.ai&&n.lines.length?'<p class="ai">Note written by AI</p>':''}<p class="go"><a href="${href}" aria-label="See the full numbers: ${esc(title)}">See the full numbers →</a>${also?`<a href="${also[1]}">${esc(also[0])}</a>`:''}</p></div></div></article>`;
 };
 $('loading').remove();
 report.insertAdjacentHTML('afterend',cards.map(html).join(''));
 feed.querySelectorAll('.card').forEach((el,i)=>{const t=i&&cards[i-1][4];if(t&&t.values)M.plot(el.querySelector('.plot'),t.labels,[{name:cards[i-1][1],color:BLUE,values:t.values}],{unit:t.unit||'',where:'All values are on the full page.'})});
 // The whole card is a link: the title's link is stretched over it (home.css). The chart sits above that so pointing at it still shows values, so its clicks are passed on.
 feed.addEventListener('click',e=>{if(e.target.closest('.plot'))e.target.closest('.card').querySelector('h2 a').dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true,ctrlKey:e.ctrlKey,metaKey:e.metaKey,shiftKey:e.shiftKey}))});
 const chips=[...$('topics').children];
 const pick=chip=>{chips.forEach(b=>b.setAttribute('aria-pressed',b===chip));feed.querySelectorAll('.card').forEach(el=>el.hidden=chip.value!=='All'&&el.dataset.topic!==chip.value)};
 chips.forEach(b=>b.addEventListener('click',()=>pick(b)));
 const sort=()=>{const newest=$('order').value==='newest';feed.append(...[...feed.querySelectorAll('.card')].sort((a,b)=>(newest?b.dataset.day.localeCompare(a.dataset.day):0)||a.dataset.order-b.dataset.order))};
 $('order').addEventListener('change',sort);
 $('filters').hidden=false;pick(chips[0]);sort(); // a browser may restore an earlier choice of order
}
async function start(){
 const optional=(file,valid,keep)=>fetch(file,{signal:AbortSignal.timeout(25000)}).then(r=>r.ok?r.json():null).then(d=>{if(d&&valid(d))keep(d)}).catch(e=>console.error(file,e));
 const home=view==='home',tileFiles=!home?[]:[fetch('sources.html',{signal:AbortSignal.timeout(25000)}).then(r=>r.ok?r.text():'').then(t=>{notes=new DOMParser().parseFromString(t,'text/html')}).catch(e=>console.error('sources.html',e)),optional('csis-snapshot.json',validCsis,d=>csis=d),optional('api/radar/us-3-90-1w-share.json',validRadar,d=>radar=d),optional('fincen.json',validFincen,d=>fincen=d),optional('credit-unions.json',validCreditUnions,d=>creditUnions=d)];
 await Promise.all(Object.entries(SOURCES).map(async([key,s])=>{
  try{const r=await fetch(s.file,{signal:AbortSignal.timeout(25000)});if(!r.ok)throw Error('HTTP '+r.status);const d=await r.json();if(!s.valid(d))throw Error('unexpected format');data[key]=d}
  catch(e){console.error(s.file,e)}
 }));
 await Promise.all(tileFiles);
 const last=Object.keys(data).map(k=>SOURCES[k].last(data[k])).sort()[0];
 if(!last){$(home?'loading':'rowsText').textContent='The data could not be loaded. Please try again later.';if(!home)$('ransomware').hidden=true;return}
 ({year,lastMonth,quarters}=shared=upTo(last));
 const count=(keys,fin)=>Object.fromEntries(keys.filter(k=>data[k]).map(k=>[k,tally(SOURCES[k].count(data[k],fin),home?upTo(SOURCES[k].last(data[k])):shared)]));
 counts={all:count(ROWS.all,false),financial:count(ROWS.financial,true),warnings:count(ROWS.warnings,false)};
 counts.own={...counts.all,...counts.warnings};
 $('title').textContent=headline();
 if(home){renderFeed();renderUpdates();return}
 if(view==='financial')renderFilings();
 render();
 new ResizeObserver(()=>drawChart()).observe($('chart'));
}

// ---- Pointing at a bar or the chart shows its value ----
const tip=$('tip'),svg=$('chart');let at=0;
function showTip(text,x,y){tip.textContent=text;tip.hidden=false;const r=tip.getBoundingClientRect();tip.style.left=Math.max(8,Math.min(innerWidth-r.width-8,x+12))+'px';tip.style.top=Math.max(8,y-r.height-12)+'px'}
const hideTip=()=>{tip.hidden=true;drawChart()};
function keyTip(){drawChart(at);const r=svg.getBoundingClientRect();showTip(svg.say(at),r.left+svg.xAt(at),r.top+60)}
if(svg){
svg.addEventListener('pointermove',e=>{if(!svg.pick)return;at=svg.pick(e.clientX-svg.getBoundingClientRect().left);drawChart(at);showTip(svg.say(at),e.clientX,e.clientY)});
svg.addEventListener('pointerleave',hideTip);svg.addEventListener('blur',hideTip);
svg.addEventListener('focus',()=>{if(svg.say&&svg.matches(':focus-visible')){at=quarters.length-1;keyTip()}});
svg.addEventListener('keydown',e=>{const step={ArrowLeft:-1,ArrowRight:1}[e.key];if(step&&svg.say){e.preventDefault();at=Math.max(0,Math.min(quarters.length-1,at+step));keyTip()}});
}
document.addEventListener('pointerover',e=>{const bar=e.target.closest?.('[data-tip]');if(bar)showTip(bar.dataset.tip,e.clientX,e.clientY);else if(!e.target.closest?.('svg'))tip.hidden=true});
addEventListener('scroll',()=>{tip.hidden=true},{passive:true});
start();
})();
