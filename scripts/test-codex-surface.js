'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), os = require('node:os');
const { randomUUID } = require('node:crypto');
const pluginRoot = path.resolve(__dirname, '../claude-plugin');
const rt = require('../claude-plugin/hooks/aldc-runtime');
const { scout } = require('../claude-plugin/hooks/flow-scout');
const { gate } = require('../claude-plugin/hooks/artifact-gate');
const { initialize } = require('../claude-plugin/scripts/init');
const factory = require('../tools/factory/factory');
function project(t) {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'aldc codex-'));
  t.after(() => fs.rmSync(cwd, { force: true, recursive: true, maxRetries: 5 }));
  return cwd;
}
const subscriber = "[EventSubscriber(ObjectType::Codeunit, Codeunit::\"Sales-Post\", 'OnAfterPostSalesDoc', '', false, false)]";
test('Codex multi-file patches check the publisher once, then inspect every resulting file', t => {
  const cwd = project(t), session_id = randomUUID();
  const file = 'Test folder/Demo.al';
  const p = { cwd, session_id, tool_name: 'apply_patch', tool_input: { command:
    '*** Begin Patch\n*** Update File: README.md\n@@\n+text\n*** Add File: '+file+'\n+'+subscriber+'\n*** Add File: demo-review-final.json\n+{}\n*** End Patch' } };
  assert.equal(scout(p)?.hookSpecificOutput.permissionDecision, 'deny');
  assert.equal(scout(p), null);
  fs.mkdirSync(path.join(cwd, 'Test folder'));
  fs.writeFileSync(path.join(cwd, file), subscriber);
  fs.writeFileSync(path.join(cwd, 'demo-review-final.json'), '{}');
  assert.match(gate(p).reason, /one-line comment/);
  fs.writeFileSync(path.join(cwd, file), '// Justification\n'+subscriber);
  assert.match(gate(p).reason, /security/);
  const known = randomUUID();
  scout({ session_id:known, tool_name:'mcp__al-symbols-mcp__al_search_object_members', tool_input:{ objectName:'Sales-Post' } });
  assert.equal(scout({ ...p, session_id:known }), null);
});
test('Codex routes only to its own host and an unambiguous provider', t => {
  const home = project(t);
  const env = { CODEX_HOME:home, CODEX_THREAD_ID:'id' };
  assert.equal(factory.defaultHost(env), 'codex');
  assert.equal(factory.defaultHost({CODEX_HOME:home},path.join(home,'plugins/cache/market/aldc/6/tools/factory')), 'codex');
  assert.equal(rt.bcqualityResolve(env).root, null);
  for (const v of ['1','2']) {
    const dir = path.join(home, 'plugins/cache/bcquality/bcquality', v);
    fs.mkdirSync(path.join(dir, 'skills/al-code-review'), { recursive:true });
    fs.writeFileSync(path.join(dir, 'skills/al-code-review/SKILL.md'), 'test');
    if (v === '1') assert.equal(rt.bcqualityResolve(env).root, dir);
  }
  assert.match(rt.bcqualityResolve(env).problem, /multiple/i);
  assert.equal(rt.bcqualityResolve({ ...env, BCQUALITY_HOME:path.join(home,'gone') }).root, null);
});
test('Codex bootstrap shares plans and preserves local instructions, verifies and rolls back', t => {
  const cwd = project(t), opts = { project:cwd, pluginRoot, host:'codex' };
  const guidance = path.join(cwd,'AGENTS.override.md');
  fs.writeFileSync(guidance, 'Owner text\n');
  assert.equal(initialize(opts).dryRun, true);
  assert.ok(!fs.existsSync(path.join(cwd,'.codex')));
  initialize({...opts, apply:true});
  assert.equal(fs.readdirSync(path.join(cwd,'.codex/agents')).length,8);
  assert.match(fs.readFileSync(path.join(cwd,'.codex/agents/al-reviewer.toml'),'utf8'), /sandbox_mode = "read-only"/);
  assert.match(fs.readFileSync(guidance,'utf8'), /Owner text[\s\S]+\.claude\/plans/);
  assert.ok(fs.existsSync(path.join(cwd,'.claude/plans/memory.md')));
  assert.ok(!fs.existsSync(path.join(cwd,'.agents/skills')));
  assert.equal(initialize({...opts,apply:true}).transaction,null);
  assert.deepEqual(initialize({...opts,check:true}).drift,[]);
  initialize({...opts,rollback:true});
  assert.equal(fs.readFileSync(guidance,'utf8'),'Owner text\n');
});
test('Codex refuses split plans before installing profiles', t=>{
  const cwd = project(t);
  fs.writeFileSync(path.join(cwd,'aldc.yaml'), 'plans:\n  root: ".agents/plans"\n');
  assert.throws(()=>initialize({project:cwd,pluginRoot,host:'codex',apply:true}), /plans.root/);
  assert.ok(!fs.existsSync(path.join(cwd,'.codex')));
});
