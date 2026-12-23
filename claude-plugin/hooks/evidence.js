'use strict';
// aldc-claude 5.5.0: evidence the final report must agree with (phase 2, brake 1 on the ALDC side).
// aldc-verify compiles when a subagent or the session stops, but releases after 3 red attempts; nothing
// stopped a conductor from closing a plan on a red or stale build. These checks are deterministic and
// read-only: compile evidence from aldc-verify's state, test claims without a runner, and tables that no
// permission set covers (BCQuality did not catch the last one in any phase 0 variant).
const fs = require('fs');
const path = require('path');
const runtime = require('./aldc-runtime');
const permissions = require('./permission-analysis');

const SKIP_DIRS = new Set(['.git', '.alpackages', '.claude', '.github', '.vscode', 'node_modules', 'bin', 'obj', '.snapshots', '.output']);

/** AL source files under root, bounded. */
function alFiles(root, out = [], depth = 0, buildInputs = false) {
  if (depth > 8 || out.length > 5000) return out;
  let entries; try { entries = fs.readdirSync(root, { withFileTypes: true }); } catch { return out; }
  for (const e of entries) {
    const full = path.join(root, e.name);
    if (e.isDirectory()) {
      if (!SKIP_DIRS.has(e.name) || (buildInputs && ['.alpackages','.vscode'].includes(e.name)))
        alFiles(full, out, depth + 1,buildInputs);
    } else if (e.name.toLowerCase().endsWith('.al') || (buildInputs &&
      (/^(app\.json|settings\.json|aldc\.yaml)$|\.ruleset\.json$/i.test(e.name) ||
       (path.basename(root)==='.alpackages' && /\.app$/i.test(e.name))))) out.push(full);
  }
  return out;
}

const newestAl = (root, buildInputs=false) => alFiles(root,[],0,buildInputs).reduce((m, f) => { try { return Math.max(m, fs.statSync(f).mtimeMs); } catch { return m; } }, 0);

/**
 * Last compile result aldc-verify recorded (gate or /aldc-verify:al-verify), and whether code changed after it.
 * status: green | red | stale | not-run | missing (aldc-verify never ran here).
 */
function build(cwd) {
  const scoped = require('./build-evidence').aggregate(path.resolve(cwd));
  if (scoped) return scoped;
  const state = runtime.readState(path.join(cwd, '.claude', '.aldc-verify', 'state.json'));
  const last = (state.history || []).filter((h) => h && h.at && h.status).slice(-1)[0];
  if (!last) return { status: 'missing', reason: 'aldc-verify has no compile record in this project' };
  const at = Date.parse(last.at);
  const changed = newestAl(cwd,true);
  if (last.status === 'not-run' || last.status === 'no-projects') return { status: 'not-run', at: last.at, reason: last.reason || last.status };
  if (last.status !== 'green') return { status: 'red', at: last.at, reason: `last compile: ${last.status}` + (last.errorCodes ? ` (${last.errorCodes.join(', ')})` : '') };
  if (!Number.isFinite(at)) return { status:'stale', at:last.at, reason:'invalid timestamp on the last green compile' };
  const failure = require('./build-evidence').newerReportFailure(cwd,at);
  if (failure) return failure;
  if (changed > at + 1000) return { status: 'stale', at: last.at, reason: `AL changed at ${new Date(changed).toISOString()}, after the last green compile at ${last.at}` };
  return { status: 'green', at: last.at };
}

/** An app.json that is a test app: its name or folder says Test, or it depends on Microsoft test libraries. */
function isTestApp(dir, onError = () => {}) {
  let app;
  try { app = JSON.parse(fs.readFileSync(path.join(dir, 'app.json'), 'utf8').replace(/^\uFEFF/, '')); }
  catch { onError(); return false; }
  if (!app || typeof app !== 'object' || Array.isArray(app) ||
      (app.dependencies !== undefined && !Array.isArray(app.dependencies))) {
    onError();
    return false;
  }
  if (/\btests?\b/i.test(app.name || '') || /^tests?$/i.test(path.basename(dir))) return true;
  return (app.dependencies || []).some((d) => /^(Library Assert|Tests-TestLibraries|Any|Library Variable Storage|Test Runner)$/i.test(d?.name || ''));
}

const permissionAnalysis = (cwd, buildInfo = require('./build-evidence').aggregate(path.resolve(cwd))) =>
  permissions.analyze(cwd, SKIP_DIRS, isTestApp, buildInfo?.targets);
const permissionProblems = (cwd, buildInfo) => permissions.problems(permissionAnalysis(cwd,buildInfo));

// Keep the full diagnostics in JSON and limit only the human-readable messages.
function inspect(cwd, details = {}) {
  details.build = build(cwd);
  details.permissions = permissionAnalysis(cwd,details.build);
  return permissions.problems(details.permissions);
}

// Keep the original table-only API for callers that consume {name, file}.
function permissionGaps(cwd) {
  const gaps = new Map();
  for (const f of permissionAnalysis(cwd)) if (f.name && f.code !== 'ALDC-PERM-002')
    gaps.set([f.file,f.id].join(':'),{name:f.name,file:f.file});
  return [...gaps.values()];
}

// Check individual clauses. A build or Python result elsewhere on the line
// cannot establish (or mask) an AL execution claim.
function testClaims(text) {
  const subject = /\b(?:tests?|pruebas?)\b/i;
  const positive = /\b(?:pass(?:ed|es|ing)?|green|succeeded|successful|ok|superadas?|correctas?|aprobadas?|exitosas?|pasaron)\b|✅/i;
  const negative = /\b(?:not[- ]?run|not executed|compiled only|sin ejecutar|no (?:se )?ejecut\w*)\b/i;
  const external = /\b(?:python|sqlite|simulations?|simulaci[oó]n(?:es)?|external|externas?)\b/i;
  const claims = [];
  for (const line of String(text || '').split(/\r?\n/)) {
    // Bind a Markdown row's label to its result cell only. A neighbouring
    // external tool or a note in another column cannot cancel a positive claim.
    const cells = line.replace(/^\s*\|/,'').split('|').map(x=>x.trim());
    // The plan template names the Test project in its compilation label.
    // Inspect the result and all other cells independently for actual claims.
    const label = cells[0].replace(/[*_\x60]/g,'').trim();
    if (cells.length>1 && /^(?:compilation|compilación|build)\s*\(\s*App\s*,\s*Test\s*\)$/i.test(label))
      cells[0]='';
    // "AL tests executed" is also a label. A not-run explanation can itself
    // mention the test command. Keep contradictory positive results blocking.
    if (cells.length>1 && /^(?:AL tests executed|pruebas AL ejecutadas)$/i.test(label) &&
        /^(?:not[- ]?run|not executed|sin ejecutar)\b/i.test(cells[1].replace(/[*_\x60]/g,'').trim()) &&
        !positive.test(cells[1]) && !/\b[1-9]\d*\s*\/\s*[1-9]\d*\b/.test(cells[1])) cells[0]='';
    if (cells.length>1 && subject.test(cells[0]) && !positive.test(cells[0]) &&
        !negative.test(cells[0]) && !subject.test(cells[1]) && !external.test(cells[1]))
      cells.splice(0,2,cells[0]+' '+cells[1]);
    for (const cell of cells) for (const s of cell.split(/[,;]|[.!]\s+|\s+(?:and|but|y|pero)\s+/i)) {
      if (!subject.test(s) || (!/\bAL\b/i.test(s) && external.test(s))) continue;
      const success = positive.test(s) || /\b[1-9]\d*\s*\/\s*[1-9]\d*\b/.test(s);
      if (success && !/\b(?:not|no)\s+(?:passed|successful|ok|superadas?|aprobadas?)\b/i.test(s)) {
        claims.push(s.trim());
      } else if (!negative.test(s)) {
        // Drop just the negated phrase. A second execution claim in the
        // same clause still needs evidence, as does any positive count above.
        const rest = s.replace(/\bno\s+(?:(?:AL\s+)?tests?\s+(?:(?:was|were|(?:has|have)\s+been)\s+)?executed|executed\s+(?:AL\s+)?tests?)\b/gi,'');
        if (/\b(?:executed|ejecutadas?|ejecutaron)\b/i.test(rest) &&
            !/\b0\s+(?:AL\s+)?(?:tests?|pruebas?)\b|\b(?:executed|ejecutadas?)\s*[:=]?\s*0\b/i.test(rest))
          claims.push(s.trim());
      }
    }
  }
  return claims;
}

function executionProblems(cwd, planDir, report) {
  const claims = testClaims(report);
  const summaries = String(report || '').split(/\r?\n/).filter(s=>s.startsWith('**ALDC execution**'));
  if (!claims.length && !summaries.length) return [];
  let proof;
  const trace = require('../tools/tickets/trace');
  if (planDir) {
    try { proof = trace.matrix(cwd, path.basename(planDir), { write:false }); }
    catch { /* Missing or unreadable results cannot support a claim. */ }
  }
  if (summaries.length && (summaries.length!==1 || !proof || summaries[0]!==trace.executionSummary(proof)))
    return ['Tests: the recorded execution summary differs from current runner evidence.'];
  if (!claims.length) return [];
  const numbers = claims.flatMap(s=>{
    const counts = s.replace(/\b(?:BC\s*\d+(?:\.\d+)*|(?:T|REQ|AC)-\d+)\b/gi,'');
    return [...counts.matchAll(/\b(\d+)\b/g)].map(m=>Number(m[1]));
  });
  if (proof?.execution === 'pass' && !proof.problems.length && numbers.every(n=>n===proof.executed)) return [];
  const runner = runtime.testRunner(cwd) ? '' : 'no test runner is configured. ';
  return ['Tests: '+runner+'No matching AL execution evidence for '+claims.slice(0,5).map(s=>s.slice(0,120)).join(' / ')+'. Report only verified cases.'];
}

/** Newest certified-review verdict in the project's audits folder (tools/bcquality/certified-review.js). */
function certifiedVerdict(cwd) {
  const dir = path.resolve(cwd, runtime.yamlValue(runtime.read(path.join(cwd, 'aldc.yaml')), 'audits', 'root') || '.claude/audits');
  let names = []; try { names = fs.readdirSync(dir); } catch { return null; }
  const file = names.filter((n) => /^bcquality-certified-.*\.verdict\.json$/.test(n)).sort().pop();
  if (!file) return null;
  const full = path.join(dir, file);
  const data = runtime.readState(full);
  return { file: path.relative(cwd, full).split(path.sep).join('/'), verdict: data.verdict || 'unreadable', mtime: fs.statSync(full).mtimeMs };
}

/** 6.0.12: the review by domain of a requirement (`<req>-bcquality-review.json` in its plan folder), when the provider ran. */
function domainReview(planDir) {
  if (!planDir) return null;
  let names = []; try { names = fs.readdirSync(planDir); } catch { return null; }
  const file = names.filter((n) => /-bcquality-review\.json$/.test(n)).sort().pop();
  if (!file) return null;
  const data = runtime.readState(path.join(planDir, file));
  try { require('../tools/factory/articles').checkDomains(data); } catch { return null; }
  return data?.provider?.executed === true ? { file, skills: data['skills-run'] || [] } : null;
}

// The reporter can quote a previous gate rejection or give a zero count.
// Keep actual partial declarations, positive counts and ambiguous wording blocking.
function isFinalReport(text) {
  if (!text?.trim()) return false;
  const header = text.slice(0,2000)
    .replace(/(?<![\w.,+-])0[ \t]+partial\b/gi,'')
    .replace(/["'“‘\x60]Missing or partial report["'”’\x60]/gi,'');
  return !/\bpartial\b|\bnot\s+complete\b|\bincomplete\b/i.test(header);
}

/**
 * Problems that keep a final report from closing a plan; empty when the evidence agrees with it.
 * `requireReview` (pre-approved): BCQuality's review skill must have run for this requirement, by domain
 * (`planDir` holds its report; a correction made after it does not void it) or as a certified review of the
 * current code, or the report must say why the BCQuality review did not run.
 */
function finalReportProblems(cwd, reportText, { requireReview = false, planDir = null, details = {} } = {}) {
  const problems = [];
  if (planDir) {
    const req = path.basename(planDir);
    const spec = path.join(planDir,req+'.spec.md');
    const evidence = path.join(planDir,req+'-coherence.json');
    const selected = path.join(planDir,req+'-article-review.json');
    const provider = runtime.readState(path.join(planDir,req+'-bcquality-review.json'));
    try { require('../tools/factory/articles').checkDomains(provider); }
    catch (e) { problems.push('BCQuality: '+e.message); }
    if (fs.existsSync(selected) || provider?.selectedArticles?.length) {
      try {
        const report=JSON.parse(fs.readFileSync(path.join(planDir,req+'-review-final.json'),'utf8'));
        const articles=require('../tools/factory/articles');
        const root=runtime.bcqualityRoot();
        if (!root) throw Error('BCQuality installation unavailable for article verification');
        const receipt=articles.verify(cwd,selected,root);
        articles.checkBinding(cwd,planDir,req,(report['Review-Report']||report).review,receipt);
      } catch(e) { problems.push('Article evidence: '+e.message); }
    }
    if (fs.existsSync(evidence) || fs.existsSync(path.join(planDir,'request.md')) ||
        (fs.existsSync(spec) && /^\s*\|\s*REQ-\d+\s*\|/im.test(fs.readFileSync(spec,'utf8')))) {
      try {
        const proof = JSON.parse(fs.readFileSync(evidence,'utf8'));
        problems.push(...require('../tools/factory/coherence').verify(cwd,planDir,req,proof));
      } catch { problems.push('Missing or invalid request coherence evidence for '+req); }
    }
  }
  if (requireReview) {
    const v = certifiedVerdict(cwd);
    const stale = !v || v.mtime + 1000 < newestAl(cwd);
    const said = /bcquality[^\n]{0,80}(not[- ]?(run|certified|installed)|no certificad|sin certificar)/i.test(reportText);
    if (stale && !said && !domainReview(planDir))
      problems.push(v ? `BCQuality: the certified review (${v.file}) is older than the last AL change. Run it again (al-conductor Completion step 0) or say in the report why it was not run.`
        : 'BCQuality: no BCQuality review ran for this requirement. Run the review by domain (al-conductor Final review step 0: tools/factory/factory.js <req> --step review), or say in the report why the BCQuality review did not run.');
    else if (v && !stale && v.verdict !== 'certified' && !said && !reportText.includes(path.basename(v.file)))
      problems.push(`BCQuality: the review verdict is ${v.verdict} (${v.file}); the report must say "BCQuality review: not certified" and cite that file.`);
  }
  const permissionErrors = inspect(cwd,details);
  const b = details.build;
  if (b.targets && b.status !== 'green')
    problems.push('Build: '+b.reason+'. Capture fresh verification for every required target.');
  else if (b.status === 'red' || b.status === 'stale')
    problems.push(`Build: ${b.reason}. Run /aldc-verify:al-verify, fix every error, and update the report with the new result.`);
  else if ((b.status === 'not-run' || b.status === 'missing') && !/build[^\n]{0,80}not[- ]?run|not[- ]?run[^\n]{0,40}build/i.test(reportText))
    problems.push(`Build: there is no green compile evidence (${b.reason}). Either compile with /aldc-verify:al-verify or state "build: not-run" with the reason in the report's Verification table.`);
  problems.push(...executionProblems(cwd, planDir, reportText));
  problems.push(...permissionErrors);
  return problems;
}

module.exports = { build, inspect, permissionAnalysis, permissionProblems, permissionGaps, testClaims, certifiedVerdict, domainReview, isFinalReport, finalReportProblems, alFiles, isTestApp };
