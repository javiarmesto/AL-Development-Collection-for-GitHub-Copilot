# Pasar desde Copilot Chat

[English](from-copilot-chat.md) · [Aprende ALDC 6.1](index-es.md)

Si usas ALDC 5.3.0 en VS Code, ya trabajas a la manera de ALDC: el arquitecto antes que el código,
una especificación que apruebas, revisiones que citan sus fuentes. Pasar al plugin no te pide
desaprender nada de eso. Cambia dónde viven los agentes, no cómo piensas.

Esta página te ayuda a decidir y, después, te acompaña en el paso.

## Primero, decide si te hace falta

Tu proyecto no tiene fecha límite. La colección 5.3.0 sigue recibiendo correcciones de errores y de
seguridad, y la extensión 5.4 de VS Code muestra los proyectos del plugin en su **ALDC Visor**, así
que un equipo puede seguir desde VS Code el trabajo hecho con el plugin sin mover nada.

Da el paso cuando quieras lo que solo ofrece el plugin: requisitos repartidos en tickets y
construidos en paralelo, las buenas prácticas de Business Central consultadas en cada fase, la
fábrica desatendida y los mismos agentes en Claude Code, GitHub Copilot CLI y Codex CLI. Si parte del equipo va a
seguir un tiempo en Copilot Chat, lee [Usar tres clientes en un repositorio (EN)](../two-hosts.md) antes de
empezar.

## Lo que viaja contigo

Tu trabajo está en tus planes: arquitecturas, especificaciones, planes de pruebas y la memoria del
proyecto. Todo se mueve tal cual, con los mismos nombres de fichero, de `.github/plans/` a
`.claude/plans/`. Las auditorías pasan de `.github/audits/` a `.claude/audits/`.

Lo que dejas atrás es la copia del toolkit en `.github/`. El plugin lo carga el anfitrión, así que
ya no hay que copiar nada en el proyecto, y actualizar ALDC pasa a ser un solo comando.

Hay algo que funciona distinto. En la 5.3.0 el director de orquesta construía un requisito por
fases; el plugin lo reparte en tickets. Una especificación aprobada y aún sin construir está lista
para repartirse tal como está. Un requisito construido a medias por fases es mejor terminarlo en la
5.3.0, o bien repartir en tickets lo que falte.

## El camino guiado: deja que lo haga la extensión

La extensión 5.4 de VS Code puede mover el proyecto por ti y enseñarte todo antes de hacerlo.

1. Haz commit de tu trabajo y acuérdalo con el equipo. Tras el paso, los agentes de la 5.3.0 salen
   del proyecto.
2. Instala el plugin en Claude Code o en Copilot CLI y comprueba que carga
   ([Tu primer requisito](first-steps-es.md) explica cómo). El paso no lo instala.
3. En VS Code, abre **AL Collection: Open Project Manager**. La tarjeta **ALDC edition** te dice qué
   edición usa el proyecto y te da los comandos de instalación.
4. Elige **Preview the move**. Léelo como leerías una pull request: los planes y auditorías que van
   a `.claude/`, las dos líneas que cambian en `aldc.yaml`, los ficheros del toolkit que se van y
   los que editaste, que se quedan.
5. Elige **Move** y revisa **ALDC Visor** y `git status`.
6. Ejecuta `/aldc:al-initialize` en el anfitrión de terminal, lee lo que te dice y haz commit.

Si el resultado no es el que esperabas, **Undo the move** lo devuelve todo a su sitio, siempre que
aún no hayas editado los ficheros movidos. A partir de ahí, la vuelta atrás es tu control de
versiones.

## El camino a mano: Git y tres cambios

Si prefieres ver cada paso a tu manera:

```bash
git mv .github/plans .claude/plans
git mv .github/audits .claude/audits   # si la carpeta existe
```

Dile al plugin dónde viven ahora los planes, en `aldc.yaml`:

```yaml
plans:
  root: ".claude/plans"
audits:
  root: ".claude/audits"
```

Después ejecuta `/aldc:al-initialize`. Mira el proyecto con ojos nuevos y te dice qué queda de la
5.3.0 en `.github/`. Elimina esos ficheros con `git rm`, conserva lo que haya escrito tu equipo y
haz commit del paso como un único cambio. La lista completa está en
[Move a project from the 5.3.0 collection (EN)](../migrate-from-5.3.md).

## Los mismos papeles, nombres nuevos

| Antes invocabas | Ahora invocas |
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

Por qué hay menos agentes y por qué es una buena noticia: [Por qué el plugin](why-the-plugin-es.md).
