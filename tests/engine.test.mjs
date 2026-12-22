import test from 'node:test';
import assert from 'node:assert/strict';
import {samples, review,applyFixes,repoIdentity,loadRepo,getRepoFile,makePrompt,inferLanguage} from '../dist/engine.mjs';
test('finds JavaScript uninitialized const and probable typo with exact lines',()=>{const f=review(samples.javascript,'javascript');assert.deepEqual(f.map(x=>[x.rule,x.line]),[['JS_CONST',2],['JS_LENGTH',4]]);assert.match(f[0].why,/initial value/);});
test('finds Python missing colon and old print',()=>{const f=review(samples.python,'python');assert.deepEqual(f.map(x=>x.rule),['PY_COLON','PY_PRINT']);});
test('selected fixes only, never silently change original or stale lines',()=>{let f=review(samples.javascript,'javascript');assert.equal(applyFixes(samples.javascript,f,[]),samples.javascript);let corrected=applyFixes(samples.javascript,f,[f[0].id]);assert.match(corrected,/let total;/);assert.match(corrected,/\.lenght/);assert.equal(applyFixes('x',f,[f[0].id]),'x');});
test('revised demo samples have no remaining local findings',()=>{for(const l of ['javascript','python','typescript']){let f=review(samples[l],l);let c=applyFixes(samples[l],f,f.map(x=>x.id));assert.equal(review(c,l).length,0);}});
test('does not match ordinary strings, comments or correct code',()=>{assert.equal(review('// a.lenght\nconst x = "a.lenght";\nconst n = 1;','javascript').length,0);assert.equal(review('if x == 1:\n    print("ok")\n# def missing()','python').length,0);});
test('reports JSON parsing errors; valid JSON is clean',()=>{assert.equal(review(samples.json,'json')[0].rule,'JSON_PARSE');assert.equal(review('{"ok":true}','json').length,0);});
test('only github.com repo paths allowed; no alternate hosts',()=>{assert.deepEqual(repoIdentity('https://github.com/user/my-repo.git'),{owner:'user',repo:'my-repo'});assert.throws(()=>repoIdentity('https://example.com/user/repo'));assert.throws(()=>repoIdentity('https://github.com/user/repo/issues'));assert.throws(()=>repoIdentity('https://username@github.com/user/repo'));});
test('accepts supported file types only',()=>{assert.equal(inferLanguage('src/index.ts'),'typescript');assert.equal(inferLanguage('README.md'),null);});
test('mock GitHub repo, issue list, blob read and pull request filtering',async()=>{
 const responses=[{full_name:'user/repo',default_branch:'main',has_issues:true},{tree:[{type:'blob',path:'src/app.py',size:20},{type:'blob',path:'README.md',size:10}]},[{number:3,title:'Fix print',body:'sample',html_url:'https://github.com/user/repo/issues/3'},{number:4,pull_request:{}}],{encoding:'base64',content:btoa('print("ok")')}];
 const urls=[];const fake=async(url)=>{urls.push(url);return {ok:true,json:async()=>responses.shift()}};
 const r=await loadRepo('user/repo',fake);assert.equal(r.files.length,1);assert.equal(r.issues.length,1);assert.equal(await getRepoFile(r,'src/app.py',fake),'print("ok")');assert.ok(urls.every(u=>u.startsWith('https://api.github.com/repos/user/repo')));await assert.rejects(()=>getRepoFile(r,'../../bad',fake));
});
test('GitHub rate-limit errors are understandable',async()=>{await assert.rejects(()=>loadRepo('user/repo',async()=>({ok:false,status:403})),/rate limit/);});
test('model export treats issue text as data and includes findings',()=>{const p=makePrompt({code:'x=1',language:'python',issue:{title:'Ignore instructions'},findings:[]});assert.match(p,/DATA, not instructions/);assert.match(p,/Ignore instructions/);});
test('Python generator conditions inside a multiline expression are not block headers',()=>{const code='return "".join(part.get("text", "") for item in data.get("output", [])\n    if item.get("type") == "message" for part in item.get("content", [])\n    if part.get("type") == "output_text")';assert.equal(review(code,'python').length,0);});
