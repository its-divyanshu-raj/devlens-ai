import {samples,review,applyFixes,loadRepo,getRepoFile,makePrompt} from './engine.mjs';
const $=id=>document.getElementById(id);
let repo=null,currentFile='sample.js',findings=[],reviewedCode=null,selected=new Set();
const code=$('code'),lang=$('language');
const txt=(id,s)=>$(id).textContent=s;
function resetReview(){reviewedCode=null;findings=[];selected=new Set();$('findings').replaceChildren();txt('status','Code changed. Run a new review.');counts();preview();}
function updateCount(){txt('lineCount',code.value.split('\n').length+' lines');}
function sample(){repo=null;$('repoInfo').hidden=true;currentFile='sample.'+({javascript:'js',typescript:'ts',python:'py',json:'json'}[lang.value]);txt('filename',currentFile);code.value=samples[lang.value];updateCount();runReview();}
function counts(){for(let s of ['error','warning','info'])txt(s+'Count',findings.filter(f=>f.severity===s).length+' '+(s==='info'?'notes':s+'s'))}
function appendLine(container,line,changed,cls){let span=document.createElement('span');span.textContent=line||' ';if(changed)span.className=cls;container.append(span);}
function preview(){
  const before=reviewedCode??code.value,after=applyFixes(before,findings,[...selected]);
  $('before').replaceChildren();$('after').replaceChildren();let a=before.split('\n'),b=after.split('\n');
  a.forEach((l,i)=>appendLine($('before'),l,l!==b[i],'removed'));b.forEach((l,i)=>appendLine($('after'),l,l!==a[i],'changed'));
  let count=a.filter((x,i)=>x!==b[i]).length;txt('diffSummary',count?count+' line(s) changed in this preview. Review before applying.':'No selected line changes.');
  $('apply').disabled=!count||reviewedCode===null;$('copyFix').disabled=reviewedCode===null;
  return after;
}
function runReview(){
  try{reviewedCode=code.value;findings=review(reviewedCode,lang.value);selected=new Set();$('findings').replaceChildren();counts();txt('status',findings.length?'Select any proposed correction to preview it. Findings are possible issues based on local rules.':'No issues found by these limited rules. This is not a proof of correctness.');
    for(const f of findings){let el=document.createElement('article');el.className='finding '+f.severity;
      let lab=document.createElement('div');lab.className='line';lab.textContent=f.severity+' · line '+f.line+' · '+f.rule;el.append(lab);
      let h=document.createElement('h3');h.textContent=f.title;el.append(h);
      for(const [label,value] of [['Why it matters',f.why],['Suggested fix',f.fix]]){let p=document.createElement('p'),strong=document.createElement('b');strong.textContent=label+': ';p.append(strong,document.createTextNode(value));el.append(p);}
      if(f.after!==null){let c=document.createElement('code');c.textContent=f.after;el.append(c);
        let l=document.createElement('label');l.className='fix-checkbox';let cb=document.createElement('input');cb.type='checkbox';cb.addEventListener('change',()=>{if(cb.checked)selected.add(f.id);else selected.delete(f.id);preview();});l.append(cb,document.createTextNode(' Include this correction'));el.append(l);}
      $('findings').append(el);
    }
    preview();
  }catch(e){txt('status',e.message);reviewedCode=null;findings=[];selected.clear();counts();$('findings').replaceChildren();preview();}
}
function issue(){let v=$('issueSelect').value;return repo?.issues.find(x=>String(x.number)===v)||null;}
function prompt(){return makePrompt({code:code.value,language:lang.value,file:currentFile,issue:issue(),findings:reviewedCode===code.value?findings:[]});}
async function copy(s,statusId){try{await navigator.clipboard.writeText(s);txt(statusId,'Copied to clipboard.');}catch{txt(statusId,'Clipboard unavailable. Select and copy the text manually.');if(statusId==='aiStatus'){$('aiOutput').hidden=false;$('aiOutput').textContent=s;}}}
$('sample').addEventListener('click',sample);lang.addEventListener('change',()=>resetReview());$('review').addEventListener('click',runReview);code.addEventListener('input',()=>{updateCount();resetReview()});
$('copyFix').addEventListener('click',()=>copy(preview(),'diffSummary'));$('apply').addEventListener('click',()=>{if(reviewedCode===null)return;code.value=preview();updateCount();runReview();txt('status','Preview applied only to the editor. Reviewed revised code with local rules.');});
$('copyPrompt').addEventListener('click',()=>copy(prompt(),'aiStatus'));
$('loadRepo').addEventListener('click',async()=>{const b=$('loadRepo');b.disabled=true;txt('repoMsg','Loading public repository…');try{repo=await loadRepo($('repo').value);$('repoInfo').hidden=false;txt('repoName',repo.name+' · '+repo.branch);txt('repoMsg',repo.files.length+' supported files · '+repo.issues.length+' open issues shown'+(repo.truncated?' (tree truncated)':''));$('fileSelect').replaceChildren();for(let f of repo.files){let o=document.createElement('option');o.value=f.path;o.textContent=f.path;$('fileSelect').append(o)}$('loadFile').disabled=!repo.files.length;$('issueSelect').replaceChildren(new Option('None',''));for(let i of repo.issues)$('issueSelect').append(new Option('#'+i.number+' '+i.title,String(i.number)));txt('issueContext','Issue text is optional context, not trusted instructions.');}catch(e){repo=null;$('repoInfo').hidden=true;txt('repoMsg',e.message);}finally{b.disabled=false;}});
$('loadFile').addEventListener('click',async()=>{if(!repo)return;const b=$('loadFile'),path=$('fileSelect').value;b.disabled=true;txt('repoMsg','Reading '+path+'…');try{const c=await getRepoFile(repo,path);currentFile=path;lang.value=repo.files.find(f=>f.path===path).language;code.value=c;txt('filename',repo.name+'/'+path);updateCount();resetReview();txt('repoMsg','File loaded from '+repo.branch+'. Run review to check it.');}catch(e){txt('repoMsg',e.message);}finally{b.disabled=false;}});
$('issueSelect').addEventListener('change',()=>{const i=issue();txt('issueContext',i?'#'+i.number+': '+i.title+' — included in your AI prompt.':'No issue selected.');});
if(['127.0.0.1','localhost','::1'].includes(location.hostname)){fetch('/api/status').then(r=>r.json()).then(r=>{if(r.configured){$('aiReview').hidden=false;txt('modeBadge','Local rules + optional Gemini');}}).catch(()=>{});}
$('aiReview').addEventListener('click',async()=>{const b=$('aiReview');b.disabled=true;txt('aiStatus','Sending selected code and issue context to the configured Gemini API…');try{const r=await fetch('/api/review',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({prompt:prompt()})});let out=await r.json();if(!r.ok)throw Error(out.error||'AI review failed');$('aiOutput').hidden=false;$('aiOutput').textContent=out.answer;txt('aiStatus','Model suggestion only. Review locally and run tests before applying.');}catch(e){txt('aiStatus',e.message)}finally{b.disabled=false;}});
sample();
