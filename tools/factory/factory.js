#!/usr/bin/env node
'use strict';
// ALDC factory runner (5.5.0, phase 5): from an approved spec to an integrated, reviewed branch,
// with no human in between. Host-neutral and dependency-free (Node 20+).
//
// The runner decides the order and enforces the caps; it never calls a model itself. Every piece
// of judgement is a subsession of one crew role (crew.json), run through a host adapter
// (hosts/<host>.js; every host exports the same create(options) -> { name, describe, run }). All state lives in
// <plans.root>/<req>/: a dead run is resumed by running the factory again.
//
//   node factory.js <req> [--project .] [--host <name>] [--crew crew.json] [--budget 15] [--hours 2]
//                        [--parallel N] [--verify "<cmd>"|none] [--test "<cmd>"] [--al-runner profile.json] [--certified "<cmd>"] [--request <file>]
//                        [--minor fix|report]
// With no --verify and none in the crew, aldc-verify's compile check is used when that plugin is installed.
// Exit 0 finished, 1 blocked (blocked.md says why), 3 tool failure.
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const T = require('../tickets/tickets');
const I = require('../tickets/integrate');
const { plansRoot } = require('../tickets/lib');
const TR = require('../tickets/trace');
const C = require('./coherence');
const A = require('./articles');
const PF = require('./preflight');
const E = require('./evidence');
const Health = require('./provider-health');
const articleRole = {agent:{},budget:0.75,timeoutMin:12};

class Blocked extends Error {}

// Account limits outlive one role. Keep this latch local to the current run:
// a later resume has its own budget and must check the host again.
function quotaGuard() {
  let exhausted;
  return (res, role) => {
    if (!res) {
      if (exhausted) throw exhausted;
      return;
    }
    if (!res.ok && /(?:\byou have exceeded your monthly quota\b|\byou[’']ve hit your usage limit\b|\bquota_exceeded\b)/i.test(res.error || '')) {
      exhausted ||= new Blocked('Host account quota exhausted during '+role+'. Resume when quota is available.');
      throw exhausted;
    }
  };
}

const read = (p) => { try { return fs.readFileSync(p, 'utf8'); } catch { return null; } };

// ── Parsing what roles return ─────────────────────────────────────────────────────
const SHARED = /#{2,4}\s*Shared File Entries/i;
const PATHISH = '(?:[A-Za-z]:)?[\\w.\\-/\\\\]+\\.[A-Za-z]\\w*';

/** The text under "### Shared File Entries", trimmed; null when the answer has no such section. */
function sharedSection(text) {
  const m = String(text || '').match(/#{2,4}\s*Shared File Entries[^\n]*\n([\s\S]*?)(?=\n#{1,4}\s|$)/i);
  return m ? m[1].trim() : null;
}

/**
 * "### Shared File Entries" lines: [{ file, line }]. "none" and blank lines are skipped.
 * 6.0.9: besides "- file: line", the shapes implementers write are read too: the file in backticks or
 * bold with a note before the colon, the lines of a file as bullets or a code block under it, and a
 * two-column table (cronus-042 on Copilot CLI: a section was there and gave 0 entries, twice).
 */
function sharedEntries(text) {
  const body = sharedSection(text);
  if (!body) return [];
  const out = [];
  const bare = (l) => l.trim().replace(/^`+|`+$/g, '').trim();
  const add = (file, line) => { const l = bare(line); if (l && !/^none\.?$/i.test(l) && !/^none$/i.test(file.trim())) out.push({ file: file.trim(), line: l }); };
  const head = new RegExp(`^[*\`"'(\\[]*(${PATHISH})[*\`"')\\]]*([^:|]*):\\s*(.*)$`);
  const alone = new RegExp(`^[*\`"'(\\[]*(${PATHISH})[*\`"')\\]]*\\s*(?:\\([^)]*\\))?\\s*$`);
  let file = null, depth = 0, fence = false;
  for (const raw of body.split(/\r?\n/)) {
    if (/^\s*```/.test(raw)) { fence = !fence; continue; }
    const indent = raw.match(/^\s*/)[0].length;
    const bullet = /^\s*(?:[-*+]|\d+[.)])\s+/.test(raw);
    const l = raw.replace(/^\s*(?:[-*+]|\d+[.)])\s+/, '').trim();
    if (!l) continue;
    if (fence) {
      const named = l.match(new RegExp(`^//\\s*(${PATHISH})\\s*:?\\s*$`));
      if (named) file = named[1]; else if (file) add(file, l);
      continue;
    }
    if (l.startsWith('|')) {
      const cells = l.split('|').slice(1, -1).map(bare);
      if (cells.length >= 2 && new RegExp(`^${PATHISH}$`).test(cells[0])) add(cells[0], cells[1]);
      continue;
    }
    const h = l.match(head) || l.match(alone);
    if (h && !(file && bullet && indent > depth && !h[3])) {
      file = h[1]; depth = indent;
      if (h[3]) add(file, h[3]);
      continue;
    }
    if (file && (indent > depth || !bullet)) { add(file, l); continue; }
    const old = bullet && l.match(/^`?([^`:]+?)`?\s*:\s*(.+?)$/);
    if (old) add(old[1], old[2]);
  }
  return out;
}

/** The ticket's own name for a shared file an implementer named another way (an absolute or worktree path). */
function declaredName(file, declared = []) {
  const n = (p) => String(p).replace(/\\/g, '/').replace(/^\.\//, '');
  const f = n(file).toLowerCase();
  return declared.find((d) => f === n(d).toLowerCase() || f.endsWith('/' + n(d).toLowerCase())) || n(file);
}

/**
 * 6.0.7: the shared-file entries of an implementer, from its final answer or, when that one has no
 * "### Shared File Entries" section, from the latest earlier answer that has one (a host that keeps
 * them gives `answers`): an agent that the compile gate sent back often ends on a short "fixed".
 * `section` says whether any answer had the section at all.
 */
function sharedFrom(res) {
  const has = (t) => SHARED.test(String(t || ''));
  const earlier = (Array.isArray(res?.answers) ? res.answers : []).slice().reverse().find(has);
  const text = has(res?.text) ? res.text : earlier;
  return { entries: sharedEntries(text), section: text !== undefined && has(text), earlier: !has(res?.text) && earlier !== undefined, said: sharedSection(text) };
}

/** A titled JSON report block, parsed: the title above the fence, or (6.0.4) inside it as its first
 * line, as one validator wrote it in the sales-commission run. `accept` checks the shape; null when
 * no block passes. */
function titledBlock(text, title, accept = () => true) {
  const heading = new RegExp(`^\\s*#{1,6}\\s*${title}\\s*\\(JSON\\)\\s*$`, 'i');
  const lines = String(text || '').split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    if (!/^\s*```/.test(lines[i])) continue;
    const end = lines.findIndex((l, j) => j > i && /^\s*```\s*$/.test(l));
    if (end === -1) break;
    let body = lines.slice(i + 1, end);
    const inside = body.findIndex((l) => l.trim());
    const titledInside = inside !== -1 && heading.test(body[inside]);
    if (titledInside) body = body.slice(inside + 1);
    if (titledInside || lines.slice(0, i).some((l) => heading.test(l))) {
      try { const v = JSON.parse(body.join('\n')); if (accept(v)) return v; } catch { /* next block */ }
    }
    i = end;
  }
  return null;
}

/** The Review-Report JSON block of a reviewer's answer, parsed; null when absent or invalid. */
function reviewReport(text) {
  return titledBlock(text, 'Review-Report');
}

/** The Validation-Report JSON block of a validator's answer, parsed; null when absent or invalid. */
function validationReport(text) {
  return titledBlock(text, 'Validation-Report', (v) => Array.isArray(v?.requirements));
}

// A role can report an access failure in a well-formed JSON block without
// having produced a validation. Never persist that block as REQ evidence.
function validationFailure(text) {
  const block = titledBlock(text, 'Validation-Report');
  if (block?.outcome !== 'failed') return null;
  const notes = block.validation?.notes;
  const reason = block['outcome-reason'] || block.reason || (Array.isArray(notes) ? notes[0] : notes);
  return 'validator failed: ' + (typeof reason === 'string' && reason.trim() ? clip(reason, 300) : 'no reason reported');
}

/** Gating findings by the review contract's predicate: blocker or major, actionable.
 * 6.0.7: the gate fails closed. Findings are read at the top level (the contract) and inside `review`,
 * where a reviewer on Copilot CLI put them (cronus-042: NEEDS_REVISION with a major finding passed as
 * "gating: 0"). A NEEDS_REVISION verdict with no readable blocker or major finding gates by itself. */
function gating(report) {
  const top = report?.review ? report : report?.['Review-Report'] || report || {};
  const review = top.review || {};
  const seen = new Set();
  const found = [top.findings, review.findings].flatMap((l) => (Array.isArray(l) ? l : []))
    .filter((f) => f && ['blocker', 'major'].includes(String(f.severity || '').toLowerCase()))
    .filter((f) => { const key = f.id || f.message || JSON.stringify(f); if (seen.has(key)) return false; seen.add(key); return true; });
  const verdict = String(review.verdict || top.verdict || '').trim().toUpperCase();
  if (found.length || verdict !== 'NEEDS_REVISION') return found;
  const unmet = (TR.reviewCriteria(review.criteria) || { unmet: [] }).unmet;
  const basis = clip(review['verdict-basis'] || review.notes || '', 300);
  return [{ id: 'runner:needs-revision', severity: 'major', message: `the review verdict is NEEDS_REVISION but it lists no blocker or major finding${unmet.length ? `; unmet criteria: ${unmet.join(', ')}` : ''}${basis ? `. Reviewer's note: ${basis}` : ''}` }];
}

/** 6.0.11: minor findings a reviewer marks actionable, read where gating() reads them. They never gate;
 * the runner sends them to one correction (cronus-042 on Windows shipped a tooltip with a missing
 * sentence break that the review had found, with the corrected line in the finding). */
function minorFindings(report) {
  const top = report?.review ? report : report?.['Review-Report'] || report || {};
  const seen = new Set();
  return [top.findings, (top.review || {}).findings].flatMap((l) => (Array.isArray(l) ? l : []))
    .filter((f) => f && String(f.severity || '').toLowerCase() === 'minor' && f.actionable !== false && (f.message || f.title))
    .filter((f) => { const key = f.id || f.message || JSON.stringify(f); if (seen.has(key)) return false; seen.add(key); return true; });
}

/** 6.0.13: a minor BCQuality finding the runner may send to a correction. Confidence high, or medium with a
 * location and a fix (suggested code or a fix hint). On Windows (cronus-042, 6.0.12) two medium-confidence
 * style findings with a location and a fix were only reported, and the delivered tooltip kept a run of
 * seventeen spaces. Low confidence, and anything without a location, stays a recommendation. */
// 6.0.14: stray whitespace on the lines a change adds to AL files, found and fixed by code. In two complete runs
// on Windows the implementers left a run of spaces inside a ToolTip and a CalcFormula; a model review found them,
// and a correction plus a second review cost about 0.35 USD each time.
/** The parts of an AL line: leading indent, code (strings and quoted names kept), and a trailing // comment. */
function alParts(line) {
  const indent = (line.match(/^[ \t]*/) || [''])[0];
  let i = indent.length, inStr = false;
  for (; i < line.length; i++) {
    const c = line[i];
    if (c === "'") { if (inStr && line[i + 1] === "'") { i++; continue; } inStr = !inStr; continue; }
    if (!inStr && c === '/' && line[i + 1] === '/') break;
  }
  return { indent, code: line.slice(indent.length, i), comment: line.slice(i) };
}
/** What is stray on one line: a trailing blank, a run of spaces inside a string, a run of spaces in the code. */
function strayOn(line) {
  const body = line.replace(/\r$/, '');
  if (!body.trim() || /^\s*\/\//.test(body)) return /[ \t]+$/.test(body) && body.trim() ? ['trailing'] : [];
  const { code, comment } = alParts(body);
  const kinds = [];
  let inStr = false, str = '', out = '';
  for (let i = 0; i < code.length; i++) {
    const c = code[i];
    if (c === "'") { if (inStr && code[i + 1] === "'") { str += "''"; i++; continue; } if (inStr && / {2,}/.test(str)) kinds.push('string'); inStr = !inStr; str = ''; out += c; continue; }
    if (!inStr && c === '"') { const end = code.indexOf('"', i + 1); const j = end === -1 ? code.length : end; out += code.slice(i, j + 1).replace(/ /g, '_'); i = j; continue; }
    if (inStr) str += c; else out += c;
  }
  if (/\S {2,}\S/.test(out.replace(/[ \t]+$/, ''))) kinds.push('code');
  if (/[ \t]+$/.test(comment ? comment : code)) kinds.push('trailing');
  return [...new Set(kinds)];
}
/** The same line with its stray whitespace removed; indent and comment text are kept. */
function tidyLine(line) {
  const cr = /\r$/.test(line) ? '\r' : '';
  const body = line.replace(/\r$/, '');
  const { indent, code, comment } = alParts(body);
  let inStr = false, out = '';
  for (let i = 0; i < code.length; i++) {
    const c = code[i];
    if (c === "'") { if (inStr && code[i + 1] === "'") { out += "''"; i++; continue; } inStr = !inStr; out += c; continue; }
    if (!inStr && c === '"') { const end = code.indexOf('"', i + 1); const j = end === -1 ? code.length : end; out += code.slice(i, j + 1); i = j; continue; }
    if (c === ' ' && out.endsWith(' ') && (inStr || out.trim())) continue;
    out += c;
  }
  const text = comment ? out.replace(/[ \t]+$/, '') + (out.trim() ? ' ' : '') + comment.replace(/[ \t]+$/, '') : out.replace(/[ \t]+$/, '');
  return (text.trim() ? indent + text : '') + cr;
}
/** Stray whitespace on the AL lines added since base (working tree, untracked files included). */
function strayWhitespace(project, base, only = null) {
  const git = (...a) => spawnSync('git', a, { cwd: project, encoding: 'utf8', maxBuffer: 64 << 20 }).stdout || '';
  const want = (f) => /\.al$/i.test(f) && (!only || only.includes(f));
  const found = [];
  let file = null, at = 0, removed = new Set();
  const diff = base ? git('diff', '--no-color', '-U0', base, '--', '*.al') : '';
  for (const l of diff.split('\n')) {
    if (l.startsWith('+++ ')) { file = l.startsWith('+++ b/') ? l.slice(6).replace(/\r$/, '') : null; continue; }
    if (l.startsWith('--- ')) continue;
    const h = l.match(/^@@ -\d+(?:,\d+)? \+(\d+)(?:,\d+)? @@/);
    if (h) { at = +h[1]; removed = new Set(); continue; }
    if (!file || !want(file)) continue;
    if (l.startsWith('-')) { removed.add(l.slice(1).replace(/\r$/, '').trimEnd()); continue; }
    if (l.startsWith('+')) {
      const text = l.slice(1);
      const kinds = strayOn(text);
      // A line moved unchanged from the removed side was there before: not this change's.
      if (kinds.length && !removed.has(text.replace(/\r$/, '').trimEnd())) found.push({ file, line: at, kinds, text: clip(text.replace(/\r$/, ''), 160) });
      at++;
    }
  }
  const untracked = (base ? git('ls-files', '--others', '--exclude-standard', '--', '*.al') : '').split(/\r?\n/).filter(want);
  for (const f of untracked) {
    (read(path.join(project, f)) || '').split('\n').forEach((text, i) => { const kinds = strayOn(text); if (kinds.length) found.push({ file: f, line: i + 1, kinds, text: clip(text.replace(/\r$/, ''), 160) }); });
  }
  return found;
}
/** Rewrites the lines strayWhitespace() found; returns the files it changed. */
function fixWhitespace(project, found) {
  const byFile = new Map();
  for (const x of found) byFile.set(x.file, [...(byFile.get(x.file) || []), x.line]);
  const changed = [];
  for (const [file, lines] of byFile) {
    const p = path.join(project, file);
    const src = read(p);
    if (src == null) continue;
    const rows = src.split('\n');
    for (const n of lines) if (rows[n - 1] != null) rows[n - 1] = tidyLine(rows[n - 1]);
    const out = rows.join('\n');
    if (out !== src) { fs.writeFileSync(p, out); changed.push(file); }
  }
  return changed;
}

// Only reconcile a one-to-one pair from different review channels. The same
// rule can diagnose multiple problems at one line. Keep ambiguous reports apart.
function correctionActions(domain, selection) {
  function key(f,source) {
    const {file,line}=f.location || {};
    const ref=f.references?.[0]?.path;
    if (f.source!==source || typeof ref!=='string' || !ref.endsWith('.md') || ref!==f.id ||
        typeof file!=='string' || !file.trim() || !Number.isSafeInteger(line) || line<1) return null;
    return JSON.stringify([ref,file.replaceAll('\\','/'),line,f.severity]);
  }
  function related(a,b) {
    // Different explicit remedies belong to different actions, even if the
    // descriptions refer to the same diagnostic.
    for(const field of ['fix-hint','suggested-code'])
      if (a[field] && b[field] && a[field]!==b[field]) return false;
    const words=f=>String(f.message || '').toLowerCase().match(/[\p{L}\p{N}]+/gu) || [];
    const x=words(a),y=words(b);
    if (!x.length || !y.length) return false;
    if (x.join(' ')===y.join(' ')) return true;
    // Allow different phrasing of the same recommendation only with a
    // shared phrase and corroborating terminology. Preserve both originals.
    const terms=new Set(y.filter(w=>w.length>=4 && x.includes(w)));
    if (terms.size<4) return false;
    const phrases=new Set();
    for(let i=2;i<x.length;i++)phrases.add(x.slice(i-2,i+1).join(' '));
    return y.some((_,i)=>i>=2 && phrases.has(y.slice(i-2,i+1).join(' ')));
  }
  const slots=new Map(), actions=domain.slice();
  domain.forEach((f,i)=>{
    const k=key(f,'bcquality');
    if(k) slots.set(k,slots.has(k)?null:i);
  });
  const keys=selection.map(f=>key(f,'aldc-selection'));
  const unique=new Set(),duplicates=new Set();
  for(const k of keys) {
    if(unique.has(k)) duplicates.add(k);
    unique.add(k);
  }
  selection.forEach((f,i)=>{
    const k=keys[i], j=slots.get(k);
    if(j==null || duplicates.has(k) || !related(domain[j],f)) actions.push(f);
    else actions[j]={...domain[j],observations:[domain[j],f]};
  });
  return actions;
}

function fixable(f) {
  if (!f || String(f.severity || '').toLowerCase() !== 'minor' || f.actionable === false || !(f.message || f.title)) return false;
  const c = String(f.confidence || '').toLowerCase();
  return c === 'high' || (c === 'medium' && !!f.location?.file && !!(f['suggested-code'] || f['fix-hint']));
}

/** 6.0.13: whether a finding of a re-review is one already sent to a correction: the same file, and the same
 * id or lines at most ten apart (either finding without a line counts as the same place). */
function sameFinding(a, b) {
  const file = (x) => String(x?.location?.file || '').replace(/\\/g, '/').split('/').pop().toLowerCase();
  if (!file(a) || file(a) !== file(b)) return false;
  if (a.id && b.id && a.id === b.id) return true;
  const la = +a.location?.line || 0, lb = +b.location?.line || 0;
  return !la || !lb || Math.abs(la - lb) <= 10;
}

/** 6.0.13: the host a lone step runs on. Copilot CLI sets COPILOT_CLI in the shell of its agents (checked
 * with 1.0.124), so the Conductor and /aldc:review need no --host there. */
function defaultHost(env = process.env, dir = __dirname) {
  if (env.ALDC_FACTORY_HOST) return env.ALDC_FACTORY_HOST;
  if (env.COPILOT_CLI) return 'copilot';
  if (env.CLAUDECODE) return 'claude';
  const cache = env.CODEX_HOME && path.join(env.CODEX_HOME,'plugins','cache');
  const inside = cache && path.relative(cache,dir);
  const installed = /[\\/]\.codex[\\/]plugins[\\/]cache[\\/]/i.test(dir) ||
    (inside && !path.isAbsolute(inside) && inside.split(path.sep)[0] !== '..');
  return env.CODEX_THREAD_ID || env.CODEX_SESSION_ID || installed ? 'codex' : 'claude';
}

/** The last fenced JSON block of an answer that parses and that `accept` takes; null when there is none. */
function lastJson(text, accept = () => true) {
  const blocks = [...String(text || '').matchAll(/^[ \t]*```[a-z]*[ \t]*\r?\n([\s\S]*?)\r?\n[ \t]*```[ \t]*$/gm)].map((m) => m[1]);
  for (const body of blocks.reverse()) {
    try { const v = JSON.parse(body); if (v && typeof v === 'object' && accept(v)) return v; } catch { /* next block */ }
  }
  return null;
}

/**
 * 6.0.12: the questions a researcher leaves for BCQuality under "## Knowledge questions", one per
 * line as `- <domain>: <question>`. null when the research has no such section; [] when it names none.
 */
function knowledgeQuestions(text, max = 3) {
  const lines = String(text || '').split(/\r?\n/);
  const at = lines.findIndex((l) => /^\s*#{1,6}\s*Knowledge questions\s*$/i.test(l));
  if (at === -1) return null;
  const out = [];
  for (const l of lines.slice(at + 1)) {
    if (/^\s*#{1,6}\s/.test(l)) break;
    const m = l.match(/^\s*[-*]\s*[`*]*([a-z][a-z-]*)[`*]*\s*:\s*(\S.*?)\s*$/i);
    if (m && /\s/.test(m[2])) out.push({ domain: m[1].toLowerCase(), question: m[2] });
  }
  return out.slice(0, Math.max(0, max));
}

/** The plugin's own runtime (hooks/aldc-runtime.js), beside the runner in the plugin or in the repository. */
function pluginRuntime(here = __dirname) {
  for (const rel of [['..', '..', 'hooks'], ['..', '..', 'claude-plugin', 'hooks']]) {
    try { return require(path.resolve(here, ...rel, 'aldc-runtime.js')); } catch { /* next place */ }
  }
  return null;
}

/**
 * 6.0.12: BCQuality as the runner sees it. The runner calls BCQuality's skills itself, al-knowledge
 * before the cut and al-code-review by domain at the final review: two complete runs on Windows
 * ended with provider.executed false and skills-run [], because no role is made to load them.
 * `root` is null, with the reason, when BCQuality is turned off for the project or not installed.
 */
/**
 * 6.0.16: the one BCQuality root of a run. The steps load BCQuality from the plugin directories the runner passes
 * their host (ALDC_FACTORY_PLUGIN_DIRS), so a bcquality folder there is the copy they load; BCQUALITY_HOME must name
 * that same folder. A declared root that does not exist, or that differs from the loaded one, is a reason, never a
 * silent switch to another copy (handoff of 12 Dec 2026, P0-1). Otherwise the plugin runtime's resolver decides.
 */
function bcqRoot(env = process.env, rt = null) {
  const isRoot = (d) => fs.existsSync(path.join(d, 'skills', 'al-code-review', 'SKILL.md'));
  const candidates = String(env.ALDC_FACTORY_PLUGIN_DIRS || '').split(path.delimiter).filter(Boolean).map((d) => path.resolve(d)).filter(isRoot);
  if (defaultHost(env) === 'codex' && candidates.some(d=>otherRoot(candidates[0],d)))
    return {root:null,source:'plugin-dir',problem:'Multiple BCQuality roots in ALDC_FACTORY_PLUGIN_DIRS'};
  const loaded = candidates[0] || null;
  const same = (a, b) => (process.platform === 'win32' ? a.toLowerCase() === b.toLowerCase() : a === b);
  if (env.BCQUALITY_HOME) {
    const declared = path.resolve(String(env.BCQUALITY_HOME));
    if (!fs.existsSync(declared)) return { root: null, source: 'env', problem: `BCQUALITY_HOME names ${declared}, which does not exist; the runner does not fall back to another BCQuality copy` };
    if (loaded && !same(loaded, declared)) return { root: null, source: 'env', problem: `BCQUALITY_HOME names ${declared}, but the steps load BCQuality from ${loaded} (ALDC_FACTORY_PLUGIN_DIRS): give both the same folder` };
    if (rt?.bcqualityResolve) return rt.bcqualityResolve(env);
    return { root: declared, source: 'env', problem: null };
  }
  if (loaded) return { root: loaded, source: 'plugin-dir', problem: null };
  if (rt?.bcqualityResolve) return rt.bcqualityResolve(env);
  return { root: rt ? rt.bcqualityRoot() : null, source: null, problem: null };
}

/** Whether a step's reported pluginRoot is another folder than the run's root; only an absolute path is compared. */
function otherRoot(root, reported) {
  const r = String(reported || '').trim();
  if (!root || !r || !(path.isAbsolute(r) || /^[A-Za-z]:[\\/]/.test(r))) return null;
  const norm = (p) => { const n = p.replace(/\\/g, '/').replace(/\/+$/, ''); return /^[A-Za-z]:\//.test(n) || process.platform === 'win32' ? n.toLowerCase() : n; };
  return norm(r) === norm(path.resolve(root)) ? null : r;
}

/** The plugin's knowledge-index checker (claude-plugin/tools/bcquality), from either copy of the runner, or null. */
function knowledgeIndex(here = __dirname) {
  for (const rel of [['..', 'bcquality'], ['..', '..', 'claude-plugin', 'tools', 'bcquality']]) {
    const dir = path.resolve(here, ...rel);
    if (fs.existsSync(path.join(dir, 'knowledge-index.js'))) return { KI: require(path.join(dir, 'knowledge-index.js')), state: path.join(dir, 'index-state.js') };
  }
  return null;
}

/**
 * 6.0.16: the prepared knowledge index the steps get, or why they use READ's path-based discovery. The steps have no
 * shell, so the runner checks it: the file ALDC_BCQ_INDEX_PATH names, else the root's knowledge-index.json. Only when
 * the launcher names that runner-owned file, and the index there is missing or stale, the runner asks BCQuality's
 * generator for it (index-state.js build: never inside the project, with its evidence next to the index).
 */
function bcqIndex(root, project, env = process.env, rt = null, mod = knowledgeIndex()) {
  if (!mod) return { state: 'unobserved', reasons: ['the knowledge-index checker is not beside this runner'] };
  const layers = rt?.bcqualityLayers ? rt.bcqualityLayers(env) : mod.KI.LAYERS;
  const where = mod.KI.indexPathFor(root, { env });
  let seen = mod.KI.inspect(root, where.path, layers);
  let built = null;
  if (seen.state !== 'fresh' && env.ALDC_BCQ_INDEX_PATH) {
    const run = spawnSync(process.execPath, [mod.state, 'build', project, '--index-path', where.path, '--json'], { encoding: 'utf8', env: { ...env, BCQUALITY_HOME: root } });
    try { built = JSON.parse(run.stdout); } catch { built = { status: 'failed', detail: clip(run.stderr || run.stdout, 300) || 'index-state build gave no answer' }; }
    if (built.status === 'generated') seen = mod.KI.inspect(root, where.path, layers);
  }
  return { path: where.path, source: where.source, layers, state: seen.state, reasons: seen.reasons, articleCount: seen.articleCount, unindexed: seen.unindexed, sourceSnapshot: seen.sourceSnapshot, sha256: seen.sha256,
    ...(built ? { build: { status: built.status, detail: clip(built.detail, 300), evidence: built.evidence?.file || null } } : {}) };
}

/** What a step without a shell is told about the index. It cannot use one: BCQuality's retrieval helpers need
 *  PowerShell, and the one-line index must not be read through a file reader (design guidance, Retrieval). The
 *  runner's own check or build is recorded apart, in the provider block, never as the step's work. */
function indexLine(bcq) {
  const ix = bcq.index;
  const runner = ix?.state === 'fresh' ? `The runner holds a fresh prepared index (${ix.path}); that is its preparation, recorded by the runner, not yours. `
    : ix ? `The runner found no fresh prepared index (${clip(`${ix.state}${ix.reasons?.length ? `: ${ix.reasons.join('; ')}` : ''}`, 200)}). ` : '';
  return `${runner}You have no shell: do not try pwsh or BCQuality's PowerShell tools, and do not read knowledge-index.json through a file reader. Record "index": "not-attempted" and use READ's documented path-based discovery; a retrieval failure is not an empty corpus.`;
}

function bcqProvider(project, env = process.env, rt = pluginRuntime()) {
  if (rt && rt.bcqualityDisabled(project)) return { root: null, reason: 'BCQuality is turned off for this project (aldc.yaml external.bcquality.enabled false)' };
  const resolved = bcqRoot(env, rt);
  if (resolved.problem) return { root: null, reason: resolved.problem };
  const root = resolved.root;
  if (!root) return { root: null, reason: 'BCQuality is not installed (no bcquality plugin found, and BCQUALITY_HOME is not set)' };
  const manifest = (() => { try { return JSON.parse(read(path.join(root, 'plugin.json')) || read(path.join(root, '.claude-plugin', 'plugin.json')) || '{}'); } catch { return {}; } })();
  const skill = (name) => { const f = path.join(root, 'skills', name, 'SKILL.md'); return fs.existsSync(f) ? f : null; };
  const enabled = rt?.bcqualityLayers?.(env) || ['microsoft','community','custom'];
  const LAYERS = ['custom','community','microsoft'].filter(layer=>enabled.includes(layer));
  // Older providers did not ship the validator. A damaged modern install
  // must never silently downgrade to the legacy path.
  const [major,minor]=String(manifest.version || '').split('.').map(Number);
  const verifyReads=fs.existsSync(path.join(root,'tools/validate_knowledge_response.py')) ||
    !(major===1 && minor<11);
  let validator;
  return {
    health() {
      const disabled = String(env.BCQUALITY_DISABLED_SKILLS || '').split(',').map(s => s.trim()).filter(Boolean).sort();
      return Health.inspect(this, knowledgeDomains(root, enabled), disabled, Health.duplicates(defaultHost(env), env, rt, project, resolved.source));
    },
    get validator() { return verifyReads ? (validator ||= E.knowledgeReadiness(root)) : null; },
    root, layers:enabled, verifyReads, requireRoot: defaultHost(env) === 'codex', source: resolved.source || null, index: bcqIndex(root, project, env, rt), version: manifest.version || null, knowledge: skill('al-knowledge'), review: skill('al-code-review'), runtime: !!rt,
    /** The review skill of a knowledge domain, in the layer that takes precedence; null when BCQuality has none. */
    leaf: (domain) => LAYERS.map((l) => path.join(root, l, 'skills', 'review', `al-${domain}-review.md`)).find((f) => fs.existsSync(f)) || null,
    /** Knowledge domains of the articles ALDC's keyword selection picks for these files, most articles first. */
    select: (files, selectedArticles = []) => {
      const sel = rt && files.length ? rt.bcqualitySelection(project, files.join('\n'), Number.MAX_SAFE_INTEGER, { root, files, strict: true, env }) : null;
      if (rt && files.length && (sel?.problem || !Array.isArray(sel?.articles) ||
          sel.articles.some(a => typeof a?.path !== 'string' || !a.path)))
        throw Error(sel?.problem || 'Invalid BCQuality article selection');
      const count = {};
      for (const a of sel?.articles || []) {
        const d = (String(a.path).match(/(?:^|\/)knowledge\/([^/]+)\//) || [])[1] || a.domain;
        if (d) count[d] = (count[d] || 0) + 1;
        if (typeof a.path==='string' && a.path) selectedArticles.push(a.path);
      }
      return Object.entries(count).map(([domain, articles]) => ({ domain, articles })).sort((a, b) => b.articles - a.articles || a.domain.localeCompare(b.domain));
    },
  };
}

/** The knowledge domains BCQuality ships, over its layers. */
function knowledgeDomains(root, layers=['microsoft','community','custom']) {
  const found = new Set();
  for (const layer of layers) {
    try { for (const e of fs.readdirSync(path.join(root, layer, 'knowledge'), { withFileTypes: true })) if (e.isDirectory()) found.add(e.name); } catch { /* no such layer */ }
  }
  return [...found].sort();
}

/** Major version of the application the project's app.json targets; null when it cannot be read. */
function bcVersion(project) {
  const dirs = [project, ...(() => { try { return fs.readdirSync(project, { withFileTypes: true }).filter((e) => e.isDirectory() && !e.name.startsWith('.') && e.name !== 'node_modules').map((e) => path.join(project, e.name)); } catch { return []; } })()];
  for (const d of dirs) {
    try { const app = JSON.parse(read(path.join(d, 'app.json')).replace(/^﻿/, '')); const v = parseInt(app.application || app.platform, 10); if (v > 0) return v; } catch { /* next folder */ }
  }
  return null;
}

/** The start of a text for the run log: enough to see what a role said, not its whole answer. */
function clip(text, max = 600) {
  const t = String(text || '').trim();
  return t.length > max ? t.slice(0, max) + '…' : t;
}

function firstError(output) {
  const lines = String(output || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  return (lines.find((l) => /\berror\b|cannot|not found|failed|exception/i.test(l)) || lines[0] || '').slice(0, 300);
}

/**
 * 6.0.9: why a command could not run at all, or null when it ran (whatever it found). A missing
 * script or program is not a red build: in cronus-042 `node \\scripts\\al-verify.js` failed three times
 * with "Cannot find module" and two fixers were sent to correct sound code.
 */
function cannotRun(status, output, error) {
  if (error && error.code !== 'ETIMEDOUT') return error.message;
  const text = String(output || '');
  if (/\b(?:error|warning) [A-Z]{2,4}\d{3,5}\b/.test(text)) return null;   // compiler diagnostics: it ran
  const head = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean).slice(0, 8);
  const hit = head.find((l) => /Cannot find module|MODULE_NOT_FOUND|is not recognized as (?:an internal or external command|the name of a (?:cmdlet|script file))|: command not found|: not found$|can't open file/i.test(l));
  if (hit) return hit.slice(0, 300);
  return [126, 127, 9009].includes(status) ? (head[0] || `exit ${status}`).slice(0, 300) : null;
}

/**
 * 6.0.9: aldc-verify's compile script, when that plugin is installed beside this one: next to it
 * (Copilot CLI: installed-plugins/_direct/<owner>--<repo>-<id>) or in the plugin cache
 * (<cache>/<marketplace>/<plugin>/<version>). ALDC_VERIFY_ROOT names its folder outright. null when
 * it is not found.
 */
function findVerify(root = path.resolve(__dirname, '..', '..'), env = process.env) {
  const script = (d) => path.join(d, 'scripts', 'al-verify.js');
  const ok = (d) => fs.existsSync(script(d));
  if (env.ALDC_VERIFY_ROOT) return ok(env.ALDC_VERIFY_ROOT) ? script(path.resolve(env.ALDC_VERIFY_ROOT)) : null;
  // A sibling cache is not authority to execute an arbitrary verifier.
  if (defaultHost(env) === 'codex') return null;
  const list = (d) => { try { return fs.readdirSync(d).map((n) => path.join(d, n)); } catch { return []; } };
  const named = (p) => /aldc-verify/i.test(path.basename(p));
  const beside = list(path.dirname(root)).filter(named).filter(ok);
  const cached = list(path.resolve(root, '..', '..', '..')).flatMap(list).filter(named).flatMap(list).filter(ok);
  const hit = [...cached, ...beside].sort((a, b) => a.localeCompare(b, undefined, { numeric: true })).at(-1);
  return hit ? script(hit) : null;
}

/** The verify command for a script found by findVerify. */
const verifyCommand = (script) => (script ? `node "${script}" --l1` : null);

/** On Windows the commands run in cmd.exe: a Git Bash path (/c/Users/...) there resolves to C:\c\Users\...
 * Rewrite /x/... at the start of a token to X:/...; elsewhere the command is returned unchanged.
 * 6.0.4: only when X:/<first segment> exists, so an argument such as --request-target "/v/health"
 * is left alone. */
function nativePaths(command, platform = process.platform, exists = fs.existsSync) {
  if (!command || platform !== 'win32') return command;
  return command.replace(/(^|[\s"'=])\/([a-zA-Z])\/([^\s"'/]*)/g, (all, pre, drive, segment) =>
    (segment && exists(`${drive.toUpperCase()}:/${segment}`) ? `${pre}${drive.toUpperCase()}:/${segment}` : all));
}

function testSummary(steps) {
  const step = steps.filter(x=>x.kind==='test').at(-1);
  if (step?.result !== 'pass') return step?.result || 'not-run';
  return step.evidence ? step.evidence.type + ' (see case results)' : 'command exited 0, AL execution unverified';
}

/** Human checks for risk domains. Even an AL test result alone does not attest role or posting context. A
 * finished run with items here is finished, not signed off. */
const RISK = [
  { domain: 'permissions', match: (r) => /^security$/i.test(r.domain || '') || /permission/i.test(`${r.path || ''} ${r.object || ''}`),
    check: 'In a BC environment, run the scenarios with a user who holds only the extension permission set(s), not SUPER' },
  { domain: 'posting', match: (r) => /^finance$/i.test(r.domain || '') || /ledger|posting/i.test(r.path || ''),
    check: 'In a BC environment, post a real document and check the entries it creates' },
];
function signoff(dir, req) {
  let rows;
  try { rows = JSON.parse(read(path.join(dir, `${req}.bcq-criteria.json`))); } catch { return []; }
  rows = (Array.isArray(rows) ? rows : rows?.criteria || []).filter((r) => r && typeof r === 'object');
  return RISK.map(({ domain, match, check }) => {
    const hit = rows.filter(match);
    return hit.length ? { domain, check, objects: [...new Set(hit.map((r) => r.object).filter(Boolean))], criteria: [...new Set(hit.map((r) => r.path).filter(Boolean))] } : null;
  }).filter(Boolean);
}

// ── Prompts (host-neutral: the agent's own contract does the rest) ────────────────────
const P = {
  researcher: (req, dir, ask = null) => `Research for requirement ${req}. Read the approved spec ${path.join(dir, `${req}.spec.md`)}${fs.existsSync(path.join(dir, `${req}.architecture.md`)) ? ' and its architecture' : ''}. Return structured findings (AL objects, dependencies, event architecture with its Standard Flow, test project structure), not a plan.${ask ? ` End your findings with a section headed "## Knowledge questions": up to ${ask.max} lines of the form "- <domain>: <question>", one for each build decision of this requirement that Business Central guidance should settle (how to validate input, which page pattern, which permissions, which event), each a complete question that can be answered without reading this project. <domain> is one of: ${ask.domains.join(', ')}. The runner puts each question to BCQuality's al-knowledge skill and gives the answers to the implementers; you do not consult BCQuality yourself. Write "- none" when no decision needs one.` : ''}`,
  cutter: (req) => `Run the ALDC tickets workflow for requirement ${req} (the ALDC tickets skill; on Claude Code: /aldc:tickets ${req}) in pre-approved mode: write tickets/criteria.md and the tickets. Copy each AC line verbatim from the approved specification, including examples, numbers and punctuation. Only append its requirement links, e.g. (REQ-01), if absent. Compare the text with the original before stopping. Do not summarize or rephrase any criterion. Loop on tickets.js validate until it passes. Record the approved-cut gate in decisions.md. Then stop: the runner builds each ticket after you, in its own worktree. Do not implement a ticket, do not start the Conductor (/aldc:conduct), another workflow or an agent that writes code, do not change a file outside the plan folder, do not write a result or a final report, and leave every ticket's status as ready.`,
  implementer: (req, dir, ticket, refusal = null) => [
    `You build one ticket of requirement ${req}, in pre-approved mode. You run in a git worktree, in parallel with other tickets.`,
    `Use only the ticket's object_ids, do not edit its shared_files (list the entries you need under "### Shared File Entries"), and do not run git.`,
    `Each shared-file entry is the exact AL to add, not prose: for a permission set, the permission lines with the letters the ticket's criteria and decisions.md require (lowercase rimd is indirect, for tables reached only through a codeunit with Permissions). If you are unsure which letters apply, write the narrower ones and say why under "### Notes".`,
    `Plan files (read only): ${dir}. Research: ${path.join(dir, 'research.md')}.`,
    // 6.0.12: what BCQuality's al-knowledge answered for this requirement reaches the code that is written.
    ...(fs.existsSync(path.join(dir, 'knowledge.md')) ? [`BCQuality knowledge consulted for this requirement: ${path.join(dir, 'knowledge.md')}. Apply what bears on this ticket and, in your summary, name each article path you applied.`] : []),
    // 6.0.4 (H5): a retry after a refusal is told why; the same refusal again blocks the ticket.
    ...(refusal ? ['', `The integration guard refused your previous attempt at this ticket, and will refuse the same changes again:`, ...refusal.map((p) => `- ${p}`),
      `Fix exactly that. If the ticket cannot be built without it (for example an object another ticket owns), change nothing and say so under "### Issues / Notes".`] : []),
    '', '--- ticket ---', read(ticket.file) || '',
  ].join('\n'),
  integrator: (req, entries, dir = '') => {
    const exact = entries.filter((e) => !e.open), open = entries.filter((e) => e.open);
    return [
      `Integration step of requirement ${req} on its branch, in pre-approved mode. ${exact.length ? 'Apply exactly these shared-file entries (create a file that does not exist yet)' : 'Add to the shared files named below what their tickets need (create a file that does not exist yet)'}; change nothing else.`,
      `Before writing a permission set entry, check its letters against tickets/criteria.md and decisions.md: never grant more than they allow (uppercase RIMD is direct access; lowercase rimd is indirect). Where an entry is prose, hedged or grants more, write what the criteria require and list the difference under "### Notes".`,
      ...exact.map((e) => `- ${e.file}: ${e.line}`),
      // 6.0.9: a ticket that lists shared files and gave no entry the runner could read is not dropped.
      ...open.flatMap((e) => ['',
        `Ticket ${e.ticket} lists these shared files, and its implementer gave no entry for them that the runner could read: ${e.files.join(', ')}.`,
        ...(e.said ? ['Under "Shared File Entries" it wrote:', ...e.said.split(/\r?\n/).map((l) => `> ${l}`)] : ['Its answer had no "Shared File Entries" section.']),
        `Read the ticket (${path.join(dir, 'tickets', `${e.ticket}.md`)}) and the code it merged, and add to those files only the lines that ticket needs: for a new object, its permission line. Leave a file that needs nothing as it is, and say why under "### Notes".`]),
    ].join('\n');
  },
  fix: (req, what) => `Integration step of requirement ${req} on its branch, in pre-approved mode. Fix this and change nothing else:\n\n${what}`,
  minor: (req, findings) => [
    `Integration step of requirement ${req} on its branch, in pre-approved mode. The final review approved the work and left these minor findings. Correct each one with the smallest change that settles it, and change nothing else:`, '',
    ...findings.map((f) => [`- ${f.message || f.title} (${f.location?.file || ''}:${f.location?.line || ''})`,
      ...(f['fix-hint'] ? [`  Fix hint: ${f['fix-hint']}`] : []), ...(f['suggested-code'] ? [`  Suggested code: ${String(f['suggested-code']).trim()}`] : [])].join('\n')),
    '', 'Leave a finding as it is when settling it would need a design decision or a change outside the files it names, and say which ones you left and why. The project must still compile.',
  ].join('\n'),
  // 6.0.7: only say that a certified review follows when one is configured. Told so on a host with none,
  // a reviewer marked 15 BCQuality articles "covered by the certified review" that never ran (cronus-042).
  reviewer: (req, dir, files, criteria, certified = true, evidence = '', provider = null, articles = null, disabled = false, emptySelection = false) => [
    `final`, `Final review of requirement ${req}, scope phase, spec axis. ${articles ? 'The runner separately supplied every selected article in full and verified individual quotes and AL references. The runner merges those rows. Do not reclassify them, claim their reading as your own or exempt a domain. Only include additional articles you personally opened. Review the supplied evidence and code independently.' : certified ? 'The certified BCQuality review runs after you.' : 'No certified BCQuality review runs after you in this run: give every selected BCQuality article its own disposition from the changed code, and mark none as covered by a later review.'}`,
    `Changed files:`, ...files.map((f) => `- ${f}`), '', `Criteria to check (tickets/criteria.md):`, criteria || '(missing)',
    'Use exact IDs in review.criteria.met, unmet and not-evaluated arrays, never totals. Include one review.coverage row per criterion with check equal to its bare ID (e.g. AC-01), status and concrete evidence.',
    ...(emptySelection && !provider && !articles ? ['The runner checked the installed BCQuality corpus against the changed AL files and selected zero articles. No review provider ran. Use review.bcquality outcome "not-applicable", articles: [], skills-run: [], provider.executed: false and provider.execution: "not-run". Knowledge consultations are separate. If you independently read additional review articles, give their dispositions instead. Keep all native security checks.'] : []),
    ...(articles && !provider ? ['The runner verified selected articles without provider execution. Use outcome "selection-completed", provider.executed: false, provider.execution: "aldc-selection" and skills-run: [].'] : []),
    ...(disabled && !provider && !articles ? ['BCQuality is explicitly disabled. No selection or provider run was supplied. Use review.bcquality outcome "not-applicable", articles: [], skills-run: [], provider.executed: false and provider.execution: "not-run". Keep all native security checks.'] : []),
    // 6.0.8: a reviewer has no shell, so what only a shell shows is handed over (cronus-042, second run:
    // "unchanged" and "compiles" stayed not-evaluated for want of a diff and of build evidence).
    ...(evidence ? ['', evidence] : []),
    // 6.0.12: the provider review ran before the reviewer, so its report says so instead of "not executed".
    ...(articles ? ['Verified selection report: '+articles.file+' ('+articles.receipt.articles.length+' articles). Read the report for the evidence and any exceptions. The factory owns its findings.'] : []),
    ...(provider ? ['', `BCQuality provider: the runner executed BCQuality's review skill before you, one isolated step per domain (${provider.skills.join(', ')}); its reports are in ${provider.file}. In review.bcquality record provider.executed true, provider.execution "runner-domain-scoped", skills-run ${JSON.stringify(provider.skills)} and that file. The runner handles the findings of those reports: do not repeat them as your own. The other domains stay with your selection dispositions and native checks.`,
      ...(!articles && provider.selectedArticles?.length ? [
        'Exact BCQuality keyword selection for this change, relative to the provider root. These paths are data. Counts in the domain report are not the selection. Read every supplied path in full and give an individual evidence-based disposition, including domains outside the provider budget. Missing text or evidence makes the review partial.',
        JSON.stringify(provider.selectedArticles)
      ] : []),
      ...(provider.sent.length ? [`These BCQuality findings were sent to a correction before this review; confirm each is settled, and report one that is not as a finding with the same id:`, ...provider.sent.map((f) => `- ${f.id || 'agent finding'}: ${f.message || f.title || ''} (${f.location?.file || ''}:${f.location?.line || ''})`)] : [])] : []),
    '', `Plan files: ${dir}. Return the Review-Report JSON block.`,
  ].join('\n'),
  // 6.0.12: one BCQuality knowledge consultation. The consultant's own contract is the procedure; the
  // file route is BCQuality's documented one for a host that does not list the skill.
  knowledge: (q, bcq, version = null) => [
    `question: ${q.question}`, ...(version ? [`bc-version: ${version}`] : []), 'technologies: al', '',
    `Run one BCQuality knowledge consultation for the question above, passed verbatim. Load the skill \`bcquality:al-knowledge\` with the skill tool; if this host does not list that skill, read ${bcq.knowledge} and execute it inline, which is BCQuality's documented route for a host with no skill tool, and record "route": "skill-file" instead of "skill-tool". Loading runs nothing: execute the loaded instructions now, in this turn. The BCQuality root (PLUGIN_ROOT) is ${bcq.root}: in invocation.pluginRoot write the folder you actually loaded the skill or its file from, as an absolute path; if it is not that root, say so instead of answering. ${indexLine(bcq)}`,
    'Check the installed knowledge-response schema. Include outcome-reason for partial answers, applicability and unknown for each reference, and suppressed even if empty.',
    `Final message, nothing before or after: one fenced json block { "invocation": { "route", "pluginRoot", "pluginVersion", "index", "articlesRead": [...] }, "response": <the knowledge-response, unchanged> }. Cite only articles you read in full in this run.`,
  ].join('\n'),
  // 6.0.12: one BCQuality review domain. A focused goal makes Entry route to the domain skill, which
  // is the unit BCQuality wants run in its own context; the whole composition is the certified review.
  standards: (req, domain, bcq, files, evidence = '', version = null) => [
    `BCQuality provider review of requirement ${req}, scope standards, domain "${domain}". Your only job in this step is to execute BCQuality's own review skill for this one domain and return its findings report. Do not write a Review-Report, do not judge the spec or the acceptance criteria, do not run native checks and do not load the ALDC review pipeline skill.`, '',
    `1. Load the skill \`bcquality:al-code-review\` with the skill tool. If this host does not list that skill, read ${bcq.review} and execute it inline, which is BCQuality's documented route for a host with no skill tool. The BCQuality root (PLUGIN_ROOT) is ${bcq.root}: in invocation.pluginRoot write the folder you actually loaded the skill or its file from, as an absolute path.`,
    `2. Loading runs nothing: execute the loaded instructions now, in this turn. Task context: goal "${domain} review of the changed AL files" (keep this focused goal: Entry routes it to the domain skill, not to the whole al-code-review composition), inputs-available [pr-diff, file-path], technologies [al]${version ? `, bc-version ${version}` : ''}. Changed files:`,
    ...files.map((f) => `- ${f}`),
    `3. ${indexLine(bcq)} Read in full every article you put on the worklist.`,
    `4. Run the dispatched skill (Source, Relevance, Worklist, Action) against the diff and the files, and keep its findings-report unchanged.`, '',
    `Final message, nothing before or after: the heading line "### BCQuality-Report (JSON)" and one fenced json block { "invocation": { "route": "skill-tool" | "skill-file", "pluginRoot", "pluginVersion", "index", "dispatch": [<skill ids Entry dispatched>], "articlesRead": [<paths relative to the root that you read in full in this run>] }, "report": <the dispatched skill's findings-report, unchanged, or Entry's dispatch record when it is no-match or failed> }. Never invent a reference: cite only articles you read in this run. If you cannot complete a step, return a failed outcome as BCQuality defines it and say which step.`,
    ...(evidence ? ['', evidence] : []),
  ].join('\n'),
  validator: (req, dir, request) => [
    'scope: validate',
    `Validate requirement ${req} against the original request. The build and the final review are done.`,
    `- Original request: ${request || 'none saved; use the documents the Source column of the spec\'s Requirement points cites'}`,
    `- Spec with the Requirement points table: ${path.join(dir, `${req}.spec.md`)}`,
    `- Criteria: ${path.join(dir, 'tickets', 'criteria.md')}`,
    `- Final review: ${path.join(dir, `${req}-review-final.json`)}`,
    `- Traceability: ${path.join(dir, 'traceability.md')}`,
    '- Code: the app and test folders of this project.',
    'Return the Validation-Report JSON block.',
  ].join('\n'),
  reporter: (req, dir, sign = [], cost = null) => `This requirement was built by the ALDC factory runner (tools/factory/factory.js), not by the Conductor: attribute each step to the runner and the crew role that ran it, as factory-run.json records. Write the final report ${path.join(dir, `${req}-complete.md`)} for requirement ${req} from the plan-complete template, consolidating every tickets/T-NN.result.md, factory-run.json, the review files, traceability.md and ${req}-validation.json in ${dir}. Under Requirement coverage, give one row per REQ with the traceability verdict and the validation verdict; list every partial, not covered and manual only point under Not verified with its missing part. Fill Verification, Not verified, Decisions taken without a human and Open risks from evidence only; write not-run with its reason for anything that was not executed. Write only the requested final report. The runner owns blocked.md and all state transitions. You only report: do not run a build, a test, a review or the certified BCQuality review yourself, and do not start another agent or CLI; what factory-run.json records as not-run stays not-run. Report test execution from traceability.md and its linked al-runtime cases only. Separate build, analyzer, external, simulation and manual evidence. List every al-test step as AL Runner VM simulation with counts and evidence file. Never count it as al-runtime. An exit code or configured runner alone does not establish AL execution. Under Verification, give one row for the BCQuality knowledge consultations and one for the BCQuality provider review, from the bcquality notes of factory-run.json (skills run, outcomes, findings and what was done with them, the files knowledge.md and ${req}-bcquality-review.json), or not-run with the reason the note gives; a provider review by domain is not the full al-code-review composition, and say so. The run is still open while you write, so its outcome in factory-run.json reads "running": the runner records it after your report, and that is not a risk to report.${cost ? ` Cost: the runner's own sum so far is ${cost.usd} USD over ${cost.roles} role steps. Give that figure as the cost up to the report and do not add the costs up yourself; your step and the retrospective come after it, and the runner writes the run total under your report when the run closes.` : ''}${sign.length ? ` Under Not verified, add a **Human sign-off** list with one line per item of factory-run.json's signoff (${sign.map((x) => x.domain).join(', ')}): the check, the objects and the cited criteria. The run is finished, not signed off, until a human does them.` : ''}`,
  retro: (req, dir, outcome) => [
    `Retrospective of the factory run of requirement ${req} (outcome: ${outcome}). Read ${path.join(dir, 'factory-run.json')} (the last run), blocked.md if present, the tickets/T-NN.result.md files and the review files in ${dir}.`,
    `Write ${path.join(dir, 'retro.md')} (replace it if it exists) with: what cost the most and why; retries, refusals and corrections with their cause; and concrete proposals to change rules, skills, crew.json or memory.md, each with the evidence that supports it.`,
    'Propose only: do not edit any other file, and do not run git.',
  ].join('\n'),
};

// ── BCQuality by phase (6.0.12) ───────────────────────────────────────────────────
/** Cited paths that are not files of the installed BCQuality. */
const notInBcq = (root, paths) => paths.filter((p) => !p || path.isAbsolute(p) || p.split(/[\\/]/).includes('..') || !fs.existsSync(path.join(root, p)));

/**
 * 6.0.12: the researcher's knowledge questions go to BCQuality's al-knowledge, one isolated
 * consultation each. The runner keeps an answer only when it repeats the question as asked and every
 * article it cites is a file of the installed BCQuality; knowledge.md is what the implementers read.
 */
async function bcqKnowledge({ req, dir, project, bcq, queries, limits = { questions: 3 }, role = true, ask, note, by = 'the factory runner' }) {
  const file = path.join(dir, 'knowledge.md');
  if (bcq === undefined || fs.existsSync(file)) return;
  const skip = (reason) => note('bcquality', { phase: 'knowledge', result: 'not-run', reason });
  if (!bcq || !bcq.root) return skip(bcq?.reason || 'turned off');
  if (!bcq.knowledge) return skip('the installed BCQuality has no al-knowledge skill');
  if (!(limits.questions > 0) || !role) return skip('turned off (bcquality.questions 0, or the crew has no knowledge role)');
  const asked = queries || knowledgeQuestions(read(path.join(dir, 'research.md')), limits.questions);
  if (!asked) return skip('the research has no "Knowledge questions" section');
  if (!asked.length) return skip('the researcher named no knowledge question');
  const validator = bcq.validator || (bcq.verifyReads && E.knowledgeReadiness(bcq.root));
  if (validator?.available===false) return skip(validator.reason);
  const version = bcVersion(project);
  const settled = await Promise.allSettled(asked.map((q, i) => ask('knowledge', { prompt: P.knowledge(q, bcq, version), detail: { consultation: `K-${String(i + 1).padStart(2, '0')}` } })));
  const stop = settled.find((x) => x.status === 'rejected' && x.reason instanceof Blocked);
  if (stop) throw stop.reason;
  fs.mkdirSync(path.join(dir, 'knowledge'), { recursive: true });
  const body = [`# BCQuality knowledge: ${req}`, '',
    `Consulted by ${by} through BCQuality's al-knowledge skill (BCQuality ${bcq.version || 'version unknown'}), one isolated step per question. It is design context for the build, not review coverage. An answer is kept only when it repeats the question as asked and every article it cites exists in the installed BCQuality. For verified reads, see the validation records beside the responses.`, '',
    `BCQuality root: ${bcq.root} (${bcq.source || 'source unknown'}). Knowledge index: ${bcq.index?.state === 'fresh' ? `prepared, ${bcq.index.path}` : `not used (${bcq.index?.state || 'not checked'}); the steps used path-based discovery`}.`, ''];
  for (const [i, q] of asked.entries()) {
    const id = `K-${String(i + 1).padStart(2, '0')}`;
    const res = settled[i].status === 'fulfilled' ? settled[i].value : { ok: false, text: '', error: settled[i].reason?.message };
    await collect(q, id, res, bcq.retrySchema);
  }
  async function collect(q, id, res, retrySchema) {
    const parsed = lastJson(res.text, (v) => v.response || v.outcome);
    const r = parsed?.response || (parsed?.outcome ? parsed : null);
    const cited = (Array.isArray(r?.references) ? r.references : []).map((x) => String(x?.path || ''));
    const missing = r ? notInBcq(bcq.root, cited) : [];
    const reported = parsed?.invocation?.pluginRoot;
    const elsewhere = bcq.requireRoot && (typeof reported !== 'string' || !path.isAbsolute(reported)) ? 'missing absolute pluginRoot' : otherRoot(bcq.root, reported);
    let why = !res.ok ? `the consultation failed: ${clip(res.error, 200) || 'no error text'}` : !r ? 'no knowledge-response JSON in the answer'
      : bcq.requireRoot && r.outcome === 'failed' ? 'consultation failed: ' + clip(r['outcome-reason'] || r.reason || r.answer || 'no reason reported', 300)
      : elsewhere ? `it ran on BCQuality at ${clip(elsewhere, 160)}, not on the run's root ${bcq.root}`
      : bcq.requireRoot && ['completed','partial'].includes(r.outcome) && (!cited.length || !r.answer?.trim?.()) ? 'no article-backed answer'
      : r.question !== q.question ? 'the answer does not repeat the question as asked' : missing.length ? `it cites ${missing.length} article(s) that are not in the installed BCQuality`
      : !['completed', 'partial'].includes(r.outcome) ? `outcome ${r.outcome || 'missing'}${r['outcome-reason'] ? `: ${clip(r['outcome-reason'], 200)}` : ''}` : null;
    let validation;
    if (!why && (bcq.verifyReads || res.reads !== undefined)) {
      if (!path.isAbsolute(String(reported || '')) || !cited.length) why = 'Missing provider root or article references';
      else {
        validation = E.knowledge(path.resolve(dir,'knowledge'),id,q.question,r,bcq.root,res.reads || []);
        if (validation.errors.length) why = 'Unverified knowledge: '+clip(validation.errors.join(', '),450);
      }
    }
    fs.writeFileSync(path.join(dir, 'knowledge', `${id}.json`), JSON.stringify({ id, domain: q.domain, question: q.question, kept: !why, validation, ...(why ? { reason: why } : {}), invocation: parsed?.invocation || null, response: r }, null, 2) + '\n');
    // Proposal and preflight only. Never retry a failed read, identity check
    // or provider error. The second answer gets its own reads and run ID.
    if (retrySchema && E.schemaOnly(validation)) {
      const first = path.join(dir, 'knowledge', 'first');
      fs.mkdirSync(first, {recursive:true});
      for (const ext of ['.json','.reads.json','.response.json','.question.txt'])
        fs.renameSync(path.join(dir,'knowledge',id+ext), path.join(first,id+ext));
      const prompt = P.knowledge(q, bcq, version) + '\nThe previous response failed schema validation. Repeat this consultation independently, reading every cited article again. Check the response against the installed schema before returning it.';
      const next = await ask('knowledge', {prompt, attempt:2, detail:{consultation:id, retry:true}});
      return collect(q, id, next, false);
    }
    note('bcquality', { phase: 'knowledge', consultation: id, domain: q.domain, skill: 'al-knowledge', result: why ? 'not kept' : 'kept', ...(why ? { reason: why } : {}), outcome: r?.outcome || null, route: parsed?.invocation?.route || null, references: cited.length, ...(validation ? {validator:validation.provider, evidence:validation.runId} : {}), ...(missing.length ? { missing } : {}) });
    body.push(`## ${id} · ${q.domain}`, '', `**Question:** ${q.question}`, '');
    if (why) body.push(`Not kept: ${why}. Nothing from this consultation is guidance.`, '');
    else body.push(`**Outcome:** ${r.outcome}${r['outcome-reason'] ? ` (${r['outcome-reason']})` : ''}`, '', String(r.answer || '').trim(), '', '**References:**', ...(cited.length ? cited.map((p) => `- ${p}`) : ['- none']), '');
  }
  fs.writeFileSync(file, body.join('\n'));
}
/**
 * 6.0.12: BCQuality's review skill, run by the runner for the knowledge domains of the change, one
 * isolated step per domain. A focused goal makes BCQuality's Entry dispatch the domain skill, which
 * is the unit its contract wants in its own context. This is not the whole al-code-review
 * composition: that stays the certified review, on request, and when one is configured this step
 * leaves the provider to it. Returns the findings the correction loop may use.
 */
/** 6.0.14: the knowledge domains the changed files touch by their type: a permission set touches security, a table
 * data-modeling, a report reporting, an API page web-services, a query query, an upgrade or install codeunit
 * breaking-changes. */
function touchedDomains(project, files) {
  const out = [];
  const add = (d) => { if (!out.includes(d)) out.push(d); };
  for (const f of files) {
    const base = path.basename(f);
    if (/\.(PermissionSet|PermissionSetExt|PermissionSetExtension|Entitlement)\.al$/i.test(base)) add('security');
    else if (/\.(Table|TableExt|TableExtension)\.al$/i.test(base)) add('data-modeling');
    else if (/\.(Report|ReportExt|ReportExtension)\.al$/i.test(base)) add('reporting');
    else if (/\.Query\.al$/i.test(base)) add('query');
    if (/\.al$/i.test(base)) {
      const head = read(path.join(project, f)) || '';
      if (/\bSubtype\s*=\s*Test\b|\[\s*Test\s*\]/i.test(head)) add('testing');
      if (/\b(?:AgentTask|AgentSession|AgentTaskBuilder|Agent\s+Task|Agent\s+Session|Agent\s+Setup|System\.Agents|IAgentFactory)\b/i.test(head)) add('agents');
      if (/\b(?:Copilot|Azure OpenAI|AOAI\w*|PromptDialog)\b/i.test(head)) add('copilot');
      if (/\b(?:permissionset(?:extension)?|InherentPermissions|AccessByPermission|Permissions\s*=)\b/i.test(head)) add('security');
      if (/\b(?:HttpClient|WebService|ODataKeyFields)\b/i.test(head)) add('web-services');
      if (/\bPageType\s*=\s*API\b/i.test(head)) add('web-services');
      if (/\bSubtype\s*=\s*(Upgrade|Install)\b/i.test(head)) add('breaking-changes');
    }
  }
  return out;
}

// Copilot can return a single bare JSON object even when a fence was requested.
// Accept that envelope only, never extract fragments from free-form prose.
function bareObject(text) {
  try {
    const value = JSON.parse(text);
    return value && typeof value === 'object' && !Array.isArray(value) ? value : null;
  } catch { return null; }
}

function screenDomains(res, uncertain, files, requireExplicit) {
  const valid = v => Array.isArray(v?.excluded);
  const answer = res?.ok && (lastJson(res.text, valid) || bareObject(res.text));
  const usable = valid(answer);
  const normalize = file => typeof file === 'string' ? file.replaceAll('\\','/').replace(/^\.\//,'') : '';
  // An exclusion may name one file, a list, or a comma-separated list. Every one must belong to the change.
  const resolve = value => {
    const find = f => files.find(x=>normalize(x)===normalize(f));
    const named = typeof value === 'string' && !find(value) ? value.split(',').map(f=>f.trim()) : [value].flat();
    const found = named.map(find);
    return found.length && found.every(Boolean) ? [...new Set(found)] : [];
  };
  const review = Array.isArray(answer?.review) ? answer.review : [];
  const summary = { requested: uncertain.length, excluded: 0, explicit: 0 };
  for (const row of uncertain) {
    const matches = usable ? answer.excluded.filter(x=>x?.domain===row.domain) : [];
    const e = matches[0];
    const covered = resolve(e?.file ?? e?.files);
    const file = covered[0];
    const requested = review.includes(row.domain);
    if (!usable) row.screen = res?.ok ? 'invalid-response' : 'host-error';
    else if (!matches.length) row.screen = requested ? 'review' : 'unspecified';
    else if (matches.length!==1 || requested) row.screen = 'conflict';
    else if (!file) row.screen = 'invalid-file';
    else if (typeof e.reason!=='string' || e.reason.trim().length<12) row.screen = 'invalid-reason';
    else {
      Object.assign(row,{screen:'excluded',status:'not-applicable',file,...(covered.length>1 ? {files:covered} : {}),reason:clip(e.reason,500)});
      summary.excluded++;
    }
    if (row.screen==='review') summary.explicit++;
  }
  summary.usable = !!summary.excluded || summary.explicit===uncertain.length;
  // The answer is the only evidence of why a screen excluded nothing.
  if (!summary.usable) summary.response = clip(res?.text || res?.error,2000) || 'no answer';
  // An unreadable or empty screen must not silently fan out to the whole catalogue.
  // Never suppress an applicable domain. A deliberate full review remains possible.
  if (requireExplicit && !summary.usable)
    summary.reason = 'Domain screen returned no usable exclusions or explicit full review. Coverage pending.';
  return summary;
}

/** BCQuality answers `completed` or `no-knowledge` when no article of the domain matches the change.
 *  There is nothing to read then, so the reason carries the proof and no finding can come with it. */
const emptyWorklist = (r,v) => r.outcome==='no-knowledge' || (r.outcome==='completed' && Array.isArray(v?.articlesRead) && !v.articlesRead.length);

function domainProofIssues(parsed, domain, root) {
  const {report:r,invocation:v} = parsed;
  const expected = 'al-'+domain+'-review';
  const issues = [];
  if (r.skill?.id!==expected) issues.push('report.skill.id must be '+expected);
  if (!Array.isArray(r.findings)) issues.push('report.findings must be an array');
  else if (r.outcome==='not-applicable' && r.findings.length) issues.push('not-applicable conflicts with report.findings');
  if (!Array.isArray(v?.dispatch) || !v.dispatch.includes(expected)) issues.push('invocation.dispatch must include '+expected);
  const reads = v?.articlesRead;
  if (!Array.isArray(reads)) issues.push('invocation.articlesRead must be an array');
  else if (reads.some(p=>typeof p!=='string' || !p.endsWith('.md')) || notInBcq(root,reads).length)
    issues.push('invocation.articlesRead contains an invalid article path');
  if (r.outcome==='not-applicable' && !A.domainReason(r))
    issues.push('not-applicable requires an outcome-reason');
  if (emptyWorklist(r,v)) {
    if (r.outcome==='no-knowledge' && Array.isArray(reads) && reads.length)
      issues.push('no-knowledge conflicts with nonempty invocation.articlesRead');
    if (A.domainReason(r).length<12) issues.push(r.outcome+' with empty invocation.articlesRead requires a specific outcome-reason');
    if (Array.isArray(r.findings) && r.findings.length) issues.push('an empty worklist conflicts with report.findings');
  }
  return issues;
}

async function bcqReview({ req, dir, project, bcq, hostName, limits = { domains: 5, priority: ['security', 'privacy'] }, role = true, certified = false, files, evidence = '', ask, note, by = 'the factory runner', out = null }) {
  const none = { findings: [], provider: null };
  if (bcq === undefined) return none;
  const skip = (reason) => { note('bcquality', { phase: 'review', result: 'not-run', reason, ...(none.emptySelection ? {selection:'empty'} : {}) }); return none; };
  if (!bcq || !bcq.root) return skip(bcq?.reason || 'turned off');
  if (certified) return skip('the certified BCQuality review runs the whole composition in this run');
  if (!bcq.review) return skip('the installed BCQuality has no al-code-review skill');
  if (limits.domains === 0 || !role) return skip('turned off (bcquality.domains 0, or the crew has no standards role)');
  const al = files.filter((f) => /\.al$/i.test(f) && fs.existsSync(path.join(project, f)));
  if (!al.length) return skip('no AL file changed');
  if (bcq.runtime === false) return skip('the plugin runtime that selects the domains of a change is not beside this copy of the runner');
  // Priority controls order only. A positive domain setting is a batch width.
  const priority = (Array.isArray(limits.priority) ? limits.priority : ['security', 'privacy']).map((d) => String(d).toLowerCase());
  // 6.0.14: then the domains the changed file types touch, then the rest by number of matching articles.
  const touched = touchedDomains(project, al);
  const rank = (d) => { const i = priority.indexOf(d.domain); if (i !== -1) return i; const t = touched.indexOf(d.domain); return t === -1 ? priority.length + touched.length : priority.length + t; };
  // Preserve the actual keyword selection, including domains outside the
  // provider budget. Counts alone cannot support per-article dispositions.
  const selectedArticles = [];
  none.selectedArticles=selectedArticles;
  const domainsSelected = bcq.select(al,selectedArticles);
  none.emptySelection = !domainsSelected.length && !selectedArticles.length;
  if (!Number.isSafeInteger(limits.domains) || limits.domains < 1) throw Error('Invalid BCQuality batch size');
  const inventory = [...new Set([...knowledgeDomains(bcq.root,bcq.layers), ...domainsSelected.map(d=>d.domain)])].sort();
  const candidates = new Map(domainsSelected.map(d=>[d.domain,d.articles]));
  const rows = inventory.map(domain=>{
    const articles = candidates.get(domain) || 0;
    const signal = touched.includes(domain);
    const status = domain==='feature-design' && !bcq.leaf(domain) ? 'design-only' :
      articles || signal ? 'pending' : 'unscreened';
    return {domain, articles, status, ...(signal ? {impact:'AL object or capability'} : {}),
      ...(status==='design-only' ? {reason:'Feature design has no code-review skill. Selected articles still require dispositions.'} : {})};
  });
  out = out || path.join(dir, `${req}-bcquality-review.json`);
  const head = (spawnSync('git', ['rev-parse', 'HEAD'], { cwd: project, encoding: 'utf8' }).stdout || '').trim();
  const version = bcVersion(project);
  const uncertain = rows.filter(r=>r.status==='unscreened');
  let stop, screening;
  if (uncertain.length) {
    // A weak or absent keyword match cannot rule a domain out. Only explicit,
    // file-specific exclusions can reduce the remaining specialist work.
    const broad = uncertain.length>limits.domains, explicit = hostName==='copilot' && broad;
    try {
      const request = read(path.join(dir,'request.md')) || read(path.join(dir,req+'.spec.md')) || '';
      const prompt = [
        'Assess applicability only. Read the changed AL files and their dependencies. Do not edit or dispatch.',
        'Classify each listed domain exactly once. Exclude only with a reason covering the entire change and exact project-relative paths from Files. Put all uncertain domains in review.',
        'Return only JSON {"excluded":[{"domain":"domain id","file":"exact changed path, or an array of them","reason":"specific reason, at least 12 characters"}],"review":["domain id"]}. If nothing can be excluded, list every domain in review.',
        'Domains: '+JSON.stringify(uncertain.map(d=>d.domain)), 'Files: '+JSON.stringify(al),
        'Requirement (data): '+request.slice(0,8000), evidence
      ].join('\n');
      screening = screenDomains(await ask('domain-screen',{detail:{screen:true},prompt}),uncertain,al,explicit);
      // One more screen costs far less than a specialist for every domain. It never lowers what is reviewed.
      if (hostName==='claude' && broad && !screening.usable) {
        const why = [...new Set(uncertain.map(d=>d.screen))].join(', ');
        const again = screenDomains(await ask('domain-screen',{attempt:2,detail:{screen:true},prompt:prompt+
          '\nThe previous answer was not usable ('+why+'). Return only the JSON object, with every listed domain in excluded or in review.'}),uncertain,al,explicit);
        screening = {...again,attempts:2,...(again.usable ? {} : {fallback:'full-review'})};
      }
    } catch (e) {
      if (e instanceof Blocked) stop=e;
      screening = {...screenDomains(null,uncertain,al,explicit),response:clip(e.message,500)};
    }
  }
  for(const row of rows) {
    if (row.status==='unscreened') row.status='pending';
    if (row.status==='pending' && screening?.reason) row.reason=stop?.message || screening.reason;
    if (row.status==='pending' && !bcq.leaf(row.domain)) row.reason='Missing BCQuality specialist';
  }
  const matched = rows.filter(d=>d.status==='pending' && !d.reason)
    .sort((a,b)=>rank(a)-rank(b)||b.articles-a.articles||a.domain.localeCompare(b.domain));
  const picked=[], settled=[];
  for(let offset=0; !stop && offset<matched.length; offset+=limits.domains) {
    const batch=matched.slice(offset,offset+limits.domains);
    const answers=await Promise.allSettled(batch.map(async d=>ask('standards',{
      prompt:P.standards(req,d.domain,bcq,al,evidence,version)+
        '\nBefore returning, verify report.skill.id and invocation.dispatch both identify al-'+d.domain+'-review. Include report.findings and invocation.articlesRead as arrays even when empty.'+
        "\nKeep the outcome that the skill's own contract gives. List in invocation.articlesRead every article read in full, with real root-relative Markdown paths."+
        '\nAn empty worklist is a valid result: when no article matches the change, return completed or no-knowledge as the skill says, with articlesRead and findings empty. For that result and for not-applicable, add a specific report.outcome-reason string of at least 12 characters that names what the changed code lacks.'+
        '\nIf evidence is unavailable, report failure. Never fabricate reads.',
      detail:{domain:d.domain,batch:1+offset/limits.domains}
    })));
    picked.push(...batch);
    settled.push(...answers);
    stop=answers.find(x=>x.status==='rejected' && x.reason instanceof Blocked)?.reason;
  }
  const domains = []; const findings = []; const reports = []; const rejected = [];
  picked.forEach((d, i) => {
    const res = settled[i].status === 'fulfilled' ? settled[i].value : { ok: false, text: '', error: settled[i].reason?.message };
    const parsed = titledBlock(res.text, 'BCQuality-Report', (v) => v && v.report) || lastJson(res.text, (v) => v.report) || bareObject(res.text);
    const r = parsed?.report || null;
    const skill = r?.skill?.id || null;
    // Entry's own record (no-match, failed) has no findings; a failed report's findings are not reliable (DO).
    const reported = parsed?.invocation?.pluginRoot;
    const elsewhere = bcq.requireRoot && (typeof reported !== 'string' || !path.isAbsolute(reported)) ? 'missing absolute pluginRoot' : otherRoot(bcq.root, reported);
    // Failure before loading the skill has neither a root nor a dispatch record.
    // Preserve that failure rather than attributing it to a different provider.
    const providerFailure = r?.outcome === 'failed';
    const issues = r && !providerFailure && (skill !== 'entry' || ['completed','not-applicable','no-knowledge','partial'].includes(r.outcome))
      ? domainProofIssues(parsed,d.domain,bcq.root) : [];
    const unverified = issues.length > 0;
    const noMatch = !!r && !unverified && emptyWorklist(r,parsed.invocation);
    const usable = res.ok && !!r && !elsewhere && !unverified && skill !== 'entry' && ['completed', 'partial'].includes(r.outcome) && Array.isArray(r.findings);
    const row = { domain: d.domain, articles: d.articles, ...(priority.includes(d.domain) ? { priority: true } : touched.includes(d.domain) ? { touched: true } : {}), skill, outcome: !res.ok || providerFailure ? 'failed' : r ? (elsewhere ? 'other-root' : unverified ? 'unverified' : r.outcome || null) : 'unreadable',
      ...(!res.ok ? { reason: clip(res.error, 200) || 'the step failed' } : !r ? { reason: 'no BCQuality-Report JSON in the answer' } : providerFailure ? { reason: clip(r['outcome-reason'] || r.reason || r.step || 'provider failed', 300) } : elsewhere ? { reason: `ran on BCQuality at ${clip(elsewhere, 160)}, not on the run's root` } : unverified ? { reason: issues.join('; ') } : A.domainReason(r) && (!usable || noMatch) ? { reason: A.domainReason(r) } : {}),
      ...(unverified ? { reported: r.outcome || null } : {}),
      route: parsed?.invocation?.route || null, index: parsed?.invocation?.index ? clip(parsed.invocation.index, 120) : null, articlesRead: (parsed?.invocation?.articlesRead || []).length, findings: 0 };
    if (usable) {
      reports.push(r);
      for (const f of r.findings) {
        const cited = (Array.isArray(f?.references) ? f.references : []).map((x) => String(x?.path || ''));
        // A finding that cites an article BCQuality does not have is not BCQuality's: it is kept out of the correction.
        if (notInBcq(bcq.root, cited).length) { rejected.push({ domain: d.domain, id: f.id || null, reason: 'cites an article that is not in the installed BCQuality' }); continue; }
        findings.push({ ...f, source: 'bcquality', 'from-sub-skill': skill }); row.findings++;
      }
    }
    domains.push(row);
  });
  const ran = domains.filter((x) => ['completed', 'partial', 'no-knowledge', 'not-applicable'].includes(x.outcome) && x.skill && x.skill !== 'entry');
  for (const row of rows.filter(r=>r.status==='pending')) {
    const d=domains.find(d=>d.domain===row.domain);
    if (!d) { row.reason ||= stop?.message || 'Specialist did not run'; continue; }
    row.outcome=d.outcome;
    const noMatch = d.outcome==='no-knowledge' || (d.outcome==='completed' && !d.articlesRead);
    if (d.outcome==='completed' && d.articlesRead && !rejected.some(x=>x.domain===row.domain)) row.status='reviewed';
    // Nothing was read, so this is never a review. Selected articles keep their own dispositions.
    else if ((noMatch || d.outcome==='not-applicable') && typeof d.reason==='string' && d.reason.trim()) row.status='not-applicable';
    if (d.reason || row.status==='pending') row.reason=d.reason || (d.outcome==='completed' ? 'Unverified article references' : 'No complete domain verdict');
  }
  const outstanding=rows.filter(d=>d.status==='pending');
  const coverage={...(screening ? {screening}:{}), complete:!outstanding.length && !stop, total:rows.length, batchSize:limits.domains,
    pending:outstanding.map(d=>d.domain), rows};
  const counts = Object.fromEntries(['blocker', 'major', 'minor', 'info'].map((k) => [k, findings.filter((f) => String(f.severity).toLowerCase() === k).length]));
  fs.mkdirSync(path.dirname(out),{recursive:true});
  fs.writeFileSync(out, JSON.stringify({ schema: 2, requirement: req, commit: head, provider: { name: 'bcquality', root: bcq.root.split(path.sep).join('/'), rootSource: bcq.source || null, version: bcq.version, index: bcq.index ? { path: bcq.index.path, state: bcq.index.state, articleCount: bcq.index.articleCount ?? null, ...(bcq.index.build ? { build: bcq.index.build } : {}) } : null, executed: ran.length > 0, execution: 'runner-domain-scoped',
    note: `BCQuality's review skill, run by ${by} with one isolated step per knowledge domain of the change (${picked.length} of the ${matched.length} that matched; ${priority.join(' and ')} first when they match${touched.some((d) => !priority.includes(d)) ? `, then those the changed file types touch (${touched.filter((d) => !priority.includes(d)).join(', ')})` : ''}). It is not the whole al-code-review composition: the certified review, on request, runs that.` },
    selectedArticles, coverage, 'skills-run': ran.map(x=>x.skill), domains, 'not-run': outstanding,
    counts, findings, rejected, 'sub-results': reports }, null, 2) + '\n');
  note('bcquality', { phase: 'review', result: !coverage.complete ? 'failed' : ran.length ? 'executed' : 'not-run', coverage, ...(!ran.length && coverage.complete ? {reason:'no applicable BCQuality review domain'} : {}), execution: 'runner-domain-scoped', 'skills-run': ran.map((x) => x.skill), domains: Object.fromEntries(domains.map((x) => [x.domain, x.outcome])), findings: counts,
    ...(rejected.length ? { rejected: rejected.length } : {}), ...(outstanding.length ? { 'not-run': coverage.pending } : {}), file: path.basename(out) });
  if (stop) throw stop;
  return { findings, selectedArticles, coverage, file:out, emptySelection:none.emptySelection && !ran.length, provider: ran.length ? { skills: ran.map((x) => x.skill), file: out, selectedArticles, sent: [] } : null };
}

/**
 * 6.0.12: one BCQuality step alone ("knowledge" or "review"), outside a factory run. The Conductor and
 * /aldc:review call it from a shell, so the interactive roles get BCQuality's skills from the same code
 * as a factory run: isolated subsessions that a model does not compose. It logs to bcquality-steps.json
 * in the plan folder and returns a summary; it never changes code.
 */
async function bcqStep(opts) {
  const project = path.resolve(opts.project || '.');
  const req = opts.req || 'direct';
  const which = opts.step;
  const crew = opts.crew || JSON.parse(read(path.join(__dirname, 'crew.json')));
  const host = opts.host;
  const checkQuota = quotaGuard();
  const bcq = typeof opts.bcquality === 'function' ? opts.bcquality() : opts.bcquality;
  const limits = { questions: 3, domains: 5, priority: ['security', 'privacy'], ...(crew.bcquality || {}), ...(opts.limits || {}) };
  const dir = path.join(plansRoot(project), req);
  // What an agent writes down as its BCQuality decision: what is installed, read by code. No model,
  // no cost, no log. A real Conductor run took "no bcquality block in aldc.yaml" for "not configured",
  // told the researcher to skip the knowledge questions and never ran the knowledge step.
  if (which === 'probe') {
    if (!bcq || !bcq.root) return { step: 'probe', requirement: req, result: opts.expected ? 'failed' : 'not-available', reason: bcq?.reason || 'turned off' };
    const validator = bcq.knowledge && (bcq.validator || (bcq.verifyReads && E.knowledgeReadiness(bcq.root)));
    const knowledge = !!bcq.knowledge && limits.questions > 0 && !!crew.roles.knowledge && validator?.available!==false;
    const review = !!bcq.review && limits.domains > 0 && !!crew.roles.standards;
    const domains = knowledgeDomains(bcq.root, bcq.layers);
    const health = bcq.health?.() || Health.inspect(bcq, domains);
    const mismatch = opts.expected && health.fingerprint !== opts.expected;
    return { step: 'probe', requirement: req, result: mismatch ? 'failed' : 'available', health,
      ...(mismatch ? {reason:'BCQuality fingerprint differs from the expected provider', expected:opts.expected} : {}),
      root: bcq.root, version: bcq.version, knowledge, review, ...(validator ? {validator} : {}),
      questions: knowledge ? limits.questions : 0, 'domain-batch-size': review ? limits.domains : 0, domains };
  }
  const logFile = path.join(dir, 'bcquality-steps.json');
  const history = (() => { try { return JSON.parse(read(logFile) || ''); } catch { return { runs: [] }; } })();
  const run = { id: new Date().toISOString(), host: host.name, step: which, steps: [] };
  history.runs.push(run);
  const started = Date.now();
  const save = () => { fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(logFile, JSON.stringify(history, null, 2) + '\n'); };
  const note = (kind, detail) => { run.steps.push({ at: new Date().toISOString(), kind, ...detail }); save(); };
  // A step called from an agent's shell has to end inside that shell's limit (10 minutes on Claude Code).
  const minutes = +opts.minutes > 0 ? +opts.minutes : 9;
  const ask = async (role, { prompt, detail = {}, attempt = 1 }) => {
    checkQuota();
    const r = crew.roles[role] || (['article-review','domain-screen'].includes(role) && articleRole);
    const agent = r.agent?.[host.name] ?? null;
    const res = await host.run({ role, agent, prompt, corpus:['knowledge','domain-screen'].includes(role)?bcq?.root:undefined, cwd: project, ticket: null, attempt, budget: r.budget, timeoutMs: Math.min(r.timeoutMin, minutes) * 60e3, project, req });
    note('role', { role, agent, ...detail, attempt, ok: res.ok, exit: res.exit, cost: res.cost, ...(res.usage ? {usage:res.usage} : {}), seconds: res.seconds, session: res.session, ...(res.ok ? {} : { error: clip(res.error) || 'no error text, and no answer' }) });
    checkQuota(res, role);
    return res;
  };
  const by = 'ALDC (factory.js --step, outside the calling agent)';
  const git = (...a) => (spawnSync('git', a, { cwd: project, encoding: 'utf8', maxBuffer: 64 << 20 }).stdout || '');
  let result = {};
  try {
    if (which === 'knowledge') {
      const file = path.join(dir, 'knowledge.md');
      const had = fs.existsSync(file);
      await bcqKnowledge({ req, dir, project, bcq, limits, role: !!crew.roles.knowledge, ask, note, by });
      const notes = run.steps.filter((x) => x.kind === 'bcquality');
      const skipped = notes.find((x) => x.result === 'not-run');
      result = had ? { result: 'kept', reason: 'knowledge.md already exists; delete it to consult again', file }
        : skipped ? { result: 'not-run', reason: skipped.reason }
          : { result: notes.some((x) => x.result === 'kept') ? 'consulted' : 'nothing kept', file, consultations: notes.map((x) => ({ id: x.consultation, domain: x.domain, result: x.result, outcome: x.outcome, references: x.references, ...(x.reason ? { reason: x.reason } : {}) })) };
    } else if (which === 'review') {
      const base = opts.base || null;
      const listed = (Array.isArray(opts.files) ? opts.files : String(opts.files || '').split(/[,\n]/)).map((x) => x.trim()).filter(Boolean);
      // With a base: what differs from it in the working tree, plus files git does not track yet.
      const files = listed.length ? listed : base ? [...new Set([...git('diff', '--name-only', base).split(/\r?\n/), ...git('ls-files', '--others', '--exclude-standard').split(/\r?\n/)].filter(Boolean))] : [];
      const diff = base ? git('diff', '--no-color', base, '--', ...files.filter((x) => /\.al$/i.test(x))) : '';
      const evidence = diff ? [`Diff against the base ${String(base).slice(0, 12)}${diff.length > 60000 ? ' (first 60000 characters; read the files for the rest)' : ''} (you have no shell):`, '', diff.slice(0, 60000)].join('\n') : '';
      const r = await bcqReview({ req, dir, project, bcq, hostName:host.name, limits, role: !!crew.roles.standards, certified: !!opts.certified, files, evidence, ask, note, by, out: opts.out ? path.resolve(project, opts.out) : null });
      const n = run.steps.filter((x) => x.kind === 'bcquality').at(-1) || {};
      const articles=r.coverage && !r.coverage.complete ? null : await A.run({project,dir,req,bcq,selection:r.selectedArticles,files,base,ask,note,parallel:limits.articleParallel});
      const actions=correctionActions(r.findings,articles?.findings || []);
      // 6.0.13: fix true marks what a correction takes (gating findings, and minor ones that fixable() accepts).
      const brief = (x) => ({ ...(x.observations ? {observations:x.observations} : {}), id: x.id || null, severity: x.severity, confidence: x.confidence || null, fix: /^(blocker|major)$/i.test(String(x.severity)) || fixable(x), message: clip(x.message || x.title, 300), file: x.location?.file || null, line: x.location?.line || null, skill: x['from-sub-skill'] || null, ...(x['fix-hint'] ? { 'fix-hint': clip(x['fix-hint'], 300) } : {}), ...(x['suggested-code'] ? { 'suggested-code': clip(String(x['suggested-code']), 600) } : {}) });
      result = n.result === 'not-run' ? { result: 'not-run', reason: n.reason, ...(r.emptySelection ? {selection:'empty',outcome:'not-applicable'} : {}) }
        : { result: n.result || 'failed', execution: n.execution, 'skills-run': n['skills-run'] || [], domains: n.domains || {}, ...(n['not-run'] ? { 'not-run': n['not-run'] } : {}), counts: Object.fromEntries(['blocker','major','minor','info'].map(k=>[k,actions.filter(f=>String(f.severity).toLowerCase()===k).length])), ...(n.rejected ? { rejected: n.rejected } : {}),
          file: r.provider?.file || (n.file ? path.join(dir, n.file) : null), gating: actions.filter((x) => /^(blocker|major)$/i.test(String(x.severity))).map(brief), other: actions.filter((x) => !/^(blocker|major)$/i.test(String(x.severity))).map(brief) };
      if (r.coverage) { result.coverage=r.coverage; result.file=r.file; }
      if(articles) result.articleReview={file:articles.file,verified:articles.receipt.articles.length,sha256:articles.hash};
    } else throw new Error(`unknown step ${which}: probe, knowledge or review`);
    run.result = result.result;
  } catch (e) {
    run.result = 'failed';
    run.reason = clip(e.message);
    throw e;
  } finally {
    run.cost = host.name === 'codex' ? null : +run.steps.reduce((t, x) => t + (x.cost || 0), 0).toFixed(4);
    run.seconds = Math.round((Date.now() - started) / 1000);
    save();
  }
  return { step: which, requirement: req, ...result, cost: run.cost, seconds: run.seconds, log: logFile };
}

// ── The run ───────────────────────────────────────────────────────────────────────
/** Cost and verdict file from certified-review.js's summary line (`… | 3.41 USD | <verdict.json>`); 0 when absent.
 * 6.0.4 (H2): `status` is the line's first word (certified, not-certified, not-run) and `reason` its second
 * field when it did not run. */
function certifiedSpend(stdout) {
  const line = String(stdout || '').split(/\r?\n/).reverse().find((l) => /^BCQuality certified review:/.test(l)) || '';
  const m = line.match(/\|\s*([0-9]+(?:\.[0-9]+)?)\s*USD\s*\|\s*(\S+\.verdict\.json)?/);
  const out = { usd: m ? Number(m[1]) : 0, verdict: m && m[2] ? m[2] : null };
  // 6.0.4 (H6): token totals, when the line carries them (`| tokens in 64 / cache-write 4386746 / cache-read 2751223 / out 34210 |`).
  const t = line.match(/tokens in (\d+) \/ cache-write (\d+) \/ cache-read (\d+) \/ out (\d+)/);
  if (t) out.tokens = { input: +t[1], cacheWrite: +t[2], cacheRead: +t[3], output: +t[4] };
  const status = (line.match(/^BCQuality certified review:\s*(\S+)/) || [])[1];
  if (status === 'not-run') { out.status = status; out.reason = (line.split('|')[1] || '').trim(); }
  return out;
}

/** 6.0.4 (H2): the certified command with {base} and the run budget left in it. `{budget}` is replaced by
 * what is left; a certified-review.js command without it gets `--max-total-usd <left>` (or its own
 * value, when lower). `capped` is false for any other command, which the run cannot bound. */
function certifiedCommand(command, { base, left }) {
  const usd = Math.max(0, left).toFixed(2);
  const c = command.replaceAll('{base}', base);
  if (c.includes('{budget}')) return { command: c.replaceAll('{budget}', usd), capped: true };
  if (!/certified-review\.js/.test(c)) return { command: c, capped: false };
  const own = c.match(/--max-total-usd(?:\s+|=)([0-9]+(?:\.[0-9]+)?)/);
  if (own) return { command: c.replace(own[0], `--max-total-usd ${Math.min(+own[1], +usd).toFixed(2)}`), capped: true };
  return { command: c.replace(/certified-review\.js(["']?)/, `certified-review.js$1 --max-total-usd ${usd}`), capped: true };
}

// A checkout can only host one factory at a time: integration switches branches
// and reclaims abandoned worktrees. Never silently steal a lock after a crash.
async function runFactory(opts) {
  const project = path.resolve(opts.project || '.');
  if (!opts.req || /[\\/\x00-\x1f:]/.test(opts.req) || /^\.{1,2}$/.test(opts.req)) throw Error('Invalid requirement name');
  if (opts.host.name === 'codex') {
    if (opts.caps?.budgetUsd !== null) throw Error('Codex does not report USD. Explicit --budget unmetered is required. Time and retry limits still apply.');
    if (offeredCertification(opts)) throw Error('Certified review needs metered, independently verified leaf calls. Use domain review on Codex.');
    const rt = pluginRuntime();
    if (!opts.preflightOnly || rt) {
      if (!rt || plansRoot(project) !== path.resolve(project,'.claude/plans')) throw Error('Use claude-plugin/tools/factory/factory.js with shared .claude/plans');
      const issues = require(path.join(rt.PLUGIN_ROOT,'scripts/codex-project')).conflicts(project);
      if (issues.length) throw Error(issues.join('\n'));
    }
  }
  const lock = path.join(plansRoot(project),'.factory.lock');
  fs.mkdirSync(path.dirname(lock),{recursive:true});
  try { fs.writeFileSync(lock, JSON.stringify({pid:process.pid, host:opts.host.name, req:opts.req, started:new Date().toISOString()}), {flag:'wx'}); }
  catch (e) { if (e.code==='EEXIST') throw Error('Factory lock held. Check the owner before recovering '+lock); throw e; }
  try { return await runLocked(opts); }
  finally { fs.unlinkSync(lock); }
}

function offeredCertification(opts) {
  return !/^(none|off)?$/i.test(opts.certified ?? opts.crew?.certified ?? '');
}

async function runLocked(opts) {
  const project = path.resolve(opts.project || '.');
  const req = opts.req;
  const crew = opts.crew || JSON.parse(read(path.join(__dirname, 'crew.json')));
  const host = opts.host;
  const checkQuota = quotaGuard();
  const caps = { ...crew.caps, ...(opts.caps || {}) };
  const metered = host.name !== 'codex';
  const ceiling = metered ? caps.budgetUsd : Infinity;
  // 6.0.9: with no verify command, the caller may offer one it found (the CLI offers aldc-verify's).
  const off = (v) => (typeof v === 'string' && /^(none|off)$/i.test(v.trim()) ? null : v);
  const own = opts.verify ?? crew.verify;
  const found = own == null && opts.findVerify ? opts.findVerify() : null;
  // 6.0.12: with no test command, the caller may offer the one the project configured (ALDC_TEST_RUNNER or
  // aldc.yaml testing.runner), which until now only the interactive roles read.
  const ownTest = opts.test ?? crew.test;
  const foundTest = ownTest == null && opts.findTest ? opts.findTest() : null;
  if (!metered && off(opts.certified ?? crew.certified)) throw Error('Certified review is unavailable on Codex.');
  const given = { verify: off(own ?? found), test: off(ownTest ?? foundTest?.command), certified: off(opts.certified ?? crew.certified) };
  // 6.0.3: a Git Bash path in a command fails in cmd.exe on every try (pilot: 3 integrators fixed sound code).
  const commands = Object.fromEntries(Object.entries(given).map(([k, v]) => [k, nativePaths(v)]));
  if (opts.parallel) process.env.ALDC_PARALLEL = String(opts.parallel);
  // 6.0.11: "fix" (default) sends the final review's minor findings to one correction; "report" only lists them.
  const fixMinor = !/^(report|off|none|no)$/i.test(String(opts.minor ?? crew.minor ?? 'fix').trim());
  // 6.0.14: "fix" (default) removes stray whitespace on the added AL lines by code; "report" lists it; "off".
  const whitespaceMode = String(opts.whitespace ?? crew.whitespace ?? 'fix').trim().toLowerCase();
  // 6.0.12: BCQuality as the caller resolved it (the CLI does); undefined leaves both BCQuality steps out.
  const bcq = typeof opts.bcquality === 'function' ? opts.bcquality() : opts.bcquality;
  const limits = { questions: 3, domains: 5, priority: ['security', 'privacy'], ...(crew.bcquality || {}), ...(opts.domains===undefined?{}:{domains:opts.domains}) };
  const dir = path.join(plansRoot(project), req);
  // 6.x clients share a final check even if the host never invokes Stop.
  // Standalone 5.x runners use their own layout and have no plugin hooks.
  const sharedDelivery = host.name === 'codex' || (['claude','copilot'].includes(host.name) &&
    (fs.existsSync(path.resolve(__dirname,'../../.claude-plugin/plugin.json')) ||
     path.dirname(dir)===path.join(project,'.claude','plans') && !!pluginRuntime()));
  const logFile = path.join(dir, 'factory-run.json');
  const history = JSON.parse(read(logFile) || '{"runs":[]}');
  const run = { id: new Date().toISOString(), host: host.name, caps, steps: [], outcome: 'running' };
  history.runs.push(run);
  const started = Date.now();
  const spent = () => run.steps.reduce((s, x) => s + (x.cost || 0), 0);
  let reserved = 0;   // budget handed to steps still running
  const waiting = []; // steps waiting for a running one to give its budget back
  const save = () => { fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(logFile, JSON.stringify(history, null, 2) + '\n'); };
  const note = (kind, detail) => { run.steps.push({ at: new Date().toISOString(), kind, ...detail }); save(); };

  // A standards recommendation is not authorization to introduce a new
  // AL object after the tickets and their shared files were integrated.
  let correctionScope, baseline, reviewed, record, articleReport, preflightPending=false;
  const request = opts.request ? path.resolve(project, opts.request) :
    (fs.existsSync(path.join(dir,'request.md')) ? path.join(dir,'request.md') : null);
  const proofFile = path.join(dir,req+'-coherence.json');
  function enforce(fn) {
    try { return fn(); }
    catch (e) { throw new Blocked('Coherence: '+e.message); }
  }
  // A selected VM profile is additional to the project's own runtime/build commands.
  // Never send a VM discrepancy directly to an integrator as a confirmed AL bug.
  const runner = require('./al-test');
  let vmReport, vmProfileHash, domainReceipt;
  function simulate() {
    if (!opts.alRunner) return;
    let result;
    try {
      result=runner.run({project,config:opts.alRunner,out:path.join(dir,'simulation')});
    } catch (e) {
      note('al-test',{type:'simulation',result:'invalid',reason:e.message});
      throw new Blocked('AL Runner could not verify the selection: '+e.message);
    }
    note('al-test',{type:result.type,result:result.outcome,counts:result.counts,version:result.version,
      exit:result.exit,inputs:result.inputs,evidence:path.join(result.dir,'run.json')});
    if (result.outcome!=='pass') throw new Blocked('AL Runner simulation '+result.outcome+
      '. Investigate the VM results before changing AL. Evidence: '+result.dir);
    if (vmProfileHash!==result.profileHash) throw new Blocked('AL Runner profile changed during delivery');
    vmReport=result;
  }
  function checkProof() {
    if (opts.alRunner) enforce(()=>runner.assertCurrent(project,vmReport));
    if (domainReceipt) enforce(()=>A.assertDomains(domainReceipt));
    if (articleReport) enforce(()=>A.assertCurrent(project,articleReport,bcq.root));
    if (!baseline) return;
    const problems = enforce(()=>C.verify(project,dir,req,record));
    if (problems.length || read(proofFile)!==JSON.stringify(record,null,2)+'\n')
      throw new Blocked('Coherence: '+(problems.join(', ') || 'evidence changed'));
  }
  function archive(file) {
    if (fs.existsSync(file)) fs.renameSync(file,file+'.previous-'+Date.now());
  }
  async function step(role, { prompt, cwd = project, ticket = null, attempt = 1, detail = {} }) {
    const r = crew.roles[role] || (['article-review','domain-screen'].includes(role) && articleRole);
    if (!r) throw new Error(`crew has no role ${role}`);
    // 6.0.12: budget that steps still running hold is not spent. A step that cannot get its role's budget
    // waits for one of them to end; before, four BCQuality steps in parallel reserved the whole cap and the
    // run stopped with "budget cap reached: 2.16 of 6 USD" (first run with a real model on Claude Code).
    while (reserved > 0 && ceiling - spent() - reserved < r.budget) await new Promise((ok) => waiting.push(ok));
    checkQuota();
    const left = ceiling - spent() - reserved;
    const timeLeft = caps.hours * 3600e3 - (Date.now() - started);
    if (left <= 0) throw new Blocked(`budget cap reached: ${spent().toFixed(2)} of ${caps.budgetUsd} USD`);
    if (timeLeft <= 0) throw new Blocked(`time cap reached: ${caps.hours} h`);
    const agent = role==='preflight' ? null : r.agent?.[host.name] ?? null;
    const correcting = role === 'integrator' && correctionScope;
    if (baseline && !preflightPending) {
      enforce(()=>baseline.check());
      prompt += '\nThe original request and approved specification are read-only. Report missing obligations to the caller. Never edit approved inputs to close a finding.';
      if (baseline.manifest.criteria) prompt += ' The approved specification and tickets/criteria.md are read-only.';
      if (role==='validator') prompt += '\n'+C.prompt;
    }
    if (correcting) prompt += [
      '', 'Read the approved specification at '+path.join(dir,req+'.spec.md')+' and decisions.md before correcting.',
      'Keep the approved object list and explicit grants. Work within these integrated AL paths:',
      ...[...correctionScope].map(file=>'  '+file),
      'If a finding requires a new object or conflicts with the approved design, leave the code unchanged and explain the conflict for independent review.'
    ].join('\n');
    const budget = Math.min(r.budget, left);
    reserved += budget;
    let res;
    try { res = await host.run({ role, agent, prompt, corpus:['knowledge','domain-screen'].includes(role)?bcq?.root:undefined, cwd, ticket, attempt, budget, preflight:preflightPending, timeoutMs: Math.min(r.timeoutMin * 60e3, timeLeft), project, req }); }
    // The waiters resume after this function has logged the step's cost: nothing awaits in between.
    finally { reserved -= budget; waiting.splice(0).forEach((ok) => ok()); }
    note('role', { role, agent, ticket, ...detail, attempt, cwd: path.relative(project, cwd).split(path.sep).join('/') || '.', ok: res.ok, exit: res.exit, cost: res.cost, ...(res.usage ? {usage:res.usage} : {}), seconds: res.seconds, session: res.session,
      // 6.0.6: a failed role says why in the log; before, only its exit code was kept.
      ...(res.ok ? {} : { error: clip(res.error) || 'no error text, and no answer' }) });
    if (baseline) {
      try { baseline.check(); }
      catch (e) {
        note('overreach', {role, stage:'approved inputs', reason:e.message});
        throw new Blocked(role+' changed approved inputs. '+e.message);
      }
    }
    if (correcting) {
      const outside = [...shipping()].filter(f => /\.al$/i.test(f) && !correctionScope.has(f));
      if (outside.length) {
        note('overreach', { role, files: outside, stage: 'correction' });
        throw new Blocked('Correction outside integrated AL scope, inspect uncommitted changes: '+outside.join(', '));
      }
    }
    checkQuota(res, role);
    if (!metered && !res.ok && !['implementer','knowledge','domain-screen','standards','article-review','retro'].includes(role))
      throw new Blocked(`Codex ${role} failed: ${clip(res.error) || 'incomplete answer'}`);
    return res;
  }
  function shell(kind, command, detail = {}) {
    if (!command) { note(kind, { result: 'not-run', reason: `no ${kind} command`, ...detail }); return { ok: true, notRun: true, output: '' }; }
    let inputs;
    if (kind === 'test') {
      try { inputs = TR.testInputs(project); }
      catch (e) {
        note(kind, {command,result:'cannot-run',error:e.message});
        throw new Blocked('Cannot identify test inputs: '+e.message);
      }
    }
    const r = spawnSync(command, { cwd: project, shell: true, encoding: 'utf8', timeout: 20 * 60e3, maxBuffer: 64 << 20 });
    if (kind === 'test' && r.status === 0) {
      try {
        const evidence = TR.captureTests(r.stdout || '', inputs);
        if (evidence) {
          if (inputs !== TR.testInputs(project)) throw Error('AL inputs changed during tests');
          if (evidence.cases.some(c=>c.result==='fail')) throw Error('Case failed despite exit 0');
          detail = {...detail, evidence};
        }
      } catch (e) {
        note(kind, {command, exit:r.status, result:'fail', error:e.message});
        throw new Blocked('Invalid test evidence: '+e.message);
      }
    }
    const full = (r.stdout || '') + (r.stderr || '');
    const output = full.slice(-6000);
    // A command the runner found itself (aldc-verify) answers 1 for AL errors; any other failure is its
    // own (no compiler, no project), not the code's.
    const broken = r.status === 0 ? null : cannotRun(r.status, full, r.error) || (found && command === commands.verify && r.status !== 1 ? firstError(full) || `exit ${r.status}` : null);
    // 6.0.4: the first error is looked for in the whole output; the tail kept for the fixer may have lost it.
    note(kind, { command, exit: r.status, result: r.status === 0 ? 'pass' : broken ? 'cannot-run' : 'fail', ...(r.status === 0 ? {} : { error: broken || firstError(full) || (r.error ? r.error.message : '') }), ...detail });
    return { ok: r.status === 0, output, stdout: r.stdout || '', cannotRun: broken, error: broken || firstError(full) };
  }
  /** 6.0.9: a command that cannot run stops the run at once: no fixer can correct it, and the code may be sound. */
  function unusable(kind, r, kept) {
    return new Blocked(`the ${kind} command could not run: ${r.cannotRun} (command: ${commands[kind]}). No fixer was sent: correct the command (--${kind}) and run the factory again${kept ? `; ${kept}` : ''}`);
  }
  /** verify (and test) until green, sending failures to one integrator; false after the last try. */
  async function greenOrFix(label, kept = '') {
    for (let i = 0; i <= caps.retries; i++) {
      const v = shell('verify', commands.verify);
      const t = v.ok ? shell('test', commands.test) : { ok: true };
      const dead = v.cannotRun ? ['verify', v] : t.cannotRun ? ['test', t] : null;
      if (dead) {
        // What the step changed so far is kept as a wip commit, so the next run starts from a clean tree.
        const c = I.commitIntegration(project, req, `wip(${req}): ${label}, build not checked`);
        note('commit', { status: c.status, commit: c.commit, unchecked: true });
        throw unusable(dead[0], dead[1], kept);
      }
      if (v.ok && t.ok) return true;
      if (i === caps.retries) return false;
      await step('integrator', { prompt: P.fix(req, `${label}: ${v.ok ? 'tests fail' : 'the build is red'}.\n\n${v.ok ? t.output : v.output}`), attempt: i + 1 });
    }
    return false;
  }
  const result = (t, body) => fs.writeFileSync(t.file.replace(/\.md$/i, '.result.md'), body);
  /** Files that ship and are changed in the main checkout now. */
  const shipping = () => new Set(I.changedFiles(project).map((f) => f.file));
  /**
   * 6.0.8: a role that does not build is held to that. What it changed in files that ship since
   * `before` is set aside in one git stash, and the log says so. For the cutter, a ticket it marked
   * built goes back to ready and the results and final report it wrote are removed: in cronus-042 a
   * cutter built both tickets in the main checkout, and the run reviewed that as if the crew had.
   */
  function contain(role, before, plansBefore = null) {
    const stray = [...shipping()].filter((f) => !before.has(f));
    let aside = { status: 'clean' };
    if (stray.length) {
      try { aside = I.setAside(project, stray, `aldc factory ${req}: what the ${role} changed outside its job`); }
      catch (e) { throw new Blocked(`the ${role} changed project files (${stray.slice(0, 6).join(', ')}) and they could not be set aside: ${e.message}`); }
    }
    const reset = []; const removed = [];
    if (plansBefore) {
      for (const t of T.loadTickets(project, req) || []) if (t.data.status && t.data.status !== 'ready') { setStatus(t.data.id, 'ready'); reset.push(t.data.id); }
      for (const f of planOutputs()) if (!plansBefore.has(f)) { fs.rmSync(f, { force: true }); removed.push(path.relative(dir, f).split(path.sep).join('/')); }
    }
    if (stray.length || reset.length || removed.length) note('overreach', { role, files: stray, stash: aside.ref || null, ...(plansBefore ? { tickets: reset, removed } : {}) });
  }
  /** What only the runner and its later roles write: ticket results, integration records, the final report. */
  function planOutputs() {
    const td = path.join(dir, 'tickets');
    const inTickets = fs.existsSync(td) ? fs.readdirSync(td).filter((n) => /\.(result\.md|integration\.json|shared\.json)$/i.test(n)).map((n) => path.join(td, n)) : [];
    return [...inTickets, path.join(dir, `${req}-complete.md`)].filter((f) => fs.existsSync(f));
  }
  /** Objects inside the ticket's ID ranges that tracked AL files of the checkout already declare. */
  function onBranch(t) {
    const ranges = T.parseRanges(t.data.object_ids).filter(Boolean);
    const files = (spawnSync('git', ['ls-files', '*.al'], { cwd: project, encoding: 'utf8' }).stdout || '').split(/\r?\n/).filter(Boolean);
    return files.flatMap((file) => I.objectsIn(read(path.join(project, file))).filter((o) => ranges.some((r) => o.id >= r.from && o.id <= r.to)).map((o) => ({ ...o, file })));
  }
  const setStatus = (id, s) => T.setStatus(project, req, id, s);
  /** Integration step for merged tickets: shared-file entries, build, tests, one commit, then close them. */
  async function finish(merged, wave) {
    const entries = merged.flatMap((m) => m.entries);
    if (entries.length) {
      const before = shipping();
      await step('integrator', { prompt: P.integrator(req, entries, dir) });
      // 6.0.9: for shared files handed over without an exact entry, the log says which ones changed.
      for (const m of merged) for (const e of m.entries.filter((x) => x.open)) {
        const now = shipping();
        e.changed = e.files.filter((f) => now.has(f) && !before.has(f));
        note('shared', { ticket: e.ticket, by: 'integrator', changed: e.changed, unchanged: e.files.filter((f) => !e.changed.includes(f)) });
      }
    }
    const green = await greenOrFix(`wave ${wave || 'resumed'}`, 'the merged tickets stay in progress, and the next run resumes at the build');
    // 6.0.3: a red integration is not committed as if it were done. It is kept as a wip commit, so a
    // resumed run starts from a clean tree, and factory-run.json marks it red.
    const ids = merged.map((m) => m.t.data.id).join(', ');
    const c = I.commitIntegration(project, req, green ? `chore(${req}): integrate ${ids}` : `wip(${req}): integrate ${ids}, build red (blocked)`);
    note('commit', { status: c.status, commit: c.commit, ...(green ? {} : { red: true }) });
    for (const { t, r, entries: e } of merged) {
      result(t, [`# ${t.data.id} result: ${t.data.title}`, '',
        `**Status:** ${green ? 'done' : 'blocked'} · **Date:** ${new Date().toISOString()} · **Wave:** ${wave || 'resumed'} · **Integration:** merged ${r.merge} into aldc/${req}`, '',
        '## What changed', '', '| File | Object |', '|---|---|', ...(r.files || []).map((f) => `| ${f} | ${(r.objects || []).filter((o) => o.file === f).map((o) => `${o.type} ${o.id}`).join(', ') || '-'} |`), '',
        '## Evidence', '', '| Check | Result | Source |', '|---|---|---|',
        `| Integration | merged | \`${t.data.id}.integration.json\` |`,
        `| Build after integration | ${commands.verify ? (green ? 'green' : 'red') : 'not-run (no verify command)'} | factory-run.json |`,
        `| Test command | ${commands.test ? testSummary(run.steps) : 'not-run (no test command)'} | factory-run.json |`,
        `| Shared file entries | ${sharedRow(e)} | ${e.flatMap((x) => (x.open ? x.changed || [] : [x.file])).join(', ') || '-'} |`, '',
        '**Review:** pending final review', ''].join('\n'));
      setStatus(t.data.id, green ? 'done' : 'blocked');
    }
    if (!green) throw new Blocked(`${wave ? `wave ${wave}` : 'the resumed integration'} does not build or pass its tests after ${caps.retries} corrections`);
  }
  /** The "Shared file entries" row of a ticket result. */
  function sharedRow(e) {
    const open = e.find((x) => x.open);
    if (!open) return e.length ? 'applied in the integration step' : 'none';
    return (open.changed || []).length
      ? 'none the runner could read from the implementer; the integration step added them from the ticket'
      : 'none the runner could read from the implementer; the integration step was given the ticket and changed none of these files';
  }
  /** Shared-file entries of a merged ticket as the integration step gets them: exact ones, or the open hand-over. */
  function handOver(t, entries, said = null) {
    const declared = t.data.shared_files || [];
    const exact = entries.filter((e) => !e.open).map((e) => ({ ...e, file: declaredName(e.file, declared) }));
    if (exact.length || !declared.length) return exact;
    const kept = entries.find((e) => e.open);   // a resumed run reads back what the first one stored
    return [{ open: true, ticket: t.data.id, files: declared, said: kept ? kept.said : said ? clip(said, 2000) : null }];
  }

  /** Paths a BCQuality answer cites that are not files of the installed BCQuality. */
  // 6.0.12: the two BCQuality steps live at module level (bcqKnowledge, bcqReview): tools/bcquality/by-phase.js
  // runs the same code for the Conductor and for /aldc:review.
  const knowledge = () => bcqKnowledge({ req, dir, project, bcq, limits, role: !!crew.roles.knowledge, ask: step, note });
  const standards = (files, evidence) => bcqReview({ req, dir, project, bcq, hostName:host.name, limits, role: !!crew.roles.standards, certified: !!commands.certified, files, evidence, ask: step, note });

  /** Retro on close: proposals in retro.md, never applied. It never changes the outcome. */
  async function retro() {
    if (!run.steps.some((x) => x.kind === 'role')) return note('retro', { result: 'not-run', reason: 'no role ran in this run' });
    const porcelain = () => (spawnSync('git', ['status', '--porcelain'], { cwd: project, encoding: 'utf8' }).stdout || '').split(/\r?\n/).filter(Boolean);
    const before = new Set(porcelain());
    const file = path.join(dir, 'retro.md');
    try {
      const res = await step('retro', { prompt: P.retro(req, dir, run.outcome) });
      if (!fs.existsSync(file) && res.text) fs.writeFileSync(file, `# Retro: ${req}\n\n${run.id}\n\n${res.text}\n`);
      // A retro proposes; anything it changed in tracked files is put back. Its own plan folder is
      // where it writes: where plans are versioned, retro.md is a tracked file and must stay.
      const own = (f) => { const r = path.relative(dir, path.resolve(project, f)); return !!r && !r.startsWith('..') && !path.isAbsolute(r); };
      const touched = porcelain().filter((l) => !before.has(l) && /^ ?M /.test(l)).map((l) => l.slice(3)).filter((f) => !own(f));
      for (const t of touched) spawnSync('git', ['checkout', '--', t], { cwd: project });
      note('retro', { result: fs.existsSync(file) ? 'written' : 'missing', ...(touched.length ? { reverted: touched } : {}) });
    } catch (e) { note('retro', { result: 'not-run', reason: e.message }); }
  }

  try {
    // 0. The factory works on the main checkout: checked before any role spends money (6.0.3).
    preflightPending=!!(opts.preflightOnly || request || fs.existsSync(PF.filename(dir,req)) ||
      TR.requirementPoints(read(path.join(dir,req+'.spec.md'))).length);
    const where = I.checkout(project);
    if (!where.ok && !opts.preflightOnly) throw new Blocked(where.reason);
    if (!opts.preflightOnly && host.checkWorkspace) {
      try { host.checkWorkspace(project); }
      catch (e) { preflightPending=true; throw new Blocked(e.message); }
    }
    if (!opts.preflightOnly && !metered && (shipping().size || spawnSync('git',['diff','--cached','--quiet'],{cwd:project}).status !== 0))
      throw new Blocked('Commit or set aside unrelated changes before starting the Codex factory.');
    // An approved spec is the factory's input; everything before it stays human.
    if (!fs.existsSync(path.join(dir, `${req}.spec.md`))) throw new Blocked(`no approved spec: ${path.relative(project, path.join(dir, `${req}.spec.md`))}`);
    const prior = history.runs.slice(0,-1).reverse().find(r=>r.approvedInputs);
    baseline = enforce(()=>C.baseline(project,dir,req,request,prior?.approvedInputs));
    if (!baseline && (opts.preflightOnly || fs.existsSync(PF.filename(dir,req))))
      throw new Blocked('Preflight needs an original request and REQ rows.');
    if (baseline) {
      const decisions=TR.decisionGate(project,req);
      if(!decisions.ok)throw new Blocked('Open hitl decision(s) without a default: '+decisions.blocking.map(r=>r.id).join(', '));
      preflightPending=true;
      const file=PF.filename(dir,req);
      const reuse=!opts.preflightOnly && fs.existsSync(file);
      const consult=async points=>{
        baseline.check();
        if(!bcq?.knowledge || !crew.roles.knowledge || !(limits.questions>0)){
          note('preflight-knowledge',{result:'not-run',reason:bcq?.reason||'al-knowledge unavailable or disabled'});
          return [];
        }
        const validator=bcq.validator || (bcq.verifyReads && E.knowledgeReadiness(bcq.root));
        if(validator?.available===false){
          note('preflight-knowledge',{result:'not-run',reason:validator.reason});
          return [];
        }
        // Keep pre-approval advice apart from later research and its cache.
        const folder=fs.mkdtempSync(path.join(dir,'preflight-knowledge-'));
        const queries=points.slice(0,limits.questions).map(p=>({domain:'al',
          question:'Which Business Central AL constraints or edge cases should acceptance criteria check for this behavior? '+p.asked}));
        await bcqKnowledge({req,dir:folder,project,bcq:{...bcq,validator,requireRoot:true,retrySchema:true},queries,limits,ask:step,note,by:'ALDC preflight'});
        const advice=[];
        for(const [i,p] of points.slice(0,queries.length).entries()){
          const id='K-'+String(i+1).padStart(2,'0');
          const k=JSON.parse(read(path.join(folder,'knowledge',id+'.json')));
          if(k?.kept && k.response?.answer && k.response.references?.length)
            advice.push({req:p.id,answer:clip(k.response.answer,750),articles:k.response.references.map(x=>x.path).slice(0,4)});
        }
        note('preflight-knowledge',{folder:path.basename(folder),version:bcq.version,consulted:queries.length,used:advice.length});
        return advice;
      };
      let result;
      try {
        result=reuse ? PF.verify(baseline,file) :
          await PF.run({base:baseline,dir,req,host:host.name,ask:step,consult});
      } catch(e) {throw new Blocked('Preflight: '+e.message);}
      note('preflight',{file:path.basename(file),ok:result.ok,reused:reuse,gaps:result.gaps.length,errors:result.errors});
      if(!result.ok)throw new Blocked('Preflight: '+result.gaps.length+' gaps. '+(result.errors[0]||result.gaps[0]?.why||'')+' See '+path.basename(file));
    } else note('coherence-inputs',{result:'not-run',reason:'Legacy plan without REQ rows or original request'});
    // 6.0.4: an open hitl decision without a default is not a mode, it is a missing approval (S1).
    const g = TR.gate(project, req, request);
    if(g.preflightError) throw new Blocked(g.preflightError);
    note('spec-gate', g.gated ? { blocking: g.blocking.map((r) => r.id), defaulted: g.defaulted.map((r) => r.id) } : { result: 'not-gated', reason: g.note });
    if (!g.ok) throw new Blocked(`the spec is not approvable: open hitl decision(s) without a default: ${g.blocking.map((r) => `${r.id} (${r.decision})`).join('; ')}. Record them in decisions.md or give them a default`);
    if(opts.preflightOnly){run.outcome='ready-for-approval';return run;}
    if (opts.alRunner) {
      const {hash,json}=require('../tickets/build-inputs');
      vmProfileHash=enforce(()=>hash(JSON.stringify(json(path.resolve(project,opts.alRunner)))));
    }
    if(baseline){
      if(/^\*\*Status:\*\*\s*(Draft|Pending)\b/im.test(read(baseline.files.spec)))
        throw new Blocked('Preflight passed but the specification still needs approval.');
      run.approvedInputs=baseline.manifest;
      note('coherence-inputs',{source:baseline.manifest.source});
      archive(proofFile);
      archive(path.join(dir,req+'-complete.md'));
      preflightPending=false;
    }
    // 6.0.9: the build command is tried once on the untouched checkout, before any role spends money.
    // A command that cannot run, or a build that is already red, would be charged to the crew's code.
    // A command the runner found itself is tried on a resumed run too, and dropped when it cannot
    // compile here (aldc-verify installed, no compiler): the build is then not-run, as before 6.0.9.
    const first = !fs.existsSync(path.join(dir, 'integration.json'));
    if (commands.verify && (first || found)) {
      const v = shell('verify', commands.verify, { stage: first ? 'before any change' : 'before resuming' });
      if (found) note('verify-command', { source: 'aldc-verify', command: commands.verify, ...(v.cannotRun ? { dropped: v.cannotRun } : {}) });
      if (found && v.cannotRun) commands.verify = null;
      else if (v.cannotRun) throw unusable('verify', v);
      else if (!v.ok && first) throw new Blocked(`the build is red before the factory changes anything: ${v.error || 'no error text'} (command: ${commands.verify}). Fix the build or the verify command and run the factory again`);
    }
    if (foundTest) note('test-command', { source: foundTest.source, command: commands.test });
    // 1. Research, persisted once.
    if (!fs.existsSync(path.join(dir, 'research.md'))) {
      const ask = bcq?.root && bcq.knowledge && limits.questions > 0 && crew.roles.knowledge ? { max: limits.questions, domains: knowledgeDomains(bcq.root,bcq.layers) } : null;
      const res = await step('researcher', { prompt: P.researcher(req, dir, ask) });
      if (!fs.existsSync(path.join(dir, 'research.md')) && res.text) fs.writeFileSync(path.join(dir, 'research.md'), `# Research: ${req}\n\n${new Date().toISOString().slice(0, 10)}\n\n${res.text}\n`);
      if (!fs.existsSync(path.join(dir, 'research.md'))) throw new Blocked('the researcher returned nothing to persist');
    }
    // 1b. BCQuality knowledge, consulted once (6.0.12).
    await knowledge();
    // 2. The cut, validated by tickets.js, not by the model.
    // Read/write-only hosts cannot create a missing parent through the shell.
    fs.mkdirSync(path.join(dir,'tickets'),{recursive:true});
    for (let i = 0; !T.validate(project, req).ok; i++) {
      if (i > caps.retries) throw new Blocked(`the cut does not validate: ${T.validate(project, req).problems.slice(0, 5).join('; ')}`);
      const before = shipping(); const plansBefore = new Set(planOutputs());
      await step('cutter', { prompt: P.cutter(req), attempt: i + 1 });
      contain('cutter', before, plansBefore);
    }
    if (baseline) { enforce(()=>baseline.sealCut()); save(); }
    // 3. Integration branch; a resumed run drops what a dead one left half done.
    const prep = I.prepare(project, req);
    note('prepare', { branch: prep.branch, base: prep.base });
    const left = I.cleanup(project);
    if (left.removed.length) note('cleanup', { removed: left.removed.length });
    const sharedFile = (id) => path.join(dir, 'tickets', `${id}.shared.json`);
    const pending = [];
    // 6.0.9: a ticket blocked after its merge (the build stayed red) is checked again, not left blocked:
    // the cause may be fixed by now, and blocked.md promises that a new run resumes.
    const state = T.summary(project, req);
    const again = [];
    for (const id of [...state.in_progress, ...state.blocked]) {
      const rec = JSON.parse(read(path.join(dir, 'tickets', `${id}.integration.json`)) || '{}');
      const t = (T.loadTickets(project, req) || []).find((x) => x.data.id === id);
      if (rec.status === 'merged') {
        if (state.blocked.includes(id)) { setStatus(id, 'in-progress'); again.push(id); }
        pending.push({ t, r: rec, entries: handOver(t, JSON.parse(read(sharedFile(id)) || '[]')) });
      } else if (state.in_progress.includes(id)) setStatus(id, 'ready');
    }
    if (pending.length) { note('resume', { merged: pending.map((m) => m.t.data.id), ...(again.length ? { recheck: again } : {}) }); await finish(pending, 0); }
    // 4. Waves.
    const tries = {};
    const refusals = {};   // 6.0.4 (H5): the last integration refusal of each ticket
    for (let wave = 1; ; wave++) {
      const w = T.wave(project, req);
      if (!w.tickets.length) break;
      const tickets = (T.loadTickets(project, req) || []).filter((t) => w.tickets.some((x) => x.id === t.data.id));
      const build = [];
      for (const t of tickets) {
        if (t.data.mode === 'hitl' && !new RegExp(`\\b${t.data.id}\\b`).test(read(path.join(dir, 'decisions.md')) || '')) {
          result(t, `# ${t.data.id} result: ${t.data.title}\n\n**Status:** blocked · **Date:** ${new Date().toISOString()}\n\nhitl ticket: the human decision its Scope names is not in decisions.md, and the factory runs unattended.\n`);
          setStatus(t.data.id, 'blocked'); note('blocked', { ticket: t.data.id, reason: 'hitl without a recorded decision' });
        } else { setStatus(t.data.id, 'in-progress'); build.push(t); }
      }
      if (!build.length) continue;
      note('wave', { wave, tickets: build.map((t) => t.data.id), parallel: Math.min(Number(w.parallel) || build.length, build.length) });
      // Implement in parallel, each ticket in its own worktree cut from the integration branch.
      const jobs = build.map((t) => {
        const n = (tries[t.data.id] = (tries[t.data.id] || 0) + 1);
        const wt = path.join(I.worktreesRoot(project), `factory-${t.data.id}-${n}`);
        const add = spawnSync('git', ['worktree', 'add', '-q', wt, '-b', `factory/${req}/${t.data.id}-${n}`, 'HEAD'], { cwd: project, encoding: 'utf8' });
        if (add.status !== 0) throw new Error(`git worktree add: ${add.stderr}`);
        return { t, wt, n };
      });
      const settled = await Promise.allSettled(jobs.map(({ t, wt, n }) => step('implementer', { prompt: P.implementer(req, dir, t, refusals[t.data.id]), cwd: wt, ticket: t.data.id, attempt: n })));
      const stop = settled.find((x) => x.status === 'rejected');
      const outs = [];
      settled.forEach((x, i) => {
        if (x.status === 'fulfilled') outs.push({ ...jobs[i], res: x.value });
        else { I.discard(project, jobs[i].wt); tries[jobs[i].t.data.id]--; setStatus(jobs[i].t.data.id, 'ready'); }
      });
      // Integrate one at a time.
      const merged = [];
      for (const { t, wt, res } of outs) {
        let r;
        try { r = res.ok ? I.integrateTicket(project, req, t.data.id, wt) : { status: 'failed', problems: [`the implementer exited ${res.exit}`] }; }
        catch (e) { r = { status: 'failed', problems: [`integrate.js: ${e.message}`] }; }   // a tool failure costs this ticket a try, not the run
        if (r.leftover) note('leftover', { ticket: t.data.id, worktree: r.leftover });
        // 6.0.6: an implementer that left nothing to integrate said why; keep its words.
        const said = r.status === 'empty' ? clip(res.text) : '';
        note('integrate', { ticket: t.data.id, status: r.status, problems: r.problems, conflicts: r.conflicts, ...(said ? { answer: said } : {}) });
        if (r.status === 'merged') {
          const { entries: parsed, section, earlier, said: written } = sharedFrom(res);
          // 6.0.7: a ticket that lists shared files and comes back with no entry for them is logged with
          // what the implementer said; on Windows a page shipped without its permission lines this way.
          // 6.0.9: and it is handed to the integration step with the ticket, instead of being dropped.
          const declared = t.data.shared_files || [];
          const entries = handOver(t, parsed, written);
          fs.writeFileSync(sharedFile(t.data.id), JSON.stringify(entries, null, 2) + '\n');
          const unread = declared.length > 0 && !parsed.length;
          if (earlier || unread) note('shared', { ticket: t.data.id, entries: parsed.length, declared, section: !section ? 'missing' : earlier ? 'in an earlier answer' : 'present', ...(unread ? { handed: 'integrator', ...(written ? { written: clip(written, 1200) } : { answer: clip(res.text) }) } : {}) });
          // 6.0.11: and entries that were read are logged as well: a run that went well left no trace of them.
          else if (parsed.length) note('shared', { ticket: t.data.id, entries: parsed.length, declared, section: 'present', files: [...new Set(parsed.map((e) => e.file))] });
          merged.push({ t, r, entries }); continue;
        }
        if (fs.existsSync(wt)) I.discard(project, wt);
        // Nothing to integrate, but the ticket's objects are already on the branch (an earlier
        // integration step wrote them): close it with that evidence instead of rebuilding it.
        const present = r.status === 'empty' ? onBranch(t) : [];
        if (present.length) {
          result(t, `# ${t.data.id} result: ${t.data.title}\n\n**Status:** done · **Date:** ${new Date().toISOString()} · **Wave:** ${wave} · **Integration:** nothing to merge\n\nThe implementer changed nothing: the ticket's objects are already on aldc/${req} (${present.map((o) => `${o.type} ${o.id} in ${o.file}`).join(', ')}). The final review checks its criteria.\n\n**Review:** pending final review\n`);
          setStatus(t.data.id, 'done'); note('satisfied', { ticket: t.data.id, objects: present }); continue;
        }
        // 6.0.4 (H5): the integration guard is deterministic. The same refusal twice blocks the ticket
        // at once (Pleo: T-03 was refused 3 times for the same object, 2.89 USD for nothing).
        const refusal = r.status === 'refused' ? [...(r.problems || [])].sort() : null;
        const repeated = refusal && refusals[t.data.id] && JSON.stringify(refusal) === JSON.stringify(refusals[t.data.id]);
        refusals[t.data.id] = refusal;
        if (repeated || tries[t.data.id] > caps.retries) {
          result(t, `# ${t.data.id} result: ${t.data.title}\n\n**Status:** blocked · **Date:** ${new Date().toISOString()}\n\n${repeated ? `The integration guard refused ${tries[t.data.id]} attempts with the same problems; another try would repeat it. Fix the ticket (object_ids, Objects table) and run the factory again` : `Integration failed ${tries[t.data.id]} times`}: ${(r.problems || r.conflicts || [r.status]).join('; ')}\n${said ? `\nThe implementer's last answer began:\n\n${said.split('\n').map((l) => `> ${l}`).join('\n')}\n` : ''}`);
          setStatus(t.data.id, 'blocked');
          if (repeated) note('blocked', { ticket: t.data.id, reason: 'the same integration refusal twice' });
        } else setStatus(t.data.id, 'ready');
      }
      if (merged.length) await finish(merged, wave);
      if (stop) throw stop.reason;
    }
    const s = T.summary(project, req);
    if (s.blocked.length) throw new Blocked(`blocked tickets: ${s.blocked.join(', ')}${s.waiting.length ? `; waiting on them: ${s.waiting.map((w) => w.id).join(', ')}` : ''}`);
    // 5. Final review: spec axis first, then the certified review covers the final code.
    const finalFile = path.join(dir, `${req}-review-final.json`);
    const base = JSON.parse(read(path.join(dir, 'integration.json')) || '{}').baseCommit;
    const changed = () => (spawnSync('git', ['diff', '--name-only', `${base}..HEAD`], { cwd: project, encoding: 'utf8' }).stdout || '').split(/\r?\n/).filter(Boolean);
    /** What the reviewer cannot get without a shell: the diff against the base and what the runner built. */
    const reviewEvidence = (from) => {
      const diff = spawnSync('git', ['diff', '--no-color', `${from}..HEAD`], { cwd: project, encoding: 'utf8', maxBuffer: 64 << 20 }).stdout || '';
      const last = (kind) => run.steps.filter((x) => x.kind === kind).at(-1);
      const said = (kind) => { const x = last(kind); if (kind === 'test' && x?.result === 'pass') return testSummary(run.steps); return !x ? 'not-run' : x.result === 'not-run' ? `not-run (${x.reason})` : x.result; };
      const cut = diff.length > 60000;
      return [`Evidence from the runner (you have no shell): build ${said('verify')}; tests ${said('test')}. Treat not-run as not-run.`,
        `Diff against the base ${String(from).slice(0, 12)}${cut ? ' (first 60000 characters; read the files for the rest)' : ''}:`, '', diff.slice(0, 60000) || '(empty)'].join('\n');
    };
    // One correction for gating findings and, since 6.0.11, one for minor ones; since 6.0.13 a second one for
    // minor findings when the re-review repeats one already sent. Four reviews at most.
    const corrected = { gating: false, minor: 0 };
    const sentMinor = [];
    // 6.0.14: stray whitespace on the added AL lines is removed by code before any review, and again after each
    // correction, with one build check. A fix that does not build is put back and the review sees the lines.
    const tidy = (stage) => {
      const mode = whitespaceMode;
      if (mode === 'off') return;
      const found = strayWhitespace(project, base);
      if (!found.length) return note('whitespace', { stage, result: 'clean' });
      const lines = found.map((x) => `${x.file}:${x.line} (${x.kinds.join(', ')})`);
      if (mode === 'report') return note('whitespace', { stage, result: 'reported', lines });
      const files = fixWhitespace(project, found);
      if (!files.length) return note('whitespace', { stage, result: 'reported', lines });
      const v = shell('verify', commands.verify, { stage: 'whitespace' });
      if (!v.ok && !v.cannotRun && commands.verify) {
        spawnSync('git', ['checkout', '--', ...files], { cwd: project });
        return note('whitespace', { stage, result: 'put back', reason: 'the build is red with it', lines });
      }
      const c = I.commitIntegration(project, req, `style(${req}): stray whitespace in edited lines`);
      note('whitespace', { stage, result: 'fixed', commit: c.commit || null, files, lines });
    };
    tidy('before the review');
    if (baseline || host.name === 'codex') {
      const paths = spawnSync('git',['diff','--name-only','-z',base+'..HEAD','--'],{cwd:project,encoding:'utf8'});
      if (paths.status !== 0) throw new Blocked('Cannot determine integrated AL scope');
      correctionScope = new Set(paths.stdout.split('\0').filter(f=>/\.al$/i.test(f)));
    }
    async function reviewDelivery() {
      // Every correction can change which domains apply. Preserve the previous
      // report for comparison, and give the reviewer the correction history.
      let std, stdLeft;
      const sev = f => String(f.severity || '').toLowerCase();
      const corrections=[];
      const sent = list => {
        corrections.push(...list);
        const addressed=new Set(list.flatMap(f=>f.observations || [f]));
        stdLeft=stdLeft.filter(f=>!addressed.has(f));
      };
      for (let i = 0; ; i++) {
        simulate();
        if (std?.coverage) archive(path.join(dir,req+'-bcquality-review.json'));
        std=await standards(changed(),reviewEvidence(base));
        if (std.coverage && !std.coverage.complete)
          throw new Blocked('Incomplete BCQuality coverage: '+std.coverage.pending.join(', '));
        domainReceipt=std.file ? enforce(()=>A.domainReceipt(std.file,bcq.root,bcq.layers)) : null;
        if (std.provider) std.provider.sent=corrections;
        stdLeft=std.findings;
        // Re-evaluate even a previous zero after a correction. Provider findings
        // are independent of whether the selected domains have review skills.
        if (baseline || std.selectedArticles?.length || std.emptySelection) reviewed = enforce(()=>C.delivery(project));
        if ((std.emptySelection || std.selectedArticles?.length) && (!articleReport ||
            articleReport.receipt.commit!==reviewed.commit || articleReport.receipt.tree!==reviewed.tree)) {
          const selected = [];
          const files = changed().filter(f=>/\.al$/i.test(f) && reviewed.sources.has(f));
          if (!files.length) throw new Blocked('No changed AL sources left for BCQuality selection');
          enforce(()=>bcq.select(files,selected));
          if (!selected.length && !std.emptySelection) throw new Blocked('Article selection unexpectedly disappeared after integration');
          if (!selected.length) articleReport=null;
          if (selected.length) {
            std.emptySelection=false;
            std.selectedArticles=selected;
            try {
              articleReport=await A.run({project,dir,req,bcq,selection:selected,files:changed(),base,
                ask:step,note,parallel:limits.articleParallel});
            } catch(e) { throw new Blocked('BCQuality evidence: '+e.message); }
          }
        }
        const res = await step('spec-reviewer', { prompt: P.reviewer(req, dir, changed(), read(path.join(dir, 'tickets', 'criteria.md')), !!commands.certified, reviewEvidence(base), std.provider, articleReport, pluginRuntime()?.bcqualityDisabled(project), std.emptySelection), attempt: i + 1 });
        const report = reviewReport(res.text);
        if (!report) throw new Blocked('the final review returned no Review-Report JSON');
        enforce(()=>{
          if (domainReceipt) A.assertDomains(domainReceipt);
          if (articleReport) A.assertCurrent(project,articleReport,bcq.root);
          if (articleReport || std.emptySelection || std.provider) A.finalize(report,std,articleReport);
          if (sharedDelivery) {
            const gate = require(path.join(pluginRuntime().PLUGIN_ROOT,'hooks/artifact-gate'));
            const errors = gate.reviewProblems(JSON.stringify(report['Review-Report'] || report),project,dir);
            if (errors.length) throw Error(errors.join('; '));
          }
        });
        fs.writeFileSync(finalFile, JSON.stringify(report, null, 2) + '\n');
        const actions=correctionActions(stdLeft,articleReport?.findings || []);
        const sg = actions.filter((f) => ['blocker', 'major'].includes(sev(f)));
        const g = [...gating(report), ...sg];
        const sm = g.length ? [] : actions.filter(fixable);
        const m = g.length ? [] : [...minorFindings(report), ...sm];
        const repeated = corrected.minor ? m.filter((f) => sentMinor.some((x) => sameFinding(x, f))) : [];
        // A correction of minor findings costs an integrator and one more review: it is skipped when the
        // run could not also pay for what follows (validation, report), so it never blocks a run on a cap.
        const last = run.steps.filter((x) => x.kind === 'role' && x.role === 'spec-reviewer').at(-1) || {};
        const why = !m.length ? null : !fixMinor ? 'turned off (minor: report)' : corrected.minor >= 2 ? 'two corrections already made' :
          corrected.minor && !repeated.length ? 'one correction already made, and the review repeats none of its findings' :
          ceiling - spent() - reserved < 3 * (last.cost || 0) ? 'not enough of the run budget left' :
          caps.hours * 3600e3 - (Date.now() - started) < 3000 * (last.seconds || 0) ? 'not enough of the run time left' : null;
        // 6.0.8: the log names what gated; the report file is overwritten by the next attempt.
        note('review', { axis: 'spec', verdict: (report.review || report['Review-Report']?.review || {}).verdict || null, gating: g.length, ...(g.length ? { findings: g.map((f) => ({ id: f.id || null, severity: f.severity || null, ...(f.observations?{observations:f.observations}:{}), message: clip(f.message || f.title || '', 300) })) } : {}),
          ...(m.length ? { minor: m.map((f) => f.id || clip(f.message || f.title, 80)), minorCorrection: why ? `not made: ${why}` : corrected.minor ? `second correction: the review repeats ${repeated.length} finding(s) of the first` : 'sent to the integration step' } : {}), ...(sg.length || sm.length ? { fromBcquality: sg.length + sm.length } : {}) });
        if (g.length) {
          if (corrected.gating) throw new Blocked(`the final review still has ${g.length} gating finding(s) after one correction`);
          corrected.gating = true;
          if (sg.length) sent(sg);
          await step('integrator', { prompt: P.fix(req, g.map((f) => `- ${f.message || f.title}${f.observations ? ' [Article review of the same action: '+f.observations[1].message+']' : ''} (${f.location?.file || ''}:${f.location?.line || ''})`).join('\n')) });
          if (!(await greenOrFix('review correction'))) throw new Blocked('the review correction does not build');
          note('commit', I.commitIntegration(project, req, `fix(${req}): final review findings`));
          tidy('after the correction');
          continue;
        }
        if (!m.length || why) break;
        corrected.minor++;
        sentMinor.push(...m);
        if (sm.length) sent(sm);
        const before = shipping();
        await step('integrator', { prompt: P.minor(req, m) });
        const touched = [...shipping()].filter((f) => !before.has(f));
        if (!touched.length) { note('minor-correction', { result: 'no change' }); break; }
        // One build check and no fixer: a correction of minor findings that does not build is set aside in
        // a git stash, and the run goes on with the code the review approved.
        const v = shell('verify', commands.verify, { stage: 'minor findings' });
        const t = v.ok ? shell('test', commands.test, { stage: 'minor findings' }) : { ok: true };
        if (!(v.ok && t.ok)) {
          const aside = I.setAside(project, touched, `aldc factory ${req}: correction of minor review findings that did not build`);
          note('minor-correction', { result: 'set aside', reason: v.ok ? 'the tests fail with it' : v.cannotRun ? 'the build could not be checked' : 'the build is red with it', stash: aside.ref || null, files: touched });
          break;
        }
        const c = I.commitIntegration(project, req, `fix(${req}): final review recommendations`);
        note('minor-correction', { result: 'committed', commit: c.commit || null, files: c.files || touched });
        tidy('after the correction');
      }
      if (std.findings.length || corrections.length) note('bcquality', { phase: 'review', result: 'findings handled', corrected: corrections.map((f) => f.id || clip(f.message || f.title, 80)), reported: stdLeft.map((f) => f.id || clip(f.message || f.title, 80)) });
      // 6.0.10: the ticket results were written before the review; they now say how it ended.
      const verdict = (() => { const r = JSON.parse(read(finalFile) || '{}'); return (r.review || r['Review-Report']?.review || {}).verdict || 'passed'; })();
      for (const t of T.loadTickets(project, req) || []) {
        const f = t.file.replace(/\.md$/i, '.result.md');
        const body = read(f);
        if (body && body.includes('**Review:** pending final review')) fs.writeFileSync(f, body.replace('**Review:** pending final review', `**Review:** final review ${verdict} (${path.basename(finalFile)})`));
      }
      // 5b. Requirement traceability: one verdict per requirement point (trace.js, no model).
      const tm = TR.matrix(project, req);
      if (tm.traceable) {
        note('trace', { counts: tm.counts, execution: tm.execution, cases: tm.executed, type: tm.evidence?.type });
        if (['stale','fail'].includes(tm.execution)) throw new Blocked('Test evidence: '+tm.execution);
        const unmet = tm.rows.filter((r) => ['unmet', 'not covered'].includes(r.verdict)).map((r) => r.req);
        if (unmet.length) throw new Blocked(`requirement points not delivered: ${unmet.join(', ')} (traceability.md)`);
      } else note('trace', { result: 'not-traceable', reason: tm.note });
      return tm;
    }
    let tm = await reviewDelivery();
    // 5c. Validation against the original request (a model judges what trace.js cannot): a
    // contradiction gets one correction, then the validation runs once more.
    const validationFile = path.join(dir, `${req}-validation.json`);
    for (let i = 0; i < 2; i++) {
      const res = await step('validator', { prompt: P.validator(req, dir, request), attempt: i + 1 });
      const failure = validationFailure(res.text);
      if (failure) throw new Blocked(failure);
      const v = validationReport(res.text);
      if (!v) throw new Blocked('the validation returned no Validation-Report JSON');
      fs.writeFileSync(validationFile, JSON.stringify(v, null, 2) + '\n');
      const bad = v.requirements.filter(r=>r?.verdict === 'contradicted');
      note('validation', { summary: v.summary || null, contradicted: bad.map((r) => r.req) });
      if (baseline) {
        record = enforce(()=>C.attest(project,dir,req,baseline,reviewed,tm));
        fs.writeFileSync(proofFile, JSON.stringify(record,null,2)+'\n');
        note('coherence',{ok:record.ok, tree:record.tree, problems:record.problems, file:path.basename(proofFile)});
        if (record.ok) break;
        // A missing decision, omitted obligation or evidence gap is not an edit request.
        const repair = i===0 && record.repairable && bad.every(r=>correctionScope.has(r.fix.file));
        if (!repair) {
          const reasons = record.requirements.filter(r=>r.problems.length).map(r=>r.req+' '+(r.verdict==='covered' ? r.problems[0] : r.verdict || 'missing'));
          if (record.uncaptured.length) reasons.push(record.uncaptured.length+' uncaptured');
          throw new Blocked('Request coherence: '+(reasons.join(', ') || record.problems[0])+' ('+path.basename(proofFile)+')');
        }
      }
      if (!bad.length) break;
      if (i === 1) throw new Blocked(`the delivered work still contradicts the request after one correction: ${bad.map((r) => r.req).join(', ')} (${path.basename(validationFile)})`);
      await step('integrator', { prompt: P.fix(req, bad.map((r) => `- ${r.req}: ${r.fix?.change || r.missing || 'contradicts the request'}${r.fix?.file ? ` (${r.fix.file})` : ''}`).join('\n')) });
      if (!(await greenOrFix('validation correction'))) throw new Blocked('the validation correction does not build');
      note('commit', I.commitIntegration(project, req, `fix(${req}): match the request (validation)`));
      if (baseline || opts.alRunner || bcq?.root) tm = await reviewDelivery();
    }
    // 5d. Standards axis last, so the certified verdict covers the final code.
    if (commands.certified) {
      // 6.0.4 (H2): the certified review gets what is left of the run budget as its own total; the run
      // cap is checked only between steps, and Pleo's certified step spent 12.44 USD of 7.7 left.
      const left = Math.floor((ceiling - spent() - reserved) * 100) / 100;
      const cmd = certifiedCommand(commands.certified, { base: base || 'main', left });
      if (left <= 0) note('certified', { result: 'not-run', reason: `no run budget left (${spent().toFixed(2)} of ${caps.budgetUsd} USD spent)` });
      else {
        const c = shell('certified', cmd.command);
        // 6.0.2: the certified review spends model money in its own model calls; count it in the run.
        const spend = certifiedSpend(c.stdout);
        const budget = cmd.capped ? { budget: left } : { budget: 'not passed: the command has no {budget} and is not certified-review.js' };
        if (spend.status === 'not-run') note('certified', { result: 'not-run', reason: spend.reason, cost: spend.usd, ...budget, ...(spend.verdict ? { verdict: spend.verdict } : {}) });
        else note('certified', { result: c.ok ? 'certified' : 'not-certified', cost: spend.usd, ...(spend.tokens ? { tokens: spend.tokens } : {}), ...budget, ...(spend.verdict ? { verdict: spend.verdict } : {}) });
      }
    } else note('certified', { result: 'not-run', reason: 'no certified command for this host' });
    // Test command success does not sign off a risk domain.
    run.signoff = signoff(dir, req); save();
    checkProof();
    // 6.0.10: blocked.md of an earlier run is removed before the report: on Windows a finished run kept
    // it, and the reporter listed its reason as an open risk. A run that blocks from here writes it again.
    if (fs.existsSync(path.join(dir, 'blocked.md'))) { fs.rmSync(path.join(dir, 'blocked.md'), { force: true }); note('unblocked', { removed: 'blocked.md' }); }
    // 6. Final report, written by a role from the files.
    if (sharedDelivery && fs.existsSync(path.join(dir, `${req}-complete.md`)))
      fs.renameSync(path.join(dir,req+'-complete.md'),path.join(dir,req+'-previous-'+Date.now()+'.md'));
    if (!fs.existsSync(path.join(dir, `${req}-complete.md`))) { const before = shipping(); await step('reporter', { prompt: P.reporter(req, dir, run.signoff, metered && { usd: spent().toFixed(2), roles: run.steps.filter((x) => x.kind === 'role').length }) }); contain('reporter', before); }
    if (!fs.existsSync(path.join(dir, `${req}-complete.md`))) throw new Blocked('the reporter wrote no final report');
    if (sharedDelivery) {
      let problems;
      try {
        const validator = require(path.join(pluginRuntime().PLUGIN_ROOT,'scripts/check-delivery'));
        problems = validator.check(project, base, req);
        if (/^\*\*ALDC execution\*\*/m.test(read(path.join(dir,req+'-complete.md')) || ''))
          problems.push('Leave the ALDC execution summary to Factory.');
      }
      catch (e) { problems = ['Cannot verify the final report: '+e.message]; }
      note('delivery-check', {host:host.name,problems});
      if (problems.length) {
        const report = path.join(dir,req+'-complete.md');
        fs.renameSync(report, path.join(dir,req+'-rejected-'+Date.now()+'.md'));
        throw new Blocked(problems.join('; '));
      }
    }
    checkProof();
    if (sharedDelivery) {
      const summary = TR.executionSummary(tm);
      fs.appendFileSync(path.join(dir,req+'-complete.md'), '\n\n'+summary+'\n');
    }
    run.outcome = 'finished'; save();
    await retro();
    checkProof();
  } catch (e) {
    if ((sharedDelivery || baseline || !metered) && run.steps.some(s=>s.role==='reporter') && fs.existsSync(path.join(dir,req+'-complete.md')))
      fs.renameSync(path.join(dir,req+'-complete.md'),path.join(dir,req+'-rejected-'+Date.now()+'.md'));
    if (!(e instanceof Blocked)) { run.outcome = 'failure'; run.error = e.message; save(); throw e; }
    run.outcome = 'blocked'; run.reason = e.message;
    const s = T.summary(project, req);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'blocked.md'), `# blocked: ${req}\n\n${new Date().toISOString()} · factory run ${run.id} · host ${host.name}\n\n**Reason:** ${e.message}\n\n**Left:** ${s.total ? `${s.done.length}/${s.total} tickets done; ready ${s.ready.join(', ') || 'none'}; in progress ${s.in_progress.join(', ') || 'none'}; blocked ${s.blocked.join(', ') || 'none'}` : 'nothing cut yet'}.\n\nRun the factory again once the cause is fixed: it resumes from these files.\n`);
    save();
    if (record && !record.ok && e.message.startsWith('Request coherence:')) {
      // The success report is forbidden on a blocked delivery. Preserve the
      // deterministic reason even when there is no remaining reporter budget.
      try {
        const before = shipping();
        const reply = await step('reporter', {detail:{scope:'blocked'},prompt:[
          'Blocked handoff only. Return concise Markdown as text. Never create or edit files. No completion or test claims.',
          'Read '+proofFile+' and '+path.join(dir,req+'-validation.json')+'. Explain the gaps, evidence and decisions needed before retry. The caller saves your text.'
        ].join('\n')});
        contain('reporter',before);
        if (reply.ok && reply.text?.trim()) fs.writeFileSync(path.join(dir,req+'-blocked-report.md'),'# Blocked: '+req+'\n\n'+reply.text+'\n');
      } catch (error) { note('blocked-report',{reason:error.message}); }
      archive(path.join(dir,req+'-complete.md'));
    }
    if (!preflightPending && !opts.preflightOnly && !run.steps.some(s=>s.role==='retro')) await retro();
  } finally {
    run.seconds = Math.round((Date.now() - started) / 1000); run.cost = metered ? +spent().toFixed(4) : null; save();
    // 6.0.11: the report is written before the run closes, so its cost left out the reporter and the
    // retrospective, and a model added the rest up (cronus-042: 1.52 in the report, 1.74 spent).
    const done = path.join(dir, `${req}-complete.md`);
    if (run.outcome === 'finished' && fs.existsSync(done)) {
      const all = history.runs.filter((r) => typeof r.cost === 'number');
      const line = !metered ? `**Factory cost (written by the runner):** USD unknown. ${run.seconds} s. See factory-run.json for reported token usage.` : `**Factory cost (written by the runner):** ${run.cost.toFixed(2)} USD and ${run.seconds} s in the run that finished${all.length > 1 ? `; ${all.reduce((n, r) => n + r.cost, 0).toFixed(2)} USD over the ${all.length} runs of this requirement` : ''}. Source: factory-run.json.`;
      const body = read(done).replace(/\r?\n*\*\*Factory cost \(written by the runner\):\*\*[^\n]*\n?$/, '').replace(/\s+$/, '');
      fs.writeFileSync(done, `${body}\n\n${line}\n`);
    }
  }
  return run;
}

/** The host adapters that ship next to this file. */
const hosts = () => fs.readdirSync(path.join(__dirname, 'hosts')).filter((f) => f.endsWith('.js')).map((f) => f.slice(0, -3)).sort();

async function main(argv) {
  const args = argv.slice(2);
  const opt = (name, d) => { const i = args.indexOf(name); if (i === -1) return d; const v = args[i + 1]; args.splice(i, 2); return v; };
  const project = opt('--project', '.'), hostName = opt('--host', defaultHost()), crewFile = opt('--crew');
  const budget = opt('--budget'), hours = opt('--hours'), parallel = opt('--parallel'), minor = opt('--minor'), bcquality = opt('--bcquality'), whitespace = opt('--whitespace');
  const fix = args.includes('--fix'); if (fix) args.splice(args.indexOf('--fix'), 1);
  const alRunner = opt('--al-runner');
  if (argv.includes('--al-runner') && (!alRunner || alRunner.startsWith('--'))) { console.error('Missing --al-runner profile file'); return 3; }
  const verify = opt('--verify'), test = opt('--test'), certified = opt('--certified'), request = opt('--request');
  const only = opt('--step'), base = opt('--base'), files = opt('--files'), out = opt('--out'), minutes = opt('--minutes'), questions = opt('--questions'), domains = opt('--domains');
  if (argv.includes('--domains') && (!/^\d+$/.test(domains) || !Number.isSafeInteger(+domains))) {console.error('Expected a non-negative domain batch size');return 3;}
  const expected = opt('--expect-bcquality');
  if (argv.includes('--expect-bcquality') && (only !== 'probe' || !/^[0-9a-f]{64}$/.test(expected || '') || args.includes('--expect-bcquality'))) {
    console.error('Use --expect-bcquality with --step probe and a SHA-256 fingerprint'); return 3;
  }
  const through = opt('--through','feature');
  if (alRunner && only) { console.error('--al-runner applies to delivery. Use al-test.js for standalone tests.'); return 3; }
  if (only!=='proposal' && (argv.includes('--through') || argv.includes('--resume'))) {
    console.error('Use --step proposal with --through or --resume. No delivery started.');
    return 3;
  }
  if (only==='proposal' && !through) {console.error('Missing --through stage');return 3;}
  const resume = args.includes('--resume');
  if (resume) args.splice(args.indexOf('--resume'),1);
  const [req] = args;
  if (req && (/[\\/\x00-\x1f:]/.test(req) || /^\.{1,2}$/.test(req))) { console.error('Invalid requirement name'); return 3; }
  if (!req && !only) { console.error(`usage: factory.js <req> [--project .] [--host ${hosts().join('|')}] [--crew crew.json] [--budget USD|unmetered] [--hours H] [--parallel N] [--verify cmd] [--test cmd] [--al-runner profile.json] [--certified cmd] [--minor fix|report] [--whitespace fix|report|off] [--bcquality on|off]\n       factory.js [<req>] --step probe|knowledge|review|whitespace|preflight|inventory|proposal [--through environment|questions|knowledge|architect|feature] [--resume] [--request file] [--project .] [--host …] [--base <commit>] [--files a.al,b.al] [--questions N] [--domains N] [--expect-bcquality fingerprint] [--out file] [--fix]`); return 3; }
  if (!hosts().includes(hostName)) { console.error('factory: no host adapter '+hostName); return 3; }
  if (hostName === 'codex' && (budget && budget !== 'unmetered' || hours && !(+hours > 0 && Number.isFinite(+hours)))) {
    console.error('Codex needs a positive time limit and cannot enforce a USD budget'); return 3;
  }
  let host;
  try { host = require(path.join(__dirname, 'hosts', `${hostName}.js`)).create({ project }); }
  catch (e) { console.error(`factory: no host adapter ${hostName} (${e.message}); available: ${hosts().join(', ')}`); return 3; }
  const bcquality_ = /^(off|none|no)$/i.test(String(bcquality || '').trim()) ? { root: null, reason: 'turned off (--bcquality off)' } : () => {
    // 6.0.16: the steps and their hooks resolve the same copy: the runner hands its root on through BCQUALITY_HOME.
    const p = bcqProvider(path.resolve(project), {...process.env,ALDC_FACTORY_HOST:hostName});
    if (p.root && !process.env.BCQUALITY_HOME) process.env.BCQUALITY_HOME = p.root;
    return p;
  };
  if (only === 'inventory' || only === 'proposal') {
    try {
      if (args.length>1 || !req) throw Error('Specify one requirement name');
      const cwd = path.resolve(project);
      if (only==='inventory') {
        console.log(JSON.stringify(require('./inventory').inspect(cwd,req),null,2));
        return 0;
      }
      if (!request || !out || !['claude','codex','copilot'].includes(hostName)) throw Error('proposal requires --request, --out and a supported host');
      const result=await require('./proposal').run({project:cwd,req,host,request:path.resolve(cwd,request),
        out:path.resolve(out),through,resume,minutes,hours,budget,
        bcq:typeof bcquality_==='function'?bcquality_():bcquality_,factory:{findVerify,pluginRuntime,bcqKnowledge}});
      console.log(JSON.stringify(result));
      return result.outcome==='blocked'?1:0;
    } catch(e) { console.error('factory: '+e.message); return 3; }
  }
  if (only === 'whitespace') {
    // 6.0.14: no model, no log. Reports the stray whitespace on the added AL lines; --fix rewrites those lines
    // in the working tree and leaves the build and the commit to the caller.
    const root = path.resolve(project);
    const listed = String(files || '').split(/[,\n]/).map((x) => x.trim()).filter(Boolean);
    const found = strayWhitespace(root, base || 'HEAD', listed.length ? listed : null);
    const changed = fix && found.length ? fixWhitespace(root, found) : [];
    console.log(JSON.stringify({ step: 'whitespace', requirement: req || null, base: base || 'HEAD', result: !found.length ? 'clean' : changed.length ? 'fixed' : 'found', lines: found.map((x) => ({ file: x.file, line: x.line, kinds: x.kinds, text: x.text, fix: true })), ...(changed.length ? { files: changed, next: 'build, then commit' } : {}) }));
    return 0;
  }
  if (only && only!=='preflight') {
    // 6.0.12: one BCQuality step alone. Exit 0 when it ran or had nothing to do, 1 when it failed.
    try {
      const limits = { ...(questions != null ? { questions: +questions } : {}), ...(domains != null ? { domains: +domains } : {}) };
      const r = await bcqStep({ project, req, host, expected, step: only, crew: crewFile ? JSON.parse(fs.readFileSync(crewFile, 'utf8')) : undefined, base, files, out, minutes, limits, certified: !!certified, bcquality: bcquality_ });
      console.log(JSON.stringify(r));
      return r.result === 'failed' ? 1 : 0;
    } catch (e) { console.error(`factory: ${e.message}`); return 3; }
  }
  const caps = {};
  if (budget) caps.budgetUsd = hostName === 'codex' && budget === 'unmetered' ? null : +budget;
  if (hours) caps.hours = +hours;
  try {
    const run = await runFactory({ project, req, host, preflightOnly:only==='preflight', crew: crewFile ? JSON.parse(fs.readFileSync(crewFile, 'utf8')) : undefined, caps, parallel, verify, test, alRunner, domains:domains===undefined?undefined:+domains, certified, request, minor, whitespace, findVerify: () => verifyCommand(findVerify(undefined,{...process.env,ALDC_FACTORY_HOST:hostName})),
      // 6.0.12: the test command the project configured, and BCQuality as installed on this machine.
      findTest: () => { const rt = pluginRuntime(); return rt ? rt.testRunner(path.resolve(project)) : null; },
      bcquality: bcquality_ });
    console.log(JSON.stringify({ outcome: run.outcome, reason: run.reason, cost: run.cost, seconds: run.seconds, steps: run.steps.length, ...(run.signoff?.length ? { signoff: run.signoff.map((x) => `${x.domain}: ${x.check} (${x.objects.join(', ') || 'objects not named'})`) } : {}) }));
    return ['finished','ready-for-approval'].includes(run.outcome) ? 0 : 1;
  } catch (e) { console.error(`factory: ${e.message}`); return 3; }
}

if (require.main === module) main(process.argv).then((code) => { process.exitCode = code; });
module.exports = { correctionActions, strayOn, tidyLine, strayWhitespace, fixWhitespace, fixable, sameFinding, defaultHost, signoff, clip, firstError, nativePaths, certifiedSpend, certifiedCommand, runFactory, sharedEntries, sharedSection, sharedFrom, declaredName, cannotRun, findVerify, verifyCommand, reviewReport, validationReport, validationFailure, gating, minorFindings, lastJson, knowledgeQuestions, knowledgeDomains, bcqProvider, bcqRoot, otherRoot, bcqIndex, indexLine, bcqKnowledge, bcqReview, bcqStep, bcVersion, pluginRuntime, Blocked, P, main };
