#!/usr/bin/env node
'use strict';
// Canonical adaptation of Lab init.mjs and Codex install_runtime.py (b2ce9d9...).
// Distributed with the same transaction engine as Chat. Default is a dry run.
const fs = require('fs');
const path = require('path');
const tx = require('./install-transaction');
const { verify, walk, normalized } = require('./package-provenance');
function overlaps(project, pluginRoot, platform = process.platform) {
  const paths = platform === 'win32' ? path.win32 : path;
  const canonical = p => {
    const resolved = paths.resolve(p);
    return platform === 'win32' ? resolved.toLowerCase() : resolved;
  };
  const target = canonical(project), source = canonical(pluginRoot);
  const prefix = p => p.endsWith(paths.sep) ? p : p + paths.sep;
  return target === source || target.startsWith(prefix(source)) || source.startsWith(prefix(target));
}
// 6.0.14: instruction files that another host also loads. Copilot CLI and VS Code's Copilot harness load
// CLAUDE.md, AGENTS.md, .github/copilot-instructions.md and .github/instructions/ together with this plugin
// (measured with Copilot CLI 1.0.124); Claude Code loads only CLAUDE.md and .claude/rules. Files left by the
// ALDC 5.3.0 collection route to agents this plugin no longer has.
function otherInstructions(project, plansRoot = ".claude/plans") {
  const exists = (rel) => fs.existsSync(path.join(project, rel));
  const text = (rel) => { try { return fs.readFileSync(path.join(project, rel), "utf8"); } catch { return ""; } };
  const list = (rel, re) => { try { return fs.readdirSync(path.join(project, rel)).filter((f) => re.test(f)).map((f) => `${rel}/${f}`); } catch { return []; } };
  const aldc = (rel) => /ALDC|AL Development Collection|al-developer|al-planning-subagent|al-conductor/i.test(text(rel));
  const warnings = [];
  const old = [".github/copilot-instructions.md", ...list(".github/instructions", /^al-.*\.instructions\.md$/i), ...list(".github/agents", /^(al-|dredd).*\.agent\.md$/i), ...list(".github/prompts", /^al-.*\.prompt\.md$/i)]
    .filter((rel) => exists(rel) && aldc(rel));
  if (old.length) warnings.push({ files: old, why: "These come from the ALDC 5.3.0 collection for Copilot Chat. Copilot CLI and VS Code's Copilot harness load them together with this plugin, and they route to agents it no longer has (al-developer, phase subagents).",
    action: "Remove them, unless this project still uses ALDC 5.3.0 in VS Code's Local harness. Claude Code does not read them." });
  if (exists(".github/copilot-instructions.md") && !old.includes(".github/copilot-instructions.md")) warnings.push({ files: [".github/copilot-instructions.md"], why: "Copilot CLI loads it next to CLAUDE.md; Claude Code does not.", action: "Keep it consistent with CLAUDE.md, or move what ALDC needs into CLAUDE.md." });
  if (exists("AGENTS.md")) warnings.push({ files: ["AGENTS.md"], why: "Copilot CLI loads AGENTS.md and CLAUDE.md together; Claude Code loads only CLAUDE.md.", action: "Keep the two consistent: put ALDC's instructions in CLAUDE.md, and do not repeat or contradict them in AGENTS.md." });
  // A 5.3.0 project keeps its own aldc.yaml (plans.root: .github/plans). The plugin's tools read
  // plans.root, but its agents write to ${plansRoot}: the two would not find each other's files.
  const declared = (text("aldc.yaml").match(/^plans:[ \t]*\r?\n(?:[ \t]*#.*\r?\n)*[ \t]+root:[ \t]*["']?([^"'#\r\n]+?)["']?[ \t]*(?:#.*)?$/m) || [])[1];
  const norm = (p) => String(p).trim().replace(/\\/g, "/").replace(/^\.\//, "").replace(/\/+$/, "");
  if (declared && norm(declared) !== norm(plansRoot)) warnings.push({ files: ["aldc.yaml"], why: `plans.root is "${norm(declared)}". This plugin's tools (factory, tickets) read plans.root, but its agents write requirements to ${plansRoot}, so they would not find each other's files.`,
    action: `Move the requirement folders from ${norm(declared)}/ to ${plansRoot}/, then set plans.root: "${plansRoot}" (and audits.root: "${plansRoot.replace(/plans$/, "audits")}") in aldc.yaml.` });
  return warnings;
}
function initialize({ project, pluginRoot, host, apply = false, force = false, rollback = false, check = false }) {
  project = path.resolve(project); pluginRoot = path.resolve(pluginRoot);
  if (overlaps(project, pluginRoot)) throw Error('Choose a project outside the plugin source tree');
  const descriptor = JSON.parse(fs.readFileSync(path.join(pluginRoot, 'surface.json'), 'utf8'));
  const surface = descriptor.surface;
  if (!['claude', 'cli', 'codex'].includes(surface)) throw Error('Unsupported plugin surface');
  // plans.root travels with the distribution: the generator resolves it from
  // aldc.yaml once and records it here, so no YAML reader is needed at install time.
  const plansRoot = descriptor.plansRoot || '.github/plans';
  if (typeof plansRoot !== 'string' || !plansRoot || path.isAbsolute(plansRoot) || plansRoot.split(/[\\/]/).includes('..')) {
    throw Error('surface.json: plansRoot must be a relative path inside the project');
  }
  if (rollback) return tx.rollback(project, surface);
  if (check) return { drift: tx.drift(project, surface), hostLoading: 'unverified' };
  verify(pluginRoot); // Check all locked payloads before planning a project write.
  const files = new Map();
  const put = (rel, content, opts = {}) => {
    if (files.has(rel)) throw Error(`Duplicate destination: ${rel}`);
    files.set(rel, { content, ...opts });
  };
  const copy = (src, dst, opts) => put(dst, normalized(fs.readFileSync(path.join(pluginRoot, src))), opts);
  const ruleDest = surface === 'claude' ? '.claude/rules' : surface === 'cli' ? '.github/instructions' : '.agents/skills/aldc/references/rules';
  // The Claude Code plugin ships its rules as `rules/`; the CLI distribution keeps
  // `rules-templates/`, which is the folder name its own generator writes.
  const ruleSource = surface === 'claude' ? 'rules' : 'rules-templates';
  if (surface !== 'codex') for (const rel of walk(pluginRoot, ruleSource)) copy(rel, `${ruleDest}/${path.basename(rel)}`);
  copy('templates/memory-template.md', `${plansRoot}/memory.md`, { seed: true });
  if (surface === 'codex') {
    // Codex is the one surface whose plans root is neither the consumers' default
    // (.github/plans, as in the CLI) nor resolvable from an installed package dir
    // (as install.js does for Claude Code via plansRootOf). Local bootstrap is its
    // only path, so it declares the root in the project: without this, the project's
    // own bcquality/config.js and aldc-validate would look under .github/plans.
    // Seeded, so a project that already has an aldc.yaml keeps it.
    copy('aldc.yaml', 'aldc.yaml', { seed: true });
    for (const rel of walk(pluginRoot, 'skills')) copy(rel, '.agents/' + rel);
    for (const rel of walk(pluginRoot, 'agents')) copy(rel, '.codex/' + rel);
  }
  let guidance = surface === 'claude' ? 'CLAUDE.md' : 'AGENTS.md';
  if (surface !== 'claude' && tx.read(project, 'AGENTS.override.md') !== null) guidance = 'AGENTS.override.md';
  const before = tx.read(project, guidance);
  const fragment = fs.readFileSync(path.join(pluginRoot, 'project-guidance.md'), 'utf8');
  // Only the ALDC block is managed; preserve surrounding text, including CRLF.
  put(guidance, tx.managedBlock(before, fragment, surface.toUpperCase()), { retain: true, merge: before === null || !before.toString('utf8').includes(`<!-- BEGIN ALDC ${surface.toUpperCase()} -->`) });
  // Keep a single reversible transaction when CLIs take turns updating a shared project.
  const previous = JSON.parse(tx.read(project,'.aldc-install/claude.json') || 'null');
  const codex = host === 'codex' || previous?.files?.['.codex/agents/al-conductor.toml'];
  let conflicts = [];
  if (codex) {
    const adapter = require('./codex-project');
    conflicts = adapter.conflicts(project);
    if (apply && conflicts.length) throw Error(conflicts.join('\n'));
    adapter.addProfiles(project,pluginRoot,put);
    const preview = tx.apply({root:project,surface,files,force,dryRun:true});
    if (apply && preview.files.some(f=>f.action==='collision')) throw Error('Review Codex profile collisions before applying');
  }
  const result = tx.apply({ root: project, surface, files, force, dryRun: !apply });
  const warnings = surface === 'claude' ? otherInstructions(project, plansRoot) : [];
  return { ...result, surface, guidance, ...(codex ? {host:'codex',conflicts} : {}), hostLoading: 'unverified', ...(warnings.length ? { warnings } : {}),
    note: 'Review collisions. Restart the host and inspect loaded sources; do not combine a Codex plugin install with its local bootstrap copies.' };
}
if (require.main === module) {
  try {
    const opts = { project: process.cwd(), pluginRoot: path.resolve(__dirname, '..') };
    const args = process.argv.slice(2);
    for (let i=0; i<args.length; i++) {
      const arg = args[i];
      if (arg === '--project' && args[i+1]) opts.project = args[++i];
      else if (arg === '--host' && args[i+1] === 'codex') opts.host = args[++i];
      else if (arg === '--apply') opts.apply = true;
      else if (arg === '--force') opts.force = true;
      else if (arg === '--rollback') opts.rollback = true;
      else if (arg === '--verify') opts.check = true;
      else throw Error(`Unknown or incomplete argument: ${arg}`);
    }
    const result = initialize(opts); console.log(JSON.stringify(result, null, 2));
    if (result.conflicts?.length || result.drift?.length || result.files?.some(f => f.action === 'collision')) process.exitCode = 2;
  } catch (error) { console.error(error.message); process.exitCode = 1; }
}
module.exports = { initialize, overlaps, otherInstructions };
