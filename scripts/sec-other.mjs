// Finds cyberattacks that companies reported to the SEC under Item 8.01 ("Other Events").
// The SEC does not label these, so this searches the wording and then reads each filing it finds.
// Each attack counts once: updates, lawsuits and settlements about an earlier attack are left out.
// Filings up to the "checked" date in site/api/sec-other.json were read one by one. Later ones are added by the rule below and marked auto:true.
// To confirm one, remove its auto mark and give it a kind. To drop one, move its accession number to left_out.
const UA={'User-Agent':'US Cyberattack Monitor research (https://cyberattacks.thetesseraworks.org)'};
const PHRASES=['cybersecurity incident','cyber incident','cyberattack','cyber attack','ransomware','security incident','data breach','unauthorized access','unauthorized third party','unauthorized actor','unauthorized party','unauthorized activity','threat actor','suspicious activity','cybersecurity event','information security event'];
const EVENT='(?:cyber-?\\s?(?:security )?(?:incident|attack|event)s?|cyberattacks?|ransomware|(?:data |information )?security (?:incident|event)s?|unauthori[sz]ed (?:third[- ]party )?(?:access|activity|third|actor|part(?:y|ies))|suspicious activity|anomalous (?:login )?activity|threat actor)';
const VERB='(?:identified|detected|experienc(?:ed|ing)|became aware|learned|discovered|determined|announc(?:ed|ing)|report(?:s|ed)|notified|informed|notice from|sustained|suffered|victim of|target of|subject to|impacted by|affected by|occurrence of)';
const HAPPENED=new RegExp(VERB+'[^.]{0,220}?'+EVENT+'|'+EVENT+'[^.]{0,60}?(?:occurred|impacting|affecting)','i');
const OLD=/(?:previously|originally) (?:disclosed|reported|announced)|as disclosed (?:on|in)|update to that previous|class actions?|settle(?:ment|d)|regarding cybersecurity (?:event|incident) .{0,40}update|provides update/i;
const NOT_ACCESS=/not believe the incident resulted in any unauthori[sz]ed access|not caused by a cyber/i;

export function plainText(html){
 return html.replace(/<(script|style|ix:header)[\s\S]*?<\/\1>/gi,' ').replace(/<[^>]+>/g,' ').replace(/&(?:nbsp|#160|#xa0);/gi,' ').replace(/&(?:rsquo|#8217);/gi,"'").replace(/&(?:[lr]dquo|#822[01]);/gi,'"').replace(/&amp;/g,'&').replace(/&#?\w+;/g,' ').replace(/\s+/g,' ');
}
// 'new' = a newly reported attack, 'old' = more about an earlier one, 'no' = something else.
export function judge(text,exhibit=false){
 let part=text.slice(0,exhibit?900:undefined);
 if(!exhibit){
  const heads=[...text.matchAll(/Item\s*8\.01/gi)];if(!heads.length)return 'no';
  part=heads.map(h=>text.slice(h.index,h.index+2600).split(/forward[- ]looking statements?|cautionary (?:note|statement|language)|SIGNATURES?\b|Item\s*9\.01/i)[0]).join(' ').slice(0,3200);
 }
 const hit=part.match(HAPPENED);
 if(!hit||NOT_ACCESS.test(part))return 'no';
 return OLD.test(part.slice(0,hit.index+hit[0].length+160))?'old':'new';
}

const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function get(url,kind){
 for(let tries=0;;tries++){
  await wait(150); // the SEC allows ten requests a second
  try{const r=await fetch(url,{headers:UA,signal:AbortSignal.timeout(20000)});if(!r.ok)throw Error('SEC '+r.status);return await r[kind]()}
  catch(e){if(tries===3)throw e;await wait(2000*(tries+1))}
 }
}
export async function search(from,to){
 const found=new Map();
 for(const phrase of PHRASES)for(let offset=0;offset<10000;offset+=100){
  const j=await get('https://efts.sec.gov/LATEST/search-index?'+new URLSearchParams({q:'"'+phrase+'"',forms:'8-K',startdt:from,enddt:to,from:String(offset)}),'json'),hits=j.hits?.hits;
  if(!Array.isArray(hits))throw Error('EDGAR schema');
  for(const h of hits){
   const s=h._source||{},[id,file]=String(h._id||'').split(':');
   if(s.form!=='8-K'||!s.items?.includes('8.01')||s.items.includes('1.05')||!/^(8-K|EX-99)/.test(s.file_type)||!/^\d{10}-\d{2}-\d{6}$/.test(id)||!/^[\w.-]+$/.test(file)||!/^\d{4}-\d{2}-\d{2}$/.test(s.file_date)||!s.display_names?.[0]||!/^\d{1,10}$/.test(s.ciks?.[0]))continue;
   const f=found.get(id)||{id,cik:Number(s.ciks[0]),date:s.file_date,company:s.display_names[0],sic:s.sics?.[0],state:s.biz_states?.[0],files:new Map()};
   f.files.set(file,s.file_type.startsWith('EX'));found.set(id,f);
  }
  if(hits.length<100)break;
 }
 return [...found.values()];
}
export async function readFiling(f){
 let answer='no';
 for(const [file,exhibit] of [...f.files].sort((a,b)=>a[1]-b[1])){
  const a=judge(plainText(await get('https://www.sec.gov/Archives/edgar/data/'+f.cik+'/'+f.id.replaceAll('-','')+'/'+file,'text')),exhibit);
  if(a!=='no')return a;
 }
 return answer;
}
// Adds filings from the last 30 days that the saved list has not judged yet.
export async function updateSecOther(old,row){
 if(!Array.isArray(old?.rows)||old.rows.length<50)throw Error('saved list missing');
 const now=new Date(),through=now.toISOString().slice(0,10),from=[new Date(now-30*86400000).toISOString().slice(0,10),new Date(Date.parse(old.through)-7*86400000).toISOString().slice(0,10)].sort()[0];
 const known=new Set([...old.rows.map(r=>r.accession),...old.left_out]),rows=[...old.rows],left=[...old.left_out];
 for(const f of (await search(from,through)).sort((a,b)=>a.date.localeCompare(b.date))){
  if(known.has(f.id))continue;
  const recent=rows.some(r=>Number(r.cik)===f.cik&&Date.parse(f.date)-Date.parse(r.date)<120*86400000);
  if(await readFiling(f)==='new'&&!recent)rows.push({...row(f),cik:f.cik,auto:true});else left.push(f.id);
 }
 const {warning,...rest}=old;
 return {...rest,generated:now.toISOString(),through,rows:rows.sort((a,b)=>a.date.localeCompare(b.date)),left_out:left.sort()};
}
