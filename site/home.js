// Front page. Reads the same data files as the other pages, so it updates whenever they do.
// Every row compares the same months. The last month used is the latest one that all sources have finished.
(()=>{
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
 umd:['Documented cyberattacks','Attacks on US organizations found in public reports. Leaves out those found by a newer method added in 2025, so the years compare fairly.','University of Maryland','documented.html'],
 reported:['Ransomware attacks','Confirmed, filed with a regulator or reported in public. Late reports can raise recent counts.','Comparitech','ransomware.html'],
 claims:['Ransomware gang claims (unproven)','Victims that criminals list on their own websites. Some are false or repeated.','Ransomware.live','claims.html'],
 hhs:['Healthcare hacking breaches','Hacking and IT breaches reported to the federal health department.','HHS','healthcare.html'],
 sec:['Company cyberattack notices','Only public companies file these, and only when an attack is serious enough to matter to investors.','SEC','sec.html'],
 exploited:['Security flaws used in attacks','Added to the US cyber agency’s public list.','CISA, via Our World in Data','flaws.html'],
 published:['New security flaws published','Most are never known to be used in an attack.','CVE list, via Our World in Data','flaws.html'],
 npm:['Harmful code packages','Found in npm, a library of code that programmers share.','GitHub, via Our World in Data','flaws.html']
};
const ROWS={all:['umd','reported','claims','hhs','sec'],financial:['umd','claims','sec'],warnings:['exploited','published','npm']};

let creditUnions=null,fincen=null,csis=null,radar=null,data={},year,lastMonth,quarters=[],counts={},view='all';

// ---- Counting ----
const quarterOf=p=>p.slice(0,4)+' Q'+Math.ceil(+p.slice(5,7)/3);
const quarterName=q=>{const n=+q.slice(-1)*3;return MONTHS[n-3]+' to '+MONTHS[n-1]+' '+q.slice(0,4)};
function tally(entries){
 const months=new Map(),q=new Map();
 for(const [date,n] of entries){const m=date.slice(0,7),k=quarterOf(m);months.set(m,(months.get(m)||0)+n);q.set(k,(q.get(k)||0)+n)}
 const total=y=>{let n=0;for(let i=1;i<=lastMonth;i++)n+=months.get(y+'-'+String(i).padStart(2,'0'))||0;return n};
 return {before:total(year-1),now:total(year),quarters:quarters.map(k=>q.get(k)||0)};
}
const percent=c=>c.before?Math.round((c.now-c.before)/c.before*100):null;
const tooFew=c=>Math.min(c.before,c.now)<30;
const period=y=>lastMonth===12?String(y):(lastMonth===1?'Jan':'Jan–'+MONTHS[lastMonth-1].slice(0,3))+' '+y;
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
  shown.forEach((q,j)=>{const color=j?ORANGE:BLUE;s+=`<polyline fill="none" stroke="${color}" stroke-width="2.5" stroke-linejoin="round" points="${q.map((v,i)=>x(i)+','+y(v)).join(' ')}"/>`;for(const i of new Set([active<0?n-1:active,n-1]))s+=`<circle cx="${x(i)}" cy="${y(q[i])}" r="5" fill="${color}" stroke="var(--soft)" stroke-width="2"/>`});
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
 $('key').innerHTML='';$('ownReported').hidden=view!=='all';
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
 const c=counts[view];
 if(view==='financial')return c.umd&&c.claims?`Financial institutions: ${fmt(c.umd.now)} documented attacks and ${fmt(c.claims.now)} unproven ransomware claims ${inPeriod()}`:'Cyberattacks on financial institutions';
 if(!c.umd||!c.hhs)return 'US cyberattack counts';
 const join=!tooFew(c.umd)&&!tooFew(c.hhs)&&percent(c.umd)*percent(c.hhs)<0?', but':' and';
 return `Documented cyberattacks ${direction(c.umd)} in ${year}${join} healthcare hacking breaches ${direction(c.hhs)}`;
}
function render(){
 if(['#financial','#credit-unions','#fincen'].includes(location.hash))view='financial';else if(location.hash==='#all'||!location.hash)view='all';
 const c=counts[view],fin=view==='financial';
 $('title').textContent=headline();$('tiles').hidden=fin;
 $('rowsTitle').textContent=fin?'Attacks on US financial institutions':'US cyberattacks compared with a year earlier';
 $('rowsText').textContent=(lastMonth===12?'Each row compares full years.':lastMonth===1?'Each row compares January only.':`Each row compares the same ${NUMBERS[lastMonth]} months, January to ${MONTHS[lastMonth-1]}.`)+(fin?' Sources define the group differently, but it generally covers banks, lenders, insurers and investment firms.':'');
 $('barsText').textContent=`Each small bar is three months, through ${quarterName(quarters.at(-1)).split(' to ')[1]}. Dark blue bars are ${year}.`;
 $('rows').innerHTML=heading()+ROWS[view].map(k=>row(k,c[k],!fin&&k==='claims')).join('');
 $('filings').hidden=!fin||!data.sec;$('credit-unions').hidden=$('creditUnionLink').hidden=!fin||!creditUnions;$('fincen').hidden=!fin||!fincen;
 document.querySelectorAll('.sw a').forEach(a=>a.hash==='#'+view?a.setAttribute('aria-current','true'):a.removeAttribute('aria-current'));
 const keys=ROWS[view].filter(k=>c[k]);
 $('quarters').innerHTML='<thead><tr><th>Quarter</th>'+keys.map(k=>`<th>${TEXT[k][0].replace(' (unproven)','')}</th>`).join('')+'</tr></thead><tbody>'+quarters.map((q,i)=>`<tr><td>${q}</td>${keys.map(k=>`<td>${fmt(c[k].quarters[i])}</td>`).join('')}</tr>`).reverse().join('')+'</tbody>';
 $('tip').hidden=true;chartWords();drawChart();
}
function renderFixed(){
 $('warningRows').innerHTML=heading()+ROWS.warnings.map(k=>row(k,counts.warnings[k])).join('');
 $('filingsFrom').textContent='January '+(year-1);
 const name=s=>{s=s.replace(/\s+\(.*/,'');return s===s.toUpperCase()?s.toLowerCase().replace(/\b[a-z]/g,c=>c.toUpperCase()):s};
 const day=d=>new Date(d+'T12:00').toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'});
 if(data.sec)$('filingList').innerHTML=data.sec.rows.filter(r=>r.form==='8-K'&&r.sector==='Financial services'&&r.date>=String(year-1)&&/^https:\/\/www\.sec\.gov\//.test(r.url)).sort((a,b)=>b.date.localeCompare(a.date)).map(r=>`<li><a href="${esc(r.url)}">${esc(name(r.company))}</a><span>${day(r.date)}</span></li>`).join('');
 $('sources').innerHTML='<thead><tr><th>Measure</th><th>Data through</th><th>Status</th></tr></thead><tbody>'+Object.keys(SOURCES).map(k=>{const d=data[k],status=d?M.paused(d)||M.updateLabel(SOURCES[k].updated(d),d.warning||''):'Unavailable';return `<tr><td>${TEXT[k][0]}</td><td>${d?esc(SOURCES[k].through(d)):'—'}</td><td${/WARNING|Unavailable|Not updating/.test(status)?' class="warn"':''}>${esc(status)}</td></tr>`}).join('')+(creditUnions?`<tr><td>Credit union cyber incidents</td><td>${esc(creditUnions.years.at(-1).end)}</td><td>Last updated: ${esc(creditUnions.updatedAt)} · yearly report</td></tr>`:'')+(fincen?`<tr><td>Bank and credit union suspicious activity reports</td><td>${fincen.years.at(-1).year}-12-31</td><td class="warn">Checked ${esc(fincen.checked)} · old data</td></tr>`:'')+'</tbody>';
}
// Credit unions: yearly totals typed in by hand from NCUA's reports. Kept apart from every other count.
const validCreditUnions=d=>Array.isArray(d.years)&&d.years.length>1&&d.years.every(y=>Number.isSafeInteger(y.incidents)&&isDay(y.start)&&isDay(y.end)&&/^https:\/\/ncua\.gov\//.test(y.url));
function renderCreditUnions(){
 const [a,b]=creditUnions.years.slice(-2),first=creditUnions.firstMonths,short=y=>[y.start,y.end].map(d=>MONTHS[+d.slice(5,7)-1].slice(0,3)+' '+d.slice(0,4)).join(' – ');
 const link=y=>`<a href="${esc(y.url)}">${y.end.slice(0,4)} report</a>`;
 $('creditUnionRow').innerHTML=`<div class="row hd"><span>What is counted</span><span>${short(a)}</span><span>${short(b)}</span><span>Change</span><span>When the rule was new</span></div>
<div class="row"><div><h3>Credit union cyber incidents</h3><p>Includes ransomware, email scams, ATM attacks and incidents at outside companies. NCUA ${link(a)}, ${link(b)}</p></div><div class="n"><span class="l">${short(a)}</span>${fmt(a.incidents)}</div><div class="n now"><span class="l">${short(b)}</span>${fmt(b.incidents)}</div><div class="c">${change({before:a.incidents,now:b.incidents})}</div>${first?`<p class="tr">Credit unions reported ${fmt(first.incidents)} incidents in the first eight months, September 2023 to May 1, 2024. About ${first.thirdPartyPercent}% involved an outside company. <a href="${esc(first.url)}">NCUA 2024 report</a></p>`:''}</div>`;
}
// FinCEN: yearly totals copied by hand from its spreadsheet. Kept apart from every other count.
const validFincen=d=>/^https:\/\/www\.fincen\.gov\//.test(d.url)&&isDay(d.checked)&&Array.isArray(d.years)&&d.years.length>1&&d.years.every(y=>[y.year,y.institution,y.customers].every(Number.isSafeInteger));
function renderFincen(){
 const y=fincen.years,last=y.at(-1).year,[cy,cm]=fincen.checked.split('-');
 $('fincenWarning').textContent=`Old data: these numbers stop at December ${last}. FinCEN does not appear to update these files often. When last checked in ${MONTHS[cm-1]} ${cy}, there was nothing newer.`;
 $('fincenTable').innerHTML='<thead><tr><th>Year</th><th>On the institution</th><th>On customers</th></tr></thead><tbody>'+[...y].reverse().map(r=>`<tr><td>${r.year}</td><td>${fmt(r.institution)}</td><td>${fmt(r.customers)}</td></tr>`).join('')+'</tbody>';
 if(Number.isSafeInteger(y.at(-1).other))$('fincenOther').textContent=` FinCEN’s third group, “other” cyber events, is not shown here (${fmt(y.at(-1).other)} reports in ${last}).`;
 $('fincenLink').href=fincen.url;
 M.plot($('fincenChart'),y.map(r=>String(r.year)),[{name:'On the institution',color:BLUE,values:y.map(r=>r.institution)},{name:'On customers',color:ORANGE,values:y.map(r=>r.customers)}]);
}
// ---- Tiles: a short look at each topic, in the same order as the Data menu ----
const validCsis=d=>Array.isArray(d.entries)&&d.entries.length>0&&isMonth(d.through);
const validRadar=d=>Array.isArray(d.timestamps)&&Array.isArray(d.industries?.['Financial Services'])&&d.industries['Financial Services'].length===d.timestamps.length;
const against=(c,when)=>tooFew(c)?(c.now===c.before?'Same as ':fmt(Math.abs(c.now-c.before))+(c.now>c.before?' more':' fewer')+' than ')+when:percent(c)?(percent(c)>0?'▲ Up ':'▼ Down ')+Math.abs(percent(c))+'% vs '+when:'About level with '+when;
function spark(values,from,to){
 const top=Math.max(...values)||1,x=i=>100*i/(values.length-1),y=v=>38-34*v/top,last=values.length-1;
 return `<span class="spark" aria-hidden="true"><svg viewBox="0 0 100 40" preserveAspectRatio="none"><polyline points="${values.map((v,i)=>x(i)+','+y(v)).join(' ')}"/></svg><i style="top:${y(values[last])}px"></i></span><span class="ends" aria-hidden="true"><span>${from}</span><span>${to}</span></span>`;
}
const lastQuarter=()=>MONTHS[+quarters.at(-1).slice(-1)*3-1].slice(0,3)+' '+quarters.at(-1).slice(0,4);
// Same months and same counts as the comparison table.
const counted=(c,source,warn='')=>c&&{source,warn,number:fmt(c.now),when:period(year),change:against(c,period(year-1).replace('–','\u2060–\u2060')),line:spark(c.quarters,FIRST,lastQuarter())};
function csisTile(){
 if(!csis||csis.through<year+'-'+String(lastMonth).padStart(2,'0'))return null;
 return counted(tally(csis.entries.map(r=>[r.period,1])),'CSIS');
}
// Cloudflare gives a share, not a count. This is the view its page opens on: US network attacks, by week.
function radarTile(){
 if(!radar)return null;
 const done=radar.timestamps.map((t,i)=>[t,Number(radar.industries['Financial Services'][i])]).filter(([t])=>Date.parse(t)+7*864e5<=Date.parse(radar.requestEnd));
 if(done.length<2||!done.every(r=>Number.isFinite(r[1])))return null;
 const [a,b]=done.slice(-2).map(r=>r[1].toFixed(1)),day=t=>MONTHS[+t.slice(5,7)-1].slice(0,3)+' '+(+t.slice(8,10));
 return {source:'Cloudflare',warn:M.paused(radar),number:b+'%',when:'Financial Services, week of '+day(done.at(-1)[0]),change:a===b?'Same as the week before':(+b>+a?'▲ Up':'▼ Down')+' from '+a+'% the week before',line:spark(done.map(r=>r[1]),day(done[0][0]),day(done.at(-1)[0]))};
}
function creditUnionTile(){
 if(!creditUnions)return null;
 const [a,b]=creditUnions.years.slice(-2),when=[b.start,b.end].map(d=>MONTHS[+d.slice(5,7)-1].slice(0,3)+' '+d.slice(0,4)).join(' – ');
 return {source:'NCUA',number:fmt(b.incidents),when,change:against({before:a.incidents,now:b.incidents},'the year before')};
}
function fincenTile(){
 if(!fincen)return null;
 const y=fincen.years,[a,b]=y.slice(-2);
 return {source:'FinCEN',warn:'Old data: stops in '+b.year,number:fmt(b.institution),when:String(b.year),change:against({before:a.institution,now:b.institution},String(a.year)),line:spark(y.map(r=>r.institution),y[0].year,b.year)};
}
function renderTiles(){
 const c=counts.all,w=counts.warnings,p=k=>M.paused(data[k]);
 // Headlines and the line below them are the owner's wording. Do not reword them.
 const groups=[
  ['Attacks',[
   ['Media Reports','Sourced from media reports from UofM','documented.html',counted(c.umd,'Univ. of Maryland')],
   ['Network Share','Sector share of total attacks at Cloudflare','activity.html',radarTile()],
   ['Significant Damage','Public company reports to the SEC.','sec.html',counted(c.sec,'SEC')],
   ['Tracked by CSIS','Attacks on government, high tech, or losses > than $1 million.','csis.html',csisTile()]]],
  ['Ransomware',[
   ['Reported ransomware','Media reports of ransomware attacks by Comparitech','ransomware.html',counted(c.reported,'Comparitech')],
   ['Ransomware claims','Posted announcements by the attackers on the dark web','claims.html',counted(c.claims,'Ransomware.live',p('claims'))]]],
  ['By industry',[
   ['Healthcare breaches','Reported healthcare & HIPAA breaches to HHS','healthcare.html',counted(c.hhs,'HHS')],
   ['Credit Union Breaches','Official reports to NCUA','credit-unions.html',creditUnionTile()],
   ['Financial Institutions','Suspicious Activity Reports to the Treasury Department','#fincen',fincenTile()]]],
  ['Warning signs (worldwide, not attacks)',[
   ['Security Flaws Exploited','Security flaws known to be used in exploits','flaws.html',counted(w.exploited,'CISA, via Our World in Data')],
   ['New Known Flaws','Newly cataloged security flaws, used and unused','flaws.html',counted(w.published,'CVE list, via Our World in Data')],
   ['Harmful code packages','Harmful npm packages listed on GitHub','flaws.html',counted(w.npm,'GitHub, via Our World in Data')]]]
 ];
 $('tileGroups').removeAttribute('role');
 $('tileGroups').innerHTML=groups.map(([name,tiles])=>`<h3>${name}</h3><div class="tiles" style="--n:${tiles.length}">`+tiles.map(([title,text,href,t])=>`<a class="tile" href="${href}"><b>${esc(title)}</b><small>${esc(text)}</small>`+(t?`${t.warn?`<small class="warn">${esc(t.warn)}</small>`:''}<strong>${t.number}</strong><small>${t.when}</small><span class="chg">${t.change}</span>${t.line||'<small class="noline">Too few years for a trend line</small>'}<small class="from">${t.source}</small>`:'<small class="warn">Data unavailable right now.</small>')+'</a>').join('')+'</div>').join('');
}
async function start(){
 const optional=(file,valid,keep)=>fetch(file,{signal:AbortSignal.timeout(25000)}).then(r=>r.ok?r.json():null).then(d=>{if(d&&valid(d))keep(d)}).catch(e=>console.error(file,e));
 const tileFiles=[optional('csis-snapshot.json',validCsis,d=>csis=d),optional('api/radar/us-3-90-1w-share.json',validRadar,d=>radar=d)];
 const fincenFile=fetch('fincen.json',{signal:AbortSignal.timeout(25000)}).then(r=>r.ok?r.json():null).then(d=>{if(d&&validFincen(d)){fincen=d;renderFincen()}}).catch(e=>console.error('fincen.json',e));
 const creditUnionFile=fetch('credit-unions.json',{signal:AbortSignal.timeout(25000)}).then(r=>r.ok?r.json():null).then(d=>{if(d&&validCreditUnions(d)){creditUnions=d;renderCreditUnions()}}).catch(e=>console.error('credit-unions.json',e));
 await Promise.all(Object.entries(SOURCES).map(async([key,s])=>{
  try{const r=await fetch(s.file,{signal:AbortSignal.timeout(25000)});if(!r.ok)throw Error('HTTP '+r.status);const d=await r.json();if(!s.valid(d))throw Error('unexpected format');data[key]=d}
  catch(e){console.error(s.file,e)}
 }));
 await creditUnionFile;await fincenFile;await Promise.all(tileFiles);
 const last=Object.keys(data).map(k=>SOURCES[k].last(data[k])).sort()[0];
 if(!last){$('rowsText').textContent='The data could not be loaded. Please try again later.';$('ransomware').hidden=true;return}
 year=+last.slice(0,4);lastMonth=+last.slice(5,7);
 for(let y=+FIRST;y<=year;y++)for(let q=1;q<=4;q++)if(y<year||q*3<=lastMonth)quarters.push(y+' Q'+q);
 const count=(keys,fin)=>Object.fromEntries(keys.filter(k=>data[k]).map(k=>[k,tally(SOURCES[k].count(data[k],fin))]));
 counts={all:count(ROWS.all,false),financial:count(ROWS.financial,true),warnings:count(ROWS.warnings,false)};
 renderFixed();renderTiles();render();
 const jump=()=>{if(location.hash==='#financial')scrollTo(0,0);else if(['#credit-unions','#fincen'].includes(location.hash))$(location.hash.slice(1)).scrollIntoView()};
 addEventListener('hashchange',()=>{render();jump()});jump();
 new ResizeObserver(()=>drawChart()).observe($('chart'));
}

// ---- Pointing at a bar or the chart shows its value ----
const tip=$('tip'),svg=$('chart');let at=0;
function showTip(text,x,y){tip.textContent=text;tip.hidden=false;const r=tip.getBoundingClientRect();tip.style.left=Math.max(8,Math.min(innerWidth-r.width-8,x+12))+'px';tip.style.top=Math.max(8,y-r.height-12)+'px'}
const hideTip=()=>{tip.hidden=true;drawChart()};
function keyTip(){drawChart(at);const r=svg.getBoundingClientRect();showTip(svg.say(at),r.left+svg.xAt(at),r.top+60)}
svg.addEventListener('pointermove',e=>{if(!svg.pick)return;at=svg.pick(e.clientX-svg.getBoundingClientRect().left);drawChart(at);showTip(svg.say(at),e.clientX,e.clientY)});
svg.addEventListener('pointerleave',hideTip);svg.addEventListener('blur',hideTip);
svg.addEventListener('focus',()=>{if(svg.say&&svg.matches(':focus-visible')){at=quarters.length-1;keyTip()}});
svg.addEventListener('keydown',e=>{const step={ArrowLeft:-1,ArrowRight:1}[e.key];if(step&&svg.say){e.preventDefault();at=Math.max(0,Math.min(quarters.length-1,at+step));keyTip()}});
document.addEventListener('pointerover',e=>{const bar=e.target.closest?.('[data-tip]');if(bar)showTip(bar.dataset.tip,e.clientX,e.clientY);else if(!e.target.closest?.('svg'))tip.hidden=true});
addEventListener('scroll',()=>{tip.hidden=true},{passive:true});
start();
})();
