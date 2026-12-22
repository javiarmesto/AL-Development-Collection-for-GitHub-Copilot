'use strict';
// tools/symbols over small packages built here: no Microsoft package is stored in this repository.
const test = require('node:test');
const assert = require('node:assert');
const { spawnSync } = require('child_process');
const fs = require('fs'), os = require('os'), path = require('path'), zlib = require('zlib');

const TOOL = path.join(__dirname, '..', 'tools', 'symbols', 'symbols.js'), SERVER = path.join(path.dirname(TOOL), 'server.js');
const temporary = (name) => fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), `aldc-symbols-${name}-`)));
const cache = process.env.ALDC_SYMBOLS_CACHE = temporary('cache');
delete process.env.CLAUDE_PROJECT_DIR; delete process.env.COPILOT_SESSION_CWD;
const { query, relationTables } = require(TOOL);

/** An .app: 40 bytes of header, then a ZIP. */
function app(entries, { header = 40, store = false } = {}) {
  const locals = [], central = [];
  let at = 0;
  for (const [name, content] of Object.entries(entries)) {
    const n = Buffer.from(name), raw = Buffer.from(content), data = store ? raw : zlib.deflateRawSync(raw);
    const l = Buffer.alloc(30); l.writeUInt32LE(0x04034b50, 0); l.writeUInt16LE(store ? 0 : 8, 8); l.writeUInt32LE(data.length, 18); l.writeUInt32LE(raw.length, 22); l.writeUInt16LE(n.length, 26);
    const c = Buffer.alloc(46); c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(store ? 0 : 8, 10); c.writeUInt32LE(data.length, 20); c.writeUInt32LE(raw.length, 24); c.writeUInt16LE(n.length, 28); c.writeUInt32LE(at, 42);
    locals.push(l, n, data); central.push(c, n); at += 30 + n.length + data.length;
  }
  const directory = Buffer.concat(central), end = Buffer.alloc(22), count = Object.keys(entries).length;
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(count, 8); end.writeUInt16LE(count, 10); end.writeUInt32LE(directory.length, 12); end.writeUInt32LE(at, 16);
  return Buffer.concat([Buffer.alloc(header, 'N'), ...locals, directory, end]);
}
const symbols = (reference) => ({ 'SymbolReference.json': `\uFEFF${JSON.stringify(reference)}\0` });
const type = (Name, sub, more = {}) => ({ Name, ...(sub ? { Subtype: { Name: sub } } : {}), ...more });
const field = (Id, Name, TypeDefinition, props = {}) => ({ Id, Name, TypeDefinition, Properties: Object.entries(props).map(([n, Value]) => ({ Name: n, Value })) });
const parameter = (Name, TypeDefinition, IsVar) => ({ Name, TypeDefinition, ...(IsVar ? { IsVar } : {}) });

const BASE = { AppId: 'base', Name: 'Demo Base', Publisher: 'Demo', Version: '2.9.0.0', Namespaces: [{ Name: 'Demo', Namespaces: [{ Name: 'Sales',
  Tables: [
    { Id: 18, Name: 'Client', Fields: [field(1, 'No.', type('Code[20]')), field(2, 'Kind', type('Option', null, { OptionMembers: ['A', 'B'] })), field(3, 'Old', type('Text[5]'), { ObsoleteState: 'Pending' })],
      Keys: [{ Name: 'PK', FieldNames: ['No.'] }], Methods: [{ Name: 'Check', Parameters: [] }, { Name: 'Hidden', IsLocal: true }, { Name: 'Inner', IsInternal: true }] },
    { Id: 36, Name: 'Demo Cr.Memo Header', Fields: [field(1, 'Client No.', type('Code[20]'), { TableRelation: 'Client' }), field(2, 'Source', type('Code[20]'), { TableRelation: 'if (Type = const(Client)) Other."No." where("Client" = field(Client))' })] }],
  Codeunits: [{ Id: 80, Name: 'Demo-Post', ImplementedInterfaces: [{ Name: 'IPost' }], Methods: [
    { Name: 'OnBeforePost', IsLocal: true, Attributes: [{ Name: 'IntegrationEvent', Arguments: [{ Value: 'True' }, { Value: 'False' }] }], Parameters: [parameter('Header', type('Record', 'Demo Cr.Memo Header'), true), parameter('Temp', type('Record', '#0a1b#Client', { Temporary: true }), true)] },
    { Name: 'Run', Parameters: [parameter('List', type('List', null, { TypeArguments: [type('Interface', 'IPost')] })), parameter('Days', type('Date', null, { ArrayDimensions: [3] }))], ReturnTypeDefinition: type('Boolean') }] }],
  Interfaces: [{ Id: -1, Name: 'IPost', Methods: [] }],
  Pages: [{ Id: 21, Name: 'Client Card', Properties: [{ Name: 'SourceTable', Value: '18' }], Controls: [{ Name: 'Content', Controls: [{ Name: 'No.', Properties: [{ Name: 'SourceExpression', Value: 'Rec."No."' }], Actions: [{ Name: 'Look' }] }] }], Actions: [{ Name: 'Processing', Actions: [{ Name: 'Post' }] }] }],
  EnumTypes: [{ Id: 5, Name: 'State', Values: [{ Name: 'Open' }, { Ordinal: 1, Name: 'Closed' }] }] }] }] };
const ADDON = { AppId: 'addon', Name: 'Demo Add-on', Publisher: 'Demo', Version: '1.0.0.0',
  TableExtensions: [{ Id: 50000, Name: 'Client Ext', TargetObject: '#0a1b#Client', Fields: [field(50000, 'Score', type('Decimal'))] }] };

function project(packages, root = temporary('project')) {
  for (const [file, data] of Object.entries(packages)) {
    fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
    fs.writeFileSync(path.join(root, file), data);
  }
  return root;
}
const demo = project({ 'App/.alpackages/Demo_Base_2.9.0.0.app': app(symbols(BASE)), 'Test/.alpackages/Demo_Base_2.9.0.0.app': app(symbols(BASE)), 'Test/.alpackages/Demo_Addon_1.0.0.0.app': app(symbols(ADDON), { store: true }) });
const ask = (name, input) => query(name, { project: demo, ...input });

test('find: objects of every project, exact names first, wildcards, types and counts', () => {
  assert.strictEqual(ask('find', { text: 'client' }), ['Table 18 "Client" · Demo.Sales · Demo Base', 'Page 21 "Client Card" source "Client" · Demo.Sales · Demo Base', 'TableExtension 50000 "Client Ext" extends "Client" · Demo Add-on'].join('\n'));
  assert.match(ask('find', { text: 'c*card' }), /^Page 21 /);
  assert.strictEqual(ask('find', { type: 'codeunit' }), 'Codeunit 80 "Demo-Post" implements "IPost" · Demo.Sales · Demo Base');
  assert.match(ask('find', { text: 'client', limit: 1 }), /^Table 18 .*\n1 of 3: narrow/);
  assert.match(ask('find', { text: 'nothing' }), /^0 objects\. Searched .*Demo Base 2\.9\.0\.0.*own AL source is not included/);
});

test('members: exact signatures, what extensions add, and what another app cannot call', () => {
  const table = ask('members', { object: '"client"' });
  assert.match(table, /^# Table 18 "Client".*\n3 fields, 1 procedures, 1 keys\nfield 1 "No\." Code\[20\]\nfield 2 "Kind" Option \(A,B\)\nfield 3 "Old" Text\[5\] OBSOLETE Pending\n/);
  assert.match(table, /key PK \("No\."\)/);
  assert.match(table, /# TableExtension 50000 "Client Ext" extends "Client" · Demo Add-on\n1 fields\nfield 50000 "Score" Decimal/);
  assert.match(table, /2 local or internal procedures left out/);
  assert.doesNotMatch(table, /Hidden|Inner/);
  const events = ask('members', { object: '80', kind: 'event' });
  assert.match(events, /event \[IntegrationEvent \+sender\] OnBeforePost\(var Header: Record "Demo Cr\.Memo Header"; var Temp: Record "Client" temporary\)/);
  assert.match(events, /not firing order/);
  assert.match(ask('members', { object: 'Demo-Post', match: 'run' }), /procedure Run\(List: List of \[Interface "IPost"\]; Days: array\[3\] of Date\): Boolean/);
  assert.match(ask('members', { object: 'State' }), /value 0 "Open"\nvalue 1 "Closed"/);
  assert.match(ask('members', { object: 'Client Card' }), /control "No\." = Rec\."No\."\naction "Look"\naction "Processing"\naction "Post"/);
  assert.match(ask('members', { object: 'Client', kind: 'event' }), /^0 members.*\n(?:.*\n)?Tables and pages also have trigger events/);
  assert.match(ask('members', { match: 'score' }), /# TableExtension 50000 .*\nfield 50000 "Score" Decimal/);
  assert.match(ask('members', { object: 'Client', limit: 2 }), /2 of 6: narrow/);
});

test('refs: relations, signatures, source pages, extensions and implementations, with their counts', () => {
  const client = ask('refs', { object: 'Client' });
  assert.match(client, /## fields related to it: 1\nTable "Demo Cr\.Memo Header" · 1 "Client No\."/, 'a relation counts, a filter does not');
  assert.match(client, /## events with it in the signature: 1\n/);
  assert.match(client, /## pages with it as source: 1\nPage 21 /);
  assert.match(client, /## extensions of it: 1\nTableExtension 50000 /);
  assert.match(client, /uses inside code bodies are not in the symbols/);
  assert.match(ask('refs', { object: 'IPost' }), /procedures with it in the signature: 1\n[^]*implementations of it: 1\nCodeunit 80 /);
  assert.match(ask('refs', { object: 'State' }), /0 references\./);
});

test('relations: the table, never the field, the condition or the filter', () => {
  const tables = (s) => [...relationTables(s)];
  assert.deepStrictEqual(tables('Customer'), ['table|customer']);
  assert.deepStrictEqual(tables('"Sales Header"."No." where("Document Type" = field("Document Type"))'), ['table|sales header']);
  assert.deepStrictEqual(tables('IF (Type=CONST(Item)) Item ELSE IF (Type=FILTER(A|B)) "G/L Account"."No."'), ['table|item', 'table|g/l account']);
  assert.ok(tables('System.Environment.Company.Name').includes('table|company'));
});

test('mistakes are explained: no packages, unknown object, type or kind', () => {
  const expected = (fn, re) => assert.throws(fn, (e) => e.expected === true && re.test(e.message));
  expected(() => query('find', { text: 'x', project: temporary('empty') }), /No symbol packages: .*Download the symbols/);
  expected(() => query('find', { text: 'x', project: path.join(demo, 'absent') }), /Folder not found/);
  expected(() => ask('members', { object: 'Clien' }), /No object named "Clien".*Similar: Table "Client"/);
  expected(() => ask('find', { text: 'x', type: 'Tabla' }), /Unknown type/);
  expected(() => ask('members', { object: 'Client', kind: 'campo' }), /Unknown kind/);
  expected(() => ask('members', { object: 18 }), /object must be text/);
  expected(() => ask('refs', {}), /Pass object/);
  expected(() => ask('constructor', {}), /Unknown query/);
});

test('a host that does not name the open folder is asked for an absolute project', () => {
  const plugin = path.join(__dirname, '..');
  const run = (...args) => spawnSync(process.execPath, [TOOL, 'find', 'client card', ...args], { cwd: plugin, encoding: 'utf8' });
  assert.match(run().stderr, /pass project with the absolute path/);
  assert.match(run('--project', 'App').stderr, /pass project with the absolute path/);
  assert.match(run('--project', demo).stdout, /^Page 21 /);
});

test('packages: unreadable ones are named, the newest version answers, a wrapped app is read', () => {
  const root = project({
    'App/.alpackages/Demo_Base_2.9.0.0.app': app(symbols(BASE)),
    'App/.alpackages/Demo_Base_2.10.0.0.app': app({ 'inner.app': app(symbols({ ...BASE, Version: '2.10.0.0', Tables: [{ Id: 99, Name: 'Brand New' }] })) }, { header: 0 }),
    'App/.alpackages/Broken.app': Buffer.from('not a package'),
    'App/.alpackages/Empty.app': app({ 'NavxManifest.xml': '<x/>' }) });
  const out = query('find', { text: 'brand', project: root });
  assert.match(out, /^Table 99 "Brand New"/);
  assert.match(out, /Demo Base: versions .*2\.9\.0\.0.* found, answered from 2\.10\.0\.0/);
  assert.match(out, /Not indexed: Broken\.app/);
  assert.match(out, /Not indexed: Empty\.app \(no readable SymbolReference\.json\)/);
  assert.throws(() => query('find', { text: 'x', project: project({ '.alpackages/Broken.app': Buffer.from('no') }) }), /None of the 1 packages/);
});

test('a rebuilt package is read again, and a damaged cache is rebuilt', () => {
  const root = project({ '.alpackages/Own_1.0.0.0.app': app(symbols({ AppId: 'own', Name: 'Own', Version: '1.0.0.0', Tables: [{ Id: 1, Name: 'First' }] })) });
  assert.match(query('find', { type: 'Table', project: root }), /"First"/);
  project({ '.alpackages/Own_1.0.0.0.app': app(symbols({ AppId: 'own', Name: 'Own', Version: '1.0.0.0', Tables: [{ Id: 1, Name: 'Second one' }] })) }, root);
  assert.match(query('find', { type: 'Table', project: root }), /"Second one"/);
  for (const f of fs.readdirSync(cache)) fs.writeFileSync(path.join(cache, f), '{');
  const again = spawnSync(process.execPath, [TOOL, 'find', '--type', 'Table', '--project', root], { encoding: 'utf8' });
  assert.match(again.stdout, /"Second one"/, again.stderr);
  assert.deepStrictEqual(fs.readdirSync(cache).filter((f) => f.endsWith('.tmp')), []);
  assert.deepStrictEqual(fs.readdirSync(root), ['.alpackages'], 'nothing is written in the project');
});

test('a git worktree answers from its main checkout', () => {
  const main = project({ '.git/worktrees/t1/HEAD': 'x', 'App/.alpackages/Demo_Base_2.9.0.0.app': app(symbols(BASE)) }), tree = temporary('worktree');
  fs.writeFileSync(path.join(tree, '.git'), `gitdir: ${path.join(main, '.git', 'worktrees', 't1')}\n`);
  fs.mkdirSync(path.join(tree, 'App'));
  for (const folder of [tree, path.join(tree, 'App')]) assert.match(query('find', { text: 'client card', project: folder }), /^Page 21 /);
});

test('a long answer is cut and says so', () => {
  const Methods = Array.from({ length: 150 }, (_, i) => ({ Name: `Do${i}`, Parameters: Array.from({ length: 12 }, (_, n) => parameter(`Parameter${n}`, type('Record', 'Client'))) }));
  const root = project({ '.alpackages/Big.app': app(symbols({ AppId: 'big', Name: 'Big', Version: '1.0.0.0', Codeunits: [{ Id: 1, Name: 'Big', Methods }] })) });
  const out = query('members', { object: 'Big', limit: 200, project: root });
  assert.ok(out.length < 16300, String(out.length));
  assert.match(out, /Answer cut at 16000 characters/);
});

test('the MCP server speaks the protocol over stdio and answers for the workspace of each host', () => {
  const lines = [{ id: 1, method: 'initialize', params: { protocolVersion: '2025-03-26' } }, { method: 'notifications/initialized' }, { id: 2, method: 'tools/list' },
    { id: 3, method: 'tools/call', params: { name: 'find', arguments: { text: 'client card' } } }, { id: 4, method: 'tools/call', params: { name: 'members', arguments: { object: 'Nobody' } } },
    { id: 5, method: 'tools/call', params: { name: 'write' } }, { id: 6, method: 'resources/list' }].map((m) => JSON.stringify({ jsonrpc: '2.0', ...m }));
  for (const variable of ['CLAUDE_PROJECT_DIR', 'COPILOT_SESSION_CWD']) {
    const r = spawnSync(process.execPath, [SERVER], { input: `${lines.join('\n')}\nnot json\n`, encoding: 'utf8', cwd: path.dirname(SERVER), env: { ...process.env, [variable]: demo } });
    const out = r.stdout.trim().split('\n').map((l) => JSON.parse(l));
    assert.strictEqual(r.stderr, '');
    assert.deepStrictEqual(out.map((m) => m.id), [1, 2, 3, 4, 5, 6, null]);
    assert.strictEqual(out[0].result.protocolVersion, '2025-03-26');
    assert.deepStrictEqual(out[1].result.tools.map((t) => t.name), ['find', 'members', 'refs']);
    assert.ok(out[1].result.tools.every((t) => t.annotations.readOnlyHint));
    assert.match(out[2].result.content[0].text, /^Page 21 /);
    assert.strictEqual(out[3].result.isError, true);
    assert.deepStrictEqual(out.slice(4).map((m) => m.error.code), [-32602, -32601, -32700]);
  }
});
