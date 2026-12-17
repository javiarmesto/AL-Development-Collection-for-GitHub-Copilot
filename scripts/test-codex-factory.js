'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), os = require('node:os');
const { execFileSync, spawnSync } = require('node:child_process');
const plugin = path.resolve(__dirname,'../claude-plugin');
const { initialize } = require('../claude-plugin/scripts/init');
const factory = require('../claude-plugin/tools/factory/factory');
const codex = require('../claude-plugin/tools/factory/hosts/codex');
const { check } = require('../claude-plugin/scripts/check-codex');
function fixture(t) {
  const cwd = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(),'aldc codex git-')));
  t.after(()=>fs.rmSync(cwd,{recursive:true,force:true,maxRetries:10,retryDelay:200}));
  const git = (...args) => execFileSync('git',args,{cwd,encoding:'utf8'}).trim();
  const write = (rel,body) => {const p=path.join(cwd,rel);fs.mkdirSync(path.dirname(p),{recursive:true});fs.writeFileSync(p,body);};
  git('init','-q','-b','main');
  write('.gitignore','.alpackages/\n*.app\n');
  write('App/app.json',JSON.stringify({id:'20278833-530e-4e78-b1c2-9b530400ec97', name:'ALDC sample',version:'1.0.0.0',publisher:'ALDC',runtime:'16.0',application:'28.0.0.0',platform:'28.0.0.0',idRanges:[{from:50100,to:50149}]}));
  write('App/src/.gitkeep','');
  git('add','.');git('-c','user.name=ALDC','-c','user.email=test@localhost','commit','-qm','Initial');
  return {cwd,git,write};
}

test('invalid, failed or empty answers never count as a successful review',()=>{
  const stream = ['{"type":"thread.started","thread_id":"a"}','{"type":"item.completed","item":{"type":"agent_message","text":"ok"}}','{"type":"turn.completed"}'].join('\n');
  assert.equal(codex.decode(stream,0).text,'ok');
  for(const [text,code] of [[stream,1],[stream+'\ninvalid',0],[stream+'\n{"type":"turn.failed"}',0],['',0],[stream.split('\n').slice(0,2).join('\n'),0]]) {
    const result = codex.decode(text,code);
    assert.ok(!result.ok && !result.text);
  }
});
test('Codex rejects missing or mismatched BCQuality evidence and accepts a matching domain',async t=>{
  const {cwd,write}=fixture(t);
  const root = path.join(cwd,'provider'), article='microsoft/knowledge/ui/example.md';
  write('provider/'+article,'Example article');
  write('App/src/One.Page.al','page 50100 One {}');
  write('.claude/plans/demo/research.md','## Knowledge questions\n- ui: Which action group?\n');
  const bcquality={root,requireRoot:true,review:'review',knowledge:'knowledge',leaf:()=>true,select:()=>[{domain:'ui',articles:1}]};
  const invocation={route:'skill-file',dispatch:['al-ui-review'],articlesRead:[article]};
  const response={question:'Which action group?',outcome:'completed',answer:'Example',references:[{path:article}]};
  const report={skill:{id:'al-ui-review'},outcome:'completed',findings:[]};
  const host={name:'codex',run:async({role})=>({ok:true,cost:null,text:'```json\n'+JSON.stringify({invocation,...(role==='knowledge'?{response}:{report})})+'\n```'})};
  const step = step => factory.bcqStep({step,host,project:cwd,req:'demo',files:'App/src/One.Page.al',bcquality});
  assert.equal((await step('knowledge')).result,'nothing kept');
  assert.equal((await step('review')).domains.ui,'other-root');
  invocation.pluginRoot=root;
  invocation.articlesRead=['missing.md'];
  assert.equal((await step('review')).domains.ui,'unverified');
  invocation.articlesRead=[article];
  assert.equal((await step('review')).result,'executed');
});
test('timeout stops an unresponsive Codex process',async t=>{
  const {cwd,write}=fixture(t);
  write('idle.js','setInterval(()=>{},1000);');
  const result=await codex.create({bin:path.join(cwd,'idle.js')}).run({role:'reporter',prompt:'test',cwd,timeoutMs:400});
  assert.equal(result.ok,false);
  assert.match(result.error,/timeout/);
});
test('standalone Codex on Windows uses its own sandbox runtime without changing Desktop',()=>{
  const packaged='C:\\WindowsApps\\Codex\\codex.exe';
  const env={CODEX_APP_RUNTIME_CLI_PATH:packaged,CODEX_WINDOWS_REGISTERED_CORE:'1',
    CODEX_POWERSHELL_PATH:'desktop.exe',CODEX_WINDOWS_SANDBOX_PACKAGE_FAMILY:'desktop',CODEX_THREAD_ID:'parent',
    CODEX_HOME:'test',CODEX_PERMISSION_PROFILE:'keep'};
  const child=codex.childEnv('C:\\npm\\codex.exe',env,'win32');
  assert.equal(child.CODEX_WINDOWS_REGISTERED_CORE,undefined);
  assert.equal(child.CODEX_POWERSHELL_PATH,undefined);
  assert.equal(child.CODEX_THREAD_ID,undefined);
  assert.equal(child.CODEX_HOME,'test');
  assert.equal(child.CODEX_PERMISSION_PROFILE,'keep');
  assert.equal(codex.childEnv(packaged,env,'win32').CODEX_WINDOWS_REGISTERED_CORE,'1');
  assert.equal(env.CODEX_WINDOWS_REGISTERED_CORE,'1');
});

test('a completed turn cannot hide a sandbox launch failure or an unavailable model',()=>{
  const command=(status,exit_code)=>({type:'item.completed',item:{type:'command_execution',status,exit_code,
    aggregated_output:'Failed to create unified exec process: registered Core launch requires an installed app'}});
  const raw=(...events)=>[{type:'thread.started',thread_id:'a'},...events,
    {type:'item.completed',item:{type:'agent_message',text:'Summary'}},{type:'turn.completed'}].map(e=>JSON.stringify(e)).join('\n');
  const failed=command('failed',-1);
  assert.equal(codex.decode(raw(failed),0).ok,false);
  assert.equal(codex.decode(raw(failed,command('completed',0)),0).ok,true);
  assert.equal(codex.decode(raw(command('failed',1)),0).ok,true);
  const model=codex.decode(raw({type:'turn.failed',error:{message:'model_not_found'}}),1,null,'MCP failed');
  assert.equal(model.error,'model_not_found');
});

test('repair only mixed endings in clean tracked AL explicitly changed by Codex', t=>{
  const {cwd,write,git}=fixture(t);
  const crlf='\ufeff// café\r\ncodeunit 50120 Example\r\n';
  const mixed=crlf+'{\n}\n';
  for (const f of ['changed.al','dirty.al','other.al','staged.al','readme.md']) write(f,crlf);
  write('old.al',mixed);
  git('config','core.autocrlf','false');
  git('add','.');git('-c','user.name=ALDC','-c','user.email=test@localhost','commit','-qm','Initial AL');
  write('dirty.al',crlf+'// user\r\n');
  write('staged.al',crlf+'// user\r\n');git('add','staged.al');
  const before=codex.alEndings(cwd);
  const edits=['changed.al','dirty.al','staged.al','new.al','old.al','readme.md'];
  for (const f of [...edits,'other.al']) write(f,mixed);
  const data={type:'item.completed',item:{type:'file_change',status:'completed',changes:edits.map(f=>({path:path.join(cwd,f),kind:'update'}))}};
  const {updated}=codex.decode(JSON.stringify(data),0);
  assert.deepEqual(codex.restoreEndings(cwd,before,updated),['changed.al']);
  for (const f of [...edits,'other.al']) assert.equal(fs.readFileSync(path.join(cwd,f),'utf8'),f==='changed.al'?crlf+'{\r\n}\r\n':mixed);
});
test('caps, lock and independent checks fail closed',async t=>{
  const {cwd,write} = fixture(t);
  const opts = {project:cwd,req:'demo',host:codex.create()};
  await assert.rejects(factory.runFactory(opts),/unmetered/);
  write('.claude/plans/.factory.lock','existing');
  await assert.rejects(factory.runFactory({...opts,caps:{budgetUsd:null}}),/lock held/);
  write('App/src/New.al',"[EventSubscriber(ObjectType::Table, Database::Contact, 'OnAfterInsertEvent', '', false, false)]\n");
  assert.match(check(cwd,'main').join(),/subscriber/);
});
test('shared approved cut → two parallel tickets → third dependent → review and handoff', t=>{
  const {cwd,git,write} = fixture(t);
  const dir = '.claude/plans/demo/';
  // Other host prepares an approved cut. Codex initialization must not replace it.
  initialize({project:cwd,pluginRoot:plugin,apply:true});
  write(dir+'demo.spec.md','# Spec\nBuild three features.\n\n| REQ-01 | Three features | example | AC-01, AC-02, AC-03 |\n');
  write(dir+'research.md','Existing research');
  write(dir+'decisions.md','Approved design, specification and cut.');
  write(dir+'tickets/criteria.md','- AC-01: first\n- AC-02: second\n- AC-03: third\n');
  for (const n of [1,2,3]) write(dir+'tickets/T-0'+n+'.md',
    '---\nid: T-0'+n+'\ntitle: Feature '+n+'\ndepends_on: '+(n===3?'[T-01, T-02]':'[]')+'\nmode: afk\nobject_ids: ['+(50100+n)+'-'+(50100+n)+']\nacceptance: [AC-0'+n+']\nbcq: []\nshared_files: [App/src/Demo.PermissionSet.al]\nstatus: ready\n---\n\n## Scope\nOne codeunit.\n');
  initialize({project:cwd,pluginRoot:plugin,host:'codex',apply:true});
  const env = {...process.env,ALDC_FACTORY_CODEX:path.resolve(__dirname,'fixtures/codex-exec-stub.js'), ALDC_VERIFY_ROOT:'',ALDC_TEST_RUNNER:'',ALDC_PARALLEL:'2',CLAUDE_PROJECT_DIR:''};
  if (env.ALDC_TEST_SYMBOLS) {
    assert.ok(process.env.ALDC_VERIFY_ROOT);
    env.ALDC_VERIFY_ROOT = process.env.ALDC_VERIFY_ROOT;
    fs.cpSync(env.ALDC_TEST_SYMBOLS,path.join(cwd,'App/.alpackages'),{recursive:true});
  }
  const execute = () => spawnSync(process.execPath,[path.join(plugin,'tools/factory/factory.js'),'demo','--project',cwd,'--host','codex','--budget','unmetered','--bcquality','off'],{cwd,encoding:'utf8',env});
  const load = name => JSON.parse(fs.readFileSync(path.join(cwd,dir,name),'utf8'));
  env.ALDC_TEST_INTERRUPT='1';
  const interrupted = execute();
  assert.equal(interrupted.status,1,interrupted.stdout+interrupted.stderr);
  assert.match(interrupted.stdout,/blocked/);
  assert.ok(fs.existsSync(path.join(cwd,dir,'blocked.md')));
  const handoff = spawnSync(process.execPath,[path.join(plugin,'hooks/session-context.js')], {
    cwd,encoding:'utf8',input:JSON.stringify({cwd,session_id:require('node:crypto').randomUUID()}),
    env:{...env,COPILOT_CLI:'1',ALDC_FACTORY_HOST:'copilot',CODEX_THREAD_ID:'',CODEX_SESSION_ID:''}
  });
  assert.match(JSON.parse(handoff.stdout).additionalContext,/blocked requirement "demo"/);
  delete env.ALDC_TEST_INTERRUPT;
  const r = execute();
  const [log,resumed] = load('factory-run.json').runs;
  assert.equal(log.outcome,'blocked');
  assert.match(log.reason,/validator/);
  assert.equal(resumed.outcome,'finished',resumed.reason);
  assert.ok(!resumed.steps.some(s=>['implementer','cutter','researcher'].includes(s.role)));
  assert.match(fs.readFileSync(path.join(cwd,dir,'traceability.md'),'utf8'), /REQ-01/);
  assert.equal(r.status,0,r.stderr+r.stdout+JSON.stringify(log.steps.filter(s=>s.error)));
  assert.equal(log.cost,null);
  assert.deepEqual(log.steps.filter(s=>s.kind==='wave').map(s=>s.tickets),[['T-01','T-02'],['T-03']]);
  const calls = [...log.steps, ...resumed.steps].filter(s=>s.kind==='role');
  assert.deepEqual(calls.filter(s=>!s.ok).map(s=>s.role),['validator']);
  assert.ok(calls.every(s=>!['researcher','cutter'].includes(s.role)));
  assert.ok(calls.filter(s=>s.ok).every(s=>s.usage?.output_tokens===10));
  if (env.ALDC_TEST_SYMBOLS) assert.ok(log.steps.filter(s=>s.kind==='verify' && s.result==='pass').length >= 3);
  assert.equal(git('branch','--show-current'),'aldc/demo');
  assert.equal(git('worktree','list').split('\n').length,1);
  assert.doesNotMatch(git('diff','--name-only','main'),/\.codex|\.claude|\.aldc|AGENTS|CLAUDE/);
  assert.equal(fs.readFileSync(path.join(cwd,dir,'research.md'),'utf8'),'Existing research');
  const status = require('../claude-plugin/tools/tickets/tickets').summary(cwd,'demo');
  assert.equal(status.done.length,3);
  assert.deepEqual(check(cwd,'main','demo'),[]);
  const report = fs.readFileSync(path.join(cwd,dir,'demo-complete.md'),'utf8');
  assert.match(report,/USD unknown/);
  const valid = load('demo-validation.json');
  write(dir+'demo-validation.json', JSON.stringify({requirements:[{req:'REQ-02',verdict:'covered'}]}));
  assert.match(check(cwd,'main','demo').join(),/Missing validation for REQ-01/);
  write(dir+'demo-validation.json',JSON.stringify(valid));
  if (env.ALDC_TEST_SYMBOLS) {
    const state = '.claude/.aldc-verify/state.json';
    const original = fs.readFileSync(path.join(cwd,state));
    write(state,JSON.stringify({history:[{status:'red',at:new Date().toISOString()}]}));
    assert.match(check(cwd,'main','demo').join(),/red/);
    write(state,JSON.stringify({history:[{status:'green',at:'2000-01-01T00:00:00Z'}]}));
    assert.match(check(cwd,'main','demo').join(),/last green/);
    write(state,JSON.stringify({history:[{status:'green',at:'invalid'}]}));
    assert.match(check(cwd,'main','demo').join(),/invalid timestamp/);
    write(state,original);
  }
  write(dir+'demo-complete.md','# Report\nBuild: not-run\nAll tests passed\n');
  assert.match(check(cwd,'main','demo').join(),/no test runner/);
});
