#!/usr/bin/env node
'use strict';
// AL Runner executes source in its own VM. Its reports must never produce al-runtime evidence.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {spawnSync} = require('node:child_process');
const {hash, json, local, testInputs, valid} = require('../tickets/build-inputs');

function profile(project, config, env) {
  const file = path.resolve(project, config || 'aldc.al-test.json');
  const p = json(file);
  const keys = ['version','bcVersion','apps','testData','companies','isolation','strictOrder','seed','tests','codeunit','testTimeoutSeconds'];
  valid(p && typeof p==='object' && !Array.isArray(p) && Object.keys(p).every(k=>keys.includes(k)), 'Unknown AL Runner profile option');
  valid(typeof p.version==='string' && /^3\.\d+\.\d+(?:-alpha\.\d+)?$/.test(p.version), 'Pin an exact AL Runner v3 version');
  valid(typeof p.bcVersion==='string' && /^\d+\.\d+\.\d+\.\d+$/.test(p.bcVersion), 'Pin the four-part BC build');
  valid(Array.isArray(p.apps) && p.apps.length>0, 'Specify the source app folders, including the test app');
  const apps = p.apps.map(rel=>{
    const folder=local(project,rel);
    valid(fs.lstatSync(path.join(folder,'app.json')).isFile(), 'Invalid app path '+rel);
    return folder;
  });
  const {testData=false,companies,isolation='codeunit',strictOrder=false,seed=622}=p;
  valid(typeof testData==='boolean' && typeof strictOrder==='boolean' &&
    ['codeunit','test','disabled','required'].includes(isolation) && Number.isInteger(seed) && seed>=0 && seed<=2147483647,
    'Invalid test data, order, isolation or seed');
  valid(companies===undefined || (typeof companies==='string' && /^[^-\x00-\x1f][^\x00-\x1f]*$/.test(companies) &&
    (companies!=='all' || testData)), 'Invalid companies for this data profile');
  const timeout=p.testTimeoutSeconds ?? 90;
  valid(Number.isSafeInteger(timeout) && timeout>0 && timeout<=1200, 'Invalid test timeout');
  const exe=env.ALDC_AL_RUNNER, cache=env.ALDC_AL_RUNNER_CACHE;
  valid(exe && path.isAbsolute(exe) && fs.statSync(exe).isFile(), 'Set ALDC_AL_RUNNER to the absolute path of a trusted v3 binary');
  valid(cache && path.isAbsolute(cache) && fs.statSync(cache).isDirectory(), 'Set ALDC_AL_RUNNER_CACHE to a prepared absolute cache directory');
  return {file,p,apps,exe,cache,testData,companies,isolation,strictOrder,seed,timeout};
}

function verdict(r,exit,{tests,unit,seed}) {
  valid(r && r.exitCode===exit && Array.isArray(r.tests) && r.tests.length===r.total,'Inconsistent runner exit or test count');
  const seen=new Set();
  const counts={pass:0,fail:0,error:0};
  let flagged=0;
  for (const t of r.tests) {
    valid(typeof t?.name==='string' && /^Codeunit\d+\..+/i.test(t.name) && !seen.has(t.name.toLowerCase()),'Invalid or duplicate test');
    valid(Object.hasOwn(counts,t.status) && (!t.notRun || t.status==='error') && (!t.flagged || t.status==='pass'), 'Invalid test status');
    seen.add(t.name.toLowerCase());
    counts[t.status]++;
    if (t.flagged) flagged++;
    valid(!unit || t.name.toLowerCase().startsWith('codeunit'+unit+'.'),'Unexpected codeunit selection');
  }
  valid(counts.pass===r.passed && counts.fail===r.failed && counts.error===r.errors && flagged===r.flagged &&
    Number.isInteger(r.notRun) && r.notRun>=0 && r.notRun<=counts.error && Number.isInteger(r.skipped) && r.skipped>=0,
    'Inconsistent AL Runner counts');
  if (exit===6 && !r.total) return 'empty';
  valid(r.total>0 && r.seed===seed && Array.isArray(r.skippedDependencies),'Missing test results, dependency status or wrong seed');
  valid(!tests || (tests.length===seen.size && tests.every(t=>seen.has(t.toLowerCase()))),'Test selection is incomplete or unexpected');
  if (counts.fail) return 'fail';
  if (counts.error || r.skipped || flagged || r.skippedDependencies.length || r.tests.some(t=>t.stubbed || t.ranAfterRefused)) return 'incomplete';
  valid(exit===0,'Unexpected AL Runner exit '+exit);
  return 'pass';
}

function run({project='.', config, out, test, codeunit, env=process.env, spawn=spawnSync}) {
  project=path.resolve(project);
  const {file,p,apps,exe,cache,testData,companies,isolation,strictOrder,seed,timeout}=profile(project,config,env);
  const tests=test===undefined ? p.tests : [test];
  const unit=codeunit===undefined ? p.codeunit : Number(codeunit);
  valid(!(tests && unit!==undefined),'Use only one test filter');
  valid(tests===undefined || (Array.isArray(tests) && tests.length>0 &&
    tests.every(t=>typeof t==='string' && /^Codeunit[1-9]\d*\.[^\r\n\0]+$/i.test(t)) &&
    new Set(tests.map(t=>t.toLowerCase())).size===tests.length),'Invalid exact test names');
  valid(!(test!==undefined && p.tests!==undefined),'Use an unfiltered profile for an exact test override');
  valid(!(codeunit!==undefined && p.codeunit!==undefined),'Use an unfiltered profile for a codeunit override');
  valid(unit===undefined || (Number.isSafeInteger(unit) && unit>0 && unit<=2147483647),'Invalid codeunit filter');
  const opts={cwd:project, encoding:'utf8', windowsHide:true, shell:false, timeout:1200000, maxBuffer:64<<20};
  const check=spawn(exe,['--version'],{...opts,timeout:15000});
  const version=check.stdout?.split(/\r?\n/)[0].trim();
  valid(check.status===0 && version?.split(/\s+/)[0]==='al-runner' && version.split(/\s+/)[1]===p.version,
    'AL Runner version mismatch, expected '+p.version+' (received '+(version || check.error?.message || 'no version')+')');
  const parent=path.resolve(project,out || os.tmpdir());
  fs.mkdirSync(parent,{recursive:true});
  const dir=fs.mkdtempSync(path.join(parent,'al-test-'));
  const output=path.join(dir,'result.json'), junit=path.join(dir,'result.xml');
  const args=['test',...apps,'--cache-dir',cache,'--no-download','--bc-version',p.bcVersion,
    testData?'--test-data':'--no-test-data','--isolation',isolation,'--seed',String(seed),'--test-timeout-secs',String(timeout),
    ...(companies?['--companies',companies]:[]),...(strictOrder?['--strict-order']:[]),
    ...(tests?tests.flatMap(t=>['--test-exact',t]):[]),...(unit?['--codeunit',String(unit)]:[]),
    ...(unit || tests?['--run-selected-only']:[]),'--junit',junit,'--output-json='+output];
  const inputs=testInputs(project);
  const meta={type:'simulation',runner:'AL Runner',version,dir,inputs,config:file,profileHash:hash(JSON.stringify(p)),args,
    exe, binaryHash:hash(fs.readFileSync(exe)),started:new Date().toISOString()};
  const save=()=>fs.writeFileSync(path.join(dir,'run.json'),JSON.stringify(meta,null,2)+'\n');
  save();
  const result=spawn(exe,args,opts);
  meta.exit=result.status;
  fs.writeFileSync(path.join(dir,'stdout.txt'),result.stdout || '');
  fs.writeFileSync(path.join(dir,'stderr.txt'),result.stderr || result.error?.message || '');
  try {
    valid(!result.error && result.status!==null && fs.existsSync(output) && fs.statSync(output).size>0,
      result.error?.message || 'AL Runner produced no JSON, exit '+result.status);
    const r=json(output);
    meta.outcome=verdict(r,result.status,{tests,unit,seed});
    valid(meta.outcome==='empty' || (fs.existsSync(junit) && fs.statSync(junit).size>0),'Missing JUnit report');
    valid(inputs===testInputs(project) && meta.profileHash===hash(JSON.stringify(json(file))), 'Test inputs changed during execution');
    meta.counts={total:r.total,passed:r.passed-r.flagged,flagged:r.flagged,failed:r.failed,notRun:r.notRun,errors:r.errors-r.notRun,skipped:r.skipped};
    meta.jsonHash=hash(fs.readFileSync(output));
    if(fs.existsSync(junit))meta.junitHash=hash(fs.readFileSync(junit));
    save();
    return meta;
  } catch(e) {
    meta.outcome='invalid'; meta.error=e.message; save();
    throw Error(e.message+' (evidence '+dir+')');
  }
}

function assertCurrent(project, meta) {
  valid(meta?.outcome==='pass' && meta.inputs===testInputs(project) &&
    meta.profileHash===hash(JSON.stringify(json(meta.config))) &&
    meta.binaryHash===hash(fs.readFileSync(meta.exe)) &&
    meta.jsonHash===hash(fs.readFileSync(path.join(meta.dir,'result.json'))) &&
    meta.junitHash===hash(fs.readFileSync(path.join(meta.dir,'result.xml'))) &&
    JSON.stringify(meta)===JSON.stringify(json(path.join(meta.dir,'run.json'))),
    'AL Runner inputs, binary or evidence changed');
}

function main(args) {
  const names={'--project':'project','--config':'config','--test-exact':'test','--codeunit':'codeunit','--out':'out'};
  const opts={};
  while(args.length) {
    const option=args.shift(),value=args.shift();
    valid(Object.hasOwn(names,option) && value && !value.startsWith('--') && !Object.hasOwn(opts,names[option]), 'Invalid or missing option '+option);
    opts[names[option]]=value;
  }
  const r=run(opts);
  console.log(JSON.stringify(r));
  return r.outcome==='pass'?0:r.outcome==='fail'?1:r.outcome==='empty'?6:7;
}
module.exports={run,verdict,profile,assertCurrent,main};
if(require.main===module){
  try {process.exitCode=main(process.argv.slice(2));}
  catch(e){console.error('al-test: '+e.message);process.exitCode=3;}
}
