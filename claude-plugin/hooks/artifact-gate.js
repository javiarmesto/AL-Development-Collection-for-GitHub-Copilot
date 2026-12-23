#!/usr/bin/env node
'use strict';
// aldc-claude: PostToolUse on Write/Edit. Mechanical checks the conductor's process gate
// relied on the model to remember (M17, October 2026: a phase review without its BCQuality
// article list was accepted, and 1 of 5 subscribers had no comment).
// 1. <task>-review-phase-N.json, tickets/T-NN.review.json and <req>-review-final.json (5.5.0): must parse and carry review.security (5 checks) and, when
//    BCQuality articles were selected, review.bcquality.articles with a valid disposition each.
// 2. .al files: every [EventSubscriber] needs a one-line comment above its attributes.
// Returns decision "block" with the reason, which Claude Code feeds back to the model.
const runtime = require('./aldc-runtime');
const fs = require('node:fs'), path = require('node:path');

const SECURITY = ['write-scope', 'permission-sets', 'secrets', 'event-bypass', 'table-validation'];
const BAD_REASON = /not requested|out of scope|future work/i;

const { inactive, checkDomains } = require('../tools/factory/articles');

function hasReviewEvidence(dir) {
  if (!dir) return false;
  const prefix = path.join(dir,path.basename(dir));
  if (fs.existsSync(prefix+'-article-review.json')) return true;
  const file=prefix+'-bcquality-review.json';
  if (!fs.existsSync(file)) return false;
  const data=runtime.readState(file);
  return !(data?.coverage?.complete && !data.provider?.executed && data.selectedArticles?.length===0);
}

// A disabled provider can still appear in the host catalog. Accept the legacy
// empty-selection spelling only with explicit negative evidence on both sides.
function disabledEmptySelection(bcq, project, dir) {
  if (bcq.outcome !== 'selection-completed' || !project || !dir ||
      !runtime.bcqualityDisabled(project) || bcq.provider?.executed !== false ||
      !['none','not-run'].includes(bcq.provider.execution) || bcq.selectionEvidence || bcq.selectedArticles?.length ||
      !Array.isArray(bcq.articles) || bcq.articles.length ||
      !Array.isArray(bcq['skills-run']) || bcq['skills-run'].length) return false;
  return inactive(bcq) && !hasReviewEvidence(dir);
}

function reviewProblems(text, project, dir) {
  let r;
  try { r = JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1)); } catch { return ['the file is not valid JSON: write the reviewer\'s Review-Report JSON verbatim']; }
  const review = r.review || {};
  const out = [];
  const checks = (review.security?.checks || []).map((c) => c.check);
  const missing = SECURITY.filter((c) => !checks.includes(c));
  if (missing.length) out.push(`review.security lacks ${missing.join(', ')}`);
  const bcq = review.bcquality || {};
  const domains=dir && runtime.readState(path.join(dir,path.basename(dir)+'-bcquality-review.json'));
  try { checkDomains(domains); } catch(e) { out.push(e.message); }
  if (bcq.outcome === 'not-applicable') {
    if (!inactive(bcq) || hasReviewEvidence(dir)) out.push('review.bcquality not-applicable conflicts with selection or provider evidence');
  } else if (domains?.coverage?.complete && domains.provider?.executed && domains.selectedArticles?.length===0 &&
      bcq.provider?.executed && bcq.outcome==='completed' && !bcq.articles?.length) {
    // Structural specialist work may legitimately have no keyword selection.
  } else if (!disabledEmptySelection(bcq,project,dir)) {
    const arts = bcq.articles;
    if (!Array.isArray(arts) || !arts.length) out.push('review.bcquality.articles is missing: every article of the BCQuality selection needs a disposition, also when the provider flow completed');
    else {
      const bad = arts.filter((a) => !['applied', 'not-applicable', 'dismissed'].includes(a.status) || (a.status !== 'applied' && (!a.reason || BAD_REASON.test(a.reason))));
      if (bad.length) out.push(`${bad.length} BCQuality article(s) without a valid disposition (status applied | not-applicable | dismissed, with a technical reason; "not requested" is not one): ${bad.slice(0, 3).map((a) => a.path).join(', ')}`);
    }
  }
  return out;
}

function subscriberProblems(text) {
  const lines = text.split(/\r?\n/);
  const out = [];
  lines.forEach((l, i) => {
    if (!/\[EventSubscriber\(/.test(l)) return;
    let j = i - 1; while (j >= 0 && /^\s*\[/.test(lines[j])) j--;
    if (!/^\s*\/\//.test(lines[j] || '')) out.push(`line ${i + 1}`);
  });
  return out;
}

function gate(payload) {
  if (payload?.tool_name === 'apply_patch') {
    for (const edit of require('./codex').edits(payload)) {
      const result = gate(edit);
      if (result) return result;
    }
    return null;
  }
  if (!/^(Write|Edit|MultiEdit)$/.test(payload?.tool_name || '')) return null;
  const file = runtime.toolFile(payload.tool_input);
  const text = runtime.read(file);
  if (text == null) return null;
  // Phase reviews (5.4.0 plans), ticket reviews and the final review of a ticketed requirement (5.5.0) alike.
  if (/-review-(phase-\d+|final)(-r\d+)?\.json$/i.test(file) || /[\\/]tickets[\\/]T-\d+\.review(-r\d+)?\.json$/i.test(file)) {
    const dir = path.dirname(file);
    const p = reviewProblems(text,payload.cwd,path.basename(dir)==='tickets' ? path.dirname(dir) : dir);
    if (p.length) return { decision: 'block', reason: `ALDC process gate (${file.split(/[\\/]/).pop()}): ${p.join('; ')}. ` +
      'Send the reviewer back for just the missing part (a new foreground aldc:al-reviewer call, scope phase) and persist its JSON verbatim; do not fill it in yourself.' };
  } else if (/\.al$/i.test(file)) {
    const p = subscriberProblems(text);
    if (p.length) return { decision: 'block', reason: `ALDC: ${file.split(/[\\/]/).pop()} has [EventSubscriber] without a one-line comment above it (${p.join(', ')}). ` +
      'Add a comment saying why that event is the right point in the standard flow.' };
  }
  return null;
}

if (require.main === module) {
  try { const out = gate(runtime.readStdin()); if (out) console.log(JSON.stringify(out)); }
  catch { /* never block work because of the hook itself */ }
}
module.exports = { gate, reviewProblems, subscriberProblems };
