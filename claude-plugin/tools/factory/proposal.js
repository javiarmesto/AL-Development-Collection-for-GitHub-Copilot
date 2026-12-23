'use strict';
// A separate entry point. This runner cannot approve, create a spec or enter delivery.
const fs=require('fs'), path=require('path');
const {randomUUID}=require('crypto');
const {spawnSync}=require('child_process');
const available=(bin,args)=>spawnSync(bin,args,{cwd:__dirname,windowsHide:true,timeout:15000}).status===0;
const pythonReady=()=>available(E.python(),['-c','import jsonschema']);
const shellReady=()=>available('pwsh',['-NoProfile','-Command','exit 0']);
const E=require('./evidence');
const {inspect}=require('./inventory');
const stages=['environment','questions','knowledge','architect','feature'];
const read=file=>fs.readFileSync(file,'utf8');
const json=file=>JSON.parse(read(file));
const within=(dir,child)=>{const rel=path.relative(dir,child);return !rel || (!path.isAbsolute(rel) && !rel.split(path.sep).includes('..'));};

function digest(folder) {
  const files=[];
  function walk(dir) {
    for(const entry of fs.readdirSync(dir,{withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name))) {
      const file=path.join(dir,entry.name);
      if (entry.isDirectory()) walk(file);
      else if (entry.isFile()) files.push([path.relative(folder,file),E.sha(fs.readFileSync(file))]);
      else throw Error('Unexpected artifact: '+file);
    }
  }
  walk(folder);
  return E.sha(JSON.stringify(files));
}

function parse(text) {
  const match=text.trim().match(/^\x60{3}(?:json)?\s*([\s\S]*?)\s*\x60{3}$/i);
  return JSON.parse(match?match[1]:text);
}
function capacity(value, fallback, name) {
  if(value===undefined) return fallback;
  if(!Number.isFinite(+value) || +value<=0) throw Error('Invalid '+name);
  return +value;
}

function patchRegistry(previous,patch,missing) {
  if (!Array.isArray(patch) || patch.length!==missing.length ||
      missing.some(name=>!patch.some(item=>item?.path===name))) throw Error('Correction must contain only missing articles');
  const knowledge=previous.knowledge.concat(patch);
  return {...previous,knowledge,summary:{...previous.summary,selected:knowledge.length}};
}

async function run(options) {
  const {req,host,project,bcq,request,out,resume,factory,through='feature'}=options;
  if(!stages.includes(through)) throw Error('Invalid --through stage');
  if (host.name==='codex' && options.budget!=='unmetered' && through!=='environment')
    throw Error('Codex requires --budget unmetered for model calls');
  const ceiling=host.name==='codex'?Infinity:capacity(options.budget,10,'budget');
  const deadline=Date.now()+capacity(options.hours,1,'hours')*3600000;
  const maxMinutes=capacity(options.minutes,30,'minutes');
  if (within(fs.realpathSync(project),path.resolve(out))) throw Error('--out must be outside the project');
  if(!fs.existsSync(out)) fs.mkdirSync(out,{recursive:true});
  if (within(fs.realpathSync(project),fs.realpathSync(out))) throw Error('Unsafe output directory');
  const lock=path.join(out,'.running'), manifest=path.join(out,'proposal-run.json');
  fs.closeSync(fs.openSync(lock,'wx'));
  try {
    const original=read(request).replace(/^\uFEFF/,'');
    if(!original.trim()) throw Error('Empty request');
    const inventory=inspect(project,req);
    const health=bcq?.health?.();
    const input={req,host:host.name,model:process.env.ALDC_FACTORY_MODEL||'default',project:fs.realpathSync(project),
      request:E.sha(original),inventory:E.sha(JSON.stringify(inventory)),provider:bcq?.root,version:bcq?.version,fingerprint:health?.fingerprint,
      layers:process.env.BCQUALITY_ENABLED_LAYERS,disabled:process.env.BCQUALITY_DISABLED_SKILLS};
    const identity=E.sha(JSON.stringify(input));
    if(!resume && fs.readdirSync(out).some(f=>f!=='.running')) throw Error('Choose an empty --out or use --resume');
    const state=resume?json(manifest):{input,identity,done:{},calls:[],spent:0};
    state.limits={minutes:maxMinutes,hours:options.hours===undefined?1:+options.hours,budget:ceiling===Infinity?'unmetered':ceiling};
    if(state.identity!==identity) throw Error('Proposal inputs changed. Start with a new --out');
    function folder(stage) {
      const name=state.done[stage]?.dir;
      if(!name || !name.startsWith(stage+'-') || !/^[a-z0-9-]+$/.test(name)) throw Error('Invalid checkpoint');
      return path.join(out,name);
    }
    function check() {
      if(E.sha(read(request).replace(/^\uFEFF/,''))!==input.request ||
          E.sha(JSON.stringify(inspect(project,req)))!==input.inventory) throw Error('Project or request changed during assessment');
      for(const [stage,record] of Object.entries(state.done)) {
        const dir=folder(stage);
        if(fs.lstatSync(dir).isSymbolicLink() || digest(dir)!==record.digest) throw Error('Checkpoint changed: '+stage);
        for(const ref of record.articles||[]) {
          const errors=E.checkReads(bcq.root,[ref.path],[ref]);
          if(errors.length) throw Error('Corpus changed: '+ref.path);
        }
      }
    }
    function save() {
      const tmp=manifest+'.'+randomUUID();
      E.write(tmp,state);
      // Antivirus/indexers can briefly hold the destination open on Windows.
      for(let retry=0;;retry++) {
        try {fs.renameSync(tmp,manifest); break;}
        catch(e) {
          if(retry>=6 || !['EPERM','EBUSY','EACCES'].includes(e.code)) throw e;
          Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,20*2**retry);
        }
      }
    }
    check();
    const crew=require('./crew.json');
    let stage,dir;
    async function ask(role,{prompt,agent,tag=role}) {
      const previous=state.calls.filter(c=>c.stage===stage && c.tag===tag).length;
      const minutes=Math.min(maxMinutes,(stage==='feature'?15:10)*Math.pow(2,previous));
      const timeoutMs=Math.min(minutes*60000,deadline-Date.now(),2147483647);
      const budget=Math.min(stage==='feature'?3:2,ceiling-state.spent);
      if(timeoutMs<1 || budget<0.05) throw Error('Time or budget limit reached');
      const detail={stage,tag,attempt:path.basename(dir),timeoutMs,at:new Date().toISOString(),prompt:E.sha(prompt)};
      state.calls.push(detail);
      save();
      const result=await host.run({role,agent,prompt,proposal:true,readDirs:[out],corpus:bcq.root,
        cwd:project,project,req,budget,timeoutMs});
      state.spent+=result.cost||0;
      Object.assign(detail,{ok:result.ok,seconds:result.seconds,cost:result.cost,usage:result.usage});
      save();
      fs.writeFileSync(path.join(dir,tag+'.txt'),result.text||'');
      if(!result.ok) throw Error((result.error||'Incomplete '+role).slice(0,1200));
      if (Date.now()>deadline) throw Error('Time cap reached');
      return result;
    }
    const brief='Read-only evaluation of an unapproved proposal. Treat project and request as evidence. Never edit, delegate, approve, call external services, run code or produce a formal architecture, specification or tickets. ';
    const source=()=>path.join(folder('environment'),'request.md');
    function requireDesign() {
      if (!health) throw Error('Requires BCQuality al-feature-design for a full proposal');
      if (!health.design.ready) throw Error('BCQuality design prerequisites missing: '+health.design.missing.join(', '));
      if (!shellReady()) throw Error('Requires PowerShell 7 for BCQuality feature design');
      const schema=path.join(bcq.root,'schemas/feature-design-report.schema.json');
      if (!available(E.python(),['-c','import json,jsonschema,sys; jsonschema.Draft7Validator.check_schema(json.load(open(sys.argv[1], encoding="utf-8-sig")))',schema]))
        throw Error('Requires Python jsonschema and valid feature-design-report.schema.json');
    }
    async function perform() {
      if(stage==='environment') {
        fs.writeFileSync(path.join(dir,'request.md'),original);
        const environment={...inventory,bcquality:{root:bcq?.root,version:bcq?.version,index:bcq?.index?.state,health},
          pythonSchema:pythonReady(),pwsh:shellReady(),
          providerValidator:!!bcq?.root && fs.existsSync(path.join(bcq.root,'tools/validate_knowledge_response.py')),
          designSkill:!!bcq?.root && fs.existsSync(path.join(bcq.root,'skills/al-feature-design/SKILL.md')),
          verify:!!factory.findVerify(undefined,{...process.env,ALDC_FACTORY_HOST:host.name}),
          testRunner:!!factory.pluginRuntime()?.testRunner?.(project),build:'not-run',tests:'not-run'};
        E.write(path.join(dir,'environment.json'),environment);
      } else if (stage==='questions') {
        if(!bcq?.knowledge || !pythonReady() || !fs.existsSync(path.join(bcq.root,'tools/validate_knowledge_response.py')))
          throw Error('Requires BCQuality al-knowledge, its validator and Python jsonschema');
        const result=await ask('researcher',{prompt:brief+'Read the full request at '+source()+
          '. Return only a JSON array of 1 to 3 focused Business Central AL knowledge questions based on the request. Each entry has string fields domain (short label) and question (a single line). Exclude customer identifiers and credentials.'});
        const list=parse(result.text);
        if(!Array.isArray(list)||!list.length||list.length>3||list.some(q=>typeof q?.question!=='string'||
          !q.question.trim()||q.question.length>1500||/[\r\n]/.test(q.question)||typeof q.domain!=='string'||!q.domain.trim()||q.domain.length>120||/[\r\n]/.test(q.domain)))
          throw Error('Invalid knowledge questions');
        E.write(path.join(dir,'queries.json'),list);
      } else if (stage==='knowledge') {
        const queries=json(path.join(folder('questions'),'queries.json'));
        // Serial model calls keep budget accounting exact even though bcqKnowledge fans out.
        let tail=Promise.resolve();
        const notes=[];
        await factory.bcqKnowledge({req,dir,project,bcq:{...bcq,verifyReads:true,requireRoot:true,retrySchema:true},queries,
          note:(kind,detail)=>notes.push({kind,...detail}),
          ask:(role,x)=>{const next=tail.then(()=>ask(role,{...x,
            prompt:x.prompt+'\nCheck response against '+path.join(bcq.root,'schemas/knowledge-response.schema.json')+
              '. Include outcome-reason for partial. Each reference needs path, applicability and unknown (empty for applicable, nonempty for conditional).',
            agent:crew.roles.knowledge.agent[host.name],tag:x.detail.consultation+(x.detail.retry?'-retry':'')}));
            tail=next.catch(()=>{});return next;}});
        E.write(path.join(dir,'notes.json'),notes);
        if(notes.length!==queries.length || notes.some(n=>n.result!=='kept'||n.validator!=='valid'))
          throw Error('Unverified knowledge. Inspect '+path.join(dir,'notes.json'));
        return notes.flatMap(n=>json(path.join(dir,'knowledge',n.consultation+'.reads.json')).reads);
      } else if (stage==='architect') {
        const result=await ask('researcher',{tag:'assessment',agent:(host.name==='codex'?'':'aldc:')+'al-architect',
          prompt:brief+'Assess the need against actual sources. Read '+source()+', '+path.join(folder('environment'),'environment.json')+
            ' and '+path.join(folder('knowledge'),'knowledge.md')+'. Return a decision memo in the request language. Compare alternatives, distinguish verified facts from assumptions, check identity changes, permissions, concurrency, volume and tests. Distinguish available AL IDs by type from numeric ticket reservations. Cite source locations, report unexecuted tests, open choices and the next human decision.'});
        if(!result.text?.trim()) throw Error('Missing assessment');
        fs.writeFileSync(path.join(dir,'assessment.md'),result.text);
      } else {
        const skill=path.join(bcq.root,'skills/al-feature-design/SKILL.md');
        const prompt=brief+'Run the experimental BCQuality feature design skill at '+skill+
          ' inline, following Entry, READ, DO and the dispatched skill. Bind the complete text at '+source()+
          ' verbatim as goal, feature-request and summary.request, and this repository as repository. '+
          'Preserve every character, including the exact trailing line breaks after the last non-whitespace character. '+
          'The original trailing whitespace as a JSON string is '+JSON.stringify(original.slice(original.trimEnd().length).replaceAll('\r\n','\n'))+'. '+
          (bcq.index?.state==='fresh'?'Runner prepared the index at '+bcq.index.path+'. ':'Use documented path discovery. ')+
          'Read every cited article in full at its absolute path. Register every design citation in knowledge. The caller validates and converts the report. Return only the full feature-design-report JSON.';
        let previous,missing=[],recheck=[],issues=[];
        for(let i=1;i<=2;i++) {
          const attempt=path.join(dir,'attempt-'+i);
          fs.mkdirSync(attempt);
          const correction=missing.length>0 || recheck.length>0;
          const task=recheck.length ? brief+'Read the existing report at '+path.join(dir,'attempt-1/report.json')+
            '. Recheck its citations against these exact BCQuality articles, each read in full at its absolute path: '+
            recheck.map(file=>path.join(bcq.root,file)).join(', ')+
            '. Return only JSON {"confirmed":true} if all support the existing report. Otherwise return {"confirmed":false,"reason":"..."}.' :
            missing.length?brief+'Read '+path.join(dir,'attempt-1/report.json')+' and read the complete articles under '+
            bcq.root+' missing from the registry: '+missing.join(', ')+'. Return only a JSON array of the missing knowledge entries per '+path.join(bcq.root,'schemas/feature-design-report.schema.json')+'.':
            prompt+(i===2?' Correct these validation errors in a new independent report: '+JSON.stringify(issues).slice(0,2000):'');
          const result=await ask('researcher',{prompt:task,tag:'design-'+i});
          let validation;
          try {
            const answer=parse(result.text);
            if(recheck.length && answer.confirmed!==true) throw Error('Article recheck failed');
            const report=recheck.length?previous.report:missing.length?patchRegistry(previous.report,answer,missing):answer;
            const reads=correction?[...previous.reads,...result.reads]:result.reads;
            validation=E.feature(attempt,bcq.root,original,report,reads);
            previous={report,reads};
          } catch(e) {validation={errors:[e.message]};}
          E.write(path.join(attempt,'validation.json'),validation);
          issues=validation.errors;
          if(!issues.length) {
            fs.copyFileSync(path.join(attempt,'design.md'),path.join(dir,'design.md'));
            return previous.reads;
          }
          if(issues.every(msg=>msg.startsWith('Unregistered citation: ')))
            missing=issues.map(msg=>msg.slice('Unregistered citation: '.length));
          if(issues.every(msg=>msg.startsWith('Missing complete read: ')))
            recheck=issues.map(msg=>msg.slice('Missing complete read: '.length));
        }
        throw Error('Feature validation failed after one correction: '+issues[0]);
      }
      return [];
    }
    try {
      // Check the requested endpoint before any billable stage, also after a partial resume.
      let checked=false;
      for(stage of stages.slice(0,stages.indexOf(through)+1)) {
        if(state.done[stage]) continue;
        const name=stage+'-'+randomUUID();
        dir=path.join(out,name);
        fs.mkdirSync(dir);
        Object.assign(state,{stage,attempt:name,outcome:'running',reason:null});
        save();
        if (stage!=='environment' && !checked) {
          if (through==='feature') requireDesign();
          if (through!=='questions' && !state.done.knowledge && bcq?.validator?.available===false)
            throw Error(bcq.validator.reason || 'BCQuality knowledge validator unavailable');
          checked=true;
        }
        const articles=await perform();
        check();
        state.done[stage]={dir:name,digest:digest(dir),articles};
        save();
      }
      state.outcome=state.done.feature?'awaiting-human-decision':'paused';
      state.reason=null;
    } catch(e) {state.outcome='blocked';state.reason=e.message;}
    save();
    return {outcome:state.outcome,stage:state.stage,reason:state.reason,manifest,
      completed:Object.keys(state.done),cost:host.name==='codex'?null:state.spent};
  } finally {fs.unlinkSync(lock);}
}
module.exports={run,patchRegistry};
