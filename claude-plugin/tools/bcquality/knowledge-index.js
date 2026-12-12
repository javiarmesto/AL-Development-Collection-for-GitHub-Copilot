'use strict';
/**
 * 6.0.16: BCQuality's prepared knowledge index, checked in Node for the plugin mode.
 *
 * BCQuality owns the index (tools/Build-KnowledgeIndex.ps1) and Entry decides when it is prepared. ALDC only
 * observes it: which file a step would use, whether it is valid and fresh for this root and these layers, and
 * whether this machine could generate one. It never treats an index as review evidence: READ uses it as
 * discovery metadata only, and a step that cannot use it falls back to READ's path-based discovery.
 *
 * The checks mirror BCQuality 1.11.0 (tools/Knowledge-Retrieval.ps1, Read-PreparedKnowledgeIndex): the envelope,
 * each row, and sourceSnapshot, the SHA-256 of the compact JSON of [{path, sha256}] in ordinal path order. On top
 * of that, the index must still match the disk: every indexed file present with the same SHA-256, no article
 * added after it was generated, and the same layers and allow/deny policy this session uses.
 */
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const LAYERS = ['microsoft', 'community', 'custom'];
const HEX64 = /^[a-f0-9]{64}$/;
const LIST = 10; // paths listed per kind of difference

const sha256 = (data) => crypto.createHash('sha256').update(data).digest('hex');
const ordinal = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

/** The index file a step would use: --index-path, else ALDC_BCQ_INDEX_PATH, else <root>/knowledge-index.json. */
function indexPathFor(root, { indexPath = null, env = process.env } = {}) {
  if (indexPath) return { path: path.resolve(indexPath), source: 'option' };
  if (env.ALDC_BCQ_INDEX_PATH) return { path: path.resolve(env.ALDC_BCQ_INDEX_PATH), source: 'env' };
  return { path: path.join(root, 'knowledge-index.json'), source: 'default' };
}

/** Knowledge articles on disk under the layers: relative path -> absolute path. */
function articlesOnDisk(root, layers) {
  const out = new Map();
  const walk = (dir) => {
    let entries; try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
    for (const e of entries) {
      const full = path.join(dir, e.name);
      if (e.isDirectory()) walk(full);
      else if (e.isFile() && e.name.endsWith('.md')) out.set(path.relative(root, full).split(path.sep).join('/'), full);
    }
  };
  for (const layer of layers) walk(path.join(root, layer, 'knowledge'));
  return out;
}

/** BCQuality's sourceSnapshot over index rows. */
function sourceSnapshot(rows) {
  const manifest = [...rows].sort((a, b) => ordinal(a.path, b.path)).map((r) => ({ path: r.path, sha256: r.sourceSha256 }));
  return sha256(Buffer.from(JSON.stringify(manifest), 'utf8'));
}

/**
 * The state of the index at `file` for `root` and `layers`:
 * {state: missing | invalid | stale | fresh, reasons[], articleCount, sourceSnapshot, sha256, generatedAt,
 *  layers, changed[], missing[], added[], unindexed}. `unindexed` counts files older than the index that it does
 * not list: BCQuality's generator skips an invalid article with a warning, so they do not make it stale.
 */
function inspect(root, file, layers = LAYERS) {
  const base = { file, state: 'missing', reasons: [], articleCount: null, sourceSnapshot: null, sha256: null, generatedAt: null, layers: null, changed: [], missing: [], added: [], unindexed: 0 };
  let raw;
  try { raw = fs.readFileSync(file); } catch { return { ...base, reasons: ['no index file'] }; }
  const out = { ...base, state: 'invalid', sha256: sha256(raw) };
  let index;
  try { index = JSON.parse(raw.toString('utf8').replace(/^﻿/, '')); } catch (e) { return { ...out, reasons: [`malformed JSON: ${e.message}`] }; }
  const bad = (why) => ({ ...out, reasons: [why] });
  if (!index || typeof index !== 'object' || Array.isArray(index) || index.version !== 1 || !Array.isArray(index.articles)
    || index.articleCount !== index.articles.length || !Array.isArray(index.enabledLayers) || !Array.isArray(index.knowledgeAllow)
    || !Array.isArray(index.knowledgeDeny) || typeof index.sourceSnapshot !== 'string' || !HEX64.test(index.sourceSnapshot)) return bad('invalid index envelope');
  const at = Date.parse(index.generatedAt);
  if (!Number.isFinite(at) || at > Date.now() + 60000) return bad('invalid generatedAt');
  const seen = new Set();
  for (const row of index.articles) {
    if (!row || typeof row.path !== 'string' || !row.path || row.path.includes('\\') || row.path.split('/').includes('..')) return bad('an index row has no exact path');
    if (row.layer !== row.path.split('/')[0] || !LAYERS.includes(row.layer)) return bad(`invalid index layer: ${row.path}`);
    if (typeof row.sourceSha256 !== 'string' || !HEX64.test(row.sourceSha256)) return bad(`invalid source hash: ${row.path}`);
    if (seen.has(row.path)) return bad(`duplicate index path: ${row.path}`);
    seen.add(row.path);
  }
  if (sourceSnapshot(index.articles) !== index.sourceSnapshot) return bad('sourceSnapshot does not match the rows (internally inconsistent)');
  // An index generated without -EnabledLayers records [null]: it covers every layer present.
  const built = index.enabledLayers.filter((l) => typeof l === 'string' && l);
  const covered = built.length ? built : LAYERS;
  Object.assign(out, { state: 'fresh', articleCount: index.articleCount, sourceSnapshot: index.sourceSnapshot, generatedAt: index.generatedAt, layers: covered });
  const want = [...layers].sort().join(',');
  if ([...covered].sort().join(',') !== want) out.reasons.push(`built for layers ${covered.join(', ')}; this session reads ${layers.join(', ')}`);
  if (index.knowledgeAllow.length || index.knowledgeDeny.length) out.reasons.push('built with knowledge allow/deny filters that ALDC does not set');
  const disk = articlesOnDisk(root, layers);
  for (const row of index.articles) {
    if (!layers.includes(row.layer)) continue;
    const full = disk.get(row.path);
    if (!full) { out.missing.push(row.path); continue; }
    let body; try { body = fs.readFileSync(full); } catch { out.missing.push(row.path); continue; }
    if (sha256(body) !== row.sourceSha256) out.changed.push(row.path);
  }
  for (const [rel, full] of disk) {
    if (seen.has(rel)) continue;
    let mtime = 0; try { mtime = fs.statSync(full).mtimeMs; } catch { /* gone meanwhile */ }
    if (mtime > at) out.added.push(rel); else out.unindexed++;
  }
  if (out.missing.length) out.reasons.push(`${out.missing.length} indexed article(s) no longer on disk`);
  if (out.changed.length) out.reasons.push(`${out.changed.length} article(s) changed since the index was generated`);
  if (out.added.length) out.reasons.push(`${out.added.length} article(s) added after the index was generated`);
  for (const k of ['missing', 'changed', 'added']) out[k] = out[k].slice(0, LIST);
  if (out.reasons.length) out.state = 'stale';
  return out;
}

/** Whether `file` lies inside `dir` (or is it). */
function inside(dir, file) {
  const rel = path.relative(path.resolve(dir), path.resolve(file));
  return rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel));
}

module.exports = { LAYERS, indexPathFor, articlesOnDisk, sourceSnapshot, inspect, inside };
