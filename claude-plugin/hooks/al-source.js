'use strict';

// Lex only the structure needed by the permission check. Quoted tokens keep
// their delimiters so captions and identifiers can never act as keywords.
const namePattern = /^(?:[\p{L}_][\p{L}\p{N}_]*|"(?:[^"]|"")+")$/u;
const declarations = new Set(['table','permissionset','permissionsetextension','page','codeunit','report',
  'xmlport','query','tableextension','pageextension','reportextension']);
function identifier(token) {
  if (!token || !namePattern.test(token)) return null;
  return token.startsWith('"') ? token.slice(1, -1).replaceAll('""', '"') : token;
}

function readObjects(source) {
  const objects = [], issues = [];
  const tokens = /\s+|\/\/[^\r\n]*|\/\*[\s\S]*?(?:\*\/|$)|'(?:''|[^'])*'|"(?:""|[^"])*"|#[^\r\n]*|[\p{L}\p{N}_]+|./gu;
  let line = 1, depth = 0, conditional = 0;
  let current = null, header = null, statement = [], inNamespace = false;
  const issue = (at, reason) => issues.push({ line: at, reason });

  function openObject() {
    if (!header) return;
    const [kind, id, label, ...tail] = header.words;
    const name = identifier(label);
    const extension = kind.endsWith('extension');
    const validTail = extension
      ? tail[0] === 'extends' && tail.length >= 2 && tail.length % 2 === 0 &&
        tail.slice(1).every((s, i) => i % 2 ? s === '.' : identifier(s))
      : !tail.length || (kind==='codeunit' && tail[0]==='implements' && tail.length>=2 &&
          tail.length%2===0 && tail.slice(1).every((s,i)=>i%2 ? s==='.' || s===',' : identifier(s)));
    if (!name || !/^\d+$/.test(id) || !validTail) {
      issue(header.line, 'Malformed ' + kind + ' declaration');
      return;
    }
    current = { kind, id, name, line: header.line, conditional: header.conditional, properties: [], body: [] };
    // A qualified reference cannot be resolved safely by its last segment.
    if (extension) current.base = tail.length===2 ? identifier(tail[1]) : null;
    objects.push(current);
  }

  for (const match of source.matchAll(tokens)) {
    const raw = match[0], at = line;
    if (/[\r\n]/.test(raw)) line += raw.match(/\r\n?|\n/g).length;
    if (/^\s/.test(raw) || raw.startsWith('//')) continue;
    if (raw.startsWith('/*')) {
      if (!raw.endsWith('*/') || raw.length < 4) issue(at, 'Unterminated block comment');
      continue;
    }
    if (raw === "'" || raw === '"') {
      issue(at, 'Unterminated quoted token');
      break;
    }
    const word = raw.toLowerCase();
    if (word.startsWith('#')) {
      if (/^#\s*(?:region|endregion|pragma)\b/.test(word)) continue;
      if (!conditional && /^#\s*(?:else|elif|elseif)\b/.test(word)) issue(at, 'Unmatched conditional branch');
      if (/^#\s*if\b/.test(word)) conditional++;
      if (/^#\s*endif\b/.test(word)) {
        if (conditional) conditional--;
        else issue(at, 'Unmatched #endif');
      }
      if (current) current.conditional = true;
      if (header) header.conditional = true;
      continue;
    }
    if (!depth && !header && (word === 'namespace' || word === 'using')) inNamespace = true;
    if (inNamespace) {
      if (word === ';') inNamespace = false;
      else if (word === '{') issue(at, 'Malformed namespace or using directive');
      continue;
    }
    if (current && !current.kind.startsWith('permissionset')) {
      if (conditional) (current.conditionalTokens ??= new Set()).add(current.body.length);
      current.body.push(word);
    }
    if (word === '{') {
      if (depth === 0) openObject();
      // A broken object boundary could otherwise hide a second declaration,
      // or make a damaged permission set supply a grant.
      if (depth === 1 && current && (current.kind.startsWith('permissionset') ||
          statement.includes('tabletype') || declarations.has(statement[0]))) current.incomplete = true;
      header = null;
      statement = [];
      depth++;
    } else if (word === '}') {
      if (!depth) { issue(at, 'Unexpected closing brace'); continue; }
      if (--depth === 0 && current) {
        if (statement.length) current.incomplete = true;
        current = null;
      }
      statement = [];
    } else if (depth === 0) {
      if (word === ';') {
        if (header) issue(header.line, 'Incomplete object header');
        header = null;
      } else if (header) header.words.push(word);
      else if (declarations.has(word))
        header = { words: [word], line: at, conditional: conditional !== 0 };
    } else if (depth === 1 && current) {
      if (word === ';') {
        if (['tabletype','permissions','inherentpermissions','sourcetable','sourcetabletemporary',
          'includedpermissionsets','excludedpermissionsets','assignable'].includes(statement[0]))
          current.properties.push(statement);
        else if (statement.includes('tabletype')) current.incomplete = true;
        statement = [];
      } else {
        const rights = ['permissions','inherentpermissions'].includes(statement[0]) && statement.at(-1)==='=';
        statement.push(rights && /^[rimd]+$/i.test(raw) ? raw : word);
      }
    }
  }
  if (current) current.incomplete = true;
  else if (header || depth) issue(header?.line || line, 'Incomplete AL object');
  if (conditional) issue(line, 'Unbalanced conditional directives');
  return { objects, issues };
}

module.exports = { readObjects, identifier };
