// Builds site/preview: one copy of the site for each open pull request, plus a page that lists them.
// Runs in the publish job after the live files are ready. Nothing it writes is committed.
// Needs PULLS (JSON list of open pull requests) and a checkout with full history.
import {execFileSync} from 'node:child_process';
import {cpSync,mkdirSync,mkdtempSync,readdirSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const git=(...args)=>execFileSync('git',args,{encoding:'utf8'});
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const out='site/preview';
const live=git('rev-parse','HEAD').trim();

// Only branches in this repository. A stranger's pull request from a copy of it must never appear on our address.
const pulls=JSON.parse(process.env.PULLS)
  .filter(p=>p.head.repo?.full_name===process.env.GITHUB_REPOSITORY&&p.base.ref==='main')
  .sort((a,b)=>b.number-a.number);

function build(pull){
  const dir=mkdtempSync(join(tmpdir(),'preview-'));
  git('worktree','add','--detach','--force',dir,pull.head.sha);
  try{
    // Add the change to today's live site, so the preview shows what publishing would really give.
    let merged=true;
    try{git('-C',dir,'-c','user.name=preview','-c','user.email=preview@localhost','merge','--no-edit',live)}
    catch{merged=false;git('-C',dir,'merge','--abort')}
    const target=join(out,String(pull.number));
    cpSync(join(dir,'site'),target,{recursive:true});
    rmSync(join(target,'preview'),{recursive:true,force:true});
    for(const page of readdirSync(target).filter(f=>f.endsWith('.html'))){
      const strip='<div role="note" style="background:#ffd54a;color:#1a1a1a;padding:10px 16px;font:15px/1.4 system-ui,sans-serif;text-align:center"><b>PREVIEW: not published yet.</b> Change '+pull.number+': '+esc(pull.title)+(merged?'':' (clashes with a newer change and needs fixing before it can be published)')+' · <a style="color:#1a1a1a" href="../../'+page+'">See the live page</a> · <a style="color:#1a1a1a" href="../">All previews</a></div>';
      const file=join(target,page);
      writeFileSync(file,readFileSync(file,'utf8').replace(/<body[^>]*>/,tag=>tag+'\n'+strip));
    }
  }finally{git('worktree','remove','--force',dir)}
}

rmSync(out,{recursive:true,force:true});
mkdirSync(out,{recursive:true});
const items=[];
for(const pull of pulls){
  try{build(pull);items.push('<li><a href="'+pull.number+'/">'+esc(pull.title)+'</a><br><small>Change '+pull.number+'</small></li>')}
  catch(e){
    console.error('::warning::Preview of change '+pull.number+' failed: '+e.message);
    rmSync(join(out,String(pull.number)),{recursive:true,force:true});
    items.push('<li>'+esc(pull.title)+'<br><small>Change '+pull.number+': the preview could not be built</small></li>');
  }
}
writeFileSync(join(out,'index.html'),`<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="robots" content="noindex, nofollow">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Changes waiting for approval</title>
<link rel="stylesheet" href="../theme.css"><link rel="stylesheet" href="../home.css">
</head>
<body>
<header class="bar"><div class="in"><a class="brand" href="../">US Cyberattack<br>Monitor</a></div></header>
<main><section class="hello"><div class="in"><h1>Changes waiting for approval</h1>
${items.length?'<p>Open a change to see the whole site with it included. None of these are on the live site yet.</p>\n<ul>'+items.join('\n')+'</ul>':'<p>Nothing is waiting. The live site has every change.</p>'}
<p><a href="../">Go to the live site</a></p>
</div></section></main>
</body>
</html>
`);
console.log('Previews: '+(pulls.map(p=>p.number).join(', ')||'none'));
