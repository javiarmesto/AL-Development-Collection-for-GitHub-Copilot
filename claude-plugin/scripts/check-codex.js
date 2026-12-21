#!/usr/bin/env node
'use strict';
// Backwards-compatible standalone command for the three-client delivery check.
const path = require('node:path');
const evidence = require('../hooks/evidence');
const {check} = require('./check-delivery');

if (require.main === module) {
  try {
    const args = process.argv.slice(2);
    const options = {};
    for(let i=0;i<args.length;i+=2) {
      if (!['--project','--base','--req'].includes(args[i]) || !args[i+1]) throw Error('Expected --project DIR [--base REF] [--req NAME]');
      options[args[i]]=args[i+1];
    }
    const root = path.resolve(options['--project'] || '.');
    const details = {};
    const problems = check(root,options['--base'],options['--req'],details);
    if (!details.build) problems.push(...evidence.inspect(root,details));
    console.log(JSON.stringify({ok:!problems.length,...details,problems},null,2));
    if (problems.length) process.exitCode = 1;
  } catch(e) { console.error(e.message); process.exitCode=3; }
}
module.exports = {check};
