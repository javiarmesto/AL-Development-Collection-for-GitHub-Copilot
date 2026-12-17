'use strict';
const fs = require('node:fs'), path = require('node:path');
const tx = require('./install-transaction');
const roles = ['al-architect','al-conductor','al-implementer','al-knowledge-consultant','al-researcher','al-reviewer','al-spec-agent','al-triage'];
const guidance = `For ALDC in Codex, read CLAUDE.md, applicable .claude/rules and the installed aldc plugin's docs/codex-runtime.md.
Use .claude/plans for requirements, .claude/audits for audits, and --host codex on factory steps.
Resume tickets from disk. Honor human approvals and run scripts/check-codex.js from the plugin before closing.`;

function conflicts(project) {
  const issues = [];
  const yaml = tx.read(project,'aldc.yaml');
  const data = yaml && require('../tools/vendor/yaml').loadYaml().load(yaml.toString('utf8'));
  for (const key of ['plans','audits']) {
    const declared = data?.[key]?.root;
    if (declared != null && path.resolve(project,String(declared)) !== path.resolve(project,'.claude',key))
      issues.push(`${key}.root points to ${declared}. Reconcile with .claude/${key} before writing.`);
    for (const base of ['.agents','.github']) {
      const dir = path.join(project,base,key);
      if (fs.existsSync(dir) && fs.readdirSync(dir).length)
        issues.push(`Review ${base}/${key} alongside .claude/${key}. Archive the old tree after reconciliation.`);
    }
  }
  if (tx.read(project,'.agents/skills/aldc/SKILL.md'))
    issues.push('Legacy .agents/skills/aldc bootstrap active. Back up and retire it before enabling the plugin.');
  return issues;
}

function profile(root, name) {
  const source = fs.readFileSync(path.join(root,'agents',name+'.md'),'utf8').replace(/\r\n/g,'\n');
  const description = source.match(/^description: (.+)$/m)[1];
  const mode = ['al-architect','al-spec-agent','al-implementer','al-conductor'].includes(name) ? 'workspace-write' : 'read-only';
  const contract = source.replace(/^---\n[\s\S]*?\n---\n/, '').replaceAll('docs/claude-runtime.md','docs/codex-runtime.md');
  const instructions = `Use the Codex bindings below for all host-specific instructions in the shared role. The caller supplies the installed ALDC root. Read only the tools and paths available here. Never start another CLI.\n${fs.readFileSync(path.join(root,'docs/codex-runtime.md'),'utf8')}\n\n${contract}`;
  return `name = "${name}"\ndescription = ${JSON.stringify(description)}\nsandbox_mode = "${mode}"\ndeveloper_instructions = ${JSON.stringify(instructions)}\n`;
}

function addProfiles(project, pluginRoot, put) {
  const target = tx.read(project,'AGENTS.override.md') === null ? 'AGENTS.md' : 'AGENTS.override.md';
  const old = tx.read(project,target);
  put(target,tx.managedBlock(old,guidance,'CODEX'), {retain:true, merge: !old?.includes('<!-- BEGIN ALDC CODEX -->')});
  for (const name of roles) put('.codex/agents/'+name+'.toml',profile(pluginRoot,name));
}
module.exports = {conflicts, addProfiles, roles};
