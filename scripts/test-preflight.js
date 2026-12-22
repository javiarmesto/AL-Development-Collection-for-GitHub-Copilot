'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {execFileSync}=require('node:child_process');
const PF=require('../tools/factory/preflight');
const C=require('../tools/factory/coherence');
const T=require('../tools/tickets/trace');
const F=require('../tools/factory/factory');
const fake=require('../tools/factory/hosts/fake');

function fixture(t) {
  const project=fs.mkdtempSync(path.join(os.tmpdir(),'aldc-p2-'));
  t.after(()=>fs.rmSync(project,{recursive:true,force:true,maxRetries:4}));
  execFileSync('git',['init','-q','-b','main'],{cwd:project,windowsHide:true});
  const dir=path.join(project,'.github/plans/demo'),req='demo';
  fs.mkdirSync(dir,{recursive:true});
  const spec=path.join(dir,req+'.spec.md'),request=path.join(dir,'request.md');
  fs.writeFileSync(spec,'# Demo\n**Status:** Draft\n| REQ-01 | Show only my orders | Request | AC-01 |\n- AC-01: Only orders assigned to the signed-in user appear.\n');
  fs.writeFileSync(request,'Show only my orders.\n\nThank you.');
  const base=()=>C.baseline(project,dir,req,request);
  const review={claims:[{line:1,quote:'Show only my orders.',status:'covered',req:'REQ-01',ac:'AC-01',
    proof:'Only orders assigned to the signed-in user',why:'Limits the list to the signed-in user.'}],context:[3]};
  const calls=[];
  const opts={project,req,host:fake.create({calls,script:()=>({text:JSON.stringify(review)})}),verify:'none'};
  return {project,dir,req,spec,request,base,review,opts,calls,file:PF.filename(dir,req)};
}

test('P2 checks source, each line, REQ and literal acceptance evidence in both directions',t=>{
  const x=fixture(t),input=PF.inputs(x.base());
  assert.equal(PF.evaluate(input,x.review).ok,true);
  for(const change of [{line:5},{quote:'invented requirement'},{req:'REQ-02'},{ac:'AC-02'},
    {proof:'Invented evidence'},{why:''},{status:'approved'},{status:'conflict'},{status:'partial'},{status:'missing'}]){
    const r=structuredClone(x.review);Object.assign(r.claims[0],change);
    assert.equal(PF.evaluate(input,r).ok,false);
  }
  for(const context of [[],[3,3],[1,3],[3,4],null])
    assert.equal(PF.evaluate(input,{...x.review,context}).ok,false);
  fs.appendFileSync(x.spec,'| REQ-02 | Ship a guide | Request | AC-99 |\n');
  assert.throws(()=>PF.inputs(x.base()),/No acceptance text/);
});
test('P2 resolves a misnumbered literal only when the original has one exact match',t=>{
  const x=fixture(t);
  const review=structuredClone(x.review);review.claims[0].line=77;
  const input=PF.inputs(x.base());
  const located=PF.locate(input,review);
  assert.equal(located.claims[0].reportedLine,77);
  assert.equal(located.claims[0].line,1);
  assert.equal(PF.evaluate(input,located).ok,true);
  input.lines.set(4,input.lines.get(1));
  assert.equal(PF.locate(input,review).claims[0].line,77);
  assert.equal(PF.evaluate(input,PF.locate(input,review)).ok,false);
});
test('P2 permits presenting a draft, never authorizes development, and preserves the decision gate',async t=>{
  const x=fixture(t);
  assert.equal(T.gate(x.project,x.req).ok,false);
  assert.match(T.gate(x.project,'absent').preflightError,/Missing or empty/);
  const r=await F.runFactory({...x.opts,preflightOnly:true});
  assert.equal(r.outcome,'ready-for-approval',r.reason);
  assert.equal(T.gate(x.project,x.req).ok,true);
  const cli=execFileSync(process.execPath,[path.join(__dirname,'../tools/tickets/trace.js'),'gate','demo','--project',x.project,'--json'],{encoding:'utf8',windowsHide:true});
  assert.equal(JSON.parse(cli).preflight,'passed');
  assert.equal(r.approvedInputs,undefined);
  assert.equal((await F.runFactory(x.opts)).outcome,'blocked');
  assert.deepEqual(x.calls.map(c=>c.role),['preflight']);
  fs.writeFileSync(x.spec,fs.readFileSync(x.spec,'utf8').replace('Draft','Approved'));
  assert.equal(T.gate(x.project,x.req).ok,true);
  fs.appendFileSync(x.spec,'\n| ID | Decision | Mode | Default | Status |\n| DEC-01 | Approve mapping | hitl | - | Open |\n');
  assert.match(T.gate(x.project,x.req).preflightError,/Stale/);
  const b=await F.runFactory({...x.opts,preflightOnly:true});
  assert.match(b.reason,/DEC-01/);
});
test('P2 rejects untrusted or stale reports even if the ok flag stays true',async t=>{
  const x=fixture(t);
  await F.runFactory({...x.opts,preflightOnly:true});
  const r=JSON.parse(fs.readFileSync(x.file));r.review.claims[0].why='A different explanation of this requirement';
  fs.writeFileSync(x.file,JSON.stringify(r));
  assert.match(T.gate(x.project,x.req).preflightError,/Altered/);
  fs.appendFileSync(x.request,'\nAlso deliver a changelog.');
  assert.match(T.gate(x.project,x.req).preflightError,/Stale/);
});
test('P2 retries only structurally broken lines and retains valid gaps',async t=>{
  const x=fixture(t);
  const c=x.review.claims[0];c.status='partial';c.why='Missing actor binding.';
  const first={claims:[c],context:[]};
  const calls=[];
  const r=await PF.run({...x,base:x.base(),host:'fake',ask:async(role,a)=>{
    calls.push(a.prompt);
    return {ok:true,text:JSON.stringify(calls.length===1?first:{claims:[],context:[3]})};
  }});
  assert.equal(calls.length,2);
  assert.match(calls[1],/ONLY corrections for line numbers 3/);
  assert.equal(r.ok,false);assert.deepEqual(r.errors,[]);assert.equal(r.gaps[0].why,c.why);
  assert.equal(PF.merge({lines:[3],claims:[c],context:[]},x.review),null);
});
test('P2 rejects malformed replies, missing originals and in-flight edits without a cut',async t=>{
  const x=fixture(t);
  const calls=[];
  const opts={...x.opts,host:fake.create({calls,script:()=>({text:'approved'})})};
  assert.equal((await F.runFactory(opts)).outcome,'blocked');
  assert.deepEqual(calls.map(c=>c.role),['preflight','preflight']);
  assert.equal((await F.runFactory(opts)).outcome,'blocked');
  assert.equal(calls.length,2);
  const host=fake.create({script:()=>{fs.appendFileSync(x.request,'edited');return {text:JSON.stringify(x.review)};}});
  const bad=await F.runFactory({...opts,host,preflightOnly:true});
  assert.match(bad.reason,/Changed approved input/);
  fs.unlinkSync(x.request);
  assert.match((await F.runFactory(opts)).reason,/Missing original request/);
  assert.equal(fs.existsSync(path.join(x.dir,'tickets')),false);
});
test('BCQuality is optional design guidance and cannot turn an exclusion into approval',async t=>{
  const x=fixture(t);
  x.review.claims[0].status='missing';
  const bcquality={root:x.project,knowledge:'SKILL.md'};
  const calls=[];
  const host=fake.create({calls,script:call=>call.role==='knowledge'?{text:'no evidence'}:{text:JSON.stringify(x.review)}});
  const r=await F.runFactory({...x.opts,host,bcquality});
  assert.deepEqual(calls.map(c=>c.role),['knowledge','preflight']);
  assert.ok(calls.every(c=>c.preflight));
  assert.equal(r.outcome,'blocked');
  assert.deepEqual(JSON.parse(fs.readFileSync(x.file)).guidance,[]);
  assert.equal(r.steps.some(s=>s.kind==='verify'),false);
});
test('all distributions include the independent control and read-only review adapters',()=>{
  for(const [rel,name] of [['claude-plugin/tools','claude'],['copilot-cli-plugin/tools','copilot'],['plugins/aldc-codex/skills/aldc/scripts','codex']]){
    const root=path.join(__dirname,'..',rel);
    for(const f of ['factory/preflight.js','factory/delivery.js','tickets/build-inputs.js','tickets/trace.js','factory/factory.js'])
      assert.equal(fs.readFileSync(path.join(root,f),'utf8').replaceAll('\r\n','\n'),fs.readFileSync(path.join(__dirname,'../tools',f),'utf8').replaceAll('\r\n','\n'));
    const adapter=require(path.join(root,'factory/hosts',name)).create({bin:name+'.exe'});
    if(name==='codex')continue;
    const args=adapter.argsFor({role:'preflight',prompt:'plain',cwd:process.cwd()});
    assert.ok(!args.includes('bypassPermissions')&&!args.includes('--allow-all'));
  }
});

test('P2 checks repeated evidence once per review without losing a conflict or accepting invented proof',async t=>{
  const x=fixture(t), first=x.review.claims[0];
  const extra={...first,proof:'assigned to the signed-in user appear.',why:'Secondary evidence for the same binding.'};
  for(const [claim,want] of [[extra,true],[first,true],[{...extra,status:'conflict',proof:null},false]]){
    const review={claims:[first,claim],context:[3]};
    const result=await PF.run({...x,base:x.base(),host:'codex',ask:async()=>({ok:true,text:JSON.stringify(review)})});
    assert.equal(result.attempts.length,1);
    assert.equal(result.ok,want);
    assert.equal(result.gaps.length,want?0:1);
    if(want)assert.ok(PF.verify(x.base(),x.file).ok);
  }
  const bad={claims:[first,{...extra,proof:'No such proof in the criterion'}],context:[3]};
  assert.equal(PF.evaluate(PF.inputs(x.base()),bad).ok,false);
});

test('P2 cannot erase a conflict when repairing an invalid claim on the same line',async t=>{
  const x=fixture(t),c=x.review.claims[0];
  const invalid={claims:[{...c,status:'conflict',proof:null},{...c,proof:'fabricated evidence'}],context:[3]};
  const result=await PF.run({...x,base:x.base(),host:'codex',ask:async(_,q)=>({ok:true,text:JSON.stringify(q.attempt===1?invalid:{claims:[c],context:[]})})});
  assert.equal(result.ok,false);
  assert.equal(result.gaps[0].status,'conflict');
});

test('P2 still verifies a 6.2.0 receipt and detects a mismatched prompt version',async t=>{
  const x=fixture(t),base=x.base();
  const r=await PF.run({...x,base,host:'codex',ask:async()=>({ok:true,text:JSON.stringify(x.review)})});
  assert.equal(r.promptVersion,2);
  const old=PF.prompt(PF.inputs(base),r.guidance,undefined,1);
  r.attempts[0].promptSHA256=require('node:crypto').createHash('sha256').update(old).digest('hex');
  const file=PF.filename(x.dir,x.req);
  fs.writeFileSync(file,JSON.stringify(r));
  assert.throws(()=>PF.verify(base,file),/Altered preflight/);
  delete r.promptVersion;
  fs.writeFileSync(file,JSON.stringify(r));
  assert.equal(PF.verify(base,file).ok,true);
});

for(const mode of ['unavailable','missing module','fixed','mixed','no fresh reads','no initial reads'])
test('BCQ preflight: '+mode,async t=>{
  const x=fixture(t);
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'aldc-python-'));
  const original=process.env.ALDC_PYTHON;
  t.after(()=>{
    if(original===undefined) delete process.env.ALDC_PYTHON; else process.env.ALDC_PYTHON=original;
    fs.rmSync(root,{recursive:true,force:true,maxRetries:4});
  });
  const put=(name,data)=>{
    const dest=path.join(root,name);
    fs.mkdirSync(path.dirname(dest),{recursive:true});
    fs.writeFileSync(dest,data);
  };
  const article='microsoft/knowledge/security/test.md',body='Rules for orders.';
  put(article,body);
  put('skills/al-knowledge/SKILL.md','knowledge');
  put('skills/al-code-review/SKILL.md','review');
  put('schemas/knowledge-response.schema.json','{}');
  process.env.ALDC_PYTHON=mode==='unavailable'?path.join(root,'unavailable'):process.execPath;
  put('tools/validate_knowledge_response.py',mode==='missing module'?
    "throw Error('No module named jsonschema')":`
    if(process.argv[2]==='--help') process.exit(0);
    const valid=JSON.parse(require('fs').readFileSync(process.argv[2])).answer==='Rechecked';
    const errors=valid?[]:['Schema: missing applicability'];
    if('${mode}'==='mixed') errors.push('Invalid evidence');
    console.log(JSON.stringify({valid,errors}));
    process.exitCode=valid?0:1;`);
  const bcquality=F.bcqProvider(x.project,{BCQUALITY_HOME:root});
  const calls=[], host=fake.create({calls,script:()=>({text:JSON.stringify(x.review)})});
  const probe=await F.bcqStep({...x.opts,bcquality,step:'probe'});
  const offline=['unavailable','missing module'].includes(mode);
  assert.equal(probe.review,true);
  assert.equal(probe.knowledge,!offline);
  const baseRun=host.run;
  let count=0;
  host.run=async call=>{
    const result=await baseRun(call);
    if(call.role!=='knowledge') return result;
    const question=call.prompt.split('\n')[0].slice('question: '.length);
    const response={question,outcome:'completed',answer:++count===1?'First':'Rechecked',references:[{path:article}]};
    const fence=String.fromCharCode(96).repeat(3);
    result.text=fence+'json\n'+JSON.stringify({response,invocation:{pluginRoot:root}})+'\n'+fence;
    result.reads=(count===2&&mode==='no fresh reads'||mode==='no initial reads')?[]:
      [{path:article,complete:true,sha256:require('../tools/factory/evidence').sha(body),bytes:body.length}];
    return result;
  };
  const r=await F.runFactory({...x.opts,host,bcquality});
  assert.equal(calls.at(-1).role,'preflight');
  assert.equal(count,offline?0:['mixed','no initial reads'].includes(mode)?1:2);
  assert.equal(JSON.parse(fs.readFileSync(x.file)).guidance.length,mode==='fixed'?1:0);
  const note=r.steps.find(s=>s.kind==='preflight-knowledge');
  if(offline) assert.match(note.reason,/ALDC_PYTHON|jsonschema/);
  if(count===2){
    const attempt=p=>JSON.parse(fs.readFileSync(path.join(x.dir,note.folder,'knowledge',p,'K-01.json')));
    assert.equal(attempt('first').kept,false);
    assert.notEqual(attempt('first').validation.runId,attempt('').validation.runId);
  }
});
