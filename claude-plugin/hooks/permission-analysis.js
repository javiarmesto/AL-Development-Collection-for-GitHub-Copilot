'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { readObjects, identifier } = require('./al-source');
const { calls, checkAccess, pageSource, extensionRec } = require('./record-access');

// A declared direct or indirect grant is evidence of a reference only.
// Neither object execution nor a codeunit's Permissions cover a table here.
function grants(object, execute = new Set()) {
  if (object.conditional || object.incomplete) return [];
  const properties = object.properties.filter(p => p[0] === 'permissions');
  if (properties.length !== 1 || properties[0][1] !== '=') return [];
  const names = [];
  let entry = [];
  for (const token of properties[0].slice(2).concat(',')) {
    if (token !== ',') { entry.push(token); continue; }
    if (!entry.length) return [];
    if (entry.length===4 && entry[2]==='=' && entry[3]==='x' && identifier(entry[1]))
      execute.add(entry[0]+':'+identifier(entry[1]));
    if (entry[0] === 'tabledata') {
      const name = identifier(entry[1]), rights = entry[3];
      if (!name || entry.length !== 4 || entry[2] !== '=' ||
          !/^[rimd]{1,4}$/i.test(rights) || new Set(rights.toUpperCase()).size !== rights.length) return [];
      names.push([name,rights]);
    }
    entry = [];
  }
  return names;
}

function classify(table) {
  if (table.incomplete) return 'ALDC-PERM-006';
  const types = table.properties.filter(p => p[0] === 'tabletype');
  if (table.conditional || types.length > 1) return 'ALDC-PERM-003';
  if (!types.length) return 'ALDC-PERM-001';
  const [, equals, value] = types[0];
  if (types[0].length !== 3 || equals !== '=' || !identifier(value)) return 'ALDC-PERM-003';
  return value === 'temporary' ? 'ALDC-PERM-002' : 'ALDC-PERM-001';
}

// An indirect grant and execute must be reachable from a common role.
// Resolve explicit local includes only. An exclusion breaks that inference.
function roleIncludes(object) {
  const props = object.properties.filter(p=>p[0]==='includedpermissionsets');
  if (object.conditional || object.incomplete || object.properties.some(p=>p[0]==='excludedpermissionsets') ||
      props.length!==1 || props[0][1]!=='=') return [];
  const list = props[0].slice(2);
  if (list.length%2!==1 || list.some((v,i)=>i%2 ? v!==',' : !identifier(v))) return [];
  return list.filter((_,i)=>!(i%2)).map(identifier);
}

function resolveRoles(app) {
  const extensions = new Map(), executors = new Map();
  for (const [name,member] of app.roles) if (member.base) {
    if (!extensions.has(member.base)) extensions.set(member.base,[]);
    extensions.get(member.base).push(name);
  }
  for (const role of app.roles.keys()) {
    const seen = new Set(), execute = new Set(), members = [];
    const pending = [role];
    while (pending.length) {
      const name = pending.pop();
      const member = app.roles.get(name);
      if (!member || seen.has(name)) continue;
      seen.add(name);
      members.push(member);
      for (const key of member.execute) execute.add(key);
      for (const child of member.includes) pending.push(child);
      for (const extension of extensions.get(name)||[]) pending.push(extension);
    }
    // Composition-only sets contribute to a profile through their parent.
    // Keep executors even when they have no tabledata declaration at all.
    if (app.roles.get(role).assignable) for (const key of execute) {
      if (!executors.has(key)) executors.set(key,[]);
      executors.get(key).push(role);
    }
    for (const member of members) for (const [table,rights] of member.declared) {
      if (!app.covered.has(table)) app.covered.set(table,[]);
      app.covered.get(table).push({rights,execute,role});
    }
  }
  return executors;
}

// Each app.json starts a fresh permission scope, even under another app.
// A test app may itself contain a production app, so keep walking.
function analyze(cwd, skipDirs, isTestApp, targets = []) {
  const findings = [], apps = [];
  const relative = file => path.relative(cwd, file).split(path.sep).join('/') || '.';
  const incomplete = (file, reason, line) => findings.push({ code: 'ALDC-PERM-006', file, line, reason });

  function visit(dir, app, depth) {
    if (depth > 12) return incomplete(relative(dir), 'Directory depth limit reached');
    let entries;
    try { entries = fs.readdirSync(dir, { withFileTypes: true }); }
    catch { return incomplete(relative(dir), 'Cannot read directory'); }
    if (entries.some(e => e.isFile() && e.name === 'app.json')) {
      app = null;
      if (!isTestApp(dir, () => incomplete(relative(path.join(dir, 'app.json')), 'Cannot read app manifest'))) {
        app = { dir, tables: [], pages:new Map(), extensions:[], roles:new Map(), covered:new Map(), calls:new Map(), count:0 };
        apps.push(app);
      }
    }
    for (const entry of entries) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (!skipDirs.has(entry.name)) visit(full, app, depth + 1);
        continue;
      }
      if (!app || !entry.name.toLowerCase().endsWith('.al')) continue;
      const file = relative(full);
      if (++app.count > 5000) {
        if (app.count === 5001) incomplete(file, 'AL file limit reached');
        continue;
      }
      let source;
      try { source = fs.readFileSync(full, 'utf8'); }
      catch { incomplete(file, 'Cannot read AL file'); continue; }
      if (!/\b(?:(?:table|page|permissionset)(?:extension)?|record|recordref|sourcetable)\b/i.test(source)) continue;
      const { objects, issues } = readObjects(source);
      for (const { line, reason } of issues) incomplete(file, reason, line);
      for (const object of objects) {
        const { name, line, id } = object;
        const execute = new Set();
        const declared = issues.length ? [] : grants(object,execute);
        if (object.kind.startsWith('permissionset')) {
          if (object.incomplete) incomplete(file, 'Incomplete permission set', line);
          const role = object.kind==='permissionset' ? name : 'extension:'+name;
          if (app.roles.has(role)) incomplete(file,'Duplicate permission set',line);
          else {
            const props = object.properties.filter(p=>p[0]==='assignable');
            const assignable = object.kind==='permissionset' && props.length===1 && props[0].join(' ')==='assignable = true';
            app.roles.set(role,{declared,execute,assignable,base:object.base,includes:issues.length?[]:roleIncludes(object)});
          }
          continue;
        }
        if (object.kind === 'table') {
          const props = object.properties.filter(p=>p[0]==='inherentpermissions');
          const inherent = props.length===1 && props[0].length===3 && props[0][1]==='=' &&
            /^[RIMD]{1,4}$/.test(props[0][2]) ? props[0][2] : null;
          app.tables.push({ code:classify(object), file, line, id, name, ...(inherent?{inherent}:{}) });
        }
        if (object.kind==='page')
          app.pages.set(name,app.pages.has(name) || issues.length ? null : pageSource(object));
        const via = new Map(declared);
        for (const call of calls(object)) {
          const use = {operation:call.operation,caller:file,kind:object.kind,object:name,via:via.get(call.name)||''};
          if (object.base) use.base=object.base;
          if (call.name===extensionRec) {
            app.extensions.push({base:object.base,use,via,file,line});
            continue;
          }
          if (!call.name) {
            findings.push({...use,code:'ALDC-PERM-007',file,line});
            continue;
          }
          if (!app.calls.has(call.name)) app.calls.set(call.name,new Map());
          app.calls.get(call.name).set(JSON.stringify(use),use);
        }
      }
    }
  }
  visit(cwd, null, 0);
  // Resolve extensions after all files have been visited. Unknown or ambiguous
  // targets are review items, including pages supplied by another application.
  for (const app of apps) for (const {base,use,via,file,line} of app.extensions) {
    const table = use.kind==='pageextension' ? app.pages.get(base) : base;
    if (table===false) continue;
    if (!table || app.tables.filter(t=>t.name===table).length!==1) {
      findings.push({...use,code:'ALDC-PERM-007',file,line});
      continue;
    }
    use.via=via.get(table)||'';
    if (!app.calls.has(table)) app.calls.set(table,new Map());
    app.calls.get(table).set(JSON.stringify(use),use);
  }
  for (const app of apps) {
    const executors = resolveRoles(app);
    const packages = targets.filter(t=>t.status==='green' && t.package && t.symbols &&
      path.resolve(cwd,t.root,t.project)===path.resolve(app.dir));
    if (packages.length) findings.push(...require('./compiled-symbols').conflicts(app,packages));
    for (const table of app.tables) {
      if (table.code !== 'ALDC-PERM-001') { findings.push(table); continue; }
      const accesses = apps.flatMap(other=>{
        if (other!==app && other.tables.some(t=>t.name===table.name)) return [];
        return [...(other.calls.get(table.name)?.values() || [])].map(c=>({...c,external:app!==other}));
      });
      findings.push(...checkAccess(table,app.covered.get(table.name)||[],accesses,executors));
    }
  }
  return findings;
}

function problems(findings) {
  // An operation missing across the whole app takes priority in short reports.
  const profiles = findings.filter(f=>f.code==='ALDC-PERM-009');
  const blockers = findings.filter(f=>!['ALDC-PERM-002','ALDC-PERM-009'].includes(f.code)).concat(profiles);
  const messages = blockers.slice(0, 10).map(({ code, id, name, file, line, reason,operation,caller,object,inherent,required,variant,bcMajor,role }) => {
    const where = file + (line ? ':' + line : '');
    const subject = id ? 'Table ' + id + ' "' + name + '" (' + where + ')' : where;
    const message = {
      'ALDC-PERM-001': 'No tabledata grant found in this app’s permission sets or extensions. Review the required access and use least privilege.',
      'ALDC-PERM-003': 'Conditional or ambiguous table declaration. Verify the active definition before changing permissions.',
      'ALDC-PERM-004': 'InherentPermissions = '+inherent+' (observed '+(required||'unknown')+'). Confirm access in the actual user and app context.',
      'ALDC-PERM-005': 'Missing declared '+operation+' access or intermediary for '+object+' in '+caller+'.',
      'ALDC-PERM-006': (reason || 'Incomplete table declaration') + '. Review the source and rerun the check.',
      'ALDC-PERM-007': 'Unresolved '+operation+' access in '+object+' ('+caller+'). Verify the target, role and execution path.',
      'ALDC-PERM-008': 'Compiled symbols disagree with the source in '+variant+' BC'+bcMajor+'. Review the target and permissions.',
      'ALDC-PERM-009': 'Role "'+role+'" has no proven '+operation+' path for '+object+' in '+caller+'. Review the intended role combination and runtime behavior.',
    }[code];
    return 'Permissions: ' + code + ' ' + subject + '. ' + message;
  });
  if (blockers.length > 10) {
    const remaining = blockers.length-10;
    const extra = profiles.length ? ' ('+Math.min(remaining,profiles.length)+' ALDC-PERM-009)' : '';
    messages.push('Permissions: ' + remaining + ' more issues'+extra+'.');
  }
  return messages;
}

module.exports = { analyze, problems };
