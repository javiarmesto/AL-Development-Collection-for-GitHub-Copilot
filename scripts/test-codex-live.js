'use strict';
// Opt-in CLI check. The temporary Codex home contains no user configuration,
// credentials or trust. The Responses endpoint only returns canned text.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), os = require('node:os');
const { execFileSync, spawn } = require('node:child_process');
const http = require('node:http');
const { create, launch } = require('../tools/factory/hosts/codex');
const bin = process.env.ALDC_CODEX_BIN;
const repo = path.resolve(__dirname,'..');
function isolated(t,cleanup) {
  const dir = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(),'aldc-live-')));
  t.after(async()=>{ await cleanup?.(); fs.rmSync(dir,{recursive:true,force:true,maxRetries:10,retryDelay:200}); });
  process.env.CODEX_HOME = path.join(dir,'home');
  fs.mkdirSync(process.env.CODEX_HOME);
  for (const k of ['OPENAI_API_KEY','CODEX_API_KEY','OPENAI_BASE_URL','CODEX_THREAD_ID','CODEX_SESSION_ID','ALDC_FACTORY_MODEL']) delete process.env[k];
  const cwd = path.join(dir,'app');
  execFileSync('git',['init','-q',cwd]);
  return cwd;
}

test('real Codex marketplace and App Server enumerate the packaged workflows and controls', {skip:!bin, timeout:60000}, async t=>{
  let p;
  const cwd = isolated(t,async()=>{
    if (p && p.exitCode===null && !p.killed) {
      const closed = new Promise(resolve=>p.once('close',resolve));
      p.stdin.end(); p.kill();
      await closed;
    }
  }), [cmd,...args] = launch(bin);
  const cli = (...a)=>execFileSync(cmd,[...args,...a],{cwd,encoding:'utf8',timeout:20000,windowsHide:true});
  cli('plugin','marketplace','add',repo);
  cli('plugin','add','aldc@aldc-marketplace');
  const installed = JSON.parse(cli('plugin','list','--marketplace','aldc-marketplace','--json')).installed;
  assert.equal(installed.find(p=>p.name==='aldc')?.version,require('../claude-plugin/.claude-plugin/plugin.json').version);
  p = spawn(cmd,[...args,'app-server'],{cwd,windowsHide:true,stdio:['pipe','pipe','ignore']});
  const pending = new Map();
  p.on('close',()=>{ for(const {reject} of pending.values()) reject(Error('App Server exited')); });
  require('node:readline').createInterface({input:p.stdout}).on('line',line=>{
    const v=JSON.parse(line), sub=pending.get(v.id);
    if (!sub) return;
    pending.delete(v.id);
    if (v.error) sub.reject(Error(v.error.message)); else sub.resolve(v.result);
  });
  const ask=(id,method,params)=>new Promise((resolve,reject)=>{
    pending.set(id,{resolve,reject});
    p.stdin.write(JSON.stringify({id,method,params})+'\n');
  });
  await ask(1,'initialize',{clientInfo:{name:'aldc',title:'ALDC tests',version:'1'},capabilities:{experimentalApi:true}});
  p.stdin.write('{"method":"initialized"}\n');
  const skills = (await ask(2,'skills/list',{cwds:[cwd],forceReload:true})).data[0];
  const hooks = (await ask(3,'hooks/list',{cwds:[cwd]})).data[0].hooks.filter(h=>h.pluginId==='aldc@aldc-marketplace');
  const detail = (await ask(4,'plugin/read',{marketplacePath:path.join(repo,'.claude-plugin/marketplace.json'),pluginName:'aldc'})).plugin;
  assert.equal(skills.skills.filter(s=>s.name.startsWith('aldc:')).length,25);
  assert.equal(hooks.length,8);
  assert.equal(detail.mcpServers.length,4);
  assert.ok(hooks.every(h=>h.trustStatus==='untrusted'));
});

test('real codex exec sends the reviewer contract and parses a local Responses stream', {skip:!bin, timeout:75000}, async t=>{
  const cwd = isolated(t);
  const requests = [];
  const server = http.createServer((req,res)=>{
    let body='';
    req.on('data',c=>{body+=c;});
    req.on('end',()=>{
      if (!req.url.endsWith('/responses')) {res.writeHead(404);res.end();return;}
      requests.push(body);
      res.writeHead(200,{'content-type':'text/event-stream'});
      const item = {id:'msg_1',type:'message',role:'assistant',content:[{type:'output_text',text:'ALDC offline OK',annotations:[]}],status:'completed'};
      const response = {id:'resp_1',object:'response',created_at:1700000000,model:'gpt-5',output:[]};
      const emit=(type,data)=>res.write('event: '+type+'\ndata: '+JSON.stringify({type,...data})+'\n\n');
      emit('response.created',{response:{...response,status:'in_progress'}});
      emit('response.output_item.added',{output_index:0,item:{...item,content:[],status:'in_progress'}});
      emit('response.output_text.delta',{output_index:0,item_id:item.id,content_index:0,delta:'ALDC offline OK'});
      emit('response.output_item.done',{output_index:0,item});
      emit('response.completed',{response:{...response,status:'completed',output:[item],usage:{input_tokens:100,output_tokens:4,total_tokens:104}}});
      res.end();
    });
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  t.after(()=>{server.closeAllConnections();server.close();});
  fs.writeFileSync(path.join(process.env.CODEX_HOME,'config.toml'),
    'model_provider = "offline"\n[model_providers.offline]\nname = "offline"\nbase_url = "http://127.0.0.1:'+server.address().port+'/v1"\nwire_api = "responses"\nrequires_openai_auth = false\n');
  const answer = await create({bin,model:'gpt-5'}).run({role:'spec-reviewer',agent:'al-reviewer',prompt:'Return ALDC offline OK',cwd,timeoutMs:45000});
  assert.equal(answer.ok,true,answer.error);
  assert.equal(answer.text,'ALDC offline OK');
  assert.ok(requests.some(r=>r.includes('AL Reviewer') && r.includes('<!-- aldc-rules -->') && r.includes('Return ALDC offline OK')));
  assert.equal(answer.cost,null);
});
