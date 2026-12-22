#!/usr/bin/env node
// Práctica del curso de ALDC / ALDC course lab.
// Crea un proyecto de juguete con un plan "shelf-life" que tiene fallos a propósito.
// Creates a toy project with a "shelf-life" plan that has deliberate defects.
//
//   node crear-practica.mjs <carpeta nueva / new folder> [--lang es|en]
//
// No llama a ningún modelo, no toca Business Central y se niega a escribir en una carpeta que ya existe.
// No model calls, no Business Central, and it refuses to write into an existing folder.
import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const at = args.indexOf('--lang');
const lang = at === -1 ? 'es' : args.splice(at, 2)[1];
const dest = args[0] && path.resolve(args[0]);
if (!dest || !['es', 'en'].includes(lang)) { console.error('usage: node crear-practica.mjs <new folder> [--lang es|en]'); process.exit(3); }
if (fs.existsSync(dest)) { console.error(`${dest} already exists / ya existe`); process.exit(3); }
const L = (es, en) => (lang === 'es' ? es : en);

const app = (id, name, from, to) => JSON.stringify({
  id, name, publisher: 'ALDC Course', version: '1.0.0.0', platform: '27.0.0.0', application: '27.0.0.0',
  runtime: '16.0', idRanges: [{ from, to }],
}, null, 2) + '\n';

const ticket = (id, title, dependsOn, ids, acs, shared, scope) => `---
id: ${id}
title: ${title}
depends_on: [${dependsOn}]
mode: afk
object_ids: [${ids}]
acceptance: [${acs}]
bcq: []
shared_files: [${shared}]
status: ready
---

## Scope

${scope}
`;

const permset = 'app/src/ShelfLife.PermissionSet.al';
const files = {
  'app/app.json': app('6f0c1a52-1111-4a6e-9d10-0c5e7a0d1001', 'Shelf Life', 50100, 50149),
  'test/app.json': app('6f0c1a52-2222-4a6e-9d10-0c5e7a0d1002', 'Shelf Life Tests', 50150, 50199),
  '.claude/plans/memory.md': '# Memory\n',
  '.claude/plans/shelf-life/shelf-life.spec.md': `# shelf-life

**Status:** Draft

## ${L('Puntos del requisito', 'Requirement points')}

| ID | ${L('Qué se pidió', 'What was asked')} | ${L('Fuente', 'Source')} | ${L('Criterios', 'Acceptance criteria')} |
|---|---|---|---|
| REQ-01 | ${L('No enviar a un cliente un lote con menos vida útil restante de la que exige', 'Do not ship a lot to a customer when it has less shelf life left than required')} | ${L('petición de Almacén', 'warehouse request')} | AC-01, AC-02 |
| REQ-02 | ${L('Calidad puede autorizar la excepción', 'Quality can authorize the exception')} | ${L('petición de Almacén', 'warehouse request')} | AC-03 |

## ${L('Decisiones materiales', 'Material decisions')}

| ID | Decision | Mode | Default | Status |
|---|---|---|---|---|
| DEC-01 | ${L('¿Desde qué fecha se cuenta la vida útil: la de envío o la de entrega prevista al cliente?', 'From which date is shelf life counted: shipment or planned delivery to the customer?')} | hitl | - | open |

## ${L('Criterios de aceptación', 'Acceptance criteria')}

- AC-01: ${L('Si el cliente exige 60 días y al lote le quedan 40, al registrar el envío se muestra un error con el número de lote y no se envía nada', 'If the customer requires 60 days and the lot has 40 left, posting the shipment shows an error with the lot number and nothing is shipped')}
- AC-02: ${L('Si al lote le quedan 60 días o más, o el cliente no exige un mínimo, el envío se registra igual que antes', 'If the lot has 60 days or more left, or the customer has no minimum, the shipment posts as before')}
- AC-03: ${L('Si Calidad autoriza ese lote para ese pedido, el envío se registra y queda guardado quién lo autorizó y cuándo', 'If Quality authorizes that lot for that order, the shipment posts and who authorized it and when is recorded')}
`,
  '.claude/plans/shelf-life/tickets/criteria.md': `# Criteria: shelf-life

- AC-01: ${L('Si el cliente exige 60 días y al lote le quedan 40, al registrar el envío se muestra un error con el número de lote y no se envía nada', 'If the customer requires 60 days and the lot has 40 left, posting the shipment shows an error with the lot number and nothing is shipped')} (REQ-01)
- AC-02: ${L('Si al lote le quedan 60 días o más, o el cliente no exige un mínimo, el envío se registra igual que antes', 'If the lot has 60 days or more left, or the customer has no minimum, the shipment posts as before')} (REQ-01)
- AC-03: ${L('Si Calidad autoriza ese lote para ese pedido, el envío se registra y queda guardado quién lo autorizó y cuándo', 'If Quality authorizes that lot for that order, the shipment posts and who authorized it and when is recorded')} (REQ-02)
`,
  // Fallo 1 / defect 1: AC-02 no lo cierra ningún ticket. / AC-02 is closed by no ticket.
  '.claude/plans/shelf-life/tickets/T-01.md': ticket('T-01', L('Bloquear el envío de lotes con poca vida útil', 'Block shipment of lots with too little shelf life'), '', '50100-50109, 50150-50159', 'AC-01', permset,
    L('Días exigidos en la ficha de cliente, comprobación de los lotes al registrar el envío y pruebas.', 'Required days on the customer card, lot check when the shipment is posted, and tests.')),
  // Fallo 2 / defect 2: el rango pisa el de T-01. / the range overlaps T-01.
  // Fallo 3 / defect 3: depende de un ticket que no existe. / depends on a ticket that does not exist.
  '.claude/plans/shelf-life/tickets/T-02.md': ticket('T-02', L('Autorización de Calidad', 'Quality authorization'), 'T-03', '50105-50114, 50160-50169', 'AC-03', permset,
    L('Registro de la autorización por pedido y lote, acción en el pedido y pruebas.', 'Authorization record per order and lot, order action and tests.')),
};

for (const [file, text] of Object.entries(files)) {
  const target = path.join(dest, file);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, text);
}
console.log(L(`Práctica creada en ${dest}`, `Lab created in ${dest}`));
