# Por qué el plugin y por qué menos agentes

[English](why-the-plugin.md) · [Aprende ALDC 6.0](index-es.md)

## Por qué el trabajo nuevo está en el plugin

La colección para VS Code Copilot Chat está congelada en la 5.3.0 desde el 12 de diciembre de 2026 y
solo recibe correcciones de errores y de seguridad. El trabajo nuevo va al plugin `aldc`. El
repositorio da estas razones.

**VS Code retira el entorno del que depende la colección.** VS Code dejó obsoleto su harness de
agentes Local en la 1.146 y prevé eliminarlo en febrero de 2027. Los traspasos entre agentes de la
colección solo funcionan en ese harness. Sus flujos ya pasaron a skills en la 5.3.0 por la misma
razón: el harness de Copilot no carga ficheros de prompt.

**Un plugin, dos anfitriones.** El mismo plugin `aldc` funciona en Claude Code y en GitHub Copilot
CLI, con los mismos ficheros en `.claude/plans/`. Una especificación aprobada en un anfitrión se
puede construir en el otro.

**Las comprobaciones las hace el código, no la buena voluntad.** El plugin trae lo que la colección
no podía:

- Hooks al iniciar la sesión, al usar herramientas, al arrancar un subagente y al terminar. En modo
  `pre-approved`, el hook de cierre bloquea un informe final que la evidencia no respalda: una
  compilación en rojo o desfasada, pruebas dadas por buenas sin ejecutor de pruebas, tablas sin
  tabledata en un permission set.
- Tickets con rangos de ID separados, construidos en paralelo en worktrees de git y fusionados por
  un script determinista que rechaza cualquier objeto fuera del rango del ticket.
- BCQuality llamado por fases: preguntas de conocimiento antes del corte y una revisión por dominio
  antes de la revisión final, con seguridad y privacidad primero.
- Los espacios de más se detectan y se corrigen por código, sin modelo.
- La fábrica desatendida ([Por qué la fábrica](why-the-factory-es.md)).

**Lo que sigue abierto.** Los plugins de agente de VS Code aceptan el formato de plugin de Claude, así
que el plugin podría funcionar también en VS Code. No se ha probado. Mientras tanto, la colección
sigue siendo la edición para VS Code, y la extensión 5.4.x permite seguir allí los proyectos del
plugin.

## De 13 agentes a 10

La colección trae 13 agentes en `agents/`. El plugin trae 8 en `claude-plugin/agents/` y 2 en el
opcional `claude-plugin-extras/agents/`. Los dos recuentos se han comprobado contra los ficheros.

| Colección (5.3.0) | Grupo | Plugin (6.0.16) |
| --- | --- | --- |
| `al-architect` | Principal | `al-architect` |
| `al-spec-agent` | Principal | `al-spec-agent` |
| `al-conductor` | Principal | `al-conductor` |
| `al-developer` | Principal | `al-implementer`, modo `direct` (`/aldc:develop`) |
| `al-presales` | Principal | `al-presales` en `aldc-extras` |
| `al-triage` | Bajo demanda | `al-triage` |
| `dredd` | Bajo demanda | `al-reviewer`, ámbito `audit` (`/aldc:audit`) |
| `al-developer-reviewer` | Bajo demanda | `al-reviewer`, ámbito `increment` (`/aldc:review`) |
| `al-planning-subagent` | Subagente | `al-researcher` |
| `al-implement-subagent` | Subagente | `al-implementer`, modo `phase` |
| `al-review-subagent` | Subagente | `al-reviewer`, ámbito `phase` |
| `al-knowledge-consultant` | Subagente | `al-knowledge-consultant` |
| `al-agent-builder` | Extensión | `al-agent-builder` en `aldc-extras` |

Cinco principales, tres bajo demanda, cuatro subagentes y una extensión suman 13. En el plugin, esos
13 nombres quedan en 10 agentes sin perder ningún papel. `al-reviewer` ganó además un cuarto ámbito,
`validate`, que contrasta el trabajo entregado con la petición original (6.0.0).

## Por qué menos agentes

El cambio llegó con el plugin 5.4.0, descrito como «podar antes de la fábrica», y se completó en la
6.0.0.

- **Un contrato por tarea.** El desarrollador directo y el subagente de implementación escribían AL
  a partir de una especificación; tres agentes revisaban código en solo lectura (el subagente de
  revisión, el revisor del desarrollador y Dredd). Cada pareja o trío pasó a ser un solo agente con
  un modo o ámbito explícito, de modo que una regla se cambia en un único sitio. `al-reviewer` no
  tiene herramienta de escritura ni de consola en ningún ámbito.
- **Un nombre que dice lo que hace.** El subagente de planificación investiga; no planifica. Ahora
  se llama `al-researcher`.
- **Un núcleo más pequeño.** La preventa y la construcción de agentes no intervienen en la
  construcción de un requisito. Pasaron a `aldc-extras`, que solo instalas si lo necesitas.
- **Lo que no cuenta como agente.** La regla `al-agent-toolkit` sigue en el plugin principal, porque
  el implementador y el revisor la aplican a cualquier app que extienda `Agent Metadata Provider`.

Los seis nombres antiguos vivieron como alias en la 5.4.x y se eliminaron en la 6.0.0. Quien lance un
nombre antiguo recibe «agent not found». Los valores `skill.id` de los informes (`al-review-subagent`,
`al-developer-reviewer`, `dredd`) no cambian: identifican formatos de informe, no agentes.

## Una nota sobre los recuentos de la colección

El `CLAUDE.md` de la raíz del repositorio describe la colección como «5 core + 3 on-demand +
4 subagents + 1 extension», lo que coincide con `agents/`. Su bloque de estructura del proyecto dice
«3 subagents»; los ficheros muestran cuatro.
