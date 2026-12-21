#!/usr/bin/env node
'use strict';
// Explicit opt-in. Hooks only consume receipts, never execute a project command.
const path = require('node:path');
const {parseArgs} = require('node:util');
const {capture} = require('../hooks/build-evidence');
try {
  const {values} = parseArgs({options:Object.fromEntries(['project','root','variant','verify'].map(k=>[k,{type:'string'}]))});
  if (!values.verify || !values.variant) throw Error('Expected --verify SCRIPT --variant NAME [--project DIR] [--root GRAPH]');
  const results = capture(path.resolve(values.project || '.'),values.root || '.',values.variant,values.verify);
  console.log(JSON.stringify(results,null,2));
  if (results.some(r=>r.status!=='green')) process.exitCode = 1;
} catch (e) { console.error(e.message); process.exitCode = 3; }
