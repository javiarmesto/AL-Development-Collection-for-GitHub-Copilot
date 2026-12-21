#!/usr/bin/env node
'use strict';
// ALDC requirement traceability: REQ-NN (what was asked) -> AC-NN (acceptance) -> tickets and tests
// -> review and execution evidence. Deterministic, no model. Host-neutral (Node 20+).
//
// Sources, all under <plans.root>/<req>/:
//   <req>.spec.md          "Requirement points" table: | REQ-01 | what was asked | source | AC-01, AC-02 |
//   tickets/criteria.md    AC lines; a line may also name its REQ-NN
//   tickets/T-NN.md        acceptance list and the Tests table (Criterion column)
//   <req>-review-final.json  review.criteria {met, unmet, not-evaluated}
//   factory-run.json   typed runner evidence tied to the exact AL inputs
//
//   node trace.js check <req> [--project .] [--json]   at the cut: every REQ has a criterion (exit 1 if not)
//   node trace.js matrix <req> [--project .] [--json]  at the end: writes traceability.md, one verdict per REQ
//   node trace.js gate <req> [--project .] [--json]    before approval (6.0.4): no open hitl decision without a default
// A spec without a Requirement points table is not traceable: check reports it and passes (5.x specs).
const fs = require('fs');
const path = require('path');
const {hash,testInputs} = require('./build-inputs');
const { read, plansRoot } = require('./lib');

const ids = (text, kind) => [...new Set([...String(text || '').matchAll(new RegExp(`\\b${kind}-\\d+\\b`, 'gi'))].map((m) => m[0].toUpperCase()))];
const cells = (line) => line.replace(/^\s*\|/, '').replace(/\|\s*$/, '').split('|').map((c) => c.trim());

/** Rows of the spec's Requirement points table: [{ id, asked, source, acs }]. */
function requirementPoints(specText) {
  const out = [];
  for (const line of String(specText || '').split(/\r?\n/)) {
    if (!/^\s*\|/.test(line)) continue;
    const c = cells(line);
    if (!/^REQ-\d+$/i.test(c[0] || '')) continue;
    out.push({ id: c[0].toUpperCase(), asked: c[1] || '', source: c[2] || '', acs: ids(c.slice(3).join(' '), 'AC') });
  }
  return out;
}

/** 6.0.4: rows of the spec's Material decisions table (| ID | Decision | Mode | Default | Status |, section 8):
 * [{ id, decision, mode, def, status }]. Any table whose header names Mode, Default and Status counts. */
function decisions(specText) {
  const out = [];
  let cols = null;
  for (const line of String(specText || '').split(/\r?\n/)) {
    if (!/^\s*\|/.test(line)) { cols = null; continue; }
    const c = cells(line);
    if (cols === null) {
      const lower = c.map((x) => x.toLowerCase().replace(/\*/g, ''));
      const at = (name) => lower.indexOf(name);
      cols = ['mode', 'default', 'status'].every((n) => at(n) !== -1) ? { mode: at('mode'), def: at('default'), status: at('status') } : false;
      continue;
    }
    if (cols === false || !/^[A-Z]+-\d+$/i.test(c[0] || '')) continue;
    out.push({ id: c[0].toUpperCase(), decision: c[1] || '', mode: (c[cols.mode] || '').toLowerCase(), def: (c[cols.def] || '').trim(), status: (c[cols.status] || '').toLowerCase() });
  }
  return out;
}

const NO_DEFAULT = /^(|-+|—|none|n\/a|no default|tbd)$/i;
const CLOSED = /^(decided|closed|resolved|approved|accepted)\b/i;

/** Before the spec is approved and before the factory runs: an open hitl decision with no default
 * blocks; one with a default does not (S1 split after fase-7). A decision whose ID decisions.md
 * records is taken. A spec without the table is not gated (pre-6.0.4 specs). */
function gate(project, req, request) {
  const dir=path.join(plansRoot(project),req);
  const result=decisionGate(project,req);
  const spec=path.join(dir,req+'.spec.md');
  const source=request ? path.resolve(project,request) : path.join(dir,'request.md');
  const file=path.join(dir,req+'-preflight.json');
  if(!fs.existsSync(spec) || !read(spec)?.trim())
    return {...result,gated:true,ok:false,preflightError:'Missing or empty specification for '+req};
  if(!request && !fs.existsSync(source) && !fs.existsSync(file) && !requirementPoints(read(spec)).length) return result;
  try {
    if(!fs.existsSync(file)) throw Error('Run factory.js '+req+' --step preflight before approval.');
    const base=require('../factory/coherence').baseline(project,dir,req,source);
    require('../factory/preflight').verify(base,file);
    return {...result,gated:true,decisions:result.decisions||0,note:undefined,preflight:'passed'};
  } catch(e) {return {...result,gated:true,ok:false,preflightError:e.message};}
}

function decisionGate(project, req) {
  const dir = path.join(plansRoot(project), req);
  const rows = decisions(read(path.join(dir, `${req}.spec.md`)));
  if (!rows.length) return { ok: true, gated: false, blocking: [], defaulted: [], note: `${req}.spec.md has no Material decisions table: the spec gate is not checked` };
  // A "SPEC gate" line names decisions (blocked by DEC-01) without taking them.
  const recorded = (read(path.join(dir, 'decisions.md')) || '').split(/\r?\n/).filter((l) => !/\bSPEC gate\b/i.test(l)).join('\n');
  const open = rows.filter((r) => !CLOSED.test(r.status) && !new RegExp(`\\b${r.id}\\b`).test(recorded));
  const blocking = open.filter((r) => r.mode === 'hitl' && NO_DEFAULT.test(r.def));
  const defaulted = open.filter((r) => !blocking.includes(r) && !NO_DEFAULT.test(r.def));
  return { ok: !blocking.length, gated: true, blocking, defaulted, decisions: rows.length };
}

/** criteria.md: [{ id, reqs }] in file order. */
function criteria(text) {
  const out = [];
  for (const line of String(text || '').split(/\r?\n/)) {
    const m = /^\s*[-*|]?\s*\**(AC-\d+)\b/i.exec(line);
    if (m) out.push({ id: m[1].toUpperCase(), reqs: ids(line, 'REQ') });
  }
  return out;
}

function load(project, req) {
  const dir = path.join(plansRoot(project), req);
  const T = require('./tickets');
  return {
    dir,
    points: requirementPoints(read(path.join(dir, `${req}.spec.md`))),
    criteria: criteria(read(path.join(dir, 'tickets', 'criteria.md'))),
    tickets: T.loadTickets(project, req) || [],
    review: (() => {
      try {
        const r = JSON.parse(read(path.join(dir, `${req}-review-final.json`)));
        const body = r['Review-Report'] || r;
        return reviewCriteria(body.review?.criteria, body);
      } catch { return null; }
    })(),
    run: (() => { try { return JSON.parse(read(path.join(dir, 'factory-run.json'))).runs.at(-1); } catch { return null; } })(),
  };
}

/** The final review's verdict per criterion as { met: [ids], unmet: [ids] }; null when there is none.
 * The object form ({ met, unmet }, entries as ids or as { id | path }) and, since 6.0.7, the list form a
 * reviewer on Copilot CLI returned ([{ id, status }]) both count: read as an object, that list gave
 * "not evaluated" for criteria the review had judged (cronus-042). */
function reviewCriteria(c, report) {
  if (!c || typeof c !== 'object') return null;
  const id = (x) => String(typeof x === 'string' ? x : x?.id || x?.criterion || x?.path || '').trim().toUpperCase();
  const list = (l) => (Array.isArray(l) ? l.map(id).filter(Boolean) : []);
  if (Array.isArray(c)) {
    const by = (re) => list(c.filter((x) => re.test(String(x?.status || '').trim())));
    return { met: by(/^met$/i), unmet: by(/^(unmet|not[- ]met|failed)$/i) };
  }
  // Some clients emit counts plus a separate evidence row for every AC.
  // Never infer success from a count, a completed check or a verdict alone.
  const review = report?.review;
  if (Number.isInteger(c.met) && c.met > 0 && c.declared === c.met &&
      review?.verdict === 'APPROVED' && report.outcome === 'completed' &&
      Array.isArray(c.unmet) && !c.unmet.length &&
      Array.isArray(c['not-evaluated']) && !c['not-evaluated'].length &&
      Array.isArray(review.coverage)) {
    const rows = [], met = [];
    for (const row of review.coverage) {
      if (typeof row?.check !== 'string') continue;
      const match = /^(?:acceptance[ \t]+)?(AC-\d+)$/i.exec(row.check.trim());
      if (match) { rows.push(row); met.push(id(match[1])); }
    }
    if (met.length === c.met && new Set(met).size === met.length &&
        rows.every(r=>r.status === 'completed' && typeof r.evidence === 'string' && r.evidence.trim()))
      return { met, unmet: [] };
  }
  return { met: list(c.met), unmet: list(c.unmet) };
}

/** REQ -> AC map: the spec table plus any REQ named on a criteria.md line. */
function links(s) {
  const map = new Map(s.points.map((p) => [p.id, new Set(p.acs)]));
  for (const c of s.criteria) for (const r of c.reqs) { if (!map.has(r)) map.set(r, new Set()); map.get(r).add(c.id); }
  return map;
}

/** At the cut: every requirement point has at least one criterion, and every criterion it names exists. */
function check(project, req) {
  const s = load(project, req);
  if (!s.points.length) return { ok: true, traceable: false, problems: [], note: `${req}.spec.md has no Requirement points table: requirements are not traced` };
  const known = new Set(s.criteria.map((c) => c.id));
  const problems = [];
  const map = links(s);
  for (const [r, acs] of map) {
    if (!s.points.some((p) => p.id === r)) problems.push(`criteria.md names ${r}, which is not in the spec's Requirement points`);
    if (!acs.size) problems.push(`${r} has no acceptance criterion: nothing will check that it was delivered`);
    for (const a of acs) if (s.criteria.length && !known.has(a)) problems.push(`${r} names ${a}, which is not in tickets/criteria.md`);
  }
  const traced = new Set([...map.values()].flatMap((x) => [...x]));
  const derived = s.criteria.filter((c) => !traced.has(c.id)).map((c) => c.id);
  return { ok: !problems.length, traceable: true, problems, requirements: map.size, derived };
}

/** Test rows of a ticket's Tests table: [{ test, acs }]. */
function ticketTests(t) {
  const text = read(t.file) || '';
  const sec = (/^##\s*Tests\s*$([\s\S]*?)(?=^##\s|(?![\s\S]))/m.exec(text) || [])[1] || '';
  return sec.split(/\r?\n/).filter((l) => /^\s*\|/.test(l)).map(cells)
    .filter((c) => c[0] && !/^test$/i.test(c[0]) && !/^:?-+:?$/.test(c[0]))
    .map((c) => ({ test: c[0], acs: ids(c.slice(1).join(' '), 'AC') }));
}

const types = new Set(['al-runtime','simulation','external-test','compile','analyzer','static-review','manual-acceptance']);
const caseKey = c => JSON.stringify([c.ticket,c.criterion,c.test]);
function validateTests(data) {
  const text = s => typeof s === 'string' && !!s.trim();
  if (!types.has(data?.type) || !text(data.runner) || !text(data.environment) || !Array.isArray(data.cases) || !data.cases.length)
    throw Error('Invalid ALDC-RESULT header or cases');
  const seen = new Set();
  for (const c of data.cases) {
    if (!text(c?.test) || !['pass','fail','not-run'].includes(c.result) ||
        !/^T-\d+$/.test(c.ticket) || !/^AC-\d+$/.test(c.criterion)) throw Error('Invalid ALDC-RESULT case');
    if (seen.has(caseKey(c))) throw Error('Duplicate ALDC-RESULT case');
    seen.add(caseKey(c));
  }
}

// Only the configured command can emit this line. Do not infer success from prose or exit 0.
function captureTests(stdout, inputs) {
  const lines = stdout.split(/\r?\n/).filter(s=>/^ALDC-RESULT\b/.test(s));
  if (!lines.length) return null;
  if (lines.length !== 1) throw Error('Expected one ALDC-RESULT line');
  const data = JSON.parse(lines[0].slice('ALDC-RESULT'.length));
  validateTests(data);
  const cases = data.cases.map(({ticket,criterion,test,result})=>({ticket,criterion,test,result}));
  return {type:data.type,runner:data.runner,environment:data.environment,cases,inputs};
}

function execution(project, s) {
  const step = (s.run?.steps || []).filter(x=>x.kind==='test').at(-1);
  if (['fail','cannot-run'].includes(step?.result)) return {status:'fail'};
  if (!step?.evidence) return {status:'not-run'};
  const data = step.evidence;
  try {
    validateTests(data);
    if (step.exit!==0 || step.result!=='pass' || !step.command || data.inputs!==testInputs(project)) return {status:'stale'};
  }
  catch { return {status:'stale'}; }
  if (data.cases.some(c=>c.result==='fail')) return {status:'fail',data};
  return {status:'not-run',data};
}

/** At the end: one verdict per requirement point, written to traceability.md. */
function matrix(project, req, { write = true } = {}) {
  const s = load(project, req);
  const c = check(project, req);
  if (!c.traceable) return { traceable: false, note: c.note, rows: [] };
  const map = links(s);
  const proof = execution(project,s);
  const passed = new Set(proof.data?.type === 'al-runtime' ?
    proof.data.cases.filter(c=>c.result==='pass').map(caseKey) : []);
  const planned = s.tickets.flatMap(t=>ticketTests(t).map(x=>({...x,ticket:t.data.id})));
  const credited = new Set();
  const status = (a) => !s.review ? 'pending' : s.review.unmet.includes(a) ? 'unmet' : s.review.met.includes(a) ? 'met' : 'not evaluated';
  const rows = [...map].map(([r, acs]) => {
    const p = s.points.find((x) => x.id === r) || { asked: '', source: '' };
    const list = [...acs];
    const tickets = s.tickets.filter((t) => (t.data.acceptance || []).some((a) => acs.has(String(a).toUpperCase()))).map((t) => t.data.id);
    const cases = planned.filter(x=>!/^(review|manual)\b/i.test(x.test)).flatMap(x=>
      x.acs.filter(a=>acs.has(a)).map(criterion=>({ticket:x.ticket,criterion,test:x.test})));
    const tests = cases.map(x=>x.test);
    const executed = cases.filter(c=>passed.has(caseKey(c)));
    executed.forEach(c=>credited.add(caseKey(c)));
    const complete = executed.length===tests.length && list.every(a=>executed.some(c=>c.criterion===a));
    const st = list.map(status);
    let verdict;
    if (!list.length) verdict = 'not covered';
    else if (st.includes('unmet')) verdict = 'unmet';
    else if (st.includes('pending')) verdict = 'pending review';
    else if (st.includes('not evaluated')) verdict = 'not evaluated';
    else if (proof.status === 'fail') verdict = 'met in review, tests fail';
    else if (complete) verdict = 'met, executed';
    else if (executed.length) verdict = 'met, partially executed';
    else verdict = tests.length ? 'met, not executed' : 'met by review only';
    return { req: r, asked: p.asked, source: p.source, acs: list, review: st, tickets, tests, executed, verdict };
  });
  const counts = rows.reduce((o, r) => { o[r.verdict] = (o[r.verdict] || 0) + 1; return o; }, {});
  if (proof.status==='stale') c.problems.push('Stale or invalid test execution evidence');
  const exec = proof.status !== 'not-run' || !credited.size ? proof.status :
    credited.size===proof.data.cases.length && rows.every(r=>r.verdict==='met, executed') ? 'pass' : 'partial';
  const out = { traceable:true, execution:exec, executed:credited.size, evidence:proof.data,
    executionDigest:hash(JSON.stringify([proof,planned])), rows, counts, derived:c.derived, problems:c.problems };
  if (write) fs.writeFileSync(path.join(s.dir, 'traceability.md'), render(req, out));
  return out;
}

// Generated by Factory. Only method/criterion links with fresh runner
// evidence count, even when the report writer uses another language.
function executionSummary(m) {
  return '**ALDC execution** · '+(m.execution || 'not-run')+' · '+(m.executed || 0)+
    ' linked AL cases · evidence '+(m.evidence?.type || 'none');
}

function render(req, m) {
  return [
    `# Traceability: ${req}`, '',
    `Generated by tools/tickets/trace.js on ${new Date().toISOString()}. Tests: ${m.execution}.`, '',
    ...(m.evidence ? ['Runner evidence (' + m.evidence.type + ') · ' + m.executed + ' linked AL cases passed.', ''] : []),
    '| REQ | What was asked | Source | Criteria | Review | Tickets | Tests listed | Verdict |', '|---|---|---|---|---|---|---|---|',
    ...m.rows.map((r) => `| ${r.req} | ${r.asked.replace(/\|/g, '/')} | ${r.source} | ${r.acs.join(', ') || '-'} | ${r.review.join(', ') || '-'} | ${r.tickets.join(', ') || '-'} | ${r.tests.length} | **${r.verdict}** |`),
    '', `**Summary:** ${Object.entries(m.counts).map(([k, v]) => `${v} ${k}`).join(' · ')}`,
    m.derived.length ? `\n**Derived criteria** (no requirement point names them): ${m.derived.join(', ')}` : '',
    m.problems.length ? `\n**Problems:**\n${m.problems.map((p) => `- ${p}`).join('\n')}` : '', '',
  ].join('\n');
}

function main(argv) {
  const args = argv.slice(2);
  const opt = (n, d) => { const i = args.indexOf(n); if (i === -1) return d; const v = args[i + 1]; args.splice(i, 2); return v; };
  const flag = (n) => { const i = args.indexOf(n); if (i === -1) return false; args.splice(i, 1); return true; };
  const project = path.resolve(opt('--project', '.'));
  const json = flag('--json');
  const request = opt('--request');
  const [cmd, req] = args;
  if (!['check', 'matrix', 'gate'].includes(cmd) || !req) { console.error('usage: trace.js <check|matrix|gate> <req> [--project .] [--json]'); return 3; }
  try {
    if (cmd === 'check') {
      const r = check(project, req);
      if (json) console.log(JSON.stringify(r, null, 2));
      else console.log(!r.traceable ? r.note : r.ok ? `trace: ${r.requirements} requirement point(s), each with a criterion` : `trace: ${r.problems.length} problem(s)\n${r.problems.map((p) => `- ${p}`).join('\n')}`);
      return r.ok ? 0 : 1;
    }
    if (cmd === 'gate') {
      const g = gate(project, req, request);
      const ids = (rows) => rows.map((r) => r.id).join(', ');
      if (json) console.log(JSON.stringify(g, null, 2));
      else if (g.preflightError) console.log('gate: '+g.preflightError);
      else if (!g.gated) console.log(g.note);
      else if (g.ok) console.log(`gate: ${g.decisions} decision(s), none blocking${g.defaulted.length ? `; open with a default: ${ids(g.defaulted)}` : ''}`);
      else console.log(`gate: ${g.blocking.length} open hitl decision(s) without a default block approval\n${g.blocking.map((r) => `- ${r.id}: ${r.decision}`).join('\n')}`);
      return g.ok ? 0 : 1;
    }
    const m = matrix(project, req);
    if (json) console.log(JSON.stringify(m, null, 2));
    else console.log(m.traceable ? `trace: ${Object.entries(m.counts).map(([k, v]) => `${v} ${k}`).join(', ')} (traceability.md)` : m.note);
    return 0;
  } catch (e) { console.error(`trace: ${e.message}`); return 3; }
}

// The gate loads coherence.js, which also consumes the trace helpers.
module.exports = { executionSummary, requirementPoints, decisions, gate, decisionGate, criteria, reviewCriteria, check, matrix, main, captureTests, testInputs };
if (require.main === module) process.exitCode = main(process.argv);
