'use strict';
// Exercise the installed entry points with local, synthetic projects only.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync, execFileSync } = require('node:child_process');
const plugin = path.resolve(__dirname, '../claude-plugin');
const evidence = require('../claude-plugin/hooks/evidence');

test('mixed build statements and Spanish claims still need AL execution proof', () => {
  for (const text of ['Build green, 317 tests passed', '317 pruebas superadas', 'Pruebas AL correctas', 'All tests passed',
    'Tests passed. Build compiled.', '317 AL tests executed', '317 pruebas AL ejecutadas', 'Se ejecutaron 317 pruebas AL'])
    assert.ok(evidence.testClaims(text).length, text);
  for (const text of ['4 Python tests passed', 'Tests compiled, not executed', '317 pruebas AL sin ejecutar',
    'Build passed, tests compiled only', 'Simulation tests passed', 'AL tests not-run, 4 Python tests passed',
    'AL tests executed | not-run', 'No se ejecutaron pruebas AL', 'Tests were not executed', '0 AL tests executed'])
    assert.deepEqual(evidence.testClaims(text), [], text);
});

function project(t, source) {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'aldc-permissions-'));
  t.after(() => fs.rmSync(cwd, { recursive: true, force: true, maxRetries: 5 }));
  const write = (file, data) => {
    const target = path.join(cwd, file);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, data);
  };
  write('app.json', '{"name":"Sample"}');
  write('src/Sample.al', source);
  return { cwd, write };
}

const table = (properties = '') => 'table 50100 "Demo Scope" {\n' + properties +
  '\nfields { field(1; Id; Integer) { } } }';
const temporary = table('TableType = Temporary;');
const persistent = 'table 50101 Real { fields { field(1; Id; Integer) { } } }';
const role = (body) => 'permissionset 50100 Reader { ' + body + ' }';
const grant = 'Permissions = tabledata "Demo Scope" = r;';
const uncovered = ['demo scope'];
const gaps = cwd => evidence.permissionGaps(cwd).map(g => g.name);

function access(t, {inherent='', rights='', via='', usage='x.Get(1);', temp=false}) {
  const {cwd,write}=project(t,table(inherent?'InherentPermissions = '+inherent+';':''));
  if (rights) write('src/Reader.al',role('Permissions = codeunit Worker = X, tabledata "Demo Scope" = '+rights+';'));
  write('src/Worker.al','codeunit 50100 Worker {\n'+(via?'Permissions = tabledata "Demo Scope" = '+via+';\n':'')+
    'procedure Run() var x: Record "Demo Scope" '+(temp?'temporary':'')+'; begin '+usage+' end;\n}');
  return evidence.permissionAnalysis(cwd);
}

for (const [operation,method] of [['R','FindSet'],['I','Insert'],['M','ModifyAll'],['D','DeleteAll']]) {
  test('operation '+operation+': direct, indirect, intermediary and insufficient rights',t=>{
    const usage = 'x.'+method+'();';
    const other = operation==='R'?'I':'R';
    assert.deepEqual(access(t,{rights:operation,usage}),[]);
    assert.deepEqual(access(t,{rights:operation.toLowerCase(),via:operation.toLowerCase(),usage}),[]);
    for (const options of [{rights:other},{rights:operation.toLowerCase()},{rights:operation.toLowerCase(),via:other}]) {
      const [issue] = access(t,{...options,usage});
      assert.equal(issue.code,'ALDC-PERM-005');
      assert.equal(issue.operation,operation);
      assert.equal(issue.caller,'src/Worker.al');
    }
  });
}
test('RI on the table records a possible path while M/D and external contexts need separate proof',t=>{
  const rows=access(t,{inherent:'RI',usage:'x.FindFirst(); x.Insert(); x.Modify(); x.Delete();'});
  assert.deepEqual(rows.filter(f=>f.code==='ALDC-PERM-005').map(f=>f.operation),['M','D']);
  const [context]=access(t,{inherent:'RI',usage:'x.Get(1); x.Insert();'});
  assert.equal(context.code,'ALDC-PERM-004');
  assert.equal(context.inherent,'RI');
  assert.equal(context.required,'RI');
  assert.deepEqual(access(t,{rights:'R',usage:'x.DeleteAll();',temp:true}),[]);
  assert.equal(access(t,{inherent:'RI',rights:'R',usage:'x.Insert();'})[0].code,'ALDC-PERM-004');
});
test('an unrelated codeunit cannot supply indirect permissions',t=>{
  const {cwd,write}=project(t,table()+'\n'+role(grant));
  write('src/Code.al','codeunit 50102 Other { '+grant+' } codeunit 50103 Actual { procedure DoIt() var x: Record "Demo Scope"; begin x.FindLast(); end; }');
  assert.match(evidence.permissionProblems(cwd).join(),/ALDC-PERM-005.*Actual/i);
});

test('a codeunit implementing interfaces can mediate indirect access',t=>{
  const {cwd,write}=project(t,table()+'\n'+role('Permissions = codeunit Actual = X, tabledata "Demo Scope" = r;'));
  write('src/Code.al','codeunit 50103 Actual implements Core.IReader, "My Interface" { '+grant+
    ' procedure DoIt() var x: Record "Demo Scope"; begin x.FindLast(); end; }');
  assert.deepEqual(evidence.permissionProblems(cwd),[]);
});

test('indirect rights and execute granted by unrelated roles require context review',t=>{
  const {cwd,write}=project(t,table()+'\n'+role(grant));
  write('src/Worker.al','codeunit 50103 Actual { '+grant+' procedure Run() var x: Record "Demo Scope"; begin x.Get(0); end; }');
  assert.match(evidence.permissionProblems(cwd).join(),/ALDC-PERM-007.*actual/i);
  write('src/Other.al','permissionset 50102 Other { Permissions = codeunit Actual = X; }');
  assert.match(evidence.permissionProblems(cwd).join(),/ALDC-PERM-007.*actual/i);
  write('src/Parent.al','permissionset 50105 Parent { IncludedPermissionSets = Reader, Child; }\n'+
    'permissionset 50104 Child { IncludedPermissionSets = Other; }');
  assert.deepEqual(evidence.permissionProblems(cwd),[]);
  write('src/Parent.al','permissionset 50105 Parent { IncludedPermissionSets = Reader, Child; ExcludedPermissionSets = Other; }\n'+
    'permissionset 50104 Child { IncludedPermissionSets = Other; }');
  assert.match(evidence.permissionProblems(cwd).join(),/ALDC-PERM-007/);
  write('src/Parent.al','permissionset 50105 Parent { IncludedPermissionSets = Reader, Parent; }');
  assert.match(evidence.permissionProblems(cwd).join(),/ALDC-PERM-007/);
});

test('a different assignable role cannot cover a page write, including a role with no table grant',t=>{
  const {cwd,write}=project(t,table()+'\n'+
    'page 50100 Inbox { SourceTable = "Demo Scope"; trigger OnOpenPage() begin Rec.Insert(true); end; }\n'+
    'permissionset 50101 Admin { Assignable = true; Permissions = page Inbox = X, tabledata "Demo Scope" = RIMD; }\n'+
    'permissionset 50102 View { Assignable = true; Permissions = tabledata "Demo Scope" = R; }\n'+
    'permissionset 50103 Helper { Assignable = false; Permissions = page Inbox = X; }');
  for (const extra of ['',', tabledata "Demo Scope" = R']) {
    write('src/Role.al',role('Assignable = true; Permissions = page Inbox = X'+extra+';'));
    const rows=evidence.permissionAnalysis(cwd);
    assert.deepEqual(rows.map(x=>[x.code,x.role,x.object,x.operation]),[['ALDC-PERM-009','reader','inbox','I']]);
    assert.match(evidence.permissionProblems(cwd).join(),/ALDC-PERM-009.*reader.*I.*inbox/i);
  }
  write('src/Role.al',role('Assignable = true; IncludedPermissionSets = Helper, Writer; ')+
    'permissionset 50104 Writer { Assignable = false; Permissions = tabledata "Demo Scope" = I; }');
  assert.deepEqual(evidence.permissionAnalysis(cwd),[]);
  write('src/Role.al',role('Assignable = true; Permissions = page Inbox = X; ')+
    'permissionsetextension 50105 Extra extends Reader { Permissions = tabledata "Demo Scope" = I; }');
  assert.deepEqual(evidence.permissionAnalysis(cwd),[]);
});

test('profile checks keep indirect grants local, respect the base page and distinguish inherent context',t=>{
  const {cwd,write}=project(t,table()+'\npage 50100 Inbox { SourceTable = "Demo Scope"; }\n'+
    'permissionset 50101 Admin { Assignable = true; Permissions = page Inbox = X, tabledata "Demo Scope" = RIMD; }\n'+
    role('Assignable = true; Permissions = page Inbox = X, tabledata "Demo Scope" = i;'));
  const ext = via=>'pageextension 50100 Extra extends Inbox { '+via+' trigger OnOpenPage() begin Rec.Insert(); end; }';
  write('src/Caller.al',ext(''));
  assert.deepEqual(evidence.permissionAnalysis(cwd).map(x=>[x.code,x.role]),[['ALDC-PERM-009','reader']]);
  write('src/Caller.al',ext('Permissions = tabledata "Demo Scope" = i;'));
  assert.deepEqual(evidence.permissionAnalysis(cwd),[]);
  write('src/Caller.al',ext(''));
  write('src/Sample.al',fs.readFileSync(path.join(cwd,'src/Sample.al'),'utf8').replace('fields {','InherentPermissions = I; fields {'));
  assert.deepEqual(evidence.permissionAnalysis(cwd).map(x=>[x.code,x.required]),[['ALDC-PERM-004','I']]);
});

test('an app holding the same record name does not authorize an external caller',t=>{
  const {cwd,write}=project(t,table()+'\n'+role('Permissions = tabledata "Demo Scope" = R;'));
  write('Client/app.json','{"name":"Client"}');
  write('Client/C.al','codeunit 50103 Client { procedure Run() var x: Record "Demo Scope"; begin x.Get(0); end; }');
  assert.match(evidence.permissionProblems(cwd).join(),/ALDC-PERM-007.*Client\/C\.al/);
});
test('unknown RecordRef operations need review and uncalled names in strings grant nothing',t=>{
  const {cwd,write}=project(t,table()+'\n'+role(grant));
  write('src/Code.al','codeunit 50103 Worker { procedure Run() var x: RecordRef; begin x.Open(Which); x.Delete(); end; }');
  assert.match(evidence.permissionProblems(cwd).join(),/ALDC-PERM-007.*Code\.al/);
  write('src/Code.al','codeunit 50103 Worker { procedure Run() var x: Record "Demo Scope"; begin Message(\'x.Delete();\'); end; }');
  assert.deepEqual(evidence.permissionProblems(cwd),[]);
});
test('standalone extensions inherit Rec and unresolved pages need review',t=>{
  const {cwd,write}=project(t,table()+'\n'+role('Permissions = tabledata "Demo Scope" = R;'));
  const use=' { procedure Drop() begin Rec.Delete(); end; }';
  write('src/Ext.al','tableextension 50110 Extra extends "Demo Scope"'+use);
  assert.match(evidence.permissionProblems(cwd).join(),/ALDC-PERM-005.*D access/);
  write('src/Ext.al','pageextension 50110 Extra extends Detail'+use);
  assert.match(evidence.permissionProblems(cwd).join(),/ALDC-PERM-007/);
  write('src/ZPage.al','page 50103 Detail { SourceTable = "Demo Scope"; }');
  assert.match(evidence.permissionProblems(cwd).join(),/ALDC-PERM-005.*D access/);
  write('src/ZPage.al','page 50103 Detail { SourceTable = "Demo Scope"; SourceTableTemporary = true; }');
  assert.deepEqual(evidence.permissionProblems(cwd),[]);
  write('src/Ext.al','tableextension 50110 Extra extends Unknown'+use);
  assert.match(evidence.permissionProblems(cwd).join(),/ALDC-PERM-007/);
});

test('parenthesis-free operations and conditional Rec remain visible',t=>{
  for (const usage of ['if x.IsEmpty then exit;', 'if not x.FindFirst then exit;', 'if x.Count > 0 then exit;'])
    assert.equal(access(t,{rights:'I',usage})[0]?.operation,'R');
  const {cwd,write}=project(t,table()+'\n'+role('Permissions = tabledata "Demo Scope" = R;'));
  write('src/P.al','page 50103 Detail {\n#if ALT\nSourceTable=Other;\n#else\nSourceTable="Demo Scope";\n#endif\nprocedure Drop() begin Rec.Delete(); end; }');
  assert.match(evidence.permissionProblems(cwd).join(),/ALDC-PERM-007/);
});

test('negated execution in prose does not mask a separate AL claim',()=>{
  for (const phrase of ['No tests were executed.', 'with no executed test.',
    'No AL tests have been executed', 'No test was executed', 'No AL tests executed']) {
    assert.deepEqual(evidence.testClaims(phrase),[],phrase);
    for (const extra of ['317 AL tests passed','AL tests executed','AL tests: 2/2 OK'])
      assert.ok(evidence.testClaims(phrase+'; '+extra).length,extra);
  }
  assert.ok(evidence.testClaims('No tests were executed (317 AL tests passed)').length);
  assert.ok(evidence.testClaims('No tests were executed (2 AL tests executed)').length);
});

test('verification rows distinguish Test app compilation and explicit not-run from AL execution',()=>{
  const rows=[
    '| Compilation (App, Test) | Runner recorded verification pass before changes and after integration | factory-run.json |',
    '| AL tests executed | not-run: no test command; 0 linked AL cases. | traceability.md |',
    '| AL tests executed | not-run: no test runner configured; 0 linked AL cases | Tests: not-run |'
  ];
  assert.deepEqual(evidence.testClaims(rows.join('\n')),[]);
  for (const claim of ['| Compilation (App, Test) | 317 AL tests passed |',
      '| AL tests executed | not-run: no test command; 317 AL tests passed |',
      '| AL tests executed | 2 passed | not-run |','| AL tests executed | not-run: 317 passed |',
      '| AL tests executed | not-run: no test command | 2 AL tests executed |',
      'AL tests executed','AL tests passed after compilation (App, Test)'])
    assert.ok(evidence.testClaims(claim).length,claim);
});

test('AL success in a report cannot be masked by a different column or clause',t=>{
  const {cwd}=project(t,temporary);
  for (const text of ['Pruebas AL: 317/317 OK','AL tests: 10/10 OK','317 AL tests passed | simulations not-run',
    '| AL tests | 3/3 | no runner |','| Pruebas AL | 317 correctas | simulación sin ejecutar |',
    '317 AL tests passed (Python not-run)','AL tests: 317 passed (not executed)','| AL tests executed | 317 passed | simulation not-run |'])
    assert.match(evidence.finalReportProblems(cwd,'Build: not-run\n'+text).join(),/Tests:/,text);
  for (const text of ['| AL tests executed | not-run | runner unavailable |','| AL tests executed | 0 | not configured |',
    '| External tests and simulations | 4 passed | local |','AL tests not-run | Python tests passed'])
    assert.deepEqual(evidence.testClaims(text),[],text);
});

test('globals after a trigger also apply to earlier calls and survive local shadowing',t=>{
  const {cwd,write}=project(t,table()+'\n'+role('Permissions = tabledata "Demo Scope" = R;'));
  write('src/Code.al',`codeunit 50103 Worker {
    trigger OnRun() begin
      case 1 of
        1: begin x.Insert(); end;
      end;
    end;
    var x: Record "Demo Scope";
    procedure Buffer() var x: Record "Demo Scope" temporary; begin x.Delete(); end;
    procedure Apply() begin x.Modify(); end;
  }`);
  assert.deepEqual(evidence.permissionAnalysis(cwd).map(f=>f.operation),['I','M']);
});

test('a conditionally temporary record cannot hide a possible persistent write',t=>{
  const {cwd,write}=project(t,table()+'\n'+role('Permissions = tabledata "Demo Scope" = R;'));
  write('src/Code.al',`codeunit 50103 Worker {
    procedure Run() var x: Record "Demo Scope"
    #if BUFFER
    temporary
    #endif
    ;
    begin x.Delete(); end;
  }`);
  assert.match(evidence.permissionProblems(cwd).join(),/ALDC-PERM-007.*D access/i);
});

test('record aliases are scoped per method and page Rec respects SourceTableTemporary',t=>{
  const {cwd,write}=project(t,table()+'\n'+role('Permissions = tabledata "Demo Scope" = R;'));
  write('src/Code.al','codeunit 50103 Worker { procedure A() var x: Record "Demo Scope"; begin x.Get(1); end; procedure B() var x: Record "Demo Scope" temporary; begin x.Delete(); end; }');
  write('src/Page.al','page 50104 P { SourceTable = "Demo Scope"; SourceTableTemporary = true; trigger OnOpenPage() begin Rec.Modify(); end; }');
  assert.deepEqual(evidence.permissionProblems(cwd),[]);
  write('src/Page.al','page 50104 P { SourceTable = "Demo Scope"; trigger OnOpenPage() begin Rec.Modify(); end; }');
  assert.equal(evidence.permissionAnalysis(cwd)[0].operation,'M');
});

for (const [title, source, expected] of [
  ['object-level temporary', temporary, []],
  ['default persistent', table(), uncovered],
  ['explicit normal', table('TableType = Normal;'), uncovered],
  ['other table types stay in scope', table('TableType = ExternalSQL;'), uncovered],
  ['case, spacing, comments and line breaks', table('tAbLeTyPe /* } */\n =\n TeMPorary ;'), []],
  ['line comment', table('// TableType = Temporary;'), uncovered],
  ['block comment', table('/*\nTableType = Temporary;\n*/'), uncovered],
  ['caption with escaped quote and braces', table("Caption = 'It''s } TableType = Temporary; {';"), uncovered],
  ['escaped name and quoted braces', 'table 50100 "A "" B" { Caption = \'{\'; TableType = Temporary; }', []],
  ['temporary variable', table() + '\ncodeunit 50100 C { var Temp: Record "Demo Scope" temporary; }', uncovered],
  ['temporary page', table() + '\npage 50100 P { SourceTable = "Demo Scope"; SourceTableTemporary = true; }', uncovered],
  ['temporary in name', 'table 50100 "Temporary Buffer" {}', ['temporary buffer']],
  ['nested property', 'table 50100 T { fields { field(1; Id; Integer) { TableType = Temporary; } } }', ['t']],
  ['property after nested block', 'table 50100 T { fields { } TableType = Temporary; }', []],
  ['two temporaries', temporary + '\ntable 50101 Buffer { TableType = Temporary; }', []],
  ['temporary then persistent', temporary + '\n' + persistent, ['real']],
  ['persistent then temporary', persistent + '\n' + temporary, ['real']],
  ['two objects on one line', temporary + ' ' + persistent, ['real']],
  ['commented table', '/*\ntable 50100 Phantom { }\n*/\n' + persistent, ['real']],
  ['namespace, comments and split header', 'namespace Sample;\n table /* buffer */ 50100\n "Demo Scope" {}', uncovered],
  ['tableextension is not a table', 'tableextension 50101 Ext extends Customer { }', []],
  ['conditional property', table('#if OPT\nTableType = Temporary;\n#endif'), uncovered],
  ['conditional object', '#if OPT\n' + temporary + '\n#endif', uncovered],
  ['conditional object does not affect a later temporary', '#if OPT\n' + persistent + '\n#endif\n' + temporary, ['real']],
  ['a namespace segment is not a declaration', 'namespace Sample.Table;\n' + temporary, []],
  ['unrelated region directives', '#region Tables\n' + temporary + '\n#endregion', []],
  ['contradictory properties', table('TableType = Temporary; TableType = Normal;'), uncovered],
  ['repeated property', table('TableType = Temporary; TableType = Temporary;'), uncovered],
  ['malformed override', table('TableType = Temporary; TableType = Normal'), uncovered],
  ['unclosed object', 'table 50100 "Demo Scope" { TableType = Temporary;', uncovered],
  ['inherent RI is not a blanket exemption', table('InherentPermissions = RI;'), uncovered],
  ['indirect grant', table() + '\n' + role(grant), []],
  ['direct grant', table() + '\n' + role('Permissions = tabledata "DEMO SCOPE" = RIMD;'), []],
  ['second entry in a list', table() + '\n' + role('Permissions = table "Demo Scope" = X, tabledata "Demo Scope" = ri;'), []],
  ['extension grant', table() + '\npermissionsetextension 50101 Extra extends "Reader Role" { ' + grant + ' }', []],
  ['object execute only', table() + '\n' + role('Permissions = table "Demo Scope" = X;'), uncovered],
  ['commented grant', table() + '\n' + role('// ' + grant + '\n'), uncovered],
  ['commented permission set', table() + '\n/*\n' + role(grant) + '\n*/', uncovered],
  ['caption mimics grant', table() + '\n' + role("Caption = '" + grant + "';"), uncovered],
  ['unrelated codeunit', table() + '\n' + role('') + '\ncodeunit 50100 C { ' + grant + ' }', uncovered],
  ['conditional grant', table() + '\n' + role('\n#if ADMIN\n' + grant + '\n#endif\n'), uncovered],
  ['unclosed permission set', table() + '\npermissionset 50100 P { ' + grant, uncovered],
  ['missing rights', table() + '\n' + role('Permissions = tabledata "Demo Scope" = ;'), uncovered],
  ['invalid rights', table() + '\n' + role('Permissions = tabledata "Demo Scope" = X;'), uncovered],
  ['repeated right', table() + '\n' + role('Permissions = tabledata "Demo Scope" = rr;'), uncovered],
  ['broken grant list', table() + '\n' + role('Permissions = tabledata "Demo Scope" = r,;'), uncovered],
  ['no nested grant', table() + '\n' + role('Nested { ' + grant + ' }'), uncovered],
  ['damaged role cannot provide a grant', table() + '\n' + role(grant + ' Nested { }'), uncovered],
  ['grant inside conditional permission set', table() + '\n#if OPT\n' + role(grant) + '\n#endif', uncovered],
  ['wildcard does not count as an explicit grant', table() + '\n' + role('Permissions = tabledata * = RIMD;'), uncovered],
  ['excluded permission', table() + '\n' + role('ExcludedPermissionSets = Reader;'), uncovered],
  ['escaped identifiers match', 'table 50100 "A "" B" {}\n' + role('Permissions = tabledata "A "" B" = r;'), []],
]) {
  test('permissions: ' + title, t => {
    const { cwd } = project(t, source);
    assert.deepEqual(gaps(cwd), expected);
  });
}

test('permission sets in nested apps never cover the parent, including test apps', t => {
  const { cwd, write } = project(t, table());
  write('Child/app.json', '{"name":"Child"}');
  write('Child/Child.al', table() + '\n' + role(grant));
  write('Tests/app.json', '{"name":"Sample Tests"}');
  write('Tests/Example.al', persistent + '\n' + role(grant));
  assert.deepEqual(evidence.permissionGaps(cwd), [{ name: 'demo scope', file: 'src/Sample.al' }]);
  write('src/Role.al', role(grant));
  assert.deepEqual(gaps(cwd), []);
});

for (const [title, source] of [
  ['unterminated block comment', '/*\ntable 50100 T {}'],
  ['unterminated caption', "table 50100 T { Caption = 'oops; }"],
  ['truncated object header', 'table 50100'],
  ['unexpected closing brace', temporary + '}'],
  ['nested table under a damaged declaration', 'table 50100 T { TableType = Temporary; ' + persistent + ' }'],
  ['orphaned preprocessor branch', '#else\n' + temporary],
]) {
  test('cannot silently close a report with ' + title, t => {
    const { cwd } = project(t, source);
    assert.match(evidence.finalReportProblems(cwd, 'Build: not-run').join(), /ALDC-PERM-006.*src\/Sample\.al/);
  });
}

test('a diagnostic accounts for a confirmed temporary without blocking closure', t => {
  const { cwd } = project(t, temporary);
  assert.deepEqual(evidence.permissionAnalysis(cwd), [
    { code: 'ALDC-PERM-002', id: '50100', name: 'demo scope', file: 'src/Sample.al', line: 1 },
  ]);
  assert.deepEqual(evidence.permissionProblems(cwd), []);
});

test('a directive inside a table needs review even when the file is balanced', t => {
  const { cwd } = project(t, table('#if OPT\nTableType = Temporary;\n#endif'));
  assert.match(evidence.permissionProblems(cwd).join(), /ALDC-PERM-003.*50100/);
});

test('keywords in namespace directives do not block a report', t => {
  const { cwd } = project(t, 'namespace Sample.Table;\nusing Sample.PermissionSet;\n' + temporary);
  assert.deepEqual(evidence.permissionProblems(cwd), []);
});

test('an unreadable manifest cannot leak a nested grant or bypass the gate', t => {
  const { cwd, write } = project(t, table());
  write('Child/app.json', '{');
  write('Child/Child.al', role(grant));
  const issues = evidence.permissionProblems(cwd).join();
  assert.match(issues, /ALDC-PERM-006.*Child\/app\.json/);
  assert.match(issues, /ALDC-PERM-001.*50100/);
});

test('ambiguous temporary table requires review rather than a new grant', t => {
  const { cwd } = project(t, temporary.slice(0, -1));
  const problems = evidence.finalReportProblems(cwd, 'Build: not-run').join();
  assert.match(problems, /ALDC-PERM-00[36].*src\/Sample\.al/);
  assert.doesNotMatch(problems, /Add them/);
});

test('a real gap identifies the table, file and line without prescribing rights', t => {
  const { cwd } = project(t, '\n\n' + table());
  const problems = evidence.finalReportProblems(cwd, 'Build: not-run').join();
  assert.match(problems, /ALDC-PERM-001.*50100.*demo scope.*src\/Sample\.al:3/i);
  assert.doesNotMatch(problems, /Add them|RIMD/);
});

test('the legacy root cannot ignore a later failure in last-report',t=>{
  const {cwd,write}=project(t,temporary);
  write('.claude/.aldc-verify/state.json',JSON.stringify({history:[{status:'green',at:new Date().toISOString()}]}));
  const file='.claude/.aldc-verify/last-report.json';
  write(file,JSON.stringify({status:'red'}));
  const later=new Date(Date.now()+5000);
  fs.utimesSync(path.join(cwd,file),later,later);
  assert.equal(evidence.build(cwd).status,'red');
});

test('the legacy root cannot reuse a green compile after a manifest changes',t=>{
  const {cwd,write}=project(t,temporary);
  write('.claude/.aldc-verify/state.json',JSON.stringify({history:[{status:'green',at:new Date().toISOString()}]}));
  assert.equal(evidence.build(cwd).status,'green');
  const later=new Date(Date.now()+5000);
  fs.utimesSync(path.join(cwd,'app.json'),later,later);
  assert.equal(evidence.build(cwd).status,'stale');
});

// Keep the report and Git base fixed. Only the AL input changes across the three clients.
for (const host of ['claude', 'copilot', 'codex']) {
  test(host + ': permission gate rejects only the uncovered persistent object', t => {
    const { cwd, write } = project(t, temporary);
    const env = {
      ...process.env, ALDC_GATES: 'pre-approved', ALDC_FACTORY_HOST: host,
      TMPDIR: cwd, TEMP: cwd, TMP: cwd, CLAUDE_CONFIG_DIR: cwd, COPILOT_HOME: cwd,
      COPILOT_CLI: host === 'copilot' ? '1' : '', BCQUALITY_HOME: '',
    };
    const session_id = path.basename(cwd);
    const invoke = (file, args = []) => spawnSync(process.execPath, [path.join(plugin, file), ...args],
      { cwd, env, encoding: 'utf8', input: JSON.stringify({ cwd, session_id }) });
    write('aldc.yaml', 'external:\n  bcquality:\n    enabled: false\n');
    if (host === 'codex') {
      const git = (...args) => execFileSync('git', args, { cwd, env });
      git('init', '-q');
      git('-c', 'user.name=Sample', '-c', 'user.email=test@localhost', 'commit', '-qm', 'base', '--allow-empty');
    } else {
      const start = invoke('hooks/session-context.js');
      assert.equal(start.status, 0, start.stderr);
      write('.claude/plans/demo/demo-complete.md', '# Report\nBuild: not-run\nTests: not-run');
    }
    for (const [source, gapLine, expected=/ALDC-PERM-001.*50101.*real/i] of [
      [temporary, null], [persistent, 1],
      [persistent + '\n' + role('Permissions = tabledata Real = ri;'), null],
      [temporary + ' ' + persistent + '\n' + role('/* Permissions = tabledata Real = R; */'), 3],
      [persistent + '\npage 50102 Inbox { SourceTable = Real; trigger OnOpenPage() begin Rec.Insert(); end; }\n'+
        role('Assignable = true; Permissions = page Inbox = X, tabledata Real = R;')+
        ' permissionset 50102 Admin { Assignable = true; Permissions = page Inbox = X, tabledata Real = RIMD; }',
        1,/ALDC-PERM-009.*50101.*real.*reader.*inbox/i],
    ]) {
      const blocked = gapLine !== null;
      write('src/Sample.al', source);
      let reason;
      if (host === 'codex') {
        const run = invoke('scripts/check-codex.js', ['--project', cwd]);
        assert.equal(run.status, blocked ? 1 : 0, run.stderr + run.stdout);
        const result = JSON.parse(run.stdout);
        assert.equal(result.ok, !blocked);
        assert.deepEqual(result.permissions.filter(f=>f.code!=='ALDC-PERM-002').map(f=>f.id),blocked?['50101']:[]);
        reason = result.problems.join();
      } else {
        const run = invoke('hooks/stop-guard.js');
        assert.equal(run.status, 0, run.stderr);
        const stop = run.stdout.trim() ? JSON.parse(run.stdout) : null;
        assert.equal(stop?.decision === 'block', blocked, run.stdout);
        reason = stop?.reason;
      }
      if (blocked) {
        assert.match(reason, expected);
        assert.ok(reason.includes('src/Sample.al:' + gapLine + ')'), reason);
        assert.doesNotMatch(reason, /demo scope/i);
      }
    }
  });
}

test('role reviews do not crowd missing operations out of the short report',()=>{
  const {problems}=require('../claude-plugin/hooks/permission-analysis');
  const rows=Array.from({length:12},(_,i)=>({code:'ALDC-PERM-009',role:'reader'+i,operation:'I',file:'T.al',id:50100,
    name:'demo',object:'Inbox',caller:'Inbox.al'}));
  const messages=problems([...rows,{...rows[0],code:'ALDC-PERM-005',operation:'M'}]);
  assert.match(messages[0],/ALDC-PERM-005/);
  assert.match(messages.at(-1),/3 more/);
});

test('standalone JSON retains every finding beyond the display limit', t=>{
  const {cwd}=project(t,Array.from({length:12},(_,i)=>'table '+(50100+i)+' T'+i+' {}').join('\n'));
  execFileSync('git',['init','-q'],{cwd});
  execFileSync('git',['-c','user.name=Sample','-c','user.email=test@localhost','commit','-qm','base','--allow-empty'],{cwd});
  const r=spawnSync(process.execPath,[path.join(plugin,'scripts/check-codex.js'),'--project',cwd],{cwd,encoding:'utf8'});
  assert.equal(r.status,1,r.stderr);
  const report=JSON.parse(r.stdout);
  assert.equal(report.permissions.length,12);
  assert.equal(report.permissions.at(-1).id,'50111');
});
