'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const F=require('../tools/factory/factory');

function fixture(t) {
  const project=fs.mkdtempSync(path.join(os.tmpdir(),'aldc-domains-'));
  t.after(()=>fs.rmSync(project,{recursive:true,force:true}));
  const root=path.join(project,'provider');
  const write=(f,s='---\n---\n')=>{fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,s)};
  const domain=d=>{
    write(path.join(root,'microsoft/skills/review/al-'+d+'-review.md'));
    write(path.join(root,'microsoft/knowledge',d,'1.md'));
  };
  const names=['security','style','ui','privacy','performance','finance','testing','agents','copilot'];
  for(const d of names) domain(d);
  write(path.join(root,'microsoft/knowledge/feature-design/design.md'));
  write(path.join(root,'skills/al-code-review/SKILL.md'));
  write(path.join(root,'plugin.json'),'{"version":"1.11.0"}');
  const files=['Thing.al'];
  write(path.join(project,files[0]),'codeunit 50500 Suite { Subtype = Test; }');
  const articles=Array.from({length:61},(_,i)=>({path:'microsoft/knowledge/'+names[Math.min(i,5)]+'/'+(i+1)+'.md'}));
  for (const a of articles) write(path.join(root,a.path));
  // The sixth domain first appears beyond the old cap.
  articles.splice(5,55,...articles.slice(5,60).map((_,i)=>({path:'microsoft/knowledge/style/'+(i+10)+'.md'})));
  for (const a of articles) write(path.join(root,a.path));
  const bcq=F.bcqProvider(project,{BCQUALITY_HOME:root},{
    bcqualityDisabled:()=>false,bcqualitySelection:(_a,_b,n)=>({articles:articles.slice(0,n)})
  });
  const calls=[];let active=0,peak=0;
  const ask=async(role,{detail})=>{
    if(detail.screen) return {ok:true,text:'\x60\x60\x60json\n'+JSON.stringify({excluded:[{domain:'copilot',file:'Thing.al',reason:'The test codeunit does not use Copilot features.'}]})+'\n\x60\x60\x60'};
    const d=detail.domain, id='al-'+d+'-review';calls.push(d);peak=Math.max(peak,++active);
    await new Promise(resolve=>setImmediate(resolve));active--;
    return {ok:true,text:'\x60\x60\x60json\n'+JSON.stringify({invocation:{pluginRoot:root,dispatch:[id],articlesRead:['microsoft/knowledge/'+d+'/1.md']},report:{skill:{id},outcome:'completed',findings:[]}})+'\n\x60\x60\x60'};
  };
  const params={req:'demo',dir:project,project,bcq,files,ask,note:()=>{},limits:{domains:2}};
  return {params,calls,peak:()=>peak,read:()=>JSON.parse(fs.readFileSync(path.join(project,'demo-bcquality-review.json')))};
}

test('inventory covers every domain, batches beyond five, includes article 61 and structural tests',async t=>{
  const x=fixture(t);
  const review=await F.bcqReview(x.params);
  assert.equal(review.selectedArticles.length,61);
  assert.ok(x.calls.includes('finance') && x.calls.includes('testing') && x.calls.includes('agents'));
  assert.equal(x.calls.length,8);
  assert.equal(new Set(x.calls).size,8);
  assert.equal(x.peak(),2);
  const {coverage}=x.read();
  assert.equal(coverage.rows.length,10);
  assert.equal(coverage.complete,true);
  assert.equal(coverage.rows.find(r=>r.domain==='feature-design').status,'design-only');
  assert.match(coverage.rows.find(r=>r.domain==='copilot').reason,/Copilot/);
});
test('a budget stop writes pending coverage, never a successful review',async t=>{
  const x=fixture(t);
  await assert.rejects(F.bcqReview({...x.params,ask:(r,p)=>{
    if (p.detail.domain==='performance') throw new F.Blocked('budget cap');
    return x.params.ask(r,p);
  }}),/budget cap/);
  const data=x.read();
  assert.equal(data.coverage.complete,false);
  assert.ok(data['not-run'].length>0);
});
test('missing specialist, partial response and unsubstantiated dismissal leave evidence incomplete',async t=>{
  for(const mode of ['missing','partial','not-applicable','no-knowledge','malformed']) {
    const x=fixture(t);
    if(mode==='missing') fs.unlinkSync(x.params.bcq.leaf('testing'));
    const res=await F.bcqReview({...x.params,ask:async(r,p)=>{
      const result=await x.params.ask(r,p);
      if(p.detail.domain==='testing')result.text=mode==='malformed'?'no report':result.text.replace('completed',mode);
      return result;
    }});
    assert.equal(res.coverage.complete,false,mode);
    assert.ok(res.coverage.pending.includes('testing'),mode);
  }
});

test('a provider entry or invented citation cannot attest a successful review',async t=>{
  for (const mode of ['entry','invented']) {
    const x=fixture(t);
    const res=await F.bcqReview({...x.params,ask:async(r,p)=>{
      const result=await x.params.ask(r,p);
      if(p.detail.domain==='finance')result.text=mode==='entry'?result.text.replaceAll('al-finance-review','entry'):
        result.text.replace('"findings":[]','"findings":[{"severity":"major","references":[{"path":"missing.md"}]}]');
      return result;
    }});
    assert.equal(res.coverage.complete,false);
    assert.deepEqual(res.coverage.pending,['finance']);
    assert.equal(res.findings.length,0);
    assert.throws(()=>require('../tools/factory/articles').checkDomains(x.read()),/incomplete domain coverage/);
  }
});
test('a completed matrix is checked again after the independent review',async t=>{
  const x=fixture(t),A=require('../tools/factory/articles');
  const {file}=await F.bcqReview(x.params);
  const proof=A.domainReceipt(file);
  A.assertDomains(proof);
  const data=x.read();
  data.coverage.rows.pop();
  fs.writeFileSync(file,JSON.stringify(data));
  assert.throws(()=>A.assertDomains(proof),/changed/);
  assert.throws(()=>A.checkDomains(data),/incomplete/);
});

test('matrix reconciles the provider inventory even after a matching total is forged',async t=>{
  const x=fixture(t),A=require('../tools/factory/articles');
  await F.bcqReview(x.params);
  const d=x.read();
  A.checkDomains(d,x.params.bcq.root);
  d.coverage.rows=d.coverage.rows.filter(row=>row.domain!=='copilot');
  d.coverage.total--;
  assert.throws(()=>A.checkDomains(d,x.params.bcq.root),/inventory/);
});
test('a single correction retains two independent reports, never unrelated changes',()=>{
  const id='microsoft/knowledge/testing/permissions.md';
  const domain={id,source:'bcquality',severity:'major',location:{file:'App/src/Admin.PermissionSet.al',line:1},
    'from-sub-skill':'al-testing-review',references:[{path:id}],
    message:'The new role is untested. Add a dedicated permission test that creates a record and reads it as Demo Admin.'};
  const article={...domain,source:'aldc-selection',message:'Add a permission test that reads the record as Demo Admin.'};
  const pair=F.correctionActions([domain],[article]);
  assert.equal(pair.length,1);
  assert.deepEqual(pair[0].observations.map(o=>o.source),['bcquality','aldc-selection']);
  assert.equal(pair[0].observations[1].message,article.message);
  assert.ok(!domain.observations && !article.observations);
  assert.equal(F.correctionActions([{...domain,'fix-hint':'read'}],[{...article,'fix-hint':'delete'}]).length,2);
  assert.equal(F.correctionActions([domain,domain],[article]).length,3);
  assert.equal(F.correctionActions([domain],[article,article]).length,3);
  for(const change of [{location:{...domain.location,line:2}},{location:{...domain.location,file:'Test/Admin.PermissionSet.al'}},
      {id:'other.md'},{severity:'minor'},{message:'Grant only execution of a report in a separate role.'},{location:{}},
      {references:[]},{source:'native'}])
    assert.equal(F.correctionActions([domain],[{...article,...change}]).length,2);
});
