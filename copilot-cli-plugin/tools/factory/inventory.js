'use strict';
// A source inventory is advisory. Ticket ownership remains numeric across object types.
const fs = require('fs'), path = require('path');
const T = require('../tickets/tickets');
const {sha} = require('./evidence');
const kinds = 'table tableextension page pageextension pagecustomization report reportextension codeunit query xmlport enum enumextension permissionset permissionsetextension entitlement interface profile profileextension controladdin'.split(' ');
const declaration = new RegExp('^\\s*('+kinds.join('|')+')\\s+(\\d+)\\b','gim');

function remaining(ranges, blocked) {
  const free = [];
  for (const range of ranges) {
    let n=range.from;
    for (const {from,to} of blocked) {
      if (from>range.to) break;
      if (from>n) free.push({from:n,to:from-1});
      n=Math.max(n,to+1);
    }
    if (n<=range.to) free.push({from:n,to:range.to});
  }
  return free;
}

function inspect(project,req) {
  const apps=[], warnings=[], inputs=[], reservations=[];
  const relative=file=>path.relative(project,file).split(path.sep).join('/') || '.';
  function load(file) {
    const b=fs.readFileSync(file);
    inputs.push([relative(file),sha(b)]);
    return b.toString('utf8').replace(/^\uFEFF/,'');
  }
  for(const t of T.loadTickets(project,req)||[]) {
    load(t.file);
    for(const range of T.parseRanges(t.data.object_ids)) {
      if (!range) {warnings.push('Invalid reservation in '+t.name); continue;}
      for (const other of reservations)
        if (range.from<=other.to && range.to>=other.from) warnings.push('Overlapping tickets: '+t.name+' / '+other.ticket);
      reservations.push({...range,ticket:t.name});
    }
  }
  reservations.sort((a,b)=>a.from-b.from);
  function visit(folder,app) {
    const entries=fs.readdirSync(folder,{withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name));
    if(entries.some(e=>e.isFile() && e.name==='app.json')) {
      const file=path.join(folder,'app.json'), manifest=JSON.parse(load(file));
      const ranges=manifest.idRanges || [];
      if(!ranges.length || ranges.some(r=>!Number.isSafeInteger(r.from)||!Number.isSafeInteger(r.to)||r.from>r.to))
        warnings.push('Missing or invalid ID ranges in '+relative(file));
      const symbols=path.join(folder,'.alpackages');
      const packages=fs.existsSync(symbols)?fs.readdirSync(symbols).filter(s=>/\.app$/i.test(s)).sort():[];
      app={folder:relative(folder),name:manifest.name,version:manifest.version,application:manifest.application,
        runtime:manifest.runtime,dependencies:manifest.dependencies||[],ranges,packages,objects:[]};
      apps.push(app);
      if(!packages.length) warnings.push('No local symbols for '+app.folder);
    }
    for (const entry of entries) {
      const file=path.join(folder,entry.name);
      if(entry.isDirectory() && !entry.name.startsWith('.') && entry.name!=='node_modules') visit(file,app);
      if (!entry.isFile() || !/\.(al|md|ya?ml)$/i.test(entry.name)) continue;
      const text=load(file);
      if (!app || !/\.al$/i.test(entry.name)) continue;
      const source=text.replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\/|'(?:''|[^'])*'|"(?:[^"]|"")*"/g,' ');
      for(const [,type,id] of source.matchAll(declaration)) app.objects.push({type:type.toLowerCase(),id:+id,file:relative(file)});
    }
  }
  visit(project,null);
  for(const app of apps) {
    const free=objects=>remaining(app.ranges,objects.map(o=>({from:o.id,to:o.id})).sort((a,b)=>a.from-b.from));
    app.unusedAcrossTypes=free(app.objects);
    app.freeByType=Object.fromEntries(kinds.map(kind=>[kind,free(app.objects.filter(o=>o.type===kind))]));
    app.unreservedByTickets=remaining(app.ranges,reservations);
  }
  if(!apps.length) warnings.push('No AL manifest found');
  return {apps,reservations,warnings,sourceHash:sha(JSON.stringify(inputs))};
}
module.exports={inspect,remaining};
