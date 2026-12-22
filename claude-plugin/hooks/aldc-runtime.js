'use strict';
// aldc-claude: shared helpers for the plugin hooks. Read-only and dependency-free
// (no js-yaml): hooks must work in any project, before `npm install` of anything.
const fs = require('fs');
const os = require('os');
const crypto = require('crypto');
const path = require('path');

const codex = require('./codex');
const PLUGIN_ROOT = path.resolve(__dirname, '..');
const GATES = ['human', 'pre-approved'];

const read = (p) => { try { return fs.readFileSync(p, 'utf8'); } catch { return null; } };
const readJson = (p) => { try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch { return null; } };
/** Claude Code's user config: CLAUDE_CONFIG_DIR when set (isolated runs), else ~/.claude. */
const configDir = () => process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude');
const pluginsDir = () => path.join(configDir(), 'plugins');

/** Value of `<block>:` → `<key>:` in a simple two-level YAML file (comments and quotes stripped). */
function yamlValue(text, block, key) {
  if (!text) return null;
  const lines = text.split(/\r?\n/);
  let inBlock = false;
  for (const line of lines) {
    if (/^\S/.test(line)) inBlock = new RegExp(`^${block}:\\s*(#.*)?$`).test(line);
    else if (inBlock) {
      const m = line.match(new RegExp(`^\\s+${key}:\\s*("([^"]*)"|'([^']*)'|([^#\\s]+))`));
      if (m) return m[2] ?? m[3] ?? m[4];
    }
  }
  return null;
}

/** Autonomy mode and where it came from: env ALDC_GATES > project aldc.yaml > plugin aldc.yaml > human. */
function autonomy(cwd) {
  const env = (process.env.ALDC_GATES || '').trim();
  if (GATES.includes(env)) return { gates: env, source: 'ALDC_GATES', commit: false };
  for (const [file, source] of [[path.join(cwd || '.', 'aldc.yaml'), 'project aldc.yaml'], [path.join(PLUGIN_ROOT, 'aldc.yaml'), 'plugin aldc.yaml']]) {
    const text = read(file);
    const gates = yamlValue(text, 'autonomy', 'gates');
    if (GATES.includes(gates)) return { gates, source, commit: yamlValue(text, 'autonomy', 'commit') === 'true' };
  }
  return { gates: 'human', source: 'default', commit: false };
}

/** Test runner command: env ALDC_TEST_RUNNER > project aldc.yaml testing.runner > none. */
function testRunner(cwd) {
  const env = (process.env.ALDC_TEST_RUNNER || '').trim();
  if (env) return { command: env, source: 'ALDC_TEST_RUNNER' };
  const own = yamlValue(read(path.join(cwd || '.', 'aldc.yaml')), 'testing', 'runner');
  return own ? { command: own, source: 'project aldc.yaml' } : null;
}

/** plans.root of the project, falling back to the Claude surface default. */
function plansRoot(cwd) {
  const own = yamlValue(read(path.join(cwd, 'aldc.yaml')), 'plans', 'root');
  return path.resolve(cwd, own || '.claude/plans');
}

/** Whether the bcquality plugin is installed for this user (installed_plugins.json). */
function bcqualityInstalled() {
  const file = path.join(pluginsDir(), 'installed_plugins.json');
  const data = readJson(file);
  if (!data) return null;
  return Object.keys(data.plugins || data).some((k) => /^bcquality@/.test(k));
}

/** The plugin's AL rules, without frontmatter (or a leading blockquote in an older copy), for inline injection. */
function rulesBrief({ includeAgentToolkit = false } = {}) {
  const dir = path.join(PLUGIN_ROOT, 'rules');
  let names = [];
  try { names = fs.readdirSync(dir).filter((n) => n.endsWith('.md')).sort(); } catch { return ''; }
  if (!includeAgentToolkit) names = names.filter((n) => n !== 'al-agent-toolkit.md');
  return names.map((n) => (read(path.join(dir, n)) || '')
    .replace(/^---[\s\S]*?---\s*/, '')
    .replace(/^(>.*\r?\n)+\s*/, '')
    .trim()).filter(Boolean).join('\n\n');
}

/** Per-session state file. `kind` separates writers (session/stop guard vs Flow Scout): sharing
 *  one file let a concurrent Flow Scout write wipe the session start (M17, October 2026). */
function sessionFile(sessionId, kind = 'session') {
  return path.join(os.tmpdir(), `aldc-claude-${kind}-${String(sessionId || 'none').replace(/[^\w-]/g, '')}.json`);
}

/** Read JSON state; a missing or half-written file reads as {} (callers never write that back blindly). */
function readState(file) { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return {}; } }

/** Atomic write: temp file + rename, so a concurrent reader never sees a partial file. */
function writeState(file, state) {
  const tmp = `${file}.${process.pid}.${Date.now()}.tmp`;
  try { fs.writeFileSync(tmp, JSON.stringify(state)); fs.renameSync(tmp, file); } catch { try { fs.unlinkSync(tmp); } catch { /* ignore */ } }
}

function readStdin() {
  try { return JSON.parse(fs.readFileSync(0, 'utf8')); } catch { return null; }
}

// The same hooks run under Copilot CLI, which loads this plugin as it is (measured with 1.0.124). It sends Claude
// Code's event and tool names (Write, Edit, Read, Agent) with its own argument names: path for file_path, file_text
// for content, old_str/new_str for old_string/new_string, agent_type for subagent_type. MCP tools keep its own
// names there (<server>-<tool>, not mcp__<server>__<tool>).
/** The file a Write/Edit names, under either host. */
const toolFile = (input) => String(input?.file_path ?? input?.path ?? '');
/** The text a Write/Edit adds, under either host. */
const toolText = (input) => String(input?.content ?? input?.file_text ?? input?.new_string ?? input?.new_str ?? (input?.edits || []).map((e) => e.new_string).join('\n'));
/** The agent a delegation names, under either host. */
const agentType = (input) => input?.subagent_type ?? input?.agent_type;
/** 6.0.13: Claude Code expands ${CLAUDE_PLUGIN_ROOT} in agent and skill text; Copilot CLI (checked with 1.0.124)
 *  expands it in neither and does not set it in its agents' shell, so a command such as
 *  node "${CLAUDE_PLUGIN_ROOT}/tools/factory/factory.js" found no file there. Under Copilot CLI the hooks give the
 *  model the path; elsewhere this is empty. */
function pluginRootNote(env = process.env, root = path.resolve(__dirname, '..')) {
  if (codex.active(env)) return `ALDC on Codex: resolve CLAUDE_PLUGIN_ROOT as ${root}. Read ${path.join(root, 'docs/codex-runtime.md')} before acting. Use --host codex for factory steps.`;
  if (!env.COPILOT_CLI) return '';
  return `ALDC on Copilot CLI: this host does not expand \`\${CLAUDE_PLUGIN_ROOT}\` in ALDC's agent and skill instructions, and that variable is not set in your shell. Read it as ${root} and write that path in every command, for example node "${path.join(root, 'tools', 'factory', 'factory.js')}".`;
}

/** Copilot CLI reads a hook's context from additionalContext at the top level; Claude Code from hookSpecificOutput. */
const forHost = (out) => (process.env.COPILOT_CLI && out?.hookSpecificOutput?.additionalContext
  ? { ...out, additionalContext: out.hookSpecificOutput.additionalContext } : out);

/** The same folder written two ways is one root: links and Windows 8.3 short names (JAVIER~1) are resolved when the
 *  folder exists, and case is ignored on Windows only. */
const samePath = (a, b) => {
  const n = (p) => {
    let r = path.resolve(String(p || ''));
    try { r = fs.realpathSync.native(r); } catch { /* missing folder: compare it as written */ }
    return process.platform === 'win32' ? r.toLowerCase() : r;
  };
  return !!a && !!b && n(a) === n(b);
};

/** A folder and its parents as written, nearest first. */
function ancestors(cwd) {
  const out = [path.resolve(cwd)];
  while (path.dirname(out.at(-1)) !== out.at(-1)) out.push(path.dirname(out.at(-1)));
  return out;
}

/** Whether a folder is a BCQuality plugin: its review skill is there and its manifest, when it has one, names bcquality. */
function isBcqualityRoot(dir) {
  if (!dir || !fs.existsSync(path.join(dir, 'skills', 'al-code-review', 'SKILL.md'))) return false;
  const manifest = readJson(path.join(dir, 'plugin.json')) || readJson(path.join(dir, '.claude-plugin', 'plugin.json'));
  return !manifest?.name || manifest.name === 'bcquality';
}

// Local marketplace installs can run ALDC directly from an extracted ZIP while
// Copilot installs BCQuality under its own profile, far from the ALDC folder.
function copilotQuality(env) {
  const home = env.COPILOT_HOME || path.join(os.homedir(), '.copilot');
  const settings = readJson(path.join(home, 'settings.json'));
  const enabled = settings?.enabledPlugins?.['bcquality@bcquality'];
  if (enabled === false) return null;
  if (enabled === true) {
    const source = settings.extraKnownMarketplaces?.bcquality?.source;
    const root = source?.source === 'directory' ? source.path : path.join(home, 'installed-plugins', 'bcquality', 'bcquality');
    return typeof root === 'string' && path.isAbsolute(root) && isBcqualityRoot(root) ? root : null;
  }
  return bcqualityBeside(PLUGIN_ROOT);
}

/** The BCQuality copy Claude Code loads: a directory-sourced marketplace (the host loads skills from that folder,
 *  not from the cache), else the installed cache path; {root, source} or null. Claude Code's files only. */
function bcqualityClaudeInstall() {
  const data = readJson(path.join(pluginsDir(), 'installed_plugins.json'));
  const entry = Object.entries(data?.plugins || {}).find(([k]) => /^bcquality@/.test(k));
  if (!entry) return null;
  const market = readJson(path.join(pluginsDir(), 'known_marketplaces.json'))?.[entry[0].split('@')[1]];
  const dir = market?.source?.source === 'directory' ? (market.installLocation || market.source.path) : null;
  if (dir && isBcqualityRoot(dir)) return { root: dir, source: 'directory-marketplace' };
  const install = Array.isArray(entry[1]) ? entry[1][0]?.installPath : entry[1]?.installPath;
  return install && fs.existsSync(install) ? { root: install, source: 'cache' } : null;
}

/**
 * 6.0.16: the one BCQuality root of this session: {root, source, declared, problem, note}.
 * source is env, directory-marketplace, cache, plugin-folder or none.
 * - BCQUALITY_HOME, when set, is that folder or nothing. A declared folder that does not exist or is not a
 *   BCQuality plugin gives root null and a problem, never a silent switch to another copy: in the 12 Dec 2026
 *   Copilot CLI rehearsal the session loaded BCQuality 1.11.0 from --plugin-dir while the hook briefed the
 *   architect from Claude Code's 1.9.0 cache.
 * - Under Copilot CLI, only Copilot's profile or plugin folders: Claude Code's installed_plugins.json
 *   describes the other host.
 * - Under Claude Code, the copy Claude Code loads, else a folder beside this plugin.
 * A launcher that knows the path passes the same one to --plugin-dir and BCQUALITY_HOME.
 */
function bcqualityResolve(env = process.env) {
  const copilot = env.ALDC_FACTORY_HOST ? env.ALDC_FACTORY_HOST === 'copilot' : !!env.COPILOT_CLI;
  const fix = 'Set BCQUALITY_HOME to the folder the host loads the bcquality plugin from (the path given to --plugin-dir, or the installed plugin folder), or unset it.';
  if (env.BCQUALITY_HOME) {
    const declared = path.resolve(String(env.BCQUALITY_HOME));
    const none = { root: null, source: 'env', declared, note: null };
    if (!fs.existsSync(declared)) return { ...none, problem: `BCQUALITY_HOME names ${declared}, which does not exist. ALDC does not fall back to another BCQuality copy. ${fix}` };
    if (!isBcqualityRoot(declared)) return { ...none, problem: `BCQUALITY_HOME names ${declared}, which is not a BCQuality plugin (no skills/al-code-review/SKILL.md, or its plugin.json names another plugin). ALDC does not fall back to another BCQuality copy. ${fix}` };
    const other = copilot || codex.active(env) ? null : bcqualityClaudeInstall();
    const note = other && !samePath(other.root, declared)
      ? `Claude Code also has BCQuality installed at ${other.root}. ALDC uses BCQUALITY_HOME; if this session loads the other copy, point BCQUALITY_HOME at it.` : null;
    return { root: declared, source: 'env', declared, problem: null, note };
  }
  if (codex.active(env)) {
    const roots = codex.candidates('bcquality', isBcqualityRoot, env);
    const root = roots.length === 1 ? roots[0] : null;
    return { root, source: root ? 'codex-cache' : 'none', declared:null,
      problem: roots.length > 1 ? 'Multiple BCQuality copies in Codex. Set BCQUALITY_HOME to the loaded version.' : null,
      note: root ? 'Confirm this cached BCQuality path matches the active skill.' : 'Set BCQUALITY_HOME to the BCQuality plugin loaded by Codex.' };
  }
  if (copilot) {
    const beside = copilotQuality(env);
    return { root: beside, source: beside ? 'plugin-folder' : 'none', declared: null, problem: null,
      note: beside ? null : 'Check the enabled BCQuality plugin in the Copilot CLI profile. If you load BCQuality with --plugin-dir, set BCQUALITY_HOME to that same path.' };
  }
  const claude = bcqualityClaudeInstall();
  if (claude) return { ...claude, declared: null, problem: null, note: null };
  // 6.0.12: Copilot CLI keeps its plugins side by side (installed-plugins/_direct/<owner>--<repo>-<id>) and has no
  // installed_plugins.json: a BCQuality installed only there is the folder beside this plugin.
  const beside = bcqualityBeside(PLUGIN_ROOT);
  return { root: beside, source: beside ? 'plugin-folder' : 'none', declared: null, problem: null, note: null };
}

/** Root of the bcquality plugin this session uses, or null (see bcqualityResolve). */
function bcqualityRoot(env = process.env) {
  return bcqualityResolve(env).root;
}

/** A BCQuality plugin folder next to `pluginRoot`, or under another folder of Copilot CLI's installed-plugins
 *  (a plugin installed from a marketplace is not in _direct); the last by name when there are several, or null. */
function bcqualityBeside(pluginRoot) {
  const list = (d) => { try { return fs.readdirSync(d).map((n) => path.join(d, n)); } catch { return []; } };
  const home = path.dirname(path.dirname(pluginRoot));
  const all = [...list(path.dirname(pluginRoot)), ...(path.basename(home) === 'installed-plugins' ? list(home).flatMap(list) : [])];
  const hit = [...new Set(all)].filter((d) => /bcquality/i.test(path.basename(d)))
    .filter((d) => fs.existsSync(path.join(d, 'skills', 'al-code-review', 'SKILL.md'))).sort((a, b) => a.localeCompare(b, undefined, { numeric: true })).at(-1);
  return hit || null;
}

/** What is known about a BCQuality root: where it came from (the resolver's source when it is the session's root),
 *  the version its plugin.json declares and the git HEAD observed in its .git (read from the files, no git process). */
function bcqualityProvenance(root, env = process.env) {
  if (!root) return { rootSource: 'none', version: null, head: null };
  const session = bcqualityResolve(env);
  let rootSource = samePath(session.root, root) ? session.source : null;
  if (!rootSource) {
    const claude = env.ALDC_FACTORY_HOST === 'copilot' || env.COPILOT_CLI || codex.active(env) ? null : bcqualityClaudeInstall();
    rootSource = claude && samePath(claude.root, root) ? claude.source : (samePath(env.BCQUALITY_HOME, root) ? 'env' : 'given');
  }
  const manifest = readJson(path.join(root, 'plugin.json')) || readJson(path.join(root, '.claude-plugin', 'plugin.json'));
  let head = null;
  const headFile = read(path.join(root, '.git', 'HEAD'));
  if (headFile) {
    const ref = headFile.match(/^ref:\s*(\S+)/);
    head = ((ref ? read(path.join(root, '.git', ref[1])) : headFile) || '').trim().slice(0, 7) || null;
  }
  return { rootSource, version: manifest?.version || null, head };
}

/** One line for a brief: the root, its source, the declared version and the observed revision, kept apart. */
function bcqualityProvenanceLine(root, env = process.env) {
  const p = bcqualityProvenance(root, env);
  return `Provenance: root ${String(root).split(path.sep).join('/')} (${p.rootSource}) · bcquality ${p.version || 'version unknown'} (declared in its plugin.json) · ${p.head ? 'git HEAD ' + p.head + ' (observed)' : 'no git HEAD observed'}`;
}

/** BCQuality's knowledge layers this session reads: BCQUALITY_ENABLED_LAYERS (comma-separated, the variable
 *  certified-review.js passes as -EnabledLayers), else Entry's default of all three. */
function bcqualityLayers(env = process.env) {
  const all = ['microsoft', 'community', 'custom'];
  const asked = String(env.BCQUALITY_ENABLED_LAYERS || '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
  const valid = all.filter((l) => asked.includes(l));
  return valid.length ? valid : all;
}

/** Path of a skill of the installed BCQuality plugin (e.g. 'al-knowledge'), or null when absent. */
function bcqualitySkill(name, root = bcqualityRoot()) {
  const file = root && path.join(root, 'skills', name, 'SKILL.md');
  return file && fs.existsSync(file) ? file : null;
}

/** BCQuality knowledge articles {path, domain, keywords, title} of the enabled layers. 6.0.16: the cache is keyed by
 *  root, layers and a fingerprint of every article's path, size and modification time, so an edit without a version
 *  change, or a layer turned off, is seen at once (it was keyed by root, version and HEAD only). */
function bcqualityArticles(root, layers = bcqualityLayers(), strict = false) {
  const files = [];
  const walk = (dir, optional = false) => {
    let entries; try { entries = fs.readdirSync(dir, { withFileTypes: true }); }
    catch (err) {
      if (strict && !(optional && err.code === 'ENOENT')) throw err;
      return;
    }
    for (const e of entries) {
      const full = path.join(dir, e.name);
      if (e.isDirectory()) walk(full);
      else if (e.name.endsWith('.md') && e.name !== 'README.md') {
        let st; try { st = fs.statSync(full); } catch (err) { if (strict) throw err; continue; }
        files.push({ full, stamp: `${path.relative(root, full)}|${st.size}|${st.mtimeMs}` });
      }
    }
  };
  for (const layer of layers) walk(path.join(root, layer, 'knowledge'), true);
  const fingerprint = crypto.createHash('sha256').update([root, layers.join(','), ...files.map((f) => f.stamp)].join('\n')).digest('hex');
  const cache = path.join(os.tmpdir(), 'aldc-claude-bcq-' + fingerprint.slice(0, 32) + '.json');
  const cached = !strict && readJson(cache);
  if (cached?.root === root && cached.fingerprint === fingerprint) return cached.articles;
  const articles = [];
  for (const { full } of files) {
    const text = strict ? fs.readFileSync(full, 'utf8') : read(full) || '';
    const front = text.match(/^---\r?\n([\s\S]*?)\r?\n---/);
    if (!front) continue;
    const keywords = ((front[1].match(/^keywords:\s*\[(.*)\]/m) || [])[1] || '').split(',').map((k) => k.trim()).filter(Boolean);
    if (!keywords.length) continue;
    articles.push({ path: path.relative(root, full).split(path.sep).join('/'), domain: ((front[1].match(/^domain:\s*(.+)$/m) || [])[1] || '').trim(),
      keywords, title: ((text.match(/^# (.+)$/m) || [])[1] || path.basename(full)).trim() });
  }
  try { fs.writeFileSync(cache, JSON.stringify({ root, fingerprint, articles })); } catch { /* best effort */ }
  return articles;
}

/** Lower-cased AL source of the project (bounded), skipping hidden, symbol and output folders. */
function alSource(cwd, limit = 2000000) {
  let out = '';
  const walk = (dir, depth) => {
    if (depth > 8 || out.length > limit) return;
    let entries; try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
    for (const e of entries) {
      if (e.name.startsWith('.') || ['node_modules', 'bin', 'obj', 'output'].includes(e.name)) continue;
      const full = path.join(dir, e.name);
      if (e.isDirectory()) walk(full, depth + 1);
      else if (/\.al$/i.test(e.name)) out += '\n' + (read(full) || '').toLowerCase();
    }
  };
  walk(cwd, 0);
  return out;
}

/** AL files named in a brief that exist under cwd (the phase's changed files, when the brief lists them). */
function briefFiles(cwd, brief) {
  const names = String(brief || '').match(/[\w./\\-]+\.al\b/gi) || [];
  const found = new Set();
  for (const n of names) {
    const p = path.isAbsolute(n) ? n : path.join(cwd, n);
    if (fs.existsSync(p)) found.add(path.resolve(p));
  }
  return [...found];
}

/** Whether the project opts out of BCQuality: external.bcquality.enabled false in its aldc.yaml.
 *  Disabled means no probe and no load, so callers check it before any provider discovery. */
/** Raw value of one direct key under external.bcquality in aldc.yaml, or null. */
function bcqualitySetting(cwd, key) {
  const text = read(path.join(cwd || '.', 'aldc.yaml'));
  if (!text) return null;
  let inExternal = false, bcqIndent = -1, childIndent = -1;
  for (const line of text.split(/\r?\n/)) {
    if (!line.trim() || /^\s*#/.test(line)) continue;
    const indent = line.match(/^\s*/)[0].length;
    if (indent === 0) { inExternal = /^external:\s*(#.*)?$/.test(line); bcqIndent = -1; continue; }
    if (!inExternal) continue;
    if (bcqIndent >= 0 && indent <= bcqIndent) bcqIndent = -1;
    if (bcqIndent < 0) { if (/^\s+bcquality:\s*(#.*)?$/.test(line)) { bcqIndent = indent; childIndent = -1; } continue; }
    if (childIndent < 0) childIndent = indent;
    if (indent !== childIndent) continue;
    const m = line.match(new RegExp('^\\s+' + key + ':\\s*(?:"([^"]*)"|\'([^\']*)\'|([^#\\s]+))'));
    if (m) return m[1] ?? m[2] ?? m[3];
  }
  return null;
}

function bcqualityDisabled(cwd) {
  return bcqualitySetting(cwd, 'enabled') === 'false';
}

/**
 * BCQuality review leaves this project turns off by configuration (external.bcquality.disabledLeaves,
 * comma-separated leaf ids). certified-review.js passes them to Resolve-SkillWorklist as DisabledSkills, so the
 * report records each one in skipped-sub-skills with reason "configuration", the DO contract's own way for an
 * orchestrator to leave a leaf out. A person chooses the list for the project; nothing derives it from a diff.
 */
function bcqualityDisabledLeaves(cwd) {
  const v = bcqualitySetting(cwd, 'disabledLeaves');
  return v ? v.split(',').map((x) => x.trim()).filter((x) => /^[a-z0-9]+(-[a-z0-9]+)*$/.test(x)) : [];
}

/** Up to max BCQuality articles whose keywords occur in the phase's AL files (or the whole project) and the brief.
 *  Scoped to the files the brief names, so a small phase gets a short, relevant list (aldc-claude M11).
 *  Null when the project disabled BCQuality or none is found: nothing is discovered or scanned.
 *  6.0.16: {root: null, problem, articles: []} when the declared root is unusable, so the brief can say why.
 *  opts.root: the root the caller resolved (the factory runner's), so both use one copy. */
function bcqualitySelection(cwd, brief, max = 15, opts = {}) {
  if (bcqualityDisabled(cwd)) return null;
  const resolved = opts.root ? { root: opts.root, problem: null } : bcqualityResolve(opts.env || process.env);
  if (resolved.problem) return { root: null, problem: resolved.problem, articles: [], scope: null };
  const root = resolved.root;
  if (!root) return null;
  // The factory already has exact paths, including spaces and non-ASCII names.
  const files = opts.files ? opts.files.map(f => path.resolve(cwd, f)) : briefFiles(cwd, brief);
  const source = files.length ? files.map(f => (opts.strict ? fs.readFileSync(f, 'utf8') : read(f) || '').toLowerCase()).join('\n') : alSource(cwd);
  const haystack = source + '\n' + String(brief || '').toLowerCase();
  // Keep the short qualifiers of compound keywords. Dropping "qr" and "39"
  // made both qr-code and code-39 score on every occurrence of "codeunit".
  const tokens = new Set(haystack.match(/[\p{L}\p{N}]+/gu) || []);
  const matches = (keyword) => {
    const parts = keyword.split('-').filter(Boolean);
    if (!parts.length) return false;
    if (parts.length === 1) return keyword.length > 3 && haystack.includes(keyword);
    // AL APIs may use one identifier (BarcodeFontProvider) or several words.
    const joined = parts.join('');
    if (joined.length >= 5 && haystack.includes(joined)) return true;
    return parts.every(w => w.length <= 3 || w === 'code' ? tokens.has(w) : haystack.includes(w));
  };
  const cues = (a) => {
    const keywords = [...new Set(a.keywords.map(k => k.toLowerCase()))];
    const matchedKeywords = keywords.filter(matches);
    // Layout, SaaS and checksum alone are not barcode evidence.
    if (keywords.includes('barcode') && !matchedKeywords.some(k =>
        /^(?:barcode(?:-|$)|qr-code$|code-39$|idautomation$)/.test(k))) return null;
    return matchedKeywords.length >= 2 ? { ...a, matchedKeywords } : null;
  };
  const corpus = bcqualityArticles(root, bcqualityLayers(opts.env || process.env), opts.strict);
  if (opts.strict && !corpus.length) throw Error('BCQuality corpus has no readable keyword articles');
  const scored = corpus
    .map(cues).filter(Boolean).sort((a,b) => b.matchedKeywords.length - a.matchedKeywords.length).slice(0,max);
  return { root: root.split(path.sep).join('/'), rawRoot: root, problem: null, articles: scored, scope: files.length ? `${files.length} file(s) named in the brief` : 'whole project' };
}

/** Whether a plugin id prefix is installed for this user (installed_plugins.json). */
function pluginInstalled(prefix) {
  const data = readJson(path.join(pluginsDir(), 'installed_plugins.json'));
  if (!data) return null;
  return Object.keys(data.plugins || data).some((k) => k.startsWith(prefix + '@'));
}

// From a subdirectory use the nearest folder with Claude settings, a registered
// projectPath or a Git root (including worktrees). Never mix settings from two
// projects or mistake the user's ~/.claude for an enclosing project.
function claudeProjectSettings(cwd, roots) {
  for (const dir of ancestors(cwd)) {
    if (samePath(dir, os.homedir())) break;
    const config = path.join(dir, '.claude');
    const local = readJson(path.join(config, 'settings.local.json'));
    const shared = readJson(path.join(config, 'settings.json'));
    if (local || shared || roots.some(root => samePath(root, dir)) || fs.existsSync(path.join(dir, '.git')))
      return { ...shared?.enabledPlugins, ...local?.enabledPlugins };
  }
  return {};
}

/** Count applicable enabled ids once per marketplace, even when installed at several scopes. */
function enabledPluginIds(name, cwd = process.cwd()) {
  const data = readJson(path.join(pluginsDir(), 'installed_plugins.json'));
  if (!data) return null;
  const userEnabled = readJson(path.join(configDir(), 'settings.json'))?.enabledPlugins || {};
  const inside = (root) => ancestors(cwd).some((dir) => samePath(dir, root));
  const plugins = data.plugins || data;
  const copilot = process.env.ALDC_FACTORY_HOST === 'copilot' || process.env.COPILOT_CLI;
  const enabled = copilot ? userEnabled : {
    ...userEnabled,
    ...claudeProjectSettings(cwd, Object.values(plugins).flat().map(e => e?.projectPath).filter(Boolean))
  };
  return Object.entries(plugins).filter(([id, entries]) => {
    if (!id.startsWith(name + '@') || enabled[id] === false) return false;
    return [].concat(entries).some((e) => {
      if (!e || !e.scope || e.scope === 'user') return true;
      if (!e.projectPath || !inside(e.projectPath)) return false;
      // Copilot's existing registry check treats either project file as a veto.
      return !copilot || ['settings.json', 'settings.local.json'].every(f =>
        readJson(path.join(e.projectPath, '.claude', f))?.enabledPlugins?.[id] !== false);
    });
  }).map(([id]) => id);
}

module.exports = { pluginRootNote, testRunner, readState, writeState, bcqualityDisabled, bcqualityDisabledLeaves, bcqualitySetting, bcqualityRoot, bcqualityResolve, bcqualityLayers, bcqualityProvenanceLine, isBcqualityRoot, bcqualityBeside, bcqualityProvenance, bcqualitySkill, bcqualityArticles, bcqualitySelection, alSource, briefFiles, pluginInstalled, enabledPluginIds, configDir, PLUGIN_ROOT, autonomy, plansRoot, bcqualityInstalled, rulesBrief, sessionFile, readStdin, toolFile, toolText, agentType, forHost, yamlValue, read };
