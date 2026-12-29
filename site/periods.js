// Shared calendar coverage, chart and comparison helpers.
window.Monitor=(()=>{
const iso=d=>d.toISOString().slice(0,10),today=()=>iso(new Date()),add=(s,n)=>iso(new Date(Date.parse(s+'T00:00:00Z')+n*86400000));
const monthEnd=s=>iso(new Date(Date.UTC(+s.slice(0,4),+s.slice(5,7),0)));
const priorMonth=s=>iso(new Date(Date.UTC(+s.slice(0,4),+s.slice(5,7)-1,0)));
const completeMonth=s=>s===monthEnd(s)?s:priorMonth(s);
const cap=s=>s<add(today(),-1)?s:add(today(),-1);
const bounds=(k,g)=>{let start,end;if(g==='year'){start=k+'-01-01';end=k+'-12-31'}else if(g==='quarter'){let [y,q]=k.split(' Q');start=y+'-'+String((+q-1)*3+1).padStart(2,'0')+'-01';end=monthEnd(y+'-'+String(+q*3).padStart(2,'0'))}else if(g==='month'){start=k+'-01';end=monthEnd(k)}else{start=k;end=add(k,g==='week'?6:0)}return [start,end]};
const incomplete=(k,g,start,end)=>{const [a,b]=bounds(k,g);return a<start||b>end};
const preliminaryStart=latest=>priorMonth(monthEnd(latest)).slice(0,7)+'-01';
const preliminaryCutoff=latest=>priorMonth(preliminaryStart(latest));
const change=(a,b)=>a?((b-a)/a*100>=0?'+':'')+((b-a)/a*100).toFixed(1)+'%':'—';
const summaryChange=(a,b)=>a===null||b===null?'—':Math.min(a,b)<30?'too few to compare':change(a,b);
const updateLabel=(date,warning='')=>{const raw=String(date||'');const d=raw.includes('T')&&Number.isFinite(Date.parse(raw))?new Intl.DateTimeFormat('en-CA',{timeZone:'America/Indianapolis',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(raw)):raw.slice(0,10);const valid=/^\d{4}-\d{2}-\d{2}$/.test(d);const stale=valid&&Date.parse(today())-Date.parse(d)>45*86400000;return 'Last updated: '+(valid?d:'unknown')+(stale?' · WARNING: data is more than 45 days old.':!valid?' · WARNING: update date not verified.':'')+(warning?' · WARNING: '+warning:'')};
function updated(date,warning=''){const el=document.getElementById('sourceUpdated');if(el){el.classList.remove('warn');el.textContent=updateLabel(date,warning)}}
// The last full day in a file: the day before it was made, or the end of its coverage if that is earlier.
const lastDay=d=>[add(String(d.generated||d.fetchedAt).slice(0,10),-1),d.through||add(String(d.requestEnd||d.fetchedAt).slice(0,10),-1)].sort()[0];
// The daily job marks a file "paused" while the source's key is missing. The mark goes away with the first real update.
const paused=d=>d?.paused?'Not updating yet. This data stops at '+new Date(lastDay(d)+'T12:00:00Z').toLocaleDateString('en-US',{timeZone:'UTC',month:'long',day:'numeric',year:'numeric'})+'.':'';
function updatedFrom(d,date){const words=paused(d);if(!words)return updated(date,d.warning);const el=document.getElementById('sourceUpdated');if(el){el.classList.add('warn');el.textContent=words+(d.warning?' '+d.warning:'')}}
const fmt=n=>n.toLocaleString('en-US');
// One chart style for every page. series: [{name,color,values}]; a null value leaves a gap.
// status(i) returns '' for a finished period, or words such as 'incomplete'.
const NS='http://www.w3.org/2000/svg',plots=new Map();let tip,shown;
const watcher=new ResizeObserver(list=>list.forEach(e=>{const p=plots.get(e.target);if(p&&e.target.clientWidth&&e.target.clientWidth!==p.width)paint(e.target)}));
addEventListener('scroll',()=>{if(tip)tip.hidden=true},{passive:true});
addEventListener('pointerdown',e=>{if(shown&&!shown.svg.contains(e.target))shown.hide()});
function showTip(text,x,y){if(!tip)tip=document.getElementById('tip');if(!tip){tip=document.createElement('div');tip.id='tip';tip.setAttribute('role','status');document.body.append(tip)}tip.textContent=text;tip.hidden=false;const r=tip.getBoundingClientRect();tip.style.left=Math.max(8,Math.min(innerWidth-r.width-8,x+12))+'px';tip.style.top=Math.max(8,y-r.height-12)+'px'}
function niceStep(max,whole){const raw=max/4,p=10**Math.floor(Math.log10(raw));let s=[1,2,2.5,5,10].map(n=>n*p).find(n=>n>=raw*.9999&&(!whole||Number.isInteger(n)));return s||Math.ceil(raw)}
const axis=v=>v>=1e6?(v/1e6).toLocaleString('en-US',{maximumFractionDigits:1})+'M':v.toLocaleString('en-US',{maximumFractionDigits:2});
const hideTip=()=>{if(tip)tip.hidden=true},holdTip=(svg,hide)=>{shown={svg,hide}};
function plot(target,labels,series,{status=()=>'',unit='',where='All values are in the table on this page.'}={}){
 target.replaceChildren();plots.delete(target);watcher.unobserve(target);
 if(!labels.length||!series.some(s=>s.values.some(Number.isFinite))){target.textContent='No observations.';return}
 plots.set(target,{labels,series,status,unit,where,width:0});paint(target);watcher.observe(target);
}
function paint(target){
 const p=plots.get(target),W=target.clientWidth;if(!p||!W)return;p.width=W;
 const {labels,series,status,unit,where}=p,n=labels.length,all=series.flatMap(s=>s.values).filter(Number.isFinite),whole=all.every(Number.isInteger);
 const step=niceStep(Math.max(whole?4:.01,...all),whole),count=Math.max(1,Math.ceil(Math.max(...all)/step-1e-9)),top=step*Math.max(count,2);
 const ticks=[];for(let i=0;i<=Math.max(count,2);i++)ticks.push(i*step);
 const H=300,L=16+8*Math.max(...ticks.map(t=>axis(t).length)),R=18,T=14,B=36,x=i=>L+(W-L-R)*(n===1?.5:i/(n-1)),y=v=>T+(H-T-B)*(1-v/top);
 const svg=document.createElementNS(NS,'svg');svg.setAttribute('height',H);svg.setAttribute('width',W);svg.setAttribute('role','img');svg.setAttribute('tabindex','0');
 svg.setAttribute('aria-label','Line chart of '+series.map(s=>s.name).join(', ')+', '+labels[0]+' to '+labels[n-1]+'. '+where);
 const el=(tag,attrs,text)=>{const e=document.createElementNS(NS,tag);for(const k in attrs)e.setAttribute(k,attrs[k]);if(text!==undefined)e.textContent=text;svg.append(e);return e};
 for(const t of ticks){el('line',{x1:L,x2:W-R,y1:y(t),y2:y(t),stroke:'var(--line)'});el('text',{x:L-8,y:y(t)+4,'text-anchor':'end'},axis(t))}
 const size=8*Math.max(...labels.map(l=>l.length))+26,every=Math.max(1,Math.ceil(n/Math.max(1,Math.floor((W-L-R)/size))));
 labels.forEach((l,i)=>{if((n-1-i)%every)return;const half=4*l.length+4;el('text',{x:Math.max(half,Math.min(W-half,x(i))),y:H-10,'text-anchor':'middle'},l+(status(i)?'*':''))});
 const guide=el('line',{y1:T,y2:H-B,stroke:'var(--mut)',visibility:'hidden'}),dots=n<=70;
 for(const s of series){
  s.values.forEach((v,i)=>{const u=s.values[i-1];if(i&&Number.isFinite(v)&&Number.isFinite(u))el('line',{x1:x(i-1),x2:x(i),y1:y(u),y2:y(v),stroke:s.color,'stroke-width':2.5,'stroke-linecap':'round',...(status(i)||status(i-1)?{'stroke-dasharray':'5 5'}:{})})});
  s.values.forEach((v,i)=>{if(Number.isFinite(v)&&(dots||status(i)||i===n-1))el('circle',{cx:x(i),cy:y(v),r:status(i)?5:3.5,fill:status(i)?'var(--here)':s.color,stroke:s.color,'stroke-width':status(i)?2:0})});
 }
 let at=n-1;
 const show=(i,px,py)=>{at=i;shown={svg,hide:()=>hide()};guide.setAttribute('x1',x(i));guide.setAttribute('x2',x(i));guide.setAttribute('visibility','visible');showTip(labels[i]+(status(i)?' ('+status(i)+')':'')+'\n'+series.map(s=>(series.length>1?s.name+': ':'')+(Number.isFinite(s.values[i])?s.values[i].toLocaleString('en-US',{maximumFractionDigits:2})+unit:'no data')).join('\n'),px,py)};
 const hide=()=>{guide.setAttribute('visibility','hidden');if(tip)tip.hidden=true};
 const byKey=()=>{const r=svg.getBoundingClientRect();show(at,r.left+x(at),r.top+60)};
 const point=e=>show(n===1?0:Math.max(0,Math.min(n-1,Math.round((e.clientX-svg.getBoundingClientRect().left-L)/(W-L-R)*(n-1)))),e.clientX,e.clientY);
 svg.addEventListener('pointermove',point);svg.addEventListener('pointerdown',point);
 // A finger leaves the chart as soon as it lifts, so after a tap the numbers stay until the next tap elsewhere or a scroll.
 svg.addEventListener('pointerleave',e=>{if(e.pointerType!=='touch')hide()});
 svg.addEventListener('blur',hide);
 svg.addEventListener('focus',()=>{if(svg.matches(':focus-visible'))byKey()});
 svg.addEventListener('keydown',e=>{const d={ArrowLeft:-1,ArrowRight:1}[e.key];if(d){e.preventDefault();at=Math.max(0,Math.min(n-1,at+d));byKey()}});
 target.replaceChildren(svg);
 const words=labels.map((_,i)=>status(i)).filter(Boolean);
 if(words.length){const note=document.createElement('p');note.textContent='* '+(words.some(w=>w.includes('preliminary'))?'Preliminary or incomplete period':'Incomplete period')+' (open circle and dashed line).';target.append(note)}
}
function draw(target,rows,mode,partial,statusFor=k=>partial(k)?'incomplete':''){
 if(mode!=='bar'||!rows.length)return plot(target,rows.map(r=>r[0]),[{name:'Count',color:'var(--s1)',values:rows.map(r=>r[1])}],{status:i=>statusFor(rows[i][0])});
 plots.delete(target);watcher.unobserve(target);
 const max=Math.max(1,...rows.map(r=>r[1])),make=(tag,name,text='')=>{const e=document.createElement(tag);e.className=name;e.textContent=text;return e};
 target.replaceChildren(...rows.map(([k,v])=>{const row=make('div','source-bar'),track=make('div','source-bar-track'),fill=make('div','source-bar-fill'),words=statusFor(k);fill.style.width=100*v/max+'%';if(words)fill.style.opacity='.45';track.append(fill);row.append(make('span','',k+(words?' ('+words+')':'')),track,make('b','',fmt(v)));return row}));
}
// ---- Choices shared by the source pages ----
// A list to tick one or more from. Nothing ticked means everything, unless "need" is set.
function picker(id,{all='',max=0,need=false,chosen=[]},change){
 const box=document.getElementById(id),on=new Set(chosen),slots=[];let values=[];
 const summary=document.createElement('summary'),list=document.createElement('div');list.className='choices';box.replaceChildren(summary,list);
 const words=()=>on.size===0?all:on.size===1?[...on][0]:on.size+' chosen';
 function sync(){
  summary.textContent=words();summary.setAttribute('aria-label',(document.getElementById(id+'Label')?.textContent||'')+': '+words());
  for(const i of list.querySelectorAll('input')){i.checked=on.has(i.value);i.disabled=!i.checked&&max>0&&on.size>=max||i.checked&&need&&on.size===1}
  const b=list.querySelector('button');if(b)b.disabled=!on.size;
 }
 const api={
  has:v=>!on.size||on.has(v),get list(){return values.filter(v=>on.has(v))},get text(){return on.size?api.list.join('; '):all},
  // Line colors, for up to four choices. A choice keeps its color while it stays ticked.
  color(v){for(let i=0;i<4;i++)if(slots[i]&&!on.has(slots[i]))slots[i]=null;let i=slots.indexOf(v);if(i<0){i=[0,1,2,3].find(n=>!slots[n]);slots[i]=v}return 'var(--s'+(i+1)+')'},
  set(v){on.clear();for(const x of v)on.add(x);sync()},
  fill(v){
   values=v;for(const x of [...on])if(!v.includes(x))on.delete(x);
   list.replaceChildren(...v.map(x=>{const l=document.createElement('label'),i=document.createElement('input');i.type='checkbox';i.value=x;i.addEventListener('change',()=>{i.checked?on.add(x):on.delete(x);sync();change()});l.append(i,x);return l}));
   if(!need){const b=document.createElement('button');b.type='button';b.textContent=all;b.addEventListener('click',()=>{on.clear();sync();change()});list.prepend(b)}
   sync();
  }
 };
 return api;
}
// From and Through lists, with an optional list of quick ranges that sets both.
function range({from,to,history},change){
 const F=document.getElementById(from),T=document.getElementById(to),H=history&&document.getElementById(history);let keys=[];
 const preset=()=>{const n=Number(H?.value);T.value=keys.at(-1);F.value=n>0&&n<keys.length?keys.at(-n):keys[0]};
 H?.addEventListener('change',()=>{preset();change()});
 for(const s of [F,T])s.addEventListener('change',()=>{if(F.value>T.value)(s===F?T:F).value=s.value;if(H)H.value='custom';change()});
 return {get from(){return F.value},get to(){return T.value},fill(k){
  const old=[F.value,T.value];keys=k;for(const s of [F,T])s.replaceChildren(...[...k].reverse().map(x=>new Option(x,x)));
  if(H?.value==='custom'&&old.every(x=>k.includes(x)))[F.value,T.value]=old;else preset();
 }};
}
// The Lines choice, shown once two or more things are ticked in a list. by() gives the list to draw one line per choice for, or null for one line.
function lines(pickers,change){
 const S=document.getElementById('lines'),note=document.getElementById('linesNote');S.addEventListener('change',change);
 return ()=>{
  const many=Object.keys(pickers).filter(k=>pickers[k].list.length>1);
  S.parentElement.hidden=!many.length;note.hidden=true;for(const o of S.options)o.disabled=o.value!=='sum'&&!many.includes(o.value);
  if(!many.length)return null;
  if(S.value==='sum')return null;
  if(!many.includes(S.value))S.value=many[0];
  const p=pickers[S.value];if(p.list.length<=4)return p;
  note.textContent='Up to 4 choices can have their own line. You have '+p.list.length+', so they are added together.';note.hidden=false;return null;
 };
}
// Extra table headings, one for each separate line.
function columns(row,series){for(const x of row.querySelectorAll('.extra'))x.remove();for(const s of series){const th=document.createElement('th');th.className='extra';th.textContent=s.name;row.append(th)}}
const months=(a,b)=>{const out=[];for(let m=a.slice(0,7);m<=b.slice(0,7);m=add(monthEnd(m),1).slice(0,7))out.push(m);return out};
// The names and colors above a chart that has more than one line.
function key(target,series){target.replaceChildren(...(series.length<2?[]:series.map(s=>{const e=document.createElement('span');e.style.setProperty('--k',s.color);e.textContent=s.name;return e})))}
function download(name,rows){
 const quote=v=>{const s=String(v??'');return '"'+(typeof v==='string'&&/^[=+@-]/.test(s)?"'":'')+s.replaceAll('"','""')+'"'};
 const url=URL.createObjectURL(new Blob([rows.map(r=>r.map(quote).join(',')).join('\n')],{type:'text/csv;charset=utf-8'})),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
document.addEventListener('click',e=>{for(const d of document.querySelectorAll('.pick[open]'))if(!d.contains(e.target))d.open=false});
document.addEventListener('keydown',e=>{if(e.key==='Escape')for(const d of document.querySelectorAll('.pick[open]')){d.open=false;d.querySelector('summary').focus()}});
// The Data menu closes after a choice, a click elsewhere or the Escape key.
const menu=document.querySelector('.cyber-nav details');
if(menu){
 document.addEventListener('click',e=>{if(menu.open&&(!menu.contains(e.target)||e.target.closest('a')))menu.open=false});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&menu.open){menu.open=false;menu.querySelector('summary').focus()}});
}
return {lastDay,paused,updatedFrom,iso,today,add,monthEnd,priorMonth,completeMonth,cap,bounds,incomplete,preliminaryStart,preliminaryCutoff,change,summaryChange,updateLabel,updated,fmt,draw,plot,picker,range,lines,columns,months,key,download,showTip,hideTip,holdTip};
})();
