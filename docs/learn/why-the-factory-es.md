# Por qué la fábrica

[English](why-the-factory.md) · [Aprende ALDC 6.0](index-es.md)

El plugin ofrece dos formas de construir una especificación aprobada: los roles interactivos, en los
que apruebas cada paso, y la fábrica desatendida (`factory.js`), que va de la especificación a una
rama revisada sin nadie de por medio. Esta página explica qué añade la fábrica y cuándo conviene cada
modo.

## Qué hace la fábrica que no hace el flujo interactivo

**El orden y los límites viven fuera del modelo.** `factory.js` es un programa de Node sin
dependencias. Decide el orden de los pasos y aplica un presupuesto total, un límite de tiempo y un
número de reintentos por ticket (15 USD, 2 horas y 2 reintentos por defecto, en `crew.json`). Nunca
llama a un modelo por sí mismo. En el flujo interactivo el Conductor, que es un modelo, sigue su
contrato; en la fábrica lo hace un programa.

**Una sesión aislada por rol.** El investigador, el que corta los tickets, un implementador por
ticket en su propio worktree, el integrador, los revisores, el validador, el redactor del informe y
la retrospectiva se ejecutan cada uno en una sesión aparte del anfitrión: un `claude -p` en Claude
Code, una sesión de Copilot CLI en Copilot CLI. Ningún rol ve la conversación de otro, solo los
ficheros que deja.

**Cada paso queda registrado.** `factory-run.json` recoge cada paso, su resultado y su coste. Cuando
un límite o una comprobación detiene la ejecución, `blocked.md` explica por qué, y lanzar de nuevo el
mismo comando la retoma desde los ficheros: nada de lo ya hecho se construye dos veces.

**Comprobaciones deterministas entre los roles.** La compilación se prueba antes de lanzar ningún rol
y después de cada integración. Los espacios de más se corrigen por código. Los skills de conocimiento
y de revisión de BCQuality los llama la fábrica, no un rol. Los hallazgos menores de una revisión
aprobada reciben una corrección y una revisión más; una corrección que no compila se aparta.

**Una retrospectiva en cada ejecución.** Toda ejecución que haya lanzado un rol termina con
`retro.md`: propuestas para reglas, skills y `crew.json`. La fábrica deshace cualquier cambio que la
retrospectiva haga en un fichero; tú decides qué adoptar.

## Qué comparten los dos modos

Los mismos agentes, skills, reglas, hooks y ficheros de plan. El Conductor interactivo y
`/aldc:review` llaman a los mismos pasos deterministas que la fábrica (`factory.js --step probe |
knowledge | review | whitespace`). En los dos modos, la especificación, su aprobación y la revisión de
la rama final siguen en manos de una persona.

## Cuándo usar cada uno

| Usa los roles interactivos cuando… | Usa la fábrica cuando… |
| --- | --- |
| El diseño o la especificación siguen abiertos | La especificación está aprobada y sus decisiones abiertas tienen un valor por defecto |
| Quieres aprobar el corte, cada oleada y cada revisión | Quieres la rama revisada e integrada, y juzgar después el resultado |
| El cambio es pequeño: `/aldc:develop` y después `/aldc:review` | El requisito tiene varios tickets que se pueden construir en paralelo |
| Estás aprendiendo ALDC o el proyecto | Necesitas un registro de cada paso y su coste, y límites firmes |
| Solo analizas: `/aldc:audit`, `/aldc:triage` | Quieres trabajar en cualquiera de los dos anfitriones con el mismo comando |

La fábrica no arranca sin `<req>.spec.md`, ni cuando la especificación tiene una decisión humana
abierta sin valor por defecto. Debe ejecutarse en la copia de trabajo principal del proyecto.

## Lo que sigue haciendo una persona

1. Aprueba la arquitectura y la especificación antes de la ejecución.
2. Lee el informe final, la lista `signoff` (áreas de riesgo que revisar a mano cuando no se ha
   ejecutado ninguna prueba) y `retro.md`.
3. Revisa la rama `aldc/<req>` y la fusiona.

Sin un comando de pruebas (`--test`, `ALDC_TEST_RUNNER` o `testing.runner` en `aldc.yaml`), las
pruebas se compilan pero no se ejecutan, y el informe lo dice.

## Qué se ha medido

| Versión y anfitrión | Resultado |
| --- | --- |
| 6.0.0, Claude Code, un requisito | Tres ejecuciones de la especificación aprobada a la rama revisada, 8/8 comprobaciones cada una, 4,63–4,91 USD y 11,6–12,9 min por ejecución |
| 6.0.11, Copilot CLI en Windows, modelos de GitHub, proyecto nuevo | Terminada: 656 s, 2,01 USD; un hallazgo menor corregido y segunda revisión aprobada |
| 6.0.13, Copilot CLI en Windows, modelos de GitHub, proyecto nuevo | Terminada: 44 pasos, 880 s, 3,61 USD; la revisión por dominio cubrió cinco dominios |
| 6.0.16, los dos anfitriones | Batería de pruebas y Copilot CLI 1.0.125 sin conexión con un modelo simulado. **Ninguna ejecución en Windows ni con un modelo real.** |

Sigue abierto: el disparador por etiqueta de incidencia en GitHub (vista previa, nunca ejecutado en
GitHub), una ejecución de la fábrica con pruebas ejecutadas y la revisión certificada de BCQuality
desde Copilot CLI. Fuentes: el [registro de cambios](../CHANGELOG.md) y la
[guía del plugin](https://github.com/javiarmesto/ALDC-AL-Development-Collection/blob/main/claude-plugin/README.md#unattended-factory).
