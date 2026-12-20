'use strict';
// A single definition of graph inputs for build receipts and execution evidence.
const fs = require('node:fs'), path = require('node:path');
const {createHash} = require('node:crypto');
const hash = data => createHash('sha256').update(data).digest('hex');
const json = file => JSON.parse(fs.readFileSync(file,'utf8').replace(/^\uFEFF/,''));
const slash = s => s.replaceAll('\\','/');
const state = '.claude/.aldc-verify';
const valid = (ok,reason) => { if (!ok) throw Error(reason); };

function local(root, rel) {
  if (rel === '.') return root;
  valid(typeof rel==='string' && !/[\\:\x00-\x1f]/.test(rel),'Invalid build path');
  let file = root;
  for (const part of rel.split('/')) {
    valid(part && !/[. ]$/.test(part),'Invalid build path: '+rel);
    file = path.join(file,part);
    valid(!fs.lstatSync(file,{throwIfNoEntry:false})?.isSymbolicLink(),'Linked build path: '+rel);
  }
  return file;
}

function scope(cwd) {
  const file = local(cwd,'aldc.build.json');
  if (!fs.existsSync(file)) return null;
  const {targets} = json(file);
  valid(Array.isArray(targets) && targets.length,'Expected build targets');
  const seen = new Set(), packages = new Set();
  return targets.map(t=>{
    valid(typeof t?.variant==='string' && /^[\w.-]+$/.test(t.variant) && Number.isInteger(t.bcMajor) &&
      t.bcMajor>0 && Array.isArray(t.inputs ?? []) && Array.isArray(t.analyzers ?? []),'Invalid variant or BC version');
    const root = local(cwd,t.root);
    const dir = local(root,t.project);
    const key = hash(JSON.stringify([t.root,t.project,t.variant,t.bcMajor]));
    valid(!seen.has(key),'Duplicate build target');
    seen.add(key);
    for (const input of t.inputs || []) local(root,input);
    if (t.package !== undefined) {
      valid(typeof t.package==='string' && /\.app$/i.test(t.package),'Expected .app output');
      const output = local(root,t.package);
      valid(!packages.has(output),'Each target needs a separate package');
      packages.add(output);
    }
    const needsVariant = targets.some(other=>other?.root===t.root && other.project===t.project &&
      other.bcMajor===t.bcMajor && other.variant!==t.variant);
    return {t,root,dir,needsVariant,file:local(cwd,state+'/targets/'+key+'.json')};
  });
}

// Hash the full dependency graph before and after the command. A change to a
// sibling dependency invalidates all consumers in that graph.
function fingerprint(target) {
  const {root,t} = target;
  const inputs = new Map();
  function visit(file, explicit) {
    const stat = fs.lstatSync(file);
    const rel = slash(path.relative(root,file));
    valid(!stat.isSymbolicLink(),'Linked input '+rel);
    if (stat.isDirectory()) {
      for (const name of fs.readdirSync(file)) {
        if (name!=='.git' && name!=='.claude' && (explicit || !['node_modules','.output','.snapshots'].includes(name)))
          visit(path.join(file,name),explicit);
      }
    } else if (explicit || /(?:\.al|\.ruleset\.json|(?:^|\/)(?:app\.json|aldc\.build\.json|aldc\.yaml|settings\.json)|(?:^|\/)\.alpackages\/.*\.app)$/i.test(rel)) {
      valid(stat.isFile(),'Invalid input '+rel);
      inputs.set(rel,hash(fs.readFileSync(file)));
    }
  }
  visit(root,false);
  for (const input of t.inputs || []) visit(local(root,input),true);
  return hash(JSON.stringify([t,[...inputs].sort()]));
}

// Include untracked source outside the declared graphs, plus each target's
// explicit dependencies. Recompiling alone must never refresh test evidence.
function testInputs(project) {
  const root = path.resolve(project);
  const targets = scope(root) || [];
  const all = fingerprint({root,t:{}});
  return hash(JSON.stringify([all,...targets.map(fingerprint)]));
}

module.exports = {hash,json,slash,state,valid,local,scope,fingerprint,testInputs};
