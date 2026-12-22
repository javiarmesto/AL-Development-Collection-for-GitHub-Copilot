#!/usr/bin/env node
// Corrector del curso para agentes / Grader for the agent course.
//   node corregir.mjs examen <respuestas.json>
//   node corregir.mjs practica <carpeta / folder> --aldc <PLUGIN>
// Sale con 0 si se supera, 1 si no, 3 si falta algo. / Exit 0 passed, 1 not passed, 3 usage or missing input.
// Contiene la clave del examen: respóndelo antes de leer este fichero. / Holds the exam key: answer first.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const here = path.dirname(fileURLToPath(import.meta.url));
// Pregunta: [respuesta, sección del curso] / Question: [answer, course section]
const KEY = {
  P01: ['b', 5], P02: ['c', 3], P03: ['a', 9], P04: ['b', 4], P05: ['c', 6],
  P06: ['a', 2], P07: ['b', 1], P08: ['c', 4], P09: ['a', 8], P10: ['b', 5],
  P11: ['c', 4], P12: ['a', 8], P13: ['b', 5], P14: ['c', 9], P15: ['a', 1],
};
const PASS = 13;
const fail = (m) => { console.error(m); process.exit(3); };
const read = (f) => { try { return fs.readFileSync(f, 'utf8'); } catch { return null; } };
const [mode, target, ...rest] = process.argv.slice(2);

if (mode === 'examen' && target) {
  let answers;
  try { answers = JSON.parse(read(target).replace(/^\uFEFF/, '')); } catch { fail(`Cannot read / no se puede leer: ${target}`); }
  const questions = JSON.parse(read(path.join(here, 'examen.json')));
  const wrong = questions.filter((q) => String(answers[q.id] || '').trim().toLowerCase() !== KEY[q.id][0]);
  const critical = wrong.filter((q) => q.critica).map((q) => q.id);
  const right = questions.length - wrong.length;
  const passed = right >= PASS && !critical.length;
  console.log(JSON.stringify({ passed, right, of: questions.length, criticalFailed: critical, reread: wrong.map((q) => ({ id: q.id, section: KEY[q.id][1] })) }, null, 2));
  process.exit(passed ? 0 : 1);
}

if (mode === 'practica' && target) {
  const i = rest.indexOf('--aldc');
  const root = (i !== -1 && rest[i + 1]) || process.env.ALDC_ROOT;
  const tool = root && path.join(root, 'tools/tickets/tickets.js');
  if (!tool || !fs.existsSync(tool)) fail('Missing --aldc <PLUGIN>: the claude-plugin folder / la carpeta claude-plugin');
  const plan = path.join(path.resolve(target), '.claude/plans/shelf-life');
  if (!fs.existsSync(plan)) fail(`No lab in / no hay práctica en: ${target}`);
  const spec = read(path.join(plan, 'shelf-life.spec.md')) || '';
  const criteria = read(path.join(plan, 'tickets/criteria.md')) || '';
  const run = spawnSync(process.execPath, [tool, 'validate', 'shelf-life', '--project', path.resolve(target)], { encoding: 'utf8' });
  const row = spec.split(/\r?\n/).find((l) => /^\|\s*DEC-01\s*\|/.test(l)) || '';
  const checks = {
    'request.md saved / guardada': (read(path.join(plan, 'request.md')) || '').trim().length > 40,
    'DEC-01 decided / cerrada': /\|\s*decided\s*\|/i.test(row),
    'DEC-01 recorded in decisions.md / registrada': /DEC-01/.test(read(path.join(plan, 'decisions.md')) || ''),
    'criteria.md keeps AC-01..03 / conserva': ['AC-01', 'AC-02', 'AC-03'].every((a) => criteria.includes(`- ${a}:`)),
    'both tickets kept / los dos tickets': ['T-01', 'T-02'].every((t) => fs.existsSync(path.join(plan, `tickets/${t}.md`))),
    'tickets.js validate = 0': run.status === 0,
  };
  const passed = Object.values(checks).every(Boolean);
  console.log(JSON.stringify({ passed, checks, ...(run.status ? { tool: (run.stdout + run.stderr).trim() } : {}) }, null, 2));
  process.exit(passed ? 0 : 1);
}
fail('usage: corregir.mjs examen <respuestas.json> | practica <folder> --aldc <PLUGIN>');
