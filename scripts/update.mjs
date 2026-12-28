// Refreshes the public data files in site/. Run by GitHub Actions; needs Node 20 or later.
// If a source fails, the last good file is kept and the page shows a warning.
import {readFile,writeFile,mkdir,readdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {updateSecOther} from './sec-other.mjs';
const root=fileURLToPath(new URL('../site/',import.meta.url));
const FIRST_YEAR=2022,sleep=ms=>new Promise(r=>setTimeout(r,ms));
const load=async f=>{try{return JSON.parse(await readFile(root+f,'utf8'))}catch{return null}};
const save=(f,d)=>writeFile(root+f,JSON.stringify(d));
let failures=0;
// Marks a file whose key has not been added, so the pages say the data is not updating. The first real update replaces the file and clears the mark.
const pause=async f=>{const d=await load(f);if(d&&!d.paused)await save(f,{...d,paused:true})};
const radarFiles=async()=>(await readdir(root+'api/radar')).filter(f=>/^(us|world)-\d+-\d+-1[wd]-(share|total)\.json$/.test(f)).sort();

const sourceURL='https://ransomware.comparitech.com/data/countries/US.json';
async function getRansomware(){
 const r=await fetch(sourceURL,{headers:{Accept:'application/json'},signal:AbortSignal.timeout(12000)});if(!r.ok)throw Error('upstream');
 const j=await r.json(),d=j.data;
 if(d?.slug!=='US'||!Array.isArray(d.monthly)||d.monthly.length<108||!d.monthly.every(x=>/^\d{4}-(0[1-9]|1[0-2])$/.test(x.period)&&Number.isInteger(x.incident_count)&&x.incident_count>=0)||d.monthly.reduce((a,x)=>a+x.incident_count,0)!==d.incident_count_primary||!j.generated_at)throw Error('schema');
 return {source:'Comparitech',generated:j.generated_at,monthly:d.monthly.sort((a,b)=>a.period.localeCompare(b.period)),primary:d.incident_count_primary,associated:d.incident_count_associated,confirmed:d.victim_confirmed_count,regulator:d.regulator_filed_count,reported:d.third_party_reported_count};
}
const usStates=new Set('AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY'.split(' '));
function secSector(sic){
 const n=Number(sic);if(!Number.isInteger(n)||n<=0)return 'Unknown';
 if(n>=6000&&n<6800)return 'Financial services';
 if(n>=4900&&n<5000)return 'Utilities';
 if(n>=8000&&n<8100||n>=2830&&n<2840||n>=3840&&n<3860)return 'Healthcare and life sciences';
 if(n>=4800&&n<4900)return 'Telecommunications';
 if(n>=7370&&n<7380||n>=3570&&n<3580||n>=3670&&n<3680)return 'Technology';
 if(n>=2000&&n<4000)return 'Manufacturing';
 if(n>=1000&&n<1500||n>=2900&&n<3000)return 'Energy and mining';
 if(n>=4000&&n<4800)return 'Transportation and logistics';
 if(n>=5000&&n<6000)return 'Retail and wholesale';
 if(n>=7000&&n<9000)return 'Services';
 return 'Other';
}
async function getSec(){
 const start='2023-12-18',through=new Date().toISOString().slice(0,10),rows=new Map();
 for(let offset=0;offset<1000;offset+=100){
  const q=new URLSearchParams({q:'"Item 1.05"',forms:'8-K',startdt:start,enddt:through,from:String(offset)});
  const r=await fetch('https://efts.sec.gov/LATEST/search-index?'+q,{headers:{Accept:'application/json','User-Agent':'US Cyberattack Monitor research (https://cyberattacks.thetesseraworks.org)'},signal:AbortSignal.timeout(12000)});
  if(!r.ok)throw Error('EDGAR '+r.status);
  const j=await r.json(),hits=j.hits?.hits;
  if(!Array.isArray(hits))throw Error('EDGAR schema');
  for(const h of hits){const s=h._source||{},id=String(h._id||'').split(':')[0];
   if(!Array.isArray(s.items)||!s.items.includes('1.05')||!['8-K','8-K/A'].includes(s.form)||!/^\d{10}-\d{2}-\d{6}$/.test(id)||!/^\d{4}-\d{2}-\d{2}$/.test(s.file_date)||!s.display_names?.[0]||!/^\d{1,10}$/.test(s.ciks?.[0]))continue;
   const cik=Number(s.ciks[0]),state=s.biz_states?.[0],sic=s.sics?.[0];
   rows.set(id,{company:s.display_names[0],date:s.file_date,form:s.form,sector:secSector(sic),us:state?usStates.has(state):null,accession:id,url:'https://www.sec.gov/Archives/edgar/data/'+cik+'/'+id.replaceAll('-','')+'/'+id+'-index.htm'});
  }
  if(hits.length<100){if(j.hits.total?.relation==='gte')throw Error('EDGAR truncated');break}
  if(offset===900)throw Error('EDGAR result cap');
  await new Promise(r=>setTimeout(r,200));
 }
 const original=[...rows.values()].filter(r=>r.form==='8-K');
 if(original.length<58)throw Error('Historical coverage check');
 return {source:'SEC EDGAR full-text search',generated:new Date().toISOString(),through,start,rows:[...rows.values()],snapshot:false};
}
const CLAIMS_SECTORS=new Set(['Manufacturing','Technology','Professional Services','Healthcare','Retail & E-Commerce','Financial Services','Transportation','Education','Government & Defence','Government & Defense','Energy & Utilities','Hospitality','Agriculture & Food','Construction','Other','Telecommunications','Real Estate','Media & Entertainment','Nonprofit','Non-Profit','Insurance','Mining']);
function claimsSector(v){return typeof v==='string'&&CLAIMS_SECTORS.has(v.trim())?v.trim():'Unknown / unclassified'}
function aggregateClaimsResponses(responses,now){
 const groups=new Map(),seen=new Set(),through=now.toISOString().slice(0,10);
 for(const {year,month,reply} of responses){
  if(reply?.filters?.country&&reply.filters.country!=='US'||reply?.filters?.year&&String(reply.filters.year)!==String(year)||reply?.filters?.date&&reply.filters.date!=='discovered'||reply?.filters?.month&&Number(reply.filters.month)!==month)throw Error('Unexpected filtering');
  if(!Array.isArray(reply?.victims)||!Number.isSafeInteger(Number(reply.count))||Number(reply.count)!==reply.victims.length||reply.pagination?.next||reply.next||reply.next_page)throw Error('Incomplete response');
  for(const v of reply.victims){
   if(v.country!=='US')continue;
   const day=String(v.discovered||'').slice(0,10);
   if(!/^\d{4}-(0[1-9]|1[0-2])-\d{2}$/.test(day)||!day.startsWith(String(year)+'-'+String(month).padStart(2,'0'))||day>through||typeof v.id!=='string'||!v.id)throw Error('Unrecognized source record');
   if(seen.has(v.id))continue;seen.add(v.id);
   const sector=claimsSector(v.activity??v.sector),period=day.slice(0,7),k=period+'|'+sector;
   const row=groups.get(k)||{period,sector,claims:0};row.claims++;groups.set(k,row);
  }
 }
 // Nothing from victim records, including IDs, is serialized or persisted.
 return {source:'Ransomware.live',generated:now.toISOString(),start:FIRST_YEAR+'-01-01',through,monthly:[...groups.values()].sort((a,b)=>a.period.localeCompare(b.period)||a.sector.localeCompare(b.sector))};
}

// Our World in Data charts. The last month in each file is complete; the site adds up quarters and years itself.
const OWID={exploited:'vulnerabilities-added-to-us-list-used-in-attacks',published:'vulnerabilities-published-cve-list',npm:'malicious-npm-packages'};
async function getOwid(slug){
 const base='https://ourworldindata.org/grapher/'+slug,query='?v=1&csvType=full&useColumnShortNames=true';
 const get=async ext=>{const r=await fetch(base+ext+query,{signal:AbortSignal.timeout(30000)});if(!r.ok)throw Error('HTTP '+r.status);return r};
 const lines=(await (await get('.csv')).text()).trim().split(/\r?\n/),meta=await (await get('.metadata.json')).json();
 const columns=Object.values(meta.columns||{}),updated=columns[0]?.lastUpdated;
 if(columns.length!==1||!/^\d{4}-\d{2}-\d{2}$/.test(updated))throw Error('metadata schema');
 const monthly=lines.slice(1).map(line=>{const cells=line.split(','),count=Number(cells.at(-1)),period=cells.at(-2).slice(0,7);
  if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(period)||cells.at(-1)===''||!Number.isSafeInteger(count)||count<0)throw Error('data schema');return {period,count}}).sort((a,b)=>a.period.localeCompare(b.period));
 if(monthly.length<24||new Set(monthly.map(r=>r.period)).size!==monthly.length||monthly.at(-1).period>=new Date().toISOString().slice(0,7))throw Error('unexpected months');
 return {source:'Our World in Data',url:base,updated,generated:new Date().toISOString(),monthly};
}

async function refresh(name,file,get,check=()=>{}){
 const old=await load(file);
 try{const d=await get();check(d,old);await save(file,d);console.log('OK      '+name)}
 catch(e){failures++;console.log('::warning::'+name+' not refreshed: '+e.message);if(old)await save(file,{...old,warning:'Latest refresh failed; showing last successful data.'})}
}

async function radar(token,scope,layer,days,interval,mode){
 const total=mode==='total',end=new Date();end.setUTCHours(0,0,0,0);
 const start=new Date(end.getTime()-days*86400000);if(interval==='1w')start.setUTCDate(start.getUTCDate()+((8-start.getUTCDay())%7));
 const q=new URLSearchParams({dateStart:start.toISOString(),dateEnd:end.toISOString(),aggInterval:interval,normalization:total?'MIN0_MAX':'PERCENTAGE',format:'JSON'});
 if(scope==='us'){q.set('location','US');q.set('direction','TARGET')}
 const r=await fetch('https://api.cloudflare.com/client/v4/radar/attacks/layer'+layer+(total?'/timeseries?':'/timeseries_groups/INDUSTRY?')+q,{headers:{Authorization:'Bearer '+token,Accept:'application/json'},signal:AbortSignal.timeout(60000)});
 if(!r.ok){const why=await r.json().then(b=>b.errors.map(e=>e.message).join('; ')).catch(()=>'');throw Error('HTTP '+r.status+' '+why.replace(/\s+/g,' ').slice(0,300))}
 const body=await r.json(),meta=body.result?.meta,s=body.result?.serie_0;
 if(!body.success||!Array.isArray(s?.timestamps)||!s.timestamps.length||meta?.normalization!==(total?'MIN0_MAX':'PERCENTAGE'))throw Error('unexpected response');
 const ok=(a,max)=>Array.isArray(a)&&a.length===s.timestamps.length&&a.every(v=>v===null||v===''||(Number(v)>=0&&Number(v)<=max));
 const out={scope,layer:String(layer),interval,days:String(days),normalization:meta.normalization,requestStart:start.toISOString(),requestEnd:end.toISOString(),lastUpdated:meta.lastUpdated??null,timestamps:s.timestamps,units:meta.units??null,fetchedAt:new Date().toISOString()};
 if(total){if(!ok(s.values,1))throw Error('unexpected scale');return {...out,values:s.values.map(v=>v===null||v===''?null:Number(v)*100)}}
 out.industries=Object.fromEntries(Object.entries(s).filter(([k,v])=>k!=='timestamps'&&ok(v,100)));
 if(!Object.keys(out.industries).length)throw Error('no industry data');
 return out;
}

async function claims(key){
 const now=new Date(),last=now.getUTCFullYear()*12+now.getUTCMonth(),responses=[];
 for(let n=FIRST_YEAR*12;n<=last;n++){
  const year=Math.floor(n/12),month=n%12+1;
  const r=await fetch('https://api-pro.ransomware.live/victims/?'+new URLSearchParams({year:String(year),month:String(month).padStart(2,'0')}),{headers:{accept:'application/json','X-API-KEY':key},redirect:'manual',signal:AbortSignal.timeout(20000)});
  if(!r.ok)throw Error('HTTP '+r.status+' for '+year+'-'+month);
  responses.push({year,month,reply:await r.json()});await sleep(1500);
 }
 return aggregateClaimsResponses(responses,now); // totals only; victim records are never saved
}

await mkdir(root+'api/radar',{recursive:true});
await mkdir(root+'api/owid',{recursive:true});
await refresh('Comparitech','api/ransomware.json',getRansomware);
await refresh('SEC EDGAR','api/sec-incidents.json',getSec);
const secRow=f=>({company:f.company,date:f.date,form:'8-K',sector:secSector(f.sic),us:f.state?usStates.has(f.state):null,accession:f.id,url:'https://www.sec.gov/Archives/edgar/data/'+f.cik+'/'+f.id.replaceAll('-','')+'/'+f.id+'-index.htm'});
await refresh('SEC Other Events','api/sec-other.json',async()=>updateSecOther(await load('api/sec-other.json'),secRow));
for(const [name,slug] of Object.entries(OWID))await refresh('Our World in Data '+name,'api/owid/'+name+'.json',()=>getOwid(slug),(d,o)=>{if(o&&d.monthly.length<o.monthly.length)throw Error('fewer months than before; not saved')});

// Cloudflare shows the key next to a test command that contains it. If the whole command was saved, use only the key inside it.
function onlyKey(saved=''){
 const found=saved.match(/Bearer\s+([\w-]{20,})/)?.[1];
 if(found)console.log('::add-mask::'+found); // keeps the key hidden in the job's log
 return found||saved.trim();
}
const token=onlyKey(process.env.CLOUDFLARE_RADAR_TOKEN);
if(/\s/.test(token))console.log('::warning::CLOUDFLARE_RADAR_TOKEN holds more than a key. Save it again with only the key.');
if(!token){console.log('SKIPPED Cloudflare Radar: add the CLOUDFLARE_RADAR_TOKEN secret');for(const f of await radarFiles())await pause('api/radar/'+f)}
else for(const [scope,layer] of [['us',3],['world',3],['world',7]])for(const [days,interval] of [[30,'1w'],[30,'1d'],[90,'1w'],[90,'1d'],[364,'1w']])for(const mode of ['share','total']){
 if(layer===7&&interval==='1w'&&mode==='share')continue; // Cloudflare gives these industry shares by day only
 const id=[scope,layer,days,interval,mode].join('-');
 await refresh('Radar '+id,'api/radar/'+id+'.json',()=>radar(token,scope,layer,days,interval,mode));await sleep(300);
}
// The views the page may offer: one for each industry-share file.
await save('api/radar/views.json',(await radarFiles()).filter(f=>f.endsWith('-share.json')).map(f=>f.slice(0,-11)));

const key=process.env.RANSOMWARE_LIVE_API_KEY,old=await load('claims-summary.json');
if(!key){console.log('SKIPPED Ransomware.live: add the RANSOMWARE_LIVE_API_KEY secret');await pause('claims-summary.json')}
else if(old&&!old.warning&&!old.paused&&Date.now()-Date.parse(old.generated)<6.5*86400000)console.log('SKIPPED Ransomware.live: refreshed within the last week');
else await refresh('Ransomware.live','claims-summary.json',()=>claims(key),(d,o)=>{const n=x=>x.monthly.reduce((a,r)=>a+r.claims,0);if(!n(d)||o&&n(d)<n(o)*.9)throw Error('far fewer claims than before; not saved')});
console.log(failures?failures+' source(s) kept their previous data.':'Finished.');
