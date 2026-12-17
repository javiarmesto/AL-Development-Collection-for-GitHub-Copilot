#!/usr/bin/env node
'use strict';
// Independent of hook trust. Inspect the actual checkout including staged and
// untracked AL, then verify the hand-off artifacts for this requirement.
const fs = require('node:fs'), path = require('node:path');
const { execFileSync } = require('node:child_process');
const evidence = require('../hooks/evidence');
const { subscriberProblems, reviewProblems } = require('../hooks/artifact-gate');
const runtime = require('../hooks/aldc-runtime');
const tickets = require('../tools/tickets/tickets');
const { gating } = require('../tools/factory/factory');
const tx = require('./install-transaction');

function check(project, base='HEAD', req) {
  project = path.resolve(project);
  if (!base || base.startsWith('-')) throw Error('Invalid Git base');
  if (req && /[\\/:\x00-\x1f]|^\.{1,2}$/.test(req)) throw Error('Invalid requirement name');
  const git = args => execFileSync('git',args,{cwd:project, encoding:'utf8', windowsHide:true, maxBuffer:16<<20});
  const diff = git(['diff','--name-only','--diff-filter=ACMRT','-z',base,'--']);
  const extra = git(['ls-files','--others','--exclude-standard','-z','--']);
  const errors = [];
  for (const file of new Set((diff+extra).split('\0').filter(f=>/\.al$/i.test(f)))) {
    const text = tx.read(project,file)?.toString('utf8');
    if (text == null) { errors.push('Cannot read '+file); continue; }
    for (const problem of subscriberProblems(text)) errors.push(file+' '+problem+': subscriber without justification');
  }
  if (!req) {
    const b = evidence.build(project);
    if (['red','stale'].includes(b.status)) errors.push(b.reason);
    for (const t of evidence.permissionGaps(project)) errors.push('Missing tabledata permission: '+t.name);
    return errors;
  }
  const planDir = path.join(project,'.claude','plans',req);
  if (runtime.plansRoot(project) !== path.dirname(planDir)) return [...errors,'Resolve conflicting plans.root'];
  const cut = tickets.validate(project,req);
  if (!cut.ok) errors.push(...cut.problems);
  const state = tickets.summary(project,req);
  if (!state.total || state.total !== state.done.length) errors.push('Unfinished or blocked tickets');
  const load = rel => tx.read(project,'.claude/plans/'+req+'/'+rel)?.toString('utf8');
  for (const id of state.done) if (!load('tickets/'+id+'.result.md')) errors.push('Missing ticket result '+id);
  const review = load(req+'-review-final.json');
  if (!review) errors.push('Missing final review');
  else {
    const report = JSON.parse(review);
    const body = report['Review-Report'] || report;
    errors.push(...reviewProblems(JSON.stringify(body)));
    // The shared contract allows recommendations only in the absence of gating findings.
    if (!['APPROVED','APPROVED_WITH_RECOMMENDATIONS'].includes(body.review?.verdict) || gating(body).length) errors.push('Independent review not approved');
  }
  const validation = JSON.parse(load(req+'-validation.json') || 'null');
  const verdicts = new Set(['covered','partial','not covered','manual only']);
  const rows = Array.isArray(validation?.requirements) ? validation.requirements : [];
  if (!rows.length || rows.some(r=>!r?.req || !verdicts.has(r.verdict))) errors.push('Missing or contradictory validation');
  const points = (load(req+'.spec.md') || '').matchAll(/^\s*\|\s*(REQ-\d+)\s*\|/gm);
  for (const [,id] of points) if (!rows.some(r=>r.req === id)) errors.push('Missing validation for '+id);
  if (load('blocked.md') != null) errors.push('Requirement is blocked');
  const final = load(req+'-complete.md');
  if (!final?.trim() || /\bPARTIAL\b|NOT complete|\bincomplete\b/i.test(final.slice(0,2000))) errors.push('Missing or partial report');
  else errors.push(...evidence.finalReportProblems(project,final,{
    requireReview:!runtime.bcqualityDisabled(project), planDir
  }));
  return errors;
}

if (require.main === module) {
  try {
    const args = process.argv.slice(2);
    const options = {};
    for(let i=0;i<args.length;i+=2) {
      if (!['--project','--base','--req'].includes(args[i]) || !args[i+1]) throw Error('Expected --project DIR [--base REF] [--req NAME]');
      options[args[i]]=args[i+1];
    }
    const root = path.resolve(options['--project'] || '.');
    const problems = check(root,options['--base'],options['--req']);
    console.log(JSON.stringify({ok:!problems.length,build:evidence.build(root),problems},null,2));
    if (problems.length) process.exitCode = 1;
  } catch(e) { console.error(e.message); process.exitCode=3; }
}
module.exports = {check};
