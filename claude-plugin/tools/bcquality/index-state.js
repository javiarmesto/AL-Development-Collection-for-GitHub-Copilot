#!/usr/bin/env node
'use strict';
/**
 * BCQuality knowledge-index state and (explicit) build.
 *
 * status : observe only — does the index exist, is it fresh for the pinned corpus?
 * build  : run the provider's generator, then write the ALDC receipt.
 *
 * Never probes the provider for review purposes and never fabricates evidence:
 * `prebuilt` requires a receipt whose corpusSha matches the observed corpus.
 *
 * The generator needs PowerShell 7 (`pwsh`): it dot-sources Knowledge-Retrieval.ps1,
 * which uses `ConvertFrom-Json -AsHashtable`. Windows PowerShell 5 cannot run it.
 *
 * 6.0.16, plugin mode (the plugin's own copy): status reports the session's BCQuality root and where it came from,
 * the index file a step would use (--index-path, ALDC_BCQ_INDEX_PATH, or the root's knowledge-index.json), whether
 * it is valid and fresh for this root and these layers (checked in Node, see knowledge-index.js), whether this
 * machine could generate one, and the fallback when it cannot. A fresh index is `reusable`: usable discovery
 * metadata, never the multiroot `prebuilt` receipt. build runs BCQuality's own generator into that file (never
 * inside the project), validates the result and writes the run's evidence next to it; only that run is
 * `generated`. It was `unobserved` before, so nothing told a plugin user which index a step would read.
 */
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawnSync } = require('node:child_process');
const { readConfig } = require('./config');
const KI = require('./knowledge-index');

const RECEIPT = '.github/aldc-bcquality-index.json';
// unobserved = not applicable, not a failure; reusable = plugin mode, a fresh index of the session's root.
const OK_STATES = new Set(['prebuilt', 'generated', 'reusable', 'unobserved']);
const FALLBACK = "READ's path-based discovery (by domain folder across the enabled layers); a retrieval failure is not an empty corpus";

// Exit 0 when there is nothing for the caller to do: a usable index, a mode that has
// none, or a machine that cannot run the generator at all. A missing or stale index on
// a machine that COULD build one is the single actionable case, and keeps exit 1 so a
// script can branch on it (`aldc bcq-index || aldc bcq-index --build`).
const ok = result => OK_STATES.has(result.status) || result.attemptable === false;

function sha256(file) {
  return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
}

function readJson(file) {
  // Tolerate a UTF-8 BOM: a receipt written by Windows PowerShell may carry one.
  return JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
}

function corpusRevision(home) {
  const r = spawnSync('git', ['-C', home, 'rev-parse', 'HEAD'], { encoding: 'utf8' });
  return r.status === 0 ? r.stdout.trim() : null;
}

function resolveHome(workspace, b) {
  return path.resolve(workspace, process.env.BCQUALITY_HOME || b.home);
}

// Only PowerShell 7 can run the generator. Probing costs a process, so it is asked
// only where the answer changes what the caller should do: when there is no usable
// index. A fresh one is already the answer and never pays for it.
function pwshAvailable() {
  const probe = spawnSync('pwsh', ['-NoProfile', '-Command', 'exit 0'], { encoding: 'utf8' });
  return !probe.error && probe.status === 0;
}

/** The session's BCQuality root as the plugin hooks resolve it, with its provenance. */
function pluginRoot() {
  const runtime = require('../../hooks/aldc-runtime.js');
  const r = runtime.bcqualityResolve(process.env);
  const prov = r.root ? runtime.bcqualityProvenance(r.root, process.env) : { rootSource: r.source || 'none', version: null, head: null };
  return { root: r.root, rootSource: r.root ? prov.rootSource : r.source || 'none', version: prov.version, head: prov.head, problem: r.problem, note: r.note,
    layers: runtime.bcqualityLayers(process.env) };
}

function pluginStatus(workspace, opts = {}) {
  const s = pluginRoot();
  const head = { mode: 'plugin', root: s.root, rootSource: s.rootSource, version: s.version, head: s.head, layers: s.layers };
  if (!s.root) return { status: 'not-attempted', ...head, attemptable: false, fallback: FALLBACK,
    detail: s.problem || `no BCQuality plugin found${s.note ? `. ${s.note}` : ''}` };
  const where = KI.indexPathFor(s.root, { indexPath: opts.indexPath });
  const index = KI.inspect(s.root, where.path, s.layers);
  const generator = path.join(s.root, 'tools', 'Build-KnowledgeIndex.ps1');
  const out = { ...head, indexPath: where.path, indexSource: where.source, index, ...(s.note ? { note: s.note } : {}) };
  if (index.state === 'fresh') {
    const evidence = readEvidence(where.path, index.sha256);
    return { status: 'reusable', ...out, ...(evidence ? { evidence } : {}),
      detail: `fresh for this root and layers (${index.articleCount} articles); pass ${where.path} to the step as discovery metadata` };
  }
  // Only a missing or stale index pays for the PowerShell probe.
  const generation = { generator: fs.existsSync(generator), pwsh: pwshAvailable() };
  const attemptable = generation.generator && generation.pwsh;
  return { status: 'not-attempted', ...out, generation, attemptable, fallback: FALLBACK,
    detail: `index ${index.state}: ${index.reasons.join('; ')}` + (attemptable ? '; run build to generate it' : `; this machine cannot generate it (${generation.generator ? 'PowerShell 7 (pwsh) unavailable' : 'no Build-KnowledgeIndex.ps1 in this BCQuality'}), so steps use the fallback`) };
}

const evidencePath = (indexPath) => path.join(path.dirname(indexPath), path.basename(indexPath, '.json') + '.aldc-evidence.json');

/** The evidence of the build that wrote this index, when it still describes the file on disk. */
function readEvidence(indexPath, sha) {
  try {
    const e = readJson(evidencePath(indexPath));
    return e.indexSha256 === sha ? { file: evidencePath(indexPath), generatedAt: e.generatedAt, command: e.command } : null;
  } catch { return null; }
}

/** Plugin mode: aldc.yaml says so, or the project has no aldc.yaml and the plugin's own default (claude-plugin/aldc.yaml) applies. */
const pluginMode = (cfg) => cfg.bcquality.enabled !== false && (cfg.bcquality.mode === 'plugin' || !cfg.configSha256);

function status(workspace = '.', opts = {}) {
  const cfg = readConfig(workspace), b = cfg.bcquality;
  if (pluginMode(cfg)) return pluginStatus(workspace, opts);
  if (b.mode !== 'external-multiroot' || b.enabled === false) {
    return { status: 'unobserved', detail: `index state is not applicable in mode=${b.mode}, enabled=${b.enabled}` };
  }
  const home = resolveHome(workspace, b);
  const indexPath = path.join(home, 'knowledge-index.json');
  const receiptPath = path.resolve(workspace, RECEIPT);
  // `attemptable: false` says the gap cannot be closed on this machine, so reporting it
  // is informative rather than actionable - and the caller must not be told to run
  // --build, which would only repeat the same answer.
  const reachable = () => (pwshAvailable() ? {} : { attemptable: false });

  if (!fs.existsSync(home)) return { status: 'not-attempted', home, ...reachable(), detail: 'corpus not installed' };
  const corpus = corpusRevision(home);
  if (!fs.existsSync(indexPath)) return { status: 'not-attempted', home, corpus, ...reachable(), detail: 'no knowledge-index.json' };

  let receipt = null;
  try { receipt = readJson(receiptPath); } catch { /* absent or unreadable */ }
  const hash = sha256(indexPath);
  const fresh = Boolean(receipt && corpus && receipt.corpusSha === corpus && receipt.indexSha256 === hash);

  return {
    status: fresh ? 'prebuilt' : 'not-attempted',
    home, indexPath, corpus, indexSha256: hash,
    generatedAt: receipt?.generatedAt ?? null,
    ...(fresh ? {} : reachable()),
    detail: fresh ? 'receipt matches the observed corpus revision'
                  : receipt ? 'receipt is stale or does not match this corpus' : 'no receipt'
  };
}

/** PowerShell single-quoted literal. */
const psq = (s) => `'${String(s).replace(/'/g, "''")}'`;

function pluginBuild(workspace, opts = {}) {
  const s = pluginRoot();
  const head = { mode: 'plugin', root: s.root, rootSource: s.rootSource, version: s.version, head: s.head, layers: s.layers };
  if (!s.root) return { status: 'not-attempted', ...head, attemptable: false, fallback: FALLBACK, detail: s.problem || 'no BCQuality plugin found' };
  const where = KI.indexPathFor(s.root, { indexPath: opts.indexPath });
  // Entry: generated artifacts stay outside the target repository.
  if (KI.inside(workspace, where.path)) return { status: 'failed', ...head, indexPath: where.path,
    detail: `refused: ${where.path} is inside the project; BCQuality's index must stay outside the target repository. Pass --index-path to a folder the launcher owns.` };
  const generator = path.join(s.root, 'tools', 'Build-KnowledgeIndex.ps1');
  if (!fs.existsSync(generator)) return { status: 'not-attempted', ...head, attemptable: false, fallback: FALLBACK, detail: `generator not found: ${generator}` };
  if (!pwshAvailable()) return { status: 'not-attempted', ...head, attemptable: false, fallback: FALLBACK,
    detail: 'PowerShell 7 (pwsh) unavailable; steps use the fallback' };
  const dir = path.dirname(where.path);
  try { fs.mkdirSync(dir, { recursive: true }); fs.accessSync(dir, fs.constants.W_OK); }
  catch { return { status: 'not-attempted', ...head, indexPath: where.path, attemptable: false, fallback: FALLBACK,
    detail: `${dir} is not writable (an immutable BCQuality copy?): pass --index-path to a folder the launcher owns` }; }
  // Generate into a temporary file and move it into place only once valid: a failed run leaves the old index as it was.
  const temp = `${where.path}.${process.pid}.tmp.json`;
  const script = `& ${psq(generator)} -BCQualityRoot ${psq(s.root)} -IndexPath ${psq(temp)} -EnabledLayers @(${s.layers.map(psq).join(',')})`;
  const command = ['pwsh', '-NoProfile', '-NonInteractive', '-Command', script];
  const started = new Date().toISOString();
  const run = spawnSync(command[0], command.slice(1), { encoding: 'utf8' });
  const tail = (t) => String(t || '').trim().split(/\r?\n/).slice(-20).join('\n');
  const index = fs.existsSync(temp) ? KI.inspect(s.root, temp, s.layers) : null;
  const valid = !run.error && run.status === 0 && index?.state === 'fresh';
  const evidence = { tool: 'aldc index-state build (plugin mode)', command, exitCode: run.status, startedAt: started, generatedAt: new Date().toISOString(),
    stdout: tail(run.stdout), stderr: tail(run.stderr || run.error?.message), root: s.root, rootSource: s.rootSource, bcqualityVersion: s.version, bcqualityHead: s.head,
    layers: s.layers, indexPath: where.path, indexSha256: index?.sha256 || null, sourceSnapshot: index?.sourceSnapshot || null, articleCount: index?.articleCount ?? null,
    validation: index ? { state: index.state, reasons: index.reasons } : { state: 'missing', reasons: ['the generator wrote no index'] } };
  if (!valid) {
    try { fs.unlinkSync(temp); } catch { /* none written */ }
    return { status: 'failed', ...head, indexPath: where.path, fallback: FALLBACK, evidence,
      detail: (run.error?.message || tail(run.stderr) || tail(run.stdout) || `index ${index?.state || 'missing'}: ${(index?.reasons || []).join('; ')}`).slice(0, 500) };
  }
  fs.renameSync(temp, where.path);
  fs.writeFileSync(evidencePath(where.path), JSON.stringify(evidence, null, 2) + '\n');
  return { status: 'generated', ...head, indexPath: where.path, indexSource: where.source, index: { ...index, file: where.path }, evidence: { file: evidencePath(where.path), ...evidence },
    detail: `generated in this run (${index.articleCount} articles) and validated; pass ${where.path} to the step` };
}

function build(workspace = '.', opts = {}) {
  const cfg = readConfig(workspace), b = cfg.bcquality;
  if (pluginMode(cfg)) return pluginBuild(workspace, opts);
  if (b.mode !== 'external-multiroot' || b.enabled === false) {
    return { status: 'unobserved', detail: `build is not applicable in mode=${b.mode}, enabled=${b.enabled}` };
  }
  const home = resolveHome(workspace, b);
  const generator = path.join(home, 'tools', 'Build-KnowledgeIndex.ps1');
  if (!fs.existsSync(generator)) return { status: 'failed', detail: `generator not found: ${generator}` };

  // Only pwsh (PowerShell 7). `powershell.exe` (5.x) cannot run the generator.
  const probe = spawnSync('pwsh', ['-NoProfile', '-Command', 'exit 0'], { encoding: 'utf8' });
  if (probe.error || probe.status !== 0) {
    // Not a failure and not fixable here: without PowerShell 7 no run of this command
    // could ever build the index, so it must not fail the build that asked for it.
    return { status: 'not-attempted', attemptable: false,
             detail: 'PowerShell 7 (pwsh) unavailable; reviewers use path-based discovery' };
  }

  const indexPath = path.join(home, 'knowledge-index.json');
  try { fs.unlinkSync(indexPath); } catch { /* no stale index */ }

  const run = spawnSync('pwsh', ['-NoProfile', '-File', generator, '-BCQualityRoot', home], { encoding: 'utf8' });
  if (run.error || run.status !== 0 || !fs.existsSync(indexPath)) {
    const why = run.error?.message || run.stderr || run.stdout || 'generator failed';
    return { status: 'failed', detail: why.trim().slice(0, 500) };
  }
  const receipt = {
    status: 'prebuilt',
    indexPath,
    indexSha256: sha256(indexPath),
    corpusSha: corpusRevision(home),
    generatedAt: new Date().toISOString(),
    generator: 'tools/Build-KnowledgeIndex.ps1'
  };
  const receiptPath = path.resolve(workspace, RECEIPT);
  fs.mkdirSync(path.dirname(receiptPath), { recursive: true });
  fs.writeFileSync(receiptPath, JSON.stringify(receipt, null, 2) + '\n');
  return { ...receipt, status: 'generated', detail: 'built in this invocation; recorded as prebuilt for later runs' };
}

if (require.main === module) {
  const args = process.argv.slice(2);
  const at = args.indexOf('--index-path');
  const indexPath = at >= 0 ? args[at + 1] : null;
  const positional = args.filter((a, i) => !a.startsWith('--') && !(at >= 0 && i === at + 1));
  const [cmd = 'status', ws = '.'] = positional;
  let result;
  try { result = cmd === 'build' ? build(ws, { indexPath }) : status(ws, { indexPath }); }
  catch (e) { console.error(`BCQuality index: ${e.message}`); process.exit(2); }
  if (process.argv.includes('--json')) process.stdout.write(JSON.stringify(result, null, 2) + '\n');
  else console.log(`BCQuality index: ${result.status} — ${result.detail}`);
  process.exitCode = ok(result) ? 0 : 1;
}
module.exports = { status, build, ok, OK_STATES, FALLBACK };
