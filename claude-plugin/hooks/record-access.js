'use strict';
const {identifier} = require('./al-source');

const operations = new Map([
  ...['get','getbysystemid','find','findset','findfirst','findlast','next','isempty','count','calcfields','calcsums'].map(k=>[k,'R']),
  ['insert','I'],['modify','M'],['modifyall','M'],['rename','M'],['delete','D'],['deleteall','D'],
]);

const extensionRec = Symbol('extension Rec');
function pageSource(object) {
  const properties = name=>object.properties.filter(p=>p[0]===name);
  const [source,...extra] = properties('sourcetable');
  const [temporary,...duplicates] = properties('sourcetabletemporary');
  if (!source || source.length!==3 || extra.length || duplicates.length || object.incomplete ||
      object.conditional && object.body.some((word,i)=>['sourcetable','sourcetabletemporary'].includes(word) &&
        [i,i+1,i+2].some(pos=>object.conditionalTokens?.has(pos)))) return null;
  if (temporary) {
    if (temporary.length!==3 || !['true','false'].includes(temporary[2])) return null;
    if (temporary[2]==='true') return object.conditional ? null : false;
  }
  return identifier(source[2]);
}

// Resolve uses after scanning the whole object. Globals can follow a trigger,
// and a local buffer can shadow one without changing any other method.
function calls(object) {
  const body = object.body, uses = [], out = [];
  const globals = new Map();
  if (object.kind==='table') globals.set('rec',object.name);
  if (object.kind==='page') globals.set('rec',pageSource(object));
  if (['tableextension','pageextension'].includes(object.kind)) globals.set('rec',extensionRec);
  let aliases = globals, depth = 0;
  for (let i=0;i<body.length;i++) {
    const token = body[i];
    if (token==='procedure' || token==='trigger') { aliases = new Map(); depth = 0; }
    if (token==='begin' || token==='case') depth++;
    if (token==='end' && depth && --depth===0) aliases = globals;
    const name = identifier(token);
    if (!name) continue;
    if (body[i+1]===':' && body[i+2]==='recordref') aliases.set(name,null);
    if (body[i+1]===':' && body[i+2]==='record') {
      const uncertain = body[i+4]==='.' || (object.conditionalTokens &&
        [i,i+1,i+2,i+3,i+4].some(pos=>object.conditionalTokens.has(pos)));
      // null needs review. false denotes a proven temporary alias.
      aliases.set(name,uncertain ? null : body[i+4]==='temporary' ? false : identifier(body[i+3]));
    }
    if (body[i+1]!=='.') continue;
    const op = operations.get(body[i+2]);
    if (!op || !['(',';',')',',','=','<','>','+','-','*','/','then','do','until',
      'and','or','xor','else','end','of','in',']'].includes(body[i+3])) continue;
    uses.push({aliases,name,operation:op});
  }
  for (const {aliases,name,operation} of uses) {
    const table = aliases.has(name) ? aliases.get(name) : globals.get(name);
    if (table!==undefined && table!==false) out.push({name:table,operation});
  }
  return out;
}

function checkAccess(table, grants, accesses, executors = new Map()) {
  const issues = [], context = new Set();
  for (const {operation,via,caller,kind,object,external,base} of accesses) {
    const entry = base ? kind.replace(/extension$/,'')+':'+base : kind+':'+object;
    const indirect = operation.toLowerCase();
    const mediated = grants.filter(g=>g.rights.includes(indirect) && via.toLowerCase().includes(indirect));
    const covered = new Set(grants.filter(g=>g.rights.includes(operation)).map(g=>g.role));
    for (const g of mediated) if (g.execute.has(entry)) covered.add(g.role);
    if (!external && covered.size) {
      for (const role of executors.get(entry)||[]) {
        if (covered.has(role)) continue;
        if (table.inherent?.includes(operation)) context.add(operation);
        else issues.push({...table,code:'ALDC-PERM-009',role,operation,caller,object});
      }
      continue;
    }
    if (!external && table.inherent?.includes(operation)) { context.add(operation); continue; }
    issues.push({...table,code:external || mediated.length?'ALDC-PERM-007':'ALDC-PERM-005',operation,caller,object});
  }
  if (context.size || (table.inherent && !grants.length && !issues.length))
    issues.push({...table,code:'ALDC-PERM-004',required:[...context].join('')});
  if (!grants.length && !table.inherent) issues.unshift(table);
  return issues;
}
module.exports = {calls,checkAccess,pageSource,extensionRec};
