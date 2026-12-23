'use strict';
// A provider version can label several different sets of articles and skills.
// Read only the active layers. Never use a cached index as proof of the installed content.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { sha } = require('./evidence');

function settings(file) {
  try {
    const raw = fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '').replace(/^\s*\/\/[^\n]*/gm, '');
    return JSON.parse(raw);
  } catch (error) {
    return error.code === 'ENOENT' ? {} : null;
  }
}

// A marketplace can be present in both files. Count active identities, not registry rows.
function duplicates(host, env, rt, project, source) {
  if (host === 'claude') {
    const ids = rt?.enabledPluginIds?.('bcquality', project);
    return ids ? Math.max(0, new Set(ids).size - 1) : null;
  }
  // The Codex resolver rejects multiple candidates before returning a provider.
  if (host === 'codex' && source === 'codex-cache') return 0;
  if (host !== 'copilot') return null;
  const home = env.COPILOT_HOME || path.join(os.homedir(), '.copilot');
  const current = settings(path.join(home, 'settings.json'));
  const legacy = settings(path.join(home, 'config.json'));
  if (!current || !legacy || !Array.isArray(legacy.installedPlugins ?? [])) return null;
  const enabled = current.enabledPlugins || {};
  const active = new Set(Object.keys(enabled).filter(id => id.startsWith('bcquality@') && enabled[id] === true));
  for (const entry of legacy.installedPlugins || []) {
    if (entry?.name !== 'bcquality') continue;
    const id = entry.marketplace ? 'bcquality@' + entry.marketplace : 'bcquality';
    if ((enabled[id] ?? entry.enabled) === true)
      active.add(entry.marketplace ? id : 'direct:' + (entry.cache_path || id));
  }
  return Math.max(0, active.size - 1);
}

function inspect(provider, domains, disabled = [], duplicateCount = null) {
  const { root, version, layers = ['microsoft', 'community', 'custom'] } = provider;
  const files = new Map(), articles = [], warnings = [];
  const read = rel => {
    const file = path.join(root, rel);
    const body = fs.readFileSync(file);
    files.set(rel, sha(body));
    if (/^[^/]+\/knowledge\/.+\.md$/.test(rel)) articles.push({path:rel, sha256:files.get(rel)});
  };
  function walk(rel, optional = true) {
    let entries;
    try { entries = fs.readdirSync(path.join(root, rel), {withFileTypes:true}); }
    catch (error) {
      if (optional && error.code === 'ENOENT') return;
      throw error;
    }
    for (const entry of entries) {
      const file = rel + '/' + entry.name;
      if (entry.isDirectory() && entry.name !== '__pycache__') walk(file, false);
      else if (entry.isFile() && /\.(md|al|json|py|ps1|psm1|js|sh)$/i.test(file)) read(file);
    }
  }
  for (const rel of ['skills', 'schemas', 'tools']) walk(rel);
  for (const layer of layers) {
    walk(layer + '/knowledge');
    walk(layer + '/skills');
  }
  const skills = ['al-code-review','al-knowledge','al-plan-guidance','al-feature-design']
    .filter(name => files.has('skills/' + name + '/SKILL.md'));
  const designFiles = ['skills/al-feature-design/SKILL.md','skills/entry.md','skills/read.md','skills/do.md',
    'schemas/feature-design-report.schema.json','tools/ConvertTo-FeatureDesignMarkdown.ps1'];
  const missing = designFiles.filter(rel => !files.has(rel));
  const actions = layers.map(layer => layer + '/skills/development/al-feature-design.md').filter(file => files.has(file));
  if (!actions.length) missing.push('al-feature-design action in an enabled layer');
  if (disabled.includes('al-feature-design') || (actions.length && actions.every(file => disabled.includes(file))))
    missing.push('al-feature-design is disabled');
  if (!missing.includes('schemas/feature-design-report.schema.json')) {
    try {
      const schema = JSON.parse(fs.readFileSync(path.join(root,'schemas/feature-design-report.schema.json'),'utf8').replace(/^\uFEFF/,''));
      if (!schema || typeof schema !== 'object' || Array.isArray(schema)) throw Error('schema');
    } catch { missing.push('invalid feature-design-report.schema.json'); }
  }
  const reviewDomains = [], designDomains = [], missingReviewers = [];
  for (const domain of domains) {
    if (provider.leaf?.(domain)) reviewDomains.push(domain);
    else if (domain === 'feature-design') designDomains.push(domain);
    else missingReviewers.push(domain);
  }
  const {state = 'unobserved', reasons = [], unindexed = 0} = provider.index || {};
  if (state !== 'fresh') warnings.push('Knowledge index ' + state + '. Check path-based discovery.');
  if (unindexed) warnings.push(unindexed + ' article(s) omitted by the index.');
  if (!articles.length) warnings.push('No knowledge articles found in the active layers.');
  if (missingReviewers.length) warnings.push('Missing reviewers: ' + missingReviewers.join(', '));
  if (duplicateCount) warnings.push('Enabled duplicate BCQuality providers. Check which copy the host loads.');
  // Match Build-KnowledgeIndex.ps1's ordinal path order, with paths relative to the provider.
  articles.sort((a,b) => a.path < b.path ? -1 : a.path > b.path ? 1 : 0);
  const sourceSnapshot = sha(JSON.stringify(articles));
  const fingerprint = sha(JSON.stringify({version, layers, disabled, files:[...files].sort(([a],[b]) => a < b ? -1 : a > b ? 1 : 0)}));
  return {fingerprint, sourceSnapshot, layers, articleCount:articles.length, skills, reviewDomains, designDomains,
    missingReviewers, design:{ready:!missing.length, missing}, index:{state, reasons, unindexed},
    duplicates:duplicateCount, warnings};
}

module.exports = {inspect, duplicates};
