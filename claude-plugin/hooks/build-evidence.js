'use strict';
// Optional, explicitly scoped build receipts. Never promote a child state or
// an old last-report.json to a successful repository build.
const fs = require('node:fs'), path = require('node:path');
const {spawnSync} = require('node:child_process');
const {hash,json,slash,state,valid,local,scope,fingerprint} = require('../tools/tickets/build-inputs');

function packageHash(target) {
  const file = local(target.root,target.t.package);
  valid(fs.lstatSync(file,{throwIfNoEntry:false})?.isFile(),'Missing package output for '+target.t.project);
  return hash(fs.readFileSync(file));
}

function save(target,receipt) {
  fs.mkdirSync(path.dirname(target.file),{recursive:true});
  const temp = target.file+'.'+process.pid+'.tmp';
  const checksum = hash(JSON.stringify(receipt));
  fs.writeFileSync(temp,JSON.stringify({...receipt,checksum},null,2)+'\n',{flag:'wx'});
  fs.renameSync(temp,target.file);
}

function capture(cwd, rootName, variant, verify) {
  const group = scope(cwd)?.filter(({t})=>t.root===rootName && t.variant===variant);
  valid(group?.length,'Unknown build graph or variant');
  const root = group[0].root;
  valid(group.every(x=>x.t.bcMajor===group[0].t.bcMajor),'A graph variant must use one BC major');
  const started = Date.now();
  for (const target of group) save(target,{status:'not-run',reason:'Build incomplete'});
  const before = group.map(fingerprint);
  const packages = group.filter(target=>target.t.package);
  if (!packages.length) return runVerifier(cwd,group,before,started,verify,{});
  const staging = local(root,state);
  fs.mkdirSync(staging,{recursive:true});
  const dir = fs.mkdtempSync(path.join(staging,'capture-'));
  try {
    const outputs = Object.fromEntries(packages.map(({t},i)=>[t.project,path.join(dir,i+'.app')]));
    return runVerifier(cwd,group,before,started,verify,outputs);
  } finally { fs.rmSync(dir,{recursive:true,force:true}); }
}

function runVerifier(cwd,group,before,started,verify,outputs) {
  const {root,t:{variant}} = group[0];
  const command = path.resolve(verify);
  const verifier = hash(fs.readFileSync(command));
  const run = spawnSync(process.execPath,[command,'--root',root,'--json'],{
    cwd:root,encoding:'utf8',windowsHide:true,timeout:20*60e3,maxBuffer:64<<20,
    env:{...process.env,ALDC_BUILD_OUTPUTS:JSON.stringify(outputs),ALDC_BUILD_VARIANT:variant,ALDC_BUILD_BC_MAJOR:String(group[0].t.bcMajor)},
  });
  const commit = spawnSync('git',['rev-parse','HEAD'],{cwd,encoding:'utf8',windowsHide:true});
  const report = (()=>{ try { return JSON.parse(run.stdout); } catch { return {}; } })();
  const receipts = group.map((target,i)=>{
    const {dir,t} = target;
    try {
      valid(run.status===0 && report.status==='green','Verifier failed or reported a non-green build');
      valid(path.resolve(report.root)===root && report.bcMajor===t.bcMajor,'Wrong graph or BC version');
      valid((report.variant===undefined && !target.needsVariant) || report.variant===variant,'Wrong or missing variant');
      valid(report.compiler?.version && (!t.compilerVersion || report.compiler.version===t.compilerVersion),'Wrong compiler');
      const manifest = json(local(dir,'app.json'));
      const rows = report.projects.filter(p=>slash(p.project)===t.project);
      const p = rows[0];
      valid(rows.length===1 && manifest.id && manifest.version && manifest.name && p.name===manifest.name,'Missing or ambiguous project');
      valid(!p.skipped && p.exitCode===0 && Array.isArray(p.errors) && !p.errors.length &&
        !p.analyzers?.missing && (t.analyzers || []).every(a=>p.analyzers?.names?.includes(a)),'Project failed, skipped or missing analyzers');
      valid(p.symbolsFrom==='.alpackages' || t.inputs?.length,'Declare nonstandard symbol inputs');
      valid(before[i]===fingerprint(target),'Inputs changed while compiling');
      let symbols, digest;
      if (t.package) {
        // A path reserved for this invocation also permits deterministic builds
        // which legitimately emit the same bytes as the previous build.
        const staged = {...target,t:{...t,package:slash(path.relative(root,outputs[t.project]))}};
        digest = packageHash(staged);
        symbols = require('./compiled-symbols').read(staged,manifest);
        valid(digest===packageHash(staged),'Package changed during inspection');
        const destination = local(root,t.package);
        fs.mkdirSync(path.dirname(destination),{recursive:true});
        fs.renameSync(outputs[t.project],destination);
        valid(packageHash(target)===digest,'Package changed during publication');
      }
      return {status:'green',at:new Date().toISOString(),started,inputs:before[i],verifier,reportedVariant:report.variant,
        commit:commit.status===0?commit.stdout.trim():null,appId:manifest.id,version:manifest.version,
        compiler:report.compiler,level:report.level,analyzers:p.analyzers,warnings:p.warnings?.length,
        packageHash:digest,symbols};
    } catch (e) { return {status:'red',reason:e.message}; }
  });
  for (const [i,target] of group.entries()) save(target,receipts[i]);
  return receipts;
}

// A failed Verify invocation can replace the last report without updating history.
function newerReportFailure(root, at) {
  try {
    const report = local(root,state+'/last-report.json');
    if (fs.existsSync(report) && fs.statSync(report).mtimeMs>at+1 && json(report).status!=='green')
      return {status:'red',reason:'Newer Verify report is not green'};
  } catch { return {status:'stale',reason:'Cannot verify latest build report'}; }
  return null;
}

function inspect(target) {
  const {t,file,root} = target;
  if (!fs.existsSync(file)) return {status:'missing'};
  try {
    const {checksum,...receipt} = json(file);
    valid(checksum===hash(JSON.stringify(receipt)),'Edited or incomplete build receipt');
    if (['red','not-run'].includes(receipt.status)) return receipt;
    valid(receipt.status==='green' && receipt.compiler?.version && Number.isFinite(Date.parse(receipt.at)) &&
      receipt.inputs===fingerprint(target),'Missing receipt or changed graph inputs');
    valid(!target.needsVariant || receipt.reportedVariant===t.variant,'Variant not attested');
    const manifest = json(local(target.dir,'app.json'));
    valid(receipt.appId===manifest.id && receipt.version===manifest.version,'Application identity mismatch');
    const latest = local(root,state+'/state.json');
    if (fs.existsSync(latest)) {
      const last = json(latest).history?.at(-1);
      if (last && last.status!=='green' && Date.parse(last.at)>Date.parse(receipt.at))
        return {status:'red',reason:'Newer Verify failure'};
    }
    const failure = newerReportFailure(root,Date.parse(receipt.at));
    if (failure) return failure;
    if (t.package) {
      valid(receipt.packageHash && receipt.packageHash===packageHash(target),'Package changed or missing');
      const actual = require('./compiled-symbols').read(target,manifest);
      valid(JSON.stringify(actual)===JSON.stringify(receipt.symbols),'Compiled metadata mismatch');
    } else valid(!receipt.symbols,'Unbound compiled metadata');
    return receipt;
  } catch (e) { return {status:'stale',reason:e.message}; }
}

function aggregate(cwd) {
  try {
    const selected = scope(cwd);
    if (!selected) return null;
    const targets = selected.map(target=>({...target.t,...inspect(target)}));
    const states = new Set(targets.map(r=>r.status));
    const status = states.has('red') ? 'red' : states.has('stale') ? 'stale' :
      states.size===1 ? targets[0].status : 'partial';
    const missing = targets.filter(t=>t.status!=='green').map(t=>
      t.root+'/'+t.project+' '+t.variant+' BC'+t.bcMajor+' '+t.status+(t.reason?' ('+t.reason+')':''));
    return {status,targets,...(missing.length?{reason:status+': '+missing.join(', ')}:{})};
  } catch (e) { return {status:'stale',reason:'Invalid aldc.build.json: '+e.message}; }
}
module.exports = { aggregate, capture, newerReportFailure };
