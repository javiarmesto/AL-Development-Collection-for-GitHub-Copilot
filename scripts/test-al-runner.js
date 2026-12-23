'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const R=require('../tools/factory/al-test');
const binary=process.execPath, env={ALDC_AL_RUNNER:binary,ALDC_AL_RUNNER_CACHE:os.tmpdir()};
const testName='Codeunit50100.Adds';
function fixture(t) {
  const project=fs.mkdtempSync(path.join(os.tmpdir(),'aldc-test runner-'));
  t.after(()=>fs.rmSync(project,{recursive:true,force:true}));
  fs.mkdirSync(path.join(project,'Test project'));
  fs.writeFileSync(path.join(project,'Test project/app.json'),'{}');
  const profile={version:'3.0.0-alpha.17',bcVersion:'28.5.54976.60398',apps:['Test project'],testData:true,companies:'all'};
  const config=path.join(project,'profile.json');
  fs.writeFileSync(config,JSON.stringify(profile));
  const result={total:1,passed:1,flagged:0,errors:0,failed:0,notRun:0,skipped:0,skippedDependencies:[],seed:622,exitCode:0,
    tests:[{name:testName,status:'pass'}]};
  const spawn=(exe,args,options)=>{
    assert.equal(exe,binary);
    assert.ok(!options.shell);
    if(args[0]==='--version')return {status:0,stdout:'al-runner 3.0.0-alpha.17 (abc)\n'};
    assert.ok(args.includes('--no-download') && args.includes('--test-data'));
    assert.ok(args.includes(path.join(project,'Test project')));
    fs.writeFileSync(args.find(a=>a.startsWith('--output-json=')).slice(14),JSON.stringify(result));
    fs.writeFileSync(args[args.indexOf('--junit')+1],'<testsuites/>');
    return {status:result.exitCode};
  };
  return {project,profile,result,config,spawn,opts:{config,project,env,spawn,out:path.join(project,'logs')}};
}
test('external VM uses exact filters, isolated receipts, pinned versions and no shell',t=>{
  const {opts,project}=fixture(t);
  const a=R.run({...opts,test:testName}),b=R.run({...opts,codeunit:50100});
  assert.equal(a.outcome,'pass');
  assert.equal(a.type,'simulation');
  assert.equal(b.outcome,'pass');
  assert.notEqual(a.dir,b.dir);
  assert.ok(fs.existsSync(path.join(a.dir,'result.xml')));
  assert.ok(a.inputs && a.inputs===b.inputs);
  R.assertCurrent(project,a);
  fs.appendFileSync(path.join(a.dir,'result.json'),' ');
  assert.throws(()=>R.assertCurrent(project,a),/changed/);
  assert.throws(()=>R.run({...opts,test:'--no-test-data'}),/test/i);
  assert.throws(()=>R.run({...opts,env:{}}),/ALDC_AL_RUNNER/);
  assert.throws(()=>R.run({...opts,spawn:()=>({status:0,stdout:'al-runner v2.12.0'})}),/version/i);
  assert.throws(()=>R.run({...opts,spawn:()=>({status:0,stdout:'al-runner 3.0.0-alpha.170'})}),/version/i);
  assert.throws(()=>R.run({...opts,test:testName,codeunit:5}),/filter/i);
  assert.throws(()=>R.run({...opts,config:path.join(project,'missing.json')}));
});
test('failures, reservations, empty selection, refusals and inconsistent output never give green',t=>{
  const {opts,result}=fixture(t);
  result.tests[0].flagged=true;result.flagged=1;
  assert.equal(R.run(opts).outcome,'incomplete');
  result.flagged=0;result.tests[0]={name:testName,status:'fail'};result.passed=0;result.failed=1;result.exitCode=1;
  assert.equal(R.run(opts).outcome,'fail');
  result.tests[0]={name:testName,status:'error',notRun:true};result.failed=0;result.errors=1;result.notRun=1;result.exitCode=7;
  assert.equal(R.run(opts).outcome,'incomplete');
  result.tests=[];result.total=0;result.notRun=0;result.errors=0;result.exitCode=6;
  assert.equal(R.run(opts).outcome,'empty');
  result.total=1;result.tests=[{name:testName,status:'pass'}];result.exitCode=0;
  assert.throws(()=>R.run(opts),/count/i);
  result.passed=1;
  assert.throws(()=>R.run({...opts,test:'Codeunit50100.Wrong'}),/selection/i);
  result.skippedDependencies=['missing'];
  assert.equal(R.run(opts).outcome,'incomplete');
});
test('unsafe project inputs and altered source invalidate the run',t=>{
  const {config,profile,opts,project,spawn}=fixture(t);
  assert.throws(()=>R.run({...opts,spawn:(exe,args,o)=>{
    const r=spawn(exe,args,o);
    if(args[0]==='test') fs.writeFileSync(path.join(project,'Thing.al'),'changed');
    return r;
  }}),/changed/);
  fs.writeFileSync(config,JSON.stringify({...profile,apps:['..']}));
  assert.throws(()=>R.run(opts),/path/i);
  fs.writeFileSync(config,JSON.stringify({...profile,extraArgs:['--allow-not-run']}));
  assert.throws(()=>R.run(opts),/option/i);
});
