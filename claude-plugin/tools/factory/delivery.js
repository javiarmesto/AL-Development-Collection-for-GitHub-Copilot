'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { createHash } = require('node:crypto');
const hash = data => createHash('sha256').update(data).digest('hex');
const relative = (root, file) => path.relative(root,file).split(path.sep).join('/');

// Include new, staged and unstaged AL, not just HEAD. Never load a model-supplied path.
function delivery(project) {
  const git = (...args) => execFileSync('git',args,{cwd:project,encoding:'utf8',windowsHide:true,maxBuffer:64<<20});
  const names = git('ls-files','--cached','--others','--exclude-standard','-z','--')
    .split('\0').filter(f=>/\.al$|(^|\/)app\.json$/i.test(f)).sort();
  const sources = new Map(), hashes = [], root = fs.realpathSync(project);
  for (const name of names) {
    const file = path.join(project,name);
    if (!fs.existsSync(file)) continue;
    const real = relative(root,fs.realpathSync(file));
    if (real.startsWith('../') || path.isAbsolute(real) || fs.lstatSync(file).isSymbolicLink())
      throw Error('Cannot attest linked source '+name);
    const bytes = fs.readFileSync(file);
    hashes.push([name,hash(bytes)]);
    if (/\.al$/i.test(name)) sources.set(name,bytes.toString('utf8'));
  }
  return { commit:git('rev-parse','HEAD').trim(), tree:hash(JSON.stringify(hashes)), sources };
}

module.exports = { delivery };
