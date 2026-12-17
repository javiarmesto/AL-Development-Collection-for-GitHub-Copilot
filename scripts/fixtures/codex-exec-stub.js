'use strict';
// A deterministic CLI fixture. No network, no inference. Invoked with real
// worktrees and the exact stdin/argv used by the Codex adapter.
const fs = require('node:fs'), assert = require('node:assert/strict');
const prompt = fs.readFileSync(0,'utf8');
const role = prompt.match(/^ALDC factory role: ([\w-]+)\./)[1];
const args = process.argv.slice(2);
assert.equal(args[0],'exec');
assert.ok(args.includes('--ephemeral') && args.includes('--json'));
assert.equal(args.at(-1),'-');
assert.equal(args[args.indexOf('--sandbox')+1], ['implementer','integrator','cutter','reporter','retro'].includes(role) ? 'workspace-write' : 'read-only');
const plans = '.claude/plans/demo/';
let text = 'Done';
const write = (file,body) => fs.writeFileSync(file,body);
const json = (title,report) => '### '+title+' (JSON)\n\n```json\n'+JSON.stringify(report)+'\n```\n';
switch (role) {
  case 'researcher': text = 'Standard Flow: none'; break;
  case 'implementer': {
    const n = Number(prompt.match(/^id: T-0(\d)/m)[1]);
    write('App/src/T'+n+'.Codeunit.al','codeunit '+(50100+n)+' "Feature '+n+'"\n{\n}\n');
    text = '### Shared File Entries\n- App/src/Demo.PermissionSet.al: codeunit "Feature '+n+'" = X\n\n### Notes\n- none';
    break;
  }
  case 'integrator': {
    const entries = fs.readdirSync('App/src').filter(f=>f.endsWith('.Codeunit.al')).map(f=>'codeunit "Feature '+f[1]+'" = X');
    write('App/src/Demo.PermissionSet.al','permissionset 50149 Demo\n{\n    Assignable = true;\n    Permissions = '+entries.join(',\n        ')+';\n}\n');
    break;
  }
  case 'spec-reviewer':
    text = json('Review-Report',{review:{verdict:'APPROVED',criteria:{met:['AC-01','AC-02','AC-03'],unmet:[]},security:{checks:['write-scope','permission-sets','secrets','event-bypass','table-validation'].map(check=>({check,status:'pass'}))},bcquality:{outcome:'not-applicable'}},findings:[]});
    break;
  case 'validator':
    if (process.env.ALDC_TEST_INTERRUPT) process.exit(1);
    text=json('Validation-Report',{requirements:[{req:'REQ-01',verdict:'covered'}],uncaptured:[],summary:{}}); break;
  case 'reporter':
    write(plans+'demo-complete.md','# Completed\n'+(process.env.ALDC_TEST_SYMBOLS?'Build: see aldc-verify.':'Build: not-run (fixture without compiler).')+'\nTests: not-run (no runner).\nBCQuality: not-run (offline).\n');
    break;
  case 'retro': text='Fixture retrospective'; break;
  default: throw Error('Unexpected role '+role);
}
for (const event of [{type:'thread.started',thread_id:'fixture-'+role},{type:'item.completed',item:{type:'agent_message',text}},{type:'turn.completed',usage:{input_tokens:100,output_tokens:10}}]) console.log(JSON.stringify(event));
