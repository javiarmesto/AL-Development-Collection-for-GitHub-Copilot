# Por qué la fábrica

[English](why-the-factory.md) · [Aprende ALDC 6.1](index-es.md)

En todo requisito llega un momento en que ya está todo pensado. El diseño está aprobado, la
especificación dice con exactitud qué significa «terminado», y lo que queda es trabajo cuidadoso y
repetitivo: investigar el código, construir cada ticket, integrar, compilar, revisar, corregir y
volver a revisar. Para ese momento se hizo la fábrica.

## El taller y la fábrica

En el **taller** te sientas junto a los agentes. El director de orquesta propone, tú apruebas y
sigue. Ves cada paso según ocurre. Así se aprende ALDC, así se da forma a un diseño que todavía se
mueve y así se trata un cambio que necesita tu mirada en cada curva.

En la **fábrica** entregas una especificación aprobada y te vas. Los mismos agentes hacen el mismo
trabajo, pero nadie te espera entre un paso y otro. Vuelves y encuentras una rama integrada y
revisada, con el relato completo de cómo se llegó hasta ella.

Ninguno es mejor que el otro. Responden a momentos distintos del mismo requisito.

## Qué hace que la fábrica sea de fiar

Dejar que la IA trabaje sola solo tiene sentido si algo que no es el modelo la mantiene en su
sitio. Esa es la idea central de la fábrica.

**El orden y los límites no dependen del modelo.** Un pequeño programa decide qué rol se ejecuta a
continuación y detiene la ejecución cuando llega a los límites aplicables de gasto, tiempo o reintentos. Ningún modelo puede convencerlo de saltárselos.

**Cada rol empieza de cero.** El investigador, los implementadores, los revisores y los demás
trabajan cada uno en su propia sesión. Ninguno hereda las suposiciones de otro; solo comparten los
ficheros que cada uno deja, y que tú también puedes leer.

**No hay nada oculto.** Cada paso queda registrado con su resultado y su coste. Si la ejecución se
detiene, deja escrito por qué, y al lanzar de nuevo el mismo comando continúa desde ahí, sin rehacer
lo que ya estaba hecho.

**Aprende, pero lo que aprende lo decides tú.** Al final de cada ejecución, una retrospectiva
propone mejoras a reglas, skills y ajustes. La fábrica nunca las aplica por su cuenta. Tú lees las
propuestas y eliges.

## Lo que siempre queda en tus manos

La fábrica solo arranca a partir de una especificación que tú has aprobado, y rechaza una que aún
tenga una decisión abierta sin valor por defecto. Termina con una rama que revisas y fusionas tú.
Por el camino te deja una lista breve de las áreas que una persona debería revisar a mano, para que
sepas por dónde empezar a mirar.

Dicho de otro modo: la fábrica se ocupa del trabajo que hay entre tus decisiones. No se ocupa de
las decisiones.

## Cómo elegir en la práctica

Recurre al **taller** cuando el diseño siga abierto, cuando el cambio sea pequeño, cuando estés
conociendo el proyecto o cuando solo quieras analizar con `/aldc:audit` o `/aldc:triage`.

Recurre a la **fábrica** cuando la especificación esté aprobada y estable, el requisito se reparta
en varios tickets que puedan construirse a la vez y te importe tener un registro completo de lo
hecho.

Muchos equipos usarán los dos sobre el mismo requisito: el taller para la arquitectura y la
especificación, la fábrica para la construcción. En Claude Code y en Copilot CLI el comando es el
mismo; solo cambia `--host`.

Por ejemplo, desde el proyecto en Bash, define `ALDC_ROOT` con la ruta de `claude-plugin` y elige una sola ejecución.

```bash
node "$ALDC_ROOT/tools/factory/factory.js" demo --project . --host claude
```

```bash
node "$ALDC_ROOT/tools/factory/factory.js" demo --project . --host copilot
```

En [Codex CLI](../codex-6-es.md), usa `--host codex --budget unmetered` solo si aceptas un coste monetario desconocido. Los límites de tiempo y reintentos no garantizan un gasto máximo.

Para ver el viaje completo sobre un ejemplo, vuelve a [Tu primer requisito](first-steps-es.md).
