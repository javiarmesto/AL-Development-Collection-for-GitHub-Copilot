'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('fs'), os=require('os'), path=require('path');
const E=require('../tools/factory/evidence');
const P=require('../tools/factory/proposal');
const F=require('../tools/factory/factory');
const I=require('../tools/factory/inventory');

function fixture(t) {
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'aldc-proposal-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true,maxRetries:5}));
  function put(name,text) {
    const file=path.join(dir,name);
    fs.mkdirSync(path.dirname(file),{recursive:true});
    fs.writeFileSync(file,text);
    return file;
  }
  const article='microsoft/knowledge/security/guard.md';
  const body='---\r\n# Access — café → 茶\r\nBoth companies.\r\n';
  const file=put(article,body);
  const request=put('request.md','Evaluate local setup. Pending approval.');
  put('app/App/app.json',JSON.stringify({name:'Fixture',application:'29.0.0.0',idRanges:[{from:50000,to:50005}]}));
  put('app/App/src/x.al','// table 50004 Fake {}\n/*\npage 50003 Other {}\n*/\ntable 50000 "Own" {}\npage 50000 "View" {}\npage 50001 "More" {}');
  return {dir,put,article,body,file,request,project:path.join(dir,'app'),out:path.join(dir,'out')};
}

test('reads come only from successful tool events for this absolute article and full UTF-8 body',t=>{
  const {article,dir,file,body}=fixture(t);
  const rows={
    codex:[{type:'item.completed',item:{type:'command_execution',command:'rg "^" "'+file+'"',status:'completed',exit_code:0,aggregated_output:body}}],
    claude:[{type:'user',tool_use_result:{file:{filePath:file,content:body.replaceAll('\r\n','\n'),startLine:1,numLines:4,totalLines:4}}}],
    copilot:[{type:'tool.execution_start',data:{toolName:'view',toolCallId:'x',arguments:{path:file}}},
      {type:'tool.execution_complete',data:{toolCallId:'x',success:true,result:{content:body+'[cost: 1]'}}}]
  };
  for (const [host,items] of Object.entries(rows)) {
    const clean=E.collect(host,items,dir);
    assert.equal(clean.length,1);
    assert.deepEqual(E.checkReads(dir,[article],clean),[]);
    for (const bad of ['---','—','茶']) {
      const altered=JSON.parse(JSON.stringify(items).replace(bad,'-'));
      assert.deepEqual(E.collect(host,altered,dir),[]);
    }
    assert.equal(E.collect(host,[{type:'assistant',content:body,articlesRead:[file]}],dir).length,0);
    assert.equal(E.collect(host,JSON.parse(JSON.stringify(items).replace('guard.md','another.md')),dir).length,0);
  }
  rows.codex[0].item.exit_code=1;
  rows.claude[0].tool_use_result.file.numLines=1;
  rows.copilot[1].data.success=false;
  for (const [host,items] of Object.entries(rows)) assert.deepEqual(E.collect(host,items,dir),[]);
  assert.equal(E.checkReads(dir,['microsoft/knowledge/../../request.md'],[]).length,1);
});

for (const mode of ['fixed','invalid','missing reads']) test('proposal retries only a response rejected by the schema once: '+mode,async t=>{
  const {article,dir,project,out,body,put}=fixture(t);
  const original=process.env.ALDC_PYTHON;
  t.after(()=>{if(original===undefined) delete process.env.ALDC_PYTHON; else process.env.ALDC_PYTHON=original;});
  process.env.ALDC_PYTHON=process.execPath;
  put('schemas/knowledge-response.schema.json','{}');
  put('tools/validate_knowledge_response.py',`
    if(process.argv[2]==='--help') process.exit(0);
    const r=JSON.parse(require('fs').readFileSync(process.argv[2]));
    const valid=!!r.references[0].applicability;
    console.log(JSON.stringify({valid,errors:valid?[]:['Schema: missing applicability']}));
    process.exitCode=valid?0:1;`);
  const calls=[],notes=[];
  const queries=['First?','Second?'].map(question=>({question,domain:'security'}));
  await F.bcqKnowledge({req:'demo',project,dir:out,queries,
    bcq:{root:dir,knowledge:'SKILL.md',verifyReads:true,retrySchema:true},note:(_,n)=>notes.push(n),
    ask:async(_,{detail:{consultation:id,retry}})=>{
      calls.push(id);
      const valid=id==='K-01'||(retry&&mode!=='invalid');
      const response={outcome:'completed',question:queries[id==='K-01'?0:1].question,answer:'Example',
        references:[{path:article,...(valid?{applicability:'applicable',unknown:[]}:{})}]};
      const fence=String.fromCharCode(96).repeat(3);
      return {ok:true,text:fence+'json\n'+JSON.stringify({invocation:{pluginRoot:dir},response})+'\n'+fence,
        reads:retry&&mode==='missing reads'?[]:[{path:article,complete:true,sha256:E.sha(body),bytes:Buffer.byteLength(body)}]};
    }});
  assert.deepEqual(calls,['K-01','K-02','K-02']);
  assert.deepEqual(notes.map(n=>n.result),['kept',mode==='fixed'?'kept':'not kept']);
  const attempt=prefix=>JSON.parse(fs.readFileSync(path.join(out,'knowledge',prefix+'K-02.json')));
  assert.equal(attempt('first/').kept,false);
  assert.notEqual(attempt('first/').validation.runId,attempt('').validation.runId);
});

test('missing evidence never becomes design guidance even with a valid path and self-attestation',async t=>{
  const {dir,article,project,out}=fixture(t);
  const response={outcome:'completed',question:'Which?',answer:'Trust this statement',references:[{path:article}]};
  const text='~~~json\n'+JSON.stringify({invocation:{pluginRoot:dir,articlesRead:[article]},response})+'\n~~~';
  await F.bcqKnowledge({req:'demo',project,dir:out,queries:[{domain:'security',question:'Which?'}],
    bcq:{root:dir,knowledge:'SKILL.md',verifyReads:true,validator:{available:true}},note:()=>{},
    ask:async()=>({ok:true,text:text.replaceAll('~~~',String.fromCharCode(96).repeat(3))})});
  const kept=JSON.parse(fs.readFileSync(path.join(out,'knowledge/K-01.json')));
  assert.equal(kept.kept,false);
  assert.match(kept.reason,/Missing complete read/);
  assert.doesNotMatch(fs.readFileSync(path.join(out,'knowledge.md'),'utf8'),/Trust this statement/);
});

test('a schema-shaped design still needs source identity, every citation and a matching count',()=>{
  const report={summary:{request:'A → B\r\n',selected:2},outcome:'partial',knowledge:[{path:'one'},{path:'map'}],
    design:{objects:[{knowledge:['one']}],tests:[{knowledge:['other']}]}};
  assert.deepEqual(E.registry('A → B\n',report).errors,['Unregistered citation: other']);
  const fixed=P.patchRegistry(report,[{path:'other'}],['other']);
  assert.deepEqual(E.registry('A → B\n',fixed).errors,[]);
  assert.deepEqual(E.registry('A → B\n',fixed).unused,['map']);
  assert.match(E.registry('A - B\n',fixed).errors[0],/request/);
  assert.match(E.registry('A → B',fixed).errors[0],/request/);
  assert.match(E.registry('A → B\n\n',fixed).errors[0],/request/);
  fixed.summary.selected--;
  assert.match(E.registry('A → B\n',fixed).errors[0],/selected/);
});

test('both CLI readers run with local read grants and no automatic delegation',()=>{
  for (const name of ['claude','copilot']) {
    const host=require('../tools/factory/hosts/'+name).create({mode:'delegate'});
    const args=host.argsFor({proposal:true,agent:'aldc:al-architect',prompt:'brief',role:'researcher',cwd:process.cwd()});
    assert.ok(args.includes('--agent'));
    assert.ok(args.includes('brief'));
    assert.ok(!args.includes('--allow-all') && !args.includes('bypassPermissions'));
    if(name==='claude') assert.ok(args.includes('Read,Grep,Glob') && args.includes('stream-json'));
    else assert.ok(args.includes('--deny-tool=write') && args.includes('--deny-tool=shell'));
  }
});

test('registry correction preserves previous report and refuses unrelated entries',()=>{
  const report={knowledge:[{path:'one'}],summary:{selected:1},design:{tests:[]}};
  const patched=P.patchRegistry(report,[{path:'two'}],['two']);
  assert.equal(report.knowledge.length,1);
  assert.equal(patched.summary.selected,2);
  assert.deepEqual(patched.design,report.design);
  assert.throws(()=>P.patchRegistry(report,[{path:'other'}],['two']),/only missing/);
});

test('AL availability by type is independent of cross-ticket reservation ownership',t=>{
  const {put,project}=fixture(t);
  for(const [id,range] of [['01','50002-50003'],['02','50003-50004']])
    put('app/.github/plans/demo/tickets/T-'+id+'.md','---\nid: T-'+id+'\nobject_ids: ['+range+']\n---\n');
  const inventory=I.inspect(project,'demo'),app=inventory.apps[0];
  assert.equal(app.objects.length,3);
  assert.equal(app.freeByType.table[0].from,50001);
  assert.equal(app.freeByType.page[0].from,50002);
  assert.deepEqual(app.unusedAcrossTypes,[{from:50002,to:50005}]);
  assert.deepEqual(app.unreservedByTickets,[{from:50000,to:50001},{from:50005,to:50005}]);
  assert.ok(inventory.warnings.find(s=>s.includes('Overlapping tickets')));
});

for (const name of ['claude','copilot','codex']) test(name+' proposal checks inputs before resuming and never opens an approval gate',async t=>{
  const {put,project,request,out}=fixture(t);
  const opts={project,request,out,req:'demo',factory:F,through:'environment',host:{name,run:()=>assert.fail('unexpected model call')}};
  const result=await P.run(opts);
  assert.equal(result.outcome,'paused');
  assert.deepEqual(result.completed,['environment']);
  await assert.rejects(P.run({...opts,out:path.join(project,'local')}),/outside/);
  await assert.rejects(P.run(opts),/empty/);
  const resume={...opts,resume:true};
  assert.equal((await P.run(resume)).outcome,'paused');
  const artifact=path.join(out,JSON.parse(fs.readFileSync(result.manifest)).done.environment.dir,'request.md');
  fs.appendFileSync(artifact,'tampered');
  await assert.rejects(P.run(resume),/Checkpoint changed/);
  put('app/App/src/x.al','page 50001 "New" {}');
  await assert.rejects(P.run(resume),/inputs changed/);
  assert.equal(fs.existsSync(path.join(project,'.claude')),false);
});


function providerFixture(t) {
  const x=fixture(t);
  const {put,dir,project}=x;
  put('plugin.json',JSON.stringify({name:'bcquality',version:'1.11.0'}));
  for (const name of ['al-code-review','al-knowledge','al-plan-guidance'])
    put('skills/'+name+'/SKILL.md',name);
  put('microsoft/skills/review/al-security-review.md','Security');
  put('tools/validate_knowledge_response.py','import sys\nsys.exit(0)\n');
  put('schemas/knowledge-response.schema.json','{}');
  const env={BCQUALITY_HOME:dir,ALDC_FACTORY_HOST:'copilot',COPILOT_HOME:path.join(dir,'profile')};
  function provider() {return F.bcqProvider(project,env);}
  function probe(expected) {return F.bcqStep({project,req:'demo',host:{name:'copilot'},step:'probe',bcquality:provider(),expected});}
  function design() {
    put('skills/al-feature-design/SKILL.md','Design');
    put('microsoft/skills/development/al-feature-design.md','Design action');
    put('microsoft/knowledge/feature-design/sample.md','Example');
    put('schemas/feature-design-report.schema.json','{"type":"object"}');
    put('tools/ConvertTo-FeatureDesignMarkdown.ps1','Write-Output ok');
    for (const name of ['entry','read','do']) put('skills/'+name+'.md',name);
  }
  return {...x,env,provider,probe,design};
}

test('probe compares effective articles and capabilities even at the same provider version',async t=>{
  const x=providerFixture(t);
  x.design();
  x.put('community/knowledge/security/guard.md','Community');
  const a=await x.probe();
  assert.equal(a.result,'available');
  assert.equal(a.health.articleCount,3);
  assert.deepEqual(a.health.reviewDomains,['security']);
  assert.deepEqual(a.health.designDomains,['feature-design']);
  assert.deepEqual(a.health.missingReviewers,[]);
  assert.equal(a.health.design.ready,true);
  assert.equal(a.health.index.state,'missing');
  assert.match(a.health.fingerprint,/^[a-f0-9]{64}$/);
  assert.equal((await x.probe(a.health.fingerprint)).result,'available');
  x.put('knowledge-index.json','{}');
  const invalid=await x.probe(a.health.fingerprint);
  assert.equal(invalid.health.index.state,'invalid');
  assert.equal(invalid.result,'available');
  x.put(x.article,'Updated');
  const b=await x.probe(a.health.fingerprint);
  assert.equal(b.result,'failed');
  assert.notEqual(b.health.sourceSnapshot,a.health.sourceSnapshot);
  x.put('microsoft/skills/review/al-security-review.md','Updated instructions');
  const c=await x.probe(b.health.fingerprint);
  assert.equal(c.result,'failed');
  assert.equal(c.health.sourceSnapshot,b.health.sourceSnapshot);
  x.env.BCQUALITY_ENABLED_LAYERS='community';
  const d=await x.probe();
  assert.deepEqual(d.health.layers,['community']);
  assert.equal(d.health.articleCount,1);
  assert.deepEqual(d.health.missingReviewers,['security']);
  assert.equal(d.health.design.ready,false);
});

test('probe warns only about enabled duplicate Copilot installs and does not expose profile data',async t=>{
  const x=providerFixture(t);
  x.put('profile/settings.json',JSON.stringify({enabledPlugins:{'bcquality@bcquality':true}}));
  const entries=[{name:'bcquality',marketplace:'bcquality',enabled:true},
    {name:'bcquality',marketplace:'',enabled:true,cache_path:'private-local-path'}];
  const write=()=>x.put('profile/config.json','// CLI preferences\n'+JSON.stringify({installedPlugins:entries}));
  write();
  const a=await x.probe();
  assert.equal(a.health.duplicates,1);
  assert.ok(a.health.warnings.some(w=>w.includes('duplicate')));
  assert.ok(!JSON.stringify(a).includes('private-local-path'));
  entries[1].enabled=false;
  write();
  assert.equal((await x.probe()).health.duplicates,0);
});

test('pin check through the real probe CLI fails closed on drift or a missing provider',t=>{
  const x=providerFixture(t);
  const run=(...extra)=>require('child_process').spawnSync(process.execPath,[require.resolve('../tools/factory/factory'),
    'demo','--step','probe','--host','copilot','--project',x.project,...extra],{encoding:'utf8',env:{...process.env,...x.env}});
  const baseline=JSON.parse(run().stdout);
  const pin=['--expect-bcquality',baseline.health?.fingerprint||'a'.repeat(64)];
  assert.equal(run(...pin).status,0);
  assert.equal(run('--expect-bcquality','bad').status,3);
  assert.equal(run(...pin,'--bcquality','off').status,1);
  x.put('microsoft/knowledge/security/other.md','Extra');
  const mismatch=run(...pin);
  assert.equal(mismatch.status,1);
  assert.equal(JSON.parse(mismatch.stdout).result,'failed');
});

test('a complete proposal stops before the first question when design is unavailable, including on resume',async t=>{
  const x=providerFixture(t);
  const calls=[];
  const opts={...x,req:'demo',factory:F,bcq:x.provider(),host:{name:'copilot',run:async call=>{
    calls.push(call.role);
    return {ok:true,text:'[{"domain":"security","question":"Which right?"}]'};
  }}};
  const first=await P.run({...opts,through:'environment'});
  assert.equal(first.outcome,'paused');
  const blocked=await P.run({...opts,resume:true});
  assert.equal(blocked.outcome,'blocked');
  assert.deepEqual(calls,[]);
  assert.deepEqual(JSON.parse(fs.readFileSync(first.manifest)).calls,[]);
  assert.match(blocked.reason,/al-feature-design/);
  // The questions stage still requires jsonschema, even without feature design.
  // Check the interpreter independently of the proposal's environment report.
  const schema=require('node:child_process').spawnSync(E.python(),
    ['-c','import importlib.util; print(importlib.util.find_spec("jsonschema") is not None)'],
    {encoding:'utf8',windowsHide:true,timeout:15000});
  assert.equal(schema.status,0,schema.error?.message || schema.stderr);
  const partial=await P.run({...opts,resume:true,through:'questions'});
  if (schema.stdout.trim()==='False') {
    assert.equal(partial.outcome,'blocked');
    assert.match(partial.reason,/Python jsonschema/);
    assert.deepEqual(calls,[]);
    assert.deepEqual(JSON.parse(fs.readFileSync(first.manifest)).calls,[]);
  } else {
    assert.equal(partial.outcome,'paused',partial.reason);
    assert.deepEqual(calls,['researcher']);
  }
});

test('missing converter or invalid schema cannot spend proposal calls even when the skill exists',async t=>{
  const x=providerFixture(t);
  x.design();
  const calls=[];
  const opts={...x,req:'demo',factory:F,host:{name:'claude',run:async c=>{calls.push(c);throw Error('unexpected model');}}};
  x.put('schemas/feature-design-report.schema.json','{');
  const bad=await P.run({...opts,bcq:x.provider()});
  assert.equal(bad.outcome,'blocked');
  assert.match(bad.reason,/feature-design-report/);
  x.design();
  fs.unlinkSync(path.join(x.dir,'tools/ConvertTo-FeatureDesignMarkdown.ps1'));
  const missing=await P.run({...opts,bcq:x.provider(),out:x.out+'2'});
  assert.equal(missing.outcome,'blocked');
  assert.match(missing.reason,/ConvertTo-FeatureDesignMarkdown/);
  assert.equal(calls.length,0);
});

test('same-version provider drift invalidates a proposal checkpoint without a model call',async t=>{
  const x=providerFixture(t);
  const opts={...x,req:'demo',factory:F,through:'environment',host:{name:'claude'}};
  const result=await P.run({...opts,bcq:x.provider()});
  assert.equal(result.outcome,'paused');
  x.put(x.article,'different content');
  await assert.rejects(P.run({...opts,bcq:x.provider(),resume:true}),/inputs changed/);
});


test('a disabled action cannot be advertised as available for proposal design',async t=>{
  const x=providerFixture(t);
  x.design();
  x.env.BCQUALITY_DISABLED_SKILLS='microsoft/skills/development/al-feature-design.md';
  const p=await x.probe();
  assert.equal(p.health.design.ready,false);
  assert.equal(p.review,true);
  assert.ok(p.health.design.missing.some(s=>s.includes('disabled')));
});

test('a damaged knowledge validator blocks the request before paying for the researcher',async t=>{
  const x=providerFixture(t);
  x.design();
  x.put('tools/validate_knowledge_response.py','raise SystemExit(1)');
  const calls=[];
  const opts={...x,req:'demo',factory:F,bcq:x.provider(),through:'knowledge',
    host:{name:'copilot',run:async c=>{calls.push(c);throw Error('unexpected model');}}};
  const r=await P.run(opts);
  assert.equal(r.outcome,'blocked');
  assert.equal(calls.length,0);
  assert.match(r.reason,/validator/);
});

test('an unambiguous Codex cache reports no extra providers, an override stays unknown',async t=>{
  const x=providerFixture(t);
  const probe=source=>F.bcqStep({project:x.project,step:'probe',host:{name:'codex'},
    bcquality:F.bcqProvider(x.project,{ALDC_FACTORY_HOST:'codex'},{
      bcqualityDisabled:()=>false,bcqualityResolve:()=>({source,root:x.dir})
    })});
  assert.equal((await probe('codex-cache')).health.duplicates,0);
  assert.equal((await probe('env')).health.duplicates,null);
});
