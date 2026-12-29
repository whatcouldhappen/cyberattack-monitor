// "Compare months at the same age" table on the Media Reports page.
// maryland-ages.json holds, for each monthly Maryland release, the US count it gave for its newest seven months.
(()=>{
const $=id=>document.getElementById(id);
// The publish job gives this script a new address (?v=...) each time. Use the same label for the data, so a browser never pairs a new script with old data.
const version=new URL(document.currentScript.src).search;
const make=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e};
const step=(m,n)=>{const i=+m.slice(0,4)*12+ +m.slice(5)-1+n;return Math.floor(i/12)+'-'+String(i%12+1).padStart(2,'0')};
const show=(d,o)=>new Date(d+'T12:00:00Z').toLocaleDateString('en-US',{timeZone:'UTC',...o});
const word=m=>show(m+'-15',{month:'long'});
const LAST=6,AGES=Array.from({length:LAST+1},(_,n)=>n),MARK=2,MAX=12;
const NS='http://www.w3.org/2000/svg';
let data;
function drawChart(d){if(!$('agesChart'))return; // an older saved copy of the page has no place for the chart
 data=d;paint();new ResizeObserver(()=>{if($('agesChart').clientWidth!==painted)paint()}).observe($('agesChart'))}
let painted=0;
function paint(){
 const box=$('agesChart'),W=box.clientWidth;if(!W)return;painted=W;
 const H=340,L=36,R=6,T=12,B=30,n=data.length,top=Math.ceil(Math.max(...data.flatMap(r=>[r.total,r.from||0]))/25)*25;
 const slot=(W-L-R)/n,wide=Math.min(64,slot*.68),x=i=>L+slot*(i+.5),y=v=>T+(H-T-B)*(1-v/top);
 const svg=document.createElementNS(NS,'svg'),el=(tag,a,text,to=svg)=>{const e=document.createElementNS(NS,tag);for(const k in a)e.setAttribute(k,a[k]);if(text!==undefined)e.textContent=text;to.append(e);return e};
 for(const [k,v] of Object.entries({width:W,height:H,role:'img',tabindex:'0','aria-label':'Bar chart of US attacks by month, '+data[0].long+' to '+data[n-1].long+', with counts so far, estimated additions and two lines. The table below has the numbers. Use the left and right arrow keys to move between months.'}))svg.setAttribute(k,v);
 const hatch=el('pattern',{id:'agesHatch',width:7,height:7,patternUnits:'userSpaceOnUse',patternTransform:'rotate(45)'},undefined,el('defs',{}));
 el('rect',{width:7,height:7,fill:'#fff'},undefined,hatch);el('rect',{width:2.5,height:7,fill:'var(--bar)'},undefined,hatch);
 for(let t=0;t<=top;t+=25){el('line',{x1:L,x2:W-R,y1:y(t),y2:y(t),stroke:'var(--line)'});el('text',{x:L-7,y:y(t)+4,'text-anchor':'end'},String(t))}
 const glow=el('rect',{y:T,width:slot,height:H-T-B,fill:'var(--ink)',opacity:.07,visibility:'hidden'});
 data.forEach((r,i)=>{
  if(r.total>r.real)el('rect',{x:x(i)-wide/2+.5,y:y(r.total),width:wide-1,height:y(r.real)-y(r.total),fill:'url(#agesHatch)',stroke:'var(--bar)'});
  el('rect',{x:x(i)-wide/2,y:y(r.real),width:wide,height:y(0)-y(r.real),fill:'var(--bar)'});
  el('text',{x:x(i),y:H-9,'text-anchor':'middle'},r.name)});
 for(const [key,color] of [['from','var(--ink)'],['first','var(--s2)']]){
  // White edges keep the lines readable on the bars. The line is dashed across a month with no first count.
  const at=data.map((r,i)=>i).filter(i=>data[i][key]!==undefined);
  for(const [stroke,w] of [['#fff',6],[color,2.5]])at.slice(1).forEach((i,k)=>{const u=at[k];el('line',{x1:x(u),y1:y(data[u][key]),x2:x(i),y2:y(data[i][key]),stroke,'stroke-width':w,...(i-u>1&&w<6?{'stroke-dasharray':'7 6'}:{'stroke-linecap':'round'})})});
  data.forEach((r,i)=>{if(r[key]!==undefined)el('circle',{cx:x(i),cy:y(r[key]),r:4.5,fill:color,stroke:'#fff','stroke-width':2})});
 }
 let at=n-1;
 const tell=(i,px,py)=>{at=i;const r=data[i];Monitor.holdTip(svg,hide);glow.setAttribute('x',x(i)-slot/2);glow.setAttribute('visibility','visible');
  Monitor.showTip([r.long,'Counted so far: '+r.real+(r.age===LAST?' (at six months)':''),...(r.total>r.real||r.age<LAST?['Estimated still to come: '+(r.total-r.real),'Six-month total: about '+r.total]:[]),'First count: '+(r.first??'no file'),'Total from first count: '+(r.from===undefined?'no file':'about '+r.from)].join('\n'),px,py)};
 const hide=()=>{glow.setAttribute('visibility','hidden');Monitor.hideTip()};
 const point=e=>tell(Math.max(0,Math.min(n-1,Math.floor((e.clientX-svg.getBoundingClientRect().left-L)/slot))),e.clientX,e.clientY);
 const byKey=()=>{const r=svg.getBoundingClientRect();tell(at,r.left+x(at),r.top+90)};
 svg.addEventListener('pointermove',point);svg.addEventListener('pointerdown',point);
 svg.addEventListener('pointerleave',e=>{if(e.pointerType!=='touch')hide()});svg.addEventListener('blur',hide);
 svg.addEventListener('focus',()=>{if(svg.matches(':focus-visible'))byKey()});
 svg.addEventListener('keydown',e=>{const d={ArrowLeft:-1,ArrowRight:1}[e.key];if(d){e.preventDefault();at=Math.max(0,Math.min(n-1,at+d));byKey()}});
 box.replaceChildren(svg);
}
(async()=>{
 try{
  const r=await fetch('maryland-ages.json'+version);if(!r.ok)throw Error('HTTP '+r.status);
  const d=await r.json(),through=Object.keys(d.releases||{}).sort(),newest=through.at(-1);
  if(through.length<4||!/^\d{4}-\d{2}-\d{2}$/.test(d.nextRelease)||!Object.values(d.releases).every(c=>Object.values(c).every(n=>Number.isSafeInteger(n)&&n>=0)))throw Error('unexpected format');
  // A month's count after n months is in the release that runs n months past it.
  const count=(m,n)=>d.releases[step(m,n)]?.[m];
  const months=[];for(let m=through[0];m<=newest;m=step(m,1))months.push(m);
  const rows=months.slice(-MAX);
  const top=make('tr'),second=make('tr'),head=(t,span,cls)=>{const th=make('th',t,cls);th.scope=span>1?'colgroup':'col';if(span>1)th.colSpan=span;else if(span===0)th.rowSpan=2;return th};
  top.append(head('Month',0),head('First count',0),head('Months later',LAST,'over'));
  second.append(...AGES.slice(1).map(n=>head(String(n),1,n===MARK?'mark':'')));
  $('agesTable').tHead.replaceChildren(top,second);
  // Average increase from one age to the next, over the months in the table that have both counts.
  const growth=AGES.map(n=>{const f=n?rows.filter(m=>count(m,n-1)&&count(m,n)!==undefined).map(m=>count(m,n)/count(m,n-1)):[];return {f,avg:f.reduce((a,v)=>a+v,0)/f.length}});
  if(growth.slice(1).some(g=>!g.f.length))throw Error('too few months for an average');
  // An estimate grows the latest real count by those averages, one month at a time.
  const estimate=(m,n)=>(count(m,n-1)??estimate(m,n-1))*growth[n].avg;
  const pending=(m,n)=>step(m,n)>newest;
  // The chart: every month at LAST months old. Solid = counted by then, shaded = estimated still to come.
  drawChart(rows.map(m=>{
   let age=LAST;while(age>0&&count(m,age)===undefined)age--;
   const real=count(m,age),total=pending(m,LAST)?estimate(m,LAST):real,first=count(m,0);
   return {name:show(m+'-15',{month:'short'}),long:show(m+'-15',{month:'long',year:'numeric'}),real,age,total:Math.round(total),first,from:first===undefined?undefined:Math.round(growth.slice(1).reduce((v,g)=>v*g.avg,first))};
  }));
  const lost=rows.filter(m=>count(m,0)===undefined).map(word);
  if($('agesGap'))$('agesGap').textContent=lost.length?'The dashed lines skip '+lost.join(' and ')+'. We could not open Maryland’s '+lost.join(' or ')+' file, so there is no first count for '+(lost.length>1?'those months':'that month')+'. The bar comes from later files.':'';
  const max=Math.max(...rows.map(m=>count(m,MARK)??(pending(m,MARK)?estimate(m,MARK):0)));
  $('agesTable').tBodies[0].replaceChildren(...rows.map(m=>{
   const tr=make('tr'),th=make('th',show(m+'-15',{month:'short',year:'numeric'}));th.scope='row';tr.append(th);
   AGES.forEach(n=>{
    const real=count(m,n),est=real===undefined&&pending(m,n),td=make('td',undefined,(n===MARK?'mark ':'')+(est?'est':''));
    if(real===undefined&&!est){td.textContent='No file';td.classList.add('gap');return tr.append(td)}
    const v=est?estimate(m,n):real;td.append(make('b',String(Math.round(v))));if(est)td.append(' ',make('small','est.'));
    if(n===MARK){const bar=make('i');bar.style.width=100*v/max+'%';bar.setAttribute('aria-hidden','true');td.append(bar)}
    tr.append(td)});
   return tr}));
  const foot=(title,cell)=>{const tr=make('tr'),th=make('th',title);th.scope='row';tr.append(th,...AGES.map(n=>make('td',n?cell(growth[n]):'',n===MARK?'mark':'')));return tr};
  ($('agesTable').tFoot||$('agesTable').createTFoot()).replaceChildren(foot('Average increase',g=>'+'+Math.round(100*(g.avg-1))+'%'),foot('Months averaged',g=>String(g.f.length)));
  const and=a=>a.length<2?a.join(''):a.slice(0,-1).join(', ')+' and '+a.at(-1);
  const done=rows.filter(m=>count(m,MARK)!==undefined).slice(-2),wait=rows.filter(m=>pending(m,MARK));
  $('agesLead').textContent='Two months later, '+and(done.map(m=>word(m)+' stood at '+count(m,MARK)))+'. The estimates are about '+and(wait.map(m=>Math.round(estimate(m,MARK))+' for '+word(m)))+'.';
  const gap=rows.some(m=>AGES.some(n=>!pending(m,n)&&count(m,n)===undefined)),pct=v=>Math.round(100*(v-1))+'%',first=growth[1].f;
  $('agesNotes').replaceChildren(
   make('li','Plain numbers are real: the US total for that month in one of Maryland’s monthly updates. “First count” is from the update where the month first appeared, and “2” under “Months later” means two updates after that.'),
   make('li','Numbers marked “est.” are our estimates, not Maryland’s. Each one takes the month’s latest real number and adds the average increase shown at the bottom of the table, one month at a time. Real numbers replace them as Maryland’s updates come out. The next is listed for '+show(d.nextRelease,{month:'long',day:'numeric'})+'.'),
   make('li','Treat the estimates as rough. They rest on only a few past months, and those varied: the increase in the first month alone ran from '+pct(Math.min(...first))+' to '+pct(Math.max(...first))+'.'),
   ...(d.note?[make('li',d.note)]:[]),
   ...(gap?[make('li','“No file” means we could not open Maryland’s file from that update. It does not mean zero.')]:[]),
   make('li','Bars stop at six months so every month is measured the same way. Months keep growing after that, so these are not final totals. The filters at the top of the page do not change the chart or the table.'));
  $('agesState').hidden=true;$('agesBox').hidden=false;if(data)paint();
 }catch(err){console.error(err);$('agesState').textContent='This table could not be loaded.'}
})();
})();
