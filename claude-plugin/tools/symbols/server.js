#!/usr/bin/env node
'use strict';
// The queries of symbols.js as an MCP server over stdio, so that roles without a shell can use them.
// JSON-RPC, one message per line. Read-only.
const { query, KINDS, TYPES } = require('./symbols');

const VERSIONS = ['2025-06-18', '2025-03-26', '2024-11-05'];
const text = (description) => ({ type: 'string', description });
const common = {
  type: { type: 'string', enum: Object.values(TYPES), description: 'Object type, when several objects share the name.' },
  project: text('AL project or repository folder, absolute or relative to the workspace. Default: every .alpackages of the workspace. On Codex it is required, absolute.'),
  limit: { type: 'integer', minimum: 1, maximum: 200, description: 'Most results to return. Default 20.' },
};
const tool = (name, description, properties, required = []) => ({ name, description, inputSchema: { type: 'object', properties, required, additionalProperties: false }, annotations: { readOnlyHint: true, openWorldHint: false } });
const TOOLS = [
  tool('find', 'Find Business Central objects by name in the symbol packages: type, ID, name, namespace, app.', { text: text('Part of the object name; * is a wildcard.'), ...common }),
  tool('members', 'Exact fields, event and procedure signatures, keys, enum values, page controls and actions of an object, with what extensions add. Without object, searches match in every object. For the events of a publisher use kind "event".',
    { object: text('Exact object name or ID.'), match: text('Part of the member name; * is a wildcard.'), kind: { type: 'string', enum: KINDS }, ...common }),
  tool('refs', 'What declares a use of an object: related fields, signatures, source pages, extensions, implementations. Counts first, then samples. Code bodies are not covered.', { object: text('Exact object name or ID.'), ...common }, ['object']),
];

function handle({ method, params = {} }) {
  switch (method) {
    case 'initialize': return { protocolVersion: VERSIONS.includes(params.protocolVersion) ? params.protocolVersion : VERSIONS[0], capabilities: { tools: {} }, serverInfo: { name: 'aldc-symbols', version: '1.0.0' } };
    case 'ping': return {};
    case 'tools/list': return { tools: TOOLS };
    case 'tools/call':
      if (!TOOLS.some((t) => t.name === params.name)) throw Object.assign(Error(`Unknown tool: ${params.name}`), { code: -32602 });
      try { return { content: [{ type: 'text', text: query(params.name, params.arguments || {}) }] }; }
      catch (e) { return { content: [{ type: 'text', text: e.message }], isError: true }; }
    default: throw Object.assign(Error(`Method not found: ${method}`), { code: -32601 });
  }
}

/** The reply to one line, or null for a notification or a response. */
function reply(line) {
  let message;
  try { message = JSON.parse(line); } catch { return { jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }; }
  if (!message || typeof message !== 'object' || message.id === undefined || !message.method) return null;
  try { return { jsonrpc: '2.0', id: message.id, result: handle(message) }; }
  catch (e) { return { jsonrpc: '2.0', id: message.id, error: { code: e.code || -32603, message: e.message } }; }
}

function serve() {
  require('readline').createInterface({ input: process.stdin, terminal: false }).on('line', (line) => {
    const out = line.trim() ? reply(line) : null;
    if (out) process.stdout.write(`${JSON.stringify(out)}\n`);
  });
}
if (require.main === module) serve();
module.exports = { reply, serve, TOOLS };
