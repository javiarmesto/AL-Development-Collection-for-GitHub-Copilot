'use strict';
// Consume host tool events, never assistant messages or a model's articlesRead list.
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const {spawnSync} = require('child_process');
const sha = data => crypto.createHash('sha256').update(data).digest('hex');
const write = (file, value) => fs.writeFileSync(file, JSON.stringify(value, null, 2) + '\n');
const slash = s => s.replaceAll('\\','/');
function article(root, name) {
  if (typeof name !== 'string' || !/^(?:community|microsoft|custom)\/knowledge\/[\w./-]+\.md$/.test(name) ||
      name.split('/').some(s=>!s || s==='.' || s==='..')) throw Error('Invalid article path: '+name);
  const file = path.resolve(root, name);
  if (fs.realpathSync(file) !== path.join(fs.realpathSync(root), name)) throw Error('Unexpected article target: '+name);
  return fs.readFileSync(file);
}

function events(stdout) {
  const rows = [];
  for (const line of stdout.split(/\r?\n/)) {
    if (line.startsWith('{')) try { rows.push(JSON.parse(line)); } catch { /* diagnostic */ }
  }
  return rows;
}

// Only transport newlines may be reversed. No lossy punctuation substitutions.
function collect(host, rows, root) {
  const seen = new Map(), pending = new Map();
  if (!root) return [];
  function observe(source, body, id) {
    if (typeof source !== 'string' || typeof body !== 'string' || !body) return;
    const prefix = slash(path.resolve(root)) + '/';
    for (const hit of slash(source).replace(/["']/g,'').replace(/\/{2,}/g,'/').split(prefix).slice(1)) {
      const name = hit.match(/^(?:community|microsoft|custom)\/knowledge\/[\w./-]+\.md\b/)?.[0];
      if (!name || seen.has(name)) continue;
      let bytes;
      try { bytes = article(root,name); } catch { continue; }
      const text = bytes.toString('utf8');
      if (!text.trim() || !Buffer.from(text).equals(bytes)) continue;
      const lf = text.replaceAll('\r\n','\n');
      const exact = body.includes(text);
      if (!exact && !(lf.replaceAll('\n','\r\n')===text && body.includes(lf)) &&
          !(text===lf && body.includes(lf.replaceAll('\n','\r\n')))) continue;
      seen.set(name,{path:name, complete:true, bytes:bytes.length, sha256:sha(bytes), tool:id,
        transport:exact?'exact':'line-endings'});
    }
  }
  for (const row of rows) {
    if (host==='claude' && row?.type==='user') {
      const f = row.tool_use_result?.file;
      if (f?.startLine===1 && f.numLines===f.totalLines) observe(f.filePath, f.content, row.uuid);
    }
    if (host==='copilot') {
      const d = row?.data;
      if (row?.type==='tool.execution_start' && d?.toolName==='view' && d.toolCallId)
        pending.set(d.toolCallId,d.arguments?.path);
      if (row?.type==='tool.execution_complete' && d?.success===true)
        observe(pending.get(d.toolCallId),d.result?.content,d.toolCallId);
    }
    if (host==='codex' && row?.type==='item.completed') {
      const x = row.item;
      if (x?.type==='command_execution' && x.status==='completed' && x.exit_code===0 &&
          /\b(?:rg|Get-Content|cat)\s/i.test(x.command))
        observe(x.command,x.aggregated_output,x.id);
    }
  }
  return [...seen.values()];
}

function checkReads(root, names, reads) {
  const errors = [];
  for (const name of new Set(names)) {
    try {
      const b = article(root,name);
      if (!reads.some(r=>r.path===name && r.complete===true && r.sha256===sha(b) && r.bytes===b.length))
        errors.push('Missing complete read: '+name);
    } catch { errors.push('Missing or unsafe article: '+name); }
  }
  return errors;
}

function execute(cmd,args,cwd) {
  const r = spawnSync(cmd,args,{cwd,encoding:'utf8',timeout:60000,windowsHide:true,maxBuffer:4<<20});
  if (r.error || r.status!==0) throw Error((r.error?.message || r.stderr || r.stdout || cmd+' failed').slice(0,1200));
  return r.stdout;
}
const python = () => process.env.ALDC_PYTHON || (process.platform==='win32'?'python':'python3');
// Use the very same executable, working directory and validator imports as
// the real check. A missing optional dependency must not cost a consultation.
function knowledgeReadiness(root) {
  const script=path.join(root,'tools/validate_knowledge_response.py');
  try {
    if (!fs.existsSync(script)) throw Error('missing validate_knowledge_response.py');
    JSON.parse(fs.readFileSync(path.join(root,'schemas/knowledge-response.schema.json'),'utf8').replace(/^\uFEFF/,''));
    const res=spawnSync(python(),[script,'--help'],{cwd:root,encoding:'utf8',timeout:10000,windowsHide:true});
    if (res.error || res.status!==0) throw Error(res.error?.message || res.stderr?.trim().split(/\r?\n/).at(-1) || 'validator unavailable');
    return {available:true,python:python()};
  } catch (e) {
    return {available:false,python:python(),reason:'BCQuality knowledge validator unavailable. Check ALDC_PYTHON and jsonschema. '+e.message.slice(0,240)};
  }
}

function schemaOnly(validation) {
  if (validation?.provider!=='failed' || validation.errors.length!==1) return false;
  try {
    const {valid,errors}=JSON.parse(validation.errors[0]);
    return valid===false && Array.isArray(errors) && errors.length>0 &&
      errors.every(e=>typeof e==='string' && e.startsWith('Schema:'));
  } catch { return false; }
}

function knowledge(dir, id, question, response, root, reads) {
  const runId = crypto.randomUUID(), file = path.join(dir,id);
  const evidence = {runId, questionSha256:sha(question), reads};
  write(file+'.reads.json',evidence);
  write(file+'.response.json',response);
  fs.writeFileSync(file+'.question.txt',question);
  const errors = checkReads(root,response.references.map(x=>x.path),reads);
  const validator = path.join(root,'tools/validate_knowledge_response.py');
  let provider = 'unavailable';
  if (fs.existsSync(validator)) {
    provider='failed';
    try {
      const args=[validator,file+'.response.json','--root',root,'--question-file',file+'.question.txt',
        '--run-id',runId,'--read-evidence',file+'.reads.json'];
      if (process.env.BCQUALITY_ENABLED_LAYERS) args.push('--enabled-layers',...process.env.BCQUALITY_ENABLED_LAYERS.split(',').map(x=>x.trim()).filter(Boolean));
      if (JSON.parse(execute(python(),args,root)).valid!==true) throw Error('BCQuality rejected response');
      provider='valid';
    } catch(e) {errors.push(e.message);}
  }
  else errors.push('BCQuality knowledge validator unavailable');
  return {runId,provider,errors};
}

// The JSON schema alone cannot express cross-references between design elements.
function registry(request,report) {
  const errors=[];
  const normalize=s=>s.replaceAll('\r\n','\n');
  if (normalize(report.summary.request)!==normalize(request)) errors.push('Original request mismatch');
  if (!['completed','partial'].includes(report.outcome)) errors.push('Design outcome: '+report.outcome);
  const names=report.knowledge.map(k=>k.path);
  if (!names.length || names.length!==new Set(names).size || names.length!==report.summary.selected)
    errors.push('Invalid article registry or selected count');
  const used=new Set(Object.values(report.design).flatMap(rows=>rows.flatMap(row=>row.knowledge||[])));
  for (const name of used) if (!names.includes(name)) errors.push('Unregistered citation: '+name);
  return {errors,names,unused:names.filter(name=>!used.has(name))};
}

function feature(dir, root, request, report, reads) {
  const file = path.join(dir,'report.json');
  write(file,report);
  write(path.join(dir,'reads.json'),reads);
  const errors=[];
  try {
    execute(python(),['-c',[
      'import sys,json,jsonschema',
      'def read(p): return json.load(open(p, encoding="utf-8-sig"))',
      'jsonschema.Draft7Validator(read(sys.argv[1])).validate(read(sys.argv[2]))'
    ].join('\n'),path.join(root,'schemas/feature-design-report.schema.json'),file],root);
    const {names,unused,errors:problems}=registry(request,report);
    errors.push(...problems,...checkReads(root,names,reads));
    if (!errors.length) execute('pwsh',['-NoProfile','-File',path.join(root,'tools/ConvertTo-FeatureDesignMarkdown.ps1'),
      '-ReportPath',file,'-OutputPath',path.join(dir,'design.md')],root);
    if (!errors.length && !fs.readFileSync(path.join(dir,'design.md'),'utf8').trim()) errors.push('Empty design');
    return {errors,unused,references:names.length,outcome:report.outcome};
  } catch(e) {return {errors:[...errors,e.message]};}
}
module.exports={sha,write,events,collect,checkReads,knowledge,knowledgeReadiness,schemaOnly,registry,feature,execute,python};
