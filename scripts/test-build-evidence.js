'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), os = require('node:os');
const { spawnSync } = require('node:child_process');
const plugin = path.resolve(__dirname,'../claude-plugin');
const evidence = require('../claude-plugin/hooks/evidence');

function fixture(t) {
  const cwd = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(),'aldc-build-')));
  t.after(()=>fs.rmSync(cwd,{recursive:true,force:true,maxRetries:5}));
  const write = (f,data) => {
    const file = path.join(cwd,f);
    fs.mkdirSync(path.dirname(file),{recursive:true});
    fs.writeFileSync(file,typeof data==='string'?data:JSON.stringify(data));
  };
  const manifest = {id:'12345678-1000-4000-8000-012345678901',name:'Sample',publisher:'A',version:'1.0.0.0',application:'29.0.0.0'};
  write('Graph/App/app.json',manifest);
  write('Graph/App/Foo.al','table 50100 Foo { TableType = Temporary; }');
  write('Graph/App/.alpackages/base.app','symbols');
  const target = {root:'Graph',project:'App',variant:'dev',bcMajor:29};
  const scope = targets => write('aldc.build.json',{targets});
  scope([target]);
  // The verifier runs as a child. It emits the local Verify --json contract.
  const adapter = (changes={},before='')=>write('adapter.js', [
    "const root=process.argv[process.argv.indexOf('--root')+1];",
    before,
    "console.log(JSON.stringify({root,level:'L1+L2',compiler:{version:'test-1'},bcMajor:29,status:'green',",
    "projects:[{name:'Sample',project:'App',symbolsFrom:'.alpackages',exitCode:0,errors:[],warnings:[],analyzers:{names:['CodeCop'],missing:0}}],",
    '...'+JSON.stringify(changes)+'}));',
  ].join('\n'));
  adapter();
  const capture = (variant='dev',root='Graph')=>spawnSync(process.execPath,[
    path.join(plugin,'scripts/capture-build.js'),'--project',cwd,'--root',root,'--variant',variant,'--verify',path.join(cwd,'adapter.js')
  ],{cwd,encoding:'utf8'});
  const status = ()=>evidence.build(cwd).status;
  return {cwd,write,manifest,target,scope,adapter,capture,status};
}

test('only all required graphs and variants produce a green aggregate', t=>{
  const {cwd,scope,target,write,manifest,status,capture,adapter}=fixture(t);
  write('Other/App/app.json',{...manifest,application:'30.0.0.0'});
  scope([target,{...target,variant:'release',root:'Other',bcMajor:30}]);
  assert.equal(status(),'missing');
  const first = capture();
  assert.equal(first.status,0,first.stderr + first.stdout);
  assert.equal(status(),'partial');
  assert.match(evidence.finalReportProblems(cwd,'Build passed').join(),/partial/i);
  assert.equal(evidence.build(cwd).targets[0].compiler.version,'test-1');
  assert.notEqual(capture('release','Other').status,0);
  assert.notEqual(status(),'green');
  adapter({bcMajor:30});
  assert.equal(capture('release','Other').status,0);
  assert.equal(status(),'green');
  write('Other/App/app.json',{...manifest,version:'2.0.0.0'});
  assert.equal(status(),'stale');
  assert.equal(evidence.build(cwd).targets[0].status,'green');
});

for (const file of ['Foo.al','New.al','.alpackages/base.app','app.json','../aldc.yaml','../.vscode/settings.json']) {
  test('build is stale after input change: '+file,t=>{
    const {write,capture,status,manifest}=fixture(t);
    assert.equal(capture().status,0);
    assert.equal(status(),'green');
    write('Graph/App/'+file,file==='app.json'?{...manifest,dependencies:[{name:'New'}]}:'changed');
    assert.equal(status(),'stale');
  });
}

test('missing, skipped, wrong, red and changed-during-build results invalidate an older green',t=>{
  const {adapter,capture,status}=fixture(t);
  assert.equal(capture().status,0);
  for (const change of [{projects:[]},{projects:[{project:'App',skipped:'no symbols'}]},
    {projects:[{project:'App',name:'Other',exitCode:0,errors:[]}]},{status:'red'},{root:'..'},{bcMajor:30}]) {
    adapter(change);
    assert.notEqual(capture().status,0);
    assert.notEqual(status(),'green');
  }
  adapter({},"require('node:fs').appendFileSync(root+'/App/Foo.al',' ');");
  assert.notEqual(capture().status,0);
  assert.notEqual(status(),'green');
});

test('bad or escaping scope cannot fall back to a green root',t=>{
  const {scope,write,target,status,capture}=fixture(t);
  write('.claude/.aldc-verify/state.json',{history:[{status:'green',at:new Date().toISOString()}]});
  for (const targets of [[],[target,target],[{...target,project:'../Other'}],[{...target,inputs:['../outside']}]]){
    scope(targets);
    assert.notEqual(status(),'green');
    assert.notEqual(capture().status,0);
  }
});

test('a later red Verify run takes precedence over a captured green',t=>{
  const {capture,status,write}=fixture(t);
  assert.equal(capture().status,0);
  write('Graph/.claude/.aldc-verify/state.json',{history:[{at:new Date(Date.now()+1000).toISOString(),status:'red'}]});
  assert.equal(status(),'red');
});

test('a later failed last-report invalidates a successful state even if Verify left its history untouched',t=>{
  const {capture,status,write,cwd}=fixture(t);
  assert.equal(capture().status,0);
  const report='Graph/.claude/.aldc-verify/last-report.json';
  write(report,{status:'red',projects:[{project:'App',exitCode:1}]});
  const now=new Date(Date.now()+2000);
  fs.utimesSync(path.join(cwd,report),now,now);
  assert.equal(status(),'red');
});

test('editing a target receipt, including its identity, invalidates the aggregate',t=>{
  const {cwd,capture,status}=fixture(t);
  assert.equal(capture().status,0);
  const receipts=path.join(cwd,'.claude/.aldc-verify/targets');
  const file=path.join(receipts,fs.readdirSync(receipts)[0]);
  const data=JSON.parse(fs.readFileSync(file));
  fs.writeFileSync(file,JSON.stringify({...data,appId:'wrong'}));
  assert.equal(status(),'stale');
});

test('two variants of the same graph and BC major require an explicit adapter variant',t=>{
  const {capture,adapter,target,scope,status}=fixture(t);
  scope([target,{...target,variant:'release'}]);
  assert.notEqual(capture().status,0);
  adapter({variant:'dev'});
  assert.equal(capture().status,0);
  assert.notEqual(capture('release').status,0);
  adapter({variant:'release'});
  assert.equal(capture('release').status,0);
  assert.equal(status(),'green');
});

test('the adapter receives the selected variant and target major, and mismatched attestations fail', t=>{
  const {adapter,capture,status}=fixture(t);
  adapter({variant:'dev'},"if(process.env.ALDC_BUILD_VARIANT!=='dev'||process.env.ALDC_BUILD_BC_MAJOR!=='29')process.exit(1);");
  assert.equal(capture().status,0);
  adapter({variant:'different'});
  assert.notEqual(capture().status,0);
  assert.notEqual(status(),'green');
});

test('a later compiler selection or ruleset change invalidates a receipt',t=>{
  const {write,target,scope,adapter,capture,status}=fixture(t);
  write('Graph/config/tool-config.txt','settings-A');
  scope([{...target,inputs:['config'],compilerVersion:'test-1',analyzers:['CodeCop']}]);
  assert.equal(capture().status,0);
  write('Graph/config/tool-config.txt','settings-B');
  assert.equal(status(),'stale');
  adapter({compiler:{version:'test-2'}});
  assert.notEqual(capture().status,0);
  adapter();
  scope([{...target,compilerVersion:'test-1',analyzers:['OtherCop']}]);
  assert.notEqual(capture().status,0);
});

test('execution is stale after a build input changes, even after recapturing a green build',t=>{
  const {cwd,write,target,scope,capture,status}=fixture(t);
  const trace=require('../claude-plugin/tools/tickets/trace');
  scope([{...target,inputs:['config']}]);
  write('Graph/config/build.flags','A');
  write('Graph/.vscode/settings.json','{}');
  const before=trace.testInputs(cwd);
  assert.equal(capture().status,0);
  assert.equal(trace.testInputs(cwd),before);
  write('Graph/config/build.flags','B');
  assert.equal(status(),'stale');
  assert.equal(capture().status,0);
  assert.equal(status(),'green');
  const after=trace.testInputs(cwd);
  assert.notEqual(after,before);
  write('Graph/.vscode/settings.json','{"changed":true}');
  assert.notEqual(trace.testInputs(cwd),after);
});

// Synthetic BC symbol archives. A NAVX prefix is legal ahead of the ZIP.
function packageFixture(t) {
  const f = fixture(t);
  f.scope([{...f.target,package:'out.app'}]);
  function pack({properties=[{Name:'TableType',Value:'Temporary'}], appId=f.manifest.id,
    source='table 50100 Foo { TableType = Temporary; }', extensions=[]}={}) {
    const ref={AppId:appId,Name:'Sample',Version:'1.0.0.0',Publisher:'A',Namespaces:[
      {Namespaces:[{Tables:[{Id:50100,Name:'Foo',Properties:properties}],PermissionSetExtensions:extensions}]}]};
    const python = process.platform==='win32'?'python':'python3';
    const zip = spawnSync(python,['-I','-B','-c',[
      'import sys,json,io,zipfile',
      'ref,src=json.load(sys.stdin)',
      'data=io.BytesIO()',
      'with zipfile.ZipFile(data,"w",zipfile.ZIP_DEFLATED) as z:',
      ' z.writestr("SymbolReference.json",json.dumps(ref).encode("utf-8-sig"))',
      ' z.writestr("src/Foo.al",src)',
      'sys.stdout.buffer.write(b"NAVX"+data.getvalue())',
    ].join('\n')],{input:JSON.stringify([ref,source])});
    assert.equal(zip.status,0,String(zip.stderr));
    fs.writeFileSync(path.join(f.cwd,'fixture.zip'),zip.stdout);
    f.adapter({},"require('node:fs').writeFileSync(JSON.parse(process.env.ALDC_BUILD_OUTPUTS || '{}').App || root+'/out.app',require('node:fs').readFileSync(root+'/../fixture.zip'));");
  }
  return {...f,pack};
}

test('bound NAVX metadata corroborates a temporary and stale or replaced packages cannot attest it',t=>{
  const {cwd,pack,capture,write,status,adapter}=packageFixture(t);
  pack();
  const run = capture();
  assert.equal(run.status,0,run.stderr+run.stdout);
  assert.equal(status(),'green');
  assert.equal(evidence.build(cwd).targets[0].symbols[0].temporary,true);
  assert.deepEqual(evidence.permissionProblems(cwd),[]);
  adapter();
  assert.notEqual(capture().status,0,'a leftover package cannot be rebound');
  pack();
  assert.equal(capture().status,0);
  write('Graph/out.app','replacement');
  assert.equal(status(),'stale');
});

test('a touched old package cannot satisfy a new capture even when the adapter succeeds',t=>{
  const {cwd,pack,capture,status,adapter}=packageFixture(t);
  pack();
  assert.equal(capture().status,0);
  const bytes=fs.readFileSync(path.join(cwd,'Graph/out.app'));
  adapter({},"const date=new Date(Date.now()+5000);require('node:fs').utimesSync(root+'/out.app',date,date);");
  assert.notEqual(capture().status,0);
  assert.equal(status(),'red');
  assert.deepEqual(fs.readFileSync(path.join(cwd,'Graph/out.app')),bytes);
  adapter({},"const fs=require('node:fs');const file=JSON.parse(process.env.ALDC_BUILD_OUTPUTS).App;if(fs.existsSync(file))process.exit(2);fs.copyFileSync(root+'/../fixture.zip',file);");
  assert.equal(capture().status,0);
  assert.equal(status(),'green');
});

test('reject mismatched source, application identity and contradictory temporary flags',t=>{
  const {cwd,pack,capture,status}=packageFixture(t);
  for (const changes of [{appId:'wrong'},{source:'table 50100 Foo {}'}]) {
    pack(changes);
    assert.notEqual(capture().status,0);
    assert.notEqual(status(),'green');
  }
  pack({properties:[]});
  assert.equal(capture().status,0);
  assert.match(evidence.permissionProblems(cwd).join(),/ALDC-PERM-008.*50100/);
});

test('extension tabledata masks are distinct from execute rights and source-only grants',t=>{
  const {cwd,pack,capture,write}=packageFixture(t);
  const source='table 50100 Foo { InherentPermissions = RI; }\npermissionsetextension 50101 Ext extends Role { Permissions = tabledata Foo = ri; }';
  write('Graph/App/Foo.al',source);
  const properties=[{Name:'InherentPermissions',Value:'RI'}];
  const extensions=[{Name:'Ext',Permissions:[{Id:50100,PermissionObject:1,Value:16},{Id:50100,Value:96}]}];
  pack({source,properties,extensions});
  assert.equal(capture().status,0);
  const info=evidence.build(cwd).targets[0].symbols[0];
  assert.equal(info.inherent,'RI');
  assert.deepEqual(info.grants,[{role:'Ext',rights:'ri'}]);
  assert.deepEqual(evidence.permissionProblems(cwd),[]);
  extensions[0].Name='WrongRole';
  pack({source,properties,extensions});
  assert.equal(capture().status,0);
  assert.match(evidence.permissionProblems(cwd).join(),/ALDC-PERM-008.*50100/);
  extensions[0].Name='Ext';
  extensions[0].Permissions.pop();
  pack({source,properties,extensions});
  assert.equal(capture().status,0);
  assert.match(evidence.permissionProblems(cwd).join(),/ALDC-PERM-008.*50100/);
});
