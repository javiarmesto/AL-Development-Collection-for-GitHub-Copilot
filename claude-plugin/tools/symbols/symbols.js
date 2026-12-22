#!/usr/bin/env node
'use strict';
// AL symbol queries over the packages in .alpackages, with short answers. Each .app carries a
// SymbolReference.json; this flattens it once into an index (cached by content hash, outside the
// project) and answers three questions: which objects exist, what an object offers, and who
// mentions it. Node only: no dependencies, no compiler, no server, read-only on the project.
//   node symbols.js find <text> [--type Table]
//   node symbols.js members [object] [--match text] [--kind field|event|procedure|key|value|control|action]
//   node symbols.js refs <object> [--type Table]
//   common: [--project folder] [--limit n]
// What it cannot see: code bodies (where an event fires) and the project's own AL source.
const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');
const zlib = require('zlib');

const INDEX_VERSION = 1; // raise it when the index format or its content changes
const LIMIT = 20, MAX_LIMIT = 200, MAX_CHARS = 16000, MAX_LINE = 1200, MAX_JSON = 480 * 1024 * 1024;
const KINDS = ['field', 'event', 'procedure', 'key', 'value', 'control', 'action'];
const PLURAL = { field: 'fields', event: 'events', procedure: 'procedures', key: 'keys', value: 'values', control: 'controls', action: 'actions' };
const TYPES = { Tables: 'Table', Codeunits: 'Codeunit', Pages: 'Page', Reports: 'Report', Queries: 'Query', XmlPorts: 'XmlPort', EnumTypes: 'Enum', Interfaces: 'Interface',
  TableExtensions: 'TableExtension', PageExtensions: 'PageExtension', ReportExtensions: 'ReportExtension', EnumExtensionTypes: 'EnumExtension', PageCustomizations: 'PageCustomization',
  PermissionSets: 'PermissionSet', PermissionSetExtensions: 'PermissionSetExtension', ControlAddIns: 'ControlAddIn', Profiles: 'Profile', ProfileExtensions: 'ProfileExtension' };
const lower = (s) => String(s).toLowerCase();
const fail = (message) => { throw Object.assign(Error(message), { expected: true }); };

// ---------------------------------------------------------------- package -> SymbolReference.json

/** One entry of the ZIP inside an .app (a header precedes it), or null. */
function zipEntry(buf, wanted) {
  const start = buf.indexOf('PK\x03\x04', 0, 'latin1');
  const end = buf.lastIndexOf('PK\x05\x06', buf.length, 'latin1');
  if (start < 0 || end < 0) return null;
  const directory = buf.readUInt32LE(end + 16);
  // Offsets count from the ZIP's first byte; some writers count from the file's.
  const base = buf.readUInt32LE(directory + start) === 0x02014b50 ? start : 0;
  let at = directory + base;
  for (let i = buf.readUInt16LE(end + 10); i > 0; i--) {
    if (buf.readUInt32LE(at) !== 0x02014b50) return null;
    const nameLength = buf.readUInt16LE(at + 28);
    if (wanted(buf.toString('utf8', at + 46, at + 46 + nameLength))) {
      const local = buf.readUInt32LE(at + 42) + base;
      const from = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28);
      const data = buf.subarray(from, from + buf.readUInt32LE(at + 20));
      return buf.readUInt16LE(at + 10) ? zlib.inflateRawSync(data, { maxOutputLength: MAX_JSON }) : data;
    }
    at += 46 + nameLength + buf.readUInt16LE(at + 30) + buf.readUInt16LE(at + 32);
  }
  return null;
}

function symbolReference(buf, nested = false) {
  const raw = zipEntry(buf, (n) => n === 'SymbolReference.json');
  if (raw) return JSON.parse(raw.toString('utf8').replace(/^\uFEFF/, '').replace(/\0+$/, ''));
  const inner = nested ? null : zipEntry(buf, (n) => /\.app$/i.test(n)); // ready-to-run packages wrap the app
  if (inner) return symbolReference(inner, true);
  return fail('no readable SymbolReference.json');
}

// ---------------------------------------------------------------- SymbolReference.json -> index

const properties = (o) => Object.fromEntries((o.Properties || []).map((p) => [p.Name, p.Value]));
const quoted = (names) => names.map((n) => `"${n}"`).join(', ');
/** "#<app id>#Name" (another app's object) -> "Name"; a namespace prefix is dropped too. */
const plainName = (s) => String(s || '').replace(/^#[0-9a-f]+#/i, '').replace(/^(?:Microsoft|System)(?:\.\w+)+\.(?=\S)/, '');

function typeText(t, refs) {
  if (!t) return '';
  let text = t.Name;
  if (t.Subtype?.Name) {
    const name = plainName(t.Subtype.Name);
    refs?.add(`${lower(t.Name) === 'record' ? 'table' : lower(t.Name)}|${lower(name)}`);
    text += ` "${name}"`;
  }
  if (t.OptionMembers?.length) text += ` (${t.OptionMembers.join(',')})`;
  if (t.TypeArguments?.length) text += ` of [${t.TypeArguments.map((a) => typeText(a, refs)).join(', ')}]`;
  if (t.ArrayDimensions?.length) text = `array[${t.ArrayDimensions.join(',')}] of ${text}`;
  return t.Temporary ? `${text} temporary` : text;
}

/** Tables a TableRelation points to, leaving out what its conditions and filters mention. */
function relationTables(relation) {
  const refs = new Set();
  let depth = 0;
  for (const [token] of String(relation).matchAll(/(?:"[^"]*"|\w+)(?:\s*\.\s*(?:"[^"]*"|\w+))*|[()]/g)) {
    if (token === '(') depth++;
    else if (token === ')') depth--;
    else if (!depth && !/^(if|else|where)$/i.test(token)) {
      const parts = token.match(/"[^"]*"|\w+/g).map((p) => p.replace(/"/g, ''));
      // With a namespace, the table is the last part or the one before it (Table.Field).
      for (const name of /^(microsoft|system)$/i.test(parts[0]) && parts.length > 2 ? parts.slice(-2) : parts.slice(0, 1)) refs.add(`table|${lower(name)}`);
    }
  }
  return refs;
}

/** { app, objects: [[type, id, name, namespace, target, source, flags, refs]], members: [[object, kind, name, text, refs]] } */
function buildIndex(reference) {
  const objects = [], members = [];
  const obsolete = (p) => (p.ObsoleteState && !/^(no|0)$/i.test(p.ObsoleteState) ? ` OBSOLETE ${p.ObsoleteState}` : '');
  const controls = (list, at, kind) => {
    for (const c of list || []) {
      if (c.Name) members.push([at, kind, c.Name, `"${c.Name}"${properties(c).SourceExpression ? ` = ${properties(c).SourceExpression}` : ''}`, []]);
      controls(c.Controls, at, 'control');
      controls(c.Actions, at, 'action');
    }
  };
  const walk = (node, namespace) => {
    for (const n of node.Namespaces || []) walk(n, namespace ? `${namespace}.${n.Name}` : n.Name);
    for (const [list, type] of Object.entries(TYPES)) for (const o of node[list] || []) {
      if (!o?.Name) continue;
      const p = properties(o), at = objects.length;
      const interfaces = (o.ImplementedInterfaces || []).map((i) => plainName(i?.Name ?? i));
      objects.push([type, o.Id ?? '', o.Name, namespace, plainName(o.TargetObject || o.Target), p.SourceTable || '',
        `${/internal/i.test(p.Access) ? ' INTERNAL' : ''}${interfaces.length ? ` implements ${quoted(interfaces)}` : ''}${obsolete(p)}`, interfaces.map((i) => `interface|${lower(i)}`)]);
      for (const f of o.Fields || []) {
        const q = properties(f), refs = q.TableRelation ? relationTables(q.TableRelation) : new Set();
        const relation = (q.TableRelation || '').replace(/\s+/g, ' ');
        members.push([at, 'field', f.Name, `${f.Id} "${f.Name}" ${typeText(f.TypeDefinition, refs)}${q.FieldClass && q.FieldClass !== 'Normal' ? ` ${q.FieldClass}` : ''}${relation ? ` -> ${relation.length > 200 ? `${relation.slice(0, 200)}…` : relation}` : ''}${obsolete(q)}`, [...refs]]);
      }
      for (const k of o.Keys || []) members.push([at, 'key', k.Name, `${k.Name} (${quoted(k.FieldNames || [])})`, []]);
      for (const v of o.Values || []) members.push([at, 'value', v.Name, `${v.Ordinal ?? 0} "${v.Name}"`, []]);
      controls(o.Controls, at, 'control');
      controls(o.Actions, at, 'action');
      for (const change of o.ControlChanges || []) controls(change.Controls, at, 'control');
      for (const change of o.ActionChanges || []) controls(change.Actions, at, 'action');
      for (const m of o.Methods || []) {
        const refs = new Set(), attributes = m.Attributes || [];
        const event = attributes.find((a) => /^(Integration|Business|Internal)Event$/.test(a.Name));
        const signature = `${m.Name}(${(m.Parameters || []).map((x) => `${x.IsVar ? 'var ' : ''}${x.Name}: ${typeText(x.TypeDefinition, refs)}`).join('; ')})${m.ReturnTypeDefinition ? `: ${typeText(m.ReturnTypeDefinition, refs)}` : ''}`;
        const sender = event && /^(true|1)$/i.test(event.Arguments?.[0]?.Value ?? '') ? ' +sender' : '';
        const scope = event ? '' : m.IsLocal ? 'local ' : m.IsInternal ? 'internal ' : m.IsProtected ? 'protected ' : '';
        members.push([at, event ? 'event' : 'procedure', m.Name, `${event ? `[${event.Name}${sender}] ` : scope}${signature}${attributes.some((a) => a.Name === 'Obsolete') ? ' OBSOLETE' : ''}`, [...refs]]);
      }
    }
  };
  walk(reference, '');
  return { app: { id: reference.AppId || '', name: reference.Name || '', publisher: reference.Publisher || '', version: reference.Version || '' }, objects, members };
}

// ---------------------------------------------------------------- cache

const cacheFolder = () => process.env.ALDC_SYMBOLS_CACHE
  || path.join(process.env.LOCALAPPDATA || process.env.XDG_CACHE_HOME || path.join(os.homedir(), '.cache'), 'aldc', 'symbols');
const loaded = new Map(); // file path -> { stamp, index }

function indexOf(file) {
  const { size, mtimeMs } = fs.statSync(file), stamp = `${size}:${mtimeMs}`;
  if (loaded.get(file)?.stamp === stamp) return loaded.get(file).index; // a rebuilt package has another stamp
  const buf = fs.readFileSync(file), folder = cacheFolder();
  const cached = path.join(folder, `v${INDEX_VERSION}-${crypto.createHash('sha256').update(buf).digest('hex').slice(0, 32)}.json`);
  let index = null;
  try {
    index = JSON.parse(fs.readFileSync(cached, 'utf8'));
    if (!Array.isArray(index.objects) || !Array.isArray(index.members)) index = null;
  } catch { /* absent or damaged: build it again */ }
  if (!index) {
    index = buildIndex(symbolReference(buf));
    try { // the cache only saves time: a folder that cannot be written is not an error
      fs.mkdirSync(folder, { recursive: true });
      const temporary = `${cached}.${process.pid}.tmp`;
      fs.writeFileSync(temporary, JSON.stringify(index));
      fs.renameSync(temporary, cached);
    } catch { /* go on without it */ }
  }
  loaded.set(file, { stamp, index });
  return index;
}

// ---------------------------------------------------------------- project -> packages

/** A git worktree has no .alpackages (it is ignored by git): its main checkout does. */
function mainCheckout(folder) {
  for (let at = folder; ; at = path.dirname(at)) {
    const git = path.join(at, '.git');
    if (fs.existsSync(git)) {
      if (fs.statSync(git).isDirectory()) return null;
      const m = fs.readFileSync(git, 'utf8').match(/^gitdir:\s*(.+?)[\\/]\.git[\\/]worktrees[\\/]/m);
      return m ? path.join(path.resolve(at, m[1]), path.relative(at, folder)) : null;
    }
    if (path.dirname(at) === at) return null;
  }
}

function packageFiles(root) {
  const files = [];
  const visit = (folder, depth) => {
    let entries;
    try { entries = fs.readdirSync(folder, { withFileTypes: true }); } catch { return; }
    const own = path.basename(folder) === '.alpackages' || folder === root;
    for (const e of entries) {
      if (own && e.isFile() && /\.app$/i.test(e.name)) files.push(path.join(folder, e.name));
      else if (e.isDirectory() && depth < 4 && (e.name === '.alpackages' || !/^(\.|node_modules$)/.test(e.name))) visit(path.join(folder, e.name), depth + 1);
    }
  };
  visit(root, 0);
  // App and Test usually hold copies of the same packages: read each file name once, the last one written.
  const once = new Map();
  for (const file of files) {
    const name = lower(path.basename(file)), { mtimeMs } = fs.statSync(file);
    if (!(once.get(name)?.mtimeMs >= mtimeMs)) once.set(name, { file, mtimeMs });
  }
  return [...once.values()].map((f) => f.file);
}

const newer = (a, b) => a.localeCompare(b, 'en', { numeric: true }) > 0;

function load(project) {
  const workspace = process.env.COPILOT_SESSION_CWD || process.env.CLAUDE_PROJECT_DIR || process.cwd();
  // Codex starts the server in the plugin's folder and does not say which folder is open.
  if (path.resolve(workspace) === path.resolve(__dirname, '..', '..') && !path.isAbsolute(project || '')) fail('This host does not tell the server which folder is open: pass project with the absolute path of the AL project or repository.');
  const root = path.resolve(workspace, project || '.');
  if (!fs.existsSync(root)) fail(`Folder not found: ${root}`);
  let files = packageFiles(root);
  const main = files.length ? null : mainCheckout(root);
  if (main) files = packageFiles(main);
  if (!files.length) fail(`No symbol packages: there is no .alpackages/*.app under ${root}. Download the symbols, or pass the AL project's folder as project.`);
  const apps = new Map(), notes = [], versions = new Map();
  for (const file of files) {
    let index;
    try { index = indexOf(file); } catch (e) { notes.push(`Not indexed: ${path.basename(file)} (${e.message}).`); continue; }
    const id = index.app.id || index.app.name;
    versions.set(id, (versions.get(id) || new Set()).add(index.app.version));
    if (!apps.has(id) || newer(index.app.version, apps.get(id).app.version)) apps.set(id, index);
  }
  if (!apps.size) fail(`None of the ${files.length} packages under ${root} could be read. ${notes.join(' ')}`);
  for (const [id, found] of versions) if (found.size > 1) notes.push(`${apps.get(id).app.name}: versions ${[...found].join(', ')} found, answered from ${apps.get(id).app.version}. Pass project to choose one App or Test folder.`);
  const objects = [...apps.values()].flatMap((index) => index.objects.map(([type, id, name, namespace, target, source, flags, refs], at) => ({ index, at, type, id, name, namespace, target, source, flags, refs })));
  return { apps: [...apps.values()], objects, notes };
}

// ---------------------------------------------------------------- queries

const matcher = (text) => {
  const t = lower(text || '').replace(/^"|"$/g, '').trim();
  if (!t.includes('*')) return (s) => lower(s).includes(t);
  const re = new RegExp(`^${t.split('*').map((x) => x.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*')}$`);
  return (s) => re.test(lower(s));
};
const wantedType = (type) => {
  if (!type) return () => true;
  const known = Object.values(TYPES).find((t) => lower(t) === lower(type));
  if (!known) fail(`Unknown type "${type}". Use one of: ${Object.values(TYPES).join(', ')}.`);
  return (o) => o.type === known;
};
const label = (o, db) => {
  const source = o.source && (db.objects.find((t) => t.type === 'Table' && String(t.id) === String(o.source))?.name ?? o.source);
  return `${o.type} ${o.id === '' ? '' : `${o.id} `}"${o.name}"${o.target ? ` extends "${o.target}"` : ''}${source ? ` source "${source}"` : ''}${o.flags}${o.namespace ? ` · ${o.namespace}` : ''} · ${o.index.app.name}`;
};
const clip = (line) => (line.length > MAX_LINE ? `${line.slice(0, MAX_LINE)}… (cut, ${line.length} characters)` : line);
const footer = (db) => `Searched ${db.apps.map((i) => `${i.app.name} ${i.app.version}`).join(', ')}. The project's own AL source is not included: use LSP or Grep for it.`;

function resolve(db, object, type) {
  const name = lower(object).replace(/^"|"$/g, '').trim(), ofType = wantedType(type);
  const hits = db.objects.filter((o) => ofType(o) && (lower(o.name) === name || String(o.id) === name));
  if (hits.length) return hits;
  const like = db.objects.filter((o) => ofType(o) && lower(o.name).includes(name)).slice(0, 5).map((o) => `${o.type} "${o.name}"`);
  return fail(`No ${type || 'object'} named "${object}" in the symbols.${like.length ? ` Similar: ${like.join(', ')}.` : ''} ${footer(db)}`);
}

function find(db, { text, type, limit }) {
  if (!text && !type) fail('Pass text, type or both.');
  const ofType = wantedType(type), match = matcher(text), t = lower(text || '').replace(/["*]/g, '');
  const rank = (o) => (lower(o.name) === t ? 0 : lower(o.name).startsWith(t) ? 1 : 2);
  const hits = db.objects.filter((o) => ofType(o) && match(o.name)).sort((a, b) => rank(a) - rank(b));
  if (!hits.length) return [`0 objects. ${footer(db)}`];
  return [...hits.slice(0, limit).map((o) => label(o, db)), ...(hits.length > limit ? [`${limit} of ${hits.length}: narrow text or type, or raise limit.`] : [])];
}

function members(db, { object, type, match, kind, limit }) {
  if (!object && !match) fail('Pass object, match or both.');
  if (kind && !KINDS.includes(kind)) fail(`Unknown kind "${kind}". Use one of: ${KINDS.join(', ')}.`);
  let objects = object ? resolve(db, object, type) : db.objects.filter(wantedType(type));
  // What an extension adds belongs to the object it extends.
  if (object) objects = [...objects, ...db.objects.filter((e) => e.target && objects.some((o) => e.type.startsWith(o.type) && e.type !== o.type && lower(e.target) === lower(o.name)))];
  const wanted = matcher(match), groups = new Map(objects.map((o) => [o, []])), byIndex = new Map();
  for (const o of objects) byIndex.set(o.index, (byIndex.get(o.index) || new Map()).set(o.at, o));
  let hidden = 0, total = 0;
  for (const [index, at] of byIndex) for (const m of index.members) {
    const o = at.get(m[0]);
    if (!o || (kind && m[1] !== kind) || (match && !wanted(m[2]))) continue;
    if (/^(local|internal) /.test(m[3]) && m[1] === 'procedure') { hidden++; continue; } // not callable from another app
    groups.get(o).push(m); total++;
  }
  const out = [];
  let left = limit;
  for (const [o, list] of groups) {
    if (!left || !list.length) continue;
    out.push(`# ${label(o, db)}`);
    if (object && !kind && !match) out.push(KINDS.map((k) => [k, list.filter((m) => m[1] === k).length]).filter(([, n]) => n).map(([k, n]) => `${n} ${PLURAL[k]}`).join(', '));
    for (const m of list.slice(0, left)) out.push(clip(`${m[1]} ${m[3]}`));
    left -= Math.min(left, list.length);
  }
  if (!total) out.push(`0 members${match ? ` matching "${match}"` : ''} in ${object ? objects.slice(0, 3).map((o) => label(o, db)).join(' | ') : `${db.objects.length} objects`}. ${footer(db)}`);
  if (total > limit) out.push(`${limit} of ${total}: narrow with match or kind, or raise limit.`);
  if (hidden) out.push(`${hidden} local or internal procedures left out: another app cannot call them.`);
  if (total && kind === 'event') out.push('Declaration order, not firing order: where an event fires is in the source, not in the symbols.');
  if (object && (kind === 'event' || !total) && objects.some((o) => /^(Table|Page)$/.test(o.type))) out.push('Tables and pages also have trigger events (OnAfterInsertEvent, OnBeforeValidateEvent, OnAfterActionEvent…): the platform raises them and symbols do not list them.');
  return out;
}

function refs(db, { object, type, limit }) {
  const targets = resolve(db, object, type), keys = new Set(targets.map((o) => `${lower(o.type)}|${lower(o.name)}`));
  const tables = new Set(targets.filter((o) => o.type === 'Table').map((o) => String(o.id)));
  const groups = { 'fields related to it': [], 'procedures with it in the signature': [], 'events with it in the signature': [], 'pages with it as source': [], 'extensions of it': [], 'implementations of it': [] };
  for (const o of db.objects) {
    if (o.source && tables.has(String(o.source))) groups['pages with it as source'].push(label(o, db));
    if (o.target && targets.some((t) => o.type !== t.type && o.type.startsWith(t.type) && lower(o.target) === lower(t.name))) groups['extensions of it'].push(label(o, db));
    if (o.refs.some((r) => keys.has(r))) groups['implementations of it'].push(label(o, db));
  }
  const names = new Map(db.apps.map((index) => [index, []]));
  for (const o of db.objects) names.get(o.index)[o.at] = o;
  for (const index of db.apps) for (const [at, kind, , text, used] of index.members) {
    if (!used.some((r) => keys.has(r))) continue;
    const o = names.get(index)[at], group = kind === 'field' ? 'fields related to it' : kind === 'event' ? 'events with it in the signature' : 'procedures with it in the signature';
    groups[group].push(`${o.type} "${o.name}" · ${text}`);
  }
  const found = Object.entries(groups).filter(([, list]) => list.length), each = Math.max(1, Math.floor(limit / (found.length || 1)));
  const out = [`# ${targets.map((o) => label(o, db)).join(' | ')}`];
  for (const [name, list] of found) out.push(`## ${name}: ${list.length > each ? `${each} of ${list.length}` : list.length}`, ...list.slice(0, each).map((l) => (l.length > 240 ? `${l.slice(0, 240)}…` : l)));
  if (!found.length) out.push(`0 references. ${footer(db)}`);
  out.push('Declarations only: uses inside code bodies are not in the symbols.');
  return out;
}

const QUERIES = { find, members, refs };

/** One query, as text. Throws an Error with expected: true for what the caller can put right. */
function query(name, input = {}) {
  if (!Object.hasOwn(QUERIES, name)) fail(`Unknown query "${name}". Use find, members or refs.`);
  for (const key of ['object', 'text', 'match', 'type', 'kind', 'project']) if (input[key] !== undefined && typeof input[key] !== 'string') fail(`${key} must be text.`);
  if (name === 'refs' && !input.object) fail('Pass object.');
  const limit = Math.min(MAX_LIMIT, Math.max(1, Math.trunc(Number(input.limit ?? LIMIT)) || LIMIT));
  const db = load(input.project), lines = [...QUERIES[name](db, { ...input, limit }), ...db.notes];
  let size = 0;
  const kept = lines.filter((l) => (size += l.length + 1) <= MAX_CHARS);
  if (kept.length < lines.length) kept.push(`Answer cut at ${MAX_CHARS} characters (${lines.length - kept.length} lines left out): narrow the query.`);
  return kept.join('\n');
}

if (require.main === module) {
  const [name, ...rest] = process.argv.slice(2), input = {};
  for (let i = 0; i < rest.length; i++) {
    if (rest[i].startsWith('--')) input[rest[i].slice(2)] = rest[++i];
    else input[name === 'find' ? 'text' : 'object'] = rest[i];
  }
  try { console.log(query(name, input)); }
  catch (e) { console.error(e.expected ? e.message : e.stack); process.exitCode = 1; }
}
module.exports = { query, buildIndex, symbolReference, relationTables, KINDS, TYPES, INDEX_VERSION };
