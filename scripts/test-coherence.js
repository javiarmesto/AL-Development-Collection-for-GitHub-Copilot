'use strict';
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { execFileSync } = require('node:child_process');
const test = require('node:test');
const assert = require('node:assert/strict');
const gate = require('../tools/factory/coherence');
const sample = () => ({
  points: [{id:'REQ-01',asked:'Count the current user only',acs:['AC-01']}],
  request: 'Count incidents for the current user only.',
  rows: [{req:'REQ-01',acs:['AC-01'],review:['met'],tickets:['T-01']}],
  review: {verdict:'APPROVED'},
  validation: {requirements:[{req:'REQ-01',verdict:'covered',parts:[{
    quote:'the current user only',part:'Current user',criteria:['AC-01'],status:'met',
    evidence:'The page initializes the filter before CalcFields.',
    code:[{file:'src/Activities.Page.al',snippet:'SetRange(Agent, AgentCode);'}]
  }]}],uncaptured:[]},
  sources: new Map([['src/Activities.Page.al','Rec.SetRange(Agent, AgentCode);\nRec.CalcFields(Open);']])
});

test('coverage needs source, reviewed criterion and matching local code together',()=>{
  const ok=sample();
  assert.equal(gate.evaluate(ok).ok,true);
  ok.review.verdict='APPROVED_WITH_RECOMMENDATIONS';
  assert.equal(gate.evaluate(ok).ok,true);
  for (const change of [
    x=>x.validation.requirements.push(x.validation.requirements[0]),
    x=>x.validation.requirements.splice(0),
    x=>x.validation.requirements.push({req:'REQ-02',verdict:'covered'}),
    x=>x.validation.uncaptured.push({source:'provide a changelog'}),
    x=>delete x.validation.uncaptured,
    x=>x.rows[0].review=['not evaluated'],
    x=>x.rows[0].tickets=[],
    x=>x.review.verdict='FAILED',
    x=>x.validation.requirements[0].parts[0].quote='all technicians',
    x=>x.validation.requirements[0].parts[0].criteria=['AC-99'],
    x=>x.validation.requirements[0].parts[0].status='missing',
    x=>x.validation.requirements[0].parts[0].code[0].file='../unrelated.al',
    x=>x.validation.requirements[0].parts[0].code=[],
    x=>x.sources.set('src/Activities.Page.al','// SetRange(Agent, AgentCode);\nRec.CalcFields(Open);'),
    x=>x.sources.set('src/Activities.Page.al','/* SetRange(Agent, AgentCode); */\nRec.CalcFields(Open);'),
    x=>x.sources.set('src/Activities.Page.al','Rec.CalcFields(Open);')
  ]) {
    const bad=sample();
    change(bad);
    assert.equal(gate.evaluate(bad).ok,false,String(change));
  }
});

test('model summary cannot override a gap or substitute for reviewed evidence',()=>{
  for(const verdict of ['contradicted','partial','not covered','manual only','UNKNOWN',undefined]){
    const x=sample();
    x.validation.requirements[0].verdict=verdict;
    x.validation.summary={covered:1};
    assert.equal(gate.evaluate(x).ok,false);
  }
});

test('a repair requires a substantiated contradiction and no other gaps',()=>{
  const x=sample();
  const r=x.validation.requirements[0];
  r.verdict='contradicted';
  r.parts[0].status='contradicted';
  r.fix={kind:'code',file:'src/Activities.Page.al',change:'Use the correct filter'};
  assert.equal(gate.evaluate(x).repairable,true);
  x.validation.uncaptured.push({source:'Manual'});
  assert.equal(gate.evaluate(x).repairable,false);
  x.validation.uncaptured=[];
  r.parts[0].quote='Invented claim';
  assert.equal(gate.evaluate(x).repairable,false);
});

function project(t) {
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'aldc-evidence-'));
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  const git=(...args)=>execFileSync('git',args,{cwd:root,windowsHide:true});
  git('init','-q','-b','main');
  const dir=path.join(root,'.github/plans/demo');
  fs.mkdirSync(path.join(dir,'tickets'),{recursive:true});
  const write=(f,data)=>fs.writeFileSync(path.join(dir,f),data);
  const x=sample();
  write('demo.spec.md','| REQ-01 | Current user | issue | AC-01 |\n');
  write('request.md',x.request);
  write('tickets/criteria.md','- AC-01: current user only (REQ-01)\n');
  write('tickets/T-01.md','---\nid: T-01\ntitle: count\nmode: afk\nstatus: done\nacceptance: [AC-01]\n---\n');
  fs.mkdirSync(path.join(root,'src'));
  const al=path.join(root,'src','Activities.Page.al');
  fs.writeFileSync(al,[...x.sources.values()][0]);
  git('add','src');
  git('-c','user.name=Test','-c','user.email=test@example.com','commit','-qm','seed');
  write('demo-review-final.json',JSON.stringify({review:{verdict:'APPROVED',criteria:{met:['AC-01'],unmet:[]}},findings:[]}));
  write('demo-validation.json',JSON.stringify(x.validation));
  return {root,dir,request:path.join(dir,'request.md'),write,al};
}

test('changing a clause during ticket cutting is blocked even with the same AC identifier',t=>{
  const {root,dir,request,write}=project(t);
  write('demo.spec.md','| REQ-01 | Current user | issue | AC-01 |\n- AC-01: current user only (REQ-01)\n');
  const input=gate.baseline(root,dir,'demo',request);
  write('tickets/criteria.md','- AC-01: all users (REQ-01)\n');
  assert.throws(()=>input.sealCut(),/AC-01 differs/);
  write('tickets/criteria.md','- AC-01: current user only\n');
  assert.doesNotThrow(()=>input.sealCut());
});

test('approved inputs stay frozen for all roles and across resume',t=>{
  const {root,dir,request,write}=project(t);
  const create=prior=>gate.baseline(root,dir,'demo',request,prior);
  const baseline=create();
  baseline.sealCut();
  assert.doesNotThrow(()=>create(baseline.manifest));
  write('tickets/criteria.md','- AC-01: all users\n');
  assert.throws(()=>baseline.check(),/criteria/);
  assert.throws(()=>create(baseline.manifest),/criteria/);
  write('request.md','Reworded by integrator');
  assert.throws(()=>create(baseline.manifest),/original run/);
  assert.throws(()=>gate.baseline(root,dir,'demo',null),/original request/);
  assert.throws(()=>gate.baseline(root,dir,'demo',path.join(dir,'demo.spec.md')),/independent/);
});

test('recheck rejects changed code, unstaged files, altered validation and stale inputs',t=>{
  const {root,dir,write,al}=project(t);
  const cli=(action)=>execFileSync(process.execPath,[path.resolve(__dirname,'../tools/factory/coherence.js'),action,'demo','--project',root],{encoding:'utf8',stdio:'pipe',windowsHide:true});
  cli('snapshot');
  assert.equal(JSON.parse(cli('check')).ok,true);
  const proof=JSON.parse(fs.readFileSync(path.join(dir,'demo-coherence.json')));
  assert.deepEqual(gate.verify(root,dir,'demo',proof),[]);
  const verified = require('node:child_process').spawnSync(process.execPath,
    ['--trace-warnings', require.resolve('../tools/factory/coherence'), 'verify', 'demo', '--project', root],
    {encoding:'utf8', windowsHide:true});
  assert.equal(verified.status,0,verified.stderr);
  assert.equal(JSON.parse(verified.stdout).ok,true);
  assert.doesNotMatch(verified.stderr,/circular dependency|delivery is not a function/i);
  const ticket=path.join(dir,'tickets/T-01.md');
  const previous=fs.readFileSync(ticket,'utf8');
  write('tickets/T-01.md',previous+'\n## Tests\n\n| Test | Criterion |\n|---|---|\n| NewTest | AC-01 |\n');
  assert.match(gate.verify(root,dir,'demo',proof).join(),/Current evidence/);
  write('tickets/T-01.md',previous);
  write('tickets/T-01.md',previous.replace('status: done','status: ready'));
  assert.match(gate.verify(root,dir,'demo',proof).join(),/Current evidence/);
  write('tickets/T-01.md',previous);
  const extra=path.join(root,'src/Other.al');
  fs.writeFileSync(extra,'codeunit 50123 Other {}');
  assert.match(gate.verify(root,dir,'demo',proof).join(),/delivery/);
  fs.unlinkSync(extra);
  fs.appendFileSync(al,'\n// new revision');
  assert.throws(()=>cli('check'),/Delivery changed/);
  write('demo-validation.json','{}');
  write('request.md','Changed');
  assert.throws(()=>cli('snapshot'),/differs from the original run/);
  write('demo.spec.md','Changed specification');
  const errors=gate.verify(root,dir,'demo',proof).join();
  assert.match(errors,/original request/);
  assert.match(errors,/spec\.md/);
  assert.match(errors,/validation\.json/);
});

test('each packaged factory host rejects a missing source before spending and blocks drift on resume',async t=>{
  const factory=require('../claude-plugin/tools/factory/factory');
  for(const name of ['claude','copilot','codex']){
    const {root,dir}=project(t);
    const plan=path.join(root,'.claude/plans/demo');
    fs.mkdirSync(plan,{recursive:true});
    fs.copyFileSync(path.join(dir,'demo.spec.md'),path.join(plan,'demo.spec.md'));
    fs.appendFileSync(path.join(plan,'demo.spec.md'),'- AC-01: current user only\n');
    fs.rmSync(path.join(root,'.github'),{recursive:true});
    const request=path.join(plan,'request.md');
    const calls=[];
    const host={name,async run({role}) {
      calls.push(role);
      if(role==='preflight')return {ok:true,cost:0,text:JSON.stringify({context:[],claims:[{line:1,
        quote:sample().request,status:'covered',req:'REQ-01',ac:'AC-01',proof:'current user only',why:'Assignment is explicitly scoped.'}]})};
      if(role==='researcher')fs.appendFileSync(request,' drift');
      return {text:'test',ok:true,cost:0};
    }};
    const execute=()=>factory.runFactory({project:root,req:'demo',host,verify:'none',
      bcquality:null,caps:{budgetUsd:name==='codex'?null:5,hours:1,retries:1}});
    const missing=await execute();
    assert.equal(missing.outcome,'blocked',name);
    assert.match(missing.reason,/Missing original request/);
    assert.deepEqual(calls,[]);
    fs.writeFileSync(request,sample().request);
    const drift=await execute();
    assert.equal(drift.outcome,'blocked',name);
    assert.match(drift.reason,/changed approved inputs/i);
    assert.ok(!calls.includes('cutter'));
    const count=calls.length;
    const resume=await execute();
    assert.match(resume.reason,/differs from the original run/);
    assert.equal(calls.length,count);
    assert.ok(!fs.existsSync(path.join(plan,'demo-complete.md')));
  }
});
