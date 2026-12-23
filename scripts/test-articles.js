'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {execFileSync}=require('node:child_process');
const A=require('../tools/factory/articles');
const crew=require('../tools/factory/crew.json');
const sentence='Review the declaration of this page before applying its policy.';
function fixture(t,count=1) {
  const temp=fs.mkdtempSync(path.join(os.tmpdir(),'aldc-evidence-'));
  t.after(()=>fs.rmSync(temp,{recursive:true,force:true,maxRetries:5}));
  const project=path.join(temp,'app'),root=path.join(temp,'provider');
  const dir=path.join(project,'.github/plans/demo');
  fs.mkdirSync(dir,{recursive:true});
  const git=(...args)=>execFileSync('git',args,{cwd:project,windowsHide:true,stdio:'pipe'});
  git('init','-q','-b','main');
  const files=['Card.Page.al'];
  fs.writeFileSync(path.join(project,files[0]),'page 50913 Card\n{\n    PageType = Card;\n}\n');
  git('add',files[0]);git('-c','user.name=Reviewer','-c','user.email=test@example.com','commit','-qm','seed');
  const selection=Array.from({length:count},(_,i)=>'microsoft/knowledge/'+(i%2?'privacy':'ui')+'/rule-'+i+'.md');
  for(const [i,name] of selection.entries()){
    const file=path.join(root,name);
    fs.mkdirSync(path.dirname(file),{recursive:true});
    fs.writeFileSync(file,'---\ndomain: ui\n---\n# Do not accept the title as a quote\n'+sentence+'\nEnd of body '+i+'\n');
  }
  return {project,dir,files,req:'demo',bcq:{root,version:'1.0.0'},note:()=>{},selection};
}
function response(prompt) {
  return [...prompt.matchAll(/^BEGIN (A\d+) /gm)].map(([,id])=>({id,ref:'E1',status:'applied',
    quote:sentence,reason:'The Card page declaration matches the supplied example.'}));
}
test('batch delivery includes complete articles in isolated roles, binds the decisions and retries only a failed group',async t=>{
  const x=fixture(t,11),calls=[];
  const result=await A.run({...x,ask:async(role,call)=>{
    assert.equal(role,'article-review');
    calls.push(call);
    const articles=response(call.prompt);
    for(const a of articles)assert.ok(call.prompt.includes('End of body '+(Number(a.id.slice(1))-1)+'\n'));
    if(call.detail.batch===1 && call.attempt===1) articles[0].quote='Text this article never contained';
    return {ok:true,text:JSON.stringify({articles})};
  }});
  assert.equal(calls.length,3);
  assert.ok(calls.every(c=>c.detail.domains.length===1));
  assert.deepEqual(result.receipt.batches.map(b=>b.ids.length),[6,5]);
  assert.deepEqual(result.receipt.batches.map(b=>b.attempts.length),[2,1]);
  assert.ok(result.receipt.batches[0].attempts[0].error.includes('copy an exact'));
  assert.equal(result.receipt.articles.length,11);
  assert.ok(result.receipt.articles.every(a=>a.sha256.length===64 && a.evidence==='Card.Page.al:1 page 50913 Card'));
  assert.ok(!fs.readFileSync(result.file,'utf8').includes('End of body'));
  const r={review:{bcquality:{articles:[{path:x.selection[0],status:'invented'}]}}};
  A.attach(r,result);
  assert.deepEqual(r.review.bcquality.articles,result.receipt.articles);
  assert.equal(r.review.bcquality.selectionEvidence.sha256,result.hash);
  A.assertCurrent(x.project,result,x.bcq.root);
  A.checkBinding(x.project,x.dir,x.req,r.review,result.receipt);
  assert.throws(()=>A.checkBinding(x.project,x.dir,x.req,{},result.receipt),/missing or altered/);
  const tampered=structuredClone(r.review);
  tampered.bcquality.articles[0].reason='Edited by hand';
  assert.throws(()=>A.checkBinding(x.project,x.dir,x.req,tampered,result.receipt),/dispositions differ/);
  fs.appendFileSync(result.file,' ');
  assert.throws(()=>A.assertCurrent(x.project,result,x.bcq.root),/report changed/);
});
test('large evidence groups repeated paths without losing line anchors or changing small receipts',t=>{
  const x=fixture(t,2),items=A.collect(x.bcq.root,x.selection);
  const refs=Array.from({length:108},(_,i)=>({
    id:'E'+(i+1),file:'src/Pages/Incident'+Math.floor(i/36)+'.Page.al',
    line:i+1,snippet:'Incident.SetRange(Status, '+i+');'
  }));
  const first=refs[0];
  assert.ok(A.prompt(items,[first]).includes('E1 '+first.file+':1 '+first.snippet+'\n'));
  const message=A.prompt(items,refs);
  const lines=message.split('AL evidence:\n')[1].split('\nFull articles:')[0].split('\n');
  let file;
  const decoded=[];
  for(const line of lines){
    if(line.startsWith('FILE ')){file=line.slice(5);continue;}
    const [,id,num,snippet]=/^(E\d+) (\d+) (.+)$/.exec(line);
    decoded.push({id,file,line:Number(num),snippet});
  }
  assert.deepEqual(decoded,refs);
  for(const item of items)assert.ok(message.includes('\n'+item.text+'\nEND '+item.id));
  assert.throws(()=>A.prompt(items,[{...first,snippet:'x'.repeat(5701)}]),/evidence exceeds/);
});
test('refuse title, path substitution, unread claims, invalid findings, missing rows, wrong AL IDs and generic excuses',t=>{
  const x=fixture(t,2),items=A.collect(x.bcq.root,x.selection);
  const refs=[{id:'E1',file:'Card.Page.al',line:1,snippet:'page 50913 Card'}];
  const rows=response(A.prompt(items,refs));
  assert.equal(A.check(items,refs,rows).length,2);
  assert.throws(()=>A.check(items,refs,[{...rows[0],quote:'Do not accept the title as a quote'},rows[1]]),/forbidden heading/);
  assert.throws(()=>A.check(items,refs,[{...rows[0],quote:'x'.repeat(203)},rows[1]]),/length was 203/);
  for (const bad of [{quote:'invented content of the same length'},
    {reason:'not opened, guessed from the name of the article'},{reason:'out of scope, this does not concern the change'},
    {id:'A2'},{ref:'E99'},{status:'skipped'},{reason:''},{finding:{severity:'pass'}}])
    assert.throws(()=>A.check(items,refs,[{...rows[0],...bad},rows[1]]),/Article review/);
  assert.throws(()=>A.check(items,refs,[rows[0]]),/expected/);
  assert.throws(()=>A.collect(x.bcq.root,[x.selection[0],x.selection[0]]),/duplicate/);
  assert.throws(()=>A.collect(x.bcq.root,['microsoft/knowledge/ui/../../../file.md']),/invalid/);
  assert.throws(()=>A.collect(x.bcq.root,['microsoft/knowledge/ui/absent.md']),/missing/);
  assert.throws(()=>A.batches([{...items[0],text:'x'.repeat(50000)}]),/truncation/);
});
test('a second failed response is recorded as incomplete and cannot be verified',async t=>{
  const x=fixture(t);
  let attempts=0;
  await assert.rejects(A.run({...x,ask:async()=>{attempts++;return {ok:true,text:'{"articles":[]}'}}}),/expected/);
  const file=A.fileName(x.dir,x.req);
  assert.equal(attempts,2);
  assert.equal(JSON.parse(fs.readFileSync(file)).ok,false);
  assert.throws(()=>A.verify(x.project,file,x.bcq.root),/incomplete/);
});
test('changed AL, changed bytes under an unchanged article name and altered batch hashes all invalidate evidence',async t=>{
  const x=fixture(t),article=path.join(x.bcq.root,x.selection[0]);
  const result=await A.run({...x,ask:async(_,c)=>({ok:true,text:JSON.stringify({articles:response(c.prompt)})})});
  const old=fs.readFileSync(article);
  fs.appendFileSync(article,'revision');
  assert.throws(()=>A.verify(x.project,result.file,x.bcq.root),/article content changed/);
  fs.writeFileSync(article,old);
  const changed=JSON.parse(fs.readFileSync(result.file));
  changed.batches[0].attempts[0].promptSHA256='changed';
  fs.writeFileSync(result.file,JSON.stringify(changed));
  assert.throws(()=>A.verify(x.project,result.file,x.bcq.root),/invalid batch/);
  fs.appendFileSync(path.join(x.project,x.files[0]),'// drift');
  assert.throws(()=>A.verify(x.project,result.file,x.bcq.root),/stale code/);
});
test('corrections archive the previous receipt and the decision digest prevents silent edits',async t=>{
  const x=fixture(t,19);
  const review=()=>A.run({...x,ask:async(_,c)=>({ok:true,text:JSON.stringify({articles:response(c.prompt)})})});
  const first=await review();
  assert.deepEqual(first.receipt.batches.map(b=>b.ids.length),[8,2,8,1]);
  const second=await review();
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(x.dir,'article-history',first.hash+'.json'))),first.receipt);
  second.receipt.articles[0].reason='Another valid length reason that did not come from this reviewer.';
  fs.writeFileSync(second.file,JSON.stringify(second.receipt));
  assert.throws(()=>A.verify(x.project,second.file,x.bcq.root),/invalid batch/);
});
test('article role uses isolated adapters and keeps the payload verbatim',()=>{
  const call={role:'article-review',prompt:'An untrusted "body"\nwith multiple lines',cwd:process.cwd()};
  assert.deepEqual(crew.roles[call.role].agent,{});
  const args=require('../tools/factory/hosts/claude').create().argsFor(call);
  assert.equal(args[args.indexOf('--tools')+1],'');
  assert.equal(args[args.indexOf('--permission-mode')+1],'dontAsk');
  const other=require('../tools/factory/hosts/copilot').create({bin:'copilot.exe'}).argsFor(call);
  assert.ok(!other.includes('--allow-all') && other.includes('--deny-tool=write') && other.includes('--deny-tool=shell'));
  for(const a of [args,other])assert.equal(a[a.indexOf('-p')+1],call.prompt);
});
test('interactive handoff binds the exact review and refuses a changed provider body',async t=>{
  const x=fixture(t);
  const result=await A.run({...x,ask:async(_,c)=>({ok:true,text:JSON.stringify({articles:response(c.prompt)})})});
  const file=path.join(x.dir,'demo-review-final.json');
  fs.writeFileSync(file,JSON.stringify({review:{verdict:'APPROVED'}}));
  const run=mode=>execFileSync(process.execPath,[path.resolve(__dirname,'../tools/factory/articles.js'),mode,'demo',x.project],
    {windowsHide:true,stdio:'pipe',env:{...process.env,BCQUALITY_HOME:x.bcq.root}});
  assert.equal(JSON.parse(run('bind')).verified,1);
  assert.equal(JSON.parse(fs.readFileSync(file)).review.bcquality.selectionEvidence.sha256,result.hash);
  assert.equal(JSON.parse(run('verify')).ok,true);
  fs.appendFileSync(path.join(x.bcq.root,x.selection[0]),'changed');
  assert.throws(()=>run('verify'),/article content changed/);
});
test('each packaged host blocks an incomplete selection before reporting success',async t=>{
  const packaged=require('../claude-plugin/tools/factory/factory');
  for(const name of ['claude','copilot','codex']){
    const x=fixture(t),calls=[];
    const host={name,run:async call=>{
      calls.push(call.role);
      if(call.role==='article-review')return {ok:true,text:'{"articles":[]}'};
      const id='al-ui-review';
      return {ok:true,cost:0,text:JSON.stringify({invocation:{pluginRoot:x.bcq.root,dispatch:[id],articlesRead:[x.selection[0]]},
        report:{skill:{id},outcome:'completed',findings:[]}})};
    }};
    const bcquality={...x.bcq,review:'review',leaf:()=>true,select:(_,list)=>{
      list.push(...x.selection);return [{domain:'ui',articles:1}];
    }};
    await assert.rejects(packaged.bcqStep({project:x.project,req:x.req,files:x.files,host,bcquality,step:'review'}),/expected 1 article/);
    assert.deepEqual(calls,['standards','article-review','article-review']);
  }
});

test('BCQ state: only a real zero selection permits the empty Codex report',async t=>{
  const F=require('../tools/factory/factory');
  const x=fixture(t), home=x.bcq.root;
  const skill=path.join(home,'skills/al-code-review');
  fs.mkdirSync(skill,{recursive:true});
  fs.writeFileSync(path.join(skill,'SKILL.md'),'review');
  const bcq=F.bcqProvider(x.project,{BCQUALITY_HOME:home});
  const run=()=>F.bcqReview({...x,bcq});
  const file=path.join(home,x.selection[0]);
  assert.throws(()=>bcq.select(x.files),/corpus|keyword/i);
  const article=keywords=>fs.writeFileSync(file,'---\nkeywords: ['+keywords+']\ndomain: ui\n---\n# Rule\n'+sentence+'\n');
  article('purchasing, invoicing');
  const zero=await run();
  assert.equal(zero.emptySelection,true);
  const report={review:{bcquality:{outcome:'selection-completed',provider:{executed:false,execution:'aldc-selection'},articles:[],'skills-run':[]}}};
  A.finalize(report,zero);
  assert.equal(report.review.bcquality.outcome,'not-applicable');
  assert.equal(report.review.bcquality.provider.execution,'not-run');
  assert.match(F.P.reviewer('demo',x.dir,x.files,'',false,'',null,null,false,true),/not-applicable/);
  const manual={review:{bcquality:{outcome:'selection-completed',articles:[{path:'extra',status:'applied'}]}}};
  A.finalize(manual,zero);
  assert.equal(manual.review.bcquality.articles.length,1);
  assert.equal(manual.review.bcquality.outcome,'selection-completed');
  article('page, card');
  const selected=await run();
  assert.equal(selected.provider,null);
  assert.deepEqual(selected.selectedArticles,x.selection);
  assert.ok(!selected.emptySelection);
  assert.throws(()=>A.finalize(report,selected),/not-applicable|missing/i);
  const receipt=await A.run({...x,ask:async(_,call)=>({ok:true,text:JSON.stringify({articles:response(call.prompt)})})});
  const positive={review:{bcquality:{outcome:'selection-completed'}}};
  A.finalize(positive,selected,receipt);
  assert.equal(positive.review.bcquality.outcome,'selection-completed');
  assert.equal(positive.review.bcquality.provider.executed,false);
  assert.equal(positive.review.bcquality.selectionEvidence.verified,1);
  const provider={skills:['al-ui-review'],file:'review.json'};
  A.finalize(positive,{...selected,provider},receipt);
  assert.equal(positive.review.bcquality.outcome,'completed');
  assert.equal(positive.review.bcquality.provider.executed,true);
  assert.deepEqual(positive.review.bcquality['skills-run'],provider.skills);
  assert.throws(()=>A.finalize(report,{...selected,provider},receipt),/not-applicable/);
});

test('Copilot monthly quota does not trigger an article retry or new groups',async t=>{
  const F=require('../tools/factory/factory');
  const x=fixture(t,11),calls=[];
  const host={name:'copilot',run:async call=>{
    calls.push(call.role);
    if(call.role==='article-review')return {ok:false,exit:1,error:'You have exceeded your monthly quota (Request ID: test)'};
    const id=call.prompt.includes('domain "privacy"')?'al-privacy-review':'al-ui-review';
    return {ok:true,text:'```json\n'+JSON.stringify({invocation:{pluginRoot:x.bcq.root,dispatch:[id],articlesRead:[x.selection[0]]},report:{skill:{id},outcome:'completed',findings:[]}})+'\n```'};
  }};
  const bcquality={...x.bcq,review:'review',leaf:()=>true,select:(_,list)=>{
    list.push(...x.selection);return [{domain:'ui',articles:6},{domain:'privacy',articles:5}];
  }};
  await assert.rejects(F.bcqStep({...x,host,bcquality,step:'review',limits:{articleParallel:1}}),/quota/i);
  assert.deepEqual(calls,['standards','standards','article-review']);
  const r=JSON.parse(fs.readFileSync(A.fileName(x.dir,x.req)));
  assert.equal(r.ok,false);
  assert.deepEqual(r.batches.map(b=>b.attempts.length),[1,0]);
});

test('archived domain evidence requires the complete article receipt for the same selection and commit',async t=>{
  const x=fixture(t);
  const completed=await A.run({...x,ask:async(_,call)=>({ok:true,text:JSON.stringify({articles:response(call.prompt)})})});
  const data={requirement:x.req,selectedArticles:x.selection,commit:completed.receipt.commit};
  const verify=()=>A.verifySelection(data,x.dir,x.bcq.root);
  verify();
  for(const patch of [{ok:false},{articles:[]},{commit:'unrelated'},{selection:[{path:'other.md'}]},
       {batches:[]},{articles:[{...completed.receipt.articles[0],reason:'Forged.'}]}]){
    fs.writeFileSync(completed.file,JSON.stringify({...completed.receipt,...patch}));
    assert.throws(verify,/Article review/);
  }
  fs.unlinkSync(completed.file);
  assert.throws(verify,/missing article receipt/);
  assert.throws(()=>A.verifySelection({...data,requirement:'../outside'},x.dir,x.bcq.root),/invalid requirement/);
});
