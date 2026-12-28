// "Actual counts, worldwide" chart on the Global Attack Traffic by Industry page. Reads radar-totals.json, which is copied by hand from Cloudflare's reports.
(async()=>{
const $=id=>document.getElementById(id),NS='http://www.w3.org/2000/svg',NAMES=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const month=p=>+p.start.slice(5),year=p=>p.start.slice(0,4),span=p=>NAMES[month(p)-1]+'–'+NAMES[month(p)+p.months-2];
// A period longer than a quarter is drawn as wide as it is long, at its average per quarter, so the columns stay comparable.
const quarterly=p=>p.millions/(p.months/3),ours=p=>p.worked_out||p.months>3,words=n=>n.toFixed(1)+' million';
let periods,width=0;
function paint(){
 const box=$('totalsChart'),W=box.clientWidth;if(!W||W===width)return;width=W;
 const H=280,L=4,T=26,B=46,slots=periods.reduce((n,p)=>n+p.months/3,0),slot=(W-2*L)/slots,top=Math.max(...periods.map(quarterly)),y=v=>T+(H-T-B)*(1-v/top),gap=Math.min(14,slot*.12);
 const svg=document.createElementNS(NS,'svg');for(const [k,v] of Object.entries({width:W,height:H,role:'img','aria-label':'Column chart of network attacks blocked worldwide per three months. All values are in the table below.'}))svg.setAttribute(k,v);
 const el=(tag,attrs,text)=>{const e=document.createElementNS(NS,tag);for(const k in attrs)e.setAttribute(k,attrs[k]);if(text!==undefined)e.textContent=text;svg.append(e);return e};
 let at=0;
 for(const p of periods){
  const n=p.months/3,x=L+at*slot+gap,w=n*slot-2*gap,mid=x+w/2,v=quarterly(p),h=H-B-y(v),r=Math.min(4,h);
  const bar=el('path',{d:`M${x} ${H-B}v${r-h}q0 ${-r} ${r} ${-r}h${w-2*r}q${r} 0 ${r} ${r}v${h-r}z`,fill:'var(--s1)'}),tip=document.createElementNS(NS,'title');
  tip.textContent=span(p)+' '+year(p)+': '+words(p.millions)+(n>1?' in '+p.months+' months':'')+(p.worked_out?' (worked out)':'');bar.append(tip);
  el('text',{x:mid,y:y(v)-8,'text-anchor':'middle',style:'fill:var(--ink);font-weight:600;font-size:14px'},v.toFixed(1)+'M'+(ours(p)?'*':''));
  // Month names do not fit under narrow columns on a phone.
  const q=Math.ceil(month(p)/3);el('text',{x:mid,y:H-B+18,'text-anchor':'middle'},slot<62?'Q'+q+(n>1?'–Q'+(q+n-1):''):span(p));
  el('text',{x:mid,y:H-B+35,'text-anchor':'middle'},year(p));
  at+=n;
 }
 el('line',{x1:0,x2:W,y1:H-B,y2:H-B,stroke:'var(--mut)'});
 box.replaceChildren(svg);
}
try{
 const r=await fetch('radar-totals.json',{signal:AbortSignal.timeout(15000)});if(!r.ok)throw Error('HTTP '+r.status);
 periods=(await r.json()).periods;
 if(!Array.isArray(periods)||!periods.length||!periods.every(p=>/^\d{4}-\d{2}$/.test(p.start)&&p.months%3===0&&p.months>0&&p.millions>0&&/^https:\/\/blog\.cloudflare\.com\//.test(p.url)))throw Error('unexpected format');
 $('totalsRows').replaceChildren(...periods.map(p=>{
  const tr=document.createElement('tr'),name=document.createElement('td'),count=document.createElement('td'),a=document.createElement('a');
  a.href=p.url;a.target='_blank';a.rel='noopener';a.textContent=span(p)+' '+year(p);name.append(a,p.months>3?' ('+p.months+' months)':'');count.textContent=words(p.millions)+(p.worked_out?'*':'');tr.append(name,count);return tr;
 }).reverse());
 new ResizeObserver(paint).observe($('totalsChart'));
}catch(e){console.error(e);$('totalsChart').textContent='The chart could not be loaded.'}
})();
