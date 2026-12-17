'use strict';
const fs = require('node:fs'), path = require('node:path'), os = require('node:os');

function active(env = process.env) {
  if (env.ALDC_FACTORY_HOST) return env.ALDC_FACTORY_HOST === 'codex';
  const rel = env.CODEX_HOME && path.relative(path.join(env.CODEX_HOME,'plugins','cache'),__dirname);
  return !env.COPILOT_CLI && !env.CLAUDECODE && !!(env.CODEX_THREAD_ID || env.CODEX_SESSION_ID ||
    (rel && !path.isAbsolute(rel) && rel.split(path.sep)[0] !== '..') ||
    /[\\/]\.codex[\\/]plugins[\\/]cache[\\/]/i.test(__dirname));
}

// Look only for packaged files. A unique cached candidate is discovery, never
// proof of activation. Never choose between versions by directory sort order.
function candidates(name, valid, env = process.env) {
  const cache = path.join(env.CODEX_HOME || path.join(os.homedir(), '.codex'), 'plugins', 'cache');
  const dirs = root => {
    try { return fs.readdirSync(root, {withFileTypes:true}).filter(d=>d.isDirectory()).map(d=>path.join(root,d.name)); }
    catch { return []; }
  };
  return dirs(cache).flatMap(m => dirs(path.join(m, name))).filter(valid);
}

// Codex matches Edit/Write aliases, but reports the original patch in command.
// Keep each path with its own additions. Never read a path outside the checkout.
function edits(payload) {
  const cwd = path.resolve(payload.cwd);
  const changes = [];
  let current;
  for (const line of String(payload.tool_input?.command || '').split(/\r?\n/)) {
    const header = /^\*\*\* (Add File|Update File|Delete File|Move to): (.+)$/.exec(line);
    if (header) {
      current = null;
      if (header[1] === 'Delete File') continue;
      const file = path.resolve(cwd, header[2]);
      const rel = path.relative(cwd,file);
      if (!rel || path.isAbsolute(rel) || rel.split(path.sep)[0] === '..') continue;
      if (rel.split(path.sep).some((_, i, a) => fs.lstatSync(path.join(cwd,...a.slice(0,i+1)), { throwIfNoEntry:false })?.isSymbolicLink())) continue;
      current = { file_path:file, content:'' };
      changes.push({ ...payload, tool_name:'Write', tool_input:current });
    } else if (line === '*** End Patch') current = null;
    else if (current && line.startsWith('+')) current.content += line.slice(1)+'\n';
  }
  return changes;
}
module.exports = { active, candidates, edits };
