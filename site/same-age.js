// "Compare months at the same age" table on the Media Reports page.
// maryland-ages.json holds, for each monthly Maryland release, the US count it gave for its newest seven months.
(()=>{
const $=id=>document.getElementById(id);
const make=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e};
const step=(m,n)=>{const i=+m.slice(0,4)*12+ +m.slice(5)-1+n;return Math.floor(i/12)+'-'+String(i%12+1).padStart(2,'0')};
const show=(d,o)=>new Date(d+'T12:00:00Z').toLocaleDateString('en-US',{timeZone:'UTC',...o});
const word=m=>show(m+'-15',{month:'long'});
const LAST=6,AGES=Array.from({length:LAST+1},(_,n)=>n),MARK=2,MAX=12;
(async()=>{
 try{
  const r=await fetch('maryland-ages.json');if(!r.ok)throw Error('HTTP '+r.status);
  const d=await r.json(),through=Object.keys(d.releases||{}).sort(),newest=through.at(-1);
  if(through.length<4||!/^\d{4}-\d{2}-\d{2}$/.test(d.nextRelease)||!Object.values(d.releases).every(c=>Object.values(c).every(n=>Number.isSafeInteger(n)&&n>=0)))throw Error('unexpected format');
  // A month's count after n months is in the release that runs n months past it.
  const count=(m,n)=>d.releases[step(m,n)]?.[m];
  // Only the next release has a listed date. Later ones normally come out in the month after the data ends.
  const due=(m,n,o)=>{const t=step(m,n);return t===step(newest,1)?show(d.nextRelease,{month:o,day:'numeric'}):show(step(t,1)+'-15',{month:o})};
  const months=[];for(let m=through[0];m<=newest;m=step(m,1))months.push(m);
  const rows=months.slice(-MAX),max=Math.max(...rows.map(m=>count(m,MARK)||0));
  const top=make('tr'),second=make('tr'),head=(t,span,cls)=>{const th=make('th',t,cls);th.scope=span>1?'colgroup':'col';if(span>1)th.colSpan=span;else if(span===0)th.rowSpan=2;return th};
  top.append(head('Month',0),head('First count',0),head('Months later',LAST,'over'));
  second.append(...AGES.slice(1).map(n=>head(String(n),1,n===MARK?'mark':'')));
  $('agesTable').tHead.replaceChildren(top,second);
  $('agesTable').tBodies[0].replaceChildren(...rows.map(m=>{
   const tr=make('tr'),th=make('th',show(m+'-15',{month:'short',year:'numeric'}));th.scope='row';tr.append(th);
   AGES.forEach(n=>{const v=count(m,n),cls=n===MARK?'mark ':'';let td;
    if(v!==undefined){td=make('td',undefined,cls);td.append(make('b',String(v)));if(n===MARK){const bar=make('i');bar.style.width=100*v/max+'%';bar.setAttribute('aria-hidden','true');td.append(bar)}}
    else td=step(m,n)>newest?make('td','Due '+due(m,n,'short'),cls+'due'):make('td','No file',cls+'due');
    tr.append(td)});
   return tr}));
  const done=rows.filter(m=>count(m,MARK)!==undefined).slice(-2),wait=rows.filter(m=>step(m,MARK)>newest);
  $('agesLead').textContent='Two months later, '+done.map(m=>word(m)+' stood at '+count(m,MARK)).join(' and ')+'. '+wait.map((m,i)=>word(m)+'’s '+(i?'':'two-month number ')+'is due '+(step(m,MARK)===step(newest,1)?'':'in ')+due(m,MARK,'long')).join(', and ')+'.';
  const gap=rows.some(m=>AGES.some(n=>step(m,n)<=newest&&count(m,n)===undefined));
  $('agesNotes').replaceChildren(
   make('li','Each number is the US total for that month in one of Maryland’s monthly updates. “First count” is from the update where the month first appeared. “2” under “Months later” means two updates after that.'),
   ...(gap?[make('li','“No file” means we could not open Maryland’s file from that update. It does not mean zero.')]:[]),
   make('li','Due dates can slip. Only the next one, '+show(d.nextRelease,{month:'long',day:'numeric'})+', is listed by Maryland.'),
   make('li','Months keep growing after six months, so these are not final totals. The filters at the top of the page do not change this table.'));
  $('agesState').hidden=true;$('agesBox').hidden=false;
 }catch(err){console.error(err);$('agesState').textContent='This table could not be loaded.'}
})();
})();
