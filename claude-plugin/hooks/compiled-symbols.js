'use strict';
const path = require('node:path');
const { spawnSync } = require('node:child_process');

function read({root,dir,t},manifest) {
  const r = spawnSync(process.platform==='win32'?'python':'python3',
    ['-I','-B',path.join(__dirname,'compiled-symbols.py'),dir,path.join(root,t.package)],
    {cwd:__dirname,encoding:'utf8',timeout:15000,maxBuffer:16<<20,windowsHide:true});
  if (r.status!==0) throw Error(r.error?.message || r.stderr.trim() || 'Symbol inspection failed');
  const {identity,tables} = JSON.parse(r.stdout);
  if (JSON.stringify(identity)!==JSON.stringify([manifest.id,manifest.name,manifest.publisher,manifest.version]))
    throw Error('Package identity differs from app.json');
  return tables;
}

// Compiler evidence can contradict a declaration, but never silently add rights
// or turn an ambiguous object into an exemption.
function conflicts(app,targets) {
  const problems = [];
  const rights = values=>[...new Set(values.join(''))].sort().join('');
  const byRole = rows=>JSON.stringify(rows.map(g=>[g.role.toLowerCase(),rights([g.rights])]).sort());
  for (const target of targets) {
    const compiled = new Map(target.symbols.map(t=>[t.id,t]));
    for (const table of app.tables) {
      const binary = compiled.get(table.id);
      const source = [...app.roles].flatMap(([name,role])=>role.declared
        .filter(([key])=>key===table.name).map(([,value])=>({role:name.replace(/^extension:/,''),rights:value})));
      if (!binary || table.name!==binary.name || binary.temporary!==(table.code==='ALDC-PERM-002') ||
          rights([table.inherent||''])!==rights([binary.inherent]) ||
          byRole(source)!==byRole(binary.grants)) {
        problems.push({...table,code:'ALDC-PERM-008',variant:target.variant,bcMajor:target.bcMajor});
      }
      compiled.delete(table.id);
    }
    for (const {id,name} of compiled.values())
      problems.push({id,name,file:target.package,code:'ALDC-PERM-008',variant:target.variant,bcMajor:target.bcMajor});
  }
  return problems;
}
module.exports = {read,conflicts};
