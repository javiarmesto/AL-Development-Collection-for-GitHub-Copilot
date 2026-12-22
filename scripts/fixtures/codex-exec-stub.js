'use strict';
// A deterministic CLI fixture. No network, no inference. Invoked with real
// worktrees and the exact stdin/argv used by the Codex adapter.
const fs = require('node:fs'), assert = require('node:assert/strict');
if (process.argv[2]==='sandbox') {
  assert.deepEqual(process.argv.slice(3,6),['-c','sandbox_mode="workspace-write"','--']);
  fs.copyFileSync('input','output',fs.constants.COPYFILE_EXCL);
  process.exit(0);
}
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
    if (process.env.ALDC_TEST_EXTRA_OBJECT && prompt.includes('Fix this and change nothing else')) {
      assert.match(prompt,/Work within these integrated AL paths/);
      assert.match(prompt,/App\/src\/Demo\.PermissionSet\.al/);
      if (process.env.ALDC_TEST_EXTRA_OBJECT==='criteria') {
        assert.match(prompt,/criteria\.md are read-only/);
        write(plans+'tickets/criteria.md','Replaced in error');
        break;
      }
      write('App/src/Extra.PermissionSet.al','permissionset 50148 Extra { Assignable = false; }');
      break;
    }
    const entries = fs.readdirSync('App/src').filter(f=>f.endsWith('.Codeunit.al')).map(f=>'codeunit "Feature '+f[1]+'" = X');
    write('App/src/Demo.PermissionSet.al','permissionset 50149 Demo\n{\n    Assignable = true;\n    Permissions = '+entries.join(',\n        ')+';\n}\n');
    break;
  }
  case 'preflight':
    text=JSON.stringify({claims:[{line:1,quote:'Build three features.',status:'covered',req:'REQ-01',ac:'AC-01',proof:'first',why:'The criterion covers the feature.'}],context:[]});
    break;
  case 'spec-reviewer': {
    // Both verdicts pass the structural review check. The correction tests
    // must reach the integrator to exercise the approved-input/scope guards.
    const review={
      security:{checks:['write-scope','permission-sets','secrets','event-bypass','table-validation'].map(check=>({check,status:'pass'}))},
      bcquality:{outcome:'not-applicable',provider:{executed:false,execution:'not-run'},articles:[],'skills-run':[]}
    };
    text = process.env.ALDC_TEST_EXTRA_OBJECT
      ? json('Review-Report',{review:{...review,verdict:'NEEDS_REVISION'},findings:[{severity:'major',message:'Extract a shared permission set'}]})
      : json('Review-Report',{review:{...review,verdict:'APPROVED',criteria:{met:['AC-01','AC-02','AC-03'],unmet:[]}},findings:[]});
    break;
  }
  case 'validator':
    if (process.env.ALDC_TEST_INTERRUPT) process.exit(1);
    text=json('Validation-Report',{requirements:[{req:'REQ-01',verdict:'covered',parts:[1,2,3].map(n=>({
      part:'Feature '+n,quote:'Build three features',criteria:['AC-0'+n],status:'met',evidence:'Object declared',
      code:[{file:'App/src/T'+n+'.Codeunit.al',snippet:'codeunit '+(50100+n)}]
    }))}],uncaptured:[],summary:{}}); break;
  case 'reporter':
    write(plans+'demo-complete.md','# Completed\n'+(process.env.ALDC_TEST_SYMBOLS?'Build: see aldc-verify.':'Build: not-run (fixture without compiler).')+'\nTests: not-run (no runner).\nBCQuality: not-run (offline).\n');
    break;
  case 'retro': text='Fixture retrospective'; break;
  default: throw Error('Unexpected role '+role);
}
for (const event of [{type:'thread.started',thread_id:'fixture-'+role},{type:'item.completed',item:{type:'agent_message',text}},{type:'turn.completed',usage:{input_tokens:100,output_tokens:10}}]) console.log(JSON.stringify(event));
