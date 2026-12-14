# De Copilot Chat al plugin

[English](from-copilot-chat.md) · [Aprende ALDC 6.0](index-es.md)

Usas la colección ALDC 5.3.0 en VS Code Copilot Chat. Esta página te ayuda a decidir si das el paso
y te enseña las dos formas de hacerlo. La lista completa está en
[Move a project from the 5.3.0 collection to the aldc plugin](../migrate-from-5.3.md).

## ¿Tienes que cambiar?

| Tu situación | Qué hacer |
| --- | --- |
| Quieres seguir en Copilot Chat | Quédate. La colección recibe correcciones de errores y de seguridad como 5.3.x. Actualiza solo la extensión de VS Code. |
| Solo quieres seguir en VS Code el trabajo hecho con el plugin | No hace falta mover nada. La extensión 5.4.x muestra en **ALDC Visor** los planes, tickets, ejecuciones de la fábrica y `blocked.md` del plugin. |
| Quieres tickets, construcción en paralelo, comprobaciones de BCQuality por fase o la fábrica | Pasa el proyecto al plugin. Todo eso solo existe allí. |
| Parte del equipo se queda en Copilot Chat | Antes de nada, lee [Using both hosts in one repository](../two-hosts.md). |

El paso no instala el plugin. Instálalo antes en Claude Code o en Copilot CLI y comprueba que carga
([Primeros pasos](first-steps-es.md)).

## Qué cambia en el proyecto

| 5.3.0 | Plugin |
| --- | --- |
| Toolkit copiado en `.github/` | Nada se copia en `.github/`; el anfitrión carga el plugin |
| Planes en `.github/plans/<req>/` | Planes en `.claude/plans/<req>/`, con los mismos nombres de fichero |
| Auditorías en `.github/audits/` | Auditorías en `.claude/audits/` |
| Fases (`<req>-phase-N-complete.md`) | Tickets (`tickets/T-NN.md`), construidos en worktrees de git |
| **AL Collection: Update Toolkit** | `claude plugin update` o `copilot plugin update` |

## Camino A: el Project Manager de la extensión (5.4.x)

La extensión 5.4.0 añadió al Project Manager la acción **Move this project to the aldc plugin**.

1. Haz commit de tu trabajo. Acuérdalo con el equipo: tras el paso, los agentes de la 5.3.0 y los
   skills `/al-*` desaparecen del proyecto.
2. Ejecuta **AL Collection: Open Project Manager** en un espacio de trabajo de confianza. La tarjeta
   **ALDC edition** indica si el proyecto usa la colección, el plugin, ambos o ninguno, y copia los
   comandos de instalación del plugin.
3. Elige **Preview the move**. Lista los planes y auditorías que van a `.claude/`, las dos líneas
   que cambian en `aldc.yaml` (`plans.root` y `audits.root`), los ficheros del toolkit sin cambios
   que se eliminan y los editados que se conservan. Un fichero que exista en los dos sitios con
   contenido distinto detiene el plan.
4. Elige **Move** y revisa **ALDC Visor** y `git status`.
5. Para quedarte con el resultado, ejecuta `/aldc:al-initialize` en el anfitrión de terminal y lee
   sus avisos. Haz commit.

**Undo the move** solo funciona mientras no haya cambiado nada de lo que escribió el paso. Después,
usa el control de versiones. No ejecutes **Install Toolkit** ni **Update Toolkit** en un proyecto
ya movido: vuelve a copiar los ficheros de la 5.3.0. Sin recibo de instalación (un toolkit anterior
a la 5.0.0, o copiado a mano), el paso solo mueve planes y auditorías y actualiza `aldc.yaml`; los
ficheros antiguos se eliminan a mano.

## Camino B: a mano con Git

1. Parte de una copia de trabajo limpia.
2. Instala el plugin en tu anfitrión.
3. Mueve planes y auditorías antes de que el plugin escriba nada:

   ```bash
   git mv .github/plans .claude/plans
   git mv .github/audits .claude/audits   # si la carpeta existe
   ```

4. Apunta `aldc.yaml` a las nuevas carpetas:

   ```yaml
   plans:
     root: ".claude/plans"
   audits:
     root: ".claude/audits"
   ```

5. Ejecuta `/aldc:al-initialize`. Desde la 6.0.15 avisa si `plans.root` no coincide; desde la
   6.0.14 lista los ficheros de la 5.3.0 que queden en `.github/` y cualquier `AGENTS.md`.
6. Elimina con `git rm` los ficheros de la 5.3.0 que liste, salvo que alguien los siga usando.
   Conserva los que haya escrito tu equipo.
7. Abre una sesión nueva, vuelve a ejecutar `/aldc:al-initialize` (sin avisos) y haz commit del
   paso como un único cambio.

## Requisitos a medias

- **Especificación aprobada, sin construir:** `/aldc:tickets <req>` y después `/aldc:conduct <req>`
  o la fábrica.
- **Construido a medias por fases:** termínalo con la 5.3.0, o corta lo que falte con
  `/aldc:tickets <req>`. El plugin no lee los ficheros de fase.
- **Solo arquitectura:** sigue con `/aldc:spec`.

## Qué invocas ahora

| Usabas (5.3.0) | Invocas (plugin) |
| --- | --- |
| `@AL Architecture & Design Specialist` | `/aldc:architect` |
| `@AL Spec Agent`, `/al-spec-create` | `/aldc:spec` |
| `@AL Development Conductor` | `/aldc:tickets <req>` y después `/aldc:conduct <req>` o la fábrica |
| `@AL Implementation Specialist` | `/aldc:develop` |
| `@AL Developer Reviewer` | `/aldc:review` |
| `@Dredd` | `/aldc:audit` |
| `@AL Triage` | `/aldc:triage` |
| `/al-build`, `/al-pr-prepare`, `/al-memory-create`, `/al-context-create`, `/al-initialize` | Los mismos nombres bajo `/aldc:` |
| `@AL Pre-Sales & Project Estimation Specialist`, los flujos `/al-agent-*` | El plugin opcional `aldc-extras` |

Por qué hay menos agentes y dónde ha ido cada uno: [Por qué el plugin y por qué menos agentes](why-the-plugin-es.md).

## Sin medir

- La guía de migración sobre un proyecto 5.3.0 real ([registro de cambios de la 6.0.15](../CHANGELOG.md)).
- Los avisos del inicializador en un proyecto real con la 5.3.0 instalada (6.0.14).
- La carga del plugin dentro de los plugins de agente de VS Code.
